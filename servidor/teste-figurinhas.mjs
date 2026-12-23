// Testes do álbum de figurinhas: node --test teste-figurinhas.mjs
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {generateKeyPairSync} from 'node:crypto';
import {Writable} from 'node:stream';
import {abrirBanco} from './banco.mjs';
import {criarApp, diaBR} from './app.mjs';
import {abrirCopia, escreverCopia, restaurarCopia} from './copia.mjs';
import {CHANCES, CLUBES, NIVEIS, REGRAS, abrir, chances, colar, doGithub, entrar, lerRascunho, niveis, novoAlbum, rodadaNova, sortear, trocar} from './figurinhas.mjs';
import {exemplo} from './previa.mjs';

const MASC = 'data:image/webp;base64,UklGRg==';
const rascunho = (r = 1, n = 6) => ({r, M: Array.from({length: n}, (_, i) => ({id: `${r}-${i + 1}`, h: 'san', a: 'bot', c: 'san', gh: 1, ga: 0, dia: '2027-01-28', peso: 10 * (i + 1), k: 'rede', tt: 'Lance ' + (i + 1), tx: 'Texto', sub: '', quem: 'Jogador ' + (i + 1), b: [{m: '27'}], gols: [['27', 'Jogador', 'san', '']]})),
  op: Object.fromEntries(Array.from({length: n}, (_, i) => [`${r}-${i + 1}`, [0, 1].map(j => ({v: 'abcdefghij' + j, q: 'maxres1', cr: 'Canal', x: .5, y: .5, z: 1, fd: [.2, .2, .3]}))])),
  mascaras: Object.fromEntries(Array.from({length: n * 2}, (_, i) => [`${r}-${(i >> 1) + 1}~${i % 2}`, MASC]))});
const tudoOk = (r, n = 6, extra = {}) => ({...Object.fromEntries(Array.from({length: n}, (_, i) => [`${r}-${i + 1}`, {i: 0, d: 'ok', nome: 'clube'}])), ...extra});

let srv, base, db, lidar, relogio = Date.parse('2027-01-30T15:00:00Z');
const emails = []; let arquivos = {'lista.json': []}, emailQuebra = false;
const sobe = async (extra = {}) => { const l = criarApp({db, segredo: 'x'.repeat(40), siteUrl: 'https://site.test/', origens: ['https://site.test'], producao: false, limiteCadastro: 1000, limiteGeral: 1e5, donoEmail: 'Dono@x.com', agoraFigurinhas: () => relogio,
  enviarEmail: async m => { if (emailQuebra) throw new Error('fora'); emails.push(m); }, buscarRascunho: async a => { if (!arquivos[a]) throw new Error('404'); return arquivos[a]; }, ...extra}); const s = http.createServer(l); await new Promise(r => s.listen(0, r)); return {l, s, b: `http://127.0.0.1:${s.address().port}`}; };
before(async () => { db = await abrirBanco(); ({l: lidar, s: srv, b: base} = await sobe()); });
after(() => srv.close());
async function api(metodo, caminho, corpo, token) {
  const r = await fetch(base + caminho, {method: metodo, headers: {'content-type': 'application/json', origin: 'https://site.test', ...(token ? {authorization: 'Bearer ' + token} : {})}, body: corpo ? JSON.stringify(corpo) : undefined});
  return {status: r.status, d: await r.json(), h: r.headers};
}
let c = 0;
const conta = async (email = `u${++c}@x.com`, certo = true) => { const {d} = await api('POST', '/cadastro', {nome: 'Pessoa' + ++c, email, senha: 'senha!forte'}); if (certo) await db.query('UPDATE usuarios SET email_verificado = true WHERE id = $1', [d.usuario.id]); return {t: d.token, id: d.usuario.id}; };
const album = async t => (await api('GET', '/figurinhas', null, t)).d.album;
const damos = (id, dados) => db.query('UPDATE fig_album SET dados = dados || $2::jsonb, versao = versao + 1 WHERE usuario_id = $1', [id, JSON.stringify(dados)]);

