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
  if (hyp(x - (H.tee.x - 9), z + 5) < 2 || hyp(x - (H.tee.x - 7.5), z + 2.5) < 1.6 || hyp(x - (H.tee.x + 8), z + 2.5) < 1.4) return 'tree';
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
  S.players.forEach((p, i) => { const s = cartSpot(H, H.tee.x - 13 - i * 3.2, 7 - i * 1.5); p.cart = { x: s[0], z: s[1], yaw: .12 }; });
}
function cartRange(P) { const s = S.H.surface(P.ball[0], P.ball[2]); return s === S_GREEN || s === S_FRINGE ? 26 : 9; }
function cartDist(P) { return P.cart ? hyp(P.cart.x - P.ball[0], P.cart.z - P.ball[2]) : 0; }
function cartNeed(P) { return cartCourse() && P && P.type === 0 && !P.done && P.strokes > 0 && P.cart && cartDist(P) > cartRange(P) + .5; }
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
// ---- detailed golf cart (modelled on a modern two-seat cart) ----
const CART_PAINT = [[.06, .3, .17], [.07, .15, .4], [.42, .06, .09], [.88, .88, .86]];
const LN = (B, n) => [B.s[0] * n[0] + B.u[0] * n[1] + B.f[0] * n[2], B.s[1] * n[0] + B.u[1] * n[1] + B.f[1] * n[2], B.s[2] * n[0] + B.u[2] * n[1] + B.f[2] * n[2]];
// loft a rounded-rectangle tube through sections [z, halfWidth, centreY, halfHeight]; gloss doubles normals for the paint shader
function loftL(o, B, secs, col, ex, gloss, capA, capB) {
  const M = 22, ring = s => { const pts = []; for (let i = 0; i < M; i++) { const a = i / M * 6.283, c = Math.cos(a), sn = Math.sin(a); pts.push([Math.sign(c) * Math.pow(Math.abs(c), 2 / ex) * s[1], s[2] + Math.sign(sn) * Math.pow(Math.abs(sn), 2 / ex) * s[3], s[0]]); } return pts; };
  const R = secs.map(ring), g = gloss ? 2 : 1;
  const nAt = (k, i) => { const r = R[k], p = r[i], a = r[(i + 1) % M], b = r[(i + M - 1) % M], q = R[Math.min(k + 1, R.length - 1)][i], w = R[Math.max(k - 1, 0)][i];
    let n = nrm(cross(sub(a, b), sub(q, w))); const cen = [0, secs[k][2], p[2]]; if (dot(n, sub(p, cen)) < 0) n = scl(n, -1); return scl(LN(B, n), g); };
  const W = p => LP(B, p[0], p[1], p[2]);
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < M; i++) {
    const j = (i + 1) % M, a = R[k][i], b = R[k][j], c2 = R[k + 1][j], d = R[k + 1][i];
    pushTriV(o, W(a), W(c2), W(b), nAt(k, i), nAt(k + 1, j), nAt(k, j), col, col, col); pushTriV(o, W(a), W(d), W(c2), nAt(k, i), nAt(k + 1, i), nAt(k + 1, j), col, col, col);
  }
  for (const [k, dir, on] of [[0, -1, capA], [R.length - 1, 1, capB]]) { if (!on) continue; const cen = W([0, secs[k][2], secs[k][0]]), n = scl(LN(B, [0, .25, dir]), g / Math.hypot(.25, 1));
    for (let i = 0; i < M; i++) { const p = W(R[k][i]), q = W(R[k][(i + 1) % M]); if (dir > 0) pushTriV(o, cen, p, q, n, n, n, col, col, col); else pushTriV(o, cen, q, p, n, n, n, col, col, col); } }
}
function subB(B, lp, pitch) { const c = Math.cos(pitch), s2 = Math.sin(pitch); return { o: LP(B, lp[0], lp[1], lp[2]), s: B.s, u: nrm(sub(scl(B.u, c), scl(B.f, s2))), f: nrm(add(scl(B.f, c), scl(B.u, s2))) }; }
function tubeL(o, B, pts, r, col) { for (let i = 1; i < pts.length; i++) tube(o, LP(B, ...pts[i - 1]), LP(B, ...pts[i]), r, r, col, false); }
function cartMesh(o, B, opt) {
  const paint = opt.paint || CART_PAINT[0], blk = [.07, .07, .08], dark = [.16, .16, .18], tan = [.8, .68, .52], tan2 = [.88, .78, .62], roofC = [.88, .84, .74], chrome = [.72, .74, .78];
  // painted body: front cowl and rear body / seat base
  loftL(o, B, [[.42, .63, .64, .36], [.72, .63, .62, .33], [1.0, .61, .57, .28], [1.18, .57, .53, .23], [1.3, .5, .5, .17], [1.36, .4, .49, .12]], paint, 5, true, false, true);
  loftL(o, B, [[-1.36, .56, .63, .2], [-1.28, .63, .63, .27], [-.95, .64, .62, .29], [-.5, .64, .6, .26], [-.02, .62, .58, .22]], paint, 5, true, true, true);
  // floor, rocker panels, bumpers
  boxL(o, B, [0, .33, .2], [.6, .05, .32], dark); boxL(o, B, [0, .385, .2], [.52, .012, .3], blk);
  for (const sx of [-1, 1]) boxL(o, B, [sx * .61, .3, .2], [.04, .07, .34], blk);
  boxL(o, B, [0, .38, 1.4], [.5, .055, .045], blk); boxL(o, B, [0, .4, -1.4], [.54, .06, .045], blk);
  // headlights (LED strips), badge, tail lights
  for (const sx of [-1, 1]) { tubeL(o, B, [[sx * .16, .73, 1.31], [sx * .3, .75, 1.27], [sx * .43, .72, 1.19]], .022, [1, .99, .92]); boxL(o, B, [sx * .3, .69, 1.29], [.09, .03, .02], [.85, .9, 1]); boxL(o, B, [sx * .44, .66, -1.37], [.06, .05, .015], [.85, .08, .06]); }
  boxL(o, B, [0, .6, 1.36], [.11, .035, .012], [.12, .12, .13]);
  // wheels with alloy rims and fender flares
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wc = [sx * .6, .27, sz * .82];
    addPrism(o, LP(B, ...wc), B.s, .27, .11, 18, [.05, .05, .06]);
    addPrism(o, LP(B, wc[0] + sx * .02, wc[1], wc[2]), B.s, .18, .1, 16, [.1, .1, .11]);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, p0 = [wc[0] + sx * .115, wc[1] + Math.sin(a) * .04, wc[2] + Math.cos(a) * .04], p1 = [wc[0] + sx * .115, wc[1] + Math.sin(a) * .16, wc[2] + Math.cos(a) * .16]; tube(o, LP(B, ...p0), LP(B, ...p1), .016, .012, chrome, false); }
    addPrism(o, LP(B, wc[0] + sx * .12, wc[1], wc[2]), B.s, .045, .012, 10, chrome);
    const arc = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * (.05 + .9 * k / 8); arc.push([sx * .64, wc[1] + Math.sin(a) * .34, wc[2] + Math.cos(a) * .34]); } tubeL(o, B, arc, .045, blk);
  }
  // dash and steering column (the wheel itself is in cartWheel)
  boxL(o, B, [0, .98, .52], [.6, .07, .11], blk); boxL(o, B, [0, 1.05, .47], [.56, .02, .08], dark);
  tube(o, LP(B, .3, .8, .62), LP(B, .3, 1.22, .38), .022, .022, blk, false);
  // two-tone bench seat, back and armrests
  boxL(o, B, [0, .87, -.28], [.58, .075, .3], tan); tube(o, LP(B, -.56, .87, .02), LP(B, .56, .87, .02), .075, .075, tan, true);
  boxL(o, B, [0, .955, -.28], [.52, .012, .26], tan2);
  const BB = subB(B, [0, 1.22, -.6], .2);
  boxL(o, BB, [0, 0, 0], [.58, .27, .07], tan); boxL(o, BB, [0, .02, .075], [.5, .22, .01], tan2); tube(o, LP(BB, -.56, .27, 0), LP(BB, .56, .27, 0), .07, .07, tan, true);
  for (const sx of [-1, 1]) tubeL(o, B, [[sx * .62, .82, .02], [sx * .64, 1.02, -.05], [sx * .64, 1.04, -.42], [sx * .62, .9, -.5]], .026, blk);
  // roof struts and roof
  for (const sx of [-1, 1]) { tubeL(o, B, [[sx * .56, .96, .6], [sx * .54, 1.5, .55], [sx * .5, 2.06, .5]], .03, blk); tubeL(o, B, [[sx * .6, .9, -.78], [sx * .63, 1.45, -.8], [sx * .55, 2.06, -.84]], .03, blk); }
  tube(o, LP(B, -.55, 1.06, .57), LP(B, .55, 1.06, .57), .018, .018, blk, false); tube(o, LP(B, -.5, 2.03, .5), LP(B, .5, 2.03, .5), .02, .02, blk, false);
  loftL(o, B, [[-1.06, .7, 2.12, .03], [-.95, .74, 2.13, .05], [0, .76, 2.15, .055], [.86, .74, 2.13, .05], [.98, .7, 2.12, .03]], roofC, 6, false, true, true);
  // golf bags in the rear rack
  for (const [sx, col] of [[.25, opt.bag || [.12, .26, .5]], [-.25, opt.bag2 || [.55, .12, .12]]]) {
    tube(o, LP(B, sx, .9, -1.12), LP(B, sx, 1.62, -1.22), .15, .16, col, true);
    tube(o, LP(B, sx, 1.1, -1.14), LP(B, sx, 1.15, -1.15), .165, .165, [.9, .9, .9], false);
    for (let k = 0; k < 4; k++) ball9(o, LP(B, sx + (k - 1.5) * .055, 1.73 + (k % 2) * .05, -1.23), .04, k < 2 ? (opt.acc || [.9, .9, .92]) : [.15, .15, .16]);
  }
  tube(o, LP(B, -.55, 1.3, -1.08), LP(B, .55, 1.3, -1.08), .025, .025, blk, false);
}
function cartWheel(o, B, steer, fp, skin, arms) {
  const blk = [.07, .07, .08], dark = [.16, .16, .18];
  const wc = LP(B, .3, 1.22, .38), wn = nrm(add(scl(B.f, -.72), scl(B.u, .69))), e1 = B.s, e2 = nrm(cross(wn, e1)), sa = (steer || 0) * 2.2, RR = .18;
  const rp = a => add(wc, add(scl(e1, Math.cos(a + sa) * RR), scl(e2, Math.sin(a + sa) * RR)));
  for (let i = 0; i < 16; i++) tube(o, rp(i / 16 * 6.283), rp((i + 1) / 16 * 6.283), .022, .022, blk, false);
  for (const a of [0, Math.PI, -Math.PI / 2]) tube(o, wc, rp(a), .014, .014, dark, false);
  ellip(o, wc, e1, e2, wn, .045, .045, .02, dark);
  if (fp) for (const [a, sh] of [[Math.PI * .82, .06], [Math.PI * .18, .54]]) { const hp = rp(a); ellip(o, hp, e1, e2, wn, .042, .046, .05, skin || [.93, .76, .63]); tube(o, hp, LP(B, sh, 1.32, -.3), .034, .046, arms || [.2, .4, .8], false); }
}
// cart bodies are built once in local space, then placed every frame
const CART_LOCAL = new Map();
function cartLocal(opt) {
  const key = JSON.stringify([opt.paint, opt.bag, opt.acc]); let m = CART_LOCAL.get(key);
  if (!m) { const o = []; cartMesh(o, { o: [0, 0, 0], s: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] }, opt); m = new Float32Array(o); CART_LOCAL.set(key, m); }
  return m;
}
function placeCart(out, B, opt) {
  const m = cartLocal(opt), o = B.o, s = B.s, u = B.u, f = B.f;
  for (let i = 0; i < m.length; i += 9) {
    const x = m[i], y = m[i + 1], z = m[i + 2], nx = m[i + 3], ny = m[i + 4], nz = m[i + 5];
    out.push(o[0] + s[0] * x + u[0] * y + f[0] * z, o[1] + s[1] * x + u[1] * y + f[1] * z, o[2] + s[2] * x + u[2] * y + f[2] * z,
      s[0] * nx + u[0] * ny + f[0] * nz, s[1] * nx + u[1] * ny + f[1] * nz, s[2] * nx + u[2] * ny + f[2] * nz, m[i + 6], m[i + 7], m[i + 8]);
  }
  cartWheel(out, B, opt.steer, opt.fp, opt.skin, opt.arms);
}
// see-through windshield, drawn with the transparent pass
function cartGlass(B) { const q = [LP(B, -.54, 1.08, .57), LP(B, .54, 1.08, .57), LP(B, .5, 2.0, .5), LP(B, -.5, 2.0, .5)], c = [.78, .88, .94, .16]; RB.tri.push(...q[0], ...c, ...q[1], ...c, ...q[2], ...c, ...q[0], ...c, ...q[2], ...c, ...q[3], ...c); }
function cartCam(dt) {
  const B = cartBasis(CART.x, CART.z, CART.yaw, CART.y), shake = CART.bump * .3 * Math.sin(CART.t * 60), bob = Math.sin(CART.bob * 1.7) * .015;
  const eye = LP(B, .3, 1.6 + bob + shake * .1, -.3), look = add(eye, add(scl(B.f, 12), add(scl(B.u, -1.7), scl(B.s, CART.steer * 1.2 + shake))));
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
    if (c.key !== key) { const o = []; const cs = CSETS[p.cs] || CSETS.std; c.B = cartBasis(c.dx, c.dz, c.dy); placeCart(o, c.B, { paint: CART_PAINT[S.players.indexOf(p) % 4], bag: p.cs === 'std' ? null : cs.col, acc: cs.acc }); c.mesh = o; c.key = key; }
    for (let i = 0; i < c.mesh.length; i++) out.push(c.mesh[i]);
    cartGlass(c.B);
  }
  if (CART.on) {
    const P = CART.P, cs = CSETS[P.cs] || CSETS.std, lc = lookCol(P.look || defLook(S.players.indexOf(P)));
    const BF = cartBasis(CART.x, CART.z, CART.yaw, CART.y);
    placeCart(out, BF, { paint: CART_PAINT[S.players.indexOf(P) % 4], bag: P.cs === 'std' ? null : cs.col, acc: cs.acc, steer: CART.steer, fp: true, skin: lc.skin, arms: lc.long ? lc.shirt : lc.skin }); cartGlass(BF);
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
