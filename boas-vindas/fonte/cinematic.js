// Cinematic de boas-vindas: "Pacote de reforço com o jogador" (abre o pacote, dá as pistas, o jogador entra em cena e vira a carta). Roda ao vivo no navegador (Three.js), sem vídeo.
// tocar({ nome, time, cor, sobre, escudos, som, reduzir }) devolve uma promessa que termina no fim ou no "Pular".
import * as THREE from 'three';
import { A, M, E, fontes, mats, text, tin, logo3D, slab, crest, haze, floor, dust, burst, beam, canvasTex, clamp, lerp, seg, kick, rng } from './lib.js';
import woff from '@fontsource/sofia-sans-extra-condensed/files/sofia-sans-extra-condensed-latin-900-normal.woff';
import logoSvg from '../../marca-brasileirao/radar-logo-horizontal.svg';
import simbolo from '../../marca-brasileirao/radar-simbolo-branco.svg';
import { trilha } from './som.js';
// Um vídeo por clube: a página entrega só o do time da pessoa (opção filme). O liso.mp4 vai com uniforme: false e é pintado com a cor da cena. Sem filme, a cena do jogador é pulada
const ANTES = .1; // o vídeo começa a tocar um tico antes da cena, já embalado
// quanto falta para a marca final, em metros, a cada quadro do vídeo (60 por segundo): o corpo avança exatamente o que o passo avança
const PASSO = [2.801,2.785,2.768,2.752,2.734,2.717,2.699,2.68,2.661,2.642,2.623,2.603,2.583,2.562,2.54,2.518,2.496,2.475,2.454,2.434,2.414,2.394,2.374,2.355,2.337,2.318,2.3,2.281,2.263,2.245,2.226,2.208,2.191,2.174,2.157,2.14,2.123,2.107,2.09,2.074,2.057,2.041,2.025,2.008,1.991,1.974,1.957,1.939,1.92,1.902,1.883,1.863,1.842,1.822,1.801,1.78,1.759,1.737,1.717,1.696,1.676,1.657,1.638,1.619,1.601,1.583,1.565,1.547,1.529,1.511,1.493,1.475,1.458,1.442,1.425,1.409,1.392,1.376,1.359,1.343,1.327,1.31,1.294,1.277,1.259,1.241,1.223,1.205,1.186,1.167,1.148,1.128,1.108,1.087,1.065,1.043,1.022,1.001,.981,.961,.942,.922,.903,.885,.866,.848,.83,.812,.794,.776,.758,.74,.722,.705,.688,.671,.654,.637,.62,.603,.586,.57,.553,.535,.518,.499,.481,.462,.443,.424,.404,.384,.363,.342,.32,.299,.278,.256,.236,.216,.196,.176,.155,.133,.111,.09,.071,.051,.027,.0];
const falta = s => { const i = clamp(s * 60, 0, PASSO.length - 1), a = Math.floor(i); return lerp(PASSO[a], PASSO[Math.min(a + 1, PASSO.length - 1)], i - a); };

const B = 60 / 126, RADAR = '#d4143a';
const PC = matchMedia('(pointer:fine)').matches;
let R, U = null; // R = renderizador; U = cenas prontas

/* ---------- luz ---------- */
function estudio(cor) {
  const s = new THREE.Scene(), box = (x, y, z, w, h, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 16, 12), new THREE.MeshBasicMaterial({ color: 0x07070a, side: 1 })));
  box(0, 16, 5, 18, 6, 0xffffff, 7); box(-16, 4, 7, 3, 16, 0xffffff, 6); box(17, 3, 3, 3, 18, cor, 9); box(0, -13, 9, 22, 3, cor, 3); box(8, 9, 14, 6, 6, 0xffffff, 3.2); box(-9, -2, -16, 12, 10, cor, 4);
  const p = new THREE.PMREMGenerator(R), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
const luzes = (sc, cor, key, rim) => { const a = new THREE.DirectionalLight(0xffffff, key), b = new THREE.DirectionalLight(cor, rim); a.position.set(-5, 8, 10); b.position.set(8, 3, -6); sc.add(a, b, new THREE.AmbientLight(0xffffff, .25)); };
// cor do fundo com o mesmo peso de luz para qualquer clube
const fundo = (cor, l) => { const c = new THREE.Color(cor), y = c.r * .2126 + c.g * .7152 + c.b * .0722, m = Math.max(c.r, c.g, c.b); return c.multiplyScalar(Math.min(l / y, .36 / m)); };
const cam3 = (c, p, t, roll = 0) => { c.position.set(...p); c.up.set(Math.sin(roll), Math.cos(roll), 0); c.lookAt(...t); };

