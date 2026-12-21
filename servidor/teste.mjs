// Testes da API das contas: node --test teste.mjs
// Banco Postgres na memória (PGlite), Google de mentira e e-mails guardados numa lista.

import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {SignJWT} from 'jose';
import {abrirBanco} from './banco.mjs';
import {criarRadar, espera} from './radar.mjs';
import {criarApp, estatisticas, senhaOk, normNome} from './app.mjs';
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

  const rk = await api('GET', '/ranking');
  assert.equal(rk.status, 200);
  const cs = rk.d.cs.find(r => r.nome === 'Craque');
  assert.deepEqual(cs, {nome: 'Craque', fav: 'fla', max: 2, vitorias: 3, media: 4});
  const dj = rk.d.dj.find(r => r.nome === 'Craque');
  assert.equal(dj.nota, 8.1);
  assert.equal(dj.dias, 30);

  const pf = await api('GET', '/torcedor/' + encodeURIComponent('craque'));
  assert.equal(pf.status, 200);
  assert.equal(pf.d.nome, 'Craque');
  assert.equal(pf.d.cs.posicao, 1);
  assert.equal(pf.d.email, undefined, 'perfil público não mostra e-mail');
  assert.equal((await api('GET', '/torcedor/naoexiste')).status, 404);
});

test('estatísticas limitam números impossíveis', () => {
  const agora = Date.UTC(2026, 11, 9);
  const e = estatisticas({fav: '<script>', g: {st: {w: 9999, max: 9999, sum: -5}}, dj: {n: 2, w: 50, bd: 999, bn: 99}}, agora);
  assert.equal(e.fav, null);
  assert.ok(e.cs_vitorias <= 6, 'não dá para ter mais vitórias que dias de jogo');
  assert.ok(e.cs_max <= e.cs_vitorias);
  assert.equal(e.dj_vitorias, 2);
  assert.equal(e.dj_dias, 30);
  assert.equal(e.dj_nota, 10);
  assert.deepEqual(estatisticas(null), {fav: null, cs_vitorias: 0, cs_max: 0, cs_chutes: 0, dj_partidas: 0, dj_vitorias: 0, dj_dias: 0, dj_nota: 0});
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
  for (let i = 0; i < 6; i++) {
    const r = await fetch(b2 + '/cadastro', {method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({nome: 'Robo' + i, email: `robo${i}@x.com`, senha: 'senha!forte'})});
    st.push(r.status);
  }
  s2.close();
  assert.deepEqual(st, [200, 200, 200, 200, 200, 429]);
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
