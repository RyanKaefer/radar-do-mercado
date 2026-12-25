// Testes do Sócio do Radar: node --test teste-socios.mjs
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createHmac, generateKeyPairSync} from 'node:crypto';
import {Writable} from 'node:stream';
import {abrirBanco} from './banco.mjs';
import {criarApp} from './app.mjs';
import {abrirCopia, escreverCopia, restaurarCopia} from './copia.mjs';
import {criarMercadoPago} from './mercadopago.mjs';
import {POR_SETOR, nomeCamisa, planos, validade} from './socios.mjs';

const DIA = 864e5, SEGREDO = 'segredo-dos-avisos';
let relogio = Date.parse('2027-02-10T15:00:00Z'), db, fechar = [], quebra = false, nPag = 1000;
const emails = [], pedidos = [], pagamentos = new Map();
// Mercado Pago de mentira, com as mesmas respostas da API de verdade
const falso = async (url, o) => {
  assert.equal(o.headers.authorization, 'Bearer CHAVE'); const u = new URL(url), r = (s, d) => new Response(JSON.stringify(d), {status: s});
  if (quebra) return r(500, {message: 'fora'});
  if (u.pathname === '/v1/orders' && o.method === 'POST') {
    const p = JSON.parse(o.body), pix = p.processing_mode === 'automatic', id = 'ORD01M4V4' + ++nPag; pedidos.push({...p, id}); assert.equal(o.headers['x-idempotency-key'], p.external_reference); assert.match(p.total_amount, /^\d+\.\d\d$/); assert.match(p.payer.email, /@/);
    const d = {id, external_reference: p.external_reference, total_amount: p.total_amount, country_code: 'BRA', status: pix ? 'action_required' : 'created', status_detail: pix ? 'waiting_transfer' : 'created', last_updated_date: new Date(relogio).toISOString(),
      ...(pix ? {transactions: {payments: [{amount: p.total_amount, payment_method: {id: 'pix', type: 'bank_transfer', qr_code: 'PIX' + id, qr_code_base64: 'aGVq'}}]}} : {currency: 'BRL', total_paid_amount: '0.00', checkout_url: 'https://www.mercadopago.com.br/checkout/v1/redirect?order_id=' + id})};
    pagamentos.set(id, d); return r(201, d);
  }
  const p = pagamentos.get(u.pathname.split('/').pop()); return p ? r(200, p) : r(404, {message: 'not found'});
};
const mp = criarMercadoPago({token: 'CHAVE', segredo: SEGREDO, buscar: falso});
const sobe = async (extra = {}, socio = {}) => { const l = criarApp({db, segredo: 'x'.repeat(40), siteUrl: 'https://site.test/', origens: ['https://site.test'], producao: false, limiteCadastro: 1e4, limiteGeral: 1e6, donoEmail: 'Dono@x.com', agoraSocios: () => relogio,
  enviarEmail: async m => { emails.push(m); }, socio: {mp, aberto: true, vendedor: 'Fulano', ...socio}, ...extra}); const s = http.createServer(l); await new Promise(r => s.listen(0, r)); fechar.push(s); return `http://127.0.0.1:${s.address().port}`; };
