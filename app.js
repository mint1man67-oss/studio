/* استوديو: تسجيل فيديو و صوت (منفصلين أو مع بعض) مع موجات و مشغل */
(() => {
'use strict';
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const el = {
modeBtns: $$('.modes button'),
statusDot: $('#statusDot'), statusTxt: $('#statusTxt'),
stage: $('#stage'), backBtn: $('#backBtn'), backBtn2: $('#backBtn2'), video: $('#cam'), waveBig: $('#waveBig'), idle: $('#idle'),
recBadge: $('#recBadge'), recTime: $('#recTime'), chip: $('#chip'),
vumBars: $$('#vum .bar'),
ruler: $('#ruler'), thumbs: $('#thumbs'), aud: $('#aud'), audCanvas: $('#audCanvas'),
playhead: $('#playhead'), zoom: $('#zoom'),
recBtn: $('#recBtn'), stopBtn: $('#stopBtn'), playBtn: $('#playBtn'), pauseBtn: $('#pauseBtn'), usageTxt: $('#usageTxt'), toastMsg: $('#toastMsg'), toastUndo: $('#toastUndo'), delDlg: $('#delDlg'), delName: $('#delName'), delYes: $('#delYes'), delNo: $('#delNo'), gridBtn: $('#gridBtn'), shotBtn: $('#shotBtn'), retryDev: $('#retryDev'), cursorChk: $('#cursorChk'), brSel: $('#brSel'), micTestBtn: $('#micTestBtn'), toastBar: $('#toastBar'), trimHint: $('#trimHint'), nameDlg: $('#nameDlg'), nameDlgInput: $('#nameDlgInput'), nameDlgTitle: $('#nameDlgTitle'), nameDlgYes: $('#nameDlgYes'), nameDlgNo: $('#nameDlgNo'), takeSearch: $('#takeSearch'), takeType: $('#takeType'), takeSort: $('#takeSort'), gridOv: $('#gridOv'), spdSel: $('#spdSel'), nameTpl: $('#nameTpl'), recovDlg: $('#recovDlg'), recovInfo: $('#recovInfo'), recovYes: $('#recovYes'), recovNo: $('#recovNo'),
tcode: $('#tcode'), upload: $('#upload'),
takesList: $('#takesList'), takesCount: $('#takesCount'),
camSel: $('#camSel'), micSel: $('#micSel'), lv: $$('#lv i'),
srvBar: $('#srvBar'), srvTxt: $('#srvTxt'),
toast: $('#toast'),
ghDlg: $('#ghDlg'), ghToken: $('#ghToken'), ghRepo: $('#ghRepo'), ghMsg: $('#ghMsg'),
fsBtn: $('#fsBtn'), silence: $('#silence'), trkVideo: $('[data-trk="video"]'), trkAudio: $('[data-trk="audio"]'), trimov: $('#trimov'), dimA: $('#dimA'), dimB: $('#dimB'), tsel: $('#tsel'), trimInfo: $('#trimInfo'), menu: $('#menu'),
setBtn: $('#setBtn'), linkDlg: $('#linkDlg'), linkBody: $('#linkBody'), linkClose: $('#linkClose'), setDlg: $('#setPage'), setPage: $('#setPage'), setBack: $('#setBack'), setSave: $('#setSave'), fmtSel: $('#fmtSel'), cntSel: $('#cntSel'), waySel2: $('#waySel2'), cutBtn: $('#cutBtn'), zIn: $('#zIn'), zOut: $('#zOut'), countdown: $('#countdown'),
ghSave: $('#ghSave'), links: $('#links'), waySel: $('#waySel'), qualSel: $('#qualSel'), qinfo: $('#qinfo'), ghOpen: $('#ghOpen'), ghClose: $('#ghClose'), ghTest: $('#ghTest'),
};
const S = {
mode: 'both',            // both | video | audio
camId: '', micId: '',
camStream: null, micStream: null, screenStream: null,
analyser: null, audioCtx: null, meterRAF: 0,
recorders: [], chunks: { video: [], audio: [] },
recording: false, startedAt: 0, timerId: 0,
takes: [], selectedId: null,
playing: false, playRAF: 0, playStart: 0, playFrom: 0,
view: { start: 0, span: 10 },   // نافذة العرض على الخط الزمني (ثواني)
peaks: [],                      // قمم الموجة للتيك المختار
dur: 0,                         // مدة التيك المختار
livePixels: [],                 // الموجة الحية وقت التسجيل
};
const fmt = (s) => {
s = Math.max(0, s || 0);
const m = Math.floor(s / 60), x = Math.floor(s % 60);
return `${m}:${String(x).padStart(2, '0')}`;
};
const mb = (n) => (n / 1048576).toFixed(n > 10485760 ? 0 : 1);
let toastTimer = 0;
function setExportProgress(p, label) {
const bar = el.toastBar;
if (!bar) return;
if (p === null) { bar.classList.remove('show'); const i = bar.querySelector('i'); if (i) i.style.width = '0%'; return; }
bar.classList.add('show');
const i = bar.querySelector('i');
if (i) i.style.width = Math.max(0, Math.min(100, Math.round(p * 100))) + '%';
if (label && el.toastMsg) el.toastMsg.textContent = label;
}
function toast(msg, ms = 3600) {
if (el.toastMsg) el.toastMsg.textContent = msg; else el.toast.textContent = msg;
if (el.toastUndo && !UNDO_PENDING) el.toastUndo.hidden = true;
el.toast.classList.add('show');
clearTimeout(toastTimer);
toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}
function setStatus(txt, kind) {
el.statusTxt.textContent = txt;
el.statusDot.className = 'dot' + (kind ? ' ' + kind : '');
}
/* ---------- الأجهزة ---------- */
async function listDevices() {
if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
setStatus('المتصفح مش بيدعم التسجيل', 'bad');
toast('المتصفح ده مش بيدعم الكاميرا و المايك. جرّب Chrome أو Edge.');
return;
}
let devs = [];
try { devs = await navigator.mediaDevices.enumerateDevices(); } catch (e) { devs = []; }
const cams = devs.filter(d => d.kind === 'videoinput');
const mics = devs.filter(d => d.kind === 'audioinput');
fill(el.camSel, cams, 'كاميرا');
fill(el.micSel, mics, 'مايك');
if (!cams.length || !mics.length) {
// الأسماء بتظهر بعد إذن واحد
setStatus('محتاج إذن الكاميرا و المايك', '');
}
function fill(sel, list, label) {
const prev = sel.value;
sel.innerHTML = '';
if (!list.length) {
const o = document.createElement('option');
o.textContent = 'مفيش ' + label + ' متاح';
o.value = '';
sel.appendChild(o);
return;
}
list.forEach((d, i) => {
const o = document.createElement('option');
o.value = d.deviceId;
o.textContent = d.label || `${label} ${i + 1}`;
sel.appendChild(o);
});
if (prev && list.some(d => d.deviceId === prev)) sel.value = prev;
}
S.camId = el.camSel.value; S.micId = el.micSel.value;
}
function constraints() {
const q = S.quality || 'max';
const hh = q === 'max' ? 1080 : Number(q);
const fps = Number(S.fps || 30);
const v = { width: { ideal: Math.round(hh * 16 / 9) }, height: { ideal: hh }, frameRate: { ideal: fps, max: fps } };
if (S.camId) v.deviceId = { exact: S.camId };
const a = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
if (S.micId) a.deviceId = { exact: S.micId };
return { video: v, audio: a };
}
async function openDevices() {
const c = constraints();
const needCam = S.mode !== 'audio' && S.mode !== 'screen';
const needMic = true;
closeStreams();
try {
if (needCam) {
S.camStream = await navigator.mediaDevices.getUserMedia({ video: c.video, audio: false });
el.video.srcObject = S.camStream;
el.video.muted = true;
await el.video.play().catch(() => {});
const t = S.camStream.getVideoTracks()[0];
const st = t.getSettings ? t.getSettings() : {};
el.chip.textContent = (st.height || '?') + 'p · ' + Math.round(st.frameRate || 30);
let capMax = '';
try {
const caps = t.getCapabilities ? t.getCapabilities() : {};
if (caps && caps.height && caps.height.max) capMax = caps.height.max + 'p';
} catch (e) {}
if (el.qinfo) {
el.qinfo.textContent = (st.width || '?') + '\u00d7' + (st.height || '?') + (capMax ? '  (max ' + capMax + ')' : '');
el.qinfo.style.color = (st.height || 0) < 700 ? '#ffc247' : '#5f6b7d';
}
el.idle.style.display = 'none';
}
if (needMic) {
S.micStream = await navigator.mediaDevices.getUserMedia({ audio: c.audio, video: false });
setupAnalyser(S.micStream);
}
await listDevices();
const ok = (needCam ? !!S.camStream : true) && (needMic ? !!S.micStream : true);
setStatus(ok ? 'الكاميرا و المايك جاهزين' : 'ناقص جهاز', ok ? 'ok' : 'bad');
if (ok && el.toast) el.toast.classList.remove('show');
} catch (e) {
setStatus('مش قادر أوصل للكاميرا/المايك', 'bad');
toast(explain(e));
}
}
function explain(e) {
const n = e && e.name;
if (n === 'NotAllowedError') return 'الإذن مرفوض. دوس على أيقونة القفل جنب العنوان و اسمح بالكاميرا و المايك.';
if (n === 'NotFoundError') return 'مفيش كاميرا أو مايك متوصلين. وصّل الجهاز و جرّب تاني.';
if (n === 'NotReadableError') return 'الجهاز مشغول في برنامج تاني (زووم مثلاً). اقفله و جرّب.';
if (n === 'OverconstrainedError') return 'الجهاز المختار مش موجود. اختار جهاز تاني من القائمة.';
return 'حصل خطأ: ' + (e && e.message ? e.message : e);
}
async function openCamOnly() {
if (S.camStream && S.camStream.getVideoTracks().some(t => t.readyState === 'live')) return;
const c = constraints();
S.camStream = await navigator.mediaDevices.getUserMedia({ video: c.video, audio: false });
el.video.srcObject = S.camStream;
el.video.muted = true;
await el.video.play().catch(() => {});
await listDevices();
}
function closeStreams() {
[S.camStream, S.micStream].forEach(s => s && s.getTracks().forEach(t => t.stop()));
S.camStream = null; S.micStream = null;
if (el.idle) el.idle.style.display = '';
if (S.meterRAF) cancelAnimationFrame(S.meterRAF), S.meterRAF = 0;
}
function setupAnalyser(stream) {
try {
if (!S.audioCtx) S.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
if (S.audioCtx.state === 'suspended') S.audioCtx.resume();
const src = S.audioCtx.createMediaStreamSource(stream);
S.analyser = S.audioCtx.createAnalyser();
S.analyser.fftSize = 1024;
S.analyser.smoothingTimeConstant = .75;
src.connect(S.analyser);
meterLoop();
} catch (e) { /* بعض المتصفحات بتمنع */ }
}
const buf = new Uint8Array(1024);
function meterLoop() {
if (!S.analyser) return;
S.analyser.getByteTimeDomainData(buf);
let sum = 0;
for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
const rms = Math.sqrt(sum / buf.length);
const level = Math.min(1, rms * 3.2);
paintMeter(level);
trackSilence(rms);
if (S.recording || (S.mode === 'audio' && !S.selectedId)) pushLive(buf);
S.meterRAF = requestAnimationFrame(meterLoop);
}
function paintMeter(level) {
const segs = 18, lit = Math.round(level * segs);
el.vumBars.forEach(bar => {
const items = bar.children;
for (let i = 0; i < items.length; i++) {
const on = i < lit;
items[i].className = on ? (i >= segs - 2 ? 'clip' : i >= segs - 5 ? 'warn' : 'on') : '';
}
});
el.lv.forEach((seg, i) => {
const on = i < Math.round(level * el.lv.length);
seg.className = on ? (i >= el.lv.length - 2 ? 'warn' : 'on') : '';
});
}
let silentSince = 0, lastWarn = 0;
function micLabelNow() {
try {
const sel = document.getElementById('micSel');
if (sel && sel.selectedIndex >= 0) return (sel.options[sel.selectedIndex].textContent || '');
} catch (e) {}
return '';
}
function micHintText() {
const lb = micLabelNow();
if (/WO ?Mic/i.test(lb)) return 'المايك مش واصل صوت. أنت مختار WO Mic: افتح تطبيق WO Mic على الموبايل و اعمله Connect، أو اختار مايك تاني من الإعدادات.';
if (lb) return 'المايك مش واصل صوت. اتأكد إن «' + lb + '» متوصل و مش مكتوم، أو اختار مايك تاني من الإعدادات.';
return 'المايك مش واصل صوت. اتأكد إنه متوصل و مش مكتوم.';
}
function trackSilence(rms) {
const hasMic = !!(S.micStream && S.micStream.getAudioTracks().length);
if (!hasMic) {
if (el.silence) el.silence.classList.remove('show');
return;
}
const quiet = rms < 0.006;
const now = performance.now();
if (quiet) { if (!silentSince) silentSince = now; }
else silentSince = 0;
const longQuiet = silentSince && (now - silentSince > 1400);
if (el.silence) { el.silence.textContent = micHintText(); el.silence.classList.toggle('show', !!longQuiet); }
if (longQuiet && now - lastWarn > 15000) {
lastWarn = now;
setStatus(/WO ?Mic/i.test(micLabelNow()) ? 'المايك مش واصل صوت — افتح تطبيق WO Mic على الموبايل و اعمله Connect' : 'المايك مش واصل صوت', 'bad');
} else if (!longQuiet && silentSince === 0 && S.micStream) {
setStatus('الكاميرا و المايك جاهزين', 'ok');
}
}
/* ---------- الموجة الحية ---------- */
function pushLive(arr) {
const step = 16;
let peak = 0;
for (let i = 0; i < arr.length; i += step) {
const v = Math.abs((arr[i] - 128) / 128);
if (v > peak) peak = v;
}
S.livePixels.push(peak);
const max = 900;
if (S.livePixels.length > max) S.livePixels.splice(0, S.livePixels.length - max);
drawLive();
}
function drawLive() {
const cv = el.audCanvas, ctx = cv.getContext('2d');
const w = cv.width, h = cv.height, mid = h / 2;
ctx.clearRect(0, 0, w, h);
const px = S.livePixels, n = Math.min(px.length, Math.floor(w / 4));
for (let i = 0; i < n; i++) {
const v = px[px.length - n + i];
const hh = Math.max(2, v * (h - 8));
ctx.fillStyle = i > n - 8 ? '#ff4d4f' : '#35e08a';
ctx.fillRect(w - (i + 1) * 4, mid - hh / 2, 3, hh);
}
el.playhead.style.display = 'none';
if (S.mode === 'audio') drawBig();
}
function drawBig() {
const cv = el.waveBig; if (!cv) return;
const ctx = cv.getContext('2d');
const w = cv.width, h = cv.height, mid = h / 2;
ctx.clearRect(0, 0, w, h);
const px = S.livePixels, n = Math.min(px.length, Math.floor(w / 6));
for (let i = 0; i < n; i++) {
const v = px[px.length - n + i];
const hh = Math.max(2, v * (h - 40));
ctx.fillStyle = '#35e08a';
ctx.fillRect(w - (i + 1) * 6, mid - hh / 2, 4, hh);
}
}
/* ---------- تسجيل الشاشة ---------- */
async function pickScreen() {
if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
toast('المتصفح ده مش بيدعم تسجيل الشاشة. جرّب Chrome أو Edge.', 7000);
return false;
}
try {
const st = await navigator.mediaDevices.getDisplayMedia({
video: { frameRate: { ideal: 30 }, cursor: (S.cursor === 'never' ? 'never' : 'always') },
audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
});
stopScreen();
S.screenStream = st;
const vt = st.getVideoTracks()[0];
if (vt) {
vt.addEventListener('ended', () => {
if (S.mode === 'screen') {
if (S.recording) { toast('المشاركة اتقفلت. بوقف التسجيل و بحفظ التيك.', 6000); stopRecording(); }
else { stopScreen(); toast('المشاركة اتقفلت.'); }
}
});
const stt = vt.getSettings ? vt.getSettings() : {};
if (el.chip) el.chip.textContent = (stt.width || '?') + '\u00d7' + (stt.height || '?');
}
let sv = document.getElementById('screenSrc');
if (!sv) { sv = document.createElement('video'); sv.id = 'screenSrc'; sv.muted = true; sv.playsInline = true; sv.style.display = 'none'; document.body.appendChild(sv); }
sv.srcObject = st;
sv.play().catch(() => {});
S.screenPreviewEl = sv;
el.video.muted = true;
el.video.play().catch(() => {});
if (el.stage) el.stage.classList.add('has-screen');
if (!S.camStream) { try { await openCamOnly(); } catch (e) {} }
compStart();
if (el.idle) el.idle.style.display = 'none';
const sysA = st.getAudioTracks().length > 0;
if (!sysA) {
setStatus('الشاشة جاهزة — من غير صوت النظام', 'bad');
toast('مفيش صوت نظام في المشاركة. لو عايز صوت الفيديو نفسه يتسجل: اقفل و جرّب تاني و علّم على «مشاركة صوت النظام» و اختار الشاشة كاملة (مش تاب). الموبايل مش بيدعم صوت النظام — سجّل من الكمبيوتر.', 12000);
} else {
setStatus('الشاشة جاهزة (مع صوت النظام)', 'ok');
toast('تمام، صوت النظام داخل مع التسجيل.');
}
return true;
} catch (e) {
if (e && e.name === 'NotAllowedError') toast('اتلغى اختيار الشاشة.');
else toast('مش قادر أسجل الشاشة: ' + (e && e.message ? e.message : e), 6000);
return false;
}
}
function stopScreen() {
try { compStop(); } catch (e) {}
if (S.screenPreviewEl) { try { S.screenPreviewEl.srcObject = null; } catch (e) {} S.screenPreviewEl = null; }
if (S.screenStream) {
S.screenStream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
S.screenStream = null;
}
/* شيل عنصر الشاشة المخفي من الـDOM خالص */
try { const sv = document.getElementById('screenSrc'); if (sv) { sv.srcObject = null; sv.remove(); } } catch (e) {}
COMP.animStart = 0; COMP.t = 0; COMP.target = 0;
try { const bx = document.getElementById('pipBox'); if (bx) { bx.classList.remove('show'); bx.classList.remove('anim'); } } catch (e) {}
if (S.mode === 'screen') {
try { el.video.pause(); } catch (e) {}
el.video.removeAttribute('src');
el.video.srcObject = null;
}
/* نضّف دايمًا: مفيش شاشة = مفيش كلاس و مفيش مربع */
if (el.stage) el.stage.classList.remove('has-screen');
if (el.idle) el.idle.style.display = '';
}
/* ---------- تركيب الشاشة + الكاميرا ---------- */
/* مكان واحد لصورة البرواز: لما رسمة 16:9 الجديدة توصل، استبدل frame.svg بيها (نفس الاسم) */
const PIP_FRAME_URI = 'frame.svg';
/* صور حركة التبديل (نص شمال + نص يمين) — تتغير من هنا بس لما توصل من بيكاسو */
const SWAP_MS = 760;
const SWAP_HALVES = { left: (window.SWAP_HALVES_ART || {}).left || '', right: (window.SWAP_HALVES_ART || {}).right || '', ms: SWAP_MS };
function swapHalvesReady() { return !!(SWAP_HALVES.left && SWAP_HALVES.right); }
/* فتحة الكاميرا في البرواز (نِسَب من الصورة 1024) — مستطيل بنسبة الرسمة 729×672 */
const PIP_RECT = { x: 0.12, y: 0.10, w: 0.76, h: 0.76 };
(function loadPipFrame() {
try {
const im = new Image();
im.onload = () => {
try {
// نرسم الـSVG مرة واحدة على كانفس، عشان الرسم ما يتكررش كل فريم
const side = 1024;
const c = document.createElement('canvas');
c.width = side; c.height = side;
const cx = c.getContext('2d');
cx.drawImage(im, 0, 0, side, side);
window.PIP_FRAME_IMG = c;
window.PIP_FRAME_IMG.complete = true;
window.PIP_FRAME_IMG.naturalWidth = side;
} catch (e) { window.PIP_FRAME_IMG = im; }
};
im.src = PIP_FRAME_URI;
} catch (e) {}
})();
const COMP = { cv: null, ctx: null, raf: 0, t: 0, target: 0, drag: null, free: null, swapAt: 0, swapLeft: null, swapRight: null, animStart: 0, animFrom: 0, animTo: 0 };
/* تحميل نصين حركة التبديل */
(function loadSwapHalves() {
const mk = (uri, key) => {
if (!uri) return;
try {
const im = new Image();
im.decoding = 'sync';
im.onload = () => { COMP[key] = im; try { im.decode && im.decode(); } catch (e) {} };
im.src = uri;
if (im.complete && im.naturalWidth) COMP[key] = im;
} catch (e) {}
};
mk(SWAP_HALVES.left, 'swapLeft');
mk(SWAP_HALVES.right, 'swapRight');
})();
function ensureComp() {
if (COMP.cv) return;
COMP.cv = document.getElementById('compCanvas');
if (!COMP.cv) return;
COMP.ctx = COMP.cv.getContext('2d', { colorSpace: 'srgb', alpha: false });
}
function compSize() {
const st = S.screenStream && S.screenStream.getVideoTracks()[0];
const s = st && st.getSettings ? st.getSettings() : {};
let w = s.width || 1280, h = s.height || 720;
const cap = 1280;
if (w > cap) { h = Math.round(h * cap / w); w = cap; }
w -= w % 2; h -= h % 2;
return { w, h };
}
/* نافذة الكاميرا مستطيل 16:9 */
function pipSize(W, H) {
const h = Math.max(2, Math.round(Math.min(W, H) * 0.26 / 2) * 2);
const w = Math.max(2, Math.round(h * 16 / 9 / 2) * 2);
return { w: Math.min(w, Math.round(W * 0.55)), h };
}
function pipSide(W, H) { return pipSize(W, H).w; }
function cornerPos(corner, W, H, sw, sh) {
const m = Math.round(W * 0.025);
if (corner === 'tl') return { x: m, y: m };
if (corner === 'tr') return { x: W - sw - m, y: m };
if (corner === 'bl') return { x: m, y: H - sh - m };
return { x: W - sw - m, y: H - sh - m };
}
function nearestCorner(x, y, W, H, sw, sh) {
const c = { tl: { x: 0, y: 0 }, tr: { x: W - sw, y: 0 }, bl: { x: 0, y: H - sh }, br: { x: W - sw, y: H - sh } };
let best = 'br', bd = Infinity;
for (const k in c) { const d = Math.hypot(c[k].x - x, c[k].y - y); if (d < bd) { bd = d; best = k; } }
return best;
}
function drawCover(ctx, v, x, y, w, h, mirror) {
if (!v || !v.videoWidth) return;
const vr = v.videoWidth / v.videoHeight, r = w / h;
let sw = v.videoWidth, sh = v.videoHeight, sx = 0, sy = 0;
if (vr > r) { sw = v.videoHeight * r; sx = (v.videoWidth - sw) / 2; }
else { sh = v.videoWidth / r; sy = (v.videoHeight - sh) / 2; }
ctx.save();
if (mirror) { ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(v, sx, sy, sw, sh, 0, 0, w, h); }
else ctx.drawImage(v, sx, sy, sw, sh, x, y, w, h);
ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
const rr = Math.min(r, w / 2, h / 2);
ctx.beginPath();
ctx.moveTo(x + rr, y);
ctx.arcTo(x + w, y, x + w, y + h, rr);
ctx.arcTo(x + w, y + h, x, y + h, rr);
ctx.arcTo(x, y + h, x, y, rr);
ctx.arcTo(x, y, x + w, y, rr);
ctx.closePath();
}
/* برواز الكاميرا — مكان واحد يتغيّر منه الشكل (صورة أو SVG) */
function drawPipFrame(ctx, x, y, w, h) {
ctx.save();
if (window.PIP_FRAME_IMG && window.PIP_FRAME_IMG.complete && window.PIP_FRAME_IMG.naturalWidth) {
ctx.drawImage(window.PIP_FRAME_IMG, x, y, w, h);
ctx.restore();
return;
}
roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 14);
ctx.lineWidth = 4;
ctx.strokeStyle = '#35e08a';
ctx.stroke();
const lw = Math.max(18, w * 0.11), lh = lw * 0.62;
const cx = x + w / 2, cy = y + h - 2;
ctx.beginPath();
ctx.moveTo(cx - lw / 2, cy);
ctx.quadraticCurveTo(cx, cy - lh * 1.5, cx + lw / 2, cy);
ctx.quadraticCurveTo(cx, cy + lh * 0.35, cx - lw / 2, cy);
ctx.closePath();
ctx.fillStyle = '#35e08a';
ctx.fill();
ctx.beginPath();
ctx.moveTo(cx, cy - lh * 0.55);
ctx.lineTo(cx, cy + lh * 0.12);
ctx.lineWidth = 2;
ctx.strokeStyle = '#0b2a1b';
ctx.stroke();
ctx.restore();
}
function compDraw() {
ensureComp();
if (!COMP.cv || !COMP.ctx) return;
const sz = compSize(), W = sz.w, H = sz.h;
if (COMP.cv.width !== W || COMP.cv.height !== H) { COMP.cv.width = W; COMP.cv.height = H; }
const ctx = COMP.ctx;
ctx.globalCompositeOperation = 'source-over';
ctx.globalAlpha = 1;
ctx.fillStyle = '#000';
ctx.fillRect(0, 0, W, H);
const screenV = S.screenPreviewEl;
const camV = document.getElementById('cam');
const psz = pipSize(W, H);
const side = psz.w;
const t = COMP.t;
const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const pos = COMP.free || cornerPos(S.pipCorner, W, H, psz.w, psz.h);
const pip = { x: pos.x, y: pos.y, w: psz.w, h: psz.h };
const full = { x: 0, y: 0, w: W, h: H };
const lerp = (a, b, k) => a + (b - a) * k;
const rectLerp = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });
const screenRect = rectLerp(full, pip, e);
const camRect = rectLerp(pip, full, e);
const drawScreen = () => { if (screenV) drawCover(ctx, screenV, screenRect.x, screenRect.y, screenRect.w, screenRect.h, false); };
const drawCam = () => {
if (!camV || !camV.videoWidth) return;
if (camRect.w < W - 2) {
let inx = camRect.x + camRect.w * PIP_RECT.x, iny = camRect.y + camRect.h * PIP_RECT.y;
let inw = camRect.w * PIP_RECT.w, inh = camRect.h * PIP_RECT.h;
/* نافذة الكاميرا 16:9 بالظبط (أكبر مستطيل 16:9 جوّه الفتحة) */
const ar = 16 / 9;
if (inw / inh > ar) { const nw = inh * ar; inx += (inw - nw) / 2; inw = nw; }
else { const nh = inw / ar; iny += (inh - nh) / 2; inh = nh; }
ctx.save();
roundRect(ctx, inx, iny, inw, inh, Math.max(4, inw * 0.036));
ctx.clip();
drawCover(ctx, camV, inx, iny, inw, inh, true);
ctx.restore();
COMP.camDrawRect = { x: inx, y: iny, w: inw, h: inh };
drawPipFrame(ctx, camRect.x, camRect.y, camRect.w, camRect.h);
} else {
COMP.camDrawRect = { x: camRect.x, y: camRect.y, w: camRect.w, h: camRect.h };
drawCover(ctx, camV, camRect.x, camRect.y, camRect.w, camRect.h, true);
}
};
/* عند التبديل: الشاشة تختفي خالص لما الكاميرا تكبر (مفيش PiP صغيرة للشاشة) */
if (e < 0.5) { drawScreen(); drawCam(); } else { drawCam(); }
/* نصين التبديل: بيتحركوا برّه شمال و يمين و بيكشفوا اللي تحتيهم */
if (COMP.animStart) {
const p = Math.min(1, (performance.now() - COMP.animStart) / SWAP_MS);
const k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const sc = Math.max(W / 1024, H / 576);
const pw = 1024 * sc, ph = 576 * sc;
const ox = (W - pw) / 2, oy = (H - ph) / 2, half = pw / 2;
ctx.save();
if (COMP.swapLeft) ctx.drawImage(COMP.swapLeft, ox - half * k, oy, half, ph);
if (COMP.swapRight) ctx.drawImage(COMP.swapRight, ox + half + half * k, oy, half, ph);
ctx.restore();
if (p >= 1) COMP.swapAt = 0;
}
if (COMP.animStart) {
const ap = Math.min(1, (performance.now() - COMP.animStart) / SWAP_MS);
const ak = ap < 0.5 ? 4 * ap * ap * ap : 1 - Math.pow(-2 * ap + 2, 3) / 2;
COMP.t = COMP.animFrom + (COMP.animTo - COMP.animFrom) * ak;
if (ap >= 1) { COMP.t = COMP.animTo; COMP.animStart = 0; }
} else {
COMP.t = COMP.target;
}
syncPipBox(W, H, side, screenRect, camRect, e);
if (CAM_FRAME.src) { const nw = performance.now(); if (!COMP.frameAt || nw - COMP.frameAt > 90) { COMP.frameAt = nw; syncCamFrame(); } }
}
let PIPBOX_CACHE = { w: 0, h: 0, at: 0 };
function syncPipBox(W, H, side, screenRect, camRect, e) {
const box = document.getElementById('pipBox');
const stage = document.getElementById('stage');
if (!box || !stage) return;
/* مفيش شاشة أو الكاميرا هي الكبيرة: مفيش مربع خالص */
if (!S.screenStream || e >= 0.5) { box.classList.remove('show'); box.classList.remove('anim'); return; }
const now = performance.now();
if (now - PIPBOX_CACHE.at > 250 || PIPBOX_CACHE.w !== stage.clientWidth) {
PIPBOX_CACHE = { w: stage.clientWidth, h: stage.clientHeight, at: now };
}
/* الكانفس معروض بـ object-fit:contain، فالمربع لازم يتحسب على المستطيل اللي بيتعرض فعلاً */
const stW = stage.clientWidth, stH = stage.clientHeight;
const ar = W / H, sar = stW / stH;
let vw, vh;
if (ar > sar) { vw = stW; vh = stW / ar; } else { vh = stH; vw = stH * ar; }
const ox = (stW - vw) / 2, oy = (stH - vh) / 2;
const k = vw / W;
const target = camRect;
box.classList.add('show');
box.classList.toggle('anim', !!COMP.animStart);
box.style.left = (ox + target.x * k) + 'px';
box.style.top = (oy + target.y * k) + 'px';
box.style.width = (target.w * k) + 'px';
box.style.height = (target.h * k) + 'px';
}
/* ---------- برواز الكاميرا: طبقة عرض فوق المعاينة (مش جزء من التسجيل) ---------- */
/* لما ملف البرواز النهائي يوصل: src = اسم الملف، و inset = نِسَب الفتحة جوه الصورة (0..1) */
const CAM_FRAME = { src: 'frame-pr.svg', inset: { x: 0.12, y: 0.10, w: 0.76, h: 0.76 } };
function camVisibleRect() {
const stageEl = document.getElementById('stage');
if (!stageEl) return null;
const st = stageEl.getBoundingClientRect();
if (!st.width || !st.height) return null;
if (S.screenStream && COMP.camDrawRect && COMP.cv && COMP.cv.width) {
/* الكانفس معروض بـ object-fit:contain جوه الستايج، فلازم نحسب المستطيل اللي بيتعرض فعلاً مش الستايج كله */
const cw = COMP.cv.width, ch = COMP.cv.height;
const ar = cw / ch, sar = st.width / st.height;
let vw, vh;
if (ar > sar) { vw = st.width; vh = st.width / ar; } else { vh = st.height; vw = st.height * ar; }
const ox = (st.width - vw) / 2, oy = (st.height - vh) / 2;
const k = vw / cw;
return { x: ox + COMP.camDrawRect.x * k, y: oy + COMP.camDrawRect.y * k, w: COMP.camDrawRect.w * k, h: COMP.camDrawRect.h * k };
}
/* وضع الكاميرا: البرواز 16:9 جوه الستايج، و الفيديو جوه فتحته */
const fw = Math.min(st.width, st.height * 16 / 9);
const fh = fw * 9 / 16;
return { x: (st.width - fw) / 2, y: (st.height - fh) / 2, w: fw, h: fh, full: true };
}
function syncCamFrame() {
const box = document.getElementById('camFrame');
if (!box) return;
if (!CAM_FRAME.src) { box.classList.remove('show'); return; }
const r = camVisibleRect();
if (!r || r.w < 8 || r.h < 8) { box.classList.remove('show'); return; }
if (r.full) {
const ins2 = CAM_FRAME.inset;
box.style.left = r.x + 'px'; box.style.top = r.y + 'px';
box.style.width = r.w + 'px'; box.style.height = r.h + 'px';
box.classList.add('show');
const camEl = document.getElementById('cam');
if (camEl) {
camEl.style.right = 'auto';
camEl.style.bottom = 'auto';
camEl.style.left = (r.x + ins2.x * r.w) + 'px';
camEl.style.top = (r.y + ins2.y * r.h) + 'px';
camEl.style.width = (ins2.w * r.w) + 'px';
camEl.style.height = (ins2.h * r.h) + 'px';
camEl.style.objectFit = 'contain';
}
return;
}
const ins = CAM_FRAME.inset;
const iw = ins.w > 0 ? ins.w : 1, ih = ins.h > 0 ? ins.h : 1;
const fw = r.w / iw, fh = r.h / ih;
box.style.left = (r.x - ins.x * fw) + 'px';
box.style.top = (r.y - ins.y * fh) + 'px';
box.style.width = fw + 'px';
box.style.height = fh + 'px';
box.classList.add('show');
}
/* أداة تركيب: بتحدد صورة البرواز و نِسَب فتحته (للاستخدام وقت التركيب و الاختبار) */
(function initCamFrame() {
const box = document.getElementById('camFrame');
if (!box || !CAM_FRAME.src) return;
box.style.backgroundImage = 'url("' + CAM_FRAME.src + '")';
const st = document.getElementById('stage');
if (st) st.classList.add('has-frame');
setTimeout(syncCamFrame, 0);
})();
window.__setCamFrame = function (src, inset) {
const box = document.getElementById('camFrame');
if (src !== undefined) {
CAM_FRAME.src = src || '';
if (box) box.style.backgroundImage = src ? 'url("' + src + '")' : 'none';
}
if (inset) CAM_FRAME.inset = inset;
syncCamFrame();
return { src: CAM_FRAME.src, inset: CAM_FRAME.inset };
};
window.__camFrameState = function () {
const box = document.getElementById('camFrame');
const r = box ? box.getBoundingClientRect() : null;
const cam = camVisibleRect();
return { src: CAM_FRAME.src, shown: !!(box && box.classList.contains('show')), frame: r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null, cam: cam ? [Math.round(cam.x), Math.round(cam.y), Math.round(cam.w), Math.round(cam.h)] : null, inset: CAM_FRAME.inset };
};
function compStart() {
ensureComp();
if (!COMP.cv || COMP.raf) return;
const loop = () => { compDraw(); COMP.raf = requestAnimationFrame(loop); };
COMP.raf = requestAnimationFrame(loop);
}
function compStop() {
if (COMP.raf) cancelAnimationFrame(COMP.raf);
COMP.raf = 0;
const box = document.getElementById('pipBox');
if (box) box.classList.remove('show');
}
function setSwap(on) {
S.pipSwap = !!on;
COMP.target = on ? 1 : 0;
/* أنيميشن واحد بالوقت (مش لكل فريم) عشان يبقى ناعم و ميتعلقش */
COMP.animFrom = COMP.t;
COMP.animTo = COMP.target;
COMP.animStart = performance.now();
if (swapHalvesReady() && S.screenStream) COMP.swapAt = COMP.animStart;
if (!S.screenStream) { COMP.animStart = 0; COMP.t = COMP.target; }
window.__swapDbg = { on: S.pipSwap, at: COMP.swapAt, l: !!COMP.swapLeft, r: !!COMP.swapRight, stream: !!S.screenStream };
window.__swapState = () => ({ t: COMP.t, target: COMP.target, animStart: COMP.animStart, ms: SWAP_MS, boxShown: !!(document.getElementById('pipBox') || {}).classList && document.getElementById('pipBox').classList.contains('show') });
const lbl = document.getElementById('swapLbl');
if (lbl) lbl.textContent = on ? 'شاشة كبيرة' : 'كاميرا كبيرة';
localStorage.setItem('pip_swap', on ? '1' : '0');
syncZoomBtn();
}
/* زرار تكبير الكاميرا: بيبدّل بين كاميرا كبيرة و كاميرا صغيرة */
function syncZoomBtn() {
const zb = document.getElementById('camZoomBtn');
if (!zb) return;
zb.classList.toggle('on', !!S.pipSwap);
zb.setAttribute('aria-pressed', S.pipSwap ? 'true' : 'false');
zb.title = S.pipSwap ? 'رجّع الكاميرا صغيرة' : 'كبّر الكاميرا';
const l = zb.querySelector('.zlabel');
if (l) l.textContent = S.pipSwap ? 'كاميرا صغيرة' : 'تكبير الكاميرا';
}
/* ---------- التسجيل ---------- */
function pickMime(kind) {
const mp4 = S.format === 'mp4';
const list = kind === 'video'
? (mp4 ? ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
: ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'])
: (mp4 ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
: ['audio/webm;codecs=opus', 'audio/webm']);
for (const m of list) {
if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
}
return '';
}
async function startRecording() {
if (S.recording) return;
/* الفولدر بيتحدد من الإعدادات مرة واحدة، مش كل مرة نسجل */
if (!S.camStream && !S.micStream) await openDevices();
const needCam = S.mode !== 'audio' && S.mode !== 'screen';
const needMic = S.mode !== 'video';
if ((needCam && !S.camStream) || (needMic && !S.micStream)) { try { await openDevices(); } catch (e) {} }
if (needCam && !S.camStream) return toast('مفيش كاميرا. اختار كاميرا من القائمة.');
if (needMic && !S.micStream) return toast('مفيش مايك. اختار مايك من القائمة.');
if (S.mode === 'screen' && !S.screenStream) { const ok = await pickScreen(); if (!ok) return; }
if (S.format === 'mp4' && !(window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/mp4;codecs=avc1'))) toast('المتصفح ده مش بيدعم تسجيل MP4، فهسجل WebM. تقدر تغيّر من الإعدادات.', 7000);
S.chunks = { video: [], audio: [] };
S.recorders = [];
S.livePixels = [];
stopPlayback();
const jobs = [];
if (S.mode === 'screen') {
if (!S.screenStream || !S.screenStream.getVideoTracks().length) { toast('اختار الشاشة الأول (دوس تسجيل).'); return; }
const combined = new MediaStream();
ensureComp();
compStart();
if (COMP.cv && COMP.cv.captureStream) COMP.cv.captureStream(30).getVideoTracks().forEach(t => combined.addTrack(t));
else S.screenStream.getVideoTracks().forEach(t => combined.addTrack(t));
try {
const ac = S.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
S.audioCtx = ac;
if (ac.state === 'suspended') ac.resume();
const dest = ac.createMediaStreamDestination();
if (S.micStream && S.screenMic) ac.createMediaStreamSource(S.micStream).connect(dest);
if (S.screenStream.getAudioTracks().length) ac.createMediaStreamSource(S.screenStream).connect(dest);
dest.stream.getAudioTracks().forEach(t => combined.addTrack(t));
S.screenMix = dest;
} catch (e) {}
jobs.push(['video', combined]);
} else if (needCam && S.camStream) {
const combined = new MediaStream();
S.camStream.getVideoTracks().forEach(t => combined.addTrack(t));
if (S.micStream) S.micStream.getAudioTracks().forEach(t => combined.addTrack(t));
jobs.push(['video', combined]);
}
if (S.micStream) jobs.push(['audio', S.micStream]);
for (const [kind, stream] of jobs) {
const mime = pickMime(kind);
if (!mime) { toast('المتصفح مش بيدعم نوع التسجيل ده. جرّب Chrome.'); return; }
let rec;
const opts = { mimeType: mime };
if (kind === 'video') { opts.videoBitsPerSecond = (S.bitrate === 'normal' ? 3500000 : 6000000); if (stream.getAudioTracks().length) opts.audioBitsPerSecond = 192000; }
else opts.audioBitsPerSecond = 192000;
try { rec = new MediaRecorder(stream, opts); }
catch (e) { toast('مش قادر أبدأ التسجيل: ' + e.message); return; }
rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) S.chunks[kind].push(ev.data); };
S.recorders.push({ kind, rec, mime });
}
S.recording = true;
syncBackBtn();
S.startedAt = performance.now();
el.stage.classList.add('live');
el.stage.classList.toggle('audio-mode', S.mode === 'audio');
if (S.mode === 'audio') el.idle.style.display = 'none';
el.recBtn.classList.add('stop');
el.stopBtn.disabled = false;
/* أزرار المصادر بتفضل شغالة عشان تطلع رسالة واضحة لو المستخدم حاول يبدّل و هو بيسجل */
el.playhead.style.display = 'none';
clearTimelineCanvas();
S.recorders.forEach(r => r.rec.start(1000));
S.timerId = setInterval(tickTimer, 200);
S.paused = false; S.pausedTotal = 0; S.pauseAt = 0;
if (el.pauseBtn) { el.pauseBtn.disabled = false; el.pauseBtn.classList.remove('on'); el.pauseBtn.title = 'إيقاف مؤقت'; }
el.stage.classList.remove('paused');
lockWake();
recovStart();
if (el.chip) { el.chip.dataset.base = el.chip.textContent; }
S.statsTimer = setInterval(tickStats, 1000);
tickTimer();
}
/* ---------- إيقاف مؤقت / استكمال ---------- */
function togglePause() {
if (!S.recording) return;
if (!S.paused) {
S.paused = true;
S.pauseAt = performance.now();
S.recorders.forEach(r => { try { if (r.rec.state === 'recording') r.rec.pause(); } catch (e) {} });
if (el.pauseBtn) { el.pauseBtn.classList.add('on'); el.pauseBtn.title = 'كمّل التسجيل'; }
el.stage.classList.add('paused');
document.title = '\u23F8 موقوف \u00B7 ' + BASE_TITLE;
toast('التسجيل واقف مؤقتًا. دوس على الزرار التاني عشان تكمّل.', 4000);
} else {
S.paused = false;
const d = performance.now() - S.pauseAt;
S.startedAt += d; S.pausedTotal += d;
S.recorders.forEach(r => { try { if (r.rec.state === 'paused') r.rec.resume(); } catch (e) {} });
if (el.pauseBtn) { el.pauseBtn.classList.remove('on'); el.pauseBtn.title = 'إيقاف مؤقت'; }
el.stage.classList.remove('paused');
toast('كمّل التسجيل.', 2500);
}
}
/* ---------- منع انطفاء الشاشة ---------- */
let wakeLock = null;
async function lockWake() {
try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {}
}
function unlockWake() { try { if (wakeLock) { wakeLock.release(); wakeLock = null; } } catch (e) {} }
/* ---------- استرجاع تسجيل ما اتحفظش ---------- */
let recovTimer = null, PENDING_RECOVERY = null;
const BASE_TITLE = document.title || 'استوديو نعنع';
function recovSave() {
if (!db || !S.recording) return;
try {
const vm = S.recorders.find(r => r.kind === 'video');
const am = S.recorders.find(r => r.kind === 'audio');
const data = { mode: S.mode, ts: Date.now(), startedAt: S.startedAt, elapsed: ((S.paused ? S.pauseAt : performance.now()) - S.startedAt) / 1000, video: S.chunks.video.slice(0), audio: S.chunks.audio.slice(0), vmime: vm ? vm.mime : '', amime: am ? am.mime : '' };
const tx = db.transaction('meta', 'readwrite');
tx.objectStore('meta').put(data, 'recovery');
} catch (e) {}
}
function recovStart() { recovClear(); recovTimer = setInterval(recovSave, 4000); setTimeout(recovSave, 1200); }
function recovClear() {
if (!db) return;
try { const tx = db.transaction('meta', 'readwrite'); tx.objectStore('meta').delete('recovery'); } catch (e) {}
}
function idbGetMeta(key) {
return new Promise(res => {
if (!db) return res(null);
try {
const tx = db.transaction('meta', 'readonly');
const rq = tx.objectStore('meta').get(key);
rq.onsuccess = () => res(rq.result || null);
rq.onerror = () => res(null);
} catch (e) { res(null); }
});
}
async function checkRecovery() {
const rec = await idbGetMeta('recovery');
if (!rec || (!(rec.video && rec.video.length) && !(rec.audio && rec.audio.length))) return;
if (S.recording) return;
PENDING_RECOVERY = rec;
const size = (rec.video || []).reduce((a, b) => a + b.size, 0) + (rec.audio || []).reduce((a, b) => a + b.size, 0);
const when = new Date(rec.ts || Date.now()).toLocaleString('ar-EG');
if (el.recovInfo) el.recovInfo.textContent = 'تسجيل ' + fmt(rec.elapsed || 0) + ' · ' + (size >= 1048576 ? (size / 1048576).toFixed(1) + ' ميجا' : Math.max(1, Math.round(size / 1024)) + ' كيلو') + ' · ' + when;
try { el.recovDlg.showModal(); } catch (e) { toast('في تسجيل قديم ما اتحفظش. اضغط على "رجّعه" في النافذة.', 9000); }
}
async function restoreRecovery(rec) {
const vBlob = rec.video && rec.video.length ? new Blob(rec.video, { type: rec.vmime || 'video/webm' }) : null;
const aBlob = rec.audio && rec.audio.length ? new Blob(rec.audio, { type: rec.amime || 'audio/webm' }) : null;
if (!vBlob && !aBlob) return toast('التسجيل القديم فاضي.');
const take = { id: 't' + Date.now().toString(36), name: stampName(new Date(rec.ts || Date.now())), mode: rec.mode || 'both', duration: rec.elapsed || 0, createdAt: rec.ts || Date.now(), size: (vBlob ? vBlob.size : 0) + (aBlob ? aBlob.size : 0), videoBlob: vBlob, audioBlob: aBlob, recovered: true };
try { take.peaks = aBlob ? await peaksFromBlob(aBlob) : []; } catch (e) { take.peaks = []; }
S.takes.unshift(take);
await persist(take);
renderTakes();
selectTake(take.id);
recovClear();
updateUsage();
toast('رجّعت التسجيل اللي ما اتحفظش.', 7000);
}
/* ---------- المساحة المستخدمة ---------- */
async function updateUsage() {
if (!navigator.storage || !navigator.storage.estimate || !el.usageTxt) return;
try {
const e = await navigator.storage.estimate();
const u = e.usage || 0, q = e.quota || 0;
const mb = x => (x / 1048576).toFixed(1);
el.usageTxt.textContent = 'المساحة: ' + mb(u) + ' ميجا' + (q ? ' من ' + Math.round(q / 1048576) + ' ميجا' : '');
if (q && u / q > 0.85) toast('المساحة على الجهاز قربت تخلص (' + Math.round(u / q * 100) + '%). امسح تسجيلات قديمة.', 9000);
} catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.recording && !S.paused) lockWake(); });
try { if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => { if (!S.recording) { openDevices().catch(() => {}); } }); } catch (e) {}
window.addEventListener('beforeunload', (ev) => { if (S.recording) { ev.preventDefault(); ev.returnValue = 'فيه تسجيل شغال. لو قفلت أو عملت ريفريش هتخسره.'; return ev.returnValue; } });
/* ---------- لقطة شاشة من المعاينة ---------- */
function takeShot() {
if (S.recording) return toast('مش هينفع أاخد لقطة و أنا بسجل. وقّف التسجيل الأول.', 4000);
let src = null, w = 0, h = 0;
try {
if (S.screenStream && COMP.cv && COMP.cv.width) { src = COMP.cv; w = COMP.cv.width; h = COMP.cv.height; }
else { const v = document.getElementById('cam'); if (v && v.videoWidth) { src = v; w = v.videoWidth; h = v.videoHeight; } }
} catch (e) {}
if (!src) return toast('مفيش صورة أاخدها دلوقتي. شغّل الكاميرا أو الشاشة الأول.', 5000);
const cv = document.createElement('canvas');
cv.width = w; cv.height = h;
try { cv.getContext('2d').drawImage(src, 0, 0, w, h); } catch (e) { return toast('مش قادر أاخد اللقطة.'); }
cv.toBlob(async (blob) => {
if (!blob) return toast('مش قادر أاخد اللقطة.');
const im = { id: 'i' + Date.now().toString(36), kind: 'image', name: 'لقطة-' + stampName(new Date()), blob, mime: 'image/png', size: blob.size, createdAt: Date.now(), folderId: openFolderId || null };
S.images.push(im);
await persist(im);
saveImageToDisk(im).catch(() => {});
updateUsage();
try { renderFolderPage(); renderFolders(); } catch (e) {}
toast('اللقطة اتحفظت في الملفات (' + Math.round(blob.size / 1024) + ' كيلو).', 5000);
}, 'image/png');
}
async function tryDevices(attempts, first) {
for (let i = 0; i < attempts; i++) {
try {
const probe = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
probe.getTracks().forEach(t => t.stop());
await openDevices();
if (!first || i > 0) toast('الأجهزة جاهزة.', 2500);
return true;
} catch (e) {
setStatus('محتاج إذن الكاميرا و المايك', 'bad');
if (i === 0 && first) { toast(explain(e), 6000); try { await listDevices(); } catch (_) {} }
if (i < attempts - 1) await new Promise(r => setTimeout(r, 2000));
}
}
return false;
}
async function retryDevicesNow() {
toast('بحاول أفتح الأجهزة…', 3000);
const ok = await tryDevices(1, false);
if (!ok) toast('لسه مش قادر أفتح الأجهزة. اتأكد من إذن الكاميرا و المايك من أيقونة القفل جنب العنوان.', 8000);
}
async function buildThumbs(t) {
if (!t || !t.videoBlob || t.thumbs) return;
t.thumbs = [];
let v = null, url = '';
try {
v = document.createElement('video');
v.muted = true;
url = URL.createObjectURL(t.videoBlob);
v.src = url;
await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 2500); });
const c = document.createElement('canvas');
c.width = 160; c.height = 90;
const x = c.getContext('2d');
const d = Math.max(0.2, t.duration || 1);
for (let i = 0; i < 4; i++) {
const at = Math.min(d * (i + 0.5) / 4, Math.max(0.05, d - 0.08));
await new Promise(r => { v.onseeked = r; try { v.currentTime = at; } catch (e) { r(); } setTimeout(r, 700); });
try { x.drawImage(v, 0, 0, 160, 90); t.thumbs.push(c.toDataURL('image/jpeg', 0.62)); } catch (e) { t.thumbs.push(''); }
}
} catch (e) { t.thumbs = []; }
finally { try { if (url) URL.revokeObjectURL(url); } catch (e) {} }
}
function paintVideoRow(t) {
const row = document.getElementById('thumbs');
if (!row) return;
const blocks = [...row.querySelectorAll('.tb')];
if (!blocks.length) return;
const span = (S.view && S.view.span) ? S.view.span : 10;
const dur = t ? (t.duration || 0) : 0;
const filled = dur ? Math.max(1, Math.min(blocks.length, Math.round(dur / span * blocks.length))) : 0;
const th = (t && t.thumbs) || [];
blocks.forEach((b, i) => {
const on = i < filled;
b.classList.toggle('on', on);
if (on && th.length) {
const fi = Math.min(th.length - 1, Math.floor(i / Math.max(1, filled) * th.length));
const src = th[fi];
b.style.backgroundImage = src ? 'url("' + src + '")' : '';
b.style.backgroundSize = 'cover';
b.style.backgroundPosition = 'center';
} else { b.style.backgroundImage = ''; }
});
row.title = t ? (t.videoBlob ? 'فيديو ' + fmt(dur) : 'التيك ده صوت بس، مفيش صف فيديو') : '';
const ph = document.getElementById('vph');
if (ph) { if (!t || !t.videoBlob) { ph.style.display = 'none'; } }
}
async function micTest() {
if (S.recording) return toast('مش هينفع تختبر المايك و انت بتسجل.', 4000);
if (!S.micStream) { try { await openDevices(); } catch (e) {} }
if (!S.micStream) return toast('مفيش مايك. اختار مايك من القائمة الأول.', 5000);
try {
const rec = new MediaRecorder(S.micStream, { mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm' });
const chunks = [];
rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
toast('اتكلم دلوقتي… ٤ ثواني و هسمّعك.', 4200);
rec.start(300);
setTimeout(() => { try { rec.stop(); } catch (e) {} }, 4000);
rec.onstop = async () => {
const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
const url = URL.createObjectURL(blob);
const a = new Audio(url);
a.volume = 1;
a.play().then(() => toast('بسمّعك التسجيل ده. لو مش سامع صوت، المايك مش واصل.', 6000)).catch(() => toast('اتسجل بس المتصفح منع التشغيل. اتأكد من المايك.', 6000));
const pk = await peaksFromBlob(blob);
const max = pk && pk.peaks ? Math.max.apply(null, pk.peaks.slice(0, 2000)) : 0;
if (max < 0.01) toast('الصوت اللي اتسجل ساكت خالص. اتأكد إن المايك مش مكتوم و إن WO Mic متوصل.', 9000);
setTimeout(() => URL.revokeObjectURL(url), 12000);
};
} catch (e) { toast('مش قادر أختبر المايك: ' + e.message, 6000); }
}
function tickStats() {
if (!S.recording) return;
try {
const t = ((S.paused ? S.pauseAt : performance.now()) - S.startedAt) / 1000;
const bytes = S.chunks.video.reduce((a, b) => a + b.size, 0) + S.chunks.audio.reduce((a, b) => a + b.size, 0);
const base = el.chip && el.chip.dataset.base ? el.chip.dataset.base : (el.chip ? el.chip.textContent : '');
if (el.chip) { if (!el.chip.dataset.base) el.chip.dataset.base = base; el.chip.textContent = base + ' · ' + fmt(t) + ' · ' + (bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' ميجا' : Math.max(0, Math.round(bytes / 1024)) + ' كيلو'); }
} catch (e) {}
}
function renderVideoRow(t) {
paintVideoRow(t);
if (t && t.videoBlob && !t.thumbs) { buildThumbs(t).then(() => { if (S.selectedId === t.id) paintVideoRow(t); }); }
}
function forceFinish() {
try {
const elapsed = ((S.paused ? S.pauseAt : performance.now()) - (S.startedAt || performance.now())) / 1000;
S.recording = false;
S.paused = false;
clearInterval(S.timerId);
if (recovTimer) { clearInterval(recovTimer); recovTimer = null; }
el.stage.classList.remove('live');
el.recBtn.classList.remove('stop');
el.stopBtn.disabled = true;
S.recorders.forEach(r => { try { if (r.rec && r.rec.state !== 'inactive') r.rec.stop(); } catch (e) {} });
setTimeout(() => { finalizeTake(elapsed); }, 600);
} catch (e) {}
}
function tickTimer() {
if (S.paused) return;
const t = (performance.now() - S.startedAt) / 1000;
el.recTime.textContent = fmt(t);
el.tcode.innerHTML = '<b>' + fmt(t) + '</b> / ' + fmt(t);
document.title = '\u25CF REC ' + fmt(t) + ' \u00B7 ' + BASE_TITLE;
}
async function finalizeTake(elapsed) {
if (S.finalizing) return;
S.finalizing = true;
try {
if (S.mode === 'screen') { try { stopScreen(); } catch (e) {} }
const videoBlob = S.chunks.video.length ? new Blob(S.chunks.video, { type: (S.recorders.find(r => r.kind === 'video') || {}).mime || 'video/webm' }) : null;
const audioBlob = S.chunks.audio.length ? new Blob(S.chunks.audio, { type: (S.recorders.find(r => r.kind === 'audio') || {}).mime || 'audio/webm' }) : null;
if (!videoBlob && !audioBlob) { toast('التسجيل طلع فاضي. جرّب تاني.'); return; }
const take = {
id: 't' + Date.now().toString(36),
name: stampName(new Date()),
mode: S.mode,
duration: elapsed || 0,
createdAt: Date.now(),
size: (videoBlob ? videoBlob.size : 0) + (audioBlob ? audioBlob.size : 0),
videoBlob, audioBlob,
};
try { take.peaks = audioBlob ? await peaksFromBlob(audioBlob) : []; } catch (e) { take.peaks = []; }
S.takes.unshift(take);
await persist(take);
renderTakes();
selectTake(take.id);
saveTakeToDisk(take).catch(() => {});
updateUsage();
const pk = take.peaks && take.peaks.peaks ? Math.max.apply(null, take.peaks.peaks.slice(0, 4000)) : 0;
if (take.audioBlob && pk < 0.01) { take.silent = true; toast('التيك اتسجل بس الصوت ساكت. اتأكد من المايك قبل اللي بعده.', 8000); }
else toast('خلصت. سمّي التيك أو سيب الاسم اللي جاله.');
setTimeout(() => startRename(take.id), 300);
} finally { S.finalizing = false; }
}
function stopRecording() {
if (!S.recording) return;
S.recording = false;
syncBackBtn();
clearInterval(S.timerId);
const elapsed = ((S.paused ? S.pauseAt : performance.now()) - S.startedAt) / 1000;
if (recovTimer) { clearInterval(recovTimer); recovTimer = null; }
if (S.statsTimer) { clearInterval(S.statsTimer); S.statsTimer = null; }
if (el.chip && el.chip.dataset.base) { el.chip.textContent = el.chip.dataset.base; delete el.chip.dataset.base; }
recovClear();
document.title = BASE_TITLE;
unlockWake();
S.paused = false;
el.stage.classList.remove('paused');
if (el.pauseBtn) { el.pauseBtn.disabled = true; el.pauseBtn.classList.remove('on'); }
el.stage.classList.remove('live');
el.recBtn.classList.remove('stop');
el.stopBtn.disabled = true;
el.modeBtns.forEach(b => b.disabled = false);
const waits = S.recorders.map(({ rec, kind, mime }) => new Promise(res => {
if (rec.state === 'inactive') return res();
rec.onstop = () => res();
try { rec.stop(); } catch (e) { res(); }
setTimeout(res, 2500);
}));
Promise.all(waits).then(() => finalizeTake(elapsed));
}
async function peaksFromBlob(blob) {
try {
const ctx = S.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
S.audioCtx = ctx;
const ab = await blob.arrayBuffer();
const audio = await ctx.decodeAudioData(ab);
const ch = audio.getChannelData(0);
const per = Math.max(1, Math.floor(ch.length / 4000));
const out = [];
for (let i = 0; i < ch.length; i += per) {
let p = 0;
for (let j = i; j < i + per && j < ch.length; j++) { const v = Math.abs(ch[j]); if (v > p) p = v; }
out.push(p);
}
return { peaks: out, sampleRate: audio.sampleRate, length: ch.length };
} catch (e) { return null; }
}
/* ---------- الخط الزمني ---------- */
function clearTimelineCanvas() {
const cv = el.audCanvas, ctx = cv.getContext('2d');
ctx.clearRect(0, 0, cv.width, cv.height);
}
function drawTakeWave() {
const cv = el.audCanvas, ctx = cv.getContext('2d');
const w = cv.width, h = cv.height, mid = h / 2;
ctx.clearRect(0, 0, w, h);
if (!S.peaks || !S.peaks.peaks || !S.peaks.peaks.length) {
ctx.fillStyle = '#3a4553'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
ctx.fillText('مفيش صوت في التيك ده', w / 2, mid + 4);
return;
}
const { peaks, length, sampleRate } = S.peaks;
const total = length / sampleRate;
const span = Math.min(S.view.span, total || 1);
const start = Math.min(S.view.start, Math.max(0, total - span));
const bars = Math.floor(w / 4);
for (let i = 0; i < bars; i++) {
const t0 = start + (i / bars) * span;
const t1 = start + ((i + 1) / bars) * span;
const a = Math.floor((t0 / total) * peaks.length);
const b = Math.max(a + 1, Math.floor((t1 / total) * peaks.length));
let p = 0;
for (let j = a; j < b && j < peaks.length; j++) if (peaks[j] > p) p = peaks[j];
const hh = Math.max(2, Math.min(h - 6, p * (h - 6) * 1.6));
const x = w - (i + 1) * 4;                 // الاتجاه من اليمين
ctx.fillStyle = '#35e08a';
ctx.fillRect(x, mid - hh / 2, 3, hh);
}
drawRuler(start, span);
layoutTrim();
movePlayhead();
}
function drawRuler(start, span) {
const marks = 8;
let html = '';
for (let i = 0; i <= marks; i++) {
const t = start + (i / marks) * span;
html += '<span dir="ltr">' + fmt(t) + '</span>';
}
el.ruler.innerHTML = html;
}
function movePlayhead() {
const total = S.dur || 1;
const t = S.playing ? currentPlayTime() : S.view.playhead || 0;
const span = Math.min(S.view.span, total);
const start = Math.min(S.view.start, Math.max(0, total - span));
const frac = (t - start) / span;
const vph = document.getElementById('vph');
if (frac < 0 || frac > 1) { el.playhead.style.display = 'none'; if (vph) vph.style.display = 'none'; return; }
el.playhead.style.display = 'block';
el.playhead.style.right = (frac * 100) + '%';
if (vph) { vph.style.display = 'block'; vph.style.right = (frac * 100) + '%'; }
}
/* ---------- التشغيل ---------- */
function currentPlayTime() {
if (!S.playing) return S.view.playhead || 0;
/* سرعة التشغيل */
return S.playFrom + (performance.now() - S.playStart) / 1000;
}
function setPlayIcon(playing) {
el.playBtn.innerHTML = playing
? '<span class="sq"></span>'
: '<span class="tri"></span>';
el.playBtn.classList.toggle('playing', playing);
el.playBtn.title = playing ? 'وقّف التشغيل' : 'شغّل التيك';
}
function togglePlay() {
if (S.recording) return;
if (S.playing) return stopPlayback();
const take = getSelected();
if (!take) return toast('اختار تيك الأول من القائمة.');
const lo = take.trim ? take.trim.a : 0, hi = take.trim ? take.trim.b : take.duration;
let from = S.view.playhead && S.view.playhead > lo + 0.02 && S.view.playhead < hi - 0.05 ? S.view.playhead : lo;
S.playing = true; S.playFrom = from; S.playStart = performance.now(); S.speed = Number(S.speed || 1) || 1;
setPlayIcon(true);
if (take.videoBlob) {
el.video.srcObject = null;
el.video.src = URL.createObjectURL(take.videoBlob);
el.video.muted = false;          // الفيديو بقى جواه صوت المايك
el.video.loop = false;
el.video.currentTime = from;
try { el.video.playbackRate = Number(S.speed || 1) || 1; } catch (e) {}
el.video.play().catch(() => {});
S.videoPlaying = true;
} else if (take.audioBlob) {
const a = new Audio(URL.createObjectURL(take.audioBlob));
try { a.playbackRate = Number(S.speed || 1) || 1; } catch (e) {}
a.currentTime = from;
S.audioEl = a;
a.play().catch(() => {});
}
S.playRAF = requestAnimationFrame(playLoop);
}
function playLoop() {
if (!S.playing) return;
const take = getSelected();
const t = currentPlayTime();
el.tcode.innerHTML = '<b>' + fmt(t) + '</b> / ' + fmt(take ? take.duration : 0);
if (take && t >= (take.trim ? take.trim.b : take.duration)) { stopPlayback(); return; }
movePlayhead();
S.playRAF = requestAnimationFrame(playLoop);
}
function stopPlayback() {
S.playing = false;
if (S.playRAF) cancelAnimationFrame(S.playRAF), S.playRAF = 0;
if (S.audioEl) { S.audioEl.pause(); S.audioEl = null; }
setPlayIcon(false);
if (S.videoPlaying) {
try { el.video.pause(); } catch (e) {}
el.video.removeAttribute('src');
el.video.srcObject = S.camStream;
S.videoPlaying = false;
if (S.camStream) el.video.play().catch(() => {});
}
const take = getSelected();
el.tcode.innerHTML = '<b>' + fmt(S.view.playhead || 0) + '</b> / ' + fmt(take ? take.duration : 0);
}
/* ---------- التيكات ---------- */
function getSelected() { return S.takes.find(t => t.id === S.selectedId) || null; }
function syncBackBtn() {
const on = !!S.selectedId && !S.recording;
if (el.backBtn) el.backBtn.classList.toggle('show', on);
if (el.backBtn2) el.backBtn2.classList.toggle('show', on);
}
async function backToCamera() {
if (S.recording) { toast('اقفل التسجيل الأول.'); return; }
if (S.screenStream) stopScreen();
stopPlayback();
S.selectedId = null;
S.peaks = null;
S.dur = 0;
S.view = { start: 0, span: 10, playhead: 0 };
clearTimelineCanvas();
if (el.ruler) el.ruler.innerHTML = '';
const camLive = !!(S.camStream && S.camStream.getVideoTracks().some(t => t.readyState === 'live'));
const micLive = !!(S.micStream && S.micStream.getAudioTracks().some(t => t.readyState === 'live'));
if (!camLive || !micLive) { await openDevices(); }
try { el.video.pause(); } catch (e) {}
el.video.removeAttribute('src');
el.video.srcObject = S.camStream || null;
el.video.muted = true;
if (S.camStream) el.video.play().catch(() => {});
S.videoPlaying = false;
el.stage.classList.toggle('audio-mode', S.mode === 'audio');
if (el.idle) el.idle.style.display = S.mode === 'audio' ? 'none' : (S.camStream ? 'none' : '');
el.tcode.innerHTML = '<b>0:00</b> / 0:00';
renderTakes();
renderVideoRow(null);
syncBackBtn();
requestAnimationFrame(refitCanvas);
toast('رجعت للكاميرا.');
}
function selectTake(id) {
stopPlayback();
S.selectedId = id;
const take = getSelected();
S.view = { start: 0, span: 10, playhead: 0 };
S.peaks = take ? take.peaks : null;
S.dur = take ? take.duration : 0;
if (take && !take.trim) take.trim = { a: 0, b: take.duration };
if (take && take.duration) S.view.span = Math.min(10, Math.max(4, take.duration));
if (take && take.videoBlob && !S.recording) {
el.video.srcObject = null;
el.video.src = URL.createObjectURL(take.videoBlob);
el.video.muted = true;
el.video.pause();
S.videoPlaying = false;
} else if (S.camStream) {
el.video.srcObject = S.camStream;
}
el.stage.classList.toggle('audio-mode', take ? take.mode === 'audio' : S.mode === 'audio');
renderTakes();
renderVideoRow(take);
requestAnimationFrame(() => { sizeCanvas(); drawTakeWave(); });
el.tcode.innerHTML = '<b>0:00</b> / ' + fmt(S.dur);
syncBackBtn();
}
let rendering = false;
function renderTakes() {
if (rendering) return;
rendering = true;
try { renderTakesInner(); } finally { rendering = false; }
}
function renderTakesInner() {
el.takesCount.textContent = S.takes.length ? String(S.takes.length) : '';
if (!S.takes.length) {
el.takesList.innerHTML = '<div class="empty">لسه مفيش تسجيلات.<br>دوس الزرار الأحمر و ابدأ.</div>';
return;
}
const q = (S.q || '').trim().toLowerCase();
/* العداد بيتحسب بعد الفلترة تحت */
let list = S.takes.filter(t => {
if (q && !(String(t.name || '').toLowerCase().includes(q))) return false;
if (S.fType && S.fType !== 'all' && t.mode !== S.fType) return false;
return true;
});
const srt = S.fSort || 'new';
list = list.slice().sort((a, b) => srt === 'old' ? (a.createdAt || 0) - (b.createdAt || 0) : srt === 'name' ? String(a.name).localeCompare(String(b.name), 'ar') : srt === 'size' ? (b.size || 0) - (a.size || 0) : srt === 'dur' ? (b.duration || 0) - (a.duration || 0) : (b.createdAt || 0) - (a.createdAt || 0));
el.takesCount.textContent = String(list.length);
if (!list.length) {
el.takesList.innerHTML = '<div class="empty">مفيش تسجيل مطابق للبحث.<br>جرّب كلمة تانية أو «الكل».</div>';
return;
}
el.takesList.innerHTML = list.map(t => {
const sel = t.id === S.selectedId ? ' sel' : '';
const hasA = !!(t.audioBlob || (t.videoBlob && t.videoBlob.size > 0 && !t.silent && t.mode !== 'video'));
const kind = t.mode === 'screen' ? 'شاشة' : t.mode === 'audio' ? 'صوت' : (t.audioBlob ? (t.mode === 'both' ? 'فيديو + صوت (مسارين)' : 'فيديو + صوت') : 'فيديو');
return `<div class="take${sel}" data-id="${t.id}">
<div class="thumb">${t.mode === 'audio'
? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>'
: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="13" height="12" rx="2"/><path d="M15 11l7-4v10l-7-4"/></svg>'}</div>
<div class="tinfo"><b class="nm" data-ren="${t.id}">${t.name}</b><span>${fmt(t.duration)} · ${mb(t.size)} MB · ${kind}${foldNameOf(t) ? ' · 📁 ' + foldNameOf(t) : ''}</span></div>
<div class="tact">
<button class="iconbtn" data-folder="${t.id}" title="حط في فولدر"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></button>
<button class="iconbtn" data-menu="${t.id}" title="حفظ / تنزيل"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg></button>
<button class="iconbtn" data-del="${t.id}" title="امسح"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/></svg></button>
</div>
</div>`;
}).join('');
}
function downloadTake(id) {
const t = S.takes.find(x => x.id === id);
if (!t) return;
const base = t.name.replace(/\s+/g, '-');
const save = (blob, ext) => {
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = base + '.' + ext;
document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
if (t.videoBlob) save(t.videoBlob, t.videoBlob.type.includes('mp4') ? 'mp4' : 'webm');
if (t.audioBlob) setTimeout(() => save(t.audioBlob, t.audioBlob.type.includes('mp4') ? 'm4a' : 'webm'), 400);
if (!t.videoBlob && !t.audioBlob) toast('التيك ده فاضي.');
}
let UNDO_PENDING = null, UNDO_TIMER = 0, DEL_TARGET = null;
function askDelete(id) {
const t = S.takes.find(x => x.id === id);
if (!t) return;
DEL_TARGET = id;
if (el.delName) el.delName.textContent = '«' + t.name + '» · ' + fmt(t.duration || 0);
if (el.delDlg && el.delDlg.showModal) { try { el.delDlg.showModal(); return; } catch (e) {} }
if (confirm('امسح التسجيل «' + t.name + '»؟')) deleteTake(id);
}
function showUndo(take, index) {
UNDO_PENDING = { take, index };
if (!el.toastUndo) return;
el.toastUndo.hidden = false;
clearTimeout(UNDO_TIMER);
UNDO_TIMER = setTimeout(() => { UNDO_PENDING = null; el.toastUndo.hidden = true; }, 12000);
}
async function undoDelete() {
if (!UNDO_PENDING) return;
const { take, index } = UNDO_PENDING;
UNDO_PENDING = null;
if (el.toastUndo) el.toastUndo.hidden = true;
S.takes.splice(Math.min(index, S.takes.length), 0, take);
await persist(take);
renderTakes();
updateUsage();
toast('رجّعت التسجيل.', 4000);
}
async function deleteTake(id) {
const i = S.takes.findIndex(t => t.id === id);
if (i < 0) return;
const removed = S.takes[i];
S.takes.splice(i, 1);
if (S.selectedId === id) {
S.selectedId = null; S.peaks = null; S.dur = 0;
S.view = { start: 0, span: 10, playhead: 0 };
clearTimelineCanvas();
if (el.ruler) el.ruler.innerHTML = '';
if (el.tcode) el.tcode.innerHTML = '<b>0:00</b> / 0:00';
renderVideoRow(null);
syncBackBtn();
}
renderTakes();
try { await idbDelete(id); } catch (e) {}
showUndo(removed, i);
toast('اتمسح «' + removed.name + '».', 12000);
}
/* ---------- التخزين على الجهاز ---------- */
let db = null;
function openDB() {
return new Promise((res) => {
try {
const rq = indexedDB.open('studio-db', 3);
rq.onupgradeneeded = () => {
const d = rq.result;
if (!d.objectStoreNames.contains('takes')) d.createObjectStore('takes', { keyPath: 'id' });
if (!d.objectStoreNames.contains('folders')) d.createObjectStore('folders', { keyPath: 'id' });
if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
};
rq.onsuccess = () => { db = rq.result; res(db); };
rq.onerror = () => res(null);
} catch (e) { res(null); }
});
}
function persist(take) {
return new Promise((res) => {
if (!db) return res();
try {
const tx = db.transaction('takes', 'readwrite');
tx.objectStore('takes').put(take);
tx.oncomplete = () => res();
tx.onerror = () => res();
} catch (e) { res(); }
});
}
function idbDelete(id) {
return new Promise((res) => {
if (!db) return res();
const tx = db.transaction('takes', 'readwrite');
tx.objectStore('takes').delete(id);
tx.oncomplete = () => res(); tx.onerror = () => res();
});
}
function loadTakes() {
return new Promise((res) => {
if (!db) return res([]);
try {
const tx = db.transaction('takes', 'readonly');
const rq = tx.objectStore('takes').getAll();
rq.onsuccess = () => res(rq.result || []);
rq.onerror = () => res([]);
} catch (e) { res([]); }
});
}
/* ---------- ربط الواجهة ---------- */
function bind() {
el.modeBtns.forEach(b => b.addEventListener('click', async () => {
if (S.recording) { toast('مش هينفع تبدّل المصدر و انت بتسجّل. وقّف التسجيل الأول و بعدين بدّل.', 6000); return; }
const prev = S.mode;
S.mode = b.dataset.mode;
if (prev === 'screen' && S.mode !== 'screen') { stopScreen(); }
/* وضع كاميرا/صوت: اقفل مشاركة الشاشة خالص بدل ما تفضل مربع مخفي */
if ((S.mode === 'video' || S.mode === 'audio') && S.screenStream) { stopScreen(); toast('قفلت مشاركة الشاشة.'); }
el.modeBtns.forEach(x => x.classList.toggle('on', x === b));
el.stage.classList.toggle('audio-mode', S.mode === 'audio');
el.stage.classList.toggle('screen-mode', S.mode === 'screen');
applyMode();
await openDevices();
}));
el.recBtn.addEventListener('click', () => S.recording ? stopRecording() : beginRecording());
if (el.pauseBtn) el.pauseBtn.addEventListener('click', togglePause);
if (el.shotBtn) el.shotBtn.addEventListener('click', takeShot);
if (el.retryDev) el.retryDev.addEventListener('click', retryDevicesNow);
if (el.takeSearch) el.takeSearch.addEventListener('input', () => { S.q = el.takeSearch.value; renderTakes(); });
if (el.takeType) el.takeType.addEventListener('change', () => { S.fType = el.takeType.value; renderTakes(); });
if (el.takeSort) el.takeSort.addEventListener('change', () => { S.fSort = el.takeSort.value; renderTakes(); });
if (el.toastUndo) el.toastUndo.addEventListener('click', undoDelete);
if (el.delYes) el.delYes.addEventListener('click', () => { const id = DEL_TARGET; DEL_TARGET = null; try { el.delDlg.close(); } catch (e) {} if (id) deleteTake(id); });
if (el.delNo) el.delNo.addEventListener('click', () => { DEL_TARGET = null; try { el.delDlg.close(); } catch (e) {} });
if (el.nameDlgYes) el.nameDlgYes.addEventListener('click', () => { const v = el.nameDlgInput ? el.nameDlgInput.value : ''; const fn = NAME_DLG_OK; NAME_DLG_OK = null; try { el.nameDlg.close(); } catch (e) {} if (fn) fn(v); });
if (el.nameDlgNo) el.nameDlgNo.addEventListener('click', () => { NAME_DLG_OK = null; try { el.nameDlg.close(); } catch (e) {} });
if (el.nameDlgInput) el.nameDlgInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (el.nameDlgYes) el.nameDlgYes.click(); } });
if (el.gridBtn) el.gridBtn.addEventListener('click', () => {
const on = !el.gridOv.classList.contains('show');
el.gridOv.classList.toggle('show', on);
el.gridBtn.classList.toggle('on', on);
el.gridBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
});
if (el.spdSel) el.spdSel.addEventListener('change', () => {
S.speed = Number(el.spdSel.value) || 1;
try { localStorage.setItem('speed', String(S.speed)); } catch (e) {}
if (S.playing) { const at = currentPlayTime(); stopPlayback(); S.view.playhead = at; togglePlay(); }
});
if (el.nameTpl) {
try { el.nameTpl.value = localStorage.getItem('name_tpl') || ''; } catch (e) {}
el.nameTpl.addEventListener('input', () => { try { localStorage.setItem('name_tpl', el.nameTpl.value); } catch (e) {} });
}
if (el.recovYes) el.recovYes.addEventListener('click', () => { const r = PENDING_RECOVERY; try { el.recovDlg.close(); } catch (e) {} PENDING_RECOVERY = null; if (r) restoreRecovery(r); });
if (el.recovNo) el.recovNo.addEventListener('click', () => { try { el.recovDlg.close(); } catch (e) {} PENDING_RECOVERY = null; recovClear(); toast('مسحت التسجيل القديم.'); });
const zb = document.getElementById('camZoomBtn');
if (zb) zb.addEventListener('click', () => {
if (!S.screenStream) { toast('التكبير بيشتغل لما تكون مشارك الشاشة. اختار الشاشة الأول (زرار اختار الشاشة).', 5200); return; }
setSwap(!S.pipSwap);
});
el.stopBtn.addEventListener('click', () => {
if (!S.recording) {
if ((S.recorders || []).some(r => r && r.rec && r.rec.state !== 'inactive')) { forceFinish(); }
return;
}
stopRecording();
});
el.playBtn.addEventListener('click', togglePlay);
if (el.qualSel) el.qualSel.addEventListener('change', () => { S.quality = el.qualSel.value; localStorage.setItem('quality', S.quality); openDevices(); });
if (el.qualSel) el.qualSel.value = S.quality || 'max';
const fpsSel = document.getElementById('fpsSel');
if (fpsSel) {
fpsSel.value = String(S.fps || 30);
fpsSel.addEventListener('change', () => {
S.fps = Number(fpsSel.value) || 30;
localStorage.setItem('fps', String(S.fps));
toast('سرعة الإطارات: ' + S.fps + ' fps');
openDevices();
});
}
const cornerPick = document.getElementById('cornerPick');
const markCorner = () => {
if (!cornerPick) return;
cornerPick.querySelectorAll('button[data-corner]').forEach(b => b.classList.toggle('on', b.dataset.corner === (S.pipCorner || 'br')));
};
if (cornerPick) {
cornerPick.addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-corner]');
if (!b) return;
S.pipCorner = b.dataset.corner;
COMP.free = null;
localStorage.setItem('pip_corner', S.pipCorner);
markCorner();
toast('مكان الكاميرا اتغير.');
});
markCorner();
}
window.__markCorner = markCorner;
if (el.waySel) {
S.uploadWay = 'github';
el.waySel.value = S.uploadWay;
el.waySel.addEventListener('change', () => { S.uploadWay = el.waySel.value; localStorage.setItem('upload_way', S.uploadWay); ghUI(); });
}
// نقل لوحة الأجهزة جوه الإعدادات
if (el.linkClose && el.linkDlg) el.linkClose.addEventListener('click', () => el.linkDlg.close());
if (el.backBtn) el.backBtn.addEventListener('click', () => backToCamera());
const sb = document.getElementById('swapBtn');
if (sb) sb.addEventListener('click', () => setSwap(!S.pipSwap));
const pb = document.getElementById('pipBox');
if (pb) {
let startX = 0, startY = 0, origL = 0, origT = 0, moved = false;
pb.addEventListener('pointerdown', (ev) => {
if (!S.screenStream) return;
try { pb.setPointerCapture(ev.pointerId); } catch (e) {}
pb.classList.add('dragging');
startX = ev.clientX; startY = ev.clientY;
origL = parseFloat(pb.style.left) || 0; origT = parseFloat(pb.style.top) || 0;
moved = false; COMP.drag = true;
});
pb.addEventListener('pointermove', (ev) => {
if (!COMP.drag) return;
const dx = ev.clientX - startX, dy = ev.clientY - startY;
if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
const stage = document.getElementById('stage');
const r = stage.getBoundingClientRect();
const w = pb.offsetWidth, h = pb.offsetHeight;
const l = Math.max(0, Math.min(r.width - w, origL + dx));
const tp = Math.max(0, Math.min(r.height - h, origT + dy));
pb.style.left = l + 'px'; pb.style.top = tp + 'px';
const sz = compSize(), k = sz.w / r.width;
COMP.free = { x: l * k, y: tp * k };
});
const endDrag = () => {
if (!COMP.drag) return;
COMP.drag = false;
pb.classList.remove('dragging');
const stage = document.getElementById('stage');
const r = stage.getBoundingClientRect();
const sz = compSize();
if (moved && COMP.free) {
const ps2 = pipSize(sz.w, sz.h);
S.pipCorner = nearestCorner(COMP.free.x, COMP.free.y, sz.w, sz.h, ps2.w, ps2.h);
localStorage.setItem('pip_corner', S.pipCorner);
if (window.__markCorner) window.__markCorner();
}
COMP.free = null;
};
pb.addEventListener('pointerup', endDrag);
pb.addEventListener('pointercancel', endDrag);
}
const ss = document.getElementById('screenStart');
if (ss) ss.addEventListener('click', async () => { await pickScreen(); });
if (el.backBtn2) el.backBtn2.addEventListener('click', () => backToCamera());
const devPanel = document.querySelector('.panel.dev');
const devSlot = document.getElementById('devSlot');
if (devPanel && devSlot) { devPanel.classList.remove('panel'); devPanel.classList.add('devmoved'); devSlot.appendChild(devPanel); }
if (el.setBack) el.setBack.addEventListener('click', () => closeSettings());
const dp = document.getElementById('diskPick');
if (dp) dp.addEventListener('click', async () => { await pickDiskRoot(); paintDisk(); });
if (el.setBtn) el.setBtn.addEventListener('click', () => {
if (el.fmtSel) el.fmtSel.value = S.format || 'webm';
if (el.cntSel) el.cntSel.value = String(S.countdown || 0);
if (el.waySel2) el.waySel2.value = S.uploadWay || 'public';
el.setDlg.hidden = false;
});
if (el.cursorChk) {
el.cursorChk.checked = (S.cursor !== 'never');
el.cursorChk.addEventListener('change', () => { S.cursor = el.cursorChk.checked ? 'always' : 'never'; try { localStorage.setItem('cursor_mode', S.cursor); } catch (e) {} });
}
if (el.brSel) {
el.brSel.value = S.bitrate || 'high';
el.brSel.addEventListener('change', () => { S.bitrate = el.brSel.value; try { localStorage.setItem('bitrate', S.bitrate); } catch (e) {} });
}
if (el.micTestBtn) el.micTestBtn.addEventListener('click', micTest);
if (el.cntSel) el.cntSel.addEventListener('change', () => { S.countdown = Number(el.cntSel.value) || 0; try { localStorage.setItem('countdown', String(S.countdown)); } catch (e) {} });
if (el.fmtSel) el.fmtSel.addEventListener('change', () => { S.format = el.fmtSel.value; try { localStorage.setItem('fmt', S.format); } catch (e) {} });
if (el.setSave) el.setSave.addEventListener('click', () => {
S.format = el.fmtSel ? el.fmtSel.value : 'webm';
S.countdown = el.cntSel ? Number(el.cntSel.value) : 0;
S.uploadWay = 'github';
localStorage.setItem('fmt', S.format);
localStorage.setItem('countdown', String(S.countdown));
localStorage.setItem('upload_way', S.uploadWay);
if (el.waySel) el.waySel.value = S.uploadWay;
ghUI();
el.setDlg.hidden = true;
refitCanvas();
toast('الإعدادات اتحفظت.');
});
if (el.waySel2) el.waySel2.addEventListener('change', () => {
if (el.waySel) el.waySel.value = el.waySel2.value;
});
if (el.cutBtn) el.cutBtn.addEventListener('click', () => cutTake());
if (el.zIn) el.zIn.addEventListener('click', () => bumpZoom(1.5));
if (el.zOut) el.zOut.addEventListener('click', () => bumpZoom(1 / 1.5));
el.camSel.addEventListener('change', () => { S.camId = el.camSel.value; openDevices(); });
el.micSel.addEventListener('change', () => { S.micId = el.micSel.value; openDevices(); });
el.zoom.addEventListener('input', () => {
const z = Number(el.zoom.value);           // 1 = كامل المدة، 8 = أقرب
S.view.span = Math.max(1, (S.dur || 10) / z);
S.view.start = Math.max(0, (S.view.playhead || 0) - S.view.span / 2);
drawTakeWave();
});
el.takesList.addEventListener('click', (ev) => {
const ren = ev.target.closest('[data-ren]');
if (ren) { ev.stopPropagation(); return startRename(ren.dataset.ren); }
const mn = ev.target.closest('[data-menu]');
if (mn) { ev.stopPropagation(); return openSaveMenu(mn.dataset.menu, mn); }
const fd = ev.target.closest('[data-folder]');
if (fd) { ev.stopPropagation(); return openTakeFolderPick(fd.dataset.folder); }
const del = ev.target.closest('[data-del]');
if (del) { ev.stopPropagation(); return askDelete(del.dataset.del); }
const row = ev.target.closest('.take');
if (row) selectTake(row.dataset.id);
});
// السحب على الموجة للتنقل
let scrubbing = false;
const scrub = (ev) => {
if (!S.dur) return;
const r = el.aud.getBoundingClientRect();
const frac = 1 - (ev.clientX - r.left) / r.width;   // من اليمين
const span = Math.min(S.view.span, S.dur);
const start = Math.min(S.view.start, Math.max(0, S.dur - span));
S.view.playhead = Math.min(S.dur, Math.max(0, start + frac * span));
if (S.playing) { stopPlayback(); togglePlay(); }
movePlayhead();
el.tcode.innerHTML = '<b>' + fmt(S.view.playhead) + '</b> / ' + fmt(S.dur);
};
el.aud.addEventListener('pointerdown', (ev) => { scrubbing = true; el.aud.setPointerCapture(ev.pointerId); scrub(ev); });
el.aud.addEventListener('pointermove', (ev) => { if (scrubbing) scrub(ev); });
el.aud.addEventListener('pointerup', () => { scrubbing = false; });
el.upload.addEventListener('click', () => startUpload());
el.ghSave.addEventListener('click', saveGh);
if (el.ghOpen) el.ghOpen.addEventListener('click', openGh);
el.ghClose.addEventListener('click', () => el.ghDlg.close());
el.ghTest.addEventListener('click', testGh);
window.addEventListener('pagehide', stopPlayback);
window.addEventListener('beforeunload', stopPlayback);
document.addEventListener('keydown', (ev) => {
if (ev.key === 'Escape') { toggleFull(false); }
if (ev.key === 'Escape' && S.playing) stopPlayback();
if (ev.key === 'Escape' && el.setPage && !el.setPage.hidden) { closeSettings(); return; }
if (ev.key === 'Escape' && S.selectedId && !S.recording && !document.querySelector('dialog[open]')) backToCamera();
if (ev.code === 'Space' && ev.target.tagName !== 'SELECT' && ev.target.tagName !== 'INPUT') {
ev.preventDefault();
S.recording ? stopRecording() : beginRecording();
}
});
}
function refitCanvas() {
sizeCanvas();
if (S.recording) { drawLive(); if (S.mode === 'audio') drawBig(); }
else if (S.selectedId) drawTakeWave();
else if (S.mode === 'audio') drawBig();
}
function closeSettings() {
if (!el.setPage) return;
el.setPage.hidden = true;
refitCanvas();
}
function sizeCanvas() {
[el.audCanvas, el.waveBig].forEach(cv => {
const dpr = window.devicePixelRatio || 1;
const r = cv.getBoundingClientRect();
cv.width = Math.max(1, Math.round(r.width * dpr));
cv.height = Math.max(1, Math.round(r.height * dpr));
});
}
/* ---------- التشغيل ---------- */
async function init() {
bind();
sizeCanvas();
window.addEventListener('resize', refitCanvas);
try {
let roPending = false;
const ro = new ResizeObserver(() => { if (roPending) return; roPending = true; requestAnimationFrame(() => { roPending = false; refitCanvas(); }); });
[el.aud, el.stage].forEach(n => n && ro.observe(n));
} catch (e) {}
S.format = localStorage.getItem('fmt') || 'webm';
S.countdown = Number(localStorage.getItem('countdown') || 0);
S.screenMic = localStorage.getItem('screen_mic') !== '0';
S.pipCorner = localStorage.getItem('pip_corner') || 'br';
S.cursor = localStorage.getItem('cursor_mode') || 'always';
S.bitrate = localStorage.getItem('bitrate') || 'high';
S.quality = localStorage.getItem('quality') || 'max';
S.fps = Number(localStorage.getItem('fps') || 30) || 30;
S.speed = Number(localStorage.getItem('speed') || 1) || 1;
S.q = ''; S.fType = 'all'; S.fSort = 'new';
if (el.spdSel) el.spdSel.value = String(S.speed);
S.pipSwap = localStorage.getItem('pip_swap') === '1';
setTimeout(syncZoomBtn, 0);
COMP.target = S.pipSwap ? 1 : 0; COMP.t = COMP.target;
const sl2 = document.getElementById('swapLbl'); if (sl2) sl2.textContent = S.pipSwap ? 'شاشة كبيرة' : 'كاميرا كبيرة';
const smc = document.getElementById('screenMic');
if (smc) { smc.checked = S.screenMic; smc.addEventListener('change', () => { S.screenMic = smc.checked; localStorage.setItem('screen_mic', smc.checked ? '1' : '0'); }); }
db = await openDB();
const saved = await loadTakes();
S.images = saved.filter(x => x.kind === 'image');
S.takes = saved.filter(x => x.kind !== 'image').sort((a, b) => b.createdAt - a.createdAt);
S.folders = await loadFolders();
renderTakes();
renderFolders();
updateUsage();
checkRecovery();
await listDevices();
// نظهر إذن الأجهزة من غير ما نسجل — بنحاول كذا مرة أول ١٢ ثانية
await tryDevices(6, true);
if (S.takes.length) selectTake(S.takes[0].id);
else { clearTimelineCanvas(); el.ruler.innerHTML = ''; }
el.stopBtn.disabled = true;
applyMode();
ghUI();
initFolders();
await loadDiskRoot();
if (location.search.includes('selftest')) runSelfTest();
}
/* ---------- الرفع على GitHub ---------- */
const GH = {
get token() { return localStorage.getItem('gh_token') || ''; },
set token(v) { localStorage.setItem('gh_token', v); },
get repo() { return localStorage.getItem('gh_repo') || ''; },
set repo(v) { localStorage.setItem('gh_repo', v); },
PART: 35 * 1024 * 1024,
};
const ghState = { busy: false };
function ghReady() { return !!(GH.token && GH.repo && GH.repo.includes('/')); }
function ghUI() {
if (el.upload) el.upload.hidden = true;
if (S.uploadWay !== 'github') {
if (el.srvTxt) { el.srvTxt.textContent = 'موقع رفع عام مؤقت'; el.srvTxt.dir = 'rtl'; }
el.upload.classList.remove('soon');
return;
}
if (ghReady()) {
if (el.srvTxt) { el.srvTxt.textContent = GH.repo; el.srvTxt.dir = 'ltr'; }
if (el.ghOpen) el.ghOpen.textContent = 'إعدادات';
el.upload.classList.remove('soon');
} else {
if (el.srvTxt) { el.srvTxt.textContent = 'مش متوصل'; el.srvTxt.dir = 'rtl'; }
if (el.ghOpen) el.ghOpen.textContent = 'اربطه';
el.upload.classList.add('soon');
}
}
function openGh() {
el.ghToken.value = GH.token;
el.ghRepo.value = GH.repo;
el.ghMsg.textContent = '';
el.ghDlg.showModal();
}
function saveGh() {
const t = el.ghToken.value.trim(), r = el.ghRepo.value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, '');
if (!t || !r.includes('/')) { el.ghMsg.textContent = 'محتاج التوكن و اسم الريبو بالشكل owner/repo'; return; }
GH.token = t; GH.repo = r;
ghUI();
el.ghDlg.close();
toast('اتربط. جرّب ترفع تيك.');
}
async function ghApi(path, opts = {}) {
const r = await fetch('https://api.github.com' + path, {
method: opts.method || 'GET',
headers: {
'Authorization': 'Bearer ' + GH.token,
'Accept': 'application/vnd.github+json',
'X-GitHub-Api-Version': '2022-11-28',
...(opts.body ? { 'Content-Type': 'application/json' } : {}),
},
body: opts.body ? JSON.stringify(opts.body) : undefined,
});
const txt = await r.text();
if (!r.ok) throw new Error('GitHub ' + r.status + ': ' + txt.slice(0, 180));
return txt ? JSON.parse(txt) : {};
}
async function testGh() {
el.ghMsg.textContent = 'بجرّب…';
try {
if (!GH.token) { el.ghMsg.textContent = 'حط التوكن الأول'; return; }
const u = await ghApi('/user');
let repoOk = false, note = '';
const [owner, name] = (el.ghRepo.value.trim() || GH.repo).split('/');
if (owner && name) {
try { await ghApi('/repos/' + owner + '/' + name); repoOk = true; }
catch (e) { note = ' الريبو مش موجود أو مش مسموح.'; }
}
el.ghMsg.textContent = 'التوكن شغال (' + (u.login || '?') + ').' + (repoOk ? ' الريبو موجود.' : note);
} catch (e) { el.ghMsg.textContent = 'التوكن مش شغال: ' + e.message; }
}
const b64Of = (blob) => new Promise((res, rej) => {
const fr = new FileReader();
fr.onload = () => res(String(fr.result).split(',')[1] || '');
fr.onerror = () => rej(new Error('read fail'));
fr.readAsDataURL(blob);
});
async function sha256Hex(buf) {
const h = await crypto.subtle.digest('SHA-256', buf);
return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
}
function setProgress(p, label) {
if (el.srvBar) el.srvBar.style.width = Math.round(p * 100) + '%';
if (label && el.srvTxt) el.srvTxt.textContent = label;
if (ghState.busy && p > 0 && p < 1 && label && /٪/.test(label)) el.upload.textContent = label;
}
async function uploadBlob(blob, dir, baseName, label, onStep) {
const parts = [];
const total = Math.ceil(blob.size / GH.PART) || 1;
for (let i = 0; i < total; i++) {
const slice = blob.slice(i * GH.PART, Math.min(blob.size, (i + 1) * GH.PART));
const name = total === 1 ? baseName : baseName + '.part' + String(i + 1).padStart(2, '0');
const buf = await slice.arrayBuffer();
const content = await b64Of(slice);
const res = await ghApi('/repos/' + GH.repo + '/contents/' + dir + '/' + name, {
method: 'PUT',
body: { message: 'upload ' + label + ' ' + name, content },
});
parts.push({ name, bytes: slice.size, sha256: await sha256Hex(buf), url: res.content ? res.content.html_url : '' });
onStep((i + 1) / total);
}
return parts;
}
async function startUploadGitHub() {
if (ghState.busy) return;
const take = getSelected();
if (!take) return toast('اختار تيك الأول من القائمة.');
if (!ghReady()) { openGh(); return toast('اربط حساب GitHub الأول.'); }
if (!take.videoBlob && !take.audioBlob) return toast('التيك ده فاضي.');
ghState.busy = true;
el.upload.disabled = true;
const stamp = new Date(take.createdAt).toISOString().slice(0, 16).replace(/[:T]/g, '-');
const dir = 'takes/' + stamp + '-' + take.id;
try {
setProgress(0.02, 'بيرفع الفيديو…');
const video = take.videoBlob ? await uploadBlob(take.videoBlob, dir, 'video.webm', 'video', (p) => setProgress(0.02 + p * 0.6)) : [];
let audio = [];
if (take.audioBlob) {
setProgress(0.66, 'بيرفع الصوت…');
audio = await uploadBlob(take.audioBlob, dir, 'audio.webm', 'audio', (p) => setProgress(0.66 + p * 0.28));
}
const manifest = {
take: take.name, mode: take.mode, duration: +take.duration.toFixed(2), createdAt: new Date(take.createdAt).toISOString(),
size: take.size, video, audio, note: 'الملفات متقسمة أجزاء، اجمعها بالترتيب بنفس الاسم.',
};
setProgress(0.97, 'بيكتب البيانات…');
const m = await ghApi('/repos/' + GH.repo + '/contents/' + dir + '/manifest.json', {
method: 'PUT',
body: { message: 'manifest ' + take.name, content: btoa(unescape(encodeURIComponent(JSON.stringify(manifest, null, 2)))) },
});
setProgress(1, 'مرفوع');
take.uploaded = { dir, manifest: m.content ? m.content.html_url : '' };
renderTakes();
toast('اترفع. المسار: ' + dir, 7000);
} catch (e) {
setProgress(0, 'فشل الرفع');
toast('الرفع فشل: ' + e.message, 8000);
} finally {
ghState.busy = false;
el.upload.disabled = false;
setTimeout(() => { if (ghReady()) { setProgress(0, GH.repo); } }, 2500);
}
}
/* ---------- الأسماء ---------- */
function stampName(d) {
const p = (n) => String(n).padStart(2, '0');
const def = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + '-' + p(d.getMinutes());
let tpl = '';
try { tpl = localStorage.getItem('name_tpl') || ''; } catch (e) {}
if (!tpl.trim()) return def;
const date = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
const time = p(d.getHours()) + '-' + p(d.getMinutes());
const out = tpl.replace(/\{date\}/g, date).replace(/\{time\}/g, time).replace(/\{yyyy\}/g, String(d.getFullYear())).replace(/\{mm\}/g, p(d.getMonth() + 1)).replace(/\{dd\}/g, p(d.getDate())).replace(/\{hh\}/g, p(d.getHours())).replace(/\{min\}/g, p(d.getMinutes())).trim();
return safeName(out) || def;
}
function safeName(n) {
return String(n || 'take').trim().replace(/[\\/:*?"<>|#%]+/g, '-').replace(/\s+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'take';
}
function startRename(id) {
const t = S.takes.find(x => x.id === id);
const b = document.querySelector('[data-ren="' + id + '"]');
if (!t || !b) return;
const inp = document.createElement('input');
inp.className = 'nminput'; inp.value = t.name; inp.dir = 'auto';
b.replaceWith(inp); inp.focus(); inp.select();
let done = false;
const commit = async () => {
if (done) return; done = true;
const v = inp.value.trim();
if (v && v !== t.name) { t.name = v; await persist(t); }
renderTakes();
};
inp.addEventListener('keydown', (e) => {
if (e.key === 'Enter') { e.preventDefault(); commit(); }
if (e.key === 'Escape') { done = true; renderTakes(); }
e.stopPropagation();
});
inp.addEventListener('blur', commit, { once: true });
}
/* ---------- شاشة كاملة ---------- */
function toggleFull(on) {
const want = on === undefined ? !el.stage.classList.contains('full') : !!on;
el.stage.classList.toggle('full', want);
document.body.style.overflow = want ? 'hidden' : '';
}
el.fsBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFull(); });
/* ---------- إظهار المسارات حسب الوضع ---------- */
function applyMode() {
document.body.classList.toggle('audio-mode', S.mode === 'audio');
if (el.stage) el.stage.classList.toggle('screen-mode', S.mode === 'screen');
requestAnimationFrame(refitCanvas);
if (el.trkVideo) el.trkVideo.classList.toggle('hide', S.mode === 'audio');
if (el.trkAudio) el.trkAudio.classList.toggle('hide', S.mode === 'video' && !S.screenStream);
const vum = document.getElementById('vum');
if (vum) vum.classList.toggle('hide', S.mode === 'video');
setTimeout(() => { sizeCanvas(); if (!S.recording) drawTakeWave(); }, 60);
}
/* ---------- إعادة ترميز الفيديو للقص ---------- */
function reencodeVideo(take, a, b, onProgress) {
return new Promise(async (resolve) => {
let videoEl = null, url = null;
try {
videoEl = document.createElement('video');
videoEl.muted = true; videoEl.playsInline = true; videoEl.preload = 'auto';
url = URL.createObjectURL(take.videoBlob);
videoEl.src = url;
await new Promise((res, rej) => {
videoEl.onloadedmetadata = res;
videoEl.onerror = rej;
setTimeout(rej, 8000);
});
if (!videoEl.videoWidth) throw new Error('no video');
const canvas = document.createElement('canvas');
canvas.width = videoEl.videoWidth; canvas.height = videoEl.videoHeight;
const ctx = canvas.getContext('2d');
const stream = canvas.captureStream(30);
const mime = pickMime('video');
const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: (S.bitrate === 'normal' ? 3500000 : 6000000) });
const chunks = [];
rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
rec.onstop = () => {
try { URL.revokeObjectURL(url); } catch (e) {}
resolve(new Blob(chunks, { type: mime || 'video/webm' }));
};
videoEl.currentTime = a;
await new Promise((res) => { videoEl.onseeked = res; setTimeout(res, 3000); });
await videoEl.play().catch(() => {});
rec.start(500);
const dur = Math.max(0.2, b - a);
const t0 = performance.now();
const loop = () => {
if (rec.state === 'inactive') return;
const elapsed = (performance.now() - t0) / 1000;
if (onProgress) onProgress(Math.min(1, elapsed / dur));
if (videoEl.currentTime >= b || videoEl.ended || elapsed > dur + 3) {
try { rec.stop(); } catch (e) {}
return;
}
try { ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height); } catch (e) {}
requestAnimationFrame(loop);
};
loop();
} catch (e) {
try { URL.revokeObjectURL(url); } catch (_) {}
resolve(null);
}
});
}
/* ---------- القص ---------- */
function rightPct(tt) {
const span = Math.min(S.view.span, S.dur || 1);
const start = Math.min(S.view.start, Math.max(0, S.dur - span));
return Math.max(0, Math.min(100, ((tt - start) / span) * 100));
}
function layoutTrim() {
const t = getSelected();
if (!t || S.recording || !S.dur) { el.trimov.classList.add('off'); el.trimInfo.textContent = ''; return; }
if (!t.trim) t.trim = { a: 0, b: t.duration };
el.trimov.classList.remove('off');
const pa = rightPct(t.trim.a), pb = rightPct(t.trim.b);
el.dimA.style.right = '0'; el.dimA.style.width = pa + '%';
el.dimB.style.right = pb + '%'; el.dimB.style.left = '0'; el.dimB.style.width = 'auto';
el.tsel.style.right = pa + '%'; el.tsel.style.width = Math.max(0, pb - pa) + '%';
const cut = t.trim.a > 0.03 || t.trim.b < t.duration - 0.05;
el.trimInfo.classList.toggle('on', cut);
el.trimInfo.textContent = cut ? fmt(t.trim.a) + ' → ' + fmt(t.trim.b) + ' · ' + fmt(t.trim.b - t.trim.a) : 'المقطع كامل';
}
let dragH = null;
function trimFromEvent(ev) {
const r = el.aud.getBoundingClientRect();
const frac = 1 - (ev.clientX - r.left) / r.width;
const span = Math.min(S.view.span, S.dur);
const start = Math.min(S.view.start, Math.max(0, S.dur - span));
return Math.max(0, Math.min(S.dur, start + frac * span));
}
['a', 'b'].forEach((k) => {
const h = document.querySelector('.trimov .hnd[data-h="' + k + '"]');
if (!h) return;
h.addEventListener('pointerdown', (ev) => {
const t = getSelected(); if (!t) return;
dragH = k; h.setPointerCapture(ev.pointerId); ev.stopPropagation(); ev.preventDefault();
});
h.addEventListener('pointermove', (ev) => {
const t = getSelected(); if (!t || dragH !== k) return;
const v = trimFromEvent(ev);
if (k === 'a') t.trim.a = Math.min(v, t.trim.b - 0.15);
else t.trim.b = Math.max(v, t.trim.a + 0.15);
layoutTrim();
});
h.addEventListener('pointerup', () => {
const t = getSelected(); dragH = null;
if (t) { persist(t); el.tcode.innerHTML = '<b>' + fmt(t.trim.a) + '</b> / ' + fmt(t.duration); }
});
});
/* ---------- قص الملفات ---------- */
function readVint(u8, p) {
const first = u8[p]; if (first === undefined) return null;
let l = 1, mask = 0x80;
while (l <= 8 && !(first & mask)) { mask >>= 1; l++; }
if (l > 8) return null;
let v = first & (mask - 1);
for (let k = 1; k < l; k++) v = v * 256 + u8[p + k];
return { v, l };
}
function findClusters(u8) {
const out = [];
for (let i = 0; i < u8.length - 12; i++) {
if (u8[i] === 0x1F && u8[i + 1] === 0x43 && u8[i + 2] === 0xB6 && u8[i + 3] === 0x75) {
const sz = readVint(u8, i + 4);
if (!sz) continue;
const dataStart = i + 4 + sz.l;
let end = dataStart + sz.v;
const unknown = sz.v === Math.pow(2, 7 * sz.l) - 1;
if (unknown) end = u8.length;
if (end > u8.length) end = u8.length;
let time = 0;
if (u8[dataStart] === 0xE7) {
const ts = readVint(u8, dataStart + 1);
if (ts) {
const p2 = dataStart + 1 + ts.l;
time = 0;
for (let k = 0; k < ts.v; k++) time = time * 256 + u8[p2 + k];
}
}
out.push({ offset: i, end, time: time / 1000, unknown });
i = end - 1;
}
}
return out;
}
function sliceWebm(buf, a, b) {
const u8 = new Uint8Array(buf);
const cl = findClusters(u8);
if (!cl.length || cl[0].unknown) return null;
const headEnd = cl[0].offset;
const keep = [];
for (let i = 0; i < cl.length; i++) {
const next = cl[i + 1] ? cl[i + 1].time : Infinity;
if (next > a && cl[i].time < b) keep.push(cl[i]);
}
if (!keep.length) return null;
const parts = [u8.subarray(0, headEnd)];
keep.forEach((c) => parts.push(u8.subarray(c.offset, c.end)));
return new Blob(parts, { type: 'video/webm' });
}
function verifyVideo(blob) {
return new Promise((res) => {
const v = document.createElement('video');
const u = URL.createObjectURL(blob);
let done = false;
const fin = (ok) => { if (done) return; done = true; URL.revokeObjectURL(u); res(ok); };
v.onloadeddata = () => fin(v.videoWidth > 0);
v.onerror = () => fin(false);
setTimeout(() => fin(false), 5000);
v.src = u; v.load();
});
}
function encodeWav(buf) {
const ch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
const wr = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
wr(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); wr(8, 'WAVE'); wr(12, 'fmt ');
out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true);
out.setUint16(34, 16, true); wr(36, 'data'); out.setUint32(40, len * ch * 2, true);
const chans = []; for (let c = 0; c < ch; c++) chans.push(buf.getChannelData(c));
let o = 44;
for (let i = 0; i < len; i++) {
for (let c = 0; c < ch; c++) {
const v = Math.max(-1, Math.min(1, chans[c][i]));
out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2;
}
}
return new Blob([out.buffer], { type: 'audio/wav' });
}
async function trimAudioWav(blob, a, b) {
try {
const ctx = S.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
S.audioCtx = ctx;
const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
const sr = audio.sampleRate;
const s = Math.max(0, Math.floor(a * sr)), e = Math.min(audio.length, Math.floor(b * sr));
if (e - s < sr * 0.1) return null;
const out = ctx.createBuffer(audio.numberOfChannels, e - s, sr);
for (let c = 0; c < audio.numberOfChannels; c++) out.copyToChannel(audio.getChannelData(c).subarray(s, e), c);
return encodeWav(out);
} catch (e) { return null; }
}
async function buildExport(take) {
const a = take.trim ? Math.max(0, take.trim.a) : 0;
const b = take.trim ? Math.min(take.trim.b, take.duration) : take.duration;
const cut = a > 0.03 || b < take.duration - 0.05;
let video = take.videoBlob, audio = take.audioBlob, videoExact = false, audioExact = false;
if (cut && video) {
const sliced = sliceWebm(await video.arrayBuffer(), a, b);
if (sliced && sliced.size > 1000 && await verifyVideo(sliced)) { video = sliced; videoExact = true; }
else {
const re = await reencodeVideo(take, a, b, (p) => setProgress(0.03 + p * 0.35, 'بيقص الفيديو ' + Math.round(p * 100) + '٪'));
if (re && re.size > 1000 && await verifyVideo(re)) { video = re; videoExact = true; }
}
}
if (cut && audio) {
const wav = await trimAudioWav(audio, a, b);
if (wav && wav.size < 160 * 1024 * 1024) { audio = wav; audioExact = true; }
}
return { video, audio, cut, a, b, videoExact, audioExact };
}
/* ---------- الحفظ ---------- */
function saveBlob(blob, filename) {
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = filename;
document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
function openSaveMenu(id, anchor) {
const t = S.takes.find(x => x.id === id); if (!t) return;
const hasV = !!t.videoBlob, hasA = !!t.audioBlob;
el.menu.innerHTML =
(hasV && hasA ? '<button data-act="one">صدّر ملف واحد (فيديو + صوت)</button>' : '') +
(hasV && hasA ? '<button data-act="both">ملفين منفصلين</button>' : '') +
(hasV ? '<button data-act="video">الفيديو لوحده</button>' : '') +
(hasA ? '<button data-act="audio">الصوت لوحده</button>' : '') +
'<button data-act="montage">افتح في المونتاج</button>' +
'<button data-act="rename">غيّر الاسم</button>';
const r = anchor.getBoundingClientRect();
el.menu.style.top = (r.bottom + 6) + 'px';
el.menu.style.left = Math.max(8, Math.min(window.innerWidth - 190, r.left - 130)) + 'px';
el.menu.classList.add('show');
el.menu.dataset.id = id;
}
el.menu.addEventListener('click', (ev) => {
const b = ev.target.closest('button'); if (!b) return;
const id = el.menu.dataset.id;
el.menu.classList.remove('show');
if (b.dataset.act === 'rename') return startRename(id);
if (b.dataset.act === 'montage') { const w = window.open('editor.html?take=' + encodeURIComponent(id), 'studio_montage'); if (w) { try { w.focus(); } catch (e) {} } toast('فتحت المونتاج.', 4000); return; }
downloadTake(id, b.dataset.act);
});
document.addEventListener('click', (ev) => {
if (!ev.target.closest('#menu') && !ev.target.closest('[data-menu]')) el.menu.classList.remove('show');
});
async function downloadTake(id, which) {
const t = S.takes.find(x => x.id === id);
if (!t) return;
if (which === 'one') {
const blob = t.videoBlob || t.audioBlob;
if (!blob) return toast('مفيش ملف أصدّره.');
const base = safeName(t.name);
const ext = blob.type.includes('mp4') ? 'mp4' : (blob.type.includes('wav') ? 'wav' : 'webm');
toast('بيصدّر… استنى ثانية.', 3000);
setExportProgress(0.35, 'بيصدّر…');
setTimeout(() => setExportProgress(0.8, 'بيجهّز الملف…'), 60);
saveBlob(blob, base + '.' + ext);
setTimeout(() => setExportProgress(1, 'خلص'), 160);
toast('اتحمّل ملف واحد جاهز للشير: ' + base + '.' + ext + ' · ' + (blob.size >= 1048576 ? (blob.size / 1048576).toFixed(1) + ' ميجا' : Math.round(blob.size / 1024) + ' كيلو'), 8000);
setTimeout(() => setExportProgress(null), 1600);
return;
}
toast('بيصدّر… استنى ثانية.', 3000);
setExportProgress(0.15, 'بيصدّر…');
const ex = await buildExport(t);
setExportProgress(0.75, 'بيجهّز الملف…');
const base = safeName(t.name);
if (which === 'both' || which === 'video') {
if (ex.video) saveBlob(ex.video, base + '-video.' + (ex.video.type.includes('mp4') ? 'mp4' : 'webm'));
if (which === 'both' && ex.audio) setTimeout(() => saveBlob(ex.audio, base + '-audio.' + (ex.audio.type.includes('wav') ? 'wav' : 'webm')), 500);
}
if (which === 'audio') {
if (ex.audio) saveBlob(ex.audio, base + '-audio.' + (ex.audio.type.includes('wav') ? 'wav' : 'webm'));
else toast('التيك ده مفيش فيه صوت.');
}
const saved = [];
if ((which === 'both' || which === 'video') && ex.video) saved.push(base + '-video.' + (ex.video.type.includes('mp4') ? 'mp4' : 'webm'));
if ((which === 'both' || which === 'audio') && ex.audio) saved.push(base + '-audio.' + (ex.audio.type.includes('wav') ? 'wav' : 'webm'));
setExportProgress(1, 'خلص');
setTimeout(() => setExportProgress(null), 1600);
if (saved.length) toast('اتحمّل: ' + saved.join(' + ') + ' · ' + ((ex.video ? ex.video.size : 0) + (ex.audio ? ex.audio.size : 0) >= 1048576 ? (((ex.video ? ex.video.size : 0) + (ex.audio ? ex.audio.size : 0)) / 1048576).toFixed(1) + ' ميجا' : Math.round(((ex.video ? ex.video.size : 0) + (ex.audio ? ex.audio.size : 0)) / 1024) + ' كيلو') + (saved.length > 1 ? ' — لو المتصفح منع التاني، اسمح بالتحميل المتعدد و جرّب تاني.' : ''), 7000);
if (ex.cut) setTimeout(() => toast(ex.videoExact || ex.audioExact ? 'اتحفظ بالمقطع اللي حددته.' : 'المقطع اتحفظ من غير قص دقيق، و هبعت معاه نقاط القص.', 5000), 7200);
}
/* ---------- الرفع ---------- */
function ghErrMsg(e) {
const m = String((e && e.message) || e);
if (m.includes('401')) return 'التوكن غلط أو منتهي. اعمل توكن جديد و الصقه.';
if (m.includes('403')) return 'التوكن مش عنده صلاحية كتابة على الريبو. لازم scope: repo.';
if (m.includes('404')) return 'الريبو مش موجود أو الاسم غلط. اتأكد من owner/repo.';
if (m.includes('422')) return 'GitHub رفض الملف (ممكن نفس الاسم موجود، أو الملف كبير).';
if (m.includes('Failed to fetch') || m.includes('NetworkError')) return 'مفيش اتصال بـGitHub. اتأكد من النت و جرّب تاني.';
return m.slice(0, 160);
}
async function uploadParts(blob, dir, base, label, from, to) {
const parts = [];
const total = Math.ceil(blob.size / GH.PART) || 1;
for (let i = 0; i < total; i++) {
if (ghState.abort) throw new Error('اتلغى');
const slice = blob.slice(i * GH.PART, Math.min(blob.size, (i + 1) * GH.PART));
const name = total === 1 ? base : base + '.part' + String(i + 1).padStart(2, '0');
const buf = await slice.arrayBuffer();
const content = await b64Of(slice);
let res = null, err = null;
for (let tryN = 0; tryN < 2 && !res; tryN++) {
try {
res = await ghApi('/repos/' + GH.repo + '/contents/' + dir + '/' + name, {
method: 'PUT',
body: { message: 'upload ' + label + ' ' + name, content },
});
} catch (e) { err = e; await new Promise(r => setTimeout(r, 700)); }
}
if (!res) throw err || new Error('upload failed');
parts.push({ name, bytes: slice.size, sha256: await sha256Hex(buf), url: res.content ? res.content.html_url : '' });
setProgress(from + ((i + 1) / total) * (to - from), label + ' ' + (i + 1) + '/' + total);
}
return parts;
}
async function startUpload() {
if (ghState.busy) { ghState.abort = true; setProgress(0, 'بيوقف…'); return; }
const take = getSelected();
if (!take) return toast('اختار تيك الأول من القائمة.');
if (!ghReady()) { openGh(); return toast('اربط حساب GitHub الأول.'); }
if (!take.videoBlob && !take.audioBlob) return toast('التيك ده فاضي.');
if (S.recording) return toast('استنى التسجيل يخلص.');
ghState.busy = true; ghState.abort = false;
el.upload.disabled = false;
el.upload.classList.add('busy');
el.upload.textContent = 'إلغاء الرفع';
const base = safeName(take.name);
const dir = 'takes/' + base;
try {
setProgress(0.01, 'بيسأل على الريبو…');
const info = await ghApi('/repos/' + GH.repo);
if (info.private === false) toast('خد بالك: الريبو ده عام، أي حد يشوف الفيديوهات. الأفضل ريبو خاص.', 7000);
setProgress(0.03, 'بيجهز الملفات…');
const ex = await buildExport(take);
let video = [], audio = [];
if (ex.video) video = await uploadParts(ex.video, dir, 'video.webm', 'الفيديو', 0.05, 0.65);
if (ex.audio) audio = await uploadParts(ex.audio, dir, 'audio.wav', 'الصوت', 0.66, 0.94);
const manifest = {
name: take.name, mode: take.mode, duration: +take.duration.toFixed(2),
createdAt: new Date(take.createdAt).toISOString(), size: take.size,
trim: ex.cut ? { from: +ex.a.toFixed(2), to: +ex.b.toFixed(2), exactVideo: ex.videoExact, exactAudio: ex.audioExact } : null,
files: { video, audio },
note: 'لو الملف متقسم أجزاء، اجمعهم بالترتيب بنفس الاسم قبل الاستخدام.',
};
setProgress(0.96, 'بيكتب البيانات…');
const m = await ghApi('/repos/' + GH.repo + '/contents/' + dir + '/manifest.json', {
method: 'PUT',
body: { message: 'manifest ' + base, content: btoa(unescape(encodeURIComponent(JSON.stringify(manifest, null, 2)))) },
});
take.uploaded = { dir, manifest: m.content ? m.content.html_url : '', at: Date.now() };
await persist(take);
renderTakes();
setProgress(1, 'مرفوع');
toast('اترفع على الريبو في: ' + dir, 8000);
} catch (e) {
setProgress(0, 'فشل الرفع');
toast(e.message === 'اتلغى' ? 'الرفع اتلغى.' : 'الرفع فشل: ' + ghErrMsg(e), 9000);
} finally {
ghState.busy = false;
el.upload.classList.remove('busy');
el.upload.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#05291a" stroke-width="2.6"><path d="M12 19V5M5 12l7-7 7 7"/></svg> ارفع على السيرفر';
setTimeout(() => { if (ghReady() && !ghState.busy) setProgress(0, GH.repo); }, 4000);
}
}
/* ---------- رفع على موقع عام ---------- */
function copyText(t) {
const fallback = () => {
const ta = document.createElement('textarea');
ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
document.body.appendChild(ta); ta.select();
try { document.execCommand('copy'); toast('اللينك اتنسخ.'); }
catch (e) { toast('مش قادر أنسخ. حدد اللينك بإيدك.'); }
ta.remove();
};
if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast('اللينك اتنسخ.'), fallback);
else fallback();
}
function showLinks(list) {
const html = list.map((l) =>
'<div class="linkrow"><span class="lk">' + l.label + '</span>' +
'<a href="' + l.url + '" target="_blank" rel="noreferrer">' + l.url + '</a>' +
'<button data-copy="' + l.url + '">انسخ</button></div>'
).join('');
if (el.linkBody) el.linkBody.innerHTML = html;
if (el.linkDlg && !el.linkDlg.open) { try { el.linkDlg.showModal(); } catch (e) {} }
if (el.links) { el.links.innerHTML = html; el.links.classList.add('show'); }
}
if (el.linkBody) el.linkBody.addEventListener('click', (ev) => {
const b = ev.target.closest('[data-copy]');
if (b) copyText(b.dataset.copy);
});
if (el.links) el.links.addEventListener('click', (ev) => {
const b = ev.target.closest('[data-copy]');
if (b) copyText(b.dataset.copy);
});
/* ---------- عد تنازلي ---------- */
async function beginRecording() {
if (S.recording) {
const alive = (S.recorders || []).some(r => r && r.rec && r.rec.state === 'recording');
if (alive) return;
try { stopRecording(); } catch (e) {}
S.recording = false;
toast('نضفت حالة تسجيل قديمة. دوس تسجيل تاني.', 4500);
return;
}
if (S.mode === 'screen' && !S.screenStream) {
const ok = await pickScreen();
if (!ok) return;
}
if (el.cntSel) S.countdown = Number(el.cntSel.value) || 0;
const n = Number(S.countdown || 0);
if (!n) return startRecording();
const cd = el.countdown;
cd.classList.add('show');
for (let i = n; i > 0; i--) {
cd.textContent = String(i);
await new Promise((r) => setTimeout(r, 1000));
if (S.recording) break;
}
cd.classList.remove('show');
cd.textContent = '';
return startRecording();
}
/* ---------- تكبير التايم لاين ---------- */
function bumpZoom(f) {
if (!el.zoom) return;
const v = Math.max(1, Math.min(12, Number(el.zoom.value) * f));
el.zoom.value = String(v);
el.zoom.dispatchEvent(new Event('input'));
}
/* ---------- قص مقطع جديد من التيك ---------- */
async function cutTake() {
const t = getSelected();
if (!t) return toast('اختار تيك الأول.');
if (!t.trim) return toast('حدد الأول: اسحب المقابض على الموجة عشان تحدد المقطع اللي عايز تقصه.', 6000);
const a = t.trim.a, b = t.trim.b;
if (a < 0.05 && b > t.duration - 0.05) return toast('حدد الأول: اسحب المقابض على الموجة عشان تحدد المقطع اللي عايز تقصه.', 6000);
if (b - a < 0.2) return toast('المقطع قصير أوي. وسّعه شوية.');
toast('بيقص…');
let video = null, audio = null;
if (t.videoBlob) {
try {
const sliced = sliceWebm(await t.videoBlob.arrayBuffer(), a, b);
if (sliced && sliced.size > 1000 && await verifyVideo(sliced)) video = sliced;
else { const re = await reencodeVideo(t, a, b, (p) => { const pc = Math.round(p * 100); if (pc % 10 === 0) toast('بيقص الفيديو ' + pc + '٪', 1500); }); if (re && re.size > 1000) video = re; }
} catch (e) {}
if (!video) return toast('مش قادر أقص الفيديو ده. جرّب تصدّر المقطع من غير قص.', 6000);
}
if (t.audioBlob) { try { audio = await trimAudioWav(t.audioBlob, a, b); } catch (e) {} }
if (!video && !audio) return toast('مش قادر أقص التيك ده.');
const nt = {
id: 't' + Date.now().toString(36),
name: t.name + ' - مقصوص',
mode: video ? (audio ? 'both' : 'video') : 'audio',
duration: b - a,
createdAt: Date.now(),
size: (video ? video.size : 0) + (audio ? audio.size : 0),
videoBlob: video,
audioBlob: audio,
trim: null,
from: t.id,
};
nt.peaks = audio ? await peaksFromBlob(audio) : [];
S.takes.unshift(nt);
await persist(nt);
renderTakes();
selectTake(nt.id);
updateUsage();
toast('اتعمل مقطع جديد بالمقطع اللي حددته (فيديو و صوت). الأصل لسه في القائمة.', 6000);
}
/* ---------- اختبار داخلي ---------- */
async function runSelfTest() {
const log = [];
const put = (k, v) => log.push([k, v]);
try {
put('secureContext', window.isSecureContext);
put('devices', (await navigator.mediaDevices.enumerateDevices()).map(d => d.kind + ':' + (d.label || '?')));
S.mode = 'both';
await openDevices();
put('camTracks', S.camStream ? S.camStream.getTracks().length : 0);
put('micTracks', S.micStream ? S.micStream.getTracks().length : 0);
await startRecording();
await new Promise(r => setTimeout(r, 2200));
stopRecording();
await new Promise(r => setTimeout(r, 1800));
const t = S.takes[0];
put('take', t ? {
mode: t.mode, dur: +t.duration.toFixed(2), size: t.size,
video: t.videoBlob ? t.videoBlob.size : 0, audio: t.audioBlob ? t.audioBlob.size : 0,
peaks: t.peaks ? t.peaks.peaks.length : 0,
} : null);
put('recorderMimes', S.recorders.map(r => r.kind + '=' + r.mime));
put('canvasPx', el.audCanvas.width + 'x' + el.audCanvas.height);
put('ruler', el.ruler.textContent);
put('listRows', document.querySelectorAll('#takesList .take').length);
put('idb', !!db);
} catch (e) {
put('error', e && (e.name + ': ' + e.message));
}
const pre = document.createElement('pre');
pre.id = 'testlog';
pre.style.cssText = 'position:fixed;left:0;bottom:0;z-index:999;font-size:10px;color:#0f0;background:#000;max-width:100%;white-space:pre-wrap';
pre.textContent = 'SELFTEST ' + JSON.stringify(Object.fromEntries(log));
document.body.appendChild(pre);
document.title = 'SELFTEST_DONE';
}
/* ---------- الحفظ على الجهاز ---------- */
const DISK = { root: null, supported: typeof window.showDirectoryPicker === 'function', warned: false };
function metaPut(key, val) {
return new Promise((res) => {
if (!db) return res();
try {
const tx = db.transaction('meta', 'readwrite');
tx.objectStore('meta').put(val, key);
tx.oncomplete = () => res(); tx.onerror = () => res();
} catch (e) { res(); }
});
}
function metaGet(key) {
return new Promise((res) => {
if (!db) return res(null);
try {
const tx = db.transaction('meta', 'readonly');
const rq = tx.objectStore('meta').get(key);
rq.onsuccess = () => res(rq.result || null);
rq.onerror = () => res(null);
} catch (e) { res(null); }
});
}
function safeName(v) {
return String(v || 'بدون-اسم').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60);
}
function modeLabel(take) {
if (take.mode === 'screen') return 'شاشة';
if (take.mode === 'audio') return 'صوت';
if (take.mode === 'both') return 'فيديو+صوت';
return take.audioBlob ? 'فيديو+صوت' : 'فيديو';
}
function takeFileName(take, ext) {
const d = new Date(take.createdAt || Date.now());
const p2 = (n) => String(n).padStart(2, '0');
const stamp = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + '_' + p2(d.getHours()) + '-' + p2(d.getMinutes());
const dur = fmt(take.duration || 0).replace(/:/g, '-');
return stamp + '_' + modeLabel(take) + '_' + dur + '.' + ext;
}
function extOf(blob) {
const t = (blob && blob.type) || '';
if (t.includes('mp4')) return 'mp4';
if (t.includes('wav')) return 'wav';
if (t.includes('png')) return 'png';
if (t.includes('jpeg')) return 'jpg';
if (t.includes('webm')) return 'webm';
return 'bin';
}
async function loadDiskRoot() {
try {
const h = await metaGet('rootDir');
if (h && h.name) { DISK.root = h; }
} catch (e) {}
paintDisk();
}
function paintDisk() {
const p = document.getElementById('diskPath');
const m = document.getElementById('diskMsg');
if (p) p.textContent = DISK.root ? DISK.root.name : (DISK.supported ? 'مفيش فولدر متحدد' : 'المتصفح ده مش بيدعم الحفظ على الجهاز');
if (m) m.textContent = DISK.root ? 'شغال: كل تيك بيتنسخ أوتوماتيك' : (DISK.supported ? 'اختار فولدر مرة واحدة' : 'هيفضل يشتغل في المتصفح عادي');
}
async function ensureDiskPerm() {
if (!DISK.root) return false;
try {
const q = await DISK.root.queryPermission({ mode: 'readwrite' });
if (q === 'granted') return true;
const r = await DISK.root.requestPermission({ mode: 'readwrite' });
return r === 'granted';
} catch (e) { return false; }
}
async function pickDiskRoot() {
if (!DISK.supported) { toast('المتصفح ده مش بيدعم اختيار فولدر. التسجيلات هتفضل في المتصفح.', 6000); return false; }
try {
const h = await window.showDirectoryPicker({ mode: 'readwrite', id: 'studio-root', startIn: 'videos' });
DISK.root = h;
await metaPut('rootDir', h);
paintDisk();
toast('تمام. كل تيك هيتنسخ في فولدر «' + h.name + '».');
return true;
} catch (e) {
if (e && e.name === 'AbortError') return false;
toast('مش قادر أفتح الفولدر. هيفضل يشتغل في المتصفح عادي.', 6000);
return false;
}
}
async function dirFor(item) {
if (!DISK.root) return null;
let dir = DISK.root;
if (item && item.folderId) {
const f = S.folders.find(x => x.id === item.folderId);
if (f) {
try { dir = await DISK.root.getDirectoryHandle(safeName(f.name), { create: true }); } catch (e) { dir = DISK.root; }
}
}
return dir;
}
async function writeToDisk(item, blob, name) {
if (!DISK.root || !blob) return false;
if (!(await ensureDiskPerm())) {
if (!DISK.warned) { DISK.warned = true; toast('محتاج إذن الكتابة في الفولدر. دوس «اختار فولدر» في الإعدادات.', 7000); }
return false;
}
try {
const dir = await dirFor(item);
if (!dir) return false;
const fh = await dir.getFileHandle(name, { create: true });
const w = await fh.createWritable();
await w.write(blob);
await w.close();
return true;
} catch (e) {
toast('مقدرتش أكتب الملف على الجهاز: ' + (e && e.message ? e.message : e), 6000);
return false;
}
}
async function saveTakeToDisk(take) {
if (!DISK.root || !take) return false;
const main = take.videoBlob || take.audioBlob;
if (!main) return false;
const ok = await writeToDisk(take, main, takeFileName(take, extOf(main)));
if (ok) take.onDisk = true;
return ok;
}
async function saveImageToDisk(im) {
if (!DISK.root || !im || !im.blob) return false;
const d = new Date(im.createdAt || Date.now());
const p2 = (n) => String(n).padStart(2, '0');
const stamp = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + '_' + p2(d.getHours()) + '-' + p2(d.getMinutes());
return writeToDisk(im, im.blob, stamp + '_' + safeName(im.name) + '.' + extOf(im.blob));
}
/* ---------- الفولدرات ---------- */
function escHtml(v) {
return String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function loadFolders() {
return new Promise((res) => {
if (!db) return res([]);
try {
const tx = db.transaction('folders', 'readonly');
const rq = tx.objectStore('folders').getAll();
rq.onsuccess = () => res(rq.result || []);
rq.onerror = () => res([]);
} catch (e) { res([]); }
});
}
function persistFolder(f) {
return new Promise((res) => {
if (!db) return res();
try {
const tx = db.transaction('folders', 'readwrite');
tx.objectStore('folders').put(f);
tx.oncomplete = () => res(); tx.onerror = () => res();
} catch (e) { res(); }
});
}
function idbDeleteFolder(id) {
return new Promise((res) => {
if (!db) return res();
try {
const tx = db.transaction('folders', 'readwrite');
tx.objectStore('folders').delete(id);
tx.oncomplete = () => res(); tx.onerror = () => res();
} catch (e) { res(); }
});
}
function folderItems(id) {
return [...S.takes, ...S.images].filter(x => x.folderId === id)
.sort((a, b) => b.createdAt - a.createdAt);
}
function itemKind(it) {
if (it.kind === 'image') return 'صورة';
if (it.mode === 'screen') return 'شاشة';
if (it.mode === 'audio') return 'صوت';
if (it.mode === 'both') return 'فيديو + صوت';
return it.audioBlob ? 'فيديو + صوت' : 'فيديو';
}
function foldNameOf(t) {
if (!t || !t.folderId) return '';
const f = S.folders.find(x => x.id === t.folderId);
return f ? f.name : '';
}
function openTakeFolderPick(takeId) {
const t = S.takes.find(x => x.id === takeId);
if (!t) return;
const dlg = document.getElementById('takeFoldDlg');
const list = document.getElementById('takeFoldList');
const rows = S.folders.map(f =>
'<button type="button" class="pickfold' + (t.folderId === f.id ? ' on' : '') + '" data-pickfold="' + f.id + '">' +
'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>' +
'<span>' + escHtml(f.name) + '</span></button>').join('');
list.innerHTML = rows +
'<button type="button" class="pickfold" data-pickfold="__new"><b>+ فولدر جديد</b></button>' +
(t.folderId ? '<button type="button" class="pickfold" data-pickfold="__none"><b>شيله من الفولدر</b></button>' : '');
dlg.dataset.take = takeId;
if (!dlg.open) dlg.showModal();
}
async function assignTakeFolder(takeId, folderId) {
const t = S.takes.find(x => x.id === takeId);
if (!t) return;
if (folderId === '__none') {
t.folderId = null;
await persist(t);
renderTakes(); renderFolders(); renderFolderPage();
toast('اتشال من الفولدر.');
return;
}
if (folderId === '__new') {
askName('اسم الفولدر الجديد', 'فولدر ' + (S.folders.length + 1), async (v) => {
const f = { id: 'f' + Date.now().toString(36), name: (v || '').trim() || ('فولدر ' + (S.folders.length + 1)), createdAt: Date.now() };
S.folders.push(f);
await persistFolder(f);
t.folderId = f.id;
await persist(t);
saveTakeToDisk(t).catch(() => {});
renderTakes(); renderFolders(); renderFolderPage();
toast('اتعمل فولدر «' + f.name + '» و التيك اتحط فيه.', 5000);
});
return;
}
t.folderId = folderId;
await persist(t);
saveTakeToDisk(t).catch(() => {});
renderTakes(); renderFolders(); renderFolderPage();
const f = S.folders.find(x => x.id === folderId);
toast('اتحط في «' + (f ? f.name : 'فولدر') + '».');
}
function folderTotalSize(id) { return folderItems(id).reduce((n, x) => n + (x.size || 0), 0); }
function renderFolders() {
const box = document.getElementById('filesGrid');
if (!box) return;
const list = S.folders.slice().sort((a, b) => b.createdAt - a.createdAt);
const loose = S.takes.filter(t => !t.folderId).length + S.images.filter(i => !i.folderId).length;
box.innerHTML = list.map(f => {
const n = folderItems(f.id).length;
return '<div class="fcard" data-fold="' + f.id + '">' +
'<div class="fic"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></div>' +
'<b>' + escHtml(f.name) + '</b><span><bdi>' + n + ' عنصر · ' + mb(folderTotalSize(f.id)) + ' MB</bdi></span>' +
'<button class="iconbtn" data-foldren="' + f.id + '" title="غيّر اسم الفولدر" style="align-self:flex-end;margin-inline-end:6px"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4l10-10-4-4L4 16z"/></svg></button>' +
'<button class="iconbtn" data-folddel="' + f.id + '" title="امسح الفولدر" style="align-self:flex-end"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/></svg></button>' +
'</div>';
}).join('');
if (!list.length) box.innerHTML = '<div class="empty" style="grid-column:1/-1;padding:30px;text-align:center;border:1px dashed #26303d;border-radius:13px">مفيش فولدرات لسه.<br>دوس «+ فولدر جديد» و حط فيه تسجيلاتك و صورك.</div>';
const hint = document.getElementById('filesHint');
if (hint) hint.innerHTML = loose ? '<bdi>' + loose + '</bdi> تسجيل/صورة لسه من غير فولدر (موجودين في التسجيلات).' : '';
}
function openFiles() {
const p = document.getElementById('filesPage');
if (!p) return;
renderFolders();
p.hidden = false;
}
function closeFiles() {
const p = document.getElementById('filesPage');
if (!p || p.hidden) return;
p.hidden = true;
const fp = document.getElementById('folderPage');
if (fp) fp.hidden = true;
openFolderId = null;
refitCanvas();
}
let openFolderId = null;
function currentFolder() { return S.folders.find(f => f.id === openFolderId) || null; }
function openFolder(id) {
const f = S.folders.find(x => x.id === id);
if (!f) return;
openFolderId = id;
const page = document.getElementById('folderPage');
document.getElementById('foldName').value = f.name;
page.hidden = false;
renderFolderPage();
}
function closeFolder() {
const page = document.getElementById('folderPage');
if (!page || page.hidden) return;
page.hidden = true;
openFolderId = null;
renderFolders();
refitCanvas();
}
function backFromFolder() {
closeFolder();
openFiles();
}
function renderFolderPage() {
const f = currentFolder();
if (!f) return;
const items = folderItems(f.id);
const total = folderTotalSize(f.id);
const sum = document.getElementById('foldSum');
if (sum) sum.innerHTML = '<bdi>' + items.length + ' عنصر</bdi> · إجمالي <bdi>' + mb(total) + ' MB</bdi>';
const tf = document.getElementById('takeFoldList');
if (tf) tf.addEventListener('click', async (ev) => {
const b = ev.target.closest('[data-pickfold]');
if (!b) return;
const dlg = document.getElementById('takeFoldDlg');
const takeId = dlg.dataset.take;
dlg.close();
await assignTakeFolder(takeId, b.dataset.pickfold);
});
const tfc = document.getElementById('takeFoldCancel');
if (tfc) tfc.addEventListener('click', () => document.getElementById('takeFoldDlg').close());
const wrap = document.getElementById('foldTableWrap');
if (!wrap) return;
if (!items.length) { wrap.innerHTML = '<div class="empty" style="padding:26px;text-align:center">الفولدر فاضي. ضيف تسجيلات أو صور.</div>'; renderFolderImgs(); return; }
const rows = items.map(it => {
const dur = it.kind === 'image' ? '—' : fmt(it.duration || 0);
const dt = new Date(it.createdAt || Date.now());
const p2 = (n) => String(n).padStart(2, '0');
const date = dt.getFullYear() + '-' + p2(dt.getMonth() + 1) + '-' + p2(dt.getDate()) + ' ' + p2(dt.getHours()) + ':' + p2(dt.getMinutes());
return '<tr data-item="' + it.id + '">' +
'<td class="nm"><input data-rename="' + it.id + '" value="' + escHtml(it.name) + '"></td>' +
'<td>' + itemKind(it) + '</td>' +
'<td dir="ltr">' + mb(it.size || 0) + ' MB</td>' +
'<td dir="ltr">' + dur + '</td>' +
'<td dir="ltr">' + date + '</td>' +
'<td><div class="acts">' +
'<button class="iconbtn" data-dl="' + it.id + '" title="نزّل"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg></button>' +
'<button class="iconbtn" data-rm="' + it.id + '" title="شيل من الفولدر"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
'</div></td></tr>';
}).join('');
wrap.innerHTML = '<table class="ftable"><thead><tr><th>الاسم</th><th>النوع</th><th>الحجم</th><th>المدة</th><th>التاريخ</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>';
renderFolderImgs();
}
function renderFolderImgs() {
const box = document.getElementById('foldImgs');
if (!box) return;
const imgs = S.images.filter(x => x.folderId === openFolderId);
box.innerHTML = imgs.map(im => {
let url = '';
try { url = URL.createObjectURL(im.blob); } catch (e) {}
return '<div class="imgwrap"><img src="' + url + '" alt="' + escHtml(im.name) + '"><button data-imgrm="' + im.id + '">×</button></div>';
}).join('');
}
function askName(title, def, onOk) {
if (!el.nameDlg || !el.nameDlg.showModal) { const v = prompt(title, def || ''); if (v !== null) onOk(v); return; }
if (el.nameDlgTitle) el.nameDlgTitle.textContent = title;
if (el.nameDlgInput) el.nameDlgInput.value = def || '';
NAME_DLG_OK = onOk;
try { el.nameDlg.showModal(); } catch (e) {}
setTimeout(() => { try { el.nameDlgInput.focus(); el.nameDlgInput.select(); } catch (e) {} }, 60);
}
let NAME_DLG_OK = null;
async function newFolder() {
askName('اسم الفولدر الجديد', 'فولدر ' + (S.folders.length + 1), (v) => createFolder(v));
}
async function createFolder(name) {
const f = { id: 'f' + Date.now().toString(36), name: (name || '').trim() || ('فولدر ' + (S.folders.length + 1)), createdAt: Date.now() };
S.folders.push(f);
await persistFolder(f);
renderFolders();
openFolder(f.id);
const inp = document.getElementById('foldName');
if (inp) { inp.focus(); inp.select(); }
toast('اتعمل فولدر جديد. غيّر اسمه لو عايز.');
}
async function renameFolder(name) {
const f = currentFolder();
if (!f) return;
f.name = (name || '').trim() || f.name;
await persistFolder(f);
renderFolders();
}
async function deleteFolder(id) {
const f = S.folders.find(x => x.id === id);
if (!f) return;
if (!confirm('تمسح الفولدر «' + f.name + '»؟ الملفات نفسها هتفضل في التسجيلات.')) return;
const items = folderItems(id);
for (const it of items) { it.folderId = null; await persist(it); }
S.folders = S.folders.filter(x => x.id !== id);
await idbDeleteFolder(id);
if (openFolderId === id) closeFolder();
renderFolders();
renderTakes();
toast('اتمسح الفولدر. الملفات فضلت موجودة.');
}
async function addTakesToFolder(ids) {
if (!openFolderId) return;
for (const id of ids) {
const t = S.takes.find(x => x.id === id);
if (!t) continue;
t.folderId = openFolderId;
await persist(t);
}
renderFolderPage();
renderFolders();
renderTakes();
toast('اتضاف ' + ids.length + ' للفولدر.');
}
async function addImagesToFolder(files) {
if (!openFolderId) return;
let n = 0;
for (const file of files) {
if (!file || !/^image\//.test(file.type)) continue;
const im = {
id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
kind: 'image',
name: file.name.replace(/\.[^.]+$/, ''),
blob: file,
mime: file.type,
size: file.size,
createdAt: Date.now(),
folderId: openFolderId,
};
S.images.push(im);
await persist(im);
saveImageToDisk(im).catch(() => {});
n++;
}
renderFolderPage();
renderFolders();
if (n) toast('اتضاف ' + n + ' صورة.');
}
function openPick() {
const dlg = document.getElementById('pickDlg');
const list = document.getElementById('pickList');
const free = S.takes.filter(t => !t.folderId || t.folderId !== openFolderId);
if (!free.length) { toast('مفيش تسجيلات تانية تضيفها.'); return; }
list.innerHTML = free.map(t =>
'<label class="pickrow"><input type="checkbox" value="' + t.id + '">' +
'<span>' + escHtml(t.name) + '</span><span style="color:#8a94a6;font-size:11px">' + itemKind(t) + ' · ' + fmt(t.duration || 0) + ' · ' + mb(t.size || 0) + ' MB</span></label>'
).join('');
if (!dlg.open) dlg.showModal();
}
function downloadItem(it) {
const base = (it.name || 'file').replace(/\s+/g, '-');
const saved = [];
const save = (blob, ext) => {
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = base + '.' + ext;
document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(a.href), 4000);
saved.push(base + '.' + ext);
};
if (it.kind === 'image') {
save(it.blob, (it.mime || 'image/png').split('/')[1] || 'png');
toast('اتحمّل: ' + saved.join(' + '), 6000);
return;
}
toast('بيصدّر… استنى ثانية.', 2500);
setTimeout(() => {
if (it.videoBlob) save(it.videoBlob, it.videoBlob.type.includes('mp4') ? 'mp4' : 'webm');
if (it.audioBlob) setTimeout(() => {
save(it.audioBlob, it.audioBlob.type.includes('mp4') ? 'm4a' : 'webm');
toast('اتحمّل: ' + saved.join(' + ') + (saved.length > 1 ? ' — لو المتصفح منع التاني، اسمح بالتحميل المتعدد.' : ''), 7000);
}, 500);
else toast('اتحمّل: ' + saved.join(' + '), 6000);
}, 60);
}
function buildFolderManifest() {
const f = currentFolder();
if (!f) return null;
const items = folderItems(f.id).map(it => ({
id: it.id,
name: it.name,
kind: it.kind === 'image' ? 'image' : 'take',
type: it.kind === 'image' ? it.mime : (it.videoBlob ? it.videoBlob.type : (it.audioBlob ? it.audioBlob.type : '')),
size: it.size || 0,
duration: it.kind === 'image' ? null : Number((it.duration || 0).toFixed(2)),
createdAt: new Date(it.createdAt || Date.now()).toISOString(),
hasVideo: !!it.videoBlob,
hasAudio: !!it.audioBlob,
}));
return {
folder: f.name,
folderId: f.id,
createdAt: new Date().toISOString(),
itemCount: items.length,
totalBytes: items.reduce((n, x) => n + x.size, 0),
items,
};
}
function showManifest() {
const m = buildFolderManifest();
if (!m) return;
const dlg = document.getElementById('manDlg');
const pre = document.getElementById('manPre');
const txt = JSON.stringify(m, null, 2);
if (pre) pre.textContent = txt;
if (dlg && !dlg.open) dlg.showModal();
}
function saveManifest() {
const m = buildFolderManifest();
if (!m) return;
const blob = new Blob([JSON.stringify(m, null, 2)], { type: 'application/json' });
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = (m.folder || 'folder').replace(/\s+/g, '-') + '-manifest.json';
document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(a.href), 4000);
toast('نزّل المانيفست (' + m.itemCount + ' عنصر).');
}
function initFolders() {
const nf = document.getElementById('newFolder');
if (nf) nf.addEventListener('click', newFolder);
const back = document.getElementById('foldBack');
if (back) back.addEventListener('click', backFromFolder);
const name = document.getElementById('foldName');
if (name) {
name.addEventListener('change', () => renameFolder(name.value));
name.addEventListener('blur', () => renameFolder(name.value));
name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { name.blur(); } });
}
const addTake = document.getElementById('foldAddTake');
if (addTake) addTake.addEventListener('click', openPick);
const addImg = document.getElementById('foldAddImg');
const imgInput = document.getElementById('foldImgInput');
if (addImg && imgInput) {
addImg.addEventListener('click', () => imgInput.click());
imgInput.addEventListener('change', () => { addImagesToFolder([...imgInput.files]); imgInput.value = ''; });
}
const man = document.getElementById('foldManifest');
if (man) man.addEventListener('click', showManifest);
const mc = document.getElementById('manCopy');
if (mc) mc.addEventListener('click', () => {
const pre = document.getElementById('manPre');
copyText(pre ? pre.textContent : '');
toast('اتنسخ المانيفست.');
});
const md = document.getElementById('manDl');
if (md) md.addEventListener('click', saveManifest);
const pickOk = document.getElementById('pickOk');
const pickCancel = document.getElementById('pickCancel');
if (pickOk) pickOk.addEventListener('click', async () => {
const ids = [...document.querySelectorAll('#pickList input:checked')].map(i => i.value);
document.getElementById('pickDlg').close();
if (ids.length) await addTakesToFolder(ids);
});
if (pickCancel) pickCancel.addEventListener('click', () => document.getElementById('pickDlg').close());
const fb = document.getElementById('filesBtn');
if (fb) fb.addEventListener('click', openFiles);
const fback = document.getElementById('filesBack');
if (fback) fback.addEventListener('click', closeFiles);
const fnew = document.getElementById('filesNew');
if (fnew) fnew.addEventListener('click', newFolder);
const grid = document.getElementById('filesGrid');
if (grid) grid.addEventListener('click', (ev) => {
const ren = ev.target.closest('[data-foldren]');
if (ren) { ev.stopPropagation(); const fid = ren.dataset.foldren; const f = S.folders.find(x => x.id === fid); if (f) askName('اسم الفولدر', f.name, async (v) => { const nm = (v || '').trim(); if (!nm) return; f.name = nm; await persistFolder(f); renderFolders(); renderTakes(); if (openFolderId === f.id) { const inp = document.getElementById('foldName'); if (inp) inp.value = nm; } toast('اتغير اسم الفولدر.', 3500); }); return; }
const del = ev.target.closest('[data-folddel]');
if (del) { ev.stopPropagation(); deleteFolder(del.dataset.folddel); return; }
const card = ev.target.closest('[data-fold]');
if (card) openFolder(card.dataset.fold);
});
const tf = document.getElementById('takeFoldList');
if (tf) tf.addEventListener('click', async (ev) => {
const b = ev.target.closest('[data-pickfold]');
if (!b) return;
const dlg = document.getElementById('takeFoldDlg');
const takeId = dlg.dataset.take;
dlg.close();
await assignTakeFolder(takeId, b.dataset.pickfold);
});
const tfc = document.getElementById('takeFoldCancel');
if (tfc) tfc.addEventListener('click', () => document.getElementById('takeFoldDlg').close());
const wrap = document.getElementById('foldTableWrap');
if (wrap) {
wrap.addEventListener('click', async (ev) => {
const dl = ev.target.closest('[data-dl]');
if (dl) { const it = [...S.takes, ...S.images].find(x => x.id === dl.dataset.dl); if (it) downloadItem(it); return; }
const rm = ev.target.closest('[data-rm]');
if (rm) {
const it = [...S.takes, ...S.images].find(x => x.id === rm.dataset.rm);
if (it) { it.folderId = null; await persist(it); renderFolderPage(); renderFolders(); }
}
});
wrap.addEventListener('change', async (ev) => {
const inp = ev.target.closest('[data-rename]');
if (!inp) return;
const it = [...S.takes, ...S.images].find(x => x.id === inp.dataset.rename);
if (!it) return;
it.name = inp.value.trim() || it.name;
await persist(it);
renderTakes(); renderFolderPage(); renderFolders();
});
}
const imgs = document.getElementById('foldImgs');
if (imgs) imgs.addEventListener('click', async (ev) => {
const rm = ev.target.closest('[data-imgrm]');
if (!rm) return;
const im = S.images.find(x => x.id === rm.dataset.imgrm);
if (im) { im.folderId = null; await persist(im); renderFolderPage(); renderFolders(); }
});
}
document.addEventListener('keydown', (ev) => {
if (ev.key !== 'Escape') return;
if (document.querySelector('dialog[open]')) return;
const fp = document.getElementById('folderPage');
const flp = document.getElementById('filesPage');
if (fp && !fp.hidden) { backFromFolder(); return; }
if (flp && !flp.hidden) { closeFiles(); return; }
});
window.__studio = {
setSwap, pickScreen, stopScreen, showManifest, openFiles, closeFiles, backFromFolder, pickDiskRoot, saveTakeToDisk, DISK, loadDiskRoot, backToCamera, refitCanvas, closeSettings, newFolder, openFolder, closeFolder, addTakesToFolder, addImagesToFolder, buildFolderManifest, S, S, beginRecording, cutTake, startRecording, stopRecording, openDevices, buildExport, startRename, getSelected, sliceWebm, findClusters };
document.addEventListener('DOMContentLoaded', init);
})();
