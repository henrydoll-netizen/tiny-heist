'use strict';
// Goo Swing: hold to stick to a hook and swing, let go to fly.
K.view(460, 580); K.style({ ink: '#2e0f24', lw: 3.4, wob: 1.5, tex: 'crayon' });
const FLOOR = 700, G = 1300, BASE = 340; let REACH = BASE;
const SKINS = [
  { n: 'Bubblegum', c: '#f0246e', d: '#b80f50', cost: 0 }, { n: 'Blueberry', c: '#3b5bff', d: '#1f36b8', cost: 10, x: 'horns' },
  { n: 'Tangerine', c: '#ff7a1a', d: '#c44f00', cost: 20, x: 'leaf' }, { n: 'Mint', c: '#12c48b', d: '#078259', cost: 35, x: 'bow' },
  { n: 'Grape', c: '#8a2bd8', d: '#5a1296', cost: 50, x: 'crown' }, { n: 'Licorice', c: '#33222e', d: '#120a10', cost: 70, x: 'horns' },
  { n: 'Marshmallow', c: '#fff3f7', d: '#e3b9c9', cost: 90, x: 'bow' }, { n: 'Honey King', c: '#ffb400', d: '#b87400', cost: 130, x: 'crown' }, { n: 'Goo Legend', c: '#28c7e8', d: '#0f7fa0', cost: 1e9, x: 'crown', won: true }];
const LAST = 100;
// Eight worlds. sky is three layers from far to near, ink is the ceiling and hooks, pool is what you must not touch.
const WORLDS = [
  { from: 1, n: 'Sunny hills', sky: ['#f0b93a', '#dc9a2c', '#c77d24'], ink: '#4a1236', pool: '#4a1236', k: 'hills' },
  { from: 13, n: 'Red canyon', sky: ['#e8937a', '#d5745c', '#b9584a'], ink: '#4d1a1c', pool: '#4d1a1c', k: 'mesa' },
  { from: 25, n: 'Clockworks', sky: ['#c9b37e', '#ad945c', '#8d7443'], ink: '#3b2a1c', pool: '#3b2a1c', k: 'gears' },
  { from: 38, n: 'Windy sky', sky: ['#8cc4d0', '#c9e2e2', '#e8f1ec'], ink: '#2b4560', pool: '#f3f7f2', k: 'clouds' },
  { from: 51, n: 'Ice cave', sky: ['#a3bfd6', '#7f9fbe', '#5f80a4'], ink: '#23344f', pool: '#5fb4d4', k: 'ice' },
  { from: 64, n: 'Spooky wood', sky: ['#7f78a3', '#625b88', '#47406c'], ink: '#241c3a', pool: '#7ba33c', k: 'trees' },
  { from: 77, n: 'Storm lab', sky: ['#7b8f93', '#62767c', '#495c63'], ink: '#1d2a30', pool: '#c4d63a', k: 'storm' },
  { from: 89, n: 'Volcano', sky: ['#d9774a', '#a8452f', '#6e2626'], ink: '#33121a', pool: '#f2622a', k: 'lava' }];
const NEW = {
  4: ['Saws', 'Red means stay away'], 9: ['Moving saws', 'They slide up and down'], 13: ['Cracked hooks', 'They crumble soon after you grab them'], 25: ['Sliding hooks', 'They ride along a rail'], 38: ['Wind', 'It pushes you up or down'],
  51: ['Icy hooks', 'Your goo slips lower the longer you hold'], 64: ['Bats', 'They swoop between the hooks'], 77: ['Lightning', 'Fly through while it is off'], 89: ['The Goo Monster', 'It is right behind you. Keep moving!'], 100: ['The last level', 'Everything at once. Good luck!'] };
const world = n => WORLDS.filter(w => n >= w.from).pop();
/*PICKS*/const PICK = [0,7,6,4,7,2,4,6,5,7,1,5,7,7,6,3,3,3,4,2,6,1,7,1,2,4,5,2,6,0,3,0,3,5,5,7,0,4,3,3,6,1,7,3,7,1,5,7,1,7,2,2,0,1,7,4,6,2,5,2,2,5,4,2,6,0,0,4,7,4,7,7,6,4,2,1,0,2,1,5,1,3,3,5,5,1,6,34,4,4,1,1,5,0,1,0,4,5,4,2,1];
const S = K.data; S.level ||= 1; S.gems ||= 0; S.own ||= [0]; S.skin ||= 0; S.got ||= {}; S.up ||= { reach: 0, mag: 0, save: 0 };
const UPS = { reach: ['Stretchy goo', 'Grab hooks from further away', 4], mag: ['Gem magnet', 'Pull gems in from further away', 3], save: ['Bubble', 'Survive one mistake per try, two at level 2', 2] }, upCost = k => [[6, 14, 26, 40], [5, 12, 24], [20, 60]][Object.keys(UPS).indexOf(k)][S.up[k]];
K.song = { bpm: 128, bass: [-24, null, -24, -12, -21, null, -21, -9, -19, null, -19, -7, -17, null, -14, -12], lead: [0, null, 3, null, 7, null, 3, 5, null, 3, null, 0, 3, null, null, null] };

let L, p, rope, cam, mode = 'menu', hold = false, wait = 0, falls = 0, wins = 0, trail = [], started = false, run = 0;

