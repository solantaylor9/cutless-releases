// Chopping Block: watch a long video (stream, VOD, podcast), mark the moments you want,
// swipe to keep or skip them, then render every kept moment as its own short (or join them into one).
const $ = (id) => document.getElementById(id);
const KEY = "ct_chop";

let A = null;            // app hooks (see initChop in app.js)
let file = null;         // the long video
let total = 0;
let moments = [];        // { a, b, keep: true | false }
let pendingIn = null;    // "Mark start" time waiting for its "Mark end"
let rendering = false;
let stopAt = null;       // playing one moment: pause here

const fmt = (t) => A.fmtTime(Math.max(0, t));
const kept = () => moments.filter((m) => m.keep);

function persist() {
  if (!file) return;
  try { localStorage.setItem(KEY, JSON.stringify({ name: file.name, size: file.size, moments })); } catch {}
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    if (d && d.name === file.name && d.size === file.size && Array.isArray(d.moments)) return d.moments;
  } catch {}
  return [];
}

function load(f) {
  if (!f) return;
  file = f; total = 0; pendingIn = null;
  const v = $("chop_video");
  if (v.src) URL.revokeObjectURL(v.src);
  v.src = URL.createObjectURL(f);
  moments = restore();
  $("chop_empty").hidden = true;
  $("chop_scrub").hidden = false;
  $("chop_sub").textContent = f.name;
  $("chop_in").textContent = "Mark start"; $("chop_in").classList.remove("armed");
  draw();
}

function draw() {
  // heat bar marks
  const heat = $("chop_heat");
  heat.querySelectorAll(".mark,.pending").forEach((x) => x.remove());
  if (total) {
    for (const m of moments) {
      const d = document.createElement("div");
      d.className = "mark" + (m.keep ? " keep" : "");
      d.style.left = (m.a / total) * 100 + "%";
      d.style.width = Math.max(0.4, ((m.b - m.a) / total) * 100) + "%";
      heat.prepend(d);
    }
    if (pendingIn != null) {
      const d = document.createElement("div");
      d.className = "pending";
      const now = $("chop_video").currentTime;
      d.style.left = (Math.min(pendingIn, now) / total) * 100 + "%";
      d.style.width = (Math.abs(now - pendingIn) / total) * 100 + "%";
      heat.prepend(d);
    }
  }
  // moment cards
  const list = $("chop_list");
  list.innerHTML = "";
  moments.forEach((m, i) => list.append(card(m, i)));
  $("chop_list_head").hidden = !moments.length;
  const k = kept();
  $("chop_foot").hidden = !moments.length;
  const secs = k.reduce((x, m) => x + (m.b - m.a), 0);
  $("chop_sum").innerHTML = `<b>${k.length} kept</b> <span class="muted">· ${A.fmtLen(secs)}</span>`;
  if (!rendering) {
    $("chop_render").textContent = k.length === 1 ? "Render 1 part" : `Render ${k.length} parts`;
    $("chop_render").disabled = !k.length;
    $("chop_join").disabled = k.length < 2;
  }
}

function card(m, i) {
  const row = document.createElement("div");
  row.className = "moment " + (m.keep ? "keep" : "skip");
  row.innerHTML = `<div class="bgk">Keep</div><div class="bgs">Skip</div>
    <div class="face">
      <button class="iconbtn play" aria-label="Play this moment"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></button>
      <div class="t"><b>${fmt(m.a)} – ${fmt(m.b)}</b><small>${A.fmtLen(m.b - m.a)} · moment ${i + 1}</small></div>
      <button class="state">${m.keep ? "Keep" : "Skip"}</button>
      <button class="iconbtn del" aria-label="Remove this moment"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>`;
  row.querySelector(".play").onclick = () => playMoment(m);
  row.querySelector(".state").onclick = () => { m.keep = !m.keep; persist(); draw(); };
  row.querySelector(".del").onclick = () => { moments.splice(i, 1); persist(); draw(); };
  // swipe: right keeps, left skips
  const face = row.querySelector(".face");
  let x0 = null, dx = 0;
  face.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; x0 = e.clientX; dx = 0; row.classList.add("dragging"); face.setPointerCapture(e.pointerId); });
  face.addEventListener("pointermove", (e) => { if (x0 == null) return; dx = e.clientX - x0; face.style.transform = `translateX(${dx}px)`; });
  const end = () => {
    if (x0 == null) return;
    x0 = null; row.classList.remove("dragging"); face.style.transform = "";
    if (Math.abs(dx) > 70) { m.keep = dx > 0; persist(); navigator.vibrate?.(10); draw(); }
  };
  face.addEventListener("pointerup", end);
  face.addEventListener("pointercancel", end);
  return row;
}

