// Free and Pro versions on the phone. Same rules as desktop/tier.py, keep the two in step.
// When the phone makes videos on a PC that has Pro, the phone gets Pro too.

export const BUY_URL = "";        // fill in when the website + Paddle exist (blank = "coming soon")
export const PRICES = { month: "$5.99 / month", year: "$57 / year" };

export const PRO_SWITCHES = {
  join_parts: "Join several parts", cut_silence: "Cut dead air", punch: "Zoom punch-ins",
  sfx: "Sound effects", emoji: "Emoji on hype words", keywords: "Color hype words", glow: "Glow",
};
export const FREE_CHOICES = {
  caption_in: [["none"], "none"],
  hook_anim: [["pop", "none"], "pop"],
  anim: [["pop", "bounce", "none"], "pop"],
  highlight: [["word", "none"], "word"],
  caption_style: [["Custom", "Punchy (yellow pop)", "Clean box"], "Custom"],
};
export const CHOICE_NAMES = { caption_in: "Line entrance", hook_anim: "Hook animation", anim: "Word animation",
  highlight: "Word reveal", caption_style: "Caption style" };

export const PRO_LIST = [
  ["✂", "Cut dead air", "Removes the pauses when nobody is talking."],
  ["🎬", "Join parts", "Make one video from a few moments, with transitions."],
  ["🎥", "Record your reaction in the app", "Watch the clip and record your face, already lined up."],
  ["🔎", "Zoom punch-ins", "Quick zooms on hype moments."],
  ["💥", "Sound effects", "A hit sound on hype words and loud moments."],
  ["🤯", "Emoji on hype words", "INSANE 🤯, clutch 🔥 and your own word list."],
  ["✨", "All animations and caption styles", "Grow, shake, slide, typewriter, word reveal, hype word colors, glow."],
  ["★", "Starter presets", "Ready-made looks for shorts, reactions, montages and talking clips."],
];

export const isGated = (k) => k in PRO_SWITCHES || k in FREE_CHOICES;
export function isProValue(k, v) {
  if (k in PRO_SWITCHES) return !!v;
  if (k in FREE_CHOICES) return !FREE_CHOICES[k][0].includes(v);
  return false;
}
export function lockedNames(s) {
  const out = [];
  for (const [k, n] of Object.entries(PRO_SWITCHES)) if (s[k]) out.push(n);
  for (const [k, [free]] of Object.entries(FREE_CHOICES)) if (k in s && !free.includes(s[k])) out.push(CHOICE_NAMES[k]);
  return out;
}
export function freeSettings(s) {
  const o = { ...s };
  for (const k of Object.keys(PRO_SWITCHES)) if (o[k]) o[k] = false;
  for (const [k, [free, fb]] of Object.entries(FREE_CHOICES)) if (k in o && !free.includes(o[k])) o[k] = fb;
  return o;
}

// ------------------------------------------------------------------ Pro on the phone
// The phone has no license of its own: Pro keys are tied to one computer, and anything checked only inside a
// browser can be switched on by anyone. So the phone gets Pro only while it makes videos through a Pro PC.
const state = { pcPro: false, onPC: () => false, listeners: [] };
export function isPro() { return state.pcPro && state.onPC(); }
export function onChange(fn) { state.listeners.push(fn); }
const changed = () => state.listeners.forEach((f) => f());

export async function init(onPC) {
  state.onPC = onPC;
  localStorage.removeItem("ct_license");   // old pasted keys don't work any more
}
export function setPcPro(v) { const before = isPro(); state.pcPro = !!v; if (isPro() !== before) changed(); }
export function describe() { return isPro() ? "Pro (from your PC)" : "Free version"; }
export const currentKey = () => "";
