// ===== physics.js : ball flight, bounce, roll, cup =====
const G = 9.81, BR = 0.02135, KD = 0.5 * 1.225 * Math.PI * BR * BR / 0.04593, CUP_R = 0.054, RPM = Math.PI / 30;
const CLUBS = [
  { n: 'Driver', s: 'DR', v: 79.9, la: 13.5, sp: 2150 },
  { n: '3 Wood', s: '3W', v: 67.6, la: 12, sp: 3000 },
  { n: 'Hybrid', s: '4H', v: 60.8, la: 12.5, sp: 3800 },
  { n: '5 Iron', s: '5i', v: 53.8, la: 12.5, sp: 4500 },
  { n: '6 Iron', s: '6i', v: 51.1, la: 14, sp: 5100 },
  { n: '7 Iron', s: '7i', v: 48.7, la: 16, sp: 5700 },
  { n: '8 Iron', s: '8i', v: 46.4, la: 18, sp: 6300 },
  { n: '9 Iron', s: '9i', v: 44.0, la: 20.5, sp: 6900 },
  { n: 'Pitching Wedge', s: 'PW', v: 41.8, la: 24, sp: 7500 },
  { n: 'Gap Wedge', s: 'GW', v: 39.1, la: 27, sp: 7800 },
  { n: 'Sand Wedge', s: 'SW', v: 36.0, la: 31, sp: 8100 },
  { n: 'Lob Wedge', s: 'LW', v: 32.2, la: 36, sp: 8300 },
  { n: 'Putter', s: 'PT', putt: true },
];
const PUTTER = CLUBS.length - 1;
// club sets: ball speed (v), spin (sp), launch tweak (la), forgiveness on full swings (fg) and putts (pf)
const CSETS = {
  std: { n: 'Starter Set', d: 'The clubs you started with. Honest and plain.', v: 1, sp: 1, la: 0, fg: 0, pf: 0, col: [.62, .64, .68], acc: [.85, .86, .88] },
  range: { n: 'Range Rats', d: 'Cavity backs that hide your misses a little.', v: 1.012, sp: 1, la: 0, fg: .12, pf: .1, col: [.2, .55, .9], acc: [.9, .93, .97] },
  spin: { n: 'Spin Doctor', d: 'Grooves that grab. Wedges check up hard on the greens.', v: 1, sp: 1.2, la: .4, fg: .05, pf: .1, col: [.8, .16, .2], acc: [.95, .9, .9] },
  bomb: { n: 'Big Stick', d: 'Hot faces for big distance. Less spin, so it runs out.', v: 1.06, sp: .92, la: 0, fg: .08, pf: 0, col: [.12, .12, .14], acc: [1, .55, .1] },
  tour: { n: 'Tour Forged', d: 'What the pros carry: long, spinny and forgiving.', v: 1.03, sp: 1.1, la: 0, fg: .22, pf: .2, col: [.1, .2, .42], acc: [.85, .88, .95] },
  redwood: { n: 'Redwood Heritage', d: 'Hand-finished heads with redwood inlays.', v: 1.045, sp: 1.12, la: 0, fg: .26, pf: .25, col: [.55, .24, .14], acc: [.92, .8, .55] },
  glacier: { n: 'Glacier Titanium', d: 'Ice-blue titanium. Huge, stable and spinny.', v: 1.065, sp: 1.12, la: 0, fg: .32, pf: .3, col: [.55, .82, .95], acc: [.95, .98, 1] },
  gold: { n: 'Golden Legend', d: 'The best clubs in the game. Earn them.', v: 1.08, sp: 1.15, la: 0, fg: .4, pf: .4, col: [.95, .74, .18], acc: [1, .95, .7] },
};
// lie effects on the next shot: ball speed, spin, extra launch
const LIES = {
  [S_TEE]: { v: 1, sp: 1, la: 0 }, [S_FAIR]: { v: 1, sp: 1, la: 0 }, [S_FRINGE]: { v: .97, sp: .9, la: 0 },
  [S_GREEN]: { v: .97, sp: .9, la: 0 }, [S_ROUGH]: { v: .87, sp: .55, la: 1.5 }, [S_SAND]: { v: .78, sp: .6, la: 3 },
};
// surface response: restitution scale, friction, rolling decel (m/s²), crater softness
const SP = {
  [S_ROUGH]: { e: .7, mu: .58, roll: 2.4, cr: 1, grab: .55 }, [S_FAIR]: { e: .88, mu: .52, roll: 2.3, cr: .95, grab: .8 },
  [S_GREEN]: { e: .8, mu: .6, roll: .52, cr: 1.1, grab: .55 }, [S_FRINGE]: { e: .8, mu: .58, roll: .85, cr: 1.05, grab: .6 },
  [S_SAND]: { e: .18, mu: .9, roll: 5.5, cr: 1.5 }, [S_TEE]: { e: .88, mu: .52, roll: 2.3, cr: .95, grab: .8 },
  [S_WATER]: { e: 0, mu: 1, roll: 9, cr: 1 }, [S_OB]: { e: .7, mu: .55, roll: 2.4, cr: 1 },
};
function v3len(a) { return Math.hypot(a[0], a[1], a[2]); }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

