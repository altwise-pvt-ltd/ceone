// Build a private preview and screenshot it in headless Edge/Chrome, with automatic checks.
//
//   node tools/shoot.mjs --tag review-design-r1            build into .preview/<tag>, shots in .preview/<tag>/shots
//   node tools/shoot.mjs --skip-build --dir dist           screenshot an existing build
//   options: --widths 1440,390   --sections 03-hero,07-built-for-india   --no-full
//            --motion            also save motion frame strips (see below)
//            --motion-width 390  run the motion pass at another width (default: the first width >= 1024)
//            --no-motion-check   skip the motion pass entirely
//
// Output per width: <w>-<section>.png for every [data-section], <w>-full.png (whole page, 1440 only),
// <w>-hero-slide-<n>.png for every carousel tab, <w>-nav-open.png (mobile menu), and report.json.
// The section shots use reduced motion, so they show the at-rest page. A separate motion pass (motion allowed)
// scrolls the whole page and reports in report.json › motion: reveal targets that never became visible,
// layout shift (CLS) and LCP. With --motion it also saves motion-<w>-load-t<ms>.png (the first 2.6s after load),
// motion-<w>-<section>-t<ms>.png (each section just after it scrolls into view) and motion-<w>-full.png.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const flag = (name) => process.argv.includes(`--${name}`);

const tag = arg("tag", "shot");
const dir = resolve(root, arg("dir", join(".preview", tag)));
const widths = arg("widths", "1440,390").split(",").map(Number);
const only = arg("sections", "")
  .split(",")
  .filter(Boolean);
const shots = join(dir, "shots");

if (!flag("skip-build")) {
  execFileSync(process.execPath, [join(root, "tools", "build.mjs"), "--out", dir], { cwd: root, stdio: "inherit" });
}
rmSync(shots, { recursive: true, force: true });
mkdirSync(shots, { recursive: true });

let browser;
for (const channel of ["msedge", "chrome"]) {
  try {
    browser = await chromium.launch({ channel, headless: true });
    break;
  } catch {}
}
if (!browser) throw new Error("No Edge or Chrome found for headless screenshots");

// Serve the build over HTTP (file:// blocks web fonts and hides resource timings).
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const server = createServer((req, res) => {
  const rel = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^[\\/]+/, "");
  const p = join(dir, rel || "index.html");
  if (!p.startsWith(dir) || !existsSync(p) || statSync(p).isDirectory()) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" }).end(readFileSync(p));
});
await new Promise((res) => server.listen(0, "127.0.0.1", res));
const origin = `http://127.0.0.1:${server.address().port}`;
const url = `${origin}/index.html`;
const report = { url, widths: {} };

