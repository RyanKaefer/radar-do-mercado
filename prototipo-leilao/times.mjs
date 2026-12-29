// Mantém o elenco do Leilão em dia sozinho, a cada rodada do Radar (.github/workflows/radar.yml):
//   node prototipo-leilao/gerar.mjs times
// Só negócio ANUNCIADO no Radar (st 3) mexe no jogo:
//   entre clubes da Série A: o jogador muda de time;  para fora: sai do leilão;  de fora: entra, com nota pela mesma régua dos outros.
// Se o Radar desmentir o negócio, o jogador volta para onde estava.
import fs from 'node:fs';
import path from 'node:path';
import {norm, parecido, setores, briga, pega, ficha} from './ficha.mjs';
import {rostos} from '../ferramentas/radar/rosto.mjs';
import {AQUI, RAIZ, sharp, foto, lerDados, gravarDados, tiras, confere} from './arquivo.mjs';

/** O jogador do negócio dentro de uma lista do mesmo clube: nome igual primeiro; nome parecido ("Eduardo" e "Carlos Eduardo") só se for um só e do mesmo setor. */
export function achaJogador(lista, nome, pos) {
  const igual = lista.filter(j => norm(j.n) === norm(nome)); if (igual.length) return igual.find(j => !briga(j.s, pos)) || (igual.length === 1 ? igual[0] : null);
  const l = lista.filter(j => parecido(j.n, nome) && setores(pos).includes(j.s)); return l.length === 1 ? l[0] : null;
}

function muda(D, F, j, r, dentro) {
  F.find(f => f.i === j.i).neg = {k: r.k, fr: r.fr, to: r.to};
  if (dentro) j.c = r.to; else { D.JOGADORES = D.JOGADORES.filter(x => x !== j); D.SAIRAM.push(j); }
  return `${j.n}: ${r.fr} > ${r.to}`;
}
/** Aplica os negócios anunciados. Devolve o que mudou e quem ainda precisa ser criado. Pura: não lê nem grava nada. */
export function aplica(D, F, R, serieA, fora = {}) {
  const mudou = [], criar = [], de = i => F.find(f => f.i === i), assinados = R.filter(r => r.st === 3 && r.to !== r.fr);
  const idade = r => Math.max(...r.src.filter(s => s.st === 3).map(s => s.m), 0); // há quantos minutos foi anunciado
  // desmentido: volta
  for (const f of F) {
    if (!f.neg) continue; const r = R.find(r => r.k === f.neg.k && r.to === f.neg.to), j = D.JOGADORES.find(j => j.i === f.i) || D.SAIRAM.find(j => j.i === f.i);
    if (!j || !(fora[f.neg.k + '>' + f.neg.to] || (r && r.st < 3))) continue;
    if (f.neg.fr == null) { D.JOGADORES = D.JOGADORES.filter(x => x !== j); if (!D.SAIRAM.includes(j)) D.SAIRAM.push(j); mudou.push(`${j.n}: negócio desfeito, sai do jogo`); delete f.neg; continue; }
    if (D.SAIRAM.includes(j)) { D.SAIRAM = D.SAIRAM.filter(x => x !== j); D.JOGADORES.push(j); }
    j.c = f.neg.fr; mudou.push(`${j.n}: negócio desfeito, volta para ${j.c}`); delete f.neg;
  }
  for (const r of assinados.sort((a, b) => idade(b) - idade(a))) {
    const dentro = serieA.includes(r.to), feito = F.find(f => f.neg?.k === r.k && f.neg.to === r.to); if (feito) continue;
    const j = achaJogador(D.JOGADORES.filter(j => j.c === r.fr), r.p, r.pos);
    if (j) { mudou.push(muda(D, F, j, r, dentro)); continue; }
    if (!dentro || achaJogador(D.JOGADORES.filter(j => j.c === r.to), r.p, r.pos)) continue;
    const volta = D.SAIRAM.find(j => norm(j.n) === norm(r.p) && !briga(j.s, r.pos) && de(j.i)?.neg?.to === r.fr);
    if (volta) { D.SAIRAM = D.SAIRAM.filter(x => x !== volta); volta.c = r.to; D.JOGADORES.push(volta); de(volta.i).neg = {k: r.k, fr: null, to: r.to}; mudou.push(`${volta.n}: de volta, no ${r.to}`); continue; }
    criar.push(r);
  }
  return {mudou, criar};
}

