// Snake Showdown: a typing rail-shooter for kids. Plain canvas 2D, no dependencies, works offline after load.
import { WORLDS, SNAKE_COLORS, FINGER, FINGER_COLORS, FINGER_NAMES } from './levels.js';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
}
window.addEventListener('resize', resize); resize();

// ---------- save data (try/catch: private windows can throw) ----------
const KEY = 'snake-showdown-v1';
const save = { stars: {}, best: {}, settings: { sound: true, speed: 1, upper: false, hints: true, unlockAll: false, voice: true } };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { Object.assign(save.stars, s.stars || {}); Object.assign(save.best, s.best || {}); Object.assign(save.settings, s.settings || {}); } } catch (e) { /* no storage */ }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
const lk = (w, l) => `${w}-${l}`;
function unlocked(w, l) {
  if (save.settings.unlockAll || (w === 0 && l === 0)) return true;
  if (l > 0) return (save.stars[lk(w, l - 1)] || 0) > 0;
  return (save.stars[lk(w - 1, WORLDS[w - 1].levels.length - 1)] || 0) > 0;
}
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

// ---------- sound: real CC0 samples (Kenney), decoded on first use ----------
let AC = null; const BUF = {};
const SFX = ['shot', 'pop', 'word', 'miss', 'star', 'win', 'hurt', 'click', 'boss', 'bubble'];
function audioInit() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  for (const n of SFX) fetch(`sfx/${n}.ogg`).then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(d => { BUF[n] = d; }).catch(() => {});
}
// ---------- read-aloud guide: a recorded voice says each letter with its finger, and reads each word (for kids who can't read yet) ----------
const VBUF = {}; let vSrc = null;
const vkey = w => (w.length === 1 ? 'l_' + w : 'w_' + w.replace(/ /g, '_'));
function speak(key) {
  if (!save.settings.sound || save.settings.voice === false || !AC) return;
  const go = d => { try { if (vSrc) vSrc.stop(); } catch (e) { /* already stopped */ }
    const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = d; g.gain.value = 1; s.connect(g).connect(AC.destination); s.start(); vSrc = s; };
  if (VBUF[key]) return go(VBUF[key]);
  fetch(`voice/${key}.ogg`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject())).then(b => AC.decodeAudioData(b)).then(d => { VBUF[key] = d; go(d); }).catch(() => {});
}
function play(n, vol = 0.6, rate = 1) {
  if (!save.settings.sound || !AC || !BUF[n]) return;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = BUF[n]; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g).connect(AC.destination); s.start();
}

// ---------- helpers ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
const FONT = '"Baloo 2", "Comic Sans MS", "Trebuchet MS", system-ui, sans-serif';
const show = ch => (save.settings.upper ? ch.toUpperCase() : ch);

// ---------- state ----------
let mode = 'title'; // title | map | intro | play | result | settings | pause
let t = 0, last = performance.now();
let mapSel = { w: 0, l: 0 };
let G = null; // current level run
const parts = []; // particles
let toast = null;

function startLevel(w, l) {
  const L = WORLDS[w].levels[l];
  const sp = L.speed * save.settings.speed;
  G = {
    w, l, L, boss: !!L.boss, travel: 0, snakes: [], shots: [], queue: [], spawnT: 1.6, shields: 3, lost: 0,
    good: 0, bad: 0, typedChars: 0, start: 0, time: 0, done: 0, target: null, flashKey: null, flashT: 0, shake: 0, sp,
  };
  if (G.boss) {
    G.snakes.push(makeSnake(shuffle(L.pool).slice(0, L.n), true));
  } else {
    let q = []; while (q.length < L.n) q = q.concat(shuffle(L.pool)); G.queue = q.slice(0, L.n);
  }
  mode = 'intro'; G.introT = 0;
}

function makeSnake(words, boss = false) {
  const c = pick(SNAKE_COLORS);
  return {
    words: Array.isArray(words) ? words : [words], wi: 0, typed: 0, boss, X: boss ? 0 : rnd(-0.85, 0.85), z: boss ? 16 : 14,
    phase: rnd(0, 6), c, state: 'come', st: 0, hp: Array.isArray(words) ? words.length : 1,
  };
}
const word = s => s.words[s.wi];

// time for a snake to cross from far to near, in seconds: easy levels are slow; long words get extra time
function approachTime(s) {
  const len = word(s).length;
  const base = s.boss ? 13 : 9;
  return (base / G.sp) * (1 + 0.12 * (len - 1));
}

// ---------- input ----------
const KB = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
function onChar(ch) {
  audioInit();
  if (mode === 'title') { play('click'); mode = 'map'; return; }
  if (mode !== 'play') return;
  ch = ch.toLowerCase();
  if (!/^[a-z ]$/.test(ch)) return;
  let s = G.target && G.snakes.includes(G.target) && G.target.state === 'come' ? G.target : null;
  if (!s) {
    const c = G.snakes.filter(x => x.state === 'come' && word(x)[x.typed] === ch).sort((a, b) => a.z - b.z);
    s = c[0] || null;
    if (s) G.target = s;
  }
  if (s && word(s)[s.typed] === ch) {
    s.typed++; G.good++; G.typedChars++;
    fire(s, s.typed === word(s).length);
    play('shot', 0.45, 1 + s.typed * 0.04);
    if (s.typed === word(s).length) wordDone(s);
  } else {
    G.bad++; play('miss', 0.35); { const k = s ? word(s)[s.typed] : nextHint(); if (k && G.sayT <= 0) { speak(k === ' ' ? 'p_space' : 'l_' + k); G.sayT = 1.4; } } G.flashKey = s ? word(s)[s.typed] : nextHint(); G.flashT = 0.6;
    if (s) s.wobble = 0.4;
  }
}
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (mode === 'play') { mode = 'pause'; play('click'); } else if (mode === 'pause') mode = 'play'; else if (mode === 'settings' || mode === 'result' || mode === 'intro') mode = 'map'; return; }
  if (mode === 'map') { mapKey(e); return; }
  if (mode === 'intro' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); beginPlay(); return; }
  if (mode === 'result' && e.key === 'Enter') { resultNext(); return; }
  if (mode === 'pause' && e.key === 'Enter') { mode = 'play'; return; }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { if (e.key === ' ') e.preventDefault(); onChar(e.key); }
});
function beginPlay() { audioInit(); play('click'); mode = 'play'; G.said = null; if (G.boss) { play('boss', 0.6); speak('x_3'); G.sayT = 1.6; } }

