import http from "node:http"; import { readFile } from "node:fs/promises"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), TYPE = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css" };
export const serve = (port = 8097) => new Promise((ok) => { const s = http.createServer(async (q, r) => {
  const p = path.normalize(path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")));
  if (!p.startsWith(root)) { r.writeHead(403).end(); return; }
  try { const b = await readFile(p); r.writeHead(200, { "content-type": TYPE[path.extname(p)] || "text/plain" }).end(b); } catch { r.writeHead(404).end(); }
}).listen(port, "127.0.0.1", () => ok(s)); });
if (process.argv[1] === fileURLToPath(import.meta.url)) { await serve(); console.log("http://127.0.0.1:8097/demo/"); }