let base; before(async () => { db = await abrirBanco(); base = await sobe(); }); after(() => fechar.forEach(s => s.close()));
const api = async (m, c, corpo, t, b = base, h = {}) => { const r = await fetch(b + c, {method: m, headers: {'content-type': 'application/json', ...(t ? {authorization: 'Bearer ' + t} : {}), ...h}, body: corpo ? JSON.stringify(corpo) : undefined}); return {status: r.status, d: await r.json()}; };
let c = 0; const conta = async (email = `s${++c}@x.com`) => { const {d} = await api('POST', '/cadastro', {nome: 'Torce' + ++c, email, senha: 'senha!forte'}); await db.query('UPDATE usuarios SET email_verificado = true WHERE id = $1', [d.usuario.id]); return {t: d.token, id: d.usuario.id}; };
const quer = (cadeira, extra = {}) => ({plano: 'temporada', forma: 'pix', maior: true, setor: 0, cadeira, nome: 'Ryan', clube: 'gre', corpo: 'm', tom: 0, ...extra});
const comprar = async (u, q) => { const r = await api('POST', '/socio/comprar', {forma: 'pix', ...q}, u.t); return {...r, ref: r.status === 200 ? pedidos.at(-1).external_reference : null}; };
const paga = (ref, extra = {}) => { const {id, total_amount} = pedidos.find(p => p.external_reference === ref); Object.assign(pagamentos.get(id), {status: 'processed', status_detail: 'accredited', total_paid_amount: total_amount, last_updated_date: new Date(relogio).toISOString(), ...extra}); return id; };
const avisa = (id, {segredo = SEGREDO, b = base, type = 'order', assina = id} = {}) => { const ts = '1767225600', rid = 'req-1', v1 = createHmac('sha256', segredo).update(`id:${assina};request-id:${rid};ts:${ts};`).digest('hex'); return api('POST', `/mercadopago?data.id=${id}&type=${type}`, {type, data: {id}}, null, b, {'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': rid}); };
const eu = async u => (await api('GET', '/socio', null, u.t)).d, arq = async (s = 0) => { relogio += 11_000; return (await api('GET', '/arquibancada?setor=' + s)).d; };
const socio = async (cadeira, extra) => { const u = await conta(), {ref} = await comprar(u, quer(cadeira, extra)), id = paga(ref); assert.equal((await avisa(id)).status, 200); return {...u, ref, pag: id}; };

