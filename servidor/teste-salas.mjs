// Testes da sala online do Chapéu: node --test servidor/teste-salas.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {criarSalas, muda} from './salas.mjs';
import {criarLimites} from './app.mjs';
import {REGRAS, origem, copia} from './copiar-chapeu.mjs';
import {podeFeira} from './chapeu/motor.js';
import {criarElenco, lerElenco} from './elenco.mjs';

class Erro extends Error { constructor(s, m, e) { super(m); this.status = s; this.extra = e; } }
export const aplica = (a, m) => { for (const k of m.x || []) delete a[k]; Object.assign(a, structuredClone(m.s || {})); for (const k in m.d || {}) aplica(a[k], m.d[k]); return a; };
const chave = n => String(n).padStart(32, 'a');
function mesa(o = {}) {
  let t = 0; const s = criarSalas({Erro, lim: criarLimites(), ipDe: () => 'x', relogio: () => t, ligado: false, ...o}), rota = s.rotas['POST /sala'];
  const manda = (k, partes, corpo = {}) => rota({req: {}, partes: ['sala', ...partes], corpo: {k: chave(k), v: 1, ...corpo}});
  async function liga(k, cod) { // uma pessoa de mentira, que monta o estado só com o que chega
    const p = {linhas: 0, bytes: 0, c: null, p: null, ev: [], ouve: {}}, res = {writeHead() {}, write(l) { p.linhas++; p.bytes += l.length; const m = JSON.parse(l); p.a = m.a; if (m.c) p.c = m.c; if (m.d) aplica(p.c, m.d); if (m.e) p.ev.push(...m.e); if (m.p) p.p = m.p; }, end() { p.ouve.close?.(); }, on(e, f) { p.ouve[e] = f; }, writableLength: 0};
    p.cai = () => p.ouve.close(); (await manda(k, [cod, 'fluxo']))(res, null, {}); return p;
  }
  return {s, manda, liga, passa(ms) { for (const fim = t + ms; t < fim;) { t += 50; s.vez(); } }, acao: (k, cod, a) => manda(k, [cod, 'acao'], {a}).then(r => r.ok)};
}

test('sala: as regras copiadas são as mesmas do jogo', {skip: !existsSync(origem('motor.js'))}, () => {
  for (const f of REGRAS) assert.equal(readFileSync(copia(f), 'utf8'), readFileSync(origem(f), 'utf8').replace(/\r\n/g, '\n'), f + ' mudou: rode node servidor/copiar-chapeu.mjs');
});

test('sala: a mudança mandada refaz o retrato inteiro', () => {
  const casos = [[{a: 1, b: {c: [1, 2]}}, {a: 1, b: {c: [1, 2, 3]}, d: null}], [{a: [1, 2, 3]}, {a: [9]}], [{a: {b: 1}}, {a: null}], [{a: null}, {a: {b: {c: 1}}}], [{a: [{x: 1}, {x: 2}]}, {a: [{x: 1}, {x: 3, y: 1}]}], [{a: 1, b: 2}, {b: 2}]];
  for (const [a, b] of casos) assert.deepEqual(aplica(structuredClone(a), JSON.parse(JSON.stringify(muda(a, b)))), b);
  assert.equal(muda({a: [1, {b: 2}]}, {a: [1, {b: 2}]}), null);
});

