/* قسم المونتاج · استوديو نعنع — محرر فيديو في المتصفح (بدون مكتبات خارجية) */
'use strict';
(function () {
  // ============================================================ helpers
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const RATIOS = { '16:9': { w: 1280, h: 720 }, '9:16': { w: 720, h: 1280 }, '1:1': { w: 1000, h: 1000 } };
  const MIN_CLIP = 0.12;
  const uid = (p) => (p || 'x') + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round3 = (v) => Math.round(v * 1000) / 1000;
  const fmt = (t) => {
    t = Math.max(0, t || 0);
    const m = Math.floor(t / 60), s = Math.floor(t % 60), d = Math.floor((t % 1) * 10);
    return m + ':' + String(s).padStart(2, '0') + '.' + d;
  };
  const fmtShort = (t) => {
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + String(s).padStart(2, '0');
  };
  const bytes = (n) => {
    if (!n) return '';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  };
  const ICON = {
    video: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="13" height="12" rx="2"/><path d="M15 11l7-4v10l-7-4"/></svg>',
    image: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>',
    audio: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v-1M8 15V9M12 18V6M16 15V9M20 12v-1"/></svg>',
    text: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 6h14M12 6v13"/></svg>',
    folder: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
  };
  const KINDNAME = { video: 'فيديو', image: 'صورة', audio: 'صوت', text: 'نص' };

  // ============================================================ DOM
  const D = {
    cv: $('#cv'), canvasBox: $('#canvasBox'), previewWrap: $('#previewWrap'), emptyHint: $('#emptyHint'),
    ratios: $('#ratios'), undo: $('#undoBtn'), redo: $('#redoBtn'),
    saveChip: $('#saveChip'), saveTxt: $('#saveTxt'), projectsBtn: $('#projectsBtn'),
    lib: $('#lib'), folders: $('#folders'), assets: $('#assets'),
    addFiles: $('#addFilesBtn'), newFolder: $('#newFolderBtn'), fileInput: $('#fileInput'),
    playBtn: $('#playBtn'), playIcon: $('#playIcon'), tCur: $('#tCur'), tDur: $('#tDur'), resChip: $('#resChip'),
    addText: $('#addTextBtn'), splitBtn: $('#splitBtn'), delBtn: $('#delBtn'),
    inspector: $('#inspector'), insBody: $('#insBody'), insEmpty: $('#insEmpty'),
    snapBtn: $('#snapBtn'), zoom: $('#zoom'),
    tlScroll: $('#tlScroll'), headcol: $('#headcol'), trackarea: $('#trackarea'),
    ruler: $('#ruler'), lanes: $('#lanes'), playhead: $('#playhead'), snapline: $('#snapline'),
    projModal: $('#projModal'), projList: $('#projList'), projNew: $('#projNew'), projClose: $('#projClose'),
    toast: $('#toast')
  };

  // ============================================================ storage (IndexedDB)
  const DB_NAME = 'nanaa-editor', DB_VER = 1;
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const rq = indexedDB.open(DB_NAME, DB_VER);
      rq.onupgradeneeded = () => {
        const d = rq.result;
        ['assets', 'blobs', 'folders', 'projects'].forEach((n) => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'k' });
      };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
    return dbp;
  }
  function st(store, mode) { return db().then((d) => d.transaction(store, mode || 'readonly').objectStore(store)); }
  function all(store) {
    return st(store).then((s) => new Promise((res, rej) => {
      const q = s.getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error);
    }));
  }
  function get(store, key) {
    return st(store).then((s) => new Promise((res, rej) => {
      const q = s.get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    }));
  }
  function put(store, val) {
    return st(store, 'readwrite').then((s) => new Promise((res, rej) => {
      const q = s.put(val); q.onsuccess = () => res(true); q.onerror = () => rej(q.error);
    }));
  }
  function del(store, key) {
    return st(store, 'readwrite').then((s) => new Promise((res, rej) => {
      const q = s.delete(key); q.onsuccess = () => res(true); q.onerror = () => rej(q.error);
    }));
  }

  // ============================================================ state
  const S = {
    proj: null, sel: null, playing: false, px: 60, snap: true,
    folder: 'all', assets: [], folders: [],
    urls: new Map(), els: new Map(), imgs: new Map(),
    hist: { undo: [], redo: [] }, saveT: 0, lastTs: 0, raf: 0,
    drag: null, ready: false, playhead: 0, inited: false
  };

  // ============================================================ project model
  function defaultTracks() {
    return [
      { id: 'v1', kind: 'video', name: 'فيديو', clips: [] },
      { id: 'v2', kind: 'image', name: 'صور', clips: [] },
      { id: 't1', kind: 'text', name: 'نصوص', clips: [] },
      { id: 'a1', kind: 'audio', name: 'صوت', clips: [] }
    ];
  }
  function newProject(name) {
    const now = Date.now();
    return {
      id: uid('p'), name: name || 'مشروع جديد', ratio: '16:9', playhead: 0,
      tracks: defaultTracks(), createdAt: now, updatedAt: now
    };
  }
  function dur() {
    let m = 0;
    if (!S.proj) return 0;
    S.proj.tracks.forEach((t) => t.clips.forEach((c) => { m = Math.max(m, c.start + (c.out - c.in)); }));
    return m;
  }
  function clipDur(c) { return Math.max(0, c.out - c.in); }
  function clipEnd(c) { return c.start + clipDur(c); }
  function trackById(id) { return S.proj.tracks.find((t) => t.id === id); }
  function findClip(trackId, clipId) {
    const t = trackById(trackId);
    if (!t) return null;
    const c = t.clips.find((x) => x.id === clipId);
    return c ? { track: t, clip: c } : null;
  }
  function selected() { return S.sel ? findClip(S.sel.trackId, S.sel.clipId) : null; }
  function allClips() {
    const out = [];
    S.proj.tracks.forEach((t) => t.clips.forEach((c) => out.push({ track: t, clip: c })));
    return out;
  }
  function activeAt(time) {
    const out = [];
    S.proj.tracks.forEach((t) => t.clips.forEach((c) => {
      if (time >= c.start - 0.001 && time < clipEnd(c) - 0.001) out.push({ track: t, clip: c });
    }));
    return out;
  }
  function asset(id) { return S.assets.find((a) => a.id === id) || null; }

  // ============================================================ history
  function snap() { return JSON.stringify(S.proj); }
  function pushUndo() {
    if (!S.proj) return;
    S.hist.undo.push(snap());
    if (S.hist.undo.length > 80) S.hist.undo.shift();
    S.hist.redo.length = 0;
    updateHistBtns();
  }
  function applySnap(s) {
    const old = S.proj;
    S.proj = JSON.parse(s);
    S.proj.updatedAt = Date.now();
    if (old && old.ratio !== S.proj.ratio) applyRatio(S.proj.ratio, true);
    if (S.sel && !findClip(S.sel.trackId, S.sel.clipId)) S.sel = null;
    renderAll();
    queueSave();
  }
  function undo() {
    if (!S.hist.undo.length) return toast('مفيش حاجة تتراجع');
    S.hist.redo.push(snap());
    applySnap(S.hist.undo.pop());
    updateHistBtns();
    toast('تراجع');
  }
  function redo() {
    if (!S.hist.redo.length) return toast('مفيش حاجة تتكرر');
    S.hist.undo.push(snap());
    applySnap(S.hist.redo.pop());
    updateHistBtns();
    toast('إعادة');
  }
  function updateHistBtns() {
    D.undo.disabled = !S.hist.undo.length;
    D.redo.disabled = !S.hist.redo.length;
  }

  // ============================================================ save / load
  function saveState(txt, cls) {
    D.saveTxt.textContent = txt;
    D.saveChip.className = 'savechip ' + (cls || '');
  }
  function queueSave() {
    if (!S.proj) return;
    saveState('بيحفظ…', 'work');
    clearTimeout(S.saveT);
    S.saveT = setTimeout(saveNow, 600);
  }
  function saveNow() {
    if (!S.proj) return Promise.resolve();
    S.proj.updatedAt = Date.now();
    S.proj.playhead = round3(S.playhead || 0);
    return put('projects', JSON.parse(JSON.stringify(S.proj)))
      .then(() => put('meta', { k: 'current', v: S.proj.id }))
      .then(() => {
        const d = new Date();
        saveState('محفوظ ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'), 'ok');
      })
      .catch(() => saveState('مش قادر يحفظ', ''));
  }

  // ============================================================ toast
  let toastT = 0;
  function toast(msg, bad) {
    D.toast.textContent = msg;
    D.toast.className = 'toast on' + (bad ? ' bad' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => { D.toast.className = 'toast' + (bad ? ' bad' : ''); }, 2200);
  }

  // ============================================================ media library
  function kindOf(file) {
    const t = (file.type || '').toLowerCase();
    if (t.startsWith('video/')) return 'video';
    if (t.startsWith('image/')) return 'image';
    if (t.startsWith('audio/')) return 'audio';
    const n = (file.name || '').toLowerCase();
    if (/\.(mp4|webm|mov|m4v|mkv|avi)$/.test(n)) return 'video';
    if (/\.(png|jpe?g|gif|webp|bmp|avif)$/.test(n)) return 'image';
    if (/\.(mp3|wav|m4a|aac|ogg|opus|flac)$/.test(n)) return 'audio';
    return null;
  }

  function urlFor(a) {
    if (!a) return '';
    if (S.urls.has(a.id)) return S.urls.get(a.id);
    return '';
  }

  function loadAssetBlob(a) {
    if (S.urls.has(a.id)) return Promise.resolve(S.urls.get(a.id));
    return get('blobs', a.id).then((rec) => {
      if (!rec || !rec.blob) throw new Error('no blob');
      const u = URL.createObjectURL(rec.blob);
      S.urls.set(a.id, u);
      return u;
    });
  }

  function probe(file, kind) {
    return new Promise((res) => {
      const u = URL.createObjectURL(file);
      if (kind === 'image') {
        const im = new Image();
        im.onload = () => {
          const thumb = thumbFrom(im, im.naturalWidth, im.naturalHeight);
          URL.revokeObjectURL(u);
          res({ dur: 5, w: im.naturalWidth, h: im.naturalHeight, thumb });
        };
        im.onerror = () => { URL.revokeObjectURL(u); res({ dur: 5, w: 0, h: 0, thumb: '' }); };
        im.src = u;
      } else if (kind === 'video') {
        const v = document.createElement('video');
        v.preload = 'metadata'; v.muted = true; v.playsInline = true;
        let done = false;
        const finish = (d) => {
          if (done) return; done = true;
          const d2 = d && isFinite(d) && d > 0 ? d : 5;
          v.currentTime = Math.min(0.2, d2 / 3);
          const grab = () => {
            let thumb = '';
            try { thumb = thumbFrom(v, v.videoWidth, v.videoHeight); } catch (e) { thumb = ''; }
            URL.revokeObjectURL(u);
            res({ dur: d2, w: v.videoWidth || 0, h: v.videoHeight || 0, thumb });
          };
          v.addEventListener('seeked', grab, { once: true });
          setTimeout(() => { if (!done || !v.videoWidth) return; }, 10);
          setTimeout(() => { try { if (!v.__grabbed) { v.__grabbed = 1; grab(); } } catch (e) {} }, 1400);
        };
        v.onloadedmetadata = () => finish(v.duration);
        v.onerror = () => { done = true; URL.revokeObjectURL(u); res({ dur: 5, w: 0, h: 0, thumb: '' }); };
        v.src = u;
      } else {
        const au = document.createElement('audio');
        au.preload = 'metadata';
        au.onloadedmetadata = () => { URL.revokeObjectURL(u); res({ dur: au.duration || 5, w: 0, h: 0, thumb: waveThumb(file.name) }); };
        au.onerror = () => { URL.revokeObjectURL(u); res({ dur: 5, w: 0, h: 0, thumb: waveThumb(file.name) }); };
        au.src = u;
      }
    });
  }

  function thumbFrom(src, w, h) {
    if (!w || !h) return '';
    const cw = 220, ch = Math.max(80, Math.round(cw * (h / w)));
    const c = document.createElement('canvas'); c.width = cw; c.height = Math.min(160, ch);
    const g = c.getContext('2d');
    g.fillStyle = '#0d0f13'; g.fillRect(0, 0, c.width, c.height);
    const r = Math.min(c.width / w, c.height / h);
    const dw = w * r, dh = h * r;
    try { g.drawImage(src, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh); } catch (e) { return ''; }
    return c.toDataURL('image/jpeg', 0.72);
  }

  function waveThumb(seedTxt) {
    const c = document.createElement('canvas'); c.width = 220; c.height = 110;
    const g = c.getContext('2d');
    g.fillStyle = '#0d0f13'; g.fillRect(0, 0, 220, 110);
    let s = 0; for (let i = 0; i < (seedTxt || 'x').length; i++) s = (s * 31 + seedTxt.charCodeAt(i)) % 9973;
    g.fillStyle = '#3ddc97';
    for (let x = 6; x < 214; x += 4) {
      s = (s * 1103515245 + 12345) % 2147483647;
      const hh = 8 + (s % 70);
      g.globalAlpha = 0.55;
      g.fillRect(x, 55 - hh / 2, 2, hh);
    }
    return c.toDataURL('image/jpeg', 0.7);
  }

  function addFiles(files, folderId) {
    const list = Array.from(files || []).filter((f) => kindOf(f));
    if (!list.length) return toast('مفيش ملفات فيديو أو صور أو صوت في اللي رميته', true);
    let done = 0;
    saveState('بيضيف ملفات…', 'work');
    const fid = folderId || (S.folder !== 'all' ? S.folder : null);
    const jobs = list.map((file) => {
      const kind = kindOf(file);
      return probe(file, kind).then((info) => {
        const a = {
          id: uid('a'), name: file.name || (KINDNAME[kind] + ' ' + (S.assets.length + 1)),
          kind, dur: round3(info.dur), w: info.w, h: info.h, size: file.size,
          folderId: fid, thumb: info.thumb || '', addedAt: Date.now()
        };
        return put('assets', a)
          .then(() => put('blobs', { id: a.id, blob: file }))
          .then(() => { S.assets.push(a); done++; });
      }).catch(() => {});
    });
    return Promise.all(jobs).then(() => {
      renderAssets(); renderFolders(); queueSave();
      toast(done + ' ملف اتضاف للمكتبة');
      if (S.folder !== 'all' && fid && S.folder !== fid) { /* stay */ }
    });
  }

  function renderFolders() {
    const chips = [{ id: 'all', name: 'الكل' }].concat(S.folders.slice().sort((a, b) => a.at - b.at));
    D.folders.innerHTML = chips.map((f) => {
      const n = f.id === 'all' ? S.assets.length : S.assets.filter((a) => a.folderId === f.id).length;
      return '<button class="folder' + (S.folder === f.id ? ' on' : '') + '" data-fid="' + f.id + '" title="' + esc(f.name) + '">' +
        ICON.folder +
        '<span>' + esc(f.name) + '</span><i>' + n + '</i></button>';
    }).join('');
    $$('.folder', D.folders).forEach((b) => {
      const fid = b.dataset.fid;
      b.addEventListener('click', () => { S.folder = fid; renderFolders(); renderAssets(); });
      b.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('application/x-asset')) { e.preventDefault(); b.classList.add('drop'); } });
      b.addEventListener('dragleave', () => b.classList.remove('drop'));
      b.addEventListener('drop', (e) => {
        const id = e.dataTransfer.getData('application/x-asset');
        b.classList.remove('drop');
        if (!id) return;
        e.preventDefault(); e.stopPropagation();
        moveAsset(id, fid === 'all' ? null : fid);
      });
    });
  }

  function moveAsset(id, folderId) {
    const a = asset(id);
    if (!a) return;
    a.folderId = folderId;
    put('assets', a).then(() => { renderFolders(); renderAssets(); toast('اتنقل'); });
  }

  function renderAssets() {
    const list = S.assets.filter((a) => S.folder === 'all' || a.folderId === S.folder)
      .sort((a, b) => b.addedAt - a.addedAt);
    if (!list.length) {
      D.assets.innerHTML = '<div class="empty">المكتبة فاضية.<br>اضغط «ملفات» أو اسحب ملفات من جهازك هنا.<br><span style="color:#5d6470">الفيديوهات و الصور و الصوت بتتحفظ هنا و تفضل موجودة في أي مشروع.</span></div>';
      return;
    }
    D.assets.innerHTML = list.map((a) => {
      const th = a.thumb ? '<img src="' + a.thumb + '" alt="">' : '<span class="ph">' + ICON[a.kind] + '</span>';
      return '<div class="acard" draggable="true" data-id="' + a.id + '" title="' + esc(a.name) + '">' +
        '<div class="thumb">' + th + '</div>' +
        '<span class="badge">' + KINDNAME[a.kind] + '</span>' +
        '<button class="kill" data-kill="' + a.id + '" title="حذف من المكتبة">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<div class="meta"><div class="nm">' + esc(a.name) + '</div><div class="sub">' + fmtShort(a.dur) + ' · ' + bytes(a.size) + '</div></div>' +
        '</div>';
    }).join('');
    $$('.acard', D.assets).forEach((c) => {
      const id = c.dataset.id;
      c.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('application/x-asset', id);
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.effectAllowed = 'copy';
        c.style.opacity = '.55';
      });
      c.addEventListener('dragend', () => { c.style.opacity = '1'; });
      c.addEventListener('dblclick', () => addAssetToTimeline(id, S.playhead));
    });
    $$('.kill', D.assets).forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); removeAsset(b.dataset.kill);
    }));
  }

  function removeAsset(id) {
    const a = asset(id);
    if (!a) return;
    const used = allClips().filter((x) => x.clip.assetId === id);
    if (used.length && !confirm('الملف مستخدم في ' + used.length + ' مقطع. أحذفه من المكتبة و أشيله من التايم لاين؟')) return;
    pushUndo();
    S.proj.tracks.forEach((t) => { t.clips = t.clips.filter((c) => c.assetId !== id); });
    S.assets = S.assets.filter((x) => x.id !== id);
    const u = S.urls.get(id); if (u) { URL.revokeObjectURL(u); S.urls.delete(id); }
    S.els.delete(id);
    Promise.all([del('assets', id), del('blobs', id)]).then(() => { renderAssets(); renderFolders(); renderAll(); queueSave(); });
  }

  function newFolder() {
    const n = (prompt('اسم الفولدر الجديد:') || '').trim();
    if (!n) return;
    const f = { id: uid('f'), name: n.slice(0, 40), at: Date.now() };
    S.folders.push(f);
    put('folders', f).then(() => { S.folder = f.id; renderFolders(); renderAssets(); });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  // ============================================================ timeline render
  function tlWidth() {
    const d = Math.max(dur(), 20);
    return Math.max(700, Math.round((d + 6) * S.px));
  }
  function renderTimeline() {
    renderHeads(); renderRuler(); renderLanes();
    D.trackarea.style.width = tlWidth() + 'px';
    positionPlayhead();
    D.tDur.textContent = fmt(dur());
    D.resChip.textContent = RATIOS[S.proj.ratio].w + '×' + RATIOS[S.proj.ratio].h;
  }
  function renderHeads() {
    D.headcol.innerHTML = '<div class="headspacer"></div>' + S.proj.tracks.map((t) =>
      '<div class="thead" title="' + esc(t.name) + '">' + ICON[t.kind] +
      '<span class="tk"><b>' + esc(t.name) + '</b><i>' + KINDNAME[t.kind] + '</i></span>' +
      '<span class="cnt">' + t.clips.length + '</span></div>'
    ).join('');
  }
  function renderRuler() {
    const W = tlWidth();
    const steps = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
    let step = steps[steps.length - 1];
    for (const s of steps) { if (s * S.px >= 66) { step = s; break; } }
    let html = '';
    for (let t = 0; t * S.px <= W; t = round3(t + step)) {
      const x = Math.round(t * S.px);
      const major = Math.abs((t / step) % 5) < 0.001;
      html += '<div class="tick' + (major ? ' major' : '') + '" style="left:' + x + 'px"></div>';
      if (major || step * S.px >= 66) {
        html += '<div class="lbl" style="left:' + x + 'px">' + fmtShort(t) + '</div>';
      }
    }
    D.ruler.innerHTML = html;
  }
  function renderLanes() {
    D.lanes.innerHTML = S.proj.tracks.map((t) =>
      '<div class="lane" data-tid="' + t.id + '" data-kind="' + t.kind + '">' +
      t.clips.map((c) => clipHtml(t, c)).join('') + '</div>'
    ).join('');
    D.lanes.querySelectorAll('.lane').forEach((lane) => {
      const tid = lane.dataset.tid;
      lane.addEventListener('dragover', (e) => {
        if (!e.dataTransfer.types.includes('application/x-asset')) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
        lane.classList.add('dragover');
      });
      lane.addEventListener('dragleave', () => lane.classList.remove('dragover'));
      lane.addEventListener('drop', (e) => {
        const id = e.dataTransfer.getData('application/x-asset');
        lane.classList.remove('dragover');
        if (!id) return;
        e.preventDefault(); e.stopPropagation();
        const t = timeAt(e.clientX);
        dropAssetOnTrack(id, tid, t);
      });
      lane.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.clip')) return;
        selectClip(null);
      });
    });
    D.lanes.querySelectorAll('.clip').forEach((node) => {
      const tid = node.dataset.tid, cid = node.dataset.cid;
      node.addEventListener('pointerdown', (e) => startClipDrag(e, tid, cid, node));
    });
  }
  function clipHtml(t, c) {
    const w = Math.max(6, clipDur(c) * S.px);
    const isSel = S.sel && S.sel.trackId === t.id && S.sel.clipId === c.id;
    let bg = '';
    if (c.kind === 'text') {
      bg = 'background-image:none';
    } else {
      const a = asset(c.assetId);
      if (a && a.thumb) bg = 'background-image:url(' + a.thumb + ');background-size:auto 100%;background-repeat:repeat-x';
    }
    const label = c.kind === 'text' ? (c.text || 'نص') : (asset(c.assetId) ? asset(c.assetId).name : 'ملف ناقص');
    return '<div class="clip k-' + c.kind + (isSel ? ' sel' : '') + '" data-tid="' + t.id + '" data-cid="' + c.id + '"' +
      ' style="left:' + (c.start * S.px) + 'px;width:' + w + 'px" title="' + esc(label) + '">' +
      '<div class="fill" style="' + bg + '"></div>' +
      '<div class="lbl">' + esc(label) + '</div>' +
      '<div class="h l" data-h="l"></div><div class="h r" data-h="r"></div></div>';
  }
  function positionPlayhead() {
    D.playhead.style.left = Math.round(S.playhead * S.px) + 'px';
    D.tCur.textContent = fmt(S.playhead);
  }
  function timeAt(clientX) {
    const r = D.trackarea.getBoundingClientRect();
    return clamp((clientX - r.left) / S.px, 0, Math.max(0, tlWidth() / S.px));
  }
  function snapPoints(skipClipId) {
    const pts = [0, round3(S.playhead)];
    allClips().forEach((x) => {
      if (x.clip.id === skipClipId) return;
      pts.push(round3(x.clip.start), round3(clipEnd(x.clip)));
    });
    return pts;
  }
  function snapTime(t, skipClipId, extra) {
    if (!S.snap) return { t: t, line: null };
    const tol = 9 / S.px;
    let best = null, bd = tol;
    const pts = snapPoints(skipClipId).concat(extra || []);
    for (const p of pts) {
      const d = Math.abs(p - t);
      if (d < bd) { bd = d; best = p; }
    }
    return best == null ? { t: t, line: null } : { t: best, line: best };
  }
  function showSnapLine(v) {
    if (v == null) { D.snapline.classList.remove('on'); return; }
    D.snapline.style.left = Math.round(v * S.px) + 'px';
    D.snapline.classList.add('on');
  }

  // ============================================================ clip interactions
  function selectClip(trackId, clipId) {
    S.sel = trackId && clipId ? { trackId: trackId, clipId: clipId } : null;
    D.lanes.querySelectorAll('.clip').forEach((n) => {
      n.classList.toggle('sel', !!S.sel && n.dataset.cid === S.sel.clipId);
    });
    renderInspector();
  }

  function startClipDrag(e, tid, cid, node) {
    if (e.button !== 0) return;
    const f = findClip(tid, cid);
    if (!f) return;
    const c = f.clip;
    selectClip(tid, cid);
    const handle = e.target.dataset.h;
    const x0 = e.clientX;
    const orig = { start: c.start, in: c.in, out: c.out };
    let moved = false;
    S.drag = { mode: handle ? 'trim-' + handle : 'move', tid: tid, cid: cid, x0: x0, orig: orig, moved: false };
    node.setPointerCapture && node.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const dt = (ev.clientX - x0) / S.px;
      if (Math.abs(ev.clientX - x0) > 2) moved = true;
      if (!moved) return;
      if (!S.drag.moved) { pushUndo(); S.drag.moved = true; }
      if (S.drag.mode === 'move') {
        let ns = Math.max(0, orig.start + dt);
        const s1 = snapTime(ns, cid, [clipEnd(c) - clipDur(c)]);
        ns = Math.max(0, s1.t);
        // snap the clip's end edge too
        const s2 = snapTime(ns + clipDur(c), cid, []);
        if (s2.line != null) { ns = Math.max(0, s2.line - clipDur(c)); showSnapLine(s2.line); }
        else showSnapLine(s1.line);
        c.start = round3(ns);
      } else if (S.drag.mode === 'trim-l') {
        const maxIn = orig.out - MIN_CLIP;
        let nsIn = clamp(orig.in + dt, 0, maxIn);
        let ns = orig.start + (nsIn - orig.in);
        const s = snapTime(ns, cid, []);
        ns = s.t;
        nsIn = clamp(orig.in + (ns - orig.start), 0, maxIn);
        ns = Math.max(0, ns);
        if (ns === 0) nsIn = orig.in + (0 - orig.start);
        c.in = round3(clamp(nsIn, 0, maxIn));
        c.start = round3(Math.max(0, orig.start + (c.in - orig.in)));
        showSnapLine(s.line);
      } else {
        const a = c.assetId ? asset(c.assetId) : null;
        const maxOut = c.kind === 'text' ? 3600 : (a ? a.dur : orig.out + 3600);
        let nOut = clamp(orig.out + dt, orig.in + MIN_CLIP, maxOut);
        const endT = orig.start + (nOut - orig.in);
        const s = snapTime(endT, cid, []);
        if (s.line != null) nOut = clamp(orig.in + (s.line - orig.start), orig.in + MIN_CLIP, maxOut);
        c.out = round3(nOut);
        showSnapLine(s.line);
      }
      updateClipNode(node, c);
      renderInspectorLive();
      positionPlayhead();
      D.tDur.textContent = fmt(dur());
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      showSnapLine(null);
      S.drag = null;
      renderLanes(); renderRuler();
      D.trackarea.style.width = tlWidth() + 'px';
      renderInspector();
      queueSave(); drawPreview();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function updateClipNode(node, c) {
    node.style.left = (c.start * S.px) + 'px';
    node.style.width = Math.max(6, clipDur(c) * S.px) + 'px';
  }

  // ============================================================ editing ops
  function addAssetToTimeline(assetId, at) {
    const a = asset(assetId);
    if (!a) return;
    let tr = S.proj.tracks.find((t) => (t.kind === 'audio' && a.kind === 'audio'));
    if (!tr) tr = S.proj.tracks.find((t) => t.kind === 'video' && (a.kind === 'video' || a.kind === 'image'));
    if (!tr) tr = S.proj.tracks.find((t) => t.kind === 'image' && a.kind === 'image');
    if (!tr) return toast('مفيش مسار يناسب النوع ده', true);
    addClip(tr, { kind: a.kind, assetId: a.id, start: Math.max(0, at || 0), in: 0, out: a.dur || 5 });
  }
  function dropAssetOnTrack(assetId, tid, at) {
    const a = asset(assetId);
    const tr = trackById(tid);
    if (!a || !tr) return;
    const ok = (tr.kind === 'video' && (a.kind === 'video' || a.kind === 'image')) ||
      (tr.kind === 'image' && a.kind === 'image') || (tr.kind === 'audio' && a.kind === 'audio');
    if (!ok) { toast('المسار ده مش بياخد ' + KINDNAME[a.kind] + ' — هحطه في المسار المناسب'); return addAssetToTimeline(assetId, at); }
    addClip(tr, { kind: a.kind, assetId: a.id, start: Math.max(0, at || 0), in: 0, out: a.dur || 5 });
  }
  function addClip(track, clip) {
    pushUndo();
    const c = Object.assign({ id: uid('c') }, clip);
    c.start = round3(c.start);
    track.clips.push(c);
    track.clips.sort((x, y) => x.start - y.start);
    selectClip(track.id, c.id);
    renderAll();
    queueSave();
    toast(KINDNAME[c.kind] + ' اتضاف على التايم لاين');
    return c;
  }
  function addTextClip() {
    const tr = S.proj.tracks.find((t) => t.kind === 'text');
    if (!tr) return;
    const c = addClip(tr, { kind: 'text', text: 'نص جديد', start: round3(S.playhead), in: 0, out: 5, size: 0.07, color: '#ffffff' });
    if (c) { selectClip(tr.id, c.id); renderInspector(); }
  }
  function splitAtPlayhead() {
    const sel = selected();
    const t = S.playhead;
    let targets = [];
    if (sel) {
      if (t > sel.clip.start + MIN_CLIP && t < clipEnd(sel.clip) - MIN_CLIP) targets = [sel];
    } else {
      targets = allClips().filter((x) => t > x.clip.start + MIN_CLIP && t < clipEnd(x.clip) - MIN_CLIP);
    }
    if (!targets.length) return toast('حط المؤشر جوه مقطع عشان تقسمه', true);
    pushUndo();
    targets.forEach(({ track, clip }) => {
      const d1 = round3(t - clip.start);
      const rest = round3(clipDur(clip) - d1);
      const right = Object.assign({}, clip, { id: uid('c'), start: round3(t) });
      if (clip.kind === 'text') {
        clip.out = round3(d1);
        right.in = 0;
        right.out = round3(rest);
      } else {
        clip.out = round3(clip.in + d1);
        right.in = round3(clip.in + d1);
      }
      track.clips.push(right);
      track.clips.sort((a, b) => a.start - b.start);
    });
    renderAll(); queueSave();
    toast('اتقسم عند ' + fmtShort(t));
  }
  function deleteSelected() {
    const sel = selected();
    if (!sel) return toast('اختار مقطع الأول', true);
    pushUndo();
    sel.track.clips = sel.track.clips.filter((c) => c.id !== sel.clip.id);
    S.sel = null;
    renderAll(); queueSave();
    toast('المقطع اتحذف');
  }
  function duplicateSelected() {
    const sel = selected();
    if (!sel) return;
    pushUndo();
    const c = Object.assign({}, sel.clip, { id: uid('c'), start: round3(clipEnd(sel.clip)) });
    sel.track.clips.push(c);
    sel.track.clips.sort((a, b) => a.start - b.start);
    selectClip(sel.track.id, c.id);
    renderAll(); queueSave();
  }

  // ============================================================ preview
  const ctx = D.cv.getContext('2d');
  let mediaHost = null;
  function host() {
    if (mediaHost) return mediaHost;
    mediaHost = document.createElement('div');
    mediaHost.style.cssText = 'position:fixed;left:-10000px;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none';
    document.body.appendChild(mediaHost);
    return mediaHost;
  }
  function applyRatio(r, silent) {
    const R = RATIOS[r] || RATIOS['16:9'];
    S.proj.ratio = r;
    D.cv.width = R.w; D.cv.height = R.h;
    $$('button', D.ratios).forEach((b) => b.classList.toggle('on', b.dataset.ratio === r));
    fitPreview();
    drawPreview();
    if (!silent) queueSave();
  }
  function fitPreview() {
    const wrap = D.previewWrap;
    const cw = wrap.clientWidth - 26, ch = wrap.clientHeight - 26;
    const R = RATIOS[S.proj.ratio];
    if (cw <= 0 || ch <= 0) return;
    const s = Math.min(cw / R.w, ch / R.h);
    D.canvasBox.style.width = Math.round(R.w * s) + 'px';
    D.canvasBox.style.height = Math.round(R.h * s) + 'px';
  }
  function ensureEl(a) {
    if (!a) return null;
    let rec = S.els.get(a.id);
    if (rec && rec.el) return rec;
    const el = document.createElement(a.kind === 'audio' ? 'audio' : 'video');
    if (a.kind !== 'audio') { el.playsInline = true; el.preload = 'auto'; el.muted = false; }
    el.crossOrigin = 'anonymous';
    el.style.cssText = 'width:2px;height:2px';
    host().appendChild(el);
    rec = { el: el, kind: a.kind, ready: false };
    S.els.set(a.id, rec);
    loadAssetBlob(a).then((u) => {
      el.src = u;
      el.addEventListener('loadeddata', () => { rec.ready = true; if (!S.playing) drawPreview(); });
      el.addEventListener('seeked', () => { if (!S.playing) drawPreview(); });
      el.load && el.load();
    }).catch(() => {});
    return rec;
  }
  function imgFor(a) {
    if (!a) return null;
    if (S.imgs.has(a.id)) return S.imgs.get(a.id);
    const im = new Image();
    im.onload = () => { if (!S.playing) drawPreview(); };
    S.imgs.set(a.id, im);
    loadAssetBlob(a).then((u) => { im.src = u; }).catch(() => {});
    return im;
  }
  function drawContain(g, src, sw, sh, W, H) {
    if (!sw || !sh) return;
    const s = Math.min(W / sw, H / sh);
    const dw = sw * s, dh = sh * s;
    g.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  function drawText(g, c, W, H) {
    const size = Math.max(10, (c.size || 0.07) * W);
    const lines = String(c.text || '').split('\n');
    g.save();
    g.font = '700 ' + size + 'px "Noto Sans Arabic","Segoe UI",Tahoma,system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c.color || '#ffffff';
    g.shadowColor = 'rgba(0,0,0,.55)';
    g.shadowBlur = size * 0.18;
    const lh = size * 1.28;
    const y0 = H / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => {
      g.fillText(ln, W / 2, y0 + i * lh);
    });
    g.restore();
  }
  function drawPreview() {
    const W = D.cv.width, H = D.cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (!S.proj) return;
    const act = activeAt(S.playhead);
    const order = S.proj.tracks.slice().reverse();
    order.forEach((t) => {
      t.clips.forEach((c) => {
        if (!(S.playhead >= c.start - 0.001 && S.playhead < clipEnd(c) - 0.001)) return;
        if (c.kind === 'text') { drawText(ctx, c, W, H); return; }
        const a = asset(c.assetId);
        if (!a) return;
        if (a.kind === 'image') {
          const im = imgFor(a);
          if (im && im.complete && im.naturalWidth) drawContain(ctx, im, im.naturalWidth, im.naturalHeight, W, H);
        } else if (a.kind === 'video') {
          const rec = ensureEl(a);
          if (rec && rec.el && rec.el.readyState >= 2) {
            const v = rec.el;
            if (!S.playing) {
              const want = clamp(c.in + (S.playhead - c.start), 0, Math.max(0, (a.dur || 0) - 0.02));
              if (Math.abs(v.currentTime - want) > 0.06) { try { v.currentTime = want; } catch (e) {} }
            }
            drawContain(ctx, v, v.videoWidth || a.w, v.videoHeight || a.h, W, H);
          }
        }
      });
    });
    D.emptyHint.style.display = dur() > 0 ? 'none' : 'flex';
  }

  // ============================================================ playback
  function pauseAll() {
    S.els.forEach((rec) => { try { rec.el.pause(); } catch (e) {} });
  }
  function seekMediaTo(t) {
    if (!S.proj) return;
    activeAt(t).forEach(({ clip }) => {
      if (clip.kind === 'text') return;
      const a = asset(clip.assetId);
      if (!a || a.kind === 'image') return;
      const rec = ensureEl(a);
      if (!rec) return;
      const want = clamp(clip.in + (t - clip.start), 0, Math.max(0, (a.dur || 0) - 0.02));
      try { if (Math.abs(rec.el.currentTime - want) > 0.03) rec.el.currentTime = want; } catch (e) {}
    });
  }
  function syncMedia() {
    activeAt(S.playhead).forEach(({ clip }) => {
      if (clip.kind === 'text') return;
      const a = asset(clip.assetId);
      if (!a || a.kind === 'image') return;
      const rec = ensureEl(a);
      if (!rec || !rec.el) return;
      const el = rec.el;
      const want = clip.in + (S.playhead - clip.start);
      if (Math.abs(el.currentTime - want) > 0.32) { try { el.currentTime = want; } catch (e) {} }
      if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
    });
  }
  function tick(now) {
    if (!S.playing) return;
    const dt = Math.min(0.25, (now - S.lastTs) / 1000);
    S.lastTs = now;
    S.playhead = S.playhead + dt;
    const d = dur();
    if (S.playhead >= d) { S.playhead = d; stop(); return; }
    syncMedia();
    drawPreview();
    positionPlayhead();
    S.raf = requestAnimationFrame(tick);
  }
  function play() {
    if (!S.proj) return;
    if (dur() <= 0) return toast('التايم لاين فاضي — ضيف مقطع الأول', true);
    if (S.playhead >= dur() - 0.01) S.playhead = 0;
    S.playing = true;
    S.lastTs = performance.now();
    D.playIcon.innerHTML = '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>';
    D.playBtn.title = 'إيقاف (Space)';
    syncMedia();
    S.raf = requestAnimationFrame(tick);
  }
  function stop() {
    S.playing = false;
    cancelAnimationFrame(S.raf);
    D.playIcon.innerHTML = '<path d="M8 5l12 7-12 7z"/>';
    D.playBtn.title = 'تشغيل (Space)';
    pauseAll();
    seekMediaTo(S.playhead);
    drawPreview();
    positionPlayhead();
  }
  function togglePlay() { S.playing ? stop() : play(); }
  function seekTo(t) {
    S.playhead = clamp(round3(t), 0, Math.max(0, dur()));
    if (S.playing) { pauseAll(); syncMedia(); } else seekMediaTo(S.playhead);
    positionPlayhead();
    drawPreview();
    S.proj.playhead = S.playhead;
  }

  // ============================================================ inspector
  function insRow(label, val) {
    return '<div class="insrow"><span>' + label + '</span><b>' + val + '</b></div>';
  }
  function renderInspector() {
    const sel = selected();
    if (!sel) {
      D.insBody.innerHTML = '<div class="insempty" id="insEmpty">اختار مقطع من التايم لاين عشان تشوف خصائصه.</div>';
      return;
    }
    const c = sel.clip;
    const a = c.assetId ? asset(c.assetId) : null;
    let html = '';
    html += '<div class="institle">' + ICON[c.kind] + '<span>' + esc(c.kind === 'text' ? (c.text || 'نص') : (a ? a.name : 'ملف ناقص')) + '</span></div>';
    html += '<div class="insrows">' + insRow('النوع', KINDNAME[c.kind]) + insRow('المسار', esc(sel.track.name)) + '</div>';
    if (a) html += '<div class="insrows">' + insRow('المصدر', fmt(a.dur) + (a.w ? ' · ' + a.w + '×' + a.h : '')) + '</div>';
    html += '<div class="insgroup"><b>التوقيت</b>' +
      '<label class="insfield"><span>البداية</span><input id="iStart" type="number" step="0.1" min="0" value="' + round3(c.start) + '"></label>' +
      '<label class="insfield"><span>الطول</span><input id="iDur" type="number" step="0.1" min="0.1" value="' + round3(clipDur(c)) + '"></label>' +
      (c.kind !== 'text' ?
        '<label class="insfield"><span>قص من</span><input id="iIn" type="number" step="0.1" min="0" value="' + round3(c.in) + '"></label>' +
        '<label class="insfield"><span>قص لـ</span><input id="iOut" type="number" step="0.1" min="0" value="' + round3(c.out) + '"></label>' : '') +
      '</div>';
    if (c.kind === 'text') {
      html += '<div class="insgroup"><b>النص</b>' +
        '<textarea id="iText" rows="3" placeholder="اكتب النص">' + esc(c.text || '') + '</textarea>' +
        '<label class="insfield"><span>حجم الخط</span><input id="iSize" type="range" min="2" max="18" step="1" value="' + Math.round((c.size || 0.07) * 100) + '"></label>' +
        '<label class="insfield"><span>اللون</span><input id="iColor" type="color" value="' + (c.color || '#ffffff') + '"></label>' +
        '</div>';
    }
    html += '<div class="insacts">' +
      '<button class="mini" id="iSplit">تقسيم</button>' +
      '<button class="mini" id="iDup">نسخة</button>' +
      '<button class="mini danger" id="iDel">حذف</button>' +
      '</div>';
    D.insBody.innerHTML = html;
    const commit = (fn, live) => {
      if (!live) pushUndo();
      fn();
      renderLanes(); D.trackarea.style.width = tlWidth() + 'px'; D.tDur.textContent = fmt(dur());
      if (!live) { renderInspector(); queueSave(); }
      drawPreview();
    };
    const bindNum = (id, setter) => {
      const inp = $('#' + id);
      if (!inp) return;
      inp.addEventListener('change', () => {
        const v = parseFloat(inp.value);
        if (!isFinite(v)) return;
        commit(() => setter(v));
      });
    };
    bindNum('iStart', (v) => { c.start = round3(Math.max(0, v)); });
    bindNum('iDur', (v) => {
      const nd = Math.max(MIN_CLIP, v);
      if (c.kind === 'text') c.out = round3(nd);
      else {
        const a2 = asset(c.assetId);
        c.out = round3(Math.min(c.in + nd, a2 ? a2.dur : c.in + nd));
      }
    });
    bindNum('iIn', (v) => { c.in = round3(clamp(v, 0, c.out - MIN_CLIP)); });
    bindNum('iOut', (v) => {
      const a2 = asset(c.assetId);
      c.out = round3(clamp(v, c.in + MIN_CLIP, a2 ? a2.dur : v));
    });
    const txt = $('#iText');
    if (txt) txt.addEventListener('input', () => commit(() => { c.text = txt.value; }, true));
    const sz = $('#iSize');
    if (sz) sz.addEventListener('input', () => commit(() => { c.size = parseInt(sz.value, 10) / 100; }, true));
    const col = $('#iColor');
    if (col) col.addEventListener('input', () => commit(() => { c.color = col.value; }, true));
    $('#iSplit').addEventListener('click', splitAtPlayhead);
    $('#iDup').addEventListener('click', duplicateSelected);
    $('#iDel').addEventListener('click', deleteSelected);
  }
  function renderInspectorLive() {
    const sel = selected();
    if (!sel) return;
    const s = $('#iStart'), d = $('#iDur'), i = $('#iIn'), o = $('#iOut');
    if (s) s.value = round3(sel.clip.start);
    if (d) d.value = round3(clipDur(sel.clip));
    if (i) i.value = round3(sel.clip.in);
    if (o) o.value = round3(sel.clip.out);
  }

  // ============================================================ projects modal
  function openProjects() {
    D.projModal.classList.add('on');
    all('projects').then((list) => {
      list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (!list.length) { D.projList.innerHTML = '<div class="empty">مفيش مشاريع محفوظة لسه.</div>'; return; }
      D.projList.innerHTML = list.map((p) => {
        const dt = new Date(p.updatedAt || p.createdAt || Date.now());
        return '<div class="prow' + (S.proj && p.id === S.proj.id ? ' cur' : '') + '" data-pid="' + p.id + '">' +
          '<div><div class="nm">' + esc(p.name) + '</div><div class="dt">' + dt.toLocaleDateString('ar-EG') + ' · ' + dt.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + '</div></div>' +
          '<div class="sp"><button class="mini" data-open="' + p.id + '">افتح</button>' +
          '<button class="mini danger" data-del="' + p.id + '">حذف</button></div></div>';
      }).join('');
      $$('[data-open]', D.projList).forEach((b) => b.addEventListener('click', () => openProject(b.dataset.open)));
      $$('[data-del]', D.projList).forEach((b) => b.addEventListener('click', () => {
        const pid = b.dataset.del;
        if (!confirm('أحذف المشروع ده نهائي؟')) return;
        del('projects', pid).then(() => {
          if (S.proj && S.proj.id === pid) {
            S.proj = newProject('مشروع جديد'); S.hist.undo.length = 0; S.hist.redo.length = 0;
            applyRatio(S.proj.ratio, true); renderAll(); queueSave();
          }
          openProjects();
        });
      }));
    });
  }
  function openProject(pid) {
    stop();
    get('projects', pid).then((p) => {
      if (!p) return toast('المشروع مش موجود', true);
      S.proj = p;
      if (!S.proj.tracks || !S.proj.tracks.length) S.proj.tracks = defaultTracks();
      S.sel = null; S.hist.undo.length = 0; S.hist.redo.length = 0;
      S.playhead = clamp(p.playhead || 0, 0, dur());
      applyRatio(S.proj.ratio, true);
      D.projModal.classList.remove('on');
      renderAll();
      saveState('محفوظ', 'ok');
      toast('فتحنا «' + p.name + '»');
    });
  }

  // ============================================================ render all
  function renderAll() {
    if (!S.proj) return;
    renderTimeline();
    renderInspector();
    drawPreview();
    updateHistBtns();
    positionPlayhead();
    fitPreview();
  }

  // ============================================================ events
  function bind() {
    $$('button', D.ratios).forEach((b) => b.addEventListener('click', () => {
      if (S.proj.ratio === b.dataset.ratio) return;
      pushUndo();
      applyRatio(b.dataset.ratio);
      fitPreview(); drawPreview();
    }));
    D.undo.addEventListener('click', undo);
    D.redo.addEventListener('click', redo);
    D.projectsBtn.addEventListener('click', openProjects);
    D.projClose.addEventListener('click', () => D.projModal.classList.remove('on'));
    D.projModal.addEventListener('click', (e) => { if (e.target === D.projModal) D.projModal.classList.remove('on'); });
    D.projNew.addEventListener('click', () => {
      stop();
      const n = (prompt('اسم المشروع:', 'مشروع ' + (new Date().getMonth() + 1) + '/' + new Date().getDate()) || '').trim();
      S.proj = newProject(n || 'مشروع جديد');
      S.sel = null; S.hist.undo.length = 0; S.hist.redo.length = 0; S.playhead = 0;
      applyRatio(S.proj.ratio, true);
      D.projModal.classList.remove('on');
      renderAll(); queueSave();
      toast('مشروع جديد جاهز');
    });

    D.addFiles.addEventListener('click', () => D.fileInput.click());
    D.fileInput.addEventListener('change', () => {
      addFiles(D.fileInput.files);
      D.fileInput.value = '';
    });
    D.newFolder.addEventListener('click', newFolder);

    D.playBtn.addEventListener('click', togglePlay);
    D.splitBtn.addEventListener('click', splitAtPlayhead);
    D.delBtn.addEventListener('click', deleteSelected);
    D.addText.addEventListener('click', addTextClip);
    D.snapBtn.addEventListener('click', () => {
      S.snap = !S.snap;
      D.snapBtn.classList.toggle('on', S.snap);
      toast(S.snap ? 'السناب شغال' : 'السناب مقفول');
    });
    D.zoom.addEventListener('input', () => {
      const anchor = S.playhead * S.px - D.tlScroll.scrollLeft;
      S.px = parseInt(D.zoom.value, 10);
      renderTimeline();
      D.tlScroll.scrollLeft = Math.max(0, S.playhead * S.px - anchor);
    });
    D.tlScroll.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const before = timeAt(e.clientX);
      S.px = clamp(Math.round(S.px * (e.deltaY < 0 ? 1.15 : 0.87)), 20, 320);
      D.zoom.value = S.px;
      renderTimeline();
      const after = timeAt(e.clientX);
      D.tlScroll.scrollLeft += (before - after) * S.px;
    }, { passive: false });

    // ruler scrub
    let scrub = false;
    const doScrub = (e) => { seekTo(timeAt(e.clientX)); };
    D.ruler.addEventListener('pointerdown', (e) => {
      scrub = true;
      D.ruler.setPointerCapture && D.ruler.setPointerCapture(e.pointerId);
      doScrub(e);
    });
    D.ruler.addEventListener('pointermove', (e) => { if (scrub) doScrub(e); });
    window.addEventListener('pointerup', () => { scrub = false; });

    // drops on preview / library
    [D.previewWrap, D.lib].forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        zone.classList.add('dragover');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
      zone.addEventListener('drop', (e) => {
        zone.classList.remove('dragover');
        if (!e.dataTransfer.files || !e.dataTransfer.files.length) return;
        e.preventDefault(); e.stopPropagation();
        addFiles(e.dataTransfer.files);
      });
    });
    window.addEventListener('dragover', (e) => { if (e.dataTransfer && e.dataTransfer.types.includes('Files')) e.preventDefault(); });
    window.addEventListener('drop', (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        e.preventDefault();
        if (!e.target.closest('.lane')) addFiles(e.dataTransfer.files);
      }
    });

    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === ' ' || e.code === 'Space') { e.preventDefault(); togglePlay(); }
      else if (k === 's' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); splitAtPlayhead(); }
      else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSelected(); }
      else if ((k === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey)) { e.preventDefault(); undo(); }
      else if ((k === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) || (k === 'y' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); redo(); }
      else if (k === 'd' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); duplicateSelected(); }
      else if (k === 'arrowleft') { e.preventDefault(); seekTo(S.playhead - (e.shiftKey ? 1 : 0.1)); }
      else if (k === 'arrowright') { e.preventDefault(); seekTo(S.playhead + (e.shiftKey ? 1 : 0.1)); }
      else if (k === 'home') { e.preventDefault(); seekTo(0); }
      else if (k === 'end') { e.preventDefault(); seekTo(dur()); }
      else if (k === '+' || k === '=') { S.px = clamp(S.px + 20, 20, 320); D.zoom.value = S.px; renderTimeline(); }
      else if (k === '-') { S.px = clamp(S.px - 20, 20, 320); D.zoom.value = S.px; renderTimeline(); }
      else if (k === 'escape') { selectClip(null); D.projModal.classList.remove('on'); }
    });

    window.addEventListener('resize', () => { fitPreview(); });
    window.addEventListener('beforeunload', () => { if (S.proj) { S.proj.playhead = round3(S.playhead); saveNow(); } });
  }

  // ============================================================ init
  function init() {
    if (S.inited) return Promise.resolve();
    S.inited = true;
    return Promise.all([all('folders'), all('assets'), all('projects')]).then((res) => {
      S.folders = res[0] || [];
      S.assets = res[1] || [];
      const projects = (res[2] || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      return get('meta', 'current').then((m) => {
        let p = m && m.v ? projects.find((x) => x.id === m.v) : null;
        if (!p) p = projects[0] || null;
        S.proj = p || newProject('مشروع جديد');
        if (!S.proj.tracks || !S.proj.tracks.length) S.proj.tracks = defaultTracks();
        S.playhead = clamp(S.proj.playhead || 0, 0, dur());
        bind();
        applyRatio(S.proj.ratio || '16:9', true);
        renderFolders(); renderAssets();
        renderAll();
        saveState(p ? 'محفوظ' : 'مشروع جديد', p ? 'ok' : '');
        if (!p) queueSave();
        S.ready = true;
      });
    }).catch((err) => {
      console.error(err);
      S.proj = newProject('مشروع جديد');
      bind();
      renderFolders(); renderAssets(); renderAll();
      saveState('التخزين مش متاح', '');
      toast('المتصفح مش بيسمح بالتخزين — المشروع مش هيتحفظ', true);
    });
  }
  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState === 'interactive' || document.readyState === 'complete') init();
})();
