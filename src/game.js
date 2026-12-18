// ===== game.js : game flow, UI, cameras, CPU, audio =====
const $ = id => document.getElementById(id);
const D2R = Math.PI / 180;
const THEMES = {
  day: { sun: nrm([.42, .78, -.45]), sunC: [.88, .84, .74], sky: [.46, .54, .66], gnd: [.24, .26, .18], fog: [.76, .85, .93], zen: [.28, .5, .86], fogK: .0012, deep: [.07, .24, .3], mtn: [.38, .52, .5], far: [.24, .40, .2] },
  gold: { sun: nrm([-.55, .24, .8]), sunC: [1.2, .8, .48], sky: [.76, .68, .7], gnd: [.42, .34, .25], fog: [.98, .73, .5], zen: [.3, .36, .62], fogK: .0014, deep: [.1, .17, .24], mtn: [.5, .4, .44], far: [.3, .31, .18] },
};
const PCOL = ['#ff4b3a', '#3aa6ff', '#ffd84a', '#c27bff'];
const LK = {
  tops: [['polo', 'Polo'], ['long', 'Long sleeve'], ['vest', 'Sweater vest']],
  bottoms: [['pants', 'Pants'], ['shorts', 'Shorts']],
  hats: [['cap', 'Cap'], ['visor', 'Visor'], ['bucket', 'Bucket hat'], ['beanie', 'Beanie'], ['none', 'No hat']],
  shirt: ['#ff4b3a', '#3aa6ff', '#ffd84a', '#c27bff', '#ffffff', '#1b1f2a', '#2fbf71', '#ff8fc7', '#ff9a2e', '#16a2a6', '#8a1c2b', '#9aa3ad'],
  accent: ['#ffffff', '#1b1f2a', '#1d3a6b', '#2fbf71', '#ff4b3a', '#ffd84a', '#c27bff', '#ff9a2e', '#16a2a6', '#8a1c2b', '#d2c49c', '#9aa3ad'],
  pants: ['#1f2430', '#d2c49c', '#3a3f47', '#f2f2ee', '#1d3a6b', '#5b6b3a', '#7a2a2a', '#a7b0bd'],
  shoes: ['#202124', '#f5f5f2', '#8b5a2b', '#d23a2a', '#2a5bd2', '#2fbf71'],
  skin: ['#eec1a0', '#d9a07a', '#b97c55', '#9a603d', '#6b4129', '#4a2c1b'],
  hair: ['#5a3a1f', '#14110f', '#c9a25a', '#8c3b1c', '#9b9b9b', '#e9dfc9'],
};
function defLook(i) { return { top: 'polo', bottom: 'pants', hat: i % 2 ? 'visor' : 'cap', shirt: PCOL[i % 4], accent: i % 2 ? '#1b1f2a' : '#ffffff', pants: LK.pants[i % 4], shoes: i % 2 ? '#f5f5f2' : '#202124', skin: LK.skin[[0, 3, 1, 4][i % 4]], hair: LK.hair[i % 4], shades: false }; }
function fixLook(l, i) { const d = defLook(i); l = Object.assign(d, l || {}); for (const k of ['shirt', 'accent', 'pants', 'shoes', 'skin', 'hair']) if (!/^#[0-9a-f]{6}$/i.test(String(l[k]))) l[k] = d[k]; if (!LK.tops.some(t => t[0] === l.top)) l.top = d.top; if (!LK.bottoms.some(t => t[0] === l.bottom)) l.bottom = d.bottom; if (!LK.hats.some(t => t[0] === l.hat)) l.hat = d.hat; l.shades = !!l.shades; return l; }
function lookCol(l) { const h = hexRGB; return { shirt: h(l.shirt), torso: l.top === 'vest' ? h(l.accent) : h(l.shirt), long: l.top !== 'polo', pants: h(l.pants), shorts: l.bottom === 'shorts', skin: h(l.skin), hair: h(l.hair), cap: h(l.accent), hat: l.hat, shoes: h(l.shoes), shades: l.shades }; }
const SKIN = [[.93, .76, .63], [.6, .42, .3], [.82, .62, .48], [.42, .29, .2]], PANTS = [[.17, .19, .25], [.78, .72, .58], [.24, .24, .26], [.88, .88, .86]], HAIR = [[.35, .22, .12], [.08, .07, .06], [.75, .6, .35], [.06, .05, .05]];
const TYPES = ['Human', 'CPU rookie', 'CPU pro', 'CPU legend'];
const SKILL = { 1: { aim: 2.6, pow: .08, face: 3, putA: 1.7, putP: .12 }, 2: { aim: 1.3, pow: .04, face: 1.6, putA: .85, putP: .065 }, 3: { aim: .7, pow: .022, face: .85, putA: .45, putP: .04 } };
const FLAT = { height: () => 0, normal: () => [0, 1, 0], surface: () => S_FAIR, treesAt: () => [], pin: { x: 0, z: 1e6, y: 0 }, minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 };
const hexRGB = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const hyp = Math.hypot;
const angN = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const yds = m => Math.round(m * M2Y);
const toPar = n => n === 0 ? 'E' : n > 0 ? '+' + n : '' + n;
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

const S = {
  phase: 'boot', players: [], hi: 0, H: null, sc: null, T: THEMES.gold, cur: -1, lastHuman: -1, time: 0,
  aim: { yaw: 0, dist: 100, club: 0, curve: 0, strike: 0, plan: 1, puttMax: 3, preview: null, land: null }, planDirty: true,
  shot: null, lastTracer: null, map: false, order: [], seed: 1,
  cfg: store.get('tracer-golf-cfg', { course: 0, tod: 'gold', players: [{ name: 'You', type: 0 }, { name: 'Ace', type: 2 }] }),
};
const REAL = () => (S.cfg.mode || 'real') === 'real';
let CARRY = [];
const CARRYS = {};
function carryTab(cs) {
  cs = CSETS[cs] ? cs : 'std';
  if (!CARRYS[cs]) { const t = []; for (let i = 0; i < 12; i++) { const r = simulate(FLAT, makeShot([0, 0, 0], { club: i, power: 1, yaw: 0, curve: 0, strike: 0, face: 0, lie: S_FAIR, cs }), { rec: false, toLand: true }); t[i] = r.carry; } CARRYS[cs] = t; }
  return CARRYS[cs];
}
const pcs = P => (P && CSETS[P.cs]) ? P.cs : 'std';
const powerCache = new Map();
function solvePower(club, dist, lie, strike, cs) {
  cs = cs || pcs(curP());
  const key = cs + '|' + club + '|' + Math.round(dist * 2) + '|' + lie + '|' + strike.toFixed(2);
  if (powerCache.has(key)) return powerCache.get(key);
  let lo = .08, hi = 1;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2, st = makeShot([0, 0, 0], { club, power: m, yaw: 0, curve: 0, strike, face: 0, lie, cs });
    const r = simulate(FLAT, st, { rec: false, toLand: true });
    if ((r.carry || 0) < dist) lo = m; else hi = m;
  }
  const v = (lo + hi) / 2; powerCache.set(key, v); return v;
}
function lieV(lie, club) { const L = LIES[lie] || LIES[S_FAIR]; let v = L.v; if (lie === S_SAND && club >= 8) v = .88; if (lie === S_SAND && club < 3) v = .6; if (lie === S_ROUGH && club === 0) v = .78; return v; }
function carryOf(club, lie, cs) { return carryTab(cs || pcs(curP()))[club] * Math.pow(lieV(lie, club), 1.6); }
function curP() { return S.players[S.cur]; }
function themeFor(tod, ci) {
  const T = THEMES[tod] || THEMES.gold, c = COURSES[ci] || COURSES[0], st = STYLES[HOLES[c.holes[0]].st || 'classic'];
  if (!st.fogMul) return T;
  const m = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const ft = st.fogTint || T.fog;
  return Object.assign({}, T, { fogK: T.fogK * st.fogMul, fog: m(T.fog, ft, .45), sky: m(T.sky, ft, .25), sunC: T.sunC.map(v => v * .92) });
}
function along(H, dist) {
  const pl = H.play; let acc = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1], b = pl[i], l = hyp(b[0] - a[0], b[1] - a[1]);
    if (acc + l >= dist) { const t = (dist - acc) / l; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dir: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
    acc += l;
  }
  const a = pl[pl.length - 2], b = pl[pl.length - 1];
  return { x: b[0], z: b[1], dir: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
function layupPoint(H, b, reach) {
  for (let d = H.length; d > 0; d -= 2) {
    const p = along(H, d); if (hyp(p.x - b[0], p.z - b[2]) > reach) continue;
    const s = H.surface(p.x, p.z); if (s === S_WATER || s === S_SAND) continue;
    if (hyp(p.x - b[0], p.z - b[2]) < 25) break;
    return [p.x, p.z];
  }
  return [H.pin.x, H.pin.z];
}
function pickClub(plays, lie, allowDriver) {
  for (let c = 11; c >= 0; c--) { if (c === 0 && !allowDriver) continue; if (carryOf(c, lie) >= plays * .97) return c; }
  return allowDriver ? 0 : 1;
}
function puttRange(plays) { for (const r of [3, 6, 12, 24, 40]) if (r >= plays * 1.3) return r; return 55; }

// ---------- aiming ----------
function setupAim(P) {
  const H = S.H, b = P.ball, pin = H.pin, a = S.aim;
  const dPin = hyp(pin.x - b[0], pin.z - b[2]);
  a.curve = 0; a.strike = 0; a.autoPow = !REAL(); if (REAL()) a.power = P.pow || 1;
  if (P.lie === S_GREEN || (P.lie === S_FRINGE && dPin < 12)) {
    a.club = PUTTER; a.yaw = Math.atan2(pin.x - b[0], pin.z - b[2]); a.dist = dPin;
  } else {
    const allowDr = P.lie === S_TEE;
    const reach = carryOf(allowDr ? 0 : 1, P.lie), plays = dPin + (pin.y - b[1]);
    const tg = plays <= reach * 1.02 ? [pin.x, pin.z] : layupPoint(H, b, reach * .98);
    a.yaw = Math.atan2(tg[0] - b[0], tg[1] - b[2]); a.dist = hyp(tg[0] - b[0], tg[1] - b[2]);
    a.club = pickClub(a.dist + H.height(tg[0], tg[1]) - b[1], P.lie, allowDr);
  }
  S.planDirty = true;
}
function updatePlan() {
  const P = curP(), a = S.aim, H = S.H; if (!P) return;
  const b = P.ball, tx = b[0] + Math.sin(a.yaw) * a.dist, tz = b[2] + Math.cos(a.yaw) * a.dist;
  const dh = H.height(tx, tz) - b[1];
  a.preview = null; a.land = null;
  if (CLUBS[a.club].putt) {
    const dec = H.roll(P.lie);
    const plays = Math.max(.1, a.dist + dh * (G * 5 / 7) / dec);
    const range = puttRange(plays);
    a.puttMax = Math.sqrt(2 * dec * range); a.range = range; a.plays = plays;
    a.plan = clamp(Math.sqrt(plays / range), .05, 1);
    if (a.autoPow !== false) a.power = a.plan;
    const pd = REAL() ? a.dist : a.power * a.power * range, pts = [], n = Math.max(2, Math.ceil(pd / .25));
    for (let i = 0; i <= n; i++) { const d = pd * i / n, x = b[0] + Math.sin(a.yaw) * d, z = b[2] + Math.cos(a.yaw) * d; pts.push(x, H.height(x, z) + .02, z); }
    a.preview = pts;
  } else {
    const plays = a.dist + dh; a.plays = plays;
    const full = carryOf(a.club, P.lie) * (1 + a.strike * -.05);
    a.plan = plays >= full ? 1 : solvePower(a.club, plays, P.lie, a.strike);
    if (a.autoPow !== false) a.power = a.plan;
    if (REAL()) {
      const fr = simulate(FLAT, makeShot([0, 0, 0], { club: a.club, power: a.power, yaw: 0, curve: 0, strike: a.strike, face: 0, lie: P.lie, cs: pcs(P) }), { rec: false, toLand: true });
      a.carry = fr.carry || 0; a.land = [tx, H.height(tx, tz), tz]; a.tgtLabel = yds(a.dist) + ' to target';
      const pts = [], n = Math.max(2, Math.ceil(a.dist / 2));
      for (let i = 1; i <= n; i++) { const dd = a.dist * i / n, x = b[0] + Math.sin(a.yaw) * dd, z = b[2] + Math.cos(a.yaw) * dd; pts.push(x, Math.max(H.height(x, z), WATER) + .05, z); }
      a.preview = pts; S.planDirty = false; hud(); return;
    }
    a.tgtLabel = null;
    const st = makeShot(b, { club: a.club, power: a.power, yaw: a.yaw, curve: a.curve, strike: a.strike, face: 0, lie: P.lie, cs: pcs(P) });
    const r = simulate(H, st, { rec: true, toLand: true, maxT: 15 });
    a.preview = r.path; a.land = r.land ? [r.land[0], r.land[1], r.land[2]] : null; a.carry = r.carry;
  }
  S.planDirty = false; hud();
}

// ---------- audio ----------
const AU = { c: null, on: store.get('tracer-golf-snd', true), nb: null };
function ac() {
  if (!AU.c) { try { AU.c = new (window.AudioContext || window.webkitAudioContext)(); const b = AU.c.createBuffer(1, AU.c.sampleRate * 2, AU.c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AU.nb = b; } catch (e) { return null; } }
  if (AU.c.state === 'suspended') AU.c.resume().catch(() => { });
  return AU.on ? AU.c : null;
}
function nz(c, t0, dur, type, f0, f1, g0, q) {
  const s = c.createBufferSource(); s.buffer = AU.nb; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t0);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur); f.Q.value = q || 1;
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(.0002, g0), t0 + .008); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0, Math.random()); s.stop(t0 + dur + .05);
}
function tone(c, t0, dur, type, f0, f1, g0) {
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = c.createGain(); g.gain.setValueAtTime(g0, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + .02);
}
const SFX = {
  run(fn) { const c = ac(); if (c) try { fn(c, c.currentTime); } catch (e) { } },
  hit(p, putt) { this.run((c, t) => { if (putt) { tone(c, t, .05, 'sine', 1500, 700, .3 * Math.max(.3, p)); nz(c, t, .03, 'highpass', 3500, 0, .12); } else { nz(c, t, .08, 'bandpass', 3400, 1300, .9 * p, 1.3); tone(c, t, .07, 'triangle', 320, 90, .45 * p); nz(c, t + .01, .4, 'bandpass', 700, 2600, .1 * p, .6); } }); },
  land(i) { this.run((c, t) => nz(c, t, .16, 'lowpass', 520, 140, Math.min(.55, .06 + i * .04))); },
  cup() { this.run((c, t) => { tone(c, t, .06, 'square', 900, 700, .08); tone(c, t + .08, .06, 'square', 700, 520, .07); tone(c, t + .15, .1, 'square', 520, 300, .06); nz(c, t, .25, 'lowpass', 900, 200, .25); }); },
  lip() { this.run((c, t) => { tone(c, t, .05, 'square', 820, 600, .07); nz(c, t, .1, 'lowpass', 800, 300, .2); }); },
  splash() { this.run((c, t) => { nz(c, t, .8, 'lowpass', 2600, 180, .6, .5); nz(c, t + .04, .5, 'bandpass', 700, 300, .3, .8); }); },
  thud() { this.run((c, t) => { nz(c, t, .25, 'lowpass', 500, 120, .4, .8); tone(c, t, .18, 'sine', 90, 40, .25); }); },
  tree() { this.run((c, t) => { nz(c, t, .3, 'bandpass', 1900, 500, .35, 1.6); nz(c, t + .08, .25, 'bandpass', 2600, 900, .2, 2); }); },
  pin() { this.run((c, t) => { tone(c, t, .5, 'triangle', 1850, 1800, .16); tone(c, t, .35, 'sine', 2700, 2650, .08); }); },
  click() { this.run((c, t) => tone(c, t, .03, 'sine', 900, 600, .05)); },
  crowd(lv) {
    this.run((c, t) => {
      for (let k = 0; k < 4; k++) {
        const s = c.createBufferSource(); s.buffer = AU.nb; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650 + k * 480; f.Q.value = .7;
        const g = c.createGain(), end = t + 1.4 + 2.4 * lv;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.11 * lv, t + .3 + k * .06); g.gain.setValueAtTime(.11 * lv, t + .8 * lv + .3); g.gain.exponentialRampToValueAtTime(.0001, end);
        const lfo = c.createOscillator(); lfo.frequency.value = 4 + k * 2.7; const lg = c.createGain(); lg.gain.value = .035 * lv; lfo.connect(lg); lg.connect(g.gain);
        s.connect(f); f.connect(g); g.connect(c.destination); s.start(t, Math.random()); s.stop(end + .1); lfo.start(t); lfo.stop(end + .1);
      }
    });
  },
  groan() { this.run((c, t) => nz(c, t, 1.3, 'lowpass', 900, 220, .18, .6)); },
  pop() { this.run((c, t) => { nz(c, t, .5, 'lowpass', 1800, 120, .35, .4); tone(c, t, .2, 'sine', 160, 60, .2); }); },
  ach() { this.run((c, t) => { [660, 880, 1320].forEach((f, i) => tone(c, t + i * .09, .18, 'triangle', f, f, .12)); }); },
  level() { this.run((c, t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(c, t + i * .1, .3, 'triangle', f, f, .13); tone(c, t + i * .1, .3, 'sine', f * 2, f * 2, .04); }); }); },
};
function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }

// ---------- confetti ----------
const FX = { parts: [], ctx: null };
const GCACHE = new Map();
function confetti(n) {
  const c = $('fx'); c.width = innerWidth; c.height = innerHeight; FX.ctx = c.getContext('2d');
  const cols = ['#ff4b3a', '#ffd84a', '#ffffff', '#3aa6ff', '#7be07b'];
  for (let i = 0; i < n; i++) FX.parts.push({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * .4, vx: (Math.random() - .5) * 120, vy: 60 + Math.random() * 160, r: Math.random() * 6, vr: (Math.random() - .5) * 12, c: cols[i % cols.length], s: 5 + Math.random() * 6 });
}
function drawFX(dt) {
  if (!FX.ctx) return; const x = FX.ctx; x.clearRect(0, 0, x.canvas.width, x.canvas.height);
  FX.parts = FX.parts.filter(p => p.y < x.canvas.height + 20);
  for (const p of FX.parts) { p.vy += 140 * dt; p.vx *= .99; p.x += p.vx * dt + Math.sin(p.r) * .6; p.y += p.vy * dt; p.r += p.vr * dt; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
  if (!FX.parts.length) FX.ctx = null;
}

// ---------- HUD ----------
let toastTimer = 0, statsTimer = 0;
function toast(big, sub, dur, col) {
  $('bigT').textContent = big; $('subT').textContent = sub || ''; $('bigT').style.color = col || '#fff';
  $('toast').style.opacity = 1; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').style.opacity = 0, dur || 1800);
}
function showStats(rows) {
  const el = $('stats'); el.replaceChildren();
  for (const [k, v] of rows) { const d = document.createElement('div'), a = document.createElement('small'); a.textContent = k; d.append(a, v); el.append(d); }
  el.style.opacity = 1; clearTimeout(statsTimer); statsTimer = setTimeout(() => el.style.opacity = 0, 5200);
}
function totalPar(P) { let s = 0, p = 0; P.scores.forEach((v, i) => { if (v != null) { s += v; p += HOLES[S.course.holes[i]].par; } }); return s - p; }
function hud() {
  const P = curP(), H = S.H; if (!P || !H) return;
  $('hn').textContent = S.hi + 1;
  $('hpar').textContent = `Par ${H.par} · ${yds(H.length)} yds`;
  $('hname').textContent = H.name;
  $('whoDot').style.background = P.color; $('whoName').textContent = P.name; $('whoShot').textContent = P.done ? 'Done' : 'Shot ' + (P.strokes + 1);
  const wm = Math.round(H.windSpeed * 2.237); $('windTxt').firstChild.nodeValue = wm;
  const a = S.aim, b = P.ball, pin = H.pin, dPin = hyp(pin.x - b[0], pin.z - b[2]), dh = pin.y - b[1];
  const lie = SURF_NAME[P.lie] || '';
  const L = $('lie'); L.replaceChildren();
  const bb = document.createElement('b');
  if (CLUBS[a.club].putt) {
    const ft = dPin * 3.281, inch = Math.round(dh * 39.37);
    bb.textContent = ft < 10 ? ft.toFixed(1) + ' ft' : Math.round(ft) + ' ft';
    L.append(lie + ' · ', bb, ' · ' + (Math.abs(inch) < 1 ? 'level' : (inch > 0 ? 'uphill ' : 'downhill ') + Math.abs(inch) + ' in'));
  } else {
    bb.textContent = yds(dPin) + ' yds';
    const ef = Math.round(dh * 3.281);
    L.append(lie + ' · ', bb, ' to pin' + (Math.abs(ef) >= 2 ? (ef > 0 ? ' · ↑ ' : ' · ↓ ') + Math.abs(ef) + ' ft' : ''));
  }
  // club box
  const c = CLUBS[a.club];
  $('clubName').textContent = c.s;
  $('clubDist').textContent = c.putt ? `${Math.round(a.range * 3.281 || 0)} ft max` : `${yds(carryOf(a.club, P.lie))} yds`;
  // power + pad
  const isCpu = !isMine(P);
  $('swingBox').classList.toggle('cpu', isCpu);
  if (!S.swing) $('padHint').textContent = S.phase === 'sent' ? 'Sending your swing…' : isCpu ? P.name + (P.type ? ' is swinging' : ' is up') : 'Drag down, then swing up';
  powUI(); if (!S.swing && !PAD.trail) drawPad();
  $('spinWrap').style.opacity = c.putt ? .4 : 1;
  spinUI();
  // chips
  const ch = $('chips'); ch.replaceChildren();
  if (S.players.length > 1) for (let i = 0; i < S.players.length; i++) {
    const p = S.players[i], d = document.createElement('div'); d.className = 'chip' + (i === S.cur ? ' on' : '');
    const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = p.color;
    const n = document.createElement('span'); n.textContent = p.name;
    const s = document.createElement('i'); s.textContent = (p.done ? (p.picked ? 'pick up' : '✓ ' + p.strokes) : p.strokes) + ' · ' + toPar(totalPar(p) + (p.done ? p.strokes - H.par : 0));
    d.append(dot, n, s); ch.append(d);
  }
  $('bMap').classList.toggle('on', S.map);
}
function spinUI() {
  const a = S.aim, d = $('spinDot');
  d.style.left = '50%'; d.style.top = (50 - a.strike * 38) + '%';
  $('spinTxt').firstChild.nodeValue = a.strike > .35 ? 'Low punch' : a.strike < -.35 ? 'High spin' : 'Normal flight';
}
function windRot() {
  const H = S.H; if (!H) return;
  const f = nrm([CAM.f[0], 0, CAM.f[2]]), r = [-f[2], 0, f[0]];
  const w = H.wind, ang = Math.atan2(w[0] * r[0] + w[2] * r[2], w[0] * f[0] + w[2] * f[2]);
  $('windArrow').style.transform = `rotate(${ang}rad)`;
}
const MK = { pin: null, balls: [], tgt: null };
function markers() {
  const box = $('markers'), H = S.H;
  if (!MK.pin) { MK.pin = document.createElement('div'); MK.pin.className = 'pinm'; MK.pin.append(document.createElement('span')); box.append(MK.pin); MK.tgt = document.createElement('div'); MK.tgt.className = 'tgt'; box.append(MK.tgt); }
  if (!H || S.phase === 'menu' || S.phase === 'intro') { box.style.display = 'none'; return; }
  box.style.display = '';
  const P = curP(), b = S.shot ? ballPos() : P.ball, pin = H.pin;
  const pp = project([pin.x, pin.y + 2.3 * S.pinScale, pin.z]);
  const dPin = hyp(pin.x - b[0], pin.z - b[2]);
  if (pp && dPin > 3) { MK.pin.style.display = ''; MK.pin.style.left = pp[0] + 'px'; MK.pin.style.top = pp[1] + 'px'; MK.pin.firstChild.textContent = dPin < 18 ? Math.round(dPin * 3.281) + ' ft' : yds(dPin) + ' y'; }
  else MK.pin.style.display = 'none';
  const a = S.aim;
  const showT = (S.phase === 'aim' || S.phase === 'cpu' || S.phase === 'remote') && a.land && !CLUBS[a.club].putt && !S.spect;
  const tp = showT ? project([a.land[0], a.land[1] + 1, a.land[2]]) : null;
  if (tp) { MK.tgt.style.display = ''; MK.tgt.style.left = tp[0] + 'px'; MK.tgt.style.top = tp[1] + 'px'; MK.tgt.textContent = a.tgtLabel || yds(a.carry || 0); } else MK.tgt.style.display = 'none';
  while (MK.balls.length < S.players.length) { const d = document.createElement('div'); d.className = 'bm'; box.append(d); MK.balls.push(d); }
  S.players.forEach((p, i) => {
    const el = MK.balls[i];
    if (p.done || i === S.cur || S.players.length < 2 || hyp(p.ball[0] - b[0], p.ball[2] - b[2]) < 3) { el.style.display = 'none'; return; }
    const q = project([p.ball[0], p.ball[1] + .6, p.ball[2]]);
    if (!q) { el.style.display = 'none'; return; }
    el.style.display = ''; el.style.left = q[0] + 'px'; el.style.top = q[1] + 'px'; el.style.background = p.color; el.textContent = p.name.slice(0, 1).toUpperCase();
  });
}

// ---------- cameras ----------
const CS = { eye: [0, 10, -20], look: [0, 0, 50] };
function camTo(eye, look, k) { CS.eye = lerp3(CS.eye, eye, k); CS.look = lerp3(CS.look, look, k); }
function inTree(H, p) {
  for (const t of H.treesAt(p[0], p[2])) { const y = p[1] - t.y; if (y > -1 && y < t.h + 1 && hyp(t.x - p[0], t.z - p[2]) < t.r + .8) return true; }
  return false;
}
function addressCam(P, dt, snap) {
  const a = S.aim, b = P.ball, dir = [Math.sin(a.yaw), 0, Math.cos(a.yaw)], H = S.H;
  let eye, look;
  if (S.map) {
    const t = a.land || [b[0] + dir[0] * a.dist, 0, b[2] + dir[2] * a.dist];
    const c = lerp3(b, [t[0], H.height(t[0], t[2]), t[2]], .55), d = hyp(t[0] - b[0], t[2] - b[2]), h = Math.max(35, d * 1.05);
    eye = [c[0] - dir[0] * h * .3, c[1] + h, c[2] - dir[2] * h * .3]; look = c;
  } else if (CLUBS[a.club].putt) {
    const d = Math.min(a.dist, 14), up = 1.35 + d * .07, bk = 2.9 + d * .08, rt = [-dir[2], 0, dir[0]];
    eye = [b[0] - dir[0] * bk + rt[0] * .6, b[1] + up, b[2] - dir[2] * bk + rt[2] * .6];
    look = [b[0] + dir[0] * (d * .55 + 1), b[1], b[2] + dir[2] * (d * .55 + 1)];
  } else {
    for (const back of [8, 6, 4, 2.6]) {
      eye = [b[0] - dir[0] * back, b[1] + 1 + back * .37, b[2] - dir[2] * back];
      if (!inTree(H, eye)) break;
    }
    const lx = b[0] + dir[0] * 30, lz = b[2] + dir[2] * 30;
    look = [lx, Math.max(b[1], H.height(lx, lz)) - .2, lz];
    const gh = H.height(eye[0], eye[2]); if (eye[1] < gh + 1.5) eye[1] = gh + 1.5;
  }
  if (snap) { CS.eye = eye; CS.look = look; } else camTo(eye, look, 1 - Math.exp(-dt * 6));
}
function introCam(u) {
  const H = S.H, L = H.length, e = u * u * (3 - 2 * u);
  const p = along(H, Math.max(0, e * L - 30)), q = along(H, Math.min(L, e * L + 90));
  const hy = H.height(p.x, p.z);
  CS.eye = [p.x - Math.sin(p.dir) * 30, hy + 42 + 18 * Math.sin(Math.PI * e), p.z - Math.cos(p.dir) * 30];
  CS.look = [q.x, H.height(q.x, q.z), q.z];
}
function menuCam(t) {
  const H = S.H; if (!H) return;
  const cz = H.pin.z * .5, cx = H.centerX(cz), r = 170 + H.pin.z * .25, a = t * .06 + 2.6;
  CS.eye = [cx + Math.sin(a) * r, H.height(cx, cz) + 70, cz + Math.cos(a) * r];
  CS.look = [cx, H.height(cx, cz), cz];
}

// ---------- shot playback ----------
function swingTop(putt, power) { return putt ? -(.16 + .5 * Math.min(1, power)) : -(1.55 + .7 * Math.min(1, power)); }
function shotTheta(sh) {
  const t0 = sh.putt ? -.34 : -.28;
  if (sh.t < 0) { const u = clamp((sh.t - t0) / -t0, 0, 1); return sh.th0 * (1 - (sh.putt ? u : u * u)); }
  const thF = sh.putt ? -sh.th0 * .9 : 2.55, v = clamp(sh.t / (sh.putt ? .4 : .45), 0, 1);
  return thF * (1 - (1 - v) * (1 - v));
}
function ballPos() {
  const sh = S.shot, p = sh.res.path, n = p.length / 3, f = clamp(sh.t * 60, 0, n - 1), i = Math.floor(f), j = Math.min(i + 1, n - 1), u = f - i;
  return [p[i * 3] + (p[j * 3] - p[i * 3]) * u, p[i * 3 + 1] + (p[j * 3 + 1] - p[i * 3 + 1]) * u, p[i * 3 + 2] + (p[j * 3 + 2] - p[i * 3 + 2]) * u];
}
function hit(power, face, shape) {
  const P = curP(), a = S.aim, putt = !!CLUBS[a.club].putt;
  if (power > 1) face *= 1 + (power - 1) * 5;
  const cs = CSETS[pcs(P)], fg = putt ? cs.pf : cs.fg;
  face *= 1 - fg;
  const prm = { club: a.club, power, yaw: a.yaw, curve: putt ? 0 : a.curve, strike: putt ? 0 : a.strike, face, lie: P.lie, puttMax: a.puttMax, start: shape ? shape.start * (1 - fg) : 0, bend: shape ? shape.bend * (1 - fg * .8) : 0, name: shape ? shape.name : '', th0: S.animTh < -.3 ? S.animTh : swingTop(putt, power), cs: pcs(P) };
  P.pow = a.power;
  if (NET.mode === 'client') { netSend({ t: 'shot', pi: S.cur, p: prm }); S.phase = 'sent'; hud(); return; }
  const seed = (Math.random() * 1e9) | 0, out = fireShot(prm, seed);
  if (NET.mode === 'host') netSend({ t: 'shot', pi: S.cur, p: prm, seed, out });
}
function fireShot(prm, seed, out) {
  const P = curP(), H = S.H, putt = !!CLUBS[prm.club].putt;
  S.aim.club = prm.club; S.aim.yaw = prm.yaw;
  const st = makeShot(P.ball, prm);
  const res = simulate(H, st, { wind: putt ? [0, 0, 0] : H.wind, seed });
  if (out) { res.outcome = out.outcome; res.end = out.end; res.lastDry = out.lastDry; }
  P.prev = P.ball.slice(); P.prevLie = P.lie; P.strokes++;
  const sh = { lie0: P.prevLie, P, res, st, t: putt ? -.34 : -.28, putt, club: prm.club, power: prm.power, face: prm.face, shape: prm.name || '', evi: 0, hold: 0, fast: false, eye0: CS.eye.slice(), th0: prm.th0 || swingTop(putt, prm.power), yaw: prm.yaw, ball0: P.prev.slice(), hitDone: false };
  if (!putt && res.land && res.carry > 70) {
    const l = res.land, d = nrm([l[0] - st.p[0], 0, l[2] - st.p[2]]), rt = [-d[2], 0, d[0]];
    const clear = q => { if (q[0] < H.minX + 15 || q[0] > H.maxX - 15 || q[2] < H.minZ + 15 || q[2] > H.maxZ - 15) return false; for (const t of H.treesAt(q[0], q[2])) if (hyp(t.x - q[0], t.z - q[2]) < t.r + 4) return false; for (const t of H.treesAt((q[0] + l[0]) / 2, (q[2] + l[2]) / 2)) if (hyp(t.x - (q[0] + l[0]) / 2, t.z - (q[2] + l[2]) / 2) < t.r + 2) return false; return true; };
    const sd = (seed & 1) ? 1 : -1;
    let pos = null;
    for (const [f, s] of [[30, 9 * sd], [30, -9 * sd], [24, 0], [-14, 14 * sd], [-14, -14 * sd]]) { const q = [l[0] + d[0] * f + rt[0] * s, 0, l[2] + d[2] * f + rt[2] * s]; if (clear(q)) { pos = q; break; } }
    if (pos) { pos[1] = Math.max(H.height(pos[0], pos[2]), WATER) + 5.5; sh.lc = { pos, at: Math.max(1.4, l[3] - 1.5) }; }
  }
  S.shot = sh; S.phase = 'flight'; S.lastTracer = null; NET.resultDone = false;
  $('skip').classList.remove('hide');
  hud();
  return { outcome: res.outcome, end: res.end, lastDry: res.lastDry };
}
function onEvent(e) {
  if (e.k === 'land') SFX.land(4);
  else if (e.k === 'bounce') SFX.land(e.i);
  else if (e.k === 'tree') SFX.tree();
  else if (e.k === 'pin') SFX.pin();
  else if (e.k === 'cup') SFX.cup();
  else if (e.k === 'lip') { SFX.lip(); }
  else if (e.k === 'splash') SFX.splash();
}
function updateFlight(dt) {
  const sh = S.shot, r = sh.res, H = S.H, pin = H.pin;
  let b = ballPos();
  const dc = hyp(b[0] - pin.x, b[2] - pin.z), onG = b[1] - H.height(b[0], b[2]) < .1;
  let ts = sh.fast ? 4 : 1;
  const drama = r.outcome === 'holed' || r.minCup < .5;
  if (!sh.fast && drama && dc < 2.5 && onG) ts = .35;
  sh.t = Math.min(sh.t + dt * ts, r.t);
  if (!sh.hitDone && sh.t >= 0) { sh.hitDone = true; SFX.hit(Math.min(1, sh.power), sh.putt); buzz(sh.putt ? 10 : 25); fxImpact(sh); }
  while (sh.evi < r.ev.length && r.ev[sh.evi].t <= sh.t) { const e = r.ev[sh.evi++]; onEvent(e); fxEvent(e, ballPos()); }
  b = ballPos();
  // camera
  const k = 1 - Math.exp(-dt * 3.2), bk = 1 - Math.exp(-dt * 9);
  if (sh.putt) {
    const d0 = nrm([r.path[3] - r.path[0] || Math.sin(S.aim.yaw), 0, r.path[5] - r.path[2] || Math.cos(S.aim.yaw)]);
    let eye = [b[0] - d0[0] * 2.9 - d0[2] * .6, b[1] + 1.35, b[2] - d0[2] * 2.9 + d0[0] * .6];
    if (sh.t < .1) eye = CS.eye;
    if (drama && dc < 2.5) eye = [pin.x - d0[0] * 1.1 + d0[2] * .9, pin.y + .45, pin.z - d0[2] * 1.1 - d0[0] * .9];
    camTo(eye, b, drama && dc < 2.5 ? 1 - Math.exp(-dt * 2) : k);
  } else if (sh.lc && sh.t >= sh.lc.at) {
    CS.eye = lerp3(CS.eye, sh.lc.pos, sh.lcSnap ? 1 - Math.exp(-dt * .5) : 1); sh.lcSnap = true;
    CS.look = lerp3(CS.look, b, sh.lcLook ? bk : 1); sh.lcLook = true;
    if (drama && dc < 3) camTo([pin.x + (b[0] - pin.x) * 2 + 1.5, pin.y + .9, pin.z + (b[2] - pin.z) * 2 + 1.5], b, 1 - Math.exp(-dt * 1.5));
  } else if (sh.t < 1.1) {
    if (sh.t > .08) CS.look = lerp3(CS.look, b, bk);
  } else {
    const f = Math.floor(sh.t * 60), p = r.path, i = Math.max(0, Math.min(f, p.length / 3 - 1)), j = Math.max(0, i - 6);
    const hv = nrm([p[i * 3] - p[j * 3], 0, p[i * 3 + 2] - p[j * 3 + 2]]);
    let eye = [b[0] - hv[0] * 15, b[1] + 4.5, b[2] - hv[2] * 15];
    if (inTree(H, eye)) eye = [b[0] - hv[0] * 7, b[1] + 6, b[2] - hv[2] * 7];
    const gh = H.height(eye[0], eye[2]); if (eye[1] < gh + 2) eye[1] = gh + 2;
    camTo(eye, b, k); CS.look = lerp3(CS.look, b, bk);
  }
  if (sh.t >= r.t) { sh.hold += dt; if (sh.hold > (r.outcome === 'holed' ? 1.4 : .9)) finishShot(); }
}
function findDrop(H, from, prev) {
  let x = from[0], z = from[1];
  const d = nrm([prev[0] - x, 0, prev[2] - z]);
  for (let i = 0; i < 60; i++) {
    const s = H.surface(x, z);
    if (s !== S_WATER && s !== S_OB && s !== S_SAND && H.height(x, z) > WATER + .3) { x += d[0] * 1.5; z += d[2] * 1.5; return [x, H.height(x, z), z]; }
    x += d[0] * 1.5; z += d[2] * 1.5;
  }
  return prev.slice();
}
const SCORE_NAMES = { '-4': 'Condor', '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', '0': 'Par', '1': 'Bogey', '2': 'Double bogey', '3': 'Triple bogey' };
function finishShot() {
  const sh = S.shot, P = sh.P, r = sh.res, H = S.H, pin = H.pin;
  if (S.phase !== 'flight') return;
  S.phase = 'result'; $('skip').classList.add('hide');
  // keep tracer
  if (!sh.putt) { const n = Math.floor(((r.land ? r.land[3] : r.t)) * 60); S.lastTracer = r.path.slice(0, Math.max(6, (n + 1) * 3)); S.tracerFade = 1; S.lastTracerTr = P.tr; }
  let wait = 1900;
  if (r.outcome === 'holed') {
    P.done = true; P.ball = [pin.x, pin.y, pin.z];
    const d = P.strokes - H.par;
    if (P.strokes === 1) { toast('Hole in one!', P.name + ' · ace on ' + H.name, 4200, '#ffd84a'); confetti(260); SFX.crowd(1); wait = 4300; }
    else {
      const nm = SCORE_NAMES[d] || (d > 0 ? '+' + d : d);
      toast(nm + (d < 0 ? '!' : ''), P.name + ' holes out in ' + P.strokes, 2600, d < 0 ? '#ffd84a' : '#fff');
      if (d <= -2) { confetti(160); SFX.crowd(1); wait = 3400; } else if (d === -1) { confetti(60); SFX.crowd(.7); wait = 2900; } else if (hyp(sh.st.p[0] - pin.x, sh.st.p[2] - pin.z) > 4) SFX.crowd(.45);
      else SFX.crowd(.2);
    }
  } else if (r.outcome === 'water') {
    P.strokes++; P.ball = findDrop(H, r.lastDry, P.prev); toast('Splash', 'Penalty stroke · drop at the water\'s edge', 2200, '#7cc8ff'); SFX.groan();
  } else if (r.outcome === 'ob') {
    P.strokes++; P.ball = P.prev.slice(); toast('Out of bounds', 'Stroke and distance · replay', 2200, '#ff8a7a'); SFX.groan();
  } else {
    P.ball = [r.end[0], H.height(r.end[0], r.end[2]), r.end[2]];
  }
  if (r.outcome === 'ob') P.lie = P.prevLie; else P.lie = H.surface(P.ball[0], P.ball[2]);
  if (S.log) S.log.push([S.hi, P.name, CLUBS[sh.club].s, +sh.power.toFixed(2), r.outcome, SURF_NAME[P.lie], +hyp(P.ball[0] - pin.x, P.ball[2] - pin.z).toFixed(1)]);
  if (r.outcome === 'rest') {
    const dl = hyp(P.ball[0] - pin.x, P.ball[2] - pin.z);
    const near = P.lie === S_GREEN || P.lie === S_FRINGE ? (dl < 6 ? dl.toFixed(1) + ' ft' : Math.round(dl * 3.281) + ' ft') : yds(dl) + ' yds to go';
    const nearTxt = P.lie === S_GREEN || P.lie === S_FRINGE ? (dl * 3.281 < 10 ? (dl * 3.281).toFixed(1) + ' ft' : Math.round(dl * 3.281) + ' ft') : near;
    if (r.ev.some(e => e.k === 'lip')) { toast('Lip out', 'So close', 2000, '#ffd84a'); SFX.groan(); }
    else if (!sh.putt && dl < 2.5) { toast('Stuck it', nearTxt + ' · ' + SURF_NAME[P.lie], 2200, '#ffd84a'); SFX.crowd(.45); }
    else toast(SURF_NAME[P.lie], nearTxt, 1700);
  }
  if (!sh.putt) {
    const st = sh.st, lat = r.land ? (() => { const d = [Math.sin(S.aim.yaw), Math.cos(S.aim.yaw)], v = [r.land[0] - st.p[0], r.land[2] - st.p[2]]; return -(v[0] * d[1] - v[1] * d[0]); })() : 0;
    showStats([['Ball speed', Math.round(st.v0 * 2.237) + ' mph'], ['Launch', (st.la / D2R).toFixed(1) + '°'], ['Spin', Math.round(st.spin / RPM).toLocaleString() + ' rpm'], ['Apex', yds(r.apex) + ' yds'], ['Carry', r.carry ? yds(r.carry) + ' yds' : '—'], ['Total', yds(r.total) + ' yds'], ['Offline', Math.abs(lat) < .5 ? 'on line' : yds(Math.abs(lat)) + (lat > 0 ? ' R' : ' L')]].concat(sh.shape ? [['Shape', sh.shape]] : []));
  }
  progShot(sh, r, P);
  if (r.outcome === 'holed' && P.strokes - H.par <= -1) fireworks(pin, P.strokes === 1 ? 9 : P.strokes - H.par <= -2 ? 6 : 3);
  if (!P.done && P.strokes >= H.par + 5) { P.done = true; P.picked = true; setTimeout(() => toast('Picked up', P.name + ' takes ' + P.strokes, 1600), wait - 200); wait += 1600; }
  S.lastSwing = { P, ball: sh.ball0, yaw: sh.yaw, th: shotTheta(sh), putt: sh.putt, club: sh.club };
  S.shot = null;
  hud();
  setTimeout(() => { if (NET.mode === 'client') NET.resultDone = true; else nextTurn(); }, wait / (S.dbg || 1));
}

// ---------- turns & holes ----------
function nextTurn() {
  if (NET.mode === 'client') return;
  const H = S.H, act = S.players.filter(p => !p.done);
  if (!act.length) { S.phase = 'wait'; setTimeout(endHole, 600); return; }
  let P = S.order.map(i => S.players[i]).find(p => !p.done && p.strokes === 0);
  if (!P) P = act.reduce((a, b) => hyp(a.ball[0] - H.pin.x, a.ball[2] - H.pin.z) >= hyp(b.ball[0] - H.pin.x, b.ball[2] - H.pin.z) ? a : b);
  S.cur = S.players.indexOf(P); S.lastSwing = null; S.animTh = 0;
  setupAim(P); updatePlan();
  S.map = false;
  if (NET.mode === 'host') netSend({ t: 'turn', cur: S.cur, ps: netPS() });
  if (NET.mode === 'host' && P.type === 0 && P.owner !== 'host') { S.phase = 'remote'; }
  else if (P.type === 0) {
    const humans = NET.mode === 'off' ? S.players.filter(p => p.type === 0).length : 1;
    if (humans > 1 && S.lastHuman !== S.cur) { S.phase = 'pass'; $('passName').textContent = P.name; $('passName').style.color = P.color; $('pass').classList.remove('hide'); }
    else enterAim(P);
    S.lastHuman = S.cur;
  } else { if (cartDist(P) > cartRange(P) + 1) cartPark(P); cpuTurn(); }
  hud();
}
function startHole() {
  const idx = S.course.holes[S.hi];
  if (S.sc) freeScene(S.sc);
  S.H = buildHole(idx, S.seed); S.H.noCart = cartCourse(); S.sc = buildScene(S.H, S.T);
  const H = S.H;
  for (const p of S.players) { p.ball = [H.tee.x, H.tee.y, 0]; p.lie = S_TEE; p.strokes = 0; p.done = false; p.picked = false; p.sandAt = null; }
  fxClear(); cartStop(); cartHoleStart();
  if (S.hi === 0) S.order = S.players.map((_, i) => i);
  else { const prev = S.hi - 1; S.order = S.order.slice().sort((a, b) => S.players[a].scores[prev] - S.players[b].scores[prev]); }
  S.cur = S.order[0]; S.lastTracer = null; S.lastHuman = -1;
  setupAim(S.players[S.cur]); updatePlan();
  $('inN').textContent = 'Hole ' + (S.hi + 1); $('inM').textContent = `${H.name} · Par ${H.par} · ${yds(H.length)} yds`;
  { const ck = REC.cache[recKey(COURSES.indexOf(S.course))]; $('inR').textContent = S.hi === 0 && ck && ck.list[0] ? 'Course record ' + recLine(ck.list[0]) : ''; }
  $('intro').classList.remove('hide'); $('intro').style.opacity = 1;
  S.phase = 'intro'; S.introT = 0; $('hud').classList.add('intro');
  hud();
}
function skipIntro() { if (S.phase !== 'intro') return; $('hud').classList.remove('intro'); $('intro').style.opacity = 0; setTimeout(() => $('intro').classList.add('hide'), 500); S.phase = 'wait'; addressCam(S.players[S.order[0]], 0, true); nextTurn(); }
function scoreCell(v, par) {
  const td = document.createElement('td'); if (v == null) { td.textContent = '·'; return td; }
  const s = document.createElement('span'), d = v - par; s.textContent = v;
  if (d <= -2) s.className = 's-b s-e'; else if (d === -1) s.className = 's-b'; else if (d === 1) s.className = 's-o'; else if (d >= 2) s.className = 's-o s-d';
  td.append(s); return td;
}
function scoreTable() {
  const holes = S.course.holes, wrap = document.createElement('div'); wrap.className = 'scroll';
  const t = document.createElement('table'); t.className = 'sc';
  const hr = t.insertRow(); const h0 = document.createElement('th'); h0.textContent = 'Hole'; hr.append(h0);
  holes.forEach((_, i) => { const th = document.createElement('th'); th.textContent = i + 1; hr.append(th); });
  for (const s of ['Tot', '±']) { const th = document.createElement('th'); th.textContent = s; hr.append(th); }
  const pr = t.insertRow(); const p0 = pr.insertCell(); p0.textContent = 'Par';
  let tp = 0; holes.forEach(h => { const c = pr.insertCell(); c.textContent = HOLES[h].par; tp += HOLES[h].par; });
  pr.insertCell().textContent = tp; pr.insertCell().textContent = '';
  for (const p of S.players) {
    const r = t.insertRow(); const n = r.insertCell(); const dot = document.createElement('span'); dot.className = 'dot'; dot.style.cssText = `display:inline-block;margin-right:6px;background:${p.color}`; n.append(dot, p.name);
    let tot = 0; holes.forEach((h, i) => { r.append(scoreCell(p.scores[i], HOLES[h].par)); if (p.scores[i] != null) tot += p.scores[i]; });
    r.insertCell().textContent = tot || '·'; r.insertCell().textContent = toPar(totalPar(p));
  }
  wrap.append(t); return wrap;
}
function showCard(title, btns) {
  const body = $('cardBody'); body.replaceChildren();
  const h = document.createElement('h2'); h.textContent = title; h.style.marginTop = '0'; body.append(h, scoreTable());
  const bx = $('cardBtns'); bx.replaceChildren();
  for (const [label, fn, pri] of btns) { const b = document.createElement('button'); b.textContent = label; if (pri) b.className = 'pri'; b.onclick = () => { SFX.click(); $('card').classList.add('hide'); fn(); }; bx.append(b); }
  $('card').classList.remove('hide');
}
function endHole() {
  for (const p of S.players) p.scores[S.hi] = p.strokes;
  progHole();
  const last = S.hi === S.course.holes.length - 1;
  if (NET.mode === 'host') netSend({ t: last ? 'final' : 'holeEnd', ps: netPS() });
  if (!last) showCard(`After hole ${S.hi + 1}`, [['Next hole', () => { S.hi++; if (NET.mode === 'host') netSend({ t: 'hole', hi: S.hi }); startHole(); }, true]]);
  else finalResults();
}
function finalResults() {
  S.phase = 'final';
  const body = $('cardBody'); body.replaceChildren();
  const ranked = S.players.slice().sort((a, b) => totalPar(a) - totalPar(b));
  const h = document.createElement('h1'); h.style.fontSize = '44px';
  h.textContent = S.players.length > 1 ? ranked[0].name + ' wins' : 'Round complete'; body.append(h);
  const lead = document.createElement('div'); lead.className = 'lead';
  ranked.forEach((p, i) => { const d = document.createElement('div'); const a = document.createElement('span'); a.textContent = i + 1; const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = p.color; const n = document.createElement('span'); n.textContent = p.name; const s = document.createElement('span'); s.textContent = toPar(totalPar(p)); d.append(a, dot, n, s); lead.append(d); });
  body.append(lead, scoreTable());
  const best = store.get('tracer-golf-best', {}); let nb = false;
  const bk = S.course.name; for (const p of S.players) if (isMine(p)) { const v = totalPar(p); if (best[bk] == null || v < best[bk]) { best[bk] = v; nb = true; } }
  store.set('tracer-golf-best', best);
  if (nb) { const n = document.createElement('p'); n.className = 'best'; n.textContent = 'New personal best on ' + S.course.name + ': ' + toPar(best[bk]); body.append(n); }
  progRoundEnd(body);
  recFinal(body);
  const bx = $('cardBtns'); bx.replaceChildren();
  const b1 = document.createElement('button'); b1.textContent = 'Main menu'; b1.onclick = () => { $('card').classList.add('hide'); toMenu(); };
  const b2 = document.createElement('button'); b2.textContent = 'Play again'; b2.className = 'pri'; b2.onclick = () => { $('card').classList.add('hide'); startRound(); };
  const b0 = document.createElement('button'); b0.textContent = 'All games'; b0.onclick = () => { location.href = 'https://notkeycon-oss.github.io/'; };
  bx.append(b0, b1); if (NET.mode !== 'client') bx.append(b2);
  $('card').classList.remove('hide');
  if (ranked[0].type === 0) confetti(120);
}
function recFinal(body) {
  const ci = COURSES.indexOf(S.course), box = document.createElement('div'); box.className = 'recbox'; body.append(box);
  const say = (t, cls) => { box.replaceChildren(); const h = document.createElement('b'); h.textContent = 'Course records'; const p = document.createElement('p'); p.textContent = t; if (cls) p.className = cls; box.append(h, p); return p; };
  const mine = S.players.filter(p => p.type === 0 && (NET.mode === 'off' || isMine(p)));
  if (!mine.length) { box.remove(); return; }
  if (!REAL()) { say('Records only count in Realistic mode. Switch Difficulty to Realistic to compete.'); return; }
  const go = () => {
    const a = recAccount();
    if (!a) {
      const p = say('Sign in with your arcade racer name and PIN to post this round.');
      const b = document.createElement('button'); b.textContent = 'Sign in and post'; b.className = 'recbtn'; b.onclick = () => recSignUI(go); box.append(b); return;
    }
    if (GCFG.pause) { say('Record posting is paused by the admin right now.'); return; }
    const me = mine.length === 1 ? mine[0] : mine.find(p => p.name.trim().toLowerCase() === a.name.toLowerCase());
    if (!me) { say('Signed in as ' + a.name + '. In pass-and-play rounds, name a player ' + a.name + ' to post their score.'); return; }
    const strokes = me.scores.reduce((x, v) => x + (v || 0), 0);
    say('Posting ' + strokes + ' for ' + a.name + '…');
    recPost(ci, strokes).then(r => {
      const top = r.list[0], p = say('');
      if (r.improved && r.rank === 1) { p.textContent = 'New course record! ' + strokes + ' (' + toPar(strokes - coursePar(ci)) + ') by ' + a.name + '.'; p.className = 'recnew'; confetti(160); SFX.crowd(1); }
      else if (r.improved) p.textContent = 'Posted ' + strokes + ' (' + toPar(strokes - coursePar(ci)) + '). You’re #' + r.rank + ' on ' + S.course.name + '. Record: ' + recLine(top) + '.';
      else p.textContent = 'Your best here is still ' + r.prev.s + ' (#' + r.rank + '). Record: ' + recLine(top) + '.';
    }).catch(e => { if (e.message === 'SIGNIN') { recSignOut(); go(); } else say('Couldn’t post right now. ' + (/403|401/.test(e.message) ? 'This racer can’t post.' : 'Check your connection.')); });
  };
  go();
}
function recSignUI(done) {
  const o = $('signOv'); o.classList.remove('hide'); $('sgErr').textContent = ''; $('sgPin').value = '';
  const a = recAccount(); $('sgName').value = a ? a.name : (S.cfg.players[0] && S.cfg.players[0].name) || '';
  setTimeout(() => $('sgName').focus(), 50);
  $('sgCancel').onclick = () => o.classList.add('hide');
  $('sgForm').onsubmit = async e => {
    e.preventDefault(); $('sgErr').textContent = 'Signing in…';
    try { await recSignIn($('sgName').value, $('sgPin').value); o.classList.add('hide'); if (done) done(); }
    catch (er) { $('sgErr').textContent = er.message; }
  };
}
async function recBoard(ci) {
  $('recOv').classList.remove('hide');
  const tabs = $('recTabs'); tabs.replaceChildren();
  COURSES.forEach((c, i) => { const b = document.createElement('button'); b.textContent = c.name; b.className = i === ci ? 'on' : ''; b.onclick = () => recBoard(i); tabs.append(b); });
  const L = $('recList'); L.replaceChildren(); const msg = document.createElement('p'); msg.className = 'mut'; msg.textContent = 'Loading…'; L.append(msg);
  const a = recAccount();
  $('recWho').textContent = a ? 'Signed in as ' + a.name : 'Sign in with your arcade racer name to post rounds';
  $('recSign').textContent = a ? 'Sign out' : 'Sign in';
  $('recSign').onclick = () => { if (recAccount()) { recSignOut(); recBoard(ci); } else recSignUI(() => recBoard(ci)); };
  try {
    const list = await recLoad(ci, true); L.replaceChildren();
    const par = coursePar(ci);
    const head = document.createElement('p'); head.className = 'mut'; head.textContent = COURSES[ci].name + ' · par ' + par + ' · Realistic mode rounds'; L.append(head);
    if (!list.length) { const p = document.createElement('p'); p.textContent = 'No rounds posted yet. Finish a round in Realistic mode to set the first record.'; L.append(p); return; }
    const t = document.createElement('table'); t.className = 'sc rec';
    list.slice(0, 20).forEach((r, i) => {
      const row = t.insertRow(); if (a && r.id === a.id) row.className = 'me';
      row.insertCell().textContent = i === 0 ? '★' : i + 1; row.insertCell().textContent = r.n;
      row.insertCell().textContent = toPar(r.s - par); row.insertCell().textContent = r.s;
      row.insertCell().textContent = r.d ? new Date(r.d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    });
    L.append(t);
  } catch (e) { msg.textContent = 'Couldn’t load records. Check your connection.'; }
}
function startRound() {
  ac();
  const cfg = S.cfg; store.set('tracer-golf-cfg', cfg);
  S.T = themeFor(cfg.tod, cfg.course); S.course = COURSES[cfg.course]; S.seed = (Math.random() * 1e6) | 0;
  const roster = NET.mode === 'host' ? netRoster() : cfg.players.map((p, i) => ({ name: p.name, type: p.type, owner: 'host', look: fixLook(p.look, i), cs: p.type === 0 ? progSet() : 'std', tr: p.type === 0 ? progTracer() : 'classic', cl: p.type === 0 && i === 0 ? progCart() : null }));
  S.players = roster.map((p, i) => ({ name: (p.name || '').trim().slice(0, 14) || 'Player ' + (i + 1), type: p.type, owner: p.owner || 'host', look: fixLook(p.look, i), color: PCOL[i], scores: [], ball: [0, 0, 0], lie: S_TEE, strokes: 0, cs: CSETS[p.cs] ? p.cs : 'std', tr: TRACERS[p.tr] ? p.tr : 'classic', cl: p.cl && typeof p.cl === 'object' ? p.cl : null }));
  progRoundStart();
  if (NET.mode === 'host') { NET.started = true; $('lobby').classList.add('hide'); netSend({ t: 'start', course: cfg.course, tod: cfg.tod, mode: cfg.mode || 'real', seed: S.seed, players: S.players.map(p => ({ name: p.name, type: p.type, owner: p.owner, look: p.look, cs: p.cs, tr: p.tr, cl: p.cl })) }); }
  S.hi = 0; $('menu').classList.add('hide'); $('hud').classList.remove('hide');
  startHole();
}
function toMenu() {
  cartStop();
  if (NET.mode !== 'off') netClose();
  S.phase = 'menu'; S.shot = null; $('hud').classList.add('hide'); $('menu').classList.remove('hide'); $('card').classList.add('hide'); $('pass').classList.add('hide'); $('intro').classList.add('hide');
  previewScene(); buildMenu(); progMenu();
}
function previewScene() {
  S.T = themeFor(S.cfg.tod, S.cfg.course);
  if (S.sc) freeScene(S.sc);
  S.H = buildHole(COURSES[S.cfg.course].holes[0], 1); S.sc = buildScene(S.H, S.T); S.players = []; S.cur = -1;
}

// ---------- CPU ----------
function puttSolve(P) {
  const H = S.H, b = P.ball, pin = H.pin, dPin = hyp(pin.x - b[0], pin.z - b[2]);
    const dec = H.roll(P.lie), dh = pin.y - b[1], plays = Math.max(.1, dPin + dh * (G * 5 / 7) / dec), range = puttRange(plays), vmax = Math.sqrt(2 * dec * range);
    const want = dPin + .35, yaw0 = Math.atan2(pin.x - b[0], pin.z - b[2]);
    let yaw = yaw0, pw = clamp(Math.sqrt((plays + .35) / range), .05, 1), bestE = 1e9, best = [yaw, pw];
    for (let i = 0; i < 10; i++) {
      const r = simulate(H, makeShot(b, { club: PUTTER, power: pw, yaw, face: 0, curve: 0, strike: 0, lie: P.lie, puttMax: vmax }), { rec: false });
      const e = r.outcome === 'holed' ? 0 : hyp(r.end[0] - pin.x, r.end[2] - pin.z) + (r.outcome !== 'rest' ? 50 : 0);
      if (e < bestE) { bestE = e; best = [yaw, pw]; }
      if (r.outcome === 'holed') break;
      const ae = angN(Math.atan2(r.end[0] - b[0], r.end[2] - b[2]) - yaw0); yaw = angN(yaw - ae * .9);
      const got = hyp(r.end[0] - b[0], r.end[2] - b[2]); pw = clamp(pw * Math.sqrt(want / Math.max(.05, got)), .03, 1);
    }
    if (bestE > 0) {
      const b0 = best.slice();
      outer: for (const dp of [1, .96, 1.04, .92, 1.08]) for (let dy = -1.6; dy <= 1.6; dy += .2) {
        const yy = b0[0] + dy * D2R, pp = clamp(b0[1] * dp, .02, 1);
        const r = simulate(H, makeShot(b, { club: PUTTER, power: pp, yaw: yy, face: 0, curve: 0, strike: 0, lie: P.lie, puttMax: vmax }), { rec: false });
        if (r.outcome === 'holed') { best = [yy, pp]; bestE = 0; break outer; }
      }
    }
    return [best[0], best[1], vmax, bestE === 0];
}
function cpuPlan(P) {
  const H = S.H, b = P.ball, pin = H.pin, sk = SKILL[P.type], dPin = hyp(pin.x - b[0], pin.z - b[2]);
  if (P.lie === S_GREEN || (P.lie === S_FRINGE && dPin < 20) || dPin < 6) {
    const best = puttSolve(P), vmax = best[2];
    return { club: PUTTER, yaw: best[0] + gauss() * sk.putA * D2R, power: clamp(best[1] * (1 + gauss() * sk.putP), .02, 1), face: 0, dist: dPin, puttMax: vmax };
  }
  const plays = dPin + (pin.y - b[1]);
  const ps = clamp(dPin / 90, .2, 1), pen = { [S_ROUGH]: 14 * ps, [S_SAND]: 22 * ps, [S_FRINGE]: 1 * ps, [S_GREEN]: -4 * ps, [S_FAIR]: 0, [S_TEE]: 0, [S_WATER]: 260, [S_OB]: 260 };
  let best = null;
  for (let c = 0; c < 12; c++) {
    if (c === 0 && P.lie !== S_TEE) continue;
    const reach = carryOf(c, P.lie);
    if (reach > plays * 1.6 && c < 8) continue;
    if (reach < plays * .5 && c > 3 && best) continue;
    const goPin = reach >= plays * .97;
    const tgs = goPin ? [Math.max(0, 1 - 1.3 / dPin), .86, .72].map(f => [b[0] + (pin.x - b[0]) * f, b[2] + (pin.z - b[2]) * f]) : [layupPoint(H, b, reach)];
    for (const tg of tgs) {
      const td = hyp(tg[0] - b[0], tg[1] - b[2]), tdh = H.height(tg[0], tg[1]) - b[1];
      if (td < 4) continue;
      const tyaw = Math.atan2(tg[0] - b[0], tg[1] - b[2]);
      let yaw = tyaw, pw = reach >= td + tdh ? solvePower(c, td + tdh, P.lie, 0) : 1;
      if (tgs.length > 1 && pw > .999 && tg !== tgs[0]) continue;
      for (let it = 0; it < 3; it++) {
        const r = simulate(H, makeShot(b, { club: c, power: pw, yaw, curve: 0, strike: 0, face: 0, lie: P.lie, cs: pcs(P) }), { wind: H.wind, rec: false, toLand: true });
        if (!r.land) break;
        yaw = angN(yaw - angN(Math.atan2(r.land[0] - b[0], r.land[2] - b[2]) - tyaw));
        if (pw < 1) { const got = hyp(r.land[0] - b[0], r.land[2] - b[2]); pw = clamp(pw * Math.pow(td / Math.max(1, got), .8), .08, 1); }
      }
      let sc = 0;
      for (const [fp, fy] of [[1, 0], [1.025, .45], [.975, -.45]]) {
        const r = simulate(H, makeShot(b, { club: c, power: Math.min(1.05, pw * fp), yaw: yaw + fy * D2R, curve: 0, strike: 0, face: 0, lie: P.lie, cs: pcs(P) }), { wind: H.wind, rec: false });
        sc += (r.outcome === 'holed' ? -20 : hyp(r.end[0] - pin.x, r.end[2] - pin.z) + (r.outcome === 'rest' ? pen[H.surface(r.end[0], r.end[2])] || 0 : 260)) / 3;
      }
      if (S.cdbg) S.cdbg.push([c, +td.toFixed(0), +pw.toFixed(2), +sc.toFixed(1)]);
      if (!best || sc < best.sc) best = { sc, club: c, yaw, power: pw, dist: td };
    }
  }
  return { club: best.club, yaw: best.yaw + gauss() * sk.aim * D2R, power: clamp(best.power * (1 + gauss() * sk.pow), .05, 1.05), face: gauss() * sk.face, dist: best.dist };
}
function cpuTurn() {
  const P = curP();
  S.phase = 'cpu';
  const plan = cpuPlan(P);
  S.aim.club = plan.club; S.aim.dist = plan.dist; S.aim.curve = 0; S.aim.strike = 0;
  S.cpu = { plan, t: 0, yaw0: S.aim.yaw };
  S.planDirty = true;
}
function updateCpu(dt) {
  const c = S.cpu; c.t += dt;
  const u = clamp(c.t / 1.1, 0, 1), e = u * u * (3 - 2 * u);
  S.aim.yaw = c.yaw0 + angN(c.plan.yaw - c.yaw0) * e;
  if (c.t < 1.15) S.planDirty = true;
  if (c.t > 1.2) { S.aim.power = clamp((c.t - 1.2) / .7, 0, 1) * c.plan.power; powUI(); S.cpuProg = clamp((c.t - 1.4) / .7, 0, 1); } else S.cpuProg = 0;
  if (c.t > 2.15) { S.aim.yaw = c.plan.yaw; if (c.plan.puttMax) S.aim.puttMax = c.plan.puttMax; S.cpu = null; hit(c.plan.power, c.plan.face); }
}

// ---------- input ----------
let drag = null;
function setupInput() {
  cv.addEventListener('pointerdown', e => {
    ac();
    if (S.phase === 'locker') { S.lockDrag = { x: e.clientX, a: S.lockAng }; try { cv.setPointerCapture(e.pointerId); } catch (er) { } return; }
    if (S.phase === 'intro') { skipIntro(); return; }
    if (S.phase === 'flight') { S.shot.fast = true; return; }
    if (S.phase !== 'aim') return;
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, yaw: S.aim.yaw };
    try { cv.setPointerCapture(e.pointerId); } catch (er) { }
  });
  cv.addEventListener('pointermove', e => {
    if (S.lockDrag && S.phase === 'locker') { S.lockAng = S.lockDrag.a - (e.clientX - S.lockDrag.x) * .008; return; }
    if (!drag || S.phase !== 'aim') return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6 || Math.abs(e.clientY - drag.y) > 6) drag.moved = true;
    if (drag.moved) { const k = CLUBS[S.aim.club].putt ? .0016 : S.map ? .004 : .0026; S.aim.yaw = drag.yaw - dx * k; S.planDirty = true; }
  });
  cv.addEventListener('pointerup', e => {
    S.lockDrag = null;
    if (drag && !drag.moved && performance.now() - drag.t < 400 && S.phase === 'aim') tapTarget(e.clientX, e.clientY);
    drag = null;
  });
  cv.addEventListener('pointercancel', () => drag = null);
  // power bar
  const pwEl = $('power'); let pOn = false;
  const setPow = e => { const t = $('powTrack').getBoundingClientRect(); S.aim.power = clamp((t.bottom - e.clientY) / t.height, .02, 1); S.aim.autoPow = false; S.planDirty = true; powUI(); };
  pwEl.addEventListener('pointerdown', e => { ac(); if (S.phase !== 'aim') return; pOn = true; try { pwEl.setPointerCapture(e.pointerId); } catch (er) { } setPow(e); });
  pwEl.addEventListener('pointermove', e => { if (pOn) setPow(e); });
  pwEl.addEventListener('pointerup', () => pOn = false); pwEl.addEventListener('pointercancel', () => pOn = false);
  addEventListener('wheel', e => {
    if (S.phase !== 'aim' || !$('card').classList.contains('hide')) return;
    e.preventDefault(); nudgePow(-Math.sign(e.deltaY) * (e.shiftKey ? .05 : .01));
  }, { passive: false });
  // swing pad: drag down, then swing up; the drawn line is the ball's path
  const pad = $('pad');
  let sw = null; SWREF = () => sw;
  pad.addEventListener('pointerdown', e => {
    ac();
    if (S.phase !== 'aim') return;
    const r = pad.getBoundingClientRect(), p = [e.clientX - r.left, e.clientY - r.top, performance.now()];
    sw = { pts: [p], start: p, bottom: p, down: false, dpts: null, r };
    S.swing = true; PAD.trail = null; $('padShape').textContent = '';
    try { pad.setPointerCapture(e.pointerId); } catch (er) { }
    drawPad();
  });
  pad.addEventListener('pointermove', e => {
    if (!sw) return;
    const r = sw.r, p = [e.clientX - r.left, e.clientY - r.top, performance.now()];
    sw.pts.push(p);
    if (!sw.down) {
      if (p[1] > sw.bottom[1]) sw.bottom = p;
      if (sw.bottom[1] - sw.start[1] > 22 && p[1] < sw.bottom[1] - 10) { sw.down = true; sw.dpts = [sw.bottom, p]; }
      $('padHint').textContent = sw.bottom[1] - sw.start[1] > 22 ? 'Now swing up' : 'Keep dragging down';
    } else {
      sw.dpts.push(p);
      const sh = shapeOf(sw.dpts, CLUBS[S.aim.club].putt); $('padShape').textContent = sh.name;
      if (p[1] <= sw.start[1] - Math.max(28, r.height * .15)) {
        PAD.trail = sw.pts; PAD.tt = performance.now(); const pts = sw.dpts;
        sw = null; S.swing = false;
        const fin = shapeOf(pts, CLUBS[S.aim.club].putt);
        $('padShape').textContent = fin.name; $('padHint').textContent = fin.slow ? 'Slow swing: a little short' : 'Drag down, then swing up';
        hit(S.aim.power * (fin.slow ? .93 : 1) * (1 - (fin.mishit || 0) * (1 - CSETS[pcs(curP())].fg)), 0, fin);
      }
    }
    drawPad();
  });
  const endSw = () => { if (sw) { sw = null; S.swing = false; $('padHint').textContent = 'Swing up past where you started'; $('padShape').textContent = ''; drawPad(); } };
  pad.addEventListener('pointerup', endSw); pad.addEventListener('pointercancel', endSw);
  // spin widget
  const sp = $('spin'); let spOn = false;
  const setSpin = e => {
    const r = sp.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2 * .76), y = -(e.clientY - r.top - r.height / 2) / (r.height / 2 * .76);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .2) { x = 0; y = 0; }
    S.aim.curve = 0; S.aim.strike = +clamp(y, -1, 1).toFixed(2); S.aim.autoPow = !REAL(); S.planDirty = true; spinUI();
  };
  sp.addEventListener('pointerdown', e => { if (S.phase !== 'aim' || CLUBS[S.aim.club].putt) return; spOn = true; try { sp.setPointerCapture(e.pointerId); } catch (er) { } setSpin(e); });
  sp.addEventListener('pointermove', e => { if (spOn) setSpin(e); });
  sp.addEventListener('pointerup', () => spOn = false);
  const clubStep = d => { if (S.phase !== 'aim') return; const nc = clamp(S.aim.club + d, 0, CLUBS.length - 1); if (nc === S.aim.club) return; S.aim.club = nc; S.aim.autoPow = !REAL(); SFX.click(); S.planDirty = true; };
  $('clubPrev').onclick = () => clubStep(-1); $('clubNext').onclick = () => clubStep(1);
  $('bMap').onclick = () => { S.map = !S.map; SFX.click(); hud(); };
  $('bSnd').onclick = () => { AU.on = !AU.on; store.set('tracer-golf-snd', AU.on); $('sndWave').style.display = AU.on ? '' : 'none'; if (AU.on) SFX.click(); };
  $('sndWave').style.display = AU.on ? '' : 'none';
  $('bCard').onclick = () => { if (S.course) showCard('Scorecard', [['Back to the course', () => { }, true]]); };
  $('bMenu').onclick = () => showCard('Paused', [['All games', () => { location.href = 'https://notkeycon-oss.github.io/'; }], ['Quit to menu', toMenu]].concat(puttLineOn(true) ? [['⛳ Putt line: ' + (PL.hide ? 'OFF' : 'ON'), () => { puttLineSet(PL.hide); setTimeout(() => $('bMenu').onclick(), 0); }]] : []).concat([['Resume', () => { }, true]]));
  $('passGo').onclick = () => { $('pass').classList.add('hide'); ac(); enterAim(curP()); };
  addEventListener('keydown', e => {
    if (S.phase !== 'aim' || e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase(), putt = CLUBS[S.aim.club].putt, st = e.shiftKey ? 4 : 1;
    if (S.heldOut && S.heldOut.has(k)) { e.preventDefault(); return; }
    if (k === 'arrowleft' || k === 'a') { S.aim.yaw += (putt ? .003 : .008) * st; S.planDirty = true; }
    else if (k === 'arrowright' || k === 'd') { S.aim.yaw -= (putt ? .003 : .008) * st; S.planDirty = true; }
    else if (k === 'arrowup' || k === 'w') nudgePow(.01 * (e.shiftKey ? 5 : 1));
    else if (k === 'arrowdown' || k === 's') nudgePow(-.01 * (e.shiftKey ? 5 : 1));
    else if (k === 'q') clubStep(-1); else if (k === 'e') clubStep(1);
    else if (k === 'm') { S.map = !S.map; hud(); }
    else return;
    e.preventDefault();
  });
}
function nudgePow(d) { S.aim.power = clamp(S.aim.power + d, .02, 1); S.aim.autoPow = false; S.planDirty = true; powUI(); }
const PAD = { trail: null, tt: 0 };
function shapeOf(pts, putt) {
  const segs = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const l = hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); L += l; }
  const res = { start: 0, bend: 0, name: 'Straight', slow: false };
  if (L < 15) return res;
  const at = f => { let d = f * L; for (let i = 0; i < segs.length; i++) { if (d <= segs[i] || i === segs.length - 1) { const u = segs[i] ? Math.min(1, d / segs[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; } d -= segs[i]; } return pts[pts.length - 1]; };
  const ang = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) / D2R;
  const sA = ang(at(0), at(.45)), eA = ang(at(.55), at(1)), bend = angN((eA - sA) * D2R) / D2R;
  const dz = (v, z) => Math.abs(v) < z ? 0 : v - Math.sign(v) * z;
  const real = REAL(), dur = pts[pts.length - 1][2] - pts[0][2];
  res.slow = dur > (real ? 800 : 950);
  if (putt) { res.start = real ? clamp(dz(ang(at(0), at(1)), 2) * .14, -4, 4) : clamp(dz(ang(at(0), at(1)), 5) * .08, -3, 3); res.name = Math.abs(res.start) < .05 ? 'Pure stroke' : res.start > 0 ? 'Pushed right' : 'Pulled left'; return res; }
  res.start = real ? clamp(dz(sA, 3) * .36, -10, 10) : clamp(dz(sA, 9) * .25, -8, 8);
  res.bend = real ? clamp(dz(bend, 3) / 24, -2, 2) : clamp(dz(bend, 8) / 35, -1.7, 1.7);
  if (real) {
    // wobble: how much the line wiggles beyond its overall bend
    let tw = 0, pa = null; for (let i = 1; i <= 8; i++) { const a2 = ang(at((i - 1) / 8), at(i / 8)); if (pa !== null) tw += Math.abs(angN((a2 - pa) * D2R) / D2R); pa = a2; }
    res.wobble = Math.max(0, tw - Math.abs(bend));
    if (res.wobble > 22) res.mishit = Math.min(.14, (res.wobble - 22) / 300);
    if (dur < 70) { res.start += gauss() * 1.5; res.rushed = true; }
  }
  const c = res.bend > .05 ? (res.bend > .85 ? 'Slice' : 'Fade') : res.bend < -.05 ? (res.bend < -.85 ? 'Hook' : 'Draw') : '';
  const s = res.start > .4 ? 'Push' : res.start < -.4 ? 'Pull' : '';
  res.name = s && c ? s + ' ' + c.toLowerCase() : s || c || 'Straight';
  if (res.mishit) res.name = 'Thin · ' + res.name.toLowerCase(); else if (res.rushed) res.name = 'Rushed · ' + res.name.toLowerCase();
  return res;
}
function drawPad() {
  const c = $('padCv'), pad = $('pad'), r = pad.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  if (!r.width) return;
  if (c.width !== Math.round(r.width * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, r.width, r.height);
  x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1.5; x.setLineDash([4, 7]);
  x.beginPath(); x.moveTo(r.width / 2, 34); x.lineTo(r.width / 2, r.height - 26); x.stroke(); x.setLineDash([]);
  x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.moveTo(r.width / 2, 26); x.lineTo(r.width / 2 - 7, 38); x.lineTo(r.width / 2 + 7, 38); x.fill();
  const live = sw_live();
  const pts = live ? live.pts : PAD.trail;
  if (!pts || pts.length < 2) {
    x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(r.width / 2, r.height * .45, 6, 0, 6.29); x.fill();
    return;
  }
  const age = live ? 0 : (performance.now() - PAD.tt) / 2500; if (age > 1) { PAD.trail = null; return drawPad(); }
  const al = 1 - age;
  x.lineCap = 'round'; x.lineJoin = 'round';
  let bi = 0; for (let i = 0; i < pts.length; i++) if (pts[i][1] > pts[bi][1]) { bi = i; } 
  const downStart = live && !live.down ? pts.length : bi;
  x.strokeStyle = `rgba(255,255,255,${.35 * al})`; x.lineWidth = 3; x.beginPath();
  for (let i = 0; i <= Math.min(downStart, pts.length - 1); i++) i ? x.lineTo(pts[i][0], pts[i][1]) : x.moveTo(pts[i][0], pts[i][1]); x.stroke();
  if (downStart < pts.length - 1) {
    x.strokeStyle = `rgba(255,216,74,${al})`; x.lineWidth = 5; x.beginPath(); x.moveTo(pts[downStart][0], pts[downStart][1]);
    for (let i = downStart + 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.stroke();
  }
  x.fillStyle = `rgba(255,255,255,${al})`; x.beginPath(); x.arc(pts[0][0], pts[0][1], 6, 0, 6.29); x.fill();
  if (!live) requestAnimationFrame(drawPad);
}
let SWREF = null;
function sw_live() { return SWREF ? SWREF() : null; }
function powUI() {
  const a = S.aim, putt = CLUBS[a.club].putt;
  $('powFill').style.height = (a.power * 100) + '%';
  $('powMark').style.bottom = (a.plan * 100) + '%'; $('powMark').style.display = REAL() ? 'none' : '';
  $('powPct').textContent = Math.round(a.power * 100) + '%';
  $('powYds').textContent = putt ? Math.round(a.power * a.power * (a.range || 3) * 3.281) + ' ft' : (a.carry ? yds(a.carry) + ' yds' : '');
  $('powLbl').textContent = putt ? 'Flat roll' : REAL() ? 'Stock carry' : 'Power';
}
function tapTarget(sx, sy) {
  const P = curP(), H = S.H, hitp = rayTerrain(H, CS.eye, screenRay(sx, sy));
  if (!hitp) return;
  const b = P.ball, d = hyp(hitp[0] - b[0], hitp[2] - b[2]); if (d < 1) return;
  S.aim.yaw = Math.atan2(hitp[0] - b[0], hitp[2] - b[2]); S.aim.dist = d;
  if (!CLUBS[S.aim.club].putt || P.lie !== S_GREEN) S.aim.club = (P.lie === S_GREEN) ? PUTTER : pickClub(d + hitp[1] - b[1], P.lie, P.lie === S_TEE);
  S.aim.autoPow = !REAL(); SFX.click(); S.planDirty = true;
}

// ---------- menu ----------
function openLocker(i) {
  S.lockerIdx = i; S.lockerT0 = S.time; S.lockAng = 2.4; S.phase = 'locker';
  $('menu').classList.add('hide'); $('locker').classList.remove('hide');
  lockerUI(); SFX.click();
}
function closeLocker() {
  store.set('tracer-golf-cfg', S.cfg); $('locker').classList.add('hide'); $('menu').classList.remove('hide'); S.phase = 'menu'; buildMenu();
}
function lockerUI() {
  const i = S.lockerIdx, p = S.cfg.players[i], l = p.look = fixLook(p.look, i), body = $('lkBody');
  $('lkName').textContent = (p.name || 'Player ' + (i + 1)) + (p.type ? ' · ' + TYPES[p.type] : '');
  body.replaceChildren();
  const sec = (title, el) => { const h = document.createElement('h3'); h.textContent = title; body.append(h, el); };
  const opts = (key, list) => { const d = document.createElement('div'); d.className = 'opts'; for (const [v, label] of list) { const b = document.createElement('button'); b.textContent = label; b.className = l[key] === v ? 'on' : ''; b.setAttribute('aria-pressed', l[key] === v); b.onclick = () => { l[key] = v; SFX.click(); lockerUI(); }; d.append(b); } return d; };
  const sws = (key, list) => { const d = document.createElement('div'); d.className = 'sws'; for (const c of list) { const b = document.createElement('button'); b.style.background = c; b.className = l[key].toLowerCase() === c ? 'on' : ''; b.setAttribute('aria-label', key + ' ' + c); const lk = LK_LOCK[c] && progLvl() < LK_LOCK[c]; if (lk) { b.classList.add('lk'); b.title = 'Unlocks at level ' + LK_LOCK[c]; b.textContent = '🔒'; b.onclick = () => toast('Level ' + LK_LOCK[c], 'Reach level ' + LK_LOCK[c] + ' to wear this color', 1600); } else b.onclick = () => { l[key] = c; SFX.click(); lockerUI(); }; d.append(b); } return d; };
  sec('Top', opts('top', LK.tops)); sec('Bottoms', opts('bottom', LK.bottoms)); sec('Headwear', opts('hat', LK.hats));
  sec('Shirt color', sws('shirt', LK.shirt)); sec(l.top === 'vest' ? 'Vest and hat color' : 'Hat color', sws('accent', LK.accent));
  sec(l.bottom === 'shorts' ? 'Shorts color' : 'Pants color', sws('pants', LK.pants)); sec('Shoes', sws('shoes', LK.shoes));
  sec('Skin tone', sws('skin', LK.skin)); sec('Hair', sws('hair', LK.hair));
  sec('Extras', opts('shades', [[false, 'No sunglasses'], [true, 'Sunglasses']]));
  store.set('tracer-golf-cfg', S.cfg);
}
function lockerRandom() {
  const i = S.lockerIdx, p = S.cfg.players[i], pick = a => { a = a.filter(c => typeof c !== 'string' || !LK_LOCK[c] || progLvl() >= LK_LOCK[c]); return a[Math.floor(Math.random() * a.length)]; };
  p.look = fixLook({ top: pick(LK.tops)[0], bottom: pick(LK.bottoms)[0], hat: pick(LK.hats)[0], shirt: pick(LK.shirt), accent: pick(LK.accent), pants: pick(LK.pants), shoes: pick(LK.shoes), skin: p.look.skin, hair: p.look.hair, shades: Math.random() < .3 }, i);
  SFX.click(); lockerUI();
}
function lockerCam() {
  const H = S.H; if (!H) return;
  const g = lockerGolfer(), d = [Math.sin(g.yaw), 0, Math.cos(g.yaw)], F = [-d[2], 0, d[0]];
  const c = [g.ball[0] - F[0] * .8, H.height(g.ball[0], g.ball[2]) + 1, g.ball[2] - F[2] * .8];
  const wide = innerWidth > 700, R = wide ? 3.7 : 5.2, a = S.lockAng, eye = [c[0] + Math.sin(a) * R, c[1] + (wide ? .25 : .6), c[2] + Math.cos(a) * R];
  const fw = nrm(sub(c, eye)), rt = nrm(cross(fw, [0, 1, 0]));
  CS.eye = eye; CS.look = wide ? sub(c, scl(rt, innerWidth > 1100 ? 1.1 : .8)) : sub(c, [0, 1.25, 0]);
}
function lockerGolfer() {
  const H = S.H, i = S.lockerIdx, l = fixLook(S.cfg.players[i].look, i), t = (S.time - S.lockerT0) % 4.4;
  const e = x => x * x * (3 - 2 * x);
  let th = 0;
  if (t > 1 && t <= 2) th = -2.2 * e(t - 1); else if (t > 2 && t <= 2.28) th = -2.2 * (1 - ((t - 2) / .28) ** 2);
  else if (t > 2.28 && t <= 2.75) th = 2.55 * e((t - 2.28) / .47); else if (t > 2.75 && t <= 3.6) th = 2.55; else if (t > 3.6) th = 2.55 * (1 - e(Math.min(1, (t - 3.6) / .6)));
  const p = H.play[1], yaw = Math.atan2(p[0] - H.tee.x, p[1]);
  return { p: { look: l }, ball: [H.tee.x, H.tee.y, 1.5], yaw, th, putt: false, club: 0, cs: i === 0 ? progSet() : 'std', bag: true };
}
function buildMenu() {
  const cfg = S.cfg, pl = $('plist'); pl.replaceChildren(); setTimeout(acctRow, 0);
  cfg.players.forEach((p, i) => {
    const row = document.createElement('div'); row.className = 'prow';
    const lk = fixLook(p.look, i); p.look = lk;
    const sw = document.createElement('button'); sw.className = 'sw'; sw.style.background = PCOL[i]; sw.title = 'Customize'; sw.setAttribute('aria-label', 'Customize ' + (p.name || 'player ' + (i + 1)));
    sw.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z" stroke="rgba(0,0,0,.45)" stroke-width="1.2"/></svg>';
    sw.querySelector('path').setAttribute('fill', lk.top === 'vest' ? lk.accent : lk.shirt);
    sw.onclick = () => openLocker(i);
    const inp = document.createElement('input'); inp.value = p.name; inp.maxLength = 14; inp.setAttribute('aria-label', 'Player ' + (i + 1) + ' name');
    inp.oninput = () => { p.name = inp.value; store.set('tracer-golf-cfg', cfg); };
    const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Player ' + (i + 1) + ' type');
    TYPES.forEach((t, k) => { const o = document.createElement('option'); o.value = k; o.textContent = t; sel.append(o); }); sel.value = p.type;
    sel.onchange = () => { p.type = +sel.value; store.set('tracer-golf-cfg', cfg); };
    row.append(sw, inp, sel);
    if (cfg.players.length > 1) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Remove player'); x.onclick = () => { cfg.players.splice(i, 1); buildMenu(); }; row.append(x); }
    pl.append(row);
  });
  $('addP').style.display = cfg.players.length >= 4 ? 'none' : '';
  const cl = $('clist'); cl.replaceChildren();
  const best = store.get('tracer-golf-best', {});
  COURSES.forEach((c, i) => {
    const b = document.createElement('button'); b.className = 'cc' + (cfg.course === i ? ' on' : '');
    const t = document.createElement('b'); t.textContent = c.name;
    if (c.isNew) { const nw = document.createElement('span'); nw.className = 'newtag'; nw.textContent = 'New'; t.append(' ', nw); }
    if (c.hard) { const hd = document.createElement('span'); hd.className = 'newtag hard'; hd.textContent = 'Hard'; t.append(' ', hd); }
    if (c.cart) { const ct = document.createElement('span'); ct.className = 'newtag cartt'; ct.textContent = '🛺 Cart'; t.append(' ', ct); }
    if (c.name === featured()) { const ft = document.createElement('span'); ft.className = 'newtag feat'; ft.textContent = '+50% XP'; t.append(' ', ft); } const s = document.createElement('small'); s.textContent = c.sub + (best[c.name] != null ? ' · best ' + toPar(best[c.name]) : '');
    const rl = document.createElement('small'); rl.className = 'recl'; const ck = REC.cache[recKey(i)];
    rl.textContent = ck ? (ck.list[0] ? '★ ' + recLine(ck.list[0]) : 'No record yet') : '';
    b.append(t, s, rl); b.onclick = () => { cfg.course = i; store.set('tracer-golf-cfg', cfg); buildMenu(); previewScene(); };
    cl.append(b);
  });
  if (!REC.menuLoad || Date.now() - REC.menuLoad > 60000) { REC.menuLoad = Date.now(); Promise.all(COURSES.map((c, i) => recLoad(i).catch(() => null))).then(() => { if (S.phase === 'menu') buildMenu(); }); }
  document.querySelectorAll('#modeSeg button').forEach(b => { b.classList.toggle('on', b.dataset.m === (cfg.mode || 'real')); b.onclick = () => { cfg.mode = b.dataset.m; store.set('tracer-golf-cfg', cfg); buildMenu(); }; });
  document.querySelectorAll('#todSeg button').forEach(b => { b.classList.toggle('on', b.dataset.t === cfg.tod); b.onclick = () => { cfg.tod = b.dataset.t; store.set('tracer-golf-cfg', cfg); buildMenu(); previewScene(); }; });
}


// ---------- online play (host-authoritative, PeerJS / WebRTC) ----------
const NET = { heard: {}, heardHost: 0, beat: 0, mode: 'off', peer: null, conns: new Map(), host: null, me: 'host', code: '', remote: [], q: [], resultDone: true, remTh: 0, lastAim: 0, aimKey: '', started: false, joined: false, lobby: null, lastCode: '' };
function isMine(P) { return NET.mode === 'off' ? P.type === 0 : P.type === 0 && P.owner === NET.me; }
function netPS() { return S.players.map(p => ({ ball: p.ball, lie: p.lie, strokes: p.strokes, done: !!p.done, picked: !!p.picked, scores: p.scores.slice(), prev: p.prev || null, prevLie: p.prevLie, type: p.type, owner: p.owner })); }
function netApplyPS(ps) { ps.forEach((s, i) => { const p = S.players[i]; if (p) { Object.assign(p, s); p.scores = s.scores.slice(); } }); }
function netSend(m) {
  if (NET.mode === 'host') { for (const c of NET.conns.values()) try { c.send(m); } catch (e) { } }
  else if (NET.mode === 'client' && NET.host) try { NET.host.send(m); } catch (e) { }
}
function netRoster() { return S.cfg.players.map((p, i) => ({ name: p.name, type: p.type, owner: 'host', look: fixLook(p.look, i), cs: p.type === 0 ? progSet() : 'std', tr: p.type === 0 ? progTracer() : 'classic', cl: p.type === 0 && i === 0 ? progCart() : null })).concat(NET.remote.map(r => ({ name: r.name, type: 0, owner: r.id, look: r.look, cs: r.cs, tr: r.tr, cl: r.cl }))).slice(0, 4); }
class FakeEm { constructor() { this.h = {}; } on(k, f) { (this.h[k] = this.h[k] || []).push(f); return this; } emit(k, ...a) { (this.h[k] || []).forEach(f => f(...a)); } }
class FakeConn extends FakeEm { constructor(p, id) { super(); this.p = p; this.peer = id; } send(d) { this.p.bc.postMessage({ k: 'data', from: this.p.id, to: this.peer, d: JSON.parse(JSON.stringify(d)) }); } close() { this.p.bc.postMessage({ k: 'close', from: this.p.id, to: this.peer }); } }
class FakePeer extends FakeEm {
  constructor(id) { super(); this.id = id || 'p' + Math.random().toString(36).slice(2, 8); this.conns = {}; this.bc = new BroadcastChannel('tg-fake'); this.bc.onmessage = e => this.msg(e.data); setTimeout(() => this.emit('open', this.id), 60); }
  msg(m) {
    if (m.to !== this.id) return;
    if (m.k === 'conn') { const c = new FakeConn(this, m.from); this.conns[m.from] = c; this.emit('connection', c); setTimeout(() => { this.bc.postMessage({ k: 'ack', from: this.id, to: m.from }); c.emit('open'); }, 20); }
    else if (m.k === 'ack') { const c = this.conns[m.from]; if (c) c.emit('open'); }
    else if (m.k === 'data') { const c = this.conns[m.from]; if (c) c.emit('data', m.d); }
    else if (m.k === 'close') { const c = this.conns[m.from]; if (c) c.emit('close'); }
  }
  connect(id) { const c = new FakeConn(this, id); this.conns[id] = c; setTimeout(() => this.bc.postMessage({ k: 'conn', from: this.id, to: id }), 20); return c; }
  destroy() { for (const id in this.conns) this.bc.postMessage({ k: 'close', from: this.id, to: id }); setTimeout(() => this.bc.close(), 50); }
}
// ---------- the relay: messages go through the Notkeycon Arcade database (the same one Riptide Run and Go Fast
// Rally use) over ordinary HTTPS, so it works on home, school and mobile networks that block direct browser
// links. It looks just like a PeerJS peer to the rest of the game. Each device gets a hidden guest login the
// first time, because the database only takes writes from signed-in users.
const FBR = { db: 'https://riptide-run-default-rtdb.firebaseio.com', key: 'AIzaSyDik3EHoih0_3wJphZOBVzaNi86YJrD-Ec', tok: null, exp: 0, uid: null, sv: { '.sv': 'timestamp' } };
const rndId = n => { const a = new Uint8Array(n), ch = 'abcdefghijkmnpqrstuvwxyz23456789'; crypto.getRandomValues(a); return Array.from(a, v => ch[v % ch.length]).join(''); };
async function fbAuth(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status); return j;
}
async function fbToken() {
  if (FBR.tok && Date.now() < FBR.exp - 60000) return FBR.tok;
  const IDT = 'https://identitytoolkit.googleapis.com/v1/accounts:';
  let g = store.get('tg-guest', null), j = null;
  if (g && g.rt) try { j = await fbAuth('https://securetoken.googleapis.com/v1/token?key=' + FBR.key, { grant_type: 'refresh_token', refresh_token: g.rt }); } catch (e) { j = null; }
  if (!j && g && g.email) try { j = await fbAuth(IDT + 'signInWithPassword?key=' + FBR.key, { email: g.email, password: g.pw, returnSecureToken: true }); } catch (e) { j = null; }
  if (!j) { g = { email: 'g' + rndId(20) + '@guests.tracer-golf.firebaseapp.com', pw: rndId(28) }; j = await fbAuth(IDT + 'signUp?key=' + FBR.key, { email: g.email, password: g.pw, returnSecureToken: true }); }
  FBR.tok = j.idToken || j.id_token; FBR.uid = j.localId || j.user_id; g.rt = j.refreshToken || j.refresh_token || g.rt;
  FBR.exp = Date.now() + (+(j.expiresIn || j.expires_in) || 3600) * 1000; store.set('tg-guest', g);
  return FBR.tok;
}
async function fbApi(path, method, body) {
  const tk = method && method !== 'GET' ? await fbToken() : null;
  const r = await fetch(FBR.db + '/' + path + '.json' + (tk ? '?auth=' + tk : ''), { method: method || 'GET', body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
}
class FbConn extends FakeEm {
  constructor(p, id) { super(); this.p = p; this.peer = id; }
  send(d) { this.p._send(this.peer, d); }
  close() { if (this.isOpen) this.p._send(this.peer, { __bye: 1 }); this.p._drop(this.peer); }
}
// rooms live at lobbies/G-CODE: h (host), hb (host heartbeat), p (names, for the admin panel),
// u/<friend>/<k…> (friend -> host), m/<friend>/<k…> (host -> friend). Every message carries a sequence number
// so it's delivered once and in order, even if two writes overtake each other on the way.
class FbPeer extends FakeEm {
  constructor(id) {
    super();
    this.host = !!id; this.conns = {}; this.ss = {}; this.rx = {}; this.done = []; this.dead = false;
    if (this.host) this.room = 'G-' + id.replace(/^tracergolf-/, '').toUpperCase();
    this._start(id);
  }
  async _start(id) {
    try { await fbToken(); } catch (e) { return this._err('network'); }
    if (this.dead) return;
    if (!this.host) { this.id = 'f' + rndId(10); return this.emit('open', this.id); }
    try {
      const cur = await fbApi('lobbies/' + this.room);
      if (cur && cur.g === 'tracergolf' && Date.now() - (+cur.hb || 0) < 90000) return this._err('unavailable-id');
      await fbApi('lobbies/' + this.room, 'PUT', { h: FBR.uid, g: 'tracergolf', hb: FBR.sv, cr: FBR.sv });
    } catch (e) { return this._err('network'); }
    if (this.dead) return;
    this.id = id;
    this._listen('lobbies/' + this.room + '/u', 2);
    this.hbT = setInterval(() => fbApi('lobbies/' + this.room + '/hb', 'PUT', FBR.sv).catch(() => { }), 20000);
    this.emit('open', id);
  }
  _err(type) { if (!this.dead) this.emit('error', { type }); }
  connect(hostId) {
    const c = new FbConn(this, 'host');
    this.room = 'G-' + String(hostId).replace(/^tracergolf-/, '').toUpperCase();
    this.conns.host = c;
    (async () => {
      let h; try { h = await fbApi('lobbies/' + this.room + '/h'); } catch (e) { return this._err('network'); }
      if (this.dead) return;
      if (!h) return this._err('peer-unavailable');
      this.rx.host = { next: 1, pend: {} };
      this._listen('lobbies/' + this.room + '/m/' + this.id, 1);
      c.isOpen = true;
      c.emit('open');
    })();
    return c;
  }
  // our inbox: the live stream, with a plain fetch now and then in case a network holds the stream back
  _listen(path, depth) {
    this.base = path; this.depth = depth; this.lastEv = performance.now();
    try {
      const es = new EventSource(FBR.db + '/' + path + '.json');
      const on = e => { let m; try { m = JSON.parse(e.data); } catch (er) { return; } if (!m || typeof m.path !== 'string') return; this.lastEv = performance.now(); if (e.type === 'put') this._in(m.path, m.data, true); else if (m.data) for (const k in m.data) this._in(m.path.replace(/\/$/, '') + '/' + k, m.data[k], false); };
      es.addEventListener('put', on); es.addEventListener('patch', on);
      this.es = es;
    } catch (e) { /* the fetch below still works */ }
    this.pollT = setInterval(() => {
      // a friend checks now and then that the room is still there (a host whose page crashed can't say goodbye)
      if (!this.host && performance.now() - (this.roomT || 0) > 10000) {
        this.roomT = performance.now();
        fbApi('lobbies/' + this.room + '/h').then(h => { if (!h && !this.dead) this._drop('host'); }).catch(() => { });
      }
      if (performance.now() - this.lastEv < 4000 && this.es && this.es.readyState === 1) return;
      fbApi(path).then(d => this._in('/', d, true)).catch(() => { });
    }, 1500);
    // tidy delivered messages out of the inbox every few seconds
    this.tidyT = setInterval(() => {
      if (!this.done.length) return;
      const o = {}; for (const k of this.done.splice(0, 400)) o[k] = null;
      fbApi(path, 'PATCH', o).catch(() => { });
    }, 5000);
  }
  _in(path, data, whole) {
    const parts = path.split('/').filter(Boolean);
    const walk = (pp, d) => {
      if (d == null || typeof d !== 'object') return;
      if (pp.length === this.depth) return this._deliver(this.host ? pp[0] : 'host', pp[pp.length - 1], d);
      for (const k in d) walk(pp.concat(k), d[k]);
    };
    walk(parts, data);
  }
  _deliver(from, k, v) {
    const seq = parseInt(String(k).slice(1), 10);
    if (!(seq > 0) || typeof v.d !== 'string') return;
    let r = this.rx[from];
    if (!r) {
      if (!this.host || seq > 3) return; // a friend we don't know, part-way through: ignore leftovers
      r = this.rx[from] = { next: 1, pend: {} };
      const c = this.conns[from] = new FbConn(this, from);
      c.isOpen = true;
      this.emit('connection', c);
      setTimeout(() => c.emit('open'), 0);
    }
    if (seq < r.next || r.pend[seq]) return;
    r.pend[seq] = v.d;
    while (r.pend[r.next] !== undefined) {
      const raw = r.pend[r.next]; delete r.pend[r.next];
      this.done.push((this.host ? from + '/' : '') + 'k' + String(r.next).padStart(9, '0'));
      r.next++;
      let m; try { m = JSON.parse(raw); } catch (e) { continue; }
      this.gotAny = true;
      const c = this.conns[from];
      if (!c) return;
      if (m && m.__bye) { this._drop(from); return; }
      c.emit('data', m);
    }
  }
  _send(to, d, tries) {
    if (this.dead && !(d && d.__bye)) return;
    const n = this.ss[to] = (this.ss[to] || 0) + 1, key = 'k' + String(n).padStart(9, '0');
    const path = 'lobbies/' + this.room + (this.host ? '/m/' + to : '/u/' + this.id) + '/' + key, body = { d: JSON.stringify(d) };
    const put = t => fbApi(path, 'PUT', body).catch(() => { if (t < 5 && !this.dead) setTimeout(() => put(t + 1), 400 * (t + 1)); });
    put(0);
  }
  _drop(id) {
    const c = this.conns[id]; if (!c) return;
    delete this.conns[id];
    if (this.host) fbApi('lobbies/' + this.room + '/m/' + id, 'DELETE').catch(() => { });
    c.emit('close');
  }
  // the host's names, so the admin panel's lobby list shows who's playing
  names(list) { if (this.host && this.room && !this.dead) fbApi('lobbies/' + this.room + '/p', 'PUT', Object.fromEntries(list.map((n, i) => ['g' + i, { n: String(n).slice(0, 14) }]))).catch(() => { }); }
  // the page is closing: say goodbye with requests the browser finishes even after the page is gone
  unload() {
    if (this.dead || !this.room || !FBR.tok) return;
    const q = '.json?auth=' + FBR.tok, base = FBR.db + '/lobbies/' + this.room;
    try {
      for (const id of Object.keys(this.conns)) {
        if (!this.conns[id].isOpen) continue;
        const n = this.ss[id] = (this.ss[id] || 0) + 1, key = 'k' + String(n).padStart(9, '0');
        fetch(base + (this.host ? '/m/' + id : '/u/' + this.id) + '/' + key + q, { method: 'PUT', body: JSON.stringify({ d: '{"__bye":1}' }), keepalive: true });
      }
      if (this.host) fetch(base + q, { method: 'DELETE', keepalive: true });
    } catch (e) { /* closing anyway */ }
    this.dead = true;
  }
  destroy() {
    if (this.dead) return;
    for (const id of Object.keys(this.conns)) if (this.conns[id].isOpen) this._send(id, { __bye: 1 });
    this.dead = true;
    clearInterval(this.hbT); clearInterval(this.pollT); clearInterval(this.tidyT);
    try { this.es && this.es.close(); } catch (e) { }
    if (this.room) {
      if (this.host) setTimeout(() => fbApi('lobbies/' + this.room, 'DELETE').catch(() => { }), 600);
      else if (this.id && this.conns.host && this.conns.host.isOpen) setTimeout(() => fbApi('lobbies/' + this.room + '/u/' + this.id, 'DELETE').catch(() => { }), 600);
    }
  }
}
window.addEventListener('pagehide', () => { if (NET.peer && NET.peer.unload) NET.peer.unload(); });
// 'relay' (the database, tried first) or 'p2p' (PeerJS, a direct browser link: the fallback)
function netLib(kind) {
  if (store.get('tg-fake-net', false)) return Promise.resolve(FakePeer);
  if (kind !== 'p2p') return Promise.resolve(FbPeer);
  if (window.Peer) return Promise.resolve(window.Peer);
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
    s.onload = () => window.Peer ? res(window.Peer) : rej(new Error('no Peer')); s.onerror = () => rej(new Error('load failed'));
    document.head.append(s); setTimeout(() => rej(new Error('timeout')), 12000);
  });
}
const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ';
async function netHost(kind) {
  kind = kind || 'relay';
  lobbyUI('connecting');
  let Peer; try { Peer = await netLib(kind); } catch (e) { return lobbyErr(); }
  const open = n => {
    const code = Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
    let peer; try { peer = new Peer('tracergolf-' + code.toLowerCase()); } catch (e) { return lobbyErr(); }
    const fail = setTimeout(() => { if (NET.mode !== 'host') { try { peer.destroy(); } catch (e) { } if (kind === 'relay') netHost('p2p'); else lobbyErr(); } }, 15000);
    peer.on('open', () => { clearTimeout(fail); Object.assign(NET, { mode: 'host', peer, code, me: 'host', remote: [], started: false, conns: new Map() }); lobbyUI('host'); netLobby(); });
    peer.on('error', e => {
      const ty = e && e.type;
      if (ty === 'unavailable-id' && n < 4) { clearTimeout(fail); try { peer.destroy(); } catch (er) { } open(n + 1); }
      else if (NET.mode !== 'host') { clearTimeout(fail); try { peer.destroy(); } catch (er) { } if (kind === 'relay' && ty === 'network') netHost('p2p'); else lobbyErr(); }
    });
    peer.on('connection', c => { c.on('data', m => netHostMsg(c, m)); c.on('close', () => netDrop(c.peer)); });
  };
  open(0);
}
function netHostMsg(c, m) {
  if (!m || NET.mode !== 'host') return;
  NET.heard[c.peer] = performance.now();
  if (m.t === 'pong') return;
  if (m.t === 'hello') {
    if (NET.started) { c.send({ t: 'full', why: 'That game has already started.' }); return; }
    if (netRoster().length >= 4) { c.send({ t: 'full', why: 'That game is full (4 players).' }); return; }
    NET.conns.set(c.peer, c); NET.remote.push({ id: c.peer, name: String(m.name || 'Friend').slice(0, 14), look: m.look && typeof m.look === 'object' ? m.look : null, cs: CSETS[m.cs] ? m.cs : 'std', tr: TRACERS[m.tr] ? m.tr : 'classic', cl: m.cl && typeof m.cl === 'object' ? m.cl : null });
    SFX.click(); lobbyUI('host'); netLobby();
  } else if (m.t === 'shot') {
    const P = curP(); if (!P || P.owner !== c.peer || S.phase !== 'remote' || m.pi !== S.cur) return;
    const seed = (Math.random() * 1e9) | 0, out = fireShot(m.p, seed);
    netSend({ t: 'shot', pi: S.cur, p: m.p, seed, out });
  } else if (m.t === 'cart' || m.t === 'horn' || m.t === 'bump') {
    // positions and horns only for your own golfer; bumps name the cart you hit, so check the driver instead
    const P = S.players[m.t === 'bump' ? m.by : m.pi]; if (!P || P.owner !== c.peer || (m.t === 'bump' && !S.players[m.pi])) return;
    if (m.t === 'cart') cartRemote(m); else if (m.t === 'bump') cartBumpIn(m); else cartHornRemote(m); for (const [id, cc] of NET.conns) if (id !== c.peer) try { cc.send(m); } catch (e) { }
  } else if (m.t === 'aim') {
    const P = curP(); if (!P || P.owner !== c.peer || m.pi !== S.cur) return;
    netApplyAim(m); for (const [id, cc] of NET.conns) if (id !== c.peer) try { cc.send(m); } catch (e) { }
  }
}
function netLobby() { if (NET.peer && NET.peer.names) NET.peer.names(netRoster().map(p => p.name)); netSend({ t: 'lobby', players: netRoster().map(p => ({ name: p.name, type: p.type })), course: S.cfg.course, tod: S.cfg.tod }); }
function netDrop(id) {
  NET.conns.delete(id);
  if (!NET.started) { NET.remote = NET.remote.filter(r => r.id !== id); if (NET.mode === 'host') { lobbyUI('host'); netLobby(); } return; }
  const gone = S.players.filter(p => p.owner === id);
  for (const p of gone) { p.type = 2; p.owner = 'host'; toast(p.name + ' left', 'A CPU pro takes over', 2400); }
  if (gone.length) { netSend({ t: 'roster', ps: netPS() }); if (S.phase === 'remote' && gone.includes(curP())) cpuTurn(); hud(); }
}
async function netJoin(code, name, kind, noRoom) {
  kind = kind || 'relay';
  code = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { lobbyUI('join', 'Enter the 4-letter code.'); return; }
  lobbyUI('joining');
  const missing = () => lobbyUI('join', 'No game found with code ' + code + '. Check the code and that the host is on the lobby screen.');
  // the relay has no such room (or can't be reached): try a direct link, for a host on an older copy of the game
  const direct = room => { netClose(); netJoin(code, name, 'p2p', room === false || noRoom); };
  const failed = () => { if (noRoom) { netClose(); missing(); } else lobbyErr(); };
  let Peer; try { Peer = await netLib(kind); } catch (e) { return failed(); }
  let peer; try { peer = new Peer(); } catch (e) { return failed(); }
  NET.joined = false;
  const fail = setTimeout(() => { if (!NET.joined) { netClose(); lobbyUI('join', 'Couldn’t reach game ' + code + '. Check the code and that the host is on the lobby screen.'); } }, 20000);
  peer.on('open', id => {
    Object.assign(NET, { peer, me: id, mode: 'client', code, q: [] });
    const c = peer.connect('tracergolf-' + code.toLowerCase(), { reliable: true });
    NET.host = c;
    c.on('open', () => c.send({ t: 'hello', name, look: fixLook(S.cfg.players[0] && S.cfg.players[0].look, 0), cs: progSet(), tr: progTracer(), cl: progCart() }));
    c.on('data', m => { if (m && m.t === 'lobby') { NET.joined = true; clearTimeout(fail); } netClientMsg(m); });
    c.on('close', () => { if (NET.mode === 'client') { netClose(); toMenu(); toast('Disconnected', 'The host left the game', 3200); } });
  });
  peer.on('error', e => {
    const ty = e && e.type;
    if (NET.joined) return;
    clearTimeout(fail);
    if (kind === 'relay' && ty === 'peer-unavailable') return direct(false);
    if (kind === 'relay' && ty === 'network') return direct(true);
    if (ty === 'peer-unavailable') { netClose(); return missing(); }
    failed();
  });
}
function netClientMsg(m) {
  if (!m) return;
  NET.heardHost = performance.now();
  if (m.t === 'ping') { netSend({ t: 'pong' }); return; }
  if (m.t === 'lobby') { NET.lobby = m; if (!NET.started) lobbyUI('joined'); return; }
  if (m.t === 'full') { netClose(); lobbyUI('join', m.why); return; }
  if (m.t === 'aim') { if (!NET.q.length) netApplyAim(m); return; }
  NET.q.push(m);
}
function netBusy() { return S.phase === 'flight' || (S.phase === 'result' && !NET.resultDone); }
function netBeat() {
  const now = performance.now();
  if (now - (NET.beat || 0) < 3000) return; NET.beat = now;
  if (NET.mode === 'host') {
    netSend({ t: 'ping' });
    for (const [id] of NET.conns) { const h = NET.heard[id] || now; if (!NET.heard[id]) NET.heard[id] = now; if (now - h > 15000) { const c = NET.conns.get(id); try { c.close(); } catch (e) { } delete NET.heard[id]; netDrop(id); } }
  } else if (NET.mode === 'client' && NET.started) {
    if (now - (NET.heardHost || now) > 15000) { netClose(); toMenu(); toast('Disconnected', 'Lost the connection to the host', 3200); }
  }
}
function netTick() {
  netBeat(); if (NET.mode === 'off') return;
  if (NET.mode === 'client') {
    while (NET.q.length && !netBusy()) {
      const m = NET.q.shift();
      if (m.t === 'start') netStart(m);
      else if (m.t === 'turn') netTurn(m);
      else if (m.t === 'cart') cartRemote(m);
      else if (m.t === 'horn') cartHornRemote(m);
      else if (m.t === 'bump') cartBumpIn(m);
      else if (m.t === 'roster') { netApplyPS(m.ps); hud(); }
      else if (m.t === 'shot') { if (m.pi === S.cur) fireShot(m.p, m.seed, m.out); }
      else if (m.t === 'holeEnd') { netApplyPS(m.ps); progHole(); S.phase = 'wait'; showCard(`After hole ${S.hi + 1}`, [['Waiting for the host…', () => $('card').classList.remove('hide')]]); }
      else if (m.t === 'final') { netApplyPS(m.ps); progHole(); finalResults(); }
      else if (m.t === 'hole') { $('card').classList.add('hide'); S.hi = m.hi; startHole(); }
    }
  }
  const P = curP(); if (!P || !S.H) return;
  const local = NET.mode === 'host' ? P.owner === 'host' : isMine(P);
  if (!local || !(S.phase === 'aim' || S.phase === 'cpu')) return;
  const now = performance.now(); if (now - NET.lastAim < 140) return;
  const a = S.aim, key = [a.yaw.toFixed(3), a.club, (a.power || 0).toFixed(2), a.strike, (S.animTh || 0).toFixed(2)].join('|');
  if (key === NET.aimKey) return;
  NET.aimKey = key; NET.lastAim = now;
  netSend({ t: 'aim', pi: S.cur, yaw: a.yaw, club: a.club, power: a.power, strike: a.strike, th: S.animTh || 0 });
}
function spectHide() { const P = curP(); return NET.mode !== 'off' && !!P && P.type === 0 && !isMine(P) && !P.done && (S.phase === 'remote' || S.phase === 'pass'); }
function netApplyAim(m) {
  const P = curP(); if (!P || m.pi !== S.cur || isMine(P)) return;
  if (P.type === 0) { NET.remTh = 0; return; } // another person's aim, club and power stay secret
  const a = S.aim; a.yaw = m.yaw; a.club = m.club; a.power = m.power; a.strike = m.strike; a.autoPow = false; NET.remTh = m.th; S.planDirty = true;
}
function netStart(m) {
  NET.started = true; NET.heardHost = performance.now();
  S.cfg.course = m.course; S.cfg.tod = m.tod; S.cfg.mode = m.mode || 'real';
  S.T = themeFor(m.tod, m.course); S.course = COURSES[m.course]; S.seed = m.seed;
  S.players = m.players.map((p, i) => ({ name: p.name, type: p.type, owner: p.owner, look: fixLook(p.look, i), color: PCOL[i], scores: [], ball: [0, 0, 0], lie: S_TEE, strokes: 0, cs: CSETS[p.cs] ? p.cs : 'std', tr: TRACERS[p.tr] ? p.tr : 'classic', cl: p.cl && typeof p.cl === 'object' ? p.cl : null }));
  progRoundStart();
  S.hi = 0; ['lobby', 'menu', 'card'].forEach(id => $(id).classList.add('hide')); $('hud').classList.remove('hide');
  startHole();
}
function netTurn(m) {
  netApplyPS(m.ps);
  if (S.phase === 'intro') { $('hud').classList.remove('intro'); $('intro').style.opacity = 0; setTimeout(() => $('intro').classList.add('hide'), 500); }
  S.cur = m.cur; S.lastSwing = null; S.animTh = 0; NET.remTh = 0; S.map = false;
  const P = curP(); setupAim(P); updatePlan();
  if (isMine(P)) { enterAim(P); if (S.phase === 'aim') toast('Your shot', P.name, 1300); buzz(30); } else S.phase = 'remote';
  hud();
}
function netClose() {
  try { if (NET.peer) NET.peer.destroy(); } catch (e) { }
  Object.assign(NET, { heard: {}, heardHost: 0, mode: 'off', peer: null, host: null, conns: new Map(), remote: [], q: [], joined: false, started: false, me: 'host', remTh: 0 });
}
function lobbyUI(st, msg) {
  const L = $('lobby'), body = $('lbBody'), btns = $('lbBtns');
  L.classList.remove('hide'); body.replaceChildren(); btns.replaceChildren();
  const p = (txt, cls) => { const e = document.createElement('p'); e.textContent = txt; if (cls) e.className = cls; body.append(e); return e; };
  const btn = (label, fn, pri) => { const b = document.createElement('button'); b.textContent = label; if (pri) b.className = 'pri'; b.onclick = () => { SFX.click(); fn(); }; btns.append(b); return b; };
  const roster = list => { const d = document.createElement('div'); d.className = 'lead'; list.forEach((r, i) => { const row = document.createElement('div'), dot = document.createElement('span'), n = document.createElement('span'), t = document.createElement('span'); dot.className = 'dot'; dot.style.background = PCOL[i]; n.textContent = r.name; t.textContent = r.tag; t.className = 'tag'; row.append(dot, n, t); d.append(row); }); body.append(d); };
  const cancel = () => { netClose(); L.classList.add('hide'); };
  const where = (c, t) => COURSES[c].name + ' · ' + (t === 'gold' ? 'Golden hour' : 'Morning');
  if (st === 'connecting' || st === 'joining') { p(st === 'joining' ? 'Joining the game…' : 'Creating your game…', 'mut'); btn('Cancel', cancel); }
  else if (st === 'host') {
    p('Share this code. Friends open Tracer Golf, choose Join with code, and type it in.', 'mut');
    const c = document.createElement('div'); c.className = 'code'; c.textContent = NET.code; body.append(c);
    roster(netRoster().map(r => ({ name: r.name, tag: r.owner === 'host' ? (r.type ? TYPES[r.type] : 'Host') : 'Friend' })));
    p(where(S.cfg.course, S.cfg.tod), 'mut');
    btn('Cancel', cancel); btn(NET.remote.length ? 'Start game' : 'Start without friends', () => startRound(), true);
  } else if (st === 'join') {
    if (msg) p(msg, 'err');
    p('Type the 4-letter code from the host’s screen.', 'mut');
    const inp = document.createElement('input'); inp.className = 'codein'; inp.maxLength = 4; inp.placeholder = 'ABCD'; inp.value = NET.lastCode || ''; inp.setAttribute('aria-label', 'Game code');
    inp.oninput = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, ''); };
    body.append(inp); setTimeout(() => inp.focus(), 60);
    const go = () => { NET.lastCode = inp.value; netJoin(inp.value, (S.cfg.players[0] && S.cfg.players[0].name) || 'Friend'); };
    inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    btn('Cancel', cancel); btn('Join', go, true);
  } else if (st === 'joined') {
    p('You’re in. Waiting for the host to start…', 'mut');
    const m = NET.lobby; roster(m.players.map(r => ({ name: r.name, tag: r.type ? TYPES[r.type] : '' })));
    p(where(m.course, m.tod), 'mut');
    btn('Leave', cancel);
  } else {
    p(msg || 'Online play couldn’t connect. Check the internet connection and try again, or play on one device with pass-and-play.', 'err');
    btn('Close', cancel);
  }
}
function lobbyErr() { netClose(); lobbyUI('err'); }


