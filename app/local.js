// "This phone" rendering: layout + captions drawn on a canvas, recorded with MediaRecorder,
// speech-to-text with Whisper running in the browser (transformers.js).
import * as FX from "./edits.js";
const W = 1080, H = 1920;
const even = (x) => Math.round(x / 2) * 2;
const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3";
const PHONE_MODEL = "onnx-community/whisper-base_timestamped";

export function parseTime(t) {
  if (t == null || String(t).trim() === "") return null;
  return String(t).trim().split(":").reduce((a, x) => a * 60 + Number(x), 0);
}

// ------------------------------------------------------------------ media helpers
const urlCache = new WeakMap();
function fileUrl(f) { if (!urlCache.has(f)) urlCache.set(f, URL.createObjectURL(f)); return urlCache.get(f); }

function makeVideo(file) {
  const v = document.createElement("video");
  v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.crossOrigin = "anonymous";
  v.src = fileUrl(file);
  return v;
}
function loaded(v) {
  return new Promise((res, rej) => {
    if (v.readyState >= 2) return res(v);
    v.addEventListener("loadeddata", () => res(v), { once: true });
    v.addEventListener("error", () => rej(new Error("This phone can't open that video format.")), { once: true });
  });
}
function seek(v, t) {
  return new Promise((res) => {
    t = Math.max(0, Math.min(t, (v.duration || t) - 0.05));
    if (Math.abs(v.currentTime - t) < 0.01 && v.readyState >= 2) return res();
    const done = () => { v.removeEventListener("seeked", done); res(); };
    v.addEventListener("seeked", done);
    v.currentTime = t;
    setTimeout(done, 3000);
  });
}

// ------------------------------------------------------------------ geometry (mirrors engine.py)
function fgSize(srcW, srcH, boxW, boxH, zoom, fit) {
  const sc = (fit === "fill" ? Math.max(boxW / srcW, boxH / srcH) : Math.min(boxW / srcW, boxH / srcH)) * zoom;
  const sw = even(srcW * sc), sh = even(srcH * sc);
  return { sw, sh, cw: even(Math.min(sw, boxW)), ch: even(Math.min(sh, boxH)) };
}

export function layout(s, mw, mh, hasCam) {
  const L = { s };
  if (!hasCam || s.layout === "corner") {
    const zoom = Number(!hasCam ? s.zoom : s.react_zoom) || 1;
    const g = fgSize(mw, mh, W, H, zoom, "fit");
    const top = even((H - g.ch) / 2 + Number(s.game_y || 0));
    L.bg = { x: 0, y: 0, w: W, h: H };
    L.fg = { ...g, x: (W - g.cw) / 2, y: top };
    L.capY = top + g.ch + 170 < H - 150 ? Math.min(H - 220, top + g.ch + 170) : Math.max(200, top - 150);
    if (!hasCam) return L;
    const size = even(s.cam_size || 460), b = Number(s.cam_border || 0);
    const total = size + 2 * b, m = 40, corner = s.cam_corner || "bottom-right";
    L.cam = { x: (corner.includes("left") ? m : W - total - m) + b, y: (corner.includes("top") ? 200 : H - total - 280) + b,
      w: size, h: size, border: b, circle: s.cam_shape === "circle" };
    L.capY = corner.includes("top") ? Math.min(H - 220, top + g.ch + 150) : Math.max(200, top - 150);
    return L;
  }
  const topH = even(H * Number(s.split || 0.52)), camH = H - topH;
  const gy = s.face_on_top ? camH : 0, cy = s.face_on_top ? 0 : topH;
  const g = fgSize(mw, mh, W, topH, Number(s.react_zoom) || 1, s.top_fit || "fit");
  L.bg = { x: 0, y: gy, w: W, h: topH };
  L.fg = { ...g, x: (W - g.cw) / 2, y: gy + (topH - g.ch) / 2 };
  L.cam = { x: 0, y: cy, w: W, h: camH, border: 0, circle: false, area: true };
  L.capY = s.face_on_top ? camH : topH;
  return L;
}

// ------------------------------------------------------------------ drawing
const small = document.createElement("canvas");
function drawCover(ctx, src, sw, shh, x, y, w, h, zoom = 1, mirror = false) {
  const sc = Math.max(w / sw, h / shh) * zoom;
  const cw = w / sc, ch = h / sc;
  ctx.save();
  if (mirror) { ctx.translate(x + w, y); ctx.scale(-1, 1); x = 0; y = 0; }
  ctx.drawImage(src, (sw - cw) / 2, (shh - ch) / 2, cw, ch, x, y, w, h);
  ctx.restore();
}

function drawBackground(ctx, v, s, r) {
  if (s.bg_mode === "blur") {
    const k = Math.max(2, Number(s.blur || 30) / 2.5);
    small.width = Math.max(4, Math.round(r.w / k)); small.height = Math.max(4, Math.round(r.h / k));
    const sctx = small.getContext("2d");
    sctx.imageSmoothingQuality = "high";
    drawCover(sctx, v, v.videoWidth, v.videoHeight, 0, 0, small.width, small.height);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, r.x, r.y, r.w, r.h);
    ctx.fillStyle = `rgba(0,0,0,${Number(s.bg_dim || 0)})`;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.restore();
  } else {
    ctx.fillStyle = s.bg_mode === "black" ? "#000" : (s.bg_color || "#101010");
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
}

