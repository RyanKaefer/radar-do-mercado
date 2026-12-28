// Elenco do Leilão do Brasileirão, a partir dos elencos, fotos e negócios do próprio site.
//   node prototipo-leilao/gerar.mjs times   (roda sozinho a cada rodada do Radar: ver times.mjs)
//   node prototipo-leilao/gerar.mjs notas   (recalcula as notas de todos; só quando a régua ou os valores de mercado mudarem)
// Nota = valor de mercado corrigido pela idade e pelo quanto jogou em 2026 (e gols/assistências de quem
// ataca), comparado com os outros. É a mesma régua para todo mundo: nenhum jogador é ajustado à mão.
// O mercado paga o futuro: por isso o valor de quem é novo é descontado, e o de veterano que segue jogando, aumentado.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {lerDados, gravarDados, confere} from './arquivo.mjs';
import {times} from './times.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.resolve(AQUI, '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const L = ler('index.html').split('\n');
const EF = new Function(L.find(l => l.startsWith('const EF=')) + ';return EF')();
const w = {};
new Function('window', ler('dados/radar-auto.js'))(w);
const ini = L.findIndex(l => l.startsWith('const C=[')), fim = L.findIndex(l => l.startsWith('const FX='));
const {C, R} = new Function('window', L.slice(ini, fim + 1).join('\n') + ';return {C,R}')({RADAR_AUTO: w.RADAR_AUTO});
const FIG = {};
new Function('window', ler('prototipo-figurinhas/clubes.js'))(FIG);
const SERIE_A = FIG.FIG.serieA;

// O mesmo jogador com nome diferente no Transfermarkt e no site do clube
const APELIDO = {
  pal: {'jose manuel lopez': 'flaco lopez'}, flu: {'luciano acosta': 'lucho acosta'}, bah: {'cristian olivera': 'kike olivera'},
  vas: {'jose luis rodriguez': 'puma rodriguez'}, san: {'gabriel barbosa': 'gabigol', miguelito: 'miguel terceros'}, cap: {leo: 'leo pele'}
};
const NOME = {'flaco lopez': 'Flaco López', 'lucho acosta': 'Lucho Acosta', 'kike olivera': 'Kike Olivera', 'puma rodriguez': 'Puma Rodríguez', gabigol: 'Gabigol', 'leo pele': 'Léo Pelé'};
const reta = (x, l) => { const i = l.findIndex(p => x <= p[0]); if (i < 1) return (i ? l.at(-1) : l[0])[1]; const [a, u] = l[i - 1], [b, v] = l[i]; return u + (v - u) * (x - a) / (b - a); };
// quanto multiplicar o valor de mercado para comparar com quem tem de 25 a 28 anos (goleiro envelhece dois anos depois)
const IDADE = [[17, .3], [19, .42], [21, .6], [23, .82], [25, 1], [28, 1], [30, 1.5], [32, 2.5], [34, 4.2], [36, 7], [38, 10]];
const setor = p => /goleiro/i.test(p) ? 'G' : /zagueiro|lateral/i.test(p) ? 'D' : /volante|meia|meio/i.test(p) ? 'M' : 'A';
const POS = {'Lateral Esq.': 'Lateral-esquerdo', 'Lateral Dir.': 'Lateral-direito', 'Meia Ofensivo': 'Meia', 'Meia Central': 'Meio-campista', 'Seg. Atacante': 'Atacante'};

// Minutos, gols e assistências de 2026
const MIN = {}, TOT = {}, GA = {};
for (const l of ler('projecao/minutos-2026.txt').split('\n')) {
  const m = l.match(/^([a-z]+)=(.*)/);
  if (!m || m[1] === 'les' || m[1] === 'hist') continue;
  if (m[1] === 'ga') { for (const x of m[2].split(',')) { const [id, g, a] = x.split(':'); GA[id] = (GA[id] || 0) + +g + +a; } continue; }
  for (const r of m[2].split('|')) { const [n, id, t] = r.split('~'); (MIN[m[1]] ||= {})[norm(n)] = id; TOT[id] = (TOT[id] || 0) + (+t || 0); }
}
const acha = (keys, a) => {
  if (keys.includes(a)) return a;
  const A = a.split(/[ -]/), c = keys.filter(x => { const X = x.split(/[ -]/); return X.every(t => A.includes(t)) || A.every(t => X.includes(t)); });
  return c.length === 1 ? c[0] : null;
};

