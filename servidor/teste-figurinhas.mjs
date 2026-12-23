// Testes do álbum de figurinhas: node --test teste-figurinhas.mjs
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {generateKeyPairSync} from 'node:crypto';
import {Writable} from 'node:stream';
import {abrirBanco} from './banco.mjs';
import {criarApp, diaBR} from './app.mjs';
import {abrirCopia, escreverCopia, restaurarCopia} from './copia.mjs';
import {CHANCES, CLUBES, REGRAS, abrir, colar, doGithub, entrar, lerRascunho, novoAlbum, sortear, trocar} from './figurinhas.mjs';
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
  const cat = {atual: ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'], outras: [], vencedora: null}, soma = {c: 0, p: 0, o: 0, l: 0}; let lances = 0, N = 20000;
  for (let i = 0; i < N; i++) { const L = sortear({sem: 0}, cat); assert.equal(new Set(L.map(q => q.id)).size, 5); for (const q of L) soma[q.k]++; lances += L.filter(q => !q.id.startsWith('c-')).length; }
  for (const k in CHANCES) assert.ok(Math.abs(soma[k] / N / 5 - CHANCES[k] / 1000) < .006, `${k}: ${soma[k] / N / 5}`);
  assert.ok(Math.abs(lances / N - 3.4) < .1, 'por pacote: ' + lances / N);
  for (let i = 0; i < 200; i++) assert.ok(sortear({sem: REGRAS.garante - 1}, cat).some(q => q.k === 'l'));
  assert.ok(sortear({sem: 0}, {atual: [], outras: [], vencedora: null}).every(q => CLUBES.includes(q.id.slice(2))), 'sem rodada, só clubes');
  let v = 0, l = 0; for (let i = 0; i < 4000; i++) for (const q of sortear({sem: 19}, {...cat, vencedora: '1-3'})) if (q.k === 'l' && q.id.startsWith('1-')) { l++; v += q.id === '1-3'; }
  assert.ok(v / l > .4 && v / l < .6, 'a vencedora sai mais: ' + v / l);
});

test('álbum: dia, semana, colar, página e troca', () => {
  const a = novoAlbum('2027-01-30'); assert.equal(entrar(a, '2027-01-30'), 0); assert.equal(entrar(a, '2027-01-29'), 0, 'relógio para trás não dá pacote');
  for (let d = 1; d <= 5; d++) assert.equal(entrar(a, '2027-02-0' + d), 1); assert.equal(entrar(a, '2027-02-09'), 4, 'sétimo dia, mesmo com falta no meio'); assert.equal(a.pk, 4 + 5 + 4);
  a.f = {'c-fla': {v: {c: 1, p: 0, o: 1, l: 0}, s: 'c', g: 0}, 'c-pal': {v: {c: 1, p: 0, o: 0, l: 0}, s: '', g: 0}};
  const pk = a.pk; assert.deepEqual(colar(a, ['c-fla', 'c-nada', '__proto__'], {x: ['c-fla', 'c-pal']}), []); assert.equal(a.f['c-fla'].s, 'o'); assert.deepEqual(colar(a, ['c-pal'], {x: ['c-fla', 'c-pal']}), ['x']); assert.deepEqual(colar(a, ['c-pal'], {x: ['c-fla', 'c-pal']}), []); assert.equal(a.pk, pk + 3);
  a.f['c-fla'].v = {c: 4, p: 2, o: 1, l: 3}; assert.equal(trocar(a), true); assert.deepEqual(a.f['c-fla'].v, {c: 1, p: 1, o: 1, l: 2}); assert.equal(trocar(a), false, 'só sobra uma repetida');
  assert.equal(abrir({...a, pk: 0}, {atual: [], outras: []}), null);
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
  const u = await conta(); assert.equal((await api('GET', '/figurinhas')).status, 401); assert.equal((await album(u.t)).pk, 4);
  const rs = await Promise.all(Array.from({length: 6}, () => api('POST', '/figurinhas/abrir', {}, u.t))); const ok = rs.filter(r => r.status === 200).length; assert.ok(ok <= 4, 'abriu ' + ok);
  for (let i = ok; i < 4; i++) assert.equal((await api('POST', '/figurinhas/abrir', {pk: 99}, u.t)).status, 200);
  assert.equal((await api('POST', '/figurinhas/abrir', {}, u.t)).status, 409); const a = await album(u.t); assert.equal(a.pk, 0); assert.equal(a.abertos, 4); assert.equal(Object.values(a.f).reduce((s, f) => s + Object.values(f.v).reduce((x, y) => x + y), 0), 20);
  const col = await api('POST', '/figurinhas/colar', {ids: Object.keys(a.f)}, u.t); assert.ok(Object.values(col.d.album.f).every(f => f.s)); const pk = col.d.album.pk; assert.equal(pk, col.d.paginas.length * 3, 'página completa dá três');
  for (const [r, b] of [['colar', {ids: 'x'}], ['missao', {qual: 'constructor'}], ['votar', {carta: 'c-fla'}]]) assert.equal((await api('POST', '/figurinhas/' + r, b, u.t)).status, 400); assert.equal((await api('POST', '/figurinhas/constructor', {}, u.t)).status, 404);
  relogio += 864e5; const v = await api('GET', '/figurinhas', null, u.t); assert.equal(v.d.ganhou, 1); assert.equal((await album(u.t)).pk, pk + 1);
});