function playMoment(m) {
  const v = $("chop_video");
  v.currentTime = m.a; stopAt = m.b;
  v.play().catch(() => {});
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function seekFromBar(e) {
  if (!total) return;
  const r = $("chop_heat").getBoundingClientRect();
  $("chop_video").currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total;
  stopAt = null;
}

function addMoment(a, b) {
  if (b - a < 1) { A.toast("That moment is under a second. Mark the end a bit later."); return; }
  moments.push({ a, b, keep: true });
  moments.sort((x, y) => x.a - y.a);
  persist(); draw();
  A.toast(`Moment added (${A.fmtLen(b - a)})`);
}

// phones only start playback from a tap, so on "This phone" each part after the first waits for one
function waitForTap(label) {
  return new Promise((res) => {
    const b = $("chop_render");
    b.disabled = false; b.textContent = label;
    b.onclick = () => { A.prime(); b.onclick = renderParts; b.disabled = true; res(); };
  });
}

async function renderParts() {
  const list = kept();
  if (!file || !list.length || rendering) return;
  const S = A.S;
  const before = { start: S.start, end: S.end, join_parts: S.join_parts, mode: S.mode, use_webcam: S.use_webcam };
  const mainBefore = A.files.main;
  if (A.files.main !== file) { A.files.main = file; delete A.uploads.main; }
  A.durations.set(file, total);
  rendering = true;
  $("chop_render").disabled = true; $("chop_join").disabled = true;
  const base = file.name.replace(/\.[^.]+$/, "");
  const mirror = setInterval(() => { $("chop_hint").textContent = $("status").textContent; $("chop_bar").style.width = $("bar").style.width; }, 300);
  let done = 0;
  try {
    for (let i = 0; i < list.length; i++) {
      Object.assign(A.S, { start: A.fmtTime(list[i].a), end: A.fmtTime(list[i].b), join_parts: false, mode: "short", use_webcam: false });
      if (i > 0 && A.isPhone()) await waitForTap(`Render part ${i + 1} of ${list.length}`);
      else if (i === 0 && A.isPhone()) A.prime();
      $("chop_render").textContent = `Part ${i + 1} of ${list.length}…`;
      const out = await A.runMake({ quiet: true, primed: A.isPhone() });
      if (!out || !out.blob) break;
      await A.Lib.add(out.blob, `${base}_part${String(i + 1).padStart(2, "0")}.${out.ext || "mp4"}`, "part");
      done++;
    }
  } finally {
    clearInterval(mirror);
    Object.assign(A.S, before); A.save();
    if (mainBefore !== file) { A.files.main = mainBefore; delete A.uploads.main; }
    rendering = false;
    $("chop_bar").style.width = "0";
    $("chop_render").onclick = renderParts;
    $("chop_hint").textContent = done ? `${done} part${done === 1 ? "" : "s"} saved to Your videos on the Home tab.` : $("status").textContent;
    A.renderLibrary();
    if (done) A.toast(`${done} part${done === 1 ? "" : "s"} saved to Your videos`);
    draw();
  }
}

function joinIntoOne() {
  const list = kept();
  if (!file || list.length < 2) return;
  A.files.main = file; delete A.uploads.main;
  A.durations.set(file, total);
  A.setMode("short");
  Object.assign(A.S, { join_parts: true, use_webcam: false, parts: list.map((m) => `${A.fmtTime(m.a)}-${A.fmtTime(m.b)}`).join(", ") });
  A.save(); A.buildControls(); A.schedulePreview();
  $("n_main").textContent = file.name;
  A.show("edit");
  A.toast(`${list.length} moments joined. Pick a look, then make it.`);
}

export function initChop(app) {
  A = app;
  for (const id of ["f_chop", "f_chop2"]) $(id).addEventListener("change", (e) => { load(e.target.files[0]); e.target.value = ""; });
  const v = $("chop_video");
  v.addEventListener("loadedmetadata", () => { total = isFinite(v.duration) ? v.duration : 0; $("chop_total").textContent = A.fmtLen(total); draw(); });
  v.addEventListener("timeupdate", () => {
    if (!total) return;
    $("chop_head").style.left = (v.currentTime / total) * 100 + "%";
    $("chop_now").textContent = fmt(v.currentTime);
    if (stopAt != null && v.currentTime >= stopAt) { v.pause(); stopAt = null; }
    if (pendingIn != null) draw();
  });
  v.addEventListener("play", () => ($("chop_play").textContent = "Pause"));
  v.addEventListener("pause", () => ($("chop_play").textContent = "Play"));
  $("chop_play").onclick = () => (v.paused ? v.play().catch(() => {}) : v.pause());
  $("chop_back10").onclick = () => { v.currentTime = Math.max(0, v.currentTime - 10); };
  $("chop_fwd10").onclick = () => { v.currentTime = Math.min(total, v.currentTime + 10); };
  $("chop_in").onclick = () => {
    pendingIn = v.currentTime;
    $("chop_in").textContent = `Start ${fmt(pendingIn)}`; $("chop_in").classList.add("armed");
    draw();
  };
  // Mark end with no start = "clip that": the last 30 seconds
  $("chop_out").onclick = () => {
    const t = v.currentTime;
    const a = pendingIn != null ? Math.min(pendingIn, t) : Math.max(0, t - 30);
    const b = pendingIn != null ? Math.max(pendingIn, t) : t;
    pendingIn = null;
    $("chop_in").textContent = "Mark start"; $("chop_in").classList.remove("armed");
    addMoment(a, b);
  };
  const heat = $("chop_heat");
  let dragging = false;
  heat.addEventListener("pointerdown", (e) => { dragging = true; heat.setPointerCapture(e.pointerId); seekFromBar(e); });
  heat.addEventListener("pointermove", (e) => dragging && seekFromBar(e));
  heat.addEventListener("pointerup", () => (dragging = false));
  $("chop_render").onclick = renderParts;
  $("chop_join").onclick = joinIntoOne;
}