test('sorteio: cinco diferentes, chances certas e lendária garantida', () => {
  const seis = ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'], cat = {abertas: [{ids: seis, vencedora: null}]}, soma = {c: 0, p: 0, o: 0, l: 0}; let lances = 0, N = 20000;
  for (let i = 0; i < N; i++) { const L = sortear({sem: 0}, cat); assert.equal(new Set(L.map(q => q.id)).size, REGRAS.porPacote); for (const q of L) soma[q.k]++; lances += L.filter(q => !q.id.startsWith('c-')).length; }
  for (const k in CHANCES) assert.ok(Math.abs(soma[k] / N / REGRAS.porPacote - CHANCES[k] / 1000) < .008, `${k}: ${soma[k] / N / REGRAS.porPacote}`);
  assert.ok(Math.abs(lances / N - 3.4) < .1, 'por pacote: ' + lances / N);
  for (let i = 0; i < 200; i++) assert.ok(sortear({sem: REGRAS.garante - 1}, cat).some(q => q.k === 'l'));
  assert.ok(sortear({sem: 0}, {abertas: []}).every(q => CLUBES.includes(q.id.slice(2))), 'sem rodada, só clubes');
  let v = 0, l = 0; for (let i = 0; i < 4000; i++) for (const q of sortear({sem: 19}, {abertas: [{ids: seis, vencedora: '1-3'}]})) if (q.k === 'l' && q.id.startsWith('1-')) { l++; v += q.id === '1-3'; }
  assert.ok(v / l > .4 && v / l < .6, 'a vencedora sai mais: ' + v / l);
});

test('níveis: parte certa da página, sempre os mesmos, e a chance mostrada é a do sorteio', () => {
  const R = r => Array.from({length: 10}, (_, i) => r + '-' + (i + 1)), c = CLUBES.map(c => 'c-' + c), paginas = {c, 1: R(1), 2: R(2)}, a = {sem: 0, sd: 7}, nv = niveis(a, paginas), quantas = l => [0, 1, 2].map(n => l.filter(id => nv[id] === n).length);
  assert.equal(NIVEIS.reduce((s, z) => s + z.chance, 0), 1000); assert.deepEqual(quantas(c), [12, 6, 2]); assert.deepEqual(quantas(R(1)), [6, 3, 1]);
  assert.equal(nv['1-1'], 2, 'o lance mais falado é o mais raro'); assert.deepEqual(niveis(a, paginas), nv); const b = niveis({sd: 8}, paginas); assert.notDeepEqual(c.map(i => b[i]), c.map(i => nv[i]), 'clubes mudam por conta'); assert.deepEqual(R(1).map(i => b[i]), R(1).map(i => nv[i]), 'lances são iguais para todos');
  for (const cat of [{abertas: [], paginas}, {abertas: [{ids: R(2)}], paginas}, {abertas: [{ids: R(2)}, {ids: ['3-1', '3-2']}], paginas}]) {
    const p = chances(a, cat); assert.ok(!('1-1' in p), 'a rodada passada não sai mais'); const n = {}, N = 60000, grupo = {}; assert.ok(Math.abs(Object.values(p).reduce((s, v) => s + v, 0) - REGRAS.porPacote) < 1e-9);
    for (let i = 0; i < N; i++) for (const q of sortear(a, cat)) n[q.id] = (n[q.id] || 0) + 1;
    for (const id in p) { const g = grupo[p[id].toFixed(9)] ||= [0, 0]; g[0] += p[id]; g[1] += (n[id] || 0) / N; }
    for (const [conta, saiu] of Object.values(grupo)) assert.ok(Math.abs(conta - saiu) < .003 + conta * .03, `conta ${conta}, saiu ${saiu}`);
  }
});

test('dificuldade: trocar repetidas não enche o álbum no primeiro dia', () => {
  const cat = {abertas: [], paginas: {c: CLUBES.map(c => 'c-' + c)}}; let soma = 0;
  for (let i = 0; i < 400; i++) { const a = novoAlbum('2027-01-01'); do { while (a.pk) abrir(a, cat); } while (trocar(a)); soma += Object.keys(a.f).length; }
  assert.ok(soma / 400 < 10, 'clubes no primeiro dia: ' + soma / 400);
});

