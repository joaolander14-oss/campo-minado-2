(() => {
'use strict';
const $ = s => document.querySelector(s);
const img = (n, cls) => `<img src="icons/${n}.png" alt=""${cls ? ` class="${cls}"` : ''}>`;

// T = total de itens espalhados; types = limite de TIPOS de item diferentes por mapa (sorteados a cada jogo)
const DIFFS = {
  facil:    { name: 'Fácil',    w: 9,  h: 9,  m: 10, T: 9,  types: 5, ice: 4,  lock: 2,  fog: 1, fogR: 1, fogEvery: 3, thief: 1, alarm: 1, tb: 2,  every: 8, k: 1, tbSec: 14, lives: 3, startShield: 1, mult: 1,   mHeavy: 1,  mGas: 1,  mSiren: 1, cComp: 2, cGold: 2,  cBlur: 2, cSpring: 1, cClock: 1, cMagnet: 1, cFrost: 1, cMyst: 1, eventEvery: 10 },
  medio:    { name: 'Médio',    w: 16, h: 16, m: 40, T: 20, types: 6, ice: 14, lock: 6,  fog: 2, fogR: 1, fogEvery: 3, thief: 3, alarm: 3, tb: 5,  every: 7, k: 2, tbSec: 12, lives: 3, startShield: 1, mult: 1,   mHeavy: 5,  mGas: 4,  mSiren: 4, cComp: 5, cGold: 6,  cBlur: 5, cSpring: 3, cClock: 3, cMagnet: 3, cFrost: 3, cMyst: 3, eventEvery: 8 },
  dificil:  { name: 'Difícil',  w: 30, h: 16, m: 99, T: 32, types: 6, ice: 30, lock: 12, fog: 3, fogR: 1, fogEvery: 3, thief: 5, alarm: 5, tb: 10, every: 6, k: 3, tbSec: 10, lives: 3, startShield: 1, mult: 1,   mHeavy: 10, mGas: 8,  mSiren: 8, cComp: 9, cGold: 10, cBlur: 8, cSpring: 6, cClock: 5, cMagnet: 5, cFrost: 5, cMyst: 5, eventEvery: 7 },
  hardcore: { name: 'Hardcore', w: 20, h: 20, m: 80, T: 18, types: 5, ice: 40, lock: 10, fog: 4, fogR: 2, fogEvery: 3, thief: 6, alarm: 6, tb: 12, every: 4, k: 3, tbSec: 8,  lives: 1, startShield: 0, mult: 2,   mHeavy: 10, mGas: 10, mSiren: 8, cComp: 5, cGold: 4,  cBlur: 10, cSpring: 3, cClock: 3, cMagnet: 5, cFrost: 5, cMyst: 4, eventEvery: 5 },
};
const MT_ICON = { heavy: 'skull', gas: 'gas', siren: 'siren' };
const MT_NAME = { heavy: 'MINA PESADA! Você perdeu 2 vidas.', gas: 'MINA DE GÁS! Uma nuvem tóxica (névoa) se espalhou.', siren: 'MINA-SIRENE! Um tremor foi disparado.' };
const CT_ICON = { spring: 'rocket', clock: 'clock', magnet: 'magnet', frost: 'ice', myst: 'question' };
const ARROWS =['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
const ITEMS = {
  life:   { icon: 'heart',     name: 'Vida extra' },
  shield: { icon: 'shield',    name: 'Escudo' },
  key:    { icon: 'key',       name: 'Chave' },
  chest:  { icon: 'chest',     name: 'Baú' },
  radar:  { icon: 'radar',     name: 'Radar',    target: true, tip: 'Clique no centro da área 5×5 a escanear' },
  wrench: { icon: 'wrench',    name: 'Desarme',  target: true, tip: 'Clique numa casa fechada para desarmar/abrir' },
  dynamite: { icon: 'dynamite', name: 'Dinamite', target: true, tip: 'Clique no centro da área 3×3 a explodir' },
  sonar:  { icon: 'sonar',     name: 'Sonar',    target: true, tip: 'Clique numa casa: conta as minas da linha e da coluna dela' },
  lupa:   { icon: 'lupa',      name: 'Lupa' },
  freeze: { icon: 'hourglass', name: 'Congelar' },
  fan:    { icon: 'fan',       name: 'Ventilador' },
};
const POOL = ['life', 'shield', 'radar', 'wrench', 'dynamite', 'sonar', 'lupa', 'freeze', 'fan', 'chest'];
const MAX_LIVES = 5;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
const HAZ = { thief: 'thief', alarm: 'siren' };

let g = null;
let diffKey = 'medio';
let flagMode = false, sound = true;
let actx = null;

/* ---------- util ---------- */
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(g.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function sfx(kind) {
  if (!sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const S = { open: [520, .04, 'triangle'], flag: [330, .06, 'square'], ice: [900, .07, 'sine'], item: [880, .18, 'triangle'], boom: [70, .5, 'sawtooth'],
      shield: [600, .25, 'sine'], radar: [400, .35, 'sine'], quake: [90, .35, 'square'], tick: [1200, .03, 'square'], win: [660, .6, 'triangle'], lose: [110, .8, 'sawtooth'], defuse: [760, .15, 'triangle'] }[kind];
    if (!S) return;
    const o = actx.createOscillator(), v = actx.createGain();
    o.type = S[2]; o.frequency.value = S[0];
    if (kind === 'item' || kind === 'win' || kind === 'radar') o.frequency.linearRampToValueAtTime(S[0] * 1.6, actx.currentTime + S[1]);
    if (kind === 'boom' || kind === 'lose') o.frequency.exponentialRampToValueAtTime(30, actx.currentTime + S[1]);
    v.gain.value = .12; v.gain.exponentialRampToValueAtTime(.001, actx.currentTime + S[1]);
    o.connect(v).connect(actx.destination); o.start(); o.stop(actx.currentTime + S[1]);
  } catch (e) {}
}
function say(text, kind = '') { const m = $('#msg'); m.textContent = text; m.className = 'msg ' + kind; }

/* ---------- novo jogo ---------- */
function newGame(key, seed, online) {
  if (key) diffKey = key;
  const d = DIFFS[diffKey];
  const N = d.w * d.h;
  g = {
    d, w: d.w, h: d.h, N, started: false, over: false, won: false, lives: d.lives,
    inv: { shield: d.startShield, radar: 0, wrench: 0, lupa: 0, freeze: 0, dynamite: 0, key: 0, sonar: 0, fan: 0 }, streak: 0, opened: 0,
    springs: 0, online: !!online, deadlineAt: 0, blackout: 0, nextEvent: d.eventEvery, lastEvent: '',
    st: { hits: 0, shield: 0, items: 0, used: 0, tbDef: 0, tbExp: 0, thief: 0, alarm: 0, locks: 0, ice: 0, stolen: 0, heavy: 0, gas: 0, siren: 0 },
    fogs: [], fogSet: new Set(), fogOff: 0, alarm: false, types: [], slots: [], hot: [], pool: [], itemList: [],
    moves: 0, nextTremor: d.every, score: 0, t0: 0, elapsed: 0, freezeUntil: 0, target: null,
    rng: mulberry(seed == null ? (Math.random() * 2 ** 32) >>> 0 : seed),
    cells: Array.from({ length: N }, () => ({ m: false, o: false, f: false, det: false, ex: false, item: null, ice: false, lock: false, haz: null, mt: null, ct: null, bo: 0, arrow: '', tb: 0, tbT: 0, saved: false })),
    nb: [], els: [],
  };
  for (let i = 0; i < N; i++) {
    const x = i % g.w, y = (i / g.w) | 0, l = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < g.w && ny < g.h) l.push(ny * g.w + nx);
    }
    g.nb.push(l);
  }
  // limite de tipos: só alguns tipos de item existem neste mapa
  g.types = shuffle(POOL.slice()).slice(0, d.types);
  g.itemList = [];
  const share = Math.floor(d.T / d.types);
  g.types.forEach(t => { for (let n = 0; n < share; n++) g.itemList.push(t); });
  while (g.itemList.length < d.T) g.itemList.push(g.types[Math.floor(g.rng() * g.types.length)]);
  g.hot = g.types.filter(t => !['life', 'chest', 'shield'].includes(t));
  g.slots = [...g.hot, ...(d.lock ? ['key'] : []), ...(g.types.includes('shield') || d.startShield ? ['shield'] : [])];
  g.pool = g.types.filter(t => t !== 'chest' && t !== 'life').concat(d.lock ? ['key'] : []);
  $('#mapItems').innerHTML = `<b>Neste mapa (${d.types} de ${POOL.length} tipos):</b> ` + g.types.map(t => `<span title="${ITEMS[t].name}">${img(ITEMS[t].icon)}</span>`).join('') + (d.lock ? `<span title="Chave">${img('key')}</span>` : '');
  const b = $('#board');
  b.className = ''; b.style.gridTemplateColumns = `repeat(${g.w}, var(--cs))`;
  b.innerHTML = Array.from({ length: N }, (_, i) => `<div class="cell" data-i="${i}"></div>`).join('');
  g.els = [...b.children];
  clearTimeout(modalT); $('#modal').classList.add('hidden');
  setBanner('');
  document.querySelectorAll('#diffs button').forEach(x => x.classList.toggle('on', x.dataset.d === diffKey));
  fit();
  for (let i = 0; i < N; i++) paint(i);
  hud(); renderInv();
  say('O primeiro clique é sempre seguro.');
}

function place(first) {
  const { d } = g;
  const safe = new Set([first, ...g.nb[first]]);
  const idx = shuffle([...Array(g.N).keys()]);
  let c = 0;
  for (const i of idx) { if (c >= d.m) break; if (safe.has(i)) continue; g.cells[i].m = true; c++; }
  // variantes de mina (pesada, gás, sirene) — só se descobre ao pisar
  const mi = idx.filter(i => g.cells[i].m);
  [['heavy', d.mHeavy], ['gas', d.mGas], ['siren', d.mSiren]].forEach(([t, n]) => mi.splice(0, n).forEach(i => g.cells[i].mt = t));
  let free = idx.filter(i => !g.cells[i].m && i !== first);
  // cadeados (só em casas seguras longe do 1º clique) e chaves fora do alcance deles
  const locks = free.filter(i => !safe.has(i)).slice(0, d.lock);
  const L = new Set(locks); locks.forEach(i => g.cells[i].lock = true);
  free = free.filter(i => !L.has(i));
  const kc = free.filter(i => !g.nb[i].some(j => L.has(j)));
  const keyCells = (kc.length >= d.lock + 1 ? kc : free).slice(0, d.lock + 1);
  keyCells.forEach(i => g.cells[i].item = 'key');
  const KS = new Set(keyCells);
  free = free.filter(i => !KS.has(i));
  let p = 0;
  for (const k of g.itemList) if (p < free.length) g.cells[free[p++]].item = k;
  const rest = free.slice(p).filter(i => !safe.has(i));
  rest.splice(0, d.thief).forEach(i => g.cells[i].haz = 'thief');
  rest.splice(0, d.alarm).forEach(i => g.cells[i].haz = 'alarm');
  rest.splice(0, d.tb).forEach(i => g.cells[i].tb = 1);
  // tipos de casa: bússola, ouro, borrada
  [['compass', d.cComp], ['gold', d.cGold], ['blur', d.cBlur], ['spring', d.cSpring], ['clock', d.cClock], ['magnet', d.cMagnet], ['frost', d.cFrost], ['myst', d.cMyst]].forEach(([t, n]) => rest.splice(0, n).forEach(i => g.cells[i].ct = t));
  // nuvens de névoa: começam longe do primeiro clique e derivam pelo campo
  const fx = first % g.w, fy = (first / g.w) | 0;
  for (let n = 0; n < d.fog; n++) {
    let x = 0, y = 0;
    for (let t = 0; t < 40; t++) { x = Math.floor(g.rng() * g.w); y = Math.floor(g.rng() * g.h); if (Math.max(Math.abs(x - fx), Math.abs(y - fy)) >= 4) break; }
    const [dx, dy] = DIRS[Math.floor(g.rng() * 8)];
    g.fogs.push({ x, y, dx, dy });
  }
  g.fogOff = 0; recomputeFog();
  setBanner('☁ Nuvens de névoa vagam pelo campo: números cobertos ficam ocultos até ela passar.');
  clearTimeout(g.bannerT); g.bannerT = setTimeout(() => setBanner(''), 5000);
  let ic = 0;
  for (const i of shuffle(idx.slice())) { if (ic >= d.ice) break; if (safe.has(i) || L.has(i)) continue; g.cells[i].ice = true; ic++; }
}

/* ---------- consulta ---------- */
const num = i => { let n = 0; for (const j of g.nb[i]) if (g.cells[j].m) n++; return n; };
const known = j => { const c = g.cells[j]; return c.f || c.det || (c.o && c.m); };

/* ---------- desenho ---------- */
function paint(i) {
  const c = g.cells[i], el = g.els[i];
  let cls = 'cell', html = '';
  if (c.o) {
    cls += ' open';
    if (c.m) { cls += ' boom'; html = img('boom') + (c.mt ? img(MT_ICON[c.mt], 'badge') : ''); }
    else if (c.tb === 4) { cls += ' burnt'; html = img('boom'); }
    else {
      const n = num(i), fg = g.fogSet.has(i);
      if (fg) cls += ' fogged';
      if (c.tb === 2) { cls += ' tick'; html = img('timebomb') + (n && !fg ? `<b class="n n${n}">${n}</b>` : '') + `<span class="tbt">${Math.ceil(c.tbT / 1000)}</span>`; }
      else if (fg) { html = '<span class="q">?</span>'; }
      else {
        if (c.tb === 3) cls += ' defd';
        if (c.ct === 'blur') { const lo = Math.max(0, n - 1 + c.bo), hi = Math.min(g.nb[i].length, lo + 2); html = `<span class="rg">${lo}–${hi}</span>`; cls += ' blur'; }
        else if (n) { html = `<b class="n${n}">${n}</b>`; cls += ' n-chord'; }
        if (c.ct === 'compass' && c.arrow) { html += `<i class="arw">${c.arrow}</i>`; cls += ' compass'; }
        if (c.ct === 'gold') { html += img('coins', 'badge'); cls += ' gold'; }
        else if (CT_ICON[c.ct]) { html += img(CT_ICON[c.ct], 'badge'); cls += ' ct-' + c.ct; }
        if (c.saved) html += img('shield', 'badge');
      }
      if (c.haz && !fg) html += img(HAZ[c.haz], 'badge');
    }
  } else {
    if (g.fogSet.has(i)) cls += ' fogged';
    if (c.det) { cls += ' det'; html = img('flag'); }
    else if (c.f) { cls += ' flag'; html = img('flag'); }
    if (c.ice) { cls += ' ice'; html = img('ice'); }
    if (c.lock) { cls += ' lock'; html = img('lock'); }
    if (g.over) {
      if (c.m && !c.f && !c.det) { cls += ' reveal'; html = img('bomb'); }
      else if (c.f && !c.m) cls += ' wrong';
    }
  }
  el.className = cls; el.innerHTML = html;
}
/* névoa: nuvens que derivam e escondem os números por baixo delas */
function recomputeFog() {
  const old = g.fogSet, s = new Set();
  if (g.moves >= g.fogOff && g.moves < g.blackout) for (let i = 0; i < g.N; i++) s.add(i);
  else if (g.moves >= g.fogOff) for (const f of g.fogs) for (let dy = -g.d.fogR; dy <= g.d.fogR; dy++) for (let dx = -g.d.fogR; dx <= g.d.fogR; dx++) {
    const x = f.x + dx, y = f.y + dy; if (x >= 0 && y >= 0 && x < g.w && y < g.h) s.add(y * g.w + x);
  }
  g.fogSet = s;
  for (const i of old) if (!s.has(i)) paint(i);
  for (const i of s) if (!old.has(i)) paint(i);
}
function moveFogs() {
  for (const f of g.fogs) {
    if (g.rng() < .3) [f.dx, f.dy] = DIRS[Math.floor(g.rng() * 8)];
    f.x += f.dx; f.y += f.dy;
    if (f.x < 0 || f.x >= g.w) { f.dx = -f.dx; f.x = Math.max(0, Math.min(g.w - 1, f.x)); }
    if (f.y < 0 || f.y >= g.h) { f.dy = -f.dy; f.y = Math.max(0, Math.min(g.h - 1, f.y)); }
  }
  g.fogs = g.fogs.filter(f => !f.ttl || --f.ttl > 0);
  recomputeFog();
}
function steal(i) {
  const ks = Object.keys(g.inv).filter(k => k !== 'shield' && g.inv[k] > 0);
  pop(i, 'thief');
  if (!ks.length) { say('Um ladrão! Mas você não tinha nada para roubar.', 'info'); return; }
  const k = ks[Math.floor(g.rng() * ks.length)], n = Math.min(g.inv[k], g.d.mult > 1 ? 2 : 1);
  g.inv[k] -= n; g.st.thief++; g.st.stolen += n; sfx('flag'); renderInv();
  say(`LADRÃO! Ele roubou ${n}× ${ITEMS[k].name}!`, 'bad');
}
function pulse(list) {
  for (const j of list) { const c = g.cells[j]; if (!c.o || g.fogSet.has(j)) continue; paint(j); const el = g.els[j]; el.classList.add('pulse'); setTimeout(() => el.classList.remove('pulse'), 750); }
}
function pop(i, icon) {
  const s = document.createElement('div');
  s.className = 'pop'; s.innerHTML = img(icon);
  g.els[i].appendChild(s); setTimeout(() => s.remove(), 1000);
}
function ring(i, cells) {
  const e = g.els[i], r = document.createElement('div'), sz = (cells * 2 + 1) * (e.offsetWidth + 2);
  r.className = 'ring';
  r.style.cssText = `width:${sz}px;height:${sz}px;left:${e.offsetLeft + e.offsetWidth / 2 - sz / 2}px;top:${e.offsetTop + e.offsetHeight / 2 - sz / 2}px`;
  $('#board').appendChild(r); setTimeout(() => r.remove(), 950);
}
function setBanner(t) { const b = $('#banner'); b.textContent = t; b.classList.toggle('on', !!t); }
function hud() {
  $('#hLives').innerHTML = Array.from({ length: MAX_LIVES }, (_, i) => `<img src="icons/heart.png" class="${i < g.lives ? '' : 'lost'}" alt="">`).join('');
  let left = 0;
  for (const c of g.cells) { if (c.m) left++; if (c.f || c.det || (c.o && c.m)) left--; }
  $('#hMines').textContent = left;
  $('#hTime').textContent = Math.floor(g.elapsed / 1000);
  $('#hScore').textContent = g.score;
  $('#hCombo').textContent = 'x' + g.streak;
  const q = Math.max(0, g.nextTremor - g.moves);
  $('#hQuake').textContent = g.started ? q + (q === 1 ? ' lance' : ' lances') : g.d.every + ' lances';
  $('.quake').classList.toggle('warn', g.started && q <= 1 && !g.over);
  const ev = Math.max(0, g.nextEvent - g.moves);
  $('#hEvent').textContent = g.started ? ev + (ev === 1 ? ' lance' : ' lances') : g.d.eventEvery + ' lances';
}
function renderInv() {
  $('#inv').innerHTML = g.slots.map(k => {
    const it = ITEMS[k], n = g.inv[k], h = g.hot.indexOf(k) + 1;
    return `<button class="slot${n ? '' : ' zero'}${g.target === k ? ' sel' : ''}" data-k="${k}" title="${it.name}${it.tip ? ' — ' + it.tip : ''}">${h ? `<kbd>${h}</kbd>` : ''}${img(it.icon)}<small>${it.name}</small><span class="cnt">${n}</span></button>`;
  }).join('');
}
function fit() {
  const wide = innerWidth > 900;
  const aw = (wide ? innerWidth - 290 - 80 : innerWidth - 60);
  const ah = innerHeight - 270;
  let cs = Math.floor(Math.min(aw / g.w, 46));
  cs = Math.min(cs, Math.floor(Math.max(ah, 340) / g.h));
  document.documentElement.style.setProperty('--cs', Math.max(22, cs - 2) + 'px');
}

/* ---------- regras ---------- */
function score(n) { g.score += Math.round(n * g.d.mult); }

function collect(i) {
  const c = g.cells[i];
  if (!c.item) return;
  const k = c.item; c.item = null; score(25); sfx('item'); g.st.items += k === 'chest' ? 2 : 1;
  if (k === 'life') {
    if (g.lives < MAX_LIVES) { g.lives++; say('Vida extra! ❤', 'good'); } else { score(50); say('Vidas cheias: +50 pontos.', 'good'); }
  } else if (k === 'chest') {
    const pool = g.pool, got = [];
    for (let n = 0; n < 2; n++) { const r = pool[Math.floor(g.rng() * pool.length)]; g.inv[r]++; got.push(ITEMS[r].name); }
    say(`Baú aberto! Veio: ${got.join(' + ')}.`, 'good'); renderInv();
  } else { g.inv[k]++; say(`Você achou: ${ITEMS[k].name}!`, 'good'); renderInv(); }
  pop(i, ITEMS[k].icon);
}

let flooding = 0;
function floodOpen(start) {
  flooding++;
  try { floodOpen0(start); } finally { flooding--; }
  if (!flooding) while (g.springs > 0 && !g.over) { g.springs--; springOpen(); }
}
function springOpen() {
  const hid = [...g.cells.keys()].filter(i => { const c = g.cells[i]; return !c.o && !c.m && !c.f && !c.det && !c.ice && !c.lock; });
  if (!hid.length) return;
  const edge = hid.filter(i => g.nb[i].some(j => g.cells[j].o)), pool = edge.length ? edge : hid;
  const i = pool[Math.floor(g.rng() * pool.length)];
  floodOpen(i); pop(i, 'rocket'); say('FOGUETE! Outra casa segura foi aberta para você.', 'good');
}
function nearestMineStep(i) {   // casa-ímã: puxa a mina fechada mais próxima um passo na direção da casa
  const x = i % g.w, y = (i / g.w) | 0; let best = -1, bd = 1e9;
  g.cells.forEach((c, j) => { if (c.m && !c.o && !c.f && !c.det) { const dx = j % g.w - x, dy = ((j / g.w) | 0) - y, d = Math.max(Math.abs(dx), Math.abs(dy)); if (d >= 2 && d <= 4 && d < bd) { bd = d; best = j; } } });
  if (best < 0) return false;
  const bx = best % g.w, by = (best / g.w) | 0;
  const opts = g.nb[best].filter(j => { const c = g.cells[j]; return !c.m && !c.o && !c.f && !c.det && !c.lock && Math.max(Math.abs(j % g.w - x), Math.abs(((j / g.w) | 0) - y)) < bd; });
  if (!opts.length) return false;
  const j = opts[Math.floor(g.rng() * opts.length)];
  g.cells[best].m = false; g.cells[j].m = true; g.cells[j].mt = g.cells[best].mt; g.cells[best].mt = null;
  pulse([...g.nb[best], ...g.nb[j]]); return true;
}
function cellFx(i, c) {
  if (c.ct === 'spring') g.springs++;
  else if (c.ct === 'clock') { g.t0 = Math.min(g.t0 + 5000, performance.now()); score(20); pop(i, 'clock'); say('CASA-RELÓGIO! Você ganhou 5 segundos.', 'good'); }
  else if (c.ct === 'magnet') { const ok = nearestMineStep(i); pop(i, 'magnet'); sfx('quake'); say(ok ? 'CASA-ÍMÃ! Uma mina foi puxada na sua direção — os números mudaram.' : 'Casa-ímã: não havia mina ao alcance.', ok ? 'bad' : 'info'); }
  else if (c.ct === 'frost') {
    const x = i % g.w, y = (i / g.w) | 0, near = [...g.cells.keys()].filter(j => { const cc = g.cells[j]; return !cc.o && !cc.f && !cc.det && !cc.lock && !cc.ice && Math.max(Math.abs(j % g.w - x), Math.abs(((j / g.w) | 0) - y)) <= 3; });
    shuffle(near).slice(0, 4).forEach(j => { g.cells[j].ice = true; paint(j); });
    pop(i, 'ice'); sfx('ice'); say('CASA GÉLIDA! Casas ao redor congelaram.', 'bad');
  }
  else if (c.ct === 'myst') mystery(i);
}
function mystery(i) {
  pop(i, 'question');
  const r = Math.floor(g.rng() * 6);
  if (r === 0) { const k = g.pool[Math.floor(g.rng() * g.pool.length)]; g.inv[k]++; g.st.items++; renderInv(); say(`CAIXA MISTERIOSA: você ganhou ${ITEMS[k].name}!`, 'good'); }
  else if (r === 1) { score(200); say('CAIXA MISTERIOSA: +200 pontos!', 'good'); }
  else if (r === 2) { g.inv.shield++; renderInv(); say('CAIXA MISTERIOSA: +1 escudo!', 'good'); }
  else if (r === 3) { g.alarm = true; say('CAIXA MISTERIOSA: era uma pegadinha — tremor!', 'bad'); }
  else if (r === 4) { steal(i); }
  else { g.fogs.push({ x: i % g.w, y: (i / g.w) | 0, dx: 1, dy: 0, ttl: 4 }); recomputeFog(); say('CAIXA MISTERIOSA: uma nuvem de névoa saiu de dentro!', 'bad'); }
}
function floodOpen0(start) {
  const st = [start];
  while (st.length) {
    const i = st.pop(), c = g.cells[i];
    if (c.o || c.f || c.det || c.m) continue;
    if ((c.ice || c.lock) && i !== start) continue;
    c.ice = false; c.lock = false; c.o = true; g.opened++; score(10);
    if (c.tb === 1) { c.tb = 2; c.tbT = g.d.tbSec * 1000; setBanner('⏱ Bomba-relógio ativada! Clique nela de novo para desarmar.'); sfx('tick'); }
    collect(i);
    if (c.haz === 'thief') steal(i);
    else if (c.haz === 'alarm') { g.alarm = true; g.st.alarm++; sfx('quake'); }
    if (c.ct === 'gold') { score(100); pop(i, 'coins'); say('Casa de ouro! +100 pontos.', 'good'); }
    else if (c.ct === 'compass') c.arrow = arrowFor(i);
    else if (c.ct === 'blur') c.bo = Math.floor(g.rng() * 3) - 1;
    else if (c.ct) cellFx(i, c);
    paint(i);
    if (num(i) === 0) for (const j of g.nb[i]) st.push(j);
  }
}

function arrowFor(i) {
  const x = i % g.w, y = (i / g.w) | 0; let best = -1, bd = 1e9;
  g.cells.forEach((c, j) => { if (c.m && !c.o) { const dx = j % g.w - x, dy = ((j / g.w) | 0) - y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = j; } } });
  if (best < 0) return '';
  const ang = Math.atan2(((best / g.w) | 0) - y, best % g.w - x);
  return ARROWS[(Math.round(ang / (Math.PI / 4)) + 8) % 8];
}

function hitMine(i) {
  const c = g.cells[i]; g.streak = 0;
  const mt = c.mt;
  if (g.inv.shield > 0) {
    g.inv.shield--; c.m = false; c.mt = null; c.saved = true; sfx('shield'); g.st.shield++; g.st.used++;
    say('O escudo absorveu a explosão! Mina desarmada.', 'info');
    floodOpen(i); pulse(g.nb[i]); renderInv(); pop(i, 'shield');
    return;
  }
  const dmg = mt === 'heavy' ? 2 : 1;
  g.lives -= dmg; g.st.hits++; if (mt) g.st[mt]++;
  c.o = true; c.ex = true; c.f = false; sfx('boom');
  if (mt === 'gas') { g.fogs.push({ x: i % g.w, y: (i / g.w) | 0, dx: 0, dy: 0 }); g.fogOff = 0; }
  if (mt === 'siren') g.alarm = true;
  paint(i); if (mt === 'gas') recomputeFog(); shake();
  say(mt ? MT_NAME[mt] : (g.lives > 0 ? `BOOM! Você perdeu uma vida (${g.lives} restantes).` : 'BOOM!'), 'bad');
  if (g.lives <= 0) lose();
}

function openCell(i) {
  const c = g.cells[i];
  if (c.o || c.f || c.det) return false;
  if (c.ice) { c.ice = false; g.st.ice++; paint(i); sfx('ice'); say('O gelo rachou! Clique de novo para abrir.', 'info'); return true; }
  if (c.lock) {
    if (g.inv.key <= 0) { say('Cadeado! Precisa de uma chave (ou dinamite/desarme).', 'bad'); sfx('flag'); return false; }
    g.inv.key--; g.st.used++; g.st.locks++; c.lock = false; sfx('defuse'); say('Cadeado aberto com a chave!', 'info'); renderInv();
  }
  if (c.m) { hitMine(i); return true; }
  floodOpen(i); sfx('open');
  return true;
}

function afterMove() {
  if (g.over) { hud(); return; }
  g.moves++;
  if (g.moves % g.d.fogEvery === 0) moveFogs();
  if (g.blackout && g.moves >= g.blackout) { g.blackout = 0; recomputeFog(); say('A energia voltou.', 'info'); }
  if (g.moves >= g.nextTremor) tremor();
  if (g.moves >= g.nextEvent) fireEvent();
  checkWin();
  hud();
}

/* ---- eventos globais: de tempos em tempos algo acontece no campo todo (bom ou ruim) ---- */
const EVENTS = [
  { good: 1, run() { const k = g.pool[Math.floor(g.rng() * g.pool.length)]; g.inv[k]++; g.st.items++; renderInv(); return `🎁 AJUDA HUMANITÁRIA: caiu um item (${ITEMS[k].name}).`; } },
  { good: 1, run() { g.inv.shield++; renderInv(); return '🛡 BÊNÇÃO: +1 escudo.'; } },
  { good: 1, run() { if (g.lives < MAX_LIVES) { g.lives++; return '💚 CURA: +1 vida.'; } score(50); return '💚 CURA: vidas cheias, +50 pontos.'; } },
  { good: 1, run() { springOpen(); return '🍀 SORTE: uma casa segura foi aberta.'; } },
  { good: 0, run() { const f = { x: Math.floor(g.rng() * g.w), y: Math.floor(g.rng() * g.h), dx: 1, dy: 1, ttl: 4 }; g.fogs.push(f); recomputeFog(); return '🌫 MARÉ DE NÉVOA: uma nuvem temporária surgiu.'; } },
  { good: 0, run() { for (let n = 0; n < 3; n++) moveFogs(); return '🌬 VENTANIA: as nuvens de névoa foram arrastadas.'; } },
  { good: 0, run() { tremor(2); return '🌋 TREMOR FORTE: mais minas se moveram.'; } },
  { good: 0, run() { const h = [...g.cells.keys()].filter(j => { const c = g.cells[j]; return !c.o && !c.f && !c.det && !c.lock && !c.ice; }); shuffle(h).slice(0, Math.max(3, Math.round(g.d.ice / 5))).forEach(j => { g.cells[j].ice = true; paint(j); }); return '🥶 GELO SÚBITO: casas aleatórias congelaram.'; } },
  { good: 0, run() { const oc = g.cells.findIndex(c => c.o && !c.m); if (oc >= 0) steal(oc); return '🦹 ROUBO: um ladrão invadiu o campo.'; } },
  { good: 0, run() { g.blackout = g.moves + 4; recomputeFog(); return '🌑 APAGÃO: os números ficam ocultos por 4 lances (o ventilador resolve).'; } },
];
function fireEvent() {
  g.nextEvent = g.moves + g.d.eventEvery + Math.floor(g.rng() * 3);
  const e = EVENTS[Math.floor(g.rng() * EVENTS.length)];
  const t = e.run();
  g.lastEvent = t; sfx(e.good ? 'item' : 'quake');
  setBanner('EVENTO · ' + t); say(t, e.good ? 'good' : 'bad');
  clearTimeout(g.bannerT); g.bannerT = setTimeout(() => setBanner(''), 4500);
}
function rescueLock() {   // impede o travamento: sobraram só casas com cadeado e nenhum jeito de abrir
  if (g.inv.key > 0 || g.inv.wrench > 0 || g.inv.dynamite > 0) return;
  let locks = 0, other = 0;
  for (const c of g.cells) if (!c.m && !c.o) { if (c.lock) locks++; else other++; }
  if (locks && !other) { g.inv.key++; sfx('item'); say('Sem saída! Uma chave de emergência apareceu no seu equipamento.', 'info'); renderInv(); }
}

function tremor(extra = 0) {
  g.nextTremor = g.moves + g.d.every;
  const idx = shuffle([...Array(g.N).keys()].filter(i => { const c = g.cells[i]; return c.m && !c.o && !c.f && !c.det; }));
  let moved = 0; const touched = new Set();
  for (const i of idx) {
    if (moved >= g.d.k + extra) break;
    const opts = g.nb[i].filter(j => { const c = g.cells[j]; return !c.m && !c.o && !c.f && !c.det && !c.lock; });
    if (!opts.length) continue;
    const j = opts[Math.floor(g.rng() * opts.length)];
    g.cells[i].m = false; g.cells[j].m = true; g.cells[j].mt = g.cells[i].mt; g.cells[i].mt = null; moved++;
    g.nb[i].forEach(x => touched.add(x)); g.nb[j].forEach(x => touched.add(x));
  }
  sfx('quake'); shake();
  say(`TREMOR! ${moved} ${moved === 1 ? 'mina se moveu' : 'minas se moveram'} — confira as casas que piscam (sob a névoa você não vê!).`, 'bad');
  setBanner('⚡ Tremor! Números que mudaram estão piscando');
  clearTimeout(g.bannerT); g.bannerT = setTimeout(() => setBanner(''), 3500);
  pulse([...touched]);
}

function chord(i) {
  const c = g.cells[i];
  if (!c.o || c.m || g.fogSet.has(i) || c.ct === 'blur') return false;
  const n = num(i); if (n <= 0) return false;
  if (g.nb[i].filter(known).length !== n) return false;
  let any = false;
  for (const j of g.nb[i]) { if (!g.cells[j].o && !g.cells[j].f && !g.cells[j].det) { openCell(j); any = true; if (g.over) break; } }
  return any;
}

function defuseTb(i) {
  const c = g.cells[i];
  c.tb = 3; g.st.tbDef++; score(50); sfx('defuse'); say('Bomba-relógio desarmada! +50', 'good'); paint(i);
  if (!g.cells.some(x => x.tb === 2)) setBanner('');
}

function leftClick(i) {
  if (g.over || (g.online && !g.started)) return;
  if (g.target) return useTarget(i);
  if (flagMode) return flag(i);
  const c = g.cells[i];
  if (!g.started) { g.started = true; place(i); g.t0 = performance.now(); }
  if (c.o) {
    if (c.tb === 2) { defuseTb(i); hud(); return; }
    if (g.fogSet.has(i)) { say('A névoa esconde este número. Espere ela passar ou use o Ventilador.', 'info'); return; }
    if (chord(i)) afterMove();
    return;
  }
  if (c.f || c.det) return;
  const op = g.opened;
  if (openCell(i)) {
    if (g.opened > op && g.streak >= 0) { g.streak++; if (g.streak >= 3) { const b = Math.min(g.streak, 10) * 2; score(b); } }
    afterMove();
  }
}

function flag(i) {
  if (g.over || (g.online && !g.started)) return;
  const c = g.cells[i];
  if (c.o || c.det) return;
  c.f = !c.f; sfx('flag'); paint(i); hud();
}

function checkWin() {
  if (g.over) return;
  if (g.alarm) { g.alarm = false; say('ALARME! Um tremor extra foi disparado.', 'bad'); tremor(); }
  rescueLock();
  if (g.cells.every(c => c.m || c.o)) win();
}

function stats() { return `Tempo: ${Math.floor(g.elapsed / 1000)}s   ·   Pontos: ${g.score}   ·   Vidas: ${g.lives}`; }

function win() {
  g.over = g.won = true;
  g.elapsed = performance.now() - g.t0;
  g.cells.forEach(c => { if (c.m && !c.o) { c.f = true; } });
  const bonus = g.lives * 150 + Math.max(0, 300 - Math.floor(g.elapsed / 1000)) * 2;
  score(bonus);
  g.els.forEach((_, i) => paint(i)); hud(); sfx('win'); setBanner('');
  if (g.online) { window.MP && MP.localEnd({ win: true, time: Math.round(g.elapsed), stats: g.st, score: g.score }); return; }
  const key = 'cm2_best_' + diffKey, t = Math.floor(g.elapsed / 1000), best = +localStorage.getItem(key) || 0;
  let rec = '';
  if (!best || t < best) { localStorage.setItem(key, t); rec = '\n★ Novo recorde de tempo!'; } else rec = `\nMelhor tempo: ${best}s`;
  endModal('trophy', 'Campo limpo!', `${stats()}\nBônus: +${bonus}${rec}`);
}
function lose() {
  g.over = true; sfx('lose'); setBanner('');
  g.els.forEach((_, i) => paint(i)); hud();
  if (g.online) { window.MP && MP.localEnd({ win: false, time: null, stats: g.st, score: g.score }); return; }
  endModal('skull', 'Fim de jogo', stats());
}
function forceDNF() { if (!g.over) lose(); }
function goOnline() {
  if (!g.online || g.started) return;
  g.started = true;
  const s = (g.h >> 1) * g.w + (g.w >> 1);
  place(s); g.t0 = performance.now();
  floodOpen(s); sfx('open'); say('VALENDO! Limpe o campo o mais rápido possível.', 'good');
  checkWin(); hud();
}
function progress() {
  let o = 0; for (const c of g.cells) if (c.o && !c.m) o++;
  return { p: o / Math.max(1, g.N - g.d.m), lives: Math.max(0, g.lives), over: g.over };
}
let modalT = 0;
function endModal(icon, title, text) {
  clearTimeout(modalT);
  modalT = setTimeout(() => {
    $('#mIcon').src = `icons/${icon}.png`; $('#mTitle').textContent = title; $('#mText').textContent = text;
    $('#modal').classList.remove('hidden');
  }, 700);
}
function shake() { const b = $('#board'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }

/* ---------- itens ---------- */
function useItem(k) {
  if (g.over) return;
  const it = ITEMS[k];
  if (k === 'shield') { say('O escudo é ativado sozinho quando você pisar numa mina.', 'info'); return; }
  if (k === 'key') { say('A chave é usada sozinha quando você clica num cadeado.', 'info'); return; }
  if (!g.inv[k]) { say(`Você não tem ${it.name}.`, 'bad'); return; }
  if (!g.started) { say('Faça o primeiro clique antes de usar itens.', 'info'); return; }
  if (it.target) {
    g.target = g.target === k ? null : k;
    $('#board').classList.toggle('targeting', !!g.target);
    renderInv(); say(g.target ? it.tip + ' (Esc cancela)' : '', 'info');
    return;
  }
  if (k === 'lupa') {
    const hid = [...g.cells.keys()].filter(i => { const c = g.cells[i]; return !c.o && !c.m && !c.f && !c.det && !c.ice && !c.lock; });
    if (!hid.length) { say('Não há casas seguras para revelar.', 'bad'); return; }
    const edge = hid.filter(i => g.nb[i].some(j => g.cells[j].o));
    const pool = edge.length ? edge : hid;
    const i = pool[Math.floor(g.rng() * pool.length)];
    g.inv.lupa--; g.st.used++; floodOpen(i); sfx('open'); pop(i, 'lupa'); say('A lupa revelou uma casa segura.', 'good');
    renderInv(); checkWin(); hud();
  } else if (k === 'fan') {
    if (!g.fogSet.size) { say('Não há névoa no campo agora.', 'info'); return; }
    g.inv.fan--; g.st.used++; g.fogOff = g.moves + 12; recomputeFog(); sfx('radar');
    say('O ventilador soprou a névoa para longe por 12 lances!', 'good'); renderInv();
  } else if (k === 'freeze') {
    g.inv.freeze--; g.st.used++; g.freezeUntil = Math.max(performance.now(), g.freezeUntil) + 10000;
    g.nextTremor += 4; sfx('shield'); $('#board').classList.add('frozen');
    say('Tempo congelado por 10s e o tremor foi adiado em 4 lances.', 'info');
    renderInv(); hud();
  }
}

function useTarget(i) {
  const k = g.target, c = g.cells[i];
  if (k === 'radar') {
    const x = i % g.w, y = (i / g.w) | 0; let n = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
      const j = ny * g.w + nx, cc = g.cells[j];
      if (cc.m && !cc.o) { cc.det = true; cc.f = false; n++; paint(j); }
    }
    g.inv.radar--; g.st.used++; sfx('radar'); ring(i, 2);
    say(n ? `Radar: ${n} ${n === 1 ? 'mina detectada e travada' : 'minas detectadas e travadas'}.` : 'Radar: nenhuma mina nessa área.', n ? 'good' : 'info');
    score(n * 15);
  } else if (k === 'sonar') {
    const x = i % g.w, y = (i / g.w) | 0; let row = 0, col = 0; const hl = [];
    for (let t = 0; t < g.w; t++) { const j = y * g.w + t; hl.push(j); if (g.cells[j].m && !g.cells[j].o) row++; }
    for (let t = 0; t < g.h; t++) { const j = t * g.w + x; hl.push(j); if (g.cells[j].m && !g.cells[j].o) col++; }
    g.inv.sonar--; g.st.used++; sfx('radar');
    hl.forEach(j => g.els[j].classList.add('sonar')); setTimeout(() => hl.forEach(j => g.els[j].classList.remove('sonar')), 2500);
    say(`Sonar: ${row} ${row === 1 ? 'mina' : 'minas'} na linha ${y + 1} e ${col} na coluna ${x + 1} (ainda fechadas).`, 'good');
    setBanner(`🔭 Linha ${y + 1}: ${row}   ·   Coluna ${x + 1}: ${col}`);
    clearTimeout(g.bannerT); g.bannerT = setTimeout(() => setBanner(''), 6000);
  } else if (k === 'dynamite') {
    const area = [i, ...g.nb[i]]; let mines = 0;
    area.forEach(j => { const cc = g.cells[j]; if (cc.o) return; cc.ice = false; cc.lock = false; cc.f = false; cc.det = false; if (cc.m) { cc.m = false; cc.mt = null; mines++; } });
    g.inv.dynamite--; g.st.used++; sfx('boom'); shake(); ring(i, 1);
    area.forEach(j => { if (!g.cells[j].o) floodOpen(j); });
    score(mines * 30); pulse(area.flatMap(j => g.nb[j]));
    say(`BOOM controlado! ${mines} ${mines === 1 ? 'mina destruída' : 'minas destruídas'}.`, 'good');
  } else if (k === 'wrench') {
    if (c.o) { say('Escolha uma casa fechada.', 'bad'); return; }
    if (c.f || c.det) { say('Retire a bandeira primeiro.', 'bad'); return; }
    c.ice = false; c.lock = false;
    if (c.m) { c.m = false; c.mt = null; g.inv.wrench--; g.st.used++; score(40); sfx('defuse'); say('Mina desarmada com sucesso!', 'good'); floodOpen(i); pulse(g.nb[i]); }
    else { floodOpen(i); sfx('open'); say('Sem mina aqui — o kit foi poupado.', 'info'); }
  }
  if (!g.inv[k]) { g.target = null; $('#board').classList.remove('targeting'); }
  renderInv(); checkWin(); hud();
}

/* ---------- relógio ---------- */
setInterval(() => {
  if (!g || !g.started || g.over) return;
  const now = performance.now();
  g.elapsed = now - g.t0;
  if (g.online && g.deadlineAt) {
    const left = Math.ceil((g.deadlineAt - now) / 1000);
    if (left <= 0) { forceDNF(); return; }
    setBanner(`⏳ Alguém já terminou! Prazo para você: ${left}s`);
  }
  const frozen = now < g.freezeUntil;
  $('#board').classList.toggle('frozen', frozen);
  for (let i = 0; i < g.N; i++) {
    const c = g.cells[i];
    if (c.tb !== 2) continue;
    if (!frozen) c.tbT -= 100;
    if (c.tbT <= 0) {
      c.tb = 4; g.lives--; g.st.tbExp++; sfx('boom'); shake(); paint(i);
      say('A bomba-relógio explodiu! Você perdeu uma vida.', 'bad');
      if (!g.cells.some(x => x.tb === 2)) setBanner('');
      if (g.lives <= 0) { lose(); return; }
    } else {
      const t = g.els[i].querySelector('.tbt'); if (t) t.textContent = Math.ceil(c.tbT / 1000);
    }
  }
  hud();
}, 100);

/* ---------- entrada ---------- */
const board = $('#board');
let lp = null, lpI = -1, lpFired = false;
const cellOf = e => { const el = e.target.closest('.cell'); return el ? +el.dataset.i : -1; };
board.addEventListener('contextmenu', e => e.preventDefault());
board.addEventListener('pointerdown', e => {
  const i = cellOf(e); if (i < 0 || !g) return;
  if (e.pointerType === 'touch') { lpI = i; lpFired = false; lp = setTimeout(() => { lp = null; lpFired = true; if (!g.over && !g.target) flag(i); }, 420); return; }
  if (e.button === 2) flag(i);
  else if (e.button === 1) { e.preventDefault(); if (!g.over && g.started && chord(i)) afterMove(); }
  else if (e.button === 0) leftClick(i);
});
board.addEventListener('pointerup', e => {
  if (e.pointerType !== 'touch') return;
  if (lp) { clearTimeout(lp); lp = null; leftClick(lpI); }
});
board.addEventListener('pointercancel', () => { clearTimeout(lp); lp = null; });
board.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && lp && cellOf(e) !== lpI) { clearTimeout(lp); lp = null; } });

