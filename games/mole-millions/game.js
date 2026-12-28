'use strict';
// Mole Millions: dig, fill the bag, get home before you run out of energy, upgrade, go deeper.
K.view(480, 520); K.style({ ink: '#1d0f0a', lw: 3, wob: 1.6, tex: 'grain' });
const T = 48, COLS = 17, DEEP = 200, HOME = 8;
const LAYERS = [{ c: '#8a5230', d: '#74421f', h: .3, n: 'Soil' }, { c: '#b5553a', d: '#97402a', h: 1.1, n: 'Clay' }, { c: '#66707e', d: '#525b68', h: 3.8, n: 'Stone' }, { c: '#4f9dc4', d: '#3984ab', h: 13, n: 'Ice caves' }, { c: '#6b2430', d: '#521822', h: 38, n: 'Magma' }];
// v value, a to b the depths where it is found, c and e its colours
const ORES = [null, { v: 5, a: 0, b: 55, c: '#23232b', e: '#8a8a9c' }, { v: 12, a: 8, b: 75, c: '#e07b39', e: '#ffc18f' }, { v: 32, a: 32, b: 105, c: '#cfd8e3', e: '#ffffff' }, { v: 80, a: 58, b: 135, c: '#ffc21a', e: '#fff0a0' }, { v: 200, a: 85, b: 165, c: '#ff3355', e: '#ffb3c0' }, { v: 480, a: 115, b: 190, c: '#22d07a', e: '#b8ffd9' }, { v: 1150, a: 140, b: 201, c: '#7df0ff', e: '#ffffff' }, { v: 2800, a: 170, b: 201, c: '#c79bff', e: '#f3e6ff' }];
const ROCK = 20, BOMB = 21, CHEST = 22, SNACK = 23, EGG = 24, WALL = 25, RELIC = 26;
const ORE_NAMES = ['', 'coal', 'copper', 'silver', 'gold', 'rubies', 'emeralds', 'diamonds', 'moonstones'];
const RELICS = ['Old boot', 'Dino bone', 'Lost ring', 'Teapot', 'Pirate coin', 'Sea shell', 'Tiny crown', 'Robot arm', 'Magic lamp', 'Stone mask', 'Space rock', 'Dragon tooth'];
// what lives in each layer: name, speed, colour
const FOES = [{ n: 'worm', sp: 1.5, c: '#e58a9a' }, { n: 'beetle', sp: 1.9, c: '#4f7a4a' }, { n: 'bat', sp: 2.6, c: '#7a5a9e' }, { n: 'ghost', sp: 1.2, c: '#dff3ff' }, { n: 'blob', sp: 2.1, c: '#ff8a2a' }];
const UP = { claws: { n: 'Claws', d: 'Dig faster', base: 35, f: l => 1.55 ** l }, energy: { n: 'Lunchbox', d: 'More energy', base: 30, f: l => Math.round(38 * 1.28 ** l) }, bag: { n: 'Bag', d: 'Carry more', base: 25, f: l => Math.round(8 * 1.38 ** l) }, legs: { n: 'Boots', d: 'Move faster', base: 45, f: l => 4.6 * 1.13 ** l }, lamp: { n: 'Lamp', d: 'See further', base: 40, f: l => 2.7 + l * .7 } };
const S = K.data; S.money ||= 0; S.up ||= { claws: 0, energy: 0, bag: 0, legs: 0, lamp: 0 }; S.lift ||= 0; S.mine ||= 1; S.deepest ||= 0; S.dug ||= ''; S.dyn ??= 3; S.crew ||= 0; S.relics ||= []; S.goalN ||= 3; S.goals ||= [{ k: 'ore', o: 1, n: 4, p: 0 }, { k: 'depth', n: 8, p: 0 }, { k: 'combo', n: 3, p: 0 }]; S.boss ||= 0;
const MAX = 12, stat = k => UP[k].f(S.up[k]), cost = k => Math.round(UP[k].base * 2.42 ** S.up[k]);
const crewPay = () => S.crew ? .3 * 1.62 ** S.crew * 2 ** (S.mine - 1) : 0, crewCost = () => Math.round(70 * 2.12 ** S.crew), dynCost = () => worth(12 + S.deepest * 3);
const worth = v => Math.round(v * 2 ** (S.mine - 1) * (1 + .05 * S.relics.length)), money = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : String(n);
K.song = { bpm: 96, bass: [-24, null, null, -17, null, -19, null, null, -22, null, null, -15, null, -17, null, -19], lead: [null, null, 0, null, 3, null, null, null, null, null, 5, null, 3, null, -2, null] };