test('sala: entra, muda a mesa, tira gente e passa o comando', async () => {
  const m = mesa(), {cod} = await m.manda(1, [], {nome: 'Ana', esc: 'gre', tat: '4-4-2', n: 4});
  await assert.rejects(m.manda(2, [cod, 'entra'], {nome: 'puta'}), e => e.status === 400);
  await assert.rejects(m.manda(2, ['ZZZZZ', 'entra'], {}), e => e.status === 404);
  await assert.rejects(m.manda(2, [cod, 'fluxo']), e => e.status === 403);
  await m.manda(2, [cod.toLowerCase(), 'entra'], {nome: 'Ana', esc: 'gre', tat: 'xx'});
  const a = await m.liga(1, cod), b = await m.liga(2, cod); m.passa(200);
  assert.deepEqual(b.c.gente.map(p => p.nome), ['Ana', 'Ana 2']); assert.notEqual(b.c.gente[1].esc, 'gre'); assert.equal(b.c.gente[1].tat, '4-3-3');
  assert.ok(!JSON.stringify([a.c, b.c, a.p, b.p]).includes(chave(1)), 'o segredo de um não pode ir para ninguém');
  assert.equal(await m.acao(2, cod, {tipo: 'comecar'}), false); assert.equal(await m.acao(2, cod, {tipo: 'tira', id: 1}), false);
  for (let i = 3; i <= 8; i++) await m.manda(i, [cod, 'entra'], {nome: 'P' + i}); m.passa(100);
  assert.equal(a.c.mesa, 8); await assert.rejects(m.manda(9, [cod, 'entra'], {}), e => e.status === 409);
  assert.equal(new Set(a.c.gente.map(p => p.esc)).size, 8);
  assert.equal(await m.acao(1, cod, {tipo: 'tira', id: 3}), true); await assert.rejects(m.manda(3, [cod, 'entra'], {}), e => e.status === 403);
  a.cai(); m.passa(26_000); assert.equal(b.c.dono, 2, 'dono que caiu passa o comando');
  b.cai(); m.passa(41 * 60_000); assert.equal(m.s.salas.size, 0, 'sala vazia é apagada');
});

