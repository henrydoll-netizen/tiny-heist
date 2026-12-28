'use strict';
// Duck Off: tap ducks in an order that lets every one swim away.
K.view(460, 600); K.style({ ink: '#17343c', lw: 3, wob: 1.5, tex: 'grain' });
const S = K.data; S.level ||= 1; S.coins ||= 0; S.own ||= [0]; S.skin ||= 0; S.stars ||= {}; S.up ||= { heart: 0, hint: 0, coin: 0 }; S.bread ??= 2;
const UPS = { heart: ['Extra heart', 'One more bump allowed in every pond', 1, [220]], hint: ['Wise old duck', 'One more hint in every pond', 3, [50, 110, 200]], coin: ['Lucky feathers', 'Earn 25% more coins', 4, [60, 120, 200, 320]] };
const HATS = [{ n: 'Classic', c: '#f2c632', d: '#cc9222', cost: 0 }, { n: 'Party', c: '#f2c632', d: '#cc9222', cost: 40, h: 'party' }, { n: 'Pinky', c: '#ff9ac2', d: '#e0608f', cost: 80 }, { n: 'Captain', c: '#f2c632', d: '#cc9222', cost: 130, h: 'cap' }, { n: 'Minty', c: '#8df0c4', d: '#3fbf8a', cost: 190, h: 'bow' }, { n: 'Royal', c: '#c8a2ff', d: '#8d5fd6', cost: 260, h: 'crown' }, { n: 'Ninja', c: '#4a5568', d: '#2c3444', cost: 350, h: 'ninja' }, { n: 'Goldie', c: '#ffb300', d: '#c77700', cost: 500, h: 'crown' }, { n: 'Champion', c: '#fff4c2', d: '#e0a21a', cost: 1e9, h: 'crown', won: true }];
K.song = { bpm: 104, bass: [-24, null, -17, null, -20, null, -17, null, -19, null, -12, null, -17, null, -12, null], lead: [4, null, null, 7, null, null, 4, null, 2, null, null, 7, null, 4, null, null] };
const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const LAST = 100;
// Eight places to visit. Each brings its own colours, scenery and one new twist.
const WORLDS = [
  { from: 1, n: 'Morning pond', w: '#3f9fa8', a: '#4aabb2', b: '#37929c', l: '#a9d6d2', k: 'lily' },
  { from: 15, n: 'Fast river', w: '#4c93b8', a: '#5ba2c4', b: '#4185aa', l: '#c5e2ee', k: 'reed' },
  { from: 26, n: 'Hippo swamp', w: '#6d8f52', a: '#7a9c5c', b: '#5f8148', l: '#c0cf94', k: 'fern' },
  { from: 38, n: 'Castle moat', w: '#64789a', a: '#7085a6', b: '#586b8c', l: '#b4c1d6', k: 'stone' },
  { from: 50, n: 'Coral sea', w: '#2f7fa6', a: '#3a8db3', b: '#287195', l: '#94d0dc', k: 'coral' },
  { from: 62, n: 'Autumn lake', w: '#b07a48', a: '#bd8853', b: '#a06d3e', l: '#ecca94', k: 'leaf' },
  { from: 75, n: 'Night pond', w: '#3b4676', a: '#465285', b: '#323c68', l: '#8f9bd0', k: 'fly' },
  { from: 88, n: 'Frozen north', w: '#86b3c4', a: '#94c0cf', b: '#78a6b8', l: '#eefaff', k: 'floe' }];
const NEW = {
  4: ['Rocks', 'Ducks can’t swim through them. Look for another way.'], 8: ['Frozen ducks', 'The number shows how many ducks must leave before the ice melts.'],
  15: ['Currents', 'A duck that swims onto the arrows turns and goes with the flow.'], 26: ['Sleepy hippos', 'They block the way until enough ducks have left. Then they dive.'],
  38: ['Locked gates', 'Free the duck carrying the matching key to open the gate.'], 50: ['Whirlpools', 'Swim into one and pop out of its twin, still going the same way.'],
  62: ['Ducklings', 'A duckling only leaves after the mother with the same colour bow.'], 75: ['Hiding ducks', 'You can’t see which way they face until a neighbour leaves.'], 88: ['Everything at once', 'Every twist can show up now. Good luck!'] };
const TINT = ['#ff5a7a', '#5a7bff', '#b05ae0', '#ff9a2a'];
const world = n => WORLDS.filter(w => n >= w.from).pop();
let maxHearts = 3, mode = 'menu', L, ducks = [], out = [], hearts, combo = 0, comboT = 0, hint = null, hints = 3, wins = 0, cur = null, extra = false, layout = {}, ripples = [], V = WORLDS[0], feeding = false, best = 0;

const SHAPES = [null, (x, y) => x * x + y * y < 1.12, (x, y) => Math.abs(x) + Math.abs(y) < 1.25, (x, y) => !(Math.abs(x) < .3 && Math.abs(y) < .3), (x, y) => Math.abs(x) < .45 || Math.abs(y) < .45];