test('álbum: dia, semana, colar, página e troca', () => {
  const a = novoAlbum('2027-01-30'); assert.equal(entrar(a, '2027-01-30'), 0); assert.equal(entrar(a, '2027-01-29'), 0, 'relógio para trás não dá pacote');
  for (let d = 1; d <= 5; d++) assert.equal(entrar(a, '2027-02-0' + d), 1); assert.equal(entrar(a, '2027-02-09'), 4, 'sétimo dia, mesmo com falta no meio'); assert.equal(a.pk, REGRAS.inicio + 5 + 4);
  a.f = {'c-fla': {v: {c: 1, p: 0, o: 1, l: 0}, s: 'c', g: 0}, 'c-pal': {v: {c: 1, p: 0, o: 0, l: 0}, s: '', g: 0}};
  const pk = a.pk; assert.deepEqual(colar(a, ['c-fla', 'c-nada', '__proto__'], {x: ['c-fla', 'c-pal']}), []); assert.equal(a.f['c-fla'].s, 'o'); assert.deepEqual(colar(a, ['c-pal'], {x: ['c-fla', 'c-pal']}), ['x']); assert.deepEqual(colar(a, ['c-pal'], {x: ['c-fla', 'c-pal']}), []); assert.equal(a.pk, pk + 3);
  a.f['c-fla'].v = {c: 18, p: 3, o: 1, l: 3}; assert.equal(trocar(a), true); assert.deepEqual(a.f['c-fla'].v, {c: 1, p: 1, o: 1, l: 2}); assert.equal(trocar(a), false, 'só sobra uma repetida');
  assert.equal(abrir({...a, pk: 0}, {abertas: []}), null);
});

test('rascunho: código escondido sai, campo estranho é recusado', () => {
  const d = rascunho(); d.M[0].quem = '<img src=x onerror="alert(1)">'; d.M[0].gols[0][1] = "D'Ale<script>"; const l = lerRascunho(d).cartas[0].lance;
  assert.ok(!/[<>"]/.test(JSON.stringify([l.quem, l.gols]).replace(/"/g, ''))); assert.equal(l.gols[0][1], "D'Alescript"); assert.equal(l.m, "27'");
  for (const estraga of [x => { x.r = 39; }, x => { x.M[0].id = '2-1'; }, x => { x.op['1-1'][0].v = '../../x'; }, x => { x.op['1-1'][0].q = 'a'; }, x => { x.mascaras['1-1~0'] = 'https://fora.com/a.png'; }, x => { delete x.op['1-1'][0].fd; }, x => { x.M[0].h = '"><b'; }, x => { x.M[0].gh = 'x'; }]) { const z = rascunho(); estraga(z); assert.throws(() => lerRascunho(z)); }
  assert.equal(lerRascunho(exemplo()).cartas.length, 10);
});