test('nome da camisa: aceita nome de gente e recusa ofensa e código', () => {
  for (const n of ['Ryan', 'João Paulo', "D'Ale", 'Zé 10', 'Anna-Lu', 'Cuca', 'Paula', 'Deputado', 'Jr.', 'Ângela', 'Pinto']) assert.equal(nomeCamisa(n), n);
  assert.equal(nomeCamisa('  Ryan   K '), 'Ryan K');
  for (const n of ['', 'a', '12', 'x'.repeat(15), '<b>oi</b>', 'a"b', 'Рyаn', 'Puta', 'c u', 'C4r4lho', 'P.o.r.r.a', 'Cú', null, 5, 'a\u0301\u0301\u0301b']) assert.equal(nomeCamisa(n), null, String(n));
});
test('passes: temporada do ano, dezembro já vende a próxima, e a soma dos pagamentos', () => {
  assert.match(planos('2026-12-23').temporada.ate, /^2027-12-31/); assert.match(planos('2027-11-30').temporada.ate, /^2027/); assert.match(planos('2027-12-01').temporada.ate, /^2028/);
  const d = s => Date.parse(s), mes = p => ({pago_em: p, dias: 30}), tmp = p => ({pago_em: p, ate: '2027-12-31T23:59:59-03:00'});
  assert.equal(validade([mes('2027-02-01T00:00:00Z')]), d('2027-03-03T00:00:00Z')); assert.equal(validade([mes('2027-02-20T00:00:00Z'), mes('2027-02-01T00:00:00Z')]), d('2027-04-02T00:00:00Z'), 'renovar antes soma');
  assert.equal(validade([mes('2027-02-01T00:00:00Z'), mes('2027-06-01T00:00:00Z')]), d('2027-07-01T00:00:00Z')); assert.equal(validade([mes('2027-02-01T00:00:00Z'), tmp('2027-02-02T00:00:00Z')]), d('2028-01-01T02:59:59Z')); assert.equal(validade([]), 0);
});
test('compra: só vira sócio depois do pagamento conferido', async () => {
  const u = await conta(), n = emails.length; assert.equal((await api('POST', '/socio/comprar', quer(5))).status, 401);
  const r = await comprar(u, quer(5)); assert.equal(r.status, 200); const p = pedidos.at(-1); assert.deepEqual(r.d, {pix: {codigo: 'PIX' + p.id, imagem: 'aGVq', centavos: 7990, vence: new Date(relogio + 30 * 60_000).toISOString()}});
  assert.equal(p.total_amount, '79.90'); assert.deepEqual(p.transactions.payments, [{amount: '79.90', payment_method: {id: 'pix', type: 'bank_transfer'}, expiration_time: 'PT31M'}]); assert.match(p.external_reference, /^[\w-]{1,64}$/);
  assert.equal((await eu(u)).socio, null); assert.deepEqual((await arq()).lugares.find(l => l.i === 5), {i: 5}, 'separada, sem nome'); { const {d} = await api('POST', '/socio/conferir', {}, u.t); assert.equal(d.socio, null); assert.equal(d.pagamento, 'aguardando'); assert.deepEqual(d.pix, r.d.pix, 'quem volta à página vê o mesmo código'); }
  const id = paga(r.ref); assert.equal((await avisa(id)).status, 200); const e = await eu(u); assert.equal(e.socio.cadeira, 5); assert.equal(e.socio.num, 1); assert.equal(e.socio.ativo, true); assert.equal(e.socio.fundador, true); assert.match(e.socio.ate, /^2028-01-01T02:59/);
  await avisa(id); await avisa(id); assert.equal(emails.length, n + 1, 'aviso repetido não muda nada'); assert.match(emails.at(-1).texto, /fila A, cadeira 6/);
  const a = await arq(); assert.deepEqual(a.lugares.find(l => l.i === 5), {i: 5, num: 1, nome: 'Ryan', clube: 'gre', corpo: 'm', tom: 0}); assert.equal(a.torcidas.gre, 1); assert.equal(a.proximo, 2); assert.ok(!JSON.stringify(a).includes('@'));
  assert.equal((await comprar(u, {plano: 'temporada', maior: true})).status, 409, 'já tem a temporada');
});
test('cartão: página do Mercado Pago, à vista, com a volta certa', async () => {
  const u = await conta(), r = await comprar(u, quer(6, {forma: 'cartao', plano: 'mes'})), p = pedidos.at(-1); assert.match(r.d.link, /^https:\/\/www\.mercadopago/); assert.equal(r.d.pix, undefined); assert.equal(p.total_amount, '9.90'); assert.equal(p.items[0].unit_price, '9.90'); assert.equal(p.processing_mode, 'manual');
  assert.equal(p.config.payment_method.max_installments, 1); assert.ok(p.config.statement_descriptor.length <= 13); assert.equal(p.config.online.success_url, 'https://site.test/socio/?pagamento=volta'); assert.equal(p.config.online.failure_url, 'https://site.test/socio/?pagamento=falhou');
  assert.equal((await api('POST', '/socio/conferir', {}, u.t)).d.pix, undefined); await avisa(paga(r.ref)); assert.equal((await eu(u)).socio.cadeira, 6);
  const [s1] = (await db.query('SELECT forma FROM socio_pagamentos WHERE id = $1', [r.ref])).rows; assert.equal(s1.forma, 'cartao');
});
test('aviso falso, valor errado e pagamento de outra coisa não liberam nada', async () => {
  for (const x of [{total_amount: '1.00', total_paid_amount: '1.00'}, {total_paid_amount: '5.00'}, {currency: 'ARS'}, {country_code: 'ARG'}, {total_amount: undefined}]) {
    const u = await conta(), n = emails.length, {ref} = await comprar(u, quer(8)), id = paga(ref, x); await avisa(id); await avisa(id); assert.equal((await eu(u)).socio, null, JSON.stringify(x)); assert.match(emails.at(-1).texto, /valor diferente/); assert.equal(emails.at(-1).para, 'dono@x.com'); assert.equal(emails.length, n + 1, 'um aviso só'); await db.query('DELETE FROM socio_reservas WHERE usuario_id = $1', [u.id]);
  }
  const u = await conta(), {ref} = await comprar(u, quer(8)), id = pedidos.at(-1).id; await avisa(id); assert.equal((await eu(u)).socio, null, 'aviso de pedido ainda não pago');
  paga(ref); assert.equal((await avisa(id, {segredo: 'outro'})).status, 401); assert.equal((await api('POST', '/mercadopago?data.id=' + id + '&type=order', {})).status, 401); assert.equal((await eu(u)).socio, null);
  pagamentos.set('ORDOUTRO', {...pagamentos.get(id), id: 'ORDOUTRO'}); await avisa('ORDOUTRO'); assert.equal((await eu(u)).socio, null, 'outro pedido com o mesmo código');
  pagamentos.set('ORD77', {...pagamentos.get(id), id: 'ORD77', external_reference: 'x'.repeat(24)}); assert.equal((await avisa('ORD77')).status, 200); assert.equal((await avisa('ORD123456')).status, 500, 'erro faz o Mercado Pago tentar de novo'); assert.equal((await avisa(id, {type: 'payment'})).status, 200); assert.equal((await eu(u)).socio, null);
  assert.equal((await avisa(id, {assina: id.toLowerCase()})).status, 200); assert.equal((await eu(u)).socio.cadeira, 8, 'assinatura em minúsculas também vale');
});
test('pedido de teste não libera nada com a venda aberta no ar', async () => {
  const b = await sobe({producao: true, soCloudflare: false}, {}), u = await conta(), {ref} = await comprar(u, quer(9)), velho = pedidos.at(-1).id, id = 'ORDTST' + velho.slice(3); paga(ref); pagamentos.set(id, {...pagamentos.get(velho), id}); await db.query('UPDATE socio_pagamentos SET mp_id = $2 WHERE id = $1', [ref, id]);
  assert.equal((await avisa(id, {b})).status, 200); assert.equal((await eu(u)).socio, null);
});
test('pedido errado é recusado', async () => {
  const u = await conta();
  for (const x of [{plano: 'x'}, {forma: 'boleto'}, {forma: null}, {plano: 'constructor'}, {maior: false}, {cadeira: 300}, {cadeira: -1}, {cadeira: 1.5}, {cadeira: '7'}, {setor: 1}, {setor: -1}, {clube: 'xxx'}, {corpo: 'z'}, {tom: 9}, {nome: 'Caralho'}]) assert.equal((await comprar(u, quer(7, x))).status, 400, JSON.stringify(x));
  assert.equal((await api('POST', '/socio/constructor', {}, u.t)).status, 404); assert.equal((await api('POST', '/socio/torcedor', quer(1), u.t)).status, 404);
});
test('mesma cadeira ao mesmo tempo: só uma pessoa consegue; reserva vence em uma hora', async () => {
  const us = await Promise.all(Array.from({length: 8}, () => conta())), rs = await Promise.all(us.map(u => api('POST', '/socio/comprar', quer(40), u.t))); assert.deepEqual(rs.map(r => r.status).sort(), [200, ...Array(7).fill(409)]); assert.ok(rs.find(r => r.status === 409).d.ocupada);
  const dona = us[rs.findIndex(r => r.status === 200)], outra = us.find(u => u !== dona), ref = pedidos.at(-1).external_reference; assert.equal((await comprar(dona, quer(41))).status, 200, 'trocar de cadeira antes de pagar'); assert.equal((await comprar(outra, quer(40))).status, 200, 'a primeira foi solta');
  relogio += 3_700_000; assert.ok(!(await arq()).lugares.some(l => l.i === 41)); const nova = await socio(40);
  await avisa(paga(ref)); const e = (await eu(dona)).socio; assert.ok(e, 'pagou atrasado e ganhou cadeira mesmo assim'); assert.notEqual(e.cadeira, 40); assert.ok([39, 41, 10, 70].includes(e.cadeira), 'perto: ' + e.cadeira); assert.equal((await eu(nova)).socio.cadeira, 40);
});
test('números seguidos mesmo com pagamentos juntos', async () => {
  const L = []; for (let i = 0; i < 12; i++) { const u = await conta(), {ref} = await comprar(u, quer(100 + i)); L.push({u, id: paga(ref)}); }
  const rs = await Promise.all(L.flatMap(l => [avisa(l.id), avisa(l.id)])); assert.ok(rs.every(r => r.status === 200)); const n = (await Promise.all(L.map(l => eu(l.u)))).map(e => e.socio.num).sort((a, b) => a - b); assert.equal(new Set(n).size, 12); assert.equal(n.at(-1) - n[0], 11);
});
test('volta do pagamento confere sozinha, mesmo sem o aviso; cartão em análise segura a cadeira', async () => {
  const cartao = {forma: 'cartao'}, confere = async u => (await api('POST', '/socio/conferir', {}, u.t)).d, falha = {status: 'failed', status_detail: 'rejected_by_issuer', total_paid_amount: '0.00'};
  const u = await conta(), {ref} = await comprar(u, quer(60, cartao)), id = paga(ref, {status: 'processing', status_detail: 'in_process'}); let r = await confere(u); assert.equal(r.pagamento, 'analise'); assert.equal(r.aberta, true);
  relogio += DIA; assert.ok((await arq()).lugares.some(l => l.i === 60)); paga(ref); r = await confere(u); assert.equal(r.pagamento, 'pago'); assert.equal(r.socio.cadeira, 60);
  const v = await conta(), q = await comprar(v, quer(61, cartao)); paga(q.ref, falha); r = await confere(v); assert.equal(r.pagamento, 'recusado'); assert.equal(r.aberta, false); assert.equal((await confere(v)).pagamento, 'recusado'); paga(q.ref); await avisa(pedidos.at(-1).id); assert.equal((await eu(v)).socio.cadeira, 61, 'aprovado depois vale');
  const x = await conta(), a = await comprar(x, quer(62, cartao)); paga(a.ref, falha); await confere(x); relogio += 1000; const b2 = await comprar(x, quer(62)); r = await confere(x); assert.equal(r.pagamento, 'aguardando', 'vale a compra mais nova'); assert.ok(r.pix); await avisa(paga(b2.ref)); r = await confere(x); assert.equal(r.pagamento, 'pago', 'a recusada de antes não atrapalha'); assert.equal(r.aberta, false);
});
test('Pix vencido avisa e a pessoa gera outro', async () => {
  const u = await conta(), {ref} = await comprar(u, quer(63)); relogio += 32 * 60_000; paga(ref, {status: 'canceled', status_detail: 'expired', total_paid_amount: '0.00'}); const {d} = await api('POST', '/socio/conferir', {}, u.t); assert.equal(d.pagamento, 'vencido'); assert.equal(d.pix, undefined); assert.equal(d.socio, null);
  relogio += 1000; const n = await comprar(u, quer(63)); assert.equal(n.status, 200); await avisa(paga(n.ref)); assert.equal((await eu(u)).socio.cadeira, 63);
});
test('mês vence, a cadeira fica guardada e volta ao renovar', async () => {
  const u = await socio(80, {plano: 'mes', nome: 'Duda', clube: 'fla'}); assert.equal((await comprar(u, {plano: 'mes', maior: true})).status, 409, 'cedo demais'); const {num} = (await eu(u)).socio;
  relogio += 31 * DIA; assert.equal((await eu(u)).socio.ativo, false); const a = await arq(); assert.deepEqual(a.lugares.find(l => l.i === 80), {i: 80}); const outra = await conta(); assert.equal((await comprar(outra, quer(80))).status, 409, 'ninguém pega');
  const {ref} = await comprar(u, {plano: 'mes', maior: true}); await avisa(paga(ref)); const e = (await eu(u)).socio; assert.equal(e.ativo, true); assert.equal(e.num, num); assert.equal(e.cadeira, 80); assert.equal(e.nome, 'Duda'); assert.match(emails.at(-1).assunto, /renovado/);
});
test('dinheiro devolvido tira só aquele pagamento', async () => {
  const u = await socio(90, {plano: 'mes'}); relogio += 20 * DIA; const {ref} = await comprar(u, {plano: 'temporada', maior: true}), id = paga(ref); await avisa(id); assert.match((await eu(u)).socio.ate, /^2028/);
  Object.assign(pagamentos.get(id), {status: 'refunded', status_detail: 'refunded'}); await avisa(id); const e = (await eu(u)).socio; assert.ok(+new Date(e.ate) < relogio + 11 * DIA && e.ativo, 'volta para o mês'); pagamentos.get(u.pag).status = 'charged_back';
  await avisa(u.pag); assert.equal((await eu(u)).socio, null); assert.ok(!(await arq()).lugares.some(l => l.i === 90), 'cadeira livre de novo');
});
test('duas compras da mesma temporada: avisa o dono e não mexe no passe', async () => {
  const u = await conta(), um = await comprar(u, quer(95)); relogio += 1000; const dois = await comprar(u, quer(95, {forma: 'cartao'})); await avisa(paga(um.ref)); const antes = (await eu(u)).socio, extra = paga(dois.ref);
  await avisa(extra); await avisa(extra); const m = emails.filter(e => e.para === 'dono@x.com' && e.texto.includes(extra)); assert.equal(m.length, 1); assert.match(m[0].texto, /duas vezes/); assert.deepEqual((await eu(u)).socio, antes); pagamentos.get(extra).status = 'refunded'; await avisa(extra); assert.deepEqual((await eu(u)).socio, antes);
});
test('trocar o torcedor; só o dono mexe no nome dos outros', async () => {
  const u = await socio(120), num = (await eu(u)).socio.num, r = await api('POST', '/socio/torcedor', {nome: 'Lu', clube: 'cor', corpo: 's', tom: 3, cadeira: 1, num: 1}, u.t); assert.equal(r.d.socio.nome, 'Lu'); assert.equal(r.d.socio.cadeira, 120); assert.equal(r.d.socio.num, num); assert.equal((await api('POST', '/socio/torcedor', {nome: 'Merda', clube: 'cor', corpo: 's', tom: 3}, u.t)).status, 400);
  assert.equal((await api('POST', '/socio/dono', {num, nome: 'Torcedor'}, u.t)).status, 403); const d = await conta('dono@x.com'); assert.equal((await api('POST', '/socio/dono', {num, nome: 'Torcedor'}, d.t)).status, 200); assert.equal((await eu(u)).socio.nome, 'Torcedor');
});
test('Mercado Pago fora do ar: nada fica preso', async () => {
  const u = await conta(); quebra = true; assert.equal((await comprar(u, quer(130))).status, 502); quebra = false; assert.ok(!(await arq()).lugares.some(l => l.i === 130)); assert.equal((await comprar(u, quer(130))).status, 200);
});
test('venda fechada: só o dono testa; sem chave ninguém compra', async () => {
  const b = await sobe({}, {aberto: false}), u = await conta(), d = await api('POST', '/entrar', {email: 'dono@x.com', senha: 'senha!forte'}); assert.equal((await api('GET', '/arquibancada', null, null, b)).d.aberto, false); assert.equal((await api('POST', '/socio/comprar', quer(140), u.t, b)).status, 503); assert.equal((await api('POST', '/socio/comprar', quer(140), d.d.token, b)).status, 200);
  const s = await sobe({}, {mp: undefined}); assert.equal((await api('POST', '/socio/comprar', quer(141), d.d.token, s)).status, 503); assert.equal((await api('POST', '/mercadopago?data.id=1&type=order', {}, null, s)).status, 404); assert.equal((await api('GET', '/arquibancada', null, null, s)).d.aberto, false);
});

