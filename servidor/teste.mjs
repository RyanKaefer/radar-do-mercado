// Testes da API das contas: node --test teste.mjs
// Banco Postgres na memória (PGlite), Google de mentira e e-mails guardados numa lista.

import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {SignJWT} from 'jose';
import {abrirBanco} from './banco.mjs';
import {criarRadar, espera} from './radar.mjs';
import {criarApp, criarOnline, diaBR, doProgresso, senhaOk, normNome} from './app.mjs';
import {torcedorOfensivo} from './nomes.mjs';
import {CARTAS, jogar, nota, novaPartida} from './diretor.mjs';
import {ARQUIVO, emTexto, lerCartas} from './gerar-cartas.mjs';
import {readFileSync} from 'node:fs';
import {generateKeyPairSync} from 'node:crypto';
import {Writable} from 'node:stream';
import {abrirCopia, chavePublica, escreverCopia, restaurarCopia} from './copia.mjs';
import {agrupar, conexao, doCloudflare} from './conexao.mjs';

let srv, base, db;
const emails = [];
const GOOGLE = {
  'tok-ana': {sub: 'g-ana', email: 'ana@gmail.com', email_verified: true, given_name: 'Ana', name: 'Ana Souza'},
  'tok-bia': {sub: 'g-bia', email: 'bia@x.com', email_verified: true, given_name: 'Bia'},
  'tok-sem-email': {sub: 'g-anon', given_name: 'Zé'}
};