test('do rascunho ao álbum: só o dono aprova e só entra o aprovado', async () => {
  const dono = await conta('dono@x.com', false), outro = await conta();
  assert.equal((await api('GET', '/aprovacao', null, dono.t)).status, 403, 'e-mail sem confirmar não vale');
  await db.query('UPDATE usuarios SET email_verificado = true WHERE id = $1', [dono.id]);
  assert.equal((await api('GET', '/aprovacao')).status, 401); assert.equal((await api('GET', '/aprovacao', null, outro.t)).status, 403); assert.equal((await api('POST', '/aprovacao/1', {decisoes: {}, publicar: true}, outro.t)).status, 403);
  assert.deepEqual((await api('GET', '/aprovacao', null, dono.t)).d.rodadas, []);

  // a nuvem monta a rodada; o e-mail falha uma vez e sai na próxima, uma vez só
  relogio += 61_000; arquivos = {'lista.json': [1, 99, 'x', 2], '1.json': rascunho()}; emailQuebra = true; await lidar.figurinhas.procurar(); assert.equal(emails.length, 0);
  relogio += 61_000; emailQuebra = false; await lidar.figurinhas.procurar(); relogio += 61_000; await lidar.figurinhas.procurar();
  assert.equal(emails.length, 1); assert.equal(emails[0].para, 'dono@x.com'); assert.match(emails[0].texto, /https:\/\/site\.test\/figurinhas\/aprovar\.html\?r=1/);

  assert.deepEqual((await api('GET', '/catalogo')).d.rodadas, [], 'rascunho não aparece para o público'); assert.equal((await api('GET', '/mascaras/1?v=0')).status, 404);
  assert.equal((await api('GET', '/aprovacao/1', null, dono.t)).d.cartas.length, 6);
  const parte = tudoOk(1); delete parte['1-6']; assert.equal((await api('POST', '/aprovacao/1', {decisoes: parte, publicar: true}, dono.t)).status, 409);
  assert.equal((await api('POST', '/aprovacao/1', {decisoes: parte}, dono.t)).status, 200); assert.equal(Object.keys((await api('GET', '/aprovacao/1', null, dono.t)).d.decisoes).length, 5, 'guarda pela metade');
  assert.equal((await api('POST', '/aprovacao/1', {decisoes: tudoOk(1, 6, {'1-2': {i: 0, d: 'nao'}, '1-3': {i: 1, d: 'ok', nome: 'jogador'}}), publicar: true}, dono.t)).d.noAlbum, 5);
  const {d: {rodadas: [q]}} = await api('GET', '/catalogo'); assert.deepEqual(q.cartas.map(x => x.id), ['1-1', '1-3', '1-4', '1-5', '1-6']); assert.equal(q.cartas[0].quem, ''); assert.equal(q.cartas[1].quem, 'Jogador 3'); assert.equal(q.cartas[1].foto.v, 'abcdefghij1'); assert.deepEqual(q.final, ['1-6', '1-5', '1-4', '1-3']);
  const mk = await api('GET', '/mascaras/1?v=1'); assert.equal(Object.keys(mk.d).length, 5); assert.match(mk.h.get('cache-control'), /max-age=604800/); assert.equal(mk.h.get('access-control-allow-origin'), 'https://site.test');
  const velha = await api('GET', '/mascaras/1?v=0'); assert.equal(velha.h.get('cache-control'), 'no-store', 'versão errada não fica guardada'); assert.equal(velha.h.get('access-control-allow-origin'), 'https://site.test');

  // corrigir depois: tira uma, e a votação continua com o mesmo prazo
  relogio += 3_600_000; await api('POST', '/aprovacao/1', {decisoes: tudoOk(1, 6, {'1-1': {i: 0, d: 'nao'}}), publicar: true}, dono.t); const {d: {rodadas: [z]}} = await api('GET', '/catalogo'); assert.equal(z.cartas.length, 5); assert.equal(z.encerra, q.encerra); assert.equal(z.versao, q.versao + 1);
});

test('pacotes pela API: não dá para abrir sem ter, nem juntando pedidos', async () => {
  const u = await conta(); assert.equal((await api('GET', '/figurinhas')).status, 401); assert.equal((await album(u.t)).pk, REGRAS.inicio); const nv = await album(u.t); assert.equal(CLUBES.filter(c => nv.niveis['c-' + c] === 2).length, 2); assert.ok(CLUBES.every(c => nv.chances['c-' + c] > 0));
  const rs = await Promise.all(Array.from({length: 6}, () => api('POST', '/figurinhas/abrir', {}, u.t))); const ok = rs.filter(r => r.status === 200).length; assert.ok(ok <= REGRAS.inicio, 'abriu ' + ok);
  for (let i = ok; i < REGRAS.inicio; i++) assert.equal((await api('POST', '/figurinhas/abrir', {pk: 99}, u.t)).status, 200);
  assert.equal((await api('POST', '/figurinhas/abrir', {}, u.t)).status, 409); const a = await album(u.t); assert.equal(a.pk, 0); assert.equal(a.abertos, REGRAS.inicio); assert.equal(Object.values(a.f).reduce((s, f) => s + Object.values(f.v).reduce((x, y) => x + y), 0), REGRAS.inicio * REGRAS.porPacote);
  const col = await api('POST', '/figurinhas/colar', {ids: Object.keys(a.f)}, u.t); assert.ok(Object.values(col.d.album.f).every(f => f.s)); const pk = col.d.album.pk; assert.equal(pk, col.d.paginas.length * 3, 'página completa dá três');
  for (const [r, b] of [['colar', {ids: 'x'}], ['missao', {qual: 'constructor'}], ['votar', {carta: 'c-fla'}]]) assert.equal((await api('POST', '/figurinhas/' + r, b, u.t)).status, 400); assert.equal((await api('POST', '/figurinhas/constructor', {}, u.t)).status, 404);
  relogio += 864e5; const v = await api('GET', '/figurinhas', null, u.t); assert.equal(v.d.ganhou, 1); assert.equal((await album(u.t)).pk, pk + 1);
});

