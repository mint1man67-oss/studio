/* استوديو نعنع — الجزء ٢ من ٢ (المصدر المقروء). ده تكملة app.src.js — البناء بيجمع الملفين: ./build.sh */
/* ---------- ربط الواجهة ---------- */
function bind() {
el.modeBtns.forEach(b => b.addEventListener('click', async () => {
if (S.recording) { toast('مش هينفع تبدّل المصدر و انت بتسجّل. وقّف التسجيل الأول و بعدين بدّل.', 6000); return; }
const prev = S.mode;
S.mode = b.dataset.mode;
if (prev === 'screen' && S.mode !== 'screen') { stopScreen(); }
if (prev === 'screen' && S.mode === 'both') { setTimeout(() => toast('وضع «الاتنين مع بعض» = فيديو + صوت بس. الشاشة مش بتتسجل فيه، فقفلت المشاركة.', 9000), 400); }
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
if (el.spdBtn) el.spdBtn.addEventListener('click', () => {
const steps = [0.5, 1, 1.5, 2];
const i = steps.indexOf(Number(S.speed) || 1);
S.speed = steps[(i + 1) % steps.length];
el.spdBtn.textContent = String(S.speed).replace('.5', '٫5') + '×';
try { localStorage.setItem('speed', String(S.speed)); } catch (e) {}
if (S.playing) { const at = currentPlayTime(); stopPlayback(); S.view.playhead = at; togglePlay(); }
toast('سرعة التشغيل: ' + S.speed + '×', 2500);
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
if (el.presetSave) el.presetSave.addEventListener('click', savePreset);
if (el.pipWinBtn) {
if ('documentPictureInPicture' in window) { el.pipWinBtn.hidden = false; el.pipWinBtn.addEventListener('click', togglePipWindow); }
else { el.pipWinBtn.hidden = true; el.pipWinBtn.title = 'متصفحك مش بيدعم النافذة العائمة'; }
}
renderPresets();
if (el.backupBtn) el.backupBtn.addEventListener('click', downloadBackup);
if (el.restoreBtn && el.restoreFile) {
el.restoreBtn.addEventListener('click', () => el.restoreFile.click());
el.restoreFile.addEventListener('change', async () => {
const f = el.restoreFile.files && el.restoreFile.files[0];
if (!f) return;
try { await restoreBackup(f); } catch (e) { toast('الملف مش مقروء: ' + e.message, 7000); }
el.restoreFile.value = '';
});
}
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
function isTypingTarget(t) {
if (!t || !t.tagName) return false;
const tag = t.tagName;
if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
if (t.isContentEditable) return true;
try { if (t.closest && t.closest('dialog[open]')) return true; } catch (e) {}
return false;
}
document.addEventListener('keydown', (ev) => {
/* مفيش أي اختصار و انت بتكتب: مسافة أو غيره جوه الورقة أو أي خانة كتابة */
if (isTypingTarget(ev.target)) return;
if (ev.key === 'Escape') { toggleFull(false); }
if (ev.key === 'Escape' && S.playing) stopPlayback();
if (ev.key === 'Escape' && el.setPage && !el.setPage.hidden) { closeSettings(); return; }
if (ev.key === 'Escape' && S.selectedId && !S.recording && !document.querySelector('dialog[open]')) backToCamera();
if (ev.code === 'Space') {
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
window.addEventListener('resize', () => { refitCanvas(); try { syncCamFrame(); } catch (e) {} });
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
if (el.spdBtn) el.spdBtn.textContent = String(S.speed || 1) + '×';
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
PART: 8 * 1024 * 1024,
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
inp.className = 'nminput'; inp.value = t.name; inp.dir = 'ltr'; inp.style.textAlign = 'right'; inp.style.direction = 'ltr';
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
requestAnimationFrame(() => { try { refitCanvas(); syncCamFrame(); } catch (e) {} });
}
el.fsBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFull(); });
/* ---------- إظهار المسارات حسب الوضع ---------- */
function applyMode() {
document.body.classList.toggle('audio-mode', S.mode === 'audio');
requestAnimationFrame(() => { try { syncCamFrame(); } catch (e) {} });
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
dragH = k; try { h.setPointerCapture(ev.pointerId); } catch (e) {} ev.stopPropagation(); ev.preventDefault();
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
'<button data-act="upload">ارفع على درايف</button>' +
'<button data-act="sheet">الورقة</button>' +
(hasV ? '<button data-act="video">الفيديو لوحده</button>' : '') +
(hasA ? '<button data-act="audio">الصوت لوحده</button>' : '') +
'<button data-act="note">ملاحظة على التسجيل</button>' +
'<button data-act="montage">افتح في المونتاج</button>' +
'<button data-act="rename">غيّر الاسم</button>';
const r = anchor.getBoundingClientRect();
el.menu.style.maxHeight = '';
el.menu.style.left = Math.max(8, Math.min(window.innerWidth - 190, r.left - 130)) + 'px';
el.menu.classList.add('show');
el.menu.dataset.id = id;
/* flip + clamp: القائمة تفضل جوه الشاشة و تتسكرول لو طويلة */
el.menu.style.display = 'block';
const mh = el.menu.offsetHeight, vh = window.innerHeight;
let top = r.bottom + 6;
if (top + mh > vh - 8) top = r.top - mh - 6;
if (top < 8) top = 8;
if (top + mh > vh - 8) el.menu.style.maxHeight = Math.max(140, vh - top - 10) + 'px';
el.menu.style.top = top + 'px';
el.menu.style.display = '';
}
el.menu.addEventListener('click', (ev) => {
const b = ev.target.closest('button'); if (!b) return;
const id = el.menu.dataset.id;
el.menu.classList.remove('show');
if (b.dataset.act === 'rename') return startRename(id);
if (b.dataset.act === 'note') {
const t = S.takes.find(x => x.id === id);
askName('ملاحظة على التسجيل', (t && t.note) || '', async (v) => {
if (!t) return;
t.note = (v || '').trim();
await persist(t);
renderTakes();
toast(t.note ? 'اتحفظت الملاحظة.' : 'اتشالت الملاحظة.', 3500);
}, 'اكتب ملاحظة قصيرة على التسجيل');
return;
}
if (b.dataset.act === 'upload') { uploadTake(id); return; }
if (b.dataset.act === 'sheet') { openSheet(id); return; }
if (b.dataset.act === 'montage') { const w = window.open('editor.html?take=' + encodeURIComponent(id), 'studio_montage'); if (w) { try { w.focus(); } catch (e) {} } toast('فتحت المونتاج.', 4000); return; }
downloadTake(id, b.dataset.act);
});
document.addEventListener('click', (ev) => {
if (!ev.target.closest('#menu') && !ev.target.closest('[data-menu]')) el.menu.classList.remove('show');
});
/* ---------- الورقة: عنوان + نص + صور جوه النص ---------- */
let sheetTake = null, sheetTimer = 0, sheetRange = null;
function openSheet(id) {
const t = S.takes.find(x => x.id === id);
if (!t || !el.sheetDlg) return;
sheetTake = t;
const sh = t.sheet || { title: '', html: '' };
el.sheetTitle.value = sh.title || '';
el.sheetBody.innerHTML = sh.html || '';
if (el.sheetSaved) el.sheetSaved.textContent = '';
sheetRange = null;
try { el.sheetDlg.showModal(); } catch (e) { el.sheetDlg.setAttribute('open', ''); }
}
function sheetFlush() {
if (!sheetTake) return Promise.resolve(false);
clearTimeout(sheetTimer);
sheetTake.sheet = { title: el.sheetTitle.value || '', html: el.sheetBody.innerHTML || '' };
return persist(sheetTake).then(ok => { if (el.sheetSaved) el.sheetSaved.textContent = ok ? 'اتحفظ' : 'مش اتحفظ'; renderTakes(); return ok; });
}
function sheetSave() {
if (!sheetTake) return;
sheetTake.sheet = { title: el.sheetTitle.value || '', html: el.sheetBody.innerHTML || '' };
if (el.sheetSaved) el.sheetSaved.textContent = 'بيتحفظ…';
clearTimeout(sheetTimer);
sheetTimer = setTimeout(() => { sheetFlush(); }, 1000);
}
function rememberSheetRange() {
try {
const sel = window.getSelection();
if (!sel || !sel.rangeCount) return;
const r = sel.getRangeAt(0);
if (el.sheetBody.contains(r.commonAncestorContainer)) sheetRange = r.cloneRange();
} catch (e) {}
}
function insertSheetImage(file) {
try {
const url = URL.createObjectURL(file);
const img = new Image();
img.onload = () => {
const max = 1600;
let w = img.naturalWidth || 800, h = img.naturalHeight || 600;
if (w > max || h > max) { const k = Math.min(max / w, max / h); w = Math.round(w * k); h = Math.round(h * k); }
const c = document.createElement('canvas');
c.width = Math.max(1, w); c.height = Math.max(1, h);
c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
const data = c.toDataURL('image/jpeg', 0.8);
try { URL.revokeObjectURL(url); } catch (e) {}
const im = document.createElement('img');
im.src = data;
el.sheetBody.focus();
const sel = window.getSelection();
if (sheetRange && sel) { try { sel.removeAllRanges(); sel.addRange(sheetRange); } catch (e) {} }
if (sel && sel.rangeCount) {
const r = sel.getRangeAt(0);
r.deleteContents();
r.insertNode(im);
r.setStartAfter(im); r.collapse(true);
sel.removeAllRanges(); sel.addRange(r);
} else { el.sheetBody.appendChild(im); }
sheetSave();
};
img.onerror = () => toast('مش قادر أقرا الصورة دي.', 5000);
img.src = url;
} catch (e) { toast('مش قادر أضيف الصورة: ' + e.message, 6000); }
}
if (el.sheetTitle) el.sheetTitle.addEventListener('input', sheetSave);
if (el.sheetBody) {
el.sheetBody.addEventListener('input', () => { rememberSheetRange(); sheetSave(); });
el.sheetBody.addEventListener('keyup', rememberSheetRange);
el.sheetBody.addEventListener('mouseup', rememberSheetRange);
el.sheetBody.addEventListener('blur', rememberSheetRange);
}
if (el.sheetImgBtn && el.sheetImgFile) {
el.sheetImgBtn.addEventListener('click', () => { rememberSheetRange(); el.sheetImgFile.click(); });
el.sheetImgFile.addEventListener('change', () => {
const f = el.sheetImgFile.files && el.sheetImgFile.files[0];
el.sheetImgFile.value = '';
if (f) insertSheetImage(f);
});
}
if (el.sheetClose) el.sheetClose.addEventListener('click', async () => { await sheetFlush(); try { el.sheetDlg.close(); } catch (e) {} });
/* ---------- الرفع على درايف نعنع (Cloudflare Worker) ---------- */
const UP = { base: 'https://studio-upload.mint1man67.workers.dev', key: 'b3a2100140bc9a34d3dd463e861de9145d86cbb0cc583e12' };
function upErr(r) {
const e = new Error((r && r.message) || 'الرفع فشل.');
e.code = r && r.error;
return e;
}
async function uploadBlob(blob, name, onProgress) {
const st = await fetch(UP.base + '/api/upload/start', {
method: 'POST',
headers: { 'content-type': 'application/json', 'x-studio-key': UP.key },
body: JSON.stringify({ name: name, size: blob.size, mimeType: blob.type || 'video/webm' })
}).then(r => r.json());
if (!st || !st.ok) throw upErr(st);
const session = st.sessionUrl, chunkBytes = st.chunkBytes || 8388608, total = blob.size;
let offset = 0, res = null;
while (offset < total) {
const end = Math.min(total, offset + chunkBytes);
const url = UP.base + '/api/upload/chunk?session=' + encodeURIComponent(session) + '&offset=' + offset + '&total=' + total;
res = await new Promise((resolve, reject) => {
const xhr = new XMLHttpRequest();
xhr.open('POST', url, true);
xhr.setRequestHeader('x-studio-key', UP.key);
xhr.responseType = 'text';
xhr.upload.onprogress = (ev) => {
if (onProgress && ev.lengthComputable) onProgress(Math.min(1, (offset + ev.loaded) / total));
};
xhr.onload = () => {
let j = null;
try { j = JSON.parse(xhr.responseText || '{}'); } catch (e) { j = null; }
if (!j) return reject(upErr({ message: 'رد غير مفهوم من السيرفر (' + xhr.status + ').' }));
resolve(j);
};
xhr.onerror = () => reject(upErr({ message: 'الرفع اتقطع. اتأكد من النت و جرّب تاني.' }));
xhr.onabort = () => reject(upErr({ message: 'الرفع اتلغى.' }));
xhr.send(blob.slice(offset, end));
});
if (!res || !res.ok) throw upErr(res);
offset = end;
if (onProgress) onProgress(offset / total);
if (res.done) break;
}
return (res && res.file) ? res.file : null;
}
async function uploadTake(id) {
const t = S.takes.find(x => x.id === id);
if (!t) return;
const blob = t.videoBlob || t.audioBlob;
if (!blob) return toast('مفيش ملف أرفعه.', 5000);
if (S.uploading) return toast('في رفع شغال خلاص، استنى يخلص.', 5000);
const base = safeName(t.name);
const ext = blob.type.includes('mp4') ? 'mp4' : (blob.type.includes('wav') ? 'wav' : 'webm');
const name = base + '.' + ext;
S.uploading = true;
setExportProgress(0.02, 'بيبدأ الرفع…');
try {
const file = await uploadBlob(blob, name, f => setExportProgress(Math.max(0.02, f), 'بيرفع ' + Math.round(f * 100) + '٪'));
setExportProgress(1, '');
const link = file && file.downloadUrl ? file.downloadUrl : '';
if (file && file.size) { t.outSize = file.size; try { await persist(t); } catch (e) {} renderTakes(); }
if (link) { try { await navigator.clipboard.writeText(link); } catch (e) {} }
toast('اترفع على درايف نعنع: ' + name + (link ? ' — اللينك اتنسخ.' : ''), 12000);
setTimeout(() => setExportProgress(null), 2500);
} catch (e) {
setExportProgress(null);
let msg = (e && e.message) ? e.message : 'الرفع فشل.';
if (e && e.code === 'too_large') msg = 'الملف أكبر من ٤٠٠ ميجا.';
toast(msg + ' — جرّب تاني من القائمة.', 12000);
} finally {
S.uploading = false;
}
}
async function downloadTake(id, which) {
const t = S.takes.find(x => x.id === id);
if (!t) return;
if (which === 'one') {
const blob = t.videoBlob || t.audioBlob;
if (!blob) return toast('مفيش ملف أصدّره.');
if (blob.size && t.outSize !== blob.size) { t.outSize = blob.size; try { await persist(t); renderTakes(); } catch (e) {} }
const base = safeName(t.name);
const ext = blob.type.includes('mp4') ? 'mp4' : (blob.type.includes('wav') ? 'wav' : 'webm');
setExportProgress(0.35, 'بيجهّز الملف…');
saveBlob(blob, base + '.' + ext);
setTimeout(() => setExportProgress(1, ''), 150);
toast('اتحمّل ملف واحد جاهز للشير: ' + base + '.' + ext + ' · ' + (blob.size >= 1048576 ? (blob.size / 1048576).toFixed(1) + ' ميجا' : Math.round(blob.size / 1024) + ' كيلو'), 9000);
setTimeout(() => setExportProgress(null), 2200);
return;
}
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
setExportProgress(1, '');
setTimeout(() => setExportProgress(null), 2200);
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
function askName(title, def, onOk, ph) {
if (!el.nameDlg || !el.nameDlg.showModal) { const v = prompt(title, def || ''); if (v !== null) onOk(v); return; }
if (el.nameDlgTitle) el.nameDlgTitle.textContent = title;
if (el.nameDlgInput) { el.nameDlgInput.value = def || ''; el.nameDlgInput.placeholder = ph || 'اكتب هنا'; }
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