function discoRadar(raio, cor) {
  const u = { a: { value: 0 }, g: { value: 1 }, b: { value: 0 }, c: { value: new THREE.Color(cor) } };
  const m = new THREE.Mesh(new THREE.CircleGeometry(raio, 96), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float a,g,b;uniform vec3 c;void main(){float r=length(p),R=${raio.toFixed(1)};float fw=fwidth(r)*1.1;
    float q=r/2.5;float l=smoothstep(fw*1.6,0.,abs(fract(q-.5)-.5)*2.5-.012);float ax=smoothstep(fw*1.6,0.,min(abs(p.x),abs(p.y))-.01)*.6;
    float th=atan(p.y,p.x);float d=mod(a-th,6.28318);float sw=exp(-d*1.5);float ed=smoothstep(.02,.0,d);float tk=step(.5,fract(th*28.648))*smoothstep(.12,.0,abs(r-R+.5)-.08);
    float pulse=exp(-pow((r-b*R)*.9,2.))*(1.-b);float f=1.-smoothstep(R*.75,R,r);
    gl_FragColor=vec4(c*((l+ax)*(.35+sw*1.6)+sw*.42+ed*2.2+tk*.5+pulse*1.1)*mix(f,1.,tk)*g,1.);}` }));
  m.rotation.x = -Math.PI / 2; m.position.y = .02; m.userData.u = u; return m;
}
const onda = cor => { const m = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(2.4), transparent: true, side: 2, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; return m; };
// nome com letra que a fonte não tem (cirílico, japonês...): vira uma placa plana com a fonte do aparelho
function nome3D(s, o) {
  if ([...s].every(c => A.font.x.charToGlyphIndex(c) > 0)) return text(s, o);
  const w = Math.min(o.maxW, [...s].length * o.size * .9), h = w / 4, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(2048, 512, (x, W, H) => { let t = 400; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; do x.font = `900 ${t -= 10}px RX,system-ui,sans-serif`; while (x.measureText(s).width > W * .96); x.fillText(s, W / 2, H / 2); }) }));
  m.userData.b = m.position.clone(); const g = new THREE.Group(); g.add(m); return g;
}
/* ---------- desenhos ---------- */
const listras = (x, w, h, op = .12) => { x.save(); x.globalAlpha = op; x.fillStyle = '#fff'; for (let i = -8; i < 14; i++) { const a = i * w * .19; x.beginPath(); x.moveTo(a, h); x.lineTo(a + w * .08, h); x.lineTo(a + w * .7, 0); x.lineTo(a + w * .62, 0); x.fill(); } x.restore(); };
const cabe = (x, s, max, px, peso = 900) => { do x.font = `${peso} ${px}px RX,system-ui,sans-serif`; while (x.measureText(s).width > max && (px -= 4) > 20); return px; };
function pintaBrasil(x, X, Y, w) {
  const h = w * .7, u = w / 20, cx = X + w / 2, cy = Y + h / 2; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = '#009739'; x.fillRect(X, Y, w, h);
  x.fillStyle = '#fedd00'; x.beginPath(); x.moveTo(X + 1.7 * u, cy); x.lineTo(cx, Y + 1.7 * u); x.lineTo(X + w - 1.7 * u, cy); x.lineTo(cx, Y + h - 1.7 * u); x.fill();
  x.beginPath(); x.arc(cx, cy, 3.5 * u, 0, 7); x.fillStyle = '#012169'; x.fill(); x.clip(); x.lineWidth = .5 * u; x.strokeStyle = '#fff'; x.beginPath(); x.arc(cx - 2 * u, cy + 7 * u, 8.25 * u, 0, 7); x.stroke();
  x.fillStyle = '#fff'; const r = rng(4); for (let i = 0; i < 22; i++) { const a = .15 + r() * 2.9, d = (.9 + r() * 2.1) * u; x.beginPath(); x.arc(cx + Math.cos(a) * d * 1.05, cy + .5 * u + Math.sin(a) * d * .85, (.07 + r() * .08) * u, 0, 7); x.fill(); } x.restore();
}
const texPacote = () => canvasTex(1024, 1536, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f02a55'); g.addColorStop(.5, '#d4143a'); g.addColorStop(1, '#6d0419'); x.fillStyle = g; x.fillRect(0, 0, w, h); listras(x, w, h);
  x.strokeStyle = '#ffffff38'; x.lineWidth = 5; for (const r of [170, 270, 370, 470]) { x.beginPath(); x.arc(w / 2, 700, r, 0, 7); x.stroke(); }
  x.fillStyle = '#0a0a0c'; x.beginPath(); x.arc(w / 2, 700, 225, 0, 7); x.fill(); x.drawImage(A.simbolo, w / 2 - 150, 700 - 150, 300, 300);
  const lw = 760, lh = lw * A.logoImg.height / A.logoImg.width; x.fillStyle = '#0a0a0c'; x.fillRect(0, 1120, w, 230); x.drawImage(A.logoImg, w / 2 - lw / 2, 1235 - lh / 2, lw, lh);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 84px RX'; x.fillText('PACOTE DE REFORÇO', w / 2, 1055);
});
const texVerso = () => canvasTex(900, 1260, (x, w, h) => {
  x.fillStyle = '#0c0c10'; x.fillRect(0, 0, w, h); listras(x, w, h, .035); x.strokeStyle = '#d4143a'; for (let i = 1; i < 6; i++) { x.globalAlpha = 1 - i * .14; x.lineWidth = 5; x.beginPath(); x.arc(w / 2, h / 2, 95 * i + 60, 0, 7); x.stroke(); } x.globalAlpha = 1;
  x.fillStyle = '#d4143a'; x.beginPath(); x.arc(w / 2, h / 2, 190, 0, 7); x.fill(); x.drawImage(A.simbolo, w / 2 - 130, h / 2 - 130, 260, 260); x.lineWidth = 22; x.strokeStyle = '#d4143a'; x.strokeRect(11, 11, w - 22, h - 22);
});
const texCarta = ({ nome, time, cor, sobre, pais }) => canvasTex(900, 1260, (x, w, h) => {
  const c = new THREE.Color(cor), claro = c.getHSL({}).l > .8, hx = (a, k) => '#' + a.clone().multiplyScalar(k).getHexString(), b = claro ? new THREE.Color('#8d8d98') : c;
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, hx(b, 1)); g.addColorStop(.62, hx(b, .28)); g.addColorStop(1, hx(b, .1)); x.fillStyle = g; x.fillRect(0, 0, w, h); listras(x, w, h, .1);
  const cx = 540, cy = 445; x.strokeStyle = '#ffffff30'; x.lineWidth = 4; for (const r of [250, 330, 410]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); }
  const im = time ? A.crest[time] : A.simbolo, s = (time ? 520 : 430) / Math.max(im.width, im.height); x.save(); x.shadowColor = '#000a'; x.shadowBlur = 40; x.shadowOffsetY = 18; x.drawImage(im, cx - im.width * s / 2, cy - im.height * s / 2, im.width * s, im.height * s); x.restore();
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 230px RX'; x.fillText('12', 138, 235); x.font = '900 72px RX'; x.fillText('TORCIDA', 138, 310); if (pais) pintaBrasil(x, 68, 350, 140);
  x.fillStyle = '#0a0a0c'; x.beginPath(); x.moveTo(0, 850); x.lineTo(w, 790); x.lineTo(w, h); x.lineTo(0, h); x.fill(); x.strokeStyle = cor; x.lineWidth = 12; x.beginPath(); x.moveTo(0, 850); x.lineTo(w, 790); x.stroke();
  x.fillStyle = '#fff'; const p = cabe(x, nome.toUpperCase(), w - 110, 265); x.fillText(nome.toUpperCase(), w / 2, 982 + p * .3);
  x.fillStyle = cor; x.fillRect(110, 1100, w - 220, 92); x.fillStyle = sobre; x.font = '900 66px RX'; x.fillText('REFORÇO CONFIRMADO', w / 2, 1169); x.lineWidth = 16; x.strokeStyle = claro ? '#fff' : cor; x.strokeRect(8, 8, w - 16, h - 16);
});
// embalagem metálica: almofada com as pontas prensadas, partida na linha em que rasga
function embalagem() {
  const W = 3.3, H = 4.95, yT = 1.72, tx = texPacote(), G = new THREE.Group(), rasgo = x => yT + Math.sin(x * 9) * .035 + Math.sin(x * 23 + 1) * .025;
  const mt = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .2, metalness: .72, roughness: .27, side: 2, envMapIntensity: 1.5 });
  const alt = (x, y, l) => { const u = Math.abs(x) / (W / 2), v = Math.abs(y) / (H / 2), pr = clamp((v - .88) / .05), b = .46 * Math.pow(Math.max(0, 1 - u ** 3.2), .6) * Math.pow(Math.max(0, 1 - v ** 5), .7), am = (Math.sin(x * 5 + y * 3.1) * Math.sin(y * 4.3 - x * 2) + .6 * Math.sin(x * 11 - y * 7 + 2)) * .035 * (u * u + v * v) * (1 - pr); return l * (b * (1 - pr) + .012) + am + Math.sin(x * 62) * .017 * pr; };
  const folha = (y0, y1, l, ny) => { const g = new THREE.PlaneGeometry(1, 1, 110, ny), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * W, t = p.getY(i) + .5, a = y0 ?? rasgo(x), b = y1 ?? rasgo(x); let y = a + (b - a) * t; if (y1 && t > .999 || y0 && t < .001) y += (i % 2 ? .035 : -.035); p.setXYZ(i, x, y, alt(x, y, l)); uv.setXY(i, l > 0 ? x / W + .5 : .5 - x / W, clamp(y / H + .5)); } g.computeVertexNormals(); return new THREE.Mesh(g, mt); };
  const corpo = [folha(-H / 2, null, 1, 90), folha(-H / 2, null, -1, 90)], tira = [folha(null, H / 2, 1, 14), folha(null, H / 2, -1, 14)], tG = new THREE.Group(); tG.add(...tira); G.add(...corpo, tG); tira.forEach(m => { m.userData.p = m.geometry.attributes.position.array.slice(); });
  return { G, tG, yT, W, abre(p) { tG.visible = p < 1.99; const f = lerp(-W / 2 - .1, W / 2 + 1.6, clamp(p)); tira.forEach(m => { const a = m.geometry.attributes.position, o = m.userData.p; for (let i = 0; i < a.count; i++) { const d = Math.max(0, f - o[i * 3]); a.setXYZ(i, o[i * 3] + d * d * .05, o[i * 3 + 1] + d * .3, o[i * 3 + 2] + d * d * .22); } a.needsUpdate = true; m.geometry.computeVertexNormals(); }); const v = Math.max(0, p - 1); tG.position.set(v * 3.5, v * 5, v * 5); tG.rotation.set(v * 3, v * 2, -v * 4); } };
}

/* ---------- cenas (tempo em batidas, contado do começo de cada uma) ---------- */
function montar({ nome, time, nomeTime, cor, sobre, pais, video }, asp) {
  const pe = asp < 1, L = [], claro = new THREE.Color(cor).getHSL({}).l > .8, tom = claro ? '#c9c9d4' : cor;
  const fov = pe ? 50 : 38, larg = d => 2 * d * Math.tan(fov * Math.PI / 360) * asp;
  const lateral = c => new THREE.MeshStandardMaterial({ color: c, roughness: .3, metalness: .25, emissive: c, emissiveIntensity: .14 }), lado = lateral(claro ? 0x55555f : cor);
  const envR = estudio(0xff1f45), envT = time ? estudio(claro ? 0xaaaab4 : cor) : envR;
  const cena = (dur, env, f) => { const k0 = L.length ? L[L.length - 1].k1 : 0, sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(fov, asp, .1, 200); sc.environment = env; sc.environmentIntensity = .8; L.push({ k0, k1: k0 + dur, sc, c, up: f(sc, c) }); };

  // 1. O pacote chega, treme e rasga
  cena(6.5, envR, (sc, c) => {
    const yc = -3.05, hz = haze(sc, { c1: 0x7a0d28, r: .5, p: [.5, .52] }); luzes(sc, 0xff3355, 2.2, 6); floor(sc, { y: yc, k: .6 }); const rd = discoRadar(16, RADAR); rd.position.y = yc + .03; const po = dust(sc, 260, [26, 14, 18], { op: .5 }); sc.add(rd);
    const P = embalagem(), g = P.G; sc.add(g); const br = burst(sc, 260, { sp: 9, size: .045, seed: 8, z: .3 }); sc.children[sc.children.length - 1].position.y = P.yT;
    const F = [-.75, -.42, -.15, .12, .4, .72].map((a, i) => { const pv = new THREE.Group(), b = beam(2.6 + (i % 3), 13, i % 2 ? 0xffd9df : 0xff4468, 0); b.rotation.z = Math.PI; b.position.y = 6.5; pv.add(b); pv.position.set(a * 1.5, P.yT - .15, 0); pv.rotation.z = -a * .75; g.add(pv); return b; });
    const br0 = new THREE.Mesh(new THREE.PlaneGeometry(1, .07), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); br0.position.set(0, P.yT, .5); g.add(br0);
    const luz = new THREE.PointLight(0xffe2e6, 0, 14); luz.position.set(0, P.yT + .4, .7); g.add(luz);
    return (q, o, k) => {
      const e = E.outExpo(seg(q, 0, 1.6)), tre = E.inCubic(seg(q, 1.7, 3.2)) * (1 - seg(q, 4.4, 4.8)), r = seg(q, 3.1, 4.5), ab = E.inCubic(seg(q, 4.3, 6.5)); hz.t.value = k; hz.i.value = .7 + kick(k) * .2 + ab * 1.6; rd.userData.u.a.value = k * 1.3; rd.userData.u.g.value = seg(q, 0, 1); rd.userData.u.b.value = seg(q % 2, 0, 2); po.position.y = q * .1;
      g.position.set(Math.sin(k * 53) * tre * .06, (1 - e) * 7 + Math.sin(q * 1.1) * .07, 0); g.rotation.set((1 - e) * .5 + Math.sin(q * .8) * .04, (1 - e) * 7 + Math.sin(q * .9 - .4) * .28 * (1 - r), Math.sin(k * 61) * tre * .035);
      P.abre(r + seg(q, 4.5, 5.6)); br0.visible = r > 0; br0.scale.x = Math.max(.001, r * P.W * .96); br0.position.x = (r - 1) * P.W * .48; br0.material.opacity = 1 - ab; luz.intensity = r * 26; F.forEach((b, i) => b.material.uniforms.o.value = clamp(r * 1.6 - i * .12) * (.35 + .16 * Math.sin(k * 5 + i * 2)) + ab * .7); br((q - 3.6) * B);
      const D = pe ? 12.4 : 10.2, tr = tre * .05; cam3(c, [Math.sin(k * 41) * tr + lerp(1.6, 0, e), lerp(lerp(1.2, .5, e), P.yT + 2.6, ab), lerp(lerp(D + 3, D, e) - q * .12, 2.4, ab)], [0, lerp(.15, P.yT, ab), 0], lerp(.06, 0, e));
      o.ganho = seg(q, 0, .5); o.flash = E.inCubic(seg(q, 5.5, 6.5)) * 1.1; o.zoom = 4 * (1 - e) + 8 * ab; o.ca = .4 + tre * 1.4 + ab * 2;
    };
  });

  // 2 a 4. Corredor de luz: cada cena entrega uma pista
  const pista = (rot, sub, env, corLuz, peca) => cena(3, env, (sc, c) => {
    const D = pe ? 14.5 : 12, W = larg(D) * .84, yc = pe ? -4.3 : -3.3, hz = haze(sc, { r: .5, p: [.5, .53] }); hz.c1.value.copy(fundo(corLuz, .06)); luzes(sc, corLuz, 1.6, 5); floor(sc, { y: yc, k: .6 }); const po = dust(sc, 260, [20, 12, 40], { op: .55 });
    const w = pe ? 7.6 : 14.5, h = pe ? 13 : 8.6, sh = new THREE.Shape([[-w, -h], [w, -h], [w, h], [-w, h]].map(p => new THREE.Vector2(p[0] / 2, p[1] / 2))); sh.holes = [new THREE.Path([[-w, -h], [-w, h], [w, h], [w, -h]].map(p => new THREE.Vector2(p[0] / 2 * (1 - .16 / w), p[1] / 2 * (1 - .16 / h))))];
    const ag = new THREE.ShapeGeometry(sh), am = new THREE.MeshBasicMaterial({ color: new THREE.Color(corLuz).multiplyScalar(1.9), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), T = new THREE.Group(); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(ag, am); m.position.set(0, yc + h / 2, 2 - i * 6); T.add(m); } sc.add(T);
    const l = lateral(new THREE.Color(corLuz)), a = text(rot, { size: pe ? .5 : .55, depth: .12, track: .08, side: l, maxW: W }), b = text(sub, { size: pe ? 1.15 : 1.2, side: l, maxW: Math.min(W, 10) }); a.position.set(0, pe ? 4 : 3.1, 0); b.position.set(0, pe ? -2.9 : -2.3, .4); sc.add(a, b); const mexe = peca(sc);
    return (q, o, k) => {
      const e = E.outExpo(seg(q, 0, 1.2)), s = E.inCubic(seg(q, 2.4, 3)); hz.t.value = k; hz.i.value = .6 + 1.1 * Math.exp(-q * 1.6) + kick(k) * .2; T.position.z = (q * 7 + s * 9) % 6; po.position.z = q * 4; mexe(q, e, s, o);
      tin(a, q, .1, { st: 'flip', sg: .03, d: .8 }); tin(b, q, .95, { st: 'slam', sg: .035, d: .8 }); a.position.z = s * 14; b.position.z = .4 + s * 14;
      const tr = Math.exp(-q * 3) * .2; cam3(c, [Math.sin(k * 47) * tr, .5 + Math.cos(k * 61) * tr, lerp(D + 2, D, e) - q * .2], [0, .45, 0], Math.sin(k) * .012); o.flash += .9 * Math.exp(-q * 8); o.zoom = 6 * Math.exp(-q * 4) + 8 * s; o.ca = .4 + 2.5 * Math.exp(-q * 2.4);
    };
  });
  if (pais) pista('NACIONALIDADE', 'BRASIL', estudio(0x1fd06a), '#12a84f', sc => {
    const w = pe ? 4.9 : 5, g = new THREE.PlaneGeometry(w, w * .7, 48, 32), o0 = g.attributes.position.array.slice(), t = canvasTex(1200, 840, x => pintaBrasil(x, 0, 0, 1200)), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .32, roughness: .5, side: 2, envMapIntensity: .5 })); sc.add(m);
    return (q, e, s) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = o0[i * 3], y = o0[i * 3 + 1], u = x / w + .5; p.setXYZ(i, x, y + Math.sin(u * 5 - q * 2.2) * .07, Math.sin(u * 8 - q * 3.6 + y * .5) * .26 * (.3 + u * .8)); } p.needsUpdate = true; g.computeVertexNormals(); m.position.set(0, .75, -26 * (1 - e) + s * 14); m.rotation.y = (1 - e) * 2.4 - .16 + q * .08; };
  });
  pista('POSIÇÃO', 'TORCIDA', envR, RADAR, sc => { const m = text('12', { size: pe ? 3.6 : 3.4, depth: .3, side: M.redSide }); sc.add(m); return (q, e, s) => { m.position.set(0, .8, -26 * (1 - e) + s * 14); m.rotation.y = (1 - e) * 5 - .3 + q * .16; }; });
  if (time) pista('TIME DO CORAÇÃO', nomeTime.toUpperCase(), envT, tom, sc => {
    const m = crest(time, pe ? 4.3 : 3.9, { depth: .13 }), f = m.material[0].clone(); m.material = [f, M.chrome]; sc.add(m);
    return (q, e, s, o) => { const a = E.outCubic(seg(q, .85, 1.15)); f.color.setScalar(a); f.emissiveIntensity = .42 * a + 1.4 * a * Math.exp(-Math.max(0, q - .9) * 5); m.position.set(0, .8, -18 * (1 - e) + s * 14); m.rotation.y = (1 - e) * 3 - .35 + q * .2; o.flash += q > .9 ? .3 * Math.exp(-(q - .9) * 8) : 0; }; // primeiro só a silhueta; depois acende
  });

  // o jogador entra em cena sempre em sombra, sem rosto: só o contorno recebe luz; no meio, os refletores de trás estouram
  if (video) cena(5, envT, (sc, c) => {
    const D = pe ? 13 : 12, yc = pe ? -3.4 : -3, hz = haze(sc, { r: .5, p: [.5, .56] }); hz.c1.value.copy(fundo(tom, .07)); floor(sc, { y: yc, k: .7 }); const po = dust(sc, 260, [24, 12, 24], { op: .5 });
    const rd = discoRadar(18, claro ? '#8a8a96' : cor); rd.position.y = yc + .03; sc.add(rd);
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(tom).lerp(new THREE.Color(1, 1, 1), .35) }, o: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float o;void main(){float d=length(u*vec2(1.3,1.));gl_FragColor=vec4(c*o*(exp(-d*d*46.)*1.1+exp(-d*7.)*.5)*smoothstep(.5,.3,d),1.);}' })); cl.position.set(0, .6, -13); sc.add(cl);
    const bm = [-2, -1, 0, 1, 2].map(i => { const b = beam(5, 20, new THREE.Color(tom).lerp(new THREE.Color(1, 1, 1), .3), .4); b.position.set(i * (pe ? 2 : 3.6), 5, -11); b.rotation.z = -i * .22; sc.add(b); return b; });
    const nv = canvasTex(256, 256, (x, w) => { const r = rng(9); for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = r() * r() * 62, R = 22 + r() * 40, X = w / 2 + Math.cos(a) * d, Y = w / 2 + Math.sin(a) * d * .8, g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, '#ffffff2c'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, w, w); } });
    const r = rng(17), F = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ map: nv, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(tom).lerp(new THREE.Color(1, 1, 1), .35), opacity: .5 })); m.position.set((r() - .5) * (pe ? 9 : 20), yc + .9 + r() * 1.4, i < 12 ? -10 + i * .6 : 3 + i * .1); m.userData.x = m.position.x; m.userData.v = (r() - .5) * .7; sc.add(m); return m; });
    // o vídeo traz 3 quadros lado a lado: contraluz, máscara do uniforme e recorte. As cores do clube entram só no contorno
    const kit = new THREE.Color(claro ? '#f2f2f2' : cor), cal = new THREE.Color(claro || ['gre', 'cap', 'vit'].includes(time) ? '#17171b' : '#f2f2f2'), h = pe ? 6.1 : 6.5, un = { t: { value: video.tex }, pr: { value: video.pronto ? 1 : 0 }, f: { value: 0 }, k: { value: kit }, s: { value: cal }, l: { value: new THREE.Color(tom).lerp(new THREE.Color(1, 1, 1), .55) }, b: { value: 1 } };
    const J = new THREE.Mesh(new THREE.PlaneGeometry(h * 400 / 880, h), new THREE.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, depthTest: false, side: 2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec3 k,s,l;uniform float b,f,pr;vec3 q(float i,float d){return texture2D(t,vec2((i+clamp(u.x+d,.004,.996))/4.,u.y)).rgb;}float ar(float d){return smoothstep(.1,.4,q(2.,d).g);}vec3 li(vec3 c){return pow(c,vec3(2.2));}
void main(){float m=q(2.,0.).g,a=smoothstep(.1,.4,m),kt=smoothstep(.6,.88,m),cab=smoothstep(.755,.785,u.y),pe=mix(.3,1.,smoothstep(.05,.13,u.y));vec3 p=q(3.,0.),un=mix(k*p.r+s*p.g+vec3(.9)*p.b,li(p),pr);
vec3 z=li(q(0.,0.));z=mix(z,vec3(dot(z,vec3(.333))),.75);float e=0.,d=0.;for(int i=1;i<7;i++){float x=float(i)*.0065;e+=ar(x);d+=ar(-x);}float bd=1.-min(e,d)/6.;z*=mix(1.,bd*bd*1.1,cab)*pe;
float fr=dot(li(q(1.,0.)),vec3(.333));vec3 c=z*mix(vec3(1.),un+.12,kt*.7)*l*b+l*.002+fr*mix(vec3(.10)*(1.-cab)*pe,un*2.6,kt)*f;gl_FragColor=vec4(c*a,a);}` })); J.renderOrder = 5; F.slice(12).forEach(m => { m.renderOrder = 6; m.material.depthTest = false; }); sc.add(J);
    const so = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, opacity: .8, map: canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#000'); g.addColorStop(.45, '#0009'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, w, w); }) })); so.rotation.x = -Math.PI / 2; so.renderOrder = 4; sc.add(so); // sombra de contato: prende o pé no chão
    return (q, o, k) => {
      const tv = video.agora(), on = E.outCubic(seg(q, 2.5, 2.8)), fl = q > 2.5 ? Math.exp(-(q - 2.5) * 5) : 0, s = E.inCubic(seg(q, 4.3, 5)); hz.t.value = k; hz.i.value = .5 + on * .5 + kick(k) * .15; rd.userData.u.a.value = k * .9; rd.userData.u.g.value = (.35 + on * .4) * seg(q, 1, 2); rd.userData.u.b.value = seg(q % 2, 0, 2); po.position.z = q;
      un.b.value = 1.15 + on * .5 + fl * 1.4; un.f.value = lerp(.32, 1, on) + fl * .9; cl.material.uniforms.o.value = lerp(.8, 1.15, on) + kick(k) * .1 + fl * 1.3; bm.forEach((b, i) => { b.material.uniforms.o.value = .3 + kick(k) * .14 + fl * .4; b.rotation.z = -(i - 2) * .22 + Math.sin(k * .6 + i) * .08; });
      F.forEach(m => { m.position.x = m.userData.x + q * m.userData.v; m.material.opacity = .085; }); J.position.set(0, yc + h * (.5 - .048), 2 - falta(tv) * h / 2.2); so.position.set(0, yc + .04, J.position.z + .2);
      const tr = fl * .12; cam3(c, [Math.sin(k * 47) * tr, lerp(-1.1, -.3, E.io(clamp(q / 5, 0, 1))) + Math.cos(k * 61) * tr, D - s * 3.4], [0, lerp(-.2, .15, q / 5) + s * 1.1, -2]); /* câmera sempre de frente e reta: de lado, o jogador parecia entrar torto e se endireitar */ o.flash = .8 * Math.exp(-q * 8) + fl * .1 + E.inCubic(seg(q, 4.6, 5)) * .9; o.zoom = 5 * Math.exp(-q * 4) + 9 * s; o.ca = .5 + fl * 2 + s * 2;
    };
  });

  // A carta com o nome da pessoa
  cena(9, envT, (sc, c) => {
    const D = pe ? 14.5 : 12, yc = pe ? -4.6 : -3.1, hz = haze(sc, { r: .62, p: [.5, .54] }); hz.c1.value.copy(fundo(tom, .075)); luzes(sc, claro ? 0xffffff : cor, 1.7, 5); floor(sc, { y: yc, k: .6 }); dust(sc, 300, [30, 14, 20], { op: .55 });
    const rd = discoRadar(18, claro ? '#8a8a96' : cor), on = onda(tom); rd.position.y = yc + .03; on.position.y = yc + .05; sc.add(rd, on); const CO = [0xffffff, cor, claro ? 0x8a8a96 : cor], br = burst(sc, 620, { sp: 17, size: .055, z: -1.5, colors: CO }), br2 = burst(sc, 260, { sp: 12, size: .05, seed: 31, z: -3, colors: CO }); c.layers.enable(1); sc.children.forEach(m => { if (m.isInstancedMesh || m.isPoints) m.layers.set(1); }); // papel picado fora do reflexo do chão: virava bola de pontinhos
    const bm = [-1, 0, 1].map(i => { const b = beam(6, 18, new THREE.Color(tom), .4); b.position.set(i * (pe ? 3 : 6), 4, -7); sc.add(b); return b; });
    const cw = pe ? 4.2 : 4, ch = cw * 1.4, tv = texVerso(), vs = new THREE.MeshStandardMaterial({ map: tv, emissiveMap: tv, emissive: 0xffffff, emissiveIntensity: .8, roughness: .3 }), C = slab(texCarta({ nome, time, cor, sobre, pais }), cw, ch, { r: .2, d: .1, glow: .95, back: vs, side: M.chrome }); sc.add(C);
    const bl = canvasTex(512, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(.42, '#fff0'); g.addColorStop(.5, '#ffffffb0'); g.addColorStop(.58, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, w, h); }), bp = C.userData.face.clone(); bl.wrapS = THREE.ClampToEdgeWrapping; bp.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { p: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float p;void main(){float d=(u.x+u.y*.55)-p;float a=exp(-d*d*90.)*.55+exp(-pow(d+.17,2.)*500.)*.3;gl_FragColor=vec4(vec3(a),a);}' }); bp.position.z += .006; C.add(bp);
    const tw = pe ? larg(D) * .84 : 6.3, X = pe ? 0 : 3.05, a = text('BOAS-VINDAS AO', { size: pe ? .6 : .78, maxW: tw, track: .05, side: lado }), lg = logo3D({ depth: 13 }); lg.scale.setScalar(tw / 6.45); const n = pe ? null : nome3D(nome.toUpperCase(), { size: 1.75, maxW: tw, side: lado, depth: .3 }); if (n) { n.position.set(X, 2.25, 0); sc.add(n); }
    a.position.set(X, pe ? -2.15 : .35, 0); lg.position.set(X, pe ? -3.2 : -1.05, 0); sc.add(a, lg); const P = lg.userData.p;
    return (q, o, k) => {
      const e = E.outExpo(seg(q, 0, 2.6)), v = E.io(seg(q, 2.9, 4.1)), g = Math.sin(q * .7) * .1; hz.t.value = k; hz.i.value = .6 + 1.3 * Math.exp(-Math.max(0, q - 1) * 1.2) * seg(q, .8, 1) + kick(k) * .16; rd.userData.u.a.value = k * .9; rd.userData.u.g.value = .7; rd.userData.u.b.value = seg(q % 2, 0, 2); br((q - 1) * B); br2((q - 3.9) * B); bm.forEach((b, i) => { b.rotation.z = (i - 1) * -.35 + Math.sin(k * .5 + i) * .12; b.material.uniforms.o.value = .16 + kick(k) * .16; });
      const y1 = pe ? .7 : .42; C.position.set(lerp(0, pe ? 0 : -3.75, v), y1 + (pe ? v * 1.3 : 0) + Math.sin(q * .9) * .06, lerp(-22, 1.2, e) - v * 1.2); C.rotation.set(0, (1 - e) * Math.PI * 9 + g + v * (pe ? 0 : .2), (1 - e) * .4); bp.material.uniforms.p.value = -.4 + ((Math.max(0, q - 1.9)) % 3.6) * 1.3;
      const s = seg(q, 1, 3.6); on.visible = s > 0 && s < 1; on.scale.setScalar(.5 + E.outCubic(s) * 17); on.material.opacity = (1 - s) ** 2;
      if (n) { tin(n, q, 3.7, { st: 'slam', sg: .04, d: .9 }); n.rotation.y = g * .6 - .06; } tin(a, q, 4.3, { st: 'flip', sg: .03, d: .8 }); a.rotation.y = lg.rotation.y = g * .6 - (pe ? 0 : .06);
      Object.entries(P).forEach(([m, x], i) => { const p = E.outBack(seg(q, 4.8 + i * .07, 5.5 + i * .07)); x.visible = p > 0; x.scale.setScalar(Math.max(.001, p)); });
      const tr = q > 1 ? Math.exp(-(q - 1) * 3) * .22 : 0; cam3(c, [Math.sin(k * 47) * tr, .5 + Math.cos(k * 61) * tr, lerp(D + 1, D, E.outCubic(seg(q, 0, 5)))], [0, .4, 0]); o.flash = .9 * Math.exp(-q * 7) + (q > 1 ? .4 * Math.exp(-(q - 1) * 7) : 0); o.zoom = 6 * Math.exp(-q * 2.5); o.ca = .4 + 3 * Math.exp(-q * 1.5);
    };
  });
  return L;
}

