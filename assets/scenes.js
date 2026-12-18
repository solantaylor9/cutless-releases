// Illustrated stand-in "footage" drawn on canvas, the same scenes as the v2 ads.
// Flat, graphic landscapes with gentle motion: they read as video without pretending to be real.
(() => {
  const rng = (seed) => { let s = seed * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
  const grad = (g, h, stops) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  function ridge(g, w, h, base, amp, freq, phase, color) {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) {
      const y = base - amp * (Math.sin(x * freq + phase) * .6 + Math.sin(x * freq * 2.3 + phase * 1.7) * .3 + Math.sin(x * freq * 5.1 + phase) * .1);
      g.lineTo(x, y);
    }
    g.lineTo(w, h); g.closePath(); g.fill();
  }
  function bokeh(g, t, w, h, hue = 18, seed = 3) {
    g.fillStyle = grad(g, h, [[0, `hsl(${hue + 210},35%,14%)`], [.55, `hsl(${hue + 5},45%,22%)`], [1, `hsl(${hue - 5},55%,12%)`]]); g.fillRect(0, 0, w, h);
    const r = rng(seed); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 34; i++) {
      const bx = r() * w * 1.4 - w * .2, by = h * (.25 + r() * .6), rad = (30 + r() * 110) * (w / 1080), hh = hue + (r() - .5) * 50;
      const x = ((bx - t * (18 + r() * 30)) % (w * 1.4) + w * 1.4) % (w * 1.4) - w * .2;
      const a = .10 + r() * .22 * (.75 + .25 * Math.sin(t * (1 + r()) + i));
      const gr = g.createRadialGradient(x, by, 0, x, by, rad);
      gr.addColorStop(0, `hsla(${hh},90%,70%,${a})`); gr.addColorStop(.75, `hsla(${hh},90%,62%,${a * .8})`); gr.addColorStop(1, `hsla(${hh},90%,60%,0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, by, rad, 0, 7); g.fill();
    }
    g.globalCompositeOperation = "source-over";
  }
  const personX = (t) => .5 + .27 * Math.sin(t * .55) + .06 * Math.sin(t * 1.7);
  const S = {
    sunset(g, t, w, h) {
      g.fillStyle = grad(g, h, [[0, "#2B1E3F"], [.35, "#7A3B5E"], [.55, "#E8785A"], [.62, "#F7B267"], [.63, "#3F2E56"], [1, "#1E1A33"]]); g.fillRect(0, 0, w, h);
      const sy = h * .56 - Math.sin(t * .3) * h * .01, sun = g.createRadialGradient(w * .5, sy, 0, w * .5, sy, Math.min(w, h) * .32);
      sun.addColorStop(0, "rgba(255,226,160,1)"); sun.addColorStop(.35, "rgba(255,200,120,.9)"); sun.addColorStop(.36, "rgba(255,160,110,.35)"); sun.addColorStop(1, "rgba(255,120,90,0)");
      g.fillStyle = sun; g.fillRect(0, 0, w, h * .625);
      g.save(); g.beginPath(); g.rect(0, h * .625, w, h); g.clip();
      for (let i = 0; i < 26; i++) { const y = h * .63 + i * i * 1.1 * (h / 1920), k = 1 - i / 26;
        g.fillStyle = `rgba(255,${190 - i * 3},${130 - i * 2},${.55 * k})`;
        const ww = w * .28 * k * (.8 + .2 * Math.sin(t * 2 + i)); g.fillRect(w * .5 - ww / 2 + Math.sin(t * 1.3 + i * .7) * 6, y, ww, 2 + i * .25); }
      g.restore();
      ridge(g, w, h, h * .64, 18, .012, 1.2, "#2A2140");
    },
    mountains(g, t, w, h) {
      g.fillStyle = grad(g, h, [[0, "#BFD9E8"], [.5, "#F2E3D3"], [1, "#E9C9B0"]]); g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,.85)"; const r = rng(7);
      for (let i = 0; i < 6; i++) { const x = ((r() * w * 1.5 + t * (10 + i * 4)) % (w * 1.5)) - w * .25, y = h * (.12 + r() * .2), s = 40 + r() * 60;
        g.beginPath(); g.ellipse(x, y, s * 1.6, s * .45, 0, 0, 7); g.ellipse(x + s * .6, y - s * .25, s * .8, s * .45, 0, 0, 7); g.fill(); }
      ridge(g, w, h, h * .52, 120, .006, .5 + t * .02, "#9FB8C8");
      ridge(g, w, h, h * .62, 100, .009, 2 + t * .05, "#6F8FA3");
      ridge(g, w, h, h * .74, 70, .014, 4 + t * .12, "#3F5E6E");
      ridge(g, w, h, h * .86, 40, .02, 1 + t * .3, "#22343F");
    },
    city(g, t, w, h) { bokeh(g, t, w, h, 16, 5); },
    warm(g, t, w, h) { bokeh(g, t, w, h, 28, 9); },
    neon(g, t, w, h) {
      g.fillStyle = "#120F1C"; g.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * .45;
      for (let i = 0; i < 14; i++) {
        const z = ((i / 14 + t * .18) % 1), s = Math.pow(z, 2.2) * 3.2 + .05, a = Math.min(1, z * 2) * (1 - z * .3);
        g.strokeStyle = i % 3 === 0 ? `rgba(255,90,78,${a})` : i % 3 === 1 ? `rgba(120,140,255,${a})` : `rgba(255,190,120,${a * .8})`;
        g.lineWidth = 3 + s * 6; g.beginPath(); g.roundRect(cx - w * .3 * s, cy - h * .3 * s, w * .6 * s, h * .6 * s, 30 * s); g.stroke();
      }
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, w * .5); glow.addColorStop(0, "rgba(255,120,110,.25)"); glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
    },
    sea(g, t, w, h) {
      g.fillStyle = grad(g, h, [[0, "#0F1E33"], [.45, "#22406A"], [.55, "#2F5A86"], [1, "#0E2238"]]); g.fillRect(0, 0, w, h);
      const r = rng(3); g.fillStyle = "#fff";
      for (let i = 0; i < 40; i++) { g.globalAlpha = .3 + .5 * Math.abs(Math.sin(t * 2 + i)); g.fillRect(r() * w, r() * h * .4, 3, 3); } g.globalAlpha = 1;
      g.fillStyle = "#F6EBD0"; g.beginPath(); g.arc(w * .7, h * .2, 46, 0, 7); g.fill();
      g.fillStyle = "rgba(246,235,208,.15)"; g.beginPath(); g.arc(w * .7, h * .2, 80, 0, 7); g.fill();
      for (let k = 0; k < 6; k++) ridge(g, w, h, h * (.5 + k * .09), 14 + k * 4, .02 - k * .002, t * (1 + k * .3) + k, `rgba(${20 + k * 6},${50 + k * 10},${90 + k * 12},.9)`);
      for (let i = 0; i < 18; i++) { const y = h * .52 + i * 14; g.fillStyle = `rgba(246,235,208,${.35 - i * .018})`; g.fillRect(w * .7 - 30 + Math.sin(t * 2 + i) * 10, y, 60 - i * 2, 3); }
    },
    // wide shot with a person walking around in it (for "Follow my face")
    wide(g, t, w, h) {
      S.mountains(g, t * .6, w, h);
      const x = personX(t) * w, base = h * 1.02, s = h / 1080;
      g.fillStyle = "#E24C3F"; g.beginPath(); g.ellipse(x, base, 170 * s, 260 * s, 0, Math.PI, 0); g.fill();       // sweater
      g.fillStyle = "#1E1A22"; g.beginPath(); g.arc(x, base - 330 * s, 92 * s, 0, 7); g.fill();                        // head
      g.fillRect(x - 34 * s, base - 260 * s, 68 * s, 30 * s);                                                          // neck
    },
  };
  // a talking-head podcast frame (for the "long video" in demos)
  S.podcast = (g, t, w, h) => {
    g.fillStyle = grad(g, h, [[0, "#3B2A2F"], [1, "#1C1517"]]); g.fillRect(0, 0, w, h);
    const lamp = g.createRadialGradient(w * .8, h * .15, 0, w * .8, h * .15, w * .5); lamp.addColorStop(0, "rgba(255,190,120,.45)"); lamp.addColorStop(1, "rgba(255,190,120,0)");
    g.fillStyle = lamp; g.fillRect(0, 0, w, h);
    const r = rng(11); g.fillStyle = "rgba(255,255,255,.05)";
    for (let i = 0; i < 12; i++) g.fillRect(r() * w, h * .1 + r() * h * .3, w * .02, h * .2);                       // shelf books
    const tall = h > w, x = w * (.5 + .015 * Math.sin(t * .8)), s = tall ? 1.35 : Math.min(w, h * 1.4) / 1080, base = h * (tall ? .8 : 1.02), talk = Math.abs(Math.sin(t * 7)) * .6;
    g.fillStyle = "#FF5A4E"; g.beginPath(); g.ellipse(x, base, 260 * s, 330 * s, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#E7B89A"; g.beginPath(); g.arc(x, base - 420 * s, 120 * s, 0, 7); g.fill();
    g.fillStyle = "#2A1E1C"; g.beginPath(); g.arc(x, base - 450 * s, 124 * s, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    g.fillStyle = "#5A2A24"; g.beginPath(); g.ellipse(x, base - 370 * s, 26 * s, (6 + talk * 18) * s, 0, 0, 7); g.fill();  // mouth
    g.fillStyle = "#26222A"; g.fillRect(x + 150 * s, base - 380 * s, 60 * s, 150 * s); g.beginPath(); g.arc(x + 180 * s, base - 390 * s, 46 * s, 0, 7); g.fill(); // mic
  };

  // ---- one animation loop for every scene on the page; each only draws while on screen
  const players = new Set();
  const vis = new IntersectionObserver((es) => es.forEach((e) => { e.target._p && (e.target._p.visible = e.isIntersecting); }), { rootMargin: "100px" });
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    players.forEach((p) => {
      if (!p.visible || p.paused || (window.REDUCED_MOTION && (!p.always || window.MOTION_PAUSED))) return;
      p.t += dt * p.speed;
      p.draw();
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Scenes.play(canvas, "sunset") → { kind, speed, t, paused, draw(), stop() }
  // The scene is drawn in a logical space whose long side is 1920, so it looks the same at any size.
  function play(canvas, kind, opts = {}) {
    const p = { kind, speed: opts.speed ?? 1, t: opts.t ?? Math.random() * 20, paused: false, visible: true, after: opts.after, always: !!opts.always };
    const g = canvas.getContext("2d");
    const fit = () => {
      const dpr = Math.min(2, devicePixelRatio || 1), r = canvas.getBoundingClientRect();
      canvas.width = Math.max(2, Math.round(r.width * dpr)); canvas.height = Math.max(2, Math.round(r.height * dpr));
    };
    p.draw = () => {
      const cw = canvas.width, ch = canvas.height, long = 1920, k = Math.max(cw, ch) / long, w = cw / k, h = ch / k;
      g.setTransform(k, 0, 0, k, 0, 0); g.save(); S[p.kind](g, p.t, w, h); g.restore(); p.after && p.after(g, w, h, p.t);
    };
    p.fit = () => { fit(); p.draw(); };
    p.stop = () => players.delete(p);
    new ResizeObserver(p.fit).observe(canvas);
    canvas._p = p; vis.observe(canvas); fit();
    players.add(p); p.draw();
    return p;
  }
  // Draw one scene into an offscreen canvas (for crops)
  function offscreen(kind, w = 1920, h = 1080) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d");
    return { canvas: c, draw: (t) => { S[kind](g, t, w, h); } };
  }
  window.Scenes = { play, offscreen, personX, list: Object.keys(S) };
})();
