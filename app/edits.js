// Timeline edits for "This phone" rendering (mirrors desktop/edits.py):
// join parts, cut dead air, zoom punch-ins, sound effects.

function parseTime(t) {
  if (t == null || String(t).trim() === "") return null;
  return String(t).trim().split(":").reduce((a, x) => a * 60 + Number(x), 0);
}

export const TRANSITIONS = ["Cut", "Fade", "Flash", "Slide", "Zoom", "Dissolve", "Wipe"];
export const SFX_SOUNDS = ["Boom", "Hit", "Whoosh", "Ding", "Random", "My own file..."];
const PUNCH_WORDS = new Set(["insane", "crazy", "clutch", "omg", "sheesh", "headshot", "ace", "wipe", "wiped", "wow", "huge",
  "nasty", "unreal", "noooo", "nooo", "letsgo", "boom"]);
const PAIRS = new Set(["no way", "lets go", "let's go", "oh my", "what the"]);
const norm = (w) => w.toLowerCase().replace(/[^\w']/g, "");

export function parseParts(text) {
  const out = [];
  for (const chunk of String(text || "").split(/[,;\n]+/)) {
    const c = chunk.trim();
    if (!c) continue;
    const m = c.match(/^([\d:.]+)\s*(?:-|–|to)\s*([\d:.]+)$/);
    if (!m) throw new Error(`Can't read the part "${c}". Write parts like 0:12-0:25, 1:40-1:55`);
    const a = parseTime(m[1]), b = parseTime(m[2]);
    if (!(b > a)) throw new Error(`The part "${c}" ends before it starts.`);
    out.push([a, b]);
  }
  return out;
}

function merge(segs) {
  segs = segs.filter(([a, b]) => b - a > 0.05).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of segs) {
    if (out.length && a <= out[out.length - 1][1] + 1e-3) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b);
    else out.push([a, b]);
  }
  return out;
}
export function invert(cuts, dur) {
  const keep = [];
  let t = 0;
  for (const [a, b] of merge(cuts.map(([a, b]) => [Math.max(0, a), Math.min(dur, b)]))) {
    if (a > t) keep.push([t, a]);
    t = Math.max(t, b);
  }
  if (t < dur) keep.push([t, dur]);
  const k = keep.filter(([a, b]) => b - a > 0.08);
  return k.length ? k : [[0, dur]];
}

export function keepFromWords(words, dur, minPause, pad, trimEnds = true) {
  if (!words.length) return [[0, dur]];
  const cuts = [];
  const first = words[0].start, last = words[words.length - 1].end;
  if (trimEnds && first - pad > minPause * 0.5) cuts.push([0, first - pad]);
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    if (gap > minPause) cuts.push([words[i - 1].end + pad, words[i].start - pad]);
  }
  if (trimEnds && dur - (last + pad) > minPause * 0.5) cuts.push([last + pad, dur]);
  return invert(cuts, dur);
}

// quiet stretches of the sound (16 kHz mono Float32Array)
export function keepFromQuiet(data, rate, dur, minPause, pad, db = -35, trimEnds = true) {
  const hop = 0.05, n = Math.floor(rate * hop), steps = Math.floor(data.length / n);
  const cuts = [];
  let runStart = null;
  for (let i = 0; i <= steps; i++) {
    let quiet = false;
    if (i < steps) {
      let e = 0; for (let j = i * n; j < i * n + n; j++) e += data[j] * data[j];
      quiet = 10 * Math.log10(e / n + 1e-12) < db;
    }
    if (quiet && runStart === null) runStart = i * hop;
    if (!quiet && runStart !== null) {
      const end = i * hop;
      if (end - runStart >= minPause) {
        const a = runStart <= 0.01 && trimEnds ? 0 : runStart + pad;
        const b = end >= dur - 0.06 && trimEnds ? dur : end - pad;
        if (b - a > 0.1) cuts.push([a, b]);
      }
      runStart = null;
    }
  }
  return invert(cuts, dur);
}

