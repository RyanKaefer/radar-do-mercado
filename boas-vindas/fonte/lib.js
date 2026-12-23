import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import opentype from 'opentype.js';
import pc from 'polygon-clipping';

export const RED = 0xd4143a;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const seg = (k, a, b) => clamp((k - a) / (b - a));
export const E = {
  outExpo: x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x), inExpo: x => x <= 0 ? 0 : Math.pow(2, 10 * x - 10),
  outCubic: x => 1 - Math.pow(1 - x, 3), inCubic: x => x * x * x, outQuint: x => 1 - Math.pow(1 - x, 5), inQuart: x => x ** 4,
  io: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  ioExpo: x => x <= 0 ? 0 : x >= 1 ? 1 : x < .5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2,
  outBack: x => { const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
};
export const kick = (k, s = 5) => Math.exp(-(k - Math.floor(k)) * s);
export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export const A = { tex: {}, font: {}, img: {}, crest: {} };
export function fontes(x, svg) { A.font.x = opentype.parse(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)); A.logo = new SVGLoader().parse(svg).paths; }

/* ---------- geometria ---------- */
const ring = pts => { const r = pts.map(p => [Math.round(p.x * 1e5) / 1e5, Math.round(p.y * 1e5) / 1e5]); r.push(r[0]); return r; };
function polyToShapes(mp) {
  return mp.map(poly => {
    const s = new THREE.Shape(poly[0].slice(0, -1).map(p => new THREE.Vector2(p[0], p[1])));
    s.holes = poly.slice(1).map(h => new THREE.Path(h.slice(0, -1).map(p => new THREE.Vector2(p[0], p[1])))); return s;
  });
}
function extrude(shapes, depth, bevel, crease = .5) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * .8, bevelOffset: -bevel * .8, bevelSegments: 3, curveSegments: 1 });
  g.translate(0, 0, -depth / 2); return toCreasedNormals(g, crease);
}
const gc = {};
export function glyph(ch, wt, depth, bevel) {
  const key = ch + wt + depth + bevel; if (gc[key]) return gc[key];
  const font = A.font[wt], S = 1 / (font.tables.os2.sCapHeight / font.unitsPerEm), g = font.charToGlyph(ch), P = g.getPath(0, 0, S);
  const cs = []; let c = null, cur;
  for (const m of P.commands) {
    if (m.type === 'M') { c = [new THREE.Vector2(m.x, -m.y)]; cs.push(c); }
    else if (m.type === 'L') c.push(new THREE.Vector2(m.x, -m.y));
    else if (m.type === 'Q') c.push(...new THREE.QuadraticBezierCurve(cur, new THREE.Vector2(m.x1, -m.y1), new THREE.Vector2(m.x, -m.y)).getPoints(7).slice(1));
    else if (m.type === 'C') c.push(...new THREE.CubicBezierCurve(cur, new THREE.Vector2(m.x1, -m.y1), new THREE.Vector2(m.x2, -m.y2), new THREE.Vector2(m.x, -m.y)).getPoints(9).slice(1));
    if (c) cur = c[c.length - 1];
  }
  const adv = g.advanceWidth / font.unitsPerEm * S; let geo = null;
  const list = cs.filter(c => c.length > 2).map(c => ({ c, a: THREE.ShapeUtils.area(c) }));
  if (list.length) {
    const sg = Math.sign(list.reduce((m, x) => Math.abs(x.a) > Math.abs(m.a) ? x : m).a);
    const O = list.filter(x => Math.sign(x.a) === sg).map(x => [ring(x.c)]), H = list.filter(x => Math.sign(x.a) !== sg).map(x => [ring(x.c)]);
    let mp = pc.union(...O); if (H.length) mp = pc.difference(mp, ...H);
    geo = extrude(polyToShapes(mp), depth, bevel); geo.translate(-adv / 2, -.5, 0);
  }
  return gc[key] = { geo, adv, g };
}
/* ---------- materiais ---------- */
export const M = {};
export function mats() {
  const s = (c, r, m, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  M.white = s(0xffffff, .38, 0, { emissive: 0xffffff, emissiveIntensity: .32 });
  M.redSide = s(0xc01033, .3, .25, { emissive: RED, emissiveIntensity: .12 });
  M.red = s(RED, .32, .1, { emissive: RED, emissiveIntensity: .45 });
  M.darkSide = s(0x17171c, .28, .85);
  M.dark = s(0x0c0c10, .3, .8);
  M.gray = s(0x6d6d76, .5, .1);
  M.chrome = s(0xe8e8ee, .16, 1);
  M.redGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(RED).multiplyScalar(2.2) });
}
/* ---------- texto 3D: size = altura da maiúscula ---------- */
export function text(str, { size = 1, wt = 'x', depth = .22, bevel = .012, front = M.white, side = M.redSide, align = 'c', track = .02, maxW = 1e9 } = {}) {
  const G = new THREE.Group(); let x = 0, prev = null; const f = A.font[wt];
  for (const ch of str) {
    const g = glyph(ch, wt, depth, bevel);
    if (prev) x += f.getKerningValue(prev, g.g) / f.unitsPerEm / (f.tables.os2.sCapHeight / f.unitsPerEm);
    if (g.geo) { const m = new THREE.Mesh(g.geo, [front, side]); m.position.x = x + g.adv / 2; m.userData.b = m.position.clone(); G.add(m); }
    x += g.adv + track; prev = g.g;
  }
  const w = x - track, off = align === 'c' ? w / 2 : align === 'r' ? w : 0;
  G.children.forEach(m => { m.position.x -= off; m.userData.b.x -= off; });
  size = Math.min(size, maxW / w); G.userData.w = w * size; G.scale.setScalar(size); return G;
}
/* entrada e saída por letra, em batidas */
export function tin(g, k, k0, { st = 'flip', d = 1.3, sg = .05, out = 1e9, od = .5, osg = .02, ost = 'up' } = {}) {
  const n = g.children.length;
  g.children.forEach((m, i) => {
    const p = seg(k, k0 + i * sg, k0 + i * sg + d), e = E.outExpo(p), q = 1 - e, B = m.userData.b, r = Math.sin(i * 12.9898 + 4.1) * 1;
    m.visible = p > 0; m.position.copy(B); m.rotation.set(0, 0, 0); m.scale.setScalar(1);
    if (st === 'flip') { m.rotation.x = -q * 1.9; m.position.y = B.y - q * 1.2; m.position.z = -q * 1.2; m.scale.setScalar(Math.max(.001, .4 + .6 * e)); }
    else if (st === 'slam') { m.position.z = B.z + q * 9 / g.scale.x; m.rotation.z = q * r * .6; m.position.x = B.x * (1 + q * .7); }
    else if (st === 'spin') { m.rotation.y = q * Math.PI * 1.5; m.position.y = B.y + q * .5; m.scale.setScalar(Math.max(.001, e)); }
    else if (st === 'side') { m.position.x = B.x - q * 5; m.rotation.y = q * 1.2; m.scale.setScalar(Math.max(.001, .3 + .7 * e)); }
    else if (st === 'drop') { const u = E.outBack(p); m.position.y = B.y + (1 - u) * 5; m.rotation.z = (1 - u) * r * .8; }
    if (k > out) {
      const o = E.inCubic(seg(k, out + i * osg, out + i * osg + od));
      if (ost === 'up') { m.position.y += o * 2.2; m.rotation.x += o * 1.9; m.scale.multiplyScalar(Math.max(.001, 1 - o)); }
      else if (ost === 'cam') { m.position.z += o * 16; m.position.x += B.x * o * 1.2; }
      else if (ost === 'side') { m.position.x += o * 12; }
      else if (ost === 'break') { m.position.x += o * r * 5; m.position.y += o * Math.sin(i * 7.1) * 3 - o * o * 4; m.position.z += o * 4 * Math.cos(i * 3.3); m.rotation.set(o * r * 5, o * 4, o * r * 4); m.scale.multiplyScalar(Math.max(.001, 1 - o * .6)); }
      if (o >= 1) m.visible = false;
    }
  });
}
/* ---------- logo em 3D ---------- */
export function logo3D({ depth = 9 } = {}) {
  const parts = {}, H = 126.24, W = 644.65;
  const conv = (path, sel) => {
    const rs = path.subPaths.map(sp => sp.getPoints(10)).filter(p => p.length > 2 && Math.abs(THREE.ShapeUtils.area(p)) > .5)
      .filter(p => !sel || sel(p.reduce((s, v) => s + v.x, 0) / p.length)).map(p => [ring(p.map(v => new THREE.Vector2(v.x - W / 2, H / 2 - v.y)))]);
    return polyToShapes(pc.union(...rs));
  };
  const [w, waves, plate, t1, t2] = A.logo, G = new THREE.Group();
  const add = (n, sh, d, z, f, s) => { const g = extrude(sh, d, .7, .5); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, 0); const m = new THREE.Mesh(g, [f, s]); m.position.set(c.x, c.y, z); m.userData.b = m.position.clone(); G.add(m); parts[n] = m; };
  [[-1, 75], [75, 139], [139, 207], [207, 273], [273, 400]].forEach(([a, z], i) => add('L' + i, conv(w, x => { return x >= a && x < z; }), depth, 0, M.white, M.redSide));
  waves.subPaths.forEach((s, i) => { add('W' + i, polyToShapes([[ring(s.getPoints(12).map(v => new THREE.Vector2(v.x - W / 2, H / 2 - v.y)))]]), depth * .7, 0, M.red, M.redSide); });
  add('plate', conv(plate), depth, 0, M.red, M.redSide);
  add('do', conv(t1), depth * .5, depth * .62, M.white, M.white); add('bra', conv(t2), depth * .5, depth * .62, M.white, M.white);
  G.scale.setScalar(.01); G.userData.p = parts; const O = new THREE.Group(); O.add(G); O.userData.p = parts; O.userData.W = W * .01; return O;
}
/* ---------- telas, cartas e escudos ---------- */
export function rr(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
export function slab(tex, w, h, { r = .15, d = .08, side = M.darkSide, glow = 1, rough = .22, uv = [0, 0, 1, 1], back = null, env = .3 } = {}) {
  const G = new THREE.Group();
  const body = new THREE.Mesh(extrude([new THREE.Shape(rr(w, h, r).getPoints(10))], d, .012, .6), side);
  const fg = new THREE.ShapeGeometry(rr(w, h, r), 10), p = fg.attributes.position, u = fg.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, uv[0] + (p.getX(i) / w + .5) * (uv[2] - uv[0]), uv[1] + (p.getY(i) / h + .5) * (uv[3] - uv[1]));
  const mt = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: rough, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow, envMapIntensity: env });
  const face = new THREE.Mesh(fg, mt); face.position.z = d / 2 + .016; G.add(body, face);
  if (back) { const bm = new THREE.Mesh(fg, back); bm.rotation.y = Math.PI; bm.position.z = -d / 2 - .016; G.add(bm); }
  G.userData = { mt, face, body, set: t => { if (mt.emissiveMap !== t) { mt.emissiveMap = t; } } }; return G;
}
export function phone(tex, h = 6) {
  const w = h * 390 / 844, G = new THREE.Group(), b = .13;
  const body = new THREE.Mesh(extrude([new THREE.Shape(rr(w + b * 2, h + b * 2, .52).getPoints(14))], .3, .05, .6), M.chrome), bz = new THREE.Mesh(new THREE.ShapeGeometry(rr(w + b * 1.5, h + b * 1.5, .48), 14), M.dark);
  bz.position.z = .203; const s = slab(tex, w, h, { r: .4, d: .01 }); s.position.z = .195; G.add(body, bz, s); G.userData = s.userData; return G;
}
function contours(im, N = 150, th = .5) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.filter = 'blur(.7px)'; const pad = 4; const s = (N - pad * 2) / Math.max(im.width, im.height); x.drawImage(im, (N - im.width * s) / 2, (N - im.height * s) / 2, im.width * s, im.height * s);
  const d = x.getImageData(0, 0, N, N).data, v = (i, j) => d[(j * N + i) * 4 + 3] / 255, next = new Map(), key = p => p[0].toFixed(3) + ',' + p[1].toFixed(3);
  const L = (a, b, va, vb) => { const t = (th - va) / (vb - va); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], w = q.map(p => v(p[0], p[1])), I = w.map(a => a >= th); const cr = [];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; if (I[e] !== I[f]) cr.push({ p: L(q[e], q[f], w[e], w[f]), o: I[e] }); }
    for (let e = 0; e < cr.length; e++) if (cr[e].o) { const t = cr[(e + 1) % cr.length]; next.set(key(cr[e].p), [cr[e].p, t.p]); }
  }
  const out = []; while (next.size) { let [k0] = next.keys(), k = k0; const l = []; while (next.has(k)) { const [a, b] = next.get(k); next.delete(k); l.push(a); k = key(b); } if (l.length > 8) out.push(l); }
  return out.map(l => { for (let t = 0; t < 3; t++) l = l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; }); return l.filter((_, i) => i % 2 === 0).map(p => new THREE.Vector2((p[0] - (N - 1) / 2) / (N - pad * 2), -(p[1] - (N - 1) / 2) / (N - pad * 2))); });
}
const cc = {};
export function crest(id, size = 1, { depth = .13, side } = {}) {
  if (!cc[id]) {
    const im = A.crest[id], cs = contours(im), a = cs.map(c => ({ c, a: THREE.ShapeUtils.area(c) })), big = a.reduce((m, x) => Math.abs(x.a) > Math.abs(m.a) ? x : m), sg = Math.sign(big.a);
    const mp = pc.union(...a.filter(x => Math.sign(x.a) === sg && Math.abs(x.a) > .0004).map(x => [ring(x.c)])).map(p => [p[0]]);
    const g = extrude(polyToShapes(mp), depth, .01, .7), p = g.attributes.position, u = g.attributes.uv, m = Math.max(im.width, im.height);
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * m / im.width + .5, p.getY(i) * m / im.height + .5);
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d');
    for (const r of [7, 4, 2]) for (let q = 0; q < 16; q++) x.drawImage(im, Math.cos(q * Math.PI / 8) * r, Math.sin(q * Math.PI / 8) * r); x.drawImage(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    cc[id] = { g, f: new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .42, roughness: .35, metalness: .05 }) };
  }
  const m = new THREE.Mesh(cc[id].g, [cc[id].f, side || M.chrome]); m.scale.setScalar(size); return m;
}
/* ---------- ambiente ---------- */
const FS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';
export function haze(scene, o = {}) {
  const u = { c0: { value: new THREE.Color(o.c0 ?? 0x050507) }, c1: { value: new THREE.Color(o.c1 ?? 0x5a0a1c) }, p: { value: new THREE.Vector2(...(o.p ?? [.5, .45])) }, r: { value: o.r ?? .75 }, i: { value: o.i ?? 1 }, t: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false, vertexShader: FS, fragmentShader: `varying vec2 vUv;uniform vec3 c0,c1;uniform vec2 p;uniform float r,i,t;
  float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}float n(vec2 q){vec2 a=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(a),h(a+vec2(1,0)),f.x),mix(h(a+vec2(0,1)),h(a+vec2(1,1)),f.x),f.y);}
  float fb(vec2 q){float s=0.,a=.5;for(int k=0;k<4;k++){s+=a*n(q);q=q*2.03+1.7;a*=.5;}return s;}
  void main(){vec2 q=(vUv-p)*vec2(1.78,1.);float d=exp(-dot(q,q)/(r*r));float f=fb(vUv*vec2(3.2,2.)+vec2(t*.12,-t*.05));gl_FragColor=vec4(c0+c1*d*(.35+1.1*f)*i,1.);}` }));
  m.frustumCulled = false; m.renderOrder = -1000; scene.add(m); return u;
}
export function floor(scene, { y = 0, k = .5, size = 120, fade = 26, rough = .007, base = 0x040406 } = {}) {
  const r = new Reflector(new THREE.PlaneGeometry(size, size), {
    textureWidth: A.rw || 960, textureHeight: A.rh || 540, clipBias: .001, multisample: 0,
    shader: {
      name: 'F', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, j: { value: new THREE.Vector2() }, k: { value: k }, fade: { value: fade }, base: { value: new THREE.Color(base) } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 v;varying vec3 w;void main(){v=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;uniform vec2 j;uniform float k,fade;uniform vec3 base;varying vec4 v;varying vec3 w;void main(){vec2 u=v.xy/v.w+j*vec2(1.,2.2);float d=length(w-cameraPosition);vec3 c=vec3(0.);float a0=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283;for(int i=0;i<10;i++){float q=sqrt((float(i)+.5)/10.)*.011,z=a0+float(i)*2.4;c+=min(texture2D(tDiffuse,u+vec2(cos(z),sin(z)*1.4)*q).rgb,vec3(4.));}c/=10.;vec3 V=normalize(cameraPosition-w);float f=.25+.75*pow(1.-abs(V.y),2.);gl_FragColor=vec4(base+c*k*f,1.)*1.;gl_FragColor.a=1.-smoothstep(fade*.6,fade*1.6,d);}'
    }
  });
  r.material.transparent = true; r.rotation.x = -Math.PI / 2; r.position.y = y; r.userData.rough = rough; scene.add(r); (scene.userData.floors ??= []).push(r); return r;
}
export function dust(scene, n, box, { size = .035, color = 0xffffff, op = .5, seed = 3 } = {}) {
  const R = rng(seed), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = (R() - .5) * box[0]; a[i * 3 + 1] = (R() - .5) * box[1]; a[i * 3 + 2] = (R() - .5) * box[2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#fffa'); q.addColorStop(1, '#fff0'); x.fillStyle = q; x.fillRect(0, 0, 64, 64);
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: new THREE.CanvasTexture(c), color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); p.frustumCulled = false; scene.add(p); return p;
}
/* faíscas e estilhaços: posição direta em função do tempo */
export function burst(scene, n, { seed = 5, sp = 14, size = .06, g = 9, colors = [0xffffff, 0xff2a50, 0xd4143a], z = 0 } = {}) {
  const R = rng(seed), geo = new THREE.BoxGeometry(1, 1, 1), m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), n), D = [], o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const th = R() * 6.283, ph = (R() - .5) * 1.6, s = sp * (.25 + R() * R() * 1.2); D.push({ v: new THREE.Vector3(Math.cos(th) * Math.cos(ph) * s, Math.sin(th) * Math.cos(ph) * s * .8 + 2, Math.sin(ph) * s), r: [R() * 6, R() * 6, R() * 9], s: size * (.4 + R() * 1.6), l: 1 + R() * 4 }); m.setColorAt(i, c.set(colors[(R() * colors.length) | 0]).multiplyScalar(1.6)); }
  m.frustumCulled = false; scene.add(m);
  return t => { m.visible = t > 0; if (t <= 0) return; const e = (1 - Math.exp(-t * 2.6)) / 2.6; D.forEach((d, i) => { o.position.copy(d.v).multiplyScalar(e); o.position.y -= g * t * t * .12; o.position.z += z; o.rotation.set(d.r[0] + t * d.r[2], d.r[1] + t * 3, 0); const s = d.s * clamp(1 - t / (d.l * .8)); o.scale.set(s * 2.4, s * .6, s * .6); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; };
}
export function beam(w, h, color, op) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, o: { value: op } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float o;void main(){float w=mix(.08,.5,1.-u.y);float a=smoothstep(w,0.,abs(u.x-.5))*pow(max(u.y,0.),1.4);gl_FragColor=vec4(c*a*o,a);}' })); return m;
}
export function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
