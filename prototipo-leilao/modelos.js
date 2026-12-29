// Os modelos feitos no Blender: jogador, movimentos gravados, uniformes, estádio e torcida.
// Corpo, rostos e parte dos movimentos: Microsoft Rocketbox (MIT). Chutes: mocap.cs.cmu.edu.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.185.0/build/three.module.min.js';
const P = new URL('modelos/', import.meta.url).href, {min, max, abs, floor, hypot, sin} = Math;
const lim = (v, a, b) => max(a, min(b, v));

export async function pacote(f) { // cabeçalho em JSON e, depois, os números
  let b; for (let i = 0; !b; i++) try { const r = await fetch(P + f); if (!r.ok) throw Error(f + ' ' + r.status); b = await r.arrayBuffer(); } catch (e) { if (i > 3) throw e; await new Promise(k => setTimeout(k, 600 * (i + 1))); }
  const n = new DataView(b).getUint32(0, true);
  return {h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), le: (T, [i, q]) => new T(b, 4 + n + i, q)};
}
export let MOD = null;
export const pronto = Promise.all([pacote('jogador.bin?v=8'), pacote('estadio.bin')]).then(([j, e]) => {
  const malha = {}, est = {}, clipe = {};
  for (const [n, m] of Object.entries(j.h.malhas)) {
    const g = new THREE.BufferGeometry(), p = j.le(Int16Array, m.p), q = new Float32Array(p.length); for (let i = 0; i < p.length; i++) q[i] = p[i] / 32767 * 2;
    g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(j.le(Int8Array, m.n), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(j.le(Uint16Array, m.u), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(j.le(Uint8Array, m.j), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(j.le(Uint8Array, m.w), 4, true)); g.setIndex(new THREE.BufferAttribute(j.le(Uint16Array, m.i), 1)); malha[n] = g;
  }
  for (const [n, m] of Object.entries(e.h.malhas)) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(e.le(Float32Array, m.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(e.le(Int8Array, m.n), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(e.le(Float32Array, m.u), 2));
    g.setAttribute('luz', new THREE.BufferAttribute(e.le(Uint8Array, m.c), 1, true)); g.setIndex(new THREE.BufferAttribute(e.le(Uint16Array, m.i), 1)); est[n] = g;
  }
  for (const [n, c] of Object.entries(j.h.clipes)) { const q = j.le(Int16Array, c.q), f = new Float32Array(q.length); for (let i = 0; i < q.length; i++) f[i] = q[i] / 32767; clipe[n] = {...c, q: f, n: c.h.length, dur: (c.h.length - (c.ciclo ? 0 : 1)) / c.fps}; }
  return (MOD = {malha, est, clipe, ossos: j.h.ossos, pai: j.h.pai, pos: j.h.pos, mao: j.h.mao, filas: e.h.filas, caminho: e.h.caminho});
});
pronto.catch(e => console.warn('modelos', e));

const carregador = new THREE.ImageLoader(), cache = new Map();
/** Textura guardada entre uma partida e outra. */
export function textura(nome, {cor = true, rep = false} = {}) {
  if (cache.has(nome)) return cache.get(nome);
  const t = new THREE.Texture(); t.userData.fila = [];
  // se a imagem não vier (rede ruim), pede de novo; sem ela o jogador ficaria invisível
  const pede = n => carregador.load(P + nome + '.webp' + (n ? '?t=' + n : ''), i => { t.image = i; t.needsUpdate = true; t.userData.ok = true; t.userData.fila.forEach(f => f()); }, undefined, () => { if (n < 6) setTimeout(pede, 500 * (n + 1), n + 1); }); pede(0);
  t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; cache.set(nome, t); return t;
}
export const quando = (t, f) => (t.userData.ok ? f() : t.userData.fila.push(f));

// ---------- esqueleto: cada osso guarda só o quanto girou em relação à pose de descanso
export const NO = 22, BRACOS = [6, 7, 8, 9, 10, 11, 12, 13];
export const novaPose = () => ({q: new Float32Array(NO * 4), h: .9});
/** Lê o clipe no instante t (segundos) e grava em `s`. */
export function amostra(c, t, s) {
  let f = t * c.fps, a, b; if (c.ciclo) { f = ((f % c.n) + c.n) % c.n; a = floor(f); b = (a + 1) % c.n; } else { f = lim(f, 0, c.n - 1); a = floor(f); b = min(a + 1, c.n - 1); }
  const u = f - a, q = c.q, i0 = a * 88, i1 = b * 88; for (let i = 0; i < 88; i += 4) mistura4(q, i0 + i, q, i1 + i, u, s.q, i); s.h = c.h[a] + (c.h[b] - c.h[a]) * u; return s;
}
function mistura4(A, i, B, j, u, D, k) {
  const s = A[i] * B[j] + A[i + 1] * B[j + 1] + A[i + 2] * B[j + 2] + A[i + 3] * B[j + 3] < 0 ? -u : u, v = 1 - u;
  const x = A[i] * v + B[j] * s, y = A[i + 1] * v + B[j + 1] * s, z = A[i + 2] * v + B[j + 2] * s, w = A[i + 3] * v + B[j + 3] * s, m = 1 / (hypot(x, y, z, w) || 1); D[k] = x * m; D[k + 1] = y * m; D[k + 2] = z * m; D[k + 3] = w * m;
}
/** Aproxima a pose `a` da pose `b` (peso 0 a 1); com `ossos`, só naqueles ossos. */
export function mistura(a, b, peso, ossos) { if (peso <= 0) return; if (ossos) { for (const o of ossos) mistura4(a.q, o * 4, b.q, o * 4, peso, a.q, o * 4); return; } for (let i = 0; i < 88; i += 4) mistura4(a.q, i, b.q, i, peso, a.q, i); a.h += (b.h - a.h) * peso; }

const Q = new THREE.Quaternion(), V = new THREE.Vector3(), UM = new THREE.Vector3(1, 1, 1), L = new THREE.Matrix4();
export function novoEsqueleto() {
  const ossos = MOD.pos.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; });
  return new THREE.Skeleton(ossos, MOD.pos.map(p => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])));
}
/** Leva a pose para os ossos. `raiz` é a matriz do jogador no campo. */
export function veste(esq, pose, raiz) {
  const {pai, pos} = MOD, q = pose.q;
  for (let i = 0; i < NO; i++) { const a = pai[i], p = pos[i]; if (a < 0) V.set(0, pose.h, 0); else V.set(p[0] - pos[a][0], p[1] - pos[a][1], p[2] - pos[a][2]); L.compose(V, Q.fromArray(q, i * 4), UM); esq.bones[i].matrixWorld.multiplyMatrices(a < 0 ? raiz : esq.bones[a].matrixWorld, L); }
}