export function remap(t, keep) {
  let out = 0;
  for (const [a, b] of keep) {
    if (t < a) return out;
    if (t <= b) return out + (t - a);
    out += b - a;
  }
  return out;
}
export const keptDuration = (keep) => keep.reduce((x, [a, b]) => x + b - a, 0);

// clip (joined) time pieces -> pieces of the source video, each with where it lands in the output
export function sourceSegments(base, keep) {
  const out = [];
  let acc = 0, outAt = 0;
  base.forEach(([sa, sb], part) => {
    const len = sb - sa;
    for (const [ka, kb] of keep) {
      const a = Math.max(ka, acc), b = Math.min(kb, acc + len);
      if (b - a > 0.04) { out.push({ a: sa + (a - acc), b: sa + (b - acc), at: outAt, part }); outAt += b - a; }
    }
    acc += len;
  });
  return out;
}

export function hypeTimes(groups) {
  const words = groups.flat();
  const out = [];
  words.forEach((w, i) => {
    const t = norm(w.text), nxt = i + 1 < words.length ? norm(words[i + 1].text) : "";
    if (PAIRS.has(`${t} ${nxt}`)) out.push([w.start, 2]);
    else if (PUNCH_WORDS.has(t)) out.push([w.start, 1.5]);
    else if (["no", "yes", "what"].includes(t) && /[!?]$/.test(w.text.trim())) out.push([w.start, 1]);
    else if (w.text === w.text.toUpperCase() && t.length > 2 && /[A-Z]/.test(w.text)) out.push([w.start, 0.8]);
  });
  return out;
}

export function loudTimes(data, rate, keep, sens = 0.5, hop = 0.1) {
  const n = Math.floor(rate * hop), steps = Math.floor(data.length / n);
  if (steps < 5) return [];
  const db = new Float32Array(steps);
  for (let i = 0; i < steps; i++) { let e = 0; for (let j = i * n; j < i * n + n; j++) e += data[j] * data[j]; db[i] = 10 * Math.log10(e / n + 1e-12); }
  const sorted = [...db].sort((a, b) => a - b), med = sorted[Math.floor(steps / 2)];
  const dev = [...db].map((x) => Math.abs(x - med)).sort((a, b) => a - b)[Math.floor(steps / 2)] + 1;
  const thr = med + (4.5 - 3 * sens) * dev;
  const out = [];
  for (let i = 1; i < steps; i++) {
    if (db[i] > thr && db[i] - db[i - 1] > 3) {
      const t = i * hop;
      if (keep.some(([a, b]) => a <= t && t <= b)) out.push([remap(t, keep), (db[i] - thr) / 6 + 0.5]);
    }
  }
  return out;
}

export function pick(times, gap, limit, dur) {
  const chosen = [];
  for (const [t] of [...times].sort((x, y) => y[1] - x[1])) {
    if (t < 0.3 || t > dur - 0.2) continue;
    if (chosen.every((c) => Math.abs(t - c) >= gap)) chosen.push(t);
    if (chosen.length >= limit) break;
  }
  return chosen.sort((a, b) => a - b);
}

export function zoomAt(t, times, s) {
  const amt = Math.max(0, Number(s.punch_amount ?? 1.25) - 1), len = Number(s.punch_len ?? 0.8);
  let k = 0;
  for (const t0 of times) {
    const t1 = t0 + len;
    if (t < t0 || t > t1) continue;
    if (s.punch_style === "snap") k = Math.max(k, 1);
    else k = Math.max(k, Math.max(0, Math.min(1, (t - t0) / 0.1, (t1 - t) / Math.min(0.25, len / 2))));
  }
  return 1 + amt * k;
}

