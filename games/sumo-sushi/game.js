'use strict';
// Sumo Sushi: shove every rival off the plate before it runs out.
K.view(640, 640); K.style({ ink: '#1f2a44', lw: 3.6, wob: 1.2, off: [3, 2.5], tex: 'wood' });
const TYPES = [
  { n: 'Salmon', top: '#ff8a5c', line: '#ffd0b8', cost: 0 }, { n: 'Tuna', top: '#d92f45', line: '#f58a96', cost: 60 }, { n: 'Egg', top: '#ffd23c', line: '#fff0a8', cost: 120 }, { n: 'Shrimp', top: '#ff9f7d', line: '#ffffff', cost: 200 },
  { n: 'Avocado', top: '#7fb83d', line: '#d5ee9e', cost: 300 }, { n: 'Eel', top: '#7a4422', line: '#c98a4d', cost: 420 }, { n: 'Octopus', top: '#b5487f', line: '#f3bcd6', cost: 560 }, { n: 'Golden roe', top: '#ff9d00', line: '#ffe28a', cost: 800 }];
const NAMES = ['Wasabro', 'Big Maki', 'Soy Boy', 'Nori', 'Temaki Tim', 'Miso', 'Gingero', 'Uni', 'Rolly', 'Chop', 'Tempura', 'Bento', 'Mochi', 'Panko', 'Udon'];
const S = K.data; S.round ||= 1; S.coins ||= 0; S.own ||= [0]; S.skin ||= 0; S.up ||= { pow: 0, spd: 0, size: 0, cd: 0 };
const UPS = { pow: ['Big belly', 'Dashes shove harder'], spd: ['Quick feet', 'Move faster'], size: ['Big breakfast', 'Start each round heavier'], cd: ['Second wind', 'Dash more often'] }, upCost = k => Math.round(35 * 1.75 ** S.up[k]);
const PLATES = [{ n: 'Dinner plate' }, { n: 'Frozen plate', t: 'It is slippery!' }, { n: 'Donut plate', t: 'Mind the hole in the middle' }, { n: 'Spinning plate', t: 'Everything turns' }];
const plateOf = r => r < 3 ? 0 : (r - 2) % 4;
K.song = { bpm: 108, bass: [-24, null, null, -24, null, null, -17, null, -19, null, null, -19, null, -17, -14, null], lead: [null, 0, null, 3, 5, null, 3, null, null, 7, null, 5, 3, null, 0, null] };
const R0 = 430; let W = [], food = [], R = R0, time = 0, me = null, mode = 'menu', cam = { x: 0, y: 0 }, foodT = 0, plays = 0, kos = 0, count = 0, aim = { x: 0, y: -1 }, slow = 0, shown = 1, plate = 0, spin = 0, sticks = null, stickT = 6;
const hole = () => plate === 2 ? 62 + (R0 - R) * .12 : 0;

