#!/usr/bin/env node
/**
 * Serves dist-mobile/ the way the app shell does (unknown paths get index.html) so the app's
 * screens can be checked in a browser. Marks the page as native, using the plugins' web versions.
 * Build with WASALNY_API_BASE= first; /api goes to the local dev server.  Add ?offline to block it.
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer, request } from "node:http";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "../dist-mobile");
const PORT = 3251;
const API_PORT = 3250;
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain" };
const NATIVE = '<script>window.CapacitorCustomPlatform={name:"android",plugins:{}}</script>';
let offline = false;

createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.searchParams.has("offline")) offline = url.searchParams.get("offline") !== "0";
  if (url.pathname.startsWith("/api/")) {
    if (offline) return req.socket.destroy();
    const upstream = request({ port: API_PORT, path: req.url, method: req.method, headers: { ...req.headers, host: `localhost:${API_PORT}` } }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    upstream.on("error", () => res.writeHead(502).end());
    return req.pipe(upstream);
  }
  const file = path.join(OUT, path.normalize(decodeURIComponent(url.pathname)));
  if (file.startsWith(OUT) && path.extname(file) && existsSync(file) && statSync(file).isFile()) {
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
    return createReadStream(file).pipe(res);
  }
  if (path.extname(file)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(readFileSync(path.join(OUT, "index.html"), "utf8").replace("<head>", `<head>${NATIVE}`));
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
