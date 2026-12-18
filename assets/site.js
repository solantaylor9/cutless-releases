// Shared bits for every page: theme, nav, scroll reveals, sliding pills, download links, captions.
const SITE = {
  // Where the Windows installer lives. Absolute, so it keeps working after the move to a custom domain.
  download: "https://github.com/solantaylor9/cutless-releases/releases/latest/download/CutlessSetup.exe",
  // Shown in the Terms, Privacy and Refunds pages and the footer. Must match the name on your Paddle account.
  legalName: "Solan Taylor",
  supportEmail: "support@cutlesseditor.com",
  // Mailing address shown in the Terms and Privacy pages. Use a PO box or virtual mailbox instead of a home address.
  // Leave address blank ("") to hide it: the pages then give only the support email.
  address: "2255 Cutter Dr, Gastonia, NC",
  zip: "28054",
  // Prices (keep in step with Paddle and server/README.md)
  prices: { month: 5.99, year: 57 },
  // Set to the account page once Paddle is approved. Blank keeps "Coming soon" on the buy buttons.
  sellPro: false,
  // false = pre-launch: download buttons say "Coming soon" and the account page doesn't sign in yet.
  launched: false,
};

(() => {
  const root = document.documentElement;
  root.classList.remove("no-js");
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // Motion: follows the system "reduce motion" setting, and the Pause animations button in the nav can stop
  // every looping animation on the site (WCAG 2.2.2). REDUCED_MOTION is live, so loops check it each tick.
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let still = reduce;
  try { const m = localStorage.getItem("cutless_motion"); if (m === "off") still = true; else if (m === "on") still = false; } catch {}
  root.classList.toggle("still", still);
  try { root.classList.toggle("still-user", localStorage.getItem("cutless_motion") === "off"); } catch {}
  // MOTION_PAUSED: the visitor pressed Pause, which also stops the hero demo that plays even with reduce motion on
  Object.defineProperty(window, "MOTION_PAUSED", { configurable: true, get: () => root.classList.contains("still-user") });
  Object.defineProperty(window, "REDUCED_MOTION", { configurable: true, get: () => root.classList.contains("still") });
  document.querySelectorAll(".nav-end").forEach((end) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "icon-btn motion-btn";
    const paint = () => {
      const off = root.classList.contains("still");
      b.setAttribute("aria-pressed", String(off));
      b.setAttribute("aria-label", "Pause animations");
      b.title = off ? "Animations paused. Click to play them" : "Pause animations";
      b.innerHTML = off
        ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>';
    };
    paint();
    b.addEventListener("click", () => {
      const off = !root.classList.contains("still");
      root.classList.toggle("still", off);
      root.classList.toggle("still-user", off);
      try { localStorage.setItem("cutless_motion", off ? "off" : "on"); } catch {}
      document.querySelectorAll(".motion-btn").forEach((x) => x._paint && x._paint());
      dispatchEvent(new CustomEvent("cutless-motion", { detail: { paused: off } }));
    });
    b._paint = paint;
    end.prepend(b);
  });

  // ---- theme toggle (the head snippet already set the class before paint)
  $$("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    const dark = !root.classList.contains("dark");
    root.classList.toggle("dark", dark);
    try { localStorage.setItem("cutless_theme", dark ? "dark" : "light"); } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#141416" : "#F6F2EA");
  }));

  // ---- nav
  const nav = document.querySelector(".nav");
  if (nav) {
    const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    const menu = nav.querySelector(".menu-btn");
    if (menu) {
      menu.setAttribute("aria-expanded", "false");
      const links = nav.querySelector(".nav-links");
      if (links) { links.id = links.id || "nav-links"; menu.setAttribute("aria-controls", links.id); }
      menu.addEventListener("click", () => menu.setAttribute("aria-expanded", String(nav.classList.toggle("open"))));
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && nav.classList.contains("open")) { nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); menu.focus(); }
      });
    }
    $$(".nav-links a", nav).forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); menu?.setAttribute("aria-expanded", "false"); }));
    // every page opens at the top; a nav link to the page you are on scrolls back to the top
    const top = () => { if (!location.hash) scrollTo(0, 0); };
    top(); addEventListener("load", top); addEventListener("pageshow", top);
    $$(".nav-links a, a.brand", document).forEach((a) => a.addEventListener("click", (e) => {
      const u = new URL(a.href, location.href);
      if (u.pathname === location.pathname && !u.hash) { e.preventDefault(); scrollTo({ top: 0, behavior: REDUCED_MOTION ? "auto" : "smooth" }); }
    }));
  }

  // ---- split headlines into words that slide up (keeps <i>, <br> and .scribble intact)
  $$(".split").forEach((h) => {
    let i = 0;
    const wrap = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(" "); return; }
            const w = document.createElement("span"); w.className = "w";
            const inner = document.createElement("span"); inner.textContent = part; inner.style.setProperty("--i", i++);
            w.append(inner); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR" && n.tagName !== "svg") {
          if (n.classList.contains("scribble")) {
            // wrap the whole element as one moving piece so italics and underlines stay whole
            const w = document.createElement("span"); w.className = "w";
            const inner = document.createElement("span"); inner.style.setProperty("--i", i++);
            n.replaceWith(w); inner.append(n); w.append(inner);
            w.style.overflow = "visible";
          } else wrap(n);
        }
      });
    };
    wrap(h);
  });

  // ---- reveal on scroll
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -8% 0px", threshold: .12 });
  $$(".rv, .split, .scribble, [data-reveal]").forEach((el) => io.observe(el));
  // stagger children
  $$("[data-stagger]").forEach((p) => [...p.children].forEach((c, k) => { c.classList.add("rv"); c.style.setProperty("--d", k * 90 + "ms"); io.observe(c); }));

  // ---- segmented switches with a sliding pill
  window.initSeg = (seg) => {
    if (!seg.querySelector(".pill")) seg.insertAdjacentHTML("afterbegin", '<span class="pill" aria-hidden="true"></span>');
    const pill = seg.querySelector(".pill");
    const place = () => { const on = seg.querySelector("button.on") || seg.querySelector("button"); if (!on) return;
      pill.style.width = on.offsetWidth + "px"; pill.style.transform = `translateX(${on.offsetLeft}px)`; };
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || b.classList.contains("on")) return;
      $$("button", seg).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
      place();
      seg.dispatchEvent(new CustomEvent("pick", { detail: b.dataset.v }));
    });
    new ResizeObserver(place).observe(seg); place();
    return place;
  };
  $$(".seg").forEach(initSeg);

  // ---- download buttons. On a phone they share the link for later instead (Cutless runs on Windows).
  const mobile = /iPhone|iPad|Android/.test(navigator.userAgent);
  $$("[data-dl]").forEach((b) => {
    if (!SITE.launched) {
      b.removeAttribute("href"); b.setAttribute("aria-disabled", "true"); b.classList.add("soon");
      const label = b.querySelector(".lbl"), sub = b.querySelector(".sub");
      if (label) label.textContent = "Coming soon"; else b.textContent = "Coming soon";
      if (sub) sub.textContent = "Windows 10 or 11 · launching soon";
      return;
    }
    b.href = SITE.download;
    if (!mobile) return;
    const label = b.querySelector(".lbl"), sub = b.querySelector(".sub");
    if (label) label.textContent = "Send this to my PC";
    if (sub) sub.textContent = "Cutless runs on Windows";
    b.addEventListener("click", async (e) => {
      e.preventDefault();
      const url = location.origin + location.pathname.replace(/[^/]*$/, "");
      try {
        if (navigator.share) await navigator.share({ title: "Cutless", text: "Download Cutless on my PC", url });
        else { await navigator.clipboard.writeText(url); if (sub) sub.textContent = "Link copied. Open it on your PC."; }
      } catch {}
    });
  });

  // ---- fill business details everywhere they appear
  $$("[data-cfg]").forEach((el) => {
    const v = SITE[el.dataset.cfg];
    if (v) { el.textContent = v; if (el.tagName === "A" && el.dataset.cfg === "supportEmail") el.href = "mailto:" + v; }
    else { el.classList.add("fill-me"); }
  });
  // a part that only makes sense with a setting (like the mailing address) disappears when that setting is blank
  $$("[data-if]").forEach((el) => { if (!SITE[el.dataset.if]) el.hidden = true; });
  $$("[data-year]").forEach((el) => el.textContent = new Date().getFullYear());
})();