before(async () => {
  db = await abrirBanco();
  const lidar = criarApp({
    db,
    segredo: 'x'.repeat(40),
    googleClientId: 'cliente-teste',
    verificarGoogle: async c => { if (!GOOGLE[c]) throw new Error('assinatura'); return GOOGLE[c]; },
    siteUrl: 'https://site.test/radar/',
    origens: ['https://site.test'],
    producao: false,
    limiteCadastro: 1000,
    enviarEmail: async m => { emails.push(m); }
  });
  srv = http.createServer(lidar);
  await new Promise(r => srv.listen(0, r));
  base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => srv.close());

async function api(metodo, caminho, corpo, token, cab = {}) {
  const r = await fetch(base + caminho, {
    method: metodo,
    headers: {'content-type': 'application/json', ...(token ? {authorization: 'Bearer ' + token} : {}), ...cab},
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  return {status: r.status, d: await r.json().catch(() => null), h: r.headers};
}
// O e-mail sai depois da resposta: espera ele chegar na lista.
const chegarem = async n => { for (let i = 0; i < 100 && emails.length < n; i++) await new Promise(r => setTimeout(r, 10)); await new Promise(r => setTimeout(r, 60)); };
const cadastrar = (nome, email, senha = 'senha!forte') => api('POST', '/cadastro', {nome, email, senha});

test('regras de senha e nome', () => {
  assert.equal(senhaOk('curta!'), false);
  assert.equal(senhaOk('semsimbolo123'), false);
  assert.equal(senhaOk('12345678!'), false); // sem letra
  assert.equal(senhaOk('flamengo!'), true);
  assert.equal(normNome('ab'), null);
  assert.equal(normNome('com espaço'), null);
  assert.equal(normNome('com-hifen'), null);
  assert.equal(normNome('_comeca'), null);
  assert.equal(normNome('João_10'), 'João_10');
});

test('cadastro, entrar e /eu', async () => {
  const c = await cadastrar('Ryan', 'Ryan@Exemplo.com');
  assert.equal(c.status, 200, JSON.stringify(c.d));
  assert.ok(c.d.token);
  assert.equal(c.d.usuario.email, 'ryan@exemplo.com');
  assert.equal(c.d.usuario.temSenha, true);
  assert.equal(c.d.progresso, null);

  assert.equal((await cadastrar('ryan', 'outro@x.com')).d.campo, 'nome', 'nome repetido, sem diferenciar maiúsculas');
  assert.equal((await cadastrar('Outro', 'RYAN@exemplo.com')).d.campo, 'email');
  assert.equal((await cadastrar('admin', 'adm@x.com')).status, 400);
  assert.equal((await api('POST', '/cadastro', {nome: 'Fraca', email: 'f@x.com', senha: '123'})).d.campo, 'senha');

  const ruim = await api('POST', '/entrar', {email: 'ryan@exemplo.com', senha: 'errada!!x'});
  assert.equal(ruim.status, 401);
  assert.match(ruim.d.erro, /^E-mail ou senha incorretos\./);
  assert.equal((await api('POST', '/entrar', {email: 'ninguem@x.com', senha: 'errada!!x'})).d.erro, ruim.d.erro, 'e-mail sem conta responde igual');

  const e = await api('POST', '/entrar', {email: ' RYAN@exemplo.com ', senha: 'senha!forte'});
  assert.equal(e.status, 200);
  const eu = await api('GET', '/eu', null, e.d.token);
  assert.equal(eu.status, 200);
  assert.equal(eu.d.usuario.nome, 'Ryan');
  assert.equal((await api('GET', '/eu')).status, 401);
  assert.equal((await api('GET', '/eu', null, e.d.token + 'x')).status, 401);
});

test('progresso: salvar, conflito entre aparelhos e ranking', async () => {
  const {d: {token}} = await cadastrar('Craque', 'craque@x.com');
  const prog = {fav: 'fla', seen: true, ss: {}, g: {st: {w: 3, cur: 2, max: 2, sum: 12}}, dj: {n: 4, w: 2, bd: 30, bn: 7.3}, q: 'busca'};
  const s1 = await api('PUT', '/progresso', {progresso: prog, base: null}, token);
  assert.equal(s1.status, 200, JSON.stringify(s1.d));

  // Outro aparelho que não viu esse salvamento leva 409 com o progresso mais novo.
  const s2 = await api('PUT', '/progresso', {progresso: {fav: 'pal'}, base: null}, token);
  assert.equal(s2.status, 409);
  assert.equal(s2.d.progresso.fav, 'fla');
  assert.equal(s2.d.progresso.q, undefined, 'a busca não é guardada');

  // Com a base certa, salva.
  const s3 = await api('PUT', '/progresso', {progresso: {...prog, dj: {...prog.dj, bn: 8.1}}, base: s1.d.progressoEm}, token);
  assert.equal(s3.status, 200, JSON.stringify(s3.d));
  // "forcar" passa por cima (a pessoa escolheu o progresso deste aparelho).
  assert.equal((await api('PUT', '/progresso', {progresso: {...prog, dj: {...prog.dj, bn: 8.1}}, base: null, forcar: true}, token)).status, 200);

  // Os totais que o navegador manda não valem; o acerto de hoje vale uma vez só, por mais que salve.
  const hoje = {...prog, g: {st: {w: 900, cur: 900, max: 900, sum: 900, last: diaBR()}, d: {k: diaBR(), gs: [1, 2, 3, 4]}}};
  await Promise.all(Array.from({length: 5}, () => api('PUT', '/progresso', {progresso: hoje, forcar: true}, token)));
  const rk = await api('GET', '/ranking');
  assert.equal(rk.status, 200);
  const cs = rk.d.cs.find(r => r.nome === 'Craque');
  assert.deepEqual(cs, {nome: 'Craque', fav: 'fla', max: 1, vitorias: 1, media: 4});
  assert.equal(rk.d.dj.find(r => r.nome === 'Craque'), undefined, 'nota inventada não entra');

  const pf = await api('GET', '/torcedor/' + encodeURIComponent('craque'));
  assert.equal(pf.status, 200);
  assert.equal(pf.d.nome, 'Craque');
  assert.equal(pf.d.cs.posicao, 1);
  assert.equal(pf.d.email, undefined, 'perfil público não mostra e-mail');
  assert.equal((await api('GET', '/torcedor/naoexiste')).status, 404);
});

test('Chute o Craque: só vale hoje ou ontem, e a sequência é contada pelo servidor', async () => {
  const agora = Date.parse('2026-12-22T01:30:00Z'); // ainda dia 21 em Brasília
  const com = (last, d) => doProgresso({fav: 'fla', g: {st: {w: 2, sum: 9, last}, d}}, agora);
  assert.deepEqual(com('2026-12-21', {k: '2026-12-21', gs: [1, 2]}), {fav: 'fla', dia: '2026-12-21', vespera: '2026-12-20', chutes: 2});
  assert.deepEqual(com('2026-12-20', {k: '2026-12-21', gs: []}), {fav: 'fla', dia: '2026-12-20', vespera: '2026-12-19', chutes: 5});
  for (const d of ['2026-12-19', '2026-12-22', '9999-01-01', '', null, {}]) assert.equal(com(d).dia, null, String(d));
  for (const x of [null, [], 'x', {g: 1}, {g: {st: 'a', d: 3}}]) assert.equal(doProgresso(x, agora).dia, null);

  const {d: {token}} = await cadastrar('Sequente', 'sequente@x.com');
  const salvar = last => api('PUT', '/progresso', {progresso: {g: {st: {w: 1, sum: 3, last}}}, forcar: true}, token);
  const ver = async () => (await db.query(`SELECT cs_max, cs_atual, cs_vitorias, cs_chutes FROM usuarios WHERE nome = 'Sequente'`)).rows[0];
  await salvar(diaBR(Date.now(), 1)); await salvar(diaBR()); await salvar(diaBR(Date.now(), 1)); await salvar(diaBR());
  assert.deepEqual(await ver(), {cs_max: 2, cs_atual: 2, cs_vitorias: 2, cs_chutes: 6});
  await db.query(`UPDATE usuarios SET cs_ultimo = '2026-12-06', cs_max = 7, cs_atual = 7 WHERE nome = 'Sequente'`);
  await salvar(diaBR());
  assert.deepEqual(await ver(), {cs_max: 7, cs_atual: 1, cs_vitorias: 3, cs_chutes: 9}, 'pulou um dia: recomeça, mas o recorde fica');
});

test('banco: contas de antes continuam a sequência, uma vez só', async () => {
  const b = await abrirBanco(), {ESQUEMA} = await import('./banco.mjs');
  await b.query(`INSERT INTO usuarios (nome, nome_chave, cs_max, progresso, cs_ultimo) VALUES
    ('A', 'a', 4, '{"g":{"st":{"cur":3,"last":"2026-12-20"}}}', NULL), ('B', 'b', 2, '{"g":{"st":{"cur":"x","last":"9999-12-20"}}}', NULL), ('C', 'c', 0, NULL, NULL)`);
  await b.query(`INSERT INTO usuarios (nome, nome_chave, progresso) VALUES ('D', 'd', '{"g":{"st":{"cur":9,"last":"2026-12-20"}}}')`);
  await b.exec(ESQUEMA);
  assert.deepEqual((await b.query('SELECT nome, cs_atual, cs_ultimo FROM usuarios ORDER BY nome')).rows, [
    {nome: 'A', cs_atual: 3, cs_ultimo: '2026-12-20'}, {nome: 'B', cs_atual: 0, cs_ultimo: ''}, {nome: 'C', cs_atual: 0, cs_ultimo: ''}, {nome: 'D', cs_atual: null, cs_ultimo: ''}]);
});

test('Diretor: as cartas do servidor são as mesmas do site', () => {
  assert.equal(readFileSync(ARQUIVO, 'utf8').replace(/\r/g, ''), emTexto(lerCartas()), 'rode: node servidor/gerar-cartas.mjs');
  for (const c of Object.values(CARTAS)) for (const o of [c.l, c.r]) for (const x of [o, o.alt].filter(Boolean)) {
    assert.equal(x.e.length, 4);
    if (x.nx) assert.ok(CARTAS[x.nx[0]]);
  }
});

test('Diretor: 3 mil partidas sorteadas seguem as regras', () => {
  let ganhas = 0;
  for (let i = 0; i < 3000; i++) {
    let p = novaPartida([['a', 'c'], ['b', 'v']], ['churrasco']);
    const saiu = [];
    while (!p.fim) {
      saiu.push(p.cur);
      if (p.dia === 27) assert.match(p.cur, /^prazo/);
      if (p.dia === 30) assert.match(p.cur, /^fim/);
      p = JSON.parse(JSON.stringify(p));
      jogar(p, Math.random() < .5 ? 'l' : 'r');
      assert.ok(p.m.every(v => Number.isInteger(v) && v >= 0 && v <= 100));
    }
    assert.equal(p.fim.w === 0, p.m.some(v => v === 0));
    if (p.fim.w) { ganhas++; assert.equal(saiu.length, 30); assert.ok(saiu.includes('@a') && saiu.includes('@b')); }
  }
  assert.ok(ganhas > 0 && ganhas < 3000, String(ganhas));
  assert.equal(nota([100, 100, 100, 100]), 10);
});

test('Diretor pela API: só partida jogada no servidor entra no ranking', async () => {
  const {d: {token}} = await cadastrar('Diretora', 'diretora@x.com');
  const {d: {token: outro}} = await cadastrar('Intrusa', 'intrusa@x.com');
  const nova = async () => (await api('POST', '/diretor/nova', {negocios: [['neto', 'c']]}, token)).d;
  const ir = (b, t = token) => api('POST', '/diretor/jogar', b, t);
  const linha = async () => (await db.query(`SELECT dj_partidas AS n, dj_vitorias AS w, dj_dias AS dias, dj_nota AS nota FROM usuarios WHERE nome = 'Diretora'`)).rows[0];

  const a = await nova();
  assert.deepEqual(Object.keys(a).sort(), ['cur', 'dia', 'id', 'm'], 'o baralho não vai para o navegador');
  assert.equal((await ir({id: a.id, dia: 1, lado: 'l'}, outro)).status, 409, 'partida de outra pessoa');
  assert.equal((await ir({id: a.id, dia: 30, lado: 'l'})).status, 409, 'pular dias');
  assert.equal((await ir({id: a.id, dia: 1, lado: 'x'})).status, 400);
  assert.equal((await api('POST', '/diretor/jogar', {id: a.id, dia: 1, lado: 'l'})).status, 401);
  assert.equal((await api('POST', '/diretor/outra', {}, token)).status, 404);
  assert.equal((await api('POST', '/diretor/nova', {negocios: [['x', 'c'], ['x', 'v']]}, token)).status, 400);
  // Várias tentativas juntas para o mesmo dia dão todas o mesmo sorteio.
  const juntas = await Promise.all(Array.from({length: 8}, (_, i) => ir({id: a.id, dia: 1, lado: i % 2 ? 'l' : 'r'})));
  for (const r of juntas) { assert.equal(r.status, 200); assert.deepEqual(r.d, juntas[0].d); }

  let melhor = 0, dias = 0, n = 0, w = 0;
  for (; n < 12; n++) {
    let p = await nova(), r;
    do { r = (await ir({id: p.id, dia: p.dia, lado: Math.random() < .5 ? 'l' : 'r'})).d; assert.ok(r.dl, JSON.stringify(r)); if (!r.fim) p = {...p, dia: r.dia}; } while (!r.fim);
    assert.deepEqual((await ir({id: p.id, dia: p.dia, lado: 'l'})).d, r, 'repetir o último dia não soma de novo');
    if (r.fim.w) { w++; melhor = Math.max(melhor, nota(r.m)); }
    dias = Math.max(dias, r.fim.w ? 30 : p.dia - 1);
  }
  const l = await linha();
  assert.deepEqual({...l, nota: Math.round(l.nota * 10) / 10}, {n, w, dias, nota: melhor});
  await api('PUT', '/progresso', {progresso: {dj: {n: 99, w: 99, bd: 30, bn: 10}}, forcar: true}, token);
  assert.deepEqual(await linha(), l, 'salvar o progresso não mexe na nota');
});

test('trocar nome', async () => {
  const {d: {token}} = await cadastrar('Velho', 'velho@x.com');
  await cadastrar('Ocupado', 'ocupado@x.com');
  assert.equal((await api('POST', '/nome', {nome: 'ocupado'}, token)).status, 409);
  assert.equal((await api('POST', '/nome', {nome: 'tem espaço'}, token)).status, 400);
  const ok = await api('POST', '/nome', {nome: 'Novo.Nome'}, token);
  assert.equal(ok.status, 200);
  assert.equal(ok.d.usuario.nome, 'Novo.Nome');
  assert.equal((await api('GET', '/torcedor/velho')).status, 404);
});

test('trocar senha derruba os outros aparelhos', async () => {
  const {d: {token: t1}} = await cadastrar('Troca', 'troca@x.com');
  assert.equal((await api('POST', '/senha', {atual: 'errada!x1', nova: 'nova!senha'}, t1)).status, 403);
  const r = await api('POST', '/senha', {atual: 'senha!forte', nova: 'nova!senha'}, t1);
  assert.equal(r.status, 200);
  assert.equal((await api('GET', '/eu', null, t1)).status, 401, 'token antigo não vale mais');
  assert.equal((await api('GET', '/eu', null, r.d.token)).status, 200, 'o novo vale');
  assert.equal((await api('POST', '/entrar', {email: 'troca@x.com', senha: 'nova!senha'})).status, 200);
});

test('esqueci minha senha', async () => {
  await cadastrar('Esquecido', 'esq@x.com');
  emails.length = 0;
  assert.deepEqual((await api('POST', '/esqueci', {email: 'naotem@x.com'})).d, {ok: true});
  await chegarem(0);
  assert.equal(emails.length, 0, 'e-mail sem conta: mesma resposta, nada enviado');
  assert.deepEqual((await api('POST', '/esqueci', {email: 'ESQ@x.com'})).d, {ok: true});
  await chegarem(1);
  assert.equal(emails.length, 1);
  assert.match(emails[0].html, /Esquecido/);
  const token = /#redefinir-([0-9a-f]{64})/.exec(emails[0].texto)[1];
  assert.ok(emails[0].texto.includes('https://site.test/radar/#redefinir-'), 'link usa o SITE_URL, não o cabeçalho Host');

  assert.equal((await api('POST', '/redefinir', {token, senha: 'fraca'})).status, 400);
  const r = await api('POST', '/redefinir', {token, senha: 'outra!senha'});
  assert.equal(r.status, 200, JSON.stringify(r.d));
  assert.equal(r.d.usuario.emailVerificado, true);
  assert.equal((await api('POST', '/redefinir', {token, senha: 'outra!senha'})).status, 400, 'o link vale uma vez só');
  assert.equal((await api('POST', '/entrar', {email: 'esq@x.com', senha: 'outra!senha'})).status, 200);
  assert.equal((await api('POST', '/entrar', {email: 'esq@x.com', senha: 'senha!forte'})).status, 401);

  // No máximo 3 e-mails por hora para a mesma conta (um já foi enviado acima).
  emails.length = 0;
  for (let i = 0; i < 5; i++) assert.deepEqual((await api('POST', '/esqueci', {email: 'esq@x.com'})).d, {ok: true});
  await chegarem(2);
  assert.equal(emails.length, 2);
});

test('login com Google', async () => {
  const a = await api('POST', '/google', {credencial: 'tok-ana'});
  assert.equal(a.status, 200, JSON.stringify(a.d));
  assert.equal(a.d.novo, true);
  assert.equal(a.d.usuario.nome, 'Ana');
  assert.equal(a.d.usuario.google, true);
  assert.equal(a.d.usuario.temSenha, false);
  const de_novo = await api('POST', '/google', {credencial: 'tok-ana'});
  assert.equal(de_novo.d.usuario.id, a.d.usuario.id, 'mesma conta na segunda vez');
  assert.equal(de_novo.d.novo, undefined);

  // Conta só do Google tentando entrar com senha recebe a dica certa.
  assert.match((await api('POST', '/entrar', {email: 'ana@gmail.com', senha: 'qualquer!1'})).d.erro, /Google/);
  // E pode criar uma senha sem informar a atual.
  assert.equal((await api('POST', '/senha', {nova: 'agora!tem'}, a.d.token)).status, 200);
  assert.equal((await api('POST', '/entrar', {email: 'ana@gmail.com', senha: 'agora!tem'})).status, 200);

  assert.equal((await api('POST', '/google', {credencial: 'falso'})).status, 401);
  const anon = await api('POST', '/google', {credencial: 'tok-sem-email'});
  assert.equal(anon.status, 200);
  assert.equal(anon.d.usuario.email, null);
  assert.match(anon.d.usuario.nome, /^Torcedor\d+$/, '"Zé" é curto demais e vira Torcedor + número');
});

test('Google liga na conta com o mesmo e-mail e tira a senha de quem não provou o e-mail', async () => {
  // Alguém cadastrou bia@x.com com senha, sem provar que é dona do e-mail.
  const intruso = await cadastrar('Intruso', 'bia@x.com');
  const g = await api('POST', '/google', {credencial: 'tok-bia'});
  assert.equal(g.status, 200);
  assert.equal(g.d.vinculada, true);
  assert.equal(g.d.usuario.id, intruso.d.usuario.id);
  assert.equal(g.d.usuario.temSenha, false, 'a senha antiga deixa de valer');
  assert.equal((await api('GET', '/eu', null, intruso.d.token)).status, 401, 'a sessão antiga cai');
  assert.equal((await api('POST', '/entrar', {email: 'bia@x.com', senha: 'senha!forte'})).status, 401);
});

test('excluir conta', async () => {
  const {d: {token}} = await cadastrar('Saindo', 'saindo@x.com');
  assert.equal((await api('DELETE', '/conta', {confirmacao: 'outro'}, token)).status, 400);
  assert.equal((await api('DELETE', '/conta', {confirmacao: 'saindo'}, token)).status, 200);
  assert.equal((await api('GET', '/eu', null, token)).status, 401);
  assert.equal((await api('POST', '/entrar', {email: 'saindo@x.com', senha: 'senha!forte'})).status, 401);
});

test('CORS só para os sites liberados', async () => {
  const ok = await fetch(base + '/eu', {method: 'OPTIONS', headers: {origin: 'https://site.test'}});
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://site.test');
  assert.match(ok.headers.get('access-control-allow-headers'), /authorization/);
  const ruim = await fetch(base + '/eu', {method: 'OPTIONS', headers: {origin: 'https://malvado.com'}});
  assert.equal(ruim.headers.get('access-control-allow-origin'), null);
  assert.equal((await api('GET', '/config')).d.google, 'cliente-teste');
  assert.equal((await api('GET', '/naoexiste')).status, 404);
  const grande = await fetch(base + '/cadastro', {method: 'POST', body: 'x'.repeat(400_000)});
  assert.equal(grande.status, 413);
});

test('muitas senhas erradas bloqueiam a conta por um tempo', async () => {
  await cadastrar('Alvo', 'alvo@x.com');
  for (let i = 0; i < 8; i++) await api('POST', '/entrar', {email: 'alvo@x.com', senha: 'chute!' + i});
  const r = await api('POST', '/entrar', {email: 'alvo@x.com', senha: 'senha!forte'});
  assert.equal(r.status, 429);
});

test('limite de contas novas por conexão', async () => {
  const lidar = criarApp({db, segredo: 'y'.repeat(40), siteUrl: 'https://site.test/', origens: [], producao: false});
  const s2 = http.createServer(lidar);
  await new Promise(r => s2.listen(0, r));
  const b2 = `http://127.0.0.1:${s2.address().port}`;
  const st = [];
  for (let i = 0; i < 201; i++) {
    const r = await fetch(b2 + '/cadastro', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({nome: 'Robo' + i, email: `robo${i}@x.com`, senha: 'senha!forte'})});
    st.push(r.status);
  }
  s2.close();
  assert.deepEqual(st, [...Array(200).fill(200), 429]);
});

test('radar: chama no minuto 5 de cada hora e tenta de novo se falhar', async () => {
  const H = 3600000, T0 = Date.UTC(2027, 0, 5, 10, 0);
  assert.equal(espera(T0), 5 * 60000);
  assert.equal(espera(T0 + 5 * 60000), H);
  assert.equal(espera(T0 + 30 * 60000), 35 * 60000);
  const fila = [], pedidos = [], avisos = []; let resposta = {ok: true, status: 204};
  const radar = criarRadar({chave: 'segredo-x', agora: () => T0, agendar: (f, ms) => { fila.push({f, ms}); }, diz: m => avisos.push(m),
    buscar: async (u, o) => { pedidos.push({u, o}); return resposta; }});
  assert.equal(radar.iniciar(), true);
  assert.equal(pedidos.length, 0);
  await fila.shift().f();
  assert.match(pedidos[0].u, /radar-do-mercado\/actions\/workflows\/radar\.yml\/dispatches$/);
  assert.deepEqual(JSON.parse(pedidos[0].o.body), {ref: 'main'});
  assert.equal(radar.estado().ok, true);
  assert.equal(fila.length, 1);
  resposta = {ok: false, status: 401};
  await fila.shift().f();
  assert.deepEqual(fila.map(x => x.ms), [5 * 60000, 5 * 60000]);
  assert.match(avisos[0], /401/);
  assert.ok(!JSON.stringify([avisos, radar.estado()]).includes('segredo-x'));
  assert.equal(criarRadar({chave: ''}).iniciar(), false);
});

// Uma API separada, com o IP vindo do cabeçalho (como no Railway), para os testes de ataque.
async function comApi(opcoes, f) {
  const s = http.createServer(criarApp({db, segredo: 'z'.repeat(40), siteUrl: 'https://site.test/', origens: [], producao: true, limiteCadastro: 1000, ...opcoes}));
  await new Promise(r => s.listen(0, r));
  const b = `http://127.0.0.1:${s.address().port}`;
  const pedir = async (ip, m, p, corpo, token, cab = {}) => {
    const r = await fetch(b + p, {method: m, headers: {'content-type': 'application/json', 'x-real-ip': ip, ...(token ? {authorization: 'Bearer ' + token} : {}), ...cab}, body: corpo && JSON.stringify(corpo)});
    return {status: r.status, d: await r.json().catch(() => null)};
  };
  try { await f(pedir); } finally { s.close(); s.closeAllConnections(); }
}

test('ataque: senhas mandadas todas juntas não passam do limite', () => comApi({}, async pedir => {
  await pedir('1.1.1.1', 'POST', '/cadastro', {nome: 'Rajada', email: 'rajada@x.com', senha: 'senha!forte'});
  const l = await Promise.all(Array.from({length: 60}, (_, i) => pedir('6.6.6.6', 'POST', '/entrar', {email: 'rajada@x.com', senha: 'chute!' + i})));
  assert.equal(l.filter(r => r.status === 401).length, 8);
  assert.equal(l.filter(r => r.status === 429).length, 52);
}));

test('ataque: errar a senha dos outros não tranca o dono', () => comApi({}, async pedir => {
  await pedir('1.1.1.1', 'POST', '/cadastro', {nome: 'Dono', email: 'dono@x.com', senha: 'senha!forte'});
  for (let ip = 0; ip < 6; ip++) await Promise.all(Array.from({length: 8}, () => pedir('6.6.7.' + ip, 'POST', '/entrar', {email: 'dono@x.com', senha: 'chute!11'})));
  assert.equal((await pedir('6.6.8.8', 'POST', '/entrar', {email: 'dono@x.com', senha: 'chute!11'})).status, 429, 'o total por conta também tem limite');
  assert.equal((await pedir('1.1.1.1', 'POST', '/entrar', {email: 'dono@x.com', senha: 'senha!forte'})).status, 200, 'a conexão do dono continua entrando');
}));

test('ataque: fila de senhas cheia recusa sem travar o resto', () => comApi({}, async pedir => {
  const l = Promise.all(Array.from({length: 150}, (_, i) => pedir('7.7.7.' + i, 'POST', '/entrar', {email: `fila${i}@x.com`, senha: 'chute!11'})));
  const st = (await l).map(r => r.status);
  assert.ok(st.includes(503) && st.every(s => s === 401 || s === 503), String([...new Set(st)]));
  assert.equal((await pedir('7.7.7.1', 'GET', '/saude')).status, 200);
}));

test('limite geral por conexão e corpo pequeno fora do progresso', () => comApi({limiteGeral: 20}, async pedir => {
  const st = [];
  for (let i = 0; i < 21; i++) st.push((await pedir('8.8.8.8', 'GET', '/ranking')).status);
  assert.deepEqual([st[19], st[20]], [200, 429]);
  assert.equal((await pedir('8.8.8.9', 'GET', '/ranking')).status, 200, 'outra conexão não é afetada');
  assert.equal((await pedir('8.8.8.9', 'POST', '/entrar', {email: 'a@x.com', senha: 'x'.repeat(20000)})).status, 413);
}));

test('sair cancela o token deste aparelho e só dele', async () => {
  const {d: {token: a}} = await cadastrar('Sair', 'sair@x.com');
  const {d: {token: b}} = await api('POST', '/entrar', {email: 'sair@x.com', senha: 'senha!forte'});
  assert.equal((await api('POST', '/sair', {}, a)).status, 200);
  assert.equal((await api('GET', '/eu', null, a)).status, 401);
  assert.equal((await api('GET', '/eu', null, b)).status, 200);
});

test('token de antes desta versão (sem sid) continua entrando e também pode sair', async () => {
  const {d: {usuario}} = await cadastrar('Antigo', 'antigo@x.com');
  const t = await new SignJWT({uid: usuario.id, sv: 0}).setProtectedHeader({alg: 'HS256'}).setIssuedAt(Math.floor(Date.now() / 1000) - 8 * 86400).setExpirationTime('60d').sign(new TextEncoder().encode('x'.repeat(40)));
  const eu = await api('GET', '/eu', null, t);
  assert.equal(eu.status, 200);
  assert.ok(eu.d.token, 'token com mais de 7 dias é renovado');
  assert.equal((await api('POST', '/sair', {}, eu.d.token)).status, 200);
  assert.equal((await api('GET', '/eu', null, t)).status, 401, 'sair com o renovado cancela também o antigo');
});

test('de quem é o pedido: Cloudflare diz o visitante, os outros não podem inventar', () => {
  const de = h => conexao({headers: h, socket: {remoteAddress: '10.0.0.1'}}, true);
  assert.deepEqual(de({'x-real-ip': '200.1.2.3', 'x-forwarded-for': '172.68.1.1, 100.64.0.2', 'cf-connecting-ip': '200.1.2.3'}), {ip: '200.1.2.3', cf: true});
  assert.deepEqual(de({'x-real-ip': '200.9.9.9', 'x-forwarded-for': '200.9.9.9, 100.64.0.2', 'cf-connecting-ip': '1.2.3.4'}), {ip: '200.9.9.9', cf: false});
  assert.deepEqual(de({'x-real-ip': '200.9.9.9', 'x-forwarded-for': '172.68.1.1, 200.9.9.9, 100.64.0.2'}), {ip: '200.9.9.9', cf: false});
  assert.deepEqual(de({'x-real-ip': '172.68.1.1', 'cf-connecting-ip': '200.1.2.3'}), {ip: '200.1.2.3', cf: true});
  assert.deepEqual(de({'x-real-ip': '200.9.9.9', 'cf-connecting-ip': '1.2.3.4'}), {ip: '200.9.9.9', cf: false});
  assert.deepEqual(de({'x-real-ip': '172.68.1.1'}), {ip: '172.68.1.1', cf: false});
  assert.deepEqual(de({'x-real-ip': '172.68.1.1', 'cf-connecting-ip': 'lixo'}), {ip: '172.68.1.1', cf: false});
  assert.deepEqual(de({'x-forwarded-for': '1.1.1.1, 200.8.8.8'}), {ip: '200.8.8.8', cf: false});
  assert.deepEqual([doCloudflare('::ffff:104.16.0.9'), doCloudflare('2606:4700::1'), doCloudflare('8.8.8.8'), doCloudflare('')], [true, true, false, false]);
  assert.equal(agrupar('2804:14c:1:2:aaaa::1'), agrupar('2804:014C:0001:0002:bbbb:1:2:3'));
  assert.notEqual(agrupar('2804:14c:1:2::1'), agrupar('2804:14c:1:3::1'));
  assert.equal(agrupar('2804::1'), '2804:0:0:0::/64');
});

test('pelo Cloudflare o limite é por visitante, e trocar de IPv6 na mesma casa não escapa', () => comApi({limiteGeral: 5}, async pedir => {
  const cf = ip => pedir('172.68.1.1', 'GET', '/ranking', null, null, {'cf-connecting-ip': ip});
  for (let i = 0; i < 5; i++) assert.equal((await cf('2804:1:2:3::' + (i + 1))).status, 200);
  assert.equal((await cf('2804:1:2:3::99')).status, 429);
  assert.equal((await cf('2804:1:2:4::1')).status, 200);
}));

test('só Cloudflare: quem chega direto é recusado, menos a conferência do Railway', () => comApi({soCloudflare: true}, async pedir => {
  assert.equal((await pedir('200.1.1.1', 'GET', '/ranking')).status, 403);
  assert.equal((await pedir('200.1.1.1', 'GET', '/ranking', null, null, {'cf-connecting-ip': '1.2.3.4'})).status, 403);
  assert.equal((await pedir('1.2.3.4', 'GET', '/ranking', null, null, {'x-forwarded-for': '172.68.1.1, 100.64.0.2', 'cf-connecting-ip': '1.2.3.4'})).status, 200);
  assert.equal((await pedir('200.1.1.1', 'GET', '/saude')).status, 200);
}));

test('cópia de segurança: sai criptografada e volta igual num banco novo', async () => {
  const par = generateKeyPairSync('rsa', {modulusLength: 2048, publicKeyEncoding: {type: 'spki', format: 'pem'}, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}});
  const outra = generateKeyPairSync('rsa', {modulusLength: 2048, publicKeyEncoding: {type: 'spki', format: 'pem'}, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}});
  const de = await abrirBanco();
  for (let i = 1; i <= 120; i++) await de.query('INSERT INTO usuarios (nome, nome_chave, email, senha_hash, progresso, progresso_em, dj_nota) VALUES ($1, $2, $3, $4, $5, now(), 7.3)',
    ['Zé' + i, 'zé' + i, `z${i}@segredo.com`, '$2b$hash' + i, i % 3 ? JSON.stringify({g: {st: {w: i}}, t: 'ação "x"\nfim'}) : null]);
  await de.query('DELETE FROM usuarios WHERE id IN (7, 60)');
  await de.query(`INSERT INTO sessoes_encerradas VALUES ('viva', now() + interval '1 day'), ('velha', now() - interval '1 day')`);
  const partes = [];
  await escreverCopia(de, new Writable({write(c, _, ok) { partes.push(c); ok(); }}), par.publicKey);
  const arq = Buffer.concat(partes);
  assert.ok(!arq.includes('segredo.com') && !arq.includes('hash'));
  assert.throws(() => abrirCopia(arq, outra.privateKey));
  assert.throws(() => abrirCopia(arq.subarray(0, -40), par.privateKey), 'cortada');
  const mexida = Buffer.from(arq); mexida[arq.length - 60] ^= 1;
  assert.throws(() => abrirCopia(mexida, par.privateKey), 'mexida');

  const c = abrirCopia(arq, par.privateKey), para = await abrirBanco();
  await restaurarCopia(para, c);
  const tudo = async b => (await b.query('SELECT * FROM usuarios ORDER BY id')).rows;
  const [a, b] = [await tudo(de), await tudo(para)];
  assert.equal(b.length, 118);
  assert.deepEqual(b, a);
  assert.deepEqual((await para.query('SELECT sid FROM sessoes_encerradas')).rows, [{sid: 'viva'}]);
  assert.equal((await para.query(`INSERT INTO usuarios (nome, nome_chave) VALUES ('Novo', 'novo') RETURNING id`)).rows[0].id, 121, 'conta nova não repete número');
  await assert.rejects(restaurarCopia(para, c), /já tem contas/);
  assert.match(chavePublica(), /BEGIN PUBLIC KEY/);
});

