// Servidor de teste do Sócio do Radar, só no computador: node previa-socio.mjs
// É a mesma API do ar (app.mjs), com um banco na memória, torcedores inventados e uma página de pagamento de mentira
// no lugar do Mercado Pago. Ligou de novo, começa do zero. O Railway liga servidor.mjs, que não conhece este arquivo.

import http from 'node:http';
import {createHmac, randomBytes} from 'node:crypto';
import {SignJWT} from 'jose';
import {abrirBanco} from './banco.mjs';
import {criarApp} from './app.mjs';
import {criarMercadoPago} from './mercadopago.mjs';
import {COLUNAS, FILAS, POR_SETOR} from './socios.mjs';

if (process.env.RAILWAY_ENVIRONMENT || process.env.NODE_ENV === 'production') { console.error('A prévia só roda no computador.'); process.exit(1); }
const PORTA = Number(process.env.PORT) || 8789, EU = `http://127.0.0.1:${PORTA}`, segredo = 'so-no-computador-previa-do-socio-nao-usar', AVISO = 'aviso-de-teste', DIA = 864e5;
let passou = 0, nPag = 9000;
const agora = () => Date.now() + passou, compras = new Map(), pagamentos = new Map();

// QR Code de mentira: diz "PREVIA-DO-RADAR-ESTE-PIX-NAO-EXISTE"
const QR = 'iVBORw0KGgoAAAANSUhEUgAAAK4AAACuCAYAAACvDDbuAAAAAklEQVR4AewaftIAAARgSURBVO3BQW7gSBIEQfcE///lWGHPdSmAhDpHYWZ+ULXMULXQULXQULXQULXQULXQULXQULXQULXQULXQULXQULXQwyWVDZJwovKGJJyo3EjCicqNJJyobJCEG0PVQkPVQkPVQkPVQkPVQg8vScJvUNkgCTeScKLyhiT8BpU3DFULDVULDVULDVULDVULPXxM5Q1JeEMSTlS+pHKShBOVkyR8SeUNSfjSULXQULXQULXQULXQULXQwx+jciMJN5JwonIjCScqJ0n4S4aqhYaqhYaqhYaqhYaqhR7+mCTcULmRhPreULXQULXQULXQULXQULXQw8eSsFkSTlRuJGGDJGwwVC00VC00VC00VC00VC308BKVDVROknCicpKEE5WTJJyonCThSyqbDVULDVULDVULDVULDVULPVxKQoHKSRJuJOFE5SQJN5LwXzRULTRULTRULTRULTRULfRwSeUkCScqN5JwovKGJLwhCTdUfoPKSRJuqJwk4UTlRhJuDFULDVULDVULDVULDVULPVxKwonKSRJOVN6QhBOVE5WTJLxBZQOVkyTcUDlJwpeGqoWGqoWGqoWGqoWGqoXMDz6k8oYknKicJOENKjeS8AaVG0k4UXlDEk5UbiThDUPVQkPVQkPVQkPVQkPVQg+XVE6ScJKEE5WTJJyonCThROUkCTeS8AaVzVROknCi8qWhaqGhaqGhaqGhaqGhaiHzgw+pvCEJJypvSMKJykkSTlROknBD5UtJOFG5kYQTlRtJuDFULTRULTRULTRULTRULfTwS5JwonKicpKEN6jcULmhciMJJyonSThR+ZLKjSS8YahaaKhaaKhaaKhaaKhayPzgBSpfSsKJyo0k3FC5kYQbKjeScKJykoQ3qNxIwpeGqoWGqoWGqoWGqoWGqoUeLqmcJOGGyg2VkyScqNxQOUnCicoNlZMk3FA5ScKJykkSTlRuJOGGykkSbgxVCw1VCw1VCw1VCw1VCz1cSsJvSMKJym9IwpdUbqjcUHmDym8YqhYaqhYaqhYaqhYaqhYyP/hDVE6SsIHKSRLeoHKShH/JULXQULXQULXQULXQULXQwyWVDZLwG1T+JSonSbih8oYkvGGoWmioWmioWmioWmioWujhJUn4DSpvUHlDEk5UTpJwovKGJLwhCf+SoWqhoWqhoWqhoWqhoWqhh4+pvCEJb0jCicqNJLxB5SQJJyonKl9SuZGELw1VCw1VCw1VCw1VCw1VCz38MSpfUjlJwonKicqNJJyo3EjCG1RuJOHGULXQULXQULXQULXQULXQQ/1fEv4lSThROVG5kYTfkIQ3DFULDVULDVULDVULDVULPXwsCf+SJNxQuZGEG0m4kYQbKm9QuZGEE5WTJNwYqhYaqhYaqhYaqhYaqhZ6eInKBipvSMKXVE6ScKLylwxVCw1VCw1VCw1VCw1VC5kfVC0zVC00VC00VC00VC00VC00VC00VC00VC00VC00VC00VC30P8Y1hH7N3VbbAAAAAElFTkSuQmCC';
// Mercado Pago de mentira: responde como a API de verdade
const falso = async (url, o) => {
  const u = new URL(url), r = (s, d) => new Response(JSON.stringify(d), {status: s});
  if (u.pathname === '/v1/orders' && o.method === 'POST') {
    const p = JSON.parse(o.body), pix = p.processing_mode === 'automatic', id = 'ORDTST' + ++nPag; compras.set(id, p);
    const d = {id, external_reference: p.external_reference, total_amount: p.total_amount, country_code: 'BRA', status: pix ? 'action_required' : 'created', status_detail: pix ? 'waiting_transfer' : 'created', last_updated_date: new Date(agora()).toISOString(),
      ...(pix ? {transactions: {payments: [{amount: p.total_amount, payment_method: {id: 'pix', type: 'bank_transfer', qr_code: 'PREVIA-DO-RADAR-ESTE-PIX-NAO-EXISTE', qr_code_base64: QR}}]}} : {checkout_url: 'https://previa.invalid/' + id})};
    pagamentos.set(id, d); return r(201, d);
  }
  const p = pagamentos.get(u.pathname.split('/').pop()); return p ? r(200, p) : r(404, {message: 'not found'});
};
const real = criarMercadoPago({token: 'previa', segredo: AVISO, buscar: falso});
const mp = {...real, cartao: async c => { const o = await real.cartao(c); return {...o, link: o.link.replace('https://previa.invalid/', EU + '/previa/pagar/')}; }};