// buttons: rebuilt each frame by the drawing code, hit-tested on pointer down
let buttons = [];
function button(x, y, w, h, fn, id) { buttons.push({ x, y, w, h, fn, id }); }
cv.addEventListener('pointerdown', e => {
  audioInit();
  const x = e.clientX, y = e.clientY;
  for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return; } }
  if (mode === 'title') onChar('x');
});

// ---------- gameplay ----------
function fire(s, final) {
  const lx = W / 2, ly = kbTop() - 30;
  G.shots.push({ s, x0: lx, y0: ly, t: 0, final });
}
function wordDone(s) {
  G.target = null; G.done += s.boss ? 0 : 1;
  if (s.boss) {
    s.hp--; s.wi++; s.typed = 0; play('word', 0.7);
    if (s.wi >= s.words.length) { s.state = 'bubbled'; s.st = 0; G.done = 1; play('bubble', 0.8); burst(s.sx, s.sy, 40, true); }
    else { s.knock = 1; s.z = Math.min(16, s.z + 4); burst(s.sx, s.sy, 14, false); }
  } else { s.state = 'bubbled'; s.st = 0; play('word', 0.6); }
}
function bite(s) {
  G.shields--; G.lost++; G.shake = 0.4; play('hurt', 0.7);
  toast = { text: pick(['Hiss!', 'Sssneaky!', 'Oops!']), t: 0 };
  if (s.boss) { s.z = 10; s.typed = 0; G.target = null; }
  else { s.state = 'leave'; s.st = 0; if (G.target === s) G.target = null; G.done++; }
  if (G.shields <= 0) finish(false);
}
function finish(won) {
  const acc = G.good / Math.max(1, G.good + G.bad);
  const mins = Math.max(G.time, 1) / 60, wpm = (G.typedChars / 5) / mins;
  let stars = 0;
  if (won) stars = acc >= 0.9 && G.lost === 0 ? 3 : acc >= 0.75 && G.lost <= 1 ? 2 : 1;
  G.result = { won, acc, wpm, stars, prev: save.stars[lk(G.w, G.l)] || 0 };
  if (won) speak(pick(['x_0', 'x_1', 'x_2']));
  if (won) {
    save.stars[lk(G.w, G.l)] = Math.max(G.result.prev, stars);
    const b = save.best[lk(G.w, G.l)]; if (!b || wpm > b) save.best[lk(G.w, G.l)] = Math.round(wpm);
    persist(); play('win', 0.7);
    for (let i = 0; i < stars; i++) setTimeout(() => play('star', 0.6, 1 + i * 0.12), 500 + i * 380);
  }
  mode = 'result'; G.resT = 0;
}
function resultNext() {
  const { w, l } = G;
  if (!G.result.won) { startLevel(w, l); return; }
  let nw = w, nl = l + 1; if (nl >= WORLDS[w].levels.length) { nw++; nl = 0; }
  if (nw >= WORLDS.length) { mode = 'map'; return; }
  mapSel = { w: nw, l: nl }; startLevel(nw, nl);
}

