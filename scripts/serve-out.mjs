import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const outDir = path.resolve(process.cwd(), "out");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let safeRel = decodeURIComponent(urlPath).replace(/^\/+/, "");
  let target = path.join(outDir, safeRel);

  if (!target.startsWith(outDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, "index.html");
  }
  if (!fs.existsSync(target)) {
    const fallback = path.join(outDir, "index.html");
    if (fs.existsSync(fallback)) target = fallback;
  }

  if (!fs.existsSync(target)) {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html" || target.endsWith("sw.js") ? "no-cache" : "public, max-age=31536000",
  });
  fs.createReadStream(target).pipe(res);
});

server.listen(port, host, () => {
  console.log(`MoneyLive static PWA server listening on http://${host}:${port}`);
});