function aero(v, w, wind, ws, out) {
  const rx = v[0] - wind[0] * ws, ry = v[1], rz = v[2] - wind[2] * ws;
  const sp = Math.hypot(rx, ry, rz) || 1e-6;
  const wm = Math.hypot(w[0], w[1], w[2]);
  const S = BR * wm / sp;
  const cd = 0.22 + 0.13 * Math.min(S, 0.45);
  const cl = Math.min(0.32, S * (1.6 - 1.8 * S));
  const kd = KD * cd * sp;
  out[0] = -kd * rx; out[1] = -kd * ry - G; out[2] = -kd * rz;
  if (wm > 1) {
    const cx = w[1] * rz - w[2] * ry, cy = w[2] * rx - w[0] * rz, cz = w[0] * ry - w[1] * rx;
    const cm = Math.hypot(cx, cy, cz);
    if (cm > 1e-9) { const f = KD * cl * sp * sp / cm; out[0] += cx * f; out[1] += cy * f; out[2] += cz * f; }
  }
}

// Build the launch state of a shot.
// p: {club, power, yaw (rad, 0 = +z, positive turns left), curve (-1 draw .. 1 fade), strike (-1 low on ball/high launch .. 1 top), face (deg, + = open/right), lie}
function makeShot(pos, p) {
  const c = CLUBS[p.club], lie = LIES[p.lie] || LIES[S_FAIR], cs = CSETS[p.cs] || CSETS.std;
  const D = Math.PI / 180;
  if (c.putt) {
    const yaw = p.yaw - (p.face * 0.35 + (p.start || 0)) * D;
    const v0 = p.power * p.puttMax;
    return { p: [pos[0], pos[1], pos[2]], v: [Math.sin(yaw) * v0, 0, Math.cos(yaw) * v0], w: [0, 0, 0], roll: true };
  }
  let lv = lie.v; if (p.lie === S_SAND && p.club >= 8) lv = .88; if (p.lie === S_SAND && p.club < 3) lv = .6; if (p.lie === S_ROUGH && p.club === 0) lv = .78;
  const pw = p.power;
  const v0 = c.v * cs.v * pw * lv * (1 - 0.03 * Math.abs(p.strike)) * (pw > 1 ? 1 - (pw - 1) * 0.6 : 1);
  const la = (c.la + cs.la + lie.la - p.strike * 2.5 + (pw < 0.7 ? (pw - 0.7) * 4 : 0)) * D;
  const spin = c.sp * (1 + (cs.sp - 1) * (.3 + .7 * p.club / 11)) * lie.sp * (1 - p.strike * 0.25) * (0.55 + 0.45 * Math.min(pw, 1)) * RPM;
  const yaw = p.yaw + (p.curve * 3 - p.face * 0.8 - (p.start || 0)) * D;
  const tilt = -(p.curve * 11 + p.face * 2.4 + (p.bend || 0) * 11) * D;
  const dir = [Math.sin(yaw), 0, Math.cos(yaw)], right = [-Math.cos(yaw), 0, Math.sin(yaw)];
  const v = [dir[0] * Math.cos(la) * v0, Math.sin(la) * v0, dir[2] * Math.cos(la) * v0];
  const ax = [right[0] * Math.cos(tilt), Math.sin(tilt), right[2] * Math.cos(tilt)];
  return { p: [pos[0], pos[1] + BR, pos[2]], v, w: [ax[0] * spin, ax[1] * spin, ax[2] * spin], roll: false, v0, la, spin };
}

