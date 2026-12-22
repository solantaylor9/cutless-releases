// Cutless phone app: UI, settings, presets, and "My PC" rendering.
// "This phone" rendering lives in local.js and is loaded only when needed.

import * as Local from "./local.js";
import { TRANSITIONS, SFX_SOUNDS, sfxBuffer, EMOJI_MAP } from "./edits.js";
import { openRecorder } from "./recorder.js";
import * as Pro from "./pro.js";
import * as Lib from "./library.js";
import { initChop } from "./chop.js";

const $ = (id) => document.getElementById(id);
const DEFAULTS = {
  mode: "short", start: "", end: "",
  zoom: 1.0, game_y: 0, bg_mode: "blur", bg_color: "#101010", blur: 30, bg_dim: 0.25,
  layout: "stack", split: 0.52, face_on_top: false, top_fit: "fit", react_zoom: 1.0, cam_zoom: 1.0,
  cam_size: 460, cam_corner: "bottom-right", cam_shape: "square", cam_border: 6, cam_border_color: "#FFFFFF",
  mirror: false, offset: "auto", use_webcam: false,
  clip_volume: 1.0, game_volume: 0.6, voice_volume: 1.0, audio_mode: "auto",
  captions: true, caption_source: "auto", model: "Accurate (large-v3-turbo)", language: "en",
  vocab: "", review: true,
  font: "Arial Black", font_size: 84, text_color: "#FFFFFF", highlight_color: "#FFE600", highlight: "word",
  outline_color: "#000000", outline: 7, shadow: 3, box: false, box_color: "#000000",
  words: 3, max_chars: 18, uppercase: true, pop: true, strip_punct: true,
  caption_auto_y: true, caption_y: 1430, fps: 60, quality: "High",
  anim: "pop", keywords: false, keyword_color: "#3EE0FF", glow: false, caption_style: "Custom",
  hook_mode: "off", hook_text: "", hook_seconds: 2.5, hook_style: "Box", hook_color: "#000000", hook_bg: "#FFFFFF",
  hook_size: 76, hook_y: 230, game: "", post_file: true,
  duck: true, duck_amount: 0.6, mic_clean: true, mic_denoise: 12, loudness: true, campaign: "None", gpu: "auto",
  join_parts: false, parts: "", join_transition: "Fade", join_trans_len: 0.3,
  cut_silence: false, cut_by: "words", cut_min_pause: 0.8, cut_padding: 0.15, cut_db: -35, cut_ends: true,
  punch: false, punch_on: "both", punch_amount: 1.25, punch_len: 0.8, punch_style: "smooth", punch_max: 6, punch_gap: 2.5,
  punch_sens: 0.5, punch_focus: "center",
  sfx: false, sfx_on: "hype", sfx_sound: "Boom", sfx_volume: 0.7, sfx_max: 6, sfx_gap: 2,
  caption_in: "none", hook_anim: "pop",
  emoji: false, emoji_where: "above", emoji_size: 150, emoji_anim: "pop", emoji_len: 1, emoji_max: 8, emoji_gap: 1,
  emoji_other: "🔥", emoji_map: EMOJI_MAP,
};
// starter presets (same as the desktop app's ★ presets)
const BUILTIN_PRESETS = {
  "★ Punchy short": { caption_style: "Punchy (yellow pop)", font: "Arial Black", font_size: 84, highlight: "word", highlight_color: "#FFE600", anim: "pop", caption_in: "zoom", words: 3, uppercase: true, hook_mode: "auto", hook_anim: "pop", hook_style: "Box", punch: true, punch_on: "both", punch_amount: 1.2, punch_style: "smooth", sfx: true, sfx_on: "punch", sfx_sound: "Boom", sfx_volume: 0.6, emoji: true, emoji_anim: "pop", emoji_where: "above", bg_mode: "blur", blur: 30 },
  "★ Reaction (stacked)": { layout: "stack", split: 0.55, face_on_top: false, caption_style: "Bouncy (green)", font_size: 90, highlight: "word", highlight_color: "#4CFF6A", anim: "bounce", caption_in: "slide", words: 2, hook_mode: "auto", hook_anim: "slide", duck: true, duck_amount: 0.6, mic_clean: true, cut_silence: true, cut_by: "words", cut_min_pause: 0.8, punch: true, punch_on: "loud", punch_amount: 1.15, sfx: true, sfx_on: "hype", sfx_sound: "Hit", sfx_volume: 0.5, emoji: true, emoji_anim: "bounce", emoji_where: "above" },
  "★ Face-cam corner": { layout: "corner", cam_corner: "bottom-right", cam_shape: "circle", cam_size: 420, cam_border: 8, cam_border_color: "#FFFFFF", caption_style: "Clean box", font: "Arial", font_size: 70, highlight: "none", anim: "none", box: true, box_color: "#000000", words: 5, max_chars: 26, uppercase: false, caption_in: "fade", hook_mode: "auto", hook_anim: "fade", emoji: false, punch: false, sfx: false },
  "★ Hype montage": { join_transition: "Flash", join_trans_len: 0.25, caption_style: "One word at a time", font: "Impact", font_size: 120, words: 1, highlight: "word", highlight_color: "#FFFFFF", anim: "shake", caption_in: "none", hook_mode: "auto", hook_anim: "shake", punch: true, punch_on: "both", punch_amount: 1.3, punch_style: "snap", punch_len: 0.5, sfx: true, sfx_on: "both", sfx_sound: "Random", sfx_volume: 0.7, emoji: true, emoji_anim: "spin", emoji_where: "random" },
  "★ Chill commentary": { caption_style: "Clean box", font: "Arial", font_size: 70, highlight: "none", anim: "none", box: true, words: 5, max_chars: 26, uppercase: false, caption_in: "fade", hook_mode: "custom", hook_anim: "fade", hook_style: "Outline", cut_silence: true, cut_by: "words", cut_min_pause: 1.0, punch: false, sfx: false, emoji: false, duck: true, duck_amount: 0.4 },
};
// your own settings that a preset never changes
const PERSONAL = ["mode", "start", "end", "parts", "join_parts", "vocab", "game", "model", "language", "campaign", "offset", "use_webcam", "caption_source", "emoji_map"];

// same looks as the desktop app's "Style template" menu
const CAPTION_STYLES = {
  "Punchy (yellow pop)": { font: "Arial Black", font_size: 84, text_color: "#FFFFFF", highlight_color: "#FFE600", highlight: "word", anim: "pop", outline: 7, outline_color: "#000000", shadow: 3, box: false, words: 3, uppercase: true, keywords: false, glow: false },
  "Bouncy (green)": { font: "Arial Black", font_size: 90, text_color: "#FFFFFF", highlight_color: "#4CFF6A", highlight: "word", anim: "bounce", outline: 8, outline_color: "#000000", shadow: 4, box: false, words: 2, uppercase: true, keywords: false, glow: false },
  "One word at a time": { font: "Impact", font_size: 120, text_color: "#FFFFFF", highlight_color: "#FFFFFF", highlight: "word", anim: "bounce", outline: 9, outline_color: "#000000", shadow: 4, box: false, words: 1, uppercase: true, keywords: false, glow: false },
  "Word reveal": { font: "Arial Black", font_size: 84, text_color: "#FFFFFF", highlight_color: "#FFE600", highlight: "reveal", anim: "pop", outline: 7, outline_color: "#000000", shadow: 3, box: false, words: 4, uppercase: true, keywords: false, glow: false },
  "Clean box": { font: "Arial", font_size: 70, text_color: "#FFFFFF", highlight_color: "#FFFFFF", highlight: "none", anim: "none", outline: 14, box: true, box_color: "#000000", shadow: 0, words: 5, max_chars: 26, uppercase: false, keywords: false, glow: false },
  "Keyword color": { font: "Arial Black", font_size: 84, text_color: "#FFFFFF", highlight_color: "#FFFFFF", highlight: "none", anim: "none", outline: 7, outline_color: "#000000", shadow: 3, box: false, words: 3, uppercase: true, keywords: true, keyword_color: "#FF3B5C", glow: false },
  "Neon": { font: "Arial Black", font_size: 84, text_color: "#FFFFFF", highlight_color: "#3EE0FF", highlight: "word", anim: "pop", outline: 6, outline_color: "#B026FF", shadow: 0, box: false, words: 3, uppercase: true, keywords: false, glow: true },
};
let CAMPAIGNS = ["None"];
const pct = (v) => Math.round(v * 100) + "%";
const SRC_SHORT = [["auto", "Clip audio"], ["Another file...", "Another file…"]];
const SRC_SHORT_CAM = [["auto", "Clip audio"], ["My voice (webcam)", "My voice (webcam)"], ["Both mixed", "Both mixed"], ["Another file...", "Another file…"]];
const camOn = (s) => s.mode === "reaction" || !!s.use_webcam;
const SRC_REACT = [["auto", "My voice (webcam)"], ["Footage audio", "Footage audio"], ["Both mixed", "Both mixed"], ["Another file...", "Another file…"]];

