// Mantém o elenco do Leilão em dia sozinho, a cada rodada do Radar (.github/workflows/radar.yml):
//   node prototipo-leilao/gerar.mjs times
// Só negócio ANUNCIADO no Radar (st 3) mexe no jogo:
//   entre clubes da Série A: o jogador muda de time;  para fora: sai do leilão;  de fora: entra, com nota pela mesma régua dos outros.
// Se o Radar desmentir o negócio, o jogador volta para onde estava.
import fs from 'node:fs';
import path from 'node:path';
import {mesmoClube} from '../ferramentas/radar/foto.mjs';
import {rostos} from '../ferramentas/radar/rosto.mjs';
import {AQUI, RAIZ, sharp, foto, lerDados, gravarDados, tiras, confere} from './arquivo.mjs';

export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const partes = s => norm(s).split(/[ -]+/).filter(Boolean);
export const parecido = (a, b) => { const A = partes(a), B = partes(b); return A.every(x => B.includes(x)) || B.every(x => A.includes(x)); };
/** Setores possíveis pela posição que o Radar escreve ("Jogador" não diz nada). */
export const setores = p => /goleiro/i.test(p) ? 'G' : /zagueiro|lateral|defensor/i.test(p) ? 'D' : /meia-atacante/i.test(p) ? 'MA' : /volante|meia|meio/i.test(p) ? 'M' : /atacante|ponta|centro/i.test(p) ? 'A' : 'GDMA';
// quem joga na beirada aparece ora como meia, ora como atacante, ora como lateral: só briga de verdade elimina
const briga = (s, p) => { const t = setores(p); return !t.includes(s) && ((s === 'G') !== (t === 'G') || (s === 'A' && t === 'D') || (s === 'D' && t === 'A')); };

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

