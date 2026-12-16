// Mockups for the "Many files. Or none." demo. Three takes: A timeline, B story phone, C hands-on builder.
(() => {
  const $ = (id) => document.getElementById(id), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const FILES = [["stream_part1.mp4", "neon", 1260], ["stream_part2.mp4", "city", 840], ["intro.png", "sunset", 4], ["stream_part3.mp4", "podcast", 1515]];
  const fmt = (v) => { v = Math.round(v); const h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, s = v % 60;
    return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + ":" + String(s).padStart(2, "0"); };
  const thumb = (kind, c, t = 5) => { const o = Scenes.offscreen(kind, 320, 180); o.draw(t); c.getContext("2d").drawImage(o.canvas, 0, 0, c.width, c.height); };
  const onView = (el, fn, th = .35) => new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { threshold: th }).observe(el);
  const segOf = (k, fn) => { const s = document.querySelector(`[data-seg="${k}"]`); s.addEventListener("pick", (e) => fn(e.detail));
    // fallback if the shared seg helper does not fire "pick"
    $$("button", s).forEach((b) => b.addEventListener("click", () => { if (!s.dataset.picked) fn(b.dataset.v); }));
    s.addEventListener("pick", () => (s.dataset.picked = 1), { once: true }); };

  // ================= A: the editor timeline
  (() => {
    const box = $("ta"); if (!box) return;
    const player = Scenes.play($("taCanvas"), FILES[0][1]);
    const tracks = $("taTracks"), head = $("taHead");
    let mode = "files", pos = 0, last = performance.now(), dragging = false, ready = false;
    const total = () => mode === "files" ? FILES.reduce((a, f) => a + f[2], 0) : 30;
    const BLANK = [["Text", "t-text", 0, .62, "Aa  POV: you made this…"], ["Picture", "t-pic", .22, .74, "🎙️ mic.png"], ["Voice-over", "t-voice", 0, 1, ""]];
    const build = () => {
      ready = false; pos = 0; box.dataset.mode = mode; box.classList.remove("in");
      if (mode === "files") {
        const T = total(); let x = 0;
        tracks.innerHTML = `<div class="ta-track"><span class="ta-tname">Video</span><div class="ta-lane">${FILES.map(([n, k, d], i) => {
          const w = Math.max(d / T, .05) * 100; const html = `<div class="ta-clip" style="--k:${i};flex:${w}"><canvas width="160" height="90"></canvas><span>${n}</span></div>`; x += w; return html; }).join("")}</div></div>`;
        $$(".ta-clip canvas", tracks).forEach((c, i) => thumb(FILES[i][1], c, 4 + i));
        $("taTitle").textContent = "Cutless · 4 files joined";
      } else {
        tracks.innerHTML = BLANK.map(([n, cls, a, b, lbl], i) => `<div class="ta-track"><span class="ta-tname">${n}</span><div class="ta-lane"><div class="ta-clip ${cls}" style="--k:${i};margin-left:${a * 100}%;width:${(b - a) * 100}%">${cls === "t-voice" ? "<b class='wave'></b>" : `<span>${lbl}</span>`}</div></div></div>`).join("");
        $("taTitle").textContent = "Cutless · Blank video";
      }
      requestAnimationFrame(() => { box.classList.add("in"); setTimeout(() => (ready = true), 1100); });
    };
    const paint = () => {
      const T = total();
      head.style.setProperty("--x", pos);
      $("taTime").textContent = `${fmt(pos * T)} / ${fmt(T)}`;
      if (mode === "files") {
        let acc = 0, idx = 0; for (let i = 0; i < FILES.length; i++) { const w = Math.max(FILES[i][2] / T, .05), sum = FILES.reduce((a, f) => a + Math.max(f[2] / T, .05), 0); if (pos * sum >= acc) idx = i; acc += w; }
        if (player.kind !== FILES[idx][1]) player.kind = FILES[idx][1];
        $("taLabel").textContent = FILES[idx][0];
        $$(".ta-clip", tracks).forEach((c, i) => c.classList.toggle("now", i === idx));
      } else {
        $("taLabel").textContent = "Blank video";
        const b = $("taBlank");
        b.querySelector(".tb1").classList.toggle("on", pos < .62);
        b.querySelector(".tb2").classList.toggle("on", pos > .08 && pos < .62);
        b.querySelector(".tb-pic").classList.toggle("on", pos > .22 && pos < .74);
        $$(".ta-clip", tracks).forEach((c, i) => c.classList.toggle("now", pos >= BLANK[i][2] && pos <= BLANK[i][3]));
      }
    };
    (function tick(now) { const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (ready && !dragging && !REDUCED_MOTION) { pos += dt / (mode === "files" ? 9 : 6); if (pos >= 1) pos = 0; }
      paint(); requestAnimationFrame(tick); })(last);
    const seek = (e) => { const r = $("taTl").getBoundingClientRect(), L = r.left + 86; pos = Math.max(0, Math.min(.999, (e.clientX - L) / (r.right - 12 - L))); };
    $("taTl").addEventListener("pointerdown", (e) => { dragging = true; seek(e); $("taTl").setPointerCapture(e.pointerId); });
    $("taTl").addEventListener("pointermove", (e) => dragging && seek(e));
    $("taTl").addEventListener("pointerup", () => (dragging = false));
    segOf("A", (m) => { if (m !== mode) { mode = m; build(); } });
    box.dataset.mode = mode; onView(box, build);
  })();

  // ================= B: files fly into the phone
  (() => {
    const sb = $("sb"); if (!sb) return;
    const player = Scenes.play($("sbCanvas"), FILES[0][1]);
    const fly = $("sbFly"), bars = $("sbBars");
    const PIECES = [["Aa", "Text"], ["🖼", "Picture"], ["🎙", "Voice-over"]];
    let mode = "files", run = 0, seg = 0, segT = 0, playing = false, last = performance.now();
    const n = () => (mode === "files" ? FILES.length : 1);
    const start = () => {
      const my = ++run; playing = false; seg = 0; segT = 0; sb.dataset.mode = mode;
      $$(".sb-el", sb).forEach((e) => e.classList.remove("on"));
      const items = mode === "files" ? FILES.map(([nm, k, d]) => `<div class="sb-card"><canvas width="128" height="72"></canvas><b>${nm}</b><span class="mono">${fmt(d)}</span></div>`)
        : PIECES.map(([i, t]) => `<div class="sb-card piece"><em>${i}</em><b>${t}</b></div>`);
      fly.innerHTML = items.join("");
      if (mode === "files") $$("canvas", fly).forEach((c, i) => thumb(FILES[i][1], c, 3 + i));
      bars.innerHTML = Array.from({ length: n() }, () => "<i><b></b></i>").join("");
      $("sbName").textContent = mode === "files" ? "" : "Blank video";
      const cards = $$(".sb-card", fly);
      cards.forEach((c, i) => c.style.setProperty("--i", i));
      cards.forEach((c, i) => setTimeout(() => { if (my !== run) return; c.classList.add("go");
        setTimeout(() => { if (my !== run) return;
          if (mode === "files") bars.children[i].classList.add("in"); else { bars.children[0].classList.add("in"); sb.querySelector(`.sb-el[data-el="${i}"]`).classList.add("on"); }
          if (i === cards.length - 1) { playing = true; } }, 650);
      }, 500 + i * 520));
    };
    (function tick(now) { const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (playing && !REDUCED_MOTION) {
        segT += dt / (mode === "files" ? 2.2 : 5);
        if (segT >= 1) { segT = 0; seg = (seg + 1) % n(); }
        [...bars.children].forEach((b, i) => b.firstChild.style.transform = `scaleX(${i < seg ? 1 : i === seg ? segT : 0})`);
        if (mode === "files") { if (player.kind !== FILES[seg][1]) player.kind = FILES[seg][1]; $("sbName").textContent = `${seg + 1}/4 · ${FILES[seg][0]}`; }
      }
      requestAnimationFrame(tick); })(last);
    sb.addEventListener("click", () => start());
    segOf("B", (m) => { if (m !== mode) { mode = m; start(); } });
    sb.dataset.mode = mode; onView(sb, start);
  })();

  // ================= C: build it yourself
  (() => {
    const hb = $("hb"); if (!hb) return;
    const player = Scenes.play($("hbCanvas"), FILES[0][1]);
    const PICK = [...FILES, ["broll_city.mp4", "mountains", 95]];
    const PIECES = [["text", "Aa", "Text", 30], ["pic", "🖼", "Picture", 12], ["voice", "🎙", "Voice-over", 30]];
    let mode = "files", added = [], touched = false, cyc = 0, cycT = 0, last = performance.now();
    const render = () => {
      hb.dataset.mode = mode;
      const list = mode === "files" ? PICK : PIECES;
      $("hbHint").textContent = mode === "files" ? "Click your files to add them" : "Click to add pieces to your blank video";
      $("hbLaneName").textContent = mode === "files" ? "Joined video" : "Blank video";
      $("hbPick").innerHTML = list.map((f, i) => mode === "files"
        ? `<button class="hb-f${added.includes(i) ? " on" : ""}" data-i="${i}"><canvas width="96" height="54"></canvas><span>${f[0]}</span><em class="mono">${fmt(f[2])}</em><s>${added.includes(i) ? "✓" : "+"}</s></button>`
        : `<button class="hb-f piece${added.includes(i) ? " on" : ""}" data-i="${i}"><i>${f[1]}</i><span>${f[2]}</span><s>${added.includes(i) ? "✓" : "+"}</s></button>`).join("");
      if (mode === "files") $$("#hbPick canvas").forEach((c, i) => thumb(PICK[i][1], c, 3 + i));
      const T = added.reduce((a, i) => a + (mode === "files" ? PICK[i][2] : 0), 0) || (added.length ? 30 : 0);
      $("hbLen").textContent = fmt(T);
      $("hbBlocks").innerHTML = added.length ? added.map((i, k) => mode === "files"
        ? `<i class="k-${PICK[i][1]}" style="flex:${Math.max(PICK[i][2], 120)}" title="${PICK[i][0]}"></i>`
        : `<i class="p-${PIECES[i][0]}" style="flex:1">${PIECES[i][1]} ${PIECES[i][2]}</i>`).join("") : `<span class="hb-empty muted small">Nothing added yet</span>`;
      $("hbNone").classList.toggle("on", !added.length);
      PIECES.forEach((p, i) => hb.querySelector(`.hb-${p[0]}`).classList.toggle("on", mode === "blank" && added.includes(i)));
      cyc = Math.min(cyc, Math.max(0, added.length - 1));
      if (mode === "files" && added.length) player.kind = PICK[added[cyc]][1];
    };
    $("hbPick").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; touched = true;
      const i = +b.dataset.i; added = added.includes(i) ? added.filter((x) => x !== i) : [...added, i]; cyc = added.length - 1; cycT = 0; render(); });
    (function tick(now) { const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (mode === "files" && added.length > 1 && !REDUCED_MOTION) { cycT += dt / 1.8; if (cycT >= 1) { cycT = 0; cyc = (cyc + 1) % added.length; player.kind = PICK[added[cyc]][1]; } }
      requestAnimationFrame(tick); })(last);
    const demo = () => setTimeout(() => { if (touched) return; [0, 1, 2].forEach((i, k) => setTimeout(() => { if (touched || added.includes(i)) return; added.push(i); cyc = added.length - 1; render(); }, k * 600)); }, 1800);
    segOf("C", (m) => { if (m !== mode) { mode = m; added = []; cyc = 0; render(); if (!touched) demo(); } });
    render(); onView(hb, demo);
  })();
})();
