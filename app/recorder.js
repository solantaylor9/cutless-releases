// Record your reaction on the phone: the footage plays while the camera records.
// We note when the recording's 0:00 and the footage's 0:00 happened, so the two line up exactly.

const $ = (id) => document.getElementById(id);
let stream = null, rec = null, chunks = [], recZero = null, playZero = null, onDone = null, startAt = 0, timer = null;

function pickMime() {
  const c = ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return c.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}

async function openCamera() {
  stopCamera();
  const facing = $("rs_facing").value;
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: { echoCancellation: true, noiseSuppression: true },
  });
  const v = $("rs_cam");
  v.srcObject = stream;
  v.style.transform = facing === "user" ? "scaleX(-1)" : "none";
  await v.play().catch(() => {});
}
function stopCamera() { stream?.getTracks().forEach((t) => t.stop()); stream = null; }

function setStatus(t) { $("rs_status").textContent = t; }

export async function openRecorder(footageFile, from, done) {
  onDone = done; startAt = from || 0;
  $("recsheet").hidden = false;
  const fv = $("rs_footage");
  fv.src = URL.createObjectURL(footageFile);
  fv.currentTime = startAt;
  fv.muted = false;
  $("rs_go").textContent = "● Start recording"; $("rs_go").classList.remove("stop"); $("rs_go").disabled = false;
  setStatus("");
  if (!navigator.mediaDevices?.getUserMedia) { setStatus("This browser can't use the camera. Try Safari or Chrome."); $("rs_go").disabled = true; return; }
  try { await openCamera(); } catch (e) { setStatus("Allow camera and microphone access to record. (" + (e.message || e.name) + ")"); }
}

function close() {
  clearInterval(timer);
  try { rec?.state !== "inactive" && rec?.stop(); } catch {}
  rec = null;
  stopCamera();
  const fv = $("rs_footage"); fv.pause();
  $("recsheet").hidden = true;
}

async function countdown(n) {
  for (let i = n; i > 0; i--) { $("rs_count").textContent = i; await new Promise((r) => setTimeout(r, 1000)); }
  $("rs_count").textContent = "";
}

async function start() {
  if (!stream) { try { await openCamera(); } catch (e) { return setStatus("Allow camera and microphone access to record."); } }
  const fv = $("rs_footage");
  $("rs_go").disabled = true;
  fv.currentTime = startAt;
  // start footage playback permission inside the tap (phones need a tap to play sound)
  try { await fv.play(); fv.pause(); fv.currentTime = startAt; } catch {}
  await countdown(Number($("rs_countdown").value));
  chunks = []; recZero = playZero = null;
  const mime = pickMime();
  rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 6_000_000 });
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = finish;
  rec.onstart = () => { recZero = performance.now() / 1000; };
  rec.start(500);
  await new Promise((r) => setTimeout(r, 150));
  if (recZero === null) recZero = performance.now() / 1000;
  await fv.play().catch(() => {});
  // footage 0:00 in wall-clock time, measured on each painted frame (smallest = least delay)
  const sample = () => {
    if (!rec || rec.state === "inactive") return;
    if (!fv.paused && fv.currentTime > startAt + 0.02) {
      const z = performance.now() / 1000 - fv.currentTime;
      playZero = playZero === null ? z : Math.min(playZero, z);
    }
    if (fv.requestVideoFrameCallback) fv.requestVideoFrameCallback(sample); else requestAnimationFrame(sample);
  };
  sample();
  fv.onended = () => stop();
  $("rs_go").disabled = false; $("rs_go").textContent = "■ Stop"; $("rs_go").classList.add("stop");
  const t0 = Date.now();
  timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); setStatus(`Recording ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`); }, 500);
}

function stop() {
  clearInterval(timer);
  $("rs_footage").pause();
  if (rec && rec.state !== "inactive") rec.stop();
}

function finish() {
  const type = (rec?.mimeType || "video/mp4").split(";")[0];
  const blob = new Blob(chunks, { type });
  const ext = type.includes("mp4") ? "mp4" : "webm";
  const file = new File([blob], `reaction_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`, { type });
  const offset = recZero !== null && playZero !== null ? playZero - recZero : 0;
  const cb = onDone;
  rec = null;
  close();
  if (blob.size > 1000 && cb) cb(file, offset);
}

$("rs_go").addEventListener("click", () => { if (rec && rec.state === "recording") stop(); else start(); });
$("rs_close").addEventListener("click", () => { onDone = null; close(); });
$("rs_facing").addEventListener("change", () => openCamera().catch(() => {}));