// ---- sound effects, made from math (same recipes as the desktop app)
let noiseSeed = 7;
const rnd = () => { noiseSeed = (noiseSeed * 16807) % 2147483647; return noiseSeed / 2147483647 * 2 - 1; };
const RECIPES = {
  Boom: [1.4, (t) => 0.95 * Math.sin(2 * Math.PI * (42 + 90 * Math.exp(-9 * t)) * t) * Math.exp(-3.2 * t) + 0.25 * rnd() * Math.exp(-25 * t)],
  Hit: [0.5, (t) => 0.9 * Math.sin(2 * Math.PI * (70 + 160 * Math.exp(-30 * t)) * t) * Math.exp(-11 * t) + 0.6 * rnd() * Math.exp(-40 * t)],
  Whoosh: [0.55, (t) => rnd() * Math.pow(Math.sin(Math.PI * t / 0.55), 3) * 0.6],
  Ding: [1.3, (t) => 0.55 * Math.sin(2 * Math.PI * 1568 * t) * Math.exp(-3.5 * t) + 0.25 * Math.sin(2 * Math.PI * 3136 * t) * Math.exp(-6 * t) + 0.12 * Math.sin(2 * Math.PI * 4704 * t) * Math.exp(-9 * t)],
};
export const SFX_LEAD = { Whoosh: 0.3 };
const sfxCache = {};
export function sfxBuffer(ac, name) {
  if (sfxCache[name] && sfxCache[name].sampleRate === ac.sampleRate) return sfxCache[name];
  const [d, f] = RECIPES[name] || RECIPES.Boom;
  const n = Math.floor(d * ac.sampleRate), buf = ac.createBuffer(1, n, ac.sampleRate), ch = buf.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    let x = f(i / ac.sampleRate);
    if (name === "Whoosh") { lp += 0.35 * (x - lp); x = (x - lp) * 2.2; }   // crude high-pass for a breathy whoosh
    if (name === "Boom") { lp += 0.12 * (x - lp); x = lp * 1.6; }           // low-pass for a deep boom
    ch[i] = Math.max(-0.95, Math.min(0.95, x));
  }
  return (sfxCache[name] = buf);
}
export function playSfx(ac, dest, buf, vol) {
  const n = ac.createBufferSource(); n.buffer = buf;
  const g = ac.createGain(); g.gain.value = vol;
  n.connect(g).connect(dest);
  n.start();
}

// ---- emoji on hype words (mirrors desktop/emoji_fx.py)
export const EMOJI_MAP = "insane=🤯, crazy=🤯, clutch=🔥, fire=🔥, no way=😱, omg=😱, what=😳, sheesh=🥶, cold=🥶, " +
  "headshot=🎯, sniper=🎯, ace=🏆, win=🏆, won=🏆, gg=🏆, dead=💀, died=💀, rip=💀, lol=😂, lmao=😂, " +
  "funny=😂, bro=😭, wipe=💥, wiped=💥, boom=💥, kill=💥, let's go=🚀, lets go=🚀, loot=💰, money=💰, " +
  "scared=😰, help=😰, nasty=🤢, wow=😮, yes=✅, nope=❌";
