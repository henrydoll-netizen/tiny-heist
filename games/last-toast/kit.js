'use strict';
// Small shared kit: canvas, input, sound, particles, saving, screens and the Poki SDK hooks.
const K = (() => {
  const $ = id => document.getElementById(id);
  const cv = $('game'), ctx = cv.getContext('2d');
  const k = { cv, ctx, w: 600, h: 600, s: 1, keys: {}, px: 0, py: 0, down: false, t: 0, paused: false, playing: false, shake: 0, muted: false };
  let minW = 600, minH = 600, dpr = 1;

  // ---- size: the game always fills the frame, and at least minW x minH game units are visible
  function resize() {
    const W = innerWidth || 640, H = innerHeight || 360;
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    k.s = Math.min(W / minW, H / minH); k.w = W / k.s; k.h = H / k.s;
    k.onResize?.();
  }
  k.view = (w, h) => { minW = w; minH = h; resize(); };
  addEventListener('resize', resize);

  // ---- helpers
  k.TAU = Math.PI * 2;
  k.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  k.lerp = (a, b, t) => a + (b - a) * t;
  k.rnd = (a, b) => a + Math.random() * (b - a);
  k.pick = a => a[Math.random() * a.length | 0];
  k.seeded = n => { let a = (n * 2654435761) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // ---- drawing by hand: wobbly shapes, an ink line round them, and ink that does not quite line up with the colour
  let st = { ink: '#222', lw: 3, wob: 1, off: null }; k.style = o => { st = { ...st, ...o }; if (o.tex) texture(o.tex); };
  const N = 12, WOB = Array.from({ length: 14 }, (_, v) => { const r = k.seeded(v + 3), a = r() * 6, b = r() * 6; return Array.from({ length: N }, (_, i) => Math.sin(i / N * k.TAU * 2 + a) * .6 + Math.sin(i / N * k.TAU * 3 + b) * .5 + (r() - .5) * .9); });
  const CS = Array.from({ length: N }, (_, i) => [Math.cos(i / N * k.TAU), Math.sin(i / N * k.TAU)]);
  const boil = n => Math.floor(k.t * 5 + n) ;
  function round(x, y, a, b, rot) {
    const R = Math.max(a, b); ctx.beginPath(); if (R < 3.5) { ctx.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot, 0, k.TAU); return; }
    const m = Math.min(.055, 3.5 / R) * st.wob, V = WOB[Math.abs(Math.floor(R * 2.7) + (R < 60 ? boil(R) : 0)) % 14], c = Math.cos(rot), s = Math.sin(rot); let px, py, fx, fy;
    for (let i = 0; i <= N + 1; i++) { const q = i % N, e = 1.03 * (1 + m * V[q]), u = CS[q][0] * a * e, v = CS[q][1] * b * e, X = x + u * c - v * s, Y = y + u * s + v * c; if (i === 0) { px = X; py = Y; continue; } const mx = (px + X) / 2, my = (py + Y) / 2; if (i === 1) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(px, py, mx, my); px = X; py = Y; } ctx.closePath();
  }
  function slab(x, y, w, h, r) {
    const j = Math.min(3, Math.min(w, h) * .07) * st.wob, V = WOB[Math.abs(Math.floor(w * 1.3 + h * 2.1)) % 14], q = Array.isArray(r) ? r : [r, r, r, r], P = [[x + V[0] * j, y + V[1] * j], [x + w + V[2] * j, y + V[3] * j], [x + w + V[4] * j, y + h + V[5] * j], [x + V[6] * j, y + h + V[7] * j]], M = Math.min(w, h) / 2;
    ctx.beginPath(); if (w <= 0 || h <= 0) return; ctx.moveTo((P[3][0] + P[0][0]) / 2, (P[3][1] + P[0][1]) / 2); for (let i = 0; i < 4; i++) { const n = P[(i + 1) % 4]; ctx.arcTo(P[i][0], P[i][1], (P[i][0] + n[0]) / 2, (P[i][1] + n[1]) / 2, Math.min(q[i], M)); ctx.lineTo((P[i][0] + n[0]) / 2, (P[i][1] + n[1]) / 2); } ctx.closePath();
  }
  function paint(path, f, size) {
    path(0, 0); if (!f) return; ctx.fillStyle = f; const ink = st.ink && size >= 5 && f.length < 8 && f[0] === '#' && ctx.globalAlpha === 1;
    if (ink && st.off && size > 9) { path(st.off[0], st.off[1]); ctx.fill(); path(0, 0); } else ctx.fill();
    if (ink) { ctx.strokeStyle = st.ink; ctx.lineWidth = Math.min(st.lw, .7 + size * .11); ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  k.oval = (x, y, a, b, f, rot = 0) => paint((u, v) => round(x + u, y + v, a, b, rot), f, Math.min(a, b));
  k.circle = (x, y, r, f) => k.oval(x, y, r, r, f);
  k.box = (x, y, w, h, r, f) => paint((u, v) => slab(x + u, y + v, w, h, r), f, Math.min(w, h) / 2);
  k.plain = fn => { const i = st.ink; st.ink = null; fn(); st.ink = i; };
  k.wline = (x0, y0, x1, y1, seed = 0) => { const V = WOB[Math.abs(seed | 0) % 14], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, j = Math.min(3, l * .05) * st.wob; ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + dx * .33 - dy / l * j * V[0] * 2, y0 + dy * .33 + dx / l * j * V[0] * 2, x0 + dx * .66 - dy / l * j * V[1] * 2, y0 + dy * .66 + dx / l * j * V[1] * 2, x1, y1); };
  // paper, wood grain, crayon or print dots over the picture
  function texture(kind) {
    const c = document.createElement('canvas'), S = c.width = c.height = 256, g = c.getContext('2d'), r = k.seeded(9);
    const n = { grain: 2600, wood: 170, crayon: 620, dots: 900 }[kind];
    for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, dark = r() < .55; g.strokeStyle = g.fillStyle = dark ? `rgba(40,20,10,${.05 + r() * .12})` : `rgba(255,250,235,${.06 + r() * .16})`; g.lineWidth = .6 + r() * 1.3; g.beginPath(); if (kind === 'wood') { const l = 40 + r() * 170; g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (r() - .5) * 5, x + l, y); g.moveTo(x - S, y); g.lineTo(x - S + l, y); g.stroke(); } else if (kind === 'crayon') { g.moveTo(x, y); g.lineTo(x + 5 + r() * 11, y - 7 - r() * 13); g.stroke(); } else g.fillRect(x, y, .7 + r() * 1.5, .7 + r() * 1.5); }
    if (kind === 'dots') { g.fillStyle = 'rgba(50,25,20,.1)'; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if ((x + y) % 2) { g.beginPath(); g.arc(x * 4 + 2, y * 4 + 2, .95, 0, 7); g.fill(); } }
    const d = document.createElement('div'); d.id = 'tex'; d.style.backgroundImage = `url(${c.toDataURL()})`; cv.after(d);
  }
  k.label = (s, x, y, size, fill, line, align = 'center') => {
    ctx.font = `${size}px ${k.font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    if (line) { ctx.lineJoin = 'round'; ctx.lineWidth = size * .24; ctx.strokeStyle = line; ctx.strokeText(s, x, y); }
    ctx.fillStyle = fill; ctx.fillText(s, x, y);
  };
  k.font = 'Game, "Arial Black", sans-serif';

  // ---- saving (still works if storage is blocked, it just forgets)
  const KEY = document.documentElement.dataset.game;
  k.data = {};
  try { k.data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  k.save = () => { try { localStorage.setItem(KEY, JSON.stringify(k.data)); } catch { } };

  // ---- sound, all synthesised
  let ac, out, nbuf, adMute = false;
  k.muted = !!k.data.muted;
  function audio() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ac = new A(); out = ac.createGain(); out.connect(ac.destination); vol();
      nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => { });
  }
  const vol = () => { if (out) out.gain.value = k.muted || adMute ? 0 : .5; };
  k.tone = (f, d = .12, type = 'sine', v = .3, to = f, at = 0) => {
    if (!ac || ac.state !== 'running' || k.muted) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(out); o.start(t); o.stop(t + d);
  };
  k.noise = (d = .15, v = .3, f = 1200) => {
    if (!ac || ac.state !== 'running' || k.muted) return;
    const t = ac.currentTime, n = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = nbuf; q.type = 'lowpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    n.connect(q).connect(g).connect(out); n.start(t, Math.random() * .5, d);
  };
  k.chord = (notes, step = .08, type = 'triangle', v = .25) => notes.forEach((n, i) => k.tone(440 * 2 ** (n / 12), .25, type, v, undefined, i * step));
  k.song = null; let beat = 0, nextBeat = 0;       // {bpm, bass:[], lead:[]} in semitones from A4, null = rest
  function music() {
    if (!k.song || !ac || ac.state !== 'running' || k.muted || !k.playing) { nextBeat = 0; return; }
    const step = 30 / k.song.bpm; if (!nextBeat || nextBeat < ac.currentTime - .2) nextBeat = ac.currentTime + .05;
    while (nextBeat < ac.currentTime + .12) {
      const at = nextBeat - ac.currentTime, b = k.song.bass[beat % k.song.bass.length], l = k.song.lead[beat % k.song.lead.length];
      if (b != null) k.tone(440 * 2 ** (b / 12), step * 1.6, 'triangle', .13, undefined, at);
      if (l != null) k.tone(440 * 2 ** (l / 12), step * .9, 'square', .025, undefined, at);
      beat++; nextBeat += step;
    }
  }

  // ---- Poki SDK. Every call is skipped safely when the SDK is not on the page.
  const P = () => window.PokiSDK;
  k.ads = () => !!P();
  k.playStart = () => { if (!k.playing) { k.playing = true; P()?.gameplayStart(); } };
  k.playStop = () => { if (k.playing) { k.playing = false; P()?.gameplayStop(); } };
  let busy = false;
  async function ad(kind) {
    k.playStop(); if (!P()) return true; if (busy) return false;
    busy = true; adMute = true; vol(); let ok = false;
    try { ok = await P()[kind](); } catch { }
    busy = false; adMute = false; vol(); return ok;
  }
  k.breakAd = () => ad('commercialBreak');
  k.reward = () => ad('rewardedBreak');
  k.rewardText = s => P() ? 'Watch an ad: ' + s : s;

  // ---- input: pointer (mouse and touch) plus keyboard
  const pos = e => { const r = cv.getBoundingClientRect(); k.px = (e.clientX - r.left) / k.s; k.py = (e.clientY - r.top) / k.s; };
  let pid = null; k.sx = k.sy = 0;
  cv.addEventListener('pointerdown', e => { audio(); if (pid !== null) { k.onSecond?.(); return; } pid = e.pointerId; try { cv.setPointerCapture(pid); } catch { } pos(e); k.sx = k.px; k.sy = k.py; k.down = true; if (!k.paused) k.onDown?.(k.px, k.py); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (pid === null || e.pointerId === pid) { pos(e); k.onMove?.(k.px, k.py); } });
  const up = e => { if (e.pointerId !== pid) return; pid = null; k.down = false; if (!k.paused) k.onUp?.(k.px, k.py); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  document.addEventListener('pointerup', audio, true); document.addEventListener('touchend', audio, true);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const GAME_KEYS = /^(Arrow|Space|Page|Home|End)/;
  addEventListener('keydown', e => {
    audio(); if (/Tab|Arrow/.test(e.code)) document.body.classList.add('kbd'); const onButton = document.activeElement?.tagName === 'BUTTON';
    if (GAME_KEYS.test(e.code) && !(onButton && e.code === 'Space')) e.preventDefault();
    if (e.repeat) { if (onButton) e.preventDefault(); return; } k.keys[e.code] = true;
    if (e.code === 'KeyM') k.mute(); else if (e.code === 'KeyP' || e.code === 'Escape') { if (k.playing || k.paused) k.pause(!k.paused); }
    else if (!k.paused && !ui.classList.contains('on')) k.onKey?.(e.code);
  });
  addEventListener('keyup', e => { k.keys[e.code] = false; if (!k.paused) k.onKeyUp?.(e.code); });
  addEventListener('blur', () => { k.keys = {}; });
  // stick(): direction from arrows/WASD, or from dragging anywhere
  k.stick = () => {
    const d = k.keys; let x = (d.ArrowRight || d.KeyD ? 1 : 0) - (d.ArrowLeft || d.KeyA ? 1 : 0), y = (d.ArrowDown || d.KeyS ? 1 : 0) - (d.ArrowUp || d.KeyW ? 1 : 0);
    if (!x && !y && k.down) {
      const R = 70 / k.s * .8; x = k.px - k.sx; y = k.py - k.sy; const l = Math.hypot(x, y);
      if (l > R) { k.sx = k.px - x / l * R; k.sy = k.py - y / l * R; }
      if (l < 6 / k.s) return { x: 0, y: 0, m: 0 }; return { x: x / l, y: y / l, m: Math.min(1, l / (R * .5)) };
    }
    const l = Math.hypot(x, y); return l ? { x: x / l, y: y / l, m: 1 } : { x: 0, y: 0, m: 0 };
  };
  k.drawStick = () => {
    if (!k.down || !k.playing) return; const R = 56 / k.s; ctx.globalAlpha = .3; k.circle(k.sx, k.sy, R, '#fff'); ctx.globalAlpha = .75;
    const x = k.px - k.sx, y = k.py - k.sy, l = Math.hypot(x, y) || 1, m = Math.min(l, R * .7); k.circle(k.sx + x / l * m, k.sy + y / l * m, R * .42, '#fff'); ctx.globalAlpha = 1;
  };

  // ---- particles and floating text, drawn in world space
  const bits = []; k.bits = bits;
  k.burst = (x, y, n, col, sp = 220, size = 6, g = 500) => { for (let i = 0; i < n && bits.length < 260; i++) { const a = Math.random() * k.TAU, v = sp * (.3 + Math.random() * .7); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, r: size * (.5 + Math.random() * .7), col: Array.isArray(col) ? k.pick(col) : col, l: 1, d: 1.2 + Math.random() }); } };
  k.pop = (x, y, s, col = '#fff', size = 24, line = '#0008') => { if (bits.length < 300) bits.push({ x, y, vx: 0, vy: -70, g: 0, s, col, size, line, l: 1, d: 1.2 }); };
  k.fxUpdate = dt => { for (let i = bits.length; i--;) { const b = bits[i]; b.l -= b.d * dt; if (b.l <= 0) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; } k.shake = Math.max(0, k.shake - dt * 40); };
  k.fxDraw = () => { for (const b of bits) { if (b.s) { ctx.globalAlpha = Math.min(1, b.l * 2); k.label(b.s, b.x, b.y, b.size, b.col, b.line); ctx.globalAlpha = 1; } else k.plain(() => k.circle(b.x, b.y, b.r * b.l, b.col)); } };
  k.shakeXY = () => k.shake ? [k.rnd(-1, 1) * k.shake, k.rnd(-1, 1) * k.shake] : [0, 0];

  // ---- screens (menus are HTML so they are crisp and work with a keyboard)
  const ui = $('ui'), hud = $('hud');
  k.screen = (html, acts = {}, cls = '') => {
    ui.innerHTML = `<div class="panel ${cls}">${html}</div>`; ui.classList.add('on');
    ui.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || busy) return; k.tone(520, .07, 'triangle', .25, 780); acts[b.dataset.a]?.(b.dataset.v, b); };
    ui.querySelector('.go')?.focus({ preventScroll: true });
  };
  k.hide = () => { ui.classList.remove('on'); ui.innerHTML = ''; document.activeElement?.blur?.(); };
  let lastHud = ''; k.hud = html => { if (lastHud !== html) hud.innerHTML = lastHud = html; };
  k.hudClick = f => { hud.onclick = e => { const b = e.target.closest('[data-a]'); if (b && !k.paused) { f(b.dataset.a); b.blur(); } }; };
  const ICON = { on: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9q2 3 0 6M18.500 6.500q4 5.500 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', off: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' };
  const mb = $('mute'), pb = $('pause');
  const drawMute = () => { mb.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${ICON[k.muted ? 'off' : 'on']}</svg>`; mb.setAttribute('aria-label', k.muted ? 'Turn sound on' : 'Turn sound off'); };
  k.mute = () => { k.muted = !k.muted; k.data.muted = k.muted; k.save(); vol(); drawMute(); };
  mb.onclick = () => { k.mute(); mb.blur(); }; drawMute();
  const pz = $('paused');
  k.pause = v => { if (v === k.paused) return; if (v && !k.playing) return; k.paused = v; pz.classList.toggle('on', v); if (v) k.playStop(); else k.playStart(); k.keys = {}; };
  pb.onclick = () => { k.pause(true); pb.blur(); }; $('resume').onclick = () => k.pause(false);
  $('quit').onclick = () => { k.paused = false; pz.classList.remove('on'); k.playing = false; k.onQuit?.(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) k.pause(true); });

  // ---- main loop
  k.run = (update, draw) => {
    let last = performance.now();
    const f = now => {
      const dt = Math.min(.034, (now - last) / 1000); last = now;
      if (!k.paused) { k.t += dt; update(dt); music(); }
      document.body.classList.toggle('playing', k.playing);
      ctx.setTransform(k.s * dpr, 0, 0, k.s * dpr, 0, 0); draw(ctx); requestAnimationFrame(f);
    };
    document.fonts?.load('20px Game').catch(() => { });
    const go = () => { P()?.gameLoadingFinished?.(); requestAnimationFrame(f); };
    if (P()) P().init().then(go, go); else go();
  };
  return k;
})();
