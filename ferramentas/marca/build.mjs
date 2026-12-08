// Gera os arquivos da marca:
//   node ferramentas/marca/build.mjs                -> marca/             (Radar do Mercado)
//   set RADAR_MARCA=brasileirao  (PowerShell: $env:RADAR_MARCA='brasileirao')  -> marca-brasileirao/
import { writeFileSync, mkdirSync } from 'node:fs';
import { G, word, toD, bbox, skew, move, rect, poly } from './geo.mjs';

export const MARCAS = {
  mercado: { pasta: 'marca/', nome: 'Radar do Mercado', sub: 'DO MERCADO', l2: 'MERCADO', hz: 31.5 },
  brasileirao: { pasta: 'marca-brasileirao/', nome: 'Radar do Brasileirão', sub: 'DO BRASILEIRÃO', l2: 'BRASILEIRÃO', hz: 36, hzPad: 9 },
};
export const M = MARCAS[process.env.RADAR_MARCA || 'mercado'];
const OUT = new URL('../../' + M.pasta, import.meta.url);
mkdirSync(OUT, { recursive: true });

export const COR = { vermelho: '#d4143a', grafite: '#0d0d0f', branco: '#ffffff', cinza: '#a1a1a8' };
const SK = 8;                      // inclinação da marca (graus)
const H = 100, T = 19;             // altura e haste do RADAR
const WAVES = [[6, 8.5, -86, -4], [20, 7.5, -78, -14]];   // [folga, espessura, ângulo inicial, final]
const RDEF = { W: 62, bh: 60 };
const id = p => p;
const ital = skew(SK, H);

// ---------- peças ----------
function simbolo() {
  const g = G.R(0, H, T, RDEF.W, { bh: RDEF.bh, blip: 6.2, waves: WAVES });
  return { ink: g.ink, acc: g.acc };
}
function wordmark() {
  const r = { W: RDEF.W, bh: RDEF.bh };
  const w = word('RADAR', H, T, { track: 8, per: { 0: r, 2: {}, 4: { ...r, blip: 6.2, waves: WAVES } } });
  const h = 23, ts = h * 0.21, padY = 7.5, gap = 11;
  const base = word(M.sub, h, ts);
  const inset = 9, n = [...M.sub].length - 1;
  const sub = word(M.sub, h, ts, { track: (w.w - 2 * inset - base.w) / n, x: inset });
  const til = sub.glyphs.find(g => g.ch === 'Ã');
  const rise = til ? Math.max(0, -bbox(til.ink).y0) : 0;   // espaço do til, quando houver
  const yBar = H + gap, barH = h + 2 * padY + rise;
  const subT = p => [p[0], p[1] + yBar + padY + rise];
  return { w, ink: w.ink, acc: w.acc, bar: [rect(0, yBar, w.w, barH)], sub: sub.ink, subT, totalH: yBar + barH };
}

// versão horizontal (cabeçalho): RADAR + bloco vermelho com DO / MERCADO
function horizontal() {
  const r = { W: RDEF.W, bh: RDEF.bh };
  const w = word('RADAR', H, T, { track: 8, per: { 0: r, 4: { ...r, blip: 6.2, waves: WAVES } } });
  const wx = bbox(w.acc).x1, pad = M.hzPad ?? 13, h = M.hz, ts = h * 0.22, lg = H - 2 * pad - 2 * h;
  const l2 = word(M.l2, h, ts, { track: 4.5 });
  const l1 = word('DO', h, ts, { track: 4.5 });
  const xb = wx + 10, bw = l2.w + 2 * pad;
  const tr = (dx, dy) => p => [p[0] + dx, p[1] + dy];
  return { ink: w.ink, acc: w.acc, bar: [rect(xb, 0, bw, H)], l1: l1.ink, l2: l2.ink, t1: tr(xb + pad, pad), t2: tr(xb + pad, pad + h + lg) };
}

