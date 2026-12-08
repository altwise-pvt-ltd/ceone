// filters.js – Bestsellers filter chips (section 06-bestsellers). Progressive enhancement: without JS every card stays visible.
// Contract (BRIEF.md): chips are <button data-filter="all|home|industry|bulbs|downlights|flood" aria-pressed>,
// cards carry data-tags="home bulbs" etc., and the visible count is announced through an aria-live="polite" element.
// Motion (styles in src/css/06-bestsellers.css): a card shown again by a filter holds data-entering for one frame, then
// fades in and rises (--enter-delay steps them 60ms apart), and is marked data-settled so it never replays its scroll
// reveal (display:none restarts CSS animations).
// Also toggles the wishlist hearts ([data-wishlist], aria-pressed) so the control gives feedback until the React phase wires it.
(function () {
  "use strict";

  var root = document.querySelector('[data-section="06-bestsellers"]');
  if (!root) return;

  var chips = Array.prototype.slice.call(root.querySelectorAll("button[data-filter]"));
  var cards = Array.prototype.slice.call(root.querySelectorAll("[data-tags]"));
  var status = root.querySelector("[data-filter-status]") || root.querySelector('[aria-live="polite"]');
  var rail = cards.length ? cards[0].parentElement : null;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function labelOf(chip) {
    // The chip holds a hidden bold copy of its label (to stop width jumps), so read the first span only.
    var first = chip.querySelector("span");
    return ((first || chip).textContent || "").replace(/\s+/g, " ").trim();
  }

  function matches(card, filter) {
    if (filter === "all") return true;
    var tags = (card.getAttribute("data-tags") || "").split(/\s+/);
    return tags.indexOf(filter) !== -1;
  }

  function fadeIn(card, step) {
    // A quiet fade and short rise (CSS: 06-bestsellers.css); a fade only under reduced motion.
    // display:none restarts CSS animations, so mark the card settled: it must not replay its scroll reveal.
    card.setAttribute("data-settled", "");
    card.style.setProperty("--enter-delay", step * 60 + "ms");
    card.setAttribute("data-entering", "");
    // Force a style flush so the transition starts from the entering state.
    void card.offsetWidth;
    requestAnimationFrame(function () {
      card.removeAttribute("data-entering");
    });
  }

  function apply(filter, announce) {
    var shown = 0;
    var entering = 0;
    cards.forEach(function (card) {
      var show = matches(card, filter);
      if (show) {
        shown++;
        if (card.hidden) {
          card.hidden = false;
          if (announce) fadeIn(card, entering++);
        }
      } else {
        card.hidden = true;
      }
    });

    var active = null;
    chips.forEach(function (chip) {
      var on = chip.getAttribute("data-filter") === filter;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) active = chip;
    });

    // On phones the cards sit in a horizontal rail: bring it back to the first card.
    if (announce && rail && rail.scrollLeft > 0) {
      if (typeof rail.scrollTo === "function") rail.scrollTo({ left: 0, behavior: reduceMotion ? "auto" : "smooth" });
      else rail.scrollLeft = 0;
    }

    if (announce && status) {
      var noun = shown === 1 ? "product" : "products";
      var label = active && filter !== "all" ? ": " + labelOf(active) : "";
      status.textContent = "Showing " + shown + " " + noun + label + ".";
    }
  }

  if (chips.length && cards.length) {
    var initial = chips.filter(function (c) {
      return c.getAttribute("aria-pressed") === "true";
    })[0];
    apply(initial ? initial.getAttribute("data-filter") : "all", false);

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        apply(chip.getAttribute("data-filter"), true);
        // Keep the pressed chip in view when the chip row scrolls on phones.
        if (chip.scrollIntoView && chip.parentElement && chip.parentElement.parentElement.scrollWidth > chip.parentElement.parentElement.clientWidth) {
          chip.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
        }
      });
    });
  }

  Array.prototype.slice.call(root.querySelectorAll("button[data-wishlist]")).forEach(function (btn) {
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  });
})();