export function drawFrame(ctx, L, main, cam, captionFn, zoom = 1, overlay = null) {
  const s = L.s;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (zoom > 1.001) {
    const fy = s.punch_focus === "top" ? 0 : H / 2;
    ctx.translate(W / 2, fy); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -fy);
  }
  drawBackground(ctx, main, s, L.bg);
  const f = L.fg, mw = main.videoWidth, mh = main.videoHeight;
  // crop to the visible part of the scaled game
  const sx = (mw * (1 - f.cw / f.sw)) / 2, sy = (mh * (1 - f.ch / f.sh)) / 2;
  ctx.drawImage(main, sx, sy, mw * f.cw / f.sw, mh * f.ch / f.sh, f.x, f.y, f.cw, f.ch);
  if (L.cam && cam && cam.videoWidth) {
    const c = L.cam;
    ctx.save();
    if (c.circle) {
      const R = c.w / 2;
      if (c.border) { ctx.fillStyle = s.cam_border_color; ctx.beginPath(); ctx.arc(c.x + R, c.y + R, R + c.border, 0, Math.PI * 2); ctx.fill(); }
      ctx.beginPath(); ctx.arc(c.x + R, c.y + R, R, 0, Math.PI * 2); ctx.clip();
    } else if (c.border) {
      ctx.fillStyle = s.cam_border_color; ctx.fillRect(c.x - c.border, c.y - c.border, c.w + 2 * c.border, c.h + 2 * c.border);
    }
    drawCover(ctx, cam, cam.videoWidth, cam.videoHeight, c.x, c.y, c.w, c.h, Number(s.cam_zoom) || 1, !!s.mirror);
    ctx.restore();
  }
  ctx.restore();
  if (overlay && overlay.alpha > 0.01) { ctx.save(); ctx.globalAlpha = overlay.alpha; ctx.fillStyle = overlay.color; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  if (captionFn) captionFn(ctx);
}