function makeLevel(n, pick = PICK[n] || 0) {
  const r = K.seeded(n * 17 + pick * 1009 + 40), l = { n, W: world(n), hooks: [], saws: [], pads: [], gems: [], winds: [], bats: [], bolts: [], chase: 0 }, e = Math.min(1, n / 30), z = n / 100, count = Math.min(4 + Math.floor(n * .5), 15 + Math.floor(z * 6));
  // the newest twist shows up a lot, older ones come back in the mix
  const f = l.W.from, has = q => n >= q, much = (q, base) => !has(q) ? 0 : base * (f === q ? 1.7 : .75 + z * .5);
  const crumble = much(13, .22), slide = much(25, .18), wind = much(38, .2), icy = much(51, .18), bat = much(64, .17), bolt = much(77, .17); if (n >= 89 && (n < 93 || n % 2 === 0)) l.chase = 150 + (n - 89) * 6;
  let x = 210, y = 130;
  for (let i = 0; i < count; i++) {
    const h = { x, y, x0: x, y0: y, hot: 0, ph: r() * 6 }, q = r(); if (i > 0) { if (q < crumble) h.crumble = true; else if (q < crumble + slide) { h.slide = 24 + r() * 26 + z * 14; h.up = r() < .5; } else if (q < crumble + slide + icy) h.icy = true; } l.hooks.push(h);
    const gap = (K.lerp(250, 312, e) + z * 22) * (.92 + r() * .18), m = x + gap / 2, end = i === count - 1;
    if (!end && (n < 4 || r() < K.lerp(.55, .22, e) - z * .08)) l.pads.push({ x: m, w: 130 - z * 34, b: 0 });
    if (!end && i > 0) {
      const a = r(); if (a < bat) l.bats.push({ x: m, y: y + 60, x0: m, y0: y + 90 + r() * 190, ax: 40 + r() * 50, ay: 26 + r() * 40, sp: 1.2 + r() * .8, ph: r() * 6 });
      else if (a < bat + bolt) l.bolts.push({ x: m, per: 2.1 + r() * .7, on: .75 + z * .25, ph: r() * 3 });
      else if (n >= 4 && r() < .24 + e * .3) { const y0 = r() < .4 ? y - 90 : 590; l.saws.push({ x: m + (r() - .5) * 50, y: y0, y0, amp: n >= 9 ? 15 + r() * 60 * Math.min(1, n / 40) : 0, sp: 1 + r() * (1 + z), r: 24 + r() * 10 + z * 6, ph: r() * 6 }); }
      if (r() < wind) l.winds.push({ x: m, w: 150 + r() * 90, up: r() < .55 });
    }
    x += gap; y = K.clamp(y + (r() - .5) * (170 + z * 50), 80, 270);
  }
  for (let i = 0; i < 3; i++) { const h = l.hooks[Math.floor((i + .5) / 3 * count)]; l.gems.push({ x: h.x + (r() - .5) * 90, y: h.y + 190 + r() * 40, got: false }); }
  l.end = x + 60; return l;
}
const zapping = b => (K.t + b.ph) % b.per < b.on, warming = b => (K.t + b.ph) % b.per > b.per - .45;
function moveThings() {
  for (const s of L.saws) s.y = s.y0 + Math.sin(K.t * s.sp + s.ph) * s.amp; for (const h of L.hooks) if (h.slide) { const o = Math.sin(K.t * 1.4 + h.ph) * h.slide; if (h.up) h.y = h.y0 + o; else h.x = h.x0 + o; }
  for (const b of L.bats) { b.x = b.x0 + Math.sin(K.t * b.sp + b.ph) * b.ax; b.y = b.y0 + Math.sin(K.t * b.sp * 2 + b.ph) * b.ay; }
}
const camY = () => K.h > 760 ? FLOOR + 60 - K.h : K.clamp(p.y - K.h * .5, Math.min(-60, FLOOR + 40 - K.h), FLOOR + 40 - K.h);
function reset() { p = { x: 20, y: 300, vx: 0, vy: 0, sq: 0 }; rope = null; hold = false; started = false; trail = []; L.gems.forEach(g => g.got = false); L.hooks.forEach(h => { h.gone = false; h.life = 1; }); run = 0; REACH = BASE + S.up.reach * 14; p.bub = S.up.save; p.safe = 0; cam = { x: p.x - K.w * .3, y: 0 }; cam.y = camY(); }
function target() {
  let best = null, bs = 1e9;
  for (const h of L.hooks) { if (h.gone) continue; const d = Math.hypot(h.x - p.x, h.y - p.y); if (d > REACH || h.y > p.y + 60) continue; const s = d - (h.x > p.x + 10 ? 200 : 0); if (s < bs) { bs = s; best = h; } }
  return best;
}
const skin = () => SKINS[S.skin];
function attach() {
  const h = target(); if (!h) return; rope = { h, len: Math.max(60, Math.hypot(h.x - p.x, h.y - p.y)) }; h.hot = 1; p.sq = .5;
  if (!started) { started = true; p.vx = 160; }
  K.tone(300, .1, 'square', .1, 620); K.burst(h.x, h.y, 6, skin().c, 120, 5);
}
function crumbleHook(h) { h.gone = true; K.burst(h.x, h.y, 14, ['#fff6dc', L.W.ink, '#a98f6a'], 240, 8); K.noise(.2, .35, 1500); }
function release() { if (rope.h.crumble) crumbleHook(rope.h); rope = null; p.vx *= 1.06; p.vy *= 1.06; p.sq = -.4; K.tone(520, .12, 'sine', .2, 260); }

const monsterX = () => started ? -420 + run * L.chase : -420;