test('passe de teste de R$ 1: só o dono, com a venda aberta ou fechada, mesmo já sendo sócio', async () => {
  const b = await sobe({}, {aberto: false}), u = await conta(), d = (await api('POST', '/entrar', {email: 'dono@x.com', senha: 'senha!forte'})).d.token, q = quer(145, {plano: 'teste'});
  assert.equal((await api('GET', '/socio', null, d, b)).d.teste.centavos, 100); assert.equal((await api('GET', '/socio', null, u.t, b)).d.teste, undefined); assert.equal((await api('GET', '/arquibancada', null, null, b)).d.planos.teste, undefined);
  assert.equal((await api('POST', '/socio/comprar', q, u.t, b)).status, 503); assert.equal((await api('POST', '/socio/comprar', q, u.t)).status, 400); assert.equal((await api('GET', '/socio', null, u.t)).d.teste, undefined); assert.equal((await api('GET', '/arquibancada')).d.planos.teste, undefined);
  const r = await api('POST', '/socio/comprar', q, d, b); assert.equal(r.status, 200); assert.equal(r.d.pix.centavos, 100); assert.equal(pedidos.at(-1).total_amount, '1.00');
  await avisa(paga(pedidos.at(-1).external_reference)); const s = (await api('GET', '/socio', null, d, b)).d.socio; assert.equal(s.cadeira, 145); assert.equal(Math.round((Date.parse(s.ate) - relogio) / 864e5), 30);
  // venda aberta, já sócio: o de R$ 1 passa no cartão e soma 30 dias; o normal continua recusado
  assert.equal((await api('GET', '/socio', null, d)).d.teste.centavos, 100); assert.equal((await api('POST', '/socio/comprar', {...q, plano: 'mes'}, d)).status, 409);
  const c = await api('POST', '/socio/comprar', {...q, forma: 'cartao'}, d); assert.equal(c.status, 200, JSON.stringify(c.d)); assert.match(c.d.link, /^https:/); assert.equal(pedidos.at(-1).total_amount, '1.00');
  await avisa(paga(pedidos.at(-1).external_reference)); const s2 = (await api('GET', '/socio', null, d)).d.socio; assert.equal(s2.cadeira, 145); assert.equal(Math.round((Date.parse(s2.ate) - relogio) / 864e5), 60);
});
test('excluir a conta libera a cadeira e guarda o registro do pagamento', async () => {
  const u = await socio(150), {rows: [q]} = await db.query('SELECT nome FROM usuarios WHERE id = $1', [u.id]); assert.equal((await api('DELETE', '/conta', {confirmacao: q.nome}, u.t)).status, 200); assert.ok(!(await arq()).lugares.some(l => l.i === 150)); const {rows: [p]} = await db.query('SELECT usuario_id, situacao FROM socio_pagamentos WHERE id = $1', [u.ref]); assert.equal(p.usuario_id, null); assert.equal(p.situacao, 'pago');
  const v = await conta(), {ref} = await comprar(v, quer(151)); const {rows: [w]} = await db.query('SELECT nome FROM usuarios WHERE id = $1', [v.id]); await api('DELETE', '/conta', {confirmacao: w.nome}, v.t); await avisa(paga(ref)); assert.match(emails.at(-1).texto, /conta foi excluída/);
});
test('cópia de segurança leva sócios e pagamentos', async () => {
  const par = generateKeyPairSync('rsa', {modulusLength: 2048, publicKeyEncoding: {type: 'spki', format: 'pem'}, privateKeyEncoding: {type: 'pkcs8', format: 'pem'}}), partes = []; await escreverCopia(db, new Writable({write(x, _, ok) { partes.push(x); ok(); }}), par.publicKey);
  const para = await abrirBanco(); await restaurarCopia(para, abrirCopia(Buffer.concat(partes), par.privateKey)); for (const t of ['socios ORDER BY numero', 'socio_pagamentos ORDER BY id']) { const ler = async b => (await b.query('SELECT * FROM ' + t)).rows, a = await ler(db); assert.ok(a.length); assert.deepEqual(await ler(para), a); }
});
test('setor lotado abre o próximo', async () => {
  const tem = new Set((await db.query('SELECT cadeira FROM socios')).rows.map(r => r.cadeira)), falta = Array.from({length: POR_SETOR}, (_, i) => i).filter(i => !tem.has(i)); await db.query('DELETE FROM socio_reservas');
  const ids = (await db.query(`INSERT INTO usuarios (nome, nome_chave) SELECT 'f' || g, 'f' || g FROM generate_series(1, ${falta.length}) g RETURNING id`)).rows; for (const [k, i] of falta.entries()) await db.query(`INSERT INTO socios VALUES ($1, $2, 0, $3, 'Ana', 'bah', 's', 0, $4, $4)`, [ids[k].id, 5000 + k, i, new Date(relogio + 90 * DIA).toISOString()]);
  const a = await arq(1); assert.equal(a.setores, 2); assert.equal(a.setor, 1); assert.equal(a.lugares.length, 0); const u = await conta(); assert.equal((await comprar(u, quer(3))).status, 409); assert.equal((await comprar(u, quer(3, {setor: 2}))).status, 400); const {ref} = await comprar(u, quer(3, {setor: 1})); await avisa(paga(ref)); assert.equal((await eu(u)).socio.setor, 1); assert.equal((await arq(1)).lugares.length, 1);
});