// k: setting key; t: control type; only: nocam|cam; when: show condition; adv: behind "More options"; pcOnly: hidden in phone mode
const capsOn = (s) => s.captions !== false;
const hookOn = (s) => s.hook_mode !== "off";
const stack = (s) => s.layout === "stack", corner = (s) => s.layout === "corner";
const joinOn = (s) => !!s.join_parts, punchOn = (s) => !!s.punch, cutOn = (s) => !!s.cut_silence, sfxOn = (s) => !!s.sfx;
const SECTIONS = [
  { mount: "files_extra", items: [
    { k: "join_parts", label: "Join several parts into one video", t: "switch" },
    { k: "parts", label: "Parts (start-end, in order), e.g. 0:12-0:25, 1:40-1:55", t: "text", when: joinOn },
    { k: "join_transition", label: "Transition", t: "select", opts: TRANSITIONS.map((x) => [x, x]), when: joinOn },
    { k: "join_trans_len", label: "Transition length", t: "range", min: 0.1, max: 1, step: 0.05, fmt: (v) => v.toFixed(2) + " s", when: (s) => joinOn(s) && s.join_transition !== "Cut" },
  ]},
  { id: "files", title: "Cut dead air", pro: true, moreWhen: cutOn, items: [
    { k: "cut_silence", label: "Cut the pauses when nobody talks", t: "switch" },
    { k: "cut_by", label: "Find pauses by", t: "seg", opts: [["words", "Gaps between words"], ["volume", "Quiet sound"]], when: cutOn },
    { k: "cut_min_pause", label: "Cut pauses longer than", t: "range", min: 0.3, max: 3, step: 0.1, fmt: (v) => v.toFixed(1) + " s", when: cutOn },
    { k: "cut_padding", label: "Breathing room kept", t: "range", min: 0, max: 0.5, step: 0.05, fmt: (v) => v.toFixed(2) + " s", when: cutOn, adv: true },
    { k: "cut_db", label: "Counts as quiet below", t: "range", min: -60, max: -20, step: 1, fmt: (v) => v + " dB", when: (s) => cutOn(s) && s.cut_by === "volume", adv: true },
    { k: "cut_ends", label: "Trim quiet start and end", t: "switch", when: cutOn, adv: true },
  ]},
  { id: "look", title: "Layout", only: "nocam", items: [
    { k: "zoom", label: "Video size", t: "range", min: 1, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) + "x" },
    { k: "game_y", label: "Video position (up/down)", t: "range", min: -700, max: 700, step: 10 },
  ]},
  { id: "look", title: "Layout", only: "cam", items: [
    { k: "layout", label: "Layout", t: "seg", opts: [["stack", "Stacked"], ["corner", "Face in corner"]] },
    { k: "react_zoom", label: "Video size", t: "range", min: 1, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) + "x" },
    { k: "split", label: "Video area height", t: "range", min: 0.35, max: 0.75, step: 0.01, fmt: pct, when: stack },
    { k: "face_on_top", label: "Face on top", t: "switch", when: stack },
    { k: "cam_corner", label: "Webcam corner", t: "select", opts: [["bottom-right", "Bottom right"], ["bottom-left", "Bottom left"], ["top-right", "Top right"], ["top-left", "Top left"]], when: corner },
    { k: "cam_shape", label: "Webcam shape", t: "seg", opts: [["square", "Square"], ["circle", "Circle"]], when: corner },
    { k: "cam_size", label: "Webcam size", t: "range", min: 200, max: 800, step: 10, fmt: (v) => v + "px", when: corner },
    { k: "offset", label: "Webcam sync (auto or seconds)", t: "text" },
    { k: "top_fit", label: "Video fit", t: "seg", opts: [["fit", "Whole frame"], ["fill", "Fill (crop)"]], when: stack, adv: true },
    { k: "cam_zoom", label: "Webcam zoom", t: "range", min: 1, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) + "x", adv: true },
    { k: "cam_border", label: "Border width", t: "range", min: 0, max: 24, step: 1, when: corner, adv: true },
    { k: "cam_border_color", label: "Border color", t: "color", when: corner, adv: true },
    { k: "mirror", label: "Mirror webcam", t: "switch", adv: true },
  ]},
  { id: "look", title: "Background", items: [
    { k: "bg_mode", label: "Style", t: "seg", opts: [["blur", "Blurred"], ["black", "Black"], ["color", "Color"]] },
    { k: "blur", label: "Blur strength", t: "range", min: 5, max: 60, step: 1, when: (s) => s.bg_mode === "blur" },
    { k: "bg_dim", label: "Darken", t: "range", min: 0, max: 0.7, step: 0.05, fmt: pct, when: (s) => s.bg_mode === "blur" },
    { k: "bg_color", label: "Color", t: "color", when: (s) => s.bg_mode === "color" },
  ]},
  { id: "look", title: "Zoom punch-ins", pro: true, moreWhen: punchOn, items: [
    { k: "punch", label: "Quick zooms on hype moments", t: "switch" },
    { k: "punch_on", label: "Zoom on", t: "seg", opts: [["hype", "Hype words"], ["loud", "Loud moments"], ["both", "Both"]], when: punchOn },
    { k: "punch_amount", label: "How far", t: "range", min: 1.05, max: 1.6, step: 0.05, fmt: (v) => v.toFixed(2) + "x", when: punchOn },
    { k: "punch_len", label: "How long", t: "range", min: 0.3, max: 2, step: 0.1, fmt: (v) => v.toFixed(1) + " s", when: punchOn },
    { k: "punch_style", label: "Motion", t: "seg", opts: [["smooth", "Smooth"], ["snap", "Snap"]], when: punchOn },
    { k: "punch_max", label: "Most zooms per video", t: "range", min: 1, max: 15, step: 1, when: punchOn, adv: true },
    { k: "punch_gap", label: "Time between zooms", t: "range", min: 1, max: 8, step: 0.5, fmt: (v) => v + " s", when: punchOn, adv: true },
    { k: "punch_sens", label: "Loud moment sensitivity", t: "range", min: 0, max: 1, step: 0.05, fmt: pct, when: (s) => punchOn(s) && s.punch_on !== "hype", adv: true },
    { k: "punch_focus", label: "Zoom toward", t: "seg", opts: [["center", "Center"], ["top", "Top"]], when: punchOn, adv: true },
  ]},
  { id: "captions", title: "Captions", open: true, items: [
    { k: "captions", label: "Captions on", t: "switch" },
    { k: "caption_source", label: "Make captions from", t: "select", when: capsOn, opts: (s) => (s.mode === "reaction" ? SRC_REACT : s.use_webcam ? SRC_SHORT_CAM : SRC_SHORT) },
    { k: "caption_file", label: "Caption file", t: "file", when: (s) => capsOn(s) && s.caption_source === "Another file..." },
    { k: "model", label: "Accuracy", t: "select", pcOnly: true, when: capsOn, opts: [["Fast (small)", "Fast"], ["Accurate (large-v3-turbo)", "Accurate"], ["Most accurate, slow (large-v3)", "Most accurate (slow)"]] },
    { k: "vocab", label: "Special words / names to spell right", t: "text", when: capsOn },
    { k: "review", label: "Review captions before render", t: "switch", when: capsOn },
    { k: "language", label: "Language (en, es, … blank = auto)", t: "text", when: capsOn, adv: true },
  ]},
  { id: "captions", title: "Caption style", when: capsOn, items: [
    { k: "caption_style", label: "Style template", t: "select", opts: () => [["Custom", "Custom"], ...Object.keys(CAPTION_STYLES).map((n) => [n, n])] },
    { k: "font", label: "Font", t: "select", opts: ["Arial Black", "Impact", "Arial", "Verdana", "Trebuchet MS", "Georgia", "Comic Sans MS", "Montserrat", "Bebas Neue"].map((f) => [f, f]) },
    { k: "font_size", label: "Size", t: "range", min: 40, max: 150, step: 1 },
    { k: "text_color", label: "Text color", t: "color" },
    { k: "highlight", label: "Highlight", t: "seg", opts: [["word", "Word by word"], ["reveal", "Reveal"], ["none", "Whole line"]] },
    { k: "highlight_color", label: "Highlight color", t: "color", when: (s) => s.highlight !== "none" },
    { k: "anim", label: "Word animation", t: "select", opts: [["pop", "Pop"], ["bounce", "Bounce"], ["grow", "Grow"], ["shake", "Shake"], ["none", "None"]], when: (s) => s.highlight !== "none" && s.pop },
    { k: "caption_in", label: "Line entrance", t: "select", opts: [["none", "None"], ["fade", "Fade in"], ["slide", "Slide up"], ["drop", "Drop in"], ["zoom", "Zoom in"]] },
    { k: "words", label: "Words on screen", t: "range", min: 1, max: 6, step: 1 },
    { k: "caption_auto_y", label: "Auto position", t: "switch" },
    { k: "caption_y", label: "Height on screen", t: "range", min: 150, max: 1800, step: 10, when: (s) => !s.caption_auto_y },
    { k: "pop", label: "Animate current word", t: "switch", when: (s) => s.highlight !== "none", adv: true },
    { k: "keywords", label: "Color hype words", t: "switch", adv: true },
    { k: "keyword_color", label: "Hype word color", t: "color", when: (s) => s.keywords, adv: true },
    { k: "glow", label: "Glow", t: "switch", adv: true },
    { k: "uppercase", label: "ALL CAPS", t: "switch", adv: true },
    { k: "strip_punct", label: "Remove punctuation", t: "switch", adv: true },
    { k: "max_chars", label: "Max letters per line", t: "range", min: 8, max: 32, step: 1, adv: true },
    { k: "outline", label: "Outline", t: "range", min: 0, max: 16, step: 1, adv: true },
    { k: "outline_color", label: "Outline color", t: "color", adv: true },
    { k: "shadow", label: "Shadow", t: "range", min: 0, max: 10, step: 1, adv: true },
    { k: "box", label: "Background box", t: "switch", adv: true },
    { k: "box_color", label: "Box color", t: "color", when: (s) => s.box, adv: true },
  ]},
  { id: "captions", title: "Emoji", pro: true, when: capsOn, moreWhen: (s) => !!s.emoji, items: [
    { k: "emoji", label: "Emoji on hype words (INSANE 🤯, clutch 🔥)", t: "switch" },
    { k: "emoji_where", label: "Where", t: "select", opts: [["above", "Above captions"], ["below", "Below captions"], ["top", "Top of screen"], ["random", "Random spot"]], when: (s) => s.emoji },
    { k: "emoji_anim", label: "Animation", t: "select", opts: [["pop", "Pop"], ["bounce", "Bounce"], ["shake", "Shake"], ["float", "Float up"], ["spin", "Spin"], ["fade", "Fade"]], when: (s) => s.emoji },
    { k: "emoji_size", label: "Size", t: "range", min: 60, max: 260, step: 5, fmt: (v) => v + "px", when: (s) => s.emoji },
    { k: "emoji_len", label: "Show for", t: "range", min: 0.5, max: 2.5, step: 0.1, fmt: (v) => Number(v).toFixed(1) + " s", when: (s) => s.emoji },
    { k: "emoji_max", label: "Most per video", t: "range", min: 1, max: 15, step: 1, when: (s) => s.emoji, adv: true },
    { k: "emoji_gap", label: "Time between", t: "range", min: 0.5, max: 5, step: 0.5, fmt: (v) => v + " s", when: (s) => s.emoji, adv: true },
    { k: "emoji_other", label: "Other hype words get (blank = none)", t: "text", when: (s) => s.emoji, adv: true },
    { k: "emoji_map", label: "Word = emoji list", t: "text", when: (s) => s.emoji, adv: true },
  ]},
  { id: "sound", title: "Sound", only: "nocam", items: [
    { k: "clip_volume", label: "Clip volume", t: "range", min: 0, max: 2, step: 0.05, fmt: pct },
    { k: "loudness", label: "Platform loudness", t: "switch", pcOnly: true },
  ]},
  { id: "sound", title: "Sound", only: "cam", items: [
    { k: "audio_mode", label: "What to use", t: "select", opts: [["auto", "Auto"], ["mix", "Mix video + my mic"], ["webcam", "Webcam file only"], ["footage", "Footage only"]] },
    { k: "game_volume", label: "Video volume", t: "range", min: 0, max: 1.5, step: 0.05, fmt: pct },
    { k: "voice_volume", label: "My voice volume", t: "range", min: 0, max: 2.5, step: 0.05, fmt: pct },
    { k: "duck", label: "Lower the video when I talk", t: "switch" },
    { k: "duck_amount", label: "How much lower", t: "range", min: 0.1, max: 1, step: 0.05, fmt: pct, when: (s) => s.duck },
    { k: "mic_clean", label: "Clean up my mic", t: "switch", pcOnly: true },
    { k: "loudness", label: "Platform loudness", t: "switch", pcOnly: true },
  ]},
  { id: "sound", title: "Sound effects", pro: true, moreWhen: sfxOn, items: [
    { k: "sfx", label: "A hit sound on hype moments", t: "switch" },
    { k: "sfx_sound", label: "Sound", t: "select", opts: SFX_SOUNDS.map((x) => [x, x]), listen: true, when: sfxOn },
    { k: "sfx_file", label: "Sound file", t: "file", when: (s) => sfxOn(s) && s.sfx_sound === "My own file..." },
    { k: "sfx_on", label: "Play on", t: "seg", opts: [["hype", "Hype words"], ["punch", "Zooms"], ["both", "Both"]], when: sfxOn },
    { k: "sfx_volume", label: "Volume", t: "range", min: 0.1, max: 1.5, step: 0.05, fmt: pct, when: sfxOn },
    { k: "sfx_max", label: "Most per video", t: "range", min: 1, max: 15, step: 1, when: sfxOn, adv: true },
    { k: "sfx_gap", label: "Time between", t: "range", min: 0.5, max: 8, step: 0.5, fmt: (v) => v + " s", when: sfxOn, adv: true },
  ]},
  { id: "hook", title: "Hook text", items: [
    { k: "hook_mode", label: "Big line at the top for the first seconds", t: "seg", opts: [["off", "Off"], ["auto", "Auto"], ["custom", "My text"]] },
    { k: "hook_text", label: "Text", t: "text", when: (s) => s.hook_mode === "custom" },
    { k: "hook_seconds", label: "Show for", t: "range", min: 1, max: 6, step: 0.5, fmt: (v) => v + " s", when: hookOn },
    { k: "hook_anim", label: "Animation", t: "select", opts: [["pop", "Pop"], ["slide", "Slide down"], ["type", "Typewriter"], ["shake", "Shake"], ["pulse", "Pulse"], ["fade", "Fade"], ["none", "None"]], when: hookOn },
    { k: "hook_style", label: "Look", t: "seg", opts: [["Box", "Box"], ["Outline", "Outline"]], when: hookOn, adv: true },
    { k: "hook_color", label: "Text color", t: "color", when: hookOn, adv: true },
    { k: "hook_bg", label: "Box color", t: "color", when: (s) => hookOn(s) && s.hook_style === "Box", adv: true },
    { k: "hook_size", label: "Size", t: "range", min: 40, max: 130, step: 1, when: hookOn, adv: true },
    { k: "hook_y", label: "Height on screen", t: "range", min: 80, max: 900, step: 10, when: hookOn, adv: true },
  ], moreWhen: hookOn },
  { id: "export", title: "Export", items: [
    { k: "campaign", label: "Campaign rules (set up on your PC)", t: "select", pcOnly: true, opts: () => CAMPAIGNS.map((c) => [c, c]) },
    { k: "fps", label: "Frame rate", t: "seg", opts: [[60, "60 fps"], [30, "30 fps"]], adv: true },
    { k: "quality", label: "Quality", t: "seg", pcOnly: true, opts: [["High", "High"], ["Medium", "Medium"], ["Small file", "Small"]], adv: true },
  ]},
];
const moreOpen = new Set();

