// O que aparece de perto nos pênaltis: corpo com roupa de tecido simulado no Blender, rosto com relevo, luva, gramado com fios e a luz do estádio
// refletindo nas coisas. A partida normal, vista de longe, continua com os modelos leves de modelos.js.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.185.0/build/three.module.min.js';
import {pacote, textura, quando} from './modelos.js';

const TOQUE = matchMedia('(pointer: coarse)').matches, cor = h => new THREE.Color(h);
let P = null;
/** Baixa as malhas de perto (uma vez só). */
export const carregaPerto = () => (P ||= pacote('hd/perto.bin?v=2').then(({h, le}) => {
  const M = {}; for (const [n, m] of Object.entries(h.malhas)) {
    const g = new THREE.BufferGeometry(), p = le(Int16Array, m.p), q = new Float32Array(p.length); for (let i = 0; i < p.length; i++) q[i] = p[i] / 32767 * 2;
    g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(le(Int8Array, m.n), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(le(Uint16Array, m.u), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(le(Uint8Array, m.j), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(le(Uint8Array, m.w), 4, true)); g.setIndex(new THREE.BufferAttribute(le(Uint16Array, m.i), 1)); M[n] = g;
  }
  return M;
}).catch(e => { P = null; throw e; }));

/** Reflexo do estádio à noite: refletores fortes, arquibancada escura e gramado. */
export function reflexo(R) {
  const c = new THREE.Scene(), lixo = [], poe = (g, m) => { const o = new THREE.Mesh(g, m); lixo.push(g, m); c.add(o); return o; }, luz = (h, k) => new THREE.MeshBasicMaterial({color: cor(h).multiplyScalar(k), side: THREE.DoubleSide});
  poe(new THREE.SphereGeometry(60, 24, 16), luz('#0c1220', 1)); poe(new THREE.CylinderGeometry(40, 40, 22, 32, 1, true), luz('#39465e', .9)).position.y = 9; const chao = poe(new THREE.CircleGeometry(40, 32), luz('#2f5e2c', .8)); chao.rotation.x = -Math.PI / 2; chao.position.y = -2;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, o = poe(new THREE.PlaneGeometry(9, 3.4), luz('#fff6e6', 13)); o.position.set(Math.cos(a) * 36, 25, Math.sin(a) * 36); o.lookAt(0, 0, 0); }
  const G = new THREE.PMREMGenerator(R), rt = G.fromScene(c, .03); G.dispose(); lixo.forEach(o => o.dispose()); return rt;
}

// número e nome nas costas, em definição alta
const NUMS = new Map();
function costas(num, nome) {
  const k = num + nome; if (NUMS.has(k)) return NUMS.get(k);
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'), F = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif'; x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.font = '900 420px ' + F; x.strokeStyle = '#0f0'; x.lineWidth = 34; x.strokeText(num, 256, 322, 400); x.fillStyle = '#ff0'; x.fillText(num, 256, 322, 400);
  x.font = '800 84px ' + F; x.fillStyle = '#ff0'; x.letterSpacing = '4px'; x.fillText(nome.toUpperCase(), 256, 56, 500);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; NUMS.set(k, t); return t;
}
const RELEVO = 'vec3 nT=texture2D(normalMap,vNormalMapUv).xyz; vec2 nX=(nT.xy*2.-1.)*normalScale; NTRAMA normal=normalize(tbn*vec3(nX,sqrt(max(.08,1.-dot(nX,nX)))));';
const PELE_ = 'float bd=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.2);';
/** Quem usa isto fica sempre na frente das marcas dos cantos. */
export const carimba = m => Object.assign(m, {stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp});

function matCorpo({clube, kit, pele, bota, num, nome, numCor, numBorda, goleiro, env}) {
  const cod = !clube, q = TOQUE && !cod ? '' : 'hd/', C = [kit.b, kit.s, kit.m, kit.c[0]].map(h => cor(cod ? h : '#fff'));
  const u = {uMasc: {value: textura('mascara', {cor: false})}, uPele: {value: pele}, uBota: {value: cor(bota)}, uNumT: {value: costas(num, nome)}, uNc: {value: cor(numCor)}, uNb: {value: cor(numBorda)}, uC: {value: C}, uGol: {value: goleiro ? 1 : 0}, uCod: {value: cod ? 1 : 0}};
  const m = carimba(new THREE.MeshStandardMaterial({map: textura(q + 'u-' + (cod ? 'codigo' : clube)), normalMap: textura('hd/n-' + (goleiro ? 'G' : 'A'), {cor: false}), normalScale: new THREE.Vector2(1.25, 1.25), roughness: 1, metalness: 0, envMap: env, envMapIntensity: .55}));
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying float vPalma;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvPalma=dot(normal,vec3(position.x<0.?.735:-.735,-.663,-.146));');
    s.fragmentShader = 'uniform sampler2D uMasc,uNumT; uniform vec3 uPele,uBota,uNc,uNb,uC[4]; uniform float uGol,uCod; varying float vPalma;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 mk=texture2D(uMasc,vMapUv).rgb, cr=diffuseColor.rgb; float pl=smoothstep(.35,.65,mk.r), bt=smoothstep(.35,.65,mk.g), manga=0., luva=0.;
      if(uCod>.5&&pl+bt<.5) cr=cr.r*uC[0]+cr.g*uC[1]+cr.b*uC[2]+max(0.,1.-cr.r-cr.g-cr.b)*uC[3];
      vec3 pe=cr/vec3(.43,.45,.455)*uPele;
      if(uGol>.5&&vMapUv.y<.428&&pl>.01){ // manga comprida até o pulso e luva: palma clara, costas da mão na cor da camisa
        luva=1.-smoothstep(.163,.167,vMapUv.y); manga=1.-luva; float pm=smoothstep(-.12,.02,vPalma), pu=smoothstep(.138,.142,vMapUv.y);
        vec3 lv=mix(mix(uC[3]*.9+.02,uC[0],smoothstep(.095,.1,vMapUv.y)),vec3(.84,.85,.83),pm); lv=mix(lv,vec3(.05),pu);
        pe=mix(uC[0],lv,luva); }
      cr=mix(cr,pe,pl); cr=mix(cr,cr*uBota,bt); float pano=(1.-bt)*(1.-pl*(1.-max(manga,luva)));
      vec2 nq=vec2((.572-vMapUv.x)/.144,(.788-vMapUv.y)/.185); if(nq.x>0.&&nq.x<1.&&nq.y>0.&&nq.y<1.){ vec2 nt=texture2D(uNumT,nq).rg; cr=mix(cr,uNb,nt.g); cr=mix(cr,uNc,nt.r); }
      diffuseColor.rgb=cr*(.38+.62*mk.b);`)
      .replace('#include <roughnessmap_fragment>', 'float bri=texture2D(normalMap,vNormalMapUv).b; float roughnessFactor=mix(mix(.6-bri*.35,.86,pano),.42-bri*.15,bt);')
      .replace('#include <normal_fragment_maps>', RELEVO.replace('NTRAMA', 'vec2 fi=vMapUv*2600.; float lg=max(fwidth(fi.x),fwidth(fi.y)); nX+=pano*(1.-smoothstep(1.2,3.,lg))*.10*vec2(sin(fi.x),sin(fi.y+floor(fi.x/3.14159)*3.14159));'))
      .replace('#include <opaque_fragment>', PELE_ + ' outgoingLight+=diffuseColor.rgb*bd*mix(vec3(.4,.13,.07)*.7,vec3(.2),pano);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'corpoP'; return m;
}
function matCabeca(g, env) {
  const m = carimba(new THREE.MeshStandardMaterial({map: textura('hd/c' + g.cab), color: g.filtro, normalMap: textura('hd/cn' + g.forma, {cor: false}), normalScale: new THREE.Vector2(.9, .9), roughness: 1, metalness: 0, envMap: env, envMapIntensity: .55}));
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float cab=1.-smoothstep(.012,.06,dot(texture2D(map,vMapUv).rgb,vec3(.3,.55,.15))); float roughnessFactor=mix(.7-texture2D(normalMap,vNormalMapUv).b*.42,1.,cab);').replace('#include <normal_fragment_maps>', RELEVO.replace('NTRAMA', '')).replace('#include <opaque_fragment>', PELE_ + ' outgoingLight+=diffuseColor.rgb*bd*vec3(.32,.1,.055)*(1.-cab); outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*cab*.75;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'caraP'; return m;
}
/** Malhas de perto de um jogador, no esqueleto que ele já usa. Só aparecem quando as imagens todas chegaram. */
export function jogadorPerto(M, p, op) {
  const mc = matCorpo({...op, pele: p.gente.pele}), mk = matCabeca(p.gente, op.env), f = p.gente.forma, L = [[M[op.goleiro ? 'corpoG' : 'corpoA'], mc], [M['cab' + f], mk]], ts = [mc.map, mc.normalMap, mk.map, mk.normalMap];
  if (M['cabelo' + f]) { const t = textura('hd/cab' + f), m = carimba(new THREE.MeshStandardMaterial({map: t, alphaTest: .32, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, envMap: op.env, envMapIntensity: .3})); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', 'outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*.75;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'fiosP'; L.push([M['cabelo' + f], m]); ts.push(t); }
  const malhas = L.map(([g, m]) => { const o = new THREE.SkinnedMesh(g, m); o.bindMode = 'detached'; o.bind(p.esq, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.visible = false; return o; });
  const r = {malhas, mats: L.map(l => l[1]), ok: false}; let falta = ts.length; ts.forEach(t => quando(t, () => { if (!--falta) r.ok = true; })); return r;
}

/** Gramado de perto: a área do gol redesenhada em definição alta e fios de grama de verdade por cima. */
export function gramado(cena, {tex, area, fios, linha, material}) {
  const [x0, x1, z0, z1] = area, lixo = [], w = x1 - x0, d = z1 - z0, chao = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material); chao.rotation.x = -Math.PI / 2; chao.position.set((x0 + x1) / 2, .012, (z0 + z1) / 2); chao.receiveShadow = true; cena.add(chao); lixo.push(chao.geometry);
  const n = TOQUE ? 15000 : 54000, L = 7, v = [], nm = [], h = []; // cada tufo tem alguns fios finos, tortos e de alturas diferentes
  for (let i = 0; i < L; i++) { const a = i * 2.4, r = .035 + (i % 3) * .022, X = Math.cos(a) * r, Z = Math.sin(a) * r, l = .011, al = .055 + (i * 7 % 5) * .011, t = .03, cx = Math.cos(a + 1.1) * l, cz = Math.sin(a + 1.1) * l; v.push(X - cx, 0, Z - cz, X + cx, 0, Z + cz, X + Math.cos(a) * t, al, Z + Math.sin(a) * t); nm.push(0, 1, 0, 0, 1, 0, 0, 1, 0); h.push(0, 0, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setAttribute('alto', new THREE.Float32BufferAttribute(h, 1));
  const m = new THREE.MeshLambertMaterial({side: THREE.DoubleSide}); m.onBeforeCompile = s => {
    s.uniforms.uG = {value: tex}; s.uniforms.uA = {value: new THREE.Vector4(x0, z0, w, d)};
    s.vertexShader = 'attribute float alto; varying float vAlto; varying vec2 vG; varying float vS; uniform vec4 uA;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlto=alto; vec2 pc=(instanceMatrix*vec4(0.,0.,0.,1.)).xz; vS=fract(sin(dot(pc,vec2(12.98,78.2)))*43758.5); vG=vec2((pc.x-uA.x)/uA.z,1.-(pc.y-uA.y)/uA.w);');
    s.fragmentShader = 'uniform sampler2D uG; varying float vAlto; varying vec2 vG; varying float vS;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=texture2D(uG,vG).rgb*mix(.5,1.1+vS*.45,vAlto)*mix(vec3(.96,1.,.9),vec3(1.12,1.,.72),vS);').replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
  }; m.customProgramCacheKey = () => 'fios';
  const I = new THREE.InstancedMesh(g, m, n), O = new THREE.Object3D(); for (let i = 0; i < n; i++) { const e = .75 + Math.random() * .6; const X = fios[0] + Math.random() * (fios[1] - fios[0]), Z = fios[2] + Math.random() * (fios[3] - fios[2]), beira = Math.min(1, (X - fios[0]) / 5, (10.01 - Math.abs(Z)) / 3); O.position.set(X, .01, Z); O.rotation.y = Math.random() * 7; O.scale.set(e, e * (linha(X, Z) ? .42 : .88) * (Math.random() < beira ? 1 : 0.02), e); O.updateMatrix(); I.setMatrixAt(i, O.matrix); }
  I.receiveShadow = true; I.frustumCulled = false; cena.add(I); lixo.push(g, m, I); return lixo;
}

/** Os três cantos do gol, pintados atrás dos jogadores: quem está na frente cobre a linha. */
export function marcas(cena, {HL, GW, GH}) {
  const T = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }), L = GW * 2 / 3, g = new THREE.PlaneGeometry(L - .1, GH - .12);
  const M = T.map((t, i) => { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc})); o.position.set(HL, GH / 2, (i - 1) * L); o.renderOrder = 9; o.visible = false; cena.add(o); return o; });
  let feito = '';
  return {
    /** lista = [{txt, on, foco}] de z negativo para positivo, ou null para esconder. */
    mostra(lista, deTras) {
      const k = lista ? JSON.stringify(lista) + deTras : ''; if (k === feito) return; feito = k; M.forEach(o => { o.visible = !!lista; o.rotation.y = deTras ? Math.PI / 2 : -Math.PI / 2; }); if (!lista) return;
      lista.forEach(({txt, on, foco}, i) => { const x = T[i].image.getContext('2d'); x.clearRect(0, 0, 512, 512); x.beginPath(); x.roundRect(8, 8, 496, 496, 26); x.fillStyle = on ? '#ffd23f4d' : foco ? '#ffffff3d' : '#ffffff12'; x.fill(); x.lineWidth = on ? 11 : 7; x.strokeStyle = on ? '#ffd23f' : '#ffffffd0'; x.setLineDash(on ? [] : [26, 18]); x.stroke(); x.font = '800 78px "Sofia Sans Extra Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#000'; x.shadowBlur = 12; x.fillStyle = on ? '#ffe27a' : '#fff'; x.fillText(txt.toUpperCase(), 256, deTras ? 440 : 78); x.shadowBlur = 0; T[i].needsUpdate = true; });
    },
    lixo: [g, ...T, ...M.map(o => o.material)]
  };
}