// Web-vitals probes, installed before any page script runs: cumulative layout shift and the LCP element.
const vitals = () => {
  window.__cls = 0;
  window.__lcp = null;
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => {
      const e = l.getEntries().at(-1);
      const el = e.element;
      window.__lcp = { ms: Math.round(e.startTime), element: el ? `${el.tagName.toLowerCase()} ${(el.getAttribute("src") || el.textContent || "").trim().slice(0, 50)}` : e.url };
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {}
};
const readVitals = (page) => page.evaluate(() => ({ cls: Math.round(window.__cls * 1000) / 1000, lcp: window.__lcp }));

for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript(vitals);
  const page = await ctx.newPage();
  const r = { consoleErrors: [], pageErrors: [], failedRequests: [], files: [] };
  page.on("console", (m) => m.type() === "error" && r.consoleErrors.push(m.text()));
  page.on("pageerror", (e) => r.pageErrors.push(String(e)));
  page.on("requestfailed", (q) => r.failedRequests.push(q.url().replace(origin, "")));
  page.on("response", (q) => q.status() >= 400 && r.failedRequests.push(`${q.status()} ${q.url().replace(origin, "")}`));
  await page.goto(url, { waitUntil: "load" });
  // LCP is read before any scrolling: later reveals and lazy images would otherwise become new candidates.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const { lcp } = await readVitals(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) {
      scrollTo(0, y);
      await new Promise((res) => setTimeout(res, 60));
    }
    scrollTo(0, 0);
    // Wait for rendered images to decode (so async-decoded photos are painted), but never for
    // hidden lazy images, which never load, and never longer than 4s per image.
    const rendered = (i) => i.getClientRects().length > 0 && getComputedStyle(i).visibility !== "hidden";
    const settle = (i) => Promise.race([i.decode().catch(() => null), new Promise((res) => setTimeout(res, 4000))]);
    await Promise.all([...document.images].filter(rendered).map(settle));
  });
  await page.waitForTimeout(400);

  Object.assign(
    r,
    await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const visible = (el) => {
        const s = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0;
      };
      const clipped = (el) => {
        for (let p = el.parentElement; p; p = p.parentElement) {
          const s = getComputedStyle(p);
          if (/(hidden|auto|scroll|clip)/.test(s.overflowX)) return true;
        }
        return false;
      };
      const label = (el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""}`;
      const name = (el) =>
        (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "").trim() ||
        [...el.querySelectorAll("img[alt]")].map((i) => i.alt).join(" ").trim();
      const overflowing = [...document.querySelectorAll("body *")]
        .filter((el) => visible(el) && el.getBoundingClientRect().right > vw + 1 && !clipped(el))
        .slice(0, 12)
        .map((el) => `${label(el)} right=${Math.round(el.getBoundingClientRect().right)}`);
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      return {
        pageHeight: document.documentElement.scrollHeight,
        horizontalScroll: document.documentElement.scrollWidth > vw,
        overflowingElements: overflowing,
        brokenImages: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute("src")),
        imagesMissingAlt: [...document.images].filter((i) => !i.hasAttribute("alt")).map((i) => i.getAttribute("src")),
        imagesMissingSize: [...document.images].filter((i) => !i.getAttribute("width") || !i.getAttribute("height")).map((i) => i.getAttribute("src")),
        unnamedControls: [...document.querySelectorAll("a[href], button, [role=button], input, select")]
          .filter((el) => visible(el) && !name(el) && !(el.labels && el.labels.length))
          .map(label)
          .slice(0, 20),
        duplicateIds: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))],
        headings: [...document.querySelectorAll("h1,h2,h3")]
          .filter(visible)
          .map((h) => `${h.tagName} ${h.textContent.trim().replace(/\s+/g, " ").slice(0, 70)}`),
        sections: [...document.querySelectorAll("[data-section]")].map((s) => s.dataset.section),
        smallText: [...document.querySelectorAll("body *")]
          .filter((el) => visible(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12)
          .slice(0, 10)
          .map((el) => `${label(el)} ${getComputedStyle(el).fontSize} "${el.textContent.trim().slice(0, 30)}"`),
        loaded: performance.getEntriesByType("resource").map((e) => e.name),
      };
    }),
  );
  r.files = r.loaded.map((u) => {
    const rel = u.replace(origin, "");
    const p = join(dir, decodeURIComponent(rel.split("?")[0]));
    return { file: rel, kb: existsSync(p) ? Math.round(statSync(p).size / 1024) : null };
  });
  delete r.loaded;
  r.totalKB = r.files.reduce((a, f) => a + (f.kb || 0), 0) + Math.round(statSync(join(dir, "index.html")).size / 1024);
  r.cls = (await readVitals(page)).cls;
  r.lcp = lcp;
  // Under reduced motion the page must be static: the head script must not opt in to reveals.
  r.motionClassUnderReducedMotion = await page.evaluate(() => document.documentElement.classList.contains("motion"));

  // Freeze sticky/fixed chrome so it doesn't overlap section captures.
  await page.addStyleTag({ content: "[data-sticky]{position:relative!important;top:auto!important}" });

  if (w >= 1024 && !flag("no-full")) {
    // Full-page captures skip rasterising async-decoded images outside the viewport; force sync decode for this shot only.
    await page.evaluate(async () => {
      for (const i of document.images) {
        i.decoding = "sync";
        i.loading = "eager";
      }
      const rendered = (i) => i.getClientRects().length > 0;
      await Promise.all([...document.images].filter(rendered).map((i) => Promise.race([i.decode().catch(() => null), new Promise((res) => setTimeout(res, 4000))])));
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(shots, `${w}-full.png`), fullPage: true });
  }

  for (const el of await page.locator("[data-section]").all()) {
    const name = await el.getAttribute("data-section");
    if (only.length && !only.includes(name)) continue;
    if (!(await el.isVisible())) continue;
    const box = await el.boundingBox();
    if (box.height <= 2000) {
      await el.screenshot({ path: join(shots, `${w}-${name}.png`) });
    } else {
      for (let k = 0, y = 0; y < box.height; k++, y += 1600) {
        await page.screenshot({
          path: join(shots, `${w}-${name}-part${k + 1}.png`),
          fullPage: true,
          clip: { x: 0, y: box.y + (await page.evaluate(() => scrollY)) + y, width: w, height: Math.min(1600, box.height - y) },
        });
      }
    }
  }

  const carousel = page.locator("[data-carousel]").first();
  if ((await carousel.count()) && (!only.length || only.includes("03-hero"))) {
    const tabs = await carousel.locator("[data-carousel-tab]").all();
    r.carouselTabs = tabs.length;
    for (let i = 0; i < tabs.length; i++) {
      if (await tabs[i].isVisible()) await tabs[i].click();
      else await carousel.locator("[data-carousel-next]").first().click().catch(() => {});
      await page.waitForTimeout(450);
      await carousel.screenshot({ path: join(shots, `${w}-hero-slide-${i + 1}.png`) });
    }
  }

  const toggle = page.locator("[data-nav-toggle]").first();
  if ((await toggle.count()) && (await toggle.isVisible())) {
    await page.evaluate(() => scrollTo(0, 0));
    await toggle.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(shots, `${w}-nav-open.png`) });
    r.navToggleExpanded = await toggle.getAttribute("aria-expanded");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    r.navClosesOnEscape = (await toggle.getAttribute("aria-expanded")) === "false";
  }

  report.widths[w] = r;
  await ctx.close();
}

// ---- Motion pass: motion allowed, as most visitors see it --------------------------------------------------
if (!flag("no-motion-check")) {
  const mw = Number(arg("motion-width", widths.find((x) => x >= 1024) ?? widths[0]));
  const frames = flag("motion");
  const ctx = await browser.newContext({ viewport: { width: mw, height: 900 }, deviceScaleFactor: 1, reducedMotion: "no-preference" });
  await ctx.addInitScript(vitals);
  const page = await ctx.newPage();
  const m = { width: mw, pageErrors: [] };
  page.on("pageerror", (e) => m.pageErrors.push(String(e)));

  // The first 2.6s after load (hero intro). Waits are measured from navigation, so frame times stay honest.
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "commit" });
  if (frames) {
    for (const t of [100, 350, 700, 1200, 2600]) {
      await page.waitForTimeout(Math.max(0, t - (Date.now() - t0)));
      await page.screenshot({ path: join(shots, `motion-${mw}-load-t${String(t).padStart(4, "0")}.png`) });
    }
  }
  await page.waitForLoadState("load");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const { lcp } = await readVitals(page);

  // Each section as it scrolls into view.
  for (const el of await page.locator("[data-section]").all()) {
    const name = await el.getAttribute("data-section");
    if (!(await el.isVisible())) continue;
    await el.evaluate((n) => scrollTo({ top: n.getBoundingClientRect().top + scrollY - 80, behavior: "instant" }));
    if (frames && (!only.length || only.includes(name)) && name !== "03-hero") {
      const s0 = Date.now();
      for (const t of [150, 500, 1600]) {
        await page.waitForTimeout(Math.max(0, t - (Date.now() - s0)));
        await page.screenshot({ path: join(shots, `motion-${mw}-${name}-t${String(t).padStart(4, "0")}.png`) });
      }
    } else {
      await page.waitForTimeout(200);
    }
  }
  // Sweep the whole page so nothing is skipped, end at the bottom and let every animation finish.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.5) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise((res) => setTimeout(res, 120));
    }
    scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
  });
  await page.waitForTimeout(3000);

  Object.assign(
    m,
    await page.evaluate(() => {
      const root = document.documentElement;
      const label = (el) => {
        const sec = el.closest("[data-section]")?.dataset.section || "";
        const txt = (el.getAttribute("aria-label") || el.textContent || el.querySelector("img")?.alt || "").trim().replace(/\s+/g, " ").slice(0, 40);
        return `${sec} ${el.tagName.toLowerCase()}[${el.getAttribute("data-reveal") ?? "stagger-item"}] "${txt}"`;
      };
      const targets = [...document.querySelectorAll("[data-reveal], [data-reveal-stagger] > *")].filter((el) => el.getClientRects().length);
      const running = document
        .getAnimations()
        .filter((a) => a.playState === "running" && a.timeline === document.timeline && a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.animationName || a.transitionProperty || "animation");
      return {
        motionClass: root.classList.contains("motion"),
        engineReady: "motionReady" in root.dataset,
        revealTargets: targets.length,
        byType: targets.reduce((acc, el) => {
          const k = el.getAttribute("data-reveal") || (el.parentElement?.hasAttribute("data-reveal-stagger") ? "stagger-item" : "rise");
          acc[k] = (acc[k] || 0) + 1;
          return acc;
        }, {}),
        parallax: document.querySelectorAll("[data-parallax]").length,
        notRevealed: targets.filter((el) => !el.classList.contains("is-in")).map(label).slice(0, 25),
        stillHidden: targets.filter((el) => parseFloat(getComputedStyle(el).opacity) < 0.99).map(label).slice(0, 25),
        // Long-running finite animations still going 3s after the last scroll (the hero autoplay bar and Ken Burns drift are expected).
        stillRunning: [...new Set(running)].slice(0, 15),
      };
    }),
  );
  m.cls = (await readVitals(page)).cls;
  m.lcp = lcp;
  if (frames) {
    await page.addStyleTag({ content: "[data-sticky]{position:relative!important;top:auto!important}" });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    // Same as the at-rest full shot: force sync decode, or off-screen photos can rasterise blank.
    await page.evaluate(async () => {
      for (const i of document.images) {
        i.decoding = "sync";
        i.loading = "eager";
      }
      await Promise.all([...document.images].filter((i) => i.getClientRects().length > 0).map((i) => Promise.race([i.decode().catch(() => null), new Promise((res) => setTimeout(res, 4000))])));
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(shots, `motion-${mw}-full.png`), fullPage: true });
  }
  report.motion = m;
  await ctx.close();
}

await browser.close();
server.close();

writeFileSync(join(shots, "report.json"), JSON.stringify(report, null, 1));
for (const [w, r] of Object.entries(report.widths)) {
  const problems = [
    r.horizontalScroll && "HORIZONTAL SCROLL",
    r.consoleErrors.length && `${r.consoleErrors.length} console errors`,
    r.pageErrors.length && `${r.pageErrors.length} JS errors`,
    r.failedRequests.length && `${r.failedRequests.length} failed requests`,
    r.brokenImages.length && `${r.brokenImages.length} broken images`,
    r.imagesMissingAlt.length && `${r.imagesMissingAlt.length} images without alt`,
    r.unnamedControls.length && `${r.unnamedControls.length} unnamed controls`,
    r.duplicateIds.length && `duplicate ids: ${r.duplicateIds.join(", ")}`,
    r.motionClassUnderReducedMotion && "reveals active under reduced motion",
  ].filter(Boolean);
  console.log(`${w}px: height ${r.pageHeight}, ${r.totalKB} KB loaded, CLS ${r.cls}, LCP ${r.lcp?.ms ?? "?"}ms, ${problems.length ? problems.join(" | ") : "no automatic problems"}`);
}
if (report.motion) {
  const m = report.motion;
  const problems = [
    !m.motionClass && m.revealTargets && "motion class missing (engine failed or timed out)",
    m.pageErrors.length && `${m.pageErrors.length} JS errors`,
    m.notRevealed.length && `${m.notRevealed.length} never revealed`,
    m.stillHidden.length && `${m.stillHidden.length} still transparent`,
    m.cls > 0.05 && `CLS ${m.cls}`,
  ].filter(Boolean);
  const types = Object.entries(m.byType).map(([k, v]) => `${v} ${k}`).join(", ") || "none";
  console.log(`motion @${m.width}px: ${m.revealTargets} reveal targets (${types}), ${m.parallax} parallax, CLS ${m.cls}, LCP ${m.lcp?.ms ?? "?"}ms, ${problems.length ? problems.join(" | ") : "all revealed"}`);
}
console.log(`screenshots + report.json in ${shots}`);
