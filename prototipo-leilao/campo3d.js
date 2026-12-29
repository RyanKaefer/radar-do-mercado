// O jogo em 3D: estádio à noite, câmera de TV e jogadores (modelos do Blender, em modelos.js) com a camisa do clube de cada técnico.
// O motor decide o que acontece (g.posse, g.bola e g.lance); aqui a jogada é encenada: passe, chute, defesa ou gol.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.185.0/build/three.module.min.js';
import {TEMPO, FUNCAO, escala, largura} from './motor.js';
import {CLUBES, PELE} from './dados.js';
import {MOD, pronto, textura, quando, novaPose, amostra, mistura, BRACOS, novoEsqueleto, veste, pessoa, matCorpo, matCabeca} from './modelos.js';
import {carregaPerto, reflexo, jogadorPerto, gramado, marcas, carimba} from './perto.js';
export {pronto, carregaPerto};

const {PI, sin, cos, min, max, abs, hypot, random, sign, atan2, floor} = Math;
const mix = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => max(a, min(b, v)), sorte = (a, b) => a + random() * (b - a), suave = t => t * t * (3 - 2 * t);
const TOQUE = matchMedia('(pointer: coarse)').matches, CALMO = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- uniformes: b base, p desenho, c cores do desenho, s calção, m meia
const KIT = {
  cap: {b: '#c8102e', p: 'listras', c: ['#111114'], s: '#111114', m: '#111114'}, cam: {b: '#f4f4f4', p: 'listras', c: ['#111114'], s: '#111114', m: '#f4f4f4'},
  bah: {b: '#f4f4f4', p: 'peito', c: ['#1f5fc4', '#d4202f'], s: '#1f5fc4', m: '#d4202f'}, rbb: {b: '#f4f4f4', p: 'gola', c: ['#d4102b'], s: '#d4102b', m: '#f4f4f4'},
  cor: {b: '#f4f4f4', p: 'gola', c: ['#111114'], s: '#111114', m: '#f4f4f4'}, cfc: {b: '#f4f4f4', p: 'peito', c: ['#0a7a45', '#0a7a45'], s: '#0b3d28', m: '#f4f4f4'},
  cru: {b: '#1c4fc0', p: 'gola', c: ['#f4f4f4'], s: '#f4f4f4', m: '#1c4fc0'}, fla: {b: '#c8102e', p: 'faixas', c: ['#111114'], s: '#f4f4f4', m: '#c8102e'},
  flu: {b: '#7d1836', p: 'listras', c: ['#f0f0f0', '#0e6b45', '#f0f0f0'], s: '#f4f4f4', m: '#f4f4f4'}, for: {b: '#1c4fc0', p: 'faixas', c: ['#d4202f', '#f4f4f4'], s: '#1c4fc0', m: '#1c4fc0'},
  gre: {b: '#1d9be0', p: 'listras', c: ['#f0f0f0', '#111114', '#f0f0f0'], s: '#111114', m: '#f4f4f4'}, juv: {b: '#0f8a47', p: 'listras', c: ['#f4f4f4'], s: '#f4f4f4', m: '#0f8a47'},
  mir: {b: '#ffd200', p: 'gola', c: ['#0c6b3c'], s: '#0c6b3c', m: '#ffd200'}, nov: {b: '#ffc400', p: 'listras', c: ['#111114'], s: '#111114', m: '#ffc400'},
  pal: {b: '#0b7a3e', p: 'gola', c: ['#f4f4f4'], s: '#f4f4f4', m: '#0b7a3e'}, san: {b: '#f6f6f6', p: 'liso', c: ['#111114'], s: '#f6f6f6', m: '#f6f6f6'},
  sao: {b: '#f4f4f4', p: 'peito', c: ['#d4102b', '#111114'], s: '#f4f4f4', m: '#f4f4f4'}, vas: {b: '#111114', p: 'faixa', c: ['#f4f4f4'], s: '#111114', m: '#111114'},
  vno: {b: '#d4102b', p: 'gola', c: ['#f4f4f4'], s: '#f4f4f4', m: '#d4102b'}, vit: {b: '#c8102e', p: 'faixas', c: ['#111114', '#111114'], s: '#111114', m: '#c8102e'}
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), longe = (a, b) => hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
// cor média da camisa já pintada no Blender: [camisa toda, costas]
const MEDIA = {'cap':['#621522','#651320'],'cam':['#8d8a87','#969593'],'bah':['#bfabb8','#b296a7'],'rbb':['#e0ccd1','#e4e4e7'],'cor':['#e3e4e7','#e4e6e9'],'cfc':['#d1dbdb','#e4e6e9'],'cru':['#1c4cc4','#1b4cc4'],'fla':['#711422','#c61329'],'flu':['#5f4c4e','#594b4b'],'for':['#78427b','#9f3e62'],'gre':['#26506a','#2a6283'],'juv':['#84b99d','#6eaf8c'],'mir':['#e7c820','#e8c91f'],'nov':['#645018','#6d5616'],'pal':['#106f42','#0c6e41'],'san':['#e2e4e7','#e4e6e9'],'sao':['#c8c1c5','#e4e6e9'],'vas':['#4b494e','#5e5f63'],'vno':['#d31b2c','#d31a2b'],'vit':['#8a1523','#931424']};
// camisa reserva de cada clube, também pintada no Blender (u-xxx2): [camisa, detalhe, calção, meia, média, média das costas]
const RESERVA = {
  cap: ['#f2f5f8', '#111114', '#f2f5f8', '#f2f5f8', '#dad5d9', '#e4e6e9'], cam: ['#f2f5f8', '#111114', '#f2f5f8', '#f2f5f8', '#e2e4e7', '#e4e6e9'],
  bah: ['#1f5bb8', '#d3213a', '#1f5bb8', '#1f5bb8', '#854b7a', '#7c5183'], rbb: ['#1b1820', '#a01a2b', '#17141a', '#17141a', '#2a171e', '#28151b'],
  cor: ['#15151a', '#f2f5f8', '#111114', '#111114', '#2b2a2e', '#2d2d31'], cfc: ['#0f5747', '#f2f5f8', '#f2f5f8', '#0f5747', '#236052', '#256254'],
  cru: ['#f2f5f8', '#1c4fd0', '#1c4fd0', '#f2f5f8', '#e3e5e9', '#e4e6e9'], fla: ['#f2f5f8', '#d3122a', '#111114', '#f2f5f8', '#bfb1b6', '#e4e6e9'],
  flu: ['#f2f5f8', '#7d1a34', '#f2f5f8', '#f2f5f8', '#e3e4e7', '#e4e6e9'], for: ['#efe9dd', '#c01f33', '#efe9dd', '#efe9dd', '#dfd8cd', '#e0dbcf'],
  gre: ['#cfe6f1', '#26a0e2', '#f2f5f8', '#f2f5f8', '#bad4e1', '#c8dbe3'], juv: ['#f2f5f8', '#0d8a43', '#0d8a43', '#f2f5f8', '#d2dedb', '#d3dedb'],
  mir: ['#f2f5f8', '#0c5c3c', '#f2f5f8', '#f2f5f8', '#e3e5e6', '#e4e6e9'], nov: ['#f2f5f8', '#f6bd16', '#f2f5f8', '#f2f5f8', '#dad9d4', '#e4e6e9'],
  pal: ['#f2f5f8', '#0b7443', '#0b7443', '#f2f5f8', '#d9dbdc', '#e2e5e8'], san: ['#f2f5f8', '#111114', '#111114', '#111114', '#89898d', '#75767a'],
  sao: ['#d9182d', '#111114', '#111114', '#111114', '#8d626a', '#82555d'], vas: ['#f2f5f8', '#111114', '#f2f5f8', '#f2f5f8', '#acabaf', '#97989b'],
  vno: ['#efe9dd', '#d3202f', '#efe9dd', '#efe9dd', '#e0d9cd', '#e0dbcf'], vit: ['#e2d9c0', '#c8202f', '#e2d9c0', '#e2d9c0', '#d3cbb4', '#d4ccb5']
};
const media = k => k.media || k.b;
// brilho e cor contam: listrado de preto e branco contra preto e branco confunde, azul contra vermelho não
const difere = (A, B) => { const [a, b] = [A, B].map(k => rgb(media(k))), g = c => (c[0] + c[1] + c[2]) / 3; return hypot(...a.map((v, i) => v - b[i])) + .6 * hypot(...a.map((v, i) => v - g(a) - b[i] + g(b))); };
/** Uniformes da partida: [mandante, visitante]. Quando as duas se parecem, um dos dois joga com a reserva de verdade do clube, primeiro o visitante. */
export function uniformes(a, b) {
  const F = i => ({...KIT[i], clube: i, media: MEDIA[i][0], costas: MEDIA[i][1]}), R = i => { const [b, c, s, m, media, costas] = RESERVA[i]; return {b, p: 'gola', c: [c], s, m, clube: i + '2', media, costas}; };
  const A = F(a), B = F(b); if (difere(A, B) > 118) return [A, B];
  const op = [[A, R(b)], [R(a), B], [R(a), R(b)]], d = op.map(o => difere(...o));
  return op[d[0] > 170 ? 0 : d.indexOf(max(...d))];
}
const tela2d = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let R3 = null; // um desenhista só para a página inteira
function desenhista() {
  if (R3) return R3;
  R3 = new THREE.WebGLRenderer({antialias: true, stencil: true, powerPreference: 'high-performance'});
  R3.outputColorSpace = THREE.SRGBColorSpace; R3.toneMapping = THREE.ACESFilmicToneMapping; R3.toneMappingExposure = 1.12;
  R3.shadowMap.enabled = !TOQUE; R3.shadowMap.type = THREE.PCFShadowMap; R3.pr = min(devicePixelRatio || 1, TOQUE ? 1.6 : 1.75);
  R3.domElement.className = 'tela3d'; R3.domElement.setAttribute('aria-hidden', 'true');
  return R3;
}