test('missões: só o que o servidor viu, uma vez por dia', async () => {
  const u = await conta(); await album(u.t); for (const q of ['chute', 'diretor']) assert.equal((await api('POST', '/figurinhas/missao', {qual: q}, u.t)).status, 409);
  await db.query('UPDATE usuarios SET cs_ultimo = $2, dj_vitorias = 2 WHERE id = $1', [u.id, diaBR(relogio)]); assert.deepEqual((await album(u.t)).missoes, {chute: 'pronta', diretor: 'pronta'});
  for (const q of ['chute', 'chute', 'diretor', 'diretor']) await api('POST', '/figurinhas/missao', {qual: q}, u.t); const a = await album(u.t); assert.equal(a.pk, REGRAS.inicio + 2); assert.deepEqual(a.missoes, {chute: 'feita', diretor: 'feita'});
  relogio += 864e5; assert.deepEqual((await album(u.t)).missoes, {chute: '', diretor: ''});
});

test('rodada nova dá pacotes uma vez, a anterior fica sete dias no mínimo, e a fechada não aceita figurinha que ninguém conseguiria', async () => {
  const x = {pk: 0}; assert.equal(rodadaNova(x, 0), 0); assert.equal(rodadaNova(x, 3), REGRAS.rodada); assert.equal(rodadaNova(x, 3), 0); assert.equal(rodadaNova(x, 2), 0); assert.equal(x.pk, REGRAS.rodada);
  const novo = await abrirBanco(), {l, s, b} = await sobe({db: novo, buscarRascunho: undefined}), antes = base; base = b;
  try {
    const {d: {token: t}} = await api('POST', '/cadastro', {nome: 'DonoDois', email: 'dono@x.com', senha: 'senha!forte'}); await novo.query('UPDATE usuarios SET email_verificado = true');
    const publica = (r, extra) => api('POST', '/aprovacao/' + r, {decisoes: tudoOk(r, 6, extra), publicar: true}, t); for (const r of [1, 2, 3]) await l.figurinhas.receber(rascunho(r));
    const pk0 = (await album(t)).pk; assert.equal((await publica(1, {'1-6': {i: 0, d: 'nao'}})).status, 200); const um = await api('GET', '/figurinhas', null, t); assert.equal(um.d.daRodada, REGRAS.rodada); assert.equal(um.d.album.pk, pk0 + REGRAS.rodada); assert.ok(um.d.album.chances['1-1'] > 0);
    assert.equal((await publica(3)).status, 200); const dois = await api('GET', '/figurinhas', null, t); assert.equal(dois.d.album.pk, pk0 + 2 * REGRAS.rodada); const cs = dois.d.album.chances; const soma = r => Object.keys(cs).filter(i => i.startsWith(r + '-')).reduce((s, i) => s + cs[i], 0); assert.ok(soma(1) > 0 && Math.abs(soma(1) - soma(3)) < .001, 'as duas abertas, por igual'); assert.ok(cs['3-1'] < um.d.album.chances['1-1']);
    assert.equal((await publica(2)).status, 200, 'aprovada depois também tem os seus dias'); assert.ok((await album(t)).chances['2-1'] > 0);
    const guardado = relogio; relogio += 6.9 * 864e5; assert.ok((await album(t)).chances['1-1'] > 0, 'menos de sete dias'); relogio += .2 * 864e5; const tres = (await album(t)).chances; assert.equal(tres['1-1'], undefined); assert.equal(tres['2-1'], undefined); assert.ok(tres['3-1'] > 0, 'a última fica até a próxima'); assert.deepEqual((await api('GET', '/catalogo')).d.rodadas.map(q => q.aberta), [false, false, true]); assert.equal((await api('GET', '/figurinhas', null, t)).d.daRodada, 0);
    assert.equal((await publica(1)).status, 409, 'acrescentar na rodada fechada'); assert.equal((await publica(1, {'1-6': {i: 0, d: 'nao'}, '1-5': {i: 0, d: 'nao'}})).status, 200, 'corrigir pode'); relogio = guardado;
  } finally { base = antes; s.close(); }
});