const rad = w => (15 + 13 * Math.sqrt(w.m)) * (w.giant > 0 ? 1.45 : 1), mass = w => w.m * (w.giant > 0 ? 2.2 : 1);
function wrestler(i, n, skin, name) { const a = i / n * K.TAU + Math.PI / 2; return { x: Math.cos(a) * 300, y: Math.sin(a) * 300, vx: 0, vy: 0, dx: -Math.cos(a), dy: -Math.sin(a), tx: 0, ty: 0, m: 1, dash: 0, cd: K.rnd(.5, 2), hot: 0, skin, name, by: null, fall: 0, think: 0, hit: 0, bob: Math.random() * 6 }; }
function setup(r, demo) {
  const boss = !demo && r % 5 === 0, n = (boss ? Math.min(2 + Math.floor(r / 10), 4) : Math.min(4 + Math.ceil(r / 2), 9)) + 1; plate = demo ? 0 : plateOf(r); spin = 0; sticks = null; stickT = 7; W = []; food = []; R = R0; time = 0; kos = 0; K.bits.length = 0; aim = { x: 0, y: -1 }; shown = r;
  const names = [...NAMES].sort(() => Math.random() - .5); for (let i = 0; i < n; i++) W.push(wrestler(i, n, i ? Math.random() * TYPES.length | 0 : S.skin, i ? names[i] : 'You'));
  me = demo ? null : W[0]; if (me) { me.cd = 0; me.m = 1.3 + S.up.size * .18; } W.forEach((w, i) => { if (i || demo) { w.bot = true; w.skill = K.clamp(.06 + r * .035 + Math.random() * .15 - (demo ? 0 : (S.loss || 0) * .07), 0, .9); w.m = 1 + Math.max(0, r - 5) * .05 * Math.random(); } });
  if (boss) { const b = W[1]; b.boss = true; b.name = ['Big Tuna', 'Mega Maki', 'Lord Wasabi', 'The Bento Box'][(r / 5 - 1) % 4]; b.m = 3 + r * .06; b.skill = K.clamp(.08 + r * .02 - (S.loss || 0) * .05, .02, .8); b.life = b.lives = r < 10 ? 2 : 3; W.forEach((w, i) => { if (i > 1) w.m = 1; }); }
  for (let i = 0; i < 12; i++) addFood(); cam.x = cam.y = 0; count = demo ? 0 : 1.5;
}
function addFood() { const a = Math.random() * K.TAU, h = hole() ? hole() + 30 : 0, d = h + Math.sqrt(Math.random()) * Math.max(10, R - 40 - h), q = Math.random(); food.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, k: S.round > 1 && q < .07 ? 'hot' : S.round > 2 && q < .11 ? 'giant' : S.round > 3 && q < .15 ? 'soy' : 'rice', s: 0 }); }
function dash(w) {
  if (w.cd > 0 || w.fall) return; const l = Math.hypot(w.dx, w.dy) || 1; w.vx += w.dx / l * 520; w.vy += w.dy / l * 520; w.dash = .32; w.cd = w === me ? 1.1 - S.up.cd * .11 : w.boss ? 1.6 : 1.1;
  K.burst(w.x, w.y, 6, '#ffffffcc', 120, 7, 0); if (w === me) { K.noise(.15, .3, 2200); K.tone(200, .15, 'triangle', .2, 420); }
}
function think(w) {
  w.think = K.rnd(.12, .4) * (1.4 - w.skill); const d = Math.hypot(w.x, w.y), safe = R - rad(w) - 45; let x = 0, y = 0;
  if (d > safe) { w.tx = -w.x; w.ty = -w.y; return; } if (hole() && d < hole() + rad(w) + 26) { w.tx = w.x || 1; w.ty = w.y; return; }
  let foe = null, fs = 1e9; for (const o of W) { if (o === w || o.fall) continue; const q = Math.hypot(o.x - w.x, o.y - w.y), s = q + (R - Math.hypot(o.x, o.y)) * .5 + (o.m - w.m) * 120; if (s < fs) { fs = s; foe = o; } }
  let f = null, ds = 1e9; for (const o of food) { const q = Math.hypot(o.x - w.x, o.y - w.y); if (q < ds && Math.hypot(o.x, o.y) < safe) { ds = q; f = o; } }
  const q = foe ? Math.hypot(foe.x - w.x, foe.y - w.y) : 1e9;
  if (foe && (time > Math.max(2, 6 - S.round * .4) || mode === 'menu') && (q < 170 || !f || Math.random() < w.skill * .5)) {
    x = foe.x + foe.vx * .2 * w.skill - w.x; y = foe.y + foe.vy * .2 * w.skill - w.y;
    const out = (foe.x * x + foe.y * y) / (Math.hypot(foe.x, foe.y) * Math.hypot(x, y) || 1);
    if (q < 160 && w.cd <= 0 && (out > -.2 || Math.random() < .3) && Math.random() < .25 + w.skill * .6 && d + 90 * Math.max(0, (w.x * x + w.y * y) / (d * q || 1)) < R - 30) { w.dx = x; w.dy = y; dash(w); }
  } else if (f) { x = f.x - w.x; y = f.y - w.y; }
  w.tx = x + K.rnd(-30, 30) * (1 - w.skill); w.ty = y + K.rnd(-30, 30) * (1 - w.skill);
}
function sim(dt) {
  time += dt; R = K.lerp(R0, 150, K.clamp((time - 12) / 60, 0, 1)); foodT -= dt; if (foodT < 0 && food.length < 14) { foodT = .7; addFood(); }
  for (const f of food) f.s = Math.min(1, f.s + dt * 4); food = food.filter(f => { const d = Math.hypot(f.x, f.y); return d < R - 8 && d > hole() + 6; });
  if (plate === 3) { const a = .32 * dt, c = Math.cos(a), q = Math.sin(a); spin += a; for (const o of [...food, ...W]) if (!o.fall) [o.x, o.y] = [o.x * c - o.y * q, o.x * q + o.y * c]; }
  chopsticks(dt);
  for (const w of W) {
    if (w.fall) { w.fall += dt; w.x += w.vx * dt; w.y += w.vy * dt; continue; }
    w.cd -= dt; w.dash -= dt; w.hot -= dt; w.hit -= dt; if (w.giant > 0) w.giant -= dt; if (w.slip > 0) w.slip -= dt; if (w.bot && (w.think -= dt) < 0) think(w);
    if (w === me) { const s = K.stick(); w.tx = s.x * s.m; w.ty = s.y * s.m; if (s.m) aim = { x: s.x, y: s.y }; w.dx = aim.x; w.dy = aim.y; }
    const l = Math.hypot(w.tx, w.ty); if (l > .1) { const a = (w.hot > 0 ? 1150 : 900) / Math.pow(w.m, .12) * (w === me ? 1 + S.up.spd * .06 : w.boss ? .8 : 1) * (plate === 1 ? .55 : 1); if (w.bot) { w.dx = w.tx; w.dy = w.ty; } w.vx += w.tx / Math.max(1, l) * a * dt; w.vy += w.ty / Math.max(1, l) * a * dt; }
    const dr = Math.exp(-dt * (w.hit > 0 ? 1.7 : 3.2) * (plate === 1 || w.slip > 0 ? .42 : 1)); w.vx *= dr; w.vy *= dr; w.x += w.vx * dt; w.y += w.vy * dt; w.bob += dt * (4 + Math.hypot(w.vx, w.vy) * .04);
    for (let i = food.length; i--;) { const f = food[i]; if (Math.hypot(f.x - w.x, f.y - w.y) < rad(w) + 12) { food.splice(i, 1); const mine = w === me, say = (t, c1, c2) => { if (mine) { K.chord([0, 5, 12], .06, 'square', .15); K.pop(w.x, w.y - 50, t, c1, 26, c2); } }; if (f.k === 'hot') { w.hot = 6; say('Wasabi power!', '#b8ff5a', '#23420a'); } else if (f.k === 'giant') { w.giant = 5; say('Giant!', '#ffc2d4', '#5a1f35'); } else if (f.k === 'soy') { for (const o of W) if (o !== w && Math.hypot(o.x - w.x, o.y - w.y) < 230) o.slip = 3; K.burst(f.x, f.y, 24, ['#4a2413', '#7a4422'], 300, 9, 0); say('Soy splash!', '#ffd9a0', '#3a1c0e'); } else { w.m = Math.min(4 + (w.boss ? 2 : 0), w.m + .1); if (mine && S.round < 4) K.pop(w.x, w.y - rad(w) - 24, w.m >= 4 ? 'Max size!' : 'Bigger!', '#fff', 17, '#1f2a44'); if (w === me) K.tone(520 + w.m * 120, .08, 'sine', .25, 760 + w.m * 120); } } }
  }
  for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) {
    const a = W[i], b = W[j]; if (a.fall || b.fall) continue; let x = b.x - a.x, y = b.y - a.y; const d = Math.hypot(x, y) || 1, o = rad(a) + rad(b) - d; if (o <= 0) continue; x /= d; y /= d;
    const A = mass(a), B = mass(b), M = A + B; a.x -= x * o * B / M; a.y -= y * o * B / M; b.x += x * o * A / M; b.y += y * o * A / M;
    const v = (a.vx - b.vx) * x + (a.vy - b.vy) * y; if (v <= 0) continue; const J = 1.55 * v / M; a.vx -= J * B * x; a.vy -= J * B * y; b.vx += J * A * x; b.vy += J * A * y; a.by = b; b.by = a;
    const big = a.dash > 0 || b.dash > 0, push = (s, t, sg) => { if (s.dash <= 0) return; const f = (t === me ? 250 : 330) * Math.sqrt(mass(s) / mass(t)) * (s.hot > 0 ? 1.8 : 1) * (s === me ? 1 + S.up.pow * .1 : 1); t.vx += x * sg * f; t.vy += y * sg * f; t.hit = t === me ? .3 : .5; s.dash = 0; s.vx *= .4; s.vy *= .4; };
    push(a, b, 1); push(b, a, -1);
    if (big || v > 200) { K.burst(a.x + x * rad(a), a.y + y * rad(a), big ? 12 : 5, ['#fff', '#ffe08a'], 260, 6, 0); if (me && (a === me || b === me)) { K.shake = big ? 9 : 4; K.noise(.12, .4, 500); K.tone(130, .12, 'sine', .5, 60); } }
  }
  for (const w of W) if (!w.fall && w.boss && w.life > 1 && Math.hypot(w.x, w.y) > R + 4) { // bosses climb back twice
    w.life--; w.m = Math.max(2, w.m * .74); const l = Math.hypot(w.x, w.y); w.vx = -w.x / l * 300; w.vy = -w.y / l * 300; w.cd = 1.4; w.x *= (R - 30) / l; w.y *= (R - 30) / l; K.shake = 16; K.burst(w.x, w.y, 30, ['#fff', '#ffe08a'], 340, 9, 0); K.pop(w.x * .8, w.y * .8, w.life + ' to go!', '#ffe08a', 34); K.chord([-5, 2, 7], .07); slow = .25; }
  for (const w of W) if (!w.fall && (Math.hypot(w.x, w.y) > R + 4 || hole() && Math.hypot(w.x, w.y) < hole() - 4)) {
    w.fall = .01; const k = w.by && !w.by.fall ? w.by : null; if (k) k.m = Math.min(4, k.m + .3);
    K.burst(w.x, w.y, 14, '#fff', 200, 8, 0); if (me && k === me) { kos++; K.pop(w.x * .85, w.y * .85, w.name + ' out!', '#ffe08a', 28); K.chord([0, 7, 12], .06); slow = .25; } else if (me) K.tone(500, .4, 'sine', .12, 90);
  }
  const live = W.filter(w => !w.fall).length;
  if (mode === 'menu' && live < 2) setup(4, true);
  if (mode === 'play' && (me.fall || live === 1)) finish(live + (me.fall ? 1 : 0));
}
// giant chopsticks slam down where the shadow shows
function chopsticks(dt) {
  if (mode !== 'play' || S.round < 4) return; if (!sticks) { if ((stickT -= dt) > 0) return; const t = K.pick(W.filter(w => !w.fall)); if (t) sticks = { x: t.x, y: t.y, a: Math.random() * Math.PI, t: 1.15 }; return; }
  const was = sticks.t; sticks.t -= dt; if (was > 0 && sticks.t <= 0) { K.shake = 14; K.noise(.2, .6, 700); const c = Math.cos(sticks.a), q = Math.sin(sticks.a); for (const w of W) { const u = (w.x - sticks.x) * c + (w.y - sticks.y) * q, v = -(w.x - sticks.x) * q + (w.y - sticks.y) * c; if (!w.fall && Math.abs(u) < 210 && Math.abs(v) < 30 + rad(w)) { const g = v < 0 ? -1 : 1; w.vx += -q * g * 560 / Math.sqrt(mass(w)); w.vy += c * g * 560 / Math.sqrt(mass(w)); w.hit = .5; if (w === me) K.pop(w.x, w.y - 50, 'Bonk!', '#ffd9cc', 28); } } } if (sticks.t < -.5) { sticks = null; stickT = Math.max(3.5, 8 - S.round * .15) + Math.random() * 3; }
}
function finish(place) {
  const won = !me.fall, r = S.round, earned = kos * 5 + (won ? (r % 5 ? 20 : 60) + r * 2 : Math.max(0, 8 - place)); mode = 'over'; K.playStop(); S.coins += earned; if (won) S.round++; S.loss = won ? 0 : Math.min(4, (S.loss || 0) + 1); K.save(); plays++;
  if (won) { K.chord([0, 4, 7, 12, 16, 19]); K.burst(me.x, me.y, 60, ['#fff', '#ffcf40', '#ff6b4a'], 420, 9); } else { K.tone(300, .6, 'sawtooth', .15, 60); K.shake = 12; }
  setTimeout(() => K.screen(`<h2>${won ? 'Round ' + r + ' won!' : 'Splat! You came ' + place + (['th', 'st', 'nd', 'rd'][place] || 'th')}</h2><p style="font-size:20px">${kos} knocked out, +${earned} coins</p><div class="row"><button class="go" data-a="go">${won ? 'Round ' + S.round : 'Try again'}</button></div>${won && S.round % 5 === 0 ? '<p>Boss round next!</p>' : won && plateOf(S.round) !== plateOf(r) ? `<p>Next: ${PLATES[plateOf(S.round)].n}</p>` : ''}<div class="row"><button data-a="ups">Upgrades (${S.coins})</button><button data-a="shop">Wrestlers</button><button data-a="menu">Menu</button></div>`, { ups, go: async () => { if (plays % 3 === 0) await K.breakAd(); play(); }, shop, menu }), won ? 1000 : 800);
}
function play() { setup(S.round); mode = 'play'; K.hide(); K.playStart(); }
function menu() { mode = 'menu'; K.playStop(); setup(4, true); K.screen(`<h1>Sumo Sushi</h1><p><b>Drag to steer, let go to dash. Shove everyone off the plate.</b><span class="note">Keyboard: arrows or WASD, Space to dash</span></p><button class="go" data-a="go">${S.round > 1 ? 'Round ' + S.round : 'Play'}</button><div class="row"><button data-a="ups">Upgrades</button><button data-a="shop">Wrestlers</button></div>`, { ups, go: play, shop }, 'title'); }
function ups() { K.screen(`<h2>Upgrades</h2><p>You have ${S.coins} coins</p><div class="cards">${Object.entries(UPS).map(([k, u]) => `<button data-a="b" data-v="${k}" ${S.up[k] >= 6 || S.coins < upCost(k) ? 'disabled' : ''}>${u[0]}<small>${u[1]}. Level ${S.up[k]} of 6</small><small>${S.up[k] >= 6 ? 'Max' : upCost(k) + ' coins'}</small></button>`).join('')}</div><div class="row"><button class="go" data-a="go">Round ${S.round}</button><button data-a="menu">Back</button></div>`, { b: k => { S.coins -= upCost(k); S.up[k]++; K.chord([0, 7, 12]); K.save(); ups(); }, go: play, menu }); }
function shop() {
  K.screen(`<h2>Wrestlers</h2><p>You have ${S.coins} coins</p><div class="cards small">${TYPES.map((t, i) => `<button data-a="b" data-v="${i}" ${!S.own.includes(i) && S.coins < t.cost ? 'disabled' : ''}><span style="display:block;width:52px;height:24px;border-radius:12px;margin:0 auto 6px;background:repeating-linear-gradient(110deg,${t.top} 0 9px,${t.line} 9px 12px)"></span>${t.n}<small>${S.skin === i ? 'Picked' : S.own.includes(i) ? 'Pick' : t.cost + ' coins'}</small></button>`).join('')}</div><div class="row"><button data-a="menu">Back</button></div>`, { menu, b: v => { v = +v; if (!S.own.includes(v)) { S.coins -= TYPES[v].cost; S.own.push(v); K.chord([0, 7, 12]); } S.skin = v; K.save(); shop(); } });
}
const tryDash = () => { if (mode === 'play' && count <= 0) dash(me); };
K.onQuit = menu; K.onUp = tryDash; K.onSecond = tryDash; K.onKey = c => { if (/Space|Enter|Shift/.test(c)) tryDash(); };
function update(dt) {
  if (count > 0) { const b = Math.ceil(count * 2); count -= dt; if (Math.ceil(count * 2) !== b) K.tone(count > 0 ? 440 : 880, .12, 'square', .1); }
  else { if (slow > 0) { slow -= dt; dt *= .35; } sim(dt); }
  const f = me || { x: 0, y: 0 }, lx = Math.max(0, R + 60 - K.w / 2), ly = Math.max(0, R + 60 - K.h / 2), e = 1 - Math.exp(-dt * 5); cam.x = K.lerp(cam.x, K.clamp(f.x * .8, -lx, lx), e); cam.y = K.lerp(cam.y, K.clamp(f.y * .8, -ly, ly), e); K.fxUpdate(dt);
  if (mode !== 'menu') K.hud(`Round ${shown}<div style="font-size:17px">${W.filter(w => !w.fall).length} left on the plate</div>`);
}
function drawWrestler(c, w) {
  const t = TYPES[w.skin], r = rad(w), a = Math.atan2(w.dy, w.dx), k = w.fall ? Math.max(0, 1 - w.fall * 1.8) : 1; if (!k) return;
  c.save(); c.translate(w.x, w.y); if (!w.fall) K.oval(4, 9, r * 1.02, r * .92, '#2a1a1630'); else c.rotate(w.fall * 7);
  c.scale(k, k); if (w.slip > 0 && !w.fall) K.plain(() => K.oval(3, 7, r * 1.2, r * 1.05, '#4a241388')); if (w.hot > 0) { c.globalAlpha = .5; K.circle(0, 0, r + 9 + Math.sin(K.t * 20) * 3, '#a6f03c'); c.globalAlpha = 1; }
  if (w === me && !w.fall) { c.lineWidth = 5; c.strokeStyle = '#ff6b4a'; K.circle(0, 0, r + 8); c.stroke(); c.save(); c.rotate(a); c.beginPath(); c.moveTo(r + 26, 0); c.lineTo(r + 13, -10); c.lineTo(r + 13, 10); c.fillStyle = w.cd > 0 ? '#ff6b4a80' : '#ff6b4a'; c.fill(); c.restore(); }
  c.rotate(a); const wob = Math.sin(w.bob) * .05, st = w.dash > 0 ? .18 : 0; c.scale(1 + st, 1 - st);
  // arms, then rice body, topping and seaweed belt, seen from above
  const arm = w.dash > 0 ? r * .95 : r * .55; for (const s of [-1, 1]) { K.circle(arm, s * r * .8, r * .3, '#cdbfa8'); K.circle(arm, s * r * .8, r * .25, '#fffdf7'); }
  K.oval(0, 0, r + 2, r * (1 + wob) + 2, '#cdbfa8'); K.oval(0, 0, r, r * (1 + wob), '#fffdf7');
  c.save(); K.oval(-r * .22, 0, r * .72, r * .9, t.top); c.clip(); c.strokeStyle = t.line; c.lineWidth = r * .11; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(-r + i * r * .4, -r); c.lineTo(-r * .4 + i * r * .4, r); c.stroke(); } c.fillStyle = '#1d2b24'; c.fillRect(-r * .48, -r, r * .32, r * 2); c.restore();
  for (const s of [-1, 1]) { K.circle(r * .62, s * r * .27, r * .15, '#2a1a16'); K.circle(r * .67, s * r * .23, r * .05, '#fff'); K.oval(r * .45, s * r * .52, r * .11, r * .09, '#ffb3a0'); }
  c.strokeStyle = '#2a1a16'; c.lineWidth = r * .1; c.lineCap = 'round'; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(r * .4, s * r * .16); c.lineTo(r * .5, s * r * .46); } c.moveTo(r * .82, -r * .1); c.lineTo(r * .78, r * .1); c.stroke();
  if (w.boss) { c.fillStyle = '#ffcf40'; c.strokeStyle = '#1f2a44'; c.lineWidth = r * .07; c.lineJoin = 'round'; c.save(); c.translate(-r * .1, 0); c.beginPath(); for (let i = 0; i < 12; i++) { const q = i / 12 * K.TAU, z = i % 2 ? r * .26 : r * .5; c.lineTo(Math.cos(q) * z, Math.sin(q) * z); } c.closePath(); c.fill(); c.stroke(); K.circle(0, 0, r * .13, '#d92f45'); c.restore(); }
  c.restore(); if (w.boss && !w.fall) for (let i = 0; i < w.lives; i++) K.circle(w.x - (w.lives - 1) * 10 + i * 20, w.y - r - 38, 7, i < w.life ? '#ff5a4a' : '#1f2a44'); if (!w.fall && mode !== 'menu') K.label(w.name, w.x, w.y - r - 17, 15, w === me ? '#ffd9cc' : '#fff', '#2a1a16');
}
function draw(c) {
  c.fillStyle = '#d3a25a'; c.fillRect(0, 0, K.w, K.h); const [sx, sy] = K.shakeXY(), land = mode === 'menu' && K.w > K.h * 1.2, oy = mode === 'menu' && !land ? -K.h * .2 : 0; c.save(); c.translate(K.w / 2 - cam.x + sx - (land ? K.w * .22 : 0), K.h / 2 - cam.y + sy + oy);
  // table planks
  c.strokeStyle = '#a87434'; const x0 = cam.x - K.w, x1 = cam.x + K.w, y0 = cam.y - K.h / 2 - oy; for (let i = Math.floor(y0 / 130); i * 130 < y0 + K.h; i++) for (let j = 0; j < 4; j++) { const Y = i * 130 + j * 32; c.lineWidth = j ? 2 : 6; c.beginPath(); c.moveTo(x0, Y); if (j) c.bezierCurveTo(x0 + K.w * .3, Y + 14, x0 + K.w * .6, Y - 14, x1, Y); else c.lineTo(x1, Y); c.stroke(); }
  c.lineCap = 'round'; c.strokeStyle = '#9c2f22'; c.lineWidth = 15; for (const o of [0, 28]) { c.beginPath(); c.moveTo(R0 + 70 + o, -300); c.lineTo(R0 + 110 + o, 330); c.stroke(); }
  K.circle(10, 18, R + 6, '#5c3a1a70'); K.circle(0, 0, R + 6, '#2b4a80'); K.circle(0, 0, R - 6, plate === 1 ? '#cfe6ee' : plate === 3 ? '#f1dcc0' : '#f3ead3'); c.lineWidth = 5; c.strokeStyle = '#2b4a80'; K.circle(0, 0, R - 22); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#c3c4bb'; K.circle(0, 0, R * .62); c.stroke(); K.circle(0, 0, R * .3); c.stroke();
  if (plate === 1) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = R * .8 * Math.sqrt(i / 9); K.wline(Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * d + 60, Math.sin(a) * d - 34, i); } c.stroke(); }
  if (plate === 3) { c.save(); c.rotate(spin); c.lineWidth = 9; c.strokeStyle = '#cf3f2755'; for (let i = 0; i < 6; i++) { c.rotate(K.TAU / 6); c.beginPath(); c.moveTo(50, 0); c.quadraticCurveTo(R * .5, 60, R - 40, 0); c.stroke(); } c.restore(); K.circle(0, 0, 24, '#cf3f27'); }
  if (hole()) { K.circle(0, 0, hole() + 9, '#2b4a80'); K.circle(0, 0, hole(), '#8a5a28'); K.plain(() => K.oval(0, 7, hole() * .86, hole() * .8, '#6d4419')); }
  for (let i = 0; i < 20; i++) { const a = i / 20 * K.TAU + spin; K.circle(Math.cos(a) * (R - 36), Math.sin(a) * (R - 36), 4, '#2b4a80'); }
  if (R < R0 - 2 && R > 152 && Math.sin(K.t * 8) > 0) { c.strokeStyle = '#ff6b4a'; c.lineWidth = 6; K.circle(0, 0, R + 3); c.stroke(); }
  for (const f of food) { c.save(); c.translate(f.x, f.y); c.scale(f.s, f.s); if (f.k === 'giant') { K.oval(0, 0, 14, 11, '#ff9ab8'); K.oval(-3, -3, 9, 6, '#ffc2d4', .4); K.oval(4, 3, 7, 4, '#ffd9e4', -.3); } else if (f.k === 'soy') { K.box(-9, -8, 18, 21, 5, '#4a2413'); K.box(-5, -16, 10, 9, 2, '#cf3f27'); K.box(-9, -1, 18, 8, 1, '#f6ecd4'); } else if (f.k === 'hot') { K.circle(0, 2, 15, '#5c8f1b'); K.circle(-4, -2, 9, '#9fdc3c'); K.circle(5, 0, 8, '#8bcb2d'); } else { K.oval(0, 3, 12, 10, '#d8cbb4'); K.circle(0, 0, 11, '#fff'); K.box(-5, 1, 10, 9, 2, '#1d2b24'); } c.restore(); }
  for (const w of [...W].sort((a, b) => (a.fall ? 0 : 1) - (b.fall ? 0 : 1) || a.y - b.y)) drawWrestler(c, w);
  if (sticks) { const h = Math.max(0, sticks.t), q = 1 - h / 1.15; c.save(); c.translate(sticks.x, sticks.y); c.rotate(sticks.a); c.globalAlpha = .2 + q * .35; K.plain(() => K.box(-210, -26, 420, 52, 20, '#1f2a44')); c.globalAlpha = 1; if (sticks.t < .22) { const y = Math.max(0, sticks.t) * -900; for (const o of [-13, 13]) K.box(-230, y + o - 8, 520, 16, 7, '#b8341f'); } c.restore(); }
  K.fxDraw(); c.restore();
  if (mode === 'play') { K.drawStick(); if (count > 0) { K.label(count > .5 ? S.round % 5 ? 'Ready' : 'Boss round!' : 'Shove!', K.w / 2, K.h * .3, 58, '#fff8ee', '#2a1a16'); if (plate) K.label(PLATES[plate].n + ': ' + PLATES[plate].t.toLowerCase(), K.w / 2, K.h * .3 + 56, Math.min(26, K.w / 21), '#ffe08a', '#2a1a16'); } else if (S.round < 3 && time < 11) K.label(S.round === 1 && time < 5.5 ? 'Drag to steer, let go to dash' : 'Eat rice to grow. Bigger means a stronger shove!', K.w / 2, K.h * .86, Math.min(28, K.w / 25), '#fff8ee', '#2a1a16'); }
}
menu(); K.run(update, draw);
