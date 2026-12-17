// ===== fx.js : 3D particles, ripples, fireworks, birds, weather, tracer colors =====
const TRACERS = {
  classic: { n: 'Classic flame', lvl: 1, glow: () => [1, .28, .18], core: () => [1, .85, .7] },
  ice: { n: 'Ice', lvl: 4, glow: () => [.2, .6, 1], core: () => [.82, .95, 1] },
  lime: { n: 'Lime', lvl: 7, glow: () => [.35, 1, .2], core: () => [.9, 1, .75] },
  violet: { n: 'Violet', lvl: 10, glow: () => [.7, .3, 1], core: () => [.95, .82, 1] },
  gold: { n: 'Gold', lvl: 14, glow: () => [1, .72, .1], core: () => [1, .95, .6] },
  rainbow: { n: 'Rainbow', lvl: 18, glow: (u, t) => hsl(u * 1.4 - t * .25, .95, .55), core: (u, t) => hsl(u * 1.4 - t * .25, 1, .85) },
};
function hsl(h, s, l) { h = ((h % 1) + 1) % 1; const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }

const FX3 = { p: [], rings: [], birds: [], birdT: 8, amb: [], fw: [] };
// spawn n particles at pos. o: {col:[r,g,b] or fn, spd, up, life, size, grav, drag, add}
function burst(pos, n, o) {
  if (FX3.p.length > 900) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, sp = o.spd * (.35 + Math.random() * .65), el = (o.cone != null ? o.cone : .6) + Math.random() * (1 - (o.cone != null ? o.cone : .6));
    const dir = o.dir || [0, 1, 0];
    let v = [Math.cos(a) * sp * (1 - el * .6), o.up * (.5 + Math.random() * .7) * el + sp * .2, Math.sin(a) * sp * (1 - el * .6)];
    if (o.dir) v = [v[0] + dir[0] * sp, v[1] + dir[1] * sp, v[2] + dir[2] * sp];
    const col = typeof o.col === 'function' ? o.col(i) : o.col;
    FX3.p.push({ x: pos[0], y: pos[1], z: pos[2], vx: v[0], vy: v[1], vz: v[2], life: o.life * (.6 + Math.random() * .6), max: 0, col, size: o.size * (.6 + Math.random() * .8), grav: o.grav == null ? 9.8 : o.grav, drag: o.drag || .6, add: !!o.add, flut: o.flut || 0, ph: Math.random() * 6 });
    FX3.p[FX3.p.length - 1].max = FX3.p[FX3.p.length - 1].life;
  }
}
function ripple(x, z, n) { for (let i = 0; i < (n || 3); i++) FX3.rings.push({ x, z, t: -i * .25, max: 2.2 + i * .4 }); }
function fireworks(pin, count) {
  for (let i = 0; i < count; i++) FX3.fw.push({ t: -i * .45 - Math.random() * .2, x: pin.x + (Math.random() - .5) * 30, z: pin.z + (Math.random() - .5) * 30, y0: pin.y, h: 22 + Math.random() * 16, col: hsl(Math.random(), .95, .6), done: false });
}
// shot impact: what the club throws up depends on the lie
function fxImpact(sh) {
  const p = sh.ball0, lie = sh.lie0, fw = [Math.sin(sh.yaw), 0, Math.cos(sh.yaw)];
  if (sh.putt) return;
  if (lie === S_SAND) { burst([p[0], p[1] + .05, p[2]], 70, { col: i => i % 3 ? [.92, .84, .62] : [.8, .7, .5], spd: 4.5, up: 5, life: 1.3, size: .07, grav: 9.8, drag: 1.2, dir: [fw[0] * .5, .2, fw[2] * .5] }); return; }
  if (lie === S_ROUGH) { burst([p[0], p[1] + .05, p[2]], 26, { col: i => i % 2 ? [.25, .5, .16] : [.35, .6, .2], spd: 3.5, up: 3.5, life: 1, size: .05, drag: 1.5, flut: 1, dir: [fw[0] * .6, .1, fw[2] * .6] }); return; }
  if (lie === S_FAIR && sh.club >= 3) burst([p[0] + fw[0] * .15, p[1] + .03, p[2] + fw[2] * .15], 22, { col: i => i % 3 ? [.32, .55, .2] : [.36, .26, .16], spd: 4, up: 3, life: 1.1, size: .06, drag: 1, dir: [fw[0] * .8, .1, fw[2] * .8] });
  else if (lie === S_TEE) burst([p[0], p[1] + .05, p[2]], 8, { col: [.95, .95, .9], spd: 2.5, up: 2, life: .5, size: .03 });
}
function fxEvent(e, b) {
  const H = S.H; if (!H || !b) return;
  if (e.k === 'splash') { const x = e.x != null ? e.x : b[0], z = e.z != null ? e.z : b[2]; burst([x, WATER + .05, z], 60, { col: i => i % 2 ? [.85, .93, 1] : [.6, .78, .92], spd: 2, up: 7, life: 1.2, size: .09, drag: .8, cone: .8 }); ripple(x, z, 4); }
  else if ((e.k === 'land' || e.k === 'bounce' || e.k === 'plug') && H.surface(b[0], b[2]) === S_SAND) burst([b[0], H.height(b[0], b[2]) + .05, b[2]], e.k === 'land' ? 34 : 14, { col: [.92, .84, .62], spd: 2.2, up: 2.6, life: .9, size: .06, drag: 1.4 });
  else if (e.k === 'land' && H.surface(b[0], b[2]) !== S_WATER) burst([b[0], H.height(b[0], b[2]) + .04, b[2]], 8, { col: H.surface(b[0], b[2]) === S_ROUGH ? [.3, .5, .2] : [.45, .62, .32], spd: 1.4, up: 1.6, life: .6, size: .04, drag: 1.4 });
  else if (e.k === 'tree' && e.s === 0) { const st = H.style; burst([b[0], b[1], b[2]], 18, { col: i => st.autumn ? [[.9, .4, .1], [.8, .2, .1], [.95, .7, .2]][i % 3] : st.snow && i % 2 ? [.95, .96, 1] : [.2, .42, .16], spd: 1.5, up: .5, life: 2.4, size: .09, grav: 1.6, drag: 2, flut: 1 }); }
  else if (e.k === 'cup') burst([H.pin.x, H.pin.y + .05, H.pin.z], 24, { col: i => hsl(i / 24, 1, .7), spd: 1.6, up: 3.5, life: .9, size: .03, add: true });
}
function fxUpdate(dt) {
  const H = S.H;
  for (const p of FX3.p) {
    p.life -= dt; const dr = Math.exp(-p.drag * dt);
    p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.grav * dt;
    if (p.flut) { p.ph += dt * 6; p.vx += Math.sin(p.ph) * dt * 2; p.vz += Math.cos(p.ph * 1.3) * dt * 2; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (H && p.grav > 0) { const g = Math.max(H.height(p.x, p.z), WATER); if (p.y < g + .02) { p.y = g + .02; p.vy = 0; p.vx *= .5; p.vz *= .5; } }
  }
  FX3.p = FX3.p.filter(p => p.life > 0);
  for (const r of FX3.rings) r.t += dt;
  FX3.rings = FX3.rings.filter(r => r.t < r.max);
  for (const f of FX3.fw) {
    f.t += dt;
    if (!f.done && f.t >= .9) { f.done = true; burst([f.x, f.y0 + f.h, f.z], 90, { col: i => i % 4 ? f.col : [1, 1, 1], spd: 9, up: 3, life: 1.6, size: .35, grav: 3.5, drag: 1.4, add: true, cone: 0 }); try { SFX.pop && SFX.pop(); } catch (e) { } }
  }
  FX3.fw = FX3.fw.filter(f => f.t < 3);
  if (!H) return;
  // bird flocks crossing the sky now and then
  FX3.birdT -= dt;
  if (FX3.birdT <= 0 && S.phase !== 'boot') {
    FX3.birdT = 18 + Math.random() * 25;
    const a = Math.random() * 6.283, c = [CS.look[0], 0, CS.look[2]], R = 160, from = [c[0] + Math.cos(a) * R, 0, c[2] + Math.sin(a) * R], dir = nrm([-Math.cos(a) + (Math.random() - .5) * .5, 0, -Math.sin(a) + (Math.random() - .5) * .5]);
    const y = Math.max(H.height(c[0], c[2]), 0) + 28 + Math.random() * 25, n = 4 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) { const k = i - n / 2, side = [-dir[2], 0, dir[0]]; FX3.birds.push({ x: from[0] - dir[0] * Math.abs(k) * 3 + side[0] * k * 3, y: y + Math.random() * 2, z: from[2] - dir[2] * Math.abs(k) * 3 + side[2] * k * 3, d: dir, ph: Math.random() * 6, life: 26 }); }
  }
  for (const b of FX3.birds) { b.life -= dt; b.ph += dt * 9; b.x += b.d[0] * dt * 11; b.z += b.d[2] * dt * 11; b.y += Math.sin(b.ph * .2) * dt * .6; }
  FX3.birds = FX3.birds.filter(b => b.life > 0);
  // weather around the camera: autumn leaves, alpine snow, redwood mist motes
  const st = H.style, kind = st.autumn ? 'leaf' : st.snow ? 'snow' : st.redwood ? 'mote' : null, want = kind === 'snow' ? 90 : kind ? 45 : 0;
  while (FX3.amb.length < want) {
    const e = CS.eye, r = 4 + Math.random() * 26, a = Math.random() * 6.283;
    FX3.amb.push({ x: e[0] + Math.cos(a) * r, y: e[1] + 2 + Math.random() * 14, z: e[2] + Math.sin(a) * r, ph: Math.random() * 6, k: kind, c: Math.random() });
  }
  if (FX3.amb.length > want) FX3.amb.length = want;
  for (const m of FX3.amb) {
    m.ph += dt; const w = H.wind;
    const fall = m.k === 'leaf' ? 1.1 : m.k === 'snow' ? .9 : .05;
    m.y -= fall * dt; m.x += (w[0] * .25 + Math.sin(m.ph * 1.7) * (m.k === 'mote' ? .2 : .6)) * dt; m.z += (w[2] * .25 + Math.cos(m.ph * 1.3) * (m.k === 'mote' ? .2 : .6)) * dt;
    if (m.k === 'mote') m.y += Math.sin(m.ph * .8) * .1 * dt;
    const e = CS.eye, dx = m.x - e[0], dz = m.z - e[2];
    if (m.y < Math.max(H.height(m.x, m.z), WATER) || dx * dx + dz * dz > 34 * 34 || m.y > e[1] + 24) { const r = 4 + Math.random() * 26, a = Math.random() * 6.283; m.x = e[0] + Math.cos(a) * r; m.z = e[2] + Math.sin(a) * r; m.y = e[1] + 6 + Math.random() * 10; }
  }
}
function quadAt(arr, x, y, z, s, c, a) {
  const r = CAM.r, u = CAM.u, rx = r[0] * s, ry = r[1] * s, rz = r[2] * s, ux = u[0] * s, uy = u[1] * s, uz = u[2] * s;
  arr.push(x - rx - ux, y - ry - uy, z - rz - uz, c[0], c[1], c[2], a, x + rx - ux, y + ry - uy, z + rz - uz, c[0], c[1], c[2], a, x + rx + ux, y + ry + uy, z + rz + uz, c[0], c[1], c[2], a,
    x - rx - ux, y - ry - uy, z - rz - uz, c[0], c[1], c[2], a, x + rx + ux, y + ry + uy, z + rz + uz, c[0], c[1], c[2], a, x - rx + ux, y - ry + uy, z - rz + uz, c[0], c[1], c[2], a);
}
function fxDraw() {
  for (const p of FX3.p) { const a = Math.min(1, p.life / p.max * 2.2); quadAt(p.add ? RB.add : RB.tri, p.x, p.y, p.z, p.size, p.col, p.add ? a : a * .95); }
  for (const r of FX3.rings) {
    if (r.t < 0) continue; const R = .3 + r.t * 1.6, pts = [];
    for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.283; pts.push(r.x + Math.cos(a) * R, WATER + .03, r.z + Math.sin(a) * R); }
    const al = .55 * (1 - r.t / r.max); ribbon(RB.tri, pts, () => .07, () => [.9, .96, 1, al]);
  }
  for (const f of FX3.fw) if (!f.done && f.t > 0) { const u = f.t / .9, y = f.y0 + f.h * (1 - (1 - u) * (1 - u)); quadAt(RB.add, f.x, y, f.z, .22, [1, .9, .6], 1); quadAt(RB.add, f.x, y - .8, f.z, .14, [1, .6, .3], .6); }
  for (const b of FX3.birds) {
    const d = b.d, s = [-d[2], 0, d[0]], flap = Math.sin(b.ph) * .55, c = [.08, .08, .1, .9], W = 1.1;
    const body = [b.x, b.y, b.z], tipL = [b.x + s[0] * W - d[0] * .3, b.y + flap, b.z + s[2] * W - d[2] * .3], tipR = [b.x - s[0] * W - d[0] * .3, b.y + flap, b.z - s[2] * W - d[2] * .3], nose = [b.x + d[0] * .4, b.y, b.z + d[2] * .4], tail = [b.x - d[0] * .4, b.y, b.z - d[2] * .4];
    RB.tri.push(...nose, ...c, ...tipL, ...c, ...tail, ...c, ...nose, ...c, ...tail, ...c, ...tipR, ...c);
  }
  for (const m of FX3.amb) {
    if (m.k === 'leaf') quadAt(RB.tri, m.x, m.y, m.z, .07 + .03 * Math.sin(m.ph * 4), [[.85, .35, .1], [.78, .2, .1], [.92, .66, .18]][Math.floor(m.c * 3)], .9);
    else if (m.k === 'snow') quadAt(RB.tri, m.x, m.y, m.z, .035, [1, 1, 1], .85);
    else quadAt(RB.add, m.x, m.y, m.z, .03, [1, .95, .8], .35 + .25 * Math.sin(m.ph * 2));
  }
}
function fxClear() { FX3.p.length = 0; FX3.rings.length = 0; FX3.fw.length = 0; FX3.amb.length = 0; }