test('duas rodadas na mesma semana saem misturadas no mesmo pacote', () => {
  const R = r => Array.from({length: 10}, (_, i) => r + '-' + (i + 1)), cat = {abertas: [{ids: R(1)}, {ids: R(2)}], paginas: {c: CLUBES.map(c => 'c-' + c), 1: R(1), 2: R(2)}}, n = {um: 0, dois: 0, juntas: 0};
  for (let i = 0; i < 20000; i++) { const L = sortear({sem: 0, sd: 7}, cat).map(q => q.id.split('-')[0]); n.um += L.filter(r => r === '1').length; n.dois += L.filter(r => r === '2').length; n.juntas += L.includes('1') && L.includes('2'); }
  assert.ok(Math.abs(n.um / n.dois - 1) < .05, 'por igual: ' + n.um / n.dois); assert.ok(n.juntas > 8000, 'pacotes com as duas: ' + n.juntas); console.log('pacotes com as duas rodadas: ' + n.juntas / 200 + '%');
});

test('mesma sorte para todos: o que a pessoa já tem não muda o sorteio', () => {
  const R = Array.from({length: 10}, (_, i) => '1-' + (i + 1)), cat = {abertas: [{ids: R}], paginas: {c: CLUBES.map(c => 'c-' + c), 1: R}}, vazio = {sem: 0, sd: 7, f: {}}, quase = {sem: 0, sd: 7, f: Object.fromEntries([...R.slice(1), ...cat.paginas.c].map(id => [id, {v: {c: 9, p: 9, o: 9, l: 9}, s: 'l', g: 0}]))};
  assert.deepEqual(chances(quase, cat), chances(vazio, cat)); const n = [0, 0], N = 60000; for (let i = 0; i < N; i++) [vazio, quase].forEach((a, j) => { n[j] += sortear(a, cat).some(q => q.id === '1-1'); });
  for (const x of n) assert.ok(Math.abs(x / N - chances(vazio, cat)['1-1']) < .006, 'saiu ' + x / N);
});

test('troca por pacote gasta por último as que não saem mais', () => {
  const v = c => ({v: {c, p: 0, o: 0, l: 0}, s: 'c', g: 0}), a = {pk: 0, f: {'1-1': v(11), 'c-fla': v(11), 'c-pal': v(11)}}; assert.equal(trocar(a, {'c-fla': .1, 'c-pal': .02}), true); assert.deepEqual(Object.values(a.f).map(f => f.v.c), [11, 1, 1]);
});