// ---------- rosto
/** Recorta o rosto em quadrado, no enquadramento dos retratos dos clubes. Devolve {buf, lado} ou null se não houver rosto claro. */
export async function rostoDe(buf) {
  const S = sharp(), m = await S(buf).metadata(), R = await rostos(buf), p = R[0]; if (!p) return null;
  const w = m.width, h = m.height, cab = p.h * h * 1.22, topo = p.y * h - p.h * h * .2; let lado = Math.min(cab * 1.75, w, h);
  const x = Math.max(0, Math.min(w - lado, (p.x + p.w / 2) * w - lado / 2)), y = Math.max(0, Math.min(h - lado, topo - cab * .3)); lado = Math.floor(lado);
  const n = lado >= 384 ? 384 : 352; let s = S(buf).extract({left: Math.floor(x), top: Math.floor(y), width: lado, height: lado}).resize(n, n, {kernel: 'lanczos3'}); if (lado < 300) s = s.sharpen({sigma: Math.min(2.2, n / lado / 1.4)});
  s = s.flatten({background: '#22242b'}).toColourspace('srgb');
  // rosto no escuro (estúdio preto) some no círculo pequeno: sobe só a sombra
  const claro = (await S(await S(await s.png().toBuffer()).extract({left: Math.floor(n * .3), top: Math.floor(n * .2), width: Math.floor(n * .4), height: Math.floor(n * .48)}).toBuffer()).greyscale().stats()).channels[0].mean;
  let pronta = S(await s.png().toBuffer()); if (claro < 84) { const e = Math.max(.5, (claro / 100) ** .75), {data, info} = await pronta.removeAlpha().raw().toBuffer({resolveWithObject: true}); for (let i = 0; i < data.length; i++) data[i] = 255 * (data[i] / 255) ** e; pronta = S(data, {raw: info}); }
  return {buf: await pronta.jpeg({quality: 86, progressive: true}).toBuffer(), lado};
}
const lum = p => .3 * p[0] + .59 * p[1] + .11 * p[2], linear = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92;
// conta tirada dos 505 retratos conferidos no olho em 29/12/2026: rosto, brilho, fundo, olhos e cabelo da foto > tom de 0 a 7
const PESO = [-1.6593, .3172, 2.2491, -1.3151, -.8997, -2.5696, -.0493, -.0323, -.2436, .0582, .0066, -.095, -.0152, -.0286], BASE = .3732;
/**
 * [tom, cor do cabelo, rosto] do boneco 3D. A luz do estúdio engana a conta, então na dúvida o tom é médio e o rosto é o de homem negro:
 * jogador negro nunca pode ganhar boneco branco. Quem entra por aqui fica em conferir-pele.txt até alguém olhar a foto.
 */
