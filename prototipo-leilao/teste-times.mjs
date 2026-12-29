// Testes do elenco que se atualiza sozinho: node --test prototipo-leilao/teste-times.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {aplica, achaJogador, tons} from './times.mjs';
import {escolhe, linhas, daLista} from './ficha.mjs';
import {lerDados, texto, confere, foto, IMG, NEGROS} from './arquivo.mjs';

const SA = ['gre', 'bah', 'mir', 'nov', 'fla'], j = (i, n, c, s = 'D', a = 25) => ({i, n, c, s, a}), neg = (k, p, fr, to, st = 3, pos = 'Zagueiro', m = 100) => ({k, p, fr, to, st, pos, src: [{st, m}]});
const mundo = () => ({D: {JOGADORES: [j(0, 'Wagner Leonardo', 'gre'), j(1, 'Eduardo', 'mir', 'M', 37), j(2, 'Giorgian de Arrascaeta', 'fla', 'M')], SAIRAM: []}, F: [0, 1, 2].map(i => ({i, de: 'x'}))});

test('anunciado muda de time; encaminhado, não', () => {
  const {D, F} = mundo(); aplica(D, F, [neg('leo', 'Wagner Leonardo', 'gre', 'bah', 2)], SA); assert.equal(D.JOGADORES[0].c, 'gre');
  const R = [neg('leo', 'Wagner Leonardo', 'gre', 'bah', 3, 'Defensor')]; assert.equal(aplica(D, F, R, SA).mudou.length, 1); assert.equal(D.JOGADORES[0].c, 'bah'); assert.deepEqual(F[0].neg, {k: 'leo', fr: 'gre', to: 'bah'});
  assert.deepEqual(aplica(D, F, R, SA), {mudou: [], criar: []}, 'na rodada seguinte não há nada a fazer');
  assert.deepEqual(aplica(D, F, [], SA), {mudou: [], criar: []}, 'notícia antiga que saiu da lista não desfaz nada'); assert.equal(D.JOGADORES[0].c, 'bah');
});
test('desmentido volta para o clube de antes', () => {
  const {D, F} = mundo(), r = neg('leo', 'Wagner Leonardo', 'gre', 'bah'); aplica(D, F, [r], SA); aplica(D, F, [{...r, st: 1}], SA); assert.equal(D.JOGADORES[0].c, 'gre'); assert.equal(F[0].neg, undefined);
  aplica(D, F, [r], SA); aplica(D, F, [], SA, {'leo>bah': 1}); assert.equal(D.JOGADORES[0].c, 'gre');
  const fora = neg('leo', 'Wagner Leonardo', 'gre', 'Porto'); aplica(D, F, [fora], SA); assert.equal(D.SAIRAM.length, 1); assert.equal(D.JOGADORES.length, 2); aplica(D, F, [{...fora, st: 2}], SA); assert.equal(D.SAIRAM.length, 0); assert.equal(D.JOGADORES.length, 3);
});
test('dois negócios do mesmo jogador: vale o mais novo; quem saiu do país e voltou é o mesmo', () => {
  const {D, F} = mundo(), a = neg('w1', 'Wagner Leonardo', 'gre', 'bah', 3, 'Zagueiro', 9000), b = neg('w2', 'Wagner Leonardo', 'bah', 'nov', 3, 'Zagueiro', 50); aplica(D, F, [b, a], SA); assert.equal(D.JOGADORES[0].c, 'nov');
  aplica(D, F, [neg('w3', 'Wagner Leonardo', 'nov', 'Porto')], SA); assert.equal(D.SAIRAM[0].i, 0); const r = aplica(D, F, [neg('w4', 'Wagner Leonardo', 'Porto', 'fla')], SA); assert.equal(r.criar.length, 0); assert.equal(D.JOGADORES.find(x => x.i === 0).c, 'fla');
});
test('nome parecido não troca de pessoa', () => {
  const {D, F} = mundo(), r = aplica(D, F, [neg('edu', 'Carlos Eduardo', 'mir', 'nov', 3, 'Atacante')], SA); assert.equal(D.JOGADORES[1].c, 'mir'); assert.deepEqual(r.criar.map(x => x.k), ['edu']);
  assert.equal(achaJogador(D.JOGADORES, 'Arrascaeta', 'Meia').i, 2); assert.equal(achaJogador([j(0, 'João Silva', 'x'), j(1, 'João Pedro', 'x')], 'João', 'Zagueiro'), null);
  assert.equal(aplica(D, F, [neg('vei', 'Raphael Veiga', 'América', 'fla', 3, 'Meia'), neg('rn', 'Eduardo', 'mir', 'mir')], SA).criar.length, 1, 'renovação não conta');
});
test('busca no Transfermarkt acha a pessoa certa ou ninguém', () => {
  const li = (id, n, clube, pos, a, v) => `<tr class="odd"> <td><table class="inline-table"><tr><td rowspan="2"><img></td><td class="hauptlink"><a title="${n}" href="/x/profil/spieler/${id}">${n}</a></td></tr><tr><td><a title="${clube}" href="/c">${clube}</a></td></tr></table></td><td class="zentriert">${pos}</td><td class="zentriert"><img></td><td class="zentriert">${a}</td><td class="rechts hauptlink">${v}</td></tr>`;
  const L = linhas(li(1, 'Thiaguinho', 'Portuguesa', 'MC', 29, '-') + li(2, 'Thiaguinho', 'CRB', 'PD', 25, '€1.20mi') + li(3, 'Raphael Veiga', 'CF América', 'MEI', 31, '€5.00mi') + li(4, 'Kaká', 'Fim de carreira', 'MEI', 44, '-'));
  assert.deepEqual(L.map(x => [x.id, x.a, x.valor]), [['1', 29, false], ['2', 25, true], ['3', 31, true], ['4', 44, false]]);
  assert.equal(escolhe(L, {p: 'Thiaguinho', pos: 'Atacante'}, ['CRB', 'Juventude']).id, '2'); assert.equal(escolhe(L, {p: 'Raphael Veiga', pos: 'Meia'}, ['Flamengo']).id, '3', 'nome completo, único');
  assert.equal(escolhe(L, {p: 'Thiaguinho', pos: 'Atacante'}, ['Santos']), null, 'nome curto sem o clube não serve'); assert.equal(escolhe(L, {p: 'Kaká', pos: 'Atacante'}, ['Vila Nova']), null, 'aposentado');
});
test('busca na ESPN só aceita nome idêntico no clube certo', () => {
  const L = [['Edenilson', '1', 'Botafogo'], ['Edenilson', '2', 'Vitória'], ['Edenilson Mezquita', '3', 'Botafogo']].map(([displayName, id, t]) => ({displayName, id, teamRelationships: [{displayName: t}]}));
  assert.equal(daLista(L, {p: 'Edenílson'}, ['Botafogo', 'Juventude']), '1'); assert.equal(daLista(L, {p: 'Edenilson'}, ['Santos']), null); assert.equal(daLista([], {p: 'X'}, ['Y']), null);
});
test('elenco no ar está inteiro', () => {
  const tx = fs.readFileSync(new URL('./dados.js', import.meta.url), 'utf8'), D = lerDados(tx); confere(D); assert.equal(texto(D), tx, 'o arquivo é o que o programa grava');
  for (const [c, C] of Object.entries(D.CLUBES)) { const l = [...D.JOGADORES, ...D.SAIRAM].filter(x => x.c === c); assert.ok(fs.existsSync(`${IMG}/${C.r}.jpg`), c); assert.equal(C.nf, l.length); assert.deepEqual(l.map(x => x.f[0]).sort((a, b) => a - b), l.map((_, i) => i)); }
  const F = JSON.parse(fs.readFileSync(new URL('./fontes.json', import.meta.url), 'utf8')); assert.equal(new Set(F.map(f => f.i)).size, D.JOGADORES.length + D.SAIRAM.length); assert.equal(fs.readdirSync(IMG).filter(f => /^p/.test(f)).length, F.length); assert.ok(F.every(f => fs.statSync(foto(f.i)).size > 2000));
  assert.throws(() => confere({...D, JOGADORES: D.JOGADORES.slice(0, 300)})); assert.throws(() => confere({...D, JOGADORES: [...D.JOGADORES, {...D.JOGADORES[0], i: 99999}]}));
});
// Regra do Ryan (29/12/2026): jogador negro nunca pode ter boneco branco.
test('jogador negro nunca ganha boneco branco', async () => {
  const D = lerDados(), escuros = D.JOGADORES.filter(j => j.k[0] >= 4); assert.ok(escuros.length > 100); assert.ok([...D.JOGADORES, ...D.SAIRAM].every(j => j.k[0] < 4 || NEGROS.includes(j.k[2])));
  assert.throws(() => confere({...D, JOGADORES: D.JOGADORES.map(j => j === escuros[0] ? {...j, k: [j.k[0], j.k[1], 0]} : j)}), /recusado/);
  for (const j of escuros) assert.ok(NEGROS.includes((await tons(fs.readFileSync(foto(j.i))))[2]), `${j.n}: a conta de reforço novo daria rosto branco`);
});