/** O que a nota compara: o valor corrigido pela idade, pelo quanto jogou no ano e por gols e assistências. ga = null: não se sabe. */
const regua = ({s, pos, a, v, min, ga}) => {
  const jogou = Math.min(1, min / 3500), jI = reta(s === 'G' && a > 28 ? Math.max(28, a - 2) : a, IDADE), ajI = jI > 1 ? 1 + (jI - 1) * jogou : jI;
  let prod = 1;
  if (ga != null && (s === 'A' || pos === 'Meia')) { const ref = /Centro|Seg/.test(pos) ? .45 : s === 'A' ? .33 : .41; prod = Math.min(2.2, Math.max(.45, (((ga + ref * 600 / 90) / ((min + 600) / 90)) / ref) ** (s === 'A' ? 2.2 : 1.6))); }
  return Math.log(v * ajI * (.55 + .45 * jogou) * prod + .2);
};
const lista = [], JOG = {};
for (const l of ler('projecao/valores-tm.txt').split('\n')) {
  const m = l.match(/^([a-z]{3})=(.*)/);
  if (m?.[1] === 'jog') for (const r of m[2].split('|')) { const [k, , clube, pos, v, a] = r.split(';'); JOG[k] = {clube, pos: pos === '?' ? null : POS[pos] || pos, v: +v || null, a: +a || null}; }
  if (!m || !EF[m[1]] || !SERIE_A.includes(m[1])) continue;
  const c = m[1], keys = Object.keys(EF[c].m), usados = new Set();
  for (const reg of m[2].split('|')) {
    let [n, pos, v, id] = reg.split(';'); v = +v; id = +id;
    if (v >= 40 || (v === 25 && id >= 33)) v /= 1000;
    const a = norm(n), k = acha(keys, APELIDO[c]?.[a] || a);
    if (!k || usados.has(k)) continue; // sem foto oficial, fica fora
    usados.add(k);
    const mid = MIN[c]?.[a], min = mid ? TOT[mid] : 0;
    if (!v || min < 300) continue;     // só quem jogou de verdade em 2026
    const s = setor(pos);
    lista.push({n: NOME[k] || n, k, s, pos: POS[pos] || pos, q: regua({s, pos: POS[pos] || pos, a: id, v, min, ga: GA[mid] || 0}), de: c});
  }
}
// Metade da nota compara com todos, metade com quem joga no mesmo setor (goleiro vale menos no mercado)
const est = v => { const m = v.reduce((a, b) => a + b, 0) / v.length; return [m, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)]; };
// Seleções do Brasileirão 2026, eleitas em 03/12/2026: Prêmio Futebol do Brasil (CBF) e Bola de Prata (ESPN). Quem trocou de clube fica com o de 2026.
const ELEITOS = {gre: ['Weverton'], pal: ['Carlos Miguel', 'Agustín Giay', 'Gustavo Gómez', 'Marlon Freitas'], fla: ['Léo Pereira', 'Jorginho', 'Giorgian de Arrascaeta', 'Samuel Lino', 'Pedro'],
  bah: ['Luciano Juba'], flu: ['Martinelli'], cru: ['Matheus Pereira'], cap: ['Kevin Viveros']};
const eleito = p => ELEITOS[p.de]?.includes(p.n);
/** A nota de cada valor da régua, comparada com a lista l. */
function escala(l) {
  const [mt, dt] = est(l.map(p => p.q)), porS = Object.fromEntries(['G', 'D', 'M', 'A'].map(s => [s, est(l.filter(p => p.s === s).map(p => p.q))]));
  return p => { const z = .5 * (p.q - mt) / dt + .5 * (p.q - porS[p.s][0]) / porS[p.s][1]; return Math.round(Math.max(58, 74 + 22 * Math.tanh(7.8 * z / 22))); };
}
function notas(l) {
  const e = escala(l); for (const p of l) p.o = e(p);
  // eleito o melhor da posição fica 2 acima do melhor não eleito dela; o teto de 90 não deixa o prêmio inflar o topo
  const melhor = {}; for (const p of l) if (!eleito(p)) melhor[p.pos] = Math.max(melhor[p.pos] || 0, p.o);
  for (const p of l) if (eleito(p)) p.o = Math.max(p.o, Math.min(90, (melhor[p.pos] || 0) + 2));
  const falta = Object.entries(ELEITOS).flatMap(([c, n]) => n.filter(n => !l.some(p => p.de === c && p.n === n))); if (falta.length) console.log('Eleito fora da lista (nome mudou ou saiu da Série A):', falta.join(', '));
}
const D = lerDados(), F = JSON.parse(fs.readFileSync(path.join(AQUI, 'fontes.json'), 'utf8')), fonte = Object.fromEntries(F.map(f => [f.i, f]));
// quem já estava num clube da Série A em 2026 é a base da comparação; quem chegou depois é medido contra ela
const todos = [...D.JOGADORES, ...D.SAIRAM], daCasa = todos.filter(j => fonte[j.i].de), base = daCasa.map(j => lista.find(p => p.n === j.n && p.de === fonte[j.i].de));
const sem = daCasa.filter((_, k) => !base[k]); if (sem.length) throw new Error('Sem dados para: ' + sem.map(j => j.n).join(', '));
if (process.argv[2] === 'notas') {
  notas(base); daCasa.forEach((j, k) => (j.o = base[k].o)); const e = escala(base);
  for (const j of todos) if (!fonte[j.i].de) j.o = e({s: j.s, q: fonte[j.i].q});
  D.V++; confere(D); gravarDados(D); console.log(todos.length, 'notas refeitas');
} else if (process.argv[2] === 'times') {
  // sem valor de mercado: um pouco abaixo do meio da tabela do setor
  const meio = s => { const l = base.filter(p => p.s === s).map(p => p.q).sort((a, b) => a - b); return l[Math.floor(l.length * .35)]; };
  const e = escala(base), nomes = Object.fromEntries(C.map(c => [c.id, c.n]));
  await times({R, serieA: SERIE_A, nomeClube: c => nomes[c] || (c?.length > 3 ? c : ''), dicas: JOG, fora: w.RADAR_AUTO?.fora || {}, mede: x => { const q = x.v ? regua(x) : meio(x.s); return {q: +q.toFixed(3), o: e({s: x.s, q})}; }});
} else console.log('Use: gerar.mjs times | gerar.mjs notas');