/* ---------- acabamento: brilho, borrão de zoom, vinheta e grão ---------- */
function acabamento() {
  const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', sc = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); qm.frustumCulled = false; sc.add(qm);
  const mk = (un, f) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false });
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, rt = new THREE.WebGLRenderTarget(4, 4, { ...HF, samples: 4 }), mips = [0, 1, 2, 3, 4].map(() => [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false })));
  const mBr = mk({ t: null }, 'uniform sampler2D t;void main(){vec3 c=min(texture2D(t,u).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.95,1.7,l),1.);}');
  const mBl = mk({ t: null, d: new THREE.Vector2() }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.2270270;c+=(texture2D(t,u+d*1.3846).rgb+texture2D(t,u-d*1.3846).rgb)*.3162162;c+=(texture2D(t,u+d*3.2308).rgb+texture2D(t,u-d*3.2308).rgb)*.0702703;gl_FragColor=vec4(c,1.);}');
  const mC = mk({ t: null, b0: null, b1: null, b2: null, b3: null, b4: null, ca: .4, fl: 0, ga: 1, s: 0, zo: 0 }, `uniform sampler2D t,b0,b1,b2,b3,b4;uniform float ca,fl,ga,s,zo;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 d=u-.5;float r2=dot(d*vec2(1.,.8),d*vec2(1.,.8));float g=h(gl_FragCoord.xy+s*vec2(17.3,41.7));vec3 c=vec3(0.),ws=vec3(0.);float w=ca*.0065*(r2*2.+.12)*2.;
for(int i=0;i<12;i++){float f=(float(i)+g*.9)/12.;vec2 v=.5+d*(1.-w*(f-.5)-zo*.02*f);vec3 m=vec3(smoothstep(.55,1.,1.-f),1.-abs(f-.5)*2.,smoothstep(.55,1.,f))+.02;m=mix(m,vec3(1.),clamp(zo*.6,0.,1.));c+=min(texture2D(t,v).rgb,vec3(8.))*m;ws+=m;}c/=ws;
c+=(texture2D(b0,u).rgb*.5+texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.6+texture2D(b3,u).rgb*.6+texture2D(b4,u).rgb*.7)*.45;c*=1.-smoothstep(.12,.62,r2)*.62;c=c*ga+vec3(1.,.95,.96)*fl;
vec3 hi=1.-exp(-(c-.8)/.2);c=mix(c,.8+hi*.2,step(.8,c));c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(g-.5)*.03*(1.-c*.6);gl_FragColor=vec4(c,1.);}`);
  const pass = (m, alvo) => { qm.material = m; R.setRenderTarget(alvo); R.render(sc, oc); };
  return {
    tam(w, h) { rt.setSize(w, h); mips.forEach((m, i) => m.forEach(x => x.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1)))); },
    desenha(sc, c, o, n) {
      R.setRenderTarget(rt); R.setClearColor(0, 1); R.clear(); R.render(sc, c); mBr.uniforms.t.value = rt.texture; pass(mBr, mips[0][0]);
      mips.forEach((m, i) => { if (i) { mBl.uniforms.t.value = mips[i - 1][0].texture; mBl.uniforms.d.value.set(0, 0); pass(mBl, m[0]); } mBl.uniforms.t.value = m[0].texture; mBl.uniforms.d.value.set(1 / m[0].width, 0); pass(mBl, m[1]); mBl.uniforms.t.value = m[1].texture; mBl.uniforms.d.value.set(0, 1 / m[0].height); pass(mBl, m[0]); mC.uniforms['b' + i].value = m[0].texture; });
      const u = mC.uniforms; u.t.value = rt.texture; u.ca.value = o.ca; u.fl.value = o.flash; u.ga.value = o.ganho; u.zo.value = o.zoom; u.s.value = n % 97; pass(mC, null);
    }
  };
}

