// Local dev server: builds into .preview/dev, serves it, and rebuilds when anything in src/ changes.
// Usage: npm run dev            (http://localhost:5178)
//        npm run dev -- --port 8080
//        node tools/serve.mjs --dir dist --no-build   (serve the production build as-is)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, watch } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const port = Number(arg("port", 5178));
const dir = resolve(root, arg("dir", join(".preview", "dev")));
const build = !process.argv.includes("--no-build");

const rebuild = () => {
  try {
    execFileSync(process.execPath, [join(root, "tools", "build.mjs"), "--out", dir], { cwd: root, stdio: "inherit" });
  } catch {
    console.error("build failed; fix the error and save again");
  }
};

if (build) {
  rebuild();
  let timer;
  watch(join(root, "src"), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 150);
  });
}

const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
createServer((req, res) => {
  const rel = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^[\\/]+/, "");
  let p = join(dir, rel);
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  // Clean URLs, as on Vercel (cleanUrls): /about serves about.html.
  if (!existsSync(p) && existsSync(`${p}.html`)) p = `${p}.html`;
  if (!p.startsWith(dir) || !existsSync(p)) {
    // Like Vercel: unknown paths get the site's 404 page.
    const notFound = join(dir, "404.html");
    if (existsSync(notFound)) res.writeHead(404, { "content-type": types[".html"], "cache-control": "no-store" }).end(readFileSync(notFound));
    else res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    return;
  }
  res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream", "cache-control": "no-store" }).end(readFileSync(p));
}).listen(port, () => console.log(`\n  CEONE site running at http://localhost:${port}${build ? "  (rebuilds on save; refresh the browser)" : ""}\n`));