test('mercado: troca na hora, uma por uma, só repetida e só uma vez', async () => {
  const v = (c, p = 0) => ({v: {c, p, o: 0, l: 0}, s: 'c', g: 0}), ana = await conta(), beto = await conta(), caio = await conta(), semEmail = await conta(undefined, false); for (const u of [ana, beto, caio, semEmail]) await album(u.t);
  await damos(ana.id, {f: {'c-fla': v(2, 1), 'c-pal': v(1)}}); await damos(beto.id, {f: {'c-gre': v(2), 'c-san': v(1), 'c-pal': v(3), 'c-vit': v(0, 2)}}); await damos(caio.id, {f: {'c-gre': v(2)}}); await damos(semEmail.id, {f: {'c-gre': v(2)}});
  const faz = (o, corpo, u) => api('POST', '/figurinhas/' + o, corpo, u.t), ver = async (u, q = '') => (await api('GET', '/mercado' + q, null, u.t)).d;
  assert.equal((await api('GET', '/mercado')).status, 401); assert.equal((await faz('anunciar', {carta: 'c-gre', versao: 'c'}, semEmail)).status, 403);
  for (const [corpo, st] of [[{carta: 'c-pal', versao: 'c'}, 409], [{carta: 'c-fla', versao: 'p'}, 409], [{carta: 'c-fla', versao: 'x'}, 400], [{carta: '__proto__', versao: 'c'}, 400], [{carta: 'c-fla', versao: 'c', quer: ['c-nada']}, 400], [{carta: 'c-fla', versao: 'c', quer: 'c-gre'}, 400], [{carta: 'c-fla', versao: 'c', quer: ['c-fla']}, 400]]) assert.equal((await faz('anunciar', corpo, ana)).status, st, JSON.stringify(corpo));
  const an = await faz('anunciar', {carta: 'c-fla', versao: 'c'}, ana); assert.equal(an.status, 200); assert.equal(an.d.album.f['c-fla'].v.c, 1, 'a anunciada sai do álbum'); assert.equal((await faz('anunciar', {carta: 'c-fla', versao: 'c'}, ana)).status, 409);
  const mb = await ver(beto), [o] = mb.outros.filter(n => n.carta === 'c-fla'); assert.equal(o.falta, true); assert.deepEqual(o.dar, ['c-gre'], 'só a repetida comum que falta a quem anunciou'); assert.equal((await ver(ana)).meus.length, 1); assert.equal((await ver(ana)).outros.length, 0); assert.equal((await ver(beto, '?carta=c-pal')).outros.length, 0);
  assert.equal((await faz('aceitar', {id: o.id, carta: 'c-pal'}, beto)).status, 409, 'ela já tem'); assert.equal((await faz('aceitar', {id: o.id, carta: 'c-san'}, beto)).status, 409, 'não é repetida'); assert.equal((await faz('aceitar', {id: o.id, carta: 'c-vit'}, beto)).status, 409, 'outra versão'); assert.equal((await faz('aceitar', {id: o.id, carta: 'c-gre'}, ana)).status, 400); assert.equal((await faz('aceitar', {id: o.id, carta: 'c-gre'}, semEmail)).status, 403); assert.equal((await faz('desistir', {id: o.id}, beto)).status, 409);
  const os = await Promise.all([faz('aceitar', {id: o.id, carta: 'c-gre'}, beto), faz('aceitar', {id: o.id, carta: 'c-gre'}, caio)]); assert.deepEqual(os.map(x => x.status).sort(), [200, 409], 'dois ao mesmo tempo: só um leva');
  const g = os[0].status === 200 ? beto : caio, p = g === beto ? caio : beto; assert.equal((await album(g.t)).f['c-fla'].v.c, 1); assert.equal((await album(g.t)).f['c-gre'].v.c, 1); assert.equal((await album(p.t)).f['c-gre'].v.c, 2, 'quem perdeu não perde a figurinha');
  const a1 = await api('GET', '/figurinhas', null, ana.t); assert.equal(a1.d.album.f['c-gre'].v.c, 1); assert.deepEqual(a1.d.trocas, [{deu: 'c-fla', veio: 'c-gre', k: 'c'}]); assert.deepEqual((await api('GET', '/figurinhas', null, ana.t)).d.trocas, [], 'avisa uma vez');
  await damos(ana.id, {f: {'c-fla': v(9)}}); for (let i = 0; i < 5; i++) assert.equal((await faz('anunciar', {carta: 'c-fla', versao: 'c', quer: ['c-pal']}, ana)).status, 200); assert.equal((await faz('anunciar', {carta: 'c-fla', versao: 'c'}, ana)).status, 409, 'até cinco');
  const [x] = (await ver(ana)).meus; const de = await faz('desistir', {id: x.id}, ana); assert.equal(de.d.album.f['c-fla'].v.c, 5, 'volta para o álbum'); assert.equal((await faz('desistir', {id: x.id}, ana)).status, 409);
  const jogo = await Promise.all([faz('abrir', {}, ana), faz('desistir', {id: (await ver(ana)).meus[0].id}, ana)]); assert.ok(jogo.every(z => z.status === 200), 'abrir pacote e mexer no mercado juntos'); const fim = await album(ana.t); assert.equal(fim.abertos, 1); assert.ok(fim.f['c-fla'].v.c >= 6);
});