$('#inv').addEventListener('click', e => { const b = e.target.closest('.slot'); if (b) useItem(b.dataset.k); });
$('#diffs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (busy()) return say('Há uma corrida online em andamento.', 'bad'); newGame(b.dataset.d); });
const busy = () => window.MP && MP.playing && g && g.online && !g.over;
$('#bNew').onclick = () => { if (busy()) return say('Há uma corrida online em andamento.', 'bad'); newGame(); };
$('#mAgain').onclick = () => newGame();
$('#bFlag').onclick = () => toggleFlagMode();
$('#bSnd').onclick = () => { sound = !sound; $('#bSnd').textContent = 'Som: ' + (sound ? 'ligado' : 'desligado'); };
function toggleFlagMode() { flagMode = !flagMode; $('#bFlag').classList.toggle('on', flagMode); say(flagMode ? 'Modo bandeira: cada clique marca/desmarca.' : '', 'info'); }
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (g.target) { g.target = null; board.classList.remove('targeting'); renderInv(); say(''); } return; }
  const k = e.key.toLowerCase();
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (k === 'n') { if (!busy()) newGame(); }
  else if (k === 'f') toggleFlagMode();
  else if (/^[1-9]$/.test(e.key) && g.hot[+e.key - 1]) useItem(g.hot[+e.key - 1]);
});
addEventListener('resize', () => g && fit());

/* ---------- debug/teste ---------- */
window.CM2 = {
  get g() { return g; }, newGame, leftClick, progress, forceDNF, go: goOnline, DIFFS,
  startOnline(d, seed) { newGame(d, seed, true); },
  setDeadline(ms) { if (g) g.deadlineAt = performance.now() + ms; }, flag, useItem, useTarget, tremor, afterMove,
  solve() { for (let i = 0; i < g.N && !g.over; i++) { const c = g.cells[i]; if (!c.m && !c.o) { c.f = false; c.det = false; c.ice = false; c.lock = false; g.fogOff = 1e9; g.fogSet = new Set(); leftClick(i); } } },
};

newGame('medio');
})();
