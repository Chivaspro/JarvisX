// Viewports: a box on the screen that plays a video, shows a picture or the webcam, drawn like the reminders card:
// a stepped pixel frame with a cyan glow, a title bar with signal squares, a pin and a close button, scanlines, and a
// footer that says what's showing. It sizes itself to what it shows (its proportions, at most 42% of the screen wide),
// can be dragged by its title bar and resized from its corner. The pin locks its place and size.
// Click-through: the host asks Jarvis.viewportHit(x, y) (core.js), the same as for the ask bar.
// API: Jarvis.viewport.handle({ action: 'show', media: 'video'|'image'|'webcam', url | data + mediaType, title })
//      Jarvis.viewport.handle({ action: 'close' }) and Jarvis.viewport.close()
(() => {
  const R = window.Jarvis;
  if (typeof document === 'undefined' || !R) return;
  const MIN_W = 240, FRAC = 0.42, MARGIN = 16, HEAD = 26, FOOT = 24, EDGE_W = 1.5, STEP = 4, STEPS = 2, DEFAULT_ASPECT = 16 / 9;
  // The card's colours (ink.js and glass.js): teal edge and glow, dark glass, the text and dim tones.
  const ACC = 'var(--accent)', HOT = 'var(--accent-hi)', DEEP = 'var(--line-hi)', GLASS = 'var(--bg)', TEXT = 'var(--ink)', DIM = 'var(--ink-2)', INKDARK = 'var(--accent-ink)', CORAL = '#ff8a7a', MID = 'var(--accent-lo)';
  const MONO = '"Martian Mono", ui-monospace, Menlo, monospace';
  const CSS = `
.vp { position: fixed; display: none; z-index: 60; box-sizing: border-box; color: ${TEXT}; font-family: ${MONO};
  filter: drop-shadow(0 0 4px rgba(var(--accent-rgb), 0.7)) drop-shadow(0 4px 7px rgba(0, 0, 0, 0.35)); }
.vp.is-opening { animation: vp-enter 220ms cubic-bezier(.18, .75, .25, 1) both; }
.vp.is-closing { animation: vp-exit 160ms cubic-bezier(.4, 0, 1, 1) both; pointer-events: none; }
.vp-edge { position: absolute; inset: 0; background: ${ACC}; }
.vp-in { position: absolute; inset: ${EDGE_W}px; overflow: hidden; background: ${GLASS}; }
.vp-glint { position: absolute; left: 12px; top: 0; height: 1px; width: min(45%, 90px); background: rgba(255, 255, 255, 0.6); }
.vp-head { position: absolute; left: 0; right: 0; top: 0; height: ${HEAD}px; display: grid; grid-template-columns: auto 1fr auto auto;
  align-items: center; gap: 6px; padding: 0 8px 0 12px; box-sizing: border-box; background: rgba(var(--accent-rgb), 0.06); cursor: move; user-select: none; touch-action: none; }
.vp-sig { display: flex; gap: 7px; }
.vp-sig i { width: 5px; height: 5px; background: ${ACC}; display: block; }
.vp-sig i + i { background: ${DEEP}; }
.vp-title { min-width: 0; text-align: center; font: 500 10px/1 ${MONO}; color: ${DIM}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vp-btn { width: 22px; height: 22px; padding: 0; border: 0; background: transparent; color: ${DIM}; display: grid; place-items: center; cursor: pointer; }
.vp-btn:hover { color: ${HOT}; }
.vp-btn:focus-visible { outline: 1px solid ${HOT}; outline-offset: 1px; }
.vp-btn svg { display: block; fill: currentColor; shape-rendering: crispEdges; }
.vp-pin { width: 20px; height: 18px; }
.vp-pin svg { width: 20px; height: 18px; }
.vp-pin[aria-pressed="true"] { background: ${ACC}; color: ${INKDARK}; }
.vp-pin[aria-pressed="true"]:hover { background: ${HOT}; color: ${INKDARK}; }
.vp-line { position: absolute; left: 2px; right: 2px; top: ${HEAD}px; height: 1px; background: ${DEEP}; }
.vp-body { position: absolute; left: 10px; right: 10px; top: ${HEAD + 8}px; bottom: ${FOOT + 8}px; overflow: hidden; background: var(--panel);
  border: 1px solid ${DEEP}; display: flex; align-items: center; justify-content: center; }
.vp-body video, .vp-body img, .vp-body iframe { width: 100%; height: 100%; object-fit: contain; border: 0; display: block; background: var(--panel); }
.vp-body.is-loading { background: repeating-linear-gradient(90deg, var(--selected) 0 3px, var(--selected-strong) 3px 6px); animation: vp-static 0.16s steps(2) infinite; }
.vp-msg { margin: 0; padding: 10px; text-align: center; font: 500 11px/1.4 ${MONO}; color: ${DIM}; }
.vp-msg.is-error { color: ${CORAL}; }
.vp-foot { position: absolute; left: 0; right: 0; bottom: 0; height: ${FOOT}px; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between;
  padding: 0 22px 0 12px; border-top: 1px solid ${DEEP}; font: 500 10px/1 ${MONO}; color: ${DIM}; }
.vp-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
.vp-play { display: none; width: 16px; height: 16px; padding: 0; border: 1px solid ${DEEP}; background: transparent; color: ${ACC}; cursor: pointer; place-items: center; }
.vp.is-video .vp-play { display: grid; }
.vp-play:hover { border-color: ${ACC}; color: ${HOT}; }
.vp-play:focus-visible { outline: 1px solid ${HOT}; outline-offset: 1px; }
.vp-play svg { width: 10px; height: 10px; fill: currentColor; shape-rendering: crispEdges; }
.vp-seek { position: absolute; left: 0; right: 0; top: -1px; height: 4px; display: none; cursor: pointer; background: rgba(var(--accent-rgb), 0.12); }
.vp.is-video .vp-seek { display: block; }
.vp-seek-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: ${ACC}; box-shadow: 0 0 4px ${ACC}; }
.vp-body.is-video { cursor: pointer; }
.vp-grip { position: absolute; right: 0; bottom: 0; width: 13px; height: 13px; cursor: nwse-resize; touch-action: none;
  background: linear-gradient(135deg, transparent 50%, ${MID} 50%); }
.vp.is-live .vp-sig i:first-child, .vp.is-playing .vp-sig i:first-child { animation: vp-blink 1s steps(2, end) infinite; }
.vp.is-locked .vp-head { cursor: default; }
.vp.is-locked .vp-grip { display: none; }
@keyframes vp-enter { from { opacity: 0; transform: translateY(6px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes vp-exit { from { opacity: 1; transform: translateY(0) scale(1); } to { opacity: 0; transform: translateY(5px) scale(.985); } }
@keyframes vp-blink { 50% { opacity: 0.15; } }
@keyframes vp-static { 50% { background-position: 3px 0; } }
@media (prefers-reduced-motion: reduce) { .vp.is-opening, .vp.is-closing { animation: none; } }`;

  // The card's own glyphs (ink.js pinIcon and the close X), as rectangles in each button's own grid.
  const PLAY_RECTS = [[3, 2, 1, 6], [4, 3, 1, 4], [5, 4, 1, 2]];
  const PAUSE_RECTS = [[2, 2, 2, 6], [6, 2, 2, 6]];
  const PIN_RECTS = [[6, 3, 8, 2], [8, 5, 4, 4], [5, 9, 10, 2], [9, 11, 2, 4]];
  const X_RECTS = [];
  for (let k = -3; k <= 3; k++) { X_RECTS.push([11 + k - 1, 11 + k - 1, 2, 2]); X_RECTS.push([11 + k - 1, 11 - k - 1, 2, 2]); }

  let seek = null, seekFill = null, playBtn = null, glint = null, root = null, edge = null, inner = null, head = null, sig = null, title = null, pinBtn = null, closeBtn = null, line = null;
  let body = null, msg = null, foot = null, label = null, status = null, grip = null;
  let rect = null, lastPos = null, aspect = DEFAULT_ASPECT, kind = null, locked = false, media = null, stream = null, objectUrl = null;
  let drag = null, gen = 0;
  let transitionSeq = 0, closeTimer = 0, closeEnd = null, openEnd = null;

  const W = () => window.innerWidth, H = () => window.innerHeight;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const NS = 'http://www.w3.org/2000/svg';
  function icon(vw, vh, rects) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${vw} ${vh}`); s.setAttribute('aria-hidden', 'true');
    for (const [x, y, w, h] of rects) {
      const q = document.createElementNS(NS, 'rect');
      q.setAttribute('x', x); q.setAttribute('y', y); q.setAttribute('width', w); q.setAttribute('height', h);
      s.appendChild(q);
    }
    return s;
  }
  // The stepped pixel outline of the reminders card: two-step notches at every corner, inset s pixels.
  function stepped(w, h, s = 0) {
    const c = STEP, d = STEP * STEPS;
    const p = [
      [s + d, s], [w - s - d, s], [w - s - d, s + c], [w - s - c, s + c], [w - s - c, s + d], [w - s, s + d],
      [w - s, h - s - d], [w - s - c, h - s - d], [w - s - c, h - s - c], [w - s - d, h - s - c], [w - s - d, h - s],
      [s + d, h - s], [s + d, h - s - c], [s + c, h - s - c], [s + c, h - s - d], [s, h - s - d], [s, s + d], [s + c, s + d], [s + c, s + c], [s + d, s + c],
    ];
    return `polygon(${p.map(([x, y]) => `${Math.round(x)}px ${Math.round(y)}px`).join(', ')})`;
  }
  const fmt = (sec) => { const s = Math.max(0, Math.floor(sec || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function build() {
    if (root) return;
    const style = el('style'); style.textContent = CSS; document.head.appendChild(style);
    root = el('div', 'vp'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Viewport');
    edge = el('div', 'vp-edge'); inner = el('div', 'vp-in');
    head = el('div', 'vp-head');
    sig = el('span', 'vp-sig'); sig.append(el('i'), el('i'));
    title = el('span', 'vp-title');
    pinBtn = el('button', 'vp-btn vp-pin'); pinBtn.type = 'button'; pinBtn.title = 'Lock its place and size'; pinBtn.setAttribute('aria-label', 'Pin: lock its place and size'); pinBtn.setAttribute('aria-pressed', 'false'); pinBtn.append(icon(20, 18, PIN_RECTS));
    closeBtn = el('button', 'vp-btn'); closeBtn.type = 'button'; closeBtn.title = 'Close'; closeBtn.setAttribute('aria-label', 'Close viewport'); closeBtn.append(icon(22, 22, X_RECTS));
    head.append(sig, title, pinBtn, closeBtn);
    line = el('div', 'vp-line');
    body = el('div', 'vp-body');
    msg = el('p', 'vp-msg');
    foot = el('div', 'vp-foot');
    playBtn = el('button', 'vp-play'); playBtn.type = 'button'; playBtn.setAttribute('aria-label', 'Pause'); playBtn.title = 'Pause';
    playBtn.append(icon(10, 10, PAUSE_RECTS));
    playBtn.addEventListener('click', () => toggle());
    label = el('span', 'vp-label'); status = el('span', 'vp-status');
    const left = el('span', 'vp-left'); left.append(playBtn, label);
    seek = el('div', 'vp-seek'); seekFill = el('div', 'vp-seek-fill'); seek.append(seekFill);
    seek.addEventListener('pointerdown', (e) => {
      const v = current(); if (!v || !Number.isFinite(v.duration)) return;
      const r = seek.getBoundingClientRect(); v.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * v.duration;
      showProgress(v);
    });
    foot.append(seek, left, status);
    grip = el('div', 'vp-grip'); grip.setAttribute('aria-hidden', 'true');
    glint = el('div', 'vp-glint');
    inner.append(glint, head, line, body, foot, grip);
    root.append(edge, inner);
    document.body.appendChild(root);
    pinBtn.addEventListener('click', () => setLocked(!locked));
    closeBtn.addEventListener('click', () => close_());
    head.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) startDrag(e, 'move'); });
    grip.addEventListener('pointerdown', (e) => startDrag(e, 'resize'));
  }

  // Play and pause: the video's own state decides the button (autoplay can be blocked, and a video can end).
  function setPlaying(on) {
    if (!root) return;
    root.classList.toggle('is-playing', !!on);
    playBtn.replaceChildren(icon(10, 10, on ? PAUSE_RECTS : PLAY_RECTS));
    playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
    playBtn.title = on ? 'Pause' : 'Play';
  }
  function showProgress(v) {
    if (!seekFill || !v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    seekFill.style.width = `${Math.min(100, (v.currentTime / v.duration) * 100)}%`;
    if (status) status.textContent = `${fmt(v.currentTime)} / ${fmt(v.duration)}`;
  }
  function current() { return media?.tagName === 'VIDEO' && kind === 'video' ? media : null; }
  function pause() { const v = current(); if (v) v.pause(); }
  function resume() {
    const v = current();
    if (!v) return;
    // A rejected play (the browser stopped it) is not an error to throw: the button just stays on Play.
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(() => setPlaying(false));
  }
  function toggle() { const v = current(); if (!v) return; if (v.paused) resume(); else pause(); }

  function setLocked(on) {
    locked = !!on;
    root.classList.toggle('is-locked', locked);
    pinBtn.setAttribute('aria-pressed', String(locked));
    pinBtn.title = locked ? 'Unlock' : 'Lock its place and size';
  }

  // Moving by the title, resizing by the corner; pointer capture keeps the drag even off the box. Locked: neither.
  function startDrag(e, mode) {
    if (!rect || locked || e.button > 0) return;
    e.preventDefault();
    drag = { mode, x0: e.clientX, y0: e.clientY, rect: rect.slice(), el: e.currentTarget };
    drag.el.setPointerCapture?.(e.pointerId);
    drag.el.addEventListener('pointermove', onDrag);
    drag.el.addEventListener('pointerup', endDrag, { once: true });
    drag.el.addEventListener('pointercancel', endDrag, { once: true });
  }
  function onDrag(e) {
    if (!drag || !rect) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0, [x, y, w, h] = drag.rect;
    if (drag.mode === 'move') {
      place(Math.min(Math.max(0, x + dx), W() - w), Math.min(Math.max(0, y + dy), H() - h), w, h);
    } else {
      // The picture keeps its proportions: the box is the picture's height plus the title bar.
      const nw = Math.round(Math.min(Math.max(MIN_W, w + dx), W() - x - 8));
      const total = Math.round(nw / aspect) + HEAD;
      if (y + total <= H() - 8) place(x, y, nw, total);
    }
  }
  function endDrag() {
    if (!drag) return;
    drag.el.removeEventListener('pointermove', onDrag);
    drag = null;
    if (rect) lastPos = [rect[0], rect[1]];
  }

  function place(x, y, w, h) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    rect = [x, y, w, h];
    Object.assign(root.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    edge.style.clipPath = stepped(w, h);
    inner.style.clipPath = stepped(w - 2 * EDGE_W, h - 2 * EDGE_W);
  }
  // Its size for what it shows: the picture's proportions at the width it takes (no bigger than the room on screen),
  // and where it was last moved, or the top right corner.
  function fit(natW, natH) {
    if (!natW || !natH) return;
    aspect = natW / natH;
    let w = Math.min(Math.max(natW, MIN_W), Math.floor(W() * FRAC));
    let h = Math.round(w / aspect);
    const maxH = Math.floor(H() * 0.75);
    if (h > maxH) { h = maxH; w = Math.round(h * aspect); }
    const total = h + HEAD;
    const [x, y] = lastPos ?? [W() - w - MARGIN, 56];
    place(Math.max(0, Math.min(x, W() - w - MARGIN)), Math.max(MARGIN, Math.min(y, H() - total - MARGIN)), w, total);
  }

  function bytes(b64) {
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  // YouTube and Vimeo links play in their own player (a plain <video> can't open a watch page).
  function embedUrl(url) {
    const u = new URL(url);
    if (/(^|\.)youtube\.com$|^youtu\.be$/.test(u.hostname)) {
      const id = u.hostname === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.split('/').filter(Boolean)[1];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0` : null;
    }
    if (/(^|\.)vimeo\.com$/.test(u.hostname)) {
      const id = u.pathname.split('/').filter(Boolean).pop();
      return /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}?autoplay=1` : null;
    }
    return null;
  }

  function stopMedia() {
    if (media?.tagName === 'VIDEO') { media.pause(); media.removeAttribute('src'); media.srcObject = null; media.load?.(); }
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    stream = null; objectUrl = null; media = null;
  }
  function reducedMotion() { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; }

  function clearTransitionHandlers() {
    transitionSeq++;
    if (closeTimer) window.clearTimeout(closeTimer);
    closeTimer = 0;
    if (root && closeEnd) root.removeEventListener('animationend', closeEnd);
    if (root && openEnd) root.removeEventListener('animationend', openEnd);
    closeEnd = null; openEnd = null;
    if (root) root.classList.remove('is-opening', 'is-closing');
  }

  function finishClose(sequence) {
    if (sequence !== transitionSeq) return;
    if (closeTimer) window.clearTimeout(closeTimer);
    closeTimer = 0;
    if (root && closeEnd) root.removeEventListener('animationend', closeEnd);
    closeEnd = null;
    stopMedia();
    if (body) { body.replaceChildren(); body.classList.remove('is-video'); }
    if (seekFill) seekFill.style.width = '0%';
    if (root) { root.style.display = 'none'; root.classList.remove('is-live', 'is-playing', 'is-video', 'is-opening', 'is-closing'); }
    rect = null; kind = null;
  }

  function startOpening() {
    if (!root || reducedMotion()) return;
    root.classList.remove('is-opening', 'is-closing');
    void root.offsetWidth;
    const sequence = transitionSeq;
    openEnd = (event) => {
      if (sequence !== transitionSeq || event.target !== root || event.animationName !== 'vp-enter') return;
      root.classList.remove('is-opening');
      root.removeEventListener('animationend', openEnd);
      openEnd = null;
    };
    root.addEventListener('animationend', openEnd);
    root.classList.add('is-opening');
  }

  function close_(animate = true) {
    const visible = !!root && root.style.display !== 'none';
    if (animate && visible && root.classList.contains('is-closing')) return;
    gen++;
    if (animate && visible && !reducedMotion()) {
      // Pause playback and stop camera capture immediately, but leave the last frame visible while the card exits.
      if (media?.tagName === 'VIDEO') media.pause();
      if (stream) stream.getTracks().forEach((track) => track.stop());
      clearTransitionHandlers();
      const sequence = transitionSeq;
      rect = null; kind = null;
      closeEnd = (event) => {
        if (event.target === root && event.animationName === 'vp-exit') finishClose(sequence);
      };
      root.addEventListener('animationend', closeEnd);
      root.classList.add('is-closing');
      closeTimer = window.setTimeout(() => finishClose(sequence), 240);
      return;
    }
    stopMedia();
    clearTransitionHandlers();
    if (body) { body.replaceChildren(); body.classList.remove('is-video'); }
    if (seekFill) seekFill.style.width = '0%';
    if (root) { root.style.display = 'none'; root.classList.remove('is-live', 'is-playing', 'is-video'); }
    rect = null; kind = null;
  }

  // The body waits in moving static until the picture is ready, and says what went wrong if it can't be shown.
  function loading() { body.classList.add('is-loading'); msg.textContent = 'tuning in…'; msg.className = 'vp-msg'; body.replaceChildren(msg); }
  function ready(media_) {
    body.classList.remove('is-loading');
    body.replaceChildren(media_);
    media = media_;
  }
  function failed(text) {
    body.classList.remove('is-loading');
    msg.textContent = text; msg.className = 'vp-msg is-error'; body.replaceChildren(msg);
    status.textContent = 'error';
  }

  function show(m) {
    build();
    close_(false);
    const myGen = gen;
    kind = m.media;
    const word = kind === 'webcam' ? 'webcam' : kind === 'image' ? 'picture' : 'video';
    title.textContent = String(m.title || word).slice(0, 60).toLowerCase();
    label.textContent = kind === 'webcam' ? 'webcam' : kind === 'image' ? 'picture' : 'video';
    status.textContent = '';
    setLocked(false);
    root.style.display = 'block';
    startOpening();
    root.classList.toggle('is-live', kind === 'webcam');
    root.classList.toggle('is-video', kind === 'video');
    setPlaying(false);
    aspect = DEFAULT_ASPECT;
    place(...placeholderRect());
    loading();
    if (kind === 'webcam') return startWebcam(myGen, typeof m.deviceId === 'string' ? m.deviceId : '');

    const src = m.data && m.mediaType ? (objectUrl = URL.createObjectURL(new Blob([bytes(m.data)], { type: m.mediaType }))) : m.url;
    if (!src) return failed('Nothing to show.');
    const embed = m.url && kind === 'video' ? embedUrl(m.url) : null;
    if (embed) {
      const frame = el('iframe'); frame.src = embed; frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.setAttribute('allowfullscreen', '');
      label.textContent = 'youtube'; status.textContent = 'embed';
      body.classList.remove('is-loading'); fit(640, 360); ready(frame);
      return;
    }
    if (kind === 'image') {
      const img = el('img'); img.alt = title.textContent;
      img.onload = () => { if (gen !== myGen) return; status.textContent = `${img.naturalWidth} × ${img.naturalHeight}`; body.classList.remove('is-loading'); fit(img.naturalWidth, img.naturalHeight); ready(img); };
      img.onerror = () => { if (gen === myGen) failed("Couldn't open that picture."); };
      img.src = src;
      return;
    }
    const v = el('video'); v.controls = false; v.autoplay = true; v.playsInline = true;
    body.classList.add('is-video'); v.addEventListener('click', () => { if (gen === myGen) toggle(); });
    v.onloadedmetadata = () => {
      if (gen !== myGen) return;
      body.classList.remove('is-loading'); fit(v.videoWidth, v.videoHeight); ready(v);
      showProgress(v);
    };
    v.ontimeupdate = () => { if (gen === myGen) showProgress(v); };
    v.onplaying = () => { if (gen === myGen) setPlaying(true); };
    v.onpause = () => { if (gen === myGen) setPlaying(false); };
    v.onended = () => { if (gen === myGen) setPlaying(false); };
    v.onerror = () => { if (gen === myGen) failed("Couldn't play that video. It may be a format this computer can't play, or the link needs a sign-in."); };
    v.src = src;
  }
  function placeholderRect() {
    const w = Math.min(640, Math.floor(W() * FRAC));
    const h = Math.round(w / DEFAULT_ASPECT) + HEAD;
    const [x, y] = lastPos ?? [W() - w - MARGIN, 56];
    return [Math.max(0, Math.min(x, W() - w - MARGIN)), Math.max(MARGIN, Math.min(y, H() - h - MARGIN)), w, h];
  }

  async function startWebcam(myGen, mDeviceId = '') {
    if (!navigator.mediaDevices?.getUserMedia) return failed('The webcam is not available here.');
    let s;
    try {
      const video = mDeviceId ? { deviceId: { exact: mDeviceId } } : true;
      s = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    } catch (e) {
      if (gen !== myGen) return;
      return failed(e?.name === 'NotAllowedError' ? 'Camera access is off. Allow Jarvis to use the camera in System Settings.' : "Couldn't turn the webcam on.");
    }
    if (gen !== myGen) { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
    const v = el('video'); v.muted = true; v.autoplay = true; v.playsInline = true; v.srcObject = stream;
    v.onloadedmetadata = () => { if (gen !== myGen) return; status.textContent = '● live'; body.classList.remove('is-loading'); fit(v.videoWidth, v.videoHeight); ready(v); };
  }

  R.viewport = {
    handle(m) {
      if (!m || m.action === 'close') return close_();
      if (m.action === 'show') show(m);
      if (m.action === 'pause') pause();
      if (m.action === 'resume') resume();
      if (m.action === 'toggle') toggle();
    },
    pause, resume, toggle,
    close: close_,
  };
  R.viewportRect = () => (rect ? rect.slice() : null);
  R.viewportHit = (x, y) => !!rect && x >= rect[0] && x <= rect[0] + rect[2] && y >= rect[1] && y <= rect[1] + rect[3];
})();