// Which twists a level uses, and how much of each.
function twists(n, r) {
  const intro = [[15, 'cur'], [26, 'hippo'], [38, 'gate'], [50, 'por'], [62, 'fam'], [75, 'hide']], open = intro.filter(q => n >= q[0]), t = { rock: n < 4 ? 0 : Math.min(7, 1 + Math.floor(n / 6)), ice: n < 8 ? 0 : Math.min(.24, .1 + n * .002) };
  const now = open[open.length - 1], use = new Set(); if (now && (n - now[0] < 7 || n % 3 === 0)) use.add(now[1]);
  const want = n >= 97 ? 6 : n >= 88 ? 4 : Math.min(open.length, 1 + Math.floor(n / 24)); const bag = open.map(q => q[1]).sort(() => r() - .5); while (use.size < Math.min(want, open.length)) use.add(bag.pop());
  const s = n / 100; if (use.has('cur')) t.cur = 3 + Math.round(s * 5); if (use.has('hippo')) t.hippo = 1 + Math.round(s * 2.4); if (use.has('gate')) t.gate = 1 + Math.round(s * 2); if (use.has('por')) t.por = 1 + Math.round(s); if (use.has('fam')) t.fam = 2 + Math.round(s * 2); if (use.has('hide')) t.hide = .16 + s * .16;
  return t;
}
// Follows a duck's way out over currents and whirlpools. blocked(k) says what stops it.
function route(l, x, y, d, blocked) {
  const path = []; for (let i = 0; i < 140; i++) {
    x += D[d][0]; y += D[d][1]; if (x < 0 || y < 0 || x >= l.c || y >= l.h) return { path, hit: -1, d }; let k = y * l.c + x; if (blocked(k)) return { path, hit: k, d }; path.push([x, y, 0]);
    if (l.por[k]) { k = l.por[k] - 1; x = k % l.c; y = Math.floor(k / l.c); if (blocked(k)) return { path, hit: k, d }; path.push([x, y, 1]); } if (l.cur[k]) d = l.cur[k] - 1;
  } return { path, hit: -2, d };
}
// Ducks are placed one at a time, each with a clear way out past the ducks already there. Taking them away in the
// opposite order always works, and a duck leaving never blocks another, so no level can get stuck.
function buildLevel(n, v) {
  const r = K.seeded(n * 31 + v * 977 + 900), c = n < 3 ? 3 + n % 2 : Math.min(4 + Math.floor(n / 2), n > 40 ? 10 : 9), h = n < 3 ? 4 : Math.min(4 + Math.floor((n + 1) / 2), n > 80 ? 12 : n > 60 ? 11 : 10), S2 = c * h, t = twists(n, r), shape = n > 5 && n % 4 === 2 && n < 97 ? SHAPES[1 + Math.floor(r() * 4)] : null;
  const l = { n, c, h, mask: new Uint8Array(S2), rock: new Uint8Array(S2), cur: new Uint8Array(S2), por: new Int16Array(S2), hippos: [], gates: [], list: [] }, busy = new Uint8Array(S2), late = new Uint8Array(S2); let area = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < c; x++) if (!shape || shape((x - (c - 1) / 2) / (c / 2), (y - (h - 1) / 2) / (h / 2))) { l.mask[y * c + x] = 1; area++; }
  const spot = inner => { for (let i = 0; i < 80; i++) { const x = Math.floor(r() * c), y = Math.floor(r() * h), k = y * c + x; if (l.mask[k] && !busy[k] && (!inner || x > 0 && y > 0 && x < c - 1 && y < h - 1)) { busy[k] = 1; area--; return k; } } return -1; };
  for (let i = 0; i < t.rock; i++) { const k = spot(); if (k >= 0) l.rock[k] = 1; }
  for (let i = 0; i < (t.cur || 0); i++) { const k = spot(true); if (k >= 0) l.cur[k] = 1 + Math.floor(r() * 4); }
  for (let i = 0; i < (t.por || 0); i++) { const a = spot(true), b = spot(true); if (a >= 0 && b >= 0) { l.por[a] = b + 1; l.por[b] = a + 1; } }
  for (let i = 0; i < (t.hippo || 0); i++) { const k = spot(true); if (k >= 0) { l.hippos.push({ k, need: 1e9 }); late[k] = 1; } }
  for (let i = 0; i < (t.gate || 0); i++) { const k = spot(true); if (k >= 0) { l.gates.push({ k, first: -1, tint: TINT[i % 4] }); late[k] = 1; } }
  let used = 0; const want = area * Math.min(.98, .82 + n * .02), own = new Uint8Array(S2);
  while (used < want) {
    const early = used < want * .42, g = n >= 3 && r() < Math.min(.44, .2 + n * .018) ? (n >= 12 && r() < .22 ? 4 : n >= 6 && r() < .45 ? 3 : 2) : 1; let best = null, bs = 1e9;
    for (const len of g > 1 ? [g, 2, 1] : [1]) {
      for (let y = 0; y < h; y++) for (let x = 0; x < c; x++) { if (busy[y * c + x] || !l.mask[y * c + x]) continue; for (let d = 0; d < 4; d++) {
        const cells = []; let good = true; for (let i = 0; i < len && good; i++) { const X = x - D[d][0] * i, Y = y - D[d][1] * i, k = Y * c + X; if (X < 0 || Y < 0 || X >= c || Y >= h || busy[k] || !l.mask[k]) good = false; cells.push([X, Y]); } if (!good) continue;
        for (const q of cells) own[q[1] * c + q[0]] = 1; const o = route(l, x, y, d, k => own[k] || l.rock[k] || (busy[k] === 2) || (late[k] && !early)); for (const q of cells) own[q[1] * c + q[0]] = 0; if (o.hit !== -1) continue;
        let path = 0, bonus = 0; for (const q of o.path) { const k = q[1] * c + q[0]; if (l.mask[k]) path++; if (l.cur[k] || l.por[k]) bonus += .9; if (late[k]) bonus += 3; }
        const q = Math.hypot(x - (c - 1) / 2, y - (h - 1) / 2) * 1.1 - Math.min(path, 14) * .42 - Math.min(bonus, 4) + r() * 2.4; if (q < bs) { bs = q; best = { cells, d, path: o.path }; }
      } } if (best) break;
    }
    if (!best) break; best.cells.forEach(q => busy[q[1] * c + q[0]] = 2); used += best.cells.length; l.list.push(best);
  }
  const N = l.N = l.list.length, wait = i => N - 1 - i;
  l.list.forEach((q, i) => { q.i = i; q.t = r() * 6; q.ice = t.ice && wait(i) > 2 && r() < t.ice ? Math.min(wait(i), 3 + Math.floor(r() * N * .6)) : 0; for (const w of q.path) { const k = w[1] * c + w[0]; for (const o of l.hippos) if (o.k === k) o.need = Math.min(o.need, wait(i)); for (const o of l.gates) if (o.k === k) o.first = Math.max(o.first, i); } });
  l.hippos = l.hippos.filter(o => o.need < 1e9 && o.need > 2); l.gates = l.gates.filter(o => { if (o.first < 0) return false; const a = l.list.slice(o.first + 1).filter(q => q.cells.length === 1 && !q.key); if (!a.length) return false; o.key = a[Math.floor(r() * Math.min(5, a.length))]; o.key.key = o.tint; return true; });
  for (let i = 0; i < (t.fam || 0); i++) { const kids = l.list.filter(q => q.cells.length === 1 && !q.key && !q.ice && !q.bow && q.i < N * .6), kid = kids[Math.floor(r() * kids.length)]; if (!kid) break; const ms = l.list.filter(q => q.i > kid.i + 2 && !q.key && !q.bow && q.cells.length === 1), m = ms[Math.floor(r() * Math.min(ms.length, 12))]; if (!m) break; kid.bow = m.bow = TINT[i % 4]; kid.mama = m; }
  if (t.hide) for (const q of l.list) if (q.cells.length === 1 && !q.ice && !q.key && !q.bow && r() < t.hide) q.hide = true;
  return l;
}
function turnLevel(l) { // on wide screens the pond lies on its side
  const T = k => (k % l.c) * l.h + Math.floor(k / l.c), F = [1, 0, 3, 2], o = { ...l, c: l.h, h: l.c }; for (const f of ['mask', 'rock', 'cur', 'por']) { o[f] = new l[f].constructor(l[f].length); l[f].forEach((v, k) => o[f][T(k)] = v && f === 'cur' ? F[v - 1] + 1 : v && f === 'por' ? T(v - 1) + 1 : v); }
  l.hippos.forEach(q => q.k = T(q.k)); l.gates.forEach(q => q.k = T(q.k)); l.list.forEach(q => { q.d = F[q.d]; q.cells = q.cells.map(a => [a[1], a[0]]); }); return o;
}
function ready(l) { l.gone = 0; l.grid = new Int16Array(l.c * l.h); l.list.forEach((d, i) => { d.left = false; for (const q of d.cells) l.grid[q[1] * l.c + q[0]] = i + 1; }); return l; }
const stops = (l, k, me) => l.rock[k] || l.grid[k] && l.grid[k] !== me || l.hippos.some(o => o.k === k && o.need > l.gone) || l.gates.some(o => o.k === k && !o.key.left);
const way = (l, d) => route(l, d.cells[0][0], d.cells[0][1], d.d, k => stops(l, k, d.i + 1));
const awake = (l, d) => l.gone >= d.ice && !(d.mama && !d.mama.left);
const canGo = (l, d) => awake(l, d) && way(l, d).hit === -1;
function remove(l, d) { d.left = true; l.gone++; for (const q of d.cells) l.grid[q[1] * l.c + q[0]] = 0; }
// Several ponds are built for each level and the most tangled one is kept.
function tangle(l) { ready(l); let left = [...l.list], sum = 0, m = 0; while (left.length) { const f = left.filter(d => canGo(l, d)); if (!f.length) return 1e9; if (left.length > 5) { sum += f.length; m++; } const g = f[(l.n * 7) % f.length]; remove(l, g); left = left.filter(d => d !== g); } return sum / Math.max(1, m) - l.N * .05 - (l.hippos.length + l.gates.length) * .5; }
function makeLevel(n) { let best = null, bs = 1e9; for (let i = 0; i < (n < 3 ? 1 : 3 + n * .36); i++) { const l = buildLevel(n, i), q = tangle(l); if (q < bs) { bs = q; best = l; } } return best; }

