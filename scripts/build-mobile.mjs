#!/usr/bin/env node
/**
 * Builds the screens the Android and iOS apps ship with, into dist-mobile/.
 *
 * The website needs a server (API, admin, cookies); the apps don't. This copies the
 * source to .mobile/ without the server parts, swaps in mobile/layout.tsx, and exports
 * plain files. The apps then call the live site's API.
 *
 * Usage: npm run build:mobile   (WASALNY_API_BASE overrides the server address)
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const STAGE = path.join(ROOT, ".mobile");
const OUT = path.join(ROOT, "dist-mobile");
const API_BASE = process.env.WASALNY_API_BASE ?? "https://wasalny-delta.vercel.app";
const SERVER_ONLY = ["src/app/api", "src/app/admin", "src/app/explore/route/[id]", "src/proxy.ts", "src/lib/db", "src/lib/server", "src/components/admin", "src/lib/routing/__tests__", "src/lib/offline/__tests__", "src/lib/trip/__tests__"];
const WEB_ONLY_PUBLIC = ["sw.js", "manifest.webmanifest", "next.svg", "vercel.svg", "file.svg", "globe.svg", "window.svg"];

const nextConfig = `export default {
  output: "export",
  images: { unoptimized: true },
  turbopack: { root: ${JSON.stringify(ROOT)}, rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};
`;

rmSync(STAGE, { recursive: true, force: true });
mkdirSync(STAGE);
for (const item of ["src", "public", "tsconfig.json", "package.json"]) cpSync(path.join(ROOT, item), path.join(STAGE, item), { recursive: true });
for (const item of SERVER_ONLY) rmSync(path.join(STAGE, item), { recursive: true, force: true });
for (const item of WEB_ONLY_PUBLIC) rmSync(path.join(STAGE, "public", item), { force: true });
cpSync(path.join(ROOT, "mobile/layout.tsx"), path.join(STAGE, "src/app/layout.tsx"));
cpSync(path.join(ROOT, "mobile/offline-rail.json"), path.join(STAGE, "public/offline-rail.json"));
writeFileSync(path.join(STAGE, "next.config.mjs"), nextConfig);

const build = spawnSync(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "build"], {
  cwd: STAGE,
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_API_BASE: API_BASE, NEXT_TELEMETRY_DISABLED: "1" },
});
if (build.status !== 0) process.exit(build.status ?? 1);
if (!existsSync(path.join(STAGE, "out/index.html"))) throw new Error("Export produced no index.html");

rmSync(OUT, { recursive: true, force: true });
cpSync(path.join(STAGE, "out"), OUT, { recursive: true });
rmSync(STAGE, { recursive: true, force: true });
console.log(`Built dist-mobile/ against ${API_BASE}`);
