// ===== cart.js : drive your own golf cart between shots (cart courses), first person =====
const CART = { on: false, P: null, x: 0, z: 0, y: 0, yaw: 0, v: 0, steer: 0, keys: {}, btn: {}, msgT: 0, sendT: 0, t: 0, snd: null, bump: 0, stuckT: 0, view: 0, boost: 1, spin: 0, dustT: 0, gpsT: 0, beepT: 0, hornT: 0, lights: false, side: false, sx: 0, sz: 0, yv: 0, sus: { p: 0, r: 0, l: 0, vp: 0, vr: 0, vl: 0 } };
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
  const s = cartSpot(H, b[0] - d[1] / l * 6 - d[0] / l * 3, b[2] + d[0] / l * 6 - d[1] / l * 3); P.cart = { x: s[0], z: s[1], yaw: Math.atan2(d[0], d[1]), moving: true };
}
function enterAim(P) {
  // already driving this golfer (started while someone else was playing): keep driving, it's their turn now
  if (CART.on && CART.P === P) { CART.side = false; S.phase = 'drive'; $('drvWho').textContent = ''; cartMsg('Your turn! Park by your ball and get out'); hud(); return; }
  if (CART.on) cartStop();
  if (cartNeed(P)) cartBegin(P); else S.phase = 'aim';
}
function cartStop() {
  if (!CART.on) return; const P = CART.P; if (P && P.cart) { P.cart.x = CART.x; P.cart.z = CART.z; P.cart.yaw = CART.yaw; P.cart.v = 0; P.cart.sx = P.cart.sz = 0; }
  CART.on = false; CART.side = false; cartSound(false); $('hud').classList.remove('drive'); $('drv').classList.add('hide');
}
function cartBegin(P, side) {
  const c = P.cart; Object.assign(CART, { on: true, side: !!side, sx: 0, sz: 0, yv: 0, P, x: c.x, z: c.z, yaw: c.yaw, v: 0, steer: 0, t: 0, stuckT: 0, keys: {}, btn: {}, chase: null, yRaw: null, gpsT: 0, sus: { p: 0, r: 0, l: 0, vp: 0, vr: 0, vl: 0 } });
  CART.y = S.H.height(c.x, c.z);
  // face the ball to start with if the cart is pointing the wrong way
  const want = Math.atan2(P.ball[0] - c.x, P.ball[2] - c.z); let dy = want - CART.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (Math.abs(dy) > 2.2) CART.yaw = want;
  if (!side) S.phase = 'drive'; S.map = false; $('hud').classList.add('drive'); $('drv').classList.remove('hide'); $('card').classList.add('hide');
  $('drvWho').textContent = side ? curP().name + ' is playing — drive to your ball now' : '';
  cartSound(true); toast(side ? 'Drive to your ball' : 'Drive to your ball', side ? curP().name + ' is up. Get to your ball while they play!' : 'W/S drive · A/D steer · Shift boost · Space drift · C camera · H horn', 2600);
  hud(); cartHud();
}
function cartEnd() {
  if (!CART.on) return; const P = CART.P;
  // keys still held from driving (E to get out, W/A/S/D) must not change the club, aim or power
  S.heldOut = new Set(Object.keys(CART.keys).filter(k => CART.keys[k])); CART.keys = {};
  P.cart = { x: CART.x, z: CART.z, yaw: CART.yaw };
  // pull over to the side if the cart is parked in the line of the shot (or right behind the ball where the camera goes)
  { const H = S.H, b = P.ball, d = [H.pin.x - b[0], H.pin.z - b[2]], l = Math.hypot(d[0], d[1]) || 1, rx = CART.x - b[0], rz = CART.z - b[2], fw = (rx * d[0] + rz * d[1]) / l, lat = Math.abs(rx * d[1] - rz * d[0]) / l;
    if (lat < 5 && fw > -12) cartPark(P); }
  CART.x = P.cart.x; CART.z = P.cart.z; CART.yaw = P.cart.yaw; cartNet(true);
  const side = CART.side; CART.on = false; CART.side = false; $('hud').classList.remove('drive'); $('drv').classList.add('hide'); cartSound(false); P.cart.v = 0; P.cart.sx = P.cart.sz = 0;
  if (side) { SFX.click(); toast('You’re at your ball', 'Waiting for your turn…', 1600); hud(); return; }
  setupAim(P); updatePlan(); S.phase = 'aim'; S.planDirty = true; SFX.click(); hud();
}
function cartReset() {
  const P = CART.P, H = S.H, b = P.ball, d = [CART.x - b[0], CART.z - b[2]], l = Math.hypot(d[0], d[1]) || 1, R = cartRange(P) * .7;
  const s = cartSpot(H, b[0] + d[0] / l * R, b[2] + d[1] / l * R);
  CART.x = s[0]; CART.z = s[1]; CART.v = 0; CART.yaw = Math.atan2(b[0] - s[0], b[2] - s[1]); CART.stuckT = 0; SFX.click();
}
let cartMsgLast = '';
function cartMsg(t) { const now = performance.now(); if (t === cartMsgLast && now - CART.msgT < 2500) return; cartMsgLast = t; CART.msgT = now; toast(t, '', 1500); }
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
const LN = (B, n) => [B.s[0] * n[0] + B.u[0] * n[1] + B.f[0] * n[2], B.s[1] * n[0] + B.u[1] * n[1] + B.f[1] * n[2], B.s[2] * n[0] + B.u[2] * n[1] + B.f[2] * n[2]];
// loft a rounded-rectangle tube through sections [z, halfWidth, centreY, halfHeight]; gloss doubles normals for the paint shader
function loftL(o, B, secs, col, ex, gloss, capA, capB) {
  const M = 22, ring = s => { const pts = []; for (let i = 0; i < M; i++) { const a = i / M * 6.283, c = Math.cos(a), sn = Math.sin(a); pts.push([Math.sign(c) * Math.pow(Math.abs(c), 2 / ex) * s[1], s[2] + Math.sign(sn) * Math.pow(Math.abs(sn), 2 / ex) * s[3], s[0]]); } return pts; };
  const R = secs.map(ring), g = typeof gloss === 'number' ? gloss : gloss ? 2 : 1;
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
// ---- cart looks: paint, roof, rims, horn (pick them in the Clubhouse) ----
const CART_OPTS = {
  paint: [['green', 'Fairway Green', [.06, .3, .17], 1], ['navy', 'Navy', [.07, .15, .4], 1], ['maroon', 'Maroon', [.42, .06, .09], 1], ['white', 'Pearl White', [.88, .88, .86], 1],
    ['sky', 'Sky Blue', [.2, .5, .85], 2], ['orange', 'Sunset Orange', [.95, .4, .07], 3], ['red', 'Candy Red', [.78, .03, .05], 5], ['black', 'Matte Black', [.07, .07, .08], 8, 1],
    ['lime', 'Lime', [.48, .82, .1], 10], ['purple', 'Royal Purple', [.34, .12, .6], 12], ['chrome', 'Chrome', [.8, .82, .86], 16, 3], ['gold', 'Gold', [.88, .64, .16], 20, 3]],
  roof: [['beige', 'Beige', [.88, .84, .74], 1], ['white', 'White', [.95, .95, .94], 1], ['black', 'Black', [.1, .1, .11], 1], ['match', 'Match the paint', null, 6]],
  rims: [['black', 'Black alloy', [.1, .1, .11], 1], ['chrome', 'Chrome', [.82, .84, .88], 4], ['white', 'White', [.92, .92, .92], 9], ['gold', 'Gold', [.88, .66, .2], 14]],
  horn: [['beep', 'Beep beep', null, 1], ['honk', 'Double honk', null, 3], ['duck', 'Duck', null, 7], ['train', 'Train', null, 11]],
};
const CART_DEF = ['green', 'navy', 'maroon', 'white'];
const optOf = (k, v) => CART_OPTS[k].find(o => o[0] === v) || CART_OPTS[k][0];
function cartLookOf(p) {
  const i = Math.max(0, S.players.indexOf(p)), l = p && p.cl && typeof p.cl === 'object' ? p.cl : {};
  return { paint: optOf('paint', l.paint || CART_DEF[i % 4])[0], roof: optOf('roof', l.roof)[0], rims: optOf('rims', l.rims)[0], horn: optOf('horn', l.horn)[0] };
}
function cartOptFor(p) {
  const L = cartLookOf(p), pt = optOf('paint', L.paint), cs = CSETS[p.cs] || CSETS.std;
  return { paint: pt[2], gloss: pt[4] || 2, roof: L.roof === 'match' ? pt[2].map(v => v * .85) : optOf('roof', L.roof)[2], rims: optOf('rims', L.rims)[2], bag: p.cs === 'std' ? null : cs.col, acc: cs.acc, horn: L.horn };
}
// ---- the cart body (no wheels; they spin separately) ----
function cartMesh(o, B, opt) {
  const paint = opt.paint || CART_OPTS.paint[0][2], gl = opt.gloss || 2, blk = [.07, .07, .08], dark = [.16, .16, .18], tan = [.8, .68, .52], tan2 = [.88, .78, .62], roofC = opt.roof || [.88, .84, .74], chrome = [.72, .74, .78];
  loftL(o, B, [[.42, .63, .64, .36], [.72, .63, .62, .33], [1.0, .61, .57, .28], [1.18, .57, .53, .23], [1.3, .5, .5, .17], [1.36, .4, .49, .12]], paint, 5, gl, false, true);
  loftL(o, B, [[-1.36, .56, .63, .2], [-1.28, .63, .63, .27], [-.95, .64, .62, .29], [-.5, .64, .6, .26], [-.02, .62, .58, .22]], paint, 5, gl, true, true);
  // pinstripe along the side
  for (const sx of [-1, 1]) { tubeL(o, B, [[sx * .645, .72, -1.2], [sx * .645, .72, -.1]], .012, [.92, .92, .9]); tubeL(o, B, [[sx * .635, .74, .5], [sx * .6, .7, 1.15]], .012, [.92, .92, .9]); }
  // floor, rocker panels, bumpers, tow hitch
  boxL(o, B, [0, .33, .2], [.6, .05, .32], dark); boxL(o, B, [0, .385, .2], [.52, .012, .3], blk);
  for (let k = -4; k <= 4; k++) boxL(o, B, [0, .4, .2 + k * .065], [.5, .006, .012], [.12, .12, .13]);
  for (const sx of [-1, 1]) boxL(o, B, [sx * .61, .3, .2], [.04, .07, .34], blk);
  boxL(o, B, [0, .38, 1.4], [.5, .055, .045], blk); boxL(o, B, [0, .4, -1.4], [.54, .06, .045], blk); boxL(o, B, [0, .33, -1.48], [.04, .03, .06], dark);
  // headlights (LED strips), badge, tail lights, reflectors
  for (const sx of [-1, 1]) { tubeL(o, B, [[sx * .16, .73, 1.31], [sx * .3, .75, 1.27], [sx * .43, .72, 1.19]], .022, [1, .99, .92]); boxL(o, B, [sx * .3, .69, 1.29], [.09, .03, .02], [.85, .9, 1]); boxL(o, B, [sx * .44, .66, -1.37], [.06, .05, .015], [.85, .08, .06]); boxL(o, B, [sx * .44, .58, -1.37], [.06, .015, .015], [.95, .95, .95]); }
  boxL(o, B, [0, .6, 1.36], [.11, .035, .012], [.12, .12, .13]); boxL(o, B, [0, .6, 1.372], [.07, .018, .004], chrome);
  // fender flares
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const arc = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * (.05 + .9 * k / 8); arc.push([sx * .64, .27 + Math.sin(a) * .34, sz * .82 + Math.cos(a) * .34]); } tubeL(o, B, arc, .045, blk); }
  // dash: cup holders with a water bottle, key, scorecard clip, steering column
  boxL(o, B, [0, .98, .52], [.6, .07, .11], blk); boxL(o, B, [0, 1.05, .47], [.56, .02, .08], dark);
  for (const sx of [-.32, -.15]) addPrism(o, LP(B, sx, 1.055, .47), B.u, .045, .012, 10, [.03, .03, .03]);
  tube(o, LP(B, -.32, 1.04, .47), LP(B, -.32, 1.25, .47), .036, .036, [.25, .55, .85], true); tube(o, LP(B, -.32, 1.25, .47), LP(B, -.32, 1.29, .47), .02, .02, [.95, .95, .95], true);
  boxL(o, B, [.05, 1.0, .64], [.015, .015, .02], chrome);
  tube(o, LP(B, .3, .8, .62), LP(B, .3, 1.22, .38), .022, .022, blk, false);
  // two-tone bench seat, back and armrests
  boxL(o, B, [0, .87, -.28], [.58, .075, .3], tan); tube(o, LP(B, -.56, .87, .02), LP(B, .56, .87, .02), .075, .075, tan, true);
  boxL(o, B, [0, .955, -.28], [.52, .012, .26], tan2); boxL(o, B, [0, .968, -.28], [.01, .002, .26], tan);
  const BB = subB(B, [0, 1.22, -.6], .2);
  boxL(o, BB, [0, 0, 0], [.58, .27, .07], tan); boxL(o, BB, [0, .02, .075], [.5, .22, .01], tan2); boxL(o, BB, [0, .02, .087], [.01, .22, .002], tan); tube(o, LP(BB, -.56, .27, 0), LP(BB, .56, .27, 0), .07, .07, tan, true);
  for (const sx of [-1, 1]) tubeL(o, B, [[sx * .62, .82, .02], [sx * .64, 1.02, -.05], [sx * .64, 1.04, -.42], [sx * .62, .9, -.5]], .026, blk);
  // roof struts, mirrors and roof
  for (const sx of [-1, 1]) { tubeL(o, B, [[sx * .56, .96, .6], [sx * .54, 1.5, .55], [sx * .5, 2.06, .5]], .03, blk); tubeL(o, B, [[sx * .6, .9, -.78], [sx * .63, 1.45, -.8], [sx * .55, 2.06, -.84]], .03, blk);
    tube(o, LP(B, sx * .55, 1.45, .55), LP(B, sx * .7, 1.5, .5), .012, .012, blk, false); boxL(o, B, [sx * .74, 1.5, .5], [.05, .035, .01], blk); boxL(o, B, [sx * .74, 1.5, .489], [.042, .028, .002], [.7, .78, .85]); }
  tube(o, LP(B, -.55, 1.06, .57), LP(B, .55, 1.06, .57), .018, .018, blk, false); tube(o, LP(B, -.5, 2.03, .5), LP(B, .5, 2.03, .5), .02, .02, blk, false);
  boxL(o, B, [0, 1.98, .42], [.13, .035, .012], blk); boxL(o, B, [0, 1.98, .407], [.12, .027, .002], [.7, .78, .85]);
  loftL(o, B, [[-1.06, .7, 2.12, .03], [-.95, .74, 2.13, .05], [0, .76, 2.15, .055], [.86, .74, 2.13, .05], [.98, .7, 2.12, .03]], roofC, 6, false, true, true);
  // golf bags in the rear rack, with a strap, plus a sand bottle
  for (const [sx, col] of [[.25, opt.bag || [.12, .26, .5]], [-.25, opt.bag2 || [.55, .12, .12]]]) {
    tube(o, LP(B, sx, .9, -1.12), LP(B, sx, 1.62, -1.22), .15, .16, col, true);
    tube(o, LP(B, sx, 1.1, -1.14), LP(B, sx, 1.15, -1.15), .165, .165, [.9, .9, .9], false);
    tube(o, LP(B, sx, 1.42, -1.19), LP(B, sx, 1.47, -1.2), .165, .165, [.9, .9, .9], false);
    for (let k = 0; k < 4; k++) ball9(o, LP(B, sx + (k - 1.5) * .055, 1.73 + (k % 2) * .05, -1.23), .04, k < 2 ? (opt.acc || [.9, .9, .92]) : [.15, .15, .16]);
  }
  tube(o, LP(B, -.55, 1.3, -1.08), LP(B, .55, 1.3, -1.08), .025, .025, blk, false);
  tube(o, LP(B, .55, .78, -1.2), LP(B, .55, 1.05, -1.2), .05, .05, [.85, .7, .2], true);
}
// one wheel, axle along +x (outer face at +x)
function wheelMesh(o, rim) {
  const B = { o: [0, 0, 0], s: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] }, tire = [.05, .05, .06], sp = rim[0] > .5 && rim[2] > .5 ? [.15, .15, .16] : [.72, .74, .78];
  addPrism(o, [0, 0, 0], [1, 0, 0], .27, .11, 20, tire);
  for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; tube(o, [-.1, Math.sin(a) * .272, Math.cos(a) * .272], [.1, Math.sin(a) * .272, Math.cos(a) * .272], .014, .014, [.09, .09, .1], false); }
  addPrism(o, [.02, 0, 0], [1, 0, 0], .18, .1, 16, rim.map(v => v * .55));
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; tube(o, [.115, Math.sin(a) * .04, Math.cos(a) * .04], [.115, Math.sin(a) * .165, Math.cos(a) * .165], .017, .012, k % 2 ? rim : sp, false); }
  addPrism(o, [.12, 0, 0], [1, 0, 0], .05, .013, 10, rim);
  addPrism(o, [.125, 0, 0], [1, 0, 0], .022, .01, 8, [.1, .1, .1]);
}
// a golfer sitting in the driver's seat, hands on the wheel
function driverMesh(o, lc) {
  const B = { o: [0, 0, 0], s: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] }, P2 = (x, y, z) => [x, y, z], legs = lc.pants, arm = lc.long ? lc.shirt : lc.skin;
  ellip(o, P2(.3, 1.04, -.3), [1, 0, 0], [0, 1, 0], [0, 0, 1], .17, .1, .15, lc.pants);
  for (const sx of [-.1, .1]) {
    tube(o, P2(.3 + sx, 1.02, -.24), P2(.3 + sx * 1.1, 1.0, .12), .075, .068, legs, true);
    tube(o, P2(.3 + sx * 1.1, 1.0, .12), P2(.3 + sx * 1.1, .48, .3), .062, .05, lc.shorts ? lc.skin : legs, true);
    ellip(o, P2(.3 + sx * 1.1, .45, .37), [1, 0, 0], [0, 1, 0], [0, 0, 1], .058, .05, .11, lc.shoes);
  }
  tube(o, P2(.3, 1.08, -.33), P2(.3, 1.56, -.37), .16, .15, lc.torso, true);
  ellip(o, P2(.3, 1.55, -.37), [1, 0, 0], [0, 1, 0], [0, 0, 1], .2, .07, .12, lc.torso);
  tube(o, P2(.3, 1.6, -.36), P2(.3, 1.66, -.35), .05, .05, lc.skin, false);
  ellip(o, P2(.3, 1.77, -.34), [1, 0, 0], [0, 1, 0], [0, 0, 1], .1, .12, .11, lc.skin);
  ellip(o, P2(.3, 1.8, -.37), [1, 0, 0], [0, 1, 0], [0, 0, 1], .105, .1, .1, lc.hair);
  if (lc.hat !== 'none') { ellip(o, P2(.3, 1.86, -.34), [1, 0, 0], [0, 1, 0], [0, 0, 1], .112, .055, .112, lc.cap); boxL(o, B, [.3, 1.84, -.2], [.085, .008, .06], lc.cap); }
  if (lc.shades) boxL(o, B, [.3, 1.79, -.24], [.075, .018, .01], [.05, .05, .06]);
  for (const sx of [-1, 1]) {
    const sh = P2(.3 + sx * .19, 1.5, -.35), el = P2(.3 + sx * .24, 1.24, -.1), hd = P2(.3 + sx * .15, 1.26, .33);
    tube(o, sh, el, .05, .045, arm, true); tube(o, el, hd, .045, .04, lc.long ? arm : lc.skin, true); ball9(o, hd, .045, lc.skin);
  }
}
const CART_LOCAL = new Map();
function cached(key, build) { let m = CART_LOCAL.get(key); if (!m) { const o = []; build(o); m = new Float32Array(o); CART_LOCAL.set(key, m); } return m; }
function xform(out, m, B) {
  const o = B.o, s = B.s, u = B.u, f = B.f;
  for (let i = 0; i < m.length; i += 9) {
    const x = m[i], y = m[i + 1], z = m[i + 2], nx = m[i + 3], ny = m[i + 4], nz = m[i + 5];
    out.push(o[0] + s[0] * x + u[0] * y + f[0] * z, o[1] + s[1] * x + u[1] * y + f[1] * z, o[2] + s[2] * x + u[2] * y + f[2] * z,
      s[0] * nx + u[0] * ny + f[0] * nz, s[1] * nx + u[1] * ny + f[1] * nz, s[2] * nx + u[2] * ny + f[2] * nz, m[i + 6], m[i + 7], m[i + 8]);
  }
}
const I3 = { o: [0, 0, 0], s: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };
function tiltB(B, pitch, roll, lift) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), f1 = nrm(add(scl(B.f, cp), scl(B.u, sp))), u1 = nrm(sub(scl(B.u, cp), scl(B.f, sp)));
  const cr = Math.cos(roll), sr = Math.sin(roll), s2 = nrm(add(scl(B.s, cr), scl(u1, sr))), u2 = nrm(sub(scl(u1, cr), scl(B.s, sr)));
  return { o: add(B.o, scl(B.u, lift)), s: s2, u: u2, f: f1 };
}
// place a cart: body (with suspension), four spinning wheels (fronts steer), steering wheel, driver or first-person hands
function placeCart(out, B, opt, st) {
  st = st || {}; const BB = tiltB(B, st.pitch || 0, st.roll || 0, st.lift || 0);
  xform(out, cached('b' + JSON.stringify([opt.paint, opt.gloss, opt.roof, opt.bag, opt.acc]), o => cartMesh(o, I3, opt)), BB);
  const wm = cached('w' + JSON.stringify(opt.rims || [.1, .1, .11]), o => wheelMesh(o, opt.rims || [.1, .1, .11])), spin = st.spin || 0, dl = (st.steer || 0) * .5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const d = sz > 0 ? dl : 0, cd = Math.cos(d), sd = Math.sin(d), sr = sub(scl(B.s, cd), scl(B.f, sd)), fr = add(scl(B.f, cd), scl(B.s, sd));
    const cs = Math.cos(spin), ss = Math.sin(spin), uw = sub(scl(B.u, cs), scl(fr, ss)), fw = add(scl(fr, cs), scl(B.u, ss));
    xform(out, wm, { o: LP(B, sx * .6, .27, sz * .82), s: scl(sr, sx), u: uw, f: fw });
  }
  cartWheel(out, BB, st.steer, opt.fp, opt.skin, opt.arms);
  if (opt.driver && !opt.fp) xform(out, cached('d' + JSON.stringify(opt.driver), o => driverMesh(o, opt.driver)), BB);
  return BB;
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
function cartGlass(B) { const q = [LP(B, -.54, 1.08, .57), LP(B, .54, 1.08, .57), LP(B, .5, 2.0, .5), LP(B, -.5, 2.0, .5)], c = [.78, .88, .94, .09]; RB.tri.push(...q[0], ...c, ...q[1], ...c, ...q[2], ...c, ...q[0], ...c, ...q[2], ...c, ...q[3], ...c); }
const lightsAuto = () => S.cfg && S.cfg.tod === 'gold';
function cartLights(BB, head, brake, rev, fp) {
  if (head && !fp) for (const sx of [-1, 1]) { const p = LP(BB, sx * .3, .72, 1.36); quadAt(RB.add, p[0], p[1], p[2], .32, [1, .95, .8], .85); quadAt(RB.add, p[0], p[1], p[2], .9, [1, .9, .7], .18); }
  if (brake || head) for (const sx of [-1, 1]) { const p = LP(BB, sx * .44, .66, -1.4); quadAt(RB.add, p[0], p[1], p[2], brake ? .3 : .14, [1, .12, .08], brake ? .9 : .5); }
  if (rev) for (const sx of [-1, 1]) { const p = LP(BB, sx * .44, .58, -1.4); quadAt(RB.add, p[0], p[1], p[2], .22, [1, 1, 1], .8); }
}
// ---- physics update for the cart you're driving ----
function cartUpdate(dt) {
  const H = S.H, P = CART.P, k = CART.keys, b = CART.btn; if (!H || !P) return;
  CART.t += dt;
  const gas = k.w || k.arrowup || b.gas ? 1 : 0, brk = k.s || k.arrowdown || b.brake ? 1 : 0, hb = k[' '] || b.drift ? 1 : 0;
  const wantBoost = (k.shift || b.boost) && gas && CART.boost > .02;
  CART.boost = clamp(CART.boost + (wantBoost ? -.3 : .1) * dt, 0, 1); const boost = wantBoost ? 1.28 : 1;
  const sIn = (k.a || k.arrowleft || b.left ? 1 : 0) - (k.d || k.arrowright || b.right ? 1 : 0);
  CART.steer += (sIn - CART.steer) * (1 - Math.exp(-dt * (sIn ? 5 : 7)));
  const v0 = CART.v, yaw0 = CART.yaw;
  let steps = Math.ceil(dt / (1 / 60)); const h = dt / steps;
  while (steps--) {
    const surf = H.surface(CART.x, CART.z), sand = surf === S_SAND, bunker = sand && cartInBunker(H, CART.x, CART.z), path = cartOnPath(H, CART.x, CART.z);
    const cap = (bunker ? 4 : sand ? 9 : path ? 17 : surf === S_ROUGH ? 12 : 15.5) * boost;
    let v = CART.v;
    if (gas) v += (v < 0 ? 10 : 6.5 * (boost > 1 ? 1.4 : 1)) * h;
    if (brk) v -= (v > .3 ? 11 : 4.5) * h;
    if (!gas && !brk) v -= Math.sign(v) * Math.min(Math.abs(v), 2.6 * h);
    if (hb) v -= Math.sign(v) * Math.min(Math.abs(v), 3.5 * h);
    if (v > cap) v -= (v - cap) * 2.5 * h; if (v < -4.5) v = -4.5;
    const n = H.normal(CART.x, CART.z), f = [Math.sin(CART.yaw), Math.cos(CART.yaw)], up = -(n[0] * f[0] + n[2] * f[1]) / n[1];
    v -= 9.8 * up * .5 * h;
    const maxA = .6 / (1 + Math.abs(v) * .12) * (hb && Math.abs(v) > 4 ? 1.9 : 1);
    CART.yaw += v * Math.tan(CART.steer * maxA) / 1.9 * h + CART.yv * h; CART.yv *= Math.exp(-3.5 * h);
    const nx = CART.x + (Math.sin(CART.yaw) * v + CART.sx) * h, nz = CART.z + (Math.cos(CART.yaw) * v + CART.sz) * h; CART.sx *= Math.exp(-3.2 * h); CART.sz *= Math.exp(-3.2 * h);
    const why = cartBlock(H, nx, nz);
    if (!why) { CART.x = nx; CART.z = nz; }
    else if (!cartBlock(H, nx, CART.z) && Math.abs(nx - CART.x) > 1e-4) { CART.x = nx; v *= .9; }
    else if (!cartBlock(H, CART.x, nz) && Math.abs(nz - CART.z) > 1e-4) { CART.z = nz; v *= .9; }
    else {
      CART.sx *= -.3; CART.sz *= -.3;
      if (Math.abs(v) > 2.5) { CART.bump = .25; CART.sus.vp -= Math.sign(v) * 1.2; SFX.thud && SFX.thud(); }
      v = -v * .25;
      if (why === 'green') cartMsg('Carts aren’t allowed on the green. Park nearby and walk up.');
      else if (why === 'water') cartMsg('Whoa, that’s water! Find a way around.');
      else if (why === 'edge') cartMsg('That’s the edge of the course.');
    }
    CART.v = v; CART.spin += v * h / .27;
  }
  cartCollide(dt);
  // suspension: pitch from accelerating/braking, roll from cornering, bounce from bumps
  const acc = (CART.v - v0) / Math.max(dt, 1e-3), yr = angN(CART.yaw - yaw0) / Math.max(dt, 1e-3), su = CART.sus;
  const y1 = H.height(CART.x, CART.z), bumpIn = (y1 - (CART.yRaw == null ? y1 : CART.yRaw)) / Math.max(dt, 1e-3); CART.yRaw = y1;
  const rough = H.surface(CART.x, CART.z) === S_ROUGH ? 1 : 0, jig = (Math.sin(CART.t * 31) + Math.sin(CART.t * 47)) * Math.abs(CART.v) * (rough ? .012 : .004);
  for (const [key, tgt, kk, dd] of [['p', clamp(acc * .006, -.035, .035), 60, 9], ['r', clamp(-CART.v * yr * .008, -.05, .05), 50, 8], ['l', clamp(-bumpIn * .01, -.05, .05) + jig, 90, 10]]) {
    su['v' + key] += ((tgt - su[key]) * kk - su['v' + key] * dd) * dt; su[key] += su['v' + key] * dt;
  }
  CART.brk = brk && CART.v > .3; CART.rev = CART.v < -.3; CART.hb = hb && Math.abs(CART.v) > 4;
  // dust and grass from the back wheels
  const sp = Math.abs(CART.v), surf = H.surface(CART.x, CART.z);
  CART.dustT -= dt * sp * (CART.hb ? 3 : 1) * (surf === S_SAND ? 2.5 : surf === S_ROUGH ? 1 : .35);
  if (sp > 3 && CART.dustT <= 0 && !cartOnPath(H, CART.x, CART.z)) {
    CART.dustT = 1.2; const f = [Math.sin(CART.yaw), 0, Math.cos(CART.yaw)], s0 = [Math.cos(CART.yaw), 0, -Math.sin(CART.yaw)];
    for (const sx of [-1, 1]) { const px = CART.x + s0[0] * sx * .6 - f[0] * .9, pz = CART.z + s0[2] * sx * .6 - f[2] * .9, py = H.height(px, pz) + .05;
      if (surf === S_SAND) burst([px, py, pz], 3, { col: [.92, .84, .62], spd: 1.2, up: 1.4, life: .8, size: .09, drag: 1.4, dir: [-f[0] * .4, .1, -f[2] * .4] });
      else burst([px, py, pz], 2, { col: surf === S_ROUGH ? [.3, .5, .18] : [.42, .62, .3], spd: 1, up: 1.4, life: .6, size: .05, drag: 1.6, dir: [-f[0] * .4, .1, -f[2] * .4] }); }
  }
  CART.stuckT = gas && Math.abs(CART.v) < .5 ? CART.stuckT + dt : Math.max(0, CART.stuckT - dt);
  CART.y = (H.height(CART.x, CART.z) * 2 + H.height(CART.x + Math.sin(CART.yaw) * .8, CART.z + Math.cos(CART.yaw) * .8) + H.height(CART.x - Math.sin(CART.yaw) * .8, CART.z - Math.cos(CART.yaw) * .8)) / 4;
  CART.bump = Math.max(0, CART.bump - dt);
  // progress: distance driven and top speed
  if (P === profP() && PROG.p) { const st = PROG.p.st; st.driven = (st.driven || 0) + sp * dt; const mph = sp * 2.237; if (mph > (st.topMph || 0)) st.topMph = Math.round(mph * 10) / 10; if (mph >= 40) progAch('speedy'); if (st.driven >= 25000) progAch('roadtrip'); }
  cartCam(dt); cartSoundTick(gas, dt); cartHud();
  CART.sendT -= dt; if (CART.sendT <= 0) { CART.sendT = .12; cartNet(false); }
}
function cartOnPath(H, x, z) {
  const p = H.cartPath; if (!p) return false;
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1); if (hyp(x - a[0] - dx * t, z - a[1] - dz * t) < 1.5) return true; }
  return false;
}
// ---- cameras: cockpit, chase, hood ----
const CART_VIEWS = ['Cockpit', 'Chase', 'Hood'];
function cartCam(dt) {
  const B = cartBasis(CART.x, CART.z, CART.yaw, CART.y), su = CART.sus, BB = tiltB(B, su.p, su.r, su.l), shake = CART.bump * .3 * Math.sin(CART.t * 60);
  if (CART.view === 1) {
    const back = CART.v < -.5 ? -1 : 1, want = add(LP(B, 0, 2.7, -6.2 * back), [0, Math.max(0, S.H.height(B.o[0] - B.f[0] * 6, B.o[2] - B.f[2] * 6) - B.o[1]) * .5, 0]);
    CART.chase = CART.chase ? add(CART.chase, scl(sub(want, CART.chase), 1 - Math.exp(-dt * 6))) : want;
    CS.eye = CART.chase; CS.look = LP(B, 0, 1.2, 4 * back);
  } else if (CART.view === 2) { CS.eye = LP(BB, 0, 1.2, 1.25); CS.look = add(CS.eye, add(scl(BB.f, 12), scl(BB.u, -1.2))); }
  else { const eye = LP(BB, .3, 1.6 + shake * .1, -.3); CS.eye = eye; CS.look = add(eye, add(scl(BB.f, 12), add(scl(BB.u, -1.7), scl(BB.s, CART.steer * 1.2 + shake)))); }
}
// ---- draw every cart, lights, glass, the ball beacon ----
function cartDraw(out) {
  if (!cartCourse() || !S.H) return;
  const head = lightsAuto();
  for (const p of S.players) {
    if (!p.cart || (CART.on && p === CART.P)) continue;
    const c = p.cart; if (c.dx == null) { c.dx = c.x; c.dz = c.z; c.dy = c.yaw; c.spin = 0; }
    const ox = c.dx, oz = c.dz;
    c.dx += (c.x - c.dx) * .25; c.dz += (c.z - c.dz) * .25; let dy = c.yaw - c.dy; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.dy += dy * .25;
    const mv = hyp(c.dx - ox, c.dz - oz); c.spin = (c.spin || 0) + mv / .27 * Math.sign(Math.sin(c.dy) * (c.dx - ox) + Math.cos(c.dy) * (c.dz - oz) || 1);
    if (hyp(c.dx - CS.eye[0], c.dz - CS.eye[2]) > 220) continue;
    const seated = !p.done && hyp(c.x - p.ball[0], c.z - p.ball[2]) > cartRange(p) + 1 && p.strokes > 0;
    const opt = cartOptFor(p); if (seated) opt.driver = lookCol(p.look || defLook(S.players.indexOf(p)));
    const B = cartBasis(c.dx, c.dz, c.dy); placeCart(out, B, opt, { spin: c.spin }); cartGlass(B);
    if (mv > .01) cartLights(B, head, false, false);
  }
  if (CART.on) {
    const P = CART.P, lc = lookCol(P.look || defLook(S.players.indexOf(P))), opt = cartOptFor(P), su = CART.sus;
    Object.assign(opt, { fp: CART.view === 0, skin: lc.skin, arms: lc.long ? lc.shirt : lc.skin, driver: lc });
    const B = cartBasis(CART.x, CART.z, CART.yaw, CART.y), BB = placeCart(out, B, opt, { pitch: su.p, roll: su.r, lift: su.l, spin: CART.spin, steer: CART.steer });
    cartGlass(BB); cartLights(BB, head || CART.lights, CART.brk, CART.rev, CART.view === 0);
    const b = P.ball, d = hyp(b[0] - CS.eye[0], b[2] - CS.eye[2]), col = hexRGB(P.color), pts = [];
    for (let i = 0; i <= 12; i++) pts.push(b[0], b[1] + i * 3.2, b[2]);
    ribbon(RB.add, pts, () => Math.max(.25, d * .012), (i, n) => [col[0] * .6 + .4, col[1] * .6 + .4, col[2] * .6 + .4, .75 * (1 - i / n)]);
  }
}
// ---- HUD: arrow, distance, speed, boost, GPS screen ----
function cartHud() {
  if (!CART.on) return; const P = CART.P, d = hyp(CART.x - P.ball[0], CART.z - P.ball[2]), R = cartRange(P);
  let rel = Math.atan2(P.ball[0] - CART.x, P.ball[2] - CART.z) - CART.yaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  $('drvArrow').style.transform = `rotate(${(-rel).toFixed(3)}rad)`;
  $('drvDist').textContent = d <= R ? 'You’re at your ball' : yds(Math.max(0, d - R * .5)) + ' yds to your ball';
  $('drvSpd').textContent = Math.round(Math.abs(CART.v) * 2.237);
  $('drvBoost').style.width = Math.round(CART.boost * 100) + '%'; $('drvBoostBox').classList.toggle('on', !!((CART.keys.shift || CART.btn.boost) && CART.boost > .02));
  const can = d <= R && Math.abs(CART.v) < 4, near = d <= R;
  const out = $('cOut'); out.classList.toggle('hide', !near); out.classList.toggle('ready', can); out.textContent = can ? 'GET OUT (E)' : 'SLOW DOWN';
  $('cReset').classList.toggle('hide', !(CART.t > 20 || CART.stuckT > 2));
  if (CART.side && curP() && $('drvWho').dataset.n !== curP().name) { $('drvWho').dataset.n = curP().name; $('drvWho').textContent = curP().name + ' is playing — drive to your ball now'; }
  $('cView').textContent = '🎥 ' + CART_VIEWS[CART.view];
  const pr = project([P.ball[0], P.ball[1] + 2.2, P.ball[2]]), bl = $('drvBall');
  if (pr && pr[0] > -40 && pr[0] < cv.clientWidth + 40) { bl.style.display = ''; bl.style.left = pr[0] + 'px'; bl.style.top = pr[1] + 'px'; bl.style.background = P.color; } else bl.style.display = 'none';
  CART.gpsT -= 1; if (CART.gpsT <= 0) { CART.gpsT = 4; gpsDraw(); }
}
// the cart's GPS screen: the hole from above with your cart, your ball and the pin
function gpsBase(H) {
  if (CART.gpsIdx === H.idx && CART.gpsCv) return CART.gpsCv;
  const W = 170, Hh = 230, xs = H.play.map(p => p[0]).concat([H.pin.x, H.tee.x]), zs = H.play.map(p => p[1]).concat([H.pin.z, -10]);
  const x0 = Math.min(...xs) - 40, x1 = Math.max(...xs) + 40, z0 = Math.min(...zs) - 25, z1 = Math.max(...zs) + 25, k = Math.min(W / (x1 - x0), Hh / (z1 - z0));
  const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = Hh; const g = cv2.getContext('2d');
  const X = x => W / 2 - (x - (x0 + x1) / 2) * k, Z = z => Hh / 2 - (z - (z0 + z1) / 2) * k;
  g.fillStyle = '#2f5a2a'; g.fillRect(0, 0, W, Hh);
  g.lineCap = 'round'; g.strokeStyle = '#4f8c3c';
  for (const s of H.segs) { g.lineWidth = s[4] * k; g.beginPath(); g.moveTo(X(s[0]), Z(s[1])); g.lineTo(X(s[2]), Z(s[3])); g.stroke(); }
  for (const p of H.def.ponds) { g.fillStyle = '#2f7fb8'; g.beginPath(); g.ellipse(X(p[0]), Z(p[1]), p[2] * k, p[3] * k, -(p[4] || 0), 0, 6.29); g.fill(); }
  if (H.def.creeks) for (const c of H.def.creeks) { g.strokeStyle = '#2f7fb8'; g.lineWidth = Math.max(1.5, c.w * k); g.beginPath(); c.pts.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.stroke(); }
  for (const b of H.def.bunkers) { g.fillStyle = '#e8dcae'; g.beginPath(); g.arc(X(b[0]), Z(b[1]), Math.max(1.5, b[2] * k), 0, 6.29); g.fill(); }
  const gr = H.green; g.fillStyle = '#7fd35c'; g.beginPath(); g.ellipse(X(gr.x), Z(gr.z), gr.rx * k + 1, gr.rz * k + 1, -gr.rot, 0, 6.29); g.fill();
  if (H.cartPath) { g.strokeStyle = 'rgba(220,215,200,.75)'; g.lineWidth = 1.5; g.beginPath(); H.cartPath.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.stroke(); }
  g.fillStyle = 'rgba(20,60,25,.8)'; for (const t of H.trees) { const tx = X(t.x), tz = Z(t.z); if (tx < 0 || tx > W || tz < 0 || tz > Hh) continue; g.beginPath(); g.arc(tx, tz, Math.max(1, t.r * k * .8), 0, 6.29); g.fill(); }
  CART.gpsCv = cv2; CART.gpsIdx = H.idx; CART.gpsX = X; CART.gpsZ = Z; return cv2;
}
function gpsDraw() {
  const el = $('gps'); if (!el || !S.H) return; const g = el.getContext('2d'), base = gpsBase(S.H), X = CART.gpsX, Z = CART.gpsZ, P = CART.P, H = S.H;
  g.drawImage(base, 0, 0);
  g.fillStyle = '#fff'; g.fillRect(X(H.pin.x) - .5, Z(H.pin.z) - 9, 1.5, 9); g.fillStyle = '#ff4b3a'; g.beginPath(); g.moveTo(X(H.pin.x) + 1, Z(H.pin.z) - 9); g.lineTo(X(H.pin.x) + 7, Z(H.pin.z) - 7); g.lineTo(X(H.pin.x) + 1, Z(H.pin.z) - 5); g.fill();
  for (const p of S.players) { if (p.done) continue; g.fillStyle = p.color; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(p.ball[0]), Z(p.ball[2]), p === P ? 4.5 : 3, 0, 6.29); g.fill(); g.stroke(); }
  for (const p of S.players) if (p !== P && p.cart && !p.done) { g.fillStyle = p.color; g.strokeStyle = '#000'; g.lineWidth = 1; g.fillRect(X(p.cart.x) - 3, Z(p.cart.z) - 3, 6, 6); g.strokeRect(X(p.cart.x) - 3, Z(p.cart.z) - 3, 6, 6); }
  const cx = X(CART.x), cz = Z(CART.z), a = CART.yaw;
  g.save(); g.translate(cx, cz); g.rotate(-a); g.fillStyle = '#ffd84a'; g.strokeStyle = '#2a1c00'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
  const db = hyp(CART.x - P.ball[0], CART.z - P.ball[2]), dp = hyp(P.ball[0] - H.pin.x, P.ball[2] - H.pin.z);
  $('gpsTxt').textContent = 'Ball ' + yds(db) + 'y · Ball to pin ' + yds(dp) + 'y';
}
// ---- sounds: electric motor, tyres, horn, reverse beeper ----
function cartSound(on) {
  const c = ac();
  if (on && c && !CART.snd) {
    const m = c.createGain(); m.gain.value = 0; m.connect(c.destination);
    const o1 = c.createOscillator(), o2 = c.createOscillator(), og = c.createGain(); o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = 80; o2.frequency.value = 160; og.gain.value = .5;
    o1.connect(og); o2.connect(og); og.connect(m);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), dd = nb.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
    const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; const nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 800; const ng = c.createGain(); ng.gain.value = 0;
    ns.connect(nf); nf.connect(ng); ng.connect(c.destination);
    o1.start(); o2.start(); ns.start(); CART.snd = { c, m, o1, o2, nf, ng, ns };
  } else if (!on && CART.snd) { const s = CART.snd; CART.snd = null; try { s.m.gain.setTargetAtTime(0, s.c.currentTime, .05); s.ng.gain.setTargetAtTime(0, s.c.currentTime, .05); setTimeout(() => { try { s.o1.stop(); s.o2.stop(); s.ns.stop(); } catch (e) { } }, 300); } catch (e) { } }
}
function cartSoundTick(gas, dt) {
  const s = CART.snd; if (!s) return; const t = s.c.currentTime, sp = Math.abs(CART.v), on = AU.on ? 1 : 0, surf = S.H.surface(CART.x, CART.z);
  s.o1.frequency.setTargetAtTime(70 + sp * 26, t, .06); s.o2.frequency.setTargetAtTime(140 + sp * 52, t, .06);
  s.m.gain.setTargetAtTime(on * (.012 + gas * .03 + sp * .0018), t, .08);
  s.nf.frequency.setTargetAtTime(cartOnPath(S.H, CART.x, CART.z) ? 2200 : surf === S_SAND ? 450 : surf === S_ROUGH ? 1100 : 900, t, .1);
  s.ng.gain.setTargetAtTime(on * Math.min(.06, sp * .004) * (CART.hb ? 2.2 : 1), t, .08);
  CART.beepT -= dt; if (CART.rev && CART.beepT <= 0) { CART.beepT = .7; SFX.run((c, t2) => tone(c, t2, .14, 'square', 1050, 1050, .05)); }
  CART.squealT = (CART.squealT || 0) - dt; if (((CART.brk && sp > 9) || CART.hb) && CART.squealT <= 0) { CART.squealT = .5; SFX.run((c, t2) => tone(c, t2, .25, 'sawtooth', 1900, 1500, .025)); }
}
function hornPlay(kind, vol) {
  const v = vol || 1;
  SFX.run((c, t) => {
    if (kind === 'honk') for (const d of [0, .24]) { tone(c, t + d, .17, 'square', 350, 350, .1 * v); tone(c, t + d, .17, 'square', 440, 440, .08 * v); }
    else if (kind === 'duck') for (const d of [0, .2, .4]) tone(c, t + d, .13, 'sawtooth', 720, 360, .1 * v);
    else if (kind === 'train') for (const f of [311, 370, 466]) tone(c, t, .9, 'sawtooth', f, f * .99, .05 * v);
    else { tone(c, t, .32, 'square', 440, 440, .1 * v); tone(c, t, .32, 'square', 554, 554, .08 * v); }
  });
}
function cartHorn() { if (!CART.on || CART.hornT > performance.now()) return; CART.hornT = performance.now() + 450; const h = cartLookOf(CART.P).horn; hornPlay(h); if (NET.mode !== 'off') netSend({ t: 'horn', pi: S.players.indexOf(CART.P), h }); }
function cartHornRemote(m) { const p = S.players[m.pi]; if (!p || isMine(p)) return; CART.hornIn = (CART.hornIn || 0) + 1; hornPlay(optOf('horn', m.h)[0], .6); }
// ---- online: share where carts are ----
function cartNet(final) {
  if (NET.mode === 'off' || !CART.P) return; const pi = S.players.indexOf(CART.P);
  netSend({ t: 'cart', pi, x: +CART.x.toFixed(2), z: +CART.z.toFixed(2), yaw: +CART.yaw.toFixed(3), f: final ? 1 : 0 });
}
function cartRemote(m) {
  const p = S.players[m.pi]; if (!p || isMine(p) || !cartCourse()) return;
  if (typeof m.x !== 'number' || typeof m.z !== 'number') return;
  const c = p.cart || (p.cart = { x: m.x, z: m.z, yaw: 0 }), now = performance.now(), dtm = c.rt ? (now - c.rt) / 1000 : 9;
  if (dtm > .03 && dtm < 1) { c.evx = clamp((m.x - c.x) / dtm, -25, 25); c.evz = clamp((m.z - c.z) / dtm, -25, 25); } else { c.evx = c.evz = 0; }
  c.rt = now; c.x = m.x; c.z = m.z; c.yaw = +m.yaw || 0;
}
// ---- carts driving together + bumper-car collisions ----
// who moves this golfer's cart on this device: yours, the host's CPUs, or everyone's when playing on one device
function cartMine(p) { return NET.mode === 'off' || (p.type === 0 ? isMine(p) : NET.mode === 'host'); }
function cartVel(p) {
  const c = p.cart; if (CART.on && CART.P === p) return [Math.sin(CART.yaw) * CART.v + CART.sx, Math.cos(CART.yaw) * CART.v + CART.sz];
  if (cartMine(p)) return [Math.sin(c.yaw) * (c.v || 0) + (c.sx || 0), Math.cos(c.yaw) * (c.v || 0) + (c.sz || 0)];
  return [c.evx || 0, c.evz || 0];
}
// a cart is two overlapping circles (front and back); returns the deepest overlap with the push direction (from b to a)
const C_R = .74, C_OFF = .6;
function cartHit(ax, az, ay, bx, bz, by) {
  if (Math.abs(ax - bx) > 3.4 || Math.abs(az - bz) > 3.4) return null;
  let best = null;
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const px = ax + Math.sin(ay) * C_OFF * sa, pz = az + Math.cos(ay) * C_OFF * sa, qx = bx + Math.sin(by) * C_OFF * sb, qz = bz + Math.cos(by) * C_OFF * sb;
    const dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz), o = 2 * C_R - d;
    if (o > 0 && (!best || o > best.o)) { const l = d || 1; best = { o, nx: d ? dx / l : Math.sin(ay), nz: d ? dz / l : Math.cos(ay), cx: (px + qx) / 2, cz: (pz + qz) / 2 }; }
  }
  return best;
}
function cartBumpFx(x, z, s) {
  const H = S.H, y = H.height(x, z) + .6, dc = hyp(x - CS.eye[0], z - CS.eye[2]), vol = clamp(s / 10, .15, 1) * clamp(1.4 - dc / 80, 0, 1);
  if (vol > .02) SFX.run((c, t) => { tone(c, t, .12, 'square', 120, 60, .18 * vol); tone(c, t, .09, 'triangle', 900 + Math.random() * 300, 300, .07 * vol); });
  burst([x, y, z], Math.round(4 + s), { col: [1, .85, .4], spd: 2 + s * .25, up: 2, life: .45, size: .05, drag: 1.2 });
  burst([x, y - .4, z], 4, { col: [.6, .62, .5], spd: 1, up: 1, life: .7, size: .1, drag: 1.5 });
}
const BUMP_E = .45;
// the cart you're driving against every other cart
function cartCollide() {
  const me = CART.P;
  for (const p of S.players) {
    if (p === me || !p.cart) continue; const c = p.cart;
    const hit = cartHit(CART.x, CART.z, CART.yaw, c.x, c.z, c.yaw); if (!hit) continue;
      const mine = cartMine(p), share = mine ? .5 : 1;
    // push apart (only move the other cart if this device controls it)
    const mx = CART.x + hit.nx * hit.o * share, mz = CART.z + hit.nz * hit.o * share;
    if (!cartBlock(S.H, mx, mz)) { CART.x = mx; CART.z = mz; }
    if (mine) { const ox = c.x - hit.nx * hit.o * .5, oz = c.z - hit.nz * hit.o * .5; if (!cartBlock(S.H, ox, oz)) { c.x = ox; c.z = oz; } }
    const V = cartVel(me), W = cartVel(p), vn = (V[0] - W[0]) * hit.nx + (V[1] - W[1]) * hit.nz;
    if (vn >= 0) continue;
    const j = -(1 + BUMP_E) * vn / 2, dvx = hit.nx * j, dvz = hit.nz * j, f = [Math.sin(CART.yaw), Math.cos(CART.yaw)], fwd = dvx * f[0] + dvz * f[1];
    CART.v += fwd * .85; CART.sx += dvx - f[0] * fwd; CART.sz += dvz - f[1] * fwd;
    const rx = hit.cx - CART.x, rz = hit.cz - CART.z; CART.yv += clamp((rz * dvx - rx * dvz) * .55, -3, 3);
    if (mine) cartPush(p, -dvx, -dvz, (rz * dvx - rx * dvz) * -.5);
    else if (NET.mode !== 'off') netSend({ t: 'bump', pi: S.players.indexOf(p), by: S.players.indexOf(me), vx: +(-dvx).toFixed(2), vz: +(-dvz).toFixed(2) });
    const s = -vn;
    if (s > 1.2) {
      cartBumpFx(hit.cx, hit.cz, s); CART.bump = Math.min(.45, .08 + s * .04); CART.sus.vr += (Math.random() - .5) * s * .4; CART.sus.vp += s * .15; buzz(Math.min(60, 10 + s * 5));
      if (s > 5) cartMsg(['BUMP!', 'Bumper carts!', 'Watch it, ' + p.name + '!', 'Crunch!'][Math.floor(Math.random() * 4)]);
      if (me === profP() && s * 2.237 >= 15) progAch('bumper');
    }
  }
}
// give a cart this device controls a shove
function cartPush(p, vx, vz, spin) {
  const c = p.cart; if (!c) return;
  if (CART.on && CART.P === p) { CART.sx += vx; CART.sz += vz; CART.yv += clamp(spin || (Math.random() - .5) * Math.hypot(vx, vz) * .6, -3, 3); const s = Math.hypot(vx, vz) * 2; if (s > 1.2) { CART.bump = Math.min(.45, .1 + s * .04); cartBumpFx(CART.x, CART.z, s); buzz(40); } return; }
  c.sx = (c.sx || 0) + vx; c.sz = (c.sz || 0) + vz; c.yv = (c.yv || 0) + clamp(spin || 0, -3, 3); c.moving = true;
}
function cartBumpIn(m) {
  const p = S.players[m.pi]; if (!p || !p.cart || !cartMine(p) || !cartCourse()) return;
  const vx = clamp(+m.vx || 0, -15, 15), vz = clamp(+m.vz || 0, -15, 15); if (!isFinite(vx) || !isFinite(vz)) return;
  cartPush(p, vx, vz);
  const by = S.players[m.by]; if (CART.on && CART.P === p && by && Math.hypot(vx, vz) > 2) cartMsg(by.name + ' bumped you!');
}
// carts that drive themselves (CPU golfers, and the other golfers when several of you share one device)
function cartAutoOK(p) {
  if (!p.cart || p.done || p.strokes <= 0 || p === curP() || (CART.on && CART.P === p) || (S.shot && S.shot.P === p)) return false;
  if (NET.mode === 'off') { if (p.type === 0 && S.players.filter(q => q.type === 0).length < 2) return false; }
  else if (!(NET.mode === 'host' && p.type !== 0)) return false;
  if (S.players.some(q => !q.done && q.strokes === 0)) return false; // everyone tees off first
  return hyp(p.cart.x - p.ball[0], p.cart.z - p.ball[2]) > cartRange(p) * .6 || p.cart.tgt;
}
function cartParkSpot(p) {
  const H = S.H, b = p.ball, d = [H.pin.x - b[0], H.pin.z - b[2]], l = Math.hypot(d[0], d[1]) || 1, side = S.players.indexOf(p) % 2 ? -1 : 1;
  return cartSpot(H, b[0] - d[1] / l * 6 * side - d[0] / l * 3, b[2] + d[0] / l * 6 * side - d[1] / l * 3);
}
function cartAuto(p, dt) {
  const H = S.H, c = p.cart, key = p.ball[0].toFixed(1) + ',' + p.ball[2].toFixed(1);
  if (c.tgtK !== key) { c.tgt = cartParkSpot(p); c.tgtK = key; c.autoT = 0; c.stuck = 0; c.arr = false; }
  if (c.arr) return;
  c.autoT += dt;
  const dx = c.tgt[0] - c.x, dz = c.tgt[1] - c.z, d = Math.hypot(dx, dz);
  if (d < 1.4 || c.autoT > 28 || c.stuck > 2.5) {
    if (d >= 1.4) { c.x = c.tgt[0]; c.z = c.tgt[1]; c.dx = c.x; c.dz = c.z; }
    c.v = 0; c.arr = true; c.yaw = Math.atan2(H.pin.x - p.ball[0], H.pin.z - p.ball[2]); c.moving = true; return;
  }
  // steer toward the spot, looking ahead for trees, water and the green
  const want = Math.atan2(dx, dz); let pick = null;
  for (const o of [0, .4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6]) { const a = want + o, ok = [3, 6].every(r => !cartBlock(H, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r)); if (ok) { pick = a; break; } }
  if (pick == null) pick = want;
  const turn = angN(pick - c.yaw), rate = 1.7 * clamp(Math.abs(c.v || 0) / 4, .3, 1);
  c.yaw += clamp(turn, -rate * dt, rate * dt);
  const tv = Math.min(cartOnPath(H, c.x, c.z) ? 12 : 9.5, 1.2 + d * .7) * (Math.abs(turn) > .7 ? .45 : 1);
  c.v = (c.v || 0) + clamp(tv - (c.v || 0), -9 * dt, 4.5 * dt);
  const nx = c.x + Math.sin(c.yaw) * c.v * dt, nz = c.z + Math.cos(c.yaw) * c.v * dt;
  if (!cartBlock(H, nx, nz)) { c.x = nx; c.z = nz; c.stuck = Math.max(0, c.stuck - dt); } else { c.v *= .3; c.stuck += dt; }
  if (c.v < .4) c.stuck += dt * .5;
  c.moving = true;
}
// every frame: self-driving carts, carts sliding after a bump, cart-on-cart bumps between them, and starting your drive while others play
function cartBg(dt) {
  if (!cartCourse() || !S.H) return; const H = S.H;
  const live = ['aim', 'cpu', 'remote', 'flight', 'result', 'sent', 'drive', 'pass', 'wait'].includes(S.phase); if (!live) return;
  const mine = S.players.filter(p => p.cart && cartMine(p) && !(CART.on && CART.P === p));
  for (const p of mine) {
    const c = p.cart;
    if (cartAutoOK(p)) cartAuto(p, dt); else if (c.v) { c.v *= Math.exp(-4 * dt); if (Math.abs(c.v) < .05) c.v = 0; }
    if (c.sx || c.sz || c.yv) {
      const nx = c.x + (c.sx || 0) * dt, nz = c.z + (c.sz || 0) * dt;
      if (!cartBlock(H, nx, nz)) { c.x = nx; c.z = nz; } else { c.sx = -(c.sx || 0) * .3; c.sz = -(c.sz || 0) * .3; }
      c.yaw += (c.yv || 0) * dt; const k = Math.exp(-3 * dt); c.sx *= k; c.sz *= k; c.yv = (c.yv || 0) * k;
      if (Math.hypot(c.sx, c.sz) < .05 && Math.abs(c.yv) < .02) { c.sx = c.sz = c.yv = 0; }
      c.moving = true;
    }
  }
  // self-moving carts bumping each other
  for (let i = 0; i < mine.length; i++) for (let k = i + 1; k < mine.length; k++) {
    const a = mine[i], b = mine[k], A = a.cart, B = b.cart, hit = cartHit(A.x, A.z, A.yaw, B.x, B.z, B.yaw); if (!hit) continue;
    const ax = A.x + hit.nx * hit.o * .5, az = A.z + hit.nz * hit.o * .5, bx = B.x - hit.nx * hit.o * .5, bz = B.z - hit.nz * hit.o * .5;
    if (!cartBlock(H, ax, az)) { A.x = ax; A.z = az; } if (!cartBlock(H, bx, bz)) { B.x = bx; B.z = bz; }
    const V = cartVel(a), W = cartVel(b), vn = (V[0] - W[0]) * hit.nx + (V[1] - W[1]) * hit.nz;
    if (vn < 0) { const j = -(1 + BUMP_E) * vn / 2; cartPush(a, hit.nx * j, hit.nz * j); cartPush(b, -hit.nx * j, -hit.nz * j); if (-vn > 1.5) cartBumpFx(hit.cx, hit.cz, -vn); }
    A.moving = B.moving = true;
  }
  // remote carts: forget their speed if we stop hearing about them
  for (const p of S.players) if (p.cart && !cartMine(p) && p.cart.rt && performance.now() - p.cart.rt > 400) p.cart.evx = p.cart.evz = 0;
  // online: tell everyone where the carts you control are
  if (NET.mode !== 'off') for (const p of mine) {
    const c = p.cart; c.sendT = (c.sendT || 0) - dt;
    if (c.moving && c.sendT <= 0) { c.sendT = .15; c.moving = false; netSend({ t: 'cart', pi: S.players.indexOf(p), x: +c.x.toFixed(2), z: +c.z.toFixed(2), yaw: +c.yaw.toFixed(3), f: 0 }); }
  }
  // online: when it's someone else's turn and you're not at your ball, start driving right away
  if (NET.mode !== 'off' && !CART.on && ['remote', 'cpu', 'flight', 'result'].includes(S.phase) && curP() && !isMine(curP()) && $('card').classList.contains('hide')) {
    if (!S.players.some(q => !q.done && q.strokes === 0)) {
      const me = S.players.find(p => isMine(p) && cartNeed(p) && !(S.shot && S.shot.P === p));
      if (me) cartBegin(me, true);
    }
  }
}
// ---- controls ----
(() => {
  const keyName = e => e.key.toLowerCase();
  addEventListener('keydown', e => {
    if (!CART.on || (e.target && e.target.tagName === 'INPUT')) return;
    const k = keyName(e); CART.keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === 'e' || k === 'enter') { const P = CART.P, d = hyp(CART.x - P.ball[0], CART.z - P.ball[2]); if (d <= cartRange(P) && Math.abs(CART.v) < 4) { e.stopImmediatePropagation(); e.preventDefault(); cartEnd(); } else if (d <= cartRange(P)) cartMsg('Slow down to get out'); else cartMsg('Get closer to your ball first'); }
    if (k === 'r') cartReset();
    if (k === 'c') { CART.view = (CART.view + 1) % 3; CART.chase = null; SFX.click(); }
    if (k === 'h') cartHorn();
    if (k === 'l') { CART.lights = !CART.lights; SFX.click(); }
  });
  addEventListener('keyup', e => { if (S.heldOut) S.heldOut.delete(keyName(e)); CART.keys[keyName(e)] = false; if (e.key === 'Shift') CART.keys.shift = false; });
  addEventListener('blur', () => { CART.keys = {}; CART.btn = {}; });
  for (const [id, k] of [['cL', 'left'], ['cR', 'right'], ['cGas', 'gas'], ['cBrake', 'brake'], ['cBoost', 'boost'], ['cDrift', 'drift']]) {
    const el = $(id); if (!el) continue;
    const on = e => { e.preventDefault(); CART.btn[k] = true; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (er) { } };
    const off = () => { CART.btn[k] = false; el.classList.remove('on'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  }
  $('cOut').onclick = () => { if (CART.on && $('cOut').classList.contains('ready')) cartEnd(); };
  $('cReset').onclick = () => { if (CART.on) cartReset(); };
  $('cView').onclick = () => { if (CART.on) { CART.view = (CART.view + 1) % 3; CART.chase = null; SFX.click(); } };
  $('cHorn').onclick = () => cartHorn();
})();
window.__golf.CART = CART; window.__golf.cartEnd = cartEnd; window.__golf.cartBegin = cartBegin; window.__golf.cartHit = cartHit;