let base = null;
async function preparaBase() {
  if (base) return base;
  return base = (async () => { const f = new FontFace('RX', woff); document.fonts.add(await f.load()); fontes(woff, logoSvg); mats(); const im = async s => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(s); await i.decode(); return i; }; [A.simbolo, A.logoImg] = await Promise.all([im(simbolo), im(logoSvg)]); })();
}
const carrega = async (id, url) => { if (A.crest[id]) return; const im = new Image(); im.src = url; await im.decode(); A.crest[id] = im; };

// o jogador é um vídeo curto e mudo; se o aparelho não tocar vídeo, a cena dele é pulada
async function abreVideo(dados, pronto) {
  if (!dados) return null;
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; const url = v.src = URL.createObjectURL(new Blob([dados], { type: 'video/mp4' }));
  try { await new Promise((ok, no) => { v.oncanplaythrough = ok; v.onerror = no; setTimeout(no, 2500); v.load(); }); } catch { URL.revokeObjectURL(url); return null; }
  const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
  let e = 0, ult = 0; const espera = ms => new Promise(r => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(r) : 0; setTimeout(r, ms); });
  return { v, tex, pronto, tocou: false,
    toca() { if (this.tocou) return; this.tocou = true; e = 0; ult = performance.now(); v.play().catch(() => {}); },
    // relógio liso: segue o tempo real e se acerta aos poucos pelo quadro que está na tela
    agora() { if (!this.tocou) return e; const n = performance.now(), d = (n - ult) / 1000; ult = n; const c = v.currentTime; if (!c) return e; /* o corpo só anda quando o vídeo andar */ e = v.ended ? v.duration : Math.abs(c - e) > .3 ? c : Math.max(e, e + d + clamp(c - e - d, -.04, .04) * .12); return e; },
    async vai(s) { e = Math.min(s, v.duration - .02); v.currentTime = e; await new Promise(r => { v.onseeked = r; setTimeout(r, 800); }); await espera(120); tex.needsUpdate = true; },
    async aquece(usa) { await v.play().catch(() => {}); for (let i = 0; i < 4; i++) { await espera(60); tex.needsUpdate = true; usa(); } v.pause(); await this.vai(0); }, // liga o leitor de vídeo antes, para o começo não engasgar
    fecha() { v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); } };
}