test('cópia de segurança: só entrega para quem o GitHub confirma', () => comApi({verificarCopia: async t => { if (t === 'erro') throw new Error('x'); return t === 'bom'; }}, async pedir => {
  assert.equal((await pedir('3.3.3.1', 'GET', '/copia')).status, 401);
  assert.equal((await pedir('3.3.3.1', 'GET', '/copia', null, 'ruim')).status, 401);
  assert.equal((await pedir('3.3.3.1', 'GET', '/copia', null, 'erro')).status, 401);
  assert.equal((await pedir('3.3.3.1', 'GET', '/copia', null, 'bom')).status, 200);
  for (let i = 0; i < 10; i++) await pedir('3.3.3.2', 'GET', '/copia', null, 'ruim');
  assert.equal((await pedir('3.3.3.2', 'GET', '/copia', null, 'bom')).status, 429);
}));

test('nome ofensivo não entra no ranking, e nome normal passa', async () => {
  for (const n of ['caralho', 'Hitler88', 'viado10', 'PutaQue', 'cu_1903', 'Pau', 'P0rra']) assert.equal(torcedorOfensivo(n), true, n);
  for (const n of ['Ryan', 'Cuca', 'Paulo', 'RolaABola', 'Curitiba1909', 'Nazareno', 'Computador', 'Reputacao', 'Macae', 'Cuiabano', 'Pau_Grande']) assert.equal(torcedorOfensivo(n), false, n);
  const r = await cadastrar('PutaQue', 'feio@x.com');
  assert.equal(r.status, 400); assert.equal(r.d.campo, 'nome');
  const {d} = await cadastrar('Comportado', 'bom@x.com');
  assert.equal((await api('POST', '/nome', {nome: 'hitler'}, d.token)).status, 400);
  GOOGLE['tok-feio'] = {sub: 'g-feio', email: 'feio2@gmail.com', email_verified: true, given_name: 'Caralho'};
  const g = await api('POST', '/google', {credencial: 'tok-feio'});
  assert.equal(g.status, 200); assert.match(g.d.usuario.nome, /^Torcedor/);
});