let foes = [], rocks = [], bombs = [], woken = new Set(), combo = 0, comboT = 0, turbo = 0, turboT = 0, foeT = 9, inv = 0, haul = 0, banner = null, lastLayer = -1, pay = 0, goalPop = 0, noTurbo = 0;
let dug = new Set(), m, bag, energy, mode = 'menu', cam = { x: 0, y: 0, cx: 0 }, trips = 0, dig = 0, digKey = '', digT = 0, away = false, atLift = 0;
const id = (x, y) => y * COLS + x;
const pack = () => { let o = '', last = 0; for (const v of [...dug].sort((p, q) => p - q)) { o += (v - last).toString(36) + ','; last = v; } return o; };
{ let last = 0; for (const s of S.dug.split(',')) if (s) dug.add(last += parseInt(s, 36)); }
function hash(x, y, k) { let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(S.mine * 31 + k, 2246822519); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
// hidden caves: five wide, three high, with a chest and rich ore on the floor
function cave(x, y) { const b = Math.floor((y - 12) / 14); if (b < 0 || y >= DEEP - 12 || hash(b, 3, 21) > .66) return 0; const u = x - 1 - Math.floor(hash(b, 4, 22) * (COLS - 7)), v = y - (12 + b * 14) - 4 - Math.floor(hash(b, 5, 23) * 6); return u < 0 || u > 4 || v < 0 || v > 2 ? 0 : 1 + v * 5 + u + b * 100; }
const relicAt = (x, y) => { const i = (y - 10) / 15; if (i < 0 || i > 11 || i % 1) return -1; let q = Math.floor(hash(i, 1, 31) * COLS); if (q === HOME) q++; return q === x ? i : -1; };
// 0 empty, -1 plain earth, 1 to 8 ore, 20+ special
function tile(x, y) {
  if (y < 0) return 0; if (x < 0 || x >= COLS || y > DEEP) return WALL; if (dug.has(id(x, y))) return 0; if (x === HOME && y === DEEP) return EGG; if (x === HOME && y > 0 && y % 40 === 0) return 0;
  const re = relicAt(x, y); if (re >= 0) return S.relics.includes(re) ? CHEST : RELIC; const cv = cave(x, y) % 100; if (cv) { if (cv === 13) return CHEST; if (cv < 11) return 0; let q = 1; for (let i = 1; i < ORES.length; i++) if (y >= ORES[i].a) q = i; return q; }
  const a = hash(x, y, 1); if (y > 6 && a < .05) return ROCK; if (y > 18 && a < .068) return BOMB; if (y > 3 && a > .994) return CHEST; if (y > 10 && a > .98) return SNACK;
  if (hash(x, y, 2) < .15) { const ok = []; for (let i = 1; i < ORES.length; i++) if (y >= ORES[i].a && y <= ORES[i].b) ok.push(i); return ok[Math.floor(hash(x, y, 3) ** 1.3 * ok.length)] || -1; } return -1;
}
const layer = y => LAYERS[K.clamp(Math.floor(y / 40), 0, 4)];
function start(y) { m = { x: HOME, y, fx: HOME, fy: y, ox: HOME, oy: y, t: 1, dx: 0, dy: 0, face: 1, dig: 0 }; bag = []; energy = stat('energy'); away = y >= 0; cam.x = m.x * T; cam.y = m.y * T; dig = 0; foes = []; rocks = []; bombs = []; combo = 0; turboT = 0; foeT = 9; inv = 0; haul = 0; lastLayer = -1; woken = new Set(); }
const bagValue = () => bag.reduce((s, o) => s + worth(ORES[o].v), 0);
function persist() { S.seen = Date.now(); S.dug = pack(); K.save(); }

function clearTile(x, y) { dug.add(id(x, y)); const l = layer(y); K.burst(x * T + 24, y * T + 24, 8, [l.c, l.d], 170, 7); }
function gain(v, x, y, text, col, size = 24) { S.money += v; K.pop(x, y, text, col, size); }
function broke(x, y, t, blasted) {
  const cx = x * T + 24, cy = y * T + 24; clearTile(x, y); K.noise(.08, .25, 900); if (turboT <= 0) turbo = Math.min(1, turbo + .007);
  if (tile(x, y - 1) === ROCK && !rocks.some(q => q.x === x && q.y === y - 1)) rocks.push({ x, y: y - 1, fy: y - 1, v: 0, wait: .8 });
  if (t > 0 && t < 10) {
    const o = ORES[t]; if (bag.length < stat('bag') || turboT > 0) {
      bag.push(t); combo = comboT > 0 ? combo + 1 : 1; comboT = 2.4; const extra = combo > 2 ? Math.max(1, Math.round(worth(o.v) * .12 * Math.min(combo, 12))) : 0; S.money += extra; haul += worth(o.v); if (turboT <= 0) turbo = Math.min(1, turbo + .04);
      K.pop(cx, cy - 10, '+' + money(worth(o.v)) + (extra ? ' +' + money(extra) : ''), o.e, 21 + Math.min(12, combo)); K.tone(440 * 2 ** ((t * 2 + Math.min(combo, 14)) / 12), .12, 'triangle', .3, 880 * 2 ** ((t * 2 + Math.min(combo, 14)) / 12)); K.burst(cx, cy, 8 + combo, o.c); if (combo > 5) K.shake = Math.min(7, combo * .6); goal('ore', 1, t); goal('combo', combo); goal('haul', haul);
    } else { K.pop(cx, cy - 10, 'Bag full!', '#ff8a7a', 24); K.tone(200, .15, 'square', .12, 140); }
  }
  if (t === CHEST) { const v = worth(Math.round((25 + y * y * .14) * (1 + hash(x, y, 5)))); gain(v, cx, cy - 10, 'Chest! +$' + money(v), '#ffe27a', 30); if (hash(x, y, 6) < .45) { S.dyn++; K.pop(cx, cy - 44, '+1 dynamite', '#ff9a7a', 22); } K.chord([0, 4, 7, 12]); K.shake = 6; K.burst(cx, cy, 34, ['#ffc21a', '#fff', '#ffe27a'], 320, 8); goal('chest', 1); }
  if (t === SNACK) { energy = Math.min(stat('energy'), energy + stat('energy') * .35); K.pop(cx, cy - 10, 'Yum! +energy', '#b6ff8a', 24); K.chord([3, 10], .06); }
  if (t === RELIC) { const i = relicAt(x, y); S.relics.push(i); banner = { a: 'Relic found: ' + RELICS[i], b: 'Everything sells for 5% more, forever', t: 3.4 }; K.chord([0, 7, 12, 16, 19, 24], .09); K.shake = 8; K.burst(cx, cy, 50, ['#8affd0', '#fff', '#ffe27a'], 380, 9); K.save(); }
  if (t === BOMB) { if (!blasted) energy -= stat('energy') * .12; blast(x, y, 1); }
  if (t === EGG) wonEgg();
}
function blast(x, y, R) {
  const cx = x * T + 24, cy = y * T + 24; K.shake = 12 + R * 5; K.noise(.5, .7, 400); K.tone(90, .5, 'sine', .6, 35); K.pop(cx, cy - 20, 'Boom!', '#ffb03a', 30 + R * 6); K.burst(cx, cy, 30 + R * 14, ['#ffb03a', '#ff5a2a', '#fff'], 380 + R * 60, 11); goal('boom', 1);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (R > 1 && Math.abs(i) + Math.abs(j) > R + 1) continue; const q = tile(x + i, y + j); if (q !== 0 && q !== WALL && q !== EGG) broke(x + i, y + j, q, true); }
  for (const f of foes) if (Math.hypot(f.fx - x, f.fy - y) < R + 1.2) hitFoe(f);
}
// ---- goals: three small jobs at all times, each pays out by itself
const goalText = g => ({ ore: `Dig up ${g.n} ${ORE_NAMES[g.o]}`, depth: `Reach ${g.n} m`, combo: `Get a x${g.n} combo`, chest: `Open ${g.n} chests`, foe: `Beat ${g.n} critters`, boom: `Set off ${g.n} blasts`, haul: `Bag $${money(g.n)} in one trip` })[g.k];
const goalPay = () => worth(Math.round(20 * 1.4 ** (S.deepest / 15)));
function newGoal() {
  const r = K.seeded(S.goalN++ * 7 + S.mine * 100), d = S.deepest, have = S.goals.map(g => g.k), pool = ['ore', 'combo', 'haul', 'boom', ...(d < DEEP - 12 ? ['depth', 'depth'] : []), ...(d > 8 ? ['foe', 'chest', 'ore'] : [])].filter(k => k === 'ore' || !have.includes(k)), k = pool[Math.floor(r() * pool.length)], g = { k, n: 1, p: 0 };
  if (k === 'ore') { const ok = []; for (let i = 1; i < ORES.length; i++) if (d + 4 >= ORES[i].a && d - 40 <= ORES[i].b) ok.push(i); g.o = ok[Math.max(0, ok.length - 1 - Math.floor(r() * 3))]; g.n = 4 + Math.floor(r() * 6); } if (k === 'depth') g.n = Math.min(DEEP, d + 6 + Math.floor(r() * 9)); if (k === 'combo') g.n = 4 + Math.floor(r() * 5); if (k === 'chest') g.n = 2; if (k === 'foe') g.n = 2 + Math.floor(r() * 3); if (k === 'boom') g.n = 2 + Math.floor(r() * 2); if (k === 'haul') g.n = worth(Math.round(30 * 1.047 ** d)) * 2;
  return g;
}
function goal(k, v, o) {
  for (let i = 0; i < S.goals.length; i++) { const g = S.goals[i]; if (g.k !== k || (k === 'ore' && g.o !== o)) continue; g.p = /depth|combo|haul/.test(k) ? Math.max(g.p, v) : g.p + v; if (g.p >= g.n) { const v2 = goalPay(); S.money += v2; const d = S.goalN % 2; S.dyn += d; banner = { a: 'Goal done!', b: `+$${money(v2)}${d ? ' and 1 dynamite' : ''}`, t: 2.4 }; K.chord([0, 4, 7, 12, 16], .07); S.goals[i] = null; S.goals[i] = (S.goals = S.goals.filter(Boolean), newGoal()); S.goals = S.goals.filter((q, z, a) => a.indexOf(q) === z); while (S.goals.length < 3) S.goals.push(newGoal()); return; } }
}
// ---- critters
const hollow = (x, y) => y >= 0 && x >= 0 && x < COLS && tile(x, y) === 0;
function addFoe(x, y, king) { const k = K.clamp(Math.floor(y / 40), 0, 4), gold = !king && Math.random() < .09; foes.push({ x, y, ox: x, oy: y, fx: x, fy: y, t: 1, k, king, gold, hp: king ? 3 : 1, stun: 0, safe: 0, age: 0, face: 1, sp: king ? 1.7 : FOES[k].sp * (gold ? 1.25 : 1) }); }
function hitFoe(f) {
  if (f.dead || f.safe > 0) return; f.hp--; f.safe = 1; const x = f.fx * T + 24, y = f.fy * T + 24; K.burst(x, y, 20, [f.gold ? '#ffd23c' : f.king ? '#e0567a' : FOES[f.k].c, '#fff'], 300, 8); K.noise(.15, .4, 800);
  if (f.hp > 0) { K.pop(x, y - 40, f.hp + ' to go!', '#ffe27a', 32); f.stun = 1.2; K.shake = 10; return; }
  f.dead = true; const v = worth(Math.round((8 + m.y * m.y * .05) * (f.king ? 40 : f.gold ? 8 : 1))); gain(v, x, y - 14, (f.gold ? 'Golden! +$' : '+$') + money(v), '#ffe27a', f.king || f.gold ? 34 : 24); turbo = Math.min(1, turbo + .2); K.chord(f.gold || f.king ? [0, 4, 7, 12, 16, 19] : [5, 12], .06); goal('foe', 1);
  if (f.king) { S.boss = S.mine; banner = { a: 'The King Worm is beaten!', b: 'Now grab the golden egg', t: 4 }; K.shake = 20; K.save(); }
}
function hurt(n, text) { if (inv > 0 || turboT > 0) return; energy -= stat('energy') * n; inv = 1.3; combo = 0; K.shake = 12; K.noise(.2, .5, 500); K.tone(200, .25, 'sawtooth', .2, 80); K.pop(m.fx * T + 24, m.fy * T - 6, text, '#ff8a7a', 25); K.burst(m.fx * T + 24, m.fy * T + 24, 10, ['#ff5a4a', '#fff']); }
function critters(dt) {
  inv -= dt; if (m.y > 5 && (foeT -= dt) < 0) { foeT = K.rnd(8, 15); if (foes.length < 3) { const ok = []; for (let y = m.y - 8; y <= m.y + 8; y++) for (let x = 0; x < COLS; x++) { const d = Math.abs(x - m.x) + Math.abs(y - m.y); if (d > 5 && hollow(x, y)) ok.push([x, y]); } if (ok.length) addFoe(...K.pick(ok)); } }
  for (let y = m.y - 6; y <= m.y + 6; y++) for (let x = Math.max(0, m.x - 7); x <= Math.min(COLS - 1, m.x + 7); x++) { const c = cave(x, y); if (c && c % 100 === 8 && !woken.has(c)) { woken.add(c); if (hollow(x, y)) addFoe(x, y); } }
  if (m.y >= DEEP - 12 && S.boss !== S.mine && !foes.some(f => f.king)) { addFoe(m.x < 8 ? 14 : 2, DEEP - 4, true); banner = { a: 'The King Worm!', b: 'Hit it 3 times with turbo, dynamite or rocks', t: 4.5 }; K.chord([-12, -11, -12, -17], .16, 'sawtooth', .2); K.shake = 14; }
  for (const f of foes) {
    f.stun -= dt; f.safe -= dt; f.age += dt; const ghost = f.king || f.k === 3; if (f.t < 1) { f.t = Math.min(1, f.t + dt * f.sp); f.fx = K.lerp(f.ox, f.x, f.t); f.fy = K.lerp(f.oy, f.y, f.t); }
    else if (f.stun <= 0) { let best = null, bs = 1e9; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = f.x + a, y = f.y + b; if (!(ghost ? x >= 0 && x < COLS && y >= 2 && y < DEEP : hollow(x, y))) continue; const d = Math.hypot(x - m.x, y - m.y) * (f.gold || turboT > 0 ? -1 : 1) + Math.random() * 2.2 + (x === f.ox && y === f.oy ? 1.6 : 0); if (d < bs) { bs = d; best = [x, y]; } } if (best) { f.ox = f.x; f.oy = f.y; [f.x, f.y] = best; f.t = 0; if (f.x !== f.ox) f.face = Math.sign(f.x - f.ox); } }
    if (Math.hypot(f.fx - m.fx, f.fy - m.fy) < (f.king ? 1.1 : .65)) { if (turboT > 0 || f.gold || (f.stun > 0 && f.age - (f.hitAt || 0) > .7 && !f.king)) hitFoe(f); else if (inv <= 0 && f.stun <= 0) { hurt(f.king ? .2 : .12, 'Ouch!'); f.stun = 2.2; f.hitAt = f.age; } }
    if (Math.abs(f.y - m.y) > 24) f.dead = true;
  }
  foes = foes.filter(f => !f.dead);
  for (const q of rocks) {
    if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0) { if (tile(q.x, q.y) !== ROCK) { q.done = true; continue; } dug.add(id(q.x, q.y)); if (tile(q.x, q.y - 1) === ROCK) rocks.push({ x: q.x, y: q.y - 1, fy: q.y - 1, v: 0, wait: .35 }); K.tone(110, .2, 'square', .15, 60); } continue; }
    q.v += 26 * dt; q.fy += q.v * dt; if (Math.abs(m.fx - q.x) < .6 && Math.abs(m.fy - q.fy) < .75 && inv <= 0) { hurt(.2, 'Bonk!'); q.done = true; } for (const f of foes) if (Math.abs(f.fx - q.x) < .7 && Math.abs(f.fy - q.fy) < .8) hitFoe(f);
    if (tile(q.x, Math.floor(q.fy) + 1) !== 0) q.done = true; if (q.done) { K.burst(q.x * T + 24, q.fy * T + 24, 18, ['#565b69', '#8b91a1', '#2d2f38'], 260, 9); K.noise(.2, .4, 500); K.shake = Math.max(K.shake, 5); }
  }
  rocks = rocks.filter(q => !q.done); for (const b of bombs) { b.t -= dt; if (b.t <= 0) blast(b.x, b.y, 2); } bombs = bombs.filter(b => b.t > 0);
}
function useDynamite() { if (mode !== 'play' || m.y < 0) return; if (S.dyn <= 0) { K.pop(m.fx * T + 24, m.fy * T - 8, 'No dynamite', '#ff8a7a', 22); return; } S.dyn--; bombs.push({ x: m.x, y: m.y, t: 1.1 }); K.tone(700, .1, 'square', .1, 900); }
function useTurbo() { if (mode !== 'play' || turbo < 1 || m.y < 0) return; turbo = 0; turboT = 5; K.chord([0, 7, 12, 19], .05, 'square', .12); K.shake = 8; banner = { a: 'Turbo!', b: 'Smash through anything', t: 1.4 }; }
// sells the bag, refills energy, puts the mole back at the top
function goHome(share = 1) { const v = Math.round(bagValue() * share); S.money += v; if (v) K.chord([0, 4, 7, 12, 16], .06); trips++; start(-1); persist(); return v; }
function museum() { mode = 'museum'; K.screen(`<h2>Relics: ${S.relics.length} of ${RELICS.length}</h2><p>Everything you sell is worth ${S.relics.length * 5}% more</p><div class="row"><button class="go" data-a="b">Back</button></div>`, { b: () => shop() }); }
function shop(note = '') {
  mode = 'shop'; K.playStop();
  const card = (a, v, off, name, price, text) => `<button data-a="${a}" data-v="${v}" ${off ? 'disabled' : ''}>${name}<br><span style="color:#8a4a10">${price}</span><small>${text}</small></button>`;
  K.screen(`<h2>Mole's workshop</h2><p>${note ? note + '<br>' : ''}<b style="font-size:23px">$${money(S.money)}</b>${S.crew ? ` <span class="note" style="display:inline">+$${crewPay() < 10 ? crewPay().toFixed(1) : money(Math.round(crewPay()))} a second</span>` : ''}</p><div class="row"><button class="go" data-a="dig">Dig</button>${Array.from({ length: S.lift }, (_, i) => `<button data-a="lift" data-v="${(i + 1) * 40}">Lift to ${(i + 1) * 40} m</button>`).join('')}</div>
  <div style="text-align:left;margin:14px 2px 0">Goals<small class="note">${S.goals.map(g => `${goalText(g)} (${money(Math.min(g.p, g.n))}/${money(g.n)})`).join('<br>')}<br>Each pays $${money(goalPay())}, and some give dynamite</small></div>
  <div class="cards" style="grid-template-columns:repeat(auto-fit,minmax(138px,1fr))">${Object.entries(UP).map(([k, u]) => { const mx = S.up[k] >= MAX; return card('buy', k, mx || S.money < cost(k), `${u.n} ${S.up[k] + 1}`, mx ? 'Max' : '$' + money(cost(k)), u.d); }).join('')}${card('dyn', '', S.money < dynCost(), 'Dynamite', '$' + money(dynCost()), `Blows up everything near you. You have ${S.dyn}`)}${card('crew', '', S.crew >= 14 || S.money < crewCost(), `Digging crew ${S.crew}`, S.crew >= 14 ? 'Max' : '$' + money(crewCost()), 'Earns money all the time, even while you are away')}<button data-a="rel">Relics<br><span style="color:#8a4a10">${S.relics.length} of ${RELICS.length}</span><small>See your collection</small></button></div><div class="row"><button data-a="menu">Menu</button></div>`, {
    buy: k => { const c = cost(k); if (S.money < c) return; S.money -= c; S.up[k]++; K.chord([0, 7], .06); K.save(); again(); }, dyn: () => { S.money -= dynCost(); S.dyn++; K.save(); again(); }, crew: () => { S.money -= crewCost(); S.crew++; K.chord([0, 4, 9], .06); K.save(); again(); }, rel: museum, dig: () => go(-1), lift: y => go(+y), menu
  }, 'wide');
}
function again() { const u = document.getElementById('ui'), y = u.scrollTop; shop(); u.scrollTop = y; }
const sold = v => v ? `You sold your haul for $${money(v)}.` : '';
async function go(y) { if (trips && trips % 4 === 0) { trips++; await K.breakAd(); } start(y); mode = 'play'; K.hide(); K.playStart(); }
function faint() {
  mode = 'faint'; K.playStop(); K.tone(400, .8, 'triangle', .3, 80); const full = [...bag].sort((a, b) => b - a), lost = Math.ceil(full.length / 2);
  const home = b => { bag = b; shop(sold(goHome()) || 'The rescue moles carried you home.'); };
  if (!full.length) return setTimeout(home, 700, []);
  setTimeout(() => K.screen(`<h2>Out of energy!</h2><p>The rescue moles carry you home. You drop ${lost} of ${full.length} finds.</p><div class="row"><button class="go" data-a="ok">Go home</button></div>${K.ads() ? `<div class="row"><button data-a="keep">${K.rewardText('keep everything')}</button></div>` : ''}`, { ok: () => home(full.slice(lost)), keep: async () => home(await K.reward() ? full : full.slice(lost)) }), 600);
}
function wonEgg() {
  mode = 'egg'; K.playStop(); const prize = worth(50000) + bagValue(); bag = []; S.money += prize; K.save(); K.chord([0, 4, 7, 12, 16, 19, 24], .1); K.shake = 10; K.burst(m.x * T, m.y * T, 60, ['#ffc21a', '#fff', '#ffe27a'], 450, 10);
  setTimeout(() => K.screen(`<h2>The golden egg!</h2><p>You reached the bottom of mine ${S.mine} and won $${money(prize)}. The next mine is tougher, and every find is worth double.</p><button class="go" data-a="n">Open mine ${S.mine + 1}</button>`, { n: () => { S.mine++; S.lift = 0; S.deepest = 0; S.goals = []; while (S.goals.length < 3) S.goals.push(newGoal()); dug = new Set(); start(-1); persist(); shop('A brand new mine!'); } }), 1200);
}
function menu() { K.playStop(); start(-1); mode = 'menu'; const gone = S.away; S.away = 0; K.screen(`<h1>Mole Millions</h1><p><b>Dig up treasure. Get home before your energy runs out.</b>${gone ? `<br>Your crew earned $${money(gone)} while you were away!` : ''}<span class="note">Drag anywhere, or use arrows or WASD. Space for dynamite, E for turbo</span></p><button class="go" data-a="go">Dig</button>${S.deepest ? `<div class="row"><button data-a="shop">Workshop ($${money(S.money)})</button></div><p style="margin-top:12px">Mine ${S.mine}, deepest ${S.deepest} m</p>` : ''}`, { go: () => S.lift ? shop() : go(-1), shop: () => shop() }, 'title'); }
K.onQuit = () => { bag = []; persist(); menu(); };
K.hudClick(a => {
  if (mode !== 'play') return;
  if (a === 'zip') { const v = goHome(.8); K.tone(300, .4, 'sine', .3, 1200); shop(v ? `You zipped home and sold for $${money(v)}.` : 'You zipped home.'); }
  if (a === 'lift') shop(sold(goHome())); if (a === 'shop') shop();
});

