// Render the social share card (Open Graph / WhatsApp / LinkedIn preview) in headless Edge, using the brand font.
// Usage: node tools/og-card.mjs   →  src/assets/img/og-cover.jpg (1200×630 JPEG; social sites don't all accept WebP)
import { readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const asset = (p, type) => `data:${type};base64,${readFileSync(join(root, p)).toString("base64")}`;
const out = join(root, "src", "assets", "img", "og-cover.jpg");

const html = `<!doctype html><html><head><style>
@font-face { font-family: "Albert Sans"; font-weight: 100 900; src: url(${asset("src/assets/fonts/albert-sans-latin-wght-normal.woff2", "font/woff2")}) format("woff2"); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; font-family: "Albert Sans", sans-serif; color: #fff; background: #052952; }
.photo { position: absolute; inset: 0; background: url(${asset("src/assets/img/stadium-1600.webp", "image/webp")}) 62% 40% / cover; }
.shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgb(5 41 82 / 0.96) 0%, rgb(5 41 82 / 0.86) 38%, rgb(5 41 82 / 0.25) 72%, rgb(5 41 82 / 0.1) 100%); }
.base { position: absolute; inset: auto 0 0 0; height: 6px; background: linear-gradient(90deg, #0262e1, #03cbf7); }
.copy { position: absolute; left: 72px; top: 64px; bottom: 64px; width: 640px; display: flex; flex-direction: column; }
.logo { width: 188px; height: auto; }
.eyebrow { margin-top: auto; display: flex; align-items: center; gap: 12px; font-size: 17px; font-weight: 600; letter-spacing: 1.8px; text-transform: uppercase; color: rgb(255 255 255 / 0.78); }
.eyebrow::before { content: ""; width: 32px; height: 2px; background: linear-gradient(90deg, #0262e1, #03cbf7); }
h1 { margin-top: 22px; font-size: 68px; line-height: 1.04; font-weight: 300; letter-spacing: -2px; }
h1 span { display: block; color: #03cbf7; }
.facts { margin-top: 30px; display: flex; gap: 28px; font-size: 19px; font-weight: 500; color: rgb(255 255 255 / 0.85); }
.facts b { font-weight: 600; color: #fff; }
</style></head><body>
<div class="photo"></div><div class="shade"></div><div class="base"></div>
<div class="copy">
  <img class="logo" src="${asset("src/assets/logo/ceone-logo-reverse.png", "image/png")}" alt="">
  <p class="eyebrow">LED lighting for homes and industry</p>
  <h1>From living rooms<span>to factory floors.</span></h1>
  <p class="facts"><span><b>90–300V</b> supply</span><span><b>440V</b> tested</span><span><b>IP66</b> outdoor</span></p>
</div>
</body></html>`;

let browser;
for (const channel of ["msedge", "chrome"]) {
  try {
    browser = await chromium.launch({ channel, headless: true });
    break;
  } catch {}
}
if (!browser) throw new Error("No Edge or Chrome found");
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out, type: "jpeg", quality: 86 });
await browser.close();
console.log(`wrote ${out} (${Math.round(statSync(out).size / 1024)} KB)`);