test('votação: um voto por conta, prazo de três dias e o mais votado leva', async () => {
  await db.query(`UPDATE fig_rodadas SET publicado_em = $1 WHERE r = 1`, [new Date(relogio).toISOString()]); relogio += 31_000;
  const us = [await conta(), await conta(), await conta()]; for (const [i, u] of us.entries()) { await album(u.t); assert.equal((await api('POST', '/figurinhas/votar', {carta: i ? '1-4' : '1-6'}, u.t)).status, 200); }
  const de = await api('POST', '/figurinhas/votar', {carta: '1-4'}, us[0].t); assert.equal(de.d.votos[1], '1-6', 'o primeiro voto fica'); assert.equal(de.d.album.pk, REGRAS.inicio + 1, 'um pacote só');
  let q = (await api('GET', '/catalogo')).d.rodadas[0]; assert.deepEqual(q.votos, {'1-4': 2, '1-6': 1}); assert.equal(q.vencedora, null); assert.equal(q.votando, true);
  relogio += 3 * 864e5; q = (await api('GET', '/catalogo')).d.rodadas[0]; assert.equal(q.vencedora, '1-4'); assert.equal(q.votando, false); const tarde = await conta(); assert.equal((await api('POST', '/figurinhas/votar', {carta: '1-4'}, tarde.t)).status, 409);
});

test('cópia de segurança leva álbum, votos e cartas; cópia antiga ainda abre', async () => {
  const par = generateKeyPairSync('rsa', {modulusLength: 2048, publicKeyEncoding: {type: 'spki', format: 'pem'}, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}}), partes = [];
  await escreverCopia(db, new Writable({write(x, _, ok) { partes.push(x); ok(); }}), par.publicKey); const copia = abrirCopia(Buffer.concat(partes), par.privateKey), para = await abrirBanco(); await restaurarCopia(para, copia);
  for (const t of ['fig_anuncios ORDER BY id', 'fig_album ORDER BY usuario_id', 'fig_votos ORDER BY usuario_id', 'fig_cartas ORDER BY id']) { const ler = async b => (await b.query('SELECT * FROM ' + t)).rows, a = await ler(db); assert.ok(a.length); assert.deepEqual(await ler(para), a); }
  // depois de restaurar, o rascunho volta do repositório e as decisões continuam
  const novo = await abrirBanco(); await restaurarCopia(novo, {...copia, figurinhas: undefined}); const r = (await para.query('SELECT rascunho, decisoes, publicado_em FROM fig_rodadas')).rows[0]; assert.equal(r.rascunho, null); assert.ok(r.decisoes['1-1'] && r.publicado_em);
});

test('apagar a conta apaga álbum e votos; GitHub sem lista ainda não é erro', async () => {
  const u = await conta(); await album(u.t); await db.query('DELETE FROM usuarios WHERE id = $1', [u.id]); assert.equal((await db.query('SELECT 1 FROM fig_album WHERE usuario_id = $1', [u.id])).rows.length, 0);
  assert.deepEqual(await doGithub(async () => ({status: 404, ok: false}))('lista.json'), []); await assert.rejects(doGithub(async () => ({status: 404, ok: false}))('3.json'));
});

test('no Postgres do Railway a publicação usa uma conexão só, e desfaz tudo se falhar', async () => {
  const pg = await abrirBanco(), feitos = []; let quebra = false, soltas = 0;
  const grupo = {query: (s, p) => pg.query(s, p), connect: async () => ({query: (s, p) => { feitos.push(s.split(' ')[0]); if (quebra && s.startsWith('INSERT INTO fig_cartas')) throw new Error('caiu'); return pg.query(s, p); }, release: () => { soltas++; }})};
  const {l, s, b} = await sobe({db: grupo, buscarRascunho: undefined}); const antes = base; base = b;
  try {
    const dono = await conta('dono@x.com', false); await pg.query('UPDATE usuarios SET email_verificado = true'); await l.figurinhas.receber(rascunho()); assert.equal((await api('POST', '/aprovacao/1', {decisoes: tudoOk(1), publicar: true}, dono.t)).status, 200); assert.equal(feitos[0], 'BEGIN'); assert.equal(feitos.at(-1), 'COMMIT');
    quebra = true; assert.equal((await api('POST', '/aprovacao/1', {decisoes: tudoOk(1), publicar: true}, dono.t)).status, 500); assert.equal(feitos.at(-1), 'ROLLBACK'); assert.equal(soltas, 2); assert.equal((await pg.query('SELECT 1 FROM fig_cartas')).rows.length, 6, 'as de antes continuam');
  } finally { base = antes; s.close(); }
});