// ---- the two action buttons
const act = document.createElement('div'); act.id = 'act'; act.innerHTML = '<button aria-label="Turbo"><svg viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 9-13h-6z" fill="#fff" stroke="#1d0f0a" stroke-width="1.6" stroke-linejoin="round"/></svg></button><button aria-label="Dynamite"><svg viewBox="0 0 24 24"><g stroke="#1d0f0a" stroke-width="1.500" stroke-linejoin="round"><rect x="4" y="9" width="5" height="13" rx="1.500" fill="#e2412f"/><rect x="14" y="9" width="5" height="13" rx="1.500" fill="#e2412f"/><rect x="9" y="8" width="5.500" height="14" rx="1.500" fill="#f2604a"/><path d="M3.500 14h16v3h-16z" fill="#f0dcb4"/><path d="M12 8q0-5 5-5" fill="none"/></g><circle cx="18" cy="3" r="2" fill="#ffc21a"/></svg><b>0</b></button>';
const css = document.createElement('style'); css.textContent = '#act{position:absolute;right:14px;bottom:18px;display:none;gap:14px;z-index:1}.playing #act{display:flex}#act button{position:relative;width:72px;height:72px;padding:13px;border-radius:50%;rotate:none}#act svg{width:100%;height:100%;display:block;pointer-events:none}#act button:first-child{background:linear-gradient(0deg,#e9a21b var(--f,0%),#6b5a4a var(--f,0%))}#act .hot{animation:hot .5s infinite alternate}@keyframes hot{to{scale:1.13;box-shadow:0 0 0 6px #ffe27a88}}#act b{position:absolute;right:-5px;top:-5px;min-width:27px;height:27px;border-radius:14px;background:#1d0f0a;color:#fff;font-size:16px;line-height:27px}@media(max-height:430px){#act button{width:62px;height:62px}}'; document.head.append(css); document.body.append(act);
[useTurbo, useDynamite].forEach((f, i) => act.children[i].addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!K.paused) f(); }));
K.onKey = c => { if (c === 'Space' || c === 'KeyX') useDynamite(); if (/Shift|KeyZ|KeyE/.test(c)) useTurbo(); };
if (S.crew && S.seen) { const v = Math.round(crewPay() * Math.min(1800, (Date.now() - S.seen) / 1000)); if (v > 0) { S.money += v; S.away = v; } }