// ---------- quem chega de fora: idade, valor e jogos do Transfermarkt; sem ele, o que já está em projecao/valores-tm.txt
const UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9'};
const pega = async (u, como) => { const r = await fetch(u, {headers: UA, signal: AbortSignal.timeout(12_000)}); if (!r.ok) throw new Error(r.status + ' ' + new URL(u).host); return r[como](); };
const API = 'https://tmapi-alpha.transfermarkt.technology/player/';
const SIGLA = {GOL: 'G', ZAG: 'D', LE: 'D', LD: 'D', VOL: 'M', MC: 'M', MEI: 'M', ME: 'M', MD: 'M', PE: 'A', PD: 'A', SA: 'A', CA: 'A'};
// pelo número, porque o nome da posição muda com o idioma da resposta
export const POSICAO = {1: 'Goleiro', 2: 'Zagueiro', 3: 'Zagueiro', 4: 'Lateral-esquerdo', 5: 'Lateral-direito', 6: 'Volante', 7: 'Meio-campista', 8: 'Meio-campista', 9: 'Meio-campista', 10: 'Meia', 11: 'Ponta-Esquerda', 12: 'Ponta-Direita', 13: 'Centroavante', 14: 'Centroavante'};
export function linhas(html) {
  return [...html.replace(/\s+/g, ' ').matchAll(/<tr class="(?:odd|even)"> ?<td><table class="inline-table">(.*?)<\/table><\/td>(.*?)<\/tr>/g)].filter(m => /profil\/spieler/.test(m[1])).map(m => {
    const z = [...m[2].matchAll(/<td class="zentriert">([^<]*)<\/td>/g)].map(x => x[1]);
    return {id: m[1].match(/profil\/spieler\/(\d+)/)[1], n: m[1].match(/title="([^"]+)" href="[^"]*profil\/spieler/)?.[1] || '', clube: m[1].match(/<tr><td>(?:<a[^>]*>)?([^<]*)/)?.[1] || '', pos: z[0], a: +z[1] || null, valor: /\d/.test(m[2].match(/hauptlink">([^<]*)/)?.[1] || '')};
  });
}
/** A pessoa certa na busca: o clube tem de bater. Sem isso, só nome completo idêntico, único em atividade, com valor de mercado e na mesma posição. */
export function escolhe(L, r, clubes, dica) {
  const vivos = L.filter(x => !/fim de carreira|^-+$/i.test(x.clube) && parecido(x.n, r.p) && !(SIGLA[x.pos] && briga(SIGLA[x.pos], r.pos)));
  const doClube = vivos.filter(x => clubes.some(c => c && mesmoClube(c, x.clube)) || (dica?.a && x.a && Math.abs(x.a - dica.a) <= 1 && mesmoClube(dica.clube, x.clube)));
  const um = l => l.length === 1 ? l[0] : l.filter(x => norm(x.n) === norm(r.p)).length === 1 ? l.find(x => norm(x.n) === norm(r.p)) : null;
  if (doClube.length) return um(doClube);
  const iguais = vivos.filter(x => norm(x.n) === norm(r.p)); return partes(r.p).length > 1 && iguais.length === 1 && iguais[0].valor ? iguais[0] : null;
}
const DO_RADAR = {Atacante: 'Centroavante', Defensor: 'Zagueiro', 'Meia-atacante': 'Meia'};
export async function ficha(r, clubes, dica, pula) {
  let falha = 'não achei no Transfermarkt', rede = false;
  if (!pula) try {
    const x = escolhe(linhas(await pega('https://www.transfermarkt.com.br/schnellsuche/ergebnis/schnellsuche?query=' + encodeURIComponent(r.p), 'text')), r, clubes, dica);
    if (x) {
      const d = (await pega(API + x.id, 'json')).data, ano = String(new Date().getUTCMonth() < 6 ? new Date().getUTCFullYear() - 1 : new Date().getUTCFullYear()); let min = 0, ga = 0;
      // conta a última temporada cheia: até junho, a do ano passado
      for (const g of (await pega(API + x.id + '/performance-game', 'json')).data.performance) if (g.gameInformation.date?.dateTimeUTC?.startsWith(ano)) { const s = g.statistics; min += s.playingTimeStatistics.playedMinutes || 0; ga += (s.goalStatistics.goalsScoredTotal || 0) + (s.goalStatistics.assists || 0); }
      const pos = POSICAO[d.attributes?.position?.id], a = d.lifeDates?.age;
      if (pos && a) return {pos, a, v: (d.marketValueDetails?.current?.value || 0) / 1e6 || .15, min, ga, e: d.nationalityDetails?.nationalities?.nationalityId === 26 ? 0 : 1, retrato: /default/.test(d.portraitUrl || 'default') ? null : d.portraitUrl};
      falha = 'cadastro incompleto no Transfermarkt';
    }
  } catch (e) { falha = 'Transfermarkt não respondeu (' + e.message + ')'; rede = true; }
  if (dica?.a && dica.pos) return {pos: dica.pos, a: dica.a, v: dica.v || .15, min: 1800, ga: null, e: 0, retrato: null, rede};
  // o Transfermarkt respondeu e não tem o jogador (veio de liga pequena): vale a idade e a posição que o Radar leu nas matérias
  const pos = DO_RADAR[r.pos] || (/^(Goleiro|Zagueiro|Lateral-esquerdo|Lateral-direito|Volante|Meio-campista|Meia|Centroavante)$/.test(r.pos) ? r.pos : null), a = r.age || dica?.a;
  if (!rede && !pula && pos && a > 15) return {pos, a, v: dica?.v || .15, min: 1800, ga: null, e: 0, retrato: null};
  return {falha, rede};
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
const TOM = [205, 184, 163, 141, 120, 99, 80, 62], lum = p => .3 * p[0] + .59 * p[1] + .11 * p[2];
/** Tom de pele e cor do cabelo do boneco 3D, com a mesma conta de rostos.py. */
export async function tons(buf) {
  const d = await sharp()(buf).resize(96, 96).removeAlpha().raw().toBuffer(), px = (x, y) => [d[(y * 96 + x) * 3], d[(y * 96 + x) * 3 + 1], d[(y * 96 + x) * 3 + 2]], area = (x0, x1, y0, y1) => { const l = []; for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) l.push(px(x, y)); return l.sort((a, b) => lum(a) - lum(b)); };
  const r = area(38, 58, 30, 50), L = lum(r[Math.floor(r.length * .72)]), pele = TOM.map((t, i) => [Math.abs(L - t), i]).sort((a, b) => a[0] - b[0])[0][1];
  const fundo = px(4, 6); let topo = 12; for (let y = 2; y < 40; y++) if (px(48, y).reduce((s, v, k) => s + Math.abs(v - fundo[k]), 0) > 60) { topo = y; break; }
  const c = area(42, 55, topo + 2, topo + 7), h = c[c.length >> 1], l = lum(h), mx = Math.max(...h), sat = mx ? (mx - Math.min(...h)) / mx : 0;
  return [pele, l > L * .86 && l > 70 ? (sat < .16 ? '#d9d4ca' : l > L * 1.12 ? '#cfae72' : '') : l < 52 ? '#17120f' : l < 92 ? '#33231a' : '#5e4027'];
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
  let mudo = 0; // site fora do ar: não insiste a rodada inteira, tenta de novo na próxima
  for (const r of criar) {
    if (mudo > 2 && !dicas[r.k]?.a) { espera.push(`${r.p} (${r.to}): Transfermarkt não respondeu`); continue; }
    const x = await ficha(r, [r.fr, r.to].map(nomeClube), dicas[r.k], mudo > 2); if (x.rede) mudo++; if (x.falha) { espera.push(`${r.p} (${r.to}): ${x.falha}`); continue; }
    // com a idade e a posição na mão, dá para reconhecer quem já estava no jogo com o nome escrito de outro jeito
    const s = setores(x.pos)[0], ja = D.JOGADORES.filter(j => (j.c === r.fr || j.c === r.to) && parecido(j.n, r.p) && j.s === s && Math.abs(j.a - x.a) <= 1);
    if (ja.length) { if (ja.length === 1 && ja[0].c === r.fr) mudou.push(muda(D, F, ja[0], r, true)); continue; }
    const buf = await retrato(r.k, x.retrato); if (!buf) { espera.push(`${r.p} (${r.to}): sem foto de rosto`); continue; }
    const i = Math.max(...D.JOGADORES.map(j => j.i), ...D.SAIRAM.map(j => j.i)) + 1, {q, o} = mede({...x, s});
    D.JOGADORES.push({i, n: r.p, c: r.to, s, p: x.pos, a: x.a, e: x.e, o, f: [0], k: await tons(buf)}); F.push({i, de: null, foto: r.k, q, neg: {k: r.k, fr: null, to: r.to}}); fs.writeFileSync(foto(i), buf);
    mudou.push(`${r.p}: chega ao ${r.to}, nota ${o}`);
  }
  for (const f of F) if (!fs.existsSync(foto(f.i)) && f.foto) { const buf = await retrato(f.foto); if (buf) { fs.writeFileSync(foto(f.i), buf); const j = D.JOGADORES.find(j => j.i === f.i); if (j) j.k ||= await tons(buf); } }
  await tiras(D);
  if (JSON.stringify([D, F]) !== antes) { D.V++; confere(D); gravarDados(D); fs.writeFileSync(arqF, JSON.stringify(F)); }
  console.log(mudou.length ? 'Elenco do Leilão mudou:\n  ' + mudou.join('\n  ') : 'Elenco do Leilão: nada novo.'); if (espera.length) console.log('Esperando dados:\n  ' + espera.join('\n  '));
  if (process.env.GITHUB_ACTIONS) { // aparece no resumo da rodada: sem o Transfermarkt, reforço de fora fica esperando
    const x = await ficha({p: 'Raphael Veiga', pos: 'Meia'}, ['Palmeiras', 'América'], null); console.log(x.a ? `::notice::Leilão: Transfermarkt respondeu (${x.min} minutos)` : '::warning::Leilão: ' + x.falha);
  }
  fs.writeFileSync(path.join(AQUI, 'espera.txt'), espera.sort().join('\n') + '\n');
  return {mudou, espera};
}