// ------------------------------------------------------------------ captions (mirrors engine.py)
export function cleanWord(t, s) {
  if (s.strip_punct !== false) t = t.replace(/[^\p{L}\p{N}'?!%$#&@+\-]/gu, "");
  return s.uppercase !== false ? t.toUpperCase() : t;
}
export function groupWords(words, s, maxGap = 0.6) {
  const maxWords = Number(s.words || 3), maxChars = Number(s.max_chars || 18);
  const groups = []; let cur = [];
  for (const w of words) {
    const chars = cur.reduce((a, x) => a + x.text.length + 1, 0) + w.text.length;
    if (cur.length && (cur.length >= maxWords || chars > maxChars || w.start - cur[cur.length - 1].end > maxGap)) { groups.push(cur); cur = []; }
    cur.push({ ...w });
    if (/[.?!,]$/.test(w.text)) { groups.push(cur); cur = []; }
  }
  if (cur.length) groups.push(cur);
  return groups;
}
const fmtTs = (t) => { const m = Math.floor(Math.max(0, t) / 60); const sec = Math.max(0, t) - m * 60; return `${String(m).padStart(2, "0")}:${sec.toFixed(2).padStart(5, "0")}`; };
export function groupsToText(groups) { return groups.map((g) => `[${fmtTs(g[0].start)}] ` + g.map((w) => w.text).join(" ")).join("\n"); }
export function textToGroups(text, old) {
  const byStart = new Map(old.map((g) => [fmtTs(g[0].start), g]));
  const out = [];
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
    if (!m) continue;
    const tokens = m[3].split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const start = Number(m[1]) * 60 + Number(m[2]);
    const g = byStart.get(`${m[1].padStart(2, "0")}:${Number(m[2]).toFixed(2).padStart(5, "0")}`);
    if (g && g.length === tokens.length) { out.push(g.map((w, i) => ({ ...w, text: tokens[i] }))); continue; }
    const end = g ? g[g.length - 1].end : start + 0.35 * tokens.length, step = (end - start) / tokens.length;
    out.push(tokens.map((t, i) => ({ text: t, start: start + i * step, end: start + (i + 1) * step })));
  }
  return out.sort((a, b) => a[0].start - b[0].start);
}

const HYPE = new Set("no way insane crazy clutch bro what wow omg god lets let's go dead died kill kills wipe wiped huge nasty sheesh yes run help win won headshot ace squad team 1v3 1v2 1v4 fire hit down knocked".split(" "));
function isKeyword(word, s) {
  const w = word.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
  const vocab = (s.vocab || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
  return HYPE.has(w) || vocab.includes(w);
}

export function captionDrawer(groups, s, capY) {
  const size = Number(s.font_size || 84), font = `900 ${size}px "${s.font || "Arial Black"}", "Arial Black", Impact, sans-serif`;
  const y = s.caption_auto_y === false ? Number(s.caption_y || 1430) : capY;
  const hookOn = s.hook_mode && s.hook_mode !== "off" && (s.hook_text || "").trim();
  return (ctx, t) => {
    if (hookOn && t < Number(s.hook_seconds || 2.5)) drawHook(ctx, s, t);
    let gi = -1;
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const end = Math.min(g[g.length - 1].end + 0.25, i + 1 < groups.length ? groups[i + 1][0].start : Infinity);
      if (t >= g[0].start && t < end) { gi = i; break; }
    }
    if (gi < 0) return;
    const g = groups[gi];
    let hi = 0;
    g.forEach((w, i) => { if (w.start <= t) hi = i; });
    const mode = s.highlight || "word";
    const anim = s.pop === false ? "none" : (s.anim || "pop");
    let items = g.map((w, i) => ({ text: cleanWord(w.text, s), raw: w.text, i, start: w.start })).filter((x) => x.text);
    if (mode === "reveal") items = items.filter((x) => x.i <= hi);
    if (!items.length) return;
    const tg = t - g[0].start, cin = s.caption_in || "none", pIn = Math.min(1, tg / 0.16);
    const scaleOf = (x) => {
      if (mode === "none" || x.i !== hi || anim === "none") return 1;
      if (cin === "zoom" && hi === 0 && tg < 0.16) return 1;
      if (anim === "pop") return 1.12;
      if (anim === "grow") return 1 + 0.25 * Math.min(1, (t - x.start) / 0.2);
      if (anim === "shake") return 1.1;
      const dt = (t - x.start) * 1000; // bounce: 0.85 -> 1.2 -> 1.12
      if (dt < 90) return 0.85 + (1.2 - 0.85) * (dt / 90);
      if (dt < 170) return 1.2 - (1.2 - 1.12) * ((dt - 90) / 80);
      return 1.12;
    };
    ctx.save();
    ctx.font = font; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    const space = ctx.measureText(" ").width;
    const widths = items.map((x) => ctx.measureText(x.text).width * scaleOf(x));
    const total = widths.reduce((a, b) => a + b, 0) + space * (items.length - 1);
    const fit = Math.min(1, (W - 80) / total);
    if (cin === "fade") ctx.globalAlpha = pIn;
    const lineDy = cin === "slide" ? 70 * (1 - pIn) : cin === "drop" ? -90 * (1 - pIn) : 0;
    const lineSc = cin === "zoom" ? 0.6 + 0.4 * pIn : 1;
    ctx.translate(W / 2, y + lineDy); ctx.scale(fit * lineSc, fit * lineSc);
    let x = -total / 2;
    const outline = Number(s.outline || 0), shadow = Number(s.shadow || 0);
    if (s.box) {
      ctx.fillStyle = hexA(s.box_color || "#000000", 0.75);
      ctx.fillRect(-total / 2 - outline - 8, -size * 0.62 - outline, total + 2 * outline + 16, size * 1.24 + 2 * outline);
    }
    items.forEach((it, k) => {
      const isHi = mode !== "none" && it.i === hi;
      const sc = scaleOf(it);
      ctx.save();
      ctx.translate(x + widths[k] / 2, 0); ctx.scale(sc, sc); ctx.textAlign = "center";
      if (anim === "shake" && isHi) { const dt = (t - it.start) * 1000; const ang = dt < 50 ? -7 : dt < 100 ? 6 : dt < 150 ? -4 : 0; ctx.rotate((ang * Math.PI) / 180); }
      if (shadow && !s.box) { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillText(it.text, shadow, shadow); }
      if (outline && !s.box) {
        if (s.glow) { ctx.shadowColor = s.outline_color || "#000"; ctx.shadowBlur = 18; }
        ctx.strokeStyle = s.outline_color || "#000"; ctx.lineWidth = outline * 2; ctx.strokeText(it.text, 0, 0);
        ctx.shadowBlur = 0;
      }
      ctx.fillStyle = isHi ? s.highlight_color : (s.keywords && isKeyword(it.raw, s) ? s.keyword_color : s.text_color);
      ctx.fillText(it.text, 0, 0);
      ctx.restore();
      x += widths[k] + space;
    });
    ctx.restore();
  };
}

function drawHook(ctx, s, t) {
  const text = (s.uppercase !== false ? s.hook_text.toUpperCase() : s.hook_text).trim();
  const size = Number(s.hook_size || 76), y = Number(s.hook_y || 230);
  const ha = s.hook_anim || "pop";
  const hs = Number(s.hook_seconds || 2.5);
  let k = 1, hdy = 0, hrot = 0;
  let alpha = t > hs - 0.25 ? Math.max(0, (hs - t) / 0.25) : 1;
  if (ha === "pop") k = t < 0.16 ? 0.7 + (1.06 - 0.7) * (t / 0.16) : t < 0.26 ? 1.06 - 0.06 * ((t - 0.16) / 0.1) : 1;
  else if (ha === "slide") hdy = -160 * (1 - Math.min(1, t / 0.24));
  else if (ha === "fade") alpha *= Math.min(1, t / 0.25);
  else if (ha === "shake") { const ms = t * 1000; hrot = ms < 60 ? -4 : ms < 120 ? 4 : ms < 180 ? -3 : ms < 240 ? 3 : 0; }
  else if (ha === "pulse") { const ph = (t * 1000) % 600; k = ph < 200 ? 1 + 0.08 * (ph / 200) : ph < 400 ? 1.08 - 0.08 * ((ph - 200) / 200) : 1; }
  const typeN = ha === "type" ? Math.round(text.length * Math.min(1, t / Math.min(0.6, hs * 0.4))) : Infinity;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 ${size}px "${s.font || "Arial Black"}", "Arial Black", Impact, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  // wrap to two lines if needed
  const words = text.split(/\s+/), lines = [];
  let cur = "";
  for (const w of words) { const tryL = cur ? cur + " " + w : w; if (ctx.measureText(tryL).width > W - 160 && cur) { lines.push(cur); cur = w; } else cur = tryL; }
  if (cur) lines.push(cur);
  const lh = size * 1.15, top = y + lh / 2;
  ctx.translate(W / 2, top + hdy); ctx.rotate((hrot * Math.PI) / 180); ctx.scale(k, k);
  let shownSoFar = 0;
  lines.forEach((ln, i) => {
    const ly = i * lh, wdt = ctx.measureText(ln).width;
    const vis = Math.max(0, Math.min(ln.length, typeN - shownSoFar));
    shownSoFar += ln.length + 1;
    const part = vis >= ln.length ? ln : ln.slice(0, vis);
    if (s.hook_style !== "Outline") {
      if (part) { ctx.fillStyle = s.hook_bg || "#FFFFFF"; ctx.fillRect(-wdt / 2 - 22, ly - lh / 2 - 6, (part === ln ? wdt : ctx.measureText(part).width) + 44, lh + 12); }
    } else if (part) { ctx.strokeStyle = "#000"; ctx.lineWidth = 14; ctx.textAlign = "left"; ctx.strokeText(part, -wdt / 2, ly); }
    ctx.fillStyle = s.hook_color || "#000"; ctx.textAlign = "left"; if (part) ctx.fillText(part, -wdt / 2, ly);
    ctx.textAlign = "center";
  });
  ctx.restore();
}

// ---- hook / title / hashtag ideas (same idea as the desktop app)
const GAME_TAGS = { marathon: ["#marathon", "#bungie", "#marathongame", "#extractionshooter"], apex: ["#apexlegends", "#apex", "#apexclips"],
  overwatch: ["#overwatch2", "#overwatch", "#ow2"], fortnite: ["#fortnite", "#fortniteclips"], valorant: ["#valorant", "#valorantclips"],
  warzone: ["#warzone", "#callofduty", "#cod"], destiny: ["#destiny2", "#bungie"], "arc raiders": ["#arcraiders", "#extractionshooter"] };
const HYPE_PHRASES = ["no way", "oh my god", "let's go", "lets go", "what was that", "are you kidding", "how did", "i can't believe", "insane", "clutch", "bro", "watch this", "did you see", "one shot"];
const TEMPLATES = ["WAIT FOR IT...", "This shouldn't have worked", "Watch the ending", "{game} fans will get this", "I can't believe this happened", "They did NOT see this coming"];
function detectGame(s, name) { const t = `${s.game || ""} ${name || ""} ${s.vocab || ""}`.toLowerCase(); return Object.keys(GAME_TAGS).find((g) => t.includes(g)) || (s.game || "").trim().toLowerCase(); }
export function suggestHooks(groups, s, name) {
  const text = groups.flat().map((w) => w.text).join(" ");
  const scored = text.split(/(?<=[.!?])\s+/).map((p) => p.trim()).filter((p) => { const n = p.split(" ").length; return n >= 2 && n <= 9; })
    .map((p) => { const l = p.toLowerCase(); return [HYPE_PHRASES.filter((h) => l.includes(h)).length * 2 + (l.match(/!/g) || []).length + (l.includes("?") ? 1 : 0), p.replace(/[ .,!?]+$/, "") + (p.includes("?") ? "?!" : "!")]; })
    .filter(([sc]) => sc > 0).sort((a, b) => b[0] - a[0]).map(([, p]) => p);
  const g = detectGame(s, name);
  const all = [...scored, ...TEMPLATES.filter((t) => g || !t.includes("{game}")).map((t) => t.replace("{game}", g ? g[0].toUpperCase() + g.slice(1) : ""))];
  return [...new Map(all.filter((t) => t.length <= 48).map((t) => [t.toLowerCase(), t])).values()].slice(0, 8);
}
export function suggestPost(groups, s, name, hook) {
  const g = detectGame(s, name), nice = g ? g[0].toUpperCase() + g.slice(1) : "";
  const tags = [...(GAME_TAGS[g] || (g ? ["#" + g.replace(/[^a-z0-9]/g, "")] : [])), ...(GAME_TAGS[g] ? ["#gaming", "#gamingclips"] : []), "#fyp", "#shorts", "#viral", "#contentcreator"];
  const base = hook || suggestHooks(groups, s, name)[0] || "Watch this";
  const titles = [base, ...(nice ? [`${base} | ${nice}`, `${nice} moments you can't make up`] : ["Moments you can't make up"])];
  return { titles, hashtags: [...new Set(tags)].join(" ") };
}

function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

// ------------------------------------------------------------------ preview
const prevCache = { main: null, cam: null, mainFile: null, camFile: null };
export async function preview(canvas, files, s) {
  canvas.width = W; canvas.height = H;
  if (prevCache.mainFile !== files.main) { prevCache.main = makeVideo(files.main); prevCache.mainFile = files.main; }
  const hasCam = (s.mode === "reaction" || s.use_webcam) && files.webcam;
  if (hasCam && prevCache.camFile !== files.webcam) { prevCache.cam = makeVideo(files.webcam); prevCache.camFile = files.webcam; }
  const main = await loaded(prevCache.main);
  const cam = hasCam ? await loaded(prevCache.cam) : null;
  const start = parseTime(s.start) || 0, end = parseTime(s.end) || main.duration;
  const at = Math.min((end - start) * 0.3, 5);
  await seek(main, start + at);
  if (cam) { const off = isFinite(Number(s.offset)) && String(s.offset).trim() !== "" ? Number(s.offset) : 0; await seek(cam, Math.max(0, start + at + off)); }
  const L = layout(s, main.videoWidth, main.videoHeight, !!cam);
  const sample = [[{ text: "THIS", start: 0, end: 0.1 }, { text: "IS", start: 0.05, end: 0.1 }, { text: "INSANE", start: 0.1, end: 9999 }]];
  const ps = { ...s, hook_seconds: 1e9 };
  if (ps.hook_mode === "auto" && !ps.hook_text) ps.hook_text = "Your hook text here";
  const cap = s.captions !== false || ps.hook_mode !== "off" ? captionDrawer(s.captions !== false ? sample : [], ps, L.capY) : null;
  let emo = null;
  if (s.emoji && s.captions !== false) {
    const mp = FX.parseEmojiMap(s.emoji_map ?? FX.EMOJI_MAP), ch = (s.emoji_other ?? "🔥").trim() || [...mp.values()][0] || "🔥";
    const size = Number(s.emoji_size || 150), [ex, ey] = FX.emojiPlace(s, s.caption_auto_y === false ? Number(s.caption_y || 1430) : L.capY, size * 1.6, 0);
    emo = (ctx) => FX.drawEmoji(ctx, ch, { ...s, emoji_anim: "fade", emoji_len: 99 }, 50, ex, ey);
  }
  drawFrame(canvas.getContext("2d"), L, main, cam, (cap || emo) && ((ctx) => { cap && cap(ctx, 1); emo && emo(ctx); }));
}

// ------------------------------------------------------------------ audio
let actx = null;
function audioCtx() { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); return actx; }
const decoded = new WeakMap();
async function decode(file) {
  if (!decoded.has(file)) {
    const buf = await file.arrayBuffer();
    decoded.set(file, await new Promise((res, rej) => audioCtx().decodeAudioData(buf, res, () => rej(new Error("Couldn't read the sound in " + file.name)))));
  }
  return decoded.get(file);
}
// sources: [{buf, from (sec in buf), at (sec in output), gain}]
async function mixdown(sources, dur, rate = 16000) {
  const len = Math.max(1, Math.ceil(dur * rate));
  const oc = new OfflineAudioContext(1, len, rate);
  for (const src of sources) {
    if (!src.buf) continue;
    const n = oc.createBufferSource(); n.buffer = src.buf;
    const g = oc.createGain(); g.gain.value = src.gain ?? 1;
    n.connect(g).connect(oc.destination);
    const from = Math.max(0, src.from), at = Math.max(0, src.at + Math.max(0, -src.from));
    if (from < src.buf.duration) n.start(at, from, Math.max(0.01, src.len ?? (dur - at)));
  }
  return (await oc.startRendering()).getChannelData(0);
}
function envelope(data, rate, hop = 0.02) {
  const n = Math.floor(rate * hop), out = new Float32Array(Math.floor(data.length / n));
  for (let i = 0; i < out.length; i++) { let e = 0; for (let j = i * n; j < i * n + n; j++) e += data[j] * data[j]; out[i] = Math.sqrt(e / n); }
  let m = 0; out.forEach((x) => (m += x)); m /= out.length || 1;
  let v = 0; out.forEach((x) => (v += (x - m) ** 2)); v = Math.sqrt(v / (out.length || 1)) || 1;
  return out.map((x) => (x - m) / v);
}
// where the footage starts inside the webcam recording (needs game sound in the webcam file)
async function autoOffset(mainBuf, camBuf) {
  const rate = 8000;
  const f = envelope(await mixdown([{ buf: mainBuf, from: 0, at: 0 }], Math.min(60, mainBuf.duration), rate), rate);
  const w = envelope(await mixdown([{ buf: camBuf, from: 0, at: 0 }], Math.min(120, camBuf.duration), rate), rate);
  let best = -1, bestLag = 0;
  for (let lag = -f.length + 50; lag < w.length - 50; lag++) {
    let sum = 0, n = 0;
    for (let i = Math.max(0, -lag); i < f.length && i + lag < w.length; i++) { sum += f[i] * w[i + lag]; n++; }
    if (n > 100) { const c = sum / n; if (c > best) { best = c; bestLag = lag; } }
  }
  return { offset: bestLag * 0.02, confident: best > 0.45 };
}