// Simulate a shot to rest. o: {wind, seed, rec, toLand, maxT}
function simulate(H, st, o) {
  o = o || {};
  const wind = o.wind || [0, 0, 0], rnd = mulberry(o.seed || 7), rec = o.rec !== false;
  const p = st.p.slice(), v = st.v.slice(), w = st.w.slice();
  let mode = st.roll ? 1 : 0;
  const dt = 1 / 240, path = [], ev = [], a1 = [0, 0, 0], a2 = [0, 0, 0], vm = [0, 0, 0];
  let t = 0, k = 0, land = null, apex = p[1], lastDry = [p[0], p[2]], inTree = null, outcome = 'rest', minCup = 1e9, lipT = -1, pinT = -1;
  const pin = H.pin, y0 = p[1], start = [p[0], p[2]];
  if (mode) p[1] = H.height(p[0], p[2]) + BR;
  if (rec) path.push(p[0], p[1], p[2]);
  const maxT = o.maxT || 40;
  while (t < maxT) {
    t += dt; k++;
    if (mode === 0) {
      const ws = clamp(0.35 + (p[1] - y0) / 25, 0.35, 1.2);
      aero(v, w, wind, ws, a1);
      vm[0] = v[0] + a1[0] * dt * .5; vm[1] = v[1] + a1[1] * dt * .5; vm[2] = v[2] + a1[2] * dt * .5;
      aero(vm, w, wind, ws, a2);
      p[0] += vm[0] * dt; p[1] += vm[1] * dt; p[2] += vm[2] * dt;
      v[0] += a2[0] * dt; v[1] += a2[1] * dt; v[2] += a2[2] * dt;
      const dec = Math.exp(-dt / 22); w[0] *= dec; w[1] *= dec; w[2] *= dec;
      if (p[1] > apex) apex = p[1];
      if (p[0] < H.minX + 10 || p[0] > H.maxX - 10 || p[2] < H.minZ + 10 || p[2] > H.maxZ - 10) { outcome = 'ob'; ev.push({ t, k: 'ob' }); break; }
      // trees
      const tl = H.treesAt(p[0], p[2]); let anyIn = null;
      for (let i = 0; i < tl.length; i++) {
        const tr = tl[i], dx = p[0] - tr.x, dz = p[2] - tr.z, y = p[1] - tr.y;
        if (y < 0 || y > tr.h) continue;
        const dh = Math.hypot(dx, dz) || 1e-6;
        if (y < tr.th && dh < tr.tr + BR) {
          const nx = dx / dh, nz = dz / dh, vd = v[0] * nx + v[2] * nz;
          if (vd < 0) { v[0] -= 1.45 * vd * nx; v[2] -= 1.45 * vd * nz; ev.push({ t, k: 'tree', s: 1 }); }
        }
        let inside = false;
        if (tr.ck === 0) { const yb = tr.h * (tr.cb || .22); if (y > yb) inside = dh < tr.r * (1 - (y - yb) / (tr.h - yb)); }
        else if (tr.ck === 1) { const dy = y - tr.cy; inside = dh * dh + dy * dy < tr.r * tr.r; }
        if (inside) {
          anyIn = tr;
          if (inTree !== tr) {
            const f = 0.3 + 0.4 * rnd(), ang = (rnd() - .5) * 1.4, c = Math.cos(ang), s = Math.sin(ang);
            const nx = v[0] * c - v[2] * s, nz = v[0] * s + v[2] * c;
            v[0] = nx * f; v[2] = nz * f; v[1] = v[1] * (rnd() < .5 ? -0.3 : 0.5) * f;
            w[0] *= .4; w[1] *= .4; w[2] *= .4;
            ev.push({ t, k: 'tree', s: 0 });
          } else { const d = 1 - 2 * dt; v[0] *= d; v[1] *= d; v[2] *= d; }
        }
      }
      inTree = anyIn;
      // flagstick
      const pdx = p[0] - pin.x, pdz = p[2] - pin.z, pd = Math.hypot(pdx, pdz);
      if (pd < 0.0127 + BR && p[1] > pin.y && p[1] < pin.y + 2.13 && t - pinT > 0.05) {
        const nx = pdx / (pd || 1e-6), nz = pdz / (pd || 1e-6), vd = v[0] * nx + v[2] * nz;
        if (vd < 0) { v[0] -= 1.4 * vd * nx; v[2] -= 1.4 * vd * nz; v[0] *= .8; v[2] *= .8; pinT = t; ev.push({ t, k: 'pin' }); }
      }
      const gh = H.height(p[0], p[2]);
      if (gh >= WATER) { lastDry[0] = p[0]; lastDry[1] = p[2]; }
      if (gh < WATER) {
        if (p[1] - BR <= WATER) { outcome = 'water'; p[1] = WATER; ev.push({ t, k: 'splash', x: p[0], z: p[2] }); if (!land) land = [p[0], WATER, p[2], t]; break; }
      } else if (p[1] - BR <= gh) {
        const n = H.normal(p[0], p[2]);
        let vn = dot(v, n);
        if (vn < 0) {
          const s = H.surface(p[0], p[2]);
          if (!land) { land = [p[0], gh, p[2], t]; ev.push({ t, k: 'land', s }); }
          else if (-vn > 2) ev.push({ t, k: 'bounce', s, i: -vn });
          if (pd < CUP_R - BR * 0.3 && Math.hypot(v[0], v[2]) < 5) { outcome = 'holed'; p[0] = pin.x; p[2] = pin.z; p[1] = pin.y - 0.06; ev.push({ t, k: 'cup', dunk: 1 }); break; }
          p[1] = gh + BR;
          if (o.toLand) break;
          const sp = SP[s];
          if (-vn > 0.9) {
            // crater tilts the effective normal back toward the ball
            const vt0 = [v[0] - vn * n[0], v[1] - vn * n[1], v[2] - vn * n[2]];
            const vtm0 = v3len(vt0) || 1e-6, spd = v3len(v);
            const th1 = Math.asin(clamp(-vn / spd, 0, 1));
            const thc = Math.min(0.62, 0.269 * (spd / 18.6) * (th1 / 0.775) * sp.cr);
            const td = [vt0[0] / vtm0, vt0[1] / vtm0, vt0[2] / vtm0];
            const cn = Math.cos(thc), sn = Math.sin(thc);
            const nn = [n[0] * cn - td[0] * sn, n[1] * cn - td[1] * sn, n[2] * cn - td[2] * sn];
            vn = dot(v, nn);
            const vt = [v[0] - vn * nn[0], v[1] - vn * nn[1], v[2] - vn * nn[2]];
            const vtm = v3len(vt) || 1e-6, tdir = [vt[0] / vtm, vt[1] / vtm, vt[2] / vtm];
            const axis = cross(tdir, nn), bs = dot(w, axis);
            const vin = -vn;
            const e = Math.max(0.12, 0.51 - 0.0375 * vin + 0.000903 * vin * vin) * sp.e;
            const vnN = e * vin;
            const u = vtm + bs * BR, J = sp.mu * (1 + e) * vin;
            let vtN, sN;
            if (3.5 * J >= Math.abs(u)) { vtN = Math.max(-1.2, (5 * vtm - 2 * bs * BR) / 7); sN = -vtN / BR; }
            else { const sg = Math.sign(u); vtN = vtm - J * sg; sN = bs - 2.5 * J * sg / BR; }
            if (vtN > 0) vtN *= sp.grab || 1;
            v[0] = tdir[0] * vtN + nn[0] * vnN; v[1] = tdir[1] * vtN + nn[1] * vnN; v[2] = tdir[2] * vtN + nn[2] * vnN;
            w[0] = axis[0] * sN; w[1] = axis[1] * sN; w[2] = axis[2] * sN;
            if (s === S_SAND && vin > 6) { mode = 1; ev.push({ t, k: 'plug' }); }
          } else {
            // skidding ball grips: backspin converts to a pure roll (5v - 2wr)/7
            mode = 1;
            const vn2 = dot(v, n), vt = [v[0] - vn2 * n[0], v[1] - vn2 * n[1], v[2] - vn2 * n[2]], vtm = v3len(vt);
            if (vtm > 1e-4) {
              const td = [vt[0] / vtm, vt[1] / vtm, vt[2] / vtm], bs = dot(w, cross(td, n));
              const vr = Math.max(-1.2, Math.min(vtm, (5 * vtm - 2 * bs * BR) / 7));
              v[0] = td[0] * vr; v[1] = td[1] * vr; v[2] = td[2] * vr;
            }
            w[0] = w[1] = w[2] = 0;
          }
          if (mode === 1 && rec) ev.push({ t, k: 'roll' });
        }
      }
    } else {
      const gh = H.height(p[0], p[2]), s = H.surface(p[0], p[2]);
      if (s === S_OB) { outcome = 'ob'; ev.push({ t, k: 'ob' }); break; }
      if (gh < WATER) { outcome = 'water'; ev.push({ t, k: 'splash', x: p[0], z: p[2] }); p[1] = WATER; break; }
      lastDry[0] = p[0]; lastDry[1] = p[2];
      const n = H.normal(p[0], p[2]), sp = SP[s], rl = H.roll ? H.roll(s) : sp.roll;
      const vn = dot(v, n); v[0] -= vn * n[0]; v[1] -= vn * n[1]; v[2] -= vn * n[2];
      const gt = [G * n[1] * n[0], -G + G * n[1] * n[1], G * n[1] * n[2]];
      const spd = v3len(v), gtl = v3len(gt) * 5 / 7;
      // cup
      const dx = p[0] - pin.x, dz = p[2] - pin.z, dc = Math.hypot(dx, dz);
      if (dc < minCup) minCup = dc;
      if (dc < CUP_R) {
        const vmax = 0.25 + 1.4 * Math.sqrt(Math.max(0, 1 - (dc / CUP_R) ** 2));
        if (spd < vmax) { outcome = 'holed'; ev.push({ t, k: 'cup' }); p[0] = pin.x; p[2] = pin.z; p[1] = pin.y - 0.06; if (rec) path.push(p[0], p[1], p[2]); break; }
        if (spd < vmax + 0.9 && t - lipT > 0.3) {
          lipT = t; const ang = (rnd() < .5 ? -1 : 1) * (0.5 + rnd() * 0.7), c = Math.cos(ang), sn = Math.sin(ang);
          const nx = v[0] * c - v[2] * sn, nz = v[0] * sn + v[2] * c; v[0] = nx * .55; v[2] = nz * .55; v[1] *= .55;
          ev.push({ t, k: 'lip' });
        }
      } else if (dc < CUP_R + BR * 0.6 && spd < 0.3) { outcome = 'holed'; ev.push({ t, k: 'cup' }); p[0] = pin.x; p[2] = pin.z; p[1] = pin.y - 0.06; if (rec) path.push(p[0], p[1], p[2]); break; }
      if (spd < 0.03 && gtl < rl * 1.15) break;
      const inv = spd > 1e-6 ? rl / spd : 0;
      const ax = gt[0] * 5 / 7 - v[0] * inv, ay = gt[1] * 5 / 7 - v[1] * inv, az = gt[2] * 5 / 7 - v[2] * inv;
      const nx = v[0] + ax * dt, ny = v[1] + ay * dt, nz = v[2] + az * dt;
      if (spd > 1e-6 && nx * v[0] + ny * v[1] + nz * v[2] < 0 && gtl < rl * 1.15) break;
      v[0] = nx; v[1] = ny; v[2] = nz;
      p[0] += v[0] * dt; p[2] += v[2] * dt; p[1] = H.height(p[0], p[2]) + BR;
    }
    if (rec && k % 4 === 0) path.push(p[0], p[1], p[2]);
  }
  if (rec && outcome !== 'holed') path.push(p[0], p[1], p[2]);
  const res = { path, ev, outcome, end: [p[0], p[1], p[2]], t, apex: apex - y0, minCup, lastDry };
  if (land) { res.land = land; res.carry = Math.hypot(land[0] - start[0], land[2] - start[1]); }
  res.total = Math.hypot(p[0] - start[0], p[2] - start[1]);
  res.lat = 0;
  return res;
}