// The menu screen plays itself with this simple pilot.
function pilot() {
  if (rope) { const a = Math.atan2(p.x - rope.h.x, p.y - rope.h.y); if (a > .72 && p.vx > 0 || a > .5 && p.vx < 60) hold = false; }
  else { const t = target(); hold = !!t && (t.x > p.x + 40 || p.vy > 0 || !started); }
}
function step(dt) {
  if (hold && !rope) attach(); if (!hold && rope) release();
  if (!started) { p.y = 300 + Math.sin(K.t * 4) * 2; return; }
  run += dt; p.safe -= dt; p.vy += G * dt; for (const w of L.winds) if (Math.abs(p.x - w.x) < w.w / 2) p.vy += (w.up ? -820 : 620) * dt;
  if (rope?.h.crumble && (rope.h.life -= dt * .85) <= 0) { crumbleHook(rope.h); rope = null; }
  if (rope) {
    rope.len = rope.h.icy ? Math.min(REACH, rope.len + 75 * dt) : Math.max(110, rope.len - 60 * dt);
    const sp = Math.hypot(p.vx, p.vy); if (sp > 1 && sp < 820) { const f = 330 * dt / sp; p.vx += p.vx * f; p.vy += p.vy * f; }
  }
  p.vx = K.clamp(p.vx, -900, 900); p.vy = K.clamp(p.vy, -1000, 1100); p.x += p.vx * dt; p.y += p.vy * dt;
  if (rope) {
    const dx = p.x - rope.h.x, dy = p.y - rope.h.y, d = Math.hypot(dx, dy);
    if (d > rope.len) { const nx = dx / d, ny = dy / d; p.x = rope.h.x + nx * rope.len; p.y = rope.h.y + ny * rope.len; const v = p.vx * nx + p.vy * ny; if (v > 0) { p.vx -= v * nx; p.vy -= v * ny; } }
  }
  for (const b of L.pads) if (p.vy > 0 && Math.abs(p.x - b.x) < b.w / 2 + 12 && p.y > FLOOR - 58 && p.y < FLOOR - 10) { p.y = FLOOR - 58; p.vy = -980; p.vx = Math.max(p.vx, 260); b.b = 1; p.sq = 1; K.tone(180, .25, 'triangle', .35, 700); K.burst(p.x, p.y + 15, 10, '#fff'); }
  for (const g of L.gems) if (!g.got && Math.hypot(g.x - p.x, g.y - p.y) < 44 + S.up.mag * 26) { g.got = true; K.chord([12, 16, 19], .05); K.burst(g.x, g.y, 14, ['#fff', '#25d6ff']); }
  for (const s of L.saws) if (Math.hypot(s.x - p.x, s.y - p.y) < s.r + 14) return die();
  for (const b of L.bats) if (Math.hypot(b.x - p.x, b.y - p.y) < 31) return die();
  for (const b of L.bolts) if (Math.abs(b.x - p.x) < 17 && zapping(b)) { K.tone(900, .25, 'sawtooth', .2, 80); return die(); }
  if (L.chase && p.x < monsterX() + 10) return die();
  if (p.y > FLOOR || p.x < -500) return die();
  if (p.x > L.end) return win();
}
function die() {
  if (mode === 'menu') return reset(); if (p.safe > 0 && p.y <= FLOOR) return;
  if (p.bub > 0 && !(L.chase && p.x < monsterX() + 10)) { p.bub--; p.safe = 1.3; rope = null; hold = false; p.y = Math.min(p.y, FLOOR - 70); p.vy = -820; p.vx = Math.max(p.vx, 230); K.burst(p.x, p.y, 26, ['#bfe9fb', '#fff'], 320, 9); K.chord([12, 7], .06, 'sine', .3); K.pop(p.x, p.y - 44, 'Saved!', '#fff', 28); return; }
  K.burst(p.x, Math.min(p.y, FLOOR), 26, [skin().c, skin().d], 380, 11); K.shake = 14; K.noise(.25, .4, 700); K.tone(260, .3, 'sawtooth', .15, 70);
  mode = 'dead'; wait = .55; falls++; S.falls = (S.falls || 0) + 1; rope = null; hold = false;
}
function win() {
  if (mode === 'menu') { L = makeLevel(1 + (Math.random() * Math.min(60, S.level + 5) | 0)); return reset(); }
  mode = 'win'; rope = null; hold = false; wins++; K.playStop();
  const got = L.gems.filter(g => g.got).length, before = S.got[L.n] || 0, add = Math.max(0, got - before); S.got[L.n] = Math.max(got, before); const first = L.n === S.level && !S.beat ? 1 : 0; S.gems += add + first; if (L.n === S.level && L.n < LAST) S.level++; falls = 0; if (L.n === LAST && !S.beat) { S.beat = true; S.own.push(SKINS.length - 1); } K.save(); if (L.n === LAST) return void setTimeout(ending, 1100);
  K.chord([0, 4, 7, 12, 16]); K.burst(p.x, p.y, 50, ['#fff', skin().c, '#25d6ff', '#ffc928'], 420, 9);
  const up = NEW[L.n + 1]; setTimeout(() => K.screen(`<h2>Level ${L.n} cleared!</h2><p style="font-size:21px">${got} of 3 gems${add + first ? `, +${add + first} to spend` : ''}</p>${up ? `<p>Next up: ${world(L.n + 1).from === L.n + 1 ? world(L.n + 1).n : up[0].toLowerCase()}</p>` : ''}<div class="row"><button class="go" data-a="next">Next level</button></div><div class="row"><button data-a="again">Replay</button><button data-a="ups">Upgrades (${S.gems})</button><button data-a="menu">Menu</button></div>`, { ups, next: async () => { const n = L.n + 1; if (wins % 3 === 0) await K.breakAd(); play(n); }, again: () => play(L.n), menu }), 450);
}
function ending() {
  mode = 'end'; const g = Object.values(S.got).reduce((a, b) => a + b, 0); K.chord([0, 4, 7, 12, 7, 12, 16, 19, 24], .13);
  K.screen(`<h1>You beat the game!</h1><p>All ${LAST} levels swung, and the Goo Monster went hungry.<br>${g} of ${LAST * 3} gems, ${S.falls || 0} falls<br>New goo unlocked: Goo Legend</p><div class="row"><button class="go" data-a="wear">Wear it</button></div><div class="row"><button data-a="lv">All levels</button><button data-a="menu">Menu</button></div>`, { wear: () => { S.skin = SKINS.length - 1; K.save(); K.burst(K.w / 2, K.h * .25, 60, ['#28c7e8', '#fff', '#ffc928'], 420, 9); }, lv: levels, menu }, 'title');
}
function play(n) { L = makeLevel(n); reset(); mode = 'play'; K.hide(); K.playStart(); }
function menu() {
  mode = 'menu'; K.playStop(); L = makeLevel(Math.max(6, S.level)); reset();
  K.screen(`<h1>Goo Swing</h1><p><b>${S.beat ? `You beat all ${LAST} levels!` : 'Hold to stick and swing. Let go to fly.'}</b></p><button class="go" data-a="play">${S.level > 1 ? 'Play level ' + S.level : 'Play'}</button><div class="row"><button data-a="levels">Levels</button><button data-a="ups">Upgrades</button><button data-a="skins">Goo shop</button></div>`, { play: () => play(S.level), levels, skins, ups }, 'title');
}
function levels() {
  let h = ''; for (const w of WORLDS) { const e = (WORLDS[WORLDS.indexOf(w) + 1]?.from || LAST + 1) - 1; h += `<div style="width:100%;margin-top:6px">${w.from <= S.level ? w.n : 'Level ' + w.from + ' and up'}</div>`; for (let i = w.from; i <= e; i++) h += `<button data-a="l" data-v="${i}" style="padding:4px;width:58px;${i <= S.level ? `background:${w.sky[0]}` : ''}" ${i > S.level ? 'disabled' : ''}>${i}<small style="font-size:13px;display:block">${S.got[i] || 0}/3</small></button>`; }
  K.screen(`<h2>Levels</h2><div class="row" style="max-height:56vh;overflow-y:auto;touch-action:pan-y;padding-bottom:6px">${h}</div><div class="row"><button data-a="menu">Back</button></div>`, { l: v => play(+v), menu }); document.querySelector(`[data-v="${S.level}"]`)?.scrollIntoView({ block: 'center' });
}
function ups() { K.screen(`<h2>Upgrades</h2><p>You have ${S.gems} gems</p><div class="cards">${Object.entries(UPS).map(([k, u]) => `<button data-a="b" data-v="${k}" ${S.up[k] >= u[2] || S.gems < upCost(k) ? 'disabled' : ''}>${u[0]}<small>${u[1]}. Level ${S.up[k]} of ${u[2]}</small><small>${S.up[k] >= u[2] ? 'Max' : upCost(k) + ' gems'}</small></button>`).join('')}</div><div class="row"><button class="go" data-a="go">Play</button><button data-a="menu">Back</button></div>`, { b: k => { S.gems -= upCost(k); S.up[k]++; K.chord([0, 7, 12]); K.save(); ups(); }, go: () => play(S.level), menu }); }
function skins() {
  K.screen(`<h2>Goo shop</h2><p>You have ${S.gems} gems</p><div class="cards small">${SKINS.map((s, i) => `<button data-a="s" data-v="${i}" ${!S.own.includes(i) && S.gems < s.cost ? 'disabled' : ''}><span style="display:block;width:34px;height:34px;border-radius:50%;margin:0 auto 6px;background:${s.c}"></span>${s.n}<small>${S.skin === i ? 'Wearing' : S.own.includes(i) ? 'Wear' : s.won ? 'Beat level 100' : s.cost + ' gems'}</small></button>`).join('')}</div><div class="row"><button data-a="menu">Back</button></div>`, { menu, s: v => { v = +v; if (!S.own.includes(v)) { S.gems -= SKINS[v].cost; S.own.push(v); K.chord([0, 7, 12]); } S.skin = v; K.save(); skins(); } });
}
K.onQuit = menu;
K.onDown = () => { if (mode === 'play') hold = true; }; K.onUp = () => { hold = false; };
K.onKey = c => { if (mode === 'play' && /Space|ArrowUp|KeyW|Enter/.test(c)) hold = true; if (c === 'KeyR' && mode === 'play') die(); };
K.onKeyUp = c => { if (/Space|ArrowUp|KeyW|Enter/.test(c)) hold = false; };
K.hudClick(async a => { if (a === 'skip' && mode === 'play') { const n = L.n; if (await K.reward()) { if (n === S.level && n < LAST) S.level++; K.save(); falls = 0; play(Math.min(LAST, n + 1)); } else play(n); } });