// Joga a noite inteira com `h` pessoas; cada uma decide só com o que recebeu
const SEM_LIMITE = {estourou: () => false, contar() {}}; // o relógio do teste anda mais rápido que o do limite de toques
async function noite(h, n, {cai} = {}) {
  const m = mesa({lim: SEM_LIMITE}), {cod} = await m.manda(1, [], {nome: 'P1', n}); for (let i = 2; i <= h; i++) await m.manda(i, [cod, 'entra'], {nome: 'P' + i});
  const G = []; for (let i = 1; i <= h; i++) G.push(await m.liga(i, cod)); m.passa(100);
  assert.equal(await m.acao(1, cod, {tipo: 'comecar'}), true); m.passa(100);
  const sala = m.s.salas.get(cod), jan = {props: 0, vit: 0}, fases = new Set(), lances = {}; let passos = 0;
  while (sala.S.fase !== 'fim' && passos++ < 40_000) {
    m.passa(100); const S = sala.S; fases.add(S.fase);
    if (cai && passos === 300) G[1].cai();
    for (let i = 0; i < h; i++) { const g = G[i], J = g.c.jogo, l = g.p.lugar, k = i + 1; if (cai && i === 1 && passos >= 300) continue;
      if (J.camp) { const v = J.camp.jogos.find(x => x.a === l || x.b === l); if (v?.lance && J.fase === 'jogo') (lances[l] ||= new Set()).add(J.camp.r + '-' + v.lance.n); }
      if (J.fase === 'missao' && !g.p.missao) assert.ok(await m.acao(k, cod, {tipo: 'missao', id: g.p.opcoes[0]}));
      else if (J.fase === 'lance' && Math.random() < .12) { const L = J.lote; await m.acao(k, cod, L.tipo === 'cegas' ? {tipo: 'envelope', v: 9, n: L.n} : L.tipo === 'queda' ? {tipo: Math.random() < .1 ? 'pega' : 'x', n: L.n} : L.lance < 14 ? {tipo: 'lance', v: L.lance + 1, n: L.n} : {tipo: 'passar', n: L.n}); }
      else if (J.fase === 'martelo' && J.lote.podem?.includes(l) && Math.random() < .02) await m.acao(k, cod, {tipo: 'chapeu', n: J.lote.n});
      else if (J.fase === 'trocas') {
        assert.ok((g.p.props || []).every(p => p.de === l || p.para === l), 'proposta dos outros vazou'); assert.ok(!('props' in J.jan) && J.t.every(t => !('sai' in t)));
        const recebi = g.p.props.find(p => p.para === l); if (recebi && Math.random() < .3) await m.acao(k, cod, {tipo: Math.random() < .5 ? 'aceitar' : 'recusar', n: recebi.n});
        else if (Math.random() < .05) { const o = (l + 1) % J.t.length, x = J.t[l].time[0], X = S.t[l].time.find(a => a.j.i === x[0]), y = S.t[o].time.find(a => a.j.s === X.j.s); if (await m.acao(k, cod, {tipo: 'propor', para: o, da: x[0], quer: y.j.i, din: 3})) jan.props++; }
        else if (Math.random() < .02 && await m.acao(k, cod, {tipo: 'vitrine', j: J.t[l].time[1][0]})) jan.vit++;
        else if (S.agora > sala.prazo - 30_000 && !g.c.prontos.includes(l)) await m.acao(k, cod, {tipo: 'segue'});
      }
      else if (['missoes', 'pre', 'pos'].includes(J.fase) && !g.c.prontos.includes(l)) await m.acao(k, cod, {tipo: 'segue'});
      else if (J.fase === 'feira' && J.feira.vez === l) await m.acao(k, cod, {tipo: 'feira', j: podeFeira(S)[0].i});
      else if (J.fase === 'penalti' && !J.pen.res && [J.pen.bate, J.pen.pega].includes(l)) await m.acao(k, cod, {tipo: 'penalti', l: 1});
      // o que não pode vazar
      if (passos % 40 === 0 && J.t[0].missao === undefined) { const t = JSON.stringify(g.c); assert.ok(!/"opcoes"|"envios"|"reserva"|"sobra"/.test(t)); assert.ok(J.t.every(x => !('res' in x))); }
    }
  }
  assert.equal(sala.S.fase, 'fim'); m.passa(200);
  return {m, cod, G, sala, fases, lances, jan, min: sala.S.agora / 60000};
}
test('sala: noite inteira com 3 pessoas e 1 bot', async () => {
  const {m, cod, G, sala, lances, jan, min} = await noite(3, 4), S = sala.S; assert.ok(jan.props > 0 && jan.vit > 0 && S.jan.trocas.length > 0); assert.ok(G[0].c.jogo.camp.jogos.every(g => !g.pausa));
  for (const g of G) { assert.equal(g.c.jogo.fase, 'fim'); assert.equal(g.c.jogo.camp.campeao, S.camp.campeao); assert.equal(g.c.liga.noite, 1); assert.deepEqual(g.c, JSON.parse(JSON.stringify(sala.pub)), 'quem só recebeu mudanças tem o mesmo retrato'); }
  assert.ok(S.t.every(t => t.time.length === 11)); assert.ok([0, 1, 2].every(l => lances[l]?.size > 5), 'cada um vê as jogadas do próprio jogo');
  console.log(`noite de ${min.toFixed(1)} min, ${Math.round(G[0].bytes / 1024)} KB por pessoa, ${G[0].linhas} linhas`);
  assert.equal(await m.acao(2, cod, {tipo: 'denovo'}), false); assert.equal(await m.acao(1, cod, {tipo: 'denovo'}), true); m.passa(100); assert.equal(G[1].c.jogo, null);
  await m.acao(1, cod, {tipo: 'comecar'}); m.passa(200); assert.equal(G[2].c.noite, 2); assert.equal(G[2].c.jogo.fase, 'missao'); assert.deepEqual(new Set(G[0].c.jogo.t.map(t => t.nome)), new Set(S.t.map(t => t.nome)), 'o bot da liga volta');
});
test('sala: 8 pessoas até o fim', async () => { const {sala, G} = await noite(8, 4); assert.equal(sala.S.t.length, 8); assert.ok(sala.S.t.every(t => t.time.length === 11 && t.grana >= 0)); console.log(`${Math.round(G[0].bytes / 1024)} KB por pessoa`); });
test('sala: quem cai joga no automático e volta para o mesmo time', async () => {
  const {m, cod, sala} = await noite(2, 4, {cai: true}), T = sala.S.t[1];
  assert.ok(T.auto && T.time.length === 11); const v = await m.liga(2, cod); m.passa(200); assert.equal(v.p.lugar, 1); assert.equal(v.c.jogo.fase, 'fim');
});
test('sala: toque atrasado não vale no lote seguinte', async () => {
  const m = mesa(), {cod} = await m.manda(1, [], {n: 4}), g = await m.liga(1, cod); await m.acao(1, cod, {tipo: 'comecar'}); m.passa(100); await m.acao(1, cod, {tipo: 'missao', id: g.p.opcoes[0]});
  while (g.c.jogo.fase !== 'lance') m.passa(50); assert.equal(await m.acao(1, cod, {tipo: 'lance', v: 40, n: 99}), false);
  assert.equal(await m.acao(1, cod, {tipo: 'zoa', v: 0}), true); assert.equal(await m.acao(1, cod, {tipo: 'zoa', v: 0}), false); m.passa(100); assert.equal(g.c.jogo.falas.at(-1).tx, 'Tá caro!');
});

