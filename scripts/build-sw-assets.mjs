import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "out");
const swTemplatePath = path.join(rootDir, "public", "sw.js");
const pkgPath = path.join(rootDir, "package.json");

if (!fs.existsSync(outDir)) {
  console.error("Error: out/ directory not found. Run next build first.");
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const appVersion = pkg.version || "2.0.0";

const ALLOWED_EXTS = new Set([
  ".html",
  ".js",
  ".css",
  ".woff2",
  ".woff",
  ".png",
  ".svg",
  ".ico",
  ".webmanifest",
  ".json",
]);

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_EXTS.has(ext) && entry.name !== "sw.js" && entry.name !== "version.json") {
        results.push(full);
      }
    }
  }
  return results;
}

const files = walkFiles(outDir);
const relUrls = ["./"];
const hash = crypto.createHash("sha256");

for (const f of files.sort()) {
  const rel = "./" + path.relative(outDir, f).split(path.sep).join("/");
  relUrls.push(rel);
  hash.update(rel);
  hash.update(fs.readFileSync(f));
}

const buildHash = hash.digest("hex").slice(0, 10);
const cacheName = `moneylive-app-v${appVersion}-${buildHash}`;

const template = fs.readFileSync(swTemplatePath, "utf8");
const renderedSw = template
  .replace('"__MONEYLIVE_CACHE_NAME__"', JSON.stringify(cacheName))
  .replace("__MONEYLIVE_PRECACHE_URLS__", JSON.stringify(Array.from(new Set(relUrls)), null, 2));

fs.writeFileSync(path.join(outDir, "sw.js"), renderedSw, "utf8");
fs.writeFileSync(
  path.join(outDir, "version.json"),
  JSON.stringify(
    {
      version: appVersion,
      buildHash,
      cacheName,
      precachedCount: relUrls.length,
      builtAt: new Date().toISOString(),
    },
    null,
    2
  ),
  "utf8"
);

console.log(
  `[PWA] Generated out/sw.js (${cacheName}) with ${relUrls.length} precached assets.`
);