// ---------- montagem ----------
// layers: [{c, fill, T}] em coordenadas locais; tudo recebe itálico e é enquadrado
function doc(layers, { pad = 0, bg = null, rx = 0, box = null, title = M.nome, shift = [0, 0] } = {}) {
  const fin = layers.map(l => ({ ...l, T: l.T || id }));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const l of fin) for (const c of l.c) { const b = bbox([c], p => ital(l.T(p))); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); }
  let W = x1 - x0 + 2 * pad, Hh = y1 - y0 + 2 * pad, s = 1, dx = pad - x0, dy = pad - y0;
  if (box) { // encaixa dentro de um quadrado de lado box com margem pad
    s = Math.min((box - 2 * pad) / (x1 - x0), (box - 2 * pad) / (y1 - y0));
    dx = (box - (x1 - x0) * s) / 2 - x0 * s + shift[0]; dy = (box - (y1 - y0) * s) / 2 - y0 * s + shift[1]; W = Hh = box;
  }
  const P = l => p => { const q = ital(l.T(p)); return [q[0] * s + dx, q[1] * s + dy]; };
  const r2 = n => +n.toFixed(2);
  const body = fin.filter(l => l.c.length).map(l => `<path fill="${l.fill}" d="${toD(l.c, P(l))}"/>`).join('\n  ');
  const bgEl = bg ? `<rect width="${r2(W)}" height="${r2(Hh)}" rx="${rx}" fill="${bg}"/>\n  ` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(W)} ${r2(Hh)}" width="${r2(W)}" height="${r2(Hh)}" role="img" aria-label="${title}">
  <title>${title}</title>
  ${bgEl}${body}
</svg>
`;
}

const files = {};
const wm = wordmark(), sy = simbolo();

// logo principal (fundo escuro), versão para fundo claro, monocromáticas
const logo = (ink, acc, bar, sub, opts) => doc([{ c: wm.ink, fill: ink }, { c: wm.acc, fill: acc }, { c: wm.bar, fill: bar }, { c: wm.sub, fill: sub, T: wm.subT }], opts);
const logoMono = (cor, opts) => doc([{ c: [...wm.ink, ...wm.acc], fill: cor }, { c: wm.sub, fill: cor, T: wm.subT }], opts);
files['radar-logo.svg'] = logo(COR.branco, COR.vermelho, COR.vermelho, COR.branco);
files['radar-logo-fundo-claro.svg'] = logo(COR.grafite, COR.vermelho, COR.vermelho, COR.branco);
files['radar-logo-branco.svg'] = logoMono(COR.branco);
files['radar-logo-preto.svg'] = logoMono(COR.grafite);
const hz = horizontal();
const horiz = (ink, acc, bar, sub) => doc([{ c: hz.ink, fill: ink }, { c: hz.acc, fill: acc }, { c: hz.bar, fill: bar }, { c: hz.l1, fill: sub, T: hz.t1 }, { c: hz.l2, fill: sub, T: hz.t2 }]);
files['radar-logo-horizontal.svg'] = horiz(COR.branco, COR.vermelho, COR.vermelho, COR.branco);
files['radar-logo-horizontal-fundo-claro.svg'] = horiz(COR.grafite, COR.vermelho, COR.vermelho, COR.branco);

// símbolo
files['radar-simbolo.svg'] = doc([{ c: sy.ink, fill: COR.branco }, { c: sy.acc, fill: COR.vermelho }], { title: M.nome + ', símbolo' });
files['radar-simbolo-fundo-claro.svg'] = doc([{ c: sy.ink, fill: COR.grafite }, { c: sy.acc, fill: COR.vermelho }], { title: M.nome + ', símbolo' });
files['radar-simbolo-branco.svg'] = doc([{ c: [...sy.ink, ...sy.acc], fill: COR.branco }], { title: M.nome + ', símbolo' });

// ícone de app e favicon: quadrado vermelho, marca branca (ponto e ondas também brancos)
const icon = (box, pad, rx, shift) => doc([{ c: [...sy.ink, ...sy.acc], fill: COR.branco }], { box, pad, bg: COR.vermelho, rx, shift, title: M.nome });
files['radar-icone.svg'] = icon(512, 92, 112, [-6, 10]);
// favicon simplificado: uma onda só, mais grossa, para continuar legível em 16 px
const fav = G.R(0, H, T + 3, RDEF.W, { bh: RDEF.bh, blip: 7.5, waves: [[7, 13, -86, -6]] });
files['favicon.svg'] = doc([{ c: [...fav.ink, ...fav.acc], fill: COR.branco }], { box: 64, pad: 9, bg: COR.vermelho, rx: 14, shift: [-1, 1.5], title: M.nome });

for (const [n, s] of Object.entries(files)) writeFileSync(new URL(n, OUT), s);
console.log(Object.keys(files).join('\n'));
export { files };