export async function tocar({ nome, time, nomeTime = '', pais = '', cor = RADAR, sobre = '#fff', escudos, som = true, audio = null, sons = null, reduzir = false, quadro = null, filme = null, uniforme = true }) {
  const t0 = performance.now(), d = document.createElement('div'); d.className = 'bv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', `Conta criada. Boas-vindas, ${nome}!`);
  d.innerHTML = '<canvas aria-hidden="true"></canvas><div class="bv-b"><button type="button" data-som></button><button type="button" data-pular>Pular</button></div>'; document.body.append(d);
  const cv = d.querySelector('canvas'), bs = d.querySelector('[data-som]'), bp = d.querySelector('[data-pular]'), antes = document.activeElement; let vivo = true, fim, raf = 0, tr = null, tempo = 0;
  const acabou = new Promise(r => fim = r);
  const fecha = () => { if (!vivo) return; vivo = false; cancelAnimationFrame(raf); clearTimeout(limite); tr ? tr.fecha() : audio?.close?.().catch(() => {}); video?.fecha(); video = null; removeEventListener('keydown', tecla, true); removeEventListener('resize', ajusta); d.classList.add('sai'); setTimeout(() => { d.remove(); R?.dispose(); R?.forceContextLoss(); R = null; Object.keys(A.crest).forEach(k => delete A.crest[k]); antes?.focus?.(); }, 420); fim(); };
  const tecla = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecha(); } };
  let limite = setTimeout(() => { if (!tempo) fecha(); }, 6000); // demorou demais para abrir: segue para o site
  const rot = () => { bs.textContent = som ? 'Som ligado' : 'Ligar som'; bs.setAttribute('aria-pressed', som); };
  Promise.resolve(sons).then(b => b, () => 0).then(b => { if (!b) { som = false; bs.hidden = true; } }); // sem os efeitos, segue muda e sem botão
  rot(); bp.onclick = fecha; bs.onclick = () => { som = !som; rot(); if (som && tempo) { tr ??= trilha(audio, sons); tr.liga(tempo, L.map(s => s.k0), !!video); } else tr?.para(); }; addEventListener('keydown', tecla, true); bp.focus({ preventScroll: true });
  let ac, L, video = null; const ajusta = () => { const w = d.clientWidth, h = d.clientHeight, max = PC ? 2.1e6 : 1.1e6, pr = Math.min(devicePixelRatio || 1, PC ? 1.5 : 2, Math.sqrt(max / (w * h))) * esc; R.setPixelRatio(pr); R.setSize(w, h, false); ac.tam(Math.round(w * pr), Math.round(h * pr)); L?.forEach(s => { s.c.aspect = w / h; s.c.updateProjectionMatrix(); }); };
  let esc = 1; const info = {};
  try {
        await Promise.all([preparaBase(), time && carrega(time, escudos[time])]); if (!vivo) return acabou.then(() => info);
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: quadro !== null }); R.toneMapping = THREE.NoToneMapping;
    video = await abreVideo(filme, uniforme); if (!vivo) { video?.fecha(); return acabou.then(() => info); }
    const w = d.clientWidth, h = d.clientHeight; A.rw = Math.round(Math.min(960, w)); A.rh = Math.round(A.rw * h / w); ac = acabamento(); ajusta();
    L = montar({ nome, time, nomeTime, cor, sobre, pais, video }, w / h);
    const FIM = L[L.length - 1].k1, KJ = L[L.length - 2].k0 - ANTES / B, cortes = L.map(s => s.k0); const pinta = (k, n) => { const s = L.find(s => k < s.k1) || L[L.length - 1], o = { ca: .4, flash: 0, ganho: 1, zoom: 0 }; s.up(k - s.k0, o, k); ac.desenha(s.sc, s.c, o, n); };
    for (const s of L) { pinta(s.k0 + 2.2, 0); await new Promise(r => setTimeout(r)); if (!vivo) return acabou.then(() => info); } // aquece cada cena antes de começar, para não engasgar
    if (video) { await (quadro === null && !reduzir ? video.aquece(() => pinta(KJ + 1, 0)) : video.vai(0)); if (!vivo) return acabou.then(() => info); pinta(KJ + 1, 0); } info.preparo = Math.round(performance.now() - t0); info.jogador = !!video; window.__bv = { pinta, video, L, info, cortes };
    if (quadro !== null) { pinta(quadro, 1); tempo = 1; d.classList.add('on'); return acabou.then(() => info); }
    if (reduzir) { bs.hidden = true; pinta(FIM - 1, 1); tempo = 1; d.classList.add('on'); setTimeout(fecha, 3200); return acabou.then(() => info); } // sem movimento: só a imagem parada
    if (som) { try { tr = trilha(audio, sons); som = await tr.libera(); } catch { som = false; } rot(); if (!vivo) return acabou.then(() => info); }
    d.classList.add('on'); tempo = performance.now(); if (som) tr.liga(tempo, cortes, !!video);
    let n = 0, ult = tempo, lento = 0; const passo = agora => { if (!vivo) return; const k = (agora - tempo) / 1000 / B; if (k >= FIM) { info.fps = Math.round(n / ((agora - tempo) / 1000)); return fecha(); }
      if (n > 6) lento = agora - ult > 26 ? lento + 1 : Math.max(0, lento - 1); ult = agora; if (lento > 14 && esc > .5) { esc *= .75; lento = 0; ajusta(); } // aparelho fraco: baixa a resolução na hora
      if (video && k >= KJ) video.toca(); pinta(Math.max(0, k), n++); raf = requestAnimationFrame(passo); }; raf = requestAnimationFrame(passo);
  } catch (e) { info.erro = String(e && e.stack || e); console.warn('cinematic:', e); fecha(); } // qualquer falha: a pessoa entra direto
  return acabou.then(() => info);
}