function update(dt) {
  if (mode === 'end' && Math.random() < dt * 3) K.burst(K.rnd(0, K.w), K.rnd(20, K.h * .5), 26, ['#ffc928', '#f0246e', '#28c7e8', '#fff', '#12c48b'], 300, 8, 260);
  if (mode === 'menu') pilot();
  moveThings();
  for (const b of L.pads) b.b = Math.max(0, b.b - dt * 3);
  for (let i = 0; i < 2 && (mode === 'play' || mode === 'menu'); i++) step(dt / 2);
  if (mode === 'dead' && (wait -= dt) < 0) { reset(); mode = 'play'; }
  if (mode === 'win') { p.x += p.vx * dt * .5; p.vy += G * .4 * dt; p.y = Math.min(p.y + p.vy * dt * .5, FLOOR - 90); }
  trail.push({ x: p.x, y: p.y }); if (trail.length > 14) trail.shift();
  p.sq *= Math.exp(-dt * 7); L.hooks.forEach(h => h.hot = Math.max(0, h.hot - dt * 2));
  cam.x = K.lerp(cam.x, K.clamp(p.x + p.vx * .16 - K.w * .36, -200, Math.max(-200, L.end + 260 - K.w * .6)), 1 - Math.exp(-dt * 7)); cam.y = K.lerp(cam.y, camY(), 1 - Math.exp(-dt * 5));
  K.fxUpdate(dt);
  if (mode !== 'menu' && mode !== 'end') K.hud(`Level ${L.n}<div style="font-size:16px">${L.W.n}</div><div style="font-size:16px">Gems ${L.gems.filter(g => g.got).length}/3</div>${falls >= 4 && L.n < LAST && mode === 'play' ? `<button data-a="skip">${K.ads() ? K.rewardText('skip level') : 'Skip level'}</button>` : ''}`);
}
function hills(c, x, base, amp, w, col, seed) {
  c.fillStyle = col; c.beginPath(); c.moveTo(-10, K.h + 10); const o = -(((x % w) + w) % w);
  for (let i = -1; i * w + o < K.w + w; i++) { const X = i * w + o, a = amp * (.55 + .45 * Math.sin((Math.floor(x / w) + i) * 2.4 + seed)); c.lineTo(X, base); c.bezierCurveTo(X + w * .3, base - a, X + w * .7, base - a, X + w, base); }
  c.lineTo(K.w + 10, K.h + 10); c.fill(); c.strokeStyle = '#2e0f2455'; c.lineWidth = 3; c.stroke();
  // pencil shading on the shady side of each hill
  c.beginPath(); for (let i = -1; i * w + o < K.w + w; i++) { const X = i * w + o, a = amp * (.55 + .45 * Math.sin((Math.floor(x / w) + i) * 2.4 + seed)); for (let j = 0; j < 9; j++) K.wline(X + w * (.56 + j * .035), base - a * (.66 - j * .055), X + w * (.5 + j * .035), base - a * (.38 - j * .055) + 12, i * 5 + j); } c.lineWidth = 2; c.stroke();
}
function blob(c, x, y, r, s, vx, vy, sq) {
  const sp = Math.min(1, Math.hypot(vx, vy) / 900), a = Math.atan2(vy, vx);
  c.save(); c.translate(x, y); c.save(); c.rotate(a); c.scale(1 + sp * .28 + sq * .15, 1 - sp * .2 - sq * .15); K.circle(0, 0, r + 3, s.d); K.circle(0, 0, r, s.c); c.restore();
  K.oval(-r * .35, -r * .5, r * .3, r * .16, '#ffffffa0', -.5);
  c.fillStyle = '#ffd21f'; c.strokeStyle = '#4a1236'; c.lineWidth = 2; c.beginPath();
  if (s.x === 'crown') { c.moveTo(-10, -r + 4); c.lineTo(-12, -r - 12); c.lineTo(-5, -r - 5); c.lineTo(0, -r - 15); c.lineTo(5, -r - 5); c.lineTo(12, -r - 12); c.lineTo(10, -r + 4); c.closePath(); c.fill(); c.stroke(); }
  if (s.x === 'horns') { c.fillStyle = '#fff3d6'; c.moveTo(-14, -r + 8); c.lineTo(-17, -r - 9); c.lineTo(-4, -r + 1); c.moveTo(14, -r + 8); c.lineTo(17, -r - 9); c.lineTo(4, -r + 1); c.fill(); }
  if (s.x === 'leaf') K.oval(6, -r - 5, 10, 5, '#3fae3a', -.5);
  if (s.x === 'bow') { c.fillStyle = '#ff4f7b'; c.moveTo(0, -r); c.lineTo(-13, -r - 9); c.lineTo(-13, -r + 7); c.closePath(); c.moveTo(0, -r); c.lineTo(13, -r - 9); c.lineTo(13, -r + 7); c.closePath(); c.fill(); K.circle(0, -r, 4, '#fff'); }
  const ex = Math.cos(a) * sp * 4 + 3, ey = Math.sin(a) * sp * 4;
  K.circle(ex - 7, ey - 4, 8.5, '#fff'); K.circle(ex + 9, ey - 2, 6, '#fff'); K.circle(ex - 5, ey - 3, 3.4, '#24101c'); K.circle(ex + 10, ey - 1, 2.8, '#24101c');
  c.strokeStyle = s.c === '#33222e' ? '#fff' : '#24101c'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.arc(ex + 1, ey + 5, 5, .2, 2.9); c.stroke(); c.restore();
}
// what stands on the horizon, one kind for each world
function horizon(c, W, x, fy, near) {
  const col = W.sky[near ? 2 : 1], w = near ? 260 : 340, o = -(((x % w) + w) % w), first = Math.floor(x / w), k = W.k; if (k === 'hills') return hills(c, x, fy - (near ? 20 : 60), near ? 170 : 260, near ? 230 : 300, col, near ? 4 : 1);
  for (let i = -1; i * w + o < K.w + w; i++) {
    const X = i * w + o, id = first + i, a = Math.abs(Math.sin(id * 2.4 + (near ? 4 : 1))), H = (near ? 120 : 220) + a * (near ? 90 : 150); c.fillStyle = col; c.strokeStyle = W.ink + '66'; c.lineWidth = 3; c.lineJoin = 'round';
    const poly = (pts, f) => { c.beginPath(); pts.forEach((q, j) => j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); if (f) c.fillStyle = f; c.fill(); c.stroke(); };
    if (k === 'mesa') { poly([[X + 20, fy + 60], [X + 44, fy - H], [X + 70, fy - H - 12], [X + w * .62, fy - H + 6], [X + w * .72, fy + 60]]); c.beginPath(); for (let j = 1; j < 4; j++) K.wline(X + 44 - j * 4, fy - H + j * 34, X + w * .63 + j * 5, fy - H + j * 34 + 5, id * 3 + j); c.stroke(); if (near && id % 2) { c.strokeStyle = W.ink; c.lineWidth = 17; c.lineCap = 'round'; const g = () => { c.beginPath(); c.moveTo(X + w * .86, fy + 40); c.lineTo(X + w * .86, fy - 90); c.moveTo(X + w * .86, fy - 20); c.lineTo(X + w * .86 + 24, fy - 24); c.lineTo(X + w * .86 + 24, fy - 58); c.stroke(); }; g(); c.strokeStyle = '#6f8a45'; c.lineWidth = 11; g(); } }
    if (k === 'gears') { const R = H * .62, cx = X + w / 2, cy = fy - H * .55; c.save(); c.translate(cx, cy); c.rotate(K.t * (id % 2 ? .25 : -.25) * (near ? 1.5 : 1)); c.beginPath(); for (let j = 0; j < 40; j++) { const q = j % 4 < 2 ? R : R * .84, t = j / 40 * K.TAU; c.lineTo(Math.cos(t) * q, Math.sin(t) * q); } c.closePath(); c.fill(); c.stroke(); K.plain(() => K.circle(0, 0, R * .5, W.sky[near ? 1 : 0])); c.beginPath(); K.circle(0, 0, R * .5); c.stroke(); for (let j = 0; j < 3; j++) { c.rotate(K.TAU / 3); c.fillStyle = col; c.fillRect(-R * .07, 0, R * .14, R * .55); } K.plain(() => K.circle(0, 0, R * .17, col)); c.restore(); }
    if (k === 'clouds') K.plain(() => { const y = fy - 90 - H * 1.3 + Math.sin(K.t * .6 + id) * 8; for (let j = 0; j < 5; j++) K.oval(X + 40 + j * 42, y + Math.abs(j - 2) * 12, 48 - Math.abs(j - 2) * 7, 34 - Math.abs(j - 2) * 5, col); if (near) for (let j = 0; j < 6; j++) K.oval(X + j * 52, fy - 14 + (j % 2) * 14, 48, 40, col); });
    if (k === 'ice') { poly([[X, fy + 60], [X + w * .2, fy - H * .7], [X + w * .3, fy - H * .4], [X + w * .5, fy - H * 1.2], [X + w * .72, fy - H * .3], [X + w * .82, fy - H * .6], [X + w, fy + 60]]); poly([[X + w * .5, fy - H * 1.2], [X + w * .56, fy - H * .5], [X + w * .46, fy - H * .4]], '#eef8ff'); }
    if (k === 'trees') { c.strokeStyle = near ? W.sky[2] : W.sky[1]; c.lineCap = 'round'; const tx = X + w * .5; for (const [x0, y0, x1, y1, q] of [[0, 60, 6, -H, 26], [4, -H * .5, -56, -H - 34, 12], [5, -H * .62, 62, -H - 10, 12], [-30, -H * .76, -72, -H * .7, 7], [36, -H * .84, 44, -H - 60, 7], [6, -H, -10, -H - 64, 9]]) { c.lineWidth = q; c.beginPath(); K.wline(tx + x0, fy + y0, tx + x1, fy + y1, id + q); c.stroke(); } if (near && id % 2) { K.box(tx + 70, fy - 74, 42, 90, [20, 20, 0, 0], '#8d88a6'); K.label('RIP', tx + 91, fy - 44, 15, W.ink); } }
    if (k === 'storm') { if (near) { poly([[X + 30, fy + 60], [X + 30, fy - H], [X + 60, fy - H], [X + 60, fy - H * .6], [X + 120, fy - H * .6], [X + 120, fy - H * .85], [X + 190, fy - H * .85], [X + 190, fy + 60]]); K.plain(() => { for (let j = 0; j < 4; j++) K.box(X + 76 + (j % 2) * 52, fy - H * .45 + (j >> 1) * 32, 20, 16, 2, (id + j) % 3 ? '#c4d63a' : W.sky[1]); }); } else K.plain(() => { for (let j = 0; j < 5; j++) K.oval(X + j * 62, 120 + a * 60 + (j % 2) * 20, 60, 36, W.sky[1]); }); }
    if (k === 'lava') { poly([[X - 20, fy + 60], [X + w * .38, fy - H * 1.1], [X + w * .46, fy - H * 1.02], [X + w * .56, fy - H * 1.12], [X + w + 10, fy + 60]]); poly([[X + w * .39, fy - H * 1.08], [X + w * .46, fy - H], [X + w * .55, fy - H * 1.1], [X + w * .58, fy - H * .6], [X + w * .52, fy - H * .72], [X + w * .47, fy - H * .4], [X + w * .42, fy - H * .7]], '#f2622a'); K.plain(() => { for (let j = 0; j < 3; j++) { const q = (K.t * .25 + j / 3 + a) % 1; c.globalAlpha = .5 * (1 - q); K.circle(X + w * .47 + Math.sin(j * 3 + q * 4) * 16, fy - H * 1.12 - q * 90, 12 + q * 26, W.ink); } c.globalAlpha = 1; }); }
  }
}
function monster(c, x) {
  const top = cam.y - 20, H = K.h + 40; c.fillStyle = '#7a1f3f'; c.beginPath(); c.moveTo(x - 900, top); const n = 16; for (let i = 0; i <= n; i++) { const y = top + H * i / n; c.quadraticCurveTo(x + 26 * Math.sin(i * 1.3 + K.t * 5), y - H / n / 2, x - 8 + 16 * Math.sin(i * 2.1 + K.t * 4), y); } c.lineTo(x - 900, top + H); c.closePath(); c.fill(); c.strokeStyle = '#2e0f24'; c.lineWidth = 7; c.stroke();
  const y = K.clamp(p.y, cam.y + 170, cam.y + K.h - 170), o = 34 + Math.sin(K.t * 9) * 10; for (const s of [-1, 1]) { K.oval(x - 62, y - 80 + s * 34, 26, 28, '#fff'); K.circle(x - 50, y - 80 + s * 34, 10, '#24101c'); }
  c.beginPath(); c.ellipse(x - 40, y + 40, 46, o + 26, 0, 0, 7); c.fillStyle = '#24101c'; c.fill(); c.stroke(); c.fillStyle = '#fff6dc'; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const X = x - 72 + i * 21; c.beginPath(); c.moveTo(X, y + 40 + s * (o + 18 - Math.abs(i - 1.5) * 6)); c.lineTo(X + 18, y + 40 + s * (o + 18 - Math.abs(i - 1.5) * 6)); c.lineTo(X + 9, y + 40 + s * (o - 8)); c.fill(); }
}
function draw(c) {
  if (mode === 'end') {
    const land = K.w > K.h * 1.2, X = land ? K.w * .27 : K.w / 2, Y = land ? K.h * .55 : K.h * .2; c.fillStyle = '#f0b93a'; c.fillRect(0, 0, K.w, K.h); c.save(); c.translate(X, Y); c.fillStyle = '#f7cf6a'; for (let i = 0; i < 12; i++) { c.rotate(K.TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(1600, -170); c.lineTo(1600, 170); c.fill(); } c.restore();
    // trophy, with every goo bouncing round it
    c.save(); c.translate(X, Y); c.strokeStyle = '#2e0f24'; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 46, -34, 20, 0, 7); c.lineWidth = 13; c.strokeStyle = '#2e0f24'; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#ffd23c'; c.stroke(); } c.strokeStyle = '#2e0f24'; c.lineWidth = 6; c.beginPath(); c.moveTo(-46, -66); c.lineTo(46, -66); c.quadraticCurveTo(44, 8, 0, 16); c.quadraticCurveTo(-44, 8, -46, -66); c.closePath(); c.fillStyle = '#ffd23c'; c.fill(); c.stroke(); K.box(-9, 14, 18, 24, 3, '#e5a51a'); K.box(-34, 36, 68, 20, 5, '#7a2559'); K.label('100', 0, -30, 34, '#2e0f24'); c.restore();
    SKINS.forEach((s, i) => { const n = SKINS.length, w = Math.min(land ? K.w * .5 : K.w - 40, 440), x = X - w / 2 + w * (i + .5) / n, b = Math.abs(Math.sin(K.t * 4 + i * .8)); blob(c, x, Y + 104 - b * 40, Math.min(21, w / n * .42), s, 0, b * 300, .3 - b * .5); }); K.fxDraw(); return;
  }
  const W = L.W, sky = W.sky, INK = W.ink; c.fillStyle = sky[0]; c.fillRect(0, 0, K.w, K.h);
  if (W.k === 'trees') { K.plain(() => { K.circle(K.w * .74, K.h * .25, 52, '#efe6c4'); K.circle(K.w * .74 + 20, K.h * .25 - 8, 44, sky[0]); }); } else if (W.k !== 'ice' && W.k !== 'storm' && W.k !== 'gears') { const X = K.w * .78, Y = K.h * .27; c.lineCap = 'round'; c.strokeStyle = '#fbeecb'; c.lineWidth = 9; c.beginPath(); for (let i = 0; i < 70; i++) { const a = i * .42, r = 3 + i * .72; c.lineTo(X + Math.cos(a) * r * 1.06, Y + Math.sin(a) * r); } c.stroke(); c.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * K.TAU + .2, q = i % 3 * 7; K.wline(X + Math.cos(a) * 66, Y + Math.sin(a) * 64, X + Math.cos(a) * (84 + q), Y + Math.sin(a) * (82 + q), i); } c.lineWidth = 6; c.stroke(); }
  if (W.k === 'storm') { c.strokeStyle = '#d5e2e450'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i < 46; i++) { const x = (i * 97 - cam.x * .3 % 97 + K.t * 60) % (K.w + 60), y = (i * 61.7 + K.t * 700) % (K.h + 40); c.moveTo(x, y); c.lineTo(x - 7, y + 26); } c.stroke(); }
  const fy = FLOOR - cam.y; horizon(c, W, cam.x * .2, fy, false); horizon(c, W, cam.x * .42, fy, true);
  if (W.k === 'ice' || W.k === 'lava') K.plain(() => { for (let i = 0; i < 26; i++) { const x = ((i * 131 - cam.x * .5) % (K.w + 40) + K.w + 40) % (K.w + 40), q = (i * 77 + K.t * (W.k === 'ice' ? 40 : -55)) % K.h; K.circle(x + Math.sin(K.t + i) * 9, (q + K.h) % K.h, 3.6, W.k === 'ice' ? '#ffffff' : '#ffb03a'); } });
  const [sx, sy] = K.shakeXY(); c.save(); c.translate(-cam.x + sx, -cam.y + sy);
  // goo dripping from the ceiling
  const top = Math.min(cam.y, -40); c.fillStyle = INK; c.fillRect(cam.x - 20, top - 20, K.w + 40, -20 - top); for (let i = Math.floor(cam.x / 46) - 1; i * 46 < cam.x + K.w + 46; i++) K.box(i * 46 + 9 * Math.sin(i * 5.1), -60, 30 + 16 * Math.abs(Math.sin(i * 3.3)), 40 + 46 * Math.sin(i * 1.7) ** 4 + 14 * Math.abs(Math.sin(i * 2.9)), [0, 0, 22, 15], INK);
  // start ledge and finish gate
  K.box(-240, 326, 300, 500, 18, INK); K.box(-240, 326, 300, 20, 10, sky[2]);
  c.fillStyle = INK; c.fillRect(L.end - 6, -40, 12, FLOOR + 40); for (let y = -20, i = 0; y < FLOOR; y += 26, i++) { c.fillStyle = i % 2 ? '#fff' : '#f0246e'; c.fillRect(L.end + 6, y, 22, 26); c.fillStyle = i % 2 ? '#f0246e' : '#fff'; c.fillRect(L.end + 28, y, 22, 26); }
  for (const w of L.winds) { const y0 = -20, H = FLOOR; c.fillStyle = w.up ? '#ffffff2e' : INK + '26'; c.fillRect(w.x - w.w / 2, y0, w.w, H); c.strokeStyle = w.up ? '#ffffffc0' : INK + '90'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 9; i++) { const q = (i * 0.137 + K.t * .55) % 1, y = w.up ? y0 + H * (1 - q) : y0 + H * q, x = w.x - w.w / 2 + 16 + (i * 47) % (w.w - 32), s = w.up ? -1 : 1; c.moveTo(x, y); c.quadraticCurveTo(x + 9, y + s * 20, x, y + s * 42); c.moveTo(x - 8, y + s * 32); c.lineTo(x, y + s * 43); c.lineTo(x + 9, y + s * 33); } c.stroke(); }
  for (const b of L.bolts) { const on = zapping(b); for (const y of [-30, FLOOR - 40]) { K.box(b.x - 24, y, 48, 34, 7, '#8fa0a5'); K.circle(b.x, y < 0 ? y + 38 : y - 4, 11, on ? '#fff7b0' : warming(b) && Math.sin(K.t * 40) > 0 ? '#ffd23c' : '#c0504a'); } if (on) for (const [w, col] of [[13, '#ffd23c'], [5, '#fffdf0']]) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 12; i++) c.lineTo(b.x + (i % 12 ? Math.sin(i * 7.3 + Math.floor(K.t * 22) * 2.1) * 13 : 0), 8 + (FLOOR - 52) * i / 12); c.stroke(); } }
  const t = mode === 'play' && !rope ? target() : null;
  for (const h of L.hooks) {
    if (h.gone || h.x < cam.x - 90 || h.x > cam.x + K.w + 90) continue; if (h.slide) { c.strokeStyle = INK; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); if (h.up) { c.moveTo(h.x, h.y0 - h.slide - 8); c.lineTo(h.x, h.y0 + h.slide + 8); } else { c.moveTo(h.x0 - h.slide - 8, h.y); c.lineTo(h.x0 + h.slide + 8, h.y); } c.stroke(); c.fillStyle = INK; c.fillRect(h.x0 - 4, -30, 8, (h.up ? h.y0 - h.slide : h.y) + 22); } else { c.fillStyle = INK; c.fillRect(h.x - 4, -30, 8, h.y + 20); }
    const jx = h.crumble && rope?.h === h ? K.rnd(-3, 3) : 0; c.save(); c.translate(jx, 0);
    if (t === h) { c.globalAlpha = .35 + .2 * Math.sin(K.t * 9); K.circle(h.x, h.y, 32, '#fff'); c.globalAlpha = 1; }
    K.circle(h.x, h.y, 18 + h.hot * 5, INK); K.circle(h.x, h.y, 13 + h.hot * 4, rope?.h === h ? skin().c : h.icy ? '#bfe9fb' : h.crumble ? '#d9b98a' : h.slide ? '#f2c24a' : '#fff6dc'); K.circle(h.x, h.y, 5, INK);
    if (h.crumble) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); for (const a of [.5, 2.3, 4.4]) { c.moveTo(h.x + Math.cos(a) * 5, h.y + Math.sin(a) * 5); c.lineTo(h.x + Math.cos(a + .3) * 10, h.y + Math.sin(a + .3) * 10); c.lineTo(h.x + Math.cos(a) * 17, h.y + Math.sin(a) * 17); } c.stroke(); }
    if (h.icy) for (const [a, b] of [[-11, 14], [0, 20], [10, 12]]) { c.beginPath(); c.moveTo(h.x + a - 5, h.y + 13); c.lineTo(h.x + a + 5, h.y + 13); c.lineTo(h.x + a, h.y + 13 + b); c.closePath(); c.fillStyle = '#dff5ff'; c.strokeStyle = INK; c.lineWidth = 2.5; c.fill(); c.stroke(); } c.restore();
  }
  for (const b of L.pads) { const d = b.b * 14; K.box(b.x - b.w / 2 + 12, FLOOR - 34, b.w - 24, 60, 8, INK); K.box(b.x - b.w / 2, FLOOR - 48 + d, b.w, 20, 10, '#12c48b'); K.box(b.x - b.w / 2 + 8, FLOOR - 45 + d, b.w - 16, 5, 3, '#aef5da'); }
  for (const g of L.gems) if (!g.got) { const y = g.y + Math.sin(K.t * 3 + g.x) * 6; c.beginPath(); c.moveTo(g.x, y - 17); c.lineTo(g.x + 14, y - 3); c.lineTo(g.x, y + 17); c.lineTo(g.x - 14, y - 3); c.closePath(); c.fillStyle = '#25b9ff'; c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.fill(); c.beginPath(); c.moveTo(g.x, y - 17); c.lineTo(g.x + 5, y - 3); c.lineTo(g.x - 5, y - 3); c.fillStyle = '#e4f8ff'; c.fill(); }
  for (const s of L.saws) { if (s.amp) { c.fillStyle = INK + '40'; c.fillRect(s.x - 3, s.y0 - s.amp, 6, s.amp * 2); } c.save(); c.translate(s.x, s.y); c.rotate(K.t * 7); c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * K.TAU, r = i % 2 ? s.r - 3 : s.r + 7; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = '#fdfdfd'; c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.fill(); K.circle(0, 0, s.r * .45, '#e5232f'); c.restore(); }
  for (const b of L.bats) { const f = Math.sin(K.t * 15 + b.ph); c.save(); c.translate(b.x, b.y); c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 8, -5); c.lineTo(s * 26, -17 * f - 7); c.lineTo(s * 42, -9 * f); c.lineTo(s * 31, 5 - 7 * f); c.lineTo(s * 22, 2 - 3 * f); c.lineTo(s * 14, 10); c.closePath(); c.fill(); c.stroke(); } for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 3, -12); c.lineTo(s * 12, -24); c.lineTo(s * 14, -8); c.fill(); } K.circle(0, 0, 15, '#6a4f8f'); for (const s of [-1, 1]) K.circle(s * 5.5, -3, 4.5, '#ffe14a'); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-5, 6); c.lineTo(-2, 12); c.lineTo(0, 6); c.lineTo(3, 12); c.lineTo(6, 6); c.fill(); c.restore(); }
  // the goo pool
  c.fillStyle = W.pool; c.beginPath(); c.moveTo(cam.x - 20, cam.y + K.h + 30); for (let x = cam.x - 20; x <= cam.x + K.w + 20; x += 16) c.lineTo(x, FLOOR + 8 + Math.sin(x * .02 + K.t * 2) * 7); c.lineTo(cam.x + K.w + 20, cam.y + K.h + 30); c.fill(); if (W.pool !== W.ink) { c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); }
  const s = skin();
  if (mode !== 'dead') {
    trail.forEach((q, i) => { c.globalAlpha = i / 40; K.circle(q.x, q.y, i * 1.2, s.c); }); c.globalAlpha = 1;
    if (rope) { const h = rope.h, dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d; c.beginPath(); c.moveTo(h.x + nx * 10, h.y + ny * 10); c.quadraticCurveTo(h.x + dx / 2 + nx * 2, h.y + dy / 2 + ny * 2, p.x + nx * 13, p.y + ny * 13); c.lineTo(p.x - nx * 13, p.y - ny * 13); c.quadraticCurveTo(h.x + dx / 2 - nx * 2, h.y + dy / 2 - ny * 2, h.x - nx * 10, h.y - ny * 10); c.closePath(); c.fillStyle = s.c; c.strokeStyle = s.d; c.lineWidth = 3; c.stroke(); c.fill(); }
    blob(c, p.x, p.y, 21, s, p.vx, p.vy, p.sq); if (p.bub > 0 || p.safe > 0 && Math.sin(K.t * 30) > 0) { K.plain(() => K.circle(p.x, p.y, 33, '#ffffff33')); c.strokeStyle = '#ffffffc0'; c.lineWidth = 3; K.circle(p.x, p.y, 33); c.stroke(); K.plain(() => K.oval(p.x - 13, p.y - 17, 7, 4, '#fff', -.6)); }
  }
  if (L.chase && mode !== 'win') monster(c, monsterX()); K.fxDraw(); c.restore();
  if (mode === 'play' && !started && NEW[L.n]) { const [a, b] = NEW[L.n], w = Math.min(K.w - 24, 440), y = K.h * .56; K.box(K.w / 2 - w / 2, y - 44, w, 88, 16, '#fff6dc'); K.label((world(L.n).from === L.n && L.n > 1 ? L.W.n + ': ' : 'New: ') + a.toLowerCase(), K.w / 2, y - 17, Math.min(25, w / 17), INK); K.label(b, K.w / 2, y + 18, Math.min(19, w / 21), INK); }
  if (mode === 'play' && !started) K.label(L.n < 3 ? 'Hold anywhere (or Space) to swing' : 'Hold to swing', K.w / 2, K.h * .72, Math.min(26, K.w / 19), '#fff', INK);
}
menu(); K.run(update, draw);
