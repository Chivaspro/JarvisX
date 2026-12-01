// The seven colours Jarvis can take. The same palette drives the Sidekick, settings UI, desktop cards and reply bubble.
// The ids match tauri/sidecar/tints.mjs; keep both lists in sync.
(() => {
  const R = window.Jarvis;
  if (!R) return;
  R.tints = {
    teal: [[4, 16, 18], [14, 92, 96], [40, 196, 184], [120, 255, 226], [230, 255, 250]],
    red: [[22, 4, 6], [92, 14, 20], [204, 38, 44], [255, 104, 104], [255, 228, 228]],
    blue: [[4, 8, 22], [14, 36, 98], [40, 98, 214], [110, 172, 255], [230, 240, 255]],
    amber: [[22, 14, 2], [98, 62, 8], [218, 150, 30], [255, 208, 100], [255, 247, 226]],
    violet: [[12, 6, 22], [60, 26, 102], [138, 80, 218], [192, 152, 255], [246, 238, 255]],
    green: [[4, 20, 8], [14, 98, 42], [40, 194, 92], [124, 255, 152], [234, 255, 242]],
    white: [[12, 14, 16], [70, 78, 86], [160, 172, 182], [220, 230, 236], [250, 252, 252]],
  };

  const rgb = (v) => `rgb(${v.map((n) => Math.round(n)).join(',')})`;
  const rgba = (v, a) => `rgba(${v.map((n) => Math.round(n)).join(',')},${a})`;
  const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
  const hex = (v) => `#${v.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
  const DURATION = 520;
  let frame = 0, sweep = null, sweepTimer = 0;
  const tintSubscribers = new Set();
  R.subscribeTint = (callback) => {
    if (typeof callback !== 'function') return () => {};
    tintSubscribers.add(callback);
    callback(R.tintPalette);
    return () => tintSubscribers.delete(callback);
  };

  function reducedMotion() {
    return !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  }

  function animateSweep() {
    if (reducedMotion() || typeof document === 'undefined' || !document.body) return;
    if (!document.getElementById('jarvis-tint-motion-style')) {
      const style = document.createElement('style');
      style.id = 'jarvis-tint-motion-style';
      style.textContent = `
        @keyframes jarvis-tint-sweep {
          0% { transform: translateX(-125%) skewX(-12deg); opacity: 0; }
          18% { opacity: .9; }
          100% { transform: translateX(145%) skewX(-12deg); opacity: 0; }
        }
        .jarvis-tint-sweep { position: fixed; z-index: 2147483647; pointer-events: none; top: -8%; bottom: -8%; left: -45%; width: 72%;
          background: linear-gradient(100deg, transparent 0%, rgba(var(--accent-rgb), .025) 43%, rgba(var(--accent-rgb), .19) 50%, rgba(var(--accent-rgb), .025) 57%, transparent 100%);
          mix-blend-mode: screen; animation: jarvis-tint-sweep 580ms cubic-bezier(.2,.8,.2,1) both; }
        @media (prefers-reduced-motion: reduce) { .jarvis-tint-sweep { display: none; animation: none; } }
      `;
      document.head?.appendChild(style);
    }
    sweep?.remove();
    if (sweepTimer) clearTimeout(sweepTimer);
    sweep = document.createElement('div');
    sweep.className = 'jarvis-tint-sweep';
    sweep.setAttribute('aria-hidden', 'true');
    document.body.appendChild(sweep);
    const current = sweep;
    current.addEventListener('animationend', () => { if (sweep === current) sweep = null; current.remove(); }, { once: true });
    sweepTimer = setTimeout(() => { if (sweep === current) sweep = null; current.remove(); sweepTimer = 0; }, 800);
  }

  function paint(key, palette) {
    const shades = palette.map((shade) => shade.map((n) => Math.max(0, Math.min(255, n))));
    R.tintPalette = shades;
    const [deep, low, mid, accent, bright] = shades;
    const bg = mix([5, 18, 20], deep, 0.52);
    const panel = mix([7, 26, 28], deep, 0.48);
    const ink = mix([232, 255, 250], bright, 0.34);
    const ink2 = mix([180, 216, 209], accent, 0.28);
    const ink3 = mix([138, 184, 176], mid, 0.25);
    const accentLo = mix(mid, accent, 0.44);
    const accentInk = mix(deep, [0, 0, 0], 0.28);
    const line = mix([29, 74, 72], low, 0.48);
    const lineHi = mix([47, 124, 116], mid, 0.46);
    const lineHot = mix([79, 191, 169], accent, 0.42);
    const selected = mix(deep, low, 0.34);
    const selectedStrong = mix(deep, low, 0.46);
    const ledOff = mix(deep, low, 0.22);
    const surface = mix(deep, low, 0.23);

    const vars = {
      '--bg': hex(bg), '--panel': hex(panel), '--ink': hex(ink), '--ink-2': hex(ink2), '--ink-3': hex(ink3),
      '--accent': hex(accent), '--accent-hi': hex(bright), '--accent-lo': hex(accentLo), '--accent-ink': hex(accentInk),
      '--line': hex(line), '--line-hi': hex(lineHi), '--line-hot': hex(lineHot),
      '--selected': hex(selected), '--selected-strong': hex(selectedStrong), '--led-off': hex(ledOff),
      '--theme-surface': hex(surface), '--theme-surface-rgb': surface.map(Math.round).join(','),
      '--bg-rgb': bg.map(Math.round).join(','), '--panel-rgb': panel.map(Math.round).join(','),
      '--ink-rgb': ink.map(Math.round).join(','), '--accent-rgb': accent.map(Math.round).join(','),
      '--accent-hi-rgb': bright.map(Math.round).join(','), '--mid-rgb': mid.map(Math.round).join(','),
      '--line-hi-rgb': lineHi.map(Math.round).join(','), '--glow': rgba(accent, 0.42),
    };
    if (typeof document !== 'undefined' && document.documentElement) {
      for (const [name, value] of Object.entries(vars)) document.documentElement.style.setProperty(name, value);
      document.documentElement.dataset.tint = key;
    }

    R.glass?.setTint?.(shades);
    R.ink?.setTint?.(shades);
    R.notch?.setTint?.(shades);
    R.pen?.setTint?.(shades);
    R.minis?.setTint?.(shades);
    // The creatures and their canvas details use the same in-flight palette, not a sudden second switch.
    for (const tile of R.tiles ?? []) tile.creature?.setTint?.(shades);
    for (const callback of tintSubscribers) {
      try { callback(shades); } catch (error) { console.warn('Jarvis tint subscriber failed', error); }
    }
  }

  R.activeTint = 'teal';
  R.tintPalette = R.tints.teal.map((shade) => shade.slice());
  // While the palette is tweening, the cursor avatar is drawn by the desktop canvas so its pixels
  // follow the same in-flight shades. The native follower takes over again at the exact final tint.
  R.tintTransitioning = false;
  R.applyTintTheme = (id) => {
    const key = Array.isArray(id) ? R.activeTint : String(id || R.activeTint || 'teal').toLowerCase();
    const target = Array.isArray(id) ? id : R.tints[key];
    if (!Array.isArray(target) || target.length < 5 || target.some((shade) => !Array.isArray(shade) || shade.length < 3)) return false;

    const to = target.slice(0, 5).map((shade) => shade.slice(0, 3).map(Number));
    if (to.some((shade) => shade.some((n) => !Number.isFinite(n)))) return false;
    const from = (R.tintPalette ?? to).slice(0, 5).map((shade) => shade.slice(0, 3));
    const same = from.length === to.length && from.every((shade, i) => shade.every((n, j) => Math.round(n) === Math.round(to[i][j])));
    R.activeTint = key;
    if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
    frame = 0;
    if (same || reducedMotion() || typeof requestAnimationFrame !== 'function' || typeof document === 'undefined' || !document.documentElement) {
      R.tintTransitioning = false;
      paint(key, to);
      return true;
    }

    R.tintTransitioning = true;
    animateSweep();
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now) => {
      const progress = Math.min(1, Math.max(0, (now - start) / DURATION));
      const eased = 1 - (1 - progress) ** 3;
      const current = from.map((shade, i) => shade.map((n, j) => n + (to[i][j] - n) * eased));
      paint(key, current);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        paint(key, to);
        R.tintTransitioning = false;
      }
    };
    frame = requestAnimationFrame(tick);
    return true;
  };
})();
