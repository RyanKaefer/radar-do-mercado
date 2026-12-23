// Testes das regras do gerador, sem rede. Uso: node auto/teste.mjs
import assert from 'node:assert/strict';
import { T, rodada } from '../momentos.mjs';
import { doJogo, citaDois } from './regras.mjs';
import { pronta, procura } from './rodada.mjs';
import { lerSite } from '../../ferramentas/radar/site.mjs';
import { CLUBES } from '../../ferramentas/resultados/motor.mjs';
const g = { h: 'san', a: 'bot', gh: 4, ga: 0, r: 38, quem: 'Everton', data: '2026-12-03T00:30Z' }, q = '2026-12-03T04:00Z';
const vale = (tt, quando = q, j = g) => !!doJogo(j, tt, '', quando, T);
assert(vale('SANTOS 4 X 0 BOTAFOGO | MELHORES MOMENTOS | 38ª RODADA')); assert(doJogo(g, 'Hat-Trick de Everton Cebolinha: Santos 4x0 Botafogo', '', q, T).autor); assert(!doJogo(g, 'SANTOS 4 X 0 BOTAFOGO | MELHORES MOMENTOS', '', q, T).autor);
assert(!vale('BOTAFOGO 2 X 1 SANTOS | MELHORES MOMENTOS'), 'outro placar'); assert(!vale('SANTOS 4 X 0 BOTAFOGO | 19ª RODADA'), 'outra rodada'); assert(!vale('SANTOS 4 X 0 BOTAFOGO', '2026-07-01T00:00Z'), 'vídeo de antes do jogo'); assert(!vale('REACT: Santos 4x0 Botafogo'), 'reação'); assert(!vale('Santos 4x0 Bahia'), 'outro adversário');
// Atlético-MG e Athletico-PR não se confundem
const c = { h: 'bah', a: 'cam', gh: 2, ga: 1, r: 38, quem: 'Kanu', data: g.data }; assert(vale('Bahia 2 x 1 Atlético-MG', q, c)); assert(!vale('Bahia 2 x 1 Athletico-PR', q, c));
assert(citaDois('GOL DO PALMEIRAS! Palmeiras 1x1 Coritiba', T)); assert(!citaDois('Neymar renova com o Santos', T));
// fim de rodada
const J = (n, fim) => Array.from({ length: 10 }, (_, i) => ({ data: '2027-01-28T00:30Z', fim: i < fim })), h = n => Date.parse('2027-01-28T02:30Z') + n * 36e5;
assert(!pronta(J(10, 10), h(5)), 'cedo demais'); assert(pronta(J(10, 10), h(6))); assert(!pronta(J(10, 9), h(10)), 'falta um jogo'); assert(pronta(J(10, 9), h(48)), 'um adiado não trava a rodada'); assert(!pronta(J(10, 7), h(90)));
// um jogo real vira lance certo
const [m] = rodada(1, [{ h: 'san', a: 'pal', gh: 1, ga: 0, data: g.data, verm: [], gols: [{ t: 'h', min: "90'+3'", jog: 'Neymar', pen: true, contra: false }] }]); assert.equal(m.tt, 'Pênalti no último suspiro'); assert.equal(m.quem, 'Neymar');
// ensaio da temporada 2027: a fonte devolve a rodada 1 do calendário do site, com gols, e o gerador monta os dez lances
const COD = Object.fromEntries(Object.entries(CLUBES).map(([id, t]) => [t, id])), R1 = lerSite().FX.filter(f => f.r === 1);
const ensaio = encerrados => async u => {
  if (u.includes('/summary')) { const i = +u.split('event=')[1], h = COD[R1[i].h]; return { keyEvents: Array.from({ length: i % 3 + 1 }, (_, n) => ({ scoringPlay: true, team: { id: h }, clock: { displayValue: `${20 + n * 15}'` }, type: { text: 'Goal' }, participants: [{ athlete: { displayName: 'Jogador ' + n } }] })) }; }
  return { events: u.endsWith('202701') ? R1.map((f, i) => ({ id: i, season: { year: 2027 }, date: '2027-01-28T00:30Z', status: { type: { name: i < encerrados ? 'STATUS_FULL_TIME' : 'STATUS_SCHEDULED' } }, competitions: [{ competitors: [{ homeAway: 'home', team: { id: COD[f.h] }, score: String(i % 3 + 1) }, { homeAway: 'away', team: { id: COD[f.a] }, score: '0' }] }] })) : [] };
};
const achada = await procura(h(7), ensaio(10)); assert.equal(achada.r, 1); assert.equal(achada.M.length, 10); assert.equal(new Set(achada.M.flatMap(m => [m.h, m.a])).size, 20); assert(achada.M.every(m => m.id.startsWith('1-') && m.tx && m.tt)); assert.equal(await procura(h(7), ensaio(9)), null);
console.log('Regras das figurinhas: tudo certo.');