// ---------- course records: the arcade's shared leaderboard (lb/golf_<course>), racer name + PIN accounts ----------
const REC = { acct: null, tok: null, exp: 0, busy: null, cache: {} };
const recKey = ci => 'golf_' + COURSES[ci].name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
const coursePar = ci => COURSES[ci].holes.reduce((a, h) => a + HOLES[h].par, 0);
const nameKey = n => n.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
function recAccount() {
  if (REC.acct) return REC.acct;
  const ok = a => a && a.id && a.rt && a.name && String(a.id).length >= 20;
  let a = store.get('nk_arcade_account', null); if (ok(a)) return REC.acct = a;
  if (store.get('nk_arcade_out', false)) return null;
  const gf = store.get('gofastrally_save_v1', null); if (gf && ok(gf.account)) return REC.acct = { name: gf.account.name, id: gf.account.id, rt: gf.account.rt };
  try { const cur = localStorage.getItem('rr_cur'), d = cur && store.get('rr_u_' + cur, null), p = d && d.player; if (ok(p)) return REC.acct = { name: p.name, id: p.id, rt: p.rt }; } catch (e) { }
  return null;
}
async function recToken() {
  const a = recAccount(); if (!a) return null;
  if (REC.tok && Date.now() < REC.exp - 60000) return REC.tok;
  if (!REC.busy) REC.busy = fbAuth('https://securetoken.googleapis.com/v1/token?key=' + FBR.key, { grant_type: 'refresh_token', refresh_token: a.rt })
    .then(j => { REC.tok = j.id_token; REC.exp = Date.now() + (+j.expires_in || 3600) * 1000; if (j.refresh_token) { a.rt = j.refresh_token; store.set('nk_arcade_account', a); } return REC.tok; })
    .catch(e => { if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.message)) recSignOut(); return null; })
    .finally(() => { REC.busy = null; });
  return REC.busy;
}
async function recApi(path, method, body, query) {
  let q = query || '';
  if (method && method !== 'GET') { const tk = await recToken(); if (!tk) throw new Error('SIGNIN'); q += (q ? '&' : '?') + 'auth=' + tk; }
  const r = await fetch(`${FBR.db}/${path}.json${q}`, { method: method || 'GET', body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
}
async function recSignIn(name, pin) {
  name = String(name || '').trim().replace(/\s+/g, ' ');
  if (!/^[A-Za-z0-9 _-]{2,14}$/.test(name)) throw new Error('Name: 2 to 14 letters, numbers, spaces, - or _');
  if (!/^\d{4}$/.test(pin)) throw new Error('PIN must be exactly 4 digits');
  const key = nameKey(name), TAKEN = 'That name is taken, or the PIN is wrong.', IDT = 'https://identitytoolkit.googleapis.com/v1/accounts:';
  let owner; try { owner = await recApi('names/' + key); } catch (e) { throw new Error('Couldn’t reach the records server.'); }
  if (owner && String(owner).length < 20) throw new Error('This is an old Riptide Run name. Sign in to Riptide Run once to upgrade it.');
  let ak = key; try { const al = await recApi('alias/' + key); if (typeof al === 'string' && al) ak = al; } catch (e) { }
  const cred = { email: ak + '@players.riptide-run.firebaseapp.com', password: 'riptide-' + pin + '-' + ak, returnSecureToken: true };
  let j;
  try { j = await fbAuth(IDT + 'signInWithPassword?key=' + FBR.key, cred); }
  catch (e) {
    if (/TOO_MANY_ATTEMPTS/.test(e.message)) throw new Error('Too many tries. Wait a few minutes.');
    if (/USER_DISABLED/.test(e.message)) throw new Error('This racer has been banned.');
    if (owner) throw new Error(TAKEN);
    try { j = await fbAuth(IDT + 'signUp?key=' + FBR.key, cred); } catch (e2) { throw new Error(/EMAIL_EXISTS/.test(e2.message) ? TAKEN : 'Couldn’t sign in. Try again.'); }
  }
  REC.acct = { name, id: j.localId, rt: j.refreshToken }; REC.tok = j.idToken; REC.exp = Date.now() + (+j.expiresIn || 3600) * 1000;
  store.set('nk_arcade_account', REC.acct); store.set('nk_arcade_out', false);
  if (owner !== j.localId) { try { await recApi('names/' + key, 'PUT', j.localId); } catch (e) { } }
  recAdminCheck().then(acctRow); progLoad(); return REC.acct;
}
function recSignOut() { REC.acct = null; REC.tok = null; REC.admin = false; try { localStorage.removeItem('nk_arcade_account'); } catch (e) { } store.set('nk_arcade_out', true); progLoad(); }
async function recLoad(ci, force) {
  const k = recKey(ci), c = REC.cache[k];
  if (c && !force && Date.now() - c.at < 60000) return c.list;
  const d = await recApi('lb/' + k, 'GET', undefined, '?orderBy=%22t%22&limitToFirst=25') || {};
  const list = Object.entries(d).filter(([, v]) => v && typeof v.s === 'number').map(([id, v]) => ({ id, n: String(v.n || '?').slice(0, 16), s: v.s, p: v.p, d: +v.d || 0, t: v.t }))
    .sort((a, b) => a.t - b.t || a.d - b.d);
  REC.cache[k] = { at: Date.now(), list }; return list;
}
// returns {improved, rank, list, prev}
async function recPost(ci, strokes) {
  const a = recAccount(); if (!a) throw new Error('SIGNIN');
  const k = recKey(ci), t = 100000 + strokes * 100, par = coursePar(ci);
  let prev = null; try { prev = await recApi(`lb/${k}/${a.id}`); } catch (e) { }
  let improved = false;
  if (!prev || typeof prev.t !== 'number' || t < prev.t) {
    await recApi(`lb/${k}/${a.id}`, 'PUT', { n: a.name.slice(0, 16), t, s: strokes, p: strokes - par, d: Date.now(), g: 'golf', c: progSet() });
    improved = true;
  }
  const list = await recLoad(ci, true), rank = list.findIndex(r => r.id === a.id) + 1;
  return { improved, rank, list, prev };
}
function recLine(r) { return r ? `${r.s} (${toPar(r.p)}) · ${r.n}` : 'No record yet'; }

// ---------- admin settings (cfg/golf from the arcade admin panel) + putt line ----------
let GCFG = { putt: 'admin', msg: '', pause: false };
async function golfCfgLoad() {
  try { const r = await fetch(FBR.db + '/cfg/golf.json'); const j = r.ok ? await r.json() : null; if (j) GCFG = Object.assign(GCFG, j); } catch (e) { }
  if (S.phase === 'menu') progMenu();
  acctRow(); const m = $('gMsg'); if (m) { m.textContent = GCFG.msg || ''; m.style.display = GCFG.msg ? '' : 'none'; }
}
async function recAdminCheck() {
  REC.admin = false; const tk = await recToken(); if (!tk) return;
  try { const r = await fetch(`${FBR.db}/.json?shallow=true&auth=${tk}`); REC.admin = r.ok; } catch (e) { }
}
const PL = { key: '', path: null, info: null, hide: !!store.get('tracer-golf-pl-off', false) };
function puttLineSet(on) { PL.hide = !on; store.set('tracer-golf-pl-off', !on); PL.key = ''; if (S.phase === 'menu') acctRow(); }
const plChosen = a => !!(a && GCFG.putt === 'chosen' && GCFG.pl && (GCFG.pl[a.id] || Object.values(GCFG.pl).some(n => String(n).trim().toLowerCase() === a.name.trim().toLowerCase())));
const puttLineOn = (any) => { if ((PL.hide && !any) || GCFG.putt === 'off') return false; if (GCFG.putt === 'all' || REC.admin) return true; return plChosen(recAccount()); };
function acctRow() {
  const el = $('acctRow'); if (!el) return; el.replaceChildren();
  const a = recAccount(), t = document.createElement('span'), b = document.createElement('button');
  
  if (a) { t.textContent = 'Signed in as ' + a.name; b.textContent = 'Sign out'; b.onclick = () => { recSignOut(); acctRow(); };
    if (puttLineOn(true)) { const pb = document.createElement('button'); pb.className = 'plt' + (PL.hide ? '' : ' on'); pb.textContent = '⛳ Putt line: ' + (PL.hide ? 'OFF' : 'ON'); pb.onclick = () => { SFX.click(); puttLineSet(PL.hide); }; el.append(t, pb, b); return; } }
  else {
    const want = GCFG.putt === 'chosen' && GCFG.pl && S.cfg.players.find(p => p.type === 0 && Object.values(GCFG.pl).some(n => String(n).trim().toLowerCase() === String(p.name || '').trim().toLowerCase()));
    t.textContent = want ? 'Sign in as ' + want.name + ' to get your putt line' : 'Not signed in (racer name + PIN)';
    if (want) t.style.color = '#ffd84a';
    b.textContent = '🔑 Sign in'; b.onclick = () => recSignUI(acctRow);
  }
  el.append(t, b);
}

function puttLineTick() {
  const P = curP(), tag = $('plTag');
  const can = P && puttLineOn(true) && S.phase === 'aim' && CLUBS[S.aim.club].putt && P.type === 0 && (NET.mode === 'off' || isMine(P)), want = can && !PL.hide;
  if (!want) { PL.path = null; if (tag) tag.style.display = 'none'; return; }
  const key = S.hi + '|' + S.cur + '|' + P.ball.map(v => v.toFixed(3)).join(',');
  if (key !== PL.key) {
    PL.key = key;
    const [yaw, pw, vmax, holed] = puttSolve(P);
    const r = simulate(S.H, makeShot(P.ball, { club: PUTTER, power: pw, yaw, face: 0, curve: 0, strike: 0, lie: P.lie, puttMax: vmax }), {});
    PL.path = r.path; PL.info = { yaw, v0: pw * vmax, holed: holed || r.outcome === 'holed', ft: Math.round((pw * vmax) ** 2 / (2 * S.H.roll(P.lie)) * 3.281) };
  }
  if (tag) {
    const a = S.aim, need = a.puttMax ? PL.info.v0 / a.puttMax : 0;
    tag.style.display = '';
    tag.firstChild.textContent = (PL.info.holed ? '⛳ Putt line: ' : '⛳ Closest line: ') + PL.info.ft + ' ft flat roll' + (need > 0 && need <= 1 ? ' · ' + Math.round(need * 100) + '% power' : '');
  }
}
function puttLineUse() {
  const P = curP(); if (!PL.info || !P) return;
  const a = S.aim; a.yaw = PL.info.yaw; S.planDirty = true; updatePlan();
  if (a.puttMax) { a.autoPow = false; a.power = clamp(PL.info.v0 / a.puttMax, .02, 1); }
  powUI();
}
setTimeout(() => { golfCfgLoad(); recAdminCheck(); $('plUse').onclick = puttLineUse; $('plHide').onclick = () => { puttLineSet(false); toast('Putt line off', 'Turn it back on from ☰ or the main menu', 2200); }; }, 300);

// ---------- main loop ----------
let lastT = 0;
const PERF = { res: 1, acc: 0, n: 0 };
function resize() { const dpr = Math.min(devicePixelRatio || 1, 1.75) * PERF.res; const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
function update(dt) {
  fxUpdate(dt);
  puttLineTick();
  if (NET.mode !== 'off') netTick();
  const ph = S.phase;
  if (ph === 'menu') menuCam(S.time);
  else if (ph === 'locker') { S.lockAng += dt * (S.lockDrag ? 0 : .12); lockerCam(); }
  else if (ph === 'intro') { S.introT += dt / 5.5; if (S.introT >= 1) skipIntro(); else introCam(S.introT); }
  else if (ph === 'flight') updateFlight(dt);
  else if (ph === 'drive') { if (CART.on) cartUpdate(dt * (S.dbgCart || 1)); }
  else if (S.H && curP() && ph !== 'result') {
    if (ph === 'cpu' && S.cpu) updateCpu(dt);
    if (S.planDirty && (ph === 'aim' || ph === 'cpu' || ph === 'pass' || ph === 'remote' || ph === 'sent')) updatePlan();
    addressCam(curP(), dt, false);
  }
  if (CART.on && CART.side) cartUpdate(dt * (S.dbgCart || 1));
  if (S.H && ph !== 'menu' && ph !== 'locker' && ph !== 'intro') cartBg(dt * (S.dbgCart || 1));
  { const sp = spectHide(); if (sp !== S.spect) { S.spect = sp; $('hud').classList.toggle('spect', sp); if (sp) $('spectName').textContent = curP().name; } }
  if (S.lockCam) { CS.eye = S.lockCam[0]; CS.look = S.lockCam[1]; }
  CAM.eye = CS.eye; CAM.look = CS.look;
  const wantF = CART.on ? 66 : ((ph === 'aim' || ph === 'cpu' || ph === 'pass') && !S.map && !CLUBS[S.aim.club].putt) || (ph === 'flight' && S.shot && !S.shot.putt && S.shot.t < .5) ? 56 : 50;
  CAM.fov += (wantF - CAM.fov) * (1 - Math.exp(-dt * 5));
}
function draw(dt) {
  resize();
  const H = S.H, T = S.T;
  if (!H) { renderFrame({ T, sc: null }); return; }
  const P = curP();
  const balls = [];
  const camD = p => hyp(p[0] - CS.eye[0], p[1] - CS.eye[1], p[2] - CS.eye[2]);
  const ballS = p => clamp(camD(p) * .085, 1, 80);
  for (const p of S.players) {
    if (p.done) continue;
    const pos = S.shot && S.shot.P === p ? ballPos() : [p.ball[0], p.ball[1] + BR, p.ball[2]];
    const c = hexRGB(p.color), s = ballS(pos);
    balls.push({ p: pos, s, col: [.85 + c[0] * .15, .85 + c[1] * .15, .85 + c[2] * .15] });
    const gh = H.height(pos[0], pos[2]), ag = pos[1] - gh;
    if (ag < 40 && gh > WATER) fan(RB.tri, pos[0], gh + .02, pos[2], BR * s * 1.25 * (1 + ag * .02), [0, 0, 0, .5 * clamp(1 - ag / 40, 0, 1)], ag > .2 ? H : null);
  }
  // golfers
  const golfers = [];
  const gcol = p => lookCol(p.look || defLook(S.players.indexOf(p)));
  let subj = null, subjBall = null;
  if (S.shot) { const sh = S.shot; subj = sh.P; subjBall = sh.ball0; golfers.push({ p: sh.P, ball: sh.ball0, yaw: sh.yaw, th: shotTheta(sh), putt: sh.putt, club: sh.club, bag: !sh.putt }); }
  else if (S.lastSwing && S.phase !== 'aim' && S.phase !== 'cpu' && !(CART.on && S.lastSwing.P === CART.P)) { const l = S.lastSwing; subj = l.P; subjBall = l.ball; golfers.push({ p: l.P, ball: l.ball, yaw: l.yaw, th: l.th, putt: l.putt, club: l.club, bag: !l.putt }); }
  else if (P && !P.done && S.phase !== 'intro' && S.phase !== 'menu' && S.phase !== 'drive') {
    const putt = !!CLUBS[S.aim.club].putt, top = swingTop(putt, S.aim.power || 1);
    let want = 0;
    const sw = sw_live();
    if (sw) want = top * clamp((sw.bottom[1] - sw.start[1]) / (sw.r.height * .35), 0, 1);
    else if (S.phase === 'cpu' && S.cpuProg) want = top * S.cpuProg;
    else if ((S.phase === 'remote' || S.phase === 'sent') && NET.remTh) want = NET.remTh;
    S.animTh = (S.animTh || 0) + (want - (S.animTh || 0)) * (1 - Math.exp(-dt * (sw || S.cpuProg ? 22 : 8)));
    if (S.dbgTh != null) S.animTh = S.dbgTh;
    subj = P; subjBall = P.ball; golfers.push({ p: P, ball: P.ball, yaw: S.aim.yaw, th: S.animTh, putt, club: S.aim.club, bag: !putt });
  }
  if (S.phase === 'locker') { const lg = lockerGolfer(); golfers.push(lg); balls.push({ p: [lg.ball[0], lg.ball[1] + BR, lg.ball[2]], s: 1, col: [1, 1, 1] }); }
  for (const p of S.players) {
    if (p.done || p === subj || S.phase === 'menu' || S.phase === 'intro') continue;
    if (CART.on && p === CART.P) continue;
    if (cartCourse() && p.cart && p.strokes > 0 && cartDist(p) > cartRange(p) + 1) continue;
    if (subjBall && hyp(p.ball[0] - subjBall[0], p.ball[2] - subjBall[2]) < 3) continue;
    const on = p.lie === S_GREEN; golfers.push({ p, ball: p.ball, yaw: Math.atan2(H.pin.x - p.ball[0], H.pin.z - p.ball[2]), th: 0, putt: on, club: on ? PUTTER : 5 });
  }
  const gtri = [];
  for (const g of golfers) {
    if (camD(g.ball) > 260) continue;
    const gcs = g.cs || (g.p && g.p.cs) || 'std', key = [g.ball[0].toFixed(2), g.ball[2].toFixed(2), g.yaw.toFixed(3), g.th.toFixed(3), g.putt ? 1 : 0, g.club, gcs, g.bag ? 1 : 0, JSON.stringify(g.p.look || S.players.indexOf(g.p))].join('|');
    let arr = GCACHE.get(key);
    if (!arr) { arr = []; const dd = [Math.sin(g.yaw), Math.cos(g.yaw)], st = g.putt ? .6 : .85, bx = g.ball[0] + dd[1] * (st + .9) - dd[0] * 1.1, bz = g.ball[2] - dd[0] * (st + .9) - dd[1] * 1.1; buildGolfer(arr, { ball: g.ball, gy: H.height(g.ball[0], g.ball[2]), yaw: g.yaw, th: g.th, putt: g.putt, club: g.club, col: gcol(g.p), cs: gcs, bag: g.bag, bagY: Math.max(H.height(bx, bz), WATER) }); if (GCACHE.size > 40) GCACHE.clear(); GCACHE.set(key, arr); }
    for (let i = 0; i < arr.length; i++) gtri.push(arr[i]);
  }
  cartDraw(gtri);
  const putting = P && CLUBS[S.aim.club].putt && (S.phase === 'aim' || S.phase === 'cpu' || S.phase === 'pass' || S.phase === 'remote' || (S.phase === 'flight' && S.shot && S.shot.putt));
  // preview arc + landing ring
  const a = S.aim;
  if ((S.phase === 'aim' || S.phase === 'cpu' || S.phase === 'remote' || S.phase === 'sent') && a.preview && P && !S.spect) {
    const pts = a.preview, putt = CLUBS[a.club].putt;
    ribbon(RB.tri, pts, (i, d) => Math.max(putt ? .03 : .05, d * (putt ? .004 : .0035)), (i) => [1, 1, 1, (Math.floor(i / (putt ? 1 : 2)) % 2) ? .0 : .85]);
    if (a.land) {
      const ring = [], R = Math.max(1.2, camD(a.land) * .014);
      for (let i = 0; i <= 40; i++) { const t = i / 40 * 6.283, x = a.land[0] + Math.cos(t) * R, z = a.land[2] + Math.sin(t) * R; ring.push(x, Math.max(H.height(x, z), WATER) + .08, z); }
      ribbon(RB.tri, ring, (i, d) => Math.max(.08, d * .004), () => [1, 1, 1, .9]);
      const inner = [], r2 = R * .35;
      for (let i = 0; i <= 24; i++) { const t = i / 24 * 6.283, x = a.land[0] + Math.cos(t) * r2, z = a.land[2] + Math.sin(t) * r2; inner.push(x, Math.max(H.height(x, z), WATER) + .08, z); }
      ribbon(RB.tri, inner, (i, d) => Math.max(.06, d * .003), () => [1, .3, .2, .9]);
    }
  }
  if (PL.path && S.phase === 'aim') {
    const pts = PL.path.map((v, i) => i % 3 === 1 ? v + .03 : v);
    ribbon(RB.tri, pts, (i, d) => Math.max(.035, d * .0045), () => [1, .86, .15, .95]);
  }
  // tracer
  const tr = S.shot && !S.shot.putt ? (() => { const sh = S.shot, lt = sh.res.land ? sh.res.land[3] : sh.res.t; if (sh.t <= 0) return null; const n = Math.floor(Math.min(sh.t, lt) * 60); const p = sh.res.path.slice(0, (n + 1) * 3); const b = ballPos(); if (sh.t <= lt) p.push(b[0], b[1], b[2]); return p; })() : S.lastTracer;
  if (tr && tr.length >= 6) {
    const f = S.shot ? 1 : (S.tracerFade = Math.max(0, (S.tracerFade || 0) - dt * .12));
    if (f > 0) {
      const n = tr.length / 3;
      const tk = S.shot ? S.shot.P.tr : S.lastTracerTr, TC = TRACERS[tk] || TRACERS.classic;
      ribbon(RB.add, tr, (i, d) => Math.max(.12, d * .011), (i) => { const c = TC.glow(i / n, S.time); return [c[0], c[1], c[2], .32 * f * (.25 + .75 * i / n)]; });
      ribbon(RB.add, tr, (i, d) => Math.max(.04, d * .0038), (i) => { const c = TC.core(i / n, S.time); return [c[0], c[1], c[2], .95 * f * (.3 + .7 * i / n)]; });
    }
  }
  // green flow dots
  if (putting) {
    const g = H.green;
    for (const p of S.sc.flow) {
      p.life -= dt;
      if (p.life <= 0 || H.greenQ(p.x, p.z, 0) > 1) {
        for (let k = 0; k < 20; k++) { const x = g.x + (p.R() * 2 - 1) * (g.rx + 1), z = g.z + (p.R() * 2 - 1) * (g.rz + 1); if (H.greenQ(x, z, 0) < 1) { p.x = x; p.z = z; break; } }
        p.life = 1.5 + p.R() * 2.5; p.max = p.life;
      }
      const n = H.normal(p.x, p.z); p.x += n[0] / n[1] * dt * 22; p.z += n[2] / n[1] * dt * 22;
      const al = Math.min(1, p.life * 1.5, (p.max - p.life) * 3) * .9;
      RB.pts.push(p.x, H.height(p.x, p.z) + .03, p.z, 1, 1, 1, al);
    }
  }
  fxDraw();
  const pin = H.pin;
  S.pinScale = clamp(camD([pin.x, pin.y, pin.z]) / 45, 1, 4);
  const near = CART.on ? .05 : (P && (CLUBS[S.aim.club].putt || (S.shot && camD(ballPos()) < 10))) ? .06 : .3;
  renderFrame({ T, sc: S.sc, pin: { x: pin.x, y: pin.y, z: pin.z }, pinScale: S.pinScale, flagOn: true, flagCol: [.95, .22, .16], windDir: Math.atan2(H.wind[0], H.wind[2]), windSpeed: H.windSpeed, time: S.time, balls, showGrid: putting, near, golfers: gtri });
  if (S.phase !== 'menu' && S.phase !== 'locker') { windRot(); markers(); }
  drawFX(dt);
}
function frame(ts) {
  const raw = (ts - lastT) / 1000 || .016;
  const dt = Math.min(.05, raw) * (S.dbg || 1); lastT = ts; S.time += dt;
  if (!S.dbg && raw < .5) { PERF.acc += raw; if (++PERF.n >= 90) { const avg = PERF.acc / PERF.n; if (avg > .034 && PERF.res > .55) PERF.res = Math.max(.55, PERF.res - .15); else if (avg < .018 && PERF.res < 1) PERF.res = Math.min(1, PERF.res + .1); PERF.acc = 0; PERF.n = 0; } }
  try { update(dt); if (!S.noDraw) draw(dt); } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
function boot() {
  const c = $('gl');
  let ok = false; try { ok = initGL(c); } catch (e) { console.error(e); }
  if (!ok) { $('err').classList.remove('hide'); return; }
  carryTab('std').forEach((v, i) => CARRY[i] = v);
  if (!S.cfg.players || !S.cfg.players.length) S.cfg.players = [{ name: 'You', type: 0 }];
  if (!COURSES[S.cfg.course]) S.cfg.course = 0;
  setupInput();
  $('addP').onclick = () => { if (S.cfg.players.length < 4) { S.cfg.players.push({ name: ['You', 'Ace', 'Birdie', 'Chip'][S.cfg.players.length] || 'Player', type: 2 }); buildMenu(); } };
  $('goBtn').onclick = startRound;
  $('recBtn').onclick = () => recBoard(S.cfg.course); $('recClose').onclick = () => $('recOv').classList.add('hide');
  $('bRec') && ($('bRec').onclick = () => recBoard(COURSES.indexOf(S.course)));
  $('lkDone').onclick = closeLocker; $('lkRand').onclick = lockerRandom;
  $('hostBtn').onclick = () => { ac(); netHost(); };
  $('joinBtn').onclick = () => { ac(); lobbyUI('join'); };
  toMenu();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);
}
window.__golf = { REC, recPost, recAccount, NET, netHost: () => netHost(), netJoin: (c, n) => netJoin(c, n), S, hit, skipIntro, startRound, CARRY, CS, updatePlan, nextTurn, startHoleDbg: h => { S.hi = h; startHole(); }, cpuPlan, dbgSim: (P, pl) => simulate(S.H, makeShot(P.ball, { club: pl.club, power: pl.power, yaw: pl.yaw, curve: 0, strike: 0, face: pl.face, lie: P.lie, puttMax: pl.puttMax }), { wind: S.H.wind, rec: false }) };
window.__golf.CAM = CAM; window.__golf.project = project; window.__golf.dbgAim = P => { setupAim(P); return S.aim.club === PUTTER; };

