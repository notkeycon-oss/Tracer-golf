// ===== cart.js : drive your own golf cart between shots (cart courses), first person =====
const CART = { on: false, P: null, x: 0, z: 0, y: 0, yaw: 0, v: 0, steer: 0, keys: {}, btn: {}, msgT: 0, sendT: 0, t: 0, snd: null, bump: 0, stuckT: 0, bob: 0 };
const cartCourse = () => !!(S.course && S.course.cart);
function cartInBunker(H, x, z) { for (const b of H.def.bunkers) if (hyp(x - b[0], z - b[1]) < b[2] * 1.15) return true; return false; }
// is a spot drivable? returns '' when free, otherwise the reason
function cartBlock(H, x, z) {
  if (x < H.minX + 4 || x > H.maxX - 4 || z < H.minZ + 4 || z > H.maxZ - 4) return 'edge';
  if (H.height(x, z) < WATER + .05) return 'water';
  if (H.surface(x, z) === S_GREEN) return 'green';
  for (const t of H.treesAt(x, z)) { const big = t.type === 0 || t.type === 1 || t.type === 2 || t.type === 5, r = big ? t.tr + .95 : t.r * .75 + .8; if (hyp(t.x - x, t.z - z) < r) return 'tree'; }
  if (H.opener) { const cx = H.tee.x + 30, cz = -36, a = .25, dx = x - cx, dz = z - cz, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(lx) < 15 && lz > -8 && lz < 10.5) return 'tree'; }
  return '';
}
function cartSpot(H, x, z) {
  if (!cartBlock(H, x, z)) return [x, z];
  for (let r = 1.5; r < 60; r += 1.5) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!cartBlock(H, px, pz)) return [px, pz]; }
  return [x, z];
}
function cartHoleStart() {
  if (!cartCourse()) { for (const p of S.players) p.cart = null; return; }
  const H = S.H;
  S.players.forEach((p, i) => { const s = cartSpot(H, H.tee.x - 7 - i * 2.8, -6); p.cart = { x: s[0], z: s[1], yaw: 0 }; });
}
function cartRange(P) { const s = S.H.surface(P.ball[0], P.ball[2]); return s === S_GREEN || s === S_FRINGE ? 26 : 9; }
function cartDist(P) { return P.cart ? hyp(P.cart.x - P.ball[0], P.cart.z - P.ball[2]) : 0; }
function cartNeed(P) { return cartCourse() && P && P.type === 0 && !P.done && P.cart && cartDist(P) > cartRange(P) + .5; }
// CPU golfers' carts just follow them
function cartPark(P) {
  if (!cartCourse() || !P.cart) return; const H = S.H, b = P.ball, d = [H.pin.x - b[0], H.pin.z - b[2]], l = Math.hypot(d[0], d[1]) || 1;
  const s = cartSpot(H, b[0] - d[1] / l * 6 - d[0] / l * 3, b[2] + d[0] / l * 6 - d[1] / l * 3); P.cart = { x: s[0], z: s[1], yaw: Math.atan2(d[0], d[1]) };
}
function enterAim(P) { if (cartNeed(P)) cartBegin(P); else S.phase = 'aim'; }
function cartBegin(P) {
  const c = P.cart; Object.assign(CART, { on: true, P, x: c.x, z: c.z, yaw: c.yaw, v: 0, steer: 0, t: 0, stuckT: 0, keys: {}, btn: {} });
  CART.y = S.H.height(c.x, c.z);
  // face the ball to start with if the cart is pointing the wrong way
  const want = Math.atan2(P.ball[0] - c.x, P.ball[2] - c.z); let dy = want - CART.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (Math.abs(dy) > 2.2) CART.yaw = want;
  S.phase = 'drive'; S.map = false; $('hud').classList.add('drive'); $('drv').classList.remove('hide');
  cartSound(true); toast('Drive to your ball', 'W/S or ↑/↓ to drive · A/D or ←/→ to steer', 2200);
  hud(); cartHud();
}
function cartEnd() {
  if (!CART.on) return; const P = CART.P;
  P.cart = { x: CART.x, z: CART.z, yaw: CART.yaw };
  // pull over to the side if the cart is parked in the line of the shot (or right behind the ball where the camera goes)
  { const H = S.H, b = P.ball, d = [H.pin.x - b[0], H.pin.z - b[2]], l = Math.hypot(d[0], d[1]) || 1, rx = CART.x - b[0], rz = CART.z - b[2], fw = (rx * d[0] + rz * d[1]) / l, lat = Math.abs(rx * d[1] - rz * d[0]) / l;
    if (lat < 5 && fw > -12) cartPark(P); }
  CART.x = P.cart.x; CART.z = P.cart.z; CART.yaw = P.cart.yaw; cartNet(true);
  CART.on = false; $('hud').classList.remove('drive'); $('drv').classList.add('hide'); cartSound(false);
  S.phase = 'aim'; S.planDirty = true; SFX.click(); hud();
}
function cartReset() {
  const P = CART.P, H = S.H, b = P.ball, d = [CART.x - b[0], CART.z - b[2]], l = Math.hypot(d[0], d[1]) || 1, R = cartRange(P) * .7;
  const s = cartSpot(H, b[0] + d[0] / l * R, b[2] + d[1] / l * R);
  CART.x = s[0]; CART.z = s[1]; CART.v = 0; CART.yaw = Math.atan2(b[0] - s[0], b[2] - s[1]); CART.stuckT = 0; SFX.click();
}
let cartMsgLast = '';
function cartMsg(t) { const now = performance.now(); if (t === cartMsgLast && now - CART.msgT < 2500) return; cartMsgLast = t; CART.msgT = now; toast(t, '', 1500); }
function cartUpdate(dt) {
  const H = S.H, P = CART.P, k = CART.keys, b = CART.btn; if (!H || !P) return;
  CART.t += dt;
  const gas = k.w || k.arrowup || b.gas ? 1 : 0, brk = k.s || k.arrowdown || b.brake ? 1 : 0, boost = k.shift ? 1.25 : 1;
  const sIn = (k.a || k.arrowleft || b.left ? 1 : 0) - (k.d || k.arrowright || b.right ? 1 : 0);
  CART.steer += (sIn - CART.steer) * (1 - Math.exp(-dt * (sIn ? 5 : 7)));
  let steps = Math.ceil(dt / (1 / 60)); const h = dt / steps;
  while (steps--) {
    const surf = H.surface(CART.x, CART.z), sand = surf === S_SAND, bunker = sand && cartInBunker(H, CART.x, CART.z);
    const cap = (bunker ? 4 : sand ? 9 : surf === S_ROUGH ? 12 : 15.5) * boost;
    let v = CART.v;
    if (gas) v += (v < 0 ? 10 : 6.5) * h;
    if (brk) v -= (v > .3 ? 11 : 4.5) * h;
    if (!gas && !brk) v -= Math.sign(v) * Math.min(Math.abs(v), 2.6 * h);
    if (v > cap) v -= (v - cap) * 2.5 * h; if (v < -4.5) v = -4.5;
    const n = H.normal(CART.x, CART.z), f = [Math.sin(CART.yaw), Math.cos(CART.yaw)], up = -(n[0] * f[0] + n[2] * f[1]) / n[1];
    v -= 9.8 * up * .5 * h;
    const maxA = .6 / (1 + Math.abs(v) * .12);
    CART.yaw += v * Math.tan(CART.steer * maxA) / 1.9 * h;
    const nx = CART.x + Math.sin(CART.yaw) * v * h, nz = CART.z + Math.cos(CART.yaw) * v * h;
    const why = cartBlock(H, nx, nz);
    if (!why) { CART.x = nx; CART.z = nz; }
    else if (!cartBlock(H, nx, CART.z) && Math.abs(nx - CART.x) > 1e-4) { CART.x = nx; v *= .9; }
    else if (!cartBlock(H, CART.x, nz) && Math.abs(nz - CART.z) > 1e-4) { CART.z = nz; v *= .9; }
    else {
      if (Math.abs(v) > 2.5) { CART.bump = .25; SFX.thud && SFX.thud(); }
      v = -v * .25;
      if (why === 'green') cartMsg('Carts aren’t allowed on the green. Park nearby and walk up.');
      else if (why === 'water') cartMsg('Whoa, that’s water! Find a way around.');
      else if (why === 'edge') cartMsg('That’s the edge of the course.');
    }
    CART.v = v;
    if (bunker && Math.abs(v) > 1.5 && Math.random() < h * 12) burst([CART.x, H.height(CART.x, CART.z) + .1, CART.z], 4, { col: [.92, .84, .62], spd: 1.5, up: 1.5, life: .7, size: .06, drag: 1.4 });
  }
  // stuck detection: pressing gas but going nowhere
  CART.stuckT = gas && Math.abs(CART.v) < .5 ? CART.stuckT + dt : Math.max(0, CART.stuckT - dt);
  CART.y = (H.height(CART.x, CART.z) * 2 + H.height(CART.x + Math.sin(CART.yaw) * .8, CART.z + Math.cos(CART.yaw) * .8) + H.height(CART.x - Math.sin(CART.yaw) * .8, CART.z - Math.cos(CART.yaw) * .8)) / 4;
  CART.bump = Math.max(0, CART.bump - dt);
  CART.bob += dt * Math.abs(CART.v) * (H.surface(CART.x, CART.z) === S_ROUGH ? 1.6 : 1);
  cartCam(dt); cartSoundTick(gas); cartHud();
  CART.sendT -= dt; if (CART.sendT <= 0) { CART.sendT = .15; cartNet(false); }
}
function cartBasis(x, z, yaw, y) {
  const H = S.H, f0 = [Math.sin(yaw), 0, Math.cos(yaw)], s0 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const hF = H.height(x + f0[0] * .9, z + f0[2] * .9), hB = H.height(x - f0[0] * .9, z - f0[2] * .9), hL = H.height(x + s0[0] * .6, z + s0[2] * .6), hR = H.height(x - s0[0] * .6, z - s0[2] * .6);
  const f = nrm([f0[0] * 1.8, hF - hB, f0[2] * 1.8]), sv = nrm([s0[0] * 1.2, hL - hR, s0[2] * 1.2]), u = nrm(cross(f, sv));
  const o = [x, y != null ? y : (hF + hB + hL + hR) / 4, z];
  return { o, s: sv, u: u[1] < 0 ? scl(u, -1) : u, f };
}
const LP = (B, lx, ly, lz) => [B.o[0] + B.s[0] * lx + B.u[0] * ly + B.f[0] * lz, B.o[1] + B.s[1] * lx + B.u[1] * ly + B.f[1] * lz, B.o[2] + B.s[2] * lx + B.u[2] * ly + B.f[2] * lz];
function boxL(o, B, c, hs, col) {
  const C = LP(B, c[0], c[1], c[2]), v = [];
  for (const [a, b2, d] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) v.push(LP(B, c[0] + a * hs[0], c[1] + b2 * hs[1], c[2] + d * hs[2]));
  for (const fc of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]]) { pushTriOut(o, v[fc[0]], v[fc[1]], v[fc[2]], col, C); pushTriOut(o, v[fc[0]], v[fc[2]], v[fc[3]], col, C); }
}
// a golf cart in the frame B; opt: {roof, bag, acc, steer, fp, arms, skin}
function cartMesh(o, B, opt) {
  const white = [.93, .93, .9], dark = [.12, .12, .13], seat = [.3, .25, .2], roof = opt.roof || [.95, .95, .93];
  boxL(o, B, [0, .42, 0], [.62, .1, 1.2], white);
  boxL(o, B, [0, .7, .98], [.6, .2, .3], white);
  boxL(o, B, [0, .42, 1.27], [.62, .07, .05], dark);
  for (const sx of [-1, 1]) boxL(o, B, [sx * .4, .74, 1.285], [.09, .05, .02], [1, 1, .85]);
  boxL(o, B, [0, 1.0, .64], [.58, .1, .08], [.2, .2, .22]);
  boxL(o, B, [0, .78, -.2], [.58, .08, .3], seat);
  boxL(o, B, [0, 1.12, -.5], [.58, .26, .06], seat);
  boxL(o, B, [0, .72, -.98], [.6, .24, .26], white);
  boxL(o, B, [0, .42, -1.27], [.62, .07, .05], dark);
  for (const sx of [-1, 1]) {
    tube(o, LP(B, sx * .58, .9, .72), LP(B, sx * .55, 2.12, .58), .028, .028, dark, false);
    tube(o, LP(B, sx * .58, .9, -.86), LP(B, sx * .55, 2.12, -.82), .028, .028, dark, false);
    for (const sz of [-1, 1]) { addPrism(o, LP(B, sx * .6, .25, sz * .8), B.s, .25, .09, 10, dark); addPrism(o, LP(B, sx * .7, .25, sz * .8), B.s, .12, .012, 8, [.7, .7, .72]); }
  }
  boxL(o, B, [0, 2.16, -.12], [.68, .035, 1.0], roof);
  tube(o, LP(B, -.55, 2.1, .6), LP(B, .55, 2.1, .6), .02, .02, dark, false);
  // golf bag on the back
  for (const [sx, col] of [[.24, opt.bag || [.12, .26, .5]], [-.24, opt.bag2 || [.55, .12, .12]]]) {
    tube(o, LP(B, sx, .62, -1.17), LP(B, sx, 1.42, -1.27), .14, .15, col, true);
    for (let k = 0; k < 4; k++) ball9(o, LP(B, sx + (k - 1.5) * .05, 1.52 + (k % 2) * .05, -1.27), .035, k < 2 ? (opt.acc || [.9, .9, .92]) : [.15, .15, .16]);
  }
  // steering wheel
  const wc = LP(B, .28, 1.2, .42), wn = nrm(add(scl(B.f, -.72), scl(B.u, .69))), e1 = B.s, e2 = nrm(cross(wn, e1)), sa = (opt.steer || 0) * 2.2, R = .19;
  tube(o, LP(B, .28, .82, .66), wc, .02, .02, dark, false);
  const rp = a => add(wc, add(scl(e1, Math.cos(a + sa) * R), scl(e2, Math.sin(a + sa) * R)));
  for (let i = 0; i < 14; i++) tube(o, rp(i / 14 * 6.283), rp((i + 1) / 14 * 6.283), .02, .02, dark, false);
  for (const a of [0, Math.PI, -Math.PI / 2]) tube(o, wc, rp(a), .012, .012, [.3, .3, .32], false);
  if (opt.fp) {
    // the driver's hands on the wheel at ten and two
    const skin = opt.skin || [.93, .76, .63], arm = opt.arms || [.2, .4, .8];
    for (const [a, sh] of [[Math.PI * .82, .04], [Math.PI * .18, .52]]) {
      const hp = rp(a); ellip(o, hp, e1, e2, wn, .042, .046, .05, skin);
      tube(o, hp, LP(B, sh, 1.3, -.3), .034, .046, arm, false);
    }
  }
}
function cartCam(dt) {
  const B = cartBasis(CART.x, CART.z, CART.yaw, CART.y), shake = CART.bump * .3 * Math.sin(CART.t * 60), bob = Math.sin(CART.bob * 1.7) * .015;
  const eye = LP(B, .28, 1.62 + bob + shake * .1, -.28), look = add(eye, add(scl(B.f, 12), add(scl(B.u, -1.7), scl(B.s, CART.steer * 1.2 + shake))));
  CS.eye = eye; CS.look = look;
}
// parked carts for everyone, the driven cart in first person, and a beacon over the ball
function cartDraw(out) {
  if (!cartCourse() || !S.H) return;
  for (const p of S.players) {
    if (!p.cart || (CART.on && p === CART.P)) continue;
    const c = p.cart; if (c.dx == null) { c.dx = c.x; c.dz = c.z; c.dy = c.yaw; }
    c.dx += (c.x - c.dx) * .25; c.dz += (c.z - c.dz) * .25; let dy = c.yaw - c.dy; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.dy += dy * .25;
    if (hyp(c.dx - CS.eye[0], c.dz - CS.eye[2]) > 220) continue;
    const key = [c.dx.toFixed(2), c.dz.toFixed(2), c.dy.toFixed(3), p.color, p.cs].join('|');
    if (c.key !== key) { const o = []; const cs = CSETS[p.cs] || CSETS.std; cartMesh(o, cartBasis(c.dx, c.dz, c.dy), { roof: hexRGB(p.color).map(v => .55 + v * .45), bag: p.cs === 'std' ? null : cs.col, acc: cs.acc }); c.mesh = o; c.key = key; }
    for (let i = 0; i < c.mesh.length; i++) out.push(c.mesh[i]);
  }
  if (CART.on) {
    const P = CART.P, cs = CSETS[P.cs] || CSETS.std, lc = lookCol(P.look || defLook(S.players.indexOf(P)));
    cartMesh(out, cartBasis(CART.x, CART.z, CART.yaw, CART.y), { roof: hexRGB(P.color).map(v => .55 + v * .45), bag: P.cs === 'std' ? null : cs.col, acc: cs.acc, steer: CART.steer, fp: true, skin: lc.skin, arms: lc.long ? lc.shirt : lc.skin });
    // beacon above the ball
    const b = P.ball, d = hyp(b[0] - CS.eye[0], b[2] - CS.eye[2]), col = hexRGB(P.color), pts = [];
    for (let i = 0; i <= 12; i++) pts.push(b[0], b[1] + i * 3.2, b[2]);
    ribbon(RB.add, pts, () => Math.max(.25, d * .012), (i, n) => [col[0] * .6 + .4, col[1] * .6 + .4, col[2] * .6 + .4, .75 * (1 - i / n)]);
  }
}
// ---- HUD ----
function cartHud() {
  if (!CART.on) return; const P = CART.P, d = hyp(CART.x - P.ball[0], CART.z - P.ball[2]), R = cartRange(P);
  let rel = Math.atan2(P.ball[0] - CART.x, P.ball[2] - CART.z) - CART.yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  $('drvArrow').style.transform = `rotate(${(-rel).toFixed(3)}rad)`;
  $('drvDist').textContent = d <= R ? 'You’re at your ball' : yds(Math.max(0, d - R * .5)) + ' yds to your ball';
  $('drvSpd').textContent = Math.round(Math.abs(CART.v) * 2.237);
  const can = d <= R && Math.abs(CART.v) < 4, near = d <= R;
  const out = $('cOut'); out.classList.toggle('hide', !near); out.classList.toggle('ready', can); out.textContent = can ? 'GET OUT (E)' : 'SLOW DOWN';
  $('cReset').classList.toggle('hide', !(CART.t > 20 || CART.stuckT > 2));
  const pr = project([P.ball[0], P.ball[1] + 2.2, P.ball[2]]), bl = $('drvBall');
  if (pr && pr[0] > -40 && pr[0] < cv.clientWidth + 40) { bl.style.display = ''; bl.style.left = pr[0] + 'px'; bl.style.top = pr[1] + 'px'; bl.style.background = P.color; } else bl.style.display = 'none';
}
// ---- engine sound ----
function cartSound(on) {
  const c = ac();
  if (on && c && !CART.snd) {
    const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 55; o2.frequency.value = 110; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(c.destination); o1.start(); o2.start(); CART.snd = { o1, o2, f, g, c };
  } else if (!on && CART.snd) { const s = CART.snd; CART.snd = null; try { s.g.gain.setTargetAtTime(0, s.c.currentTime, .05); setTimeout(() => { try { s.o1.stop(); s.o2.stop(); } catch (e) { } }, 300); } catch (e) { } }
}
function cartSoundTick(gas) {
  const s = CART.snd; if (!s) return; const t = s.c.currentTime, sp = Math.abs(CART.v);
  s.o1.frequency.setTargetAtTime(45 + sp * 9, t, .08); s.o2.frequency.setTargetAtTime(90 + sp * 18, t, .08);
  s.g.gain.setTargetAtTime(AU.on ? .025 + .03 * gas + sp * .002 : 0, t, .1);
}
// ---- online: share where carts are ----
function cartNet(final) {
  if (NET.mode === 'off' || !CART.P) return; const pi = S.players.indexOf(CART.P);
  netSend({ t: 'cart', pi, x: +CART.x.toFixed(2), z: +CART.z.toFixed(2), yaw: +CART.yaw.toFixed(3), f: final ? 1 : 0 });
}
function cartRemote(m) {
  const p = S.players[m.pi]; if (!p || isMine(p) || !cartCourse()) return;
  if (typeof m.x !== 'number' || typeof m.z !== 'number') return;
  p.cart = Object.assign(p.cart || {}, { x: m.x, z: m.z, yaw: +m.yaw || 0 });
}
// ---- controls ----
(() => {
  const keyName = e => e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  addEventListener('keydown', e => {
    if (!CART.on || (e.target && e.target.tagName === 'INPUT')) return;
    const k = keyName(e); CART.keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if ((k === 'e' || k === 'enter') && !e.repeat) { const P = CART.P; if (hyp(CART.x - P.ball[0], CART.z - P.ball[2]) <= cartRange(P) && Math.abs(CART.v) < 4) cartEnd(); else if (hyp(CART.x - P.ball[0], CART.z - P.ball[2]) <= cartRange(P)) cartMsg('Slow down to get out'); else cartMsg('Get closer to your ball first'); }
    if (k === 'r' && !e.repeat) cartReset();
  });
  addEventListener('keyup', e => { CART.keys[keyName(e)] = false; if (e.key === 'Shift') CART.keys.shift = false; });
  addEventListener('blur', () => { CART.keys = {}; CART.btn = {}; });
  for (const [id, k] of [['cL', 'left'], ['cR', 'right'], ['cGas', 'gas'], ['cBrake', 'brake']]) {
    const el = $(id); if (!el) continue;
    const on = e => { e.preventDefault(); CART.btn[k] = true; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (er) { } };
    const off = () => { CART.btn[k] = false; el.classList.remove('on'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  }
  $('cOut').onclick = () => { if (CART.on && $('cOut').classList.contains('ready')) cartEnd(); };
  $('cReset').onclick = () => { if (CART.on) cartReset(); };
})();
window.__golf.CART = CART; window.__golf.cartEnd = cartEnd; window.__golf.cartBegin = cartBegin;