export async function tons(buf) {
  const d = await sharp()(buf).resize(96, 96).removeAlpha().raw().toBuffer(), px = (x, y) => [d[(y * 96 + x) * 3], d[(y * 96 + x) * 3 + 1], d[(y * 96 + x) * 3 + 2]], area = (x0, x1, y0, y1) => { const l = []; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) l.push(px(x, y)); return l; };
  const mede = (x0, x1, y0, y1, de, ate) => { const l = area(x0, x1, y0, y1).map(p => p.map(linear)).sort((a, b) => lum(a) - lum(b)), p = l.slice(Math.floor(l.length * de), Math.floor(l.length * ate)), [r, g, b] = [0, 1, 2].map(k => Math.log(p.reduce((s, v) => s + v[k], 0) / p.length + .004)); return [lum([r, g, b]), r - g, g - b]; };
  const cara = mede(37, 59, 30, 52, .45, .85), fundo = mede(1, 9, 2, 14, .2, .8), X = [...cara, ...mede(37, 59, 30, 52, .93, 1), ...fundo, mede(36, 60, 36, 46, 0, .08)[0], mede(40, 56, 10, 20, 0, .3)[0], cara[0] ** 2, fundo[0] ** 2, cara[0] * fundo[0]];
  const nota = X.reduce((s, v, k) => s + v * PESO[k], BASE), tom = nota < 1.7 ? Math.max(1, Math.round(nota)) : nota < 3.2 ? 3 : Math.min(6, Math.round(nota + .2));
  const r = area(38, 58, 30, 50).sort((a, b) => lum(a) - lum(b)), L = lum(r[Math.floor(r.length * .72)]), f = px(4, 6); let topo = 12; for (let y = 2; y < 40; y++) if (px(48, y).reduce((s, v, k) => s + Math.abs(v - f[k]), 0) > 60) { topo = y; break; }
  const c = area(42, 55, topo + 2, topo + 7).sort((a, b) => lum(a) - lum(b)), h = c[c.length >> 1], l = lum(h), mx = Math.max(...h), sat = mx ? (mx - Math.min(...h)) / mx : 0;
  const cor = l > L * .86 && l > 70 ? (sat < .16 ? '#d9d4ca' : l > L * 1.12 ? '#cfae72' : '') : l < 52 ? '#17120f' : l < 92 ? '#33231a' : '#5e4027', claro = cor === '#d9d4ca' || cor === '#cfae72';
  return [tom, cor, tom >= 3 ? (claro ? 7 : 3) : cor === '#cfae72' ? 4 : claro ? 5 : cor === '#17120f' ? 6 : 0];
}
const lerSe = f => fs.existsSync(f) ? fs.readFileSync(f) : null;
async function retrato(k, url) {
  const pronta = lerSe(path.join(AQUI, 'novas', k + '.jpg')); if (pronta) return pronta;
  const b = lerSe(path.join(RAIZ, 'fotos', k + '.jpg')), radar = b && await rostoDe(b); if (radar?.lado >= 190) return radar.buf;
  let tm = null; if (url) try { tm = await rostoDe(Buffer.from(await pega(url, 'arrayBuffer'))); } catch {}
  return (tm && (!radar || tm.lado > radar.lado) ? tm : radar)?.buf || null;
}