const db = await abrirBanco();
const lidar = criarApp({db, segredo, siteUrl: 'http://localhost:8766/', pastaSocio: 'prototipo-socio/index.html', origens: [], producao: false, limiteCadastro: 1e4, donoEmail: 'dono@radar.test', agoraSocios: agora,
  enviarEmail: async m => console.log(`\n[e-mail para ${m.para}] ${m.assunto}\n${m.texto}\n`), socio: {mp, aberto: true, vendedor: 'Radar do Brasileirão, contato@radardobrasileirao.com.br'}});
const [ryan] = (await db.query(`INSERT INTO usuarios (nome, nome_chave, email, email_verificado) VALUES ('Ryan', 'ryan', 'ryan@radar.test', true) RETURNING id, versao_sessao`)).rows;

// Torcida inventada: grupos por time, enchendo perto do campo primeiro
let sem = 20271; const sorte = () => (sem = sem * 16807 % 2147483647) / 2147483647;
const PESO = {fla: 9, cor: 8, pal: 7, sao: 6, gre: 6, vas: 5, cam: 5, cru: 5, san: 4, flu: 4, bah: 4, for: 3, vit: 2, cap: 2, cfc: 2, juv: 1, mir: 1, rbb: 1, nov: 1, vno: 1};
const NOMES = 'João,Marcos,Bia,Rafa,Lucas,Duda,Pedro,Carol,Thiago,Léo,Bruna,Vini,Gui,Camila,Diego,Nanda,Igor,Júlia,Caio,Lari,Beto,Tati,Renan,Aline,Matheus,Paula,Felipe,Sofia,Dani,Gabi,André,Lívia,Hugo,Manu,Otávio,Rita,Samuel,Clara,Davi,Lu'.split(',');
const MULHER = new Set('Bia,Duda,Carol,Bruna,Camila,Nanda,Júlia,Lari,Tati,Aline,Paula,Sofia,Gabi,Lívia,Manu,Rita,Clara,Lu'.split(','));
const polos = Object.entries(PESO).flatMap(([id, p]) => Array.from({length: Math.ceil(p / 3)}, () => ({id, f: sorte() * FILAS, c: sorte() * COLUNAS, p})));
const ordem = Array.from({length: POR_SETOR}, (_, i) => {
  const f = Math.floor(i / COLUNAS), c = i % COLUNAS, d = p => Math.hypot((f - p.f) * 1.7, c - p.c) / Math.sqrt(p.p) + sorte() * 2, clube = polos.map(p => [d(p), p.id]).sort((a, b) => a[0] - b[0])[0][1];
  return {i, clube, k: sorte() * 9 - f * .12 + Math.abs(c - 14.5) * .1, nome: NOMES[Math.floor(sorte() * NOMES.length)], h: sorte() < .6 ? 'm' : 'n', tom: Math.floor(sorte() * 5)};
}).sort((a, b) => a.k - b.k);
async function encher(n) {
  await db.query(`DELETE FROM usuarios WHERE nome_chave LIKE 'teste-%'`);
  const meu = (await db.query('SELECT cadeira, numero FROM socios')).rows[0], L = ordem.filter(o => o.i !== meu?.cadeira).slice(0, n);
  const ids = (await db.query(`INSERT INTO usuarios (nome, nome_chave) SELECT 'teste-' || g, 'teste-' || g FROM generate_series(1, ${L.length}) g RETURNING id`)).rows;
  let num = 0;
  for (const [k, o] of L.entries()) { if (++num === meu?.numero) num++; await db.query('INSERT INTO socios VALUES ($1, $2, 0, $3, $4, $5, $6, $7, $8, $9)', [ids[k].id, num, o.i, o.nome, o.clube, MULHER.has(o.nome) ? 's' : o.h, o.tom, '2028-01-01T02:59:59Z', new Date().toISOString()]); }
  lidar.socios.esquecer(); return {ok: true};
}
await encher(140);

