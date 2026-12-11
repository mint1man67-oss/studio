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
    toast: $('#toast'),
    voBtn: $('#voBtn'), duckBtn: $('#duckBtn'), expOpen: $('#expOpen'),
    expModal: $('#expModal'), expRes: $('#expRes'), expBar: $('#expBar'), expTxt: $('#expTxt'),
    expBtn: $('#expBtn'), expClose: $('#expClose'), expRatio: $('#expRatio'),
    timeline: $('.timeline'), vsplit: $('#vsplit'), hsplitL: $('#hsplitL'), hsplitR: $('#hsplitR'),
    layReset: $('#layReset'), tcNow: $('#tcNow'), zVal: $('#zVal'), zFit: $('#zFit'),
    toolSelect: $('#toolSelect'), toolRazor: $('#toolRazor'),
    setIn: $('#setIn'), setOut: $('#setOut'), clearInOut: $('#clearInOut'), insHead: $('#insHead'), insClose: $('#insClose'), insBtn: $('#insBtn'),
    pzIn: $('#pzIn'), pzOut: $('#pzOut'), pzFit: $('#pzFit'), pzRange: $('#pzRange'), pzVal: $('#pzVal'), pzFs: $('#pzFs')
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
    drag: null, ready: false, playhead: 0, inited: false, studioAssets: [], pzoom: 'fit', exporting: false, tool: 'select'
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
  function clipDur(c) {
    const sp = (c.kind === 'text' || c.kind === 'sticker') ? 1 : (c.speed || 1);
    return Math.max(0, (c.out - c.in) / sp);
  }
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
  function asset(id) {
    return S.assets.find((a) => a.id === id) || (S.studioAssets || []).find((a) => a.id === id) || null;
  }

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
    if (a.id.indexOf('st:') === 0) {
      return studioBlob(a.id).then((blob) => {
        if (!blob) throw new Error('no studio blob');
        const u = URL.createObjectURL(blob);
        S.urls.set(a.id, u);
        return u;
      });
    }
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
        if (window.createImageBitmap) {
          createImageBitmap(file).then((bmp) => {
            let thumb = '';
            try { thumb = thumbFrom(bmp, bmp.width, bmp.height); } catch (e) { thumb = ''; }
            const bw = bmp.width, bh = bmp.height;
            if (bmp.close) bmp.close();
            URL.revokeObjectURL(u);
            res({ dur: 5, w: bw, h: bh, thumb: thumb });
          }).catch(() => { URL.revokeObjectURL(u); res({ dur: 5, w: 0, h: 0, thumb: '' }); });
          return;
        }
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
    const fid = folderId || (S.folder !== 'all' && S.folder !== 'studio' ? S.folder : null);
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
      if (fid) S.folder = fid;
      else if (S.folder === 'studio') S.folder = 'all';
      renderFolders(); renderAssets(); queueSave();
      const fname = S.folder === 'all' ? 'الكل' : ((S.folders.find((f) => f.id === S.folder) || {}).name || 'الكل');
      toast(done + ' ملف اتضاف للمكتبة — في تاب «' + fname + '»');
      if (S.folder !== 'all' && fid && S.folder !== fid) { /* stay */ }
    });
  }

  function renderFolders() {
    const chips = [{ id: 'all', name: 'الكل' }, { id: 'studio', name: 'تسجيلات الاستوديو' }].concat(S.folders.slice().sort((a, b) => a.at - b.at));
    D.folders.innerHTML = chips.map((f) => {
      const n = f.id === 'all' ? S.assets.length : f.id === 'studio' ? (S.studioAssets || []).length : S.assets.filter((a) => a.folderId === f.id).length;
      return '<button class="folder' + (S.folder === f.id ? ' on' : '') + '" data-fid="' + f.id + '" title="' + esc(f.name) + '">' +
        ICON.folder +
        '<span>' + esc(f.name) + '</span><i>' + n + '</i></button>';
    }).join('');
    $$('.folder', D.folders).forEach((b) => {
      const fid = b.dataset.fid;
      b.addEventListener('click', () => {
        S.folder = fid;
        if (fid === 'studio') refreshStudio().then(() => { renderFolders(); renderAssets(); });
        else { renderFolders(); renderAssets(); }
      });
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
    const list = (S.folder === 'studio'
      ? (S.studioAssets || []).slice()
      : S.assets.filter((a) => S.folder === 'all' || a.folderId === S.folder))
      .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    if (!list.length) {
      D.assets.innerHTML = '<div class="empty">المكتبة فاضية.<br>اضغط «ملفات» أو اسحب ملفات من جهازك هنا.<br><span style="color:#5d6470">الفيديوهات و الصور و الصوت بتتحفظ هنا و تفضل موجودة في أي مشروع.</span></div>';
      return;
    }
    D.assets.innerHTML = list.map((a) => {
      const th = a.thumb ? '<img src="' + a.thumb + '" alt="">' : '<span class="ph">' + ICON[a.kind] + '</span>';
      return '<div class="acard" draggable="true" data-id="' + a.id + '" title="' + esc(a.name) + '">' +
        '<div class="thumb">' + th + '</div>' +
        '<span class="badge">' + (a.studio ? 'تسجيل' : KINDNAME[a.kind]) + '</span>' +
        (a.studio ? '' : '<button class="kill" data-kill="' + a.id + '" title="حذف من المكتبة">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>') +
        '<div class="meta"><div class="nm">' + esc(a.name) + '</div><div class="sub">' + fmtShort(a.dur) + ' · ' + bytes(a.size) + '</div></div>' +
        '<button class="add" data-add="' + a.id + '" title="ضيفه على التايم لاين">+</button>' +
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
      c.addEventListener('click', (e) => {
        if (e.target.closest('[data-add]')) return;
        addAssetToTimeline(id, S.playhead);
      });
    });
    $$('.kill', D.assets).forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); removeAsset(b.dataset.kill);
    }));
    $$('[data-add]', D.assets).forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); addAssetToTimeline(b.dataset.add, S.playhead);
    }));
  }

  function removeAsset(id) {
    if (id.indexOf('st:') === 0) return toast('ده تسجيل من الاستوديو — بيتمسح من الاستوديو نفسه', true);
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
  function trackLabel(t, i) {
    const same = S.proj.tracks.filter((x) => x.kind === t.kind);
    const idx = same.indexOf(t) + 1;
    const pre = t.kind === 'video' ? 'V' : t.kind === 'image' ? 'V' : t.kind === 'text' ? 'T' : 'A';
    return pre + (t.kind === 'image' ? (same.length + idx) : idx);
  }
  function renderHeads() {
    D.headcol.innerHTML = '<div class="headspacer"></div>' + S.proj.tracks.map((t, i) => {
      const isAudio = t.kind === 'audio';
      return '<div class="thead' + (t.lock ? ' locked' : '') + '" title="' + esc(t.name) + '">' +
        '<div class="tname">' + ICON[t.kind] + '<b>' + trackLabel(t, i) + '</b><span style="color:#6f7787;font-weight:400">' + esc(t.name) + '</span></div>' +
        '<div class="tbtns">' +
        '<button class="tbtn2' + (t.hide ? ' on warn' : '') + '" data-tact="hide" data-tid="' + t.id + '" title="إخفاء">◉</button>' +
        '<button class="tbtn2' + (t.lock ? ' on warn' : '') + '" data-tact="lock" data-tid="' + t.id + '" title="قفل">🔒</button>' +
        (isAudio ? '<button class="tbtn2' + (t.mute ? ' on warn' : '') + '" data-tact="mute" data-tid="' + t.id + '" title="كتم">M</button>' +
          '<button class="tbtn2' + (t.solo ? ' on' : '') + '" data-tact="solo" data-tid="' + t.id + '" title="سولو">S</button>' : '') +
        '</div></div>';
    }).join('');
    D.headcol.querySelectorAll('[data-tact]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = trackById(b.dataset.tid);
      if (!t) return;
      const act = b.dataset.tact;
      pushUndo();
      if (act === 'hide') t.hide = !t.hide;
      else if (act === 'lock') t.lock = !t.lock;
      else if (act === 'mute') t.mute = !t.mute;
      else if (act === 'solo') { const on = !t.solo; S.proj.tracks.forEach((x) => { x.solo = false; }); t.solo = on; }
      renderAll(); queueSave();
    }));
  }
  function fmtTC(t) {
    t = Math.max(0, t || 0);
    const m = Math.floor(t / 60), s2 = Math.floor(t % 60), f = Math.floor((t % 1) * 30);
    return String(m).padStart(2, '0') + ':' + String(s2).padStart(2, '0') + ':' + String(f).padStart(2, '0');
  }
  function renderRuler() {
    const W = tlWidth();
    const steps = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
    let step = steps[steps.length - 1];
    for (const s2 of steps) { if (s2 * S.px >= 78) { step = s2; break; } }
    let html = '';
    for (let t = 0; t * S.px <= W; t = round3(t + step)) {
      const x = Math.round(t * S.px);
      const major = Math.abs((t / step) % 5) < 0.001;
      html += '<div class="tick' + (major ? ' major' : '') + '" style="left:' + x + 'px"></div>';
      if (major || step * S.px >= 78) {
        html += '<div class="lbl" style="left:' + x + 'px">' + fmtTC(t) + '</div>';
      }
    }
    if (S.proj.in != null && S.proj.out != null && S.proj.out > S.proj.in) {
      html += '<div class="markarea" style="left:' + (S.proj.in * S.px) + 'px;width:' + ((S.proj.out - S.proj.in) * S.px) + 'px"></div>';
    }
    if (S.proj.in != null) html += '<div class="mark" style="left:' + (S.proj.in * S.px) + 'px"></div>';
    if (S.proj.out != null) html += '<div class="mark" style="left:' + (S.proj.out * S.px) + 'px"></div>';
    D.ruler.innerHTML = html;
  }
  function renderLanes() {
    D.lanes.innerHTML = S.proj.tracks.map((t) =>
      '<div class="lane' + (t.lock ? ' locked' : '') + (t.hide ? ' hidden' : '') + '" data-tid="' + t.id + '" data-kind="' + t.kind + '">' +
      t.clips.map((c) => clipHtml(t, c)).join('') + '</div>'
    ).join('');
    D.lanes.querySelectorAll('.lane').forEach((lane) => {
      const tid = lane.dataset.tid;
      lane.addEventListener('dragover', (e) => {
        if (!e.dataTransfer.types.includes('application/x-asset') && !e.dataTransfer.types.includes('Files')) return;
        e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
        lane.classList.add('dragover');
      });
      lane.addEventListener('dragleave', () => lane.classList.remove('dragover'));
      lane.addEventListener('drop', (e) => {
        lane.classList.remove('dragover');
        const id = e.dataTransfer.getData('application/x-asset');
        const at = timeAt(e.clientX);
        if (id) {
          e.preventDefault(); e.stopPropagation();
          dropAssetOnTrack(id, tid, at);
          return;
        }
        const files = e.dataTransfer.files;
        if (files && files.length) {
          e.preventDefault(); e.stopPropagation();
          const tr = trackById(tid);
          const first = Array.from(files)[0];
          const k = kindOf(first);
          addFiles(files).then(() => {
            if (!k) return;
            const a2 = S.assets.filter((x) => x.name === (first.name || '')).pop() || S.assets[S.assets.length - 1];
            if (!a2) return;
            if (tr && canHost(tr.kind, k)) addClip(tr, { kind: a2.kind, assetId: a2.id, start: round3(at), in: 0, out: a2.dur || 5 });
            else addAssetToTimeline(a2.id, at);
          });
        }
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
    drawWaves();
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
    const label = c.kind === 'text' ? (c.text || 'نص') : c.kind === 'sticker' ? (c.emoji || 'استيكر') : (asset(c.assetId) ? asset(c.assetId).name : 'ملف ناقص');
    return '<div class="clip k-' + c.kind + (isSel ? ' sel' : '') + (w < 34 ? ' narrow' : '') + '" data-tid="' + t.id + '" data-cid="' + c.id + '"' +
      ' style="left:' + (c.start * S.px) + 'px;width:' + w + 'px" title="' + esc(label) + '">' +
      '<div class="fill" style="' + bg + '"></div>' +
      '<div class="lbl">' + esc(label) + '</div>' +
      '<div class="h l" data-h="l"></div><div class="h r" data-h="r"></div></div>';
  }
  function positionPlayhead() {
    D.playhead.style.left = Math.round(S.playhead * S.px) + 'px';
    D.tCur.textContent = fmt(S.playhead);
    if (D.tcNow) D.tcNow.textContent = fmtTC(S.playhead);
    updateSplitHint();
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
    if (S.sel) insOpen(); else insCloseFn();
  }

  function canHost(trackKind, clipKind) {
    if (clipKind === 'audio') return trackKind === 'audio';
    if (clipKind === 'image') return trackKind === 'image' || trackKind === 'video';
    if (clipKind === 'video') return trackKind === 'video';
    return trackKind === 'text';
  }
  function moveClipToTrack(clip, fromTid, toTid) {
    const from = trackById(fromTid), to = trackById(toTid);
    if (!from || !to || from === to || !canHost(to.kind, clip.kind)) return false;
    from.clips = from.clips.filter((x) => x.id !== clip.id);
    to.clips.push(clip);
    to.clips.sort((a, b) => a.start - b.start);
    S.sel = { trackId: to.id, clipId: clip.id };
    return true;
  }
  function dragTip(show, text, x, y) {
    let el2 = document.getElementById('dragTip');
    if (!show) { if (el2) el2.remove(); return; }
    if (!el2) {
      el2 = document.createElement('div');
      el2.id = 'dragTip';
      el2.className = 'dragtip';
      document.body.appendChild(el2);
    }
    el2.textContent = text;
    el2.style.left = Math.round(x + 14) + 'px';
    el2.style.top = Math.round(y - 30) + 'px';
  }
  function startClipDrag(e, tid, cid, node) {
    if (e.button !== 0) return;
    const f = findClip(tid, cid);
    if (!f) return;
    if (f.track.lock) { selectClip(tid, cid); return toast('المسار مقفول — افتحه الأول', true); }
    if (S.tool === 'razor') {
      S.playhead = clamp(timeAt(e.clientX), 0, dur());
      selectClip(tid, cid);
      splitAtPlayhead();
      return;
    }
    const c = f.clip;
    selectClip(tid, cid);
    const handle = e.target.dataset.h;
    const x0 = e.clientX;
    const orig = { start: c.start, in: c.in, out: c.out };
    let moved = false;
    S.drag = { mode: handle ? 'trim-' + handle : 'move', tid: tid, cid: cid, x0: x0, y0: e.clientY, orig: orig, moved: false, hover: tid };
    const pxAtStart = S.px;
    node.setPointerCapture && node.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const dt = (ev.clientX - x0) / pxAtStart;
      if (Math.abs(ev.clientX - x0) > 2 || Math.abs(ev.clientY - (S.drag ? S.drag.y0 : ev.clientY)) > 2) moved = true;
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
      dragTip(true, fmt(c.start) + ' · ' + fmt(clipDur(c)), ev.clientX, ev.clientY);
      if (S.drag.mode === 'move') {
        let htid = null;
        D.lanes.querySelectorAll('.lane').forEach((l) => {
          const r = l.getBoundingClientRect();
          if (ev.clientY >= r.top && ev.clientY <= r.bottom) htid = l.dataset.tid;
        });
        if (htid && htid !== S.drag.hover) {
          S.drag.hover = htid;
          D.lanes.querySelectorAll('.lane').forEach((l) => l.classList.toggle('hoverlane', l.dataset.tid === htid && l.dataset.tid !== tid));
        }
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      showSnapLine(null);
      dragTip(false);
      D.lanes.querySelectorAll('.lane').forEach((l) => l.classList.remove('hoverlane'));
      const drag = S.drag;
      S.drag = null;
      if (drag && drag.mode === 'move' && drag.moved && drag.hover && drag.hover !== tid) {
        const cc = findClip(tid, cid);
        if (cc && moveClipToTrack(cc.clip, tid, drag.hover)) toast('اتنقل لمسار ' + trackById(drag.hover).name);
      }
      renderLanes(); renderRuler();
      D.trackarea.style.width = tlWidth() + 'px';
      renderInspector();
      queueSave(); drawPreview();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  function updateClipNode(node, c) {
    node.style.left = (c.start * S.px) + 'px';
    node.style.width = Math.max(6, clipDur(c) * S.px) + 'px';
  }

  // ============================================================ editing ops
  function addAssetToTimeline(assetId, at) {
    const a = asset(assetId);
    if (!a) return;
    let tr = null;
    if (a.kind === 'audio') tr = S.proj.tracks.find((t) => t.kind === 'audio');
    else if (a.kind === 'image') tr = S.proj.tracks.find((t) => t.kind === 'image') || S.proj.tracks.find((t) => t.kind === 'video');
    else tr = S.proj.tracks.find((t) => t.kind === 'video');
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
    if (c) {
      selectClip(tr.id, c.id);
      renderInspector();
      const ta = $('#iText');
      if (ta) { ta.focus(); ta.select(); ta.scrollIntoView({ block: 'center' }); }
    }
  }
  function canSplitNow() {
    const t = S.playhead, sel = selected();
    if (sel) return t > sel.clip.start + MIN_CLIP && t < clipEnd(sel.clip) - MIN_CLIP;
    return allClips().some((x) => t > x.clip.start + MIN_CLIP && t < clipEnd(x.clip) - MIN_CLIP);
  }
  function onClipEdge() {
    const t = S.playhead;
    return allClips().some((x) => Math.abs(t - x.clip.start) < 0.06 || Math.abs(t - clipEnd(x.clip)) < 0.06);
  }
  function updateSplitHint() {
    const okNow = canSplitNow(), edge = onClipEdge();
    if (D.playhead) D.playhead.classList.toggle('onedge', !okNow && edge);
    const tip = okNow ? 'تقسيم عند المؤشر (S)' : edge ? 'المؤشر على حد مقطع — حرّكه لجوه' : 'حط المؤشر جوه مقطع';
    const btns = [D.splitBtn, document.getElementById('iSplit')];
    btns.forEach((b) => {
      if (!b) return;
      b.classList.toggle('nope', !okNow);
      b.title = tip;
      b.setAttribute('aria-disabled', okNow ? 'false' : 'true');
    });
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
    if (!targets.length) {
      const at = S.playhead;
      const under = allClips().filter((x) => at > x.clip.start + MIN_CLIP && at < clipEnd(x.clip) - MIN_CLIP);
      if (under.length) targets = under;
      else {
        const onEdge = allClips().some((x) => Math.abs(at - x.clip.start) < 0.06 || Math.abs(at - clipEnd(x.clip)) < 0.06);
        return toast(onEdge ? 'المؤشر على حد مقطع — حرّكه لجوه و دوس تقسيم' : 'حط المؤشر جوه مقطع عشان تقسمه', true);
      }
    }
    pushUndo();
    targets.forEach(({ track, clip }) => {
      const d1 = round3(t - clip.start);
      const rest = round3(clipDur(clip) - d1);
      const right = Object.assign({}, clip, { id: uid('c'), start: round3(t) });
      if (clip.kind === 'text' || clip.kind === 'sticker') {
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
    if (!sel) return toast('مفيش حاجة متحددة — دوس على مقطع الأول', true);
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
    const base = Math.min(cw / R.w, ch / R.h);
    const z = S.pzoom === 'fit' ? 1 : (S.pzoom || 1);
    const s = base * z;
    D.canvasBox.style.width = Math.round(R.w * s) + 'px';
    D.canvasBox.style.height = Math.round(R.h * s) + 'px';
    if (D.pzVal) D.pzVal.textContent = S.pzoom === 'fit' ? 'ملاءمة' : Math.round(z * 100) + '%';
  }
  function setPzoom(z) {
    S.pzoom = z;
    try {
      if (z === 'fit') localStorage.removeItem('ed-pzoom');
      else localStorage.setItem('ed-pzoom', String(z));
    } catch (e) {}
    if (D.pzRange) D.pzRange.value = z === 'fit' ? 100 : Math.round(z * 100);
    fitPreview();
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
  // ---- keyframes / effects -------------------------------------------
  function kfList(c, prop) { return (c.kf && c.kf[prop]) || null; }
  function kfVal(c, prop, local, def) {
    const arr = kfList(c, prop);
    if (!arr || !arr.length) return def;
    if (arr.length === 1) return arr[0].v;
    const L = Math.max(0.001, clipDur(c));
    if (local <= arr[0].t) return arr[0].v;
    const last = arr[arr.length - 1];
    if (local >= last.t) return last.v;
    for (let i = 0; i < arr.length - 1; i++) {
      const a = arr[i], b = arr[i + 1];
      if (local >= a.t && local <= b.t) {
        const k = (local - a.t) / Math.max(0.0001, b.t - a.t);
        const e = k * k * (3 - 2 * k);
        return a.v + (b.v - a.v) * e;
      }
    }
    return def;
  }
  function hasKf(c) {
    if (!c.kf) return false;
    return ['x', 'y', 'sc', 'rot', 'op'].some((k) => c.kf[k] && c.kf[k].length);
  }
  function filterStr(c) {
    const f = c.filter || {};
    const parts = [];
    if (f.b != null && f.b !== 100) parts.push('brightness(' + f.b + '%)');
    if (f.c != null && f.c !== 100) parts.push('contrast(' + f.c + '%)');
    if (f.s != null && f.s !== 100) parts.push('saturate(' + f.s + '%)');
    if (f.h) parts.push('hue-rotate(' + f.h + 'deg)');
    if (f.sep) parts.push('sepia(' + f.sep + '%)');
    if (f.blur) parts.push('blur(' + f.blur + 'px)');
    return parts.length ? parts.join(' ') : 'none';
  }
  const keyCanvas = document.createElement('canvas');
  function chromaDraw(src, c, dw, dh) {
    const kw = 320, kh = Math.max(1, Math.round(kw * (dh / dw)));
    if (keyCanvas.width !== kw || keyCanvas.height !== kh) { keyCanvas.width = kw; keyCanvas.height = kh; }
    const kg = keyCanvas.getContext('2d', { willReadFrequently: true });
    kg.clearRect(0, 0, kw, kh);
    kg.drawImage(src, 0, 0, kw, kh);
    const img = kg.getImageData(0, 0, kw, kh), d = img.data;
    const kc = hexRgb(c.key.color || '#00ff00');
    const tol = (c.key.tol == null ? 40 : c.key.tol) * 2.55;
    for (let i = 0; i < d.length; i += 4) {
      const dr = d[i] - kc[0], dg = d[i + 1] - kc[1], db = d[i + 2] - kc[2];
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist < tol) d[i + 3] = 0;
      else if (dist < tol * 1.5) d[i + 3] = Math.round(d[i + 3] * ((dist - tol) / (tol * 0.5)));
    }
    kg.putImageData(img, 0, 0);
    return keyCanvas;
  }
  function hexRgb(h) {
    h = String(h || '#00ff00').replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function animAlpha(c, local) {
    const a = c.anim;
    if (!a || !a.type || a.type === 'none') return 1;
    const d = Math.max(0.05, a.dur || 0.6);
    const k = clamp(local / d, 0, 1);
    if (a.type === 'fade') return k;
    if (a.type === 'dip') return k;
    return clamp(k * 1.6, 0, 1);
  }
  function animOffset(c, local, W, H) {
    const a = c.anim;
    if (!a || !a.type || a.type === 'none') return { dx: 0, dy: 0, sc: 1 };
    const d = Math.max(0.05, a.dur || 0.6);
    const k = clamp(local / d, 0, 1);
    const e = 1 - Math.pow(1 - k, 3);
    if (a.type === 'up') return { dx: 0, dy: (1 - e) * H * 0.18, sc: 1 };
    if (a.type === 'down') return { dx: 0, dy: -(1 - e) * H * 0.18, sc: 1 };
    if (a.type === 'right') return { dx: (1 - e) * W * 0.2, dy: 0, sc: 1 };
    if (a.type === 'left') return { dx: -(1 - e) * W * 0.2, dy: 0, sc: 1 };
    if (a.type === 'pop') return { dx: 0, dy: 0, sc: 0.82 + 0.18 * e };
    return { dx: 0, dy: 0, sc: 1 };
  }
  function transProgress(c, local) {
    const tr = c.trans;
    if (!tr || !tr.type || tr.type === 'none') return null;
    const d = Math.max(0.05, tr.dur || 0.6);
    if (local > d) return null;
    return { p: clamp(local / d, 0, 1), type: tr.type, d: d };
  }
  function drawClip(g, c, local, W, H) {
    const tr = transProgress(c, local);
    const p = tr ? tr.p : 1;
    const aAnim = animAlpha(c, local);
    const ao = animOffset(c, local, W, H);
    let alpha = (c.opacity == null ? 1 : c.opacity) * aAnim * (c.kind === 'text' || c.kind === 'sticker' ? 1 : 1);
    if (tr && (tr.type === 'fade' || tr.type === 'dip')) alpha *= p;
    if (alpha <= 0.004) return;
    const sc = (c.scale == null ? 1 : c.scale) * kfVal(c, 'sc', local, 1) * ao.sc * (tr && tr.type === 'zoom' ? 1.35 - 0.35 * p : 1);
    const rot = ((c.rot || 0) + kfVal(c, 'rot', local, 0)) * Math.PI / 180;
    const kx = ((c.px || 0) + kfVal(c, 'x', local, 0)) * W + ao.dx + (tr && tr.type === 'slide' ? (1 - p) * W * 0.9 : 0);
    const ky = ((c.py || 0) + kfVal(c, 'y', local, 0)) * H + ao.dy;
    g.save();
    g.globalAlpha = clamp(alpha, 0, 1);
    if (c.blend && c.blend !== 'normal') g.globalCompositeOperation = c.blend;
    if (c.kind === 'text' || c.kind === 'sticker') {
      g.translate(W / 2 + kx, H / 2 + ky);
      g.rotate(rot);
      g.scale(sc, sc);
      g.translate(-W / 2, -H / 2);
      if (c.kind === 'text') drawText(g, c, W, H);
      else {
        const size = Math.max(10, (c.size || 0.18) * W);
        g.font = size + 'px "Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(c.emoji || '⭐', W / 2, H / 2);
      }
      g.restore();
      return;
    }
    const a = asset(c.assetId);
    if (!a) { g.restore(); return; }
    let src = null, sw = 0, sh = 0;
    if (a.kind === 'image') {
      const im = imgFor(a);
      if (im && im.complete && im.naturalWidth) { src = im; sw = im.naturalWidth; sh = im.naturalHeight; }
    } else if (a.kind === 'video') {
      const rec = ensureEl(a);
      if (rec && rec.el && rec.el.readyState >= 2) {
        const v = rec.el;
        if (!S.playing) {
          const want = clamp(c.in + (S.playhead - c.start) * (c.speed || 1), 0, Math.max(0, (a.dur || 0) - 0.02));
          if (Math.abs(v.currentTime - want) > 0.06) { try { v.currentTime = want; } catch (e) {} }
        }
        src = v; sw = v.videoWidth || a.w; sh = v.videoHeight || a.h;
      }
    }
    if (!src) { g.restore(); return; }
    const crop = c.crop || { x: 0, y: 0, w: 1, h: 1 };
    const sx = crop.x * sw, sy = crop.y * sh, swc = Math.max(1, crop.w * sw), shc = Math.max(1, crop.h * sh);
    let drawSrc = src;
    if (c.key && c.key.on) {
      try { drawSrc = chromaDraw(src, c, swc, shc); } catch (e) { drawSrc = src; }
    }
    const fs = filterStr(c);
    if (fs !== 'none') g.filter = fs;
    if (tr && tr.type === 'blur') g.filter = (fs === 'none' ? '' : fs + ' ') + 'blur(' + (8 * (1 - p)).toFixed(1) + 'px)';
    const fit = Math.min(W / swc, H / shc);
    const dw = swc * fit, dh = shc * fit;
    g.translate(W / 2 + kx, H / 2 + ky);
    g.rotate(rot);
    g.scale(sc, sc);
    g.translate(-dw / 2, -dh / 2);
    if (tr && tr.type === 'wipe') {
      g.beginPath();
      g.rect(0, 0, dw * p, dh);
      g.clip();
    }
    g.drawImage(drawSrc, sx, sy, swc, shc, 0, 0, dw, dh);
    g.restore();
  }
  function drawPreview() {
    const W = D.cv.width, H = D.cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (!S.proj) return;
    S.proj.tracks.forEach((t) => {
      if (t.hide) return;
      t.clips.forEach((c) => {
        if (!(S.playhead >= c.start - 0.001 && S.playhead < clipEnd(c) - 0.001)) return;
        const local = S.playhead - c.start;
        drawClip(ctx, c, local, W, H);
      });
    });
    if (S.sel && !S.exporting) {
      const cur2 = selected();
      if (cur2 && cur2.clip.kind !== 'audio' && !cur2.track.hide && S.playhead >= cur2.clip.start - 0.001 && S.playhead < clipEnd(cur2.clip) - 0.001) drawOverlay(cur2.clip, W, H);
    }
    D.emptyHint.style.display = dur() > 0 ? 'none' : 'flex';
    if (D.expRatio) D.expRatio.textContent = S.proj.ratio;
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
      try { el.volume = clipGain(clip); } catch (e) {}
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
  const STICKERS = ['⭐', '🔥', '💚', '😂', '👍', '❤️', '✨', '🎬', '🎧', '📌', '✅', '❗', '💡', '🚀', '🎉', '😮', '🙌', '👀'];
  const ANIMS = [['none', 'بدون'], ['fade', 'ظهور'], ['up', 'من تحت'], ['down', 'من فوق'], ['left', 'من اليمين'], ['right', 'من الشمال'], ['pop', 'تكبير'], ['dip', 'خفت']];
  const TRANS = [['none', 'بدون'], ['fade', 'تلاشي'], ['slide', 'انزلاق'], ['zoom', 'زووم'], ['wipe', 'مسح'], ['blur', 'بلور'], ['dip', 'خفت']];
  const BLENDS = [['normal', 'عادي'], ['multiply', 'multiply'], ['screen', 'screen'], ['overlay', 'overlay'], ['lighter', 'lighter'], ['difference', 'difference'], ['hue', 'hue']];
  function sel(name, opts, val) {
    return '<select id="' + name + '">' + opts.map((o) => '<option value="' + o[0] + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
  }
  function rng(id, label, min, max, step, val, unit) {
    return '<label class="insfield"><span>' + label + '</span><input id="' + id + '" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><b class="rv" id="' + id + 'v">' + val + (unit || '') + '</b></label>';
  }
  function renderInspector() {
    const cur = selected();
    if (!cur) {
      D.insBody.innerHTML = '<div class="insempty">اختار مقطع من التايم لاين عشان تشوف خصائصه.</div>' +
        '<div class="insgroup"><b>استيكر سريع</b><div class="stickgrid">' +
        STICKERS.map((e) => '<button class="stick" data-emoji="' + e + '">' + e + '</button>').join('') + '</div></div>';
      bindStickers();
      return;
    }
    const c = cur.clip;
    const a = c.assetId ? asset(c.assetId) : null;
    const isVisual = c.kind !== 'audio';
    const isGraphic = c.kind === 'text' || c.kind === 'sticker';
    let h = '';
    h += '<div class="institle">' + ICON[c.kind === 'sticker' ? 'text' : c.kind] + '<span>' + esc(isGraphic ? (c.kind === 'sticker' ? ('استيكر ' + (c.emoji || '')) : (c.text || 'نص')) : (a ? a.name : 'ملف ناقص')) + '</span></div>';
    h += '<div class="insrows">' + insRow('النوع', c.kind === 'sticker' ? 'استيكر' : KINDNAME[c.kind]) + insRow('المسار', esc(cur.track.name)) + '</div>';
    if (a) h += '<div class="insrows">' + insRow('المصدر', fmt(a.dur) + (a.w ? ' · ' + a.w + '×' + a.h : '')) + '</div>';

    h += '<div class="insgroup"><b>التوقيت</b>' +
      '<label class="insfield"><span>البداية</span><input id="iStart" type="number" step="0.1" min="0" value="' + round3(c.start) + '"></label>' +
      '<label class="insfield"><span>الطول</span><input id="iDur" type="number" step="0.1" min="0.1" value="' + round3(clipDur(c)) + '"></label>' +
      (isGraphic ? '' :
        '<label class="insfield"><span>قص من</span><input id="iIn" type="number" step="0.1" min="0" value="' + round3(c.in) + '"></label>' +
        '<label class="insfield"><span>قص لـ</span><input id="iOut" type="number" step="0.1" min="0" value="' + round3(c.out) + '"></label>') +
      '</div>';

    if (c.kind === 'text') {
      h += '<div class="insgroup"><b>النص</b>' +
        '<textarea id="iText" rows="2" placeholder="اكتب النص">' + esc(c.text || '') + '</textarea>' +
        rng('iSize', 'حجم', 2, 20, 1, Math.round((c.size || 0.07) * 100), '%') +
        '<label class="insfield"><span>اللون</span><input id="iColor" type="color" value="' + (c.color || '#ffffff') + '"></label>' +
        '</div>';
    }
    if (c.kind === 'sticker') {
      h += '<div class="insgroup"><b>استيكر</b><div class="stickgrid">' +
        STICKERS.map((e) => '<button class="stick' + (e === c.emoji ? ' on' : '') + '" data-emoji="' + e + '">' + e + '</button>').join('') + '</div>' +
        rng('iSize', 'حجم', 4, 60, 1, Math.round((c.size || 0.18) * 100), '%') + '</div>';
    }
    if (c.kind === 'audio' || c.kind === 'video') {
      h += '<div class="insgroup"><b>الصوت</b>' +
        rng('iVol', 'فوليوم', 0, 200, 1, Math.round((c.vol == null ? 1 : c.vol) * 100), '%') +
        rng('iFi', 'فيد إن', 0, 3, 0.1, c.fi || 0, 'ث') +
        rng('iFo', 'فيد أوت', 0, 3, 0.1, c.fo || 0, 'ث') +
        '</div>';
    }
    if (isVisual) h += '<div class="insgroup"><b>سكوب</b><canvas id="scope" width="220" height="52"></canvas></div>';
    if (isGraphic) {
      h += '<div class="insgroup"><b>حركة النص</b>' + sel('iAnim', ANIMS, c.anim && c.anim.type) +
        rng('iAnimDur', 'مدة الحركة', 0.1, 3, 0.1, (c.anim && c.anim.dur) || 0.6, 'ث') + '</div>';
    }
    if (isVisual) {
      h += '<div class="insgroup"><b>الترانزيشن (دخول)</b>' + sel('iTrans', TRANS, c.trans && c.trans.type) +
        rng('iTransDur', 'مدة', 0.1, 2, 0.1, (c.trans && c.trans.dur) || 0.5, 'ث') + '</div>';
      h += '<div class="insgroup"><b>الشكل</b>' +
        rng('iScale', 'تكبير', 10, 300, 1, Math.round((c.scale || 1) * 100), '%') +
        rng('iRot', 'دوران', -180, 180, 1, Math.round(c.rot || 0), '°') +
        rng('iOp', 'شفافية', 0, 100, 1, Math.round((c.opacity == null ? 1 : c.opacity) * 100), '%') +
        '<label class="insfield"><span>بلند</span>' + sel('iBlend', BLENDS, c.blend || 'normal') + '</label>' +
        '</div>';
      h += '<div class="insgroup"><b>قص الإطار</b>' +
        rng('iCropL', 'شمال', 0, 45, 1, Math.round((c.crop ? c.crop.x : 0) * 100), '%') +
        rng('iCropT', 'فوق', 0, 45, 1, Math.round((c.crop ? c.crop.y : 0) * 100), '%') +
        rng('iCropW', 'عرض', 30, 100, 1, Math.round((c.crop ? c.crop.w : 1) * 100), '%') +
        rng('iCropH', 'طول', 30, 100, 1, Math.round((c.crop ? c.crop.h : 1) * 100), '%') +
        '</div>';
      h += '<div class="insgroup"><b>ألوان</b>' +
        rng('iBr', 'سطوع', 20, 200, 1, (c.filter && c.filter.b) || 100, '%') +
        rng('iCo', 'تباين', 20, 200, 1, (c.filter && c.filter.c) || 100, '%') +
        rng('iSa', 'تشبع', 0, 300, 1, (c.filter && c.filter.s) || 100, '%') +
        rng('iHu', 'حرارة', -180, 180, 1, (c.filter && c.filter.h) || 0, '°') +
        rng('iSe', 'سبيا', 0, 100, 1, (c.filter && c.filter.sep) || 0, '%') +
        rng('iBl', 'بلور', 0, 20, 1, (c.filter && c.filter.blur) || 0, 'px') +
        '</div>';
      h += '<div class="insgroup"><b>كروما كي</b>' +
        '<label class="insfield"><span>تشغيل</span><input id="iKeyOn" type="checkbox"' + (c.key && c.key.on ? ' checked' : '') + '></label>' +
        '<label class="insfield"><span>اللون</span><input id="iKeyColor" type="color" value="' + ((c.key && c.key.color) || '#00ff00') + '"></label>' +
        rng('iKeyTol', 'حساسية', 5, 60, 1, (c.key && c.key.tol) || 40, '') +
        '</div>';
    }
    if (!isGraphic) {
      h += '<div class="insgroup"><b>السرعة</b>' +
        rng('iSpeed', 'سرعة', 25, 400, 5, Math.round((c.speed || 1) * 100), '%') + '</div>';
    }
    if (isVisual) {
      h += '<div class="insgroup"><b>كي فريمز</b><div class="kfrow">' +
        [['x', 'مكان أفقي'], ['y', 'مكان رأسي'], ['sc', 'تكبير'], ['rot', 'دوران'], ['op', 'شفافية']].map((pr) => {
          const k = pr[0], lbl = pr[1];
          const n = (c.kf && c.kf[k] ? c.kf[k].length : 0);
          return '<button class="kfbtn" data-kf="' + k + '">◆ ' + lbl + (n ? ' ' + n : '') + '</button>';
        }).join('') +
        '</div><div class="kfrow"><button class="mini" id="iKfClear">مسح الكل</button><span class="kfhint">حط المؤشر و دوس ◆ عشان تسجّل القيمة في اللحظة دي</span></div></div>';
    }
    h += '<div class="insgroup"><b>استيكر</b><div class="stickgrid">' +
      STICKERS.map((e) => '<button class="stick' + (c.kind === 'sticker' && e === c.emoji ? ' on' : '') + '" data-emoji="' + e + '">' + e + '</button>').join('') + '</div></div>';
    h += '<div class="insacts"><button class="mini" id="iSplit">تقسيم</button><button class="mini" id="iDup">نسخة</button><button class="mini danger" id="iDel">حذف</button></div>';
    D.insBody.innerHTML = h;

    const paint = () => { renderLanes(); D.trackarea.style.width = tlWidth() + 'px'; D.tDur.textContent = fmt(dur()); drawPreview(); };
    const commit = (fn) => { pushUndo(); fn(); paint(); renderInspector(); queueSave(); };
    const live = (fn) => { fn(); paint(); };
    const onR = (id, fn, unit) => {
      const el2 = $('#' + id); if (!el2) return;
      const vEl = $('#' + id + 'v');
      el2.addEventListener('input', () => {
        const v = parseFloat(el2.value);
        if (vEl) vEl.textContent = v + (unit || '');
        live(() => fn(v));
      });
      el2.addEventListener('change', () => { pushUndo(); queueSave(); renderInspector(); });
    };
    const onSel2 = (id, fn) => {
      const el2 = $('#' + id); if (!el2) return;
      el2.addEventListener('change', () => commit(() => fn(el2.value)));
    };
    const onNum = (id, fn) => {
      const el2 = $('#' + id); if (!el2) return;
      el2.addEventListener('change', () => { const v = parseFloat(el2.value); if (isFinite(v)) commit(() => fn(v)); });
    };
    onNum('iStart', (v) => { c.start = round3(Math.max(0, v)); });
    onNum('iDur', (v) => {
      const nd = Math.max(MIN_CLIP, v);
      if (isGraphic) c.out = round3(nd);
      else { const a2 = asset(c.assetId); c.out = round3(Math.min(c.in + nd * (c.speed || 1), a2 ? a2.dur : c.in + nd)); }
    });
    onNum('iIn', (v) => { c.in = round3(clamp(v, 0, c.out - MIN_CLIP)); });
    onNum('iOut', (v) => { const a2 = asset(c.assetId); c.out = round3(clamp(v, c.in + MIN_CLIP, a2 ? a2.dur : v)); });
    const tx = $('#iText'); if (tx) tx.addEventListener('input', () => live(() => { c.text = tx.value; }));
    onR('iSize', (v) => { c.size = v / 100; }, '%');
    const col = $('#iColor'); if (col) col.addEventListener('input', () => live(() => { c.color = col.value; }));
    onSel2('iAnim', (v) => { c.anim = Object.assign({ dur: 0.6 }, c.anim, { type: v }); });
    onR('iAnimDur', (v) => { c.anim = Object.assign({ type: 'fade' }, c.anim, { dur: v }); }, 'ث');
    onSel2('iTrans', (v) => { c.trans = Object.assign({ dur: 0.5 }, c.trans, { type: v }); });
    onR('iTransDur', (v) => { c.trans = Object.assign({ type: 'fade' }, c.trans, { dur: v }); }, 'ث');
    onR('iScale', (v) => { c.scale = v / 100; }, '%');
    onR('iRot', (v) => { c.rot = v; }, '°');
    onR('iOp', (v) => { c.opacity = v / 100; }, '%');
    onSel2('iBlend', (v) => { c.blend = v; });
    const cropSet = () => {
      const g = (id, d) => { const e2 = $('#' + id); return e2 ? (parseFloat(e2.value) || d) : d; };
      const x = g('iCropL', 0) / 100, y = g('iCropT', 0) / 100;
      c.crop = { x: x, y: y, w: Math.min(g('iCropW', 100) / 100, 1 - x), h: Math.min(g('iCropH', 100) / 100, 1 - y) };
    };
    ['iCropL', 'iCropT', 'iCropW', 'iCropH'].forEach((id) => onR(id, cropSet, '%'));
    const fset = () => {
      const g = (id, d) => { const e2 = $('#' + id); return e2 ? (parseFloat(e2.value) || 0) : d; };
      c.filter = { b: g('iBr', 100), c: g('iCo', 100), s: g('iSa', 100), h: g('iHu', 0), sep: g('iSe', 0), blur: g('iBl', 0) };
    };
    ['iBr', 'iCo', 'iSa', 'iHu', 'iSe', 'iBl'].forEach((id) => onR(id, fset, ''));
    const kon = $('#iKeyOn');
    if (kon) kon.addEventListener('change', () => commit(() => { c.key = Object.assign({ color: '#00ff00', tol: 40 }, c.key, { on: kon.checked }); }));
    const kc = $('#iKeyColor');
    if (kc) kc.addEventListener('input', () => live(() => { c.key = Object.assign({ on: true, tol: 40 }, c.key, { color: kc.value }); }));
    onR('iKeyTol', (v) => { c.key = Object.assign({ on: true, color: '#00ff00' }, c.key, { tol: v }); }, '');
    onR('iSpeed', (v) => { c.speed = v / 100; }, '%');
    onR('iVol', (v) => { c.vol = v / 100; }, '%');
    onR('iFi', (v) => { c.fi = v; }, 'ث');
    onR('iFo', (v) => { c.fo = v; }, 'ث');
    $$('.kfbtn', D.insBody).forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.kf;
      pushUndo();
      const local = clamp(S.playhead - c.start, 0, clipDur(c));
      let v = 0;
      if (k === 'sc') v = c.scale || 1; else if (k === 'rot') v = c.rot || 0;
      else if (k === 'op') v = (c.opacity == null ? 1 : c.opacity);
      c.kf = c.kf || {};
      const arr = c.kf[k] || [];
      const at = arr.findIndex((x) => Math.abs(x.t - local) < 0.04);
      if (at >= 0) arr[at].v = v; else arr.push({ t: round3(local), v: v });
      arr.sort((p1, p2) => p1.t - p2.t);
      c.kf[k] = arr;
      paint(); renderInspector(); queueSave();
      toast('كي فريم اتسجل');
    }));
    const kcl = $('#iKfClear');
    if (kcl) kcl.addEventListener('click', () => commit(() => { c.kf = {}; }));
    bindStickers();
    drawScope();
    $('#iSplit').addEventListener('click', splitAtPlayhead);
    $('#iDup').addEventListener('click', duplicateSelected);
    $('#iDel').addEventListener('click', deleteSelected);
  }
  function bindStickers() {
    $$('.stick', D.insBody).forEach((b) => b.addEventListener('click', () => {
      const cur = selected();
      if (cur && cur.clip.kind === 'sticker') { pushUndo(); cur.clip.emoji = b.dataset.emoji; renderLanes(); renderInspector(); drawPreview(); queueSave(); }
      else addStickerClip(b.dataset.emoji);
    }));
  }
  function addStickerClip(emoji) {
    const tr = S.proj.tracks.find((t) => t.kind === 'text');
    if (!tr) return;
    const c = addClip(tr, { kind: 'sticker', emoji: emoji, start: round3(S.playhead), in: 0, out: 4, size: 0.18 });
    if (c) { selectClip(tr.id, c.id); renderInspector(); }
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
    setTimeout(() => { const f = D.projModal.querySelector('button'); if (f) f.focus(); }, 40);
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
      const files = Array.from(D.fileInput.files || []);
      addFiles(files).then(() => { D.fileInput.value = ''; }).catch(() => { D.fileInput.value = ''; });
    });
    D.newFolder.addEventListener('click', newFolder);

    D.playBtn.addEventListener('click', togglePlay);
    D.splitBtn.addEventListener('click', splitAtPlayhead);
    D.delBtn.addEventListener('click', deleteSelected);
    D.addText.addEventListener('click', addTextClip);
    bindLayout();
    bindInspector();
    bindCanvas();
    const stepZ = (d) => {
      const cur = S.pzoom === 'fit' ? 1 : S.pzoom;
      setPzoom(clamp(Math.round((cur + d) * 100) / 100, 0.5, 2));
    };
    if (D.pzIn) D.pzIn.addEventListener('click', () => stepZ(0.1));
    if (D.pzOut) D.pzOut.addEventListener('click', () => stepZ(-0.1));
    if (D.pzFit) D.pzFit.addEventListener('click', () => setPzoom('fit'));
    if (D.pzRange) D.pzRange.addEventListener('input', () => setPzoom(parseInt(D.pzRange.value, 10) / 100));
    if (D.pzFs) D.pzFs.addEventListener('click', () => {
      const w = D.previewWrap;
      if (document.fullscreenElement) document.exitFullscreen();
      else if (w.requestFullscreen) w.requestFullscreen();
      setTimeout(fitPreview, 300);
    });
    D.previewWrap.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const cur = S.pzoom === 'fit' ? 1 : S.pzoom;
      setPzoom(clamp(Math.round((cur + (e.deltaY < 0 ? 0.1 : -0.1)) * 100) / 100, 0.5, 2));
    }, { passive: false });
    document.addEventListener('fullscreenchange', () => setTimeout(fitPreview, 200));
    D.voBtn.addEventListener('click', toggleVoiceover);
    D.duckBtn.addEventListener('click', () => {
      S.duck = !S.duck;
      D.duckBtn.classList.toggle('on', S.duck);
      toast(S.duck ? 'الدَكنج شغال: الموسيقى بتوطى وقت الكلام' : 'الدَكنج اتقفل');
    });
    D.expOpen.addEventListener('click', openExport);
    D.expClose.addEventListener('click', () => D.expModal.classList.remove('on'));
    D.expModal.addEventListener('click', (e) => { if (e.target === D.expModal) D.expModal.classList.remove('on'); });
    D.expBtn.addEventListener('click', startExport);
    D.snapBtn.addEventListener('click', () => {
      S.snap = !S.snap;
      D.snapBtn.classList.toggle('on', S.snap);
      toast(S.snap ? 'السناب شغال' : 'السناب مقفول');
    });
    D.zoom.addEventListener('input', () => {
      const anchor = S.playhead * S.px - D.tlScroll.scrollLeft;
      S.px = parseInt(D.zoom.value, 10);
      if (D.zVal) D.zVal.textContent = S.px;
      renderTimeline();
      D.tlScroll.scrollLeft = Math.max(0, S.playhead * S.px - anchor);
    });
    if (D.zFit) D.zFit.addEventListener('click', () => {
      const d = Math.max(1, dur());
      const w = D.tlScroll.clientWidth - 20;
      S.px = clamp(Math.floor(w / (d + 0.5)), 20, 320);
      D.zoom.value = S.px;
      if (D.zVal) D.zVal.textContent = S.px;
      renderTimeline();
      D.tlScroll.scrollLeft = 0;
    });
    const setTool = (t) => {
      S.tool = t;
      if (D.toolSelect) D.toolSelect.classList.toggle('on', t === 'select');
      if (D.toolRazor) D.toolRazor.classList.toggle('on', t === 'razor');
      D.tlScroll.style.cursor = t === 'razor' ? 'crosshair' : '';
    };
    if (D.toolSelect) D.toolSelect.addEventListener('click', () => setTool('select'));
    if (D.toolRazor) D.toolRazor.addEventListener('click', () => setTool('razor'));
    if (D.setIn) D.setIn.addEventListener('click', () => { pushUndo(); S.proj.in = round3(S.playhead); renderRuler(); queueSave(); toast('بداية: ' + fmtTC(S.playhead)); });
    if (D.setOut) D.setOut.addEventListener('click', () => { pushUndo(); S.proj.out = round3(S.playhead); renderRuler(); queueSave(); toast('نهاية: ' + fmtTC(S.playhead)); });
    if (D.clearInOut) D.clearInOut.addEventListener('click', () => { pushUndo(); delete S.proj.in; delete S.proj.out; renderRuler(); queueSave(); });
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
    D.playhead.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      D.playhead.setPointerCapture && D.playhead.setPointerCapture(e.pointerId);
      const mv = (ev) => seekTo(timeAt(ev.clientX));
      const upH = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', upH); window.removeEventListener('pointercancel', upH); };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', upH);
      window.addEventListener('pointercancel', upH);
    });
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
        if (!(e.target.closest && e.target.closest('.lane'))) addFiles(e.dataTransfer.files);
      }
    });

    document.addEventListener('keydown', (e) => {
      const mo = document.querySelector('.modal.on');
      if (mo) {
        if (e.key === 'Escape') { e.preventDefault(); mo.classList.remove('on'); return; }
        if (e.key === 'Tab') {
          const all2 = mo.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
          const list = Array.prototype.filter.call(all2, (x) => !x.disabled && x.offsetParent !== null);
          if (list.length) {
            const first = list[0], last = list[list.length - 1];
            const inside = mo.contains(document.activeElement);
            if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
          }
        }
        return;
      }
      if (e.key === 'Escape' && D.inspector.classList.contains('on')) { insCloseFn(); return; }
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === ' ' || e.code === 'Space') { e.preventDefault(); togglePlay(); }
      else if (k === 's' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); splitAtPlayhead(); }
      else if (k === 'v' && !e.ctrlKey && !e.metaKey) { if (D.toolSelect) D.toolSelect.click(); }
      else if (k === 'c' && !e.ctrlKey && !e.metaKey) { if (D.toolRazor) D.toolRazor.click(); }
      else if (k === 'i' && !e.ctrlKey && !e.metaKey) { if (D.setIn) D.setIn.click(); }
      else if (k === 'o' && !e.ctrlKey && !e.metaKey) { if (D.setOut) D.setOut.click(); }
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
      else if (k === 'escape') {
        if (D.inspector.classList.contains('on')) { insCloseFn(); return; }
        selectClip(null); D.projModal.classList.remove('on');
      }
    });

    window.addEventListener('resize', () => { fitPreview(); });
    window.addEventListener('beforeunload', () => { if (S.proj) { S.proj.playhead = round3(S.playhead); saveNow(); } });
  }

  // ============================================================ on-canvas manipulation
  function clipFrame(c, W, H) {
    const local = S.playhead - c.start;
    const sc = (c.scale == null ? 1 : c.scale) * kfVal(c, 'sc', local, 1);
    const rot = ((c.rot || 0) + kfVal(c, 'rot', local, 0)) * Math.PI / 180;
    const kx = ((c.px || 0) + kfVal(c, 'x', local, 0)) * W;
    const ky = ((c.py || 0) + kfVal(c, 'y', local, 0)) * H;
    let dw = W * 0.5, dh = H * 0.5;
    if (c.kind === 'text') {
      const size = Math.max(10, (c.size || 0.07) * W);
      const lines = String(c.text || '').split('\n');
      ctx.save();
      ctx.font = '700 ' + size + 'px "Noto Sans Arabic","Segoe UI",Tahoma,system-ui,sans-serif';
      let mw = 10;
      lines.forEach((ln) => { mw = Math.max(mw, ctx.measureText(ln || ' ').width); });
      ctx.restore();
      dw = mw; dh = lines.length * size * 1.28;
    } else if (c.kind === 'sticker') {
      const size = Math.max(10, (c.size || 0.18) * W);
      dw = size; dh = size;
    } else {
      const a = asset(c.assetId);
      if (a) {
        const crop = c.crop || { x: 0, y: 0, w: 1, h: 1 };
        const sw = Math.max(1, crop.w * (a.w || 16)), sh = Math.max(1, crop.h * (a.h || 9));
        const fit = Math.min(W / sw, H / sh);
        dw = sw * fit; dh = sh * fit;
      }
    }
    return { cx: W / 2 + kx, cy: H / 2 + ky, dw: dw * sc, dh: dh * sc, rot: rot, sc: sc };
  }
  function rot2(x, y, a) { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
  function handlePoints(f) {
    const hw = f.dw / 2, hh = f.dh / 2;
    const pts = {
      tl: rot2(-hw, -hh, f.rot), tr: rot2(hw, -hh, f.rot),
      bl: rot2(-hw, hh, f.rot), br: rot2(hw, hh, f.rot),
      rt: rot2(0, -hh - 26, f.rot)
    };
    Object.keys(pts).forEach((k) => { pts[k] = [pts[k][0] + f.cx, pts[k][1] + f.cy]; });
    return pts;
  }
  function drawOverlay(c, W, H) {
    const f = clipFrame(c, W, H);
    const pts = handlePoints(f);
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.translate(f.cx, f.cy);
    ctx.rotate(f.rot);
    ctx.strokeStyle = '#3ddc97';
    ctx.lineWidth = Math.max(1.5, W / 800);
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(-f.dw / 2, -f.dh / 2, f.dw, f.dh);
    ctx.setLineDash([]);
    ctx.restore();
    const r = Math.max(6, W / 130);
    ctx.fillStyle = '#3ddc97';
    ctx.strokeStyle = '#0b2418';
    ctx.lineWidth = Math.max(1.5, W / 900);
    ['tl', 'tr', 'bl', 'br'].forEach((k) => {
      ctx.beginPath();
      ctx.rect(pts[k][0] - r, pts[k][1] - r, r * 2, r * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(pts.rt[0], pts.rt[1]);
    ctx.lineTo((pts.tl[0] + pts.tr[0]) / 2, (pts.tl[1] + pts.tr[1]) / 2);
    ctx.strokeStyle = '#3ddc97';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pts.rt[0], pts.rt[1], r * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  function setProp(c, prop, v) {
    const arr = c.kf && c.kf[prop];
    if (arr && arr.length) {
      const local = clamp(S.playhead - c.start, 0, clipDur(c));
      const at = arr.findIndex((x) => Math.abs(x.t - local) < 0.04);
      if (at >= 0) arr[at].v = v; else arr.push({ t: round3(local), v: v });
      arr.sort((p1, p2) => p1.t - p2.t);
      return;
    }
    if (prop === 'x') c.px = v;
    else if (prop === 'y') c.py = v;
    else if (prop === 'sc') c.scale = v;
    else if (prop === 'rot') c.rot = v;
    else if (prop === 'op') c.opacity = v;
  }
  function canvasPos(ev) {
    const r = D.cv.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (D.cv.width / r.width), y: (ev.clientY - r.top) * (D.cv.height / r.height) };
  }
  function topClipAt(x, y) {
    let found = null;
    S.proj.tracks.forEach((t) => {
      t.clips.forEach((c) => {
        if (c.kind === 'audio') return;
        if (!(S.playhead >= c.start - 0.001 && S.playhead < clipEnd(c) - 0.001)) return;
        const f = clipFrame(c, D.cv.width, D.cv.height);
        const [lx, ly] = rot2(x - f.cx, y - f.cy, -f.rot);
        if (Math.abs(lx) <= f.dw / 2 + 6 && Math.abs(ly) <= f.dh / 2 + 6) found = { track: t, clip: c };
      });
    });
    return found;
  }
  function bindCanvas() {
    D.cv.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const W = D.cv.width, H = D.cv.height;
      const pt = canvasPos(e);
      const cur = selected();
      let mode = null;
      if (cur && cur.clip.kind !== 'audio') {
        const f = clipFrame(cur.clip, W, H);
        const pts = handlePoints(f);
        const tol = Math.max(14, W / 60);
        if (Math.hypot(pt.x - pts.rt[0], pt.y - pts.rt[1]) < tol) mode = 'rotate';
        else if (['tl', 'tr', 'bl', 'br'].some((k) => Math.hypot(pt.x - pts[k][0], pt.y - pts[k][1]) < tol)) mode = 'scale';
        else {
          const [lx, ly] = rot2(pt.x - f.cx, pt.y - f.cy, -f.rot);
          if (Math.abs(lx) <= f.dw / 2 && Math.abs(ly) <= f.dh / 2) mode = 'move';
        }
      }
      if (!mode) {
        const hit = topClipAt(pt.x, pt.y);
        if (!hit) { selectClip(null); return; }
        selectClip(hit.track.id, hit.clip.id);
        mode = 'move';
      }
      const c = selected().clip;
      const f0 = clipFrame(c, W, H);
      const base = { px: c.px || 0, py: c.py || 0, sc: c.scale == null ? 1 : c.scale, rot: c.rot || 0 };
      const start = { x: pt.x, y: pt.y, ang: Math.atan2(pt.y - f0.cy, pt.x - f0.cx), dist: Math.max(4, Math.hypot(pt.x - f0.cx, pt.y - f0.cy)) };
      let pushed = false;
      D.cv.setPointerCapture && D.cv.setPointerCapture(e.pointerId);
      const mv = (ev) => {
        if (!pushed) { pushUndo(); pushed = true; }
        const q = canvasPos(ev);
        if (mode === 'move') {
          setProp(c, 'x', round3(base.px + (q.x - start.x) / W));
          setProp(c, 'y', round3(base.py + (q.y - start.y) / H));
        } else if (mode === 'scale') {
          const d = Math.max(4, Math.hypot(q.x - f0.cx, q.y - f0.cy));
          setProp(c, 'sc', round3(clamp((base.sc || 1) * (d / start.dist), 0.05, 4)));
        } else {
          const ang = Math.atan2(q.y - f0.cy, q.x - f0.cx);
          let deg = (ang - start.ang) * 180 / Math.PI;
          while (deg > 180) deg -= 360;
          while (deg < -180) deg += 360;
          setProp(c, 'rot', Math.round(base.rot + deg));
        }
        drawPreview();
      };
      const upH = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', upH);
        window.removeEventListener('pointercancel', upH);
        if (pushed) { renderInspector(); queueSave(); }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', upH);
      window.addEventListener('pointercancel', upH);
    });
  }

  // ============================================================ resizable layout
  const LAY_KEY = 'ed-layout';
  const LAY_DEF = { lib: 280, ins: 236, tl: 380 };
  function layGet() {
    try { return Object.assign({}, LAY_DEF, JSON.parse(localStorage.getItem(LAY_KEY) || '{}')); }
    catch (e) { return Object.assign({}, LAY_DEF); }
  }
  function laySet(obj) {
    try { localStorage.setItem(LAY_KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function layApply() {
    const L = layGet();
    const maxLib = Math.max(200, Math.round(window.innerWidth * 0.45));
    const maxIns = Math.max(180, Math.round(window.innerWidth * 0.4));
    const maxTl = Math.max(180, window.innerHeight - 320);
    const lib = clamp(L.lib, 180, maxLib);
    const ins = clamp(L.ins, 170, maxIns);
    const tl = clamp(L.tl, 170, maxTl);
    D.lib.style.flex = '0 0 ' + lib + 'px';
    D.lib.style.width = lib + 'px';
    D.timeline.style.flex = '0 0 ' + tl + 'px';
    fitPreview();
    return { lib: lib, ins: ins, tl: tl };
  }
  function bindSplit(el, axis, apply) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const start = axis === 'row' ? e.clientY : e.clientX;
      const base = layGet();
      el.classList.add('on');
      document.body.classList.add('resizing');
      document.body.classList.add(axis === 'row' ? 'vrow' : 'vcol');
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const d = (axis === 'row' ? ev.clientY : ev.clientX) - start;
        apply(base, d);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        el.classList.remove('on');
        document.body.classList.remove('resizing', 'vrow', 'vcol');
        const L = {
          lib: Math.round(D.lib.getBoundingClientRect().width),
          ins: Math.round(D.inspector.getBoundingClientRect().width),
          tl: Math.round(D.timeline.getBoundingClientRect().height)
        };
        laySet(L);
        layApply();
        try { const pz = localStorage.getItem('ed-pzoom'); if (pz) { S.pzoom = parseFloat(pz) || 'fit'; if (D.pzRange) D.pzRange.value = Math.round(S.pzoom * 100); } } catch (e) {}
        drawWaves();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }
  function insOpen() {
    D.inspector.classList.add('on');
    const tr = document.querySelector('.transport');
    const limit = tr ? tr.getBoundingClientRect().top : (window.innerHeight - 200);
    const topNow = parseFloat(D.inspector.style.top) || 70;
    const maxH = Math.max(180, Math.round(limit - topNow - 10));
    D.inspector.style.maxHeight = maxH + 'px';
    const st = insPos();
    D.inspector.style.top = st.top + 'px';
    D.inspector.style.left = st.left + 'px';
    D.inspector.style.right = 'auto';
    if (window.innerWidth > 760) D.inspector.style.width = st.w + 'px';
  }
  function insCloseFn() { D.inspector.classList.remove('on'); }
  function insPos() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem('ed-inspos') || 'null'); } catch (e) {}
    if (!st) {
      const w = Math.min(320, Math.max(240, Math.round(window.innerWidth * 0.24)));
      const pv = D.previewWrap ? D.previewWrap.getBoundingClientRect() : null;
      const right = pv ? pv.right : window.innerWidth - 16;
      st = { left: Math.max(8, Math.round(right - w - 10)), top: 70, w: w };
    }
    return st;
  }
  function bindInspector() {
    D.insBtn.addEventListener('click', () => {
      if (D.inspector.classList.contains('on')) return insCloseFn();
      if (!S.sel) return toast('اختار مقطع الأول', true);
      renderInspector();
      insOpen();
    });
    D.insClose.addEventListener('click', insCloseFn);
    const head = D.insHead;
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      if (window.innerWidth <= 760) return;
      e.preventDefault();
      const r = D.inspector.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      head.setPointerCapture && head.setPointerCapture(e.pointerId);
      const mv = (ev) => {
        const left = clamp(ev.clientX - dx, 4, window.innerWidth - r.width - 4);
        const top = clamp(ev.clientY - dy, 52, window.innerHeight - 80);
        D.inspector.style.left = Math.round(left) + 'px';
        D.inspector.style.top = Math.round(top) + 'px';
        D.inspector.style.right = 'auto';
      };
      const upH = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', upH);
        window.removeEventListener('pointercancel', upH);
        const rr = D.inspector.getBoundingClientRect();
        try { localStorage.setItem('ed-inspos', JSON.stringify({ left: Math.round(rr.left), top: Math.round(rr.top), w: Math.round(rr.width) })); } catch (err) {}
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', upH);
      window.addEventListener('pointercancel', upH);
    });
  }
  function bindLayout() {
    bindSplit(D.vsplit, 'row', (base, d) => {
      const tl = clamp(base.tl - d, 170, Math.max(180, window.innerHeight - 320));
      D.timeline.style.flex = '0 0 ' + tl + 'px';
      fitPreview();
    });
    bindSplit(D.hsplitL, 'col', (base, d) => {
      const lib = clamp(base.lib + d, 180, Math.max(200, Math.round(window.innerWidth * 0.45)));
      D.lib.style.flex = '0 0 ' + lib + 'px';
      D.lib.style.width = lib + 'px';
      fitPreview();
    });
    D.layReset.addEventListener('click', () => {
      laySet(LAY_DEF);
      layApply();
      drawWaves();
      toast('الأحجام رجعت للافتراضي');
    });
    window.addEventListener('resize', () => { layApply(); });
  }

  // ============================================================ studio takes (read-only bridge)
  const STUDIO_DB = 'studio-db';
  let sdb = null;
  function openStudio() {
    return new Promise((res) => {
      try {
        const has = indexedDB.databases ? indexedDB.databases() : Promise.resolve(null);
        has.then((dbs) => {
          if (dbs && dbs.length && !dbs.some((d) => d.name === STUDIO_DB)) return res(null);
          const rq = indexedDB.open(STUDIO_DB);
          rq.onsuccess = () => { sdb = rq.result; res(sdb); };
          rq.onerror = () => res(null);
          rq.onblocked = () => res(null);
        }).catch(() => res(null));
      } catch (e) { res(null); }
    });
  }
  function studioAll() {
    return openStudio().then((d) => {
      if (!d || !d.objectStoreNames.contains('takes')) return [];
      return new Promise((res) => {
        try {
          const rq = d.transaction('takes', 'readonly').objectStore('takes').getAll();
          rq.onsuccess = () => res(rq.result || []);
          rq.onerror = () => res([]);
        } catch (e) { res([]); }
      });
    });
  }
  function studioBlob(sid) {
    const parts = String(sid).split(':');
    const tid = parts[1], which = parts[2];
    return openStudio().then((d) => {
      if (!d) return null;
      return new Promise((res) => {
        try {
          const rq = d.transaction('takes', 'readonly').objectStore('takes').get(tid);
          rq.onsuccess = () => {
            const t = rq.result;
            if (!t) return res(null);
            res(which === 'a' ? (t.audioBlob || null) : (t.videoBlob || null));
          };
          rq.onerror = () => res(null);
        } catch (e) { res(null); }
      });
    });
  }
  function peakThumb(peaks) {
    const arr = peaks && peaks.peaks ? peaks.peaks : null;
    if (!arr || !arr.length) return '';
    const c = document.createElement('canvas');
    c.width = 220; c.height = 110;
    const g = c.getContext('2d');
    g.fillStyle = '#0d0f13'; g.fillRect(0, 0, 220, 110);
    g.fillStyle = '#3ddc97';
    const step = Math.max(1, Math.floor(arr.length / 110));
    for (let x = 0; x < 110; x++) {
      let m = 0;
      for (let k = 0; k < step; k++) m = Math.max(m, arr[x * step + k] || 0);
      const hh = Math.max(2, m * 92);
      g.fillRect(4 + x * 2, 55 - hh / 2, 1.5, hh);
    }
    return c.toDataURL('image/jpeg', 0.7);
  }
  function buildStudioAssets(takes) {
    const out = [];
    (takes || []).forEach((t) => {
      const dt = new Date(t.createdAt || Date.now());
      const nm = (t.name && String(t.name).trim()) || ('تسجيل ' + dt.toLocaleDateString('ar-EG'));
      const dur = t.duration || 5;
      if (t.videoBlob) out.push({ id: 'st:' + t.id + ':v', name: nm, kind: 'video', dur: dur, w: 0, h: 0, size: t.videoBlob.size, thumb: '', studio: true, addedAt: t.createdAt || 0 });
      if (t.audioBlob) out.push({ id: 'st:' + t.id + ':a', name: nm + ' (صوت)', kind: 'audio', dur: dur, w: 0, h: 0, size: t.audioBlob.size, thumb: peakThumb(t.peaks), studio: true, addedAt: t.createdAt || 0 });
    });
    return out.sort((a, b) => b.addedAt - a.addedAt);
  }
  function refreshStudio() {
    return studioAll().then((takes) => {
      S.studioAssets = buildStudioAssets(takes);
      return S.studioAssets;
    }).catch(() => { S.studioAssets = []; return []; });
  }
  // ---- open a studio take handed over by the studio page: editor.html?take=<id>
  function showTakeNotice(msg, bad) {
    const el = document.getElementById('takeNotice');
    if (!el) { toast(msg, !!bad); return; }
    el.className = 'takeNotice' + (bad ? ' bad' : '');
    el.innerHTML = '<span>' + esc(msg) + '</span><button class="mini" type="button" aria-label="قفل الرسالة">✕</button>';
    el.hidden = false;
    const b = el.querySelector('button');
    if (b) b.addEventListener('click', () => { el.hidden = true; });
  }
  function openTakeFromUrl() {
    let tid = '';
    try { tid = new URLSearchParams(location.search).get('take') || ''; } catch (e) {}
    if (!tid) return;
    tid = String(tid).trim();
    const cleanUrl = () => {
      try {
        const u = new URL(location.href);
        u.searchParams.delete('take');
        history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
      } catch (e) {}
    };
    const list = S.studioAssets || [];
    const a2 = list.find((x) => x.id === 'st:' + tid + ':v') || list.find((x) => x.id === 'st:' + tid + ':a');
    cleanUrl();
    if (!a2) {
      showTakeNotice(list.length
        ? 'التسجيل اللي جاي من الاستوديو مش موجود في المتصفح ده — يمكن اتمسح. اختار تسجيل تاني من تاب «تسجيلات الاستوديو»، أو ارفع الفيديو من جهازك.'
        : 'مفيش تسجيلات استوديو في المتصفح ده. سجّل من صفحة الاستوديو الأول، أو ارفع فيديو من جهازك على المكتبة.', true);
      return;
    }
    if (!(a2.size > 0)) {
      showTakeNotice('التسجيل ده فاضي (مفيش بيانات متسجلة). سجّل واحد جديد من الاستوديو.', true);
      return;
    }
    S.folder = 'studio';
    renderFolders(); renderAssets();
    S.playhead = 0;
    addAssetToTimeline(a2.id, 0);
    seekTo(0);
    if (D.trackarea) D.trackarea.scrollLeft = 0;
    showTakeNotice('التسجيل «' + a2.name + '» اتفتح على التايم لاين في المسار ' + (a2.kind === 'audio' ? 'A1' : 'V1') + '.');
  }

  // ============================================================ batch C: audio + export
  const PEAKS = new Map();
  function peaksFor(a) {
    if (!a || a.kind === 'image') return null;
    if (PEAKS.has(a.id)) return PEAKS.get(a.id);
    PEAKS.set(a.id, null);
    loadAssetBlob(a).then((u) => fetch(u)).then((r) => r.arrayBuffer()).then((buf) => {
      const AC = window.AudioContext || window.webkitAudioContext;
      const actx = new AC();
      return actx.decodeAudioData(buf.slice(0)).then((ab) => {
        const ch = ab.getChannelData(0);
        const n = 500;
        const step = Math.max(1, Math.floor(ch.length / n));
        const out = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          let m = 0;
          for (let k = 0; k < step; k++) { const v = Math.abs(ch[i * step + k] || 0); if (v > m) m = v; }
          out[i] = m;
        }
        try { actx.close(); } catch (e) {}
        PEAKS.set(a.id, out);
        drawWaves();
        return out;
      });
    }).catch(() => {});
    return null;
  }
  function drawWaves() {
    D.lanes.querySelectorAll('.clip').forEach((node) => {
      const f = findClip(node.dataset.tid, node.dataset.cid);
      if (!f) return;
      const c = f.clip;
      const a = c.assetId ? asset(c.assetId) : null;
      if (!a || a.kind === 'image' || c.kind === 'text' || c.kind === 'sticker') return;
      const pk = PEAKS.get(a.id);
      if (!pk) { peaksFor(a); return; }
      let cv2 = node.querySelector('canvas.wavecv');
      if (!cv2) { cv2 = document.createElement('canvas'); cv2.className = 'wavecv'; node.appendChild(cv2); }
      const w = Math.max(4, Math.round(clipDur(c) * S.px)), hh = 22;
      cv2.width = w; cv2.height = hh;
      cv2.style.width = w + 'px'; cv2.style.height = hh + 'px';
      const g = cv2.getContext('2d');
      g.clearRect(0, 0, w, hh);
      g.fillStyle = 'rgba(61,220,151,.8)';
      const total = a.dur || 1;
      for (let x = 0; x < w; x++) {
        const t0 = c.in + (x / Math.max(1, w)) * (c.out - c.in);
        const i = clamp(Math.floor((t0 / total) * pk.length), 0, pk.length - 1);
        const v = pk[i] || 0;
        const bh = Math.max(1, v * hh);
        g.fillRect(x, (hh - bh) / 2, 1, bh);
      }
    });
  }
  function hasVideoAudio() {
    return activeAt(S.playhead).some((x) => x.clip.kind === 'video');
  }
  function clipGain(c) {
    const anySolo = S.proj.tracks.some((t) => t.solo);
    const tr2 = S.proj.tracks.find((t) => t.clips.indexOf(c) >= 0);
    if (tr2 && (tr2.mute || (anySolo && !tr2.solo))) return 0;
    let v = c.vol == null ? 1 : c.vol;
    const d = clipDur(c), local = S.playhead - c.start;
    if (c.fi) v *= clamp(local / c.fi, 0, 1);
    if (c.fo) v *= clamp((d - local) / c.fo, 0, 1);
    if (S.duck && c.kind === 'audio' && hasVideoAudio()) v *= 0.28;
    return clamp(v, 0, 1);
  }
  function applyGains() {
    if (!S.proj) return;
    activeAt(S.playhead).forEach(({ clip }) => {
      if (clip.kind !== 'audio' && clip.kind !== 'video') return;
      const a = asset(clip.assetId);
      if (!a) return;
      const rec = S.els.get(a.id);
      if (rec && rec.el) { try { rec.el.volume = clipGain(clip); } catch (e) {} }
    });
  }
  // ---- voiceover
  let voRec = null, voChunks = [], voStart = 0;
  function toggleVoiceover() {
    if (voRec && voRec.state === 'recording') { voRec.stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('المتصفح مش بيدعم المايك', true);
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      voChunks = [];
      const mr = new MediaRecorder(stream);
      voRec = mr;
      voStart = S.playhead;
      mr.ondataavailable = (e) => { if (e.data && e.data.size) voChunks.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        D.voBtn.classList.remove('rec');
        const blob = new Blob(voChunks, { type: mr.mimeType || 'audio/webm' });
        const a = {
          id: uid('a'), name: 'تعليق صوتي ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
          kind: 'audio', dur: 0, w: 0, h: 0, size: blob.size, folderId: null,
          thumb: '', addedAt: Date.now()
        };
        const f = new File([blob], a.name + '.webm', { type: blob.type || 'audio/webm' });
        probe(f, 'audio').then((info) => {
          a.dur = round3(info.dur); a.thumb = info.thumb;
          return put('assets', a).then(() => put('blobs', { id: a.id, blob: blob }));
        }).then(() => {
          S.assets.push(a);
          renderAssets(); renderFolders();
          addAssetToTimelineAt(a.id, voStart);
          toast('التعليق الصوتي اتضاف');
        });
      };
      mr.start();
      D.voBtn.classList.add('rec');
      toast('بيسجل تعليق… دوس تاني عشان تقف');
    }).catch(() => toast('مش قادر أوصل للمايك — اسمح للمتصفح', true));
  }
  function addAssetToTimelineAt(assetId, at) {
    const a = asset(assetId);
    if (!a) return;
    const tr = S.proj.tracks.find((t) => t.kind === 'audio') || S.proj.tracks[0];
    addClip(tr, { kind: a.kind, assetId: a.id, start: round3(at || 0), in: 0, out: a.dur || 3 });
  }
  // ---- scopes (histogram)
  function drawScope() {
    const cv2 = $('#scope');
    if (!cv2) return;
    const g = cv2.getContext('2d');
    const w = cv2.width, h = cv2.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#14161b'; g.fillRect(0, 0, w, h);
    let data;
    try {
      const tmp = document.createElement('canvas');
      tmp.width = 160; tmp.height = 90;
      tmp.getContext('2d').drawImage(D.cv, 0, 0, 160, 90);
      data = tmp.getContext('2d').getImageData(0, 0, 160, 90).data;
    } catch (e) { return; }
    const hist = new Array(32).fill(0);
    for (let i = 0; i < data.length; i += 4) {
      const l = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
      hist[Math.min(31, Math.floor(l / 8))]++;
    }
    const mx = Math.max.apply(null, hist) || 1;
    g.fillStyle = 'rgba(61,220,151,.75)';
    for (let i = 0; i < 32; i++) {
      const bh = (hist[i] / mx) * (h - 6);
      g.fillRect(i * (w / 32), h - bh, (w / 32) - 1, bh);
    }
  }
  // ---- export
  let exporting = false;
  function openExport() {
    if (!S.proj || dur() <= 0) return toast('التايم لاين فاضي', true);
    D.expModal.classList.add('on');
    setTimeout(() => { const f = D.expBtn; if (f) f.focus(); }, 40);
    D.expBar.style.width = '0%';
    D.expTxt.textContent = 'جاهز';
  }
  function startExport() {
    if (exporting) return;
    const target = parseInt($('#expRes').value, 10) || 720;
    const R = RATIOS[S.proj.ratio];
    const w = Math.round(target * (R.w / R.h)), h2 = target;
    const oldW = D.cv.width, oldH = D.cv.height;
    D.cv.width = w; D.cv.height = h2;
    fitPreview();
    exporting = true;
    S.exporting = true;
    D.expBtn.disabled = true;
    D.expTxt.textContent = 'بيصدّر…';
    const stream = D.cv.captureStream(30);
    const tracks = stream.getVideoTracks().slice();
    let actx = null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
      const dest = actx.createMediaStreamDestination();
      S.proj.tracks.forEach((t) => t.clips.forEach((c) => {
        if (c.kind === 'text' || c.kind === 'sticker') return;
        const a = asset(c.assetId);
        if (!a || a.kind === 'image') return;
        const rec = ensureEl(a);
        if (!rec || !rec.el || rec.el.__src) return;
        try {
          const src = actx.createMediaElementSource(rec.el);
          const gain = actx.createGain();
          src.connect(gain);
          gain.connect(dest);
          gain.connect(actx.destination);
          rec.el.__src = src; rec.el.__gain = gain;
        } catch (e) {}
      }));
      dest.stream.getAudioTracks().forEach((t2) => tracks.push(t2));
    } catch (e) {}
    let rec2 = null;
    const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find((t2) => window.MediaRecorder && MediaRecorder.isTypeSupported(t2)) || '';
    try {
      rec2 = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: Math.round(w * h2 * 0.12) } : undefined);
    } catch (e) {
      exporting = false; D.expBtn.disabled = false; D.expTxt.textContent = 'التصدير مش مدعوم';
      D.cv.width = oldW; D.cv.height = oldH; fitPreview();
      return toast('المتصفح مش بيدعم التصدير', true);
    }
    const chunks = [];
    rec2.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec2.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const u = URL.createObjectURL(blob);
      const aEl = document.createElement('a');
      aEl.href = u;
      const fname = (S.proj.name || 'montage') + '-' + target + 'p.webm';
      aEl.download = fname;
      document.body.appendChild(aEl);
      aEl.click();
      aEl.remove();
      setTimeout(() => URL.revokeObjectURL(u), 20000);
      D.expTxt.textContent = 'خلص — ' + fname + ' نزل (' + bytes(blob.size) + ')';
      D.expTxt.title = fname;
      D.expBar.style.width = '100%';
      D.expBtn.disabled = false;
      exporting = false;
      S.exporting = false;
      D.cv.width = oldW; D.cv.height = oldH; fitPreview(); drawPreview();
      if (actx) { try { actx.close(); } catch (e) {} }
      toast('التصدير خلص');
    };
    stop();
    S.playhead = 0;
    positionPlayhead();
    rec2.start(200);
    play();
    const watch = setInterval(() => {
      const d = dur() || 1;
      D.expBar.style.width = Math.min(100, Math.round((S.playhead / d) * 100)) + '%';
      D.expTxt.textContent = 'بيصدّر… ' + Math.round((S.playhead / d) * 100) + '%';
      if (!S.playing || S.playhead >= d - 0.02) {
        clearInterval(watch);
        setTimeout(() => { try { if (rec2.state !== 'inactive') rec2.stop(); } catch (e) {} }, 400);
      }
    }, 250);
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
        layApply();
        renderFolders(); renderAssets();
        refreshStudio().then(() => { renderFolders(); renderAssets(); openTakeFromUrl(); });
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