const busca = (m, k, o = {}) => m.manda(k, [], {geral: true, nome: 'P' + k, ...o});
test('busca: junta quem procura, conta o tempo e abre sozinha', async () => {
  const m = mesa(), a = await busca(m, 1), A = await m.liga(1, a.cod); m.passa(12_000); assert.equal(A.c.geral, true); assert.equal(A.c.comeca, 30_000); assert.ok(Math.abs(A.a - 12_000) < 200 || A.a <= 12_000);
  const priv = await m.manda(9, [], {n: 8}); m.passa(100); const b = await busca(m, 2); assert.equal(b.cod, a.cod); assert.notEqual(priv.cod, b.cod); const Bt = await m.liga(2, b.cod); m.passa(100);
  assert.equal((await busca(m, 1)).cod, a.cod, 'procurar de novo volta para a mesma mesa'); assert.equal(m.s.salas.get(a.cod).gente.length, 2);
  for (const x of ['comecar', 'mesa', 'tira', 'denovo']) assert.equal(await m.acao(1, a.cod, {tipo: x, v: 8, id: 2}), false);
  m.passa(17_500); assert.equal(A.c.jogo, null); m.passa(1500); assert.equal(A.c.jogo.fase, 'missao'); assert.equal(A.c.jogo.t.filter(t => !t.bot).length, 2); assert.equal(A.c.jogo.t.length, 4); assert.equal(A.c.liga, null); assert.equal(Bt.p.lugar, 1);
});
test('busca: mesa cheia abre logo e a próxima pessoa ganha outra mesa', async () => {
  const m = mesa(), c = []; for (let k = 1; k <= 5; k++) { c.push((await busca(m, k)).cod); await m.liga(k, c.at(-1)); }
  assert.equal(new Set(c.slice(0, 4)).size, 1); assert.notEqual(c[4], c[0]); m.passa(5200); assert.ok(m.s.salas.get(c[0]).S); assert.ok(m.s.salas.get(c[0]).S.t.every(t => !t.bot)); assert.equal(m.s.salas.get(c[4]).S, null);
});
test('busca: quem fecha a página sai da fila', async () => {
  const m = mesa(), a = await busca(m, 1), A = await m.liga(1, a.cod); await busca(m, 2); const Bt = await m.liga(2, a.cod); m.passa(100); A.cai(); m.passa(8500); assert.equal(Bt.c.gente.length, 1); Bt.cai(); m.passa(8500); assert.equal(m.s.salas.size, 0);
});
test('busca: quem chega no começo do leilão assume um bot; depois, não', async () => {
  const m = mesa(), a = await busca(m, 1), A = await m.liga(1, a.cod); m.passa(30_200); const sala = m.s.salas.get(a.cod), S = sala.S;
  await m.acao(1, a.cod, {tipo: 'missao', id: A.p.opcoes[0]}); while (S.il < 4) m.passa(500); const nomes = S.t.map(t => t.nome);
  const b = await busca(m, 2, {esc: S.t[1].esc}); assert.equal(b.cod, a.cod); assert.ok(nomes.includes(b.troca)); const Bt = await m.liga(2, b.cod); m.passa(200);
  const T = S.t[Bt.p.lugar]; assert.equal(T.bot, null); assert.equal(T.nome, 'P2'); assert.ok(Bt.p.missao); assert.ok(!A.c.jogo.t.some(t => t.nome === b.troca)); assert.equal(new Set(S.t.map(t => t.esc)).size, 4);
  assert.deepEqual(A.c, JSON.parse(JSON.stringify(sala.pub)));
  while (S.il < 13) m.passa(500); assert.notEqual((await busca(m, 3)).cod, a.cod); await assert.rejects(m.manda(4, [a.cod, 'entra'], {}), e => e.status === 409);
  for (let i = 0; S.fase !== 'fim' && i < 9000; i++) m.passa(500); assert.equal(S.fase, 'fim'); assert.ok(S.t.every(t => t.time.length === 11)); m.passa(200); assert.equal(Bt.c.jogo.fase, 'fim'); assert.equal(Bt.c.liga, null);
  assert.notEqual((await busca(m, 1)).cod, a.cod, 'depois do fim, procura outra');
});
test('busca: a mesa sai do tamanho pedido, e o maior pedido vale', async () => {
  for (const n of [4, 6, 8]) { const m = mesa(), a = await busca(m, 1, {n}), A = await m.liga(1, a.cod); assert.equal(A.c.mesa, n); m.passa(30_500); assert.equal(A.c.jogo.t.length, n); assert.equal(new Set(A.c.jogo.t.map(t => t.esc)).size, n); }
  const m = mesa(), a = await busca(m, 1, {n: 4}), A = await m.liga(1, a.cod), b = await busca(m, 2, {n: 8}); assert.equal(b.cod, a.cod); m.passa(100); assert.equal(A.c.mesa, 8); assert.equal((await busca(m, 3, {n: 4})).cod, a.cod);
  for (let k = 4; k <= 8; k++) assert.equal((await busca(m, k, {n: 8})).cod, a.cod); assert.notEqual((await busca(m, 9, {n: 8})).cod, a.cod);
  const o = mesa(), c = await busca(o, 1, {n: 4}); await o.liga(1, c.cod); o.passa(30_500); assert.ok(o.s.salas.get(c.cod).S); assert.notEqual((await busca(o, 2, {n: 8})).cod, c.cod, 'quem pediu 8 não cai numa partida de 4 que já começou'); assert.equal((await busca(o, 3, {n: 99})).cod !== undefined, true);
});