const avisar = async p => { const ts = String(Math.floor(Date.now() / 1000)), v1 = createHmac('sha256', AVISO).update(`id:${p.id};request-id:previa;ts:${ts};`).digest('hex'); await fetch(`${EU}/mercadopago?data.id=${p.id}&type=order`, {method: 'POST', headers: {'content-type': 'application/json', 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'previa'}, body: '{"type":"order"}'}); };
const pagar = (id, status) => Object.assign(pagamentos.get(id), {status, status_detail: {processed: 'accredited', processing: 'in_process', failed: 'rejected_by_issuer', canceled: 'expired'}[status], total_paid_amount: status === 'processed' ? compras.get(id).total_amount : '0.00', last_updated_date: new Date(agora()).toISOString()});
const pixDe = async s => { for (const p of [...pagamentos.values()].reverse()) if (p.status === 'action_required') { await avisar(pagar(p.id, s)); return {ok: true}; } return {ok: false}; };
const atalhos = {
  entrar: async () => ({token: await new SignJWT({uid: ryan.id, sv: ryan.versao_sessao, sid: randomBytes(16).toString('hex')}).setProtectedHeader({alg: 'HS256'}).setIssuedAt().setExpirationTime('60d').sign(new TextEncoder().encode(segredo))}),
  encher: ({n}) => encher(Math.min(285, Math.max(0, Number(n) || 0))),
  tempo: async () => { passou += 31 * DIA; lidar.socios.esquecer(); return {ok: true}; },
  devolver: async () => { for (const p of pagamentos.values()) if (p.status === 'processed') { p.status = p.status_detail = 'refunded'; await avisar(p); } return {ok: true}; },
  pix: () => pixDe('processed'),
  pixvence: () => pixDe('canceled'),
  zerar: async () => { passou = 0; await db.query('DELETE FROM socio_pagamentos'); await db.query('DELETE FROM socio_reservas'); await db.query('DELETE FROM socios WHERE usuario_id = $1', [ryan.id]); return encher(140); }
};
const caixa = (ref, p) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pagamento de mentira</title>
<style>body{margin:0;background:#eef0f3;color:#1a1a1a;font:18px/1.5 system-ui,sans-serif}main{max-width:460px;margin:8vh auto;padding:28px;background:#fff;border-radius:14px}h1{font-size:26px;line-height:1.2;margin:0 0 6px}p{margin:0 0 18px}button{display:block;width:100%;min-height:52px;margin-top:10px;border:0;border-radius:8px;background:#0b5bd3;color:#fff;font:600 18px system-ui;cursor:pointer}button.s{background:#e3e7ee;color:#1a1a1a}b{font-size:24px}</style>
<main><h1>Pagamento de mentira</h1><p>No site de verdade, aqui abre a página do Mercado Pago. Nada é cobrado.</p><p>${p.items[0].title}<br><b>R$ ${p.total_amount.replace('.', ',')}</b></p>
<form method="post"><button name="s" value="processed">Pagar</button><button class="s" name="s" value="processing">Cartão em análise</button><button class="s" name="s" value="failed">Cartão recusado</button><button class="s" name="s" value="">Voltar sem pagar</button></form></main></html>`;

const srv = http.createServer(async (req, res) => {
  const cx = /^\/previa\/pagar\/([\w-]+)$/.exec(req.url), m = /^\/previa\/(\w+)$/.exec(req.url), o = req.headers.origin || '';
  if (!cx && !m) return lidar(req, res);
  const cab = {'content-type': 'application/json; charset=utf-8', ...(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) ? {'access-control-allow-origin': o, 'access-control-allow-headers': 'authorization, content-type'} : {})};
  if (req.method === 'OPTIONS') { res.writeHead(204, cab); return res.end(); }
  try {
    let t = ''; for await (const c of req) t += c;
    if (cx) {
      const p = compras.get(cx[1]); if (!p) { res.writeHead(404); return res.end(); }
      if (req.method !== 'POST') { res.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); return res.end(caixa(cx[1], p)); }
      const s = new URLSearchParams(t).get('s'); if (['processed', 'processing', 'failed'].includes(s)) await avisar(pagar(cx[1], s));
      res.writeHead(303, {location: p.config.online[s === 'processed' ? 'success_url' : s === 'processing' ? 'pending_url' : 'failure_url']}); return res.end();
    }
    if (req.method !== 'POST' || !Object.hasOwn(atalhos, m[1])) { res.writeHead(404, cab); return res.end('{}'); }
    const d = await atalhos[m[1]](t ? JSON.parse(t) : {}); res.writeHead(200, cab); res.end(JSON.stringify(d));
  } catch (e) { console.error(e); res.writeHead(500, cab); res.end(JSON.stringify({erro: e.message})); }
});
srv.listen(PORTA, '127.0.0.1', () => console.log(`Prévia do Sócio: API em ${EU}, página em http://localhost:8766/prototipo-socio/index.html`));
