// Testes dos resultados: node ferramentas/resultados/teste.mjs
import assert from 'node:assert/strict';
import { lerSite } from '../radar/site.mjs';
import { ANO, CLUBES, apurar, meses } from './motor.mjs';

const { FX, CM } = lerSite(), T = FX.map(f => f.k), ID = Object.fromEntries(Object.entries(CLUBES).map(([i, k]) => [k, i]));
const agora = Date.UTC(2027, 1, 1);
const ev = (k, g, a, x = {}) => { const [H, A] = k.split('-'); return { id: k, name: k, date: x.date || '2027-01-28T00:30Z', season: { year: x.ano || ANO },
  status: { type: { name: x.st || 'STATUS_FULL_TIME', completed: x.ok ?? true } },
  competitions: [{ competitors: [{ homeAway: 'away', team: { id: ID[A] }, score: a }, { homeAway: 'home', team: { id: ID[H] }, score: g }] }] }; };
const ap = (e, antes, c = {}) => apurar(e, T, antes, agora, c);

// os 20 clubes do site têm código na fonte
assert.deepEqual(Object.values(CLUBES).sort(), Object.keys(CM).sort());
assert.equal(new Set(T).size, 380);
// encerrado entra com o mandante na frente, mesmo que a fonte liste o visitante primeiro
assert.deepEqual(ap([ev('flu-mir', '2', '1')]).j, { 'flu-mir': [2, 1] });
assert.deepEqual(ap([ev('vas-cor', '0', '0')]).j, { 'vas-cor': [0, 0] });
// em andamento, marcado e adiado não entram
for (const st of ['STATUS_FIRST_HALF', 'STATUS_SCHEDULED', 'STATUS_POSTPONED']) assert.deepEqual(ap([ev('flu-mir', '1', '0', { st, ok: false })]).j, {});
// jogo adiado aparece duas vezes na fonte: vale o que foi jogado, em qualquer ordem
const dup = [ev('flu-mir', '0', '0', { st: 'STATUS_POSTPONED', ok: false }), ev('flu-mir', '3', '1')];
for (const l of [dup, [...dup].reverse()]) assert.deepEqual(ap(l).j, { 'flu-mir': [3, 1] });
// some da fonte: fica. Placar corrigido: troca. Voltou a não encerrado: sai
assert.deepEqual(ap([], { 'flu-mir': [2, 1] }).j, { 'flu-mir': [2, 1] });
assert.deepEqual(ap([ev('flu-mir', '2', '2')], { 'flu-mir': [2, 1] }).j, { 'flu-mir': [2, 2] });
assert.deepEqual(ap([ev('flu-mir', '0', '0', { st: 'STATUS_POSTPONED', ok: false })], { 'flu-mir': [2, 1] }).j, {});
// lixo da fonte não entra e gera aviso
for (const e of [ev('flu-mir', '', '1'), ev('flu-mir', '2', '1', { date: '2027-05-01T00:00Z' }), ev('flu-mir', '2', '1', { st: 'STATUS_CANCELED' })]) { const r = ap([e]); assert.deepEqual(r.j, {}); assert.equal(r.avisos.length, 1); }
{ const e = ev('flu-mir', '2', '1'); e.competitions[0].competitors[0].team.id = '6086'; const r = ap([e]); assert.deepEqual(r.j, {}); assert.equal(r.avisos.length, 1); }
// outra temporada é ignorada; correção à mão vale mais que a fonte
assert.deepEqual(ap([ev('flu-mir', '2', '1', { ano: 2026 })]).j, {});
assert.deepEqual(ap([ev('flu-mir', '2', '1')], {}, { 'flu-mir': [3, 0] }).j, { 'flu-mir': [3, 0] });
// meses consultados
assert.deepEqual(meses(Date.UTC(2026, 11, 21)), ['202701']);
assert.deepEqual(meses(Date.UTC(2027, 1, 1)), ['202701', '202702']);
assert.equal(meses(Date.UTC(2027, 11, 5)).length, 12);
assert.equal(meses(Date.UTC(2028, 0, 5)).length, 12);
assert.deepEqual(meses(Date.UTC(2028, 1, 1)), []);
console.log('Resultados: testes passaram.');