const RES = readFileSync(copia('dados.js'), 'utf8'), {V: V0, JOGADORES: J0} = lerElenco(RES), publicado = (v, l) => `export const V=${v};\nexport const JOGADORES=${JSON.stringify(l)};\n`;
test('sala: elenco publicado no site entra só na partida seguinte', async () => {
  const novo = {...J0.find(j => j.s === 'A'), i: 9999, n: 'Reforço Novo', o: 90}; let site = publicado(V0 + 1, [...J0.filter(j => j.s !== 'A' || j.c !== novo.c), ...J0.filter(j => j.s === 'A' && j.c === novo.c).slice(1), novo]), ok = true;
  const elenco = criarElenco({url: 'x', buscar: async () => ({ok, status: 500, text: async () => site}), diz() {}}), m = mesa({elenco});
  const {cod} = await m.manda(1, [], {nome: 'Ana', n: 4}), p = await m.liga(1, cod); await m.acao(1, cod, {tipo: 'comecar'}); m.passa(500); assert.equal(p.c.v, V0);
  const S = m.s.salas.get(cod).S; assert.equal(await elenco.olha(), true); m.passa(500); assert.equal(m.s.salas.get(cod).S, S); assert.equal(p.c.v, V0, 'partida em andamento não muda'); assert.equal(m.s.resumo().elenco, V0 + 1);
  const b = await m.manda(2, [], {nome: 'Bia', n: 8}), q = await m.liga(2, b.cod); assert.equal(q.c.v, 0); await m.acao(2, b.cod, {tipo: 'comecar'}); m.passa(500); assert.equal(q.c.v, V0 + 1);
  for (const ruim of ['', 'export const V=99;', publicado(99, J0.slice(0, 100)), publicado(99, [...J0, J0[0]]), publicado(99, [...J0, {...J0[0], i: 5000, c: '__proto__'}]), publicado(99, J0).replace('"n":"', '"n":<')]) { site = ruim; assert.equal(await elenco.olha(), false); assert.equal(elenco.agora().V, V0 + 1); }
  site = publicado(V0, J0); await elenco.olha(); assert.equal(elenco.agora().V, V0 + 1, 'não volta para um elenco mais velho'); ok = false; assert.equal(await elenco.olha(), false);
});

test('sala: página velha, sem elenco que se atualiza, é avisada para recarregar', async () => {
  const m = mesa(); await assert.rejects(m.manda(1, [], {v: undefined}), e => e.status === 400 && /Recarregue/.test(e.message)); assert.equal(m.s.salas.size, 0);
});