function update(dt) {
  t += dt;
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.t > p.life) parts.splice(i, 1); }
  if (toast) { toast.t += dt; if (toast.t > 1.2) toast = null; }
  if (mode === 'intro') G.introT += dt;
  if (mode === 'result') G.resT += dt;
  if (mode !== 'play') return;
  // read aloud the snake the child should type next, once per word (the voice waits until the previous line had time to finish)
  G.sayT = Math.max(0, (G.sayT || 0) - dt);
  { const s = G.target && G.target.state === 'come' ? G.target : G.snakes.filter(x => x.state === 'come').sort((a, b) => a.z - b.z)[0];
    if (s && s.typed === 0 && G.sayT <= 0) { const k = (s.id ?? (s.id = Math.random())) + ':' + s.wi; if (G.said !== k) { G.said = k; speak(vkey(word(s))); G.sayT = 1.1; } } }
  G.time += dt; G.travel += dt * 3.2; G.flashT = Math.max(0, G.flashT - dt); G.shake = Math.max(0, G.shake - dt);
  // spawn
  if (!G.boss && G.queue.length) {
    G.spawnT -= dt;
    const alive = G.snakes.filter(s => s.state === 'come').length;
    const longest = Math.max(...G.L.pool.map(w => w.length));
    const maxAlive = longest > 6 ? 2 : G.w === 0 ? 2 : G.w < 3 ? 3 : 4;
    if (G.spawnT <= 0 && alive < maxAlive) {
      // avoid two live snakes starting with the same letter (keeps targeting obvious for kids)
      const used = new Set(G.snakes.filter(s => s.state === 'come').map(s => word(s)[0]));
      let i = G.queue.findIndex(w => !used.has(w[0])); if (i < 0) i = 0;
      const w = G.queue.splice(i, 1)[0];
      const sn = makeSnake(w); const lanes = shuffle([-0.8, -0.27, 0.27, 0.8]);
      const taken = G.snakes.filter(s => s.state === 'come').map(s => s.X);
      sn.X = lanes.find(L => taken.every(x => Math.abs(x - L) > 0.3)) ?? lanes[0];
      G.snakes.push(sn); G.spawnT = 2.4 / G.sp;
    }
  }
  for (const s of G.snakes) {
    s.st += dt; s.wobble = Math.max(0, (s.wobble || 0) - dt); s.knock = Math.max(0, (s.knock || 0) - dt * 2);
    if (s.state === 'come') {
      const T = approachTime(s); const zNear = 1.7, zFar = s.boss ? 16 : 14;
      s.z -= ((zFar - zNear) / T) * dt;
      if (s.z <= zNear) bite(s);
    }
  }
  G.snakes = G.snakes.filter(s => !((s.state === 'bubbled' && s.st > 1.6) || (s.state === 'leave' && s.st > 1.2)));
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const sh = G.shots[i]; sh.t += dt / 0.16;
    if (sh.t >= 1) { G.shots.splice(i, 1); const s = sh.s; if (s.sx != null) burst(s.sx, s.sy - 10, sh.final ? 22 : 6, sh.final); if (sh.final) play('pop', 0.6); }
  }
  if (mode === 'play' && G.shields > 0) {
    const left = G.boss ? (G.snakes[0] && G.snakes[0].state === 'come' ? 1 : 0) : G.queue.length + G.snakes.filter(s => s.state === 'come').length;
    if (left === 0 && G.snakes.length === 0) finish(true);
  }
}
function burst(x, y, n, big) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), v = rnd(60, big ? 320 : 160);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 120, t: 0, life: rnd(0.5, 1.1), r: rnd(3, big ? 10 : 6), c: pick(['#ffffff', '#bdf3ff', '#ffe58f', '#ffc2e2']) });
  }
}
function nextHint() {
  if (!G) return null;
  const s = G.target && G.target.state === 'come' ? G.target : G.snakes.filter(x => x.state === 'come').sort((a, b) => a.z - b.z)[0];
  return s ? word(s)[s.typed] : null;
}

// ---------- drawing: world ----------
const horizon = () => H * 0.34;
function kbTop() { return H - kbH(); }
function kbH() { return clamp(H * 0.24, 120, 220); }
function proj(X, z) { const y0 = horizon(), K = (kbTop() - y0) * 1.15; const s = K / z; return { x: W / 2 + X * s * (W / H) * 0.55, y: y0 + s * 0.85, s }; }

function drawWorld(wi, travel) {
  const Wd = WORLDS[wi], y0 = horizon();
  let g = ctx.createLinearGradient(0, 0, 0, y0); g.addColorStop(0, Wd.sky[0]); g.addColorStop(1, Wd.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, y0 + 2);
  // sun and clouds
  ctx.fillStyle = 'rgba(255,255,220,0.9)'; ctx.beginPath(); ctx.arc(W * 0.82, y0 * 0.38, Math.min(W, H) * 0.06, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) { const x = ((i * 0.31 + t * 0.008 * (1 + i * 0.3)) % 1.2 - 0.1) * W, y = y0 * (0.2 + i * 0.13); cloud(x, y, 0.6 + i * 0.15); }
  // far hills
  ctx.fillStyle = shade(Wd.ground, -0.25);
  ctx.beginPath(); ctx.moveTo(0, y0); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y0 - 30 - 22 * Math.sin(x * 0.008 + wi) - 14 * Math.sin(x * 0.021)); ctx.lineTo(W, y0); ctx.fill();
  if (wi === 4) { ctx.fillStyle = '#8a5a44'; ctx.beginPath(); ctx.moveTo(W * 0.18, y0); ctx.lineTo(W * 0.3, y0 - H * 0.16); ctx.lineTo(W * 0.36, y0 - H * 0.16); ctx.lineTo(W * 0.5, y0); ctx.fill(); ctx.fillStyle = '#ff7a3d'; ctx.beginPath(); ctx.arc(W * 0.33, y0 - H * 0.165, 10 + 3 * Math.sin(t * 3), 0, 7); ctx.fill(); }
  // ground
  g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, shade(Wd.ground, -0.1)); g.addColorStop(1, Wd.ground);
  ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
  // the path (a road to the horizon) with scrolling stripes = forward motion on rails
  const a = proj(-1.15, 40), b = proj(1.15, 40), c = proj(1.15, 1.2), d = proj(-1.15, 1.2);
  ctx.fillStyle = Wd.path; ctx.beginPath(); ctx.moveTo(a.x, y0); ctx.lineTo(b.x, y0); ctx.lineTo(c.x, H); ctx.lineTo(d.x, H); ctx.fill();
  for (let k = 0; k < 40; k++) {
    const z = 1.2 + ((k * 1.2 - travel) % 48 + 48) % 48; if (z > 40) continue;
    for (const X of [-1.18, 1.18]) { const p = proj(X, z); ctx.fillStyle = shade(Wd.path, -0.3); ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * 0.05, p.s * 0.025, 0, 0, 7); ctx.fill(); }
    if (k % 3 === 0) { const p = proj(((k * 37) % 9 - 4) * 0.18, z + 0.6); ctx.fillStyle = shade(Wd.path, -0.15); ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * 0.03, p.s * 0.012, 0, 0, 7); ctx.fill(); }
  }
  // trees and bushes on both sides, far to near
  const items = [];
  for (let k = 0; k < 16; k++) for (const side of [-1, 1]) {
    const z = 1.0 + ((k * 3 + (side > 0 ? 1.5 : 0) - travel) % 48 + 48) % 48;
    items.push({ z, X: side * (1.9 + ((k * 7) % 5) * 0.45), kind: (k + (side > 0 ? 1 : 0)) % 3 });
  }
  items.sort((p, q) => q.z - p.z);
  for (const it of items) { if (it.z > 40 || it.z < 0.9) continue; const p = proj(it.X, it.z); tree(p.x, p.y, p.s, it.kind, Wd, clamp((40 - it.z) / 8, 0, 1)); }
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = v => clamp(Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f), 0, 255);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
function cloud(x, y, k) { const r = 22 * k * Math.max(0.7, W / 1200); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + r, y - r * 0.4, r * 1.2, 0, 7); ctx.arc(x + r * 2.1, y, r, 0, 7); ctx.fill(); }
function tree(x, y, s, kind, Wd, alpha) {
  ctx.globalAlpha = alpha; const h = s * 0.9;
  if (kind === 2) { ctx.fillStyle = shade(Wd.leaf, 0.1); ctx.beginPath(); ctx.ellipse(x, y - h * 0.12, h * 0.28, h * 0.16, 0, 0, 7); ctx.fill(); }
  else {
    ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x - h * 0.04, y - h * 0.55, h * 0.08, h * 0.55);
    ctx.fillStyle = Wd.leaf;
    if (kind === 0) { ctx.beginPath(); ctx.arc(x, y - h * 0.68, h * 0.26, 0, 7); ctx.arc(x - h * 0.18, y - h * 0.55, h * 0.18, 0, 7); ctx.arc(x + h * 0.18, y - h * 0.55, h * 0.18, 0, 7); ctx.fill(); }
    else { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.55; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * h * 0.2, y - h * 0.58 + Math.sin(a) * h * 0.1, h * 0.26, h * 0.07, a, 0, 7); ctx.fill(); } }
  }
  ctx.globalAlpha = 1;
}

