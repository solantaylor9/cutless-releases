// Pricing page: monthly / yearly switch and the buy button.
(() => {
  const $ = (id) => document.getElementById(id);
  const P = SITE.prices;
  if (!$("billSeg")) return;   // the comparison also lives on the Features page, which has no plans
  let plan = new URLSearchParams(location.search).get("plan") === "year" ? "year" : "month";
  function show() {
    const amt = $("proAmt");
    amt.textContent = plan === "year" ? "$" + P.year : "$" + P.month.toFixed(2);
    amt.classList.remove("tick"); void amt.offsetWidth; amt.classList.add("tick");
    $("proUnit").textContent = plan === "year" ? "/ year" : "/ month";
    $("proNote").textContent = plan === "year" ? `About $${(P.year / 12).toFixed(2)} a month, billed yearly. Save 20%.` : "Billed monthly. Cancel anytime.";
    const b = $("buyBtn");
    b.href = "../account/index.html?plan=" + plan;
    if (SITE.sellPro) { b.removeAttribute("aria-disabled"); b.querySelector(".lbl").textContent = plan === "year" ? "Get Pro yearly" : "Get Pro monthly"; }
  }
  const seg = $("billSeg");
  seg.addEventListener("pick", (e) => { plan = e.detail; show(); });
  if (plan === "year") seg.querySelector('[data-v="year"]').click();
  show();
})();
// count the setting numbers up when they come on screen
(() => {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const el = e.target, to = +el.dataset.count, t0 = performance.now();
    if (REDUCED_MOTION) return;
    const step = (now) => { const k = Math.min(1, (now - t0) / 1400); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  document.querySelectorAll("[data-count]").forEach((el) => io.observe(el));
})();
// Simple vs Advanced spec sheet: tabs per area, a meter, and a check grid of every setting.
(() => {
  const spec = document.getElementById("spec"); if (!spec) return;
  const areas = [...document.querySelectorAll(".areas .area")].map((a) => ({
    ico: a.querySelector(".area-ico").textContent, name: a.querySelector(".area-name b").textContent,
    blurb: a.querySelector(".area-blurb")?.textContent || "",
    simple: [...a.querySelectorAll(".col.simple li:not(.none)")].map((l) => l.textContent),
    adv: [...a.querySelectorAll(".col.adv li:not(.all)")].map((l) => l.textContent),
  }));
  if (!areas.length) return;
  document.querySelector(".areas").hidden = true; document.querySelector(".areas-head").hidden = true; spec.hidden = false;
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const tabs = document.getElementById("specTabs"), panel = document.getElementById("specPanel");
  tabs.innerHTML = areas.map((a, i) => `<button role="tab" data-i="${i}" aria-selected="${i === 0}"><span class="t-ico">${esc(a.ico)}</span><span class="t-name">${esc(a.name)}</span><span class="t-n mono">${a.simple.length}<i>→</i>${a.simple.length + a.adv.length}</span></button>`).join("")
    + '<span class="t-pill" aria-hidden="true"></span>';
  const pill = tabs.querySelector(".t-pill");
  const place = () => { const b = tabs.querySelector('[aria-selected="true"]'); pill.style.width = b.offsetWidth + "px"; pill.style.height = b.offsetHeight + "px"; pill.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`; };
  const check = '<svg viewBox="0 0 16 16" aria-label="Included"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function show(i) {
    const a = areas[i], s = a.simple.length, t = s + a.adv.length;
    [...tabs.querySelectorAll("[role=tab]")].forEach((b) => b.setAttribute("aria-selected", +b.dataset.i === i));
    place();
    const rows = a.simple.map((n) => [n, true]).concat(a.adv.map((n) => [n, false]));
    panel.innerHTML = `
      <div class="sp-side">
        <span class="sp-ico">${esc(a.ico)}</span>
        <h3>${esc(a.name)}</h3>
        <p class="muted">${esc(a.blurb)}</p>
        <div class="sp-meter"><div class="sp-row"><span>Simple</span><b class="mono">${s}</b></div><div class="sp-bar"><i style="--w:${t ? (s / t) * 100 : 0}%"></i></div>
          <div class="sp-row adv"><span>Advanced</span><b class="mono">${t}</b></div><div class="sp-bar adv"><i style="--w:100%"></i></div></div>
        <p class="sp-more">${s ? `<b>${t - s}</b> more settings in Advanced` : "Only in Advanced"}</p>
      </div>
      <div class="sp-grid" role="table" aria-label="${esc(a.name)} settings">
        <div class="sp-h" role="row"><span role="columnheader">Setting</span><span role="columnheader">Simple</span><span role="columnheader" class="adv">Advanced</span></div>
        ${rows.map(([n, inSimple], k) => `${!inSimple && (k === 0 || rows[k - 1][1]) ? '<div class="sp-div">Only in Advanced</div>' : ""}<div class="sp-r ${inSimple ? "" : "pro"}" role="row" style="--k:${k}"><span role="cell">${esc(n)}</span><span role="cell" class="c ${inSimple ? "yes" : "no"}">${inSimple ? check : '<i aria-label="Not included">–</i>'}</span><span role="cell" class="c yes adv">${check}</span></div>`).join("")}
      </div>`;
    requestAnimationFrame(() => panel.classList.add("on"));
  }
  tabs.addEventListener("click", (e) => { const b = e.target.closest("[role=tab]"); if (!b) return; panel.classList.remove("on"); show(+b.dataset.i);
    b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); });
  tabs.addEventListener("keydown", (e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
    const cur = +tabs.querySelector('[aria-selected="true"]').dataset.i, n = (cur + d + areas.length) % areas.length; tabs.querySelector(`[data-i="${n}"]`).click(); tabs.querySelector(`[data-i="${n}"]`).focus(); });
  new ResizeObserver(place).observe(tabs);
  show(0);
})();
