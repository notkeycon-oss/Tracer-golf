// ===== render.js : tiny WebGL renderer =====
let gl, cv;
const RD = { ext: {} };
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function scl(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function nrm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function m4mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[i + k * 4] * b[k + j * 4]; o[i + j * 4] = s; } return o; }
function m4persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; }
function m4look(e, c, u) { const z = nrm(sub(e, c)), x = nrm(cross(u, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); }
function m4trs(t, ry, s) { const c = Math.cos(ry) * s, si = Math.sin(ry) * s; return new Float32Array([c, 0, -si, 0, 0, s, 0, 0, si, 0, c, 0, t[0], t[1], t[2], 1]); }
const M4I = m4trs([0, 0, 0], 0, 1);

const PRE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uSun,uSunC,uSky,uGnd,uFog,uCam;uniform float uFogK;
vec3 shade(vec3 b,vec3 n,vec3 wp){float d=max(dot(n,uSun),0.);vec3 a=mix(uGnd,uSky,n.y*.5+.5);vec3 c=b*(a+uSunC*d);float f=1.-exp(-pow(length(wp-uCam)*uFogK,1.6));return mix(c,uFog,clamp(f,0.,1.));}
`;
const VS_T = `attribute vec3 aP;attribute vec3 aN;attribute vec2 aT;uniform mat4 uVP;varying vec3 vP,vN;varying vec2 vT;
void main(){vP=aP;vN=aN;vT=aT;gl_Position=uVP*vec4(aP,1.);}`;
const FS_T = `uniform sampler2D uTex,uDet;varying vec3 vP,vN;varying vec2 vT;
void main(){vec3 b=texture2D(uTex,vT).rgb;float dd=length(vP-uCam);
vec4 d1=texture2D(uDet,vP.xz*.42),d2=texture2D(uDet,vP.xz*.065+.37),d3=texture2D(uDet,vP.xz*.012+.71);
float sand=smoothstep(.03,.12,b.r-b.g),near=1.-smoothstep(12.,70.,dd);
b*=1.+(d1.r-.5)*mix(.34,.16,sand)*near+(d2.g-.5)*.12+(d3.b-.5)*.1;
b=mix(b,b*vec3(1.07,1.05,.86),clamp((d3.g-.45)*1.4,0.,1.)*.5*(1.-sand));
vec3 n=normalize(vN+vec3(d1.g-.5,0.,d1.b-.5)*.35*near);
gl_FragColor=vec4(shade(b,n,vP),1.);}`;
const VS_M = `attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uVP,uM;varying vec3 vP,vN,vC;
void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN;vC=aC;gl_Position=uVP*w;}`;
const FS_M = `uniform vec3 uTint;uniform float uE;varying vec3 vP,vN,vC;
void main(){vec3 b=vC*uTint;vec3 n=normalize(vN);vec3 c=shade(b,n,vP);float gs=clamp(length(vN)-1.,0.,2.);
if(gs>.5){vec3 v=normalize(uCam-vP);vec3 h=normalize(uSun+v);float fr=pow(1.-max(dot(n,v),0.),4.);c=mix(c,uSky,fr*.3*gs+(gs-1.)*.25)+uSunC*pow(max(dot(n,h),0.),60.)*.8*gs;}
gl_FragColor=vec4(mix(c,b,uE),1.);}`;
const VS_W = `attribute vec3 aP;uniform mat4 uVP;varying vec3 vP;void main(){vP=aP;gl_Position=uVP*vec4(aP,1.);}`;
const FS_W = `uniform float uT;uniform vec3 uDeep;varying vec3 vP;
void main(){vec2 q=vP.xz;vec3 n=normalize(vec3(sin(q.x*.9+uT*1.3)*.035+sin(q.y*.7-uT)*.03+sin((q.x+q.y)*2.3+uT*2.)*.02,1.,cos(q.y*1.1+uT*1.1)*.035+cos((q.x-q.y)*1.9-uT*1.7)*.02));
vec3 v=normalize(uCam-vP);float fr=pow(1.-max(dot(n,v),0.),3.);vec3 c=mix(uDeep,uSky*1.05,.2+.65*fr);vec3 h=reflect(-uSun,n);c+=uSunC*pow(max(dot(h,v),0.),90.)*1.6;
float f=1.-exp(-pow(length(vP-uCam)*uFogK,1.6));gl_FragColor=vec4(mix(c,uFog,clamp(f,0.,1.)),.93);}`;
const VS_S = `attribute vec3 aP;varying vec2 vQ;void main(){vQ=aP.xy;gl_Position=vec4(aP.xy,.9999,1.);}`;
const FS_S = `uniform vec3 uF,uR,uU,uZen;varying vec2 vQ;
void main(){vec3 d=normalize(uF+vQ.x*uR+vQ.y*uU);float t=d.y;vec3 c=mix(uFog,uZen,pow(clamp(t,0.,1.),.55));if(t<0.)c=uFog*.92;
float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,900.)*5.+pow(s,14.)*.22+pow(s,3.)*.06);
float cl=sin(d.x/max(t,.06)*2.1+sin(d.z/max(t,.06)*1.3))*sin(d.z/max(t,.06)*1.7)*.5+.5;c=mix(c,mix(uFog,vec3(1.),.6),smoothstep(.6,.95,cl)*smoothstep(.02,.2,t)*(1.-smoothstep(.3,.7,t))*.45);
gl_FragColor=vec4(c,1.);}`;
const VS_L = `attribute vec3 aP;attribute vec4 aC;uniform mat4 uVP;uniform float uPS;varying vec4 vC;
void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);gl_PointSize=uPS/gl_Position.w;}`;
const FS_L = `uniform float uPt;varying vec4 vC;void main(){if(uPt>.5&&length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vC;}`;

function initGL(canvas) {
  cv = canvas;
  gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  RD.ext.uint = gl.getExtension('OES_element_index_uint');
  RD.ext.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (vs, fs, at) => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, PRE + fs));
    at.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace('[0]', '')] = gl.getUniformLocation(p, inf.name); }
    return { p, u };
  };
  RD.pT = prog(VS_T, FS_T, ['aP', 'aN', 'aT']);
  RD.pM = prog(VS_M, FS_M, ['aP', 'aN', 'aC']);
  RD.pW = prog(VS_W, FS_W, ['aP']);
  RD.pS = prog(VS_S, FS_S, ['aP']);
  RD.pL = prog(VS_L, FS_L, ['aP', 'aC']);
  RD.sky = mkMesh(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), [3], null);
  RD.ball = mkMesh(sphereGeo(2, [1, 1, 1]), [3, 3, 3], null);
  RD.dyn = gl.createBuffer(); RD.dynM = gl.createBuffer();
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  return true;
}
function mkMesh(data, layout, idx) {
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const stride = layout.reduce((a, b) => a + b, 0);
  const m = { vb, layout, stride, count: data.length / stride };
  if (idx) { m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); m.n = idx.length; m.i32 = idx instanceof Uint32Array; }
  return m;
}
function bindLayout(buf, layout) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const stride = layout.reduce((a, b) => a + b, 0) * 4; let off = 0;
  for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
  layout.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride, off); off += s * 4; });
}
function drawMesh(m, mode) {
  bindLayout(m.vb, m.layout);
  if (m.ib) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.drawElements(mode || gl.TRIANGLES, m.n, m.i32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0); }
  else gl.drawArrays(mode || gl.TRIANGLES, 0, m.count);
}
// --- geometry helpers (non-indexed, pos/normal/color) ---
function pushTri(o, a, b, c, col) {
  const n = nrm(cross(sub(b, a), sub(c, a)));
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]);
}
// triangle with its own per-vertex normals and colours (smooth shading)
function pushTriV(o, a, b, c, na, nb, nc, ca, cb, cc) {
  o.push(a[0], a[1], a[2], na[0], na[1], na[2], ca[0], ca[1], ca[2], b[0], b[1], b[2], nb[0], nb[1], nb[2], cb[0], cb[1], cb[2], c[0], c[1], c[2], nc[0], nc[1], nc[2], cc[0], cc[1], cc[2]);
}
// soft leafy blob: lumpy sphere, smooth normals, darker underneath, speckled colour
function leafBlob(o, cx, cy, cz, rx, ry, rz, col, seed) {
  const J = p => 1 + (hash2(Math.round(p[0] * 50) + seed, Math.round(p[1] * 50) + Math.round(p[2] * 50) * 7, seed * 3) - .5) * .3;
  const P = p => { const j = J(p); return [cx + p[0] * rx * j, cy + p[1] * ry * j, cz + p[2] * rz * j]; };
  const N = p => nrm([p[0] + (hash2(Math.round(p[0] * 40), seed, Math.round(p[2] * 40)) - .5) * .5, p[1] * 1.1 + .15, p[2] + (hash2(seed, Math.round(p[1] * 40), Math.round(p[0] * 40)) - .5) * .5]);
  const C = p => { const k = (.62 + .5 * (p[1] * .5 + .5)) * (.88 + .24 * hash2(Math.round(p[0] * 30) + seed, Math.round(p[2] * 30), Math.round(p[1] * 30))); return [col[0] * k, col[1] * k * (1 + (p[1] > .3 ? .05 : 0)), col[2] * k]; };
  for (const t of ICO1) pushTriV(o, P(t[0]), P(t[1]), P(t[2]), N(t[0]), N(t[1]), N(t[2]), C(t[0]), C(t[1]), C(t[2]));
}
// smooth cone tier for conifers: dark inside, light tips, slightly drooping skirt
function coneTier(o, x, y, z, r, y0, y1, seg, col, rot, droop) {
  const sl = r / Math.max(.01, y1 - y0);
  for (let i = 0; i < seg; i++) {
    const a0 = rot + i / seg * 6.283, a1 = rot + (i + 1) / seg * 6.283, am = (a0 + a1) / 2, j0 = 1 + .12 * Math.sin(a0 * 3 + rot), j1 = 1 + .12 * Math.sin(a1 * 3 + rot);
    const p0 = [x + Math.cos(a0) * r * j0, y + y0 - droop * j0, z + Math.sin(a0) * r * j0], p1 = [x + Math.cos(a1) * r * j1, y + y0 - droop * j1, z + Math.sin(a1) * r * j1], ap = [x, y + y1, z];
    const n0 = nrm([Math.cos(a0), sl, Math.sin(a0)]), n1 = nrm([Math.cos(a1), sl, Math.sin(a1)]), na = nrm([Math.cos(am) * .4, 1, Math.sin(am) * .4]);
    const cE = col.map(v => v * .82), cT = col.map(v => v * 1.22);
    pushTriV(o, p0, ap, p1, n0, na, n1, cE, cT, cE);
    const u = [x, y + y0 + (y1 - y0) * .12, z], dk = col.map(v => v * .45);
    pushTriV(o, p0, p1, u, [0, -1, 0], [0, -1, 0], [0, -1, 0], dk, dk, dk);
  }
}
function sphereGeo(sub_, col) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub_; s++) {
    const nf = [], cache = {};
    const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (cache[k] == null) { v.push(nrm(scl(add(v[a], v[b]), .5))); cache[k] = v.length - 1; } return cache[k]; };
    for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    f = nf;
  }
  const o = [];
  for (const tri of f) for (const i of tri) { const p = v[i]; o.push(p[0], p[1], p[2], p[0], p[1], p[2], col[0], col[1], col[2]); }
  return new Float32Array(o);
}
const ICO1 = (() => { const d = sphereGeo(1, [1, 1, 1]), out = []; for (let i = 0; i < d.length; i += 27) out.push([[d[i], d[i + 1], d[i + 2]], [d[i + 9], d[i + 10], d[i + 11]], [d[i + 18], d[i + 19], d[i + 20]]]); return out; })();
function addCone(o, x, y, z, r, y0, y1, seg, col, rot) {
  for (let i = 0; i < seg; i++) {
    const a0 = rot + i / seg * 6.283, a1 = rot + (i + 1) / seg * 6.283;
    const p0 = [x + Math.cos(a0) * r, y + y0, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y + y0, z + Math.sin(a1) * r];
    pushTri(o, p0, [x, y + y1, z], p1, col);
    pushTri(o, p0, p1, [x, y + y0 - r * .15, z], [col[0] * .7, col[1] * .7, col[2] * .7]);
  }
}
function addTaper(o, x, y, z, r0, r1, h, seg, col, ox, oz) {
  ox = ox || 0; oz = oz || 0;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * 6.283, a1 = (i + 1) / seg * 6.283, sh = .9 + .2 * ((i * 7) % 3) / 2, c = [col[0] * sh, col[1] * sh, col[2] * sh];
    const b0 = [x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0], b1 = [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0];
    const t0 = [x + ox + Math.cos(a0) * r1, y + h, z + oz + Math.sin(a0) * r1], t1 = [x + ox + Math.cos(a1) * r1, y + h, z + oz + Math.sin(a1) * r1];
    pushTri(o, b0, t0, b1, c); pushTri(o, b1, t0, t1, c);
  }
}
function addCyl(o, x, y, z, r, h, seg, col) {
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * 6.283, a1 = (i + 1) / seg * 6.283;
    const b0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], b1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r];
    const t0 = [b0[0], y + h, b0[2]], t1 = [b1[0], y + h, b1[2]];
    pushTri(o, b0, t0, b1, col); pushTri(o, b1, t0, t1, col);
  }
}

// oriented box: centre c, half sizes, yaw about y; outward normals
function hexC(h, k) { return [parseInt(h.slice(1, 3), 16) / 255 * k, parseInt(h.slice(3, 5), 16) / 255 * k, parseInt(h.slice(5, 7), 16) / 255 * k]; }
function addBox(o, c, hx, hy, hz, yaw, col, colTop) {
  const ca = Math.cos(yaw || 0), sa = Math.sin(yaw || 0);
  const P = (x, y, z) => [c[0] + x * ca + z * sa, c[1] + y, c[2] - x * sa + z * ca];
  const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
  const F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]];
  F.forEach((f, i) => { const cc = i === 4 && colTop ? colTop : col; pushTriOut(o, v[f[0]], v[f[1]], v[f[2]], cc, c); pushTriOut(o, v[f[0]], v[f[2]], v[f[3]], cc, c); });
}
function pushTriOut(o, a, b, c, col, ctr) {
  const n = cross(sub(b, a), sub(c, a));
  if (dot(n, sub(a, ctr)) < 0) pushTri(o, a, c, b, col); else pushTri(o, a, b, c, col);
}
// prism along a local axis (wheels, posts lying down): centre c, axis unit vector ax, radius, half length
function addPrism(o, c, ax, r, hl, seg, col) {
  const up = Math.abs(ax[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = nrm(cross(ax, up)), w = cross(ax, u);
  const pt = (a, s) => add(add(c, scl(ax, s * hl)), add(scl(u, Math.cos(a) * r), scl(w, Math.sin(a) * r)));
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * 6.283, a1 = (i + 1) / seg * 6.283;
    pushTriOut(o, pt(a0, -1), pt(a1, -1), pt(a1, 1), col, c); pushTriOut(o, pt(a0, -1), pt(a1, 1), pt(a0, 1), col, c);
    pushTriOut(o, add(c, scl(ax, hl)), pt(a0, 1), pt(a1, 1), col.map(v => v * 1.25), add(c, scl(ax, hl * .5)));
    pushTriOut(o, add(c, scl(ax, -hl)), pt(a1, -1), pt(a0, -1), col.map(v => v * 1.25), add(c, scl(ax, -hl * .5)));
  }
}
// a parked golf cart facing yaw (uses the detailed model from cart.js)
function addCart(o, x, y, z, yaw) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  placeCart(o, { o: [x, y, z], s: [ca, 0, -sa], u: [0, 1, 0], f: [sa, 0, ca] }, { paint: CART_OPTS.paint[0][2], gloss: 2, roof: [.88, .84, .74], rims: [.1, .1, .11] });
}
function addClubhouse(o, x, y, z, yaw) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw), L = (lx, ly, lz) => [x + lx * ca + lz * sa, y + ly, z - lx * sa + lz * ca];
  const wall = [.9, .86, .76], trim = [.97, .96, .93], roofC = [.32, .2, .16], glass = [.16, .24, .32], stone = [.55, .52, .48];
  addBox(o, L(0, .4, 0), 13.4, .6, 6.6, yaw, stone);
  addBox(o, L(0, 3.6, 0), 12, 2.6, 5.4, yaw, wall);
  // gable roof
  const r0 = L(-12.8, 6.2, -6.2), r1 = L(12.8, 6.2, -6.2), r2 = L(12.8, 6.2, 6.2), r3 = L(-12.8, 6.2, 6.2), rt0 = L(-12.8, 9.6, 0), rt1 = L(12.8, 9.6, 0), ctr = L(0, 7, 0);
  pushTriOut(o, r0, r1, rt1, roofC, ctr); pushTriOut(o, r0, rt1, rt0, roofC, ctr); pushTriOut(o, r3, r2, rt1, roofC.map(v => v * 1.15), ctr); pushTriOut(o, r3, rt1, rt0, roofC.map(v => v * 1.15), ctr);
  pushTriOut(o, L(-12, 6.2, -5.4), L(-12, 6.2, 5.4), L(-12, 9.1, 0), wall, ctr); pushTriOut(o, L(12, 6.2, -5.4), L(12, 6.2, 5.4), L(12, 9.1, 0), wall, ctr);
  addBox(o, L(7, 9.6, -1.5), .7, 1.6, .7, yaw, stone);
  // windows and door on the front (+z local)
  for (let i = -4; i <= 4; i++) { if (i === 0) continue; addBox(o, L(i * 2.6, 3.9, 5.45), .8, 1, .06, yaw, glass); addBox(o, L(i * 2.6, 2.8, 5.5), .95, .08, .1, yaw, trim); }
  addBox(o, L(0, 2.6, 5.45), 1, 1.6, .06, yaw, [.36, .22, .14]);
  // porch with columns
  addBox(o, L(0, 1.1, 7.6), 8, .12, 2, yaw, trim);
  addBox(o, L(0, 4.6, 7.6), 8.4, .14, 2.2, yaw, trim);
  for (let i = -3; i <= 3; i++) addPrism(o, L(i * 2.6, 2.85, 9.2), [0, 1, 0], .16, 1.7, 8, trim);
  // flagpole
  addPrism(o, L(-14, 5, 9), [0, 1, 0], .07, 5, 6, [.85, .85, .85]);
  const f0 = L(-14, 9.8, 9), f1 = L(-14, 8.6, 9), f2 = L(-16.2, 9.4, 9);
  pushTri(o, f0, f1, f2, [.9, .2, .16]); pushTri(o, f0, f2, f1, [.9, .2, .16]);
}
// ---- tiled close-up detail: r = grass blades / grain, g = small clumps, b = large patches ----
let DET_TEX = null;
function detailTex() {
  if (DET_TEX) return DET_TEX;
  const N = 256, rnd = mulberry(777);
  const blades = document.createElement('canvas'); blades.width = blades.height = N; const bx = blades.getContext('2d');
  bx.fillStyle = 'rgb(128,128,128)'; bx.fillRect(0, 0, N, N); bx.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const x0 = rnd() * N, y0 = rnd() * N, a = rnd() * 6.283, L = 2 + rnd() * 6, v = Math.round(70 + rnd() * 120);
    bx.strokeStyle = `rgba(${v},${v},${v},${.35 + rnd() * .5})`; bx.lineWidth = .6 + rnd() * .9;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { bx.beginPath(); bx.moveTo(x0 + ox, y0 + oy); bx.lineTo(x0 + ox + Math.cos(a) * L, y0 + oy + Math.sin(a) * L); bx.stroke(); }
  }
  const bd = bx.getImageData(0, 0, N, N).data;
  // periodic value noise
  const vn = (period, seed) => { const g = [], r2 = mulberry(seed); for (let i = 0; i < period * period; i++) g.push(r2()); const sm = t => t * t * (3 - 2 * t);
    return (x, y) => { const fx = x / N * period, fy = y / N * period, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy), G = (a, b) => g[((a % period) + period) % period + (((b % period) + period) % period) * period];
      return (G(ix, iy) * (1 - tx) + G(ix + 1, iy) * tx) * (1 - ty) + (G(ix, iy + 1) * (1 - tx) + G(ix + 1, iy + 1) * tx) * ty; }; };
  const n1 = vn(16, 11), n2 = vn(32, 12), n3 = vn(6, 13), n4 = vn(12, 14), n5 = vn(4, 15);
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
    const i = (y * N + xx) * 4;
    im.data[i] = bd[i];
    im.data[i + 1] = Math.round((n1(xx, y) * .65 + n2(xx, y) * .35) * 255);
    im.data[i + 2] = Math.round((n3(xx, y) * .6 + n4(xx, y) * .4) * 255);
    im.data[i + 3] = 255;
  }
  // small/large mixes for the colour drift (stored back in g of the large tile is fine)
  x.putImageData(im, 0, 0);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  if (RD.ext.aniso) gl.texParameterf(gl.TEXTURE_2D, RD.ext.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(RD.ext.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  DET_TEX = t; return t;
}
// ---- course painting ----
let NOISE_TILE = null;
function noiseTile() {
  if (NOISE_TILE) return NOISE_TILE;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { const v = 100 + Math.random() * 56; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); NOISE_TILE = c; return c;
}
function paintCourse(H, sun) {
  const HI = (gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048) >= 4096 && !RD.lowTex, TW = HI ? 2048 : 1024, TH = HI ? 4096 : 2048, c = document.createElement('canvas'); c.width = TW; c.height = TH;
  const x = c.getContext('2d'), sx = TW / (H.maxX - H.minX), sz = TH / (H.maxZ - H.minZ);
  const world = ctx => ctx.setTransform(sx, 0, 0, sz, -H.minX * sx, -H.minZ * sz);
  world(x);
  const d = H.def, g = d.green, R = mulberry(H.idx * 17 + 5), ST = H.style;
  x.fillStyle = ST.rough; x.fillRect(H.minX, H.minZ, H.maxX - H.minX, H.maxZ - H.minZ);
  if (ST.duff) {
    x.fillStyle = ST.duff; x.fillRect(H.minX, H.minZ, H.maxX - H.minX, H.maxZ - H.minZ);
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const [w, a] of [[120, .35], [96, .55], [76, 1]]) {
      x.globalAlpha = a; x.strokeStyle = ST.rough; x.lineWidth = w; x.beginPath(); H.play.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke();
      x.fillStyle = ST.rough; x.beginPath(); x.arc(g.x, g.z, w * .55, 0, 6.29); x.fill();
    }
    x.globalAlpha = 1;
    for (let i = 0; i < 2500; i++) { const px = H.minX + R() * (H.maxX - H.minX), pz = H.minZ + R() * (H.maxZ - H.minZ); x.fillStyle = R() < .5 ? 'rgba(120,70,35,.22)' : 'rgba(40,30,15,.25)'; x.beginPath(); x.arc(px, pz, .5 + R() * 2.5, 0, 6.29); x.fill(); }
  }
  for (let i = 0; i < 1800; i++) {
    const px = H.minX + R() * (H.maxX - H.minX), pz = H.minZ + R() * (H.maxZ - H.minZ), r = 2 + R() * 9;
    x.fillStyle = R() < .5 ? ST.mot[0] : ST.mot[1]; x.beginPath(); x.ellipse(px, pz, r, r * (0.6 + R() * .8), R() * 3, 0, 6.29); x.fill();
  }
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const w of d.waste) { x.fillStyle = ST.waste || ST.sand; x.beginPath(); x.ellipse(w[0], w[1], w[2], w[3], w[4] || 0, 0, 6.29); x.fill();
    for (let i = 0; i < w[2] * w[3] * .25; i++) { const a = R() * 6.28, q = Math.sqrt(R()), px = w[0] + Math.cos(a) * w[2] * q * .95, pz = w[1] + Math.sin(a) * w[3] * q * .95; x.fillStyle = R() < .6 ? 'rgba(120,90,50,.35)' : 'rgba(90,110,50,.45)'; x.beginPath(); x.arc(px, pz, .4 + R() * .9, 0, 6.29); x.fill(); } }
  x.strokeStyle = ST.cut;
  for (const [w, a] of [[10, .3], [8.5, .5], [7, 1]]) { x.globalAlpha = a; for (const s of H.segs) { x.lineWidth = s[4] + w; x.beginPath(); x.moveTo(s[0], s[1]); x.lineTo(s[2], s[3]); x.stroke(); } }
  x.globalAlpha = 1;
  // feathered fairway edge under the striped layer
  x.strokeStyle = ST.fair;
  for (const [w, a] of [[1.6, .35], [.8, .55]]) { x.globalAlpha = a; for (const s of H.segs) { x.lineWidth = s[4] + w; x.beginPath(); x.moveTo(s[0], s[1]); x.lineTo(s[2], s[3]); x.stroke(); } }
  x.globalAlpha = 1;
  // fairway layer with stripes
  const L = document.createElement('canvas'); L.width = TW; L.height = TH; const lx = L.getContext('2d'); world(lx);
  lx.lineCap = 'round'; lx.strokeStyle = ST.fair;
  for (const s of H.segs) { lx.lineWidth = s[4]; lx.beginPath(); lx.moveTo(s[0], s[1]); lx.lineTo(s[2], s[3]); lx.stroke(); }
  lx.fillStyle = ST.tee; lx.beginPath(); if (lx.roundRect) lx.roundRect(d.tee - 5, -4, 10, 8, 1.6); else lx.rect(d.tee - 5, -4, 10, 8); lx.fill();
  lx.globalCompositeOperation = 'source-atop';
  for (let z = H.minZ; z < H.maxZ; z += 24) { lx.fillStyle = 'rgba(255,255,220,.075)'; lx.fillRect(H.minX, z, H.maxX - H.minX, 12); lx.fillStyle = 'rgba(0,40,0,.05)'; lx.fillRect(H.minX, z + 12, H.maxX - H.minX, 12); }
  x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(L, 0, 0); world(x);
  if (H.cartPath) {
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = 'rgba(40,40,30,.35)'; x.lineWidth = 3.4; x.beginPath(); H.cartPath.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke();
    x.strokeStyle = ST.mesa ? '#cdbf9f' : '#b4afa2'; x.lineWidth = 2.6; x.stroke();
  }
  if (ST.snow) for (let i = 0; i < 90; i++) { const px = H.minX + R() * (H.maxX - H.minX), pz = H.minZ + R() * (H.maxZ - H.minZ); if (H.playDist(px, pz) < 75) continue; x.fillStyle = 'rgba(240,245,250,.85)'; x.beginPath(); x.ellipse(px, pz, 4 + R() * 12, 3 + R() * 8, R() * 3, 0, 6.29); x.fill(); }
  for (const p of d.ponds) { x.fillStyle = ST.mud; x.beginPath(); x.ellipse(p[0], p[1], p[2] * .85, p[3] * .85, p[4] || 0, 0, 6.29); x.fill(); }
  for (const k of d.creeks) { x.strokeStyle = ST.mud; x.lineWidth = k.w * .6; x.beginPath(); k.pts.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); }
  if (d.ponds.length) { const gf = 1 + 11 / Math.min(g.rx, g.rz); x.fillStyle = ST.rough; x.beginPath(); x.ellipse(g.x, g.z, (g.rx + 1.5) * gf, (g.rz + 1.5) * gf, g.rot, 0, 6.29); x.fill(); }
  // bunkers
  for (const b of d.bunkers) {
    x.fillStyle = ST.sandRim; x.beginPath(); x.arc(b[0], b[1], b[2] + .35, 0, 6.29); x.fill();
    x.fillStyle = ST.sand; x.beginPath(); x.arc(b[0], b[1], b[2], 0, 6.29); x.fill();
    const gr = x.createRadialGradient(b[0] - b[2] * .25, b[1] - b[2] * .25, b[2] * .1, b[0], b[1], b[2]);
    gr.addColorStop(0, 'rgba(255,252,236,.45)'); gr.addColorStop(.7, 'rgba(255,250,230,.08)'); gr.addColorStop(1, 'rgba(90,70,40,.28)');
    x.fillStyle = gr; x.beginPath(); x.arc(b[0], b[1], b[2], 0, 6.29); x.fill();
  }
  // fringe & green
  x.fillStyle = ST.fringe; for (const [w, a] of [[2.4, .35], [2, .6], [1.6, 1]]) { x.globalAlpha = a; x.beginPath(); x.ellipse(g.x, g.z, g.rx + w, g.rz + w, g.rot, 0, 6.29); x.fill(); } x.globalAlpha = 1;
  x.save(); x.beginPath(); x.ellipse(g.x, g.z, g.rx, g.rz, g.rot, 0, 6.29); x.clip();
  x.fillStyle = ST.green; x.fillRect(g.x - 30, g.z - 30, 60, 60);
  for (let i = -40; i < 40; i += 4) { x.fillStyle = 'rgba(255,255,230,.05)'; x.beginPath(); x.moveTo(g.x + i, g.z - 30); x.lineTo(g.x + i + 2, g.z - 30); x.lineTo(g.x + i + 32, g.z + 30); x.lineTo(g.x + i + 30, g.z + 30); x.fill(); }
  x.restore();
  // baked tree shadows
  const ox = -sun[0] / Math.max(sun[1], .25), oz = -sun[2] / Math.max(sun[1], .25);
  x.fillStyle = 'rgba(8,35,8,.34)';
  for (const t of H.trees) {
    const cy = t.type === 1 ? t.h * .62 : t.type === 0 ? t.h * .45 : t.type === 2 ? t.h * .9 : t.type === 5 ? t.h * .72 : t.h * .5, rr = t.type === 3 ? .7 : t.type === 4 ? t.r * .9 : t.r * 1.05;
    let dx = ox * cy, dz = oz * cy; const dl = Math.hypot(dx, dz), mx = t.type === 5 ? 45 : 30; if (dl > mx) { dx *= mx / dl; dz *= mx / dl; }
    if (t.type === 5) { x.fillStyle = 'rgba(8,30,10,.22)'; x.beginPath(); x.ellipse(t.x + dx, t.z + dz, rr * 1.2, rr * 1.2, 0, 0, 6.29); x.fill(); x.fillStyle = 'rgba(8,35,8,.34)'; x.beginPath(); x.ellipse(t.x + ox * .6, t.z + oz * .6, t.rt * 1.4, t.rt * 1.4, 0, 0, 6.29); x.fill(); continue; }
    x.fillStyle = 'rgba(8,35,8,.14)'; x.beginPath(); x.ellipse(t.x + dx, t.z + dz, rr * 1.18, rr * 1.18, 0, 0, 6.29); x.fill();
    x.fillStyle = 'rgba(8,35,8,.26)'; x.beginPath(); x.ellipse(t.x + dx, t.z + dz, rr * .97, rr * .97, 0, 0, 6.29); x.fill();
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .04;
  x.fillStyle = x.createPattern(noiseTile(), 'repeat'); x.fillRect(0, 0, TW, TH);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  return c;
}

// Build all static GPU assets for a hole
function buildScene(H, T) {
  const sc = {};
  const step = 2, nx = Math.round((H.maxX - H.minX) / step) + 1, nz = Math.round((H.maxZ - H.minZ) / step) + 1;
  const v = new Float32Array(nx * nz * 8);
  let k = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = H.minX + i * step, z = H.minZ + j * step, y = H.height(x, z), n = H.normal(x, z);
    v[k++] = x; v[k++] = y; v[k++] = z; v[k++] = n[0]; v[k++] = n[1]; v[k++] = n[2]; v[k++] = i / (nx - 1); v[k++] = j / (nz - 1);
  }
  const big = nx * nz > 65535, idx = big ? new Uint32Array((nx - 1) * (nz - 1) * 6) : new Uint16Array((nx - 1) * (nz - 1) * 6);
  k = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  sc.terrain = mkMesh(v, [3, 3, 2], idx);
  const cnv = paintCourse(H, T.sun);
  sc.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sc.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cnv);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (RD.ext.aniso) gl.texParameterf(gl.TEXTURE_2D, RD.ext.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(RD.ext.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  // trees
  const o = [], R = mulberry(H.idx * 3 + 11);
  const ST = H.style, AUT = [[.85, .32, .1], [.78, .18, .1], [.92, .62, .14], [.62, .5, .14], [.55, .22, .12], [.3, .45, .16]];
  for (const t of H.trees) {
    const sh = .75 + t.c * .4;
    if (t.type === 0) {
      addCyl(o, t.x, t.y, t.z, .24, t.h * .35, 5, [.33 * sh, .23 * sh, .15 * sh]);
      const col = ST.autumn ? [.1 * sh, .26 * sh, .14 * sh] : [.11 * sh, .30 * sh, .15 * sh], rot = R() * 6;
      const far = H.playDist(t.x, t.z) > 55, tiers = far ? 3 : 4, sg = far ? 7 : 9;
      for (let k = 0; k < tiers; k++) {
        const f = k / tiers, y0 = t.h * (.2 + f * .62), y1 = t.h * (.46 + f * .54 + (k === tiers - 1 ? .02 : 0)), rr = t.r * (1.05 - f * .72);
        coneTier(o, t.x, t.y, t.z, rr, y0, y1, sg, col.map(v => v * (1 + f * .18)), rot + k * .9, rr * .18);
      }
      if (ST.snow) { coneTier(o, t.x, t.y, t.z, t.r * .3, t.h * .84, t.h * 1.02, 9, [.88, .91, .96], rot + .2, .05); for (let k = 0; k < 3; k++) { const f = k / 4; addCone(o, t.x, t.y, t.z, t.r * (1.05 - f * .72) * .45, t.h * (.46 + f * .54) - .02 - t.h * .07, t.h * (.46 + f * .54) - t.h * .03, 9, [.9, .93, .97], rot + k * .9); } }
    } else if (t.type === 1) {
      addCyl(o, t.x, t.y, t.z, .28, t.h * .5, 5, [.33 * sh, .23 * sh, .15 * sh]);
      const col = ST.autumn ? AUT[Math.floor(t.c * AUT.length) % AUT.length].map(v => v * (.85 + R() * .3)) : ST.mesa ? [.42 + .1 * t.c, .46 + .08 * t.c, .22] : [.2 + .12 * t.c, .40 + .12 * t.c, .14];
      const cy = t.y + t.cy, seed = Math.round(t.x * 7 + t.z * 13);
      if (H.playDist(t.x, t.z) > 55) leafBlob(o, t.x, cy, t.z, t.r, t.r * .86, t.r, col, seed);
      else { leafBlob(o, t.x, cy, t.z, t.r * .8, t.r * .7, t.r * .8, col, seed);
        for (let k = 0; k < 2; k++) { const a = k * 3.1 + t.c * 4, d = t.r * .45; leafBlob(o, t.x + Math.cos(a) * d, cy + (k ? .18 : -.05) * t.r, t.z + Math.sin(a) * d, t.r * .6, t.r * .52, t.r * .6, col.map(v => v * (.94 + k * .1)), seed + k * 31 + 5); } }
    } else if (t.type === 2) {
      // palm: curved trunk + drooping fronds
      const lean = R() * 6.28, lx = Math.cos(lean), lz = Math.sin(lean), bark = [.45 * sh, .34 * sh, .22 * sh];
      let px = t.x, pz = t.z;
      for (let k = 0; k < 5; k++) { const y0 = t.y + t.h * k / 5, nx = t.x + lx * (k + 1) ** 2 * .06, nz = t.z + lz * (k + 1) ** 2 * .06; addCyl(o, px, y0, pz, .22 - k * .02, t.h / 5 + .05, 6, bark); px = nx; pz = nz; }
      const top = [px, t.y + t.h, pz], leaf = [.2 + .1 * t.c, .48 + .1 * t.c, .16];
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * 6.28 + R() * .3, ca = Math.cos(a), sa = Math.sin(a), L = 3 + R();
        const mid = [top[0] + ca * L * .5, top[1] + .5, top[2] + sa * L * .5], tip = [top[0] + ca * L, top[1] - 1.1, top[2] + sa * L];
        const sx = -sa * .55, sz = ca * .55;
        pushTri(o, top, [mid[0] + sx, mid[1], mid[2] + sz], mid, leaf); pushTri(o, top, mid, [mid[0] - sx, mid[1], mid[2] - sz], leaf);
        pushTri(o, [mid[0] + sx, mid[1], mid[2] + sz], tip, mid, leaf); pushTri(o, mid, tip, [mid[0] - sx, mid[1], mid[2] - sz], leaf);
      }
    } else if (t.type === 3) {
      // saguaro cactus
      const cc = [.28 * sh, .48 * sh, .26 * sh];
      addCyl(o, t.x, t.y, t.z, .38, t.h, 8, cc); addCone(o, t.x, t.y, t.z, .38, t.h, t.h + .35, 8, cc, 0);
      const arms = 1 + Math.floor(t.c * 2.99);
      for (let k = 0; k < arms; k++) {
        const a = k * 2.4 + t.c * 6, ca = Math.cos(a), sa = Math.sin(a), ay = t.y + t.h * (.35 + k * .15), ah = t.h * (.25 + .1 * k);
        addCyl(o, t.x + ca * .35, ay, t.z + sa * .35, .26, .25, 6, cc);
        for (let s = 0; s < 4; s++) addCyl(o, t.x + ca * (.4 + s * .17), ay + s * .05, t.z + sa * (.4 + s * .17), .26, .3, 6, cc);
        addCyl(o, t.x + ca * 1.05, ay + .2, t.z + sa * 1.05, .26, ah, 6, cc); addCone(o, t.x + ca * 1.05, ay + .2, t.z + sa * 1.05, .26, ah, ah + .25, 6, cc, 0);
      }
    } else if (t.type === 6) {
      // gorse: dense dark bush flecked with yellow flowers
      const cy = t.y + t.cy, base = [.2 * sh, .32 * sh, .12 * sh], seed = Math.round(t.x * 11 + t.z * 5);
      leafBlob(o, t.x, cy, t.z, t.r, t.r * .75, t.r, base, seed);
      for (let k = 0; k < 22; k++) { const a = R() * 6.283, e = R() * 1.2 - .1, n = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], p = [t.x + n[0] * t.r * 1.03, cy + n[1] * t.r * .8, t.z + n[2] * t.r * 1.03], q = .18, fc = [.98, .8, .15];
        pushTriV(o, [p[0] - q, p[1], p[2]], [p[0] + q * .5, p[1] + q, p[2] + q * .3], [p[0] + q * .5, p[1] - q * .4, p[2] - q], n, n, n, fc, fc, fc); }
    } else if (t.type === 5) {
      // coast redwood: flared, tapering red trunk with high, layered canopy
      const bark = [.47 * sh, .24 * sh, .15 * sh], lean = (t.c - .5) * .6;
      addTaper(o, t.x, t.y - .5, t.z, t.rt * 1.75, t.rt, 3.2, 10, [bark[0] * .9, bark[1] * .9, bark[2] * .9]);
      addTaper(o, t.x, t.y + 2.7, t.z, t.rt, t.rt * .4, t.h * .93 - 2.7, 10, bark, lean, -lean);
      const leaf = [.08 * sh, .21 * sh, .12 * sh], rot = R() * 6;
      for (let k = 0; k < 6; k++) {
        const b = t.h * (.55 + k * .075), rr = t.r * (1.05 - k * .13) * (.85 + R() * .3), top = b + t.h * .12;
        const lc = [leaf[0] * (1 + k * .06), leaf[1] * (1 + k * .06), leaf[2] * (1 + k * .05)];
        addCone(o, t.x + lean * (b / t.h), t.y, t.z - lean * (b / t.h), rr, b, top, 7, lc, rot + k * .7);
      }
    } else {
      // boulder
      const col = ST.mesa ? [.62 * sh, .38 * sh, .26 * sh] : [.5 * sh, .5 * sh, .48 * sh], cy = t.y + t.r * .45;
      for (const tri of ICO1) {
        const pts = tri.map(p => { const j = 1 + (hash2(Math.round(p[0] * 40), Math.round(p[1] * 40) + Math.round(p[2] * 40) * 7, Math.round(t.x * 3)) - .5) * .5; return [t.x + p[0] * t.r * j, cy + p[1] * t.r * .7 * j, t.z + p[2] * t.r * j * .9]; });
        pushTri(o, pts[0], pts[1], pts[2], col);
      }
    }
  }
  // ferns
  for (const f of (H.ferns || [])) {
    const col = [.2 + .08 * f.c, .45 + .1 * f.c, .14], n = 7, base = [f.x, f.y - .02, f.z];
    for (let k = 0; k < n; k++) {
      const a = f.a + k / n * 6.283, ca = Math.cos(a), sa = Math.sin(a), L = f.s * (1 + .3 * ((k * 5) % 3) / 2);
      const mid = [f.x + ca * L * .55, f.y + L * .55, f.z + sa * L * .55], tip = [f.x + ca * L * 1.05, f.y + L * .25, f.z + sa * L * 1.05];
      const sx = -sa * L * .16, sz = ca * L * .16;
      pushTri(o, base, [mid[0] + sx, mid[1], mid[2] + sz], mid, col); pushTri(o, base, mid, [mid[0] - sx, mid[1], mid[2] - sz], col);
      pushTri(o, [mid[0] + sx, mid[1], mid[2] + sz], tip, mid, col); pushTri(o, mid, tip, [mid[0] - sx, mid[1], mid[2] - sz], col);
    }
  }
  // props
  for (const pr of H.def.props) {
    if (pr.k === 'lh') {
      const y = H.height(pr.x, pr.z) - .3;
      for (let k = 0; k < 6; k++) addCyl(o, pr.x, y + k * 3.2, pr.z, 2.4 - k * .22, 3.25, 12, k % 2 ? [.85, .18, .14] : [.96, .95, .92]);
      addCyl(o, pr.x, y + 19.2, pr.z, 1.3, 2.2, 10, [1, .92, .55]); addCone(o, pr.x, y, pr.z, 1.7, 21.4, 23.6, 10, [.2, .2, .22], 0);
      addCyl(o, pr.x, y - .5, pr.z, 4, .8, 12, [.6, .6, .58]);
    }
  }
  // dry-stone walls
  for (const wl of H.def.walls) for (let i = 1; i < wl.length; i++) {
    const a = wl[i - 1], b = wl[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (let d = 0; d < L; d += 1.15) {
      const px = a[0] + (b[0] - a[0]) * d / L, pz = a[1] + (b[1] - a[1]) * d / L, gy = H.height(px, pz);
      if (gy < WATER + .2) continue;
      for (let k = 0; k < 2; k++) { const sh = .8 + R() * .3; addBox(o, [px + (R() - .5) * .1, gy + .22 + k * .42, pz], .34 + R() * .08, .2 + R() * .03, .55, yaw + (R() - .5) * .2, [.5 * sh, .49 * sh, .45 * sh]); }
    }
  }
  // tee furniture: markers, bench, ball washer, hole sign
  { const tx = H.tee.x, ty = H.tee.y, tc = ST.teeCol || [.15, .35, .85];
    for (const sx of [-1, 1]) { addBox(o, [tx + sx * 3.6, ty + .12, 3.4], .14, .12, .14, .3, tc); }
    const by = H.height(tx - 9, -5);
    addBox(o, [tx - 9, by + .45, -5], 1, .05, .22, 0, [.5, .33, .2]); addBox(o, [tx - 9, by + .75, -5.2], 1, .2, .04, 0, [.5, .33, .2]);
    for (const sx of [-1, 1]) addBox(o, [tx - 9 + sx * .85, by + .22, -5], .05, .22, .2, 0, [.15, .15, .16]);
    const wy = H.height(tx + 8, -2.5);
    addPrism(o, [tx + 8, wy + .5, -2.5], [0, 1, 0], .045, .5, 6, [.18, .3, .2]); addBox(o, [tx + 8, wy + 1.08, -2.5], .14, .12, .1, 0, tc);
    const sy = H.height(tx - 7.5, -2.5);
    for (const sx of [-1, 1]) addPrism(o, [tx - 7.5 + sx * .55, sy + .55, -2.5], [0, 1, 0], .04, .55, 6, [.3, .22, .14]);
    addBox(o, [tx - 7.5, sy + 1.25, -2.5], .75, .42, .05, Math.PI, [.12, .3, .2]);
  }
  // cart (on the path when there is one) and clubhouse on opening holes
  if (H.noCart) { }
  else if (H.cartPath && H.cartPath.length > 2) { const p = H.cartPath[1], q = H.cartPath[2], yw = Math.atan2(q[0] - p[0], q[1] - p[1]); addCart(o, p[0], H.height(p[0], p[1]), p[1], yw); }
  else if (!ST.ocean) addCart(o, H.tee.x - 13, H.height(H.tee.x - 13, -9), -9, .4);
  if (H.opener) { const cx0 = H.tee.x + 30, cz0 = -36; addClubhouse(o, cx0, H.height(cx0, cz0) - .3, cz0, -.25); }
  // yardage posts (red 100, white 150, blue 200 yds to the green)
  for (const [yd, col] of [[100, [.85, .15, .12]], [150, [.95, .95, .95]], [200, [.15, .3, .85]]]) {
    const dd = H.length - yd / M2Y; if (dd < 60) continue;
    const pa = (() => { const pl = H.play; let acc = 0; for (let i = 1; i < pl.length; i++) { const a = pl[i - 1], b = pl[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + l >= dd) { const t = (dd - acc) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } acc += l; } return null; })();
    if (!pa) continue;
    let off = 0; for (let k = 0; k < 40 && H.fairDist(pa[0] - Math.cos(pa[2]) * off, pa[1] + Math.sin(pa[2]) * off) < 1.5; k++) off += 1;
    const px = pa[0] - Math.cos(pa[2]) * (off + 1.5), pz = pa[1] + Math.sin(pa[2]) * (off + 1.5), py = H.height(px, pz);
    if (py < WATER + .2) continue;
    addPrism(o, [px, py + .35, pz], [0, 1, 0], .06, .35, 6, [.95, .95, .95]); addPrism(o, [px, py + .78, pz], [0, 1, 0], .075, .08, 6, col);
  }
  // grass tufts along the edges of play
  { const TR = mulberry(H.idx * 31 + 7), base = ST.tuft || [hexC(ST.rough, 1.15), hexC(ST.rough, .85)], tall = ST.ocean ? 2 : ST.mesa ? 1.2 : 1, n = ST.redwood ? 0 : 1600;
    for (let i = 0, made = 0; i < n * 5 && made < n; i++) {
      const px = H.minX + 14 + TR() * (H.maxX - H.minX - 28), pz = H.minZ + 12 + TR() * (H.maxZ - H.minZ - 24), fd = H.fairDist(px, pz);
      if (fd < .8 || fd > 30 || TR() > 1 - fd / 40) continue;
      if (H.surface(px, pz) !== S_ROUGH || Math.sqrt(H.greenQ(px, pz, 1.5)) < 1.15) continue;
      const py = H.height(px, pz); if (py < WATER + .2) continue;
      made++; const col = base[made % 2], hgt = (.28 + TR() * .4) * tall;
      for (let k = 0; k < 3; k++) { const a = TR() * 6.28, ca = Math.cos(a) * .09, sa = Math.sin(a) * .09, lx = Math.cos(a + 1.6) * hgt * .35, lz = Math.sin(a + 1.6) * hgt * .35;
        pushTri(o, [px - ca, py, pz - sa], [px + ca, py, pz + sa], [px + lx, py + hgt, pz + lz], col.map(v => v * (.9 + k * .08))); }
    }
  }
  // mountains ring
  const cx = (H.minX + H.maxX) / 2, cz = H.maxZ * .45, seg = 120;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * 6.283, a1 = (i + 1) / seg * 6.283;
    const hgt = ST.mesa ? (a => { const n = 0.5 + 0.5 * vnoise(Math.cos(a) * 4 + 10, Math.sin(a) * 4 + 10, 4); return 40 + 150 * sstep(.42, .5, n) + 15 * vnoise(a * 30, 2, 5); })
      : ST.snow ? (a => 120 + 280 * (0.5 + 0.5 * vnoise(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10, 4)) + 60 * Math.abs(vnoise(a * 14, 1, 5)))
      : ST.ocean ? (a => 20 + 90 * Math.max(0, vnoise(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10, 4)) + 15 * vnoise(a * 9, 1, 5))
      : (a => 70 + 160 * (0.5 + 0.5 * vnoise(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10, 4)) + 40 * vnoise(a * 9, 1, 5));
    const r0 = 760, r1 = 1100;
    const b0 = [cx + Math.cos(a0) * r0, -3, cz + Math.sin(a0) * r0], b1 = [cx + Math.cos(a1) * r0, -3, cz + Math.sin(a1) * r0];
    const t0 = [cx + Math.cos(a0) * r1, hgt(a0), cz + Math.sin(a0) * r1], t1 = [cx + Math.cos(a1) * r1, hgt(a1), cz + Math.sin(a1) * r1];
    const col = ST.mtn.map((v, i) => v * .6 + T.mtn[i] * .4);
    if (ST.snow) {
      const m0 = lerp3(b0, t0, .6), m1 = lerp3(b1, t1, .6), sc_ = [.9, .93, .97].map((v, i) => v * .8 + T.fog[i] * .2);
      pushTri(o, b0, b1, m0, col); pushTri(o, b1, m1, m0, col); pushTri(o, m0, m1, t0, sc_); pushTri(o, m1, t1, t0, sc_);
    } else { pushTri(o, b0, b1, t0, col); pushTri(o, b1, t1, t0, col); }
  }
  // ground frame beyond the course
  const gy = -3, F = 1600, gc = ST.far.map((v, i) => v * .6 + T.far[i] * .4);
  const quad = (x0, z0, x1, z1) => { pushTri(o, [x0, gy, z0], [x0, gy, z1], [x1, gy, z0], gc); pushTri(o, [x1, gy, z0], [x0, gy, z1], [x1, gy, z1], gc); };
  quad(H.minX - F, H.minZ - F, H.minX, H.maxZ + F); quad(H.maxX, H.minZ - F, H.maxX + F, H.maxZ + F);
  quad(H.minX, H.minZ - F, H.maxX, H.minZ); quad(H.minX, H.maxZ, H.maxX, H.maxZ + F);
  sc.trees = mkMesh(new Float32Array(o), [3, 3, 3], null);
  // water plane
  const W = WATER;
  const E = (ST.ocean || H.def.ocean) ? 1800 : 0, a0 = H.minX - E, a1 = H.maxX + E, b0 = H.minZ - E, b1 = H.maxZ + E;
  sc.water = mkMesh(new Float32Array([a0, W, b0, a0, W, b1, a1, W, b0, a1, W, b0, a0, W, b1, a1, W, b1]), [3], null);
  sc.hasWater = H.def.ponds.length > 0 || H.def.creeks.length > 0;
  sc.deep = ST.deep;
  // cup + pole
  const cu = [], py = H.pin.y;
  for (let i = 0; i < 20; i++) {
    const a0 = i / 20 * 6.283, a1 = (i + 1) / 20 * 6.283;
    const rp = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    pushTri(cu, [0, .004, 0], rp(CUP_R, a1, .004), rp(CUP_R, a0, .004), [.03, .03, .03]);
    pushTri(cu, rp(CUP_R, a0, .005), rp(CUP_R, a1, .005), rp(CUP_R + .01, a0, .005), [.95, .95, .95]);
    pushTri(cu, rp(CUP_R, a1, .005), rp(CUP_R + .01, a1, .005), rp(CUP_R + .01, a0, .005), [.95, .95, .95]);
  }
  sc.cup = mkMesh(new Float32Array(cu), [3, 3, 3], null);
  const po = []; addCyl(po, 0, 0, 0, .0127, 2.13, 6, [.97, .97, .95]); addCyl(po, 0, 2.13, 0, .02, .03, 6, [1, .85, .2]);
  sc.pole = mkMesh(new Float32Array(po), [3, 3, 3], null);
  // green grid
  const gl_ = [], gg = H.green, ext = Math.max(gg.rx, gg.rz) + 3;
  const slopeCol = (x, z) => { const n = H.normal(x, z), s = Math.hypot(n[0], n[2]) / n[1]; const t = clamp(s / .045, 0, 1); return [1, 1 - t * .15, 1 - t * .6, .16 + t * .22]; };
  for (let a = -ext; a <= ext; a += 1) for (let b = -ext; b < ext; b += 1) {
    for (const [x0, z0, x1, z1] of [[gg.x + a, gg.z + b, gg.x + a, gg.z + b + 1], [gg.x + b, gg.z + a, gg.x + b + 1, gg.z + a]]) {
      if (H.greenQ(x0, z0, 0) > 1 || H.greenQ(x1, z1, 0) > 1) continue;
      const c0 = slopeCol(x0, z0), c1 = slopeCol(x1, z1);
      gl_.push(x0, H.height(x0, z0) + .015, z0, ...c0, x1, H.height(x1, z1) + .015, z1, ...c1);
    }
  }
  sc.grid = mkMesh(new Float32Array(gl_), [3, 4], null);
  sc.flow = [];
  const FR = mulberry(7);
  for (let i = 0; i < 260; i++) sc.flow.push({ x: gg.x, z: gg.z, life: 0, R: FR });
  return sc;
}
function freeScene(sc) {
  if (!sc) return;
  for (const m of [sc.terrain, sc.trees, sc.water, sc.cup, sc.pole, sc.grid]) if (m) { gl.deleteBuffer(m.vb); if (m.ib) gl.deleteBuffer(m.ib); }
  gl.deleteTexture(sc.tex);
}

// ---- per-frame dynamic batches ----
const RB = { tri: [], add: [], pts: [] };
function ribbon(arr, pts, wFn, cFn) {
  const n = pts.length / 3; if (n < 2) return;
  const cam = CAM.eye;
  let pl = null, pr = null, pc = null;
  for (let i = 0; i < n; i++) {
    const p = [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]];
    const a = i > 0 ? [pts[i * 3 - 3], pts[i * 3 - 2], pts[i * 3 - 1]] : p, b = i < n - 1 ? [pts[i * 3 + 3], pts[i * 3 + 4], pts[i * 3 + 5]] : p;
    const tg = sub(b, a), vv = sub(cam, p), dist = Math.hypot(vv[0], vv[1], vv[2]);
    let s = cross(tg, vv); const sl = Math.hypot(s[0], s[1], s[2]); if (sl < 1e-9) continue;
    const w = wFn(i, dist) / 2; s = scl(s, w / sl);
    const L = add(p, s), Rr = sub(p, s), c = cFn(i, n);
    if (pl) { arr.push(...pl, ...pc, ...pr, ...pc, ...L, ...c, ...pr, ...pc, ...L, ...c, ...Rr, ...c); }
    pl = L; pr = Rr; pc = c;
  }
}
function fan(arr, cx, cy, cz, r, col, H) {
  const seg = 14;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * 6.283, a1 = (i + 1) / seg * 6.283;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r, x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    const y0 = H ? H.height(x0, z0) + .02 : cy, y1 = H ? H.height(x1, z1) + .02 : cy;
    arr.push(cx, cy, cz, ...col, x0, y0, z0, col[0], col[1], col[2], 0, x1, y1, z1, col[0], col[1], col[2], 0);
  }
}
function drawDyn(arr, mode) {
  if (!arr.length) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, RD.dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
  bindLayout(RD.dyn, [3, 4]); gl.drawArrays(mode, 0, arr.length / 7);
}

const CAM = { eye: [0, 10, -20], look: [0, 0, 50], fov: 50, vp: null, f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] };
function setCommon(pr, T) {
  const u = pr.u;
  gl.uniform3fv(u.uSun, T.sun); gl.uniform3fv(u.uSunC, T.sunC); gl.uniform3fv(u.uSky, T.sky); gl.uniform3fv(u.uGnd, T.gnd);
  gl.uniform3fv(u.uFog, T.fog); gl.uniform3fv(u.uCam, CAM.eye); gl.uniform1f(u.uFogK, T.fogK);
  if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, CAM.vp);
}
function renderFrame(st) {
  const T = st.T, w = cv.width, h = cv.height, asp = w / h;
  gl.viewport(0, 0, w, h);
  const near = st.near || .3;
  const P = m4persp(CAM.fov * Math.PI / 180, asp, near, 4000), V = m4look(CAM.eye, CAM.look, [0, 1, 0]);
  CAM.vp = m4mul(P, V);
  CAM.f = nrm(sub(CAM.look, CAM.eye)); CAM.r = nrm(cross(CAM.f, [0, 1, 0])); CAM.u = cross(CAM.r, CAM.f);
  CAM.tan = Math.tan(CAM.fov * Math.PI / 360); CAM.asp = asp;
  gl.clearColor(T.fog[0], T.fog[1], T.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
  gl.useProgram(RD.pS.p); setCommon(RD.pS, T);
  gl.uniform3fv(RD.pS.u.uF, CAM.f); gl.uniform3fv(RD.pS.u.uR, scl(CAM.r, CAM.tan * asp)); gl.uniform3fv(RD.pS.u.uU, scl(CAM.u, CAM.tan)); gl.uniform3fv(RD.pS.u.uZen, T.zen);
  drawMesh(RD.sky);
  gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
  const sc = st.sc; if (!sc) return;
  // terrain
  gl.useProgram(RD.pT.p); setCommon(RD.pT, T);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, detailTex()); gl.uniform1i(RD.pT.u.uDet, 1);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sc.tex); gl.uniform1i(RD.pT.u.uTex, 0);
  drawMesh(sc.terrain);
  // meshes
  gl.useProgram(RD.pM.p); setCommon(RD.pM, T);
  const uM = RD.pM.u;
  gl.uniform1f(uM.uE, 0); gl.uniform3fv(uM.uTint, [1, 1, 1]); gl.uniformMatrix4fv(uM.uM, false, M4I);
  gl.disable(gl.CULL_FACE);
  drawMesh(sc.trees);
  const pin = st.pin, pinS = st.pinScale || 1;
  gl.uniformMatrix4fv(uM.uM, false, m4trs([pin.x, pin.y, pin.z], 0, 1)); drawMesh(sc.cup);
  if (st.flagOn) {
    gl.uniformMatrix4fv(uM.uM, false, m4trs([pin.x, pin.y, pin.z], 0, pinS)); drawMesh(sc.pole);
    // waving flag
    const f = [], wd = st.windDir, cw = Math.cos(wd), sw = Math.sin(wd), tt = st.time;
    const fp = (u, v) => { const wave = Math.sin(u * 5 - tt * (4 + st.windSpeed)) * .05 * u * (0.3 + st.windSpeed / 6); const lx = u * .5, lz = wave; return [pin.x + (lx * sw + lz * cw) * pinS, pin.y + (2.1 - v * .35) * pinS, pin.z + (lx * cw - lz * sw) * pinS]; };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      const a = fp(i / 6, j / 2), b = fp((i + 1) / 6, j / 2), c = fp(i / 6, (j + 1) / 2), d = fp((i + 1) / 6, (j + 1) / 2);
      pushTri(f, a, c, b, st.flagCol); pushTri(f, b, c, d, st.flagCol);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, RD.dynM); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.DYNAMIC_DRAW);
    gl.uniformMatrix4fv(uM.uM, false, M4I); gl.uniform1f(uM.uE, .35); bindLayout(RD.dynM, [3, 3, 3]); gl.drawArrays(gl.TRIANGLES, 0, f.length / 9); gl.uniform1f(uM.uE, 0);
  }
  if (st.golfers && st.golfers.length) {
    gl.bindBuffer(gl.ARRAY_BUFFER, RD.dynM); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(st.golfers), gl.DYNAMIC_DRAW);
    gl.uniformMatrix4fv(uM.uM, false, M4I); gl.uniform3fv(uM.uTint, [1, 1, 1]); gl.uniform1f(uM.uE, .08);
    bindLayout(RD.dynM, [3, 3, 3]); gl.drawArrays(gl.TRIANGLES, 0, st.golfers.length / 9); gl.uniform1f(uM.uE, 0);
  }
  gl.enable(gl.CULL_FACE);
  for (const b of st.balls) {
    gl.uniform3fv(uM.uTint, b.col); gl.uniform1f(uM.uE, .25);
    gl.uniformMatrix4fv(uM.uM, false, m4trs(b.p, 0, BR * b.s)); drawMesh(RD.ball);
  }
  gl.uniform1f(uM.uE, 0);
  // water
  if (sc.hasWater) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(RD.pW.p); setCommon(RD.pW, T); gl.uniform1f(RD.pW.u.uT, st.time); gl.uniform3fv(RD.pW.u.uDeep, sc.deep ? sc.deep.map((v, i) => (v + T.deep[i]) / 2) : T.deep);
    drawMesh(sc.water); gl.disable(gl.BLEND);
  }
  // lines/ribbons
  gl.useProgram(RD.pL.p); setCommon(RD.pL, T); gl.uniform1f(RD.pL.u.uPt, 0); gl.uniform1f(RD.pL.u.uPS, 1);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
  drawDyn(RB.tri, gl.TRIANGLES);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  if (st.showGrid) {
    drawMesh(sc.grid, gl.LINES);
    if (RB.pts.length) { gl.uniform1f(RD.pL.u.uPt, 1); gl.uniform1f(RD.pL.u.uPS, Math.min(h, w) * .07); drawDyn(RB.pts, gl.POINTS); gl.uniform1f(RD.pL.u.uPt, 0); }
  }
  gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  drawDyn(RB.add, gl.TRIANGLES);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  RB.tri.length = 0; RB.add.length = 0; RB.pts.length = 0;
}
function project(p) {
  const m = CAM.vp; if (!m) return null;
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w < 0.1) return null;
  return [(x / w * .5 + .5) * cv.clientWidth, (1 - (y / w * .5 + .5)) * cv.clientHeight, w];
}
function screenRay(sx, sy) {
  const nx = sx / cv.clientWidth * 2 - 1, ny = 1 - sy / cv.clientHeight * 2;
  return nrm(add(CAM.f, add(scl(CAM.r, nx * CAM.tan * CAM.asp), scl(CAM.u, ny * CAM.tan))));
}
function rayTerrain(H, o, d) {
  let t = 0.5, prev = 0;
  for (let i = 0; i < 2000 && t < 1500; i++) {
    const p = add(o, scl(d, t));
    if (p[0] < H.minX || p[0] > H.maxX || p[2] < H.minZ || p[2] > H.maxZ) { if (t > 50) return null; }
    else if (p[1] < H.height(p[0], p[2])) {
      let a = prev, b = t;
      for (let k = 0; k < 20; k++) { const m = (a + b) / 2, q = add(o, scl(d, m)); if (q[1] < H.height(q[0], q[2])) b = m; else a = m; }
      return add(o, scl(d, (a + b) / 2));
    }
    prev = t; t += Math.max(.25, t * .01);
  }
  return null;
}

// ---- golfer avatar (procedural, smooth-shaded, right-handed) ----
function rotAx(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a), kv = cross(k, v), kd = dot(k, v);
  return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
}
function pv9(o, p, n, c) { o.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]); }
const USPH = (() => { const la = 6, lo = 10, v = []; for (let i = 0; i <= la; i++) { const t = i / la * Math.PI; for (let j = 0; j <= lo; j++) { const p = j / lo * 6.283; v.push([Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]); } } const f = []; for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const a = i * (lo + 1) + j, b = a + lo + 1; f.push([v[a], v[b], v[a + 1]], [v[a + 1], v[b], v[b + 1]]); } return f; })();
// ellipsoid with axes X,Y,Z (unit vectors) and radii
function ellip(o, c, X, Y, Z, rx, ry, rz, col) {
  for (const tri of USPH) for (const q of tri) {
    const p = [c[0] + X[0] * q[0] * rx + Y[0] * q[1] * ry + Z[0] * q[2] * rz, c[1] + X[1] * q[0] * rx + Y[1] * q[1] * ry + Z[1] * q[2] * rz, c[2] + X[2] * q[0] * rx + Y[2] * q[1] * ry + Z[2] * q[2] * rz];
    const n = nrm([X[0] * q[0] / rx + Y[0] * q[1] / ry + Z[0] * q[2] / rz, X[1] * q[0] / rx + Y[1] * q[1] / ry + Z[1] * q[2] / rz, X[2] * q[0] / rx + Y[2] * q[1] / ry + Z[2] * q[2] / rz]);
    pv9(o, p, n, col);
  }
}
function ball9(o, c, r, col) { ellip(o, c, [1, 0, 0], [0, 1, 0], [0, 0, 1], r, r, r, col); }
// tapered tube with smooth normals and rounded joint at each end
function tube(o, a, b, ra, rb, col, caps) {
  const seg = 10, d = nrm(sub(b, a)), t = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = nrm(cross(d, t)), v = cross(d, u);
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * 6.283, a1 = (i + 1) / seg * 6.283;
    const n0 = add(scl(u, Math.cos(a0)), scl(v, Math.sin(a0))), n1 = add(scl(u, Math.cos(a1)), scl(v, Math.sin(a1)));
    const A0 = add(a, scl(n0, ra)), A1 = add(a, scl(n1, ra)), B0 = add(b, scl(n0, rb)), B1 = add(b, scl(n1, rb));
    pv9(o, A0, n0, col); pv9(o, B0, n0, col); pv9(o, A1, n1, col); pv9(o, A1, n1, col); pv9(o, B0, n0, col); pv9(o, B1, n1, col);
  }
  if (caps !== false) { ball9(o, a, ra, col); ball9(o, b, rb, col); }
}
function ik2(a, c, l1, l2, pole) {
  const dv = sub(c, a); let L = Math.hypot(dv[0], dv[1], dv[2]) || 1e-4; const dn = scl(dv, 1 / L);
  L = Math.min(L, l1 + l2 - 1e-3);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pp = nrm(sub(pole, scl(dn, dot(pole, dn))));
  return { j: add(add(a, scl(dn, x)), scl(pp, h)), end: add(a, scl(dn, L)) };
}
// g: {ball, gy, yaw, th (swing angle, - = backswing), putt, club, col:{shirt,pants,skin,cap,hair}}
function buildGolfer(o, g) {
  const up = [0, 1, 0], d = [Math.sin(g.yaw), 0, Math.cos(g.yaw)], F = [-d[2], 0, d[0]];
  const col = g.col, th = g.th, putt = g.putt;
  const stand = putt ? .6 : g.club === 0 ? .92 : g.club < 3 ? .86 : .78;
  const G = [g.ball[0] - F[0] * stand, g.gy, g.ball[2] - F[2] * stand];
  const P = (f, u, s) => [G[0] + d[0] * s + F[0] * f, G[1] + u, G[2] + d[2] * s + F[2] * f];
  const tor = clamp(th * (putt ? .28 : .6), -1.55, 1.75), hipA = clamp(th * (putt ? .04 : .3), -.55, .95);
  const shift = putt ? 0 : clamp(-th * .03, -.05, .06);
  // pelvis & legs
  const pv = add(P(-.06, .94, 0), scl(d, -shift));
  const hipAx = rotAx(d, up, hipA), hipFw = rotAx(F, up, hipA);
  const hipL = add(sub(pv, [0, .04, 0]), scl(hipAx, .095)), hipR = sub(sub(pv, [0, .04, 0]), scl(hipAx, .095));
  const fL = P(-.02, .07, .23), fR = P(-.02, .07, -.23);
  const heel = !putt && th > .8 ? clamp((th - .8) * 1.4, 0, 1) : 0;
  fR[1] += .07 * heel;
  const lgL = ik2(hipL, fL, .46, .45, add(F, scl(d, .25))), lgR = ik2(hipR, fR, .46, .45, add(add(F, scl(d, -.25)), scl(d, heel)));
  const low = col.shorts ? col.skin : col.pants;
  for (const [hp, lg, ft] of [[hipL, lgL, fL], [hipR, lgR, fR]]) {
    if (col.shorts) { tube(o, hp, lerp3(hp, lg.j, .82), .085, .07, col.pants); tube(o, lerp3(hp, lg.j, .78), lg.j, .062, .056, col.skin); }
    else tube(o, hp, lg.j, .082, .058, col.pants);
    tube(o, lg.j, ft, .056, .042, low);
    if (col.shorts) tube(o, lerp3(lg.j, ft, .78), ft, .046, .044, [.96, .96, .95], false);
  }
  const shoe = col.shoes || [.13, .13, .14];
  for (const [f, k] of [[fL, 0], [fR, 1]]) {
    const fw = rotAx(F, up, k ? -.25 - heel * .6 : .3), sd = cross(up, fw);
    ellip(o, add(add(f, scl(fw, .06)), [0, -.03, 0]), fw, up, sd, .14, .045, .055, shoe);
  }
  // torso: lofted ellipse rings from hips to shoulders (twisting)
  const C = add(P(putt ? .25 : .2, 1.43, 0), scl(d, -shift * .5));
  const sp = nrm(sub(C, pv));
  const rings = [[0, .165, .115, col.pants, 0], [.12, .155, .11, col.pants, .1], [.12, .155, .11, col.torso || col.shirt, .1], [.32, .148, .105, col.torso || col.shirt, .35], [.58, .185, .125, col.torso || col.shirt, .65], [.82, .2, .118, col.torso || col.shirt, .9], [.97, .14, .085, col.torso || col.shirt, 1], [1.03, .06, .05, col.shirt, 1]];
  const ringPts = rings.map(([s, hw, hd, c, tw]) => {
    const ang = hipA + (-tor - hipA) * tw, sd = rotAx(d, sp, ang), fw = nrm(cross(sd, sp));
    const cen = lerp3(pv, C, s), pts = [];
    for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, ca = Math.cos(a), sa = Math.sin(a); pts.push([add(cen, add(scl(sd, ca * hw), scl(fw, sa * hd))), nrm(add(scl(sd, ca / hw), scl(fw, sa / hd))), c]); }
    return pts;
  });
  for (let k = 0; k < ringPts.length - 1; k++) {
    if (k === 1) continue;
    const A = ringPts[k], B = ringPts[k + 1];
    for (let i = 0; i < 14; i++) { pv9(o, A[i][0], A[i][1], A[i][2]); pv9(o, B[i][0], B[i][1], B[i][2]); pv9(o, A[i + 1][0], A[i + 1][1], A[i + 1][2]); pv9(o, A[i + 1][0], A[i + 1][1], A[i + 1][2]); pv9(o, B[i][0], B[i][1], B[i][2]); pv9(o, B[i + 1][0], B[i + 1][1], B[i + 1][2]); }
  }
  // belt
  const bsd = rotAx(d, sp, hipA + (-tor - hipA) * .1), bfw = nrm(cross(bsd, sp));
  ellip(o, lerp3(pv, C, .12), bsd, sp, bfw, .158, .022, .113, [.16, .12, .1]);
  // shoulders & arms
  const sa = rotAx(d, sp, -tor), sfw = nrm(cross(sa, sp));
  const sL = add(sub(C, scl(sp, .06)), scl(sa, .185)), sR = sub(sub(C, scl(sp, .06)), scl(sa, .185));
  ball9(o, sL, .062, col.shirt); ball9(o, sR, .062, col.shirt);
  const H0 = P(putt ? .3 : .36, putt ? .84 : .76, putt ? .02 : .07);
  let v0 = sub(H0, C); const A = Math.hypot(v0[0], v0[1], v0[2]);
  v0 = nrm(sub(v0, scl(d, dot(v0, d))));
  const wrap = putt ? 0 : clamp(-tor * .42, -.75, .75);
  const hand = add(C, rotAx(scl(add(scl(v0, Math.cos(th)), scl(d, Math.sin(th))), A), up, wrap));
  // club direction (keeps address angle to the arms + wrist hinge)
  const L = putt ? .86 : g.club === 0 ? 1.12 : g.club < 3 ? 1.04 : .94;
  const tip0 = [g.ball[0] - F[0] * .035, g.ball[1] - .012, g.ball[2] - F[2] * .035];
  const c0 = nrm(sub(tip0, H0)), n = nrm(cross(v0, d));
  const al = dot(c0, v0), be = dot(c0, d), ga = dot(c0, n);
  const hinge = putt ? 1 : th < 0 ? 1.55 : 1.35;
  const ph = clamp(th * hinge, -3.6, 3.6), aa = al * Math.cos(ph) - be * Math.sin(ph), bb = al * Math.sin(ph) + be * Math.cos(ph);
  const cdir = rotAx(nrm(add(add(scl(v0, aa), scl(d, bb)), scl(n, ga))), up, wrap);
  const handL = hand, handR = add(hand, scl(cdir, .085));
  const poleL = add(scl(up, -1), scl(sfw, -.4)), poleR = add(add(scl(up, -.6), scl(d, -.9)), scl(sfw, -.2));
  const aL = ik2(sL, handL, .3, .29, poleL), aR = ik2(sR, handR, .3, .29, poleR);
  const fore = col.long ? col.shirt : col.skin;
  tube(o, sL, aL.j, .058, .048, col.shirt); tube(o, aL.j, aL.end, .046, .036, fore);
  tube(o, sR, aR.j, .058, .048, col.shirt); tube(o, aR.j, aR.end, .046, .036, fore);
  // sleeves
  for (const [s, e] of [[sL, aL.j], [sR, aR.j]]) { const m = lerp3(s, e, .45), ax = nrm(sub(e, s)); tube(o, sub(m, scl(ax, .06)), add(m, scl(ax, .04)), .058, .056, col.shirt, false); }
  const gside = nrm(cross(cdir, sfw));
  ellip(o, aL.end, cdir, gside, cross(cdir, gside), .055, .042, .04, [.97, .97, .95]);
  ellip(o, aR.end, cdir, gside, cross(cdir, gside), .052, .04, .038, col.skin);
  // club
  const tip = add(hand, scl(cdir, L));
  tube(o, sub(hand, scl(cdir, .05)), add(hand, scl(cdir, .24)), .014, .012, [.1, .1, .1], false);
  const CSx = g.cs && g.cs !== 'std' && typeof CSETS !== 'undefined' ? CSETS[g.cs] : null;
  tube(o, add(hand, scl(cdir, .24)), tip, .008, .006, CSx ? CSx.acc : [.78, .79, .82], false);
  const hd0 = nrm(sub(d, scl(cdir, dot(d, cdir)))), hs = cross(cdir, hd0);
  if (putt) ellip(o, tip, hd0, cdir, hs, .055, .015, .022, CSx ? CSx.col.map(v => v * .7) : [.25, .25, .28]);
  else if (g.club < 3) ellip(o, add(tip, scl(hs, -.02)), hd0, cdir, hs, .05, .03, .055, CSx ? CSx.col : [.14, .14, .16]);
  else ellip(o, tip, hd0, cdir, hs, .038, .022, .01, CSx ? CSx.col.map(v => .45 + v * .55) : [.82, .83, .86]);
  // golf bag on its stand, behind the golfer
  if (g.bag) {
    const bc = CSx ? CSx.col : [.14, .2, .36], ba = CSx ? CSx.acc : [.95, .95, .95];
    const b0 = [G[0] - F[0] * .9 - d[0] * 1.1, g.bagY != null ? g.bagY : g.gy, G[2] - F[2] * .9 - d[2] * 1.1];
    const lean = sub(scl(d, .28), scl(F, .05)), top = add(add(b0, [0, .92, 0]), lean);
    tube(o, add(b0, [0, .05, 0]), top, .13, .14, bc, true);
    tube(o, lerp3(b0, top, .12), lerp3(b0, top, .2), .145, .145, ba, false);
    tube(o, lerp3(b0, top, .78), lerp3(b0, top, .86), .15, .15, ba, false);
    for (const sx of [-1, 1]) tube(o, lerp3(b0, top, .62), add(add(b0, scl(d, -.38)), scl(F, sx * .2)), .012, .012, [.15, .15, .15], false);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, off = add(scl(d, Math.cos(a) * .07), scl(F, Math.sin(a) * .07)), sb = add(top, off), st = add(add(sb, [0, .16 + (k % 3) * .05, 0]), scl(lean, .2));
      tube(o, sb, st, .007, .007, [.1, .1, .1], false); ball9(o, st, k < 2 ? .045 : .03, k < 2 ? (CSx ? CSx.col : [.12, .12, .14]) : [.9, .9, .92]); }
  }
  // neck, head, face, cap
  const neckTop = add(add(C, scl(sp, .12)), scl(sfw, .03));
  tube(o, sub(C, scl(sp, .02)), neckTop, .05, .045, col.skin);
  const look0 = nrm(sub([g.ball[0], g.ball[1], g.ball[2]], neckTop));
  const look = nrm(add(scl(look0, .8), scl(rotAx(F, up, -tor * .2), .2)));
  const hu = nrm(sub(up, scl(look, dot(up, look) * .6))), hs2 = nrm(cross(look, hu)), hf = cross(hu, hs2);
  const head = add(add(neckTop, scl(hu, .1)), scl(hf, .02));
  ellip(o, head, hs2, hu, hf, .085, .108, .097, col.skin);
  ellip(o, add(head, scl(hf, .092)), hs2, hu, hf, .016, .022, .022, col.skin);
  for (const s of [1, -1]) ellip(o, add(head, scl(hs2, .085 * s)), hs2, hu, hf, .014, .028, .02, col.skin);
  const hat = col.hat || 'cap', H2 = (u, f) => add(add(head, scl(hu, u)), scl(hf, f));
  ellip(o, H2(.03, -.012), hs2, hu, hf, .09, hat === 'none' || hat === 'visor' ? .092 : .085, .1, col.hair);
  if (hat === 'cap') { ellip(o, H2(.055, .005), hs2, hu, hf, .094, .07, .104, col.cap); ellip(o, H2(.045, .12), hs2, hu, hf, .078, .012, .06, col.cap); }
  else if (hat === 'visor') { ellip(o, H2(.045, 0), hs2, hu, hf, .096, .022, .106, col.cap); ellip(o, H2(.04, .12), hs2, hu, hf, .08, .011, .062, col.cap); }
  else if (hat === 'bucket') { ellip(o, H2(.06, 0), hs2, hu, hf, .1, .075, .108, col.cap); ellip(o, H2(.03, 0), hs2, hu, hf, .16, .012, .165, col.cap); }
  else if (hat === 'beanie') { ellip(o, H2(.05, -.005), hs2, hu, hf, .097, .1, .106, col.cap); ellip(o, H2(.02, -.003), hs2, hu, hf, .1, .028, .109, col.cap.map(v => v * .8)); }
  if (col.shades) { ellip(o, H2(.005, .086), hs2, hu, hf, .082, .02, .022, [.05, .05, .07]); }
}