function place() {
  const wide = K.w > K.h * 1.15, side0 = mode === 'menu' && wide, top = mode === 'menu' ? 20 : wide ? 24 : 96, bot = side0 ? 20 : mode === 'menu' ? K.h * .5 : wide ? 24 : 40, side = side0 ? K.w * .27 : wide ? 170 : 14; const u = Math.min((K.w - side * 2) / L.c, (K.h - top - bot) / L.h, 92);
  layout = { u, x: (K.w - u * L.c) / 2 - (side0 ? K.w * .24 : 0), y: top + (K.h - top - bot - u * L.h) / 2 };
}
K.onResize = () => { if (L) place(); };
const at = (x, y) => x < 0 || y < 0 || x >= L.c || y >= L.h ? null : L.list[L.grid[y * L.c + x] - 1];
const mid = (x, y) => [layout.x + (x + .5) * layout.u, layout.y + (y + .5) * layout.u];
const centre = d => mid(...d.cells[0]);
const quack = p => { K.tone(420 * p, .09, 'sawtooth', .13, 300 * p); K.tone(520 * p, .1, 'square', .05, 340 * p, .06); };
const near = d => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const q = at(d.cells[0][0] + a, d.cells[0][1] + b); return q && q !== d; });
const shown = d => !d.hide || d.seen;
function reveal(all) { for (const d of ducks) if (d.hide && !d.seen && (all ? !near(d) : d.pals > pals(d))) uncover(d); if (!ducks.some(d => shown(d) && canGo(L, d))) { const d = ducks.find(q => canGo(L, q)); if (d) uncover(d); } }
const pals = d => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => at(d.cells[0][0] + a, d.cells[0][1] + b)).length;
function uncover(d) { d.seen = true; if (mode === 'play') { const [x, y] = centre(d); K.burst(x, y, 9, ['#4d7d3d', '#7aa651'], 170, 7); K.tone(640, .08, 'triangle', .15, 900); } }