export function parseEmojiMap(text) {
  const m = new Map();
  for (const part of String(text || "").split(/[,\n]+/)) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const key = part.slice(0, i).toLowerCase().replace(/[^\w' ]/g, "").trim().split(/\s+/).join(" ");
    const v = part.slice(i + 1).trim();
    if (key && v) m.set(key, v);
  }
  return m;
}
const isHype = (text) => { const t = norm(text); return PUNCH_WORDS.has(t) || (text === text.toUpperCase() && t.length > 2 && /[A-Z]/.test(text)); };
export function emojiEvents(groups, s, dur) {
  const mp = parseEmojiMap(s.emoji_map ?? EMOJI_MAP), other = (s.emoji_other ?? "🔥").trim();
  const words = groups.flat(), nw = words.map((w) => norm(w.text));
  const cands = [];
  words.forEach((w, i) => {
    let hit = null;
    for (const n of [3, 2, 1]) { const k = nw.slice(i, i + n); if (k.length === n && mp.has(k.join(" "))) { hit = mp.get(k.join(" ")); break; } }
    if (hit) cands.push([w.start, 2, hit]);
    else if (other && isHype(w.text)) cands.push([w.start, 1, other]);
  });
  const picked = pick(cands.map(([t, sc]) => [t, sc]), Number(s.emoji_gap ?? 1), Number(s.emoji_max ?? 8), dur);
  return picked.map((t) => [t, (cands.find((c) => c[0] === t) || [0, 0, other || "🔥"])[2]]);
}
export function emojiPlace(s, capY, box, i) {
  const where = s.emoji_where || "above", fs = Number(s.font_size || 84);
  let cx = 540, cy;
  if (where === "below") cy = capY + fs * 0.9 + box * 0.35;
  else if (where === "top") cy = Number(s.hook_y || 230) + (s.hook_mode !== "off" ? 200 : 0) + box / 2;
  else if (where === "random") { let seed = 1000 + i; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; cx = (0.2 + 0.6 * r()) * 1080; cy = (0.22 + 0.4 * r()) * 1920; }
  else cy = capY - fs * 0.9 - box * 0.3;
  if (where === "above" || where === "below") cx += (i % 3 ? (i % 2 ? -1 : 1) : 0) * Math.min(160, 1080 * 0.12);
  return [Math.max(box / 2, Math.min(1080 - box / 2, cx)), Math.max(box / 2, Math.min(1920 - box / 2, cy))];
}
export function drawEmoji(ctx, ch, s, t, cx, cy) {
  const size = Number(s.emoji_size || 150), len = Number(s.emoji_len || 1), anim = s.emoji_anim || "pop";
  if (t < 0 || t > len) return;
  const tIn = Math.min(1, t / 0.18), outStart = Math.max(0, len - 0.2), fadeOut = t < outStart ? 1 : Math.max(0, 1 - (t - outStart) / 0.2);
  let sc = 1, rot = 0, dy = 0, a = fadeOut;
  if (anim === "pop") sc = tIn < 1 ? 0.3 + 0.95 * tIn : 1.25 - 0.25 * Math.min(1, (t - 0.18) / 0.12);
  else if (anim === "bounce") { sc = Math.min(1, t / 0.12); dy = -Math.abs(Math.sin(t * 9)) * size * 0.25 * Math.max(0, 1 - t / Math.max(0.4, len)); }
  else if (anim === "shake") { sc = Math.min(1, 0.4 + t / 0.15); rot = 14 * Math.sin(t * 40) * Math.max(0, 1 - t / Math.max(0.4, len * 0.8)); }
  else if (anim === "float") { sc = Math.min(1, 0.5 + t / 0.2); dy = -size * 0.9 * (t / len); a = Math.min(1, t / 0.12) * (1 - Math.max(0, (t / len - 0.6) / 0.4)); }
  else if (anim === "spin") { sc = Math.min(1, t / 0.25); rot = -360 * Math.min(1, t / 0.35); }
  else a = Math.min(1, t / 0.2) * fadeOut;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.translate(cx, cy + dy); ctx.rotate((-rot * Math.PI) / 180); ctx.scale(sc, sc);
  ctx.font = `${size * 0.85}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(ch, 0, 0);
  ctx.restore();
}
export function emojiDrawer(groups, s, capY, dur) {
  if (!s.emoji || !groups.length) return null;
  const size = Number(s.emoji_size || 150), box = size * (s.emoji_anim === "float" ? 2 : 1.6);
  const ev = emojiEvents(groups, s, dur).map(([t, ch], i) => ({ t, ch, pos: emojiPlace(s, capY, box, i) }));
  return (ctx, t) => { for (const e of ev) drawEmoji(ctx, e.ch, s, t - e.t, e.pos[0], e.pos[1]); };
}
