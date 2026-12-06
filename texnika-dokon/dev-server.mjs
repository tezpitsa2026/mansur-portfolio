// Lokal ishga tushirish (deploy qilmasdan): `npm run dev` → http://localhost:3000
// Vercel'dagidek: public/ — statik fayllar, api/*.js — server funksiyalari.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json", ".jpg": "image/jpeg" };

function shimRes(res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { if (!res.getHeader("Content-Type")) res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); return res; };
  res.send = (b) => { if (typeof b === "object" && !Buffer.isBuffer(b)) return res.json(b); res.end(b); return res; };
  return res;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  shimRes(res);
  try {
    if (url.pathname.startsWith("/api/")) {
      const name = url.pathname.slice(5).replace(/[^a-z0-9_-]/gi, "");
      const file = path.join(root, "api", name + ".js");
      if (!name || name.startsWith("_") || !fs.existsSync(file)) return res.status(404).json({ error: "Not found" });
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      req.query = Object.fromEntries(url.searchParams);
      req.body = raw;
      if ((req.headers["content-type"] || "").includes("application/json")) { try { req.body = JSON.parse(raw); } catch (e) { /* keep raw */ } }
      const mod = await import(pathToFileURL(file).href);
      return await mod.default(req, res);
    }
    if (process.env.LOCAL_STORE_DIR && url.pathname.startsWith("/_local/")) {
      const base = path.resolve(process.env.LOCAL_STORE_DIR);
      const f = path.resolve(base, decodeURIComponent(url.pathname.slice(8)));
      if (!f.startsWith(base + path.sep) || !fs.existsSync(f)) return res.status(404).send("Not found");
      res.setHeader("Content-Type", MIME[path.extname(f)] || "image/jpeg");
      return fs.createReadStream(f).pipe(res);
    }
    let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    if (p.endsWith("/")) p += "index.html";
    let file = path.join(root, "public", p);
    if (!file.startsWith(path.join(root, "public"))) return res.status(403).send("Forbidden");
    if (!fs.existsSync(file)) file = path.join(root, "public", "index.html");
    res.setHeader("Content-Type", MIME[path.extname(file)] || "application/octet-stream");
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ error: "Server error" });
  }
}).listen(PORT, () => console.log(`☀️  Mini app: http://localhost:${PORT}`));