// ------------------------------------------------------------------ speech to text
let asr = null, asrDevice = null;
const LANG = { en: "english", es: "spanish", fr: "french", de: "german", pt: "portuguese", it: "italian", nl: "dutch", ja: "japanese", ko: "korean" };
async function transcribe(audio16k, s, gpu, log, onProgress = () => {}) {
  const useGpu = gpu && "gpu" in navigator;
  if (!asr || asrDevice !== useGpu) {
    log("Loading caption model (first time downloads ~150 MB)…");
    const { pipeline, env } = await import(TRANSFORMERS);
    env.allowLocalModels = false;
    const opts = useGpu ? { device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q4" } } : { dtype: "q8" };
    let lastPct = -1;
    opts.progress_callback = (p) => { if (p.status === "progress" && p.total > 5e6) { const pc = Math.round(p.progress); if (pc !== lastPct) { lastPct = pc; log(`Downloading caption model… ${pc}%`); } } };
    try { asr = await pipeline("automatic-speech-recognition", PHONE_MODEL, opts); asrDevice = useGpu; }
    catch (e) { if (!useGpu) throw e; log("GPU not available, using CPU…"); asr = await pipeline("automatic-speech-recognition", PHONE_MODEL, { dtype: "q8" }); asrDevice = false; }
  }
  log("Writing captions…");
  const lang = (s.language || "").trim().toLowerCase();
  const opts = { return_timestamps: "word", task: "transcribe", ...(lang ? { language: LANG[lang] || lang } : {}) };
  // 30 s windows that overlap by 5 s; each word is kept from the window where it sits furthest from an edge
  const R = 16000, WIN = 30, STEP = 25, EDGE = (WIN - STEP) / 2;
  const total = audio16k.length / R, n = Math.max(1, Math.ceil(Math.max(0, total - WIN) / STEP) + 1);
  const words = [];
  for (let k = 0; k < n; k++) {
    const a = k * STEP, b = Math.min(total, a + WIN);
    const out = await asr(audio16k.subarray(Math.floor(a * R), Math.floor(b * R)), opts);
    const lo = k === 0 ? -1 : a + EDGE, hi = k === n - 1 ? Infinity : a + STEP + EDGE;
    for (const c of out.chunks || []) {
      const st = a + (c.timestamp[0] ?? 0), en = c.timestamp[1] != null ? a + c.timestamp[1] : st + 0.3;
      if (c.text.trim() && st >= lo && st < hi) words.push({ text: c.text.trim(), start: st, end: en });
    }
    onProgress((k + 1) / n);
    log(`Writing captions… ${Math.round(((k + 1) / n) * 100)}%`);
  }
  return fixVocab(words, s.vocab || "");
}
// nudge near-miss spellings toward the "game words" list (the phone model can't take hints directly)
function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length]; }
function fixVocab(words, vocab) {
  const terms = vocab.split(/[,\n]/).map((t) => t.trim()).filter((t) => t && !t.includes(" ") && t.length >= 4);
  return words.map((w) => {
    const core = w.text.replace(/[^\p{L}\p{N}']/gu, "").toLowerCase();
    if (core.length < 4) return w;
    for (const t of terms) {
      const tl = t.toLowerCase();
      if (core !== tl && lev(core, tl) <= Math.max(1, Math.floor(tl.length / 4))) return { ...w, text: w.text.replace(/[\p{L}\p{N}']+/u, t) };
    }
    return w;
  });
}

// ------------------------------------------------------------------ render
function pickMime() {
  const c = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return c.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}

let primed = null;
// Call synchronously inside the button tap: phones only allow sound/playback started from a tap.
export function prime(files, s) {
  const ctx = audioCtx();
  ctx.resume();
  const main = makeVideo(files.main);
  const cam = (s.mode === "reaction" || s.use_webcam) && files.webcam ? makeVideo(files.webcam) : null;
  for (const v of [main, cam]) if (v) { const p = v.play(); if (p) p.then(() => v.pause()).catch(() => {}); }
  primed = { main, cam };
  return primed;
}

export async function make(files, s0, { gpu = true, log = () => {}, progress = () => {}, review = async (t) => t, cancel = { cancelled: false } } = {}) {
  let s = s0;
  const chk = () => { if (cancel.cancelled) throw new Error("Cancelled."); };
  let split = 0.1;   // share of the bar used before recording starts
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error("This browser can't record video. Update your phone's browser, or use My PC.");
  const { main, cam } = primed || prime(files, s);
  primed = null;
  log("Opening videos…");
  await loaded(main); if (cam) await loaded(cam);
  // ---- which pieces of the video to use (one piece, or several joined parts)
  let base;
  if (s.join_parts) {
    base = FX.parseParts(s.parts).map(([a, b]) => [Math.max(0, a), Math.min(b, main.duration)]).filter(([a, b]) => b - a > 0.1);
    if (!base.length) throw new Error("Add the parts to join (like 0:12-0:25, 1:40-1:55), or turn off \"Join several parts\".");
  } else {
    const st = parseTime(s.start) || 0;
    base = [[st, Math.min(parseTime(s.end) || main.duration, main.duration)]];
  }
  const start = base[0][0];
  const dur = base.reduce((x, [a, b]) => x + b - a, 0);   // joined length before cutting pauses
  const over = (buf, shift = 0, gain) => { let at = 0; return base.map(([a, b]) => { const e = { buf, from: a + shift, at, len: b - a, gain }; at += b - a; return e; }); };

  const hype = (on) => on === "hype" || on === "both";
  const wantWords = s.captions !== false || s.emoji || (s.cut_silence && (s.cut_by || "words") === "words") ||
    (s.punch && hype(s.punch_on || "both")) || (s.sfx && (hype(s.sfx_on || "hype") || (s.sfx_on === "punch" && s.punch)));
  const wantLoud = s.punch && (s.punch_on || "both") !== "hype";
  if (wantWords) split = 0.45;
  progress(0.01);

  // ---- sync + audio choice
  let offset = 0, gameInCam = false, mainBuf = null, camBuf = null;
  const needAudio = wantWords || s.cut_silence || wantLoud || (cam && String(s.offset || "auto").trim().toLowerCase() === "auto");
  if (needAudio) {
    log("Reading audio…");
    try { mainBuf = await decode(files.main); } catch {}
    if (cam) { try { camBuf = await decode(files.webcam); } catch {} }
    chk(); progress(0.04);
  }
  if (cam) {
    const o = String(s.offset || "auto").trim().toLowerCase();
    if (o === "auto" || o === "") {
      if (mainBuf && camBuf) {
        log("Lining up webcam and footage by their sound…");
        const r = await autoOffset(mainBuf, camBuf);
        if (r.confident) { offset = r.offset; gameInCam = true; log(`Webcam lined up (${offset >= 0 ? "+" : ""}${offset.toFixed(2)} s).`); }
        else log("Couldn't match the sound; using 0 s offset.");
      }
    } else offset = Number(o) || 0;
  }
  const audioMode = s.audio_mode === "auto" ? (gameInCam ? "webcam" : "mix") : s.audio_mode;

  // ---- the sound captions + pause cutting listen to
  let groups = [], words = [], speech = null;
  if (wantWords || s.cut_silence) {
    const gv = Number(s.game_volume ?? 0.6), vv = Number(s.voice_volume ?? 1);
    let src;
    const capSrc = s.caption_source || "auto";
    if (capSrc === "Another file...") {
      if (!files.caption_file) throw new Error("Pick the file the captions should come from.");
      src = over(await decode(files.caption_file));
    } else if (capSrc === "Footage audio" || capSrc === "Clip audio" || (capSrc === "auto" && s.mode === "short") || !camBuf) {
      src = over(mainBuf);
    } else if (capSrc === "Both mixed") {
      src = [...over(mainBuf, 0, gv), ...over(camBuf, offset, vv)];
    } else {
      src = over(camBuf, offset);
    }
    if (!src.some((x) => x.buf)) throw new Error("No sound found to make captions from.");
    speech = await mixdown(src, dur);
    if (wantWords) {
      words = await transcribe(speech, s, gpu, log, (f) => { chk(); progress(0.05 + (split - 0.07) * f); });
      chk();
      log(`Heard ${words.length} words.`);
      groups = groupWords(words, s);
    }
  }

  // ---- cut dead air
  let keep = [[0, dur]];
  if (s.cut_silence) {
    const pause = Number(s.cut_min_pause ?? 0.8), pad = Number(s.cut_padding ?? 0.15), ends = s.cut_ends !== false;
    keep = (s.cut_by || "words") === "words" && words.length ? FX.keepFromWords(words, dur, pause, pad, ends)
      : FX.keepFromQuiet(speech, 16000, dur, pause, pad, Number(s.cut_db ?? -35), ends);
    const cut = dur - FX.keptDuration(keep);
    if (cut > 0.05) {
      for (const g of groups) for (const w of g) { w.start = FX.remap(w.start, keep); w.end = Math.max(FX.remap(w.end, keep), w.start + 0.05); }
      log(`Cut ${cut.toFixed(1)} s of dead air.`);
    } else { keep = [[0, dur]]; log("No pauses long enough to cut."); }
  }
  const outDur = FX.keptDuration(keep);
  const segs = FX.sourceSegments(base, keep);
  // where one joined part meets the next (for transitions)
  const joins = s.join_parts ? segs.filter((g, i) => i > 0 && g.part !== segs[i - 1].part).map((g) => g.at) : [];

  s = { ...s };
  let ideas = null;
  if (s.hook_mode === "auto") { ideas = suggestHooks(groups, s, files.main.name); s.hook_text = ideas[0] || ""; }
  if (s.captions !== false && s.review !== false && groups.length) {
    log("Check your captions");
    chk();
    const res = await review(groupsToText(groups), s.hook_mode !== "off" ? { text: s.hook_text, ideas: ideas || suggestHooks(groups, s, files.main.name) } : null);
    if (res === null) throw new Error("Cancelled.");
    if (typeof res === "string") groups = textToGroups(res, groups);
    else { groups = textToGroups(res.text, groups); s.hook_text = res.hook; }
  }

  // ---- zoom punch-ins and sound effects (output timeline)
  const hypeT = groups.length ? FX.hypeTimes(groups) : [];
  let punchT = [];
  if (s.punch) {
    let loud = [];
    if (wantLoud && mainBuf) loud = FX.loudTimes(await mixdown(over(mainBuf), dur), 16000, keep, Number(s.punch_sens ?? 0.5));
    const on = s.punch_on || "both";
    punchT = FX.pick([...(hype(on) ? hypeT : []), ...(on !== "hype" ? loud : [])], Number(s.punch_gap ?? 2.5), Number(s.punch_max ?? 6), outDur);
    log(punchT.length ? `Zooming in on ${punchT.length} moment(s).` : "No hype moments found to zoom in on.");
  }
  let sfxT = [];
  if (s.sfx) {
    const on = s.sfx_on || "hype";
    sfxT = on === "punch" ? punchT : FX.pick([...hypeT, ...(on === "both" ? punchT.map((t) => [t, 1]) : [])], Number(s.sfx_gap ?? 2), Number(s.sfx_max ?? 6), outDur);
  }

  // ---- record
  const L = layout(s, main.videoWidth, main.videoHeight, !!cam);
  const hookOn = s.hook_mode !== "off" && (s.hook_text || "").trim();
  const capDraw = (s.captions !== false && groups.length) || hookOn ? captionDrawer(s.captions !== false ? groups : [], s, L.capY) : null;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx2d = canvas.getContext("2d");
  const ac = audioCtx(); await ac.resume();
  const dest = ac.createMediaStreamDestination();
  // routed elements go only into the recording; the others are muted so nothing plays out loud
  const route = (v, gain) => { const n = ac.createMediaElementSource(v); const g = ac.createGain(); g.gain.value = gain; n.connect(g).connect(dest); return { n, g }; };
  let gameNode = null, voiceAn = null, gameGain = 1;
  if (!cam) { route(main, Number(s.clip_volume ?? 1)); }
  else {
    if (audioMode === "mix" || audioMode === "footage") { gameGain = Number(s.game_volume ?? 0.6); gameNode = route(main, gameGain); } else main.muted = true;
    if (audioMode === "mix" || audioMode === "webcam") {
      const v = route(cam, Number(s.voice_volume ?? 1));
      if (audioMode === "mix" && s.duck !== false && gameNode) { voiceAn = ac.createAnalyser(); voiceAn.fftSize = 1024; v.g.connect(voiceAn); }
    } else cam.muted = true;
  }
  // sound effects
  const sfxPlan = [];
  if (sfxT.length) {
    let own = null;
    if (s.sfx_sound === "My own file...") {
      if (!files.sfx_file) throw new Error("Pick the sound-effect file you want to use (Sound section).");
      own = await decode(files.sfx_file);
    }
    const names = ["Boom", "Hit", "Whoosh", "Ding"];
    sfxT.forEach((t, i) => {
      const name = s.sfx_sound === "Random" ? names[(i * 7 + 3) % 4] : s.sfx_sound;
      const buf = own || FX.sfxBuffer(ac, names.includes(name) ? name : "Boom");
      sfxPlan.push({ t: Math.max(0, t - (own ? 0 : FX.SFX_LEAD[name] || 0)), buf });
    });
    log(`Adding ${sfxPlan.length} sound effect(s).`);
  }
  const anBuf = voiceAn ? new Float32Array(voiceAn.fftSize) : null;
  let duckLevel = 1;
  const duckTick = () => {  // lower the game while you talk
    if (!voiceAn) return;
    voiceAn.getFloatTimeDomainData(anBuf);
    let e = 0; for (const x of anBuf) e += x * x;
    const talking = Math.sqrt(e / anBuf.length) > 0.03;
    const target = talking ? 1 - 0.75 * Number(s.duck_amount ?? 0.6) : 1;
    duckLevel += (target - duckLevel) * (target < duckLevel ? 0.5 : 0.08);
    gameNode.g.gain.setTargetAtTime(gameGain * duckLevel, ac.currentTime, 0.03);
  };
  // transitions between joined parts: a quick dip to black (or a white flash)
  const tKind = s.join_transition || "Fade", tLen = Number(s.join_trans_len ?? 0.3);
  const overlayAt = (t) => {
    if (!joins.length || tKind === "Cut") return null;
    let a = 0;
    for (const j of joins) a = Math.max(a, 1 - Math.abs(t - j) / Math.max(0.05, tLen / 2));
    return { alpha: a, color: tKind === "Flash" ? "#FFFFFF" : "#000000" };
  };
  const emoDraw = FX.emojiDrawer(groups, s, s.caption_auto_y === false ? Number(s.caption_y || 1430) : L.capY, outDur);
  if (emoDraw) log("Adding emoji.");
  const draw = (t) => drawFrame(ctx2d, L, main, cam, (capDraw || emoDraw) && ((c) => { capDraw && capDraw(c, t); emoDraw && emoDraw(c, t); }), punchT.length ? FX.zoomAt(t, punchT, s) : 1, overlayAt(t));

  chk();
  await seek(main, segs[0].a);
  if (cam) await seek(cam, Math.max(0, segs[0].a + offset));
  draw(0);
  progress(split);

  const fps = Number(s.fps || 30) > 30 ? 60 : 30;
  const stream = new MediaStream([...canvas.captureStream(fps).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const mime = pickMime();
  const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 12_000_000, audioBitsPerSecond: 192_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise((res) => (rec.onstop = res));
  let wake = null;
  try { wake = await navigator.wakeLock?.request("screen"); } catch {}

  log("Recording your video… keep the app open");
  rec.start(1000);
  await main.play();
  let camPlaying = false, si = 0, nextFx = 0;
  const frame = () => new Promise((res) => {
    let done = false; const go = () => { if (!done) { done = true; res(); } };
    if (main.requestVideoFrameCallback && !main.paused) main.requestVideoFrameCallback(go); else requestAnimationFrame(go);
    setTimeout(go, 60);
  });
  for (;;) {
    const sg = segs[si];
    const t = sg.at + Math.max(0, main.currentTime - sg.a);
    if (cam) {
      const want = main.currentTime + offset;
      if (want >= 0) {
        if (!camPlaying) { camPlaying = true; cam.play().catch(() => {}); }
        if (Math.abs(cam.currentTime - want) > 0.25) cam.currentTime = want;
      }
    }
    draw(t);
    duckTick();
    while (nextFx < sfxPlan.length && sfxPlan[nextFx].t <= t) { FX.playSfx(ac, dest, sfxPlan[nextFx].buf, Number(s.sfx_volume ?? 0.7)); nextFx++; }
    progress(split + (1 - split) * Math.min(1, t / outDur));
    if (cancel.cancelled) {
      main.pause(); cam?.pause();
      try { rec.stop(); } catch {}
      try { wake?.release(); } catch {}
      stream.getTracks().forEach((tr) => tr.stop());
      throw new Error("Cancelled.");
    }
    if (main.currentTime >= sg.b - 0.02 || main.ended) {
      if (si + 1 >= segs.length) break;
      // jump to the next piece: pause the recording while the videos seek
      si++;
      if (rec.state === "recording") rec.pause();
      main.pause(); cam?.pause(); camPlaying = false;
      await seek(main, segs[si].a);
      if (cam) await seek(cam, Math.max(0, segs[si].a + offset));
      draw(segs[si].at);
      if (rec.state === "paused") rec.resume();
      await main.play().catch(() => {});
      continue;
    }
    if (main.paused && !main.ended) await main.play().catch(() => {});
    await frame();
  }
  main.pause(); cam?.pause();
  rec.stop();
  await stopped;
  try { wake?.release(); } catch {}
  stream.getTracks().forEach((t) => t.stop());
  const type = (mime || "video/webm").split(";")[0];
  return { blob: new Blob(chunks, { type }), ext: type.includes("mp4") ? "mp4" : "webm",
    post_info: s.post_file !== false ? suggestPost(groups, s, files.main.name, s.hook_text) : null };
}
