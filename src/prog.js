// ===== prog.js : levels, XP, achievements, club sets, cloud profile, Clubhouse UI =====
const ACH = [
  { id: 'first_round', n: 'First Round', d: 'Finish any round.', xp: 50, i: '⛳' },
  { id: 'birdie', n: 'Birdie!', d: 'Make a birdie.', xp: 40, i: '🐦' },
  { id: 'eagle', n: 'Eagle Eye', d: 'Make an eagle.', xp: 120, i: '🦅' },
  { id: 'ace', n: 'Hole in One', d: 'Make an ace.', xp: 300, i: '💥' },
  { id: 'birdies10', n: 'Birdie Hunter', d: 'Make 10 birdies.', xp: 150, i: '🎯' },
  { id: 'steady', n: 'Steady Hand', d: 'Five pars or better in a row in one round.', xp: 100, i: '🧊' },
  { id: 'bomb', n: 'Bomber', d: 'Hit a tee shot 300 yards or more.', xp: 100, i: '🚀' },
  { id: 'dart', n: 'Dart Thrower', d: 'From 150+ yards, finish within 10 feet.', xp: 100, i: '📍' },
  { id: 'longputt', n: 'Snake', d: 'Hole a putt from over 30 feet.', xp: 100, i: '🐍' },
  { id: 'chipin', n: 'Chip-in', d: 'Hole out from off the green.', xp: 120, i: '✨' },
  { id: 'sandy', n: 'Sand Save', d: 'Hole out from a bunker, or on the next shot after one.', xp: 80, i: '🏖️' },
  { id: 'real', n: 'No Training Wheels', d: 'Finish a 9-hole round in Realistic mode.', xp: 100, i: '🎓' },
  { id: 'clean', n: 'Clean Card', d: 'Finish a 9-hole round without a bogey.', xp: 200, i: '🧼' },
  { id: 'under', n: 'Under Par', d: 'Finish a 9-hole round under par.', xp: 250, i: '🔥' },
  { id: 'explorer', n: 'Explorer', d: 'Finish 5 different 9-hole courses.', xp: 150, i: '🧭' },
  { id: 'globe', n: 'Globetrotter', d: 'Finish every 9-hole course.', xp: 400, i: '🌍' },
  { id: 'gauntlet', n: 'The Gauntlet', d: 'Finish Thornwick Highlands and Summit Ridge.', xp: 300, i: '⚔️' },
  { id: 'tamer', n: 'Beast Tamer', d: 'Shoot par or better on a hard course.', xp: 500, i: '👑' },
  { id: 'online', n: 'Party Golf', d: 'Finish an online round with friends.', xp: 100, i: '🎉' },
  { id: 'speedy', n: 'Pedal to the Metal', d: 'Hit 40 mph in a golf cart.', xp: 60, i: '🏎️' },
  { id: 'bumper', n: 'Bumper Carts', d: 'Bump another golf cart at 15 mph or faster.', xp: 50, i: '💥' },
  { id: 'roadtrip', n: 'Road Trip', d: 'Drive 25 km in golf carts.', xp: 150, i: '🛣️' },
  { id: 'lvl10', n: 'Seasoned', d: 'Reach level 10.', xp: 0, i: '⭐' },
  { id: 'lvl25', n: 'Veteran', d: 'Reach level 25.', xp: 0, i: '🌟' },
];
const HARD = ['Thornwick Highlands', 'Summit Ridge'];
const NINE = () => COURSES.filter(c => c.holes.length === 9).map(c => c.name);
const SET_ORDER = ['std', 'range', 'spin', 'bomb', 'tour', 'redwood', 'glacier', 'gold'];
// what unlocks each set: returns {ok, txt, have, need, parts:[{txt, have, need, ok}]}
function setReq(id, p) {
  const st = p.st, L = levelOf(p.xp).lvl, n9 = NINE(), bestR = st.bestR || {};
  const nineDone = n9.filter(n => st.done[n]).length, bestAny = Math.min(...n9.map(n => bestR[n] != null ? bestR[n] : 99));
  const lv = k => ({ txt: 'Reach level ' + k, have: Math.min(k, L), need: k });
  const parts = {
    std: [],
    range: [{ txt: 'Finish your first round', have: Math.min(1, st.rounds), need: 1 }],
    spin: [{ txt: 'Make 10 birdies', have: Math.min(10, st.birdies), need: 10 }],
    bomb: [lv(5)],
    tour: [lv(10), { txt: 'Finish 5 different 9-hole courses', have: Math.min(5, nineDone), need: 5 }],
    redwood: [lv(18), { txt: 'Make 25 birdies', have: Math.min(25, st.birdies), need: 25 }, { txt: 'Shoot 2 under par or better on a 9-hole course (Realistic)', have: bestAny <= -2 ? 1 : 0, need: 1 }],
    glacier: [lv(28), { txt: 'Make 3 eagles', have: Math.min(3, st.eagles), need: 3 }, { txt: 'Shoot par or better on both hard courses (Realistic)', have: HARD.filter(h => bestR[h] != null && bestR[h] <= 0).length, need: 2 }],
    gold: [lv(40), { txt: 'Shoot under par on every 9-hole course (Realistic)', have: n9.filter(n => bestR[n] != null && bestR[n] < 0).length, need: n9.length }, { txt: 'Earn 18 achievements', have: Math.min(18, ACH.filter(a => p.ach[a.id]).length), need: 18 }],
  }[id];
  if (!parts) return { ok: false, txt: '', parts: [] };
  parts.forEach(q => q.ok = q.have >= q.need);
  const ok = parts.every(q => q.ok), left = parts.filter(q => !q.ok);
  return { ok, parts, txt: id === 'std' ? 'Starter clubs' : parts.map(q => q.txt).join(' + '), have: parts.reduce((a, q) => a + Math.min(1, q.have / q.need), 0), need: parts.length, left };
}
const LK_LOCK = { '#d4af37': 5, '#b6ff3a': 8, '#5a2ca0': 11, '#0b0b12': 15 };
LK.shirt.push('#d4af37', '#b6ff3a', '#5a2ca0', '#0b0b12'); LK.accent.push('#d4af37', '#b6ff3a', '#5a2ca0', '#0b0b12');