test('missões: só o que o servidor viu, uma vez por dia', async () => {
  const u = await conta(); await album(u.t); for (const q of ['chute', 'diretor']) assert.equal((await api('POST', '/figurinhas/missao', {qual: q}, u.t)).status, 409);
  await db.query('UPDATE usuarios SET cs_ultimo = $2, dj_vitorias = 2 WHERE id = $1', [u.id, diaBR(relogio)]); assert.deepEqual((await album(u.t)).missoes, {chute: 'pronta', diretor: 'pronta'});
  for (const q of ['chute', 'chute', 'diretor', 'diretor']) await api('POST', '/figurinhas/missao', {qual: q}, u.t); const a = await album(u.t); assert.equal(a.pk, 6); assert.deepEqual(a.missoes, {chute: 'feita', diretor: 'feita'});
  relogio += 864e5; assert.deepEqual((await album(u.t)).missoes, {chute: '', diretor: ''});
});

test('votação: um voto por conta, prazo de três dias e o mais votado leva', async () => {
  await db.query(`UPDATE fig_rodadas SET publicado_em = $1 WHERE r = 1`, [new Date(relogio).toISOString()]); relogio += 31_000;
  const us = [await conta(), await conta(), await conta()]; for (const [i, u] of us.entries()) { await album(u.t); assert.equal((await api('POST', '/figurinhas/votar', {carta: i ? '1-4' : '1-6'}, u.t)).status, 200); }
  const de = await api('POST', '/figurinhas/votar', {carta: '1-4'}, us[0].t); assert.equal(de.d.votos[1], '1-6', 'o primeiro voto fica'); assert.equal(de.d.album.pk, 5, 'um pacote só');
  let q = (await api('GET', '/catalogo')).d.rodadas[0]; assert.deepEqual(q.votos, {'1-4': 2, '1-6': 1}); assert.equal(q.vencedora, null); assert.equal(q.votando, true);
  relogio += 3 * 864e5; q = (await api('GET', '/catalogo')).d.rodadas[0]; assert.equal(q.vencedora, '1-4'); assert.equal(q.votando, false); const tarde = await conta(); assert.equal((await api('POST', '/figurinhas/votar', {carta: '1-4'}, tarde.t)).status, 409);
});

test('cópia de segurança leva álbum, votos e cartas; cópia antiga ainda abre', async () => {
  const par = generateKeyPairSync('rsa', {modulusLength: 2048, publicKeyEncoding: {type: 'spki', format: 'pem'}, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}}), partes = [];
  await escreverCopia(db, new Writable({write(x, _, ok) { partes.push(x); ok(); }}), par.publicKey); const copia = abrirCopia(Buffer.concat(partes), par.privateKey), para = await abrirBanco(); await restaurarCopia(para, copia);
  for (const t of ['fig_album ORDER BY usuario_id', 'fig_votos ORDER BY usuario_id', 'fig_cartas ORDER BY id']) { const ler = async b => (await b.query('SELECT * FROM ' + t)).rows, a = await ler(db); assert.ok(a.length); assert.deepEqual(await ler(para), a); }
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
