// Build the static site: inline section partials, compile Tailwind, copy assets and scripts.
// Usage: node tools/build.mjs [--out dist] [--strict]   (--strict fails the build when a partial is missing)
//
// Every src/*.html file is a page (index.html, 404.html). In the output:
// - asset paths are root-relative (/assets/…), so pages also work when served at a nested URL (Vercel serves
//   404.html for any missing path);
// - styles.css and the scripts get a ?v=<content hash>, so vercel.json can cache them for a year;
// - {{site}} becomes the site's origin, for canonical and social-share URLs. It comes from SITE_URL, or on Vercel
//   from VERCEL_PROJECT_PRODUCTION_URL; locally it is empty, which leaves root-relative URLs;
// - robots.txt is written, plus sitemap.xml when the origin is known.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const argOut = process.argv.indexOf("--out");
const out = resolve(root, argOut > -1 ? process.argv[argOut + 1] : "dist");
const env = process.env;
const site = (env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "")).replace(/\/+$/, "");

const t0 = performance.now();
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "assets", "js"), { recursive: true });

// 1. HTML: replace <!-- @include path --> with the partial's contents.
const missing = [];
const include = (file) =>
  readFileSync(join(src, file), "utf8").replace(/^([ \t]*)<!--\s*@include\s+(\S+)\s*-->/gm, (_, indent, rel) => {
    const p = join(src, rel);
    if (!existsSync(p)) {
      missing.push(`${rel} (in ${file})`);
      return `${indent}<!-- missing: ${rel} -->`;
    }
    return readFileSync(p, "utf8")
      .trimEnd()
      .split("\n")
      .map((l) => (l ? indent + l : l))
      .join("\n");
  });
const pages = readdirSync(src).filter((f) => f.endsWith(".html"));
const html = Object.fromEntries(pages.map((f) => [f, include(f)]));

// 2. CSS: Tailwind v4 CLI.
const cli = join(root, "node_modules", "@tailwindcss", "cli", "dist", "index.mjs");
execFileSync(process.execPath, [cli, "-i", join(src, "styles.css"), "-o", join(out, "assets", "styles.css"), "--minify"], {
  cwd: root,
  stdio: ["ignore", "ignore", "pipe"],
});

// 3. Assets and scripts.
cpSync(join(src, "assets"), join(out, "assets"), { recursive: true });
if (existsSync(join(src, "js"))) cpSync(join(src, "js"), join(out, "assets", "js"), { recursive: true });

// 4. Finish the pages: root-relative asset paths, cache-busting versions, site origin.
const version = (rel) => createHash("sha256").update(readFileSync(join(out, rel))).digest("hex").slice(0, 10);
const finish = (s) =>
  s
    .replace(/(\b(?:src|href|content|poster)=")assets\//g, "$1/assets/")
    .replace(/\bsrcset="([^"]*)"/g, (_, set) => `srcset="${set.replace(/(^|,\s*)assets\//g, "$1/assets/")}"`)
    .replace(/url\((["']?)assets\//g, "url($1/assets/")
    .replace(/"\/assets\/(styles\.css|js\/[\w.-]+\.js)"/g, (m, rel) => (existsSync(join(out, "assets", rel)) ? `"/assets/${rel}?v=${version(join("assets", rel))}"` : m))
    .replace(/\{\{site\}\}/g, site);
for (const [file, s] of Object.entries(html)) writeFileSync(join(out, file), finish(s));

// 5. Crawlers. Vercel already marks preview deployments noindex.
const indexable = pages.filter((f) => f !== "404.html");
writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ""}`);
if (site) {
  const urls = indexable.map((f) => `  <url><loc>${site}/${f === "index.html" ? "" : f.replace(/\.html$/, "")}</loc></url>`).join("\n");
  writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
}

const css = readFileSync(join(out, "assets", "styles.css"));
console.log(
  `built ${out} in ${Math.round(performance.now() - t0)} ms | ${pages.join(", ")} | html ${(html["index.html"].length / 1024).toFixed(1)} KB | css ${(css.length / 1024).toFixed(1)} KB${site ? ` | site ${site}` : ""}`,
);
if (missing.length) {
  console.error(`MISSING PARTIALS: ${missing.join(", ")}`);
  if (process.argv.includes("--strict")) process.exitCode = 1;
}
