// Partidas do Diretor de Futebol que valem para o ranking.
// O servidor embaralha as cartas, faz os sorteios e soma os medidores. O navegador só diz qual lado escolheu,
// então não há número para inventar. As regras são as mesmas do index.html (djNew, djDraw e djChoose).

import {randomInt, randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';

export const DIAS = 30;
const CALMOS = 6, PRESSAO = .03; // DJK0 e DJK1 no site
export const CARTAS = JSON.parse(readFileSync(new URL('./diretor-cartas.json', import.meta.url), 'utf8'));
// Cartas de negociação real: "c" é chegada ao clube, "v" é saída. Os números são os de djCard no site.
const NEGOCIO = {
  c: {l: {e: [10, -12, 9, 0]}, r: {e: [-8, 3, 0, 2]}},
  v: {l: {e: [-6, 12, -9, 0]}, r: {e: [5, -5, 4, -3]}}
};

const misturar = a => { for (let i = a.length - 1; i > 0; i--) { const k = randomInt(i + 1); [a[i], a[k]] = [a[k], a[i]]; } return a; };
const um = a => a[randomInt(a.length)];

/** Confere as até duas negociações reais que o site propõe para a partida: [[código, 'c' ou 'v'], ...]. */
export function negociosOk(l) {
  if (!Array.isArray(l) || l.length > 2) return null;
  const ok = l.every(x => Array.isArray(x) && typeof x[0] === 'string' && /^[\w.-]{1,80}$/.test(x[0]) && (x[1] === 'c' || x[1] === 'v'));
  return ok && new Set(l.map(x => x[0])).size === l.length ? l.map(x => [x[0], x[1]]) : null;
}

function tirar(p) {
  if (p.dia >= DIAS) return p.fm;
  if (p.dia === DIAS - 3) return p.pz;
  const i = p.q.findIndex(x => x[1] <= p.dia);
  if (i >= 0) return p.q.splice(i, 1)[0][0];
  const n = p.neg.find(x => x[0] <= p.dia && !x[3]);
  if (n) { n[3] = 1; return '@' + n[1]; }
  return p.deck.shift() || 'churrasco';
}

/** Partida nova. `vistas` são as cartas que saíram nas últimas partidas: elas vão para o fim do baralho. */
export function novaPartida(negocios = [], vistas = []) {
  const dias = [5 + randomInt(5), 15 + randomInt(5)], velhas = new Set(vistas);
  const deck = misturar(Object.keys(CARTAS).filter(k => !CARTAS[k].x)).sort((a, b) => velhas.has(a) - velhas.has(b));
  const p = {id: randomUUID(), dia: 1, m: [50, 50, 50, 50], deck, q: [], neg: negocios.map(([k, t], i) => [dias[i], k, t, 0]),
    pz: um(['prazo', 'prazo2', 'prazo3']), fm: um(['fim', 'fim2', 'fim3']), vistas, cur: '', ult: null, fim: null};
  p.cur = tirar(p);
  return p;
}

/** Aplica a escolha do dia em `p` e devolve o que o site precisa mostrar. */
export function jogar(p, lado) {
  const carta = p.cur[0] === '@' ? NEGOCIO[p.neg.find(x => '@' + x[1] === p.cur)[2]] : CARTAS[p.cur] || CARTAS.churrasco;
  const o = carta[lado], alt = !!o.alt && randomInt(1e6) / 1e6 >= o.p, s = alt ? o.alt : o;
  const k = 1 + Math.max(0, p.dia - CALMOS) * PRESSAO;
  const dl = s.e.map(v => Math.round(v < 0 ? v * k : v));
  p.m = p.m.map((v, i) => Math.max(0, Math.min(100, v + dl[i])));
  if (s.nx) p.q.push([s.nx[0], p.dia + s.nx[1]]);
  if (CARTAS[p.cur] && !CARTAS[p.cur].x) p.vistas = [...p.vistas.filter(c => c !== p.cur), p.cur].slice(-100);
  const feito = p.dia;
  let z = -1;
  p.m.forEach((v, i) => { if (v <= 0 && (z < 0 || dl[i] < dl[z])) z = i; });
  if (z >= 0) p.fim = {w: 0, z};
  else if (p.dia >= DIAS) p.fim = {w: 1};
  else { p.dia++; p.cur = tirar(p); }
  p.ult = {feito, lado, alt, dl, m: p.m, dia: p.dia, cur: p.cur, fim: p.fim};
  return p.ult;
}

export const nota = m => Math.min(10, Math.round(m.reduce((a, b) => a + b, 0) / 4 * 1.6) / 10);
/** O que uma partida terminada soma no ranking. */
export const resultado = p => ({vitoria: p.fim.w, dias: p.fim.w ? DIAS : p.dia - 1, nota: p.fim.w ? nota(p.m) : 0});
