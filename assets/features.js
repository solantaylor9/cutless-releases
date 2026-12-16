// Features page: the jump links follow along as you scroll.
(() => {
  const links = [...document.querySelectorAll("#jump a")];
  const row = document.querySelector(".jump-row");
  const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
  const seen = new Map();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => seen.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : null));
    let best = null, bestTop = Infinity;
    seen.forEach((top, id) => { if (top !== null && Math.abs(top - 160) < bestTop) { bestTop = Math.abs(top - 160); best = id; } });
    if (!best) return;
    links.forEach((a) => a.classList.toggle("on", a === byId.get(best)));
    const a = byId.get(best); if (a) row.scrollTo({ left: a.offsetLeft - row.clientWidth / 2 + a.clientWidth / 2, behavior: "smooth" });
  }, { rootMargin: "-140px 0px -45% 0px" });
  byId.forEach((a, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
})();