test('pessoas online: conta cada aba uma vez e esquece quem saiu', async () => {
  const o = criarOnline({validade: 100, maximo: 3});
  o.avisar('a', 0); o.avisar('b', 50); o.avisar('a', 60);
  assert.equal(o.total(60), 2);
  assert.equal(o.total(155), 1, 'b parou de avisar');
  assert.equal(o.total(160), 0);
  for (const x of ['a', 'b', 'c', 'd']) o.avisar(x, 200);
  assert.equal(o.total(200), 3, 'tem um máximo');

  const id = n => String(n).padStart(16, 'x');
  assert.equal((await api('POST', '/online', {id: id(1)})).d.n, 1);
  assert.equal((await api('POST', '/online', {id: id(1)})).d.n, 1);
  assert.equal((await api('POST', '/online', {id: id(2)})).d.n, 2);
  assert.equal((await api('POST', '/online', {})).status, 400);
  assert.equal((await api('POST', '/online', {id: '<b>'})).status, 400);
});

test('confirmar o e-mail com código', async () => {
  const a = (await cadastrar('Confirma', 'conf@x.com')).d, b = (await cadastrar('OutraConta', 'outra-conf@x.com')).d;
  emails.length = 0;
  assert.equal(a.usuario.emailVerificado, false);
  assert.equal((await api('POST', '/confirmar/enviar')).status, 401, 'só com a conta aberta');
  assert.equal((await api('POST', '/confirmar/outra', {}, a.token)).status, 404);
  assert.equal((await api('POST', '/confirmar/enviar', null, a.token)).status, 200);
  const velho = /: (\d{6})/.exec(emails[0].texto)[1];
  assert.equal(emails[0].para, 'conf@x.com');
  assert.equal((await api('POST', '/confirmar/enviar', null, a.token)).status, 200);
  const cod = /: (\d{6})/.exec(emails[1].texto)[1];
  if (velho !== cod) assert.equal((await api('POST', '/confirmar', {codigo: velho}, a.token)).status, 400, 'só o último código vale');
  assert.equal((await api('POST', '/confirmar', {codigo: cod}, b.token)).status, 400, 'o código de uma conta não serve em outra');
  assert.equal((await api('POST', '/confirmar', {}, a.token)).status, 400);
  const r = await api('POST', '/confirmar', {codigo: cod.slice(0, 3) + ' ' + cod.slice(3)}, a.token);
  assert.equal(r.status, 200, JSON.stringify(r.d)); assert.equal(r.d.usuario.emailVerificado, true);
  assert.equal((await api('GET', '/eu', null, a.token)).d.usuario.emailVerificado, true);
  // código vencido, e limite de tentativas e de envios
  await api('POST', '/confirmar/enviar', null, b.token);
  const vence = /: (\d{6})/.exec(emails.at(-1).texto)[1];
  await db.query(`UPDATE tokens SET expira_em = now() - interval '1 minute' WHERE usuario_id = $1`, [b.usuario.id]);
  assert.equal((await api('POST', '/confirmar', {codigo: vence}, b.token)).status, 400, 'vencido');
  for (let i = 0; i < 6; i++) await api('POST', '/confirmar', {codigo: '000000'}, b.token);
  assert.equal((await api('POST', '/confirmar', {codigo: '000000'}, b.token)).status, 429);
  for (let i = 0; i < 2; i++) assert.equal((await api('POST', '/confirmar/enviar', null, b.token)).status, 200);
  assert.equal((await api('POST', '/confirmar/enviar', null, b.token)).status, 429);
});
