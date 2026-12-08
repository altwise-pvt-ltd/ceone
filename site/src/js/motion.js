// CEONE motion engine (BRIEF.md › Motion). Reveals [data-reveal] elements and [data-reveal-stagger] groups once,
// as they come into view, by adding .is-in. Every animation lives in CSS (src/css/motion.css).
// The inline script in <head> adds .motion to <html> only when reduced motion is off; without it nothing is hidden,
// and it removes .motion again if this file hasn't marked itself ready within a few seconds.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains("motion")) return;
  if (!("IntersectionObserver" in window)) {
    root.classList.remove("motion");
    return;
  }
  root.dataset.motionReady = "";

  const pending = new Set(document.querySelectorAll("[data-reveal], [data-reveal-stagger]"));

  const show = (el) => {
    el.classList.add("is-in");
    if (el.hasAttribute("data-reveal-stagger")) for (const child of el.children) child.classList.add("is-in");
    pending.delete(el);
    io.unobserve(el);
  };

  // Start a reveal once the element's top is a little way into the viewport, so the visitor sees it happen.
  // Anything already scrolled past (restored scroll position) is revealed straight away.
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting || e.boundingClientRect.bottom < 0) show(e.target);
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  pending.forEach((el) => io.observe(el));

  // Tall screens: anything already well inside the first viewport at load is revealed now, even below the -12% line,
  // so it never sits there as an empty band until the first scroll. The 48px margin keeps 1440×900 as it was.
  requestAnimationFrame(() => {
    for (const el of [...pending]) {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight - 48 && r.bottom > 0) show(el);
    }
  });

  // Content in the last strip of the page can never cross the -12% line, so reveal whatever is on screen
  // once the bottom of the page is reached.
  const end = document.createElement("div");
  end.setAttribute("aria-hidden", "true");
  end.style.cssText = "height:1px;margin-top:-1px;pointer-events:none";
  document.body.append(end);
  new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    for (const el of [...pending]) if (el.getBoundingClientRect().top < innerHeight) show(el);
  }).observe(end);

  // Printing, or reduced motion switched on mid-visit: show everything at once.
  const showAll = () => [...pending].forEach(show);
  addEventListener("beforeprint", showAll);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (m) => {
    if (!m.matches) return;
    showAll();
    root.classList.remove("motion");
  });
})();
