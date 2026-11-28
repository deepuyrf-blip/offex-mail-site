/* Offex site gate — "site temporarily down" notice with the app download.
 *
 * App-only mode: while the gate is on, the site cannot be used in a browser
 * at all. The overlay covers the whole viewport, the page behind it cannot be
 * clicked, scrolled or focused, and there is no way to close it from the UI
 * (no close button, no backdrop click, no Escape). The only actions are
 * "Download the app" and the Instagram contact link.
 *
 * ONE SWITCH: set OFFEX_GATE to false (and redeploy) to bring the normal
 * site back on every page instantly. Nothing else needs to change.
 *
 * The gate is purely visual/pointer-based: it is appended to <body> as a
 * sibling of the page, so all page HTML and text stay in the document and
 * stay readable by crawlers. Nothing is removed, hidden with display:none,
 * redirected or marked noindex.
 */
(function () {
  "use strict";

  /* ---- configuration -------------------------------------------------- */
  var OFFEX_GATE = true;                        /* master switch        */
  var APK_URL = "/OffexStudio.apk";
  var APK_NAME = "OffexStudio.apk";
  var IG_URL = "https://instagram.com/offexyt";
  var IG_HANDLE = "@offexyt";

  if (!OFFEX_GATE) return;
  if (window.__offexGateMounted) return;
  window.__offexGateMounted = true;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function buildGate() {
    var root = el("div", "offex-gate");
    root.id = "offex-gate";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "offex-gate-title");
    root.setAttribute("aria-describedby", "offex-gate-desc");
    /* Inline safety net: the gate stays full-screen and on top even if the
       shared stylesheet fails to load. Everything else comes from gate.css. */
    root.style.cssText =
      "position:fixed;top:0;right:0;bottom:0;left:0;width:100%;height:100%;" +
      "z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;";

    var card = el("div", "offex-gate__card");

    var eyebrow = el("p", "offex-gate__eyebrow");
    eyebrow.appendChild(el("span", "offex-gate__dot"));
    eyebrow.appendChild(document.createTextNode("Maintenance notice"));

    var title = el("h2", "offex-gate__title", "Site temporarily down");
    title.id = "offex-gate-title";

    var desc = el(
      "p",
      "offex-gate__text",
      "Please download the app and enjoy \u2014 the same tools, no browser needed. The website stays offline until further notice."
    );
    desc.id = "offex-gate-desc";

    var cta = el("a", "offex-gate__cta");
    cta.href = APK_URL;
    cta.setAttribute("download", APK_NAME);
    cta.setAttribute("rel", "noopener");
    cta.appendChild(el("span", "offex-gate__cta-label", "Download the app"));
    cta.appendChild(
      el("span", "offex-gate__cta-meta", "Android \u00b7 version 8.0 \u00b7 15.9 MB")
    );

    var note = el(
      "p",
      "offex-gate__note",
      "Tap the button to install. Your browser may ask you to allow installs from this site."
    );

    var contact = el("div", "offex-gate__contact");
    contact.appendChild(el("span", "offex-gate__contact-text", "Need help? Message us on Instagram"));
    var ig = el("a", "offex-gate__ig", IG_HANDLE);
    ig.href = IG_URL;
    ig.target = "_blank";
    ig.rel = "noopener noreferrer";
    contact.appendChild(ig);

    card.appendChild(eyebrow);
    card.appendChild(title);
    card.appendChild(desc);
    card.appendChild(cta);
    card.appendChild(note);
    card.appendChild(contact);
    root.appendChild(card);

    /* Backdrop clicks are swallowed: nothing behind the gate is reachable. */
    root.addEventListener(
      "click",
      function (event) {
        if (event.target === root) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true
    );

    /* Touch scrolling outside the card is swallowed too, so the page behind
       cannot be scrolled with a finger on mobile. */
    root.addEventListener(
      "touchmove",
      function (event) {
        var inCard = card.contains(event.target);
        var scrollable = card.scrollHeight > card.clientHeight + 1;
        if (!inCard || !scrollable) {
          event.preventDefault();
        }
      },
      { passive: false }
    );

    return { root: root, card: card, cta: cta, ig: ig };
  }

  function trapFocus(event, parts) {
    if (event.key !== "Tab") return;
    var first = parts.cta;
    var last = parts.ig;
    var active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !parts.root.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !parts.root.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function lockScroll() {
    document.documentElement.classList.add("offex-gate-lock");
    if (document.body) document.body.classList.add("offex-gate-lock");
    /* Inline fallback for pages whose stylesheet loads late. */
    document.documentElement.style.overflow = "hidden";
    if (document.body) document.body.style.overflow = "hidden";
  }

  var parts = null;
  var observer = null;

  function mount() {
    parts = buildGate();
    document.body.appendChild(parts.root);
    lockScroll();

    /* Escape never closes the gate; it is captured before the page sees it. */
    document.addEventListener(
      "keydown",
      function (event) {
        if (event.key === "Escape" || event.key === "Esc" || event.keyCode === 27) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        trapFocus(event, parts);
      },
      true
    );

    /* Keep keyboard focus inside the gate. */
    document.addEventListener(
      "focusin",
      function (event) {
        if (parts.root.contains(event.target)) return;
        try {
          parts.cta.focus({ preventScroll: true });
        } catch (err) {
          /* focus is a nicety, not a requirement */
        }
      },
      true
    );

    try {
      parts.cta.focus({ preventScroll: true });
    } catch (err) {
      /* ignore */
    }

    /* If another script strips the overlay out or unlocks the page, restore it. */
    if (window.MutationObserver) {
      observer = new MutationObserver(function () {
        if (!document.getElementById("offex-gate")) {
          document.body.appendChild(parts.root);
        }
        lockScroll();
      });
      observer.observe(document.body, { childList: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
