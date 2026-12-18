// Accessibility helpers for the phone app. Runs once, watches the page, and keeps ARIA in step with what the
// app already does (sheets shown and hidden with the `hidden` attribute, picked buttons marked with class "on"),
// so app.js doesn't need to know about any of it.
(() => {
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])';
  const visible = (el) => !el.closest("[hidden]") && el.getClientRects().length > 0;

  // ---- sheets are dialogs: label them, move focus in, keep Tab inside, Escape closes, focus goes back after
  const opener = new WeakMap();
  const setupSheet = (sheet) => {
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    const h = sheet.querySelector("h2, h3");
    if (h) { h.id = h.id || sheet.id + "_title"; sheet.setAttribute("aria-labelledby", h.id); }
    const body = sheet.querySelector(".sheet-body");
    if (body && !body.hasAttribute("tabindex")) body.setAttribute("tabindex", "-1");
  };
  const openSheets = () => [...document.querySelectorAll(".sheet")].filter((s) => !s.hidden);
  const shown = (sheet) => {
    opener.set(sheet, document.activeElement);
    setTimeout(() => {
      const first = [...sheet.querySelectorAll(FOCUSABLE)].find(visible);
      const close = sheet.querySelector('[aria-label="Close"]');
      // start on the first real control, not the close button, when there is one
      const target = [...sheet.querySelectorAll(FOCUSABLE)].find((el) => visible(el) && el !== close) || first || sheet.querySelector(".sheet-body");
      target && target.focus({ preventScroll: true });
    }, 30);
  };
  const hidden = (sheet) => {
    const back = opener.get(sheet);
    if (back && document.contains(back) && visible(back)) back.focus({ preventScroll: true });
  };

  const sheets = document.querySelectorAll(".sheet");
  sheets.forEach((s) => { setupSheet(s); if (!s.hidden) shown(s); });
  new MutationObserver((ms) => ms.forEach((m) => {
    const s = m.target;
    if (!s.classList.contains("sheet")) return;
    s.hidden ? hidden(s) : shown(s);
  })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });

  document.addEventListener("keydown", (e) => {
    const open = openSheets();
    const top = open[open.length - 1];
    if (!top) return;
    if (e.key === "Escape") {
      const close = top.querySelector('[aria-label="Close"], [data-close]');
      if (close) { e.preventDefault(); close.click(); }
      return;
    }
    if (e.key !== "Tab") return;
    const items = [...top.querySelectorAll(FOCUSABLE)].filter(visible);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (!top.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---- picked buttons: the app marks them with class "on"; screen readers need aria-pressed / aria-current
  const sync = (b) => {
    if (b.tagName !== "BUTTON") return;
    const on = b.classList.contains("on");
    if (b.closest("#tabbar")) { on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); return; }
    if (b.closest(".seg, .chips")) b.setAttribute("aria-pressed", String(on));
  };
  document.querySelectorAll(".seg button, .chips button, #tabbar button").forEach(sync);
  new MutationObserver((ms) => ms.forEach((m) => {
    if (m.type === "attributes") sync(m.target);
    else m.addedNodes.forEach((n) => n.nodeType === 1 && (sync(n), n.querySelectorAll && n.querySelectorAll("button").forEach(sync)));
  })).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
})();