// ---------- rodada
export async function times({R, serieA, nomeClube, dicas, mede, fora}) {
  const D = lerDados(), arqF = path.join(AQUI, 'fontes.json'), F = JSON.parse(fs.readFileSync(arqF, 'utf8')), antes = JSON.stringify([D, F]);
  const {mudou, criar} = aplica(D, F, R, serieA, fora), espera = [];
  for (const f of F) if (f.neg) { const b = lerSe(path.join(AQUI, 'novas', f.neg.k + '.jpg')); if (b && !b.equals(lerSe(foto(f.i)) || Buffer.alloc(0)) && [...D.JOGADORES].some(j => j.i === f.i)) { fs.writeFileSync(foto(f.i), b); mudou.push('foto nova: ' + f.neg.k); } }
  const falou = [];
  for (const r of criar) {
    const x = await ficha(r, [r.fr, r.to].map(nomeClube), dicas[r.k], m => falou.push(r.p + ', ' + m)); if (x.falha) { espera.push(`${r.p} (${r.to}): ${x.falha}`); continue; }
    // com a idade e a posição na mão, dá para reconhecer quem já estava no jogo com o nome escrito de outro jeito
    const s = setores(x.pos)[0], ja = D.JOGADORES.filter(j => (j.c === r.fr || j.c === r.to) && parecido(j.n, r.p) && j.s === s && Math.abs(j.a - x.a) <= 1);
    if (ja.length) { if (ja.length === 1 && ja[0].c === r.fr) mudou.push(muda(D, F, ja[0], r, true)); continue; }
    const buf = await retrato(r.k, x.retrato); if (!buf) { espera.push(`${r.p} (${r.to}): sem foto de rosto`); continue; }
    const i = Math.max(...D.JOGADORES.map(j => j.i), ...D.SAIRAM.map(j => j.i)) + 1, {q, o} = mede({...x, s});
    D.JOGADORES.push({i, n: r.p, c: r.to, s, p: x.pos, a: x.a, e: x.e, o, f: [0], k: await tons(buf)}); F.push({i, de: null, foto: r.k, q, pele: 0, ...(x.prov && {prov: 1}), neg: {k: r.k, fr: null, to: r.to}}); fs.writeFileSync(foto(i), buf);
    mudou.push(`${r.p}: chega ao ${r.to}, nota ${o}${x.prov ? ' (provisória)' : ''}`);
  }
  // nota provisória: quatro vezes por dia, tenta de novo as fontes completas
  if (new Date().getUTCHours() % 6 === 0 || process.env.PROVISORIAS) for (const f of F.filter(f => f.prov && f.neg).slice(0, 4)) {
    const j = D.JOGADORES.find(j => j.i === f.i), r = R.find(r => r.k === f.neg.k); if (!j || !r) continue;
    const x = await ficha(r, [r.fr, r.to].map(nomeClube), dicas[r.k], m => falou.push(r.p + ', ' + m)); if (x.falha || x.prov) continue;
    const s = setores(x.pos)[0], {q, o} = mede({...x, s}); Object.assign(j, {s, p: x.pos, a: x.a, e: x.e, o}); f.q = q; delete f.prov; mudou.push(`${j.n}: nota ${o}, com os dados completos`);
  }
  for (const f of F) if (!fs.existsSync(foto(f.i)) && f.foto) { const buf = await retrato(f.foto); if (buf) { fs.writeFileSync(foto(f.i), buf); const j = D.JOGADORES.find(j => j.i === f.i); if (j) j.k ||= await tons(buf); } }
  await tiras(D);
  if (JSON.stringify([D, F]) !== antes) { D.V++; confere(D); gravarDados(D); fs.writeFileSync(arqF, JSON.stringify(F)); }
  console.log(mudou.length ? 'Elenco do Leilão mudou:\n  ' + mudou.join('\n  ') : 'Elenco do Leilão: nada novo.'); if (espera.length) console.log('Esperando dados:\n  ' + espera.join('\n  '));
  if (process.env.GITHUB_ACTIONS) { // resumo da rodada: mostra se as fontes estão respondendo, mesmo sem reforço novo
    if (!falou.length) await ficha({p: 'Raphael Veiga', pos: 'Meia'}, ['Palmeiras', 'América'], null, m => falou.push('teste das fontes, ' + m));
    for (const m of falou) console.log('::notice::Leilão: ' + m);
  }
  fs.writeFileSync(path.join(AQUI, 'espera.txt'), espera.sort().join('\n') + '\n');
  // `pele: 0` em fontes.json: tom e rosto do boneco saíram da conta e ainda não foram conferidos com a foto. Conferiu, acerte `k` em dados.js e apague a marca.
  fs.writeFileSync(path.join(AQUI, 'conferir-pele.txt'), F.filter(f => f.pele === 0).map(f => { const j = [...D.JOGADORES, ...D.SAIRAM].find(j => j.i === f.i); return j ? `${j.i} ${j.n} (${j.c}): tom ${j.k[0]}, rosto ${j.k[2]}, foto img/p${j.i}.jpg\n` : ''; }).join(''));
  return {mudou, espera};
}
