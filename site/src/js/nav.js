// nav.js – header behaviour (owner: header). See BRIEF.md "JS contracts".
//  - Nav drawer below lg: [data-nav-toggle] (aria-expanded, aria-controls) opens [data-nav-drawer];
//    focus moves in and back, Escape / backdrop / close button close it, Tab is trapped, body scroll is locked.
//  - Phone search: [data-search-toggle] shows [data-search-panel] and focuses the input.
//  - Desktop menus: [data-nav-menu] <details> get hover intent, Escape, outside-click and focus-out closing.
//  - Sticky state on the header: data-scrolled once it is stuck; data-condensed (lg+) hides the nav row
//    while scrolling down and brings it back when scrolling up.
(function () {
  "use strict";

  var header = document.querySelector("[data-section='02-header']");
  if (!header) return;

  var root = document.documentElement;
  var mqLg = window.matchMedia("(min-width: 64rem)");
  var mqMd = window.matchMedia("(min-width: 48rem)");
  var mqHover = window.matchMedia("(hover: hover) and (pointer: fine)");
  var FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex='-1'])";

  function onChange(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn);
  }
  function isShown(el) {
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  /* ---------------------------------------------------------------- Drawer */
  var toggle = header.querySelector("[data-nav-toggle]");
  var drawer = toggle && document.getElementById(toggle.getAttribute("aria-controls"));
  if (!drawer) drawer = document.querySelector("[data-nav-drawer]");

  function drawerOpen() {
    return !!drawer && drawer.hasAttribute("data-open");
  }

  function lockScroll(lock) {
    if (lock) {
      var gap = window.innerWidth - root.clientWidth;
      root.style.overflow = "hidden";
      if (gap > 0) document.body.style.paddingRight = gap + "px";
    } else {
      root.style.overflow = "";
      document.body.style.paddingRight = "";
    }
  }

  function openDrawer() {
    if (!drawer || drawerOpen()) return;
    closeSearch(false);
    drawer.setAttribute("data-open", "");
    toggle.setAttribute("aria-expanded", "true");
    lockScroll(true);
    var first = drawer.querySelector("[data-nav-close]") || drawer.querySelector(FOCUSABLE);
    if (first) first.focus({ preventScroll: true });
  }

  function closeDrawer(restoreFocus) {
    if (!drawerOpen()) return;
    drawer.removeAttribute("data-open");
    toggle.setAttribute("aria-expanded", "false");
    lockScroll(false);
    if (restoreFocus && isShown(toggle)) toggle.focus({ preventScroll: true });
  }

  if (toggle && drawer) {
    toggle.addEventListener("click", function () {
      if (drawerOpen()) closeDrawer(true);
      else openDrawer();
    });

    drawer.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest("[data-nav-close]") || t.closest("[data-nav-backdrop]")) {
        closeDrawer(true);
      } else if (t.closest("a[href]")) {
        // Following a link: release the scroll lock before the browser navigates or jumps to an anchor.
        closeDrawer(false);
      }
    });

    // Keep Tab inside the open drawer.
    drawer.addEventListener("keydown", function (e) {
      if (e.key !== "Tab" || !drawerOpen()) return;
      var items = Array.prototype.filter.call(drawer.querySelectorAll(FOCUSABLE), isShown);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    // The drawer does not exist at lg and up.
    onChange(mqLg, function (e) {
      if (e.matches) closeDrawer(false);
    });
  }

  /* ---------------------------------------------------------- Phone search */
  var searchToggle = header.querySelector("[data-search-toggle]");
  var searchPanel = header.querySelector("[data-search-panel]");
  var searchInput = searchPanel && searchPanel.querySelector("input");

  function searchOpen() {
    return !!searchPanel && searchPanel.hasAttribute("data-open");
  }
  function openSearch() {
    if (!searchPanel) return;
    searchPanel.setAttribute("data-open", "");
    if (searchToggle) searchToggle.setAttribute("aria-expanded", "true");
    if (searchInput) searchInput.focus({ preventScroll: true });
  }
  function closeSearch(restoreFocus) {
    if (!searchOpen()) return;
    searchPanel.removeAttribute("data-open");
    if (searchToggle) searchToggle.setAttribute("aria-expanded", "false");
    if (restoreFocus && searchToggle && isShown(searchToggle)) searchToggle.focus({ preventScroll: true });
  }

  if (searchToggle && searchPanel) {
    searchToggle.addEventListener("click", function () {
      if (searchOpen()) closeSearch(true);
      else openSearch();
    });
    onChange(mqMd, function (e) {
      if (e.matches) closeSearch(false);
    });
  }

  /* -------------------------------------------------------- Desktop menus */
  var menus = Array.prototype.slice.call(header.querySelectorAll("[data-nav-menu]"));

  function closeMenus(except) {
    menus.forEach(function (d) {
      if (d !== except && d.open) d.open = false;
    });
  }

  menus.forEach(function (menu) {
    var item = menu.parentElement;
    var summary = menu.querySelector("summary");
    var timer = 0;

    menu.addEventListener("toggle", function () {
      if (menu.open) closeMenus(menu);
      else menu.removeAttribute("data-hover");
    });

    // Hover intent for mouse users; touch and keyboard use the native click/Enter toggle.
    item.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse" || !mqHover.matches) return;
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!menu.open) {
          menu.setAttribute("data-hover", "");
          menu.open = true;
        }
      }, 90);
    });
    item.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse") return;
      clearTimeout(timer);
      if (menu.hasAttribute("data-hover")) {
        timer = setTimeout(function () {
          menu.open = false;
        }, 200);
      }
    });

    // A click on a menu that hover already opened pins it open instead of closing it.
    summary.addEventListener("click", function (e) {
      if (e.detail > 0 && menu.open && menu.hasAttribute("data-hover")) {
        e.preventDefault();
        menu.removeAttribute("data-hover");
      }
    });

    // Tabbing out of a menu closes it.
    menu.addEventListener("focusout", function (e) {
      if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
    });
  });

  document.addEventListener("click", function (e) {
    menus.forEach(function (d) {
      if (d.open && !d.contains(e.target)) d.open = false;
    });
  });

  /* ---------------------------------------------------------------- Escape */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" && e.key !== "Esc") return;
    if (drawerOpen()) {
      closeDrawer(true);
      return;
    }
    if (searchOpen() && !mqMd.matches) {
      closeSearch(true);
      return;
    }
    menus.forEach(function (d) {
      if (!d.open) return;
      var hadFocus = d.contains(document.activeElement);
      d.open = false;
      if (hadFocus) d.querySelector("summary").focus();
    });
  });

  /* ---------------------------------------------------------- Sticky state */
  var navRow = header.querySelector(".header-nav");
  var lastY = window.scrollY;
  var ticking = false;
  var condensed = false;

  function setCondensed(on) {
    if (on === condensed) return;
    condensed = on;
    header.toggleAttribute("data-condensed", on);
    if (on) closeMenus(null);
  }

  function update() {
    ticking = false;
    var y = window.scrollY;
    var stuck = y > 0 && header.getBoundingClientRect().top <= 0.5;
    header.toggleAttribute("data-scrolled", stuck);

    var menuOpen = menus.some(function (d) {
      return d.open;
    });
    var navFocused = navRow && navRow.contains(document.activeElement);
    if (!mqLg.matches || y < 240 || menuOpen || navFocused) {
      setCondensed(false);
    } else if (y > lastY + 6) {
      setCondensed(true);
    } else if (y < lastY - 6) {
      setCondensed(false);
    }
    if (Math.abs(y - lastY) > 6 || y < 240) lastY = y;
  }

  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  onChange(mqLg, update);

  // Keyboard users tabbing into the hidden nav row bring it back.
  if (navRow) {
    navRow.addEventListener("focusin", function () {
      setCondensed(false);
    });
  }

  update();
})();