const PROG = { p: null, key: '', acct: null, adm: {}, run: null, pops: [], popT: 0, cloudT: 0, synced: false, board: null };
function progBlank() { return { v: 1, xp: 0, ach: {}, st: { rounds: 0, holes: 0, birdies: 0, eagles: 0, aces: 0, pars: 0, longDrive: 0, longPutt: 0, real: 0, online: 0, done: {}, best: {}, bestR: {} }, set: 'std', tr: 'classic', cart: {}, resetAt: 0, xpIds: {}, t: 0 }; }
function progFix(p) {
  const b = progBlank(); p = Object.assign(b, p && typeof p === 'object' ? p : {});
  p.st = Object.assign(progBlank().st, p.st || {}); for (const k of ['done', 'best', 'bestR']) if (!p.st[k] || typeof p.st[k] !== 'object') p.st[k] = {};
  if (!p.ach || typeof p.ach !== 'object') p.ach = {}; if (!p.xpIds || typeof p.xpIds !== 'object') p.xpIds = {};
  p.xp = Math.max(0, +p.xp || 0); if (!CSETS[p.set]) p.set = 'std'; if (!TRACERS[p.tr]) p.tr = 'classic'; if (!p.cart || typeof p.cart !== 'object') p.cart = {};
  return p;
}
function progMerge(a, b) {
  a = progFix(a); b = progFix(b); const o = progBlank();
  o.xp = Math.max(a.xp, b.xp); o.ach = Object.assign({}, b.ach, a.ach);
  for (const k of ['rounds', 'holes', 'birdies', 'eagles', 'aces', 'pars', 'longDrive', 'longPutt', 'real', 'online', 'driven', 'topMph']) o.st[k] = Math.max(+a.st[k] || 0, +b.st[k] || 0);
  o.cart = Object.assign({}, b.cart || {}, a.cart || {});
  for (const n of new Set(Object.keys(a.st.done).concat(Object.keys(b.st.done)))) o.st.done[n] = Math.max(a.st.done[n] || 0, b.st.done[n] || 0);
  for (const k of ['best', 'bestR']) for (const n of new Set(Object.keys(a.st[k]).concat(Object.keys(b.st[k])))) o.st[k][n] = Math.min(a.st[k][n] != null ? a.st[k][n] : 99, b.st[k][n] != null ? b.st[k][n] : 99);
  o.set = a.t >= b.t ? a.set : b.set; o.tr = a.t >= b.t ? a.tr : b.tr; o.resetAt = Math.max(a.resetAt, b.resetAt); o.xpIds = Object.assign({}, b.xpIds, a.xpIds); o.t = Math.max(a.t, b.t);
  return o;
}
function levelNeed(L) { return 100 + 40 * (L - 1); }
function levelOf(xp) { let L = 1, left = xp; while (L < 60 && left >= levelNeed(L)) { left -= levelNeed(L); L++; } return { lvl: L, cur: left, need: L >= 60 ? 1 : levelNeed(L) }; }
const progLvl = () => levelOf(PROG.p ? PROG.p.xp : 0).lvl;
function setOk(id) {
  if (id === 'std') return true; const p = PROG.p, A = PROG.adm || {};
  if (!p || !CSETS[id]) return false;
  if (GCFG.unlockAll || A.all || (A.sets && A.sets[id])) return true;
  if (A.lock && A.lock[id]) return false;
  return setReq(id, p).ok;
}
function tracerOk(k) { const t = TRACERS[k], A = PROG.adm || {}; return !!t && (progLvl() >= t.lvl || GCFG.unlockAll || A.all || !!(A.tr && A.tr[k])); }
function progSet() { const p = PROG.p; return p && setOk(p.set) ? p.set : 'std'; }
function cartOptOk(k, id) { const o = CART_OPTS[k].find(x => x[0] === id); return !!o && (progLvl() >= o[3] || GCFG.unlockAll || (PROG.adm && PROG.adm.all)); }
function progCart() { const c = (PROG.p && PROG.p.cart) || {}, o = {}; for (const k of ['paint', 'roof', 'rims', 'horn']) o[k] = c[k] && cartOptOk(k, c[k]) ? c[k] : CART_OPTS[k][0][0]; return o; }
function progTracer() { const p = PROG.p; return p && tracerOk(p.tr) ? p.tr : 'classic'; }
function unlockedNow() { return SET_ORDER.filter(setOk).concat(Object.keys(TRACERS).filter(tracerOk).map(k => 'tr:' + k)); }
// ---- loading, saving, cloud ----
function progLoad() {
  const a = recAccount(); PROG.acct = a; PROG.key = a ? 'tracer-golf-prog:' + a.id : 'tracer-golf-prog';
  let p = progFix(store.get(PROG.key, null));
  if (a) { const g = store.get('tracer-golf-prog', null); if (g && !g.mergedTo && (g.xp > 0)) { p = progMerge(p, g); g.mergedTo = a.id; store.set('tracer-golf-prog', g); } }
  PROG.p = p; PROG.adm = {}; PROG.synced = false; store.set(PROG.key, p); progSeen();
  if (S.phase === 'menu') progMenu();
  if (a) progCloudPull();
}
async function progCloudPull() {
  const a = PROG.acct; if (!a) return; PROG.pulled = Date.now();
  try {
    const [c, adm] = await Promise.all([fetch(`${FBR.db}/golf/${a.id}.json`).then(r => r.ok ? r.json() : null).catch(() => null), fetch(`${FBR.db}/golfadm/${a.id}.json`).then(r => r.ok ? r.json() : null).catch(() => null)]);
    if (PROG.acct !== a) return;
    const A = adm && typeof adm === 'object' ? adm : {}; PROG.adm = A;
    let p = PROG.p;
    const resetAt = Math.max(p.resetAt || 0, (c && c.resetAt) || 0);
    if (A.reset && A.reset > resetAt) { p = progBlank(); p.resetAt = A.reset; for (const k of Object.keys(A.xp || {})) p.xpIds[k] = 1; if (A.xpSet && A.xpSet.id) p.xpIds[A.xpSet.id] = 1; }
    else if (c) p = progMerge(p, c);
    if (A.xpSet && A.xpSet.id && !p.xpIds[A.xpSet.id]) { p.xp = Math.max(0, +A.xpSet.v || 0); p.xpIds[A.xpSet.id] = 1; }
    if (A.xp && typeof A.xp === 'object') for (const [k, v] of Object.entries(A.xp)) if (!p.xpIds[k]) { p.xp = Math.max(0, p.xp + (+v || 0)); p.xpIds[k] = 1; if (+v > 0) progPop('🎁', 'Gift from the admin', '+' + v + ' XP'); }
    if (A.ach && typeof A.ach === 'object') for (const [k, t] of Object.entries(A.ach)) { const a = ACH.find(x => x.id === k); if (a && !p.ach[k] && !p.xpIds['ach:' + k + ':' + t]) { p.ach[k] = Date.now(); p.xpIds['ach:' + k + ':' + t] = 1; progPop(a.i, 'The admin gave you: ' + a.n, a.d); } }
    if (A.achTake && typeof A.achTake === 'object') for (const [k, t] of Object.entries(A.achTake)) if (p.ach[k] && p.ach[k] <= +t) delete p.ach[k];
    PROG.p = p; PROG.synced = true; store.set(PROG.key, p); progSeen(); progCloudPush(true);
    if (S.phase === 'menu') progMenu();
  } catch (e) { }
}
function progSave() {
  const p = PROG.p; if (!p) return; p.t = Date.now(); store.set(PROG.key, p);
  if (PROG.acct) { clearTimeout(PROG.cloudT); PROG.cloudT = setTimeout(() => progCloudPush(), 1200); }
}
async function progCloudPush(now) {
  const a = PROG.acct, p = PROG.p; if (!a || !p) return;
  try {
    const tk = await recToken(); if (!tk) return;
    const L = levelOf(p.xp);
    const body = { n: a.name.slice(0, 16), xp: Math.round(p.xp), lvl: L.lvl, ach: p.ach, st: p.st, set: progSet(), tr: progTracer(), cart: progCart(), resetAt: p.resetAt || 0, xpIds: p.xpIds, t: Date.now() };
    await fetch(`${FBR.db}/golf/${a.id}.json?auth=${tk}`, { method: 'PUT', body: JSON.stringify(body) });
  } catch (e) { }
}
// ---- earning ----
function profP() { return S.players.find(p => p.type === 0 && (NET.mode === 'off' || p.owner === NET.me)) || null; }
function progMul() {
  let m = REAL() ? 1.25 : 1;
  if (S.course && HARD.includes(S.course.name)) m *= 1.5;
  if (S.course && S.course.name === featured()) m *= 1.5;
  const x = +GCFG.xpMul; if (x > 1 && x <= 5) m *= x;
  return m;
}
function featured() {
  if (GCFG.feat && COURSES.some(c => c.name === GCFG.feat)) return GCFG.feat;
  const d = new Date(), n = NINE(), k = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
  return n[(k * 7 + 3) % n.length];
}
function progGain(xp, why) { const p = PROG.p; if (!p || xp <= 0) return 0; xp = Math.round(xp); p.xp += xp; if (PROG.run) { PROG.run.xp += xp; if (why) PROG.run.lines.push([why, xp]); } progCheck(); return xp; }
function progAch(id) {
  const p = PROG.p, a = ACH.find(x => x.id === id); if (!p || !a || p.ach[id]) return;
  p.ach[id] = Date.now(); if (PROG.run) PROG.run.ach.push(id);
  progPop(a.i, 'Achievement: ' + a.n, a.d + (a.xp ? ' · +' + a.xp + ' XP' : ''), true);
  if (a.xp) progGain(a.xp, a.n);
}
function progSeen() { PROG.seenUn = unlockedNow(); PROG.seenLvl = progLvl(); }
function progCheck() {
  if (!PROG.p) return; if (!PROG.seenUn) progSeen();
  const L = levelOf(PROG.p.xp).lvl, before = PROG.seenLvl; PROG.seenLvl = Math.max(L, before);
  if (L > before) { progPop('⭐', 'Level ' + L + '!', 'Keep playing to unlock more', false, 'lvl'); if (PROG.run) PROG.run.lvlUp = L; if (L >= 10) progAch('lvl10'); if (L >= 25) progAch('lvl25'); }
  const un1 = unlockedNow(), un0 = PROG.seenUn; PROG.seenUn = un1;
  for (const k of un1) if (!un0.includes(k)) { if (k.startsWith('tr:')) progPop('🌈', 'New tracer color', TRACERS[k.slice(3)].n); else progPop('🏌️', 'New club set unlocked', CSETS[k].n + ' · equip it in the Clubhouse', false, 'set'); if (PROG.run) PROG.run.unlocks.push(k); }
}
function progRoundStart() { PROG.run = { xp: 0, lines: [], ach: [], unlocks: [], lvlUp: 0, holes: {}, streak: 0, ended: false, lvl0: progLvl(), xp0: PROG.p ? PROG.p.xp : 0 }; }
function progShot(sh, r, P) {
  if (!PROG.p || !PROG.run || P !== profP()) return;
  const H = S.H, pin = H.pin, st = PROG.p.st, d0 = hyp(sh.ball0[0] - pin.x, sh.ball0[2] - pin.z), holed = r.outcome === 'holed';
  if (!sh.putt && sh.lie0 === S_TEE && sh.club <= 1 && r.outcome === 'rest') { const y = yds(r.total); if (y > st.longDrive) st.longDrive = y; if (y >= 300) progAch('bomb'); }
  if (!sh.putt && d0 >= 150 / M2Y && (holed || (r.outcome === 'rest' && hyp(P.ball[0] - pin.x, P.ball[2] - pin.z) <= 3.05))) progAch('dart');
  if (sh.putt && holed) { const ft = Math.round(d0 * 3.281); if (ft > st.longPutt) st.longPutt = ft; if (d0 > 9.14) progAch('longputt'); }
  if (!sh.putt && holed && P.strokes >= 2) progAch('chipin');
  if (sh.lie0 === S_SAND) { if (holed) progAch('sandy'); else P.sandAt = P.strokes; }
  else if (holed && P.sandAt != null && P.strokes - P.sandAt === 1) progAch('sandy');
}
function progHole() {
  const P = profP(), run = PROG.run; if (!P || !run || !PROG.p || run.holes[S.hi]) return;
  const v = P.scores[S.hi]; if (v == null) return; run.holes[S.hi] = 1;
  const par = HOLES[S.course.holes[S.hi]].par, d = v - par, st = PROG.p.st, m = progMul();
  st.holes++;
  let xp = P.picked ? 4 : 10 + (d <= -2 ? 60 : d === -1 ? 25 : d === 0 ? 12 : d === 1 ? 5 : 2);
  if (!P.picked && v === 1) { st.aces++; xp += 150; progAch('ace'); }
  if (!P.picked && d <= -2) { st.eagles++; progAch('eagle'); }
  if (!P.picked && d === -1) { st.birdies++; progAch('birdie'); if (st.birdies >= 10) progAch('birdies10'); }
  if (!P.picked && d === 0) st.pars++;
  run.streak = !P.picked && d <= 0 ? run.streak + 1 : 0; if (run.streak >= 5) progAch('steady');
  progGain(xp * m, null); run.lines.push(['Hole ' + (S.hi + 1) + (d < 0 ? ' · ' + (SCORE_NAMES[d] || '') : ''), Math.round(xp * m)]);
  progCheck();
  progSave();
}
function progRoundEnd(body) {
  const P = profP(), run = PROG.run; if (!P || !run || !PROG.p || run.ended) return; run.ended = true;
  const st = PROG.p.st, name = S.course.name, nine = S.course.holes.length === 9, tp = totalPar(P), m = progMul();
  const done = P.scores.length === S.course.holes.length && P.scores.every(v => v != null);
  if (done) {
    st.rounds++; progAch('first_round');
    progGain((nine ? 40 : 15) * m, 'Round finished');
    if (nine) {
      st.done[name] = (st.done[name] || 0) + 1;
      if (st.best[name] == null || tp < st.best[name]) st.best[name] = tp;
      if (REAL()) { st.real++; if (st.bestR[name] == null || tp < st.bestR[name]) st.bestR[name] = tp; progAch('real'); }
      const noBogey = S.course.holes.every((h, i) => P.scores[i] <= HOLES[h].par);
      if (noBogey) progAch('clean'); if (tp < 0) progAch('under');
      const n9 = NINE().filter(n => st.done[n]).length; if (n9 >= 5) progAch('explorer'); if (n9 >= NINE().length) progAch('globe');
      if (HARD.every(h => st.done[h])) progAch('gauntlet');
      if (HARD.includes(name) && tp <= 0) progAch('tamer');
      progCheck();
    }
    if (NET.mode !== 'off') { st.online++; progAch('online'); }
  }
  progSave();
  // summary box
  const box = document.createElement('div'); box.className = 'progbox';
  const L = levelOf(PROG.p.xp);
  const h = document.createElement('div'); h.className = 'pbh'; h.innerHTML = '<b></b><span></span>'; h.firstChild.textContent = '+' + run.xp + ' XP'; h.lastChild.textContent = 'Level ' + L.lvl + (run.lvlUp ? ' · level up!' : ''); box.append(h);
  const bar = document.createElement('div'); bar.className = 'xpbar'; const fill = document.createElement('i'); fill.style.width = Math.round(L.cur / L.need * 100) + '%'; bar.append(fill); box.append(bar);
  const sm = document.createElement('small'); sm.textContent = L.lvl >= 60 ? 'Max level' : (L.need - L.cur) + ' XP to level ' + (L.lvl + 1) + (m > 1 ? ' · this round paid ×' + m.toFixed(2).replace(/\.?0+$/, '') + ' XP' : ''); box.append(sm);
  if (run.ach.length || run.unlocks.length) {
    const ul = document.createElement('div'); ul.className = 'pbl';
    for (const id of run.ach) { const a = ACH.find(x => x.id === id); const d = document.createElement('div'); d.textContent = a.i + ' ' + a.n + (a.xp ? '  +' + a.xp : ''); ul.append(d); }
    for (const k of run.unlocks) { const d = document.createElement('div'); d.className = 'un'; d.textContent = k.startsWith('tr:') ? '🌈 Tracer unlocked: ' + TRACERS[k.slice(3)].n : '🏌️ Club set unlocked: ' + CSETS[k].n; ul.append(d); }
    box.append(ul);
  }
  if (!PROG.acct) { const n = document.createElement('small'); n.className = 'mut'; n.textContent = 'Progress is saved on this device. Sign in to keep it on your arcade account.'; box.append(n); }
  body.append(box);
}
// ---- popups ----
function progPop(icon, title, sub, ach, kind) {
  const wrap = $('pops'); if (!wrap) return;
  const d = document.createElement('div'); d.className = 'pop' + (kind ? ' ' + kind : '');
  const i = document.createElement('span'); i.className = 'pi'; i.textContent = icon;
  const t = document.createElement('div'); const b = document.createElement('b'); b.textContent = title; const s = document.createElement('small'); s.textContent = sub || ''; t.append(b, s);
  d.append(i, t); wrap.append(d);
  if (kind === 'lvl') SFX.level(); else SFX.ach();
  requestAnimationFrame(() => d.classList.add('in'));
  setTimeout(() => { d.classList.remove('in'); setTimeout(() => d.remove(), 400); }, kind === 'lvl' ? 4200 : 3600);
  while (wrap.children.length > 4) wrap.firstChild.remove();
}
// ---- menu profile bar ----
function progMenu() {
  if (!PROG.p) { progLoad(); return; }
  if (PROG.acct && PROG.synced && Date.now() - (PROG.pulled || 0) > 30000) { PROG.pulled = Date.now(); progCloudPull(); }
  const el = $('profBar'); if (!el) return; el.replaceChildren();
  const L = levelOf(PROG.p.xp), a = PROG.acct;
  const badge = document.createElement('div'); badge.className = 'lvb'; badge.innerHTML = '<small>LEVEL</small><b></b>'; badge.lastChild.textContent = L.lvl;
  const mid = document.createElement('div'); mid.className = 'pbm';
  const nm = document.createElement('div'); nm.className = 'pbn'; nm.textContent = (a ? a.name : (S.cfg.players[0] && S.cfg.players[0].name) || 'You') + ' · ' + CSETS[progSet()].n;
  const bar = document.createElement('div'); bar.className = 'xpbar'; const f = document.createElement('i'); f.style.width = Math.round(L.cur / L.need * 100) + '%'; bar.append(f);
  const sm = document.createElement('small'); sm.textContent = L.lvl >= 60 ? 'Max level' : L.cur + ' / ' + L.need + ' XP';
  mid.append(nm, bar, sm);
  const btn = document.createElement('button'); btn.className = 'chb'; btn.textContent = '🏆 Clubhouse'; btn.onclick = () => clubhouse('bag');
  el.append(badge, mid, btn);
  const ev = $('evLine'); if (ev) {
    const bits = ['⭐ Featured today: ' + featured() + ' (+50% XP)']; const x = +GCFG.xpMul;
    if (x > 1) bits.unshift('🔥 ' + (x === 2 ? 'Double' : x === 3 ? 'Triple' : '×' + x) + ' XP event on now!');
    if (GCFG.unlockAll) bits.unshift('🎁 Every club set is free to use right now!');
    ev.textContent = bits.join('   ·   ');
  }
}
// ---- Clubhouse overlay ----
function statBars(id) {
  const c = CSETS[id], car = carryTab(id)[0], base = carryTab('std')[0];
  return [['Driver carry', yds(car) + ' yds', clamp((car - base * .97) / (base * .16), .05, 1)], ['Spin', Math.round(c.sp * 100) + '%', clamp((c.sp - .85) / .35, .05, 1)], ['Forgiveness', Math.round(c.fg * 100) + '%', clamp(c.fg / .4, .05, 1)], ['Putting help', Math.round(c.pf * 100) + '%', clamp(c.pf / .4, .05, 1)]];
}
function clubhouse(tab) {
  if (!PROG.p) progLoad();
  const o = $('clubOv'); o.classList.remove('hide'); S.chTab = tab || S.chTab || 'bag';
  const tabs = $('chTabs'); tabs.replaceChildren();
  for (const [k, l] of [['bag', 'Club sets'], ['cart', 'Golf cart'], ['ach', 'Achievements'], ['tr', 'Tracers'], ['stats', 'Stats'], ['top', 'Top golfers']]) { const b = document.createElement('button'); b.textContent = l; b.className = S.chTab === k ? 'on' : ''; b.onclick = () => { SFX.click(); clubhouse(k); }; tabs.append(b); }
  const L = levelOf(PROG.p.xp), body = $('chBody'); body.replaceChildren();
  $('chLvl').textContent = 'Level ' + L.lvl + ' · ' + Math.round(PROG.p.xp).toLocaleString() + ' XP';
  const p = PROG.p;
  if (S.chTab === 'bag') {
    for (const id of SET_ORDER) {
      const c = CSETS[id], ok = setOk(id), rq = setReq(id, p), on = progSet() === id;
      const card = document.createElement('div'); card.className = 'setc' + (on ? ' on' : '') + (ok ? '' : ' lock');
      const sw = document.createElement('div'); sw.className = 'setsw'; sw.style.background = `linear-gradient(135deg, rgb(${c.col.map(v => Math.round(v * 255))}), rgb(${c.acc.map(v => Math.round(v * 255))}))`; sw.textContent = ok ? '🏌️' : '🔒';
      const mid = document.createElement('div'); mid.className = 'setm';
      const t = document.createElement('b'); t.textContent = c.n; const d = document.createElement('small'); d.textContent = c.d; mid.append(t, d);
      const bars = document.createElement('div'); bars.className = 'sbars';
      for (const [lab, val, f] of statBars(id)) { const r = document.createElement('div'); r.innerHTML = '<span></span><i><u></u></i><em></em>'; r.children[0].textContent = lab; r.children[1].firstChild.style.width = Math.round(f * 100) + '%'; r.children[2].textContent = val; bars.append(r); }
      mid.append(bars);
      if (!ok) {
        const q = document.createElement('div'); q.className = 'req'; q.textContent = '🔒 To unlock:'; mid.append(q);
        for (const part of rq.parts) { const r = document.createElement('div'); r.className = 'reqp' + (part.ok ? ' ok' : ''); r.textContent = (part.ok ? '✓ ' : '○ ') + part.txt + (part.need > 1 ? ' (' + part.have + '/' + part.need + ')' : ''); mid.append(r); }
        const pb = document.createElement('div'); pb.className = 'xpbar sm'; const fi = document.createElement('i'); fi.style.width = Math.round(rq.have / rq.need * 100) + '%'; pb.append(fi); mid.append(pb);
      }
      const b = document.createElement('button'); b.className = 'eq'; b.textContent = on ? 'Equipped' : ok ? 'Equip' : 'Locked'; b.disabled = on || !ok;
      b.onclick = () => { p.set = id; progSave(); SFX.click(); clubhouse('bag'); progMenu(); };
      card.append(sw, mid, b); body.append(card);
    }
  } else if (S.chTab === 'cart') {
    const cur = progCart(), opt = { paint: optOf('paint', cur.paint), roof: optOf('roof', cur.roof), rims: optOf('rims', cur.rims) };
    const rgb = c => `rgb(${c.map(v => Math.round(Math.min(1, v) * 255)).join(',')})`, roofC = cur.roof === 'match' ? opt.paint[2].map(v => v * .85) : opt.roof[2];
    const pv = document.createElement('div'); pv.className = 'cartpv';
    pv.innerHTML = `<svg viewBox="0 0 320 190" aria-label="Your golf cart"><ellipse cx="160" cy="176" rx="132" ry="9" fill="rgba(0,0,0,.35)"/>
      <rect x="44" y="16" width="226" height="11" rx="5" fill="${rgb(roofC)}"/><path d="M78 27 L90 104 M246 27 L236 104 M94 27 L104 78" stroke="#111" stroke-width="5" fill="none"/>
      <path d="M232 92 Q285 92 292 122 L296 146 L210 146 Z" fill="${rgb(opt.paint[2])}"/><path d="M36 100 L132 100 L140 146 L30 146 Q26 118 36 100Z" fill="${rgb(opt.paint[2])}"/>
      <rect x="30" y="142" width="266" height="12" rx="4" fill="#222"/><rect x="92" y="84" width="86" height="14" rx="6" fill="#c9ac84"/><rect x="88" y="44" width="16" height="50" rx="6" fill="#c9ac84"/>
      <path d="M232 92 L244 50" stroke="#ddd" stroke-width="3" opacity=".7"/><circle cx="252" cy="70" r="11" fill="none" stroke="#111" stroke-width="4"/>
      <rect x="40" y="56" width="22" height="48" rx="7" fill="${rgb(CSETS[progSet()].col)}"/>
      <rect x="282" y="112" width="12" height="7" rx="2" fill="#fff8d0"/><rect x="31" y="108" width="6" height="8" fill="#d22"/>
      ${[78, 250].map(x => `<circle cx="${x}" cy="150" r="27" fill="#0b0b0c"/><circle cx="${x}" cy="150" r="17" fill="${rgb(opt.rims[2])}"/><circle cx="${x}" cy="150" r="6" fill="#333"/>`).join('')}</svg>`;
    body.append(pv);
    for (const [k, title] of [['paint', 'Paint'], ['roof', 'Roof'], ['rims', 'Wheels'], ['horn', 'Horn']]) {
      const h = document.createElement('h3'); h.textContent = title; body.append(h);
      const row = document.createElement('div'); row.className = 'cartopts';
      for (const o of CART_OPTS[k]) {
        const ok = cartOptOk(k, o[0]), on = cur[k] === o[0], b = document.createElement('button');
        b.className = 'copt' + (on ? ' on' : '') + (ok ? '' : ' lk');
        const sw = document.createElement('i'); const col = k === 'roof' && o[0] === 'match' ? opt.paint[2] : o[2];
        if (col) { sw.style.background = rgb(col); if (o[4] === 3) sw.style.background = `linear-gradient(135deg, ${rgb(col.map(v => v * .6))}, #fff 45%, ${rgb(col)})`; } else sw.textContent = '📯';
        const t = document.createElement('span'); t.textContent = ok ? o[1] : '🔒 Lv ' + o[3]; b.append(sw, t);
        b.title = o[1] + (ok ? '' : ' (reach level ' + o[3] + ')');
        b.onclick = () => { if (!ok) { toast('Level ' + o[3], 'Reach level ' + o[3] + ' for ' + o[1], 1600); return; } PROG.p.cart[k] = o[0]; progSave(); if (k === 'horn') hornPlay(o[0]); else SFX.click(); clubhouse('cart'); };
        row.append(b);
      }
      body.append(row);
    }
    const tip = document.createElement('p'); tip.className = 'mut'; tip.textContent = 'Drive it on Paradise Palms, Oak Hollow and Red Rock Canyon. Friends see your cart in online games.'; body.append(tip);
  } else if (S.chTab === 'ach') {
    const n = ACH.filter(a => p.ach[a.id]).length; const hd = document.createElement('p'); hd.className = 'mut'; hd.textContent = n + ' of ' + ACH.length + ' earned'; body.append(hd);
    const g = document.createElement('div'); g.className = 'achg';
    for (const a of ACH) { const d = document.createElement('div'); d.className = 'achc' + (p.ach[a.id] ? ' got' : ''); d.innerHTML = '<span></span><div><b></b><small></small></div>'; d.children[0].textContent = p.ach[a.id] ? a.i : '🔒'; d.querySelector('b').textContent = a.n + (a.xp ? ' · ' + a.xp + ' XP' : ''); d.querySelector('small').textContent = a.d; g.append(d); }
    body.append(g);
  } else if (S.chTab === 'tr') {
    const hd = document.createElement('p'); hd.className = 'mut'; hd.textContent = 'The color of your shot tracer. Friends see it in online games too.'; body.append(hd);
    for (const [k, t] of Object.entries(TRACERS)) {
      const ok = tracerOk(k), on = progTracer() === k, row = document.createElement('div'); row.className = 'setc' + (on ? ' on' : '') + (ok ? '' : ' lock');
      const sw = document.createElement('div'); sw.className = 'setsw'; const c1 = t.glow(0, 0), c2 = t.core(.5, 0), c3 = t.glow(.9, 1.5); sw.style.background = `linear-gradient(90deg, rgb(${c1.map(v => Math.round(v * 255))}), rgb(${c2.map(v => Math.round(v * 255))}), rgb(${c3.map(v => Math.round(v * 255))}))`;
      const mid = document.createElement('div'); mid.className = 'setm'; const b0 = document.createElement('b'); b0.textContent = t.n; const sm = document.createElement('small'); sm.textContent = ok ? 'Unlocked' : '🔒 Reach level ' + t.lvl; mid.append(b0, sm);
      const b = document.createElement('button'); b.className = 'eq'; b.textContent = on ? 'Equipped' : ok ? 'Equip' : 'Locked'; b.disabled = on || !ok; b.onclick = () => { p.tr = k; progSave(); SFX.click(); clubhouse('tr'); };
      row.append(sw, mid, b); body.append(row);
    }
    const hd2 = document.createElement('p'); hd2.className = 'mut'; hd2.textContent = 'Locker room extras: new shirt and hat colors unlock at levels 5, 8, 11 and 15.'; body.append(hd2);
  } else if (S.chTab === 'stats') {
    const st = p.st, t = document.createElement('table'); t.className = 'sc';
    const rows = [['Rounds finished', st.rounds], ['Holes played', st.holes], ['Birdies', st.birdies], ['Eagles', st.eagles], ['Holes in one', st.aces], ['Pars', st.pars], ['Longest drive', st.longDrive ? st.longDrive + ' yds' : '—'], ['Longest putt holed', st.longPutt ? st.longPutt + ' ft' : '—'], ['Realistic rounds', st.real], ['Online rounds', st.online], ['Distance driven in carts', st.driven ? (st.driven / 1000).toFixed(2) + ' km' : '—'], ['Top cart speed', st.topMph ? st.topMph + ' mph' : '—']];
    for (const [k, v] of rows) { const r = t.insertRow(); r.insertCell().textContent = k; r.insertCell().textContent = v; }
    body.append(t);
    const h = document.createElement('h3'); h.textContent = 'Best scores'; body.append(h);
    const t2 = document.createElement('table'); t2.className = 'sc';
    for (const n of NINE()) { const r = t2.insertRow(); r.insertCell().textContent = n + (HARD.includes(n) ? ' (hard)' : ''); r.insertCell().textContent = st.best[n] != null ? toPar(st.best[n]) : '—'; r.insertCell().textContent = st.done[n] ? st.done[n] + '×' : ''; }
    body.append(t2);
  } else if (S.chTab === 'top') {
    const msg = document.createElement('p'); msg.className = 'mut'; msg.textContent = 'Loading…'; body.append(msg);
    fetch(`${FBR.db}/golf.json`).then(r => r.ok ? r.json() : null).then(d => {
      if (S.chTab !== 'top') return;
      const list = Object.entries(d || {}).filter(([, v]) => v && typeof v.xp === 'number').map(([id, v]) => ({ id, n: String(v.n || '?'), xp: v.xp, a: v.ach ? Object.keys(v.ach).length : 0, set: v.set })).sort((x, y) => y.xp - x.xp).slice(0, 25);
      msg.textContent = list.length ? 'Highest levels in the arcade' : 'Nobody on the board yet. Sign in and play a round to be first.';
      const t = document.createElement('table'); t.className = 'sc rec';
      list.forEach((r, i) => { const row = t.insertRow(); if (PROG.acct && r.id === PROG.acct.id) row.className = 'me'; row.insertCell().textContent = i + 1; row.insertCell().textContent = r.n; row.insertCell().textContent = 'Lv ' + levelOf(r.xp).lvl; row.insertCell().textContent = r.a + ' 🏆'; row.insertCell().textContent = CSETS[r.set] ? CSETS[r.set].n : ''; });
      body.append(t);
    }).catch(() => { msg.textContent = 'Couldn’t load the board. Check your connection.'; });
  }
  const foot = $('chFoot'); foot.textContent = PROG.acct ? 'Signed in as ' + PROG.acct.name + '. Your progress saves to your arcade account.' : 'Progress saves on this device. Sign in with your racer name and PIN to keep it on your account and use it on any computer.';
  $('chSign').textContent = PROG.acct ? 'Sign out' : 'Sign in';
  $('chSign').onclick = () => { if (PROG.acct) { recSignOut(); acctRow(); clubhouse(); } else recSignUI(() => { acctRow(); clubhouse(); }); };
  $('chClose').onclick = () => { o.classList.add('hide'); if (S.phase === 'menu') { progMenu(); buildMenu(); } };
}
window.__golf.PROG = PROG; window.__golf.progSet = progSet;
window.__golf.fx = { burst, fireworks, ripple, FX3 };
