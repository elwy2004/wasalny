import type { PGlite } from "@electric-sql/pglite";
import type { Pool, PoolClient } from "pg";
import { SCHEMA_SQL } from "./schema";
import { runDataMigrations } from "./migrations";
import { seedDatabase } from "./seed";

/**
 * Minimal async query interface shared by both drivers:
 * - production: node-postgres against DATABASE_URL (Neon)
 * - local dev:  PGlite, an embedded Postgres stored in data/pglite
 * SQL uses `?` placeholders; they are rewritten to $1, $2, … here.
 */
export type Param = string | number | boolean | null;

export interface Db {
  all<T>(sql: string, ...params: Param[]): Promise<T[]>;
  get<T>(sql: string, ...params: Param[]): Promise<T | undefined>;
  run(sql: string, ...params: Param[]): Promise<{ rowCount: number; rows: Record<string, unknown>[] }>;
}

const SEED_LOCK_KEY = 74_201;
const POOL_MAX = 3;

function toPositional(sql: string): string {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

type Exec = (sql: string, params: Param[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number }>;

function wrap(exec: Exec): Db {
  return {
    all: async <T>(sql: string, ...params: Param[]) => (await exec(toPositional(sql), params)).rows as T[],
    get: async <T>(sql: string, ...params: Param[]) => (await exec(toPositional(sql), params)).rows[0] as T | undefined,
    run: (sql: string, ...params: Param[]) => exec(toPositional(sql), params),
  };
}

interface Driver {
  db: Db;
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  execScript(sql: string): Promise<void>;
}

async function pgDriver(url: string): Promise<Driver> {
  const { Pool } = await import("pg");
  const pool: Pool = new Pool({ connectionString: url, max: POOL_MAX });
  const fromClient = (c: Pool | PoolClient): Exec => async (sql, params) => {
    const res = await c.query(sql, params);
    return { rows: res.rows, rowCount: res.rowCount ?? 0 };
  };
  return {
    db: wrap(fromClient(pool)),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(wrap(fromClient(client)));
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },
    execScript: async (sql) => {
      await pool.query(sql);
    },
  };
}

async function pgliteDriver(dir: string): Promise<Driver> {
  const { PGlite: PGliteCtor } = await import("@electric-sql/pglite");
  const lite: PGlite = await PGliteCtor.create(dir);
  const fromLite = (c: Pick<PGlite, "query">): Exec => async (sql, params) => {
    const res = await c.query<Record<string, unknown>>(sql, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  };
  return {
    db: wrap(fromLite(lite)),
    transaction: (fn) => lite.transaction((tx) => fn(wrap(fromLite(tx)))),
    execScript: async (sql) => {
      await lite.exec(sql);
    },
  };
}

async function open(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  const driver = url ? await pgDriver(url) : await pgliteDriver(process.env.WASALNY_PGLITE_DIR ?? "data/pglite");
  await driver.execScript(SCHEMA_SQL);
  // The advisory lock stops two cold-starting instances from seeding at once.
  await driver.transaction(async (tx) => {
    if (url) await tx.run("SELECT pg_advisory_xact_lock(?)", SEED_LOCK_KEY);
    const row = await tx.get<{ n: number }>("SELECT COUNT(*)::int AS n FROM transport_types");
    if (!row || row.n === 0) await seedDatabase(tx);
    await runDataMigrations(tx);
  });
  return driver;
}

// Survives Next.js hot reloads in dev and is shared by all requests in an instance.
const globalForDb = globalThis as unknown as { wasalnyDriver?: Promise<Driver> };

function driver(): Promise<Driver> {
  if (!globalForDb.wasalnyDriver) {
    globalForDb.wasalnyDriver = open().catch((err) => {
      globalForDb.wasalnyDriver = undefined;
      throw err;
    });
  }
  return globalForDb.wasalnyDriver;
}

export async function getDb(): Promise<Db> {
  return (await driver()).db;
}

export async function transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  return (await driver()).transaction(fn);
}