// ---------- pele: cada rosto tem o seu tom, e braços e pernas usam exatamente o mesmo
// cor do rosto medida em cada textura (0 e 6: cabelo curto; 1: dread; 2: barba e black; 3: crespo curto; 4 e 5: liso, loiro e castanho; 7: o 3 com cabelo descolorido)
const TOM = [[.515, .235, .138], [.296, .122, .055], [.175, .08, .041], [.096, .042, .022], [.558, .296, .188], [.558, .296, .188], [.515, .235, .138], [.096, .042, .022]], FORMA = [0, 1, 2, 3, 4, 4, 0, 3], lum = c => c.r * .3 + c.g * .55 + c.b * .15;
/** `rosto` (0 a 7) vem conferido com a foto em dados.js. Sem ele: pele escura sempre com rosto de homem negro, clara com os outros. */
export function pessoa(pele, cabelo, n, rosto) {
  const alvo = new THREE.Color(pele), loiro = !!cabelo && lum(new THREE.Color(cabelo)) > .13, escura = lum(alvo) < .27;
  const c = rosto ?? (escura ? (loiro ? 7 : 3) : loiro ? 4 : n % 2 ? 0 : 6), t = new THREE.Color(...TOM[c]), k = lim(lum(alvo) / lum(t), .1, 9), m = x => lim(1 + (x - 1) * .5, .8, 1.2);
  const f = new THREE.Color(k * m(alvo.r / t.r / k), k * m(alvo.g / t.g / k), k * m(alvo.b / t.b / k));
  return {cab: c, forma: FORMA[c], filtro: f, pele: t.multiply(f)};
}

const NUM = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 128); x.font = '900 124px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; for (let i = 0; i < 11; i++) { const X = (i + .5) * 1024 / 11; x.strokeStyle = '#0f0'; x.lineWidth = 12; x.strokeText(i + 1, X, 68, 82); x.fillStyle = '#ff0'; x.fillText(i + 1, X, 68, 82); } t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }; })();
/** Material do corpo: uniforme do clube, pele do jogador, chuteira, número e, no goleiro, manga comprida e luva. */
export function matCorpo({clube, kit, pele, bota, num, numCor, numBorda, goleiro, relevo}) {
  const cod = !clube, C = h => new THREE.Color(h), u = {
    uMasc: {value: textura('mascara', {cor: false})}, uPele: {value: pele}, uBota: {value: C(bota)}, uNum: {value: num}, uNumT: {value: NUM()}, uNc: {value: C(numCor)}, uNb: {value: C(numBorda)}, uGol: {value: goleiro ? 1 : 0}, uCod: {value: cod ? 1 : 0},
    uC: {value: cod ? [C(kit.b), C(kit.s), C(kit.m), C(kit.c[0])] : [C('#fff'), C('#fff'), C('#fff'), C('#fff')]}
  };
  const m = new THREE.MeshStandardMaterial({map: textura(cod ? 'u-codigo' : 'u-' + clube), roughness: .82, metalness: 0, ...(relevo ? {normalMap: textura('normal', {cor: false}), normalScale: new THREE.Vector2(.9, .9)} : {})});
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = 'uniform sampler2D uMasc,uNumT; uniform vec3 uPele,uBota,uNc,uNb,uC[4]; uniform float uNum,uGol,uCod;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 mk=texture2D(uMasc,vMapUv).rgb, cr=diffuseColor.rgb; float pl=smoothstep(.35,.65,mk.r), bt=smoothstep(.35,.65,mk.g);
      if(uCod>.5&&pl+bt<.5) cr=cr.r*uC[0]+cr.g*uC[1]+cr.b*uC[2]+max(0.,1.-cr.r-cr.g-cr.b)*uC[3];
      vec3 pe=cr/vec3(.43,.45,.455)*uPele; if(uGol>.5&&vMapUv.y<.428) pe=vMapUv.y<.165?vec3(.86):uC[0]*(.75+cr.g*.7);
      cr=mix(cr,pe,pl); cr=mix(cr,cr*uBota,bt);
      vec2 nq=vec2((.557-vMapUv.x)/.112,(.788-vMapUv.y)/.148); if(nq.x>0.&&nq.x<1.&&nq.y>0.&&nq.y<1.){ vec2 nt=texture2D(uNumT,vec2((uNum-1.+nq.x)/11.,nq.y)).rg; cr=mix(cr,uNb,nt.g); cr=mix(cr,uNc,nt.r); }
      diffuseColor.rgb=cr*(.42+.58*mk.b);`);
  };
  m.customProgramCacheKey = () => 'corpo'; return m;
}
export function matCabeca(p) { return new THREE.MeshStandardMaterial({map: textura('c' + p.cab), color: p.filtro, roughness: .72, metalness: 0}); }