// bread: any duck, stuck or frozen, flies straight out to get it
function feed(d, x, y) {
  feeding = false; S.bread--; K.save(); d.track = d.cells.slice().reverse().map(q => [q[0], q[1], 0]); d.end = d.d; d.rest = d.s = d.cells.length - 1; d.fly = 1; d.ice = 0; leave(d, x, y); K.pop(x, y - 26, 'Yum!', '#ffe66b', 26, '#7a4a00');
}
function tap(d) {
  if (mode !== 'play' || !d || d.bump) return; hint = null; const [x, y] = centre(d), say = t => K.pop(x, y - 20, t, '#fff', 19, '#0b3a46'); if (feeding) return feed(d, x, y);
  if (L.gone < d.ice) { d.shake = .4; K.noise(.1, .2, 3500); K.tone(1500, .1, 'sine', .15, 1100); return say(`${d.ice - L.gone} more to thaw`); }
  if (d.mama && !d.mama.left) { d.shake = .4; d.mama.shake = .4; quack(1.7); return say('Waiting for mom'); }
  const o = way(L, d); d.track = [...[...d.cells].reverse().map(q => [q[0], q[1], 0]), ...o.path]; d.end = o.d; d.rest = d.cells.length - 1; d.s = d.rest;
  if (o.hit !== -1) { const b = L.list[L.grid[o.hit] - 1]; d.bump = .001; d.far = o.path.length; if (b) b.shake = .45; hearts--; combo = 0; if (d.hide && !d.seen) uncover(d); K.tone(150, .18, 'square', .18, 70); K.noise(.12, .35, 600); K.shake = 7; setTimeout(quack, 110, .7); if (hearts <= 0) lose(); return; }
  leave(d, x, y);
}
function leave(d, x, y) {
  const slept = L.hippos.filter(h => h.need > L.gone), shut = L.gates.filter(g => !g.key.left); remove(L, d); ducks.splice(ducks.indexOf(d), 1); d.seen = true; d.go = true; out.push(d); combo = comboT > 0 ? combo + 1 : 1; comboT = 1.3; best = Math.max(best, combo); quack((d.mama ? 1.6 : 1) + Math.min(12, combo) * .06); ripples.push({ x, y, t: 0 }); K.burst(x, y, 7, ['#fff', V.l], 150, 6, 100);
  if (combo >= 4) K.pop(x, y - 24, 'x' + combo, '#ffe66b', 22 + Math.min(14, combo), '#7a4a00');
  for (const q of ducks) if (q.ice && L.gone === q.ice) { const [a, e] = centre(q); K.burst(a, e, 12, ['#fff', '#c6f2ff'], 200, 7); K.chord([19, 24], .05, 'sine', .15); }
  for (const h of slept) if (h.need <= L.gone) { const p = mid(h.k % L.c, Math.floor(h.k / L.c)); ripples.push({ x: p[0], y: p[1], t: 0 }); K.burst(...p, 16, ['#fff', V.l], 240, 8); K.tone(120, .4, 'sine', .4, 60); }
  for (const g of shut) if (g.key.left) { const p = mid(g.k % L.c, Math.floor(g.k / L.c)); K.burst(...p, 14, [g.tint, '#8a5a30'], 220, 7); K.chord([7, 12, 16], .06); }
  reveal(); if (!ducks.length) win();
}
function win() {
  mode = 'won'; K.playStop(); wins++; const st = Math.max(1, Math.min(3, 3 - maxHearts + hearts - (extra ? 1 : 0))), add = Math.round((4 + st * 2 + Math.floor(L.n / 5) + Math.floor(best / 5)) * (1 + S.up.coin * .25)); S.coins += add; S.stars[L.n] = Math.max(S.stars[L.n] || 0, st); if (S.level === L.n && L.n < LAST) S.level++; const first = L.n === LAST && !S.beat; if (first) { S.beat = true; S.own.push(HATS.length - 1); } K.save();
  setTimeout(() => { K.chord([0, 4, 7, 12, 16]); K.burst(K.w / 2, K.h * .4, 60, ['#fff', '#ffcf1f', '#ff7ab0', '#8df0c4'], 420, 9); }, 350);
  if (L.n === LAST) return setTimeout(ending, 1300);
  setTimeout(() => K.screen(`<h2>Pond cleared!</h2><div>${[1, 2, 3].map(i => star(i <= st)).join('')}</div><p style="font-size:20px">+${add} coins</p>${NEW[L.n + 1] ? `<p>Next stop: ${world(L.n + 1).from === L.n + 1 ? world(L.n + 1).n : NEW[L.n + 1][0].toLowerCase()}</p>` : ''}<div class="row"><button class="go" data-a="n">Next pond</button></div><div class="row"><button data-a="up">Upgrades (${S.coins})</button><button data-a="menu">Menu</button></div>`, { n: async () => { const n = L.n + 1; if (wins % 3 === 0) await K.breakAd(); play(n); }, menu, up: ups }), 1000);
}
const star = on => `<svg width="52" height="52" viewBox="0 0 24 24"><path fill="${on ? '#ffcf1f' : '#cfe3d8'}" stroke="#0b3a46" stroke-width="1.200" stroke-linejoin="round" d="M12 2l3 6.500 7 .8-5.200 4.800 1.400 7L12 17.600 5.800 21.100l1.400-7L2 9.300l7-.8z"/></svg>`;
function ending() {
  mode = 'end'; const total = Object.values(S.stars).reduce((a, b) => a + b, 0); K.chord([0, 4, 7, 12, 7, 12, 16, 19, 24], .13);
  K.screen(`<h1>You beat the game!</h1><p>All ${LAST} ponds are clear and every duck is home.<br>${total} of ${LAST * 3} stars${total < LAST * 3 ? '. Can you get them all?' : '. That is every single one!'}<br>New duck unlocked: Champion</p><div class="row"><button class="go" data-a="wear">Wear the crown</button></div><div class="row"><button data-a="lv">All ponds</button><button data-a="menu">Menu</button></div>`, { wear: () => { S.skin = HATS.length - 1; K.save(); K.burst(K.w / 2, K.h * .25, 60, ['#ffcf1f', '#fff'], 420, 9); }, lv: levels, menu }, 'title');
}
function lose() {
  mode = 'lost'; K.playStop(); setTimeout(() => K.screen(`<h2>Too many bumps!</h2><p>${ducks.length} ${ducks.length === 1 ? 'duck' : 'ducks'} left in the pond.</p><div class="row"><button class="go" data-a="r">Try again</button></div>${K.ads() && !extra ? `<div class="row"><button data-a="h">${K.rewardText('one more heart')}</button></div>` : ''}<div class="row"><button data-a="menu">Menu</button></div>`, { r: () => play(L.n), h: async () => { if (!await K.reward()) return play(L.n); extra = true; hearts = 1; mode = 'play'; K.hide(); K.playStart(); }, menu }), 800);
}
function load(n) {
  L = makeLevel(n); if (K.w > K.h * 1.15 && L.h > L.c) L = turnLevel(L); ready(L); V = world(n); ducks = [...L.list]; out = []; ripples = []; hearts = maxHearts = (n < 12 ? 3 : n < 90 ? 2 : 1) + S.up.heart; feeding = false; combo = best = 0; hint = null; hints = (n < 8 ? 3 : n < 40 ? 1 : 2) + S.up.hint; cur = null; extra = false;
  ducks.forEach((d, i) => { Object.assign(d, { pop: -i * .5 / L.N, bump: 0, shake: 0, seen: false, go: false }); d.pals = pals(d); }); const m = mode; mode = ''; reveal(true); mode = m;
}
function play(n) {
  mode = 'play'; load(n); place(); const t = NEW[n]; if (!t) { K.hide(); K.playStart(); return; } K.playStop(); mode = 'intro';
  K.screen(`<h2>${V.from === n ? V.n : 'Something new'}</h2><p style="font-size:21px">${t[0]}</p><p>${t[1]}</p><div class="row"><button class="go" data-a="ok">Got it</button></div>`, { ok: () => { mode = 'play'; K.hide(); K.playStart(); } });
}
function menu() { mode = 'menu'; K.playStop(); load(S.beat ? 99 : Math.max(6, S.level)); place(); K.screen(`<h1>Duck Off</h1><p><b>${S.beat ? `Champion of all ${LAST} ponds!` : 'Tap a duck and it swims the way it faces. Clear the pond without a bump.'}</b></p><button class="go" data-a="p">${S.level > 1 ? 'Pond ' + S.level : 'Play'}</button><div class="row"><button data-a="lv">Ponds</button><button data-a="up">Upgrades</button><button data-a="sh">Ducks</button></div>`, { p: () => play(S.level), lv: levels, sh: shop, up: ups }, 'title'); }
function levels() { let h = ''; for (const w of WORLDS) { const e = (WORLDS[WORLDS.indexOf(w) + 1]?.from || LAST + 1) - 1; h += `<div style="width:100%;margin-top:6px">${w.from <= S.level ? w.n : 'Pond ' + w.from + ' and up'}</div>`; for (let i = w.from; i <= e; i++) h += `<button data-a="l" data-v="${i}" style="padding:4px;width:58px;${i <= S.level ? `background:${w.a};color:#fff` : ''}" ${i > S.level ? 'disabled' : ''}>${i}<small style="font-size:13px;display:block">${S.stars[i] || 0}/3</small></button>`; } K.screen(`<h2>Ponds</h2><div class="row" style="max-height:56vh;overflow-y:auto;touch-action:pan-y;padding-bottom:6px">${h}</div><div class="row"><button data-a="menu">Back</button></div>`, { l: v => play(+v), menu }); document.querySelector(`[data-v="${S.level}"]`)?.scrollIntoView({ block: 'center' }); }
function ups() { K.screen(`<h2>Upgrades</h2><p>You have ${S.coins} coins</p><div class="cards">${Object.entries(UPS).map(([k, u]) => `<button data-a="b" data-v="${k}" ${S.up[k] >= u[2] || S.coins < u[3][S.up[k]] ? 'disabled' : ''}>${u[0]}<small>${u[1]}. Level ${S.up[k]} of ${u[2]}</small><small>${S.up[k] >= u[2] ? 'Max' : u[3][S.up[k]] + ' coins'}</small></button>`).join('')}<button data-a="br" ${S.coins < 25 ? 'disabled' : ''}>Bread<small>Feed any duck and it flies away, even a stuck one. You have ${S.bread}</small><small>25 coins</small></button></div><div class="row"><button class="go" data-a="go">Play</button><button data-a="menu">Back</button></div>`, { b: k => { S.coins -= UPS[k][3][S.up[k]]; S.up[k]++; K.chord([0, 7, 12]); K.save(); ups(); }, br: () => { S.coins -= 25; S.bread++; K.save(); ups(); }, go: () => play(S.level), menu }); }
function shop() { K.screen(`<h2>Pick your ducks</h2><p>You have ${S.coins} coins</p><div class="cards small">${HATS.map((t, i) => `<button data-a="b" data-v="${i}" ${!S.own.includes(i) && S.coins < t.cost ? 'disabled' : ''}><span style="display:block;width:36px;height:36px;border-radius:50%;margin:0 auto 6px;background:${t.c};border:4px solid ${t.d}"></span>${t.n}<small>${S.skin === i ? 'Picked' : S.own.includes(i) ? 'Pick' : t.won ? 'Beat pond 100' : t.cost + ' coins'}</small></button>`).join('')}</div><div class="row"><button data-a="menu">Back</button></div>`, { menu, b: v => { v = +v; if (!S.own.includes(v)) { S.coins -= HATS[v].cost; S.own.push(v); K.chord([0, 7, 12]); } S.skin = v; K.save(); shop(); } }); }
K.onQuit = menu;
K.onDown = (x, y) => { cur = null; tap(at(Math.floor((x - layout.x) / layout.u), Math.floor((y - layout.y) / layout.u))); };
K.onKey = c => { if (mode !== 'play') return; const i = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 }[c]; if (i !== undefined) { cur = cur ? [K.clamp(cur[0] + D[i][0], 0, L.c - 1), K.clamp(cur[1] + D[i][1], 0, L.h - 1)] : [L.c >> 1, L.h >> 1]; } else if (cur && /Space|Enter/.test(c)) tap(at(...cur)); else if (c === 'KeyR') play(L.n); };
K.hudClick(async a => { if (mode !== 'play') return; if (a === 'b') { if (feeding) feeding = false; else if (S.bread > 0) feeding = true; else if (S.coins >= 25) { S.coins -= 25; S.bread++; K.save(); K.chord([0, 7]); } else K.pop(K.w / 2, K.h * .3, `You need 25 coins, you have ${S.coins}`, '#fff', 20, '#0b3a46'); return; } if (a === 'r') { const n = L.n; load(n); place(); return; } if (a === 'h') { if (hints <= 0) { const o = await K.reward(); mode = 'play'; K.playStart(); if (!o) return; hints = 1; } const f = ducks.find(d => canGo(L, d)); if (f) { hints--; hint = f; if (!shown(f)) uncover(f); K.tone(900, .15, 'sine', .2, 1300); } } });

function update(dt) {
  comboT -= dt; K.fxUpdate(dt); for (const d of ducks) { d.t += dt; d.pop = Math.min(1, d.pop + dt * 3); d.shake = Math.max(0, d.shake - dt); if (d.bump) { d.bump += dt * Math.min(3.2, 9 / (d.far + 1)); d.s = d.rest + Math.sin(Math.min(1, d.bump) * Math.PI) * (d.far + .22); if (d.bump >= 1) { d.bump = 0; d.s = d.rest; } } }
  for (const d of out) { d.s += dt * (4 + (d.s - d.rest) * 2.4); if (d.fly) d.fly = Math.min(1.7, d.fly + dt * 1.6); } out = out.filter(d => d.s < d.track.length + 16); for (const r of ripples) r.t += dt * 1.4; ripples = ripples.filter(r => r.t < 1);
  if (mode === 'menu' && Math.random() < dt * 1.3) { const f = ducks.filter(d => canGo(L, d)); if (f.length) { const d = K.pick(f); const o = way(L, d); d.track = [...[...d.cells].reverse().map(q => [q[0], q[1], 0]), ...o.path]; d.end = o.d; d.rest = d.s = d.cells.length - 1; remove(L, d); ducks.splice(ducks.indexOf(d), 1); d.go = d.seen = true; out.push(d); reveal(); } else { load(Math.max(6, S.level)); place(); } }
  if (mode === 'end' && Math.random() < dt * 3) K.burst(K.rnd(0, K.w), K.rnd(20, K.h * .5), 26, ['#ffcf1f', '#ff5a7a', '#5a7bff', '#fff', '#8df0c4'], 300, 8, 260);
  if (mode !== 'menu' && mode !== 'end') K.hud(`Pond ${L.n}<div style="font-size:16px">${V.n}, ${ducks.length} left</div><svg width="128" height="30" viewBox="0 0 128 30">${[0, 1, 2, 3].slice(0, maxHearts).map(i => `<path transform="translate(${i * 32} 2)" fill="${i < hearts ? '#ff4d6d' : '#0b3a4666'}" stroke="#0b3a46" stroke-width="2" d="M14 24C2 16 2 9 4 6c3-4 8-3 10 1 2-4 7-5 10-1 2 3 2 10-10 18z"/>`).join('')}</svg><div class="tl" style="display:flex;gap:6px;width:calc(100vw - 28px);flex-wrap:wrap"><button data-a="h">${hints > 0 ? 'Hint (' + hints + ')' : K.rewardText('hint')}</button> <button data-a="r">Restart</button> <button data-a="b" ${feeding ? 'style="background:#ffcf1f"' : ''}>${S.bread ? `Bread (${S.bread})` : 'Buy bread: 25'}</button></div>${feeding ? '<div style="font-size:16px;margin-top:4px">Tap any duck to feed it</div>' : ''}`);
}
// Position and heading at distance s along a duck's track. Corners are rounded off.
function along(d, s) {
  if (!d.track) { const n = d.cells.length - 1, a = d.cells[0]; return [a[0] + D[d.d][0] * (s - n), a[1] + D[d.d][1] * (s - n), d.d * Math.PI / 2, 0]; }
  const t = d.track, m = t.length - 1; if (s >= m) { const e = D[d.end]; return [t[m][0] + e[0] * (s - m), t[m][1] + e[1] * (s - m), Math.atan2(e[1], e[0]), m]; } if (s < 0) { return [t[0][0] + D[d.d][0] * s, t[0][1] + D[d.d][1] * s, d.d * Math.PI / 2, 0]; }
  const i = Math.floor(s), f = s - i, a = t[i], b = t[i + 1]; const ang = j => { const p = t[j], q = t[j + 1]; if (!p) return d.d * Math.PI / 2; if (!q) return Math.atan2(D[d.end][1], D[d.end][0]); return q[2] ? null : Math.atan2(q[1] - p[1], q[0] - p[0]); };
  let A = ang(i); if (b[2]) { const z = ang(i - 1) ?? 0; return [f < .5 ? a[0] : b[0], f < .5 ? a[1] : b[1], z, i + (f < .5 ? 0 : .5), Math.abs(f - .5) * 2]; }
  const turn = (B, w) => { if (B === null) return; let q = B - A; while (q > Math.PI) q -= K.TAU; while (q < -Math.PI) q += K.TAU; A += q * w; }; if (f > .65) turn(ang(i + 1), (f - .65) / .7); else if (f < .35) turn(ang(i - 1), (.35 - f) / .7);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, A, 0];
}
function hat(c, s) {
  if (s.h === 'party') { K.circle(12, 0, 13, '#ff4d8d'); K.circle(12, 0, 8, '#ffe66b'); K.circle(12, 0, 4, '#ff4d8d'); } if (s.h === 'cap') { K.circle(12, 0, 15, '#fff'); K.circle(12, 0, 10, '#1f4fa8'); K.circle(12, 0, 4, '#f2c632'); } if (s.h === 'bow') { K.oval(8, -9, 6, 9, '#ff5a8a'); K.oval(8, 9, 6, 9, '#ff5a8a'); K.circle(8, 0, 4, '#fff'); }
  if (s.h === 'crown') { c.strokeStyle = '#f2c632'; c.lineWidth = 6; K.circle(12, 0, 11); c.stroke(); for (let i = 0; i < 6; i++) K.circle(12 + Math.cos(i * 1.05) * 11, Math.sin(i * 1.05) * 11, 3.5, '#ff4d6d'); } if (s.h === 'ninja') { c.fillStyle = '#e0313f'; c.fillRect(6, -21, 9, 42); c.beginPath(); c.moveTo(8, 18); c.lineTo(-8, 34); c.lineTo(2, 36); c.fill(); }
}
function headOf(c, C, E, s) { K.box(30, -11, 19, 22, 8, '#d9600a'); K.box(30, -9, 17, 18, 7, '#ff8a1f'); K.circle(18, 0, 23, E); K.circle(18, 0, 20, C); for (const q of [-1, 1]) { K.circle(27, q * 11, 5.5, '#17252b'); K.circle(29, q * 11 - 1.5, 1.8, '#fff'); } if (s) hat(c, s); }
function duck(c, d) {
  const u = layout.u, s = HATS[S.skin], n = d.cells.length, base = n - 1, S0 = d.go || d.bump ? d.s : base, z = u / 100, k = d.go ? 1 : Math.max(0, d.pop); if (!k) return; const wob = d.shake ? Math.sin(d.shake * 50) * 5 * d.shake * 2 : 0, bob = d.go ? 0 : Math.sin(d.t * 2.2) * u * .015;
  const P = q => { const a = along(d, q), m = mid(a[0], a[1]); return [m[0] + wob, m[1] + bob, a[2], a[3], a[4] ?? 1]; }, H = P(S0), C = n > 1 ? '#ffffff' : s.c, E = n > 1 ? '#b9cfd6' : s.d;
  const local = (p, f, sc = 1) => { c.save(); c.translate(p[0], p[1]); c.rotate(p[2]); c.scale(z * k * sc * p[4], z * k * sc * p[4]); f(); c.restore(); };
  const small = (d.mama ? .68 : 1) * (d.fly || 1);
  if (d.go) local(P(S0 - base), () => { c.strokeStyle = '#ffffffa0'; c.lineWidth = 6; c.lineCap = 'round'; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(-30, q * 28); c.lineTo(-95, q * 52); c.stroke(); } }, small);
  if (n === 1) {
    local(H, () => {
      c.save(); c.rotate(-H[2]); c.translate(5, 9); c.rotate(H[2]); K.box(-44, -34, 78, 68, 34, '#0a2a3240'); c.restore();
      c.fillStyle = E; c.strokeStyle = '#17343c'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-30, -17); c.lineTo(-47, -9); c.lineTo(-42, 0); c.lineTo(-49, 8); c.lineTo(-30, 17); c.fill(); c.stroke(); K.box(-42, -33, 72, 66, 33, E); K.box(-39, -30, 66, 60, 30, C);
      const fl = d.go ? Math.sin(K.t * 30) * .25 : 0; for (const q of [-1, 1]) { K.oval(-10, q * 22, 21, 11, E, q * (.15 + fl)); K.oval(-9, q * 20, 17, 8, s.c, q * (.15 + fl)); } headOf(c, C, E, d.bow ? null : s);
      if (d.bow) { K.oval(6, -11, 8, 12, d.bow); K.oval(6, 11, 8, 12, d.bow); K.circle(6, 0, 6, '#fff'); }
      if (d.key) { c.save(); c.translate(-14, 0); c.lineCap = 'round'; for (const [col, w] of [['#17343c', 13], [d.key, 7]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(-9, 0, 9, 0, 7); c.moveTo(1, 0); c.lineTo(20, 0); c.moveTo(18, 0); c.lineTo(18, 9); c.moveTo(10, 0); c.lineTo(10, 7); c.stroke(); } c.restore(); }
    }, small);
  } else {
    // long geese bend round corners, so the body is a thick line along the track
    const line = (a, b, w, col) => { c.strokeStyle = col; c.lineWidth = w * z * k; c.lineCap = c.lineJoin = 'round'; c.beginPath(); let last = null; for (let q = a; ; q = Math.min(b, q + .12)) { const p = P(q); if (last === null || Math.hypot(p[0] - last[0], p[1] - last[1]) > u * .6) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); last = p; if (q >= b) break; } c.stroke(); };
    const a = S0 - base - .1, b = S0 - .42; c.save(); c.translate(3, 6); line(a, b, 66, '#0a2a3240'); c.restore();
    local(P(a), () => { c.fillStyle = E; c.strokeStyle = '#17343c'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-18, -17); c.lineTo(-40, -9); c.lineTo(-35, 0); c.lineTo(-42, 8); c.lineTo(-18, 17); c.fill(); c.stroke(); });
    line(a, b, 68, '#17343c'); line(a, b, 61, E); line(a, b, 54, C); const m = P(S0 - base * .62), fl = d.go ? Math.sin(K.t * 26) * .2 : 0; local(m, () => { for (const q of [-1, 1]) { K.oval(-6, q * 17, 26 + n * 4, 11, E, q * (.12 + fl)); K.oval(-4, q * 15, 21 + n * 4, 7, '#eef6f8', q * (.12 + fl)); } });
    line(S0 - .55, S0, 30, '#17343c'); line(S0 - .6, S0, 23, C); local(H, () => headOf(c, C, E, null));
  }
  if (d.ice && !d.go && L.gone < d.ice) { const A = d.cells[0], B = d.cells[base], x = Math.min(A[0], B[0]), y = Math.min(A[1], B[1]), w = Math.abs(A[0] - B[0]) + 1, h = Math.abs(A[1] - B[1]) + 1, X = layout.x + x * u + wob, Y = layout.y + y * u; c.globalAlpha = k; K.box(X + 3, Y + 3, w * u - 6, h * u - 6, u * .16, '#d6f6ffb8'); c.strokeStyle = '#fff'; c.lineWidth = u * .05; c.stroke(); K.label(String(d.ice - L.gone), X + w * u / 2, Y + h * u / 2 + 1, u * .44, '#fff', '#1d6f8c'); c.globalAlpha = 1; }
  if (!shown(d) && !d.go) { const m = P(S0); lily(c, m[0], m[1], u * .47 * k, d.i * 1.3 + Math.sin(d.t) * .06, false); K.label('?', m[0], m[1] + 1, u * .46 * k, '#fff', '#2c4d26'); }
}
function lily(c, x, y, r, a, f) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, .3, K.TAU - .3); c.closePath(); c.fillStyle = '#4d7d3d'; c.fill(); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * .82, .36, K.TAU - .36); c.closePath(); c.fillStyle = '#7aa651'; c.fill(); if (f) for (let i = 0; i < 6; i++) K.oval(Math.cos(i * 1.05) * r * .28, Math.sin(i * 1.05) * r * .28, r * .24, r * .12, i % 2 ? '#ff9ac2' : '#ffd0e2', i * 1.05); if (f) K.circle(0, 0, r * .13, '#f2c632'); c.restore(); }

