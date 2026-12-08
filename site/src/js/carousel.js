// carousel.js – hero carousel (03-hero). Progressive enhancement: without it, slide 1 shows and the controls are hidden.
//
// Contract (BRIEF.md › JS contracts › Hero carousel):
//   [data-carousel]           root, aria-roledescription="carousel" + aria-label
//   [data-carousel-viewport]  wrapper of the slides (aria-live is managed here)
//   [data-carousel-slide]     role="group", aria-roledescription="slide", aria-label="n of 5"; inactive ones get `inert`
//   [data-carousel-tab]       one button per slide (aria-current marks the active one)
//   [data-carousel-prev] / [data-carousel-next] / [data-carousel-pause]
//
// Autoplay (~7 s) runs only without prefers-reduced-motion. The interval is the CSS progress animation on the active
// tab (03-hero.css); its `animationend` advances the slide, so pausing the animation pauses the timer exactly.
// State attributes on the root: data-autoplay (autoplay available), data-paused (progress frozen: hover, keyboard
// focus, hidden tab or the user's pause), data-user-paused (pause button pressed; swaps its icon; also freezes the
// photos' slow drift).
// State attributes on slides, for the "lights up" intro in 03-hero.css: data-carousel-leaving (the outgoing slide, for
// the length of the cross-fade, so its animations keep running beneath the incoming one instead of snapping back) and
// data-carousel-arrived (the slide entered through a change, so its intro waits for the cross-fade to show).
(function () {
  "use strict";

  var INTERVAL_MS = 7000;
  var CROSSFADE_MS = 1000; // matches the slide opacity transition in 03-hero.css
  var SWIPE_MIN_PX = 40;

  function setFlag(el, name, on) {
    if (on) el.setAttribute(name, "");
    else el.removeAttribute(name);
  }

  function isKeyboardFocus(el) {
    try {
      return el.matches(":focus-visible");
    } catch (e) {
      return true;
    }
  }

  function initCarousel(root) {
    var slides = Array.prototype.slice.call(root.querySelectorAll("[data-carousel-slide]"));
    if (slides.length < 2) return;

    var tabs = Array.prototype.slice.call(root.querySelectorAll("[data-carousel-tab]"));
    var viewport = root.querySelector("[data-carousel-viewport]") || slides[0].parentElement;
    var prevBtn = root.querySelector("[data-carousel-prev]");
    var nextBtn = root.querySelector("[data-carousel-next]");
    var pauseBtn = root.querySelector("[data-carousel-pause]");
    var reducedMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

    var count = slides.length;
    var index = 0;
    for (var k = 0; k < count; k++) {
      if (!slides[k].hasAttribute("inert")) {
        index = k;
        break;
      }
    }

    var userPaused = false;
    var hold = { hover: false, focus: false, hidden: document.hidden === true };

    root.style.setProperty("--hero-interval", INTERVAL_MS + "ms");

    function render() {
      slides.forEach(function (slide, i) {
        setFlag(slide, "inert", i !== index);
      });
      tabs.forEach(function (tab, i) {
        tab.setAttribute("aria-current", i === index ? "true" : "false");
      });
    }

    function updatePlayState() {
      var autoplay = !reducedMotion.matches;
      var held = hold.hover || hold.focus || hold.hidden;
      setFlag(root, "data-autoplay", autoplay);
      setFlag(root, "data-user-paused", autoplay && userPaused);
      setFlag(root, "data-paused", autoplay && (userPaused || held));
      // Announce slide changes only when they are not automatic (WAI-ARIA APG carousel pattern).
      viewport.setAttribute("aria-live", autoplay && !userPaused && !held ? "off" : "polite");
      if (pauseBtn) pauseBtn.setAttribute("aria-label", userPaused ? "Play slideshow" : "Pause slideshow");
    }

    // Hand-over between two slides. A slide coming back while it is still fading out keeps its running animations
    // (restarting them would flash it dim); one arriving fresh is marked so its intro waits for the cross-fade.
    var leaveTimers = [];
    function handOver(from, to) {
      var leaving = slides[from];
      var arriving = slides[to];
      clearTimeout(leaveTimers[to]);
      if (!arriving.hasAttribute("data-carousel-leaving")) arriving.setAttribute("data-carousel-arrived", "");
      arriving.removeAttribute("data-carousel-leaving");
      leaving.setAttribute("data-carousel-leaving", "");
      clearTimeout(leaveTimers[from]);
      leaveTimers[from] = setTimeout(function () {
        leaving.removeAttribute("data-carousel-leaving");
      }, CROSSFADE_MS + 100);
    }

    // fromUser: a click, key or swipe (autoplay never moves focus, so it can't scroll the page back to the hero).
    function goTo(target, focusTab, fromUser) {
      var next = ((target % count) + count) % count;
      var active = document.activeElement;
      var focusWasInSlide = !!active && slides[index].contains(active);
      if (next !== index) {
        handOver(index, next);
        index = next;
        render();
      }
      // The previous slide is now inert; never leave keyboard focus stranded inside it.
      if (fromUser !== false && (focusTab || focusWasInSlide) && tabs[index] && tabs[index] !== active) tabs[index].focus();
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        goTo(i);
      });
    });
    if (prevBtn)
      prevBtn.addEventListener("click", function () {
        goTo(index - 1);
      });
    if (nextBtn)
      nextBtn.addEventListener("click", function () {
        goTo(index + 1);
      });
    if (pauseBtn)
      pauseBtn.addEventListener("click", function () {
        userPaused = !userPaused;
        updatePlayState();
      });

    // Autoplay tick: the active tab's progress bar finished filling.
    root.addEventListener("animationend", function (e) {
      if (e.animationName !== "hero-progress") return;
      if (!tabs[index] || !tabs[index].contains(e.target)) return;
      goTo(index + 1, false, false);
    });

    // Keyboard: Left/Right anywhere inside the carousel; Home/End on the tabs.
    root.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (t && t.closest && t.closest("input, textarea, select, [contenteditable]")) return;
      var tabIndex = tabs.indexOf(t);
      var onTab = tabIndex > -1;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        // From a tab, move relative to that tab (it may not be the active one yet).
        goTo((onTab ? tabIndex : index) + (e.key === "ArrowRight" ? 1 : -1), onTab);
      } else if (onTab && (e.key === "Home" || e.key === "End")) {
        e.preventDefault();
        goTo(e.key === "Home" ? 0 : count - 1, true);
      }
    });

    // Pause while a mouse is over the carousel, while keyboard focus is inside it, and while the tab is hidden.
    root.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse") return;
      hold.hover = true;
      updatePlayState();
    });
    root.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse") return;
      hold.hover = false;
      updatePlayState();
    });
    root.addEventListener("focusin", function (e) {
      hold.focus = isKeyboardFocus(e.target);
      updatePlayState();
    });
    root.addEventListener("focusout", function (e) {
      if (e.relatedTarget && root.contains(e.relatedTarget)) return;
      hold.focus = false;
      updatePlayState();
    });
    document.addEventListener("visibilitychange", function () {
      hold.hidden = document.hidden === true;
      updatePlayState();
    });

    // Swipe (touch and pen). The viewport has touch-action: pan-y, so vertical scrolling stays native.
    var start = null;
    viewport.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" || !e.isPrimary) return;
      start = { x: e.clientX, y: e.clientY };
    });
    viewport.addEventListener("pointerup", function (e) {
      if (!start) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.2) goTo(index + (dx < 0 ? 1 : -1));
    });
    viewport.addEventListener("pointercancel", function () {
      start = null;
    });

    if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", updatePlayState);
    else if (reducedMotion.addListener) reducedMotion.addListener(updatePlayState);

    render();
    updatePlayState();
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-carousel]"), initCarousel);
})();