// ---- captions: the five looks from the app's "Pick a style" step, plus My brand
class Caption {
  // el: an element inside a screen. words: array of strings. style: bold|bouncy|clean|one|calm|brand
  constructor(el, words, style = "bold") { this.el = el; this.words = words; this.style = style; this.i = -1; this.fixes = {}; this.set(style); }
  set(style) { this.style = style; this.el.className = "cap " + style; this.i = -1; }
  fix(index, text) { this.words[index] = text; this.i = -1; }
  show(i) {
    if (i === this.i) return; this.i = i;
    const w = this.words, s = this.style;
    const esc = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    let from = 0, to = w.length;
    if (s === "one") { from = i; to = i + 1; }
    else if (s === "bouncy") { from = i - (i % 2); to = from + 2; }
    else { from = i - (i % 4); to = Math.min(w.length, from + 4); }
    const html = [];
    for (let k = from; k < to; k++) {
      if (k < 0 || k >= w.length) continue;
      const cls = k === i ? "cw now" : k < i ? "cw said" : "cw";
      if (s === "bouncy" && k > i) continue;
      html.push(`<span class="${cls}" data-k="${k}">${esc(w[k])}</span>`);
    }
    this.el.innerHTML = s === "clean" ? `<span class="box">${html.join(" ")}</span>` : html.join(" ");
  }
}
window.Caption = Caption;
