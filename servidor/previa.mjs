// Servidor de teste das figurinhas, só no computador: node previa.mjs
// É a mesma API do ar (app.mjs) com um banco de teste próprio (dados-previa) e atalhos em /previa/... para não
// precisar esperar dias nem criar conta. O Railway liga servidor.mjs, que não conhece este arquivo.
//
// A rodada 1 que aparece aqui é só um exemplo, feita com as figurinhas que o Ryan já tinha visto.

import http from 'node:http';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {SignJWT} from 'jose';
import {abrirBanco} from './banco.mjs';
import {criarApp, diaBR} from './app.mjs';

const local = p => fileURLToPath(new URL(p, import.meta.url)), PORTA = Number(process.env.PORT) || 8788;
const segredo = 'so-no-computador-previa-das-figurinhas-nao-usar', DONO = 'dono@radar.test';
if (process.env.RAILWAY_ENVIRONMENT || process.env.NODE_ENV === 'production') { console.error('A prévia só roda no computador.'); process.exit(1); }

/** Monta o rascunho de exemplo a partir dos arquivos da prévia antiga. */
export function exemplo(pasta = local('../prototipo-figurinhas/')) {
  const window = {};
  for (const f of ['dados.js', 'fotos.js', 'mascaras.js']) new Function('window', readFileSync(pasta + f, 'utf8'))(window);
  const extra = existsSync(local('previa-opcoes.json')) ? JSON.parse(readFileSync(local('previa-opcoes.json'), 'utf8')) : {op: {}, mascaras: {}};
  const novo = id => id.replace(/^38-/, '1-'), op = {}, mascaras = {}, M = window.FIG.M.filter(m => m.r === 38);
  for (const m of M) {
    const {m: _, cresce, quem, ...foto} = window.FOTOS[m.id];
    op[novo(m.id)] = [foto, ...(extra.op[m.id] || [])].slice(0, 4);
    mascaras[novo(m.id) + '~0'] = window.MASCARAS[m.id];
    (extra.op[m.id] || []).forEach((o, i) => { mascaras[`${novo(m.id)}~${i + 1}`] = extra.mascaras[`${m.id}~${i}`]; });
  }
  return {r: 1, M: M.map(m => ({...m, id: novo(m.id), r: 1})), op, mascaras};
}

export async function criarPrevia({pasta} = {}) {
  const db = await abrirBanco({pasta}), emails = [];
  let passou = 0;
  const lidar = criarApp({db, segredo, siteUrl: 'http://localhost:8765/', pastaFigurinhas: 'prototipo-figurinhas/', origens: [], producao: false, donoEmail: DONO,
    agoraFigurinhas: () => Date.now() + passou, enviarEmail: async m => { emails.push(m); console.log(`\n[e-mail para ${m.para}] ${m.assunto}\n${m.texto}\n`); }});
  const conta = async (nome, email) => (await db.query(`INSERT INTO usuarios (nome, nome_chave, email, email_verificado) VALUES ($1, $2, $3, true)
    ON CONFLICT (nome_chave) DO UPDATE SET email = EXCLUDED.email RETURNING id, versao_sessao`, [nome, nome.toLowerCase(), email])).rows[0];
  const quem = {dono: await conta('Ryan', DONO), torcedor: await conta('Torcedora', 'torcedora@radar.test')};
  // a versão não recomeça do zero, senão o navegador usaria os recortes guardados de antes de zerar
  const comecar = async () => { if (await lidar.figurinhas.receber(exemplo())) await db.query('UPDATE fig_rodadas SET versao = $1', [Math.floor(Date.now() / 1000) % 1e8]); await lidar.figurinhas.avisar(); };
  await comecar();
  const todos = Object.values(quem).map(u => u.id);
  const atalhos = {
    async entrar({como}) {
      const u = quem[como === 'dono' ? 'dono' : 'torcedor'];
      return {token: await new SignJWT({uid: u.id, sv: u.versao_sessao, sid: randomBytes(16).toString('hex')}).setProtectedHeader({alg: 'HS256'}).setIssuedAt().setExpirationTime('60d').sign(new TextEncoder().encode(segredo))};
    },
    async mais() { await db.query(`UPDATE fig_album SET dados = jsonb_set(dados, '{pk}', to_jsonb((dados->>'pk')::int + 20)), versao = versao + 1`); return {ok: true}; },
    async jogos() { await db.query('UPDATE usuarios SET cs_ultimo = $1, dj_vitorias = dj_vitorias + 1 WHERE id = ANY($2)', [diaBR(Date.now() + passou), todos]); return {ok: true}; },
    async dia() { passou += 864e5; return {ok: true}; },
    async zerar() { passou = 0; for (const t of ['fig_votos', 'fig_album', 'fig_cartas', 'fig_rodadas']) await db.query('DELETE FROM ' + t); lidar.figurinhas.esquecer(); await comecar(); return {ok: true}; }
  };
  const srv = http.createServer(async (req, res) => {
    const m = /^\/previa\/(\w+)$/.exec(req.url), o = req.headers.origin || '';
    if (!m) return lidar(req, res);
    const cab = {'content-type': 'application/json; charset=utf-8', ...(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) ? {'access-control-allow-origin': o, 'access-control-allow-headers': 'authorization, content-type'} : {})};
    if (req.method === 'OPTIONS') { res.writeHead(204, cab); return res.end(); }
    try {
      if (req.method !== 'POST' || !Object.hasOwn(atalhos, m[1])) { res.writeHead(404, cab); return res.end('{}'); }
      let t = ''; for await (const c of req) t += c;
      const d = await atalhos[m[1]](t ? JSON.parse(t) : {}); res.writeHead(200, cab); res.end(JSON.stringify(d));
    } catch (e) { console.error(e); res.writeHead(500, cab); res.end(JSON.stringify({erro: e.message})); }
  });
  return {srv, db, emails, lidar};
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const {srv} = await criarPrevia({pasta: local('./dados-previa')});
  srv.listen(PORTA, '127.0.0.1', () => console.log(`Prévia das figurinhas: API em http://127.0.0.1:${PORTA}, página em http://localhost:8765/prototipo-figurinhas/`));
}
