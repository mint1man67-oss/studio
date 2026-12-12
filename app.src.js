/* استوديو نعنع — الجزء ١ من ٢ (المصدر المقروء). الجزء ٢ في app.src.part2.js، و البناء بيجمعهم: ./build.sh */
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
recBtn: $('#recBtn'), stopBtn: $('#stopBtn'), playBtn: $('#playBtn'), pauseBtn: $('#pauseBtn'), usageTxt: $('#usageTxt'), toastMsg: $('#toastMsg'), toastUndo: $('#toastUndo'), delDlg: $('#delDlg'), delName: $('#delName'), delYes: $('#delYes'), delNo: $('#delNo'), gridBtn: $('#gridBtn'), shotBtn: $('#shotBtn'), retryDev: $('#retryDev'), pipWinBtn: $('#pipWinBtn'), presetRow: $('#presetRow'), presetSave: $('#presetSave'), backupBtn: $('#backupBtn'), restoreBtn: $('#restoreBtn'), restoreFile: $('#restoreFile'), cursorChk: $('#cursorChk'), brSel: $('#brSel'), micTestBtn: $('#micTestBtn'), toastBar: $('#toastBar'), trimHint: $('#trimHint'), nameDlg: $('#nameDlg'), nameDlgInput: $('#nameDlgInput'), nameDlgTitle: $('#nameDlgTitle'), nameDlgYes: $('#nameDlgYes'), nameDlgNo: $('#nameDlgNo'), takeSearch: $('#takeSearch'), takeType: $('#takeType'), takeSort: $('#takeSort'), gridOv: $('#gridOv'), spdBtn: $('#spdBtn'), nameTpl: $('#nameTpl'), recovDlg: $('#recovDlg'), recovInfo: $('#recovInfo'), recovYes: $('#recovYes'), recovNo: $('#recovNo'), sheetDlg: $('#sheetDlg'), sheetTitle: $('#sheetTitle'), sheetBody: $('#sheetBody'), sheetSaved: $('#sheetSaved'), sheetImgBtn: $('#sheetImgBtn'), sheetImgFile: $('#sheetImgFile'), sheetClose: $('#sheetClose'),
tcode: $('#tcode'), upload: $('#upload'),
takesList: $('#takesList'), takesCount: $('#takesCount'),
camSel: $('#camSel'), micSel: $('#micSel'), lv: $$('#lv i'),
srvBar: $('#srvBar'), srvTxt: $('#srvTxt'),
toast: $('#toast'),
ghDlg: $('#ghDlg'), ghToken: $('#ghToken'), ghRepo: $('#ghRepo'), ghMsg: $('#ghMsg'),
fsBtn: $('#fsBtn'), trkVideo: $('[data-trk="video"]'), trkAudio: $('[data-trk="audio"]'), trimov: $('#trimov'), dimA: $('#dimA'), dimB: $('#dimB'), tsel: $('#tsel'), trimInfo: $('#trimInfo'), menu: $('#menu'),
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
try { setTimeout(syncCamFrame, 0); } catch (e) {}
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
if (n === 'NotAllowedError' || n === 'SecurityError') return 'المتصفح رفض الإذن. دوس على أيقونة الكاميرا/الشاشة جنب العنوان و اختار السماح، و جرّب تاني.';
if (n === 'InvalidStateError') return 'ويندوز أو المتصفح مانع مشاركة الشاشة. افتح إعدادات المتصفح ← الخصوصية و الأمان ← إذن الشاشة، أو جرّب تختار نافذة بدل الشاشة الكاملة.';
if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return 'مفيش كاميرا/مايك متوصل. وصّل الجهاز و جرّب تاني.';
if (n === 'NotReadableError' || n === 'TrackStartError') return 'الجهاز مشغول في تطبيق تاني. اقفل التطبيق التاني و جرّب.';
if (n === 'OverconstrainedError') return 'الجهاز المختار مش موجود. اختار جهاز تاني من القائمة.';
if (n === 'AbortError') return 'اتلغى اختيار الشاشة.';
return 'مش قادر أفتح الكاميرا/الشاشة. جرّب تاني، و لو كرر، اقفل التاب و افتحه من جديد.';
}
async function openCamOnly() {
if (S.camStream && S.camStream.getVideoTracks().some(t => t.readyState === 'live')) return;
const c = constraints();
S.camStream = await navigator.mediaDevices.getUserMedia({ video: c.video, audio: false });
el.video.srcObject = S.camStream;
try { setTimeout(syncCamFrame, 0); } catch (e) {}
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
if (el.lv) el.lv.forEach((seg, i) => {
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
if (!hasMic) { silentSince = 0; return; }
const quiet = rms < 0.006;
const now = performance.now();
if (quiet) { if (!silentSince) silentSince = now; }
else silentSince = 0;
/* مفيش أي تحذير على الشاشة: تحذير المايك مكانه «اختبر المايك» في الإعدادات بس */
if (!quiet && S.micStream && S.micStream.getAudioTracks().length) {
const st = document.getElementById('statusTxt');
if (st && /المايك مش واصل/.test(st.textContent)) setStatus('الكاميرا و المايك جاهزين', 'ok');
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
if (e && e.name === 'NotAllowedError') toast('اتلغى اختيار الشاشة. لو المتصفح رفض الإذن: دوس على أيقونة الكاميرا/الشاشة جنب العنوان و اختار السماح، و جرّب تاني.', 9000);
else toast(explain(e), 10000);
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
/* نضّف دايمًا: مفيش شاشة = مفيش كلاس و مفيش مربع، و مفيش أي برواز شبح */
if (el.stage) el.stage.classList.remove('has-screen');
try { const fb = document.getElementById('camFrame'); if (fb) fb.classList.remove('show'); } catch (e) {}
COMP.camDrawRect = null;
try { setTimeout(syncCamFrame, 0); } catch (e) {}
if (el.idle) el.idle.style.display = '';
}
/* ---------- تركيب الشاشة + الكاميرا ---------- */
/* مصدر واحد للبرواز: نفس صورة pr-face اللي الـoverlay بيستخدمها */
const PIP_FRAME_URI = 'frame-pr.svg';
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
/* البرواز مربوط بمستطيل الـPiP نفسه لما يكون ظاهر — مش بحسابات الكانفس */
const pipEl = document.getElementById('pipBox');
if (pipEl && pipEl.classList.contains('show')) {
const pr = pipEl.getBoundingClientRect();
if (pr.width > 8 && pr.height > 8) return { x: pr.left - st.left, y: pr.top - st.top, w: pr.width, h: pr.height };
}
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
/* على الشاشات الضيقة نسيب شريط فوق للشارة (1080p) عشان ما تقعدش على البرواز */
const padTop = (window.innerWidth <= 1100) ? 58 : 0;
const availH = Math.max(60, st.height - padTop);
const fw = Math.min(st.width, availH * 16 / 9);
const fh = fw * 9 / 16;
return { x: (st.width - fw) / 2, y: padTop + (availH - fh) / 2, w: fw, h: fh, full: true };
}
function syncCamFrame() {
const box = document.getElementById('camFrame');
if (!box) return;
if (!CAM_FRAME.src) { box.classList.remove('show'); return; }
if (!S.camStream && !S.screenStream) { box.classList.remove('show'); return; }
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
catch (e) { toast('مش قادر أبدأ التسجيل. جرّب تقفل التاب و تفتحه تاني، أو جرّب Chrome.', 9000); return; }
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
if (max < 0.01) {
const lb = micLabelNow();
const hint = /WO ?Mic/i.test(lb)
? 'الصوت اللي اتسجل ساكت خالص. أنت مختار WO Mic: افتح تطبيق WO Mic على الموبايل و اعمله Connect، و جرّب تاني.'
: (lb ? 'الصوت اللي اتسجل ساكت خالص. اتأكد إن «' + lb + '» متوصل و مش مكتوم، و جرّب تاني.'
: 'الصوت اللي اتسجل ساكت خالص. اتأكد إن المايك متوصل و مش مكتوم، و جرّب تاني.');
toast(hint, 9000);
}
setTimeout(() => URL.revokeObjectURL(url), 12000);
};
} catch (e) { toast(explain(e), 8000); }
}
function tickStats() {
if (!S.recording) return;
S.statTicks = (S.statTicks || 0) + 1;
if (S.statTicks % 10 === 0 && navigator.storage && navigator.storage.estimate) {
navigator.storage.estimate().then((e) => {
const u = e.usage || 0, q = e.quota || 0;
if (q && u / q > 0.9 && !S.quotaWarned) {
S.quotaWarned = true;
toast('مساحة المتصفح قربت تخلص (' + Math.round(u / q * 100) + '%). نزّل التسجيلات أو امسحها دلوقتي — التسجيل الجاري ممكن مايتحفظش.', 12000);
}
}).catch(() => {});
}
try {
const t = ((S.paused ? S.pauseAt : performance.now()) - S.startedAt) / 1000;
const bytes = S.chunks.video.reduce((a, b) => a + b.size, 0) + S.chunks.audio.reduce((a, b) => a + b.size, 0);
const base = el.chip && el.chip.dataset.base ? el.chip.dataset.base : (el.chip ? el.chip.textContent : '');
if (el.chip) { if (!el.chip.dataset.base) el.chip.dataset.base = base; el.chip.textContent = base + ' · ' + fmt(t) + ' · ' + (bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' ميجا' : Math.max(0, Math.round(bytes / 1024)) + ' كيلو'); }
} catch (e) {}
}
async function togglePipWindow() {
if (!('documentPictureInPicture' in window)) return toast('متصفحك مش بيدعم صورة داخل صورة. جرّب Chrome أو Edge حديث.', 7000);
if (S.pipWin) { try { S.pipWin.close(); } catch (e) {} S.pipWin = null; toast('قفلت النافذة العائمة.', 3000); return; }
try {
const w = await window.documentPictureInPicture.requestWindow({ width: 480, height: 300 });
w.document.body.style.cssText = 'margin:0;background:#05080c;display:grid;place-items:center;overflow:hidden';
const wrap = w.document.createElement('div');
wrap.style.cssText = 'position:relative;width:100%;aspect-ratio:16/9;background:#000';
const v = w.document.createElement('video');
v.autoplay = true; v.muted = true; v.playsInline = true;
v.style.cssText = 'position:absolute;left:12%;top:10%;width:76%;height:76%;object-fit:contain;background:#000';
if (S.camStream) { try { v.srcObject = S.camStream; v.play().catch(() => {}); } catch (e) {} }
const f = w.document.createElement('img');
f.alt = '';
f.src = CAM_FRAME.src || '';
f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
wrap.appendChild(v);
wrap.appendChild(f);
w.document.body.appendChild(wrap);
S.pipWin = w;
w.addEventListener('pagehide', () => { S.pipWin = null; });
toast('المعاينة بقت في نافذة عائمة فوق أي حاجة. التسجيل بيكمل عادي.', 6000);
} catch (e) { toast('مش قادر أفتح النافذة العائمة. جرّب تدوس على الزرار تاني.', 7000); }
}
function getPresets() {
try { return JSON.parse(localStorage.getItem('presets') || '[]') || []; } catch (e) { return []; }
}
function applyPreset(p) {
if (!p) return;
if (p.mode) { S.mode = p.mode; document.querySelectorAll('.modes button').forEach(b => b.classList.toggle('on', b.dataset.mode === p.mode)); }
if (p.quality) { S.quality = p.quality; localStorage.setItem('quality', p.quality); if (el.qualSel) el.qualSel.value = p.quality; }
if (p.fps) { S.fps = Number(p.fps) || 30; localStorage.setItem('fps', String(S.fps)); if (el.fpsSel) el.fpsSel.value = String(S.fps); }
if (p.screenMic !== undefined) { S.screenMic = !!p.screenMic; localStorage.setItem('screen_mic', S.screenMic ? '1' : '0'); if (el.screenMic) el.screenMic.checked = S.screenMic; }
try { applyMode(); } catch (e) {}
try { openDevices(); } catch (e) {}
toast('اتطبق القالب: ' + (p.name || 'قالب'), 4000);
}
function renderPresets() {
const box = el.presetRow;
if (!box) return;
const builtins = [
{ id: 'b1', name: 'شرح شاشة', mode: 'screen', quality: '1080', fps: 30, screenMic: true },
{ id: 'b2', name: 'فيديو كاميرا', mode: 'video', quality: 'max', fps: 30, screenMic: false },
];
const list = builtins.concat(getPresets());
box.innerHTML = list.map((p, i) => '<button type="button" class="ghbtn" data-preset="' + i + '">' + escHtml(p.name || 'قالب') + '</button>').join('');
box.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => applyPreset(list[Number(b.dataset.preset)])));
}
function savePreset() {
askName('اسم القالب', 'قالبي ' + (getPresets().length + 1), (v) => {
const nm = (v || '').trim();
if (!nm) return;
const list = getPresets();
list.push({ id: 'p' + Date.now().toString(36), name: nm, mode: S.mode, quality: S.quality, fps: S.fps, screenMic: S.screenMic });
try { localStorage.setItem('presets', JSON.stringify(list)); } catch (e) {}
renderPresets();
toast('اتحفظ القالب «' + nm + '».', 4000);
}, 'اسم القالب');
}
function backupData() {
return {
v: 1, at: new Date().toISOString(),
settings: {
fmt: S.format, fps: S.fps, quality: S.quality, countdown: S.countdown, bitrate: S.bitrate,
cursor: S.cursor, speed: S.speed, pip_corner: S.pipCorner, screen_mic: S.screenMic,
name_tpl: (localStorage.getItem('name_tpl') || '')
},
folders: S.folders.map(f => ({ id: f.id, name: f.name, createdAt: f.createdAt })),
takes: S.takes.map(t => ({ id: t.id, name: t.name, mode: t.mode, duration: t.duration, createdAt: t.createdAt, size: t.size, folderId: t.folderId || null, note: t.note || '', sheet: t.sheet || null })),
images: S.images.map(i => ({ id: i.id, name: i.name, createdAt: i.createdAt, folderId: i.folderId || null }))
};
}
function downloadBackup() {
try {
const blob = new Blob([JSON.stringify(backupData(), null, 2)], { type: 'application/json' });
const a = document.createElement('a');
a.href = URL.createObjectURL(blob);
a.download = 'studio-backup-' + stampName(new Date()) + '.json';
document.body.appendChild(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(a.href), 5000);
toast('نزّلت نسخة احتياطية (الإعدادات و الفولدرات و بيانات التسجيلات). مفيش أي توكن جواها.', 7000);
} catch (e) { toast('مش قادر أعمل النسخة: ' + e.message, 6000); }
}
async function restoreBackup(file) {
const txt = await file.text();
const d = JSON.parse(txt);
if (!d || typeof d !== 'object') throw new Error('ملف غير صالح');
const s = d.settings || {};
if (s.fmt) { S.format = s.fmt; localStorage.setItem('fmt', s.fmt); }
if (s.fps) { S.fps = Number(s.fps) || S.fps; localStorage.setItem('fps', String(S.fps)); }
if (s.quality) { S.quality = s.quality; localStorage.setItem('quality', s.quality); }
if (s.countdown !== undefined) { S.countdown = Number(s.countdown) || 0; localStorage.setItem('countdown', String(S.countdown)); }
if (s.bitrate) { S.bitrate = s.bitrate; localStorage.setItem('bitrate', s.bitrate); }
if (s.cursor) { S.cursor = s.cursor; localStorage.setItem('cursor_mode', s.cursor); }
if (s.speed) { S.speed = Number(s.speed) || 1; localStorage.setItem('speed', String(S.speed)); }
if (s.pip_corner) { S.pipCorner = s.pip_corner; localStorage.setItem('pip_corner', s.pip_corner); }
if (s.screen_mic !== undefined) { S.screenMic = !!s.screen_mic; localStorage.setItem('screen_mic', S.screenMic ? '1' : '0'); }
if (s.name_tpl !== undefined) { localStorage.setItem('name_tpl', s.name_tpl || ''); if (el.nameTpl) el.nameTpl.value = s.name_tpl || ''; }
let nf = 0, nt = 0;
const fileFolders = (d.folders || []).length;
for (const f of (d.folders || [])) {
if (!f || !f.id) continue;
if (!S.folders.some(x => x.id === f.id)) { S.folders.push({ id: f.id, name: f.name || 'فولدر', createdAt: f.createdAt || Date.now() }); nf++; }
await persistFolder(S.folders.find(x => x.id === f.id));
}
for (const m of (d.takes || [])) {
const t = S.takes.find(x => x.id === m.id);
if (!t) continue;
if (m.name) t.name = m.name;
if (m.note !== undefined) t.note = m.note;
if (m.sheet !== undefined) t.sheet = m.sheet;
t.folderId = m.folderId || null;
await persist(t); nt++;
}
renderTakes(); renderFolders();
toast('رجّعت النسخة: ' + fileFolders + ' فولدر و ' + nt + ' تسجيل (الأسماء و الملاحظات و الفولدرات). ملفات الفيديو نفسها بتفضل على جهازك.', 9000);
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
function silentWav(seconds) {
try {
const rate = 8000;
const n = Math.max(1, Math.round(rate * Math.min(600, Math.max(0.5, seconds))));
const buf = new ArrayBuffer(44 + n * 2);
const v = new DataView(buf);
const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
ws(36, 'data'); v.setUint32(40, n * 2, true);
return new Blob([buf], { type: 'audio/wav' });
} catch (e) { return null; }
}
async function finalizeTake(elapsed) {
if (S.finalizing) return;
S.finalizing = true;
try {
if (S.mode === 'screen') { try { stopScreen(); } catch (e) {} }
const videoBlob = S.chunks.video.length ? new Blob(S.chunks.video, { type: (S.recorders.find(r => r.kind === 'video') || {}).mime || 'video/webm' }) : null;
const audioBlob = S.chunks.audio.length ? new Blob(S.chunks.audio, { type: (S.recorders.find(r => r.kind === 'audio') || {}).mime || 'audio/webm' }) : null;
if (!videoBlob && !audioBlob) {
if ((elapsed || 0) > 0.4 && (S.micStream || S.screenStream)) {
audioBlob = silentWav(elapsed);
if (!audioBlob) { toast('التسجيل طلع فاضي. جرّب تاني.'); return; }
} else { toast('التسجيل طلع فاضي. جرّب تاني.'); return; }
}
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
if (el.recTime) el.recTime.textContent = '0:00';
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
if (q) {
const hay = [String(t.name || ''), String(t.note || ''), fmt(t.duration || 0), new Date(t.createdAt || Date.now()).toLocaleString('ar-EG'), new Date(t.createdAt || Date.now()).toISOString().slice(0, 10)].join(' ').toLowerCase();
if (!hay.includes(q)) return false;
}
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
<div class="tinfo"><b class="nm" data-ren="${t.id}" dir="ltr" style="display:block;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.name}</b><span>${fmt(t.duration)} · ${mb(t.size)} MB${t.outSize && t.outSize < t.size * 0.98 ? ' (بعد التصدير ' + mb(t.outSize) + ' MB)' : ''} · ${kind}${foldNameOf(t) ? ' · 📁 ' + foldNameOf(t) : ''}${t.note ? ' · 📝 ' + escHtml(String(t.note).slice(0, 40)) : ''}${(t.sheet && (t.sheet.title || t.sheet.html)) ? ' · 📄' : ''}</span></div>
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
/* تأكيد إن الصف اتشال فعلاً من IndexedDB، و إلا نمسحه تاني */
try {
if (await idbGetTake(id)) await idbDelete(id);
setTimeout(async () => { try { if (await idbGetTake(id)) await idbDelete(id); } catch (e) {} }, 1300);
} catch (e) {}
try { updateUsage(); } catch (e) {}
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
/* حماية: أي تيك اتشال من اللستة ميتكتبش تاني في الـDB بالغلط */
if (!take || !take.id || !S.takes.some(x => x.id === take.id)) return res(false);
if (!db) { toast('مش قادر أوصل لتخزين المتصفح — التسجيل مش هيتحفظ. نزّله على الجهاز و امسح تسجيلات قديمة.', 10000); return res(false); }
try {
const tx = db.transaction('takes', 'readwrite');
tx.objectStore('takes').put(take);
tx.oncomplete = () => res(true);
tx.onerror = () => {
const e = tx.error;
if (e && (e.name === 'QuotaExceededError' || e.code === 22)) toast('مساحة المتصفح خلصت! التسجيل ده مش اتحفظ. نزّل أو امسح تسجيلات قديمة و جرّب تاني.', 12000);
else toast('مش قادر أحفظ التسجيل في المتصفح' + (e && e.name ? ' (' + e.name + ')' : '') + '.', 9000);
res(false);
};
tx.onabort = tx.onerror;
} catch (e) { toast('مش قادر أحفظ التسجيل في المتصفح. جرّب تمسح تسجيلات قديمة.', 9000); res(false); }
});
}
function idbDelete(id) {
return new Promise((res) => {
if (!db) return res();
const tx = db.transaction('takes', 'readwrite');
tx.objectStore('takes').delete(id);
tx.oncomplete = () => res(true); tx.onerror = () => res(false);
});
}
function idbGetTake(id) {
return new Promise((res) => {
if (!db) return res(null);
try {
const tx = db.transaction('takes', 'readonly');
const g = tx.objectStore('takes').get(id);
g.onsuccess = () => res(g.result || null);
g.onerror = () => res(null);
} catch (e) { res(null); }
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
