// ===== course.js : holes, terrain, surfaces, trees =====
const WATER = -0.5, M2Y = 1.09361;
const S_ROUGH = 0, S_FAIR = 1, S_GREEN = 2, S_FRINGE = 3, S_SAND = 4, S_WATER = 5, S_TEE = 6, S_OB = 7;
const SURF_NAME = ['Rough', 'Fairway', 'Green', 'Fringe', 'Bunker', 'Water', 'Tee box', 'Out of bounds'];
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function sstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  let t = l ? ((px - ax) * dx + (pz - az) * dz) / l : 0; t = clamp(t, 0, 1);
  const x = ax + dx * t - px, z = az + dz * t - pz; return Math.sqrt(x * x + z * z);
}

const STYLES = {
  classic: { rough: '#3b7428', cut: '#468a30', fair: '#5ca73a', tee: '#60b03f', fringe: '#55a537', green: '#5fb444', sand: '#ead8a6', sandRim: '#cdb985', mud: '#4c5a32', mot: ['rgba(25,70,18,.16)', 'rgba(110,150,50,.10)'],
    trees: [[0, .6], [1, .4]], max: 520, dens: 1, bunkerD: .75, mtn: [.38, .52, .5], far: [.24, .40, .2] },
  links: { rough: '#8c9a4c', cut: '#7a9c45', fair: '#78ae46', tee: '#7cb44a', fringe: '#6aa944', green: '#66b649', sand: '#eadfb6', sandRim: '#b9a774', mud: '#55603a', mot: ['rgba(150,140,70,.22)', 'rgba(60,90,30,.16)'],
    trees: [[1, .5], [0, .3], [4, .2]], max: 130, dens: .35, bunkerD: 1.15, ocean: true, mtn: [.42, .5, .52], far: [.5, .55, .4], deep: [.05, .22, .32] },
  desert: { rough: '#c09a68', cut: '#9aa058', fair: '#5eae3f', tee: '#62b244', fringe: '#55a83b', green: '#5ab846', sand: '#f0dcae', sandRim: '#c8a676', waste: '#dcc08e', mud: '#6b5a3a', mot: ['rgba(150,90,50,.18)', 'rgba(240,210,160,.14)'],
    trees: [[3, .5], [4, .25], [2, .15], [1, .1]], max: 300, dens: .7, bunkerD: .7, mesa: true, mtn: [.72, .38, .24], far: [.66, .48, .32], deep: [.06, .28, .3] },
  redwood: { rough: '#3c6a2a', cut: '#487c32', fair: '#5a9c3b', tee: '#5ea43f', fringe: '#519e39', green: '#56ac43', sand: '#e0cfa0', sandRim: '#b8a271', mud: '#3a3c28', duff: '#4b3b25', mot: ['rgba(80,50,22,.26)', 'rgba(25,65,22,.2)'],
    trees: [[5, .82], [0, .18]], max: 400, dens: 1.05, bunkerD: .8, redwood: true, ferns: 650, fogMul: 1.8, fogTint: [.56, .65, .6], windMul: .45, mtn: [.28, .4, .36], far: [.16, .28, .15], deep: [.05, .18, .18] },
  highland: { rough: '#6f6a44', cut: '#6f8a3c', fair: '#5f9c3a', tee: '#64a43e', fringe: '#579c38', green: '#55aa42', sand: '#e2d3a4', sandRim: '#a8946a', mud: '#3f4430', mot: ['rgba(122,72,118,.30)', 'rgba(60,78,34,.22)'],
    trees: [[0, .3], [6, .45], [4, .25]], max: 320, dens: .85, bunkerD: 1.1, heather: true, walls: true, fogMul: 1.35, fogTint: [.7, .72, .76], windMul: 1.3, mtn: [.34, .36, .4], far: [.34, .3, .26], deep: [.05, .14, .18], tuft: [[.42, .3, .38], [.5, .48, .26]] },
  alpine: { rough: '#4d7833', cut: '#56873a', fair: '#62a83f', tee: '#66ad42', fringe: '#5aa63b', green: '#58b246', sand: '#e6dcc0', sandRim: '#b3a685', mud: '#3c4a3a', mot: ['rgba(30,70,30,.2)', 'rgba(140,150,90,.12)'],
    trees: [[0, .8], [4, .2]], max: 520, dens: 1.15, bunkerD: .85, snow: true, fogMul: .75, fogTint: [.78, .84, .92], windMul: 1.1, mtn: [.4, .44, .5], far: [.28, .36, .26], deep: [.08, .34, .42], tuft: [[.3, .45, .2], [.36, .5, .22]] },
  resort: { rough: '#4a9a3a', cut: '#52a840', fair: '#62c04a', tee: '#66c64e', fringe: '#5cbc48', green: '#64c853', sand: '#f6f0de', sandRim: '#d8ccaa', mud: '#3f5a3a', mot: ['rgba(30,90,30,.14)', 'rgba(170,210,90,.10)'],
    trees: [[2, .6], [1, .4]], max: 340, dens: .85, bunkerD: .8, fogMul: .8, fogTint: [.78, .9, .95], windMul: .9, mtn: [.3, .48, .36], far: [.24, .42, .24], deep: [.04, .4, .46], teeCol: [.95, .45, .1], tuft: [[.32, .6, .24], [.42, .7, .3]] },
  autumn: { rough: '#4c7a2c', cut: '#57893a', fair: '#62a63c', tee: '#66ab40', fringe: '#5aa23a', green: '#5db244', sand: '#ead8a6', sandRim: '#c7b07e', mud: '#4a4f30', mot: ['rgba(140,90,30,.16)', 'rgba(30,70,20,.14)'],
    trees: [[1, .68], [0, .32]], max: 560, dens: 1.15, bunkerD: .75, autumn: true, mtn: [.46, .44, .56], far: [.4, .38, .22], deep: [.06, .2, .26] },
};
// +z runs from tee to green. +x is the golfer's LEFT when facing the green.
const HOLES = [
  { name: 'Opening Drive', par: 4, tee: 0, teeH: 5, greenH: 2, hills: 2.5,
    fw: [[0, 55, 28], [3, 150, 32], [7, 240, 32], [9, 290, 26], [8, 312, 22]],
    green: { x: 8, z: 332, rx: 13, rz: 16, rot: .15, sx: .010, sz: -.018, bump: .22 }, pin: [5, 336],
    bunkers: [[-13, 238, 6], [25, 262, 7], [-11, 322, 4.5], [27, 342, 4.5]], ponds: [] },
  { name: 'The Pond', par: 3, tee: 0, teeH: 7, greenH: 1, hills: 1.2,
    fw: [[2, 120, 18], [4, 134, 22]],
    green: { x: 4, z: 152, rx: 12, rz: 11, rot: -.2, sx: -.012, sz: .015, bump: .18 }, pin: [7, 155],
    bunkers: [[21, 163, 4.5], [-13, 162, 4]], ponds: [[0, 88, 24, 21]] },
  { name: 'Dogleg Right', par: 4, tee: 0, teeH: 0, greenH: 6, hills: 2,
    fw: [[0, 55, 28], [0, 190, 32], [-14, 245, 30], [-50, 290, 28], [-80, 318, 22]],
    green: { x: -98, z: 336, rx: 14, rz: 13, rot: .7, sx: .016, sz: -.008, bump: .2 }, pin: [-101, 333],
    bunkers: [[24, 228, 8], [-66, 344, 4.5], [-86, 357, 4]], ponds: [] },
  { name: 'Long Five', par: 5, tee: 0, teeH: 3, greenH: 3, hills: 2.5,
    fw: [[0, 55, 30], [8, 200, 34], [20, 290, 30], [22, 325, 30], [18, 380, 28], [6, 450, 26], [2, 478, 24]],
    green: { x: 0, z: 505, rx: 15, rz: 18, rot: 0, sx: -.01, sz: -.02, bump: .25 }, pin: [-4, 512],
    bunkers: [[-16, 235, 7], [42, 285, 6], [12, 430, 5], [-22, 500, 5], [22, 512, 5], [0, 531, 4]], ponds: [[18, 352, 45, 9]] },
  { name: 'Island', par: 3, tee: 0, teeH: 3, greenH: 1, hills: 1,
    fw: [],
    green: { x: 0, z: 132, rx: 11, rz: 9.5, rot: .3, sx: .01, sz: -.012, bump: .12 }, pin: [3, 134],
    bunkers: [[-12, 141, 2.5]], ponds: [[0, 128, 36, 32]] },
  { name: 'The Ridge', par: 4, tee: 0, teeH: 2, greenH: 9, hills: 2.5,
    fw: [[0, 55, 28], [-8, 170, 30], [-14, 225, 22], [-6, 280, 26], [6, 318, 22]],
    green: { x: 10, z: 340, rx: 13, rz: 14, rot: -.2, sx: .012, sz: .022, bump: .3 }, pin: [12, 346],
    bunkers: [[-12, 205, 6], [-7, 330, 4.5], [30, 344, 5], [13, 362, 4]], ponds: [] },
  { name: 'Lakeside', par: 4, tee: 0, teeH: 3, greenH: 2, hills: 1.5,
    fw: [[0, 50, 26], [6, 140, 28], [8, 220, 26], [4, 262, 20]],
    green: { x: 0, z: 290, rx: 12, rz: 13, rot: .1, sx: -.015, sz: .008, bump: .2 }, pin: [-3, 294],
    bunkers: [[-11, 270, 4.5], [13, 276, 4]], ponds: [[50, 165, 22, 105]] },
  { name: 'The Valley', par: 3, tee: 0, teeH: 15, greenH: 0, hills: 1.5,
    fw: [[-3, 140, 20], [-5, 168, 24]],
    green: { x: -6, z: 190, rx: 15, rz: 13, rot: .4, sx: .014, sz: .01, bump: .22 }, pin: [-10, 193],
    bunkers: [[-28, 184, 6], [14, 178, 5], [-4, 212, 4]], ponds: [] },
  { name: 'Home', par: 5, tee: 0, teeH: 4, greenH: 2, hills: 2.2,
    fw: [[0, 55, 30], [-6, 210, 32], [4, 320, 30], [-4, 410, 24], [-6, 440, 20]],
    green: { x: -4, z: 470, rx: 14, rz: 16, rot: -.15, sx: .012, sz: .016, bump: .25 }, pin: [-1, 475],
    bunkers: [[-26, 300, 7], [-26, 462, 5], [-12, 494, 4.5]], ponds: [[28, 446, 22, 18]] },
  // ---- Coastal Links ----
  { st: 'links', name: 'Sea Breeze', par: 4, tee: 0, teeH: 4, greenH: 2, hills: 3.5,
    fw: [[0, 50, 30], [-4, 150, 32], [-10, 240, 30], [-12, 300, 26]],
    green: { x: -14, z: 328, rx: 13, rz: 15, rot: .2, sx: -.012, sz: .014, bump: .25 }, pin: [-12, 332],
    bunkers: [[6, 232, 3.2], [-24, 250, 3], [2, 318, 3], [-33, 334, 3.5]], ponds: [[-136, 200, 80, 320]], props: [] },
  { st: 'links', name: 'Cliffside', par: 3, tee: 0, teeH: 8, greenH: 3, hills: 2.5,
    fw: [[-6, 128, 18], [-7, 142, 22]],
    green: { x: -8, z: 160, rx: 12, rz: 11, rot: .3, sx: .015, sz: -.01, bump: .2 }, pin: [-6, 163],
    bunkers: [[8, 170, 3], [-24, 148, 3]], ponds: [[-10, 88, 40, 22], [-165, 150, 72, 280]], props: [] },
  { st: 'links', name: 'Dune Run', par: 5, tee: 0, teeH: 3, greenH: 3, hills: 4,
    fw: [[0, 50, 30], [10, 180, 32], [20, 280, 30], [10, 370, 28], [0, 440, 26], [-2, 465, 24]],
    green: { x: -4, z: 490, rx: 14, rz: 17, rot: 0, sx: .01, sz: -.018, bump: .3 }, pin: [-6, 496],
    bunkers: [[30, 190, 3], [-12, 270, 3.2], [34, 290, 3], [8, 360, 3], [-8, 375, 3], [-23, 482, 3], [15, 502, 3]], ponds: [[-125, 250, 75, 420]], props: [] },
  { st: 'links', name: 'Lighthouse', par: 4, tee: 0, teeH: 3, greenH: 4, hills: 3,
    fw: [[0, 50, 30], [0, 170, 32], [-15, 250, 30], [-35, 320, 26], [-45, 350, 22]],
    green: { x: -50, z: 372, rx: 13, rz: 14, rot: .5, sx: -.014, sz: .01, bump: .2 }, pin: [-52, 375],
    bunkers: [[18, 240, 3], [-30, 230, 3], [-36, 360, 3], [-69, 382, 3]], ponds: [[-180, 300, 88, 320]], props: [{ k: 'lh', x: -88, z: 420 }] },
  { st: 'links', name: 'Rocky Point', par: 3, tee: 0, teeH: 6, greenH: 2, hills: 2.5,
    fw: [],
    green: { x: -30, z: 140, rx: 11, rz: 10, rot: -.3, sx: -.012, sz: -.01, bump: .15 }, pin: [-28, 142],
    bunkers: [[-14, 132, 3], [-22, 156, 2.8]], ponds: [[-150, 150, 95, 200]], props: [] },
  { st: 'links', name: 'Fescue', par: 4, tee: 0, teeH: 3, greenH: 5, hills: 3.5,
    fw: [[0, 50, 26], [6, 160, 28], [0, 250, 26], [-6, 320, 22]],
    green: { x: -6, z: 345, rx: 12, rz: 15, rot: -.1, sx: .012, sz: .02, bump: .3 }, pin: [-4, 350],
    bunkers: [[16, 170, 2.8], [-10, 175, 2.8], [18, 255, 3], [-16, 262, 3], [6, 330, 2.6], [-23, 340, 3]], ponds: [[-122, 180, 62, 280]], props: [] },
  { st: 'links', name: 'Gull’s Nest', par: 4, tee: 0, teeH: 2, greenH: 4, hills: 3,
    fw: [[0, 50, 30], [0, 190, 32], [18, 260, 30], [45, 320, 26], [58, 350, 22]],
    green: { x: 66, z: 375, rx: 13, rz: 14, rot: -.5, sx: .014, sz: -.012, bump: .2 }, pin: [68, 378],
    bunkers: [[-16, 220, 3], [30, 230, 3], [50, 363, 3], [82, 385, 3]], ponds: [[0, 320, 13, 11], [-165, 200, 70, 320]], props: [] },
  { st: 'links', name: 'Wind Tunnel', par: 3, tee: 0, teeH: 5, greenH: 3, hills: 3.5,
    fw: [[2, 140, 20], [3, 163, 24]],
    green: { x: 4, z: 185, rx: 14, rz: 12, rot: .2, sx: -.01, sz: .012, bump: .2 }, pin: [6, 188],
    bunkers: [[-13, 175, 3], [22, 190, 3], [2, 202, 2.8]], ponds: [[-128, 150, 70, 260]], props: [] },
  { st: 'links', name: 'Homeward', par: 5, tee: 0, teeH: 4, greenH: 3, hills: 3.5,
    fw: [[0, 50, 32], [-8, 190, 32], [-20, 300, 30], [-14, 400, 26], [-6, 460, 24], [-4, 480, 22]],
    green: { x: -2, z: 505, rx: 15, rz: 17, rot: .1, sx: -.012, sz: .018, bump: .3 }, pin: [0, 510],
    bunkers: [[10, 195, 3], [-30, 205, 3], [-4, 300, 3.2], [-30, 395, 3], [12, 420, 3], [-21, 498, 3], [17, 513, 3]], ponds: [[-152, 260, 80, 430]], props: [{ k: 'lh', x: -95, z: 560 }] },
  // ---- Desert Canyon ----
  { st: 'desert', name: 'Mirage', par: 4, tee: 0, teeH: 4, greenH: 2, hills: 2.5,
    fw: [[0, 55, 30], [4, 160, 30], [0, 250, 28], [-4, 305, 24]],
    green: { x: -4, z: 330, rx: 13, rz: 15, rot: .1, sx: .01, sz: -.016, bump: .22 }, pin: [-2, 334],
    bunkers: [[16, 262, 5], [-22, 318, 4.5]], ponds: [], waste: [[-30, 120, 22, 60, .1], [34, 220, 20, 50, -.1], [-2, 24, 14, 9, 0]] },
  { st: 'desert', name: 'Oasis', par: 3, tee: 0, teeH: 6, greenH: 1, hills: 1.5,
    fw: [[4, 126, 18], [5, 136, 22]],
    green: { x: 6, z: 152, rx: 12, rz: 11, rot: -.2, sx: -.012, sz: .014, bump: .18 }, pin: [8, 155],
    bunkers: [[22, 162, 4], [-10, 160, 4]], ponds: [[4, 95, 26, 24]], waste: [[-34, 60, 18, 40, 0], [44, 120, 16, 30, 0]] },
  { st: 'desert', name: 'Canyon Bend', par: 4, tee: 0, teeH: 2, greenH: 6, hills: 2.5,
    fw: [[0, 55, 28], [0, 180, 30], [20, 250, 28], [50, 300, 26], [70, 330, 22]],
    green: { x: 82, z: 352, rx: 13, rz: 13, rot: -.6, sx: .012, sz: .01, bump: .2 }, pin: [84, 355],
    bunkers: [[-18, 215, 5], [60, 345, 4], [98, 370, 4]], ponds: [], waste: [[36, 195, 24, 34, .3]] },
  { st: 'desert', name: 'Sidewinder', par: 5, tee: 0, teeH: 3, greenH: 4, hills: 3,
    fw: [[0, 55, 30], [15, 190, 32], [0, 280, 30], [-20, 360, 28], [-10, 440, 26], [-4, 480, 22]],
    green: { x: 0, z: 510, rx: 15, rz: 17, rot: 0, sx: -.01, sz: -.02, bump: .28 }, pin: [-3, 515],
    bunkers: [[34, 200, 6], [-20, 290, 5], [-38, 370, 5], [-20, 500, 5], [20, 520, 4.5]], ponds: [], waste: [[-28, 180, 16, 50, 0], [26, 340, 18, 60, 0], [-32, 460, 14, 30, 0]] },
  { st: 'desert', name: 'Saguaro', par: 3, tee: 0, teeH: 7, greenH: 2, hills: 2,
    fw: [[-6, 138, 20], [-7, 156, 24]],
    green: { x: -8, z: 175, rx: 14, rz: 12, rot: .3, sx: .012, sz: .012, bump: .2 }, pin: [-10, 178],
    bunkers: [[-29, 168, 5], [10, 165, 4.5], [-6, 193, 4]], ponds: [], waste: [[-4, 88, 30, 38, 0]] },
  { st: 'desert', name: 'Dry Lake', par: 4, tee: 0, teeH: 3, greenH: 3, hills: 2,
    fw: [[0, 55, 28], [-6, 170, 30], [-4, 260, 28], [2, 325, 22]],
    green: { x: 4, z: 350, rx: 12, rz: 14, rot: .1, sx: -.014, sz: .016, bump: .25 }, pin: [2, 355],
    bunkers: [[18, 265, 5], [-12, 340, 4], [20, 358, 4]], ponds: [[-46, 250, 18, 40, .15]], waste: [[30, 150, 18, 50, 0]] },
  { st: 'desert', name: 'Mesa', par: 4, tee: 0, teeH: 2, greenH: 10, hills: 2,
    fw: [[0, 55, 26], [4, 150, 28], [2, 240, 26], [0, 290, 20]],
    green: { x: 0, z: 315, rx: 12, rz: 13, rot: 0, sx: 0, sz: -.022, bump: .25 }, pin: [2, 320],
    bunkers: [[-14, 300, 4], [16, 304, 4]], ponds: [], waste: [[-30, 180, 18, 70, 0], [30, 120, 16, 50, 0]] },
  { st: 'desert', name: 'Scorpion', par: 3, tee: 0, teeH: 9, greenH: 2, hills: 2,
    fw: [[4, 162, 22], [5, 180, 24]],
    green: { x: 6, z: 200, rx: 15, rz: 13, rot: -.2, sx: -.01, sz: .01, bump: .22 }, pin: [9, 204],
    bunkers: [[26, 190, 5], [0, 218, 4]], ponds: [[-20, 150, 16, 14]], waste: [[20, 90, 22, 40, 0]] },
  { st: 'desert', name: 'Sunset Strip', par: 5, tee: 0, teeH: 4, greenH: 2, hills: 2.5,
    fw: [[0, 55, 32], [-6, 200, 32], [4, 320, 30], [0, 410, 24], [-4, 440, 20]],
    green: { x: -6, z: 475, rx: 14, rz: 15, rot: -.2, sx: .012, sz: .016, bump: .25 }, pin: [-4, 480],
    bunkers: [[-28, 320, 5], [-26, 470, 4.5], [-14, 496, 4]], ponds: [[24, 452, 20, 18]], waste: [[36, 250, 16, 60, 0], [-36, 380, 14, 40, 0]] },
  // ---- Autumn Lakes ----
  { st: 'autumn', name: 'Maple Lane', par: 4, tee: 0, teeH: 4, greenH: 3, hills: 2.5,
    fw: [[0, 55, 28], [2, 160, 30], [6, 250, 28], [4, 310, 24]],
    green: { x: 4, z: 338, rx: 13, rz: 15, rot: .1, sx: -.012, sz: .016, bump: .22 }, pin: [6, 342],
    bunkers: [[-14, 245, 5], [22, 328, 4.5]], ponds: [], creeks: [{ w: 7, pts: [[-90, 185], [-30, 200], [10, 196], [50, 206], [100, 195]] }] },
  { st: 'autumn', name: 'Lily Pad', par: 3, tee: 0, teeH: 5, greenH: 1, hills: 1.5,
    fw: [[1, 118, 16], [2, 130, 20]],
    green: { x: 2, z: 145, rx: 12, rz: 10, rot: -.2, sx: .012, sz: -.012, bump: .16 }, pin: [4, 148],
    bunkers: [[-14, 152, 3.5], [19, 138, 3.5]], ponds: [[0, 85, 30, 26]] },
  { st: 'autumn', name: 'Copper Bend', par: 4, tee: 0, teeH: 1, greenH: 5, hills: 2,
    fw: [[0, 55, 28], [0, 180, 30], [-18, 250, 28], [-50, 305, 26], [-70, 335, 22]],
    green: { x: -84, z: 358, rx: 13, rz: 13, rot: .6, sx: .012, sz: -.01, bump: .2 }, pin: [-86, 356],
    bunkers: [[22, 225, 5], [-62, 368, 4], [-98, 374, 4]], ponds: [[-52, 205, 20, 26, .3]] },
  { st: 'autumn', name: 'Harvest', par: 5, tee: 0, teeH: 3, greenH: 3, hills: 2.5,
    fw: [[0, 55, 30], [10, 200, 32], [20, 300, 30], [12, 390, 28], [0, 460, 26], [-2, 485, 22]],
    green: { x: -2, z: 515, rx: 15, rz: 17, rot: 0, sx: .01, sz: -.018, bump: .28 }, pin: [-5, 520],
    bunkers: [[-14, 210, 6], [36, 290, 5], [-23, 503, 5], [21, 521, 4.5]], ponds: [[38, 470, 13, 18]], creeks: [{ w: 8, pts: [[-90, 318], [-30, 330], [30, 322], [100, 336]] }] },
  { st: 'autumn', name: 'Reflection', par: 3, tee: 0, teeH: 6, greenH: 1, hills: 1.5,
    fw: [[-6, 146, 16], [-6, 154, 20]],
    green: { x: -6, z: 167, rx: 13, rz: 11, rot: .3, sx: -.012, sz: .012, bump: .2 }, pin: [-8, 170],
    bunkers: [[12, 175, 4], [-23, 177, 3.5]], ponds: [[-4, 100, 32, 34]] },
  { st: 'autumn', name: 'Timber', par: 4, tee: 0, teeH: 2, greenH: 4, hills: 2, tight: true,
    fw: [[0, 55, 24], [4, 160, 26], [2, 250, 24], [0, 300, 20]],
    green: { x: 0, z: 325, rx: 12, rz: 13, rot: 0, sx: .012, sz: .018, bump: .25 }, pin: [2, 330],
    bunkers: [[-15, 313, 4], [16, 316, 4]], ponds: [] },
  { st: 'autumn', name: 'Golden Pond', par: 4, tee: 0, teeH: 3, greenH: 2, hills: 2,
    fw: [[0, 55, 28], [-4, 170, 30], [0, 260, 28], [6, 320, 24]],
    green: { x: 8, z: 350, rx: 13, rz: 14, rot: -.15, sx: -.014, sz: .012, bump: .22 }, pin: [6, 354],
    bunkers: [[20, 262, 5], [26, 358, 4]], ponds: [[-36, 296, 18, 46]] },
  { st: 'autumn', name: 'The Falls', par: 3, tee: 0, teeH: 16, greenH: 1, hills: 1.5,
    fw: [[2, 168, 22], [3, 182, 24]],
    green: { x: 4, z: 200, rx: 15, rz: 13, rot: .2, sx: .012, sz: .01, bump: .22 }, pin: [6, 203],
    bunkers: [[-17, 195, 5], [24, 207, 4.5]], ponds: [], creeks: [{ w: 7, pts: [[-80, 148], [-20, 158], [30, 154], [90, 160]] }] },
  { st: 'autumn', name: 'Lakeview', par: 5, tee: 0, teeH: 4, greenH: 2, hills: 2.5,
    fw: [[0, 55, 32], [-6, 200, 32], [2, 320, 30], [0, 410, 26], [-4, 450, 22]],
    green: { x: -2, z: 478, rx: 14, rz: 16, rot: -.1, sx: -.012, sz: .016, bump: .25 }, pin: [0, 482],
    bunkers: [[-24, 320, 6], [-22, 470, 4.5], [16, 492, 4]], ponds: [[46, 400, 24, 90]] },
  // ---- Redwood Grove ----
  { st: 'redwood', name: 'Cathedral', par: 4, tee: 0, teeH: 8, greenH: 5, hills: 3, tight: true,
    fw: [[0, 55, 28], [3, 170, 30], [0, 280, 28], [-3, 335, 24]],
    green: { x: -3, z: 362, rx: 13, rz: 15, rot: .1, sx: -.012, sz: .018, bump: .22, tier: [1.4, .55] }, pin: [-5, 369],
    bunkers: [[15, 282, 4.5], [-19, 352, 4]], ponds: [] },
  { st: 'redwood', name: 'Fern Gully', par: 3, tee: 0, teeH: 24, greenH: 5, hills: 2,
    fw: [[3, 136, 18], [4, 148, 22]],
    green: { x: 4, z: 166, rx: 13, rz: 11, rot: -.2, sx: .012, sz: -.014, bump: .2 }, pin: [7, 169],
    bunkers: [[-13, 176, 4], [21, 158, 3.5]], ponds: [],
    ravines: [{ w: 34, d: 12, pts: [[-160, 86], [-40, 96], [40, 90], [160, 100]] }], creeks: [{ w: 7, pts: [[-160, 86], [-40, 96], [40, 90], [160, 100]] }] },
  { st: 'redwood', name: 'Giant’s Gate', par: 4, tee: 0, teeH: 4, greenH: 7, hills: 3,
    fw: [[0, 55, 30], [0, 180, 32], [0, 300, 30], [4, 352, 24]],
    green: { x: 6, z: 382, rx: 13, rz: 14, rot: -.15, sx: .012, sz: .02, bump: .26 }, pin: [8, 387],
    bunkers: [[-16, 300, 4.5], [-12, 370, 4], [25, 391, 4]], ponds: [],
    giants: [[-13.5, 248, 2.8, 84], [13.5, 252, 2.7, 80]] },
  { st: 'redwood', name: 'The Ravine', par: 5, tee: 0, teeH: 10, greenH: 12, hills: 3,
    fw: [[0, 55, 30], [6, 200, 32], [10, 288, 28], null, [8, 380, 28], [2, 470, 26], [0, 505, 22]],
    green: { x: -2, z: 535, rx: 15, rz: 17, rot: 0, sx: .01, sz: -.02, bump: .3, tier: [1.57, .6] }, pin: [-4, 541],
    bunkers: [[-14, 470, 4.5], [-24, 526, 4.5], [17, 545, 4]], ponds: [],
    ravines: [{ w: 36, d: 15, pts: [[-170, 322], [-40, 336], [40, 330], [170, 344]] }], creeks: [{ w: 8, pts: [[-170, 322], [-40, 336], [40, 330], [170, 344]] }] },
  { st: 'redwood', name: 'Mist Falls', par: 3, tee: 0, teeH: 32, greenH: 3, hills: 2,
    fw: [[-4, 156, 20], [-3, 178, 22]],
    green: { x: -2, z: 202, rx: 15, rz: 13, rot: .25, sx: -.012, sz: .012, bump: .24 }, pin: [-5, 206],
    bunkers: [[-25, 194, 5], [-6, 223, 4]], ponds: [[22, 176, 15, 13]] },
  { st: 'redwood', name: 'Big Basin', par: 4, tee: 0, teeH: 6, greenH: 9, hills: 3,
    fw: [[0, 55, 28], [0, 190, 30], [-20, 265, 28], [-60, 320, 26], [-86, 350, 22]],
    green: { x: -101, z: 373, rx: 14, rz: 13, rot: .7, sx: .014, sz: -.01, bump: .22 }, pin: [-103, 370],
    bunkers: [[22, 240, 5], [-80, 389, 4], [-116, 392, 4]], ponds: [[-58, 226, 22, 28, .4]] },
  { st: 'redwood', name: 'The Ancient One', par: 4, tee: 0, teeH: 5, greenH: 6, hills: 2.5,
    fw: [[0, 55, 30], [0, 170, 38], [0, 290, 36], [0, 330, 24]],
    green: { x: 0, z: 356, rx: 13, rz: 14, rot: 0, sx: .012, sz: .016, bump: .26, tier: [-.6, .5] }, pin: [3, 361],
    bunkers: [[-17, 345, 4], [21, 353, 4]], ponds: [],
    giants: [[0, 232, 3.4, 92]] },
  { st: 'redwood', name: 'Canopy Drop', par: 5, tee: 0, teeH: 34, greenH: 4, hills: 3,
    fw: [[0, 55, 30], [-12, 200, 32], [0, 320, 30], [16, 410, 28], [8, 470, 24], [4, 496, 22]],
    green: { x: 2, z: 524, rx: 15, rz: 16, rot: .1, sx: -.012, sz: .016, bump: .28 }, pin: [0, 530],
    bunkers: [[-26, 320, 5], [32, 400, 5], [-20, 518, 4.5], [22, 534, 4]], ponds: [],
    creeks: [{ w: 7, pts: [[-150, 452], [-30, 462], [50, 452], [160, 460]] }] },
  { st: 'redwood', name: 'Coast View', par: 4, tee: 0, teeH: 6, greenH: 16, hills: 3, ocean: true,
    fw: [[0, 55, 30], [4, 180, 32], [0, 300, 28], [-2, 382, 24]],
    green: { x: -2, z: 412, rx: 14, rz: 13, rot: -.1, sx: -.01, sz: -.018, bump: .22 }, pin: [0, 416],
    bunkers: [[-18, 398, 4], [16, 424, 4]], ponds: [[0, 572, 320, 110]] },

  // ---- Thornwick Highlands (hard) ----
  { st: 'highland', name: 'Heather Gate', par: 4, tee: 0, teeH: 3, greenH: 7, hills: 3, tight: true, gfast: .86,
    fw: [[0, 55, 24], [2, 170, 24], [20, 235, 22], [60, 285, 20], [90, 318, 18]],
    green: { x: 108, z: 340, rx: 11, rz: 12, rot: -.6, sx: .014, sz: -.012, bump: .2, und: .06, tier: [-.6, .42] }, pin: [113, 342.5],
    bunkers: [[-14, 242, 5], [95, 354, 3.5], [123, 330, 3.5]], ponds: [], walls: [[[-60, 120], [-58, 230], [-30, 300], [30, 370]]] },
  { st: 'highland', name: 'The Burn', par: 4, tee: 0, teeH: 4, greenH: 5, hills: 3, gfast: .86,
    fw: [[0, 55, 24], [-2, 190, 24], [-25, 250, 22], [-70, 295, 20], [-95, 322, 18]],
    green: { x: -110, z: 345, rx: 11, rz: 11, rot: .7, sx: -.014, sz: .014, bump: .22, und: .06 }, pin: [-113, 342],
    bunkers: [[22, 215, 5], [-96, 360, 3.5], [-126, 331, 3.5]], ponds: [], creeks: [{ w: 6, pts: [[-160, 274], [-60, 264], [0, 236], [60, 222], [160, 214]] }] },
  { st: 'highland', name: 'Cairn', par: 3, tee: 0, teeH: 14, greenH: 6, hills: 2.5, gfast: .86,
    fw: [[2, 142, 16], [3, 150, 18]],
    green: { x: 4, z: 168, rx: 10, rz: 10, rot: .3, sx: .012, sz: -.014, bump: .18, und: .05, tier: [1.2, .45] }, pin: [2.5, 172],
    bunkers: [[-10, 176, 3.2], [17, 160, 3]], ponds: [],
    ravines: [{ w: 30, d: 10, pts: [[-160, 95], [-40, 105], [40, 100], [160, 110]] }], creeks: [{ w: 6, pts: [[-160, 95], [-40, 105], [40, 100], [160, 110]] }] },
  { st: 'highland', name: 'Long Moor', par: 5, tee: 0, teeH: 3, greenH: 6, hills: 3.5, gfast: .86,
    fw: [[0, 55, 26], [10, 190, 26], [40, 260, 24], [45, 330, 22], [20, 400, 22], [-10, 460, 20], [-14, 490, 18]],
    green: { x: -16, z: 518, rx: 12, rz: 13, rot: .15, sx: .012, sz: -.016, bump: .22, und: .06 }, pin: [-18, 523],
    bunkers: [[-12, 252, 5], [26, 446, 4], [-32, 510, 3.5], [0, 536, 3.5]], ponds: [[82, 300, 20, 40, .2]], walls: [[[-70, 300], [-60, 380], [-80, 450]]] },
  { st: 'highland', name: 'Crow\u2019s Nest', par: 4, tee: 0, teeH: 2, greenH: 15, hills: 3, gfast: .86,
    fw: [[0, 55, 24], [0, 170, 24], [-18, 225, 20], [-45, 262, 18]],
    green: { x: -60, z: 288, rx: 10, rz: 11, rot: .6, sx: -.012, sz: .02, bump: .2, und: .05 }, pin: [-62, 292],
    bunkers: [[18, 200, 4.5], [-47, 301, 3], [-75, 279, 3], [-67, 305, 2.8]], ponds: [] },
  { st: 'highland', name: 'Gorse Hollow', par: 3, tee: 0, teeH: 6, greenH: 4, hills: 2.5, gfast: .86,
    fw: [[0, 150, 18], [0, 172, 20]],
    green: { x: 0, z: 192, rx: 12, rz: 11, rot: -.2, sx: .012, sz: .012, bump: .22, und: .06 }, pin: [-3, 196],
    bunkers: [[-17.8, 188.8, 4], [16, 198, 3.5], [2, 210, 3]], ponds: [[-28, 112, 16, 13]] },
  { st: 'highland', name: 'Kingfisher', par: 4, tee: 0, teeH: 3, greenH: 4, hills: 2.5, gfast: .86,
    fw: [[0, 55, 24], [0, 180, 24], [20, 240, 22], [55, 280, 20], [80, 305, 18]],
    green: { x: 96, z: 328, rx: 11, rz: 11, rot: -.6, sx: .012, sz: -.014, bump: .2, und: .06, tier: [2.2, .45] }, pin: [102.5, 330],
    bunkers: [[-15, 232, 5], [83, 341, 3.5], [111, 317, 3.5]], ponds: [[52, 205, 22, 30, .4]] },
  { st: 'highland', name: 'Wild Ridge', par: 5, tee: 0, teeH: 5, greenH: 8, hills: 3, gfast: .86,
    fw: [[0, 55, 26], [-4, 200, 26], [-20, 290, 24], null, [-55, 372, 22], [-90, 430, 20], [-110, 465, 18]],
    green: { x: -122, z: 490, rx: 12, rz: 12, rot: .6, sx: -.012, sz: .014, bump: .22, und: .06 }, pin: [-125, 494],
    bunkers: [[-42, 292, 4.5], [-110, 506, 3.5], [-137, 478, 3.5]], ponds: [],
    ravines: [{ w: 30, d: 12, pts: [[-170, 330], [-60, 336], [20, 322], [170, 330]] }], creeks: [{ w: 6, pts: [[-170, 330], [-60, 336], [20, 322], [170, 330]] }] },
  { st: 'highland', name: 'Laird\u2019s Return', par: 4, tee: 0, teeH: 2, greenH: 10, hills: 3, gfast: .86,
    fw: [[0, 55, 24], [6, 190, 24], [30, 260, 22], [60, 310, 20], [72, 340, 18]],
    green: { x: 80, z: 365, rx: 12, rz: 12, rot: -.4, sx: .012, sz: .018, bump: .22, und: .06, tier: [-.4, .45] }, pin: [84, 367.5],
    bunkers: [[-14, 252, 5], [64.5, 373.8, 3.5], [95, 356, 3.5], [81, 385, 3]], ponds: [], walls: [[[-50, 150], [-40, 260], [0, 330]]] },
  // ---- Summit Ridge (hard) ----
  { st: 'alpine', name: 'Base Camp', par: 4, tee: 0, teeH: 20, greenH: 4, hills: 3, gfast: .86,
    fw: [[0, 55, 24], [-2, 180, 24], [-25, 240, 22], [-65, 280, 20], [-92, 305, 18]],
    green: { x: -108, z: 328, rx: 11, rz: 11, rot: .7, sx: -.014, sz: .012, bump: .22, und: .06 }, pin: [-110, 325],
    bunkers: [[20, 225, 5], [-95, 341, 3.5], [-121, 314, 3.5]], ponds: [[-64, 218, 16, 20, .3]] },
  { st: 'alpine', name: 'Switchback', par: 5, tee: 0, teeH: 2, greenH: 18, hills: 3.5, gfast: .86,
    fw: [[0, 55, 26], [-10, 190, 26], [-40, 255, 24], [-44, 330, 22], null, [-20, 395, 22], [12, 440, 20], [20, 470, 18]],
    green: { x: 22, z: 498, rx: 12, rz: 12, rot: -.2, sx: .012, sz: .02, bump: .22, und: .06, tier: [1.6, .45] }, pin: [24, 503],
    bunkers: [[16, 252, 5], [-62, 322, 4], [8, 512, 3.5], [37, 489, 3.5]], ponds: [],
    ravines: [{ w: 26, d: 10, pts: [[-170, 358], [-60, 364], [40, 352], [170, 360]] }], creeks: [{ w: 6, pts: [[-170, 358], [-60, 364], [40, 352], [170, 360]] }] },
  { st: 'alpine', name: 'Glacier Lake', par: 3, tee: 0, teeH: 26, greenH: 3, hills: 2, gfast: .86,
    fw: [[2, 140, 16], [3, 148, 18]],
    green: { x: 4, z: 162, rx: 11, rz: 9.5, rot: .2, sx: .012, sz: -.012, bump: .18, und: .05 }, pin: [6, 164],
    bunkers: [[-10, 172, 3], [19, 155, 3]], ponds: [[0, 96, 30, 30]] },
  { st: 'alpine', name: 'Avalanche', par: 4, tee: 0, teeH: 6, greenH: 9, hills: 4, gfast: .86,
    fw: [[0, 55, 24], [2, 175, 24], [22, 235, 22], [60, 275, 20], [85, 300, 18]],
    green: { x: 100, z: 322, rx: 11, rz: 11, rot: -.7, sx: .014, sz: -.012, bump: .22, und: .06, tier: [2.4, .45] }, pin: [101.5, 329.5],
    bunkers: [[-16, 226, 5], [87, 337, 3.5], [115, 311, 3.5]], ponds: [] },
  { st: 'alpine', name: 'The Chute', par: 4, tee: 0, teeH: 18, greenH: 2, hills: 2.5, tight: true, gfast: .86,
    fw: [[0, 55, 20], [0, 180, 20], [2, 280, 18], [4, 320, 16]],
    green: { x: 4, z: 345, rx: 10, rz: 11, rot: 0, sx: .012, sz: -.018, bump: .2, und: .06 }, pin: [6, 349],
    bunkers: [[-9, 336, 3], [18.6, 340.6, 3], [4, 361, 3]], ponds: [] },
  { st: 'alpine', name: 'Eagle\u2019s Perch', par: 3, tee: 0, teeH: 38, greenH: 4, hills: 2.5, gfast: .86,
    fw: [[-4, 170, 20], [-5, 190, 22]],
    green: { x: -6, z: 212, rx: 12, rz: 11, rot: .3, sx: -.012, sz: .012, bump: .22, und: .06, tier: [.3, .45] }, pin: [-10, 216],
    bunkers: [[-24, 205, 4], [11, 221, 3.5]], ponds: [],
    ravines: [{ w: 40, d: 14, pts: [[-170, 110], [-40, 120], [40, 112], [170, 122]] }], creeks: [{ w: 6, pts: [[-170, 110], [-40, 120], [40, 112], [170, 122]] }] },
  { st: 'alpine', name: 'Crevasse', par: 5, tee: 0, teeH: 6, greenH: 8, hills: 3, gfast: .86,
    fw: [[0, 55, 26], [0, 200, 26], [-15, 280, 24], null, [-50, 362, 22], [-85, 420, 20], [-100, 455, 18]],
    green: { x: -112, z: 482, rx: 12, rz: 12, rot: .6, sx: -.012, sz: .014, bump: .22, und: .06 }, pin: [-115, 486],
    bunkers: [[22, 232, 5], [-98, 497, 3.5], [-128, 471, 3.5]], ponds: [],
    ravines: [{ w: 30, d: 14, pts: [[-170, 320], [-60, 326], [30, 312], [170, 322]] }], creeks: [{ w: 6, pts: [[-170, 320], [-60, 326], [30, 312], [170, 322]] }] },
  { st: 'alpine', name: 'Tree Line', par: 4, tee: 0, teeH: 2, greenH: 12, hills: 3, tight: true, gfast: .86,
    fw: [[0, 55, 22], [0, 180, 22], [18, 245, 20], [50, 290, 18], [70, 318, 16]],
    green: { x: 84, z: 340, rx: 11, rz: 11, rot: -.6, sx: .012, sz: .018, bump: .2, und: .06 }, pin: [86, 344],
    bunkers: [[-12, 232, 4.5], [71, 353, 3.5], [99, 329, 3.5]], ponds: [] },
  { st: 'alpine', name: 'Summit', par: 4, tee: 0, teeH: 4, greenH: 20, hills: 3, gfast: .86,
    fw: [[0, 55, 24], [-4, 185, 24], [-28, 250, 22], [-62, 292, 20], [-80, 318, 18]],
    green: { x: -94, z: 342, rx: 11, rz: 12, rot: .6, sx: -.012, sz: .016, bump: .22, und: .06, tier: [-2.2, .45] }, pin: [-96, 347.5],
    bunkers: [[18, 232, 5], [-81, 357, 3.5], [-109, 331, 3.5], [-101, 363, 3]], ponds: [[-34, 318, 14, 12]] },

  // ---- Paradise Palms Resort (cart) ----
  { st: 'resort', name: 'Welcome Drive', par: 4, tee: 0, teeH: 2, greenH: 3, hills: 2,
    fw: [[0, 55, 30], [0, 200, 30], [10, 300, 26]],
    green: { x: 14, z: 330, rx: 13, rz: 13, rot: 0, sx: .012, sz: -.01, bump: .2 }, pin: [16, 333],
    bunkers: [[-17, 250, 5], [1, 349, 3.5], [32, 322, 3.5]], ponds: [] },
  { st: 'resort', name: 'Lagoon', par: 4, tee: 0, teeH: 2, greenH: 3, hills: 2,
    fw: [[0, 55, 28], [-4, 190, 28], [-30, 262, 24], [-70, 300, 22]],
    green: { x: -96, z: 322, rx: 12, rz: 12, rot: .6, sx: -.012, sz: .012, bump: .2 }, pin: [-99, 324],
    bunkers: [[20, 230, 5], [-84, 337, 3.5], [-110, 309, 3.5]], ponds: [[-54, 198, 20, 26, .4]] },
  { st: 'resort', name: 'Coconut Grove', par: 3, tee: 0, teeH: 4, greenH: 2, hills: 1.5,
    fw: [[0, 132, 18], [0, 146, 20]],
    green: { x: 2, z: 168, rx: 12, rz: 11, rot: .2, sx: .012, sz: -.012, bump: .18 }, pin: [4, 170],
    bunkers: [[-14, 176, 3.5], [19, 160, 3.2]], ponds: [[-6, 92, 22, 18]] },
  { st: 'resort', name: 'Long Beach', par: 5, tee: 0, teeH: 2, greenH: 4, hills: 2.5,
    fw: [[0, 55, 30], [6, 200, 30], [24, 330, 26], [30, 430, 24], [26, 478, 22]],
    green: { x: 24, z: 508, rx: 13, rz: 13, rot: -.1, sx: .012, sz: -.012, bump: .22 }, pin: [26, 512],
    bunkers: [[-14, 230, 5], [48, 360, 5], [8, 520, 3.5], [40, 498, 3.5]], ponds: [[-40, 380, 22, 40, .1]] },
  { st: 'resort', name: 'Flamingo', par: 4, tee: 0, teeH: 2, greenH: 4, hills: 2,
    fw: [[0, 55, 28], [0, 180, 28], [24, 250, 24], [58, 290, 22]],
    green: { x: 80, z: 312, rx: 12, rz: 12, rot: -.6, sx: .012, sz: -.012, bump: .2 }, pin: [83, 314],
    bunkers: [[-18, 225, 5], [69, 327, 3.5], [95, 300, 3.5]], ponds: [[44, 190, 16, 22, .3]] },
  { st: 'resort', name: 'Sunset Isle', par: 3, tee: 0, teeH: 5, greenH: 2, hills: 1.5,
    fw: [[0, 124, 16], [0, 132, 18]],
    green: { x: 0, z: 152, rx: 12, rz: 11, rot: 0, sx: .01, sz: -.012, bump: .18 }, pin: [-2, 154],
    bunkers: [[16, 160, 3.2], [-16, 145.6, 3]], ponds: [[2, 92, 24, 20], [-30, 160, 10, 14]] },
  { st: 'resort', name: 'Palm Corridor', par: 4, tee: 0, teeH: 2, greenH: 3, hills: 2, tight: true,
    fw: [[0, 55, 26], [0, 200, 26], [2, 300, 24]],
    green: { x: 3, z: 330, rx: 12, rz: 12, rot: 0, sx: .012, sz: -.014, bump: .2 }, pin: [5, 333],
    bunkers: [[-13, 315, 3.5], [20, 335.4, 3.5]], ponds: [] },
  { st: 'resort', name: 'Twin Lakes', par: 5, tee: 0, teeH: 2, greenH: 3, hills: 2,
    fw: [[0, 55, 28], [-5, 210, 28], [-40, 300, 24], [-80, 372, 22], [-94, 410, 20]],
    green: { x: -104, z: 440, rx: 12, rz: 12, rot: .4, sx: -.012, sz: .012, bump: .2 }, pin: [-106, 443],
    bunkers: [[22, 240, 5], [-90, 452, 3.5], [-118, 430, 3.5]], ponds: [[34, 300, 18, 30, .2], [-18, 380, 16, 22, .3]] },
  { st: 'resort', name: 'Clubhouse Return', par: 4, tee: 0, teeH: 2, greenH: 3, hills: 2,
    fw: [[0, 55, 28], [3, 190, 28], [-10, 280, 24], [-18, 318, 22]],
    green: { x: -22, z: 346, rx: 12, rz: 12, rot: .2, sx: -.01, sz: .012, bump: .2 }, pin: [-24, 349],
    bunkers: [[-34, 230, 5], [-8, 360, 3.5], [-38, 336, 3.5]], ponds: [[30, 300, 18, 22]] },
  // ---- Oak Hollow Country Club (cart) ----
  { st: 'classic', name: 'First Tee', par: 4, tee: 0, teeH: 3, greenH: 6, hills: 4,
    fw: [[0, 55, 28], [2, 200, 28], [-6, 300, 24]],
    green: { x: -8, z: 332, rx: 12, rz: 12, rot: .1, sx: -.012, sz: .014, bump: .22 }, pin: [-10, 335],
    bunkers: [[18, 240, 5], [-24, 326, 3.5], [8, 344, 3.5]], ponds: [] },
  { st: 'classic', name: 'Hollow Bend', par: 5, tee: 0, teeH: 4, greenH: 4, hills: 4.5,
    fw: [[0, 55, 28], [0, 200, 28], [-20, 290, 24], [-60, 360, 22], [-80, 410, 20]],
    green: { x: -90, z: 440, rx: 12, rz: 12, rot: .4, sx: -.012, sz: .012, bump: .22 }, pin: [-92, 443],
    bunkers: [[22, 220, 5], [-44, 300, 4.5], [-76, 452, 3.5], [-104, 430, 3.5]], ponds: [[-26, 380, 16, 20, .3]] },
  { st: 'classic', name: 'Mill Pond', par: 3, tee: 0, teeH: 6, greenH: 3, hills: 2.5,
    fw: [[0, 142, 18], [1, 152, 20]],
    green: { x: 2, z: 172, rx: 12, rz: 11, rot: -.2, sx: .012, sz: -.012, bump: .2 }, pin: [0, 175],
    bunkers: [[-15, 178, 3.5], [18, 166, 3.2]], ponds: [[2, 100, 26, 22]] },
  { st: 'classic', name: 'Big Oak', par: 4, tee: 0, teeH: 3, greenH: 5, hills: 4,
    fw: [[0, 55, 28], [0, 185, 28], [22, 255, 24], [56, 296, 22]],
    green: { x: 78, z: 318, rx: 12, rz: 12, rot: -.6, sx: .012, sz: -.012, bump: .2 }, pin: [81, 321],
    bunkers: [[-18, 235, 5], [66, 333, 3.5], [93, 306, 3.5]], ponds: [] },
  { st: 'classic', name: 'Valley Run', par: 4, tee: 0, teeH: 12, greenH: 2, hills: 3.5,
    fw: [[0, 55, 28], [-2, 190, 28], [-26, 262, 24], [-58, 300, 22]],
    green: { x: -80, z: 322, rx: 12, rz: 12, rot: .6, sx: -.012, sz: .012, bump: .2 }, pin: [-83, 324],
    bunkers: [[20, 232, 5], [-68, 337, 3.5], [-94, 310, 3.5]], ponds: [[-8, 300, 16, 16]] },
  { st: 'classic', name: 'Short Hop', par: 3, tee: 0, teeH: 3, greenH: 6, hills: 2.5,
    fw: [[0, 112, 16], [0, 120, 18]],
    green: { x: -2, z: 140, rx: 11, rz: 10, rot: .3, sx: -.012, sz: .014, bump: .2 }, pin: [-4, 142],
    bunkers: [[-17.8, 135.5, 3.2], [12, 148, 3], [-2, 155.3, 3]], ponds: [] },
  { st: 'classic', name: 'The Long Way', par: 5, tee: 0, teeH: 3, greenH: 4, hills: 4,
    fw: [[0, 55, 28], [8, 210, 28], [30, 320, 26], [26, 420, 24], [10, 480, 22]],
    green: { x: 6, z: 510, rx: 13, rz: 13, rot: .1, sx: -.012, sz: .012, bump: .22 }, pin: [4, 514],
    bunkers: [[-16, 240, 5], [54, 330, 5], [-10, 500, 3.5], [22, 522, 3.5]], ponds: [[60, 430, 18, 30, .2]] },
  { st: 'classic', name: 'Creek Side', par: 4, tee: 0, teeH: 3, greenH: 4, hills: 3,
    fw: [[0, 55, 28], [2, 200, 28], [6, 300, 24]],
    green: { x: 8, z: 332, rx: 12, rz: 12, rot: 0, sx: .012, sz: -.012, bump: .2 }, pin: [10, 335],
    bunkers: [[-14, 318, 3.5], [24, 340, 3.5]], ponds: [[-38, 220, 16, 50, .05]] },
  { st: 'classic', name: 'Home Hill', par: 4, tee: 0, teeH: 2, greenH: 12, hills: 3.5,
    fw: [[0, 55, 28], [-2, 190, 28], [-20, 270, 24], [-32, 310, 22]],
    green: { x: -38, z: 338, rx: 12, rz: 12, rot: .3, sx: -.01, sz: .016, bump: .22 }, pin: [-40, 341],
    bunkers: [[20, 230, 5], [-24, 352, 3.5], [-52, 326, 3.5]], ponds: [] },
  // ---- Red Rock Canyon (cart) ----
  { st: 'desert', name: 'Trailhead', par: 4, tee: 0, teeH: 4, greenH: 3, hills: 3,
    fw: [[0, 55, 30], [4, 200, 30], [0, 300, 26]],
    green: { x: -2, z: 332, rx: 13, rz: 12, rot: .1, sx: -.012, sz: .012, bump: .2 }, pin: [-4, 335],
    bunkers: [[20, 250, 5], [-18, 324, 3.5], [14, 346, 3.5]], ponds: [], waste: [[-34, 140, 16, 50, 0], [36, 240, 16, 40, 0]] },
  { st: 'desert', name: 'Coyote Turn', par: 4, tee: 0, teeH: 3, greenH: 4, hills: 3,
    fw: [[0, 55, 28], [0, 185, 28], [-24, 258, 24], [-60, 298, 22]],
    green: { x: -84, z: 320, rx: 12, rz: 12, rot: .6, sx: -.012, sz: .012, bump: .2 }, pin: [-87, 322],
    bunkers: [[22, 230, 5], [-72, 335, 3.5], [-98, 308, 3.5]], ponds: [], waste: [[-40, 200, 16, 26, .4]] },
  { st: 'desert', name: 'Mesa View', par: 3, tee: 0, teeH: 8, greenH: 3, hills: 2,
    fw: [[0, 150, 18], [0, 160, 20]],
    green: { x: 2, z: 182, rx: 12, rz: 11, rot: -.1, sx: .012, sz: -.012, bump: .2 }, pin: [4, 185],
    bunkers: [[-14, 190, 3.5], [19, 176, 3.2]], ponds: [], waste: [[0, 100, 24, 26, 0]] },
  { st: 'desert', name: 'Sidewinder', par: 5, tee: 0, teeH: 3, greenH: 4, hills: 3,
    fw: [[0, 55, 30], [-10, 200, 30], [-40, 300, 26], [-30, 400, 24], [0, 470, 22], [10, 500, 20]],
    green: { x: 14, z: 530, rx: 13, rz: 13, rot: -.2, sx: .012, sz: -.012, bump: .22 }, pin: [16, 534],
    bunkers: [[14, 240, 5], [-64, 340, 5], [0, 542, 3.5], [30, 520, 3.5]], ponds: [], waste: [[20, 340, 18, 50, .1], [-50, 440, 14, 30, 0]] },
  { st: 'desert', name: 'Oasis', par: 4, tee: 0, teeH: 3, greenH: 3, hills: 2.5,
    fw: [[0, 55, 28], [0, 180, 28], [24, 252, 24], [58, 292, 22]],
    green: { x: 80, z: 314, rx: 12, rz: 12, rot: -.6, sx: .012, sz: -.012, bump: .2 }, pin: [83, 317],
    bunkers: [[-18, 225, 5], [68, 329, 3.5], [95, 302, 3.5]], ponds: [[44, 196, 16, 22, .3]] },
  { st: 'desert', name: 'Dry Wash', par: 3, tee: 0, teeH: 4, greenH: 2, hills: 2,
    fw: [[0, 170, 20], [-1, 182, 22]],
    green: { x: -2, z: 204, rx: 13, rz: 12, rot: .2, sx: -.012, sz: .012, bump: .2 }, pin: [-4, 207],
    bunkers: [[-21, 199.6, 4], [14, 214, 3.5]], ponds: [], waste: [[0, 115, 30, 26, 0]] },
  { st: 'desert', name: 'Rattlesnake', par: 4, tee: 0, teeH: 4, greenH: 6, hills: 3,
    fw: [[0, 55, 28], [-2, 190, 28], [-24, 262, 24], [-56, 302, 22]],
    green: { x: -78, z: 324, rx: 12, rz: 12, rot: .6, sx: -.012, sz: .014, bump: .2 }, pin: [-81, 326],
    bunkers: [[20, 236, 5], [-66, 339, 3.5], [-92, 312, 3.5]], ponds: [], waste: [[-50, 190, 16, 30, .3]] },
  { st: 'desert', name: 'Big Sky', par: 5, tee: 0, teeH: 6, greenH: 3, hills: 3,
    fw: [[0, 55, 30], [6, 210, 30], [30, 320, 26], [36, 420, 24], [24, 480, 22]],
    green: { x: 20, z: 512, rx: 13, rz: 13, rot: .1, sx: -.012, sz: .012, bump: .22 }, pin: [18, 516],
    bunkers: [[-16, 240, 5], [58, 340, 5], [4, 524, 3.5], [36, 502, 3.5]], ponds: [[70, 440, 18, 28, .2]], waste: [[-30, 360, 16, 40, 0]] },
  { st: 'desert', name: 'Sundown', par: 4, tee: 0, teeH: 3, greenH: 8, hills: 3,
    fw: [[0, 55, 28], [4, 190, 28], [24, 270, 24], [36, 310, 22]],
    green: { x: 42, z: 338, rx: 12, rz: 12, rot: -.3, sx: .01, sz: .016, bump: .22 }, pin: [44, 341],
    bunkers: [[-16, 236, 5], [28, 352, 3.5], [56, 326, 3.5]], ponds: [], waste: [[50, 200, 16, 30, .2]] },
];
const COURSES = [
  { name: 'Pinewood Classic', sub: '9 holes · par 35', holes: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { name: 'Coastal Links', sub: '9 holes · ocean, dunes, pot bunkers', holes: [9, 10, 11, 12, 13, 14, 15, 16, 17] },
  { name: 'Desert Canyon', sub: '9 holes · cacti, waste sand, oasis', holes: [18, 19, 20, 21, 22, 23, 24, 25, 26] },
  { name: 'Autumn Lakes', sub: '9 holes · lakes, creeks, fall colors', holes: [27, 28, 29, 30, 31, 32, 33, 34, 35] },
  { name: 'Redwood Grove', sub: '9 holes · giant redwoods, ravines, ocean bluff', holes: [36, 37, 38, 39, 40, 41, 42, 43, 44] },
  { name: 'Thornwick Highlands', sub: '9 holes · doglegs, gorse, fast greens', holes: [45, 46, 47, 48, 49, 50, 51, 52, 53], hard: true },
  { name: 'Summit Ridge', sub: '9 holes · cliffs, glacier lakes, big drops', holes: [54, 55, 56, 57, 58, 59, 60, 61, 62], hard: true },
  { name: 'Paradise Palms Resort', sub: '9 holes · drive your own cart · lagoons and palms', holes: [63, 64, 65, 66, 67, 68, 69, 70, 71], isNew: true, cart: true },
  { name: 'Oak Hollow Country Club', sub: '9 holes · drive your own cart · rolling hills', holes: [72, 73, 74, 75, 76, 77, 78, 79, 80], isNew: true, cart: true },
  { name: 'Red Rock Canyon', sub: '9 holes · drive your own cart · desert washes', holes: [81, 82, 83, 84, 85, 86, 87, 88, 89], isNew: true, cart: true },
  { name: 'Quick Three', sub: '3 holes · par 12', holes: [1, 6, 8] },
  { name: 'Island Challenge', sub: '1 hole · par 3', holes: [4] },
];

function pondQ(p, x, z) { const r = p[4] || 0, c = Math.cos(r), s = Math.sin(r), dx = x - p[0], dz = z - p[1], u = dx * c + dz * s, v = -dx * s + dz * c; return Math.sqrt((u / p[2]) ** 2 + (v / p[3]) ** 2); }
function buildHole(idx, windSeed) {
  const def = HOLES[idx], hs = idx * 101 + 5;
  const H = { idx, def, par: def.par, name: def.name, style: STYLES[def.st || 'classic'] };
  const ST = H.style; def.ponds = def.ponds || []; def.waste = def.waste || []; def.ravines = def.ravines || []; def.giants = def.giants || []; def.creeks = def.creeks || []; def.props = def.props || []; def.walls = def.walls || [];
  const g = def.green, gx = g.x, gz = g.z, cr = Math.cos(g.rot), sr = Math.sin(g.rot);
  const tee = { x: def.tee, z: 0 };
  H.tee = tee; H.pin = { x: def.pin[0], z: def.pin[1] }; H.green = g;
  const fwp = def.fw.filter(Boolean);
  const pts = [[tee.x, 0], ...fwp.map(p => [p[0], p[1]]), [gx, gz]];
  const play = [[tee.x, 0], ...fwp.map(p => [p[0], p[1]]), [H.pin.x, H.pin.z]];
  let L = 0; for (let i = 1; i < play.length; i++) L += Math.hypot(play[i][0] - play[i - 1][0], play[i][1] - play[i - 1][1]);
  H.length = L; H.play = play;
  const segs = []; for (let i = 0; i < def.fw.length - 1; i++) { const a = def.fw[i], b = def.fw[i + 1]; if (a && b) segs.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2]); }
  H.segs = segs;
  H.minX = -180; H.maxX = 180; H.minZ = -60; H.maxZ = gz + 100;
  const ph1 = hash2(idx, 1, 9) * 6.28, ph2 = hash2(idx, 2, 9) * 6.28;
  function centerX(z) {
    if (z <= pts[0][1]) return pts[0][0];
    for (let i = 1; i < pts.length; i++) if (z <= pts[i][1]) { const a = pts[i - 1], b = pts[i]; return a[0] + (b[0] - a[0]) * (z - a[1]) / ((b[1] - a[1]) || 1); }
    return pts[pts.length - 1][0];
  }
  function greenQ(x, z, pad) { const dx = x - gx, dz = z - gz; const u = dx * cr + dz * sr, v = -dx * sr + dz * cr; const a = g.rx + pad, b = g.rz + pad; return u * u / (a * a) + v * v / (b * b); }
  const gBase = def.greenH + 0.4 * def.hills + 0.35;
  const tc = g.tier ? Math.cos(g.tier[0]) : 0, ts = g.tier ? Math.sin(g.tier[0]) : 0;
  function greenH(x, z) { const dx = x - gx, dz = z - gz; let h = gBase + g.sx * dx + g.sz * dz + g.bump * Math.sin(dx * 0.21 + ph1) * Math.cos(dz * 0.18 + ph2); if (g.und) h += g.und * Math.sin(dx * .42 + ph2) * Math.cos(dz * .38 + ph1); if (g.tier) h += g.tier[1] * (sstep(-2.2, 2.2, dx * tc + dz * ts) - .5); return h; }
  const gFall = 11 / Math.min(g.rx, g.rz);
  function height(x, z) {
    let h = def.teeH + (def.greenH - def.teeH) * sstep(gz * 0.15, gz * 0.92, z);
    h += def.hills * (0.5 + 0.5 * vnoise(x / 70, z / 70, hs)) + def.hills * 0.4 * (0.5 + 0.5 * vnoise(x / 26, z / 26, hs + 3));
    const d = Math.abs(x - centerX(z));
    const wall = 0.0045 * Math.max(0, d - 45) ** 2 + 0.0045 * Math.max(0, -25 - z) ** 2 + 0.0045 * Math.max(0, z - gz - 45) ** 2;
    if (wall > 0) h += Math.min(wall, 30) + 3 * (0.5 + 0.5 * vnoise(x / 35, z / 35, hs + 9)) * Math.min(1, wall / 6);
    for (const rv of def.ravines) { let m = 1e9; for (let i = 1; i < rv.pts.length; i++) m = Math.min(m, segDist(x, z, rv.pts[i - 1][0], rv.pts[i - 1][1], rv.pts[i][0], rv.pts[i][1])); if (m < rv.w) h -= rv.d * (1 - sstep(rv.w * .12, rv.w, m)); }
    const td = Math.max(Math.abs(x - tee.x) - 5, Math.abs(z) - 4);
    if (td < 5) { const w = 1 - sstep(0, 5, td); h = h * (1 - w) + (def.teeH + 0.75 * def.hills + 0.6) * w; }
    for (const p of def.ponds) { const q = pondQ(p, x, z); if (q < 1.4) { const f = 1 - sstep(0.85, 1.35, q); h = h * (1 - f) - 1.8 * f; } }
    for (const k of def.creeks) { let m = 1e9; for (let i = 1; i < k.pts.length; i++) m = Math.min(m, segDist(x, z, k.pts[i - 1][0], k.pts[i - 1][1], k.pts[i][0], k.pts[i][1])); if (m < k.w) { const f = 1 - sstep(k.w * .3, k.w * .8, m); h = h * (1 - f) - 1.6 * f; } }
    const q = Math.sqrt(greenQ(x, z, 1.5));
    if (q < 1 + gFall) { const w = 1 - sstep(1, 1 + gFall, q); h = h * (1 - w) + greenH(x, z) * w; }
    for (const b of def.bunkers) { const dd = Math.hypot(x - b[0], z - b[1]) / b[2]; if (dd < 1.3) h -= ST.bunkerD * (1 - sstep(0.55, 1.1, dd)) - 0.18 * sstep(0.9, 1.05, dd) * (1 - sstep(1.05, 1.3, dd)); }
    return h;
  }
  function surface(x, z) {
    if (x < H.minX + 10 || x > H.maxX - 10 || z < H.minZ + 10 || z > H.maxZ - 10) return S_OB;
    if (height(x, z) < WATER) return S_WATER;
    const gq = greenQ(x, z, 0); if (gq <= 1) return S_GREEN;
    if (greenQ(x, z, 1.5) <= 1) return S_FRINGE;
    for (const b of def.bunkers) if (Math.hypot(x - b[0], z - b[1]) < b[2]) return S_SAND;
    if (Math.abs(x - tee.x) < 5 && Math.abs(z) < 4) return S_TEE;
    for (const s of segs) if (segDist(x, z, s[0], s[1], s[2], s[3]) < s[4] / 2) return S_FAIR;
    for (const w of def.waste) if (pondQ(w, x, z) < 1) return S_SAND;
    return S_ROUGH;
  }
  function normal(x, z) {
    const e = 0.25, hx = height(x - e, z) - height(x + e, z), hz = height(x, z - e) - height(x, z + e);
    const l = Math.hypot(hx, 2 * e, hz); return [hx / l, 2 * e / l, hz / l];
  }
  H.height = height; H.surface = surface; H.normal = normal; H.centerX = centerX; H.greenQ = greenQ;
  const gf = def.gfast || 1; H.gfast = gf; H.roll = s => (s === S_GREEN || s === S_FRINGE) ? SP[s].roll * gf : SP[s].roll;
  H.opener = typeof COURSES !== 'undefined' && COURSES.some(c => c.holes.length === 9 && c.holes[0] === idx);
  if (!ST.ocean && !ST.walls && def.fw.length > 1) {
    const cp = [[tee.x - 10, 7]], fl = def.fw.filter(Boolean);
    for (let i = 0; i < fl.length; i++) {
      const a = fl[Math.max(0, i - 1)], b = fl[Math.min(fl.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = -(b[1] - a[1]) / dl, rz = (b[0] - a[0]) / dl, off = fl[i][2] / 2 + 6;
      cp.push([fl[i][0] + rx * off, fl[i][1] + rz * off]);
    }
    const last = fl[fl.length - 1], dg = Math.hypot(g.x - last[0], g.z - last[1]) || 1, ux = (g.x - last[0]) / dg, uz = (g.z - last[1]) / dg, R2 = Math.max(g.rx, g.rz) + 9;
    cp.push([g.x - uz * R2 - ux * 6, g.z + ux * R2 - uz * 6]);
    H.cartPath = cp.filter(q => Math.abs(q[0]) < 165 && q[1] > -45);
  }
  H.pin.y = height(H.pin.x, H.pin.z);

  H.tee.y = height(tee.x, 0);
  // fairway clearance
  H.fairDist = (x, z) => { let m = 1e9; for (const s of segs) m = Math.min(m, segDist(x, z, s[0], s[1], s[2], s[3]) - s[4] / 2); return m; };
  H.playDist = (x, z) => { let m = 1e9; for (let i = 1; i < play.length; i++) m = Math.min(m, segDist(x, z, play[i - 1][0], play[i - 1][1], play[i][0], play[i][1])); return m; };
  // trees, cacti, palms, rocks
  const R = mulberry(hs * 7 + 3), trees = [];
  const clr = def.tight ? 17 : 24, fclr = def.tight ? 6 : 9, wsum = ST.trees.reduce((a, b) => a + b[1], 0);
  for (let i = 0; i < 4000 && trees.length < ST.max; i++) {
    const x = H.minX + 14 + R() * (H.maxX - H.minX - 28), z = H.minZ + 12 + R() * (H.maxZ - H.minZ - 24);
    const dp = H.playDist(x, z), df = H.fairDist(x, z);
    if (dp < clr || df < fclr) continue;
    if (Math.sqrt(greenQ(x, z, 0)) < 2.2) continue;
    if (Math.hypot(x - gx, z - gz) < Math.max(g.rx, g.rz) + 14) continue;
    const s = surface(x, z); if (s !== S_ROUGH) continue;
    if (height(x, z) < WATER + 0.6) continue;
    let near = false; for (const b of def.bunkers) if (Math.hypot(x - b[0], z - b[1]) < b[2] + 4) near = true; if (near) continue;
    if (R() > (0.12 + 0.88 * sstep(clr, clr + 46, dp)) * Math.min(1, ST.dens)) continue;
    let pick = R() * wsum, type = ST.trees[0][0]; for (const [ty, w] of ST.trees) { if ((pick -= w) <= 0) { type = ty; break; } }
    const y = height(x, z) - 0.2, cc = R();
    let t;
    if (type === 0) { const h = (ST.redwood ? 14 : 9) + R() * (ST.redwood ? 14 : 10); t = { h, r: h * (0.24 + R() * 0.08) * (ST.redwood ? .8 : 1), th: h * .42, tr: .28, ck: 0 }; }
    else if (type === 5) { const h = 48 + R() * 32, rt = 1.1 + R() * 1.2; t = { h, r: h * (.085 + R() * .025), th: h * .58, tr: rt * .9, rt, ck: 0, cb: .56 }; }
    else if (type === 1) { const h = 7 + R() * 7; t = { h, r: 2.6 + R() * 2.4, th: h * .42, tr: .28, ck: 1, cy: h * .62 }; }
    else if (type === 2) { const h = 8 + R() * 6; t = { h, r: 2.6, th: h, tr: .22, ck: 1, cy: h - .4 }; }
    else if (type === 3) { const h = 3.5 + R() * 3.5; t = { h, r: 1, th: h, tr: .38, ck: 2 }; }
    else if (type === 6) { const r = 1.1 + R() * 1.4; t = { h: r * 1.5, r, th: 0, tr: 0, ck: 1, cy: r * .75 }; }
    else { const r = 1 + R() * 2.6; t = { h: r * 1.3, r, th: r * 1.2, tr: r * .9, ck: 2 }; }
    trees.push(Object.assign(t, { x, z, y, type, c: cc }));
  }
  for (const gt of def.giants) trees.push({ x: gt[0], z: gt[1], y: height(gt[0], gt[1]) - .3, type: 5, c: .5, h: gt[3], r: gt[3] * .1, th: gt[3] * .58, tr: gt[2] * .9, rt: gt[2], ck: 0, cb: .56, giant: true });
  H.trees = trees;
  // ferns: decoration only, no collision
  const ferns = [];
  for (let i = 0; i < (ST.ferns || 0) * 6 && ferns.length < (ST.ferns || 0); i++) {
    const x = H.minX + 14 + R() * (H.maxX - H.minX - 28), z = H.minZ + 12 + R() * (H.maxZ - H.minZ - 24);
    if (H.fairDist(x, z) < 1.5 || H.playDist(x, z) < 7 || Math.sqrt(greenQ(x, z, 1.5)) < 1.6) continue;
    if (surface(x, z) !== S_ROUGH || height(x, z) < WATER + .3) continue;
    if (R() > .25 + .75 * sstep(4, 30, H.fairDist(x, z))) continue;
    ferns.push({ x, z, y: height(x, z), s: .6 + R() * .9, c: R(), a: R() * 6.28 });
  }
  H.ferns = ferns;
  const grid = new Map(), CS = 12;
  for (const t of trees) {
    const r = t.r + 1;
    for (let cx = Math.floor((t.x - r) / CS); cx <= Math.floor((t.x + r) / CS); cx++)
      for (let cz = Math.floor((t.z - r) / CS); cz <= Math.floor((t.z + r) / CS); cz++) {
        const k = cx * 10007 + cz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t);
      }
  }
  const empty = [];
  H.treesAt = (x, z) => grid.get(Math.floor(x / CS) * 10007 + Math.floor(z / CS)) || empty;
  // wind for this round
  const W = mulberry(windSeed * 13 + idx * 977 + 1);
  const ws = W() * W() * 9.5, wd = W() * Math.PI * 2;
  const wm = ST.windMul || 1;
  H.wind = [Math.sin(wd) * ws * wm, 0, Math.cos(wd) * ws * wm]; H.windSpeed = ws * wm;
  return H;
}