function hippo(c, x, y, u, need) {
  c.save(); c.translate(x, y + Math.sin(K.t * 1.5 + x) * u * .02); c.scale(u / 100, u / 100); K.plain(() => K.oval(4, 10, 46, 40, '#1f3f2a60')); for (const s of [-1, 1]) K.oval(s * 27, -33, 10, 9, '#8a6f86'); K.oval(0, -8, 38, 34, '#9b7f97'); K.oval(0, 20, 43, 25, '#b196a8'); for (const s of [-1, 1]) { K.oval(s * 17, 12, 5, 4, '#5a3f57'); c.strokeStyle = '#17343c'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(s * 17, -14, 7, .3, 2.8); c.stroke(); }
  K.label(String(need), 0, 30, 32, '#fff', '#5a3f57'); const z = (K.t * .5 + x) % 1; c.globalAlpha = 1 - z; K.label('z', 34 + z * 12, -34 - z * 20, 24, '#fff', '#5a3f57'); c.globalAlpha = 1; c.restore();
}
function gate(c, x, y, u, col) { c.save(); c.translate(x, y); c.scale(u / 100, u / 100); K.plain(() => K.box(-44, -34, 96, 86, 10, '#16203040')); for (let i = -1; i < 2; i++) K.box(-46, i * 28 - 13, 92, 25, 11, i ? '#8f6238' : '#a37444'); for (const s of [-1, 1]) K.box(s * 32 - 7, -46, 14, 92, 6, '#6d4826'); K.box(-19, -12, 38, 34, 8, col); c.strokeStyle = '#17343c'; c.lineWidth = 11; c.beginPath(); c.arc(0, -12, 12, Math.PI, 0); c.stroke(); c.strokeStyle = '#e9eef2'; c.lineWidth = 5; c.stroke(); K.circle(0, 4, 5.5, '#17343c'); c.restore(); }
function current(c, x, y, u, d) { c.save(); c.translate(x, y); K.box(-u * .45, -u * .45, u * .9, u * .9, u * .2, '#ffffff30'); c.rotate(d * Math.PI / 2); c.scale(u / 100, u / 100); c.lineCap = c.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const f = ((K.t * 1.1 + i / 3) % 1), X = -34 + f * 62; c.globalAlpha = Math.sin(f * Math.PI); c.beginPath(); c.moveTo(X - 9, -21); c.lineTo(X + 8, 0); c.lineTo(X - 9, 21); c.strokeStyle = '#17343c80'; c.lineWidth = 15; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 8; c.stroke(); } c.globalAlpha = 1; c.restore(); }
function whirl(c, x, y, u, i) { const col = ['#6fe0d0', '#ffb0d8', '#ffe07a'][i % 3]; c.save(); c.translate(x, y); K.circle(0, 0, u * .45, '#123f5c'); c.rotate(K.t * 2.2); c.lineCap = 'round'; for (let a = 0; a < 3; a++) { c.rotate(K.TAU / 3); c.beginPath(); for (let j = 0; j < 14; j++) { const r = u * (.05 + j * .028); c.lineTo(Math.cos(j * .3) * r, Math.sin(j * .3) * r); } c.strokeStyle = a ? col : '#fff'; c.lineWidth = u * .055; c.stroke(); } c.restore(); }
// scenery round the edge, one kind for each world
function scenery(c, k, x, y, r, i) {
  const sw = Math.sin(K.t + i) * .06; if (k === 'lily') return lily(c, x, y, r, i * 2.4, i % 3 === 0); c.save(); c.translate(x, y); c.scale(r / 34, r / 34);
  if (k === 'reed') for (let j = -2; j < 3; j++) { c.save(); c.rotate(j * .16 + sw * 2); c.strokeStyle = '#17343c'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(j * 6, 30); c.lineTo(j * 7, -22); c.stroke(); c.strokeStyle = '#6d9440'; c.lineWidth = 4; c.stroke(); if (j % 2 === 0) K.box(j * 7 - 6, -46, 12, 27, 6, '#8a5528'); c.restore(); }
  if (k === 'fern') { for (let j = 0; j < 6; j++) { c.save(); c.rotate(j * 1.05 + i + sw); K.oval(22, 0, 24, 8, j % 2 ? '#3f6b35' : '#5a8a3f'); c.restore(); } K.circle(0, 0, 7, i % 2 ? '#e0647c' : '#e8b83c'); }
  if (k === 'stone') { if (i % 3) { K.box(-34, -12, 40, 26, 6, '#8d95a3'); K.box(4, -16, 32, 28, 6, '#a3abb8'); K.box(-18, 12, 44, 24, 6, '#7d8593'); } else { K.box(-6, -4, 12, 40, 4, '#6d4826'); const f = 1 + Math.sin(K.t * 13 + i) * .12; K.oval(0, -20, 13, 20 * f, '#ff8a1f'); K.plain(() => K.oval(0, -15, 7, 11 * f, '#ffe07a')); } }
  if (k === 'coral') { if (i % 2) { c.rotate(sw); c.lineCap = 'round'; for (const [col, w] of [['#17343c', 15], [i % 4 === 1 ? '#f0718a' : '#f0a050', 9]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, 32); c.lineTo(0, -8); c.lineTo(-14, -26); c.moveTo(0, 10); c.lineTo(20, -6); c.lineTo(20, -24); c.moveTo(0, 16); c.lineTo(-22, 4); c.stroke(); } } else { c.rotate(i + sw); c.beginPath(); for (let j = 0; j < 10; j++) { const q = j % 2 ? 13 : 32; c.lineTo(Math.cos(j * .628) * q, Math.sin(j * .628) * q); } c.closePath(); c.fillStyle = '#f2b24a'; c.strokeStyle = '#17343c'; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(); c.fill(); } }
  if (k === 'leaf') { c.rotate(i * 2 + sw * 4); const col = ['#c8452c', '#e0912f', '#8f3b2a', '#d9b53a'][i % 4]; for (const a of [-.9, 0, .9]) { c.save(); c.rotate(a); K.oval(14, 0, 20, 10, col); c.restore(); } c.strokeStyle = '#17343c'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-22, 0); c.stroke(); }
  if (k === 'fly') { if (i % 3 === 0) { c.restore(); return lily(c, x, y, r, i * 2.4, true); } const X = Math.sin(K.t * .9 + i * 2) * 26, Y = Math.cos(K.t * 1.2 + i) * 18, g = .55 + .45 * Math.sin(K.t * 3 + i * 1.7); c.globalAlpha = g * .3; K.circle(X, Y, 25, '#ffe98a'); c.globalAlpha = g * .6; K.circle(X, Y, 13, '#ffe98a'); c.globalAlpha = 1; K.plain(() => K.circle(X, Y, 5, '#fffbd6')); }
  if (k === 'floe') { K.box(-36, -20, 66, 46, 14, '#cfe6ee'); K.box(-32, -24, 60, 40, 13, '#f7fdff'); if (i % 3 === 0) { K.oval(0, -22, 13, 18, '#26323d'); K.oval(0, -17, 8, 12, '#fff'); K.circle(-4, -32, 2.5, '#fff'); K.circle(4, -32, 2.5, '#fff'); K.oval(0, -27, 5, 3.6, '#ff8a1f'); } }
  c.restore();
}
function draw(c) {
  c.fillStyle = V.w; c.fillRect(0, 0, K.w, K.h); K.plain(() => { for (let i = 0; i < 9; i++) K.oval((i * 211) % (K.w + 100) - 50, (i * 0.171 % 1) * K.h + 40, 120 + i * 9, 55 + (i * 17) % 40, i % 2 ? V.a : V.b, i * .3); if (V.k === 'fly') { c.globalAlpha = .35; K.circle(K.w * .82, K.h * .16, 60, '#f3eec8'); for (let j = 0; j < 5; j++) K.oval(K.w * .82 + Math.sin(K.t * 1.4 + j) * 8, K.h * .16 + 70 + j * 16, 50 - j * 8, 4, '#f3eec8'); c.globalAlpha = 1; } });
  c.strokeStyle = V.l; c.lineWidth = 4; c.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = (i * 173 + K.t * (V.k === 'reed' ? 40 : 9)) % (K.w + 80) - 40, y = (i * 97.3) % K.h; c.beginPath(); K.wline(x - 14, y, x, y - 5, i); K.wline(x, y - 5, x + 15, y + 2, i + 4); c.stroke(); }
  const [sx, sy] = K.shakeXY(); c.save(); c.translate(sx, sy);
  if (mode === 'end') {
    const land = K.w > K.h * 1.2, X = land ? K.w * .27 : K.w / 2, Y = land ? K.h * .5 : K.h * .2, R = Math.min(land ? K.w * .2 : K.w * .36, land ? K.h * .36 : K.h * .19); for (let i = 0; i < 12; i++) scenery(c, WORLDS[i % 8].k, (i * 0.383 % 1) * K.w, K.h * (.04 + (i * 0.271 % 1) * .92), 26, i);
    c.save(); c.translate(X, Y); c.lineJoin = 'round'; c.fillStyle = '#ffcf1f'; c.strokeStyle = '#17343c'; c.lineWidth = 6; const q = 1 + Math.sin(K.t * 3) * .05; c.scale(q, q); c.beginPath(); c.moveTo(-40, 26); c.lineTo(-48, -22); c.lineTo(-22, 0); c.lineTo(0, -36); c.lineTo(22, 0); c.lineTo(48, -22); c.lineTo(40, 26); c.closePath(); c.fill(); c.stroke(); K.box(-42, 22, 84, 15, 5, '#e59a1a'); for (const a of [-24, 0, 24]) K.circle(a, 29, 5, a ? '#5a7bff' : '#ff4d6d'); c.restore();
    for (let i = 0; i < 12; i++) { const a = K.t * .5 + i / 12 * K.TAU, s = HATS[i % HATS.length], C = i % 4 === 3 ? '#fff' : s.c, E = i % 4 === 3 ? '#b9cfd6' : s.d; c.save(); c.translate(X + Math.cos(a) * R, Y + Math.sin(a) * R); c.rotate(a + Math.PI / 2); c.scale(.42, .42); K.box(-42, -33, 72, 66, 33, E); K.box(-39, -30, 66, 60, 30, C); for (const g of [-1, 1]) K.oval(-10, g * 21, 20, 10, E, g * .2); headOf(c, C, E, s); c.restore(); }
    K.fxDraw(); c.restore(); return;
  }
  const { u, x: X, y: Y } = layout, W = u * L.c;
  for (let i = 0; i < 11; i++) { const x = i % 2 ? X - 46 - (i * 37) % 120 : X + W + 46 + (i * 53) % 120; scenery(c, V.k, x, (i * 0.137 % 1 + .06) * K.h + Math.sin(K.t + i) * 4, 26 + (i * 7) % 18, i); } scenery(c, V.k, K.w * .1, K.h - 26, 30, 0); scenery(c, V.k, K.w * .93, K.h - 34, 28, 5);
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.c; x++) if (L.mask[y * L.c + x]) K.box(X + x * u + 3, Y + y * u + 3, u - 6, u - 6, u * .22, (x + y) % 2 ? '#16364030' : '#16364048');
  let pi = 0; const seen = {}; for (let k = 0; k < L.c * L.h; k++) {
    const [a, b] = mid(k % L.c, Math.floor(k / L.c)); if (L.cur[k]) current(c, a, b, u, L.cur[k] - 1); if (L.por[k]) { const g = Math.min(k, L.por[k] - 1); seen[g] ??= pi++; whirl(c, a, b, u, seen[g]); }
    if (L.rock[k]) { const q = (k * 5) % 4 * .3; K.plain(() => K.oval(a + u * .04, b + u * .1, u * .46, u * .4, '#16364070')); if (V.k === 'floe') { K.box(a - u * .42, b - u * .38, u * .84, u * .78, u * .14, '#bfe0ea'); K.box(a - u * .36, b - u * .36, u * .66, u * .5, u * .12, '#eefaff'); } else if (V.k === 'coral') { K.circle(a, b, u * .4, '#8a4f78'); for (let j = 0; j < 9; j++) K.plain(() => K.circle(a + Math.cos(j * 2.4) * u * .06 * Math.sqrt(j) * 2, b + Math.sin(j * 2.4) * u * .06 * Math.sqrt(j) * 2, u * .05, '#d890bc')); } else if (V.k === 'leaf' || V.k === 'fern') { K.oval(a, b, u * .42, u * .4, '#7a5230'); K.oval(a, b, u * .3, u * .28, '#c79a62'); K.plain(() => { c.strokeStyle = '#7a5230'; c.lineWidth = u * .035; K.circle(a, b, u * .2); c.stroke(); K.circle(a, b, u * .1); c.stroke(); }); } else { K.oval(a, b, u * .42, u * .36, '#7d8a83', q); K.oval(a - u * .06, b - u * .09, u * .25, u * .16, '#a9b3a6', q); K.plain(() => K.oval(a + u * .16, b + u * .13, u * .13, u * .07, '#6f9150', q)); } }
  }
  for (const r of ripples) { c.globalAlpha = 1 - r.t; c.strokeStyle = '#fff'; c.lineWidth = 4; K.circle(r.x, r.y, u * (.3 + r.t * .6)); c.stroke(); c.globalAlpha = 1; }
  for (const o of L.gates) if (!o.key.left) gate(c, ...mid(o.k % L.c, Math.floor(o.k / L.c)), u, o.tint);
  if (hint) { const [x, y] = centre(hint); c.globalAlpha = .5 + .3 * Math.sin(K.t * 9); K.circle(x, y, u * .58, '#fff'); c.globalAlpha = 1; }
  if (cur) { K.box(X + cur[0] * u + 2, Y + cur[1] * u + 2, u - 4, u - 4, u * .2); c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); }
  for (const d of ducks) if (!d.bump) duck(c, d); for (const o of L.hippos) if (o.need > L.gone) hippo(c, ...mid(o.k % L.c, Math.floor(o.k / L.c)), u, o.need - L.gone); for (const d of ducks) if (d.bump) duck(c, d); for (const d of out) duck(c, d); K.fxDraw(); c.restore();
  if (mode === 'play' && L.n < 3 && ducks.length === L.N) K.label('Tap a duck with a clear way out', K.w / 2, K.h - 50, Math.min(24, K.w / 22), '#fff', '#0b3a46');
}
menu(); K.run(update, draw);
