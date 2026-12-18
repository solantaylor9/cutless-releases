// Home page demos. Everything here is a stand-in that behaves like the app; nothing is uploaded anywhere.
(() => {
  const $ = (id) => document.getElementById(id);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, x) => a + (b - a) * x;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const words = (s) => s.split(" ");

  // ================= HERO: a long video, five moments, one phone
  const MOMENTS = [
    { at: .06, w: .07, kind: "sunset", hook: "WAIT FOR IT...", line: "this is the part nobody saw coming" },
    { at: .24, w: .06, kind: "neon", hook: "HOT TAKE", line: "honestly this changed how I edit forever" },
    { at: .43, w: .08, kind: "mountains", hook: "POV:", line: "you finally post every single day" },
    { at: .63, w: .06, kind: "city", hook: "STORY TIME", line: "I almost deleted this clip and wow" },
    { at: .82, w: .07, kind: "sea", hook: "THE BEST PART", line: "and then the whole chat went crazy" },
  ];
  const heroCanvas = $("heroCanvas");
  if (heroCanvas) {
    const player = Scenes.play(heroCanvas, MOMENTS[0].kind, { always: true });
    const cap = new Caption($("heroCap"), words(MOMENTS[0].line), "bold");
    const box = $("moments");
    let cur = 0, wi = 0, lastUser = 0;
    MOMENTS.forEach((m, i) => {
      const b = document.createElement("button");
      b.style.left = m.at * 100 + "%"; b.style.width = m.w * 100 + "%"; b.style.transitionDelay = (0.6 + i * .12) + "s";
      b.innerHTML = `<span>★ ${i + 1}</span>`; b.setAttribute("aria-label", `Moment ${i + 1}: ${m.hook}`);
      b.onclick = () => { lastUser = performance.now(); pick(i); };
      box.append(b);
    });
    setTimeout(() => box.classList.add("in"), 300);
    function pick(i) {
      cur = i; wi = 0; const m = MOMENTS[i];
      player.kind = m.kind; cap.words = words(m.line); cap.i = -1;
      $("heroHook").textContent = m.hook; $("heroNum").textContent = "★ " + (i + 1);
      $$("button", box).forEach((b, k) => b.classList.toggle("on", k === i));
      const f = heroCanvas.parentElement.querySelector(".flash"); f.classList.remove("go"); void f.offsetWidth; f.classList.add("go");
    }
    pick(0);
    setInterval(() => {
      if (window.MOTION_PAUSED) return;
      cap.show(wi % cap.words.length); wi++;
      if (wi >= cap.words.length + 4) { wi = 0; if (performance.now() - lastUser > 9000) pick((cur + 1) % MOMENTS.length); }
    }, 330);

    // the filmstrip: thumbnails of the "long video"
    const strip = $("stripCanvas");
    const kinds = ["podcast", "sunset", "podcast", "neon", "podcast", "podcast", "mountains", "podcast", "city", "podcast", "sea", "podcast", "podcast", "warm"];
    const shots = {};
    const drawStrip = () => {
      const r = strip.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      strip.width = r.width * dpr; strip.height = r.height * dpr;
      const g = strip.getContext("2d"), n = kinds.length, tw = strip.width / n;
      kinds.forEach((k, i) => {
        if (!shots[k]) { const o = Scenes.offscreen(k, 960, 540); o.draw(3 + i); shots[k] = o.canvas; }
        const src = shots[k], sw = 540 * (tw / strip.height);
        g.drawImage(src, (960 - sw) / 2, 0, sw, 540, i * tw, 0, tw - 1 * dpr, strip.height);
      });
    };
    new ResizeObserver(drawStrip).observe(strip);
  }

  // ================= any canvas that just plays a scene
  $$("canvas[data-scene]").forEach((c) => Scenes.play(c, c.dataset.scene));

  // ================= chips groups (single choice)
  const chipGroup = (el, fn) => el && el.addEventListener("click", (e) => {
    const b = e.target.closest("button.chip"); if (!b) return;
    $$("button.chip", el).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    fn(b.dataset.v, $$("button.chip", el).indexOf(b));
  });

  // ================= Chopping Block: a 2 hour stream split into parts with a 10 s overlap
  if ($("chop")) {
    const DUR = 7200, OV = 10;
    const strip = $("chopCanvas"), g = strip.getContext("2d");
    const drawStrip = () => {       // a filmstrip of the long video, drawn once per size
      const r = strip.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!r.width) return;
      strip.width = r.width * dpr; strip.height = r.height * dpr;
      const kinds = ["neon", "city", "neon", "sunset", "neon", "sea", "city", "neon"], n = kinds.length, w = strip.width / n;
      kinds.forEach((k, i) => { const o = Scenes.offscreen(k, 320, 180); o.draw(3 + i * 2); g.drawImage(o.canvas, i * w, 0, w + 1, strip.height); });
    };
    new ResizeObserver(drawStrip).observe(strip);
    const fmt = (t) => `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    const show = (min) => {
      const size = min * 60, n = Math.round(DUR / size);
      $("chopParts").innerHTML = Array.from({ length: n }, (_, i) => `<i style="left:${i / n * 100}%;width:${100 / n}%;--k:${i}">${n <= 12 ? i + 1 : ""}</i>`).join("");
      const shown = Math.min(n, 5);
      $("chopGrid").innerHTML = Array.from({ length: shown }, (_, i) => {
        const a = i * size, b = Math.min(DUR, (i + 1) * size + (i < n - 1 ? OV : 0));
        return `<div class="chop-card" style="--k:${i}"><b>Part ${i + 1}</b><span class="mono">${fmt(a)}–${fmt(b)}</span></div>`;
      }).join("") + (n > shown ? `<div class="chop-card more" style="--k:${shown}"><b>+${n - shown} more</b><span class="mono">to ${fmt(DUR)}</span></div>` : "");
      $("chopCount").textContent = `${n} PARTS · ${min} MIN EACH · 10 S OVERLAP`;
      const c = $("chop"); c.classList.remove("go"); void c.offsetWidth; c.classList.add("go");
    };
    $("chopSeg").addEventListener("pick", (e) => show(+e.detail));
    show(10);
  }

  // ================= Filters: before and after, with How strong
  if ($("filtScr")) {
    const LOOKS = {
      cinema: ["Cinematic", "contrast(1.25) saturate(1.25) sepia(.3) hue-rotate(-14deg) brightness(.95)", .55],
      vivid: ["Vivid", "saturate(1.45) contrast(1.08)", 0],
      warm: ["Warm", "sepia(.28) saturate(1.18) hue-rotate(-10deg) brightness(1.03)", 0],
      moody: ["Moody", "saturate(.68) contrast(1.12) brightness(.86) hue-rotate(6deg)", .6],
      pop: ["Neon pop", "saturate(1.9) contrast(1.16)", 0],
      vintage: ["Vintage", "sepia(.5) contrast(.88) saturate(.9) brightness(1.04)", .4],
      bw: ["B&W", "grayscale(1) contrast(1.08)", 0],
      noir: ["Noir", "grayscale(1) contrast(1.5) brightness(.88)", .7],
    };
    const base = Scenes.play($("filtBase"), "sunset"), top = Scenes.play($("filtCanvas"), "sunset");
    const scr = $("filtScr"), handle = $("filtHandle");
    let look = "cinema", amt = 1, split = .5;
    const apply = () => {
      const [name, f, vig] = LOOKS[look];
      $("filtCanvas").style.filter = f; $("filtVig").style.opacity = vig; $("filtTop").style.opacity = amt;
      $("filtName").textContent = name;
    };
    const place = () => { $("filtTop").style.clipPath = `inset(0 0 0 ${split * 100}%)`; handle.style.left = split * 100 + "%"; handle.setAttribute("aria-valuenow", Math.round(split * 100)); };
    const fromX = (x) => { const r = scr.getBoundingClientRect(); split = Math.max(0, Math.min(1, (x - r.left) / r.width)); place(); };
    handle.addEventListener("pointerdown", (e) => { handle.setPointerCapture(e.pointerId); scr.classList.add("dragging"); });
    handle.addEventListener("pointermove", (e) => { if (handle.hasPointerCapture(e.pointerId)) fromX(e.clientX); });
    handle.addEventListener("pointerup", () => scr.classList.remove("dragging"));
    scr.addEventListener("click", (e) => { if (e.target !== handle) fromX(e.clientX); });
    handle.addEventListener("keydown", (e) => { const d = e.key === "ArrowLeft" ? -.05 : e.key === "ArrowRight" ? .05 : 0; if (d) { e.preventDefault(); split = Math.max(0, Math.min(1, split + d)); place(); } });
    (function sync() { top.t = base.t; requestAnimationFrame(sync); })();      // both halves on the same frame
    chipGroup($("filterChips"), (v) => { look = v; apply(); scr.classList.remove("swap"); void scr.offsetWidth; scr.classList.add("swap"); });
    $("filterAmt").addEventListener("input", (e) => { amt = e.target.value / 100; $("filterAmtTxt").textContent = e.target.value + "%"; apply(); });
    // a gentle sweep the first time it comes on screen, so people see it's a before and after
    new IntersectionObserver((es, io) => es.forEach((en) => { if (!en.isIntersecting || REDUCED_MOTION) return; io.disconnect();
      const t0 = performance.now(); (function sweep(now) { const k = Math.min(1, (now - t0) / 1800); split = .5 + Math.sin(k * Math.PI * 2) * .3 * (1 - k); place(); if (k < 1) requestAnimationFrame(sweep); })(t0); }), { threshold: .6 }).observe(scr);
    apply(); place();
  }

  // ================= Start from anything: pick files to join, or pieces of a blank video
  {
  const $$q = (sel, r = document) => [...r.querySelectorAll(sel)];
  const FILES = [["stream_part1.mp4", "neon", 1260], ["stream_part2.mp4", "city", 840], ["intro.png", "sunset", 4], ["stream_part3.mp4", "podcast", 1515]];
  const fmt = (v) => { v = Math.round(v); const h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, s = v % 60;
    return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + ":" + String(s).padStart(2, "0"); };
  const thumb = (kind, c, t = 5) => { const o = Scenes.offscreen(kind, 320, 180); o.draw(t); c.getContext("2d").drawImage(o.canvas, 0, 0, c.width, c.height); };
  const onView = (el, fn, th = .35) => new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { threshold: th }).observe(el);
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
      if (mode === "files") $$q("#hbPick canvas").forEach((c, i) => thumb(PICK[i][1], c, 3 + i));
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
    $("startSeg").addEventListener("pick", (e) => { const m = e.detail; if (m !== mode) { mode = m; added = []; cyc = 0; render(); if (!touched) demo(); } });
    render(); onView(hb, demo);
  })();
  }

  // ================= home highlights: a small picture of each feature, drawn on a still of its demo scene
  (() => {
    const cs = [...document.querySelectorAll(".hl-media canvas[data-thumb]")]; if (!cs.length) return;
    const W = 640, H = 360, CORAL = "#FF5A4E", CREAM = "#F6F2EA", INK = "#17161A", F = '"Jakarta", system-ui, sans-serif';
    const bg = (scene, t, w = W, h = H) => { const o = Scenes.offscreen(scene, w, h); o.draw(t); return o.canvas; };
    const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    const shade = (g, a = .35) => { g.fillStyle = `rgba(10,10,14,${a})`; g.fillRect(0, 0, W, H); };
    const pill = (g, txt, x, y, size, fill, color, padX = 14) => {
      g.font = `800 ${size}px ${F}`; const w = g.measureText(txt).width + padX * 2, h = size * 1.55;
      g.fillStyle = fill; rr(g, x, y, w, h, h / 2); g.fill(); g.fillStyle = color; g.textBaseline = "middle"; g.fillText(txt, x + padX, y + h / 2 + 1); return w;
    };
    const D = {
      captions(g) { // a tall short with word-by-word captions, the spoken word lit up
        g.drawImage(bg("neon", 6), 0, 0); shade(g, .25);
        g.font = `800 40px ${F}`; g.textBaseline = "middle"; g.lineJoin = "round";
        const words = ["THIS", "CHANGES", "EVERYTHING"], ws = words.map((w) => g.measureText(w).width), gap = 16, tot = ws.reduce((a, b) => a + b) + gap * 2;
        let x = (W - tot) / 2; const y = 250;
        words.forEach((w, i) => {
          if (i === 1) { g.fillStyle = CORAL; rr(g, x - 10, y - 32, ws[i] + 20, 64, 12); g.fill(); }
          g.lineWidth = 9; g.strokeStyle = INK; if (i !== 1) g.strokeText(w, x, y);
          g.fillStyle = i === 1 ? INK : "#fff"; g.fillText(w, x, y); x += ws[i] + gap;
        });
        pill(g, "Aa  Bold pop", 24, 22, 26, "rgba(23,22,26,.75)", "#fff");
      },
      "chopping-block"(g) { // a long stream as a filmstrip, cut into three parts that become three shorts
        g.fillStyle = "#1b1a20"; g.fillRect(0, 0, W, H);
        const x0 = 32, w = W - 64, y = 58, h = 64, n = 9, fw = (w - (n - 1) * 4) / n;
        g.font = `800 22px ${F}`; g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; g.fillText("Full stream", x0, y - 14);
        g.fillStyle = "#a3a3ae"; g.font = `700 20px ${F}`; g.textAlign = "right"; g.fillText("2:14:08", x0 + w, y - 14); g.textAlign = "left";
        for (let i = 0; i < n; i++) { const fx = x0 + i * (fw + 4), fr = bg("podcast", 2 + i * 1.3, 320, 180), cw = 180 * fw / h;
          g.save(); rr(g, fx, y, fw, h, 6); g.clip(); g.drawImage(fr, (320 - cw) / 2, 0, cw, 180, fx, y, fw, h); g.restore(); }
        const cuts = [x0 + w / 3, x0 + w * 2 / 3];
        cuts.forEach((cx) => { g.strokeStyle = CORAL; g.lineWidth = 4; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(cx, y - 4); g.lineTo(cx, y + h + 6); g.stroke(); g.setLineDash([]);
          g.fillStyle = CORAL; g.beginPath(); g.arc(cx, y + h + 6, 16, 0, 7); g.fill(); g.fillStyle = INK; g.font = `800 18px ${F}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("✂", cx, y + h + 7); g.textAlign = "left"; });
        const ch = 176, cw = ch * 9 / 16, gap = 44, tot = cw * 3 + gap * 2, cy = 156; let cx = (W - tot) / 2;
        ["44:42", "44:43", "44:43"].forEach((len, k) => { const fr = bg("podcast", 3 + k * 4, 640, 360), sw = 360 * 9 / 16;
          g.strokeStyle = "rgba(255,90,78,.5)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + w * (k + .5) / 3, y + h + 4); g.lineTo(cx + cw / 2, cy - 2); g.stroke();
          g.save(); rr(g, cx, cy, cw, ch, 12); g.clip(); g.drawImage(fr, (640 - sw) / 2, 0, sw, 360, cx, cy, cw, ch);
          const sh = g.createLinearGradient(0, cy + ch * .55, 0, cy + ch); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.7)"); g.fillStyle = sh; g.fillRect(cx, cy, cw, ch); g.restore();
          g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = 2; rr(g, cx, cy, cw, ch, 12); g.stroke();
          g.font = `800 19px ${F}`; const pw = g.measureText(`Part ${k + 1}`).width + 22; pill(g, `Part ${k + 1}`, cx + (cw - pw) / 2, cy + 8, 19, k === 0 ? CORAL : CREAM, INK, 11);
          g.fillStyle = "#fff"; g.font = `800 17px ${F}`; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(len, cx + cw / 2, cy + ch - 12); g.textAlign = "left";
          cx += cw + gap; });
      },
      transitions(g) { // one shot sliding into the next, mid-wipe
        const a = bg("sunset", 5), b = bg("mountains", 3), cut = W * .56;
        g.drawImage(a, 0, 0); g.save(); g.beginPath(); g.moveTo(cut + 70, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(cut - 70, H); g.closePath(); g.clip(); g.drawImage(b, 0, 0); g.restore();
        g.strokeStyle = "#fff"; g.lineWidth = 6; g.beginPath(); g.moveTo(cut + 70, 0); g.lineTo(cut - 70, H); g.stroke();
        g.fillStyle = "rgba(255,255,255,.18)"; for (let i = 0; i < 4; i++) { g.fillRect(cut - 210 + i * 18, 120 + i * 30, 120 - i * 20, 6); }
        pill(g, "Whip pan", 24, 22, 26, "rgba(23,22,26,.75)", "#fff"); pill(g, "0.4s", W - 110, H - 64, 26, CORAL, INK);
      },
      filters(g) { // before and after, split by a handle
        g.drawImage(bg("mountains", 7), 0, 0); const half = W * .5;
        g.save(); g.beginPath(); g.rect(half, 0, W - half, H); g.clip(); g.filter = "saturate(1.7) contrast(1.15) sepia(.25) hue-rotate(-12deg)"; g.drawImage(bg("mountains", 7), 0, 0); g.filter = "none";
        const v = g.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .7); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = v; g.fillRect(0, 0, W, H); g.restore();
        g.fillStyle = "#fff"; g.fillRect(half - 2, 0, 4, H); g.beginPath(); g.arc(half, H / 2, 22, 0, 7); g.fill();
        g.fillStyle = INK; g.font = `800 18px ${F}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("‹ ›", half, H / 2 + 1); g.textAlign = "left";
        pill(g, "Before", 24, 22, 26, "rgba(23,22,26,.75)", "#fff"); g.font = `800 26px ${F}`; const tw = g.measureText("Golden").width + 28; pill(g, "Golden", W - 24 - tw, H - 64, 26, CORAL, INK);
      },
      speed(g) { // slow-mo with a speed curve and a loop
        g.drawImage(bg("city", 4), 0, 0); shade(g, .3);
        g.globalAlpha = .28; for (let k = 3; k > 0; k--) g.drawImage(bg("city", 4 - k * .25), -k * 14, 0); g.globalAlpha = 1;
        const x0 = 40, x1 = W - 40, yb = 300; g.fillStyle = "rgba(23,22,26,.7)"; rr(g, x0 - 16, 228, x1 - x0 + 32, 104, 16); g.fill();
        g.strokeStyle = CORAL; g.lineWidth = 6; g.lineCap = "round"; g.beginPath();
        for (let x = x0; x <= x1; x += 4) { const u = (x - x0) / (x1 - x0), y = yb - 46 + 40 * Math.exp(-Math.pow((u - .55) / .13, 2)); x === x0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
        g.font = `700 16px ${F}`; g.fillStyle = "#cfcfd6"; g.textBaseline = "alphabetic"; g.fillText("1×", x0, 322); g.fillText("0.25×", x0 + (x1 - x0) * .55 - 22, 322); g.fillText("1×", x1 - 18, 322);
        pill(g, "0.25×  Slow-mo", 24, 22, 26, CORAL, INK); pill(g, "↻ Loop", W - 150, 22, 26, "rgba(23,22,26,.75)", "#fff");
      },
      "my-brand"(g) { // a saved brand kit: logo, colors, font
        g.drawImage(bg("warm", 5), 0, 0); shade(g, .45);
        g.fillStyle = "rgba(23,22,26,.82)"; rr(g, 60, 52, W - 120, H - 104, 22); g.fill();
        g.fillStyle = CORAL; rr(g, 92, 86, 86, 86, 22); g.fill(); g.fillStyle = INK; g.font = `800 50px ${F}`; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText("Y", 135, 131); g.textAlign = "left";
        g.fillStyle = "#fff"; g.font = `800 30px ${F}`; g.fillText("Your brand", 200, 112); g.fillStyle = "#a3a3ae"; g.font = `600 18px ${F}`; g.fillText("Saved once, used on every short", 200, 146);
        ["#FF5A4E", "#F2B84B", "#3ECF8E", "#5B8CFF", "#F6F2EA"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(118 + i * 54, 236, 20, 0, 7); g.fill(); });
        g.fillStyle = "#fff"; g.font = `italic 400 52px "Serif", Georgia, serif`; g.fillText("Aa", 420, 238); g.fillStyle = "#a3a3ae"; g.font = `600 15px ${F}`; g.fillText("Your font", 420, 278);
      },
      "every-shape"(g) { // one video in three shapes
        g.fillStyle = "#1b1a20"; g.fillRect(0, 0, W, H); const src = bg("sea", 5, 960, 540);
        const shapes = [["9:16", 9 / 16], ["1:1", 1], ["4:5", 4 / 5]], hh = 220, y = 56; let total = shapes.reduce((a, s) => a + hh * s[1], 0) + 2 * 34, x = (W - total) / 2;
        shapes.forEach(([lab, r]) => { const w = hh * r, sw = 540 * r; g.save(); rr(g, x, y, w, hh, 14); g.clip(); g.drawImage(src, (960 - sw) / 2, 0, sw, 540, x, y, w, hh); g.restore();
          g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; rr(g, x, y, w, hh, 14); g.stroke();
          g.font = `800 22px ${F}`; const tw = g.measureText(lab).width + 24; pill(g, lab, x + (w - tw) / 2, y + hh + 14, 22, lab === "9:16" ? CORAL : CREAM, INK, 12); x += w + 34; });
      },
      files(g) { // three recordings joining into one video, plus a blank start
        g.fillStyle = "#1b1a20"; g.fillRect(0, 0, W, H); const sc = ["sunset", "city", "sea"], cw = 128, ch = 84;
        sc.forEach((s, i) => { const x = 40 + i * (cw + 18), y = 46; g.save(); rr(g, x, y, cw, ch, 10); g.clip(); g.drawImage(bg(s, 3 + i, 320, 180), x, y, cw, ch); g.restore(); pill(g, `Clip ${i + 1}`, x + 6, y + 6, 18, "rgba(23,22,26,.75)", "#fff", 9);
          g.strokeStyle = "rgba(255,90,78,.8)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + cw / 2, y + ch + 6); g.quadraticCurveTo(x + cw / 2, 190, 40 + 245, 214); g.stroke(); });
        g.setLineDash([7, 6]); g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 2; rr(g, W - 132, 46, 92, ch, 10); g.stroke(); g.setLineDash([]);
        g.fillStyle = "#cfcfd6"; g.font = `800 20px ${F}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Blank", W - 86, 88); g.textAlign = "left";
        const ly = 222, lw = W - 80; g.fillStyle = "rgba(255,255,255,.06)"; rr(g, 40, ly, lw, 96, 14); g.fill();
        const seg = (lw - 24) / 3; sc.forEach((s, i) => { const x = 52 + i * seg; g.save(); rr(g, x, ly + 26, seg - 6, 56, 8); g.clip(); g.drawImage(bg(s, 3 + i, 320, 180), x, ly + 26, seg - 6, 56 * (seg - 6) / 56 > 0 ? 56 : 56); g.restore(); });
        g.fillStyle = "#fff"; g.font = `800 20px ${F}`; g.textBaseline = "alphabetic"; g.fillText("One video", 54, ly + 20);
      },
    };
    const render = () => cs.forEach((c) => { try { c.width = W; c.height = H; const g = c.getContext("2d"); (D[c.dataset.thumb] || (() => g.drawImage(bg("neon", 5), 0, 0)))(g); } catch (e) {} });
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(render);
  })();

  // ================= words that move
  if ($("wordsCanvas")) {
    Scenes.play($("wordsCanvas"), "neon");
    const cap = new Caption($("wordsCap"), words("every word lands right when you say it"), "bold");
    let i = 0; cap.show(0); setInterval(() => { if (REDUCED_MOTION) return; cap.show(i % cap.words.length); i = (i + 1) % (cap.words.length + 3); }, 340);
    chipGroup($("styleChips"), (v, k) => { cap.set(v); $("styleCount").textContent = `CAPTION LOOKS · ${k + 1} OF 5`; });
  }

  // ================= 21 ways to cut
  if ($("transScr")) {
    const scr = $("transScr");
    const A = Scenes.play($("transA"), "sunset"), B = Scenes.play($("transB"), "sunset");
    const seq = ["sunset", "neon", "mountains", "sea", "city"];
    let k = 0, kind = "slide", timer;
    const run = (force) => {
      if (REDUCED_MOTION && force !== true) return;
      const next = seq[++k % seq.length];
      scr.className = "scr trans-scr"; void scr.offsetWidth;
      B.kind = next; B.draw(); scr.classList.add("go-" + kind);
      clearTimeout(timer); timer = setTimeout(() => { A.kind = next; A.draw(); }, 1700);
    };
    let loop = setInterval(run, 3800);
    chipGroup($("transChips"), (v, i) => {
      kind = v; $("transCount").textContent = `TRANSITIONS · ${[1, 9, 16, 5, 4, 7, 14][i]} OF 21`;
      clearInterval(loop); run(true); loop = setInterval(run, 3800);
    });
  }

  // ================= speed
  if ($("speedCanvas")) {
    const p = Scenes.play($("speedCanvas"), "neon");
    $("speedSeg").addEventListener("pick", (e) => {
      p.speed = +e.detail; const b = $("speedBadge"); b.textContent = e.detail.replace(/^\./, "0.") + "x";
      b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    });
  }

  // ================= my brand: a brand kit sweeps across three mismatched shorts
  if ($("brandRow")) {
    const wrap = $("brandWrap"), row = $("brandRow"), phones = $$(".phone", row);
    const caps = $$("[data-cap]", row).map((el, i) => {
      const c = new Caption(el, words(["this one went viral overnight", "three tips I wish I knew", "watch till the very end"][i]), el.classList[1]);
      c.orig = el.classList[1]; return c;
    });
    let i = 0, timers = [], touched = false;
    caps.forEach((c) => c.show(0));
    setInterval(() => {
      if (REDUCED_MOTION) return;
      caps.forEach((c) => c.show(i % c.words.length));
      phones.forEach((p) => p.querySelector(".b-prog i").style.width = ((i % 8) / 7 * 100) + "%");   // progress bars fill as the words play
      i = (i + 1) % 8;
    }, 380);
    const apply = (on) => {
      timers.forEach(clearTimeout); timers = [];
      wrap.classList.toggle("on", on);
      phones.forEach((p, k) => {
        const go = () => { p.classList.toggle("branded", on); caps[k].set(on ? "brand" : caps[k].orig);
          if (on) { const w = p.querySelector(".b-wipe"); w.classList.remove("go"); void w.offsetWidth; w.classList.add("go"); } };
        if (on && !REDUCED_MOTION) timers.push(setTimeout(go, 420 + k * 220)); else go();
      });
      $("brandBtn").textContent = on ? "✓ Saved" : "Save as My brand";
      $("brandBtn").disabled = on; $("brandReset").disabled = !on;
    };
    $("brandBtn").onclick = () => { touched = true; apply(true); };
    $("brandReset").onclick = () => { touched = true; apply(false); $("brandBtn").focus(); };
    // show it once on its own, so people see what it does without clicking
    new IntersectionObserver((es, io) => es.forEach((en) => { if (!en.isIntersecting) return; io.disconnect();
      setTimeout(() => { if (!touched) apply(true); }, 1600); }), { threshold: .6 }).observe(row);
  }

  // ================= shapes (multi choice)
  if ($("shapeChips")) {
    $("shapeChips").addEventListener("click", (e) => {
      const b = e.target.closest("button.chip"); if (!b) return;
      const onCount = $$("button.chip.on", $("shapeChips")).length;
      if (b.classList.contains("on") && onCount === 1) return;               // keep at least one
      b.classList.toggle("on");
      b.textContent = (b.classList.contains("on") ? "✓ " : "") + b.textContent.replace(/^✓ /, "");
      document.querySelector(`.shape.${b.dataset.v}`).classList.toggle("off", !b.classList.contains("on"));
    });
  }

  // ================= no uploads race
  if ($("race")) {
    let running = false;
    const go = () => {
      if (running) return; running = true;
      const t0 = performance.now();
      const step = (now) => {
        const s = (now - t0) / 1000;
        const us = clamp(s / 1.8), them = Math.min(.37, s / 22);
        $("raceUs").style.width = us * 100 + "%";
        $("raceThem").style.width = them * 100 + "%";
        $("raceUsTxt").textContent = us < 1 ? "Finding moments… " + Math.round(us * 100) + "%" : "✓ Found 5 moments. Ready to edit.";
        $("raceUsTxt").style.color = us < 1 ? "" : "var(--good)";
        $("raceThemTxt").textContent = `Uploading… ${Math.round(them * 100)}% · about ${Math.max(9, Math.round(14 - s / 2))} min left`;
        if (s < 9) requestAnimationFrame(step); else running = false;
      };
      requestAnimationFrame(step);
    };
    new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && go()), { threshold: .5 }).observe($("race"));
  }

  // ================= ads: one at a time, sound only while this part of the page is on screen
  const track = $("adTrack");
  if (track) {
    const slides = $$(".ad", track), vids = slides.map((f) => f.querySelector("video"));
    const names = track.parentElement.dataset.names.split("|");
    let cur = 0, onScreen = false, wantSound = true, activated = false;
    const mark = () => { activated = true; };
    ["pointerdown", "keydown", "touchstart"].forEach((ev) => addEventListener(ev, mark, { once: true, capture: true }));
    const load = (v) => { if (!v.src) v.src = v.dataset.src; };
    function render() {
      slides.forEach((f, k) => { const d = k - cur; f.style.setProperty("--d", d); f.style.setProperty("--a", Math.abs(d)); f.classList.toggle("on", d === 0); f.setAttribute("aria-hidden", d !== 0); });
      $$("button", $("adDots")).forEach((b, k) => b.classList.toggle("on", k === cur));
      $("adCount").textContent = String(cur + 1).padStart(2, "0") + " / " + String(slides.length).padStart(2, "0");
      $("adName").textContent = names[cur];
      $("adSound").textContent = wantSound ? "🔊" : "🔈"; $("adSound").setAttribute("aria-label", wantSound ? "Sound off" : "Sound on");
    }
    function play() {
      vids.forEach((v, k) => { if (k !== cur) { v.pause(); v.muted = true; } });
      const v = vids[cur]; load(v); if (vids[cur + 1]) load(vids[cur + 1]);
      if (!onScreen) { v.pause(); return; }
      v.muted = !(wantSound && activated);
      $("tapSound").hidden = !(wantSound && !activated);
      v.play().catch(() => { v.muted = true; $("tapSound").hidden = false; v.play().catch(() => {}); });
    }
    function go(i) { vids[cur].pause(); cur = (i + slides.length) % slides.length; vids[cur].currentTime = 0; render(); play(); }
    vids.forEach((v, k) => {
      v.addEventListener("ended", () => k === cur && go(cur + 1));
      v.addEventListener("timeupdate", () => { if (k === cur && v.duration) $("adProg").style.width = (v.currentTime / v.duration * 100) + "%"; });
    });
    $("adPrev").onclick = () => go(cur - 1);
    $("adNext").onclick = () => go(cur + 1);
    $("adDots").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(+b.dataset.i); });
    $("adSound").onclick = () => { activated = true; wantSound = !wantSound; render(); play(); };
    $("tapSound").onclick = () => { activated = true; wantSound = true; render(); play(); };
    track.addEventListener("click", (e) => { const f = e.target.closest(".ad"); if (f && +f.dataset.i !== cur) go(+f.dataset.i); else { activated = true; play(); } });
    $("ads").addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") go(cur - 1); if (e.key === "ArrowRight") go(cur + 1); });
    new IntersectionObserver((es) => es.forEach((e) => { onScreen = e.isIntersecting; play(); }), { threshold: .55 }).observe(track);
    render();
  }
})();