/** Monta o jogo dentro de `el`. casa/fora = {id, esc, time:[{j}]}; a casa ataca para a direita. */
export function criaCampo(el, casa, fora) {
  const R = desenhista(), cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 2, .5, 400), lixo = [];
  const HL = 43, HW = 26, GW = 4.4, GH = 3.1, ESC = 1.62, kits = uniformes(casa.esc, fora.esc);
  el.prepend(R.domElement);
  const guarda = o => (lixo.push(o), o), mat = (o) => guarda(new THREE.MeshStandardMaterial({roughness: .78, metalness: 0, ...o}));
  cena.background = new THREE.Color('#0a0c12'); cena.fog = new THREE.Fog('#0a0c12', 95, 190);
  const ceu = new THREE.HemisphereLight('#dbe6ff', '#2c4a33', 1.5); cena.add(ceu);
  const sol = new THREE.DirectionalLight('#fff4e0', 2.5); sol.position.set(-22, 46, 30); cena.add(sol, sol.target);
  const contra = new THREE.DirectionalLight('#9fc0ff', 1.1); contra.position.set(26, 30, -40); cena.add(contra);
  if (R.shadowMap.enabled) { sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); const s = sol.shadow.camera; s.left = -HL - 6; s.right = HL + 6; s.top = HW + 14; s.bottom = -HW - 14; s.near = 5; s.far = 120; sol.shadow.bias = -.0006; sol.shadow.normalBias = .03; }

  // gramado com as marcas
  const PX = 14, gW = (HL + 9) * 2, gH = (HW + 7) * 2;
  const grama = guarda(tela2d(gW * PX, gH * PX, (x, w, h) => {
    x.fillStyle = '#22452a'; x.fillRect(0, 0, w, h); const X = v => (v + HL + 9) * PX, Y = v => (v + HW + 7) * PX, f = HL / 6;
    for (let i = -6; i < 6; i++) { x.fillStyle = i % 2 ? '#3a7436' : '#31662f'; x.fillRect(X(i * f), Y(-HW), f * PX + 1, HW * 2 * PX); }
    for (let i = 0; i < 60; i++) { const a = random() * w, b = random() * h, r = sorte(40, 160), g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, random() < .5 ? '#ffffff09' : '#00000012'); g.addColorStop(1, '#00000000'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); }
    x.strokeStyle = '#ffffffd8'; x.lineWidth = 2.4; const q = (a, b, c, d) => x.strokeRect(X(min(a, c)), Y(b), abs(c - a) * PX, (d - b) * PX), arco = (cx, r, a, b) => { x.beginPath(); x.arc(X(cx), Y(0), r * PX, a, b); x.stroke(); };
    q(-HL, -HW, HL, HW); x.beginPath(); x.moveTo(X(0), Y(-HW)); x.lineTo(X(0), Y(HW)); x.stroke(); arco(0, HW * .28, 0, 7);
    for (const s of [-1, 1]) { const pa = HL * .29, pq = HL * .11; q(s * HL, -HW * .6, s * (HL - pa), HW * .6); q(s * HL, -HW * .32, s * (HL - pq), HW * .32); x.fillStyle = '#fff'; for (const c of [s * (HL - pa * .7), 0]) { x.beginPath(); x.arc(X(c), Y(0), 4, 0, 7); x.fill(); } }
  }));
  const matGrama = mat({map: grama, roughness: .95}); matGrama.onBeforeCompile = s => { s.uniforms.uFio = {value: textura('grama', {cor: false, rep: true})}; s.fragmentShader = 'uniform sampler2D uFio;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat fg=texture2D(uFio,vMapUv*vec2(16.,10.4)).r*.6+texture2D(uFio,vMapUv.yx*vec2(5.1,8.3)).r*.4; diffuseColor.rgb*=.62+fg*.76;'); };
  const chao = new THREE.Mesh(guarda(new THREE.PlaneGeometry(gW, gH)), matGrama); chao.rotation.x = -PI / 2; chao.receiveShadow = true; cena.add(chao);
  const piso = new THREE.Mesh(guarda(new THREE.PlaneGeometry(320, 240)), mat({color: '#101218'})); piso.rotation.x = -PI / 2; piso.position.y = -.05; cena.add(piso);

  // placas de publicidade
  const placa = guarda(tela2d(2048, 64, (x, w) => { const l = ['LEILÃO DO BRASILEIRÃO', 'RADAR DO BRASILEIRÃO', CLUBES[casa.esc].n.toUpperCase() + ' x ' + CLUBES[fora.esc].n.toUpperCase()]; l.forEach((t, i) => { const a = w / 3; x.fillStyle = ['#d4143a', '#15161b', '#f2f2f2'][i]; x.fillRect(a * i, 0, a, 64); x.fillStyle = i === 2 ? '#111' : '#fff'; x.font = '900 44px "Sofia Sans Extra Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a * (i + .5), 35, a - 40); }); }));
  placa.wrapS = THREE.RepeatWrapping;
  const poePlaca = (w, x, z, r, rep) => { const t = guarda(placa.clone()); t.repeat.x = rep; const m = new THREE.Mesh(guarda(new THREE.PlaneGeometry(w, 1.5)), guarda(new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide, toneMapped: false, color: '#c8c8c8'}))); m.position.set(x, .75, z); m.rotation.y = r; cena.add(m); return m; };
  const placasGol = [];
  poePlaca(HL * 2 + 8, 0, -HW - 4.4, 0, 1); for (const s of [-1, 1]) for (const l of [-1, 1]) placasGol[s > 0 ? 'unshift' : 'push'](poePlaca(HW - GW - 2, s * (HL + 6.6), l * (HW + GW + 2) / 2, -s * PI / 2, .34));

  // gols e rede
  const bojo = new THREE.Vector4(0, 0, 0, 0), {est} = MOD, branco = mat({color: '#ffffff', roughness: .35, emissive: '#444444'}), fio = guarda(tela2d(64, 64, x => { x.clearRect(0, 0, 64, 64); x.strokeStyle = '#ffffff'; x.lineWidth = 7; x.strokeRect(0, 0, 64, 64); })), redes = {}, traves = {};
  fio.wrapS = fio.wrapT = THREE.RepeatWrapping; fio.anisotropy = 8;
  for (const s of [-1, 1]) {
    const g = new THREE.Group(), trave = new THREE.Mesh(est.gol, branco), rede = new THREE.Mesh(est.rede, guarda(new THREE.MeshBasicMaterial({map: fio, color: '#dfe5ea', transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false})));
    if (s > 0) rede.material.onBeforeCompile = h => { h.uniforms.uBojo = {value: bojo}; h.vertexShader = 'uniform vec4 uBojo;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 dB=position-uBojo.xyz; transformed.x+=uBojo.w*exp(-dot(dB.yz,dB.yz)*.55)*smoothstep(-.2,1.2,position.x); }'); };
    trave.castShadow = true; g.add(trave, rede); redes[s] = rede; traves[s] = trave; g.position.x = s * HL; if (s < 0) g.rotation.y = PI; cena.add(g);
  }

  // estádio: luz calculada no Blender e guardada em cada ponto
  const tempo = {value: 0}, festa = {value: new THREE.Vector2(.12, .12)}, conc = textura('concreto', {cor: false, rep: true}), cor3 = h => new THREE.Color(h);
  // o lado da câmera de TV não tem arquibancada; quando se olha de trás do gol, a do outro lado aparece espelhada ali
  const outroLado = new THREE.Group(); outroLado.scale.z = -1; outroLado.visible = false; cena.add(outroLado);
  const obra = (nome, cor, degraus) => {
    const m = guarda(new THREE.MeshBasicMaterial({color: cor, side: THREE.DoubleSide}));
    m.onBeforeCompile = s => { s.uniforms.uCo = {value: conc}; s.uniforms.uAs = {value: cor3(CLUBES[casa.esc].cor).lerp(cor3('#20232c'), .45)}; s.vertexShader = 'attribute float luz; varying float vL; varying vec2 vO; varying float vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=luz; vO=uv; vN=abs(normal.y);'); s.fragmentShader = 'uniform sampler2D uCo; uniform vec3 uAs; varying float vL; varying vec2 vO; varying float vN;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat cg=texture2D(uCo,vO*.13).r; diffuseColor.rgb*=(.55+cg*.9)*vL; ${degraus ? 'if(vN<.5){ float as=abs(fract(vO.x/.82)-.5); diffuseColor.rgb=mix(diffuseColor.rgb,uAs*vL*(.75+cg*.5),1.-smoothstep(.38,.44,as)); }' : ''}`); };
    m.customProgramCacheKey = () => 'obra' + !!degraus; const o = new THREE.Mesh(est[nome], m); cena.add(o); outroLado.add(new THREE.Mesh(est[nome], m)); return o;
  };
  obra('baixo', '#6d717c', 1); obra('cima', '#5b5f6b', 1); obra('teto1', '#3b3e48'); obra('cobertura', '#565a66'); obra('trelica', '#23262e');
  const fita = guarda(placa.clone()); fita.repeat.set(1 / 74, 1 / 2.4); cena.add(new THREE.Mesh(est.testeira, guarda(new THREE.MeshBasicMaterial({map: fita, side: THREE.DoubleSide, color: '#b9b9b9'}))), new THREE.Mesh(est.luz, guarda(new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide, toneMapped: false, fog: false}))));
  // torcida: gente de verdade fotografada no Blender com a camisa do time; de um lado a casa, do outro o visitante
  const cam_ = MOD.caminho, comp = [0]; for (let i = 1; i < cam_.length; i++) comp.push(comp[i - 1] + hypot(cam_[i][0] - cam_[i - 1][0], cam_[i][1] - cam_[i - 1][1]));
  const lugares = [[], []], D = TOQUE ? 1.32 : .92; let trecho = 0;
  MOD.filas.forEach(([s, y], f) => { if (TOQUE && f > 20) return; const tot = comp.at(-1); trecho = 0; for (let a = 1 + (f % 2) * D / 2; a < tot - 1;) { while (comp[trecho + 1] < a) trecho++; const [x0, z0, nx, nz] = cam_[trecho], q = cam_[trecho + 1], u = (a - comp[trecho]) / (comp[trecho + 1] - comp[trecho]), mx = mix(nx, q[2], u), mz = mix(nz, q[3], u), curva = 1 + s * hypot(q[2] - nx, q[3] - nz) / (comp[trecho + 1] - comp[trecho]); a += D / curva; if (random() < .06 || (a % 26) < 1.5) continue; const x = mix(x0, q[0], u) + mx * s; lugares[x < 0 ? 0 : 1].push([x, y, mix(z0, q[1], u) + mz * s, atan2(-mx, -mz), f]); } });
  const desfoca = {value: 0}; // nos pênaltis a torcida fica um pouco fora de foco, como numa lente de verdade
  const quadro_ = guarda(new THREE.PlaneGeometry(1.62, 3.24)); quadro_.translate(0, 1.5, 0); const povos = [];
  [casa, fora].forEach((T, l) => {
    const n = lugares[l].length, g = guarda(quadro_.clone()), at = new Float32Array(n * 4), t = textura('t-' + T.esc), O = new THREE.Object3D(), m = guarda(new THREE.MeshBasicMaterial({map: t, alphaTest: .42, side: THREE.DoubleSide}));
    const I = new THREE.InstancedMesh(g, m, n); lugares[l].forEach(([x, y, z, r, f], i) => { O.position.set(x, y, z); O.rotation.set(0, r + sorte(-.15, .15), 0); const e = sorte(.92, 1.06); O.scale.set(random() < .5 ? e : -e, e, e); O.updateMatrix(); I.setMatrixAt(i, O.matrix); at.set([floor(random() * 10), random(), f < 14 ? sorte(.62, .86) - (f > 11 ? .12 : 0) : sorte(.42, .62), random()], i * 4); });
    g.setAttribute('gente', new THREE.InstancedBufferAttribute(at, 4)); I.frustumCulled = false; I.visible = false; quando(t, () => (I.visible = true));
    m.onBeforeCompile = s => { s.uniforms.uT = tempo; s.uniforms.uF = festa; s.uniforms.uDf = desfoca; s.vertexShader = 'uniform float uT; uniform vec2 uF; attribute vec4 gente; varying float vB;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nfloat am=uF.${l ? 'y' : 'x'}; float oq=step(fract(gente.y*7.+floor(uT*.7+gente.w*3.)*.37),am*.62); vMapUv=vec2((gente.x+uv.x)/10.,uv.y*.5+.5-oq*.5); vB=gente.z*(1.+min(am,1.)*.25);`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=abs(sin(uT*(5.+gente.y*2.)+gente.w*6.28))*min(am,1.2)*.42*(.25+oq); transformed.x+=sin(uT*.9+gente.w*6.28)*.03*position.y;'); s.fragmentShader = 'uniform float uDf; varying float vB;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 gt=texture2D(map,vMapUv,uDf*1.7*(1.-smoothstep(26.,44.,1./gl_FragCoord.w))); diffuseColor*=gt; diffuseColor.rgb*=vB*(1.-uDf*.28);'); };
    m.customProgramCacheKey = () => 'povo' + l; cena.add(I); povos.push(I);
    const E = new THREE.InstancedMesh(g, m, n); E.instanceMatrix = I.instanceMatrix; E.frustumCulled = false; E.visible = false; quando(t, () => (E.visible = true)); outroLado.add(E); povos.push(E);
  });
  // brilho dos refletores
  const halo = guarda(tela2d(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fffdf2ff'); g.addColorStop(.12, '#fff6dcaa'); g.addColorStop(.4, '#cfe0ff2a'); g.addColorStop(1, '#00000000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); })), matHalo = guarda(new THREE.SpriteMaterial({map: halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .75, fog: false, toneMapped: false}));
  { est.luz.computeBoundingBox(); const y = est.luz.boundingBox.min.y, s = 18.5; for (let i = 3; i < cam_.length - 2; i += 5) { const [x, z, nx, nz] = cam_[i], h = new THREE.Sprite(matHalo); h.position.set(x + nx * s, y, z + nz * s); h.scale.setScalar(9); cena.add(h); } }

  // ---------- jogadores
  const escuros = ['#ff5fa2', '#35d07f', '#ff7a1a', '#9a62ff', '#35c4ff'], meds = kits.map(media); let usada = null;
  const kGol = [0, 1].map(() => { const c = escuros.filter(c => c !== usada).sort((a, b) => min(...meds.map(m => longe(b, m))) - min(...meds.map(m => longe(a, m))))[0]; usada = c; return {b: c, media: c, costas: c, c: ['#1b1c22'], s: '#1b1c22', m: c}; });
  const todos = [];
  [casa, fora].forEach((T, l) => {
    const d0 = l ? -1 : 1; // a esquerda do time, vista de quem ataca
    let conta = 0;
    escala(T).forEach(linha => {
      // cada um na profundidade da sua função, puxado para perto da linha em que joga
      const v = linha.map(x => x.r), U = largura(v), meia = v.reduce((s, r) => s + FUNCAO[r].f, 0) / v.length;
      linha.forEach(({s, r, x: {j}}, i) => {
        const k = s === 'G' ? kGol[l] : kits[l], alt = ESC * (.965 + (j.i * 37 % 9) / 110);
        todos.push({j, l, dir: l ? -1 : 1, s, r, n: i, k, alt, larg: alt * (.97 + (j.i * 13 % 7) / 100), raiz: new THREE.Matrix4(), pose: novaPose(), num: ++conta, bx: FUNCAO[r].f * .6 + meia * .4, bz: U[i] * d0, x: 0, z: 0, vx: 0, vz: 0, y: 0, rot: 0, fase: random(), solto: random() * 60, golpe: null, passo: 0, chuta: 0, gira: 0, mergulho: 0, festa: 0, m: 0, ruido: random() * 9});
      });
    });
  });
  // cada jogador: corpo e cabeça no mesmo esqueleto
  const N = todos.length, L_ = TOQUE ? 'L' : '', TEC = l => { const c = cor3(l.costas || l.b); return c.r * .3 + c.g * .59 + c.b * .11 > .3; }, mats = [], esqs = [];
  todos.forEach(p => {
    const pe = pessoa(PELE[p.j.k?.[0] ?? 3], p.j.k?.[1], p.j.i, p.j.k?.[2]), claro = TEC(p.k), esq = novoEsqueleto(); esqs.push(esq); p.esq = esq; p.gente = pe;
    const mc = matCorpo({clube: p.k.clube, kit: p.k, pele: pe.pele, bota: ['#23252d', '#ffffff', '#ff6a32', '#d8ff3e', '#4fc3ff'][p.j.i % 5], num: p.num, numCor: claro ? '#15161b' : '#f6f6f6', numBorda: claro ? '#f6f6f6' : '#15161b', goleiro: p.s === 'G', relevo: !TOQUE}), mk = matCabeca(pe); mats.push(mc, mk);
    p.malhas = [[MOD.malha['corpo' + L_], mc], [MOD.malha['cab' + pe.forma + L_], mk]].map(([g, m]) => { const o = new THREE.SkinnedMesh(g, m); o.bindMode = 'detached'; o.bind(esq, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = R.shadowMap.enabled; o.receiveShadow = false; o.visible = false; quando(m.map, () => (o.visible = true)); cena.add(o); return o; });
  });
  // assistentes: um em cada lateral, sempre na linha do impedimento, com a bandeira na mão direita
  const tons = [...kits, ...kGol].flatMap(k => [media(k), k.b, ...(k.clube ? k.c : [])]), corA = ['#ffe14a', '#ff7a1a', '#35c4ff', '#ff6fb0', '#c9f04a'].sort((a, b) => min(...tons.map(t => longe(b, t))) - min(...tons.map(t => longe(a, t))))[0], pano = guarda(tela2d(64, 64, x => { for (let i = 0; i < 4; i++) { x.fillStyle = (i + (i >> 1)) % 2 ? '#ffd400' : '#e3122b'; x.fillRect(i % 2 * 32, (i >> 1) * 32, 32, 32); } }));
  const auxs = [1, -1].map((d, i) => {
    const kit = {b: corA, s: '#15161b', m: '#15161b', c: ['#15161b']}, j = {i: 5 + i * 9, n: 'Assistente'}, pe = pessoa(PELE[i ? 2 : 4], null, j.i), esq = novoEsqueleto(), alt = ESC * .99, z = -d * (HW + 1.5); esqs.push(esq);
    const mc = matCorpo({clube: null, kit, pele: pe.pele, bota: '#23252d', num: 14, numCor: '#15161b', numBorda: '#15161b', goleiro: false, relevo: !TOQUE}), mk = matCabeca(pe); mats.push(mc, mk);
    const malhas = [[MOD.malha['corpoB' + L_] || MOD.malha['corpo' + L_], mc], [MOD.malha['cab' + pe.forma + L_], mk]].map(([g, m]) => { const o = new THREE.SkinnedMesh(g, m); o.bindMode = 'detached'; o.bind(esq, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = R.shadowMap.enabled; o.visible = false; quando(m.map, () => (o.visible = true)); cena.add(o); return o; });
    // o corpo dele tem a mão direita fechada (feita no Blender), e o cabo passa por dentro dela
    const band = new THREE.Group(), haste = new THREE.Mesh(guarda(new THREE.CylinderGeometry(.0095, .0095, .62, 8).translate(0, .235, 0)), mat({color: '#f0f0f0', roughness: .5})), punho = new THREE.Mesh(guarda(new THREE.CylinderGeometry(.0125, .0125, .17, 10).translate(0, -.005, 0)), mat({color: '#17181d', roughness: .7})), tec = new THREE.Mesh(guarda(new THREE.PlaneGeometry(.4, .32, 8, 1).translate(.2, .38, 0)), guarda(new THREE.MeshStandardMaterial({map: pano, side: THREE.DoubleSide, roughness: .8, emissive: '#ffffff', emissiveMap: pano, emissiveIntensity: .25})));
    band.matrixAutoUpdate = false; band.add(haste, punho, tec); haste.frustumCulled = punho.frustumCulled = tec.frustumCulled = false; haste.castShadow = tec.castShadow = R.shadowMap.enabled; cena.add(band);
    return {j, d, dir: d, s: 'X', num: i + 1, alt, larg: alt * .98, raiz: new THREE.Matrix4(), pose: novaPose(), x: d * 12, z, vx: 0, vz: 0, y: 0, rot: 0, fase: random(), solto: random() * 60, golpe: null, gira: 0, mergulho: 0, festa: 0, ruido: random() * 9, esq, malhas, band, tec, braco: 0, ergue: 0};
  });
  const M = new THREE.Matrix4();
  let sombras = null;
  if (!R.shadowMap.enabled) { const t = guarda(tela2d(64, 64, x => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#000000a0'); g.addColorStop(1, '#00000000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); })); sombras = new THREE.InstancedMesh(guarda(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-PI / 2)), guarda(new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false})), N + 3); sombras.frustumCulled = false; sombras.renderOrder = 1; cena.add(sombras); }

  const RB = .245, texBola = textura('bola');
  const bola = new THREE.Mesh(guarda(new THREE.SphereGeometry(RB, 18, 14)), mat({map: texBola, roughness: .35, emissive: '#333333'})); bola.castShadow = true; cena.add(bola);
  const rastro = new THREE.Mesh(guarda(new THREE.CylinderGeometry(RB * .85, .02, 1, 10, 1, true).rotateX(PI / 2).translate(0, 0, -.5)), guarda(new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .28, depthWrite: false}))); rastro.visible = false; cena.add(rastro);
  const anel = new THREE.Mesh(guarda(new THREE.RingGeometry(.85, 1.12, 36).rotateX(-PI / 2)), guarda(new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .85, depthWrite: false, toneMapped: false}))); anel.position.y = .04; anel.renderOrder = 2; cena.add(anel);

  // linhas do VAR: azul na defesa, vermelha no ataque, e o prumo que desce do corpo até o chão
  const linhas = ['#2f8dff', '#ff3b3b'].map(c => { const m = guarda(new THREE.MeshBasicMaterial({color: c, toneMapped: false, transparent: true, opacity: .95})), ch = new THREE.Mesh(guarda(new THREE.PlaneGeometry(.085, HW * 2).rotateX(-PI / 2)), m), pr = new THREE.Mesh(guarda(new THREE.CylinderGeometry(.022, .022, 1, 6).translate(0, .5, 0)), m), po = new THREE.Mesh(guarda(new THREE.SphereGeometry(.075, 12, 8)), m); ch.position.y = .05; const g = new THREE.Group(); g.add(ch, pr, po); g.visible = false; g.renderOrder = 3; cena.add(g); return {g, ch, pr, po}; });

  // ---------- estado da encenação
  const b = {x: 0, y: RB, z: 0, dono: null, voo: null}; let deGoleiro = false, L = null, visto = 0, pausa = 0, tPasse = .6, saida = null, modo = 'espera', T0 = 0, foco = {x: 0, z: 0}, camPos = new THREE.Vector3(0, 30, HW + 40), camAlvo = new THREE.Vector3(), corte = true, festeiro = null, onda = [.12, .12];
  const time = l => todos.filter(p => p.l === l), gol = l => todos.find(p => p.l === l && p.s === 'G'), lado = id => (id === casa.id ? 0 : 1), acha = j => todos.find(p => p.j.i === j.i);
  const dist = (p, x, z) => hypot(p.x - x, p.z - z), perto = (l, x, z, f = () => 1) => todos.filter(p => p.l === l && f(p)).sort((p, q) => dist(p, x, z) - dist(q, x, z))[0];
  // impedimento: o atacante não pode estar à frente da bola, do meio do campo e do penúltimo defensor ao mesmo tempo
  let sen = 1; // 1 no primeiro tempo (a casa ataca para a direita), -1 no segundo
  const viraLado = () => { sen = -sen; for (const p of todos) { p.dir = -p.dir; p.bz = -p.bz; } };
  const linha = l => { const d = l ? -sen : sen; let a = -1e9, c = -1e9; for (const p of todos) if (p.l !== l) { const v = d * p.x; if (v > a) { c = a; a = v; } else if (v > c) c = v; } return max(c, d * b.x, 0); };
  let LI = [0, 0];
  const legal = p => p.dir * p.x <= linha(p.l) + .02;
  function posto(p, bx, posse, post) { // onde cada um deveria estar, dado onde está a bola
    if (p.s === 'G') return [-p.dir * (HL - 1.1 - max(0, bx * p.dir / HL) * 7), lim(b.z * .16, -GW * .7, GW * .7)];
    const av = {atacar: .27, normal: 0, segurar: -.27}[post] || 0, tem = posse === p.l, x = -p.bx * p.dir * HL + bx * .56 + p.dir * HL * (av + (tem ? .13 : -.1));
    const X = lim(x + sin(T0 * .5 + p.ruido) * 1.3, -HL + 4, HL - 4), teto = LI[p.l] - 1 - (p.num % 3) * .35; // ninguém fica plantado na banheira
    return [p.dir * X > teto ? p.dir * teto : X, lim(p.bz * HW * (tem ? .86 : .66) + b.z * .22 + cos(T0 * .43 + p.ruido * 2) * 1.6, -HW + 1.5, HW - 1.5)];
  }
  function formacao(posse = 0) { for (const p of todos) { const [x, z] = posto(p, 0, 2, 'normal'); p.x = p.dir > 0 ? min(x, p.s === 'G' ? x : -1.5) : max(x, p.s === 'G' ? x : 1.5); p.z = z; p.vx = p.vz = 0; p.festa = p.mergulho = p.y = 0; p.golpe = null; p.rot = p.dir * PI / 2; p.livre = null; }
    const c = perto(posse, 0, 0, p => p.s !== 'G'); c.x = -c.dir * .9; c.z = .2; b.dono = c; b.voo = null; b.x = b.z = 0; b.y = RB; tPasse = .5; festeiro = null; }
  function lanca(x, y, z, dur, alt, fim) { b.voo = {x0: b.x, y0: b.y, z0: b.z, x, y, z, t: 0, dur, alt, fim}; b.dono = null; }
  function passe(p, x, z, dur) { b.para = p; const d = hypot(x - b.x, z - b.z), q = b.dono; if (q) { golpeia(q, 'passe', 0, atan2(x - q.x, z - q.z)); aoBater?.(.35); } dur ??= lim(d / 27, .22, 1); lanca(x, RB, z, dur, d > 19 ? d * .13 : 0, () => { b.dono = p; tPasse = sorte(.45, 1.1); }); p.livre = {x, z, t: dur}; }

  let aoBater = null; // chamado quando o pé encosta na bola: 1 é chute a gol, .35 é passe
  // o pé encosta na bola daqui a `falta` segundos
  function golpeia(p, clipe, falta, gira) { const c = MOD.clipe[clipe]; if (p.golpe && p.golpe.t < p.golpe.c.toque + .05) { if (gira != null) p.gira = gira; return; } p.golpe = {c, t: max(0, c.toque - falta), v: 1}; p.gira = gira ?? p.rot; }

  /** Leva p exatamente até (x, z) quando faltarem 0 segundos. */
  function crava(p, x, z, falta, dt) { const f = falta > 0 ? min(1, dt / (falta + dt)) : 1, nx = mix(p.x, x, f), nz = mix(p.z, z, f), a = falta > 0 ? .3 : 0; if (dt) { p.vx = mix(p.vx, (nx - p.x) / dt, a); p.vz = mix(p.vz, (nz - p.z) / dt, a); } p.x = nx; p.z = nz; p.preso = true; p.livre = null; }
  // a zaga e o atacante chegam ao passe com a distância certa entre eles: legal, impedido ou no limite
  function naLinha(falta, dt) {
    const {p, d, zaga, ref} = L; crava(p, d * L.px, L.pz, falta, dt);
    for (const q of todos) if (q.l !== L.la && q.s !== 'G') { const o = zaga.get(q), v = L.linha - (o ? o.f : .6 + q.num % 4 * .5); if (o || d * q.x > v - .3) crava(q, d * v, q === ref ? L.pz + L.lz : q.z, falta, dt); }
  }
  // jogada de perigo: q arma, p finaliza
  function armaLance(l) {
    const la = lado(l.t), p = acha(l.p), d = p.dir, alto = l.jog === 'bici' || l.jog === 'testa', longeDoGol = l.jog === 'bomba' ? sorte(20, 25) : l.jog === 'testa' ? sorte(6.5, 8.5) : alto ? sorte(8, 10) : l.tipo === 'fora' && random() < .5 ? sorte(16, 20) : sorte(8.5, 13), z = sorte(-GW, GW) * (alto ? .75 : 1.7);
    const q = l.q ? acha(l.q) : perto(la, b.x, b.z, x => x !== p && x.s !== 'G') || p, zq = -sign(z || 1) * sorte(HW * .3, HW * .72);
    L = {...l, la, p, q, d, t: 0, D: l.jog === 'bici' ? 4.7 : (l.tipo === 'imp' ? TEMPO.impedido : TEMPO.lance) / 1000, alto, chute: {x: d * (HL - longeDoGol), z}, arma: {x: d * (HL - longeDoGol - sorte(3, 9)), z: zq}, g: gol(1 - la), passo: 0, canto: random() < .5 ? -1 : 1};
    // onde está o último homem na hora do passe, medido pela posição do atacante
    L.px = HL - longeDoGol - 4.5; L.pz = mix(z, zq, -.2); L.linha = L.px + (l.anula ? -1 : 1) * (l.var ? l.cm / 100 * ESC : 0) + (l.var ? 0 : l.tipo === 'imp' ? -sorte(1.6, 2.8) : l.jog === 'bomba' ? sorte(6, 9) : sorte(.7, 1.9)); L.lz = (L.pz > 0 ? -1 : 1) * sorte(1.5, 2.6);
    if (l.var || l.tipo === 'imp') L.arma.x = d * (L.px - sorte(6, 10));
    if (alto) { L.pz = z + sign(zq) * -1.5; L.arma.x = d * (HL - sorte(7, 13)); L.arma.z = sign(zq) * HW * sorte(.6, .78); L.lz = -sorte(1.8, 2.8); } // cruzamento da ponta
    const defs = time(1 - la).filter(x => x.s !== 'G').sort((a, b) => d * b.x - d * a.x), D = defs.filter(x => x.s === 'D'); L.ref = D.sort((a, b) => abs(a.z - L.pz) - abs(b.z - L.pz))[0] || defs[0]; if (l.c) L.ref = acha(l.c); const Z = D.length ? D : defs.slice(0, 3); if (!Z.includes(L.ref)) Z.push(L.ref); L.zaga = new Map(Z.map(x => [x, {f: x === L.ref ? 0 : sorte(.35, 1.5)}])); L.quadros = [];
    L.ida = b.dono !== q;
  }
  // a bola chega em quem vai dar o passe; se ele estiver na frente, primeiro volta
  function entrega() {
    const {q} = L; L.ida = false; { const at = {x: mix(q.x, L.arma.x, .3), z: mix(q.z, L.arma.z, .3)}; if (b.dono) { golpeia(b.dono, 'passe', 0, atan2(at.x - b.dono.x, at.z - b.dono.z)); aoBater?.(.35); } lanca(at.x, RB, at.z, .55, 0, () => (b.dono = q)); q.livre = {...at, t: .55}; }
  }
  function andaLance(dt) {
    const k = 1; L.t += dt; const t = L.t / k, {p, q, d, g} = L, marc = perto(1 - L.la, p.x, p.z, x => x.s !== 'G');
    const vai = (o, x, z, falta) => (o.livre = {x, z, t: max(.08, falta * k)});
    if (L.ida) { if (!b.dono || b.dono.l !== L.la || legal(q) || t > .7) entrega(); else vai(q, d * (LI[L.la] - 1.2), q.z, .22); }
    if (t < 1.75) { if (t > .15) naLinha((1.75 - t) * k, dt); if (t > .55 && !L.ida) vai(q, L.arma.x, L.arma.z, 1.75 - t); if (t > 1.42 && q !== p && b.dono === q) golpeia(q, 'passe', (1.75 - t) * k, atan2(L.chute.x - d * 3 - q.x, L.chute.z * .9 - q.z)); }
    else if (L.passo === 0) { L.passo = 1; naLinha(0, dt); if (L.var) fotografa(); const x = L.chute.x - d * 3, z = L.chute.z * .9; if (L.alto) { // bola pelo alto, na medida do pé ou da cabeça
        const C = L.contato = contato(p, L.jog, L.chute.x, L.chute.z, d); golpeia(q, 'passe', 0, atan2(C.x - q.x, C.z - q.z)); aoBater?.(.5); b.para = p; lanca(C.x, C.y, C.z, 2.85 - t, 3.4, () => { b.y = C.y; });
      } else if (q !== p) { b.dono = q; passe(p, x, z, .5 * k); } }
    else if (L.tipo === 'imp') { for (const [q, o] of L.zaga) q.livre = {x: d * (L.linha - o.f), z: q.z, t: .2}; if (t > 1.95) { auxs.find(a => a.d === d).ergue = 1; L.ref.ergue = 1; } }
    else if (L.alto && t < 2.85) { vai(p, L.chute.x, L.chute.z, max(.1, 2.55 - t)); const c = CLIPE[L.jog]; if (2.85 - t <= MOD.clipe[c].toque) golpeia(p, c, 2.85 - t, (L.jog === 'bici' ? -d : d) * PI / 2); }
    else if (L.tipo === 'corte') carrinho(t, vai);
    else if (t < 2.85) { if (t > 2.2) golpeia(p, 'chute', (2.85 - t) * k, atan2(d * HL - p.x, -p.z * .7)); if (t > 2.25) vai(p, L.chute.x, L.chute.z, 2.85 - t); if (q !== p) vai(q, L.arma.x + d * 3, L.arma.z * .8, .9); }
    else if (L.passo === 1) {
      L.passo = 2; b.dono = null; b.voo = null; if (L.alto) Object.assign(b, L.contato); else { b.x = p.x + d * .7; b.z = p.z; b.y = RB; golpeia(p, 'chute', 0, d * PI / 2); } aoBater?.(1);
      const c = L.canto, fim = {
        gol: [d * (HL + 1.7), sorte(.6, 2.3), c * GW * sorte(.5, .82)], def: [d * (HL - .9), sorte(.7, 1.9), c * GW * sorte(.3, .6)],
        fora: random() < .5 ? [d * (HL + 7), GH + sorte(1, 3.2), c * GW * sorte(0, .9)] : [d * (HL + 7), sorte(.5, 2), c * (GW + sorte(1.2, 3))], trave: random() < .5 ? [d * HL, GH, c * GW * sorte(.1, .7)] : [d * HL, sorte(.7, 2.2), c * GW]
      }[L.tipo];
      L.alvo = fim; const dur = (L.jog === 'bomba' ? lim(hypot(fim[0] - b.x, fim[2] - b.z) / 40, .45, .68) : lim(hypot(fim[0] - b.x, fim[2] - b.z) / 27, .36, .62)); rastro.visible = true;
      g.lado = L.tipo === 'gol' && random() < .45 ? -c : c; g.pulo = {t: 0, dur: dur * (L.tipo === 'def' ? 1 : 1.2), z: L.tipo === 'def' ? fim[2] : g.lado * GW * .55, y: L.tipo === 'def' ? fim[1] : 1}; g.mz = g.z;
      lanca(...fim, dur, L.tipo === 'fora' && fim[1] > GH ? .4 : .25, () => {
        rastro.visible = false;
        if (L.tipo === 'gol') { redes[d].userData.t = 1; lanca(d * (HL + 1.2), RB, fim[2] * .9, .5, 0); onda[L.la] = 1.5; festeiro = p; p.festa = 1; }
        else if (L.tipo === 'def') { if (random() < .5) b.dono = g; else lanca(d * (HL - 6), RB, c * (GW + 7), .6, 1.2); onda[1 - L.la] = .7; }
        else if (L.tipo === 'trave') { lanca(d * (HL - 9), RB, c * sorte(2, 9), .7, 1.4); onda[L.la] = .6; }
        else onda[L.la] = .45;
      });
    }
    if (L.alto && L.passo === 2 && p.golpe) p.livre = {x: p.x, z: p.z, t: .3}; // cai e levanta no mesmo lugar
    if (marc && t > 1.76 && L.tipo !== 'imp' && marc !== L.ref_) vai(marc, mix(p.x, d * HL, .13) - d * .2, L.alto ? p.z - 2.7 : p.z * .86 + .9, .5); // na bola alta a marcação fica do lado de lá, para não tapar o lance
    // ninguém fica parado entre a câmera de lado e quem vai finalizar
    if (L.alto && t > .8 && t < 4) { const cx = -d * 8.5, cz = 9.5 * lim(1.9 / cam.aspect, 1, 1.7) ** .5, n = hypot(cx, cz); for (const o of todos) { if (o === p || o === g || (o === L.q && L.passo < 1)) continue; const ox = o.x - L.chute.x, oz = o.z - L.chute.z, ao = (ox * cx + oz * cz) / n, la = (ox * cz - oz * cx) / n; if (ao > .8 && ao < n + 3 && abs(la) < 2.6) { const s = 3.2 * (sign(la) || 1) - la; vai(o, o.x + s * cz / n, o.z - s * cx / n, .3); } } }
    if (!g.pulo) { const a = lim(t / 2.6, 0, 1); vai(g, d * (HL - 1 - a * 1.6), lim((t < 2 ? b.z : p.z) * .2, -GW * .5, GW * .5), .4); }
  }
  // ---------- impedimento: bandeira, replay e linhas do VAR
  let band = null, rep = null;
  const fotografa = () => L.quadros.push({t: L.t, b: [b.x, b.y, b.z], P: todos.map(p => ({x: p.x, y: p.y, z: p.z, rot: p.rot, q: p.pose.q.slice(), h: p.pose.h}))});
  const PR = novaPose();
  function vesteFoto(p, i, A, B, u) { const a = A.P[i], c = B.P[i]; let dr = c.rot - a.rot; dr = atan2(sin(dr), cos(dr)); PR.q.set(a.q); PR.h = a.h; mistura(PR, c, u); const x = mix(a.x, c.x, u), z = mix(a.z, c.z, u); p.raiz.compose(PV.set(x, mix(a.y, c.y, u), z), QT.setFromEuler(EU.set(0, a.rot + dr * u, 0)), EV.set(p.larg, p.alt, p.larg)); veste(p.esq, PR, p.raiz); if (sombras) sombras.setMatrixAt(i, M.makeScale(1, 1, 1).setPosition(x, .03, z)); }
  // ponto do corpo mais perto do gol, sem contar os braços (que não valem para o impedimento)
  function ponta(p, d) { let m = null; for (let o = 0; o < 22; o++) { if (BRACOS.includes(o)) continue; const e = p.esq.bones[o].matrixWorld.elements, r = o === 5 ? .17 : o === 17 || o === 21 ? .13 : .1, v = d * e[12] + r; if (!m || v > m.v) m = {v, y: max(.06, e[13] + (o === 5 ? .12 : 0)), z: e[14]}; } return m; }
  function comecaReplay() {
    const F = L.quadros.at(-1), {d, p, la} = L, ip = todos.indexOf(p); todos.forEach((q, i) => vesteFoto(q, i, F, F, 0));
    const ds = todos.filter(q => q.l !== la && q.s !== 'G').map(q => ({q, ...ponta(q, d)})).sort((a, c) => c.v - a.v)[0], at = ponta(p, d), dif = ds.v + (L.anula ? 1 : -1) * L.cm / 100 * ESC - at.v;
    for (const f of L.quadros) f.P[ip].x += d * dif; // o corpo inteiro anda junto, para a medida bater com o placar do VAR
    rep = {t: 0, n: L.n, d, la, p, g: L.g, def: ds.q, anula: L.anula, F: L.quadros, L, pts: [{x: d * ds.v, y: ds.y, z: ds.z}, {x: d * (at.v + dif), y: at.y, z: at.z}], fora: null};
  }
  const AO_VIVO = .5, naTelaVar = () => rep && rep.t >= AO_VIVO;
  function some() { linhas.forEach(o => (o.g.visible = false)); rep = null; }
  function andaReplay(dt, g) {
    const antes = rep.t; rep.t += dt; if (antes < AO_VIVO && rep.t >= AO_VIVO) return true;
    if (rep.fora == null && g.lance?.n !== rep.n) rep.fora = rep.t;
    if (rep.fora != null && rep.t - rep.fora > (rep.anula ? TEMPO.anulado / 1000 - .25 : 1.15)) {
      const r = rep; some(); rastro.visible = false; b.voo = null;
      if (r.anula) { const F = r.F.at(-1); todos.forEach((q, i) => { const f = F.P[i]; q.x = f.x; q.z = f.z; q.rot = f.rot; q.vx = q.vz = q.festa = q.mergulho = q.y = 0; q.pulo = q.livre = q.golpe = null; }); festeiro = null; tiroLivre(r.def, r.pts[1].x, r.p.z); }
      else { pausa = TEMPO.confirmado / 1000 - 1.2; saida = {t: pausa - .75, posse: 1 - r.la}; }
      return true;
    }
    return false;
  }
  function pintaReplay() {
    const F = rep.F, T = rep.t - AO_VIVO, t0 = F[0].t, t1 = F.at(-1).t, t = min(t1, t0 + T * .68); let i = 0; while (i < F.length - 2 && F[i + 1].t < t) i++; const A = F[i], B = F[min(i + 1, F.length - 1)], u = B.t > A.t ? lim((t - A.t) / (B.t - A.t), 0, 1) : 1;
    todos.forEach((p, k) => vesteFoto(p, k, A, B, u)); bola.position.set(...[0, 1, 2].map(k => mix(A.b[k], B.b[k], u))); rastro.visible = false; if (sombras) sombras.setMatrixAt(N, M.makeScale(.34, 1, .34).setPosition(bola.position.x, .035, bola.position.z));
    rep.para = (t1 - t0) / .68; rep.k = lim(T / rep.para, 0, 1);
    linhas.forEach((o, i) => { const v = rep.fora != null ? 1 : suave(lim((T - rep.para - .15 - i * .45) / .4, 0, 1)), P = rep.pts[i]; o.g.visible = v > 0; o.ch.position.x = o.pr.position.x = o.po.position.x = P.x; o.ch.scale.z = v; o.ch.position.z = P.z * (1 - v); o.pr.position.z = o.po.position.z = P.z; o.pr.position.y = P.y * (1 - v); o.pr.scale.y = max(.001, P.y * v); o.po.position.y = P.y; });
  }
  // distância do adversário mais perto do caminho da bola: é o que diz se o passe chega
  function folga(l, x0, z0, x, z) { const dx = x - x0, dz = z - z0, n = dx * dx + dz * dz || 1; let m = 99; for (const o of todos) if (o.l !== l) { const u = lim(((o.x - x0) * dx + (o.z - z0) * dz) / n, .12, 1); m = min(m, hypot(o.x - x0 - dx * u, o.z - z0 - dz * u)); } return m; }
  // Cobrança do impedimento, no lugar da infração: a barreira de distância é respeitada, o time se abre e a bola sai no companheiro livre.
  let falta = null, calmo = 0;
  function tiroLivre(q, x, z) {
    b.voo = null; b.dono = null; saida = null; festeiro = null; b.x = lim(x, -HL + 5, HL - 5); b.z = lim(z, -HW + 4, HW - 4); b.y = RB; auxs.forEach(a => (a.ergue = 0));
    for (let k = 0; k < 2; k++) { for (const p of todos) { const [X, Z] = posto(p, b.x, q.l, 'normal'); p.x = X; p.z = Z; p.vx = p.vz = p.festa = p.mergulho = p.y = p.ergue = 0; p.pulo = p.livre = p.golpe = null; p.rot = atan2(b.x - p.x, b.z - p.z); } LI = [linha(0), linha(1)]; }
    q.x = b.x - q.dir * 2.6; q.z = b.z + (b.z > 0 ? -.7 : .7); q.rot = q.dir * PI / 2;
    const longeDaBola = (o, m) => { const d = dist(o, b.x, b.z); if (d < m) { const a = d > .3 ? atan2(o.x - b.x, o.z - b.z) : -o.dir * PI / 2; o.x = lim(b.x + sin(a) * m, -HL + 2, HL - 2); o.z = lim(b.z + cos(a) * m, -HW + 1.5, HW - 1.5); } };
    for (const o of todos) if (o !== q && o.s !== 'G') longeDaBola(o, o.l === q.l ? 6.5 : 9);
    const nota = p => { const d = dist(p, b.x, b.z); return min(folga(q.l, b.x, b.z, p.x, p.z), 7) * 1.6 - abs(d - 13) * .45 + q.dir * (p.x - b.x) * .12; }, r = time(q.l).filter(p => p !== q && p.s !== 'G' && legal(p)).sort((p, o) => nota(o) - nota(p))[0] || time(q.l).find(p => p !== q && p.s !== 'G');
    // quem estava no caminho do passe marca por fora dele
    const dx = r.x - b.x, dz = r.z - b.z, n = hypot(dx, dz) || 1; for (const o of todos) if (o.l !== q.l && o.s !== 'G') { const u = ((o.x - b.x) * dx + (o.z - b.z) * dz) / n, la = ((o.x - b.x) * dz - (o.z - b.z) * dx) / n; if (u > 0 && u < n + 5 && abs(la) < 5) { const k = 5 * (sign(la) || 1) - la; o.x = lim(o.x + dz / n * k, -HL + 2, HL - 2); o.z = lim(o.z - dx / n * k, -HW + 1.5, HW - 1.5); } }
    falta = {q, r, l: q.l, t: 0}; b.para = q; corte = true; api.corte = true;
  }
  const BATE = .95;
  function andaFalta(dt) {
    const {q, r} = falta; falta.t += dt; const f = BATE - falta.t;
    if (f > 0) { if (falta.t > .3) q.livre = {x: b.x - q.dir * .75, z: b.z, t: max(.08, f)}; if (f < .3) golpeia(q, 'passe', f, atan2(r.x - b.x, r.z - b.z)); }
    else { b.dono = q; passe(r, r.x + r.vx * .3, r.z + r.vz * .3); tPasse = 1; calmo = 2.4; falta = null; }
  }
  function comemora() { const c = {x: lim(L.p.x + L.d * 5, -HL + 4, HL - 4), z: min(L.p.z + 12, HW - 2)}; L.p.livre = {...c, t: 1.7}; time(1 - L.la).filter(q => q.s !== 'G' && dist(q, c.x, c.z) < 17).forEach(q => (q.livre = {x: q.x - L.d * sorte(9, 14), z: q.z - sorte(5, 10), t: 3.2})); time(L.la).filter(p => p !== L.p && p.s !== 'G').sort((a, b) => dist(a, L.p.x, L.p.z) - dist(b, L.p.x, L.p.z)).slice(0, 4).forEach((p, i) => { p.festa = 1; p.livre = {x: c.x + [-1.9, 1.9, -3.6, 3.6][i], z: c.z - [.7, 1.1, 1.9, 2.3][i], t: 2}; }); }

  const CLIPE = {bici: 'bicicleta', testa: 'cabeca'};
  /** Onde a bola tem de estar para o pé (ou a testa) do clipe bater nela, com p em (x, z). */
  function contato(p, jog, x, z, d) {
    const c = MOD.clipe[CLIPE[jog]], bici = jog === 'bici'; amostra(c, c.toque, PR); p.raiz.compose(PV.set(x, 0, z), QT.setFromEuler(EU.set(0, (bici ? -d : d) * PI / 2, 0)), EV.set(p.larg, p.alt, p.larg)); veste(p.esq, PR, p.raiz);
    const e = p.esq.bones[bici ? 21 : 5].matrixWorld.elements; return {x: e[12] + (bici ? 0 : d * .42), y: e[13] + (bici ? RB : .22), z: e[14]};
  }
  function carrinho(t, vai) { // o defensor chega de lado, tira a bola e escorrega
    const {p, d, ref: c} = L, X = L.chute.x - d * .6, Z = L.chute.z; L.ref_ = c;
    if (L.passo === 1) {
      vai(p, L.chute.x - d * 1.2, Z, max(.08, 2.75 - t)); vai(c, X, Z + sign(c.z - Z || 1) * .5, max(.08, 2.6 - t)); if (2.6 - t <= MOD.clipe.carrinho.toque) { L.rumo ??= atan2(X - c.x, Z - c.z); golpeia(c, 'carrinho', 2.6 - t, L.rumo); }
      if (t >= 2.6) { L.passo = 2; const r = L.rumo ?? d * PI / 2; L.fica = {x: c.x + sin(r) * 2.6, z: c.z + cos(r) * 2.6}; aoBater?.(.7); lanca(c.x + sin(r) * 4 - d * 5, RB, sign(cos(r) || 1) * (HW + 3), .95, 1.5); onda[1 - L.la] = .9; }
    } else if (c.golpe) { c.livre = {...L.fica, t: max(.12, 3.05 - t)}; if (t < 3.3) p.livre = {x: p.x + d * .5, z: p.z, t: .5}; }
  }

  function fimLance() { // a câmera fica no herói; depois a TV corta e a bola volta ao meio
    const g = L.g;
    if (L.tipo === 'imp') { b.dono = null; b.voo = null; pausa = TEMPO.bandeira / 1000; saida = {t: pausa - .2, falta: L.ref, x: L.d * L.px, z: L.pz}; band = auxs.find(a => a.d === L.d); band.ergue = 1; corte = true; api.corte = true; }
    else if (L.var && L.quadros.length) { comemora(); comecaReplay(); }
    else if (L.tipo === 'gol') { pausa = TEMPO.festa / 1000 - .05; saida = {t: pausa - .75, posse: 1 - L.la}; comemora(); }
    else { pausa = TEMPO.folga / 1000; saida = {t: .35, goleiro: g}; }
    L = null;
  }

  // ---------- pênaltis
  // Batedor e goleiro usam movimentos com o deslocamento gravado junto (clipe.r): o pé que apoia fica parado no chão e a bola sai do pé.
  let pen = null; const MARCA = HL - HL * .29 * .7;
  // ---------- de perto: nos pênaltis só dois jogadores importam, então eles, o gramado, a luz e as placas são outros
  let lupa = null;
  function abrePerto() {
    if (lupa) return; lupa = {M: null, alvos: marcas(cena, {HL, GW, GH})}; lixo.push(...lupa.alvos.lixo);
    ceu.intensity = .7; sol.intensity = 2.75; contra.intensity = 1.5; matGrama.color.setRGB(1.22, .72, .74); R.reflexo ||= reflexo(R);
    sol.position.set(HL - 9 - 18, 34, 22); sol.target.position.set(HL - 9, 0, 0); sol.target.updateMatrixWorld(); if (sol.castShadow) { const s = sol.shadow.camera; s.left = -17; s.right = 17; s.top = 15; s.bottom = -15; s.near = 8; s.far = 80; s.updateProjectionMatrix(); sol.shadow.bias = -.0004; sol.shadow.normalBias = .018; sol.shadow.radius = 2.2; }
    // a área em definição alta
    const area = [HL - 21, HL + 6.4, -17.5, 17.5], K = TOQUE ? 40 : 66, tex = guarda(tela2d((area[1] - area[0]) * K, (area[3] - area[2]) * K, (x, w, h) => {
      const X = v => (v - area[0]) * K, Y = v => (v - area[2]) * K, f = HL / 6; x.fillStyle = '#3f6733'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#4a7138' : '#3b6230'; x.fillRect(X(i * f), 0, f * K + 1, h); }
      for (let i = 0; i < 70; i++) { const r = sorte(50, 190), a = sorte(r, w - r), c = sorte(r, h - r), g = x.createRadialGradient(a, c, 0, a, c, r); g.addColorStop(0, random() < .5 ? '#d8e08a12' : '#00000018'); g.addColorStop(1, '#00000000'); x.fillStyle = g; x.fillRect(a - r, c - r, r * 2, r * 2); }
      for (const [cx, cz, r] of [[MARCA, 0, 1.5], [HL - .7, 0, 2.3], [HL - .7, -1.8, 1.6], [HL - .7, 1.8, 1.6]]) for (let i = 0; i < 26; i++) { const a = random() * 7, d = random() * r, q = sorte(.1, .5) * K, u = X(cx + cos(a) * d * .55), v = Y(cz + sin(a) * d), g = x.createRadialGradient(u, v, 0, u, v, q); g.addColorStop(0, '#7a6a3a30'); g.addColorStop(1, '#7a6a3a00'); x.fillStyle = g; x.fillRect(u - q, v - q, q * 2, q * 2); } // gasto onde se pisa mais
      x.strokeStyle = '#ffffffe6'; x.lineWidth = .17 * K; const q = (a, l) => x.strokeRect(X(a), Y(-l), (HL - a) * K, l * 2 * K); q(HL - HL * .29, HW * .6); q(HL - HL * .11, HW * .32); x.beginPath(); x.moveTo(X(HL), 0); x.lineTo(X(HL), h); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X(MARCA), Y(0), .2 * K, 0, 7); x.fill();
    })); tex.anisotropy = 8;
    const m = mat({map: tex, roughness: .95, transparent: true}); m.onBeforeCompile = s => { s.uniforms.uFio = {value: textura('grama', {cor: false, rep: true})}; s.fragmentShader = 'uniform sampler2D uFio;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat fg=texture2D(uFio,vMapUv*vec2(9.,11.5)).r*.6+texture2D(uFio,vMapUv.yx*vec2(3.1,2.2)).r*.4; diffuseColor.rgb*=.5+fg*.95; vec2 bo=min(vMapUv,1.-vMapUv); diffuseColor.a=smoothstep(0.,.2,vMapUv.x)*smoothstep(0.,.1,bo.y);'); }; m.customProgramCacheKey = () => 'gramaP';
    lixo.push(...gramado(cena, {tex, area, material: m, fios: [HL - 18.5, HL + 2.4, -10, 10], linha: (x, z) => abs(x - HL) < .13 || abs(x - HL * .71) < .13 || (x > HL * .89 - .1 && (abs(abs(z) - HW * .32) < .13 || (abs(x - HL * .89) < .13 && abs(z) < HW * .32)))}));
    // uma placa só atrás do gol, de ponta a ponta
    placasGol.slice(0, 2).forEach(o => (o.visible = false)); const pl = guarda(tela2d(4096, 128, (x, w) => { const l = [['LEILÃO DO BRASILEIRÃO', '#b80f2b', '#ffffff'], ['RADAR DO BRASILEIRÃO', '#e4e6ea', '#15161b'], ['LEILÃO DO BRASILEIRÃO', '#b80f2b', '#ffffff'], ['RADAR DO BRASILEIRÃO', '#e4e6ea', '#15161b'], ['LEILÃO DO BRASILEIRÃO', '#b80f2b', '#ffffff']], a = w / 5; l.forEach(([t, f, c], i) => { x.fillStyle = f; x.fillRect(a * i, 0, a + 1, 128); x.fillStyle = c; x.font = '900 96px "Sofia Sans Extra Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a * (i + .5), 70, a - 60); }); })); pl.anisotropy = 8;
    const o = new THREE.Mesh(guarda(new THREE.PlaneGeometry(56, 1.75)), guarda(new THREE.MeshBasicMaterial({map: pl, color: '#9c9c9c', side: THREE.DoubleSide}))); o.position.set(HL + 6.6, .875, 0); o.rotation.y = -PI / 2; cena.add(o); lupa.placa = o;
    desfoca.value = 1; povos.forEach(p => { p.material.alphaToCoverage = true; p.material.needsUpdate = true; }); carimba(bola.material); bola.geometry = guarda(new THREE.SphereGeometry(RB, 48, 32));
    carregaPerto().then(M => (lupa.M = M)).catch(e => console.warn('perto', e));
  }
  function trocaPerto() { // o modelo de perto entra quando tudo dele chegou; enquanto isso fica o de longe
    if (!lupa || !pen) return;
    if (lupa.pen !== pen) { // só quem bate, quem defende e a bola ficam na frente das marcas dos cantos
      lupa.pen = pen; for (const q of todos) { const eu = q === pen.p || q === pen.g; q.malhas.forEach(o => { carimba(o.material); o.material.stencilWrite = eu; }); if (!eu && q.perto?.on) { q.perto.on = false; q.perto.malhas.forEach(o => (o.visible = false)); q.malhas.forEach(o => (o.visible = true)); } }
    }
    if (!lupa.M) return;
    for (const p of [pen.p, pen.g]) {
      if (!p.perto) { const c = TEC(p.k); p.perto = jogadorPerto(lupa.M, p, {clube: p.k.clube, kit: p.k, bota: ['#23252d', '#ffffff', '#ff6a32', '#d8ff3e', '#4fc3ff'][p.j.i % 5], num: p.num, nome: p.j.n.split(' ').at(-1), numCor: c ? '#15161b' : '#f6f6f6', numBorda: c ? '#f6f6f6' : '#15161b', goleiro: p.s === 'G', env: R.reflexo.texture}); mats.push(...p.perto.mats); p.perto.malhas.forEach(o => cena.add(o)); }
      if (p.perto.ok && !p.perto.vez) { // manda para a placa de vídeo aos poucos, sem travar a tela
        p.perto.vez = 1; const q = p.perto, ts = q.mats.flatMap(m => [m.map, m.normalMap]).filter(Boolean);
        (async () => { for (const t of ts) { R.initTexture(t); await new Promise(r => setTimeout(r, 40)); } await Promise.all(q.malhas.map(o => R.compileAsync(o, cam, cena))); q.vez = 2; })().catch(() => (q.vez = 2));
      }
      if (p.perto.vez === 2 && !p.perto.on) { p.perto.on = true; p.perto.malhas.forEach(o => (o.visible = true)); p.malhas.forEach(o => (o.visible = false)); }
    }
  }
  const passo_ = (c, t) => { if (!c.r) return [0, 0]; const f = c.ciclo ? ((t * c.fps) % c.n + c.n) % c.n : lim(t * c.fps, 0, c.n - 1), i = floor(f), k = c.ciclo ? (i + 1) % c.n : min(i + 1, c.n - 1), u = f - i; return [mix(c.r[i][0], c.r[k][0], u), mix(c.r[i][1], c.r[k][1], u)]; };
  /** Põe p no movimento c, com a origem do movimento em (x, z). A pose e o lugar de antes se misturam em `funde` segundos. */
  function encena(p, c, x, z, rot, {t = 0, v = 1, funde = .2} = {}) { const de = novaPose(); de.q.set(p.pose.q); de.h = p.pose.h; p.cena = {c, x, z, rot, t, v, de, x0: p.x, z0: p.z, r0: p.rot, funde, k: funde ? 0 : 1}; p.golpe = p.livre = p.pulo = null; p.mergulho = p.y = p.festa = 0; p.vx = p.vz = 0; }
  const noCampo = (p, e, t) => { const [a, f] = passo_(e.c, t), s = sin(e.rot), c = cos(e.rot); return [e.x + (a * c + f * s) * p.larg, e.z + (f * c - a * s) * p.larg]; };
  function posaCena(p, dt) {
    const e = p.cena; e.t += dt * e.v; amostra(e.c, e.t, p.pose); let [x, z] = noCampo(p, e, e.t), r = e.rot;
    if (e.k < 1) { e.k = min(1, e.k + dt / e.funde); const u = suave(e.k), dr = atan2(sin(e.rot - e.r0), cos(e.rot - e.r0)); mistura(p.pose, e.de, 1 - u); x = mix(e.x0, x, u); z = mix(e.z0, z, u); r = e.r0 + dr * u; }
    p.x = x; p.z = z; p.rot = r; p.vis = 0;
  }
  /** Onde ficam os ossos `l` de p no instante t do movimento c, com a origem em (0, 0). */
  function ossosEm(p, c, t, rot, l) { amostra(c, t, PR); const [x, z] = noCampo(p, {c, x: 0, z: 0, rot}, t); p.raiz.compose(PV.set(x, 0, z), QT.setFromEuler(EU.set(0, rot, 0)), EV.set(p.larg, p.alt, p.larg)); veste(p.esq, PR, p.raiz); return l.map(o => { const m = p.esq.bones[o].matrixWorld.elements; return {x: m[12], y: m[13], z: m[14]}; }); }
  const meioDe = l => ({x: (l[0].x + l[1].x) / 2, y: (l[0].y + l[1].y) / 2, z: (l[0].z + l[1].z) / 2}), VOO = {perfeito: .46, bom: .54, fraco: .78, forte: .42};
  const maos = p => meioDe([9, 13].map(o => { const m = p.esq.bones[o].matrixWorld.elements; return {x: m[12], y: m[13], z: m[14]}; }));
  function preparaPenalti(P) {
    const l = lado(P.bate), p = acha(P.j), g = gol(1 - l), C = P.j.i % 2 ? CL.cobra2 : CL.cobra; pen = {P, C, chave: P.ca.length + '-' + P.cb.length + '-' + P.bate, p, g, t: 0, r: 0, passo: 0}; modo = 'penalti'; L = null; saida = null; rastro.visible = false; b.voo = null; b.dono = null; festeiro = null; bojo.w = 0; abrePerto();
    // os outros esperam abraçados na linha do meio; o goleiro de quem bate fica fora da área
    let n = [0, 0]; for (const q of todos) { q.dir = q.l === l ? 1 : -1; q.festa = q.mergulho = q.y = q.vx = q.vz = 0; q.pulo = q.livre = q.golpe = q.cena = null; q.frente = PI / 2; q.ergue = 0; if (q !== p && q !== g) { if (q.s === 'G') { q.x = HL - 11; q.z = HW * .6 + 2; } else { q.x = -.6; q.z = (q.l === l ? -1 : 1) * (3.4 + n[q.l]++ * 1.28); } } q.rot = PI / 2; }
    b.x = MARCA; b.z = 0; b.y = RB; g.x = HL - .45; g.z = 0; g.rot = -PI / 2; g.pose.h = .8;
    // de onde ele tem de sair para o peito do pé chegar certinho atrás da bola
    const [pe] = ossosEm(p, C, C.toque, PI / 2, [21]); pen.o = {x: MARCA - RB * .8 - pe.x, z: -pe.z}; const [x, z] = noCampo(p, {c: C, ...pen.o, rot: PI / 2}, 0); pen.ini = {x, z};
    p.x = x - 3.4; p.z = z - 1.1; p.rot = PI / 2; p.livre = {x, z, t: 1.35}; encena(g, CL.danca, g.x, 0, -PI / 2, {t: random() * CL.danca.dur, funde: 0}); corte = true;
  }
  /** Escolhe o pulo e o caminho da bola quando a cobrança já está decidida. */
  function ensaia(P) {
    const {g} = pen, c = P.canto - 1, q = P.q || 'bom', voo = VOO[q], pega = P.res === 'defendeu', s = pega ? c : P.pulo - 1; let alta = random() < .5, A, y;
    if (P.res === 'gol' && s === c) alta = q !== 'perfeito'; // bola no alto passa por cima de quem caiu; rasteira passa por baixo de quem voou
    if (q === 'fraco') alta = false; const clipe = CL[s ? (alta ? 'pula' : 'cai') + (s > 0 ? 'E' : 'D') : pega ? 'fica' : 'espalma'];
    if (pega) { const m = meioDe(ossosEm(g, clipe, clipe.toque, -PI / 2, [9, 13])); A = {x: HL - .45 + m.x - (c ? .25 : .5), y: max(RB, m.y), z: m.z + s * .3}; }
    else if (P.res === 'gol') { y = q === 'perfeito' ? (s === c || random() < .6 ? GH - .62 : .42) : s === c ? (alta ? .4 : c ? 1.9 : GH - .5) : sorte(.4, 1.7); A = {x: HL + .1, y, z: c * GW * (q === 'perfeito' ? .87 : s === c ? .88 : sorte(.6, .76)) + (c ? 0 : s ? sorte(-.7, .7) : .9)}; }
    else if (P.res === 'trave') A = c ? {x: HL - .2, y: sorte(.9, 2.3), z: c * GW} : {x: HL - .2, y: GH, z: sorte(-1.6, 1.6)};
    else A = c && random() < .5 ? {x: HL + 6.2, y: sorte(.5, 1.3), z: c * (GW + 2.6)} : {x: HL + 9, y: GH + 4.2, z: c * GW * .9 + .6};
    Object.assign(pen, {c, q, s, voo, pega, A, clipe, chega: pen.C.toque + voo * (P.res === 'fora' ? 1.5 : 1)}); pen.pula = pen.C.toque + voo - clipe.toque;
  }
  const CENA_FIM = 1.05; // segundos entre a bola chegar e a câmera ir para o rosto de quem decidiu
  function andaPenalti(dt, P) {
    const ch = P.ca.length + '-' + P.cb.length + '-' + P.bate; if (!pen || (!P.res && pen.chave !== ch) || pen.p.j.i !== P.j.i) preparaPenalti(P);
    const {p, g} = pen; pen.t += dt; if (!P.res) { if (pen.t > 1.4 && !p.cena) encena(p, CL.mira, pen.ini.x, pen.ini.z, PI / 2, {funde: .6}); return; } const C = pen.C;
    if (!pen.clipe) { ensaia(P); encena(p, C, pen.o.x, pen.o.z, PI / 2, {funde: .28}); }
    pen.r += dt; const r = pen.r;
    if (pen.passo === 0 && r >= pen.pula) { pen.passo = 1; encena(g, pen.clipe, g.x, 0, -PI / 2, {t: r - pen.pula, funde: .12}); }
    if (!pen.foi && r >= C.toque) {
      pen.foi = true; aoBater?.(pen.q === 'fraco' ? .6 : 1); rastro.visible = pen.q !== 'fraco'; const A = pen.A, reta = pen.chega - C.toque;
      lanca(A.x, A.y, A.z, reta, A.y > 1.2 ? .25 : pen.q === 'fraco' ? 0 : .12, () => chegou(P)); b.voo.t = r - C.toque;
    }
    if (pen.segura) { const m = maos(g); Object.assign(b, {x: m.x - .2, y: m.y, z: m.z}); }
    if (!pen.close && r > pen.chega + CENA_FIM) fecha(P);
  }
  function chegou(P) {
    const {A, c, g, p} = pen; rastro.visible = false;
    if (P.res === 'gol') { onda[p.l] = 1.5; bojo.set(1.6, A.y, A.z * 1.02, pen.q === 'fraco' ? .5 : 1.25); lanca(HL + 1.75, max(RB, A.y * .82), A.z * 1.02, .09, 0, () => lanca(HL + 1.15, RB, A.z * .94, .2 + A.y * .16, .1, () => lanca(HL + .9, RB, A.z * .86, .5, .12))); }
    else if (pen.pega) { onda[g.l] = 1.4; aoBater?.(.35); if (!c) pen.segura = true; else lanca(HL - sorte(1.5, 3), RB, c * (GW + sorte(3, 5)), .55, A.y > 1 ? 1.1 : .5, () => lanca(HL - 4, RB, c * (GW + 8), .9, .35)); }
    else if (P.res === 'trave') { onda[g.l] = 1.2; aoTrave?.(); tremor = 1; lanca(HL - sorte(5, 7), RB, c ? c * (GW - sorte(3, 6)) : sorte(-4, 4), .6, c ? .7 : 1.3, () => lanca(HL - 11, RB, b.z * 1.6, .9, .5)); }
    else { onda[g.l] = 1.2; if (A.y > GH + 1) lanca(HL + 19, A.y + 1.2, A.z * 1.25, .4, .4, () => { b.y = -9; }); else lanca(HL + 3.6, RB, A.z * 1.12, .55, .35, () => lanca(HL + 2.4, RB, A.z * 1.16, .8, .15)); } // some na torcida ou bate na placa e volta
  }
  let tremor = 0, aoTrave = null;
  /** Fecha no rosto de quem decidiu: o batedor comemorando ou de mãos na cabeça, ou o goleiro que pegou. */
  function fecha(P) {
    const {p, g, c} = pen; corte = true; api.corte = true; pen.segura = false;
    if (P.res === 'gol') { encena(p, CL['comemora' + (1 + (p.j.i + P.ca.length) % 3)], HL - 11, -1, PI / 2, {t: .1, funde: 0}); pen.close = p; }
    else if (pen.pega) { encena(g, CL['comemora' + (2 + (g.j.i + P.ca.length) % 2)], HL - 2.6, c * 1.5, -PI / 2, {t: .1, funde: 0}); pen.close = g; g.frente = -PI / 2; p.cena = null; p.x = HL - 24; b.x = HL - 4; b.z = (c || 1) * 9; b.y = RB; b.voo = null; }
    else { encena(p, CL.lamenta, HL - 9.4, -.4, PI / 2, {t: .28, funde: 0}); pen.close = p; }
    for (const q of todos) if (q !== p && q !== g && q.s !== 'G' && q.l === (P.res === 'gol' ? p.l : g.l)) q.festa = 1;
  }

  // ---------- movimento e corpo
  const v3 = new THREE.Vector3(), COR = new THREE.Color();
  function move(p, dt, alvo) {
    let vx, vz; if (p.livre) { const f = max(p.livre.t, .06); vx = (p.livre.x - p.x) / f; vz = (p.livre.z - p.z) / f; const m = hypot(vx, vz), M = 30; if (m > M) { vx *= M / m; vz *= M / m; } p.livre.t -= dt; if (p.livre.t <= 0) p.livre = null; }
    else { vx = (alvo[0] - p.x) * 1.5; vz = (alvo[1] - p.z) * 1.5; const m = hypot(vx, vz), M = alvo[2] || 8.5; if (m > M) { vx *= M / m; vz *= M / m; } }
    const a = 1 - Math.exp(-dt * (p.livre ? 14 : 5)); p.vx = mix(p.vx, vx, a); p.vz = mix(p.vz, vz, a); p.x += p.vx * dt; p.z += p.vz * dt;
  }
  const X1 = novaPose(), X2 = novaPose(), EU = new THREE.Euler(), QT = new THREE.Quaternion(), PV = new THREE.Vector3(), EV = new THREE.Vector3(), {clipe: CL} = MOD;
  // Braço direito para o alto (bandeirinha e zagueiro pedindo impedimento): braço aberto para fora, palma para a frente e o pulso
  // dobrado para o lado do dedo mínimo, que é o que deixa o cabo da bandeira em pé.
  const v_ = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), eixos = (f, p) => { const P = p.clone().addScaledVector(f, -p.dot(f)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, P, f.clone().cross(P))); };
  const MAO = MOD.mao || {centro: [-.033, -.072, .018], cabo: [-.04, -.257, .966], dedos: [-.596, -.733, .329], palma: [.735, -.663, -.146]}, PALMA = v_(...MAO.palma), FRENTE = v_(0, 0, 1), QA = new THREE.Quaternion(), PB = novaPose();
  const ALTO = [11, 12].map(o => { const a = MOD.pos[o], f = MOD.pos[o + 1]; return v_(f[0] - a[0], f[1] - a[1], f[2] - a[2]); }), giro = (de, para, meia) => { const q = eixos(para, FRENTE).multiply(eixos(de, PALMA).invert()); return meia ? new THREE.Quaternion().setFromUnitVectors(de, para).slerp(q, meia) : q; };
  const CLAV = new THREE.Quaternion(0, 0, -.13, .9915), BR = giro(ALTO[0], v_(-.34, .94, .04), .5), AB = giro(ALTO[1], v_(-.36, .93, .1)), MA = giro(v_(...MAO.dedos), v_(-.8, .6, .1));
  const LOCAIS = [CLAV, CLAV.clone().invert().multiply(BR), BR.clone().invert().multiply(AB), AB.clone().invert().multiply(MA)];
  function ergueBraco(p, dt) {
    p.braco = mix(p.braco ?? 0, p.ergue ? 1 : 0, 1 - Math.exp(-dt * 9)); if (p.braco < .01) return;
    LOCAIS.forEach((q, i) => PB.q.set([q.x, q.y, q.z, q.w], (10 + i) * 4)); mistura(p.pose, PB, p.braco, [10, 11, 12, 13]);
  }
  const ANDAR = [[1, CL.anda, .03, 1.2], [3, CL.trote, .52, 2.35], [5.9, CL.corre, .11, 3.5]]; // velocidade natural (m/s), fase do pé direito e metros por passada
  function corpo(p, dt, i) {
    if (p.cena) { posaCena(p, dt); p.raiz.compose(PV.set(p.x, 0, p.z), QT.setFromEuler(EU.set(0, p.rot, 0)), EV.set(p.larg, p.alt, p.larg)); veste(p.esq, p.pose, p.raiz); if (sombras) sombras.setMatrixAt(i, M.makeScale(1, 1, 1).setPosition(p.x, .03, p.z)); return; }
    const vel = hypot(p.vx, p.vz) / ESC, g = p.golpe, gol_ = p.s === 'G', olha = g ? p.gira : vel > .8 && !(gol_ && vel < 2.6) ? atan2(p.vx, p.vz) : p.frente ?? (p.festa ? 0 : atan2(b.x - p.x, b.z - p.z));
    let dr = olha - p.rot; dr = atan2(sin(dr), cos(dr)); p.rot += dr * min(1, dt * (g ? 14 : 8)); p.solto += dt; p.vis = mix(p.vis ?? vel, vel, min(1, dt * 9)); const v = p.vis;
    // parado, andando, trotando e correndo, misturados pela velocidade
    amostra(gol_ ? CL.guarda : p.num % 2 ? CL.parado : CL.parado2, p.solto, p.pose);
    if (v > .15) {
      const a = v < 3 ? 0 : 1, u = lim((v - ANDAR[a][0]) / (ANDAR[a + 1][0] - ANDAR[a][0]), 0, 1), A = ANDAR[a], B = ANDAR[a + 1]; p.fase = (p.fase + dt * min(v / mix(A[3], B[3], u), 2.35)) % 1;
      amostra(A[1], (p.fase + A[2]) * A[1].dur, X1); if (u > 0) { amostra(B[1], (p.fase + B[2]) * B[1].dur, X2); mistura(X1, X2, u); } mistura(p.pose, X1, suave(lim((v - .15) / .8, 0, 1)));
    }
    if (p.festa) { const c = [CL.festa1, CL.festa2, CL.festa3][p.num % 3]; amostra(c, p.festa === 1 ? (p.festaT = (p.festaT ?? 0) + dt) % c.dur : 0, X1); p.festaP = min(1, (p.festaP ?? 0) + dt * 4); if (v > 1.6) mistura(p.pose, X1, p.festaP * .85, BRACOS); else mistura(p.pose, X1, p.festaP); } else p.festaP = p.festaT = 0;
    if (g) { g.t += dt; amostra(g.c, g.t, X1); mistura(p.pose, X1, suave(lim(min((g.t - max(0, g.i ??= g.t - dt)) / .13, (g.c.dur - g.t) / .26), 0, 1))); if (g.t >= g.c.dur) p.golpe = null; }
    if (p.pulo || p.mergulho) { // goleiro voa para o canto
      const dz = p.lado, c = dz ? (dz * p.dir < 0 ? CL.voaE : CL.voaD) : CL.alto; let t;
      if (p.pulo) { const u = lim(p.pulo.t / p.pulo.dur, 0, 1), k = suave(u); p.pulo.t += dt; t = p.mt = p.pulo.t / p.pulo.dur * (dz ? .45 : .36); p.z = mix(p.mz, p.pulo.z - dz * 1.75, k); p.y = sin(u * PI / 2) * lim((p.pulo.y - 1.25) * .75, -.3, .6); p.vx = p.vz = 0; p.jz ??= 0; if (p.pulo.t > p.pulo.dur + .1) { p.mergulho = 1.15; p.pulo = null; if (p.festaDepois) { p.festaDepois = 0; p.festaEm = .7; } } }
      else { t = p.mt += dt * (dz ? 1.05 : .6); p.y *= Math.exp(-dt * 9); p.mergulho = max(0, p.mergulho - dt); p.vx = p.vz = 0; if (!p.mergulho) { p.y = 0; if (p.festaEm) { p.festa = 1; p.festaEm = 0; } } }
      p.rot = p.dir * PI / 2; amostra(c, t, X1); mistura(p.pose, X1, suave(lim(t / .08, 0, 1)));
    }
    if (p.ergue || p.braco > .01) ergueBraco(p, dt);
    p.raiz.compose(PV.set(p.x, p.y, p.z), QT.setFromEuler(EU.set(0, p.rot, 0)), EV.set(p.larg, p.alt, p.larg)); veste(p.esq, p.pose, p.raiz);
    if (sombras) sombras.setMatrixAt(i, M.makeScale(1, 1, 1).setPosition(p.x, .03, p.z));
  }

  const BL = new THREE.Matrix4(), BD = new THREE.Vector3(0, 1, 0);
  BL.compose(v3.set(...MAO.centro), QA.setFromUnitVectors(BD, v_(...MAO.cabo)), new THREE.Vector3(1, 1, 1));
  function andaAux(dt) {
    auxs.forEach((a, i) => {
      const x = lim(a.d * LI[a.d * sen > 0 ? 0 : 1], ...(a.d > 0 ? [0, HL - 2] : [-HL + 2, 0])); if (!a.ergue) { const v = lim((x - a.x) * 2.2, -11, 11); a.vx = abs(v) < .5 ? 0 : mix(a.vx, v, 1 - Math.exp(-dt * 6)); } else a.vx *= Math.exp(-dt * 10);
      a.vz = 0; a.x += a.vx * dt; a.festa = 0; corpo(a, dt, N + 1 + i); a.band.matrix.multiplyMatrices(a.esq.bones[13].matrixWorld, BL);
      const P = a.tec.geometry.attributes.position; for (let k = 0; k < P.count; k++) { const u = P.getX(k) / .42; P.setZ(k, sin(u * 5 - T0 * 9 + i) * .05 * u); } P.needsUpdate = true;
    });
  }

  function bolaAnda(dt) {
    const ax = b.x, ay = b.y, az = b.z;
    if (b.voo) { const v = b.voo; v.t += dt; const u = min(1, v.t / v.dur); b.x = mix(v.x0, v.x, u); b.z = mix(v.z0, v.z, u); b.y = mix(v.y0, v.y, u) + sin(u * PI) * v.alt; if (u >= 1) { b.voo = null; b.y = max(RB, v.y); v.fim?.(); } }
    else if (b.dono) { const p = b.dono, mao = p.s === 'G' && p.mergulho > 0, r = p.rot, f = mao ? 1 : (p.golpe ? .62 : .8) + abs(sin(p.fase * PI * 2)) * .35 * lim(hypot(p.vx, p.vz) / 8, 0, 1), k = 1 - Math.exp(-dt * 22); b.x = mix(b.x, p.x + sin(r) * f, k); b.z = mix(b.z, p.z + cos(r) * f, k); b.y = mix(b.y, mao ? .5 : RB, k); }
    bola.position.set(b.x, b.y, b.z); const dx = b.x - ax, dz = b.z - az, dd = hypot(dx, dz);
    if (dd > .001) { v3.set(dz / dd, 0, -dx / dd); bola.rotateOnWorldAxis(v3, dd / RB); }
    if (rastro.visible) { rastro.position.copy(bola.position); v3.set(ax - b.x, ay - b.y, az - b.z).normalize(); rastro.lookAt(b.x - v3.x, b.y - v3.y, b.z - v3.z); rastro.scale.set(1, 1, 4.5); }
  }

  function camera(dt, fase) {
    const w = cam.aspect, largo = lim(1.9 / w, 1, 1.7); let P, A, s = 2.2;
    let F = 32;
    if (modo === 'penalti') {
      const u = pen.foi ? suave(lim((pen.r - pen.C.toque) / .7, 0, 1)) : 0, corre = pen.clipe ? suave(lim(pen.r / pen.C.toque, 0, 1)) : 0, alto = largo > 1.15;
      if (pen.close) { const p = pen.close, d = p === pen.g ? -1 : 1; pen.tc = (pen.tc ?? 0) + dt; const perde = p.cena?.c === CL.lamenta; P = [p.x + d * 6.6, 2.35, p.z + 1.9]; A = [p.x, perde ? 1.95 : 1.98, p.z]; F = (perde ? (alto ? 36 : 29) : alto ? 42 : 35) - pen.tc * 1.2; s = 5; }
      else if (deGoleiro) { P = [HL + mix(20, 19, corre), 3.35, -2.6]; A = [HL, mix(alto ? 3 : 1.9, 1.7, u), mix(-.1, pen.foi ? lim(pen.A.z, -GW, GW) * .22 : 0, u)]; F = (alto ? 25.5 : 18.5) - u * 2; s = 6; } // de longe, com lente fechada, o batedor aparece grande atrás do goleiro; o que fica entre a câmera e o gol é cortado
      else { P = [HL - mix(27, 25, corre), 4.7, .55]; A = [HL, mix(-.35, .75, u), mix(0, pen.foi ? lim(pen.A.z, -GW, GW) * .22 : 0, u)]; F = (alto ? 21 : 18.5) - u * (alto ? 2.5 : 3); s = 6; }
    }
    else if (fase === 'pre') { const a = T0 * .1; P = [sin(a) * HL * .7, 13, HW + 22]; A = [sin(a) * 6, 2, -4]; }
    else if (naTelaVar()) { // lateral, bem na linha; abre no lance e fecha na hora do passe
      const [A0, A1] = rep.pts, X = (A0.x + A1.x) / 2, zc = (A0.z + A1.z) / 2, u = suave(lim(rep.k * 1.15 - .15, 0, 1)); P = [mix(X - rep.d * 7, X, u), mix(8.5, 3.9, u), zc + mix(24, 15.5, u) * largo ** .5]; A = [mix(X - rep.d * 4, X - rep.d * .3, u), 1.25, zc - .4]; s = 9; }
    else if (band) { const n = band.d > 0 ? 1 : -1; P = n > 0 ? [band.x + 2.2, 3.1, band.z + 8.6] : [band.x + 3, 3.9, band.z + 8.2]; A = [band.x, 2.75, band.z]; s = 3; }
    else if (festeiro) { const p = festeiro; P = [p.x - p.dir * 7.5, 3.4, p.z + 10.5]; A = [p.x, 2.2, p.z]; s = 4.6; }
    else if (L?.alto && L.t > 1.95) { const c = L.chute; P = [c.x - L.d * 8.5, 3.3, c.z + 9.5 * largo ** .5]; A = [c.x + L.d * 1.8, 2.5, c.z * .8]; s = 5.5; }
    else if (L && L.t > .8) { const u = suave(lim((L.t - .8) / 1.6, 0, 1)), c = L.chute.x; P = [mix(b.x * .92, c - L.d * 10, u), mix(23, 11.5, u) * largo ** .4, mix(HW + 25, 27, u) * largo ** .5]; A = [mix(b.x, L.d * (HL - 5), u), mix(0, 1.2, u), mix(b.z * .3, b.z * .35, u)]; s = 3.4; }
    else { P = [b.x * .8, 25 * largo ** .3, HW + 27 * largo ** .3]; A = [b.x * .92, 0, b.z * .22 - 2]; }
    const k = corte ? 1 : 1 - Math.exp(-dt * s); corte = false; camPos.lerp(v3.set(...P), k); camAlvo.lerp(v3.set(...A), k); { const v = modo === 'penalti' && deGoleiro && !pen.close; cam.near = v ? camPos.x - HL - 6.4 : .5; outroLado.visible = v; if (lupa?.placa) lupa.placa.visible = !v; } cam.position.copy(camPos); cam.lookAt(camAlvo); cam.fov = mix(cam.fov, naTelaVar() ? 27 : band ? 34 : festeiro ? 30 : modo === 'penalti' ? F : 32, k); cam.updateProjectionMatrix();
  }

  function tamanho() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h || (w === R.lw && h === R.lh && R.dono === cena && R.lp === R.pr)) return; R.lw = w; R.lh = h; R.lp = R.pr; R.dono = cena; R.setPixelRatio(R.pr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  let calmoL = null, perdeu = 0, lentos = 0, quadros = 0, antes = 0;
  formacao(0);
  const api = {
    kits, cena, todos, b, auxs, linha, get rep() { return rep; }, set aoBater(f) { aoBater = f; }, set aoTrave(f) { aoTrave = f; }, get lance() { return L; },
    /** Um quadro. dt em segundos já com a velocidade; g = jogo do motor; fase = fase do motor. */
    quadro(dt, {g, fase, posturas = [], pen: P, pego, rel, so}) {
      deGoleiro = !!pego; if (redes[1].material.opacity !== (pego && modo === 'penalti' && !pen?.close ? .2 : .62)) redes[1].material.opacity = pego && modo === 'penalti' && !pen?.close ? .2 : .62;
      tamanho(); dt = min(dt, .12); if (rel != null && pen?.clipe && P?.res && abs(rel - pen.r) > .05) dt = lim(rel - pen.r, dt * .3, max(dt * 2.5, .1)); /* a cobrança anda junto com o relógio do jogo */ if (L?.jog === 'bici' && L.t > 2.35 && L.t < 2.98) dt *= .4; // câmera lenta na bicicleta
      T0 += dt; tempo.value = T0;
      const agora = performance.now(); if (antes && ++quadros > 40) { if (agora - antes > 30 && agora - antes < 400) lentos++; if (quadros > 160) { if (lentos > 70 && R.pr > .9) { R.pr = max(.9, R.pr * .75); if (R.pr < 1.2) sol.castShadow = false; } quadros = lentos = 0; } } antes = agora;
      if (fase === 'penalti' || P?.res) { andaPenalti(dt, P); trocaPerto(); }
      else if (g) {
        modo = 'jogo'; if ((g.tempo === 2 ? -1 : 1) !== sen) { L = rep = band = saida = falta = null; linhas.forEach(o => (o.g.visible = false)); rastro.visible = false; pausa = calmo = 0; auxs.concat(todos).forEach(p => { p.ergue = 0; p.pulo = null; }); viraLado(); formacao(lado(g.posse)); corte = true; this.corte = true; }
        calmo = max(0, calmo - dt); const posse = falta ? falta.l : calmo && calmoL != null ? calmoL : lado(g.posse); calmoL = calmo || falta ? posse : null;
        LI = [linha(0), linha(1)];
        if (g.lance && g.lance.n !== visto) { visto = g.lance.n; if (rep) { const r = rep; some(); if (!r.anula) saida = {posse: 1 - r.la}; } if (band) { band = null; corte = true; } auxs.concat(todos).forEach(p => (p.ergue = 0)); if (saida?.posse != null) formacao(saida.posse); saida = falta = null; pausa = calmo = 0; festeiro = null; todos.forEach(p => (p.festa = 0)); armaLance(g.lance); }
        if (L && (!g.lance || g.lance.n !== L.n) && L.t < L.D - .4) { L = null; rastro.visible = false; formacao(posse); corte = true; } // a aba ficou escondida: retoma do presente
        if (rep) { if (andaReplay(dt, g)) { corte = true; api.corte = true; } }
        else if (L) { andaLance(dt); if (L.t >= L.D) fimLance(); }
        else if (saida) { saida.t -= dt; if (saida.t <= 0) { if (saida.falta) { band = null; tiroLivre(saida.falta, saida.x, saida.z); } else if (saida.posse != null) { formacao(saida.posse); corte = true; this.corte = true; } else { const d = saida.goleiro; b.voo = null; b.dono = d; d.mergulho = d.y = 0; tPasse = .35; } saida = null; } }
        else if (falta) andaFalta(dt);
        else if (fase === 'jogo' && b.dono && !g.pausa) {
          tPasse -= dt; const p = b.dono, l = p.l, bx = g.bola * HL * .8 * sen; if (tPasse < .3 && tPasse > 0 && !p.golpe) golpeia(p, 'passe', tPasse, p.rot);
          if (tPasse <= 0) {
            if (l !== posse) { // perdeu a bola: o marcador toma dele, ou o passe para um companheiro é cortado no caminho
              const r = perto(posse, p.x, p.z, q => q.s !== 'G');
              if (dist(r, p.x, p.z) < 2.7) { b.dono = r; r.livre = null; tPasse = .55; aoBater?.(.3); perdeu = 0; }
              else if (++perdeu < 7) tPasse = .14;
              else { perdeu = 0; const c = time(l).filter(q => q !== p && q.s !== 'G').sort((q, o) => dist(q, p.x, p.z) - dist(o, p.x, p.z))[1], u = lim(((r.x - p.x) * (c.x - p.x) + (r.z - p.z) * (c.z - p.z)) / (dist(c, p.x, p.z) ** 2 || 1), .35, .9); passe(r, mix(mix(p.x, c.x, u), r.x, .45), mix(mix(p.z, c.z, u), r.z, .45)); }
            }
            else { const op = time(l).filter(q => q !== p && q.s !== 'G'), nota = q => { const d = dist(q, p.x, p.z); return -abs(q.x - bx) * (calmo ? .15 : .5) - abs(d - 13) * .5 + random() * (calmo ? 3 : 11) - (d < 4 ? 12 : 0) - max(0, (calmo ? 5 : 3) - folga(l, b.x, b.z, q.x, q.z)) * (calmo ? 9 : 5) - (q.dir * q.x > LI[l] - .15 ? 99 : 0); /* não toca para quem está impedido */ }; const r = op.sort((a, c) => nota(c) - nota(a))[0]; if (r && r.dir * r.x <= LI[l] - .1) { passe(r, r.x + r.vx * .35, r.z + r.vz * .35); tPasse = 1; } else tPasse = .3; }
          }
        }
      }
      const vendo = naTelaVar(), pressao = !L && !saida && !falta && !g?.pausa && b.dono && modo === 'jogo' ? perto(1 - b.dono.l, b.x, b.z, p => p.s !== 'G') : null, posseAgora = L ? L.la : g ? lado(g.posse) : 2;
      if (!TOQUE || N < 12) for (let i = 0; i < N; i++) for (let k = i + 1; k < N; k++) { const p = todos[i], q = todos[k], dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz) || .01; if (d < 1.5 && modo !== 'penalti') { const f = (1.5 - d) * .5 * min(1, dt * 8) / d; p.x -= dx * f; p.z -= dz * f; q.x += dx * f; q.z += dz * f; } }
      if (vendo) pintaReplay(); else todos.forEach((p, i) => {
        if (p.preso) p.preso = false;
        else if (p.cena) { /* o movimento gravado já leva o corpo */ }
        else if (modo === 'penalti') { if (p.livre) move(p, dt); else { p.vx *= .8; p.vz *= .8; } }
        else if (p.pulo || p.mergulho) { /* no ar */ }
        else if (fase === 'pre') { p.vx *= .8; p.vz *= .8; }
        else if (g?.pausa && !L && !saida) move(p, dt, [(p.l ? 5 : -5) + (p.num % 4 - 1.5) * 1.5, -HW + 1 + (p.num % 3) * 1.5, 4.2]); // intervalo: vão para o vestiário
        else if (falta && p.l !== falta.l && p.s !== 'G' && dist(p, b.x, b.z) < 9) move(p, dt, [p.x + (p.x - b.x), p.z + (p.z - b.z), 3]);
        else if (falta && (p === falta.q || p === falta.r)) move(p, dt, [p.x, p.z]);
        else if (p === b.dono && !p.livre && g) move(p, dt, [lim(p.x + p.dir * 6, -HL + 5, HL - 7), p.z + sin(T0 + p.ruido) * 3, 5.2]);
        else if (p === pressao) move(p, dt, [b.x + (b.dono?.dir || 1) * (calmo ? 4.5 : g && lado(g.posse) === p.l ? .8 : 1.6), b.z, calmo ? 5 : 8]);
        else move(p, dt, posto(p, lim(b.x, -HL, HL), posseAgora, posturas[p.l]));
        corpo(p, dt, i);
      });
      andaAux(dt); if (!vendo) { bolaAnda(dt); if (sombras) sombras.setMatrixAt(N, M.makeScale(.34, 1, .34).setPosition(b.x, .035, b.z)); } if (sombras) sombras.instanceMatrix.needsUpdate = true;
      if (L?.var && L.passo === 0 && L.t > .9 && !(L.t - L.quadros.at(-1)?.t < .025)) fotografa();
      const heroi = vendo || band || g?.pausa && !L && !saida ? null : modo === 'penalti' ? null : L ? (L.passo ? L.p : L.q) : festeiro || falta?.q || b.dono || (b.voo && !saida && !pausa ? b.para : null); anel.visible = !!heroi && !festeiro; if (heroi) { anel.position.set(heroi.x, .045, heroi.z); COR.set(L && (L.jog && heroi === L.p || L.gar && heroi === L.q) ? '#ffd23f' : CLUBES[heroi.l ? fora.esc : casa.esc].cor); anel.material.color.copy(COR); }
      for (const s of [-1, 1]) { const u = redes[s].userData; if (u.t > 0) { u.t = max(0, u.t - dt * 1.6); redes[s].scale.x = 1 + sin(u.t * 14) * .16 * u.t; } }
      if (bojo.w) bojo.w = abs(bojo.w) < .02 ? 0 : bojo.w * Math.exp(-dt * 2.6);
      if (tremor) { tremor = max(0, tremor - dt * 1.8); traves[1].position.x = sin(tremor * 60) * .05 * tremor; }
      onda = onda.map(v => mix(v, .12, min(1, dt * .55))); fita.offset.x = T0 * .012; festa.value.set(CALMO ? .05 : onda[0], CALMO ? .05 : onda[1]);
      camera(dt, fase); if (this.livre) { cam.position.set(...this.livre[0]); cam.lookAt(...this.livre[1]); cam.fov = this.livre[2]; cam.updateProjectionMatrix(); } if (so) return null; R.render(cena, cam);
      let tag = null; if (heroi && modo !== 'penalti') { v3.set(heroi.x, ESC * 2.18 + heroi.y, heroi.z).project(cam); tag = {j: heroi.j, l: heroi.l, x: (v3.x + 1) / 2 * R.lw, y: (1 - v3.y) / 2 * R.lh}; }
      return {tag, lance: L && L.t > 1.2 ? {j: L.p.j, l: L.la, jog: L.jog} : null, replay: vendo, corte: this.corte && !(this.corte = false)};
    },
    /** Onde ficam os três cantos do gol na tela (para o toque do pênalti). */
    marca(lista) { lupa?.alvos.mostra(lista, deGoleiro); },
    alvos() { const P = (z, y) => { v3.set(HL, y, z).project(cam); return [(v3.x + 1) / 2 * R.lw, (1 - v3.y) / 2 * R.lh]; }; return [0, 1, 2].map(i => { const a = P(-GW + i * GW * 2 / 3, GH), c = P(-GW + (i + 1) * GW * 2 / 3, 0); return {x: min(a[0], c[0]), y: min(a[1], c[1]), w: abs(c[0] - a[0]), h: abs(c[1] - a[1])}; }); },
    apaga() { R.domElement.remove(); if (R.dono === cena) R.dono = null; mats.forEach(m => m.dispose()); esqs.forEach(e => e.dispose()); povos.forEach(p => p.dispose()); sombras?.dispose(); lixo.forEach(o => o.dispose?.()); sol.shadow?.map?.dispose(); }
  };
  return api;
}