// ---------- drawing: snakes ----------
function drawSnake(s) {
  let z = s.z; if (s.state === 'leave') z = s.z + s.st * 10;
  const sway = Math.sin(t * 1.6 + s.phase) * (s.boss ? 0.2 : 0.25);
  const dz = 1.25 + (z - 1.7) * 0.3; const p = proj((s.X + sway * 0.6) * 1.7, dz); const scale = Math.max(p.s * (s.boss ? 0.7 : 0.5), s.boss ? 60 : 34) * (1 - (s.knock || 0) * 0.2);
  const hx = p.x + (s.wobble ? Math.sin(t * 60) * 6 : 0), hy = p.y - scale * 0.35;
  s.sx = hx; s.sy = hy;
  let alpha = 1, lift = 0;
  if (s.state === 'bubbled') { lift = ease(s.st / 1.6) * H * 0.45; alpha = 1 - clamp((s.st - 1.0) / 0.6, 0, 1); }
  if (s.state === 'leave') alpha = 1 - clamp(s.st / 1.2, 0, 1);
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(0, -lift);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, scale * 0.7, scale * 0.12, 0, 0, 7); ctx.fill();
  // body: segments curling behind the head
  const segs = s.boss ? 6 + s.hp * 2 : 9;
  for (let i = segs; i >= 1; i--) {
    const f = i / segs, bx = hx + Math.sin(t * 4 + s.phase + i * 0.8) * scale * 0.32 * f - scale * 0.15 * f, by = hy + scale * 0.08 * i + Math.cos(i * 0.6) * scale * 0.05;
    const r = scale * (0.2 - f * 0.08);
    ctx.fillStyle = i % 2 ? s.c[0] : s.c[1]; ctx.beginPath(); ctx.arc(bx, by, Math.max(2, r), 0, 7); ctx.fill();
  }
  // head
  const r = scale * 0.24;
  ctx.fillStyle = s.c[0]; ctx.beginPath(); ctx.ellipse(hx, hy, r * 1.15, r, 0, 0, 7); ctx.fill();
  if (s.boss) { ctx.fillStyle = '#ffd700'; ctx.beginPath(); const cy = hy - r * 0.95; ctx.moveTo(hx - r * 0.6, cy + r * 0.3); for (let i = 0; i < 5; i++) ctx.lineTo(hx - r * 0.6 + i * r * 0.3, cy - (i % 2 ? 0 : r * 0.35)); ctx.lineTo(hx + r * 0.6, cy + r * 0.3); ctx.fill(); }
  // big friendly eyes (sleepy when bubbled)
  for (const side of [-1, 1]) {
    const ex = hx + side * r * 0.45, ey = hy - r * 0.25;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, r * 0.3, 0, 7); ctx.fill();
    if (s.state === 'bubbled') { ctx.strokeStyle = '#333'; ctx.lineWidth = Math.max(1.5, r * 0.06); ctx.beginPath(); ctx.arc(ex, ey, r * 0.15, 0.2, Math.PI - 0.2); ctx.stroke(); }
    else { ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(ex + side * r * 0.04, ey + r * 0.05, r * 0.15, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + r * 0.05, ey - r * 0.03, r * 0.05, 0, 7); ctx.fill(); }
  }
  // cheeks + tongue flick
  ctx.fillStyle = 'rgba(255,120,150,0.5)'; ctx.beginPath(); ctx.arc(hx - r * 0.7, hy + r * 0.2, r * 0.14, 0, 7); ctx.arc(hx + r * 0.7, hy + r * 0.2, r * 0.14, 0, 7); ctx.fill();
  if (s.state === 'come' && Math.sin(t * 5 + s.phase) > 0.6) { ctx.strokeStyle = '#e8336d'; ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.beginPath(); ctx.moveTo(hx, hy + r * 0.6); ctx.lineTo(hx, hy + r * 0.95); ctx.lineTo(hx - r * 0.12, hy + r * 1.08); ctx.moveTo(hx, hy + r * 0.95); ctx.lineTo(hx + r * 0.12, hy + r * 1.08); ctx.stroke(); }
  if (s.state === 'bubbled') { // wrapped in a bubble, floating away
    const br = scale * 0.75; const g = ctx.createRadialGradient(hx - br * 0.3, hy - br * 0.4, br * 0.1, hx, hy, br);
    g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.7, 'rgba(180,230,255,0.25)'); g.addColorStop(1, 'rgba(120,200,255,0.55)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy + scale * 0.2, br, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (s.state === 'come') { s.signX = hx; s.signY = hy - r * 1.4 - (s.boss ? r * 0.4 : 0); s.signZ = z; }
}
function drawSign(s, x, y, z) {
  const w = word(s); const near = clamp(1 - (z - 2) / 12, 0, 1);
  const fs = Math.round(clamp(22 + near * 22, 22, s.boss ? 56 : 48) * Math.min(1, W / 700 + 0.3));
  ctx.font = `800 ${fs}px ${FONT}`;
  const txt = [...w].map(show); const widths = txt.map(c => ctx.measureText(c === ' ' ? '_' : c).width);
  const tw = widths.reduce((a, b) => a + b, 0) + (txt.length - 1) * 2, pad = fs * 0.35;
  const bx = clamp(x - tw / 2 - pad, 6, W - tw - pad * 2 - 6), by = y - fs - pad;
  const targeted = G.target === s;
  ctx.fillStyle = targeted ? '#fffbe6' : 'rgba(255,255,255,0.92)'; ctx.strokeStyle = targeted ? '#ff9f1c' : 'rgba(0,0,0,0.25)'; ctx.lineWidth = targeted ? 4 : 2;
  rr(bx, by, tw + pad * 2, fs + pad * 1.4, fs * 0.35); ctx.fill(); ctx.stroke();
  let cx = bx + pad;
  txt.forEach((c, i) => {
    const done = i < s.typed, next = i === s.typed && targeted;
    ctx.fillStyle = done ? '#2bb673' : next ? '#ff6b00' : '#3a2a1a';
    if (c === ' ') { ctx.fillStyle = done ? '#2bb673' : '#c8b7a6'; ctx.fillRect(cx, by + fs + pad * 0.5, widths[i] * 0.9, 4); }
    else ctx.fillText(c, cx, by + fs + pad * 0.2);
    if (next) { ctx.fillStyle = '#ff6b00'; ctx.fillRect(cx, by + fs + pad * 0.75, widths[i], 4); }
    cx += widths[i] + 2;
  });
  if (s.boss && s.words.length > 1) { // boss health: one pip per word left
    for (let i = 0; i < s.words.length; i++) { ctx.fillStyle = i < s.wi ? 'rgba(0,0,0,0.15)' : '#e8336d'; ctx.beginPath(); ctx.arc(x - (s.words.length - 1) * 9 + i * 18, by - 14, 6, 0, 7); ctx.fill(); }
  }
}