function update(dt) {
  pay += crewPay() * dt; if (pay >= 1) { S.money += Math.floor(pay); pay %= 1; } if (banner && (banner.t -= dt) <= 0) banner = null;
  K.fxUpdate(dt);
  if (mode === 'play') {
    if (m.t < 1) { m.t = Math.min(1, m.t + dt * stat('legs') * (turboT > 0 ? 2.1 : 1)); m.fx = K.lerp(m.ox, m.x, m.t); m.fy = K.lerp(m.oy, m.y, m.t); }
    if (m.t >= 1) {
      m.dig = 0; const s = K.stick(); let dx = 0, dy = 0; if (s.m > .2) { if (Math.abs(s.x) > Math.abs(s.y)) dx = Math.sign(s.x); else dy = Math.sign(s.y); }
      if (dx || dy) {
        m.dx = dx; m.dy = dy; if (dx) m.face = dx; const nx = m.x + dx, ny = m.y + dy, t = ny < -1 || nx < 0 || nx >= COLS ? WALL : tile(nx, ny);
        if (t === 0) { m.ox = m.x; m.oy = m.y; m.x = nx; m.y = ny; m.t = 0; dig = 0; if (ny >= 0) away = true; }
        else if (t === EGG && S.boss !== S.mine) { dig = 0; if ((digT -= dt) < 0) { digT = 1.2; K.pop(nx * T + 24, ny * T, 'Beat the King Worm first', '#ffe27a', 22); } }
        else if (t !== WALL && (t !== ROCK || turboT > 0)) {
          const k = nx + ',' + ny; if (k !== digKey) { digKey = k; dig = 0; } dig += dt * stat('claws') * (turboT > 0 ? 9 : 1) / (layer(ny).h * 1.5 ** (S.mine - 1) * (t === EGG ? 4 : t > 0 && t < 10 ? 1.25 : 1)); m.dig = 1; if ((digT -= dt) < 0) { digT = .13; K.noise(.05, .12, 1600); K.burst(nx * T + 24 - dx * 20, ny * T + 24 - dy * 20, 2, layer(ny).c, 120, 5); }
          if (dig >= 1) { dig = 0; digKey = ''; broke(nx, ny, t); }
        } else dig = 0;
      } else dig = 0;
    }
    if (mode === 'play') {
      critters(dt); comboT -= dt; if (comboT <= 0) combo = 0; if (turboT > 0) { turboT -= dt; K.burst(m.fx * T + 24, m.fy * T + 24, 1, ['#ffb03a', '#ffe27a'], 120, 8, 0); } goal('depth', m.y); const ly = Math.min(4, Math.floor(m.y / 40)); if (m.y >= 0 && ly !== lastLayer) { if (ly > lastLayer && !(ly === 0 && S.deepest > 3) && !banner) banner = { a: LAYERS[ly].n, b: ['Coal and copper', 'Watch out for beetles', 'Silver, gold and bats', 'Emeralds and ghosts that pass through walls', 'Diamonds, moonstones and the golden egg'][ly], t: 2.6 }; lastLayer = ly; }
      if (m.y >= 0 && turboT <= 0) energy -= dt; if (m.y > S.deepest) S.deepest = m.y;
      atLift = m.x === HOME && m.y > 0 && m.y % 40 === 0 && m.y < DEEP ? m.y / 40 : 0; if (atLift > S.lift) { S.lift = atLift; K.pop(m.x * T + 24, m.y * T - 20, 'Lift unlocked!', '#8affd0', 28); K.chord([0, 5, 9, 12]); K.save(); }
      if (m.y < 0 && away && m.t >= 1) shop(sold(goHome())); else if (energy <= 0) faint();
    }
    const e = K.clamp(energy / stat('energy'), 0, 1), g = S.goals.reduce((a, b) => b.p / b.n > a.p / a.n ? b : a);
    act.children[0].style.setProperty('--f', Math.round((turboT > 0 ? turboT / 5 : turbo) * 100) + '%'); act.children[0].classList.toggle('hot', turbo >= 1 || turboT > 0); if (act.dataset.n !== String(S.dyn)) { act.dataset.n = S.dyn; act.children[1].querySelector('b').textContent = S.dyn; }
    K.hud(`$${money(S.money)}<div class="bar"><i style="width:${Math.round(e * 100)}%;background:${e < .25 ? '#ff4a3a' : '#7ee04a'}"></i></div><div style="font-size:17px">${Math.max(0, m.y)} m deep, bag ${bag.length}/${stat('bag')}</div><div style="font-size:15px">${goalText(g)} (${money(Math.min(g.p, g.n))}/${money(g.n)})</div>${m.y >= 0 ? atLift ? '<button data-a="lift">Take the lift home</button>' : '<button data-a="zip">Zip home (costs 20%)</button>' : S.deepest ? '<button data-a="shop">Workshop</button>' : ''}`);
  }
  const wd = COLS * T, e = 1 - Math.exp(-dt * 8); cam.x = K.lerp(cam.x, m.fx * T + 24, e); cam.y = K.lerp(cam.y, m.fy * T + 24 + (mode === 'menu' && K.h > K.w ? K.h * .12 : 0), e); cam.cx = wd + 40 < K.w ? wd / 2 : K.clamp(cam.x, K.w / 2 - 20, wd - K.w / 2 + 20); if (mode === 'menu' && K.w > K.h * 1.2) cam.cx = HOME * T + 60 + K.w * .24;
}
function drawTile(c, x, y, t) {
  const X = x * T, Y = y * T, l = layer(y); if (t === WALL && mode === 'menu') t = -1; if (t === WALL) { c.fillStyle = '#1c100c'; c.fillRect(X, Y, T + 1, T + 1); return; }
  c.fillStyle = l.c; c.fillRect(X, Y, T + 1, T + 1); const a = hash(x, y, 8), b = hash(x, y, 9); c.strokeStyle = l.d; c.lineCap = 'round';
  // loose brush marks, different in every square
  c.lineWidth = 5; c.beginPath(); if (a < .55) K.wline(X + a * 30, Y + 10 + b * 20, X + 18 + a * 44, Y + 7 + b * 24, a * 99); if (b < .5) K.wline(X + 22 + b * 20, Y + 34 + a * 8, X + 40 + b * 14, Y + 37 + a * 6, b * 99); c.stroke(); if (a > .7) { c.lineWidth = 2.5; c.strokeStyle = '#00000050'; c.beginPath(); c.arc(X + b * 34 + 6, Y + a * 30, 3 + b * 4, .4, 5.2); c.stroke(); }
  const o = t > 0 && ORES[t]; if (o) for (let i = 0; i < 4; i++) { const px = X + 13 + (i % 2) * 20 + a * 4, py = Y + 14 + (i >> 1) * 19 + (i % 2) * 3, r = 8 + (i * a * 5) % 3; c.beginPath(); c.moveTo(px, py - r); c.lineTo(px + r, py - 1); c.lineTo(px + r * .5, py + r); c.lineTo(px - r * .5, py + r); c.lineTo(px - r, py - 1); c.closePath(); c.fillStyle = o.c; c.fill(); c.strokeStyle = '#1d0f0a'; c.lineWidth = 2.4; c.lineJoin = 'round'; c.stroke(); c.fillStyle = o.e; c.fillRect(px - 3, py - r * .6, 4, 4); }
  if (t === ROCK) { K.box(X + 2, Y + 3, 44, 42, 15, '#2d2f38'); K.box(X + 5, Y + 4, 36, 32, 13, '#565b69'); K.oval(X + 17, Y + 14, 9, 5, '#8b91a1', -.4); }
  if (t === BOMB) { K.circle(X + 24, Y + 27, 16, '#1d1d26'); K.circle(X + 18, Y + 21, 4, '#7a7a8c'); c.strokeStyle = '#e8c79a'; c.lineWidth = 3; c.beginPath(); c.moveTo(X + 30, Y + 13); c.quadraticCurveTo(X + 36, Y + 4, X + 40, Y + 9); c.stroke(); K.circle(X + 40, Y + 9, 3 + Math.sin(K.t * 15), '#ff7a2a'); }
  if (t === CHEST) { K.box(X + 6, Y + 12, 36, 28, 5, '#7a3e12'); K.box(X + 6, Y + 12, 36, 12, 5, '#a85b1d'); c.fillStyle = '#ffc21a'; c.fillRect(X + 6, Y + 22, 36, 4); K.box(X + 19, Y + 19, 10, 11, 2, '#ffe27a'); }
  if (t === SNACK) { K.box(X + 18, Y + 22, 12, 17, 5, '#fff0d6'); K.oval(X + 24, Y + 21, 17, 11, '#e8413a'); K.circle(X + 18, Y + 18, 3, '#fff'); K.circle(X + 29, Y + 21, 3.5, '#fff'); }
  if (t === RELIC) { K.plain(() => K.circle(X + 24, Y + 24, 21 + Math.sin(K.t * 4) * 3, '#8affd055')); drawRelic(c, relicAt(x, y), X + 24, Y + 24, .95); }
  if (t === EGG) { K.circle(X + 24, Y + 24, 30 + Math.sin(K.t * 4) * 4, '#ffe27a55'); K.oval(X + 24, Y + 25, 16, 20, '#ffb400'); K.oval(X + 19, Y + 17, 5, 7, '#fff3b8', .4); }
}
function drawRelic(c, i, x, y, z) {
  c.save(); c.translate(x, y); c.scale(z, z); c.lineJoin = c.lineCap = 'round'; const ink = '#1d0f0a', path = (d, f, w = 2.6) => { const p = new Path2D(d); if (f) { c.fillStyle = f; c.fill(p); } c.strokeStyle = ink; c.lineWidth = w; c.stroke(p); };
  if (i === 0) { path('M-8-16h13v17l11 5v9h-26z', '#8a5a34'); path('M-10 11h26', null, 4); } if (i === 1) { c.rotate(-.7); path('M-12-4a6 6 0 1 0-6 4a6 6 0 1 0 6 4h24a6 6 0 1 0 6-4a6 6 0 1 0-6-4z', '#f3ead0'); }
  if (i === 2) { c.strokeStyle = ink; c.lineWidth = 9; c.beginPath(); c.arc(0, 5, 10, 0, 7); c.stroke(); c.strokeStyle = '#ffd23c'; c.lineWidth = 5; c.stroke(); path('M-7-9l7-8 7 8-7 6z', '#7df0ff'); } if (i === 3) { path('M12-3c10-4 10 12 0 9', null, 4); path('M-10-2l-10-6 3 12 9 6', '#6fa8c9'); K.oval(1, 4, 13, 12, '#6fa8c9'); K.oval(1, -8, 7, 3, '#4d86a8'); K.circle(1, -12, 3, '#ffd23c'); }
  if (i === 4) { K.circle(0, 0, 16, '#e0a21a'); K.circle(0, 0, 11, '#ffd23c'); path('M-4-3v0M4-3v0M-4 5q4 3 8 0', null, 4); } if (i === 5) { path('M0 14C-22 8-18-14 0-15 18-14 22 8 0 14z', '#ffb0a0'); path('M0 13V-13M-3 12-10-9M3 12 10-9', null, 2); }
  if (i === 6) path('M-14 12l-4-20 9 8 9-14 9 14 9-8-4 20z', '#ffd23c'); if (i === 7) { path('M-16 12h12v-9l9-9', null, 9); c.strokeStyle = '#aab4c4'; c.lineWidth = 5; c.stroke(new Path2D('M-16 12h12v-9l9-9')); path('M5-6l1-9M5-6l10 0M6-15l5-2M15-6l3-5', null, 4); }
  if (i === 8) { path('M-18 2q8 10 18 10t14-8l6-6-10 2-20-2z', '#e0a21a'); path('M-6 12h12l3 4h-18z', '#b97a12'); path('M16-6q6-6 1-11', null, 2.5); } if (i === 9) { path('M-13-15h26v18l-13 13-13-13z', '#9aa58f'); K.circle(-6, -5, 4, '#1d0f0a'); K.circle(6, -5, 4, '#1d0f0a'); path('M-5 5h10', null, 4); }
  if (i === 10) { K.circle(0, 0, 15, '#7a6aa8'); K.circle(-5, -4, 4, '#584a86'); K.circle(6, 3, 5, '#584a86'); path('M-20 8Q0 18 20-8', null, 3); } if (i === 11) path('M-9-15h18q0 18-9 32-9-14-9-32z', '#fff3d6'); c.restore();
}
function drawFoe(c, f) {
  const o = FOES[f.k], X = f.fx * T + 24, Y = f.fy * T + 24, w = Math.sin(f.age * 9), C = f.gold ? '#ffd23c' : f.king ? '#d0486e' : o.c, z = f.king ? 2.3 : 1; c.save(); c.translate(X, Y); if (f.safe > 0 && Math.sin(K.t * 40) > 0) c.globalAlpha = .5; c.scale(f.face * z, z);
  if (f.king || f.k === 0) { for (let i = 4; i >= 0; i--) K.circle(-i * 9 + 8, Math.sin(f.age * 7 - i) * 4 + 3, 11 - i, i % 2 ? '#b85a70' : C); if (f.king) { c.fillStyle = '#ffd23c'; c.strokeStyle = '#1d0f0a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -7); c.lineTo(-2, -18); c.lineTo(4, -13); c.lineTo(8, -20); c.lineTo(12, -13); c.lineTo(18, -18); c.lineTo(16, -7); c.closePath(); c.fill(); c.stroke(); } }
  else if (f.k === 1) { c.strokeStyle = '#1d0f0a'; c.lineWidth = 3; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(i * 8, 6); c.lineTo(i * 10 + w * 3, 17); c.stroke(); } K.oval(-3, 0, 17, 13, C); K.circle(12, 3, 8, '#2f4a2c'); }
  else if (f.k === 2) { for (const s of [-1, 1]) { c.fillStyle = C; c.strokeStyle = '#1d0f0a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(s * 6, -2); c.lineTo(s * 17, -13 * w - 5); c.lineTo(s * 24, 2 - 6 * w); c.lineTo(s * 12, 8); c.closePath(); c.fill(); c.stroke(); } K.circle(0, 1, 11, C); }
  else if (f.k === 3) { c.globalAlpha *= .85; c.fillStyle = C; c.strokeStyle = '#3984ab'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, -3, 14, Math.PI, 0); for (let i = 0; i <= 6; i++) c.lineTo(14 - i * 4.7, 13 + (i % 2 ? -5 : 2) + w); c.closePath(); c.fill(); c.stroke(); }
  else { K.oval(0, 4, 18 + w * 2, 14 - w * 2, C); K.oval(-4, -2, 7, 4, '#ffd98a'); }
  const ex = f.k === 0 || f.king ? 11 : f.k === 1 ? 14 : 2; if (f.stun > 0) { c.strokeStyle = '#1d0f0a'; c.lineWidth = 2.5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(ex + s * 5 - 3, -4); c.lineTo(ex + s * 5 + 3, 2); c.moveTo(ex + s * 5 + 3, -4); c.lineTo(ex + s * 5 - 3, 2); c.stroke(); } for (let i = 0; i < 3; i++) { const a = K.t * 5 + i * 2.1; K.circle(Math.cos(a) * 15, -20 + Math.sin(a) * 4, 3.6, '#ffe27a'); } } else for (const s of [-1, 1]) { K.circle(ex + s * 5, -1, 4.6, '#fff'); K.circle(ex + s * 5 + 1.3, -1, 2.2, '#1d0f0a'); }
  c.restore();
}
function drawMuseum(c) {
  c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, K.w, K.h); c.strokeStyle = '#643a1f'; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 14; i++) K.wline(0, i * 62, K.w, i * 62 + 4, i); c.stroke(); const wide = K.w > K.h * 1.2, X0 = 0, W0 = wide ? K.w : K.w, cols = wide ? 12 : 4, rows = 12 / cols, cw = W0 / cols, h0 = 92, both = wide ? [K.h * .18] : [66, 66 + h0 * 1.25, K.h - 190];
  for (let i = 0; i < 12; i++) { const x = X0 + (i % cols + .5) * cw, y = both[Math.floor(i / cols)] + 30, own = S.relics.includes(i); if (i % cols === 0) K.box(8, y + 32, K.w - 16, 13, 4, '#a56a3a'); if (own) { K.plain(() => K.circle(x, y + 4, 34, '#ffe27a2e')); drawRelic(c, i, x, y + 6 + Math.sin(K.t * 2 + i) * 2, wide ? Math.min(1.5, cw / 46) : 1.55); K.label(RELICS[i], x, y + 60, Math.min(14, cw / 7.4), '#fff', '#1d0f0a'); } else K.label('?', x, y + 6, 36, '#a57a55', '#4a2a16'); }
}
function drawMole(c) {
  const on = m.fy < -.5; c.save(); c.translate(m.fx * T + 24, m.fy * T + 24 + (on ? 5 : 0)); let a = 0; if (m.dy > 0 && (!on || m.dig)) a = Math.PI / 2; if (m.dy < 0 && !on) a = -Math.PI / 2; c.scale(m.face, 1); c.rotate(a);
  const w = Math.sin(K.t * (m.dig ? 30 : 12)) * (m.dig || m.t < 1 ? 1 : .1); if (inv > 0 && Math.sin(K.t * 40) > 0) c.globalAlpha = .45;
  if (turboT > 0) K.plain(() => { K.circle(0, 0, 32 + Math.sin(K.t * 30) * 4, '#ffb03a66'); K.circle(0, 0, 24, '#ffe27a66'); });
  K.oval(-6, 0, 21, 18, '#3a2418'); K.oval(4, 0, 18, 16, '#6b4632'); K.oval(-23, 3 + w, 6, 3, '#ffb0a0'); K.oval(4, 7, 12, 7, '#8d6249'); K.oval(21, 2, 6, 5, '#ff8f8f'); K.circle(23, 0, 2, '#ffd6d6');
  for (const s of [-1, 1]) { const px = 12 + w * 5 * s, py = 12 * s; K.oval(px, py, 8, 6, '#ffb0a0'); c.fillStyle = '#fff'; for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(px + 5, py + i * 4 - 2); c.lineTo(px + 14, py + i * 4); c.lineTo(px + 5, py + i * 4 + 2); c.fill(); } }
  K.circle(11, -4, 3.5, '#140a06'); K.circle(12, -5, 1.2, '#fff'); c.beginPath(); c.arc(0, -7, 14, Math.PI, 0); c.fillStyle = '#ffb000'; c.fill(); K.box(-16, -9, 34, 5, 2, '#d98f00'); K.circle(11, -13, 5, '#fffbd0'); c.restore();
}
function draw(c) {
  if (mode === 'museum') return drawMuseum(c);
  const [sx, sy] = K.shakeXY(); c.fillStyle = '#140b08'; c.fillRect(0, 0, K.w, K.h); c.save(); const ox = K.w / 2 - cam.cx + sx, oy = K.h / 2 - cam.y + sy; c.translate(ox, oy);
  const x0 = Math.floor(-ox / T), x1 = Math.ceil((K.w - ox) / T), y0 = Math.floor(-oy / T), y1 = Math.ceil((K.h - oy) / T);
  if (y0 < 0) {
    c.fillStyle = '#d9905a'; c.fillRect(-ox, -oy, K.w, oy); K.plain(() => { K.circle(COLS * T * .3, -190, 56, '#f3d9a0'); for (let i = 0; i < 5; i++) K.oval(i * 230 - 40, -250 - (i * 71) % 110, 70, 9, '#e6b07c'); }); c.fillStyle = '#b9643c'; c.beginPath(); c.moveTo(-ox, 0); for (let x = -ox; x < K.w - ox + 60; x += 30) c.lineTo(x, -70 - 40 * Math.sin(x * .008) - 14 * Math.sin(x * .03)); c.lineTo(K.w - ox + 60, 0); c.fill();
    // the workshop
    const hx = (HOME + 1.2) * T; K.box(hx, -104, 150, 106, [10, 10, 0, 0], '#8c2f2a'); c.fillStyle = '#ffe9c4'; c.beginPath(); c.moveTo(hx - 16, -98); c.lineTo(hx + 75, -164); c.lineTo(hx + 166, -98); c.closePath(); c.fill(); c.strokeStyle = '#1d0f0a'; c.lineWidth = 4; c.stroke(); K.box(hx + 18, -62, 40, 64, [20, 20, 0, 0], '#3a1d10'); K.box(hx + 80, -72, 48, 36, 6, '#ffd45a'); c.fillStyle = '#8c2f2a'; c.fillRect(hx + 102, -72, 4, 36); K.box(hx + 36, -132, 78, 26, 6, '#3a1d10'); K.label('SHOP', hx + 75, -118, 19, '#ffd45a');
    c.fillStyle = '#6b7f33'; c.fillRect(-ox, -6, K.w, 9); c.strokeStyle = '#6b7f33'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); for (let i = Math.floor(-ox / 13); i * 13 < K.w - ox; i++) { c.moveTo(i * 13, -3); c.lineTo(i * 13 + 6 * Math.sin(i * 2.3), -11 - 7 * Math.abs(Math.sin(i * 1.7))); } c.stroke();
  }
  for (let y = Math.max(0, y0); y < y1; y++) for (let x = x0; x < x1; x++) { const t = tile(x, y); if (t) drawTile(c, x, y, t); else { c.fillStyle = '#24130d'; c.fillRect(x * T, y * T, T + 1, T + 1); } }
  // ink along the edge of every tunnel
  c.strokeStyle = '#1d0f0a'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); for (let y = Math.max(0, y0); y < y1; y++) for (let x = Math.max(0, x0); x < Math.min(COLS, x1); x++) if (!tile(x, y)) { const X = x * T, Y = y * T, h = x * 7 + y * 13; if (tile(x - 1, y)) K.wline(X, Y, X, Y + T, h); if (tile(x + 1, y)) K.wline(X + T, Y, X + T, Y + T, h + 3); if (tile(x, y + 1)) K.wline(X, Y + T, X + T, Y + T, h + 5); if (y && tile(x, y - 1)) K.wline(X, Y, X + T, Y, h + 7); } c.stroke();
  for (let y = 40; y < DEEP; y += 40) if (y >= y0 && y < y1) { const col = S.lift * 40 >= y ? '#8affd0' : '#5e7a74'; K.box(HOME * T + 3, y * T + 2, 42, 44, 6, '#1e3f3a'); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); K.label('LIFT', HOME * T + 24, y * T + 14, 13, col); }
  if (dig > 0 && m.dig) { const X = (m.x + m.dx) * T + 24, Y = (m.y + m.dy) * T + 24; c.strokeStyle = '#1a0c06'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3, r = 24 * Math.min(1, dig * 1.2); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a + .3) * r * .5, Y + Math.sin(a + .3) * r * .5); c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); c.stroke(); } }
  for (const q of rocks) { const X = q.x * T + (q.wait > 0 ? Math.sin(K.t * 60) * 2.5 : 0), Y = q.fy * T; if (q.wait > 0) { c.fillStyle = layer(q.y).c; c.fillRect(q.x * T, q.y * T, T, T); } K.box(X + 2, Y + 3, 44, 42, 15, '#2d2f38'); K.box(X + 5, Y + 4, 36, 32, 13, '#565b69'); K.oval(X + 17, Y + 14, 9, 5, '#8b91a1', -.4); if (q.wait > 0) K.label('!', X + 24, Y + 58, 34, '#ffe27a', '#1d0f0a'); }
  for (const f of foes) drawFoe(c, f);
  for (const b of bombs) { const X = b.x * T + 24, Y = b.y * T + 26, z = 1 + (Math.sin(K.t * (b.t < .5 ? 40 : 20)) > 0 ? .12 : 0); c.save(); c.translate(X, Y); c.scale(z, z); for (const q of [-9, 9, 0]) K.box(q - 5, -11, 10, 24, 3, '#e2412f'); K.box(-15, -2, 30, 6, 1, '#f0dcb4'); K.circle(6, -18, 5, '#ffe27a'); c.restore(); }
  // the workshop crew hard at work
  if (y0 < 0) for (let i = 0; i < Math.min(8, S.crew); i++) { const X = (HOME - 1.6 - i * .92) * T + 24, b = Math.abs(Math.sin(K.t * 5 + i)) * 5; c.save(); c.translate(X, -13 - b); c.scale(.62, .62); K.oval(0, 6, 17, 18, '#6b4632'); K.oval(0, 11, 11, 11, '#8d6249'); K.oval(0, 1, 6, 4, '#ff8f8f'); K.circle(-6, -5, 3, '#140a06'); K.circle(6, -5, 3, '#140a06'); c.beginPath(); c.arc(0, -8, 14, Math.PI, 0); c.fillStyle = ['#ffb000', '#e2412f', '#5a8ad0', '#6aa84a'][i % 4]; c.fill(); c.restore(); }
  // darkness closes in under ground
  const dk = K.clamp((m.fy + 1) / 4, 0, 1); if (dk > 0) { const X = m.fx * T + 24, Y = m.fy * T + 24, r = stat('lamp') * T, g = c.createRadialGradient(X, Y, r * .55, X, Y, r * 1.55); g.addColorStop(0, 'rgba(12,5,3,0)'); g.addColorStop(1, `rgba(12,5,3,${.93 * dk})`); c.fillStyle = g; const top = Math.max(-oy, 0); c.fillRect(-ox - 20, top, K.w + 40, Math.max(0, K.h - oy - top + 20)); }
  // eyes and treasure glint in the dark
  for (const f of foes) if (Math.hypot(f.fx - m.fx, f.fy - m.fy) > stat('lamp')) K.plain(() => { for (const s of [-1, 1]) K.circle(f.fx * T + 24 + s * 6, f.fy * T + 22, f.king ? 7 : 4, f.gold ? '#ffe27a' : '#ff6a4a'); });
  for (let y = Math.max(10, m.y - 9); y <= m.y + 9; y++) for (let x = 0; x < COLS; x++) if (relicAt(x, y) >= 0 && tile(x, y) === RELIC) { const q = .5 + .5 * Math.sin(K.t * 5); c.save(); c.translate(x * T + 24, y * T + 24); c.rotate(K.t); c.strokeStyle = '#8affd0'; c.globalAlpha = .4 + q * .6; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.moveTo(9, 0); c.lineTo(17 + q * 8, 0); } c.stroke(); c.restore(); }
  drawMole(c); if (combo > 1 && comboT > 0) K.label('x' + combo, m.fx * T + 24, m.fy * T - 26, 20 + Math.min(22, combo * 2), combo > 7 ? '#ff8a5a' : '#ffe27a', '#1d0f0a'); K.fxDraw(); c.restore();
  if (mode === 'play' && banner) { const z = Math.min(1, banner.t * 3); c.globalAlpha = z; K.label(banner.a, K.w / 2, K.h * .3, Math.min(40, K.w / (banner.a.length * .56)), '#ffe27a', '#1d0f0a'); K.label(banner.b, K.w / 2, K.h * .3 + 36, Math.min(20, K.w / (banner.b.length * .58)), '#fff', '#1d0f0a'); c.globalAlpha = 1; }
  if (mode === 'play') { K.drawStick(); if (energy < stat('energy') * .25 && m.y >= 0) { c.globalAlpha = .25 + .2 * Math.sin(K.t * 8); c.strokeStyle = '#ff3a2a'; c.lineWidth = 18; c.strokeRect(0, 0, K.w, K.h); c.globalAlpha = 1; } if (!S.deepest) K.label('Drag down to dig', K.w / 2, K.h * .72, 28, '#fff', '#3a1d10'); }
}
menu(); K.run(update, draw);
