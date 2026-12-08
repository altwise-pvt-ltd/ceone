# CEONE storefront: build brief

All build, review and fix agents work from this file. Read it in full before you touch anything.

## What we are building

This is the landing page of **CEONE**, a D2C storefront for CEONE Electronics Pvt. Ltd. (Wakad, Pune). CEONE sells LED lighting for **homes** (bulbs, rechargeable bulbs, downlights, 2×2 panels) and for **industry** (flood, highbay, street and solar street lights), and later switches. Every section has to show that CEONE serves both homes and industry.

It is built as static **HTML + Tailwind CSS v4**, converted from the approved pen.dev design. The page should look professional, elegant and calm, more refined than havells.com or orientelectric.com. Speed and reliability come next.

Quality bar: it should read as a finished premium storefront, not a template. Get these right:
- spacing rhythm and alignment;
- consistent type scale;
- crisp image crops;
- considered hover and focus states;
- a phone layout that has been properly designed, not just squeezed.

## Source of truth

| What | Where |
|---|---|
| Visual design, one PNG per section (1440 wide, scale 1) | `design-ref/png/<nodeId>.png` |
| Exact copy, structure, sizes and colours (pen.dev's raw Tailwind export) | `design-ref/sections/<nodeId>.html` |
| Whole raw export (absolute and bloated; a reference only, never copy its markup wholesale) | `design-ref/raw-export.html` |
| Images, with real pixel sizes | `src/assets/assets.json` |

The raw export is machine-generated. Its fixed pixel widths, `[white-space:nowrap]` everywhere, `box-border`, inline hex colours and `font-['Albert_Sans'...]` are **not** acceptable in the final markup. Rebuild each section with semantic HTML, the tokens below, and responsive layout. Use the export only for the copy and the measurements.

### Section map (file ↔ design node ↔ owner)

| Section file (`src/sections/`) | CSS file (`src/css/`) | Design ref | Owner (build phase) |
|---|---|---|---|
| `01-announcement.html` | `01-announcement.css` | `WsHQm` | header |
| `02-header.html` | `02-header.css` | `O4Aeav` | header (+ `src/js/nav.js`) |
| `03-hero.html` | `03-hero.css` | `n5aV4d` (slide 1), `L2J77J` (slide 2), `Uk7AD` (slide 3), `c8ffmV` (slide 4), `n7ZMo` (slide 5) | hero (+ `src/js/carousel.js`) |
| `04-promises.html` | `04-promises.css` | `FP2F9` | shop |
| `05-categories.html` | `05-categories.css` | `BVMHh` | shop |
| `06-bestsellers.html` | `06-bestsellers.css` | `wTF8A` | shop (+ `src/js/filters.js`) |
| `07-built-for-india.html` | `07-built-for-india.css` | `HS5o9` | story |
| `08-spaces.html` | `08-spaces.css` | `f4vQGS` | story |
| `09-bulk.html` | `09-bulk.css` | `Uw6Zg` | closing |
| `10-support.html` | `10-support.css` | `pD3KZ` | closing |
| `11-footer.html` | `11-footer.css` | `DXIJG` | closing |

**Shared files** are owned by the orchestrator and the "shared" fixer only. Section agents must not edit them:
- `src/index.html`: the template that includes the partials;
- `src/styles.css`: tokens and shared utilities;
- the motion engine, `src/css/motion.css` and `src/js/motion.js`;
- everything in `tools/`.

If you need a shared change, report it in your final message instead of making it.

## Tech rules

- **Tailwind v4, CSS-first.** Tokens live in `@theme` in `src/styles.css`.
  - The default Tailwind palette is **switched off**. Only these colours exist:

    | Token | Value |
    |---|---|
    | `canvas` | #F7F8FA, page background |
    | `surface` | #ECF1F7, tinted section background |
    | `ink` | #052952, headings and primary buttons |
    | `ink-hover` | #0A3A70 |
    | `body` | #475569, body text |
    | `blue` | #0262E1, accent, prices, links and icons |
    | `cyan` | #03CBF7, gradient partner, decorative only |
    | `blue-tint` | #E3EDFB, icon wells, chips, safe band |
    | `stone` | #94A3B8, decorative only, never for text under 18px |
    | `hairline` | ink at 12%, borders and dividers |
    | `night` | #0D0D0F, the one dark power-cut card |
    | `white`, `black`, `transparent`, `current` | |

    Use `bg-ink`, `text-body`, `border-hairline` and so on. Arbitrary hex values are not allowed. Opacity modifiers such as `bg-ink/60` are fine.
  - Font: Albert Sans, self-hosted. Use `font-sans`, which is the default.
- **Shared utilities** (defined in `src/styles.css`; use them, don't re-implement them):
  - `container-page`: max 1440px, 80px side padding on desktop, smaller on mobile.
  - `btn-primary` (ink fill), `btn-secondary` (1px ink outline), `btn-light` (white fill on photos), and `btn` as their base.
  - `eyebrow`: a gradient dash plus a 13px uppercase label. Use it on a `<p>` or `<span>`.
  - `h2`: the section title style, responsive 34→48px, weight 300.
  - `link-arrow`: a text link whose hairline turns into the brand gradient on hover. Add an arrow icon inside it.
  - `bg-brand-gradient`: the blue→cyan logo gradient. Use it sparingly: dashes, progress bars and thin accents.
  - `text-brand-gradient`: gradient text, as in the hero's "to factory floors."
- **Section-specific CSS** goes in your section's `src/css/<file>.css`. Only use it for what utilities can't express (keyframes, masks, complex gradients). Prefer utilities.
- **No frameworks and no CDNs.** Write vanilla JS in `src/js/*.js`; it is loaded with `defer` and must work without modules. Treat JS as progressive enhancement: without JS the page must still show slide 1 and all products.
- **Images:**
  - Use `<img>` with the real `width` and `height` from `assets.json`, and `decoding="async"`.
  - Below the fold, add `loading="lazy"`. The first hero slide's main image gets `fetchpriority="high"` and no lazy loading.
  - Photos come in two files. Use `srcset` with the **real** widths from `assets.json`; several "1600" files are really 1000px wide. Example: `srcset="assets/img/stadium-800.webp 800w, assets/img/stadium-1600.webp 1600w"`, plus a correct `sizes`.
  - Crop with `object-cover` and `object-position`, matching the crops in the design PNG.
  - Cutouts are transparent WebP product images; use `object-contain`.
  - Logo: `assets/logo/ceone-wordmark.webp` (640×160).
- **Icons:** inline SVG copied from `node_modules/lucide-static/icons/<name>.svg`.
  - Set `stroke-width` to 1.75, add `aria-hidden="true"`, and size them with `size-4`, `size-5` and so on.
  - Don't invent hand-drawn paths for standard icons. Custom drawn graphics, such as the voltage chart, are fine.
  - Find names with `ls node_modules/lucide-static/icons | grep <word>`.
  - For WhatsApp, which has no Lucide icon, use `message-circle`.
- **Links:** use planned routes so the React phase can wire them later, for example:
  - `/shop/home-lighting`, `/shop/industrial-lighting`, `/shop/led-bulbs`, `/products/<slug>`;
  - `/bulk-quote`, `/support/warranty`, `/cart`, `/account`, `/search`.

  Use in-page anchors where they make sense.

## Responsive

The design is desktop at 1440px. You must also design a tasteful layout for **390px (phone)**, **768px (tablet)** and **1024px**, with no horizontal page scroll at any width.

Patterns:
- Stack the columns.
- Turn product and category rows into horizontal `snap-x` rails on phones (the rail scrolls, the page doesn't).
- Use a slide-in drawer for the nav.
- Reduce heading sizes. Keep 44px minimum tap targets.

## Accessibility (WCAG 2.2 AA)

- **Structure:**
  - Landmarks: `header`, `nav`, `main`, `footer`.
  - Exactly one `h1`: hero slide 1's headline. The other slides use `h2`, or `p` with `role="heading"`. Each section has an `h2`.
  - Use buttons for actions and links for navigation.
- **Visible focus.** It is styled globally; don't remove outlines.
- **Contrast:**
  - Text needs at least 4.5:1, or 3:1 at 18px+ (or 14px+ bold).
  - Text on photos needs a scrim or a solid label card.
  - Never use `stone` for small text.
- **Alt text** describes the scene or product. Decorative images use `alt=""`.
- **`prefers-reduced-motion`:** no autoplay and no transitions beyond opacity.
- **Prices:**
  - Strikethrough MRP uses `<s>`, with a visually hidden "MRP" label.
  - Discounts read as words, for example "36% off".

## JS contracts (the screenshot tool and reviewers rely on these)

- Every section's root element has `data-section="<file stem>"`, e.g. `data-section="07-built-for-india"`.
- **Header:** if sticky, it carries `data-sticky`.
  - The mobile menu button has `data-nav-toggle` and `aria-expanded`, plus `aria-controls` pointing at the drawer, which has `data-nav-drawer`.
  - Escape and a click on the backdrop close the drawer. Focus moves into the drawer and returns to the button.
- **Hero carousel:**
  - Root `data-carousel`, with `aria-roledescription="carousel"` and an `aria-label`.
  - Slides are `data-carousel-slide`, each with `role="group"`, `aria-roledescription="slide"` and `aria-label="n of 5"`.
  - Tabs are `data-carousel-tab`, a visible control for each slide, showing the slide's short label as in the design's "Banner controls".
  - Arrows are `data-carousel-prev` and `data-carousel-next`. Add a pause/play button, `data-carousel-pause`.
  - Autoplay runs every ~7s, with the progress bar animating in `bg-brand-gradient`. It pauses on hover, focus and hidden tab, and stops entirely under reduced motion.
  - Left and right arrow keys work when focus is inside. Swipe works on touch.
  - Inactive slides must be `inert` or `hidden`, so they are not focusable.
- **Bestseller filters:** chips are `<button data-filter="all|home|industry|bulbs|downlights|flood">` with `aria-pressed`. Cards carry `data-tags="home bulbs"` and so on. Filtering hides non-matching cards and announces the count via an `aria-live="polite"` element.

## Motion: "lights up"

The client wants the page to feel elegant, expensive and rich. CEONE sells light, so content arrives the way a room comes up on a dimmer:
- slowly and softly;
- from dim and slightly out of focus, to clear;
- never bouncing, spinning or sliding in from the side.

Motion adds the journey only. **The at-rest state must stay pixel-identical to the design**: the reduced-motion screenshots must not change.

### Engine (shared, already built: don't fork it)

- `src/css/motion.css` holds the keyframes, reveal states and timing.
- `src/js/motion.js` is an IntersectionObserver that adds `.is-in` once.
- An inline script in `index.html` adds `.motion` to `<html>` before first paint, only when reduced motion is off. A 3s failsafe removes it if `motion.js` never loads.
- Without `.motion`, nothing is hidden. That covers reduced motion, no JS and print.
- Tokens:
  - `--ease-luxe`, `ease-luxe` in Tailwind: long expo-out, for every arrival and every slow hover;
  - `--ease-glide`: symmetric, for cross-fades and light sweeps;
  - `--motion-reveal` 1.1s, `--motion-title` 1.3s, `--motion-image` 1.6s, `--motion-stagger` 90ms, `--motion-rise` 28px;
  - keyframes you may reuse in section CSS: `ce-rise`, `ce-fade`, `ce-title`, `ce-line`, `ce-draw`, `ce-frame`, `ce-lights-on`, `ce-parallax`.

### Attribute contract

| Attribute | Use on | Effect |
|---|---|---|
| `data-reveal` | any block | Rises 28px and fades in, 1.1s |
| `data-reveal="title"` | h2 / section titles | Rises and clears from an 8px blur, 1.3s |
| `data-reveal="lines"` | display headings already split into lines | Each line rises out of a mask, 110ms apart. Markup: `<h1 data-reveal="lines"><span class="block"><span class="block">Line one</span></span>…</h1>`. The inner element must be block or inline-block. |
| `data-reveal="fade"` | quiet elements: logos, small print | Opacity only, 1.4s |
| `data-reveal="draw"` | rules, hairlines, progress lines | Draws from the left |
| `data-reveal="image"` | the overflow-hidden **frame** of a photo | **Signature "lights on":** the frame opens from a 6% inset crop. The `img` inside settles from 1.12× while its brightness comes up from 55%. |
| `data-reveal-stagger` | a list or grid container (not with `data-reveal` on the same element) | Its direct children rise one after another, 90ms apart (the 8th child onwards together) |
| `data-reveal-delay="1".."5"` | with either of the above | Adds 120ms steps, for sequencing within a section |
| `data-parallax` | an `absolute inset-0` **wrapper** around an `img`, inside an overflow-hidden frame | Scroll-linked drift of ±4% at 1.1× (CSS scroll timeline; no JS) |

Eyebrow dashes draw themselves in automatically when their block is revealed.

### Hover utilities (in `styles.css`)

- `btn-primary` and `btn-light` catch a light sweep (sheen) on hover.
- `btn-secondary` fills with ink rising from its base.
- `link-arrow`'s gradient rule now grows over 0.7s.
- `media-zoom`: put it on a card's `img`, with `group` on the card. The photo zooms to 1.04 over 1.2s on hover or keyboard focus. It replaces `motion-safe:group-hover:scale-[1.03] duration-500`.
- `spotlight`: put it on a product image frame (the positioned element with `bg-surface`), with `group` on the card. A soft pool of white light blooms behind the product cut-out on hover or focus.

### Choreography rules

1. Per section, one sequence at most: eyebrow → title (`delay 1`) → body (`delay 2`) → actions or list (`delay 3–4`), and media alongside. The whole section settles within about 1.8s.
2. Distances are 28px or less, scale 1.12 or less on reveals and 1.04 or less on hovers, blur 8px or less. Nothing rotates, bounces, or enters from the side.
3. Only animate `transform`, `opacity`, `filter` and `clip-path`:
   - no layout properties;
   - no scroll listeners: IntersectionObserver and CSS scroll timelines only;
   - no animation libraries;
   - no `will-change` left on.
4. Colour and opacity hovers run 300–400ms. Transform hovers run 0.7–1.2s with `ease-luxe`. Don't animate the header's position. Don't count up numbers or specs.
5. Use parallax on at most one or two large editorial photos per section. Never use it on product cut-outs or small images.
6. **Above the fold, including the hero, never depends on motion.js:**
   - use pure CSS that starts within about 100ms of first paint;
   - LCP images never start transparent or clipped, so use lights-on (brightness and scale) only.
   - Carousel slides animate their content each time they become active, keyed on `[data-carousel-slide]:not([inert])`. Don't use `data-reveal` inside slides.
7. Reduced motion means no reveals, parallax, Ken Burns or transform hovers. Fades and colour changes of 200ms or less are fine.
8. Interactive elements are never hidden for more than about 400ms after they enter the viewport. Focus order and click targets are unaffected.

### Verify

Run `node tools/shoot.mjs --tag <tag> --widths 1440,390 --sections <yours> --motion`.

- `motion-<w>-load-t*.png` is the first 2.6s after load.
- `motion-<w>-<section>-t0150/0500/1600.png` shows each section just after it scrolls into view.
- The printed `motion @…` line and `report.json › motion` must show:
  - `all revealed`;
  - CLS 0;
  - no new JS errors.
- The section shots at rest must still match the design.

Use `--motion-width 390` for the phone pass.

## Content rules

- Copy comes from the design, verbatim. Fix only real typos, and say so in your report.
- **Never** mention Orion, Orion Industries or any third party's name, logo or contact details. The images come from a supplier catalogue, so don't add captions that credit anyone.
- Prices, MRPs, ratings, review counts, the ₹499 free-delivery threshold, warranty terms and pack offers are **placeholders until the client confirms them**.
  - Keep them as in the design, and mark each element with `data-placeholder="price|rating|offer|policy"` so they can be found before launch.
  - Don't invent new numbers.
- Product specs (90–300V, 4KV/10KV surge, IP66, 4–4.5 hr LiFePO4 backup, 440V test, >90% efficiency, PF >0.9, wattage ranges) come from the catalogue. Keep them exactly.
- Use Indian conventions: ₹ with Indian digit grouping (₹1,500; ₹1,25,000), "metres", and English (India) spelling: colour, centre.

## Deploy (Vercel)

`site/` is a self-contained Vercel project. Everything is in `vercel.json`:
- the framework is "Other";
- install runs `npm ci`, the build runs `npm run build`, and the output folder is `dist/`;
- clean URLs are on;
- versioned CSS and JS, and the fonts, are cached for a year; images for a week;
- baseline security headers.

The build does the production work itself:
- asset paths are root-relative;
- `styles.css` and the scripts get `?v=<hash>`;
- `{{site}}` placeholders become the production origin, from `SITE_URL`, else Vercel's `VERCEL_PROJECT_PRODUCTION_URL`. That gives absolute canonical, social-share and JSON-LD URLs;
- `robots.txt` and `sitemap.xml` are written;
- `src/404.html` is served for every unknown path. Many nav links point at pages that aren't built yet, so this page sends visitors back to the range.

Deploy from `site/` only: never the parent CEONE folder, which holds the supplier catalogue and private documents. `.vercelignore` keeps previews, reports and design references out of the upload.
- CLI: `npx vercel` for a preview, `npx vercel --prod` for production.
- Git: make `site/` its own repository and import it in Vercel. The Root Directory is the repository root.

Once a custom domain is live, set `SITE_URL` (for example `https://www.ceone.in`) in the Vercel project's environment variables so canonical URLs use it. The share card is `src/assets/img/og-cover.jpg`; regenerate it with `npm run og-card`.

## Commands (run from `site/`)

| Command | What it does |
|---|---|
| `node tools/build.mjs --out .preview/<your-tag>` | Builds a private preview. Pick a unique tag, e.g. `build-hero`, `fix-r2-shop`, `review-r1-design`. |
| `node tools/shoot.mjs --tag <your-tag>` | Builds the preview, serves it over local HTTP, and takes screenshots in headless Edge at 1440 and 390px. |
| `npm run build` | The production build into `dist/`. Only the final ship step runs this. |

The screenshot tool's options:
- `--widths 1440,768,390` adds the tablet width.
- `--sections 03-hero,04-promises` limits screenshots to those sections.
- `--motion` saves motion frame strips. See Motion › Verify.

It writes to `.preview/<tag>/shots/`:
- `<w>-<section>.png`. Tall sections are split into `-partN`.
- `<w>-full.png`, the whole page at 1440.
- `<w>-hero-slide-<n>.png`, one per carousel tab.
- `<w>-nav-open.png`, the phone menu open.
- `report.json`, the automatic checks: horizontal scroll, overflowing elements, broken images, images without alt or size, unnamed controls, duplicate ids, heading outline, small text, JS and console errors, files and KB loaded, CLS and LCP.
- `report.json › motion`, from a second pass with motion allowed: reveal targets by type, any that never revealed or stayed transparent, CLS and LCP.

Section shots are taken with reduced motion, so they show the page at rest.

Look at your screenshots with the Read tool and compare them side by side with `design-ref/png/<nodeId>.png`. A missing partial makes the build print `MISSING PARTIALS`. That is expected while other agents are still building theirs; ignore other sections' gaps.

Never edit `design-ref/` or `node_modules/`. Never write outside `site/`.