// ---------- drawing: keyboard (also a tap keyboard on tablets) ----------
function drawKeyboard(hint) {
  const top = kbTop(), h = kbH();
  ctx.fillStyle = 'rgba(40,30,20,0.82)'; ctx.fillRect(0, top, W, h);
  const kw = Math.min((W - 40) / 10.6, 70), kh = (h - 26) / 4.2, gap = kw * 0.08;
  const offs = [0, 0.3, 0.8];
  KB.forEach((row, ri) => {
    const rowW = row.length * kw, x0 = (W - 10 * kw) / 2 + offs[ri] * kw;
    [...row].forEach((ch, i) => drawKey(ch, x0 + i * kw, top + 10 + ri * kh, kw - gap, kh - gap, hint));
  });
  drawKey(' ', W / 2 - kw * 3, top + 10 + 3 * kh, kw * 6, kh - gap, hint);
  if (hint && save.settings.hints) {
    const f = FINGER[hint]; ctx.font = `700 ${Math.round(clamp(kh * 0.32, 12, 18))}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    ctx.fillText(`Next: ${hint === ' ' ? 'SPACE' : show(hint)} - use your ${FINGER_NAMES[f]}`, 12, top + h - 8);
  }
}
function drawKey(ch, x, y, w, h, hint) {
  const isHint = save.settings.hints && hint === ch, flash = G && G.flashKey === ch && G.flashT > 0;
  const f = FINGER[ch];
  ctx.fillStyle = flash ? '#ffcf33' : isHint ? '#ffffff' : FINGER_COLORS[f]; ctx.globalAlpha = isHint || flash ? 1 : 0.55;
  rr(x, y, w, h, 8); ctx.fill(); ctx.globalAlpha = 1;
  if (isHint) { ctx.strokeStyle = '#ff6b00'; ctx.lineWidth = 3 + 2 * Math.sin(t * 8); rr(x, y, w, h, 8); ctx.stroke(); }
  ctx.fillStyle = '#2a1d10'; ctx.font = `800 ${Math.round(h * 0.5)}px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(ch === ' ' ? 'space' : show(ch), x + w / 2, y + h * 0.68);
  if (ch === 'f' || ch === 'j') { ctx.fillRect(x + w / 2 - 6, y + h - 7, 12, 3); }
  ctx.textAlign = 'left';
  if (mode === 'play') button(x, y, w, h, () => onChar(ch));
}

// ---------- screens ----------
function bigText(s, x, y, size, color = '#fff', align = 'center', stroke = '#3a2a1a') {
  ctx.font = `800 ${size}px ${FONT}`; ctx.textAlign = align; ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke; ctx.lineWidth = size * 0.16; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.textAlign = 'left';
}
function pill(x, y, w, h, label, fn, color = '#ff9f1c', fs = 22) {
  ctx.fillStyle = color; rr(x, y, w, h, h / 2); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `800 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + h * 0.66); ctx.textAlign = 'left';
  button(x, y, w, h, () => { play('click'); fn(); });
}

function drawTitle() {
  drawWorld(0, t * 1.2);
  const demo = { words: ['type'], wi: 0, typed: Math.floor(t * 1.5) % 5, boss: false, X: Math.sin(t * 0.5) * 0.5, z: 2.7, phase: 0, c: SNAKE_COLORS[0], state: 'come', st: 0, hp: 1 };
  G0(demo);
  bigText('Snake Showdown', W / 2, H * 0.2, Math.round(clamp(W * 0.085, 40, 96)), '#ffe066');
  bigText('A typing adventure for kids', W / 2, H * 0.2 + clamp(W * 0.05, 26, 52), Math.round(clamp(W * 0.032, 18, 34)));
  if (window.__og) return; // clean frame for the share image
  const pulse = 0.85 + 0.15 * Math.sin(t * 4);
  ctx.globalAlpha = pulse; bigText('Press any key or tap to play', W / 2, H * 0.86, Math.round(clamp(W * 0.035, 20, 36)), '#fff'); ctx.globalAlpha = 1;
  ctx.font = `600 14px ${FONT}`; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.textAlign = 'center';
  ctx.fillText('Free and open source. No ads, no sign-up, works offline once loaded.', W / 2, H - 14); ctx.textAlign = 'left';
}
function G0(s) { // draw a decorative snake outside a level
  const keep = G; G = { target: null }; drawSnake(s); drawSign(s, s.signX, s.signY, s.signZ); G = keep;
}

function mapKey(e) {
  const k = e.key;
  if (k === 'ArrowRight') mapSel.l = Math.min(WORLDS[mapSel.w].levels.length - 1, mapSel.l + 1);
  else if (k === 'ArrowLeft') mapSel.l = Math.max(0, mapSel.l - 1);
  else if (k === 'ArrowDown') mapSel.w = Math.min(WORLDS.length - 1, mapSel.w + 1);
  else if (k === 'ArrowUp') mapSel.w = Math.max(0, mapSel.w - 1);
  else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (unlocked(mapSel.w, mapSel.l)) { play('click'); startLevel(mapSel.w, mapSel.l); } else play('miss', 0.4); return; }
  else return;
  play('click', 0.3);
}
function drawMap() {
  ctx.fillStyle = '#fdf3dc'; ctx.fillRect(0, 0, W, H);
  const top = 92, rowH = Math.min(118, (H - top - 70) / WORLDS.length);
  bigText('Choose a level', W / 2, 52, Math.round(clamp(W * 0.05, 26, 46)), '#ffe066');
  ctx.font = `700 18px ${FONT}`; ctx.fillStyle = '#6b4f2a'; ctx.textAlign = 'right'; ctx.fillText(`★ ${totalStars()} / ${WORLDS.length * 5 * 3}`, W - 18, 34); ctx.textAlign = 'left';
  pill(14, 14, 120, 40, 'Settings', () => { mode = 'settings'; }, '#8e7cc3', 18);
  WORLDS.forEach((Wd, wi) => {
    const y = top + wi * rowH;
    const g = ctx.createLinearGradient(0, y, W, y); g.addColorStop(0, Wd.sky[0]); g.addColorStop(1, Wd.ground);
    ctx.fillStyle = g; rr(12, y, W - 24, rowH - 10, 18); ctx.fill();
    ctx.font = `800 ${Math.round(clamp(rowH * 0.2, 14, 22))}px ${FONT}`; ctx.fillStyle = '#3a2a1a'; ctx.fillText(`${wi + 1}. ${Wd.name}`, 28, y + rowH * 0.26);
    const n = Wd.levels.length, sz = Math.min(rowH * 0.5, (W - 80) / (n * 1.4)), gx = (W - 24) / (n + 1);
    Wd.levels.forEach((L, li) => {
      const cx = 12 + gx * (li + 1), cy = y + rowH * 0.6, open = unlocked(wi, li), st = save.stars[lk(wi, li)] || 0, sel = mapSel.w === wi && mapSel.l === li;
      ctx.fillStyle = open ? (L.boss ? '#e8336d' : '#fff') : 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.arc(cx, cy, sz / 2, 0, 7); ctx.fill();
      if (sel) { ctx.strokeStyle = '#ff6b00'; ctx.lineWidth = 4 + Math.sin(t * 6); ctx.stroke(); }
      ctx.font = `800 ${Math.round(sz * 0.36)}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = L.boss ? '#fff' : '#3a2a1a';
      ctx.fillText(open ? (L.boss ? 'BOSS' : String(li + 1)) : '🔒', cx, cy + sz * 0.13);
      ctx.font = `800 ${Math.round(clamp(sz * 0.34, 14, 26))}px ${FONT}`; ctx.fillStyle = st ? '#ffb800' : 'rgba(255,255,255,0.75)';
      ctx.fillText('★'.repeat(st) + '☆'.repeat(3 - st), cx, cy + sz * 0.55 + 10); ctx.textAlign = 'left';
      button(cx - sz / 2, cy - sz / 2, sz, sz, () => { mapSel = { w: wi, l: li }; if (open) { play('click'); startLevel(wi, li); } else play('miss', 0.4); });
    });
  });
  ctx.font = `600 15px ${FONT}`; ctx.fillStyle = '#6b4f2a'; ctx.textAlign = 'center';
  ctx.fillText('Arrow keys + Enter, or tap a stone. Earn at least one star to open the next level.', W / 2, H - 18); ctx.textAlign = 'left';
}
function drawIntro() {
  drawWorld(G.w, G.introT * 0.5);
  const Wd = WORLDS[G.w];
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; const bw = Math.min(620, W - 32), bh = 300, bx = (W - bw) / 2, by = (H - bh) / 2 - 30;
  rr(bx, by, bw, bh, 26); ctx.fill();
  bigText(`${Wd.name}`, W / 2, by + 56, 34, '#ffe066');
  ctx.font = `800 24px ${FONT}`; ctx.fillStyle = '#3a2a1a'; ctx.textAlign = 'center';
  ctx.fillText(G.boss ? 'BOSS: the snake king!' : `Level ${G.l + 1}`, W / 2, by + 98);
  ctx.font = `600 19px ${FONT}`; wrap(Wd.tip, W / 2, by + 136, bw - 60, 26);
  const letters = [...new Set(G.L.pool.join('').replace(/ /g, ''))].map(show).join(' ');
  ctx.font = `700 18px ${FONT}`; ctx.fillStyle = '#7a5a2a';
  wrap(G.L.pool[0].length === 1 ? `Letters: ${letters}` : `Words like: ${G.L.pool.slice(0, 4).join(', ')}`, W / 2, by + 196, bw - 60, 24);
  ctx.textAlign = 'left';
  pill(W / 2 - 110, by + bh - 70, 220, 52, 'Start!', beginPlay, '#2bb673', 26);
  ctx.font = `600 14px ${FONT}`; ctx.fillStyle = '#6b4f2a'; ctx.textAlign = 'center'; ctx.fillText('or press Enter', W / 2, by + bh + 22); ctx.textAlign = 'left';
}
function wrap(text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; } else line = test; }
  if (line) ctx.fillText(line, x, y);
}
function drawPlay() {
  ctx.save(); if (G.shake) ctx.translate(Math.sin(t * 70) * 8 * G.shake, 0);
  drawWorld(G.w, G.travel);
  const sn = G.snakes.slice().sort((a, b) => b.z - a.z); for (const s of sn) drawSnake(s);
  for (const s of sn) if (s.state === 'come' && s !== G.target) drawSign(s, s.signX, s.signY, s.signZ);
  if (G.target && G.target.state === 'come') drawSign(G.target, G.target.signX, G.target.signY, G.target.signZ);
  // bubble shots from the launcher to the snake
  for (const sh of G.shots) {
    const s = sh.s; if (s.sx == null) continue; const k = ease(sh.t);
    const x = sh.x0 + (s.sx - sh.x0) * k, y = sh.y0 + (s.sy - sh.y0) * k - Math.sin(k * Math.PI) * 40;
    ctx.fillStyle = 'rgba(190,240,255,0.85)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, sh.final ? 14 : 9, 0, 7); ctx.fill(); ctx.stroke();
  }
  // launcher: a bubble wand
  const lx = W / 2, ly = kbTop() - 18; ctx.fillStyle = '#8b5a2b'; ctx.fillRect(lx - 5, ly - 4, 10, 30);
  ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(lx, ly - 18, 16, 0, 7); ctx.stroke();
  for (const p of parts) { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore();
  // HUD
  const Wd = WORLDS[G.w];
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(10, 10, Math.min(360, W * 0.55), 44, 22); ctx.fill();
  ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#3a2a1a'; ctx.fillText(`${Wd.name} · ${G.boss ? 'Boss' : 'Level ' + (G.l + 1)}`, 24, 38);
  for (let i = 0; i < 3; i++) { const x = W - 150 + i * 40, y = 32; ctx.fillStyle = i < G.shields ? 'rgba(120,210,255,0.9)' : 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
  const total = G.boss ? G.snakes[0] ? G.snakes[0].words.length : 1 : G.L.n, done = G.boss ? (G.snakes[0] ? G.snakes[0].wi : total) : G.done;
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(W / 2 - 110, 62, 220, 14, 7); ctx.fill(); ctx.fillStyle = '#2bb673'; rr(W / 2 - 110, 62, 220 * done / total, 14, 7); ctx.fill();
  pill(W - 64, 62, 52, 36, 'II', () => { mode = 'pause'; }, '#8e7cc3', 18);
  drawKeyboard(nextHint());
  if (toast) bigText(toast.text, W / 2, H * 0.3 - toast.t * 30, 46, '#ff6b6b');
  if (G.time < 4 && G.w === 0 && G.l === 0) { ctx.globalAlpha = clamp(4 - G.time, 0, 1); bigText('Type the letter on the snake!', W / 2, H * 0.24, Math.round(clamp(W * 0.04, 22, 40))); ctx.globalAlpha = 1; }
}
function drawResult() {
  drawPlay(); buttons = [];
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
  const r = G.result, bw = Math.min(520, W - 32), bh = 330, bx = (W - bw) / 2, by = (H - bh) / 2;
  ctx.fillStyle = '#fffaf0'; rr(bx, by, bw, bh, 26); ctx.fill();
  bigText(r.won ? pick2(['Great typing!', 'You did it!', 'Super!'], G.w + G.l) : 'The snakes got away!', W / 2, by + 60, 38, r.won ? '#ffe066' : '#ffb3b3');
  if (r.won) for (let i = 0; i < 3; i++) { const on = i < r.stars && G.resT > 0.5 + i * 0.38; bigText(on ? '★' : '☆', W / 2 - 70 + i * 70, by + 140, on ? 64 : 54, on ? '#ffd400' : '#ddd', 'center', '#a07a00'); }
  ctx.font = `700 20px ${FONT}`; ctx.fillStyle = '#3a2a1a'; ctx.textAlign = 'center';
  ctx.fillText(`Accuracy ${Math.round(r.acc * 100)}%   ·   ${Math.round(r.wpm)} words per minute`, W / 2, by + 196);
  ctx.font = `600 17px ${FONT}`; ctx.fillStyle = '#6b4f2a';
  ctx.fillText(r.won ? (r.stars < 3 ? 'For 3 stars: 90% accuracy and no bites.' : 'Perfect! Ready for the next one?') : 'Try again: slow and steady wins.', W / 2, by + 226);
  ctx.textAlign = 'left';
  pill(bx + 24, by + bh - 76, bw / 2 - 36, 52, 'Map', () => { mode = 'map'; }, '#8e7cc3', 22);
  pill(bx + bw / 2 + 12, by + bh - 76, bw / 2 - 36, 52, r.won ? 'Next ▶' : 'Retry', resultNext, '#2bb673', 22);
}
const pick2 = (a, i) => a[i % a.length];
function drawPause() {
  drawPlay(); buttons = [];
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, W, H); bigText('Paused', W / 2, H * 0.38, 54, '#ffe066');
  pill(W / 2 - 120, H * 0.46, 240, 54, 'Keep playing', () => { mode = 'play'; }, '#2bb673', 22);
  pill(W / 2 - 120, H * 0.46 + 70, 240, 54, 'Back to map', () => { mode = 'map'; }, '#8e7cc3', 22);
}
function drawSettings() {
  ctx.fillStyle = '#fdf3dc'; ctx.fillRect(0, 0, W, H);
  bigText('Settings (for grown-ups)', W / 2, 60, Math.round(clamp(W * 0.045, 24, 40)), '#ffe066');
  const S = save.settings, rows = [
    ['Sound', S.sound ? 'On' : 'Off', () => { S.sound = !S.sound; }],
    ['Snake speed', S.speed < 1 ? 'Gentle' : S.speed > 1 ? 'Fast' : 'Normal', () => { S.speed = S.speed < 1 ? 1 : S.speed > 1 ? 0.75 : 1.3; }],
    ['Letters', S.upper ? 'UPPER CASE' : 'lower case', () => { S.upper = !S.upper; }],
    ['Keyboard hints', S.hints ? 'On' : 'Off', () => { S.hints = !S.hints; }],
    ['Read aloud', S.voice !== false ? 'On' : 'Off', () => { S.voice = S.voice === false; }],
    ['Open all levels', S.unlockAll ? 'Yes' : 'No', () => { S.unlockAll = !S.unlockAll; }],
  ];
  const bw = Math.min(520, W - 32), x = (W - bw) / 2;
  rows.forEach(([label, val, fn], i) => {
    const y = 100 + i * 66; ctx.fillStyle = '#fff'; rr(x, y, bw, 54, 16); ctx.fill();
    ctx.font = `700 20px ${FONT}`; ctx.fillStyle = '#3a2a1a'; ctx.fillText(label, x + 18, y + 35);
    pill(x + bw - 190, y + 7, 176, 40, val, () => { fn(); persist(); }, '#ff9f1c', 18);
  });
  const y = 100 + rows.length * 66 + 10;
  pill(x, y, bw / 2 - 8, 50, 'Done', () => { mode = 'map'; }, '#2bb673', 22);
  pill(x + bw / 2 + 8, y, bw / 2 - 8, 50, 'Reset progress', () => { if (confirm('Erase all stars?')) { save.stars = {}; save.best = {}; persist(); } }, '#e8336d', 18);
  ctx.font = `600 15px ${FONT}`; ctx.fillStyle = '#6b4f2a'; ctx.textAlign = 'center';
  wrap('Progress is saved only in this browser. No accounts, no data collected. Sounds: Kenney (CC0). Voice: Kokoro af_heart (Apache-2.0), recorded offline.', W / 2, y + 90, bw, 22);
  ctx.textAlign = 'left';
}

// ---------- loop ----------
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); buttons = [];
  if (mode === 'title') drawTitle();
  else if (mode === 'map') drawMap();
  else if (mode === 'intro') drawIntro();
  else if (mode === 'play') drawPlay();
  else if (mode === 'result') drawResult();
  else if (mode === 'pause') drawPause();
  else if (mode === 'settings') drawSettings();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// test hooks (headless checks only)
window.__ss = { get mode() { return mode; }, get G() { return G; }, startLevel, beginPlay, onChar, save };