// ------------------------------------------------------------------ state
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
let S = { ...DEFAULTS, ...store.get("ct_settings", {}) };
const DEV = { device: "pc", pc_url: "", pc_pin: "", pc_token: "", pc_relay: "", phone_gpu: true, ...store.get("ct_device", {}) };
// screen + editor view state: Simple (guided steps) or Advanced (every setting, one layer at a time)
const UI = { mode: store.get("ct_ui", "simple"), step: "files", layer: "Clip", screen: "home" };
const files = { main: null, webcam: null, caption_file: null, sfx_file: null };
const uploads = {}; // key -> {file, id}
let busy = false;
let job = { cancelled: false, pcId: null };   // the video being made right now (for Cancel)

const save = () => store.set("ct_settings", S);
const saveDev = () => store.set("ct_device", DEV);
const status = (msg, cls = "") => { $("status").textContent = msg; $("status").className = "small " + (cls || "muted"); };
const bar = (p, show = busy) => {
  const v = Math.round(Math.max(0, Math.min(1, p)) * 100);
  $("bar").style.width = v + "%";
  $("pct").textContent = show ? v + "%" : "";
};

// ------------------------------------------------------------------ controls
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) e.append(k);
  return e;
}

function control(it) {
  const wrap = el("div", { class: "ctl" });
  wrap.dataset.key = it.k;
  const set = (v) => {
    if (!Pro.isPro() && Pro.isProValue(it.k, v)) { proBlocked(it.k); return; }
    S[it.k] = v; save(); refreshVisibility(); schedulePreview();
  };
  const lock = !Pro.isPro();
  const optText = (v, txt) => (lock && Pro.isGated(it.k) && Pro.isProValue(it.k, v) ? txt + " 🔒" : txt);
  const label = el("span", {}, it.label + (lock && it.k in Pro.PRO_SWITCHES ? " 🔒" : ""));
  if (it.t === "range") {
    const val = el("span", { class: "val" });
    const fmt = it.fmt || ((v) => String(v));
    const inp = el("input", { type: "range", min: it.min, max: it.max, step: it.step });
    inp.value = S[it.k];
    val.textContent = fmt(Number(S[it.k]));
    inp.addEventListener("input", () => { val.textContent = fmt(Number(inp.value)); S[it.k] = Number(inp.value); });
    inp.addEventListener("change", () => set(Number(inp.value)));
    wrap.append(label, val, inp);
  } else if (it.t === "switch") {
    const inp = el("input", { type: "checkbox" });
    inp.checked = !!S[it.k];
    inp.addEventListener("change", () => set(inp.checked));
    wrap.append(label, el("label", { class: "switch" }, inp, el("i")));
  } else if (it.t === "color") {
    const inp = el("input", { type: "color" });
    inp.value = S[it.k];
    inp.addEventListener("change", () => set(inp.value.toUpperCase()));
    wrap.append(label, inp);
  } else if (it.t === "seg") {
    const seg = el("div", { class: "seg" });
    for (const [v, txt] of it.opts) {
      const b = el("button", { type: "button" }, optText(v, txt));
      if (String(S[it.k]) === String(v)) b.classList.add("on");
      b.addEventListener("click", () => {
        if (!Pro.isPro() && Pro.isProValue(it.k, v)) return proBlocked(it.k);
        seg.querySelectorAll("button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); set(v);
      });
      seg.append(b);
    }
    wrap.append(label, el("span"), seg);
  } else if (it.t === "select") {
    const sel = el("select");
    const opts = typeof it.opts === "function" ? it.opts(S) : it.opts;
    for (const [v, txt] of opts) sel.append(el("option", { value: v }, optText(v, txt)));
    if (!opts.some(([v]) => String(v) === String(S[it.k]))) S[it.k] = opts[0][0];
    sel.value = S[it.k];
    if (it.listen) {
      const lb = el("button", { type: "button", class: "link" }, "▶ Listen");
      lb.addEventListener("click", () => listenSfx());
      wrap.append(label, lb, sel);
    }
    sel.addEventListener("change", () => {
      if (!Pro.isPro() && Pro.isProValue(it.k, sel.value)) { sel.value = S[it.k]; return proBlocked(it.k, it.k === "caption_style" ? `The "${sel.value}" caption style` : ""); }
      if (it.k === "caption_style" && CAPTION_STYLES[sel.value]) {
        Object.assign(S, CAPTION_STYLES[sel.value]); S.caption_style = sel.value; save(); buildControls(); schedulePreview(); return;
      }
      set(sel.value);
    });
    if (!it.listen) wrap.append(label, el("span"), sel);
  } else if (it.t === "text") {
    const inp = el("input", { type: "text", autocapitalize: "off" });
    inp.value = S[it.k] ?? "";
    inp.addEventListener("change", () => set(inp.value));
    wrap.append(label, el("span"), inp);
  } else if (it.t === "file") {
    const inp = el("input", { type: "file", accept: "video/*,audio/*", style: "display:none" });
    const b = el("b", { style: "color:var(--accent)" }, files[it.k] ? files[it.k].name : "Choose file");
    inp.addEventListener("change", () => { files[it.k] = inp.files[0] || null; b.textContent = files[it.k]?.name || "Choose file"; delete uploads[it.k]; });
    wrap.append(label, el("label", {}, inp, b));
  }
  wrap._it = it;
  return wrap;
}

function buildControls() {
  const root = $("controls");
  root.innerHTML = "";
  if ($("files_extra")) $("files_extra").innerHTML = "";
  SECTIONS.forEach((sec, i) => {
    if (sec.mount) { for (const it of sec.items) $(sec.mount).append(control(it)); return; }
    const d = el("details", { class: "card" + (sec.only ? ` ${sec.only}-only` : ""), id: `sec_${i}` });
    d.dataset.group = sec.id;
    d._sec = sec;
    d.open = true;
    d.append(el("summary", {}, sec.title, sec.pro ? el("span", { class: "pro-pill" }, "PRO") : null));
    for (const it of sec.items) d.append(control(it));
    if (sec.items.some((it) => it.adv)) {
      const key = `${sec.id}:${sec.title}:${sec.only || ""}`;
      const b = el("button", { type: "button", class: "link more" }, "");
      const label = () => { b.textContent = moreOpen.has(key) ? "Fewer options ▴" : "More options ▾"; };
      b.addEventListener("click", () => { moreOpen.has(key) ? moreOpen.delete(key) : moreOpen.add(key); label(); refreshVisibility(); });
      label();
      d._moreKey = key; d._moreBtn = b;
      d.append(b);
    }
    root.append(d);
  });
  refreshVisibility();
}

function refreshVisibility() {
  document.body.className = S.mode + (camOn(S) ? " cam" : " nocam");
  document.body.dataset.ui = UI.mode;
  $("start").closest(".row2").style.display = S.join_parts ? "none" : "";
  for (const d of document.querySelectorAll("#controls details")) {
    const sec = d._sec;
    d.style.display = sec.when && !sec.when(S) ? "none" : "";
    if (d._moreBtn) d._moreBtn.style.display = sec.moreWhen && !sec.moreWhen(S) ? "none" : "";
  }
  for (const w of document.querySelectorAll(".ctl")) {
    const it = w._it;
    const d = w.closest("details");
    let show = !it.when || it.when(S);
    if (it.adv && d && !moreOpen.has(d._moreKey) && UI.mode !== "advanced") show = false;
    if (it.pcOnly && DEV.device === "phone") show = false;
    w.style.display = show ? "" : "none";
  }
  filterPanel();
  $("where").textContent = DEV.device === "pc" ? "My PC" : "This phone";
  $("where").className = "chip " + DEV.device;
}

// ------------------------------------------------------------------ PC api
function pcBase() { return (DEV.pc_url || "").replace(/\/+$/, ""); }
const normCode = (c) => (c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

// The PC's public address changes whenever its app restarts; it posts the new one to private ntfy.sh topics,
// so we can find it again without re-pairing. A paired phone uses the topic the PC gave it; before that, a
// one-way scramble of the pairing code (never the code itself, so ntfy.sh never sees anything that unlocks the PC).
async function codeTopic(code) {
  if (!crypto.subtle) return "";
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cutless-phone|" + code));
  return "cutless-" + [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
async function lookupAddress() {
  const code = normCode(DEV.pc_pin);
  const topic = DEV.pc_relay || (code ? await codeTopic(code) : "");
  if (!topic || !/^cutless-[a-f0-9]{32}$/.test(topic)) return false;
  try {
    const r = await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=all`);
    const lines = (await r.text()).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.event === "message");
    const url = lines.length ? lines[lines.length - 1].message.trim() : "";
    // only a Cloudflare tunnel address is accepted from the relay: a message planted there can't point the phone
    // (and its sign-in token and videos) at someone else's server
    if (/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url) && url !== DEV.pc_url) { DEV.pc_url = url; saveDev(); for (const k in uploads) delete uploads[k]; return true; }
  } catch {}
  return false;
}

async function api(path, opts = {}, retry = true) {
  if (!pcBase()) await lookupAddress();
  if (!pcBase()) throw new Error(normCode(DEV.pc_pin) ? "Couldn't find your PC. Make sure Cutless is open on it (📱 Phone shows a green dot)." : "Not paired with a PC yet. Tap the device button at the top to pair.");
  let r;
  try {
    const auth = DEV.pc_token ? { "x-phone-token": DEV.pc_token } : { "x-pin": normCode(DEV.pc_pin) };
    r = await fetch(pcBase() + path, { ...opts, headers: { ...auth, ...(opts.headers || {}) } });
  } catch (e) {
    if (retry && (await lookupAddress())) return api(path, opts, false);
    throw new Error("Can't reach your PC. Make sure Cutless is open on it.");
  }
  if ((r.status === 502 || r.status === 530 || r.status === 404) && retry && path !== "/api/hello" && (await lookupAddress())) return api(path, opts, false);
  if (!r.ok) {
    if (r.status === 401 && DEV.pc_token) { DEV.pc_token = ""; saveDev(); }
    let msg = r.status === 401 ? "This phone isn't paired with that PC. Scan the code again." : (r.status >= 500 ? "Can't reach your PC. Make sure Cutless is open on it." : `PC error ${r.status}`);
    try { const j = await r.json(); msg = j.error || j.detail || msg; } catch {}
    throw new Error(msg);
  }
  return r;
}

// uploads go in 20 MB pieces (the free tunnel limits single requests to 100 MB)
const CHUNK = 20 * 1024 * 1024;
async function uploadFile(file, onProgress) {
  const json = { "content-type": "application/json" };
  const { id } = await (await api("/api/upload/start", { method: "POST", headers: json, body: JSON.stringify({ name: file.name, size: file.size }) })).json();
  const n = Math.max(1, Math.ceil(file.size / CHUNK));
  for (let i = 0; i < n; i++) {
    if (job.cancelled) throw new Error("Cancelled.");
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await (await api(`/api/upload/${id}/${i}`, { method: "PUT", body: file.slice(i * CHUNK, (i + 1) * CHUNK) })).json();
        if (r.next > i) break;
      } catch (e) {
        if (attempt >= 3) throw e;
        await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
      }
    }
    onProgress((i + 1) / n);
  }
  await api(`/api/upload/${id}/finish`, { method: "POST" });
  return id;
}

async function ensureUploaded() {
  const need = [["main", files.main], ["webcam", camOn(S) ? files.webcam : null],
    ["caption_file", S.caption_source === "Another file..." ? files.caption_file : null],
    ["sfx_file", S.sfx && S.sfx_sound === "My own file..." ? files.sfx_file : null]];
  for (const [key, file] of need) {
    if (!file) continue;
    if (uploads[key]?.file === file) continue;
    status(`Sending ${file.name} to your PC…`);
    const id = await uploadFile(file, (p) => { bar(p); status(`Sending ${file.name} to your PC… ${Math.round(p * 100)}%`); });
    uploads[key] = { file, id };
  }
  bar(0);
}

// what actually gets made: the free version leaves Pro features out
const eff = () => (Pro.isPro() ? S : Pro.freeSettings(S));
function pcSettings(extra = {}) {
  const s = { ...eff(), ...extra };
  s.clip_id = s.footage_id = uploads.main?.id || "";
  s.webcam_id = uploads.webcam?.id || "";
  s.caption_file_id = uploads.caption_file?.id || "";
  s.sfx_file_id = uploads.sfx_file?.id || "";
  return s;
}

// ------------------------------------------------------------------ preview
let prevTimer = null, prevBusy = false, prevAgain = false;
function schedulePreview() { clearTimeout(prevTimer); prevTimer = setTimeout(refreshPreview, 300); }
function haveFiles() { return files.main && (!camOn(S) || files.webcam); }

async function refreshPreview() {
  if (!haveFiles()) return;
  if (prevBusy) { prevAgain = true; return; }
  prevBusy = true;
  const img = $("prev_img"), cv = $("prev_canvas"), msg = $("prev_msg");
  try {
    if (DEV.device === "pc") {
      if (busy) return;
      await ensureUploaded();
      const r = await api("/api/preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(pcSettings()) });
      const url = URL.createObjectURL(await r.blob());
      if (img.src) URL.revokeObjectURL(img.src);
      img.src = url; img.style.display = "block"; cv.style.display = "none"; msg.style.display = "none";
      if (!busy) status("Ready");
    } else {
      await Local.preview(cv, files, eff());
      cv.style.display = "block"; img.style.display = "none"; msg.style.display = "none";
    }
  } catch (e) {
    msg.textContent = "Preview: " + e.message; msg.style.display = "block"; img.style.display = "none"; cv.style.display = "none";
  } finally {
    prevBusy = false;
    if (prevAgain) { prevAgain = false; schedulePreview(); }
  }
}

// ------------------------------------------------------------------ review sheet
function reviewCaptions(text, hook = null) {
  return new Promise((resolve) => {
    $("review_text").value = text;
    const hb = $("review_hook_box");
    if (hook) {
      hb.hidden = false;
      $("review_hook").value = hook.text || "";
      const dl = $("hook_ideas"); dl.innerHTML = "";
      (hook.ideas || []).forEach((h) => dl.append(el("option", { value: h })));
    } else hb.hidden = true;
    $("review").hidden = false;
    $("review_ok").onclick = () => { $("review").hidden = true; resolve(hook ? { text: $("review_text").value, hook: $("review_hook").value.trim() } : $("review_text").value); };
    $("review_cancel").onclick = () => { $("review").hidden = true; resolve(null); };
  });
}

// ------------------------------------------------------------------ result
let lastResult = null;
function showResult(blob, name, kind) {
  lastResult = new File([blob], name, { type: blob.type || "video/mp4" });
  Lib.add(blob, name, kind || S.mode).then(renderLibrary).catch(() => {});
  const url = URL.createObjectURL(blob);
  $("result_video").src = url;
  $("download").href = url;
  $("download").download = name;
  $("result").hidden = false;
}
$("share").onclick = async () => {
  if (!lastResult) return;
  if (navigator.canShare && navigator.canShare({ files: [lastResult] })) {
    try { await navigator.share({ files: [lastResult], title: lastResult.name }); } catch {}
  } else {
    $("download").click();
  }
};

// ------------------------------------------------------------------ make video
function baseName() { return (files.main?.name || "clip").replace(/\.[^.]+$/, "") + (S.mode === "short" ? "_short" : "_reaction"); }

async function makeOnPC() {
  await ensureUploaded();
  const r = await api("/api/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(pcSettings()) });
  const { id } = await r.json();
  job.pcId = id;
  if (job.cancelled) await api(`/api/jobs/${id}/cancel`, { method: "POST" }).catch(() => {});
  let reviewed = false;
  for (;;) {
    await new Promise((res) => setTimeout(res, 400));
    const j = await (await api(`/api/jobs/${id}`)).json();
    const pct = Math.round((j.progress || 0) * 100);
    if (j.state === "preparing" || j.state === "queued") { bar(j.progress || 0); status(`${j.stage || "Working"} on your PC… ${pct}%`); }
    else if (j.state === "waiting") status("Waiting for another video to finish on your PC…");
    else if (j.state === "rendering") { bar(j.progress || 0); status(`Rendering on your PC… ${pct}%`); }
    else if (j.state === "cancelled") throw new Error("Cancelled.");
    else if (j.state === "review" && !reviewed) {
      reviewed = true;
      status("Check your captions");
      const res = await reviewCaptions(j.review_text || "", j.hook_ideas ? { text: j.hook_text, ideas: j.hook_ideas } : null);
      const body = res === null ? { cancel: true } : (typeof res === "string" ? { text: res } : { text: res.text, hook: res.hook });
      await api(`/api/jobs/${id}/captions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (res === null) throw new Error("Cancelled.");
    } else if (j.state === "done") {
      status("Downloading your video…");
      const blob = await (await api(`/api/jobs/${id}/video`)).blob();
      if (job.quiet) { job.out = blob; job.ext = "mp4"; return; }
      showResult(blob, baseName() + ".mp4");
      return;
    } else if (j.state === "error") {
      throw new Error((j.message || "Something went wrong").replace(/^Problem: /, ""));
    }
  }
}

async function makeOnPhone() {
  const out = await Local.make(files, eff(), {
    gpu: DEV.phone_gpu,
    log: (m) => status(m),
    progress: bar,
    review: reviewCaptions,
    cancel: job,
  });
  if (job.quiet) { job.out = out.blob; job.ext = out.ext; return; }
  showResult(out.blob, baseName() + "." + out.ext);
}

// quiet = true: the finished video is returned instead of shown (Chopping Block renders several in a row)
async function runMake({ quiet = false, primed = false } = {}) {
  if (busy) return null;
  if (!haveFiles()) { status(!camOn(S) ? "Pick a video first." : "Pick the footage and your webcam video first.", "bad"); return null; }
  const len = checkLength(true);
  if (len === "block") return null;
  if (DEV.device === "phone" && !primed) Local.prime(files, S); // must run right inside the tap (phone playback rules)
  busy = true;
  job = { cancelled: false, pcId: null, quiet };
  $("make").disabled = true; $("make").textContent = "Working…";
  $("cancel").hidden = false; $("cancel").disabled = false; $("cancel").textContent = "Cancel";
  bar(0);
  try {
    if (DEV.device === "pc") await makeOnPC(); else await makeOnPhone();
    status("Done! Your video is ready.", "ok"); bar(1);
    return quiet ? { blob: job.out, ext: job.ext } : true;
  } catch (e) {
    if (job.cancelled || e.message === "Cancelled.") status("Cancelled. Nothing was saved.");
    else status(e.message, "bad");
    bar(0, false);
    return null;
  } finally {
    busy = false;
    $("make").disabled = false; $("make").textContent = "Make video";
    $("cancel").hidden = true;
  }
}
$("make").onclick = () => runMake();
$("cancel").onclick = async () => {
  if (!busy || job.cancelled) return;
  job.cancelled = true;
  $("cancel").disabled = true; $("cancel").textContent = "Stopping…";
  status("Cancelling…");
  if (job.pcId) { try { await api(`/api/jobs/${job.pcId}/cancel`, { method: "POST" }); } catch {} }
};

// ------------------------------------------------------------------ long videos
const LONG_WARN_MIN = 10, LONG_MAX_MIN = 15;
const durations = new WeakMap();   // file -> seconds
const fmtLen = (sec) => { sec = Math.round(sec); return sec >= 3600 ? `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
function fileDuration(file) {
  return new Promise((res) => {
    const v = document.createElement("video");
    v.preload = "metadata"; v.muted = true;
    const url = URL.createObjectURL(file);
    const done = (d) => { URL.revokeObjectURL(url); res(d); };
    v.onloadedmetadata = () => done(isFinite(v.duration) ? v.duration : 0);
    v.onerror = () => done(0);
    v.src = url;
  });
}
function usedLength(total) {
  if (S.join_parts) {
    const parts = parsePartsSimple(S.parts || "");
    if (parts.length) return parts.reduce((x, [a, b]) => x + Math.max(0, Math.min(b, total) - a), 0);
  }
  const st = Local.parseTime(S.start) || 0, en = Local.parseTime(S.end) || total;
  return Math.max(0, Math.min(en, total) - st);
}
function parsePartsSimple(text) {
  return String(text).split(/[,\n]/).map((p) => p.split("-").map((x) => Local.parseTime(x.trim()))).filter((p) => p.length === 2 && p[0] != null && p[1] != null && p[1] > p[0]);
}
// "block" | "warn" | null; atMake = true shows the reason in the status line
function checkLength(atMake = false) {
  const total = files.main && durations.get(files.main);
  if (!total) return null;
  const used = usedLength(total);
  if (used > LONG_MAX_MIN * 60) {
    const whole = used >= total - 1;
    const msg = (whole ? `This video is ${fmtLen(total)} long. Cutless works on up to ${LONG_MAX_MIN} minutes at a time. `
      : `The part you picked is ${fmtLen(used)} long, over the ${LONG_MAX_MIN}-minute limit. `) +
      "Cut it down first: set Start and End to the part you want, or join a few parts.";
    if (atMake) status(msg, "bad"); else showLong(msg, true);
    return "block";
  }
  if (used > LONG_WARN_MIN * 60) {
    if (!atMake) showLong(`This is a long video (${fmtLen(used)}). Videos over ${LONG_WARN_MIN} minutes take a while to caption and render, and most shorts are under a minute. Setting Start and End to the part you want makes it much faster.`, false);
    return "warn";
  }
  return null;
}
function showLong(msg, block) {
  $("long_title").textContent = block ? "Video too long" : "Long video";
  $("long_msg").textContent = msg;
  $("longsheet").hidden = false;
}
$("long_ok").onclick = () => { $("longsheet").hidden = true; };
async function noteDuration(file) {
  if (!file || durations.has(file)) return;
  durations.set(file, await fileDuration(file));
  if (file === files.main) { checkLength(); drawTrim(); }
}

// ------------------------------------------------------------------ presets
async function loadCampaigns() {
  if (DEV.device !== "pc" || !DEV.pc_url) return;
  try { const j = await (await api("/api/campaigns")).json(); CAMPAIGNS = ["None", ...j.campaigns]; buildControls(); } catch {}
}

const myPresets = () => store.get("ct_presets", {});
const defaults = () => store.get("ct_default_presets", {});
async function presetData(v) {
  if (v.startsWith("built:")) return { ...Object.fromEntries(Object.entries(DEFAULTS).filter(([k]) => !PERSONAL.includes(k))), ...BUILTIN_PRESETS[v.slice(6)] };
  if (v.startsWith("local:")) return myPresets()[v.slice(6)];
  return await (await api("/api/presets/" + encodeURIComponent(v.slice(3)))).json();
}
async function loadPresetList() {
  const sel = $("preset");
  const cur = sel.value;
  sel.innerHTML = "";
  sel.append(el("option", { value: "" }, "Choose a preset…"));
  const def = defaults()[S.mode];
  const label = (v, n) => n + (def === v ? "  (default)" : "");
  const g0 = el("optgroup", { label: "Starters" });
  Object.keys(BUILTIN_PRESETS).forEach((n) => g0.append(el("option", { value: "built:" + n }, label("built:" + n, n) + (Pro.isPro() ? "" : "  🔒"))));
  sel.append(g0);
  const names = Object.keys(myPresets());
  if (names.length) {
    const g = el("optgroup", { label: "On this phone" });
    names.forEach((n) => g.append(el("option", { value: "local:" + n }, label("local:" + n, n))));
    sel.append(g);
  }
  if (DEV.device === "pc" && DEV.pc_pin && DEV.pc_url) {
    try {
      const { presets } = await (await api("/api/presets")).json();
      const pcs = presets.filter((n) => !n.startsWith("★"));
      if (pcs.length) {
        const g = el("optgroup", { label: "From your PC" });
        pcs.forEach((n) => g.append(el("option", { value: "pc:" + n }, label("pc:" + n, n))));
        sel.append(g);
      }
    } catch {}
  }
  if ([...sel.options].some((o) => o.value === cur)) sel.value = cur;
  refreshPresetButtons();
}
function refreshPresetButtons() {
  const v = $("preset").value;
  $("del_preset").hidden = !v.startsWith("local:");
  $("def_preset").hidden = !v;
  $("share_preset").hidden = !v;
  $("def_preset").textContent = defaults()[S.mode] === v ? "★ Default (tap to clear)" : `Make default for ${S.mode === "short" ? "shorts" : "reactions"}`;
}
async function applyPreset(v, quiet) {
  if (v.startsWith("built:") && !Pro.isPro()) { $("preset").value = ""; refreshPresetButtons(); return openPro("The starter presets"); }
  const p = await presetData(v);
  if (!p) return;
  const keep = Object.fromEntries(PERSONAL.map((k) => [k, S[k]]));
  S = { ...DEFAULTS, ...S, ...p, ...keep };
  if (!Pro.isPro()) {
    const names = Pro.lockedNames(S);
    S = Pro.freeSettings(S);
    if (names.length && !quiet) { save(); buildControls(); schedulePreview(); status(`Loaded preset. Free version left out: ${names.join(", ")}.`); return; }
  }
  save(); buildControls(); schedulePreview();
  if (!quiet) status(`Loaded preset "${v.split(":").slice(1).join(":")}"`);
}
$("preset").onchange = async () => {
  const v = $("preset").value;
  refreshPresetButtons();
  if (v) await applyPreset(v);
};
$("save_preset").onclick = async () => {
  const name = (prompt("Name this preset (e.g. My podcast clips):") || "").trim().replace(/^★\s*/, "");
  if (!name) return;
  const { start, end, parts, join_parts, ...style } = S;
  const all = myPresets();
  all[name] = style;
  store.set("ct_presets", all);
  if (DEV.device === "pc") {
    try { await api("/api/presets/" + encodeURIComponent(name), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(style) }); } catch {}
  }
  await loadPresetList();
  $("preset").value = "local:" + name; refreshPresetButtons();
  status(`Saved preset "${name}"`, "ok");
};
$("del_preset").onclick = async () => {
  const v = $("preset").value;
  if (!v.startsWith("local:") || !confirm(`Delete the preset "${v.slice(6)}" from this phone?`)) return;
  const all = myPresets(); delete all[v.slice(6)]; store.set("ct_presets", all);
  const d = defaults(); for (const k of Object.keys(d)) if (d[k] === v) delete d[k]; store.set("ct_default_presets", d);
  $("preset").value = ""; await loadPresetList(); status("Preset deleted.");
};
$("def_preset").onclick = async () => {
  const v = $("preset").value; if (!v) return;
  const d = defaults();
  if (d[S.mode] === v) delete d[S.mode]; else d[S.mode] = v;
  store.set("ct_default_presets", d);
  await loadPresetList();
  status(d[S.mode] ? `"${v.split(":").slice(1).join(":")}" now loads when you pick ${S.mode === "short" ? "Short" : "Reaction"}.` : "Default cleared.", "ok");
};
$("share_preset").onclick = async () => {
  const v = $("preset").value; if (!v) return;
  const name = v.split(":").slice(1).join(":").replace(/^★\s*/, "");
  const data = { cliptool_preset: 1, name, settings: await presetData(v) };
  const file = new File([JSON.stringify(data, null, 2)], `${name}.cliptool.json`, { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch {} }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
};
$("import_preset").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    const data = d.settings || d;
    const name = String(d.name || f.name.replace(/\.cliptool\.json$|\.json$/i, "")).replace(/^★\s*/, "") || "Imported preset";
    const all = myPresets();
    let n = name, i = 2; while (all[n]) n = `${name} (${i++})`;
    all[n] = Object.fromEntries(Object.entries(data).filter(([k]) => k in DEFAULTS));
    store.set("ct_presets", all);
    await loadPresetList(); $("preset").value = "local:" + n; refreshPresetButtons();
    status(`Added preset "${n}"`, "ok");
  } catch { status("That file isn't a Cutless preset.", "bad"); }
  e.target.value = "";
});
// switching between Short and Reaction loads that type's default preset
async function loadModeDefault() {
  const v = defaults()[S.mode];
  if (v) { try { await applyPreset(v, true); $("preset").value = v; status(`Loaded your default preset "${v.split(":").slice(1).join(":")}"`); } catch {} }
  await loadPresetList();
}

// ------------------------------------------------------------------ files + mode
function pickFile(inputId, key, labelId) {
  $(inputId).addEventListener("change", () => {
    files[key] = $(inputId).files[0] || null;
    $(labelId).textContent = files[key]?.name || "Choose video";
    delete uploads[key];
    if (key === "main") { noteDuration(files[key]); editTitle(); }
    schedulePreview();
  });
}
pickFile("f_main", "main", "n_main");
pickFile("f_webcam", "webcam", "n_webcam");
for (const id of ["start", "end"]) {
  $(id).value = S[id] || "";
  $(id).addEventListener("change", () => { S[id] = $(id).value.trim(); save(); drawTrim(); schedulePreview(); });
}
$("mode").querySelectorAll("button").forEach((b) => {
  b.classList.toggle("on", b.dataset.v === S.mode);
  b.onclick = () => {
    $("mode").querySelectorAll("button").forEach((x) => x.classList.remove("on"));
    b.classList.add("on");
    S.mode = b.dataset.v; save(); buildControls(); schedulePreview(); loadModeDefault();
  };
});
$("use_webcam").checked = !!S.use_webcam;
$("use_webcam").addEventListener("change", () => { S.use_webcam = $("use_webcam").checked; save(); buildControls(); schedulePreview(); });
$("refresh").onclick = refreshPreview;

// ------------------------------------------------------------------ settings sheet
function openSettings() {
  $("settings").hidden = false;
  $("device").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === DEV.device));
  $("pc_url").value = DEV.pc_url || "";
  $("pc_pin").value = DEV.pc_pin || "";
  $("phone_gpu").checked = DEV.phone_gpu;
  showDeviceHelp();
  if (DEV.device === "pc" && DEV.pc_pin) checkPC();
}
function showDeviceHelp() {
  $("pc_settings").style.display = DEV.device === "pc" ? "" : "none";
  $("phone_settings").style.display = DEV.device === "phone" ? "" : "none";
  $("device_help").textContent = DEV.device === "pc"
    ? "Your PC makes the video (best captions, fastest). Cutless must be open on the PC."
    : "Your phone makes the video, no PC needed. Slower, and captions use a smaller model.";
}
function toast(msg) { const live = $("sr_live"); if (live) { live.textContent = ""; setTimeout(() => (live.textContent = msg), 50); } $("toast").textContent = msg; $("toast").hidden = false; setTimeout(() => ($("toast").hidden = true), 2500); }

// After pairing with the code, ask the PC for this phone's own token: the PC can then remove this phone by itself,
// and the phone keeps working when the PC makes a new code for someone else.
async function getPhoneToken() {
  if (DEV.pc_token || !normCode(DEV.pc_pin)) return;
  try {
    const r = await api("/api/pair", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const j = await r.json();
    if (j.token) { DEV.pc_token = j.token; if (/^cutless-[a-f0-9]{32}$/.test(j.relay || "")) DEV.pc_relay = j.relay; saveDev(); }
  } catch {}       // an older Cutless on the PC: the code keeps working
}

async function checkPC() {
  const out = $("pc_state");
  out.className = "small muted"; out.textContent = "Connecting to your PC…";
  try {
    await getPhoneToken();
    const info = await (await api("/api/info")).json();
    out.className = "small ok"; out.textContent = `✓ Connected to ${info.name}` + (info.pro ? " (Pro)" : "");
    Pro.setPcPro(info.pro); applyLimits();
    loadPresetList(); loadCampaigns();
    return true;
  } catch (e) {
    out.className = "small bad"; out.textContent = e.message;
    Pro.setPcPro(false); applyLimits();
    return false;
  }
}

function pairWith(code, url) {
  if (normCode(code) !== normCode(DEV.pc_pin)) { DEV.pc_token = ""; DEV.pc_relay = ""; }   // a new pairing starts fresh
  DEV.pc_pin = code; if (url) DEV.pc_url = url; DEV.device = "pc"; saveDev();
  for (const k in uploads) delete uploads[k];
}

$("gear").onclick = openSettings;
// shared sheets close with data-close (library sheet too)
$("where").onclick = openSettings;
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => {
  $(b.dataset.close).hidden = true;
  if (b.dataset.close === "settings") { proButton(); applyLimits(); buildControls(); loadPresetList(); schedulePreview(); }
}));
$("device").querySelectorAll("button").forEach((b) => (b.onclick = () => {
  DEV.device = b.dataset.v; saveDev();
  $("device").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  showDeviceHelp();
}));
// light / dark
function applyAppearance() {
  const v = DEV.appearance || "system";
  if (v === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v;
  $("appearance").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.v === v));
}
$("appearance").querySelectorAll("button").forEach((b) => (b.onclick = () => { DEV.appearance = b.dataset.v; saveDev(); applyAppearance(); }));
applyAppearance();
$("pc_url").onchange = () => { DEV.pc_url = $("pc_url").value.trim(); saveDev(); for (const k in uploads) delete uploads[k]; };
$("phone_gpu").onchange = () => { DEV.phone_gpu = $("phone_gpu").checked; saveDev(); };
$("test_pc").onclick = async () => {
  const code = $("pc_pin").value.trim();
  if (normCode(code).length < 12) { $("pc_state").className = "small bad"; $("pc_state").textContent = "The code has 12 letters/numbers, like ABCD-EFGH-JKLM."; return; }
  if (normCode(code) !== normCode(DEV.pc_pin)) DEV.pc_url = "";
  pairWith(code);
  await lookupAddress();
  if (await checkPC()) toast("Paired with your PC");
};

// ---- QR scanner (for the home-screen app, which can't receive the link from the camera app)
let scanStream = null;
async function loadJsQR() {
  if (window.jsQR) return window.jsQR;
  await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"; sc.onload = res; sc.onerror = () => rej(new Error("Couldn't load the scanner (are you online?)")); document.head.append(sc); });
  return window.jsQR;
}
function stopScan() { scanStream?.getTracks().forEach((t) => t.stop()); scanStream = null; $("scanner").hidden = true; }
$("scan_close").onclick = stopScan;
$("scan_qr").onclick = async () => {
  try {
    const jsQR = await loadJsQR();
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const v = $("scan_video"); v.srcObject = scanStream; await v.play();
    $("scanner").hidden = false;
    const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
    const look = () => {
      if (!scanStream) return;
      if (v.videoWidth) {
        cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0);
        const hit = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
        if (hit && hit.data.includes("pair=")) {
          stopScan();
          const p = new URLSearchParams(hit.data.split("#")[1] || "");
          pairWith(p.get("pair"), p.get("url"));
          openSettings();
          checkPC().then((ok) => ok && toast("Paired with your PC"));
          return;
        }
      }
      requestAnimationFrame(look);
    };
    look();
  } catch (e) {
    stopScan();
    $("pc_state").className = "small bad"; $("pc_state").textContent = e.name === "NotAllowedError" ? "Camera access was blocked. Type the code instead." : e.message;
  }
};

// ---- install to home screen
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let installEvent = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; showInstallHint(); });
function showInstallHint() {
  if (isStandalone() || store.get("ct_hide_install", false)) return;
  const bar = $("install_bar");
  bar.innerHTML = "";
  if (installEvent) {
    bar.append("Install Cutless as an app on this phone.", el("button", { class: "primary", onclick: async () => { installEvent.prompt(); await installEvent.userChoice; installEvent = null; bar.hidden = true; } }, "Install app"));
  } else if (isIOS) {
    bar.append("Add Cutless to your Home Screen: tap the Share button ", el("b", {}, "⬆︎"), " then ", el("b", {}, "Add to Home Screen"), ". It stays paired with your PC.");
  } else return;
  bar.append(el("button", { class: "link", onclick: () => { store.set("ct_hide_install", true); bar.hidden = true; } }, "Hide"));
  bar.hidden = false;
}

// ------------------------------------------------------------------ start
(async function init() {
  // opened from the QR code on the PC: #pair=CODE&url=https://...
  if (location.hash.includes("pair=")) {
    const p = new URLSearchParams(location.hash.slice(1));
    pairWith(p.get("pair"), p.get("url"));
    history.replaceState(null, "", location.pathname + location.search);
    setTimeout(() => checkPC().then((ok) => toast(ok ? "Paired with your PC" : "Paired. Waiting for your PC…")), 300);
    store.set("ct_welcomed", true);
  } else if (!DEV.pc_url && location.protocol.startsWith("http")) {
    // served by the PC itself (development / private use)
    try { const r = await fetch(location.origin + "/api/hello"); if (r.ok && (await r.json()).app === "cliptool") { DEV.pc_url = location.origin; saveDev(); } } catch {}
  }
  await Pro.init(() => DEV.device === "pc");
  Pro.onChange(() => { applyLimits(); buildControls(); loadPresetList(); proButton(); schedulePreview(); });
  if (!(DEV.device === "pc" && DEV.pc_pin)) applyLimits(true);
  else if (DEV.pc_url) checkPC();   // learns whether the PC has Pro
  proButton();
  buildControls();
  initShell();
  loadPresetList();
  loadCampaigns();
  showInstallHint();
  if (!store.get("ct_welcomed", false) && !DEV.pc_pin) {
    $("welcome").hidden = false;
    $("w_pc").onclick = () => { $("welcome").hidden = true; store.set("ct_welcomed", true); DEV.device = "pc"; saveDev(); openSettings(); };
    $("w_phone").onclick = () => { $("welcome").hidden = true; store.set("ct_welcomed", true); DEV.device = "phone"; saveDev(); refreshVisibility(); };
  }
  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
})();

// ------------------------------------------------------------------ sound-effect preview + reaction recorder
let listenCtx = null;
async function listenSfx() {
  listenCtx = listenCtx || new (window.AudioContext || window.webkitAudioContext)();
  await listenCtx.resume();
  let buf;
  if (S.sfx_sound === "My own file...") {
    if (!files.sfx_file) return status("Pick a sound file first.", "bad");
    buf = await listenCtx.decodeAudioData(await files.sfx_file.arrayBuffer());
  } else buf = sfxBuffer(listenCtx, S.sfx_sound === "Random" ? "Boom" : S.sfx_sound);
  const n = listenCtx.createBufferSource(); n.buffer = buf;
  const g = listenCtx.createGain(); g.gain.value = Number(S.sfx_volume ?? 0.7);
  n.connect(g).connect(listenCtx.destination); n.start();
}

$("rec_react").addEventListener("click", () => {
  if (!Pro.isPro()) return openPro("Recording your reaction in the app");
  if (!files.main) return status("Pick the video you're reacting to first.", "bad");
  openRecorder(files.main, Local.parseTime(S.join_parts ? "" : S.start) || 0, (file, offset) => {
    files.webcam = file;
    $("n_webcam").textContent = file.name;
    delete uploads.webcam;
    if (S.mode === "short") { S.use_webcam = true; $("use_webcam").checked = true; }
    S.offset = offset.toFixed(2);
    save(); buildControls(); schedulePreview();
    status(`Reaction recorded and lined up (${S.offset} s).`, "ok");
    editTitle();
  });
});

// ------------------------------------------------------------------ free / pro
function applyLimits(quiet) {
  if (Pro.isPro()) return;
  const names = Pro.lockedNames(S);
  if (!names.length) return;
  S = Pro.freeSettings(S); save();
  if (!quiet) { buildControls(); schedulePreview(); toast("Free version: " + names.join(", ") + " turned off"); }
}
function proBlocked(k, reason) {
  buildControls();
  openPro(reason || Pro.PRO_SWITCHES[k] || Pro.CHOICE_NAMES[k]);
}
function proButton() {
  const b = $("pro_btn");
  b.textContent = Pro.isPro() ? "★ Pro" : "★ Get Pro";
  b.classList.toggle("on", Pro.isPro());
}
function openPro(reason = "") {
  const pro = Pro.isPro();
  $("pro_state").textContent = Pro.describe();
  $("pro_state").className = "small " + (pro ? "ok" : "muted");
  $("pro_reason").hidden = !reason || pro;
  $("pro_reason").textContent = `🔒 ${reason} is part of Pro.`;
  $("pro_list").innerHTML = "";
  for (const [i, n, d] of Pro.PRO_LIST) $("pro_list").append(el("li", {}, el("span", { class: "pi" }, i), el("div", {}, el("b", {}, n), el("small", {}, d))));
  $("pro_plans").hidden = pro;
  for (const plan of ["month", "year"]) {
    const b = $("buy_" + plan);
    b.disabled = !Pro.BUY_URL;
    b.textContent = Pro.BUY_URL ? "Buy" : "Coming soon";
    b.onclick = () => Pro.BUY_URL && window.open(`${Pro.BUY_URL}?plan=${plan}`, "_blank");
  }
  $("pro_soon").hidden = pro || !!Pro.BUY_URL;
  $("pro_enter").hidden = pro;
  $("pro_have").hidden = !pro;
  $("prosheet").hidden = false;
}
$("pro_btn").onclick = () => openPro();
$("pro_close").onclick = () => ($("prosheet").hidden = true);

// ------------------------------------------------------------------ app shell: home, editor, chopping block
const STEPS = ["files", "look", "captions", "sound", "post"];
const STEP_NAMES = { files: "Files", look: "Look", captions: "Captions", sound: "Sound", post: "Post" };
const STEP_GROUPS = { files: ["files"], look: ["look"], captions: ["captions"], sound: ["sound"], post: ["hook", "export"] };

function panels() { return [...$("panel").querySelectorAll(":scope > .card, #controls > details")]; }
function layerOf(p) { return p.dataset.layer || p._sec?.title || ""; }
// a section that applies right now (Short/Reaction, webcam on/off, its own condition)
function applies(p) {
  const sec = p._sec;
  if (!sec) return true;
  if (sec.only === "cam" && !camOn(S)) return false;
  if (sec.only === "nocam" && camOn(S)) return false;
  return !sec.when || sec.when(S);
}

function filterPanel() {
  if (!$("panel")) return;
  const ps = panels();
  if (UI.mode === "simple") {
    const groups = STEP_GROUPS[UI.step];
    for (const p of ps) p.toggleAttribute("data-hide", !groups.includes(p.dataset.group));
    const i = STEPS.indexOf(UI.step);
    $("steps").querySelectorAll("button").forEach((b) => {
      const j = STEPS.indexOf(b.dataset.step);
      b.classList.toggle("on", j === i); b.classList.toggle("done", j < i);
    });
    $("step_back").hidden = i === 0 || busy;
    $("step_next").hidden = i === STEPS.length - 1 || busy;
    $("step_next").textContent = i < STEPS.length - 1 ? `Next: ${STEP_NAMES[STEPS[i + 1]]}` : "";
    $("make").hidden = i !== STEPS.length - 1 && !busy;
  } else {
    // layer chips: one per section that applies, plus your clip and presets
    const names = [];
    for (const p of ps) { const n = layerOf(p); if (n && applies(p) && !names.includes(n)) names.push(n); }
    if (!names.includes(UI.layer)) UI.layer = names[0];
    const bar = $("layers");
    if (bar.dataset.names !== names.join("|")) {
      bar.dataset.names = names.join("|");
      bar.innerHTML = "";
      for (const n of names) {
        const b = el("button", { type: "button" }, n.replace("Zoom punch-ins", "Zooms").replace("Cut dead air", "Dead air"));
        b.dataset.layer = n;
        b.onclick = () => { UI.layer = n; filterPanel(); window.scrollTo({ top: 0, behavior: "smooth" }); };
        bar.append(b);
      }
    }
    bar.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.layer === UI.layer));
    for (const p of ps) p.toggleAttribute("data-hide", layerOf(p) !== UI.layer);
    $("step_back").hidden = true; $("step_next").hidden = true; $("make").hidden = false;
  }
  $("ui_mode").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === UI.mode));
}

function goStep(step) { UI.step = step; filterPanel(); window.scrollTo({ top: 0, behavior: "smooth" }); }

function editTitle() {
  $("edit_name").textContent = files.main ? files.main.name.replace(/\.[^.]+$/, "") : (S.mode === "reaction" ? "New reaction" : "New short");
  const total = files.main && durations.get(files.main);
  $("edit_sub").textContent = [S.mode === "reaction" ? "Reaction" : "Short", total ? fmtLen(total) : "", DEV.device === "pc" ? "made on your PC" : "made on this phone"].filter(Boolean).join(" · ");
  const r = $("resume");
  if (files.main) { r.hidden = false; $("resume_name").textContent = "Keep editing " + files.main.name.replace(/\.[^.]+$/, ""); $("resume_sub").textContent = $("edit_sub").textContent; }
}

function show(screen) {
  UI.screen = screen;
  document.body.dataset.screen = screen;
  for (const id of ["home", "edit", "chop"]) $("scr_" + id).hidden = id !== screen;
  $("tabbar").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === screen));
  window.scrollTo(0, 0);
  if (screen === "edit") { editTitle(); filterPanel(); drawTrim(); }
  if (screen === "home") renderLibrary();
}

function setMode(mode) {
  if (S.mode === mode) return;
  S.mode = mode; save();
  $("mode").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.v === mode));
  buildControls(); schedulePreview(); loadModeDefault();
}

// ---- trim bar under the preview (Start / End by dragging)
const fmtTime = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
function drawTrim() {
  const total = files.main && durations.get(files.main);
  const box = $("trim");
  box.hidden = !total;
  if (!total) return;
  const a = $("trim_a"), b = $("trim_b");
  a.max = b.max = total;
  const parts = $("trim_parts"); parts.innerHTML = "";
  const joined = !!S.join_parts;
  a.style.display = b.style.display = joined ? "none" : "";
  $("trim_sel").style.display = joined ? "none" : "";
  if (joined) {
    for (const [x, y] of parsePartsSimple(S.parts || "")) parts.append(el("div", { style: `left:${(x / total) * 100}%;width:${(Math.min(y, total) - x) / total * 100}%` }));
    $("trim_ta").textContent = "0:00"; $("trim_tb").textContent = fmtLen(total);
    $("trim_len").textContent = `Joining ${parsePartsSimple(S.parts || "").length} parts · ${fmtLen(usedLength(total))}`;
    return;
  }
  const st = Math.max(0, Local.parseTime(S.start) || 0), en = Math.min(total, Local.parseTime(S.end) || total);
  a.value = st; b.value = en;
  paintTrim(st, en, total);
}
function paintTrim(st, en, total) {
  $("trim_sel").style.left = (st / total) * 100 + "%";
  $("trim_sel").style.width = Math.max(0, en - st) / total * 100 + "%";
  $("trim_ta").textContent = fmtTime(st); $("trim_tb").textContent = fmtTime(en);
  $("trim_len").textContent = fmtLen(en - st) + " long";
}
function trimInput(which) {
  const total = durations.get(files.main); if (!total) return;
  let st = Number($("trim_a").value), en = Number($("trim_b").value);
  if (en - st < 0.5) { if (which === "a") st = Math.max(0, en - 0.5); else en = Math.min(total, st + 0.5); $("trim_a").value = st; $("trim_b").value = en; }
  paintTrim(st, en, total);
  S.start = st > 0.05 ? fmtTime(st) : ""; S.end = en < total - 0.05 ? fmtTime(en) : "";
  $("start").value = S.start; $("end").value = S.end;
}
for (const w of ["a", "b"]) {
  $("trim_" + w).addEventListener("input", () => trimInput(w));
  $("trim_" + w).addEventListener("change", () => { save(); checkLength(); schedulePreview(); });
}

// ---- your videos (library)
let libFilter = "all";
const libUrls = [];
async function renderLibrary() {
  let rows = [];
  try { rows = await Lib.list(); } catch {}
  libUrls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  const shown = rows.filter((r) => libFilter === "all" || r.kind === libFilter);
  const g = $("lib"); g.innerHTML = "";
  for (const r of shown) {
    const url = URL.createObjectURL(r.blob); libUrls.push(url);
    const v = el("video", { muted: "", playsinline: "", preload: "metadata" }); v.src = url + "#t=0.5";
    const b = el("button", { type: "button", "aria-label": r.name }, v, el("span", { class: "tag" }, r.name.replace(/\.[^.]+$/, "")));
    b.onclick = () => openLibItem(r);
    g.append(b);
  }
  $("lib_count").textContent = rows.length ? `${rows.length} video${rows.length === 1 ? "" : "s"}` : "";
  $("lib_empty").hidden = shown.length > 0;
  $("lib_empty").textContent = rows.length ? "Nothing here yet." : "Videos you make show up here, so you can share them again later. They're kept on this phone only.";
}
let libItem = null;
function openLibItem(r) {
  libItem = r;
  $("lib_title").textContent = r.name;
  $("lib_video").src = URL.createObjectURL(r.blob);
  $("libsheet").hidden = false;
}
$("lib_share").onclick = async () => {
  if (!libItem) return;
  const f = new File([libItem.blob], libItem.name, { type: libItem.blob.type || "video/mp4" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name }); return; } catch { return; } }
  const a = document.createElement("a"); a.href = $("lib_video").src; a.download = f.name; a.click();
};
$("lib_delete").onclick = async () => {
  if (!libItem || !confirm(`Delete "${libItem.name}" from this phone?`)) return;
  await Lib.remove(libItem.id); $("libsheet").hidden = true; libItem = null; renderLibrary();
};
$("lib_filter").querySelectorAll("button").forEach((b) => (b.onclick = () => {
  libFilter = b.dataset.f;
  $("lib_filter").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  renderLibrary();
}));

function initShell() {
  document.body.dataset.ui = UI.mode;
  // home quick starts
  document.querySelectorAll("[data-start]").forEach((b) => (b.onclick = () => {
    const k = b.dataset.start;
    if (k === "chop") return show("chop");
    if (k === "record") {
      setMode("reaction"); UI.step = "files"; show("edit");
      if (!files.main) { status("Pick the video you're reacting to, then tap Record my reaction now."); $("f_main").click(); }
      else $("rec_react").click();
      return;
    }
    setMode(k); UI.step = "files"; show("edit");
    if (!files.main) $("f_main").click();
  }));
  $("resume").onclick = () => show("edit");
  $("tabbar").querySelectorAll("button").forEach((b) => (b.onclick = () => show(b.dataset.tab)));
  $("edit_back").onclick = () => show("home");
  $("chop_back").onclick = () => show("home");
  // Simple / Advanced
  $("ui_mode").querySelectorAll("button").forEach((b) => (b.onclick = () => {
    UI.mode = b.dataset.v; store.set("ct_ui", UI.mode); refreshVisibility();
  }));
  $("steps").querySelectorAll("button").forEach((b) => (b.onclick = () => goStep(b.dataset.step)));
  $("step_next").onclick = () => { const i = STEPS.indexOf(UI.step); if (i < STEPS.length - 1) goStep(STEPS[i + 1]); };
  $("step_back").onclick = () => { const i = STEPS.indexOf(UI.step); if (i > 0) goStep(STEPS[i - 1]); };
  // the preview shrinks while you scroll through settings
  let small = false;
  window.addEventListener("scroll", () => {
    const want = UI.screen === "edit" && window.scrollY > 60;
    if (want !== small) { small = want; document.body.classList.toggle("stage-small", small); }
  }, { passive: true });
  document.querySelectorAll('[data-close="libsheet"]').forEach((b) => (b.onclick = () => { $("libsheet").hidden = true; $("lib_video").pause(); }));
  initChop({
    get S() { return S; }, files, uploads, durations, save, status, toast, buildControls, schedulePreview, refreshVisibility,
    runMake, setMode, show, editTitle, fmtLen, fmtTime, renderLibrary, Lib, isPhone: () => DEV.device === "phone",
    prime: () => Local.prime(files, S), parseTime: Local.parseTime,
  });
  show("home");
}
