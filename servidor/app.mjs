// API das contas do Radar do Brasileirão.
// O site (GitHub Pages) e esta API ficam em endereços diferentes, então a sessão não usa cookie
// (navegadores bloqueiam cookie de outro site): o login devolve um token JWT que o site guarda e
// manda no cabeçalho "Authorization: Bearer ...". O token leva versao_sessao: trocar ou redefinir
// a senha aumenta esse número no banco e todos os outros aparelhos saem da conta.

import {createHash, randomBytes} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {SignJWT, jwtVerify} from 'jose';
import {criarSenhas, FilaCheia} from './senhas.mjs';
import {conexao} from './conexao.mjs';
import {escreverCopia} from './copia.mjs';

// ---------- Regras ----------

export const SENHA_MIN = 8;
export const SENHA_MAX = 64;
// Mesma regra do SixStars: 8 ou mais caracteres, com pelo menos 1 letra e 1 símbolo.
export function senhaOk(s) {
  return typeof s === 'string' && s.length >= SENHA_MIN && s.length <= SENHA_MAX &&
    /\p{L}/u.test(s) && /[^\p{L}\p{N}\s]/u.test(s);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function normEmail(e) {
  if (typeof e !== 'string') return null;
  e = e.trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : null;
}

// Nome público (aparece no ranking): 3 a 20 letras ou números, pode ter _ e . no meio, sem espaço.
// Sem hífen, porque o endereço do perfil é #torcedor-<nome>.
const NOME_RE = /^[\p{L}\p{N}_.]{3,20}$/u;
export function normNome(n) {
  if (typeof n !== 'string') return null;
  n = n.trim().normalize('NFC');
  return NOME_RE.test(n) && !/^[._]|[._]$|[._]{2}/.test(n) ? n : null;
}
export const chaveNome = n => n.normalize('NFC').toLocaleLowerCase('pt-BR');
const RESERVADOS = new Set(['admin', 'administrador', 'adm', 'radar', 'radardobrasileirao', 'radar_do_brasileirao',
  'radar.do.brasileirao', 'suporte', 'moderador', 'moderacao', 'moderação', 'oficial', 'sistema', 'torcedor']);

const MSG = {
  nome: 'O nome precisa ter de 3 a 20 letras ou números, sem espaços (pode usar _ e . no meio).',
  nomeReservado: 'Esse nome é reservado. Escolha outro.',
  nomeUsado: 'Esse nome já está em uso. Escolha outro.',
  email: 'Confira o e-mail digitado.',
  emailUsado: 'Já existe uma conta com esse e-mail. Entre nela ou use "Esqueci minha senha".',
  senha: `A senha precisa de ${SENHA_MIN} caracteres ou mais, com pelo menos 1 letra e 1 símbolo (como ! ou @).`,
  sessao: 'Sua sessão expirou. Entre de novo.',
  muitas: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  login: 'E-mail ou senha incorretos.',
  loginGoogle: 'E-mail ou senha incorretos. Se você criou a conta com o Google, use o botão "Continuar com o Google".'
};

// O Chute o Craque diário começou em 05/12/2026: ninguém pode ter mais vitórias do que dias de jogo.
const INICIO_CHUTE = Date.UTC(2026, 11, 5);
const DIAS_DIRETOR = 30;

// Números que o ranking usa, tirados do progresso que o site manda. Tudo é conferido e limitado,
// porque o progresso vem do navegador.
export function estatisticas(p, agora = Date.now()) {
  const int = (v, max) => Number.isFinite(+v) ? Math.max(0, Math.min(max, Math.floor(+v))) : 0;
  const st = p && p.g && p.g.st && typeof p.g.st === 'object' ? p.g.st : {};
  const dj = p && p.dj && typeof p.dj === 'object' ? p.dj : {};
  const diasChute = Math.max(1, Math.floor((agora - INICIO_CHUTE) / 864e5) + 2); // +1 dia de folga pelo fuso
  const csV = int(st.w, diasChute);
  const djN = int(dj.n, 1e6);
  return {
    fav: p && typeof p.fav === 'string' && /^[a-z]{2,5}$/.test(p.fav) ? p.fav : null,
    cs_vitorias: csV,
    cs_max: Math.min(int(st.max, diasChute), csV),
    cs_chutes: csV ? Math.max(csV, int(st.sum, csV * 50)) : 0,
    dj_partidas: djN,
    dj_vitorias: Math.min(int(dj.w, 1e6), djN),
    dj_dias: djN ? int(dj.bd, DIAS_DIRETOR) : 0,
    dj_nota: djN && Number.isFinite(+dj.bn) ? Math.max(0, Math.min(10, Math.round(+dj.bn * 10) / 10)) : 0
  };
}

// ---------- Limites contra robôs (na memória, como no SixStars) ----------

// Quem confere um limite antes de algo demorado (banco, senha) precisa contar ANTES de esperar e devolver
// depois se deu certo. Contando só no fim, pedidos mandados juntos passam todos pelo limite.
export function criarLimites() {
  const m = new Map();
  let limpeza = 0;
  const vivo = (k, agora) => { const b = m.get(k); return b && b.fim > agora ? b : null; };
  return {
    estourou: (k, limite) => (vivo(k, Date.now())?.n ?? 0) >= limite,
    contar(k, janelaMs) {
      const agora = Date.now();
      if (m.size > 100_000 && agora - limpeza > 10_000) { limpeza = agora; for (const [x, b] of m) if (b.fim <= agora) m.delete(x); }
      if (m.size > 200_000) m.clear();
      const b = vivo(k, agora);
      if (b) b.n++; else m.set(k, {n: 1, fim: agora + janelaMs});
    },
    devolver(k) { const b = vivo(k, Date.now()); if (b && b.n > 0) b.n--; },
    limpar: k => m.delete(k)
  };
}
const MIN = 60_000, HORA = 3_600_000, DIA = 86_400_000;

// ---------- HTTP ----------

class Erro extends Error {
  constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; }
}

function responder(res, status, obj, cab = {}) {
  const corpo = JSON.stringify(obj);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...cab
  });
  res.end(corpo);
}

async function lerCorpo(req, limite) {
  const partes = [];
  let tam = 0;
  for await (const c of req) {
    tam += c.length;
    if (tam > limite) throw new Erro(413, 'Dados grandes demais.');
    partes.push(c);
  }
  if (!tam) return {};
  try {
    const v = JSON.parse(Buffer.concat(partes).toString('utf8'));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    throw new Erro(400, 'Pedido inválido.');
  }
}

const sha256 = s => createHash('sha256').update(s).digest('hex');
const ehDuplicado = e => e && e.code === '23505';

// ---------- App ----------

/**
 * @param {object} o
 * @param {{query: Function}} o.db
 * @param {string} o.segredo                 chave dos tokens (32+ caracteres)
 * @param {string} [o.googleClientId]        ID do cliente OAuth do Google (vazio = sem botão do Google)
 * @param {(cred: string) => Promise<object>} [o.verificarGoogle]  confere o token do Google e devolve os dados
 * @param {string} o.siteUrl                 endereço do site, para os links dos e-mails
 * @param {string[]} o.origens               sites que podem chamar a API pelo navegador
 * @param {boolean} [o.producao]
 * @param {(tok: string) => Promise<boolean>} [o.verificarCopia]  confere quem pede a cópia de segurança (vazio = sem cópia)
 * @param {boolean} [o.soCloudflare]         recusa quem chega sem passar pelo Cloudflare
 * @param {(m: {para: string, assunto: string, html: string, texto: string}) => Promise<void>} [o.enviarEmail]
 */
export function criarApp(o) {
  const {db, googleClientId, verificarGoogle, siteUrl, origens, producao, enviarEmail, radar} = o;
  const limiteCadastro = o.limiteCadastro ?? 5; // contas novas por conexão, por hora
  const chaveJwt = new TextEncoder().encode(o.segredo);
  const lim = criarLimites();
  const DURACAO = 60 * 86400; // o token vale 60 dias e é renovado a cada uso depois de 7 dias
  const custo = producao ? 10 : 4; // bcrypt mais leve só fora do ar, para os testes andarem rápido
  const HASH_FALSO = bcrypt.hashSync('nada-a-ver!', custo); // iguala o tempo de resposta quando o e-mail não existe
  const senhas = criarSenhas({custo});
  const limiteGeral = o.limiteGeral ?? 600; // pedidos por conexão, por minuto (operadora de celular junta muita gente num IP só)

  // sid identifica a sessão deste aparelho: continua o mesmo quando o token é renovado, e "Sair" cancela por ele.
  const emitir = (u, sid = randomBytes(16).toString('hex')) => new SignJWT({uid: u.id, sv: u.versao_sessao, sid})
    .setProtectedHeader({alg: 'HS256'}).setIssuedAt().setExpirationTime(`${DURACAO}s`).sign(chaveJwt);

  const publico = u => ({
    id: u.id,
    nome: u.nome,
    email: u.email,
    emailVerificado: u.email_verificado,
    temSenha: !!u.senha_hash,
    google: !!u.google_id,
    fav: u.fav,
    criadoEm: u.criado_em.toISOString()
  });
  const quando = d => d ? new Date(d).toISOString() : null;
  const sessao = async (u, extra = {}) => ({
    token: await emitir(u),
    usuario: publico(u),
    progresso: u.progresso ?? null,
    progressoEm: quando(u.progresso_em),
    ...extra
  });

  const um = async (sql, p) => (await db.query(sql, p)).rows[0] ?? null;

  const ipDe = req => conexao(req, producao).ip;

  // Tudo menos o progresso, que pode ter 200 KB e quase nenhuma rota usa.
  const COLUNAS = 'id, nome, nome_chave, email, email_verificado, senha_hash, google_id, versao_sessao, criado_em, fav, progresso_em';

  async function autenticar(req, comProgresso = false) {
    const m = /^Bearer\s+(\S+)$/.exec(req.headers.authorization || '');
    if (!m) throw new Erro(401, 'Entre na sua conta.');
    let p;
    try { ({payload: p} = await jwtVerify(m[1], chaveJwt, {algorithms: ['HS256']})); }
    catch { throw new Erro(401, MSG.sessao); }
    const sid = typeof p.sid === 'string' ? p.sid : sha256(m[1]); // token de antes do sid existir
    const u = Number.isInteger(p.uid) ? await um(
      `SELECT ${COLUNAS}${comProgresso ? ', progresso' : ''}, EXISTS (SELECT 1 FROM sessoes_encerradas WHERE sid = $2) AS encerrada
       FROM usuarios WHERE id = $1`, [p.uid, sid]) : null;
    if (!u || u.encerrada || u.versao_sessao !== p.sv) throw new Erro(401, MSG.sessao);
    return {u, sid, renovar: Date.now() / 1000 - (p.iat || 0) > 7 * 86400};
  }

  // Nome livre para conta nova do Google, a partir do nome da pessoa.
  async function nomeLivre(base) {
    let limpo = String(base || '').normalize('NFC').replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 15);
    if (limpo.length < 3) limpo = 'Torcedor';
    for (let i = 0; i < 12; i++) {
      const n = i === 0 ? limpo : limpo + (100 + Math.floor(Math.random() * (i < 6 ? 900 : 9900)));
      const k = chaveNome(n);
      if (!normNome(n) || RESERVADOS.has(k)) continue;
      if (!await um('SELECT 1 AS x FROM usuarios WHERE nome_chave = $1', [k])) return n;
    }
    return 'Torcedor' + randomBytes(4).toString('hex');
  }

  // Conexões que já entraram nesta conta: não ficam presas quando outra pessoa erra a senha de propósito.
  const kConhecida = (email, ip) => `con:${email}|${ip}`;
  const lembrar = (u, ip) => { if (u.email) lim.contar(kConhecida(u.email, ip), 30 * DIA); };

  // O ranking é igual para todo mundo: uma consulta a cada 30 segundos atende qualquer quantidade de visitas.
  let ranking = null;
  async function lerRanking() {
    const cs = await db.query(
      `SELECT nome, fav, cs_max, cs_vitorias, cs_chutes FROM usuarios WHERE cs_max > 0
       ORDER BY cs_max DESC, cs_vitorias DESC, (cs_chutes::real / GREATEST(cs_vitorias, 1)) ASC, id ASC LIMIT 50`);
    const dj = await db.query(
      `SELECT nome, fav, dj_nota, dj_dias, dj_vitorias, dj_partidas FROM usuarios WHERE dj_partidas > 0
       ORDER BY dj_nota DESC, dj_dias DESC, dj_vitorias DESC, id ASC LIMIT 50`);
    return {
      cs: cs.rows.map(r => ({nome: r.nome, fav: r.fav, max: r.cs_max, vitorias: r.cs_vitorias, media: media(r)})),
      dj: dj.rows.map(r => ({nome: r.nome, fav: r.fav, nota: nota1(r.dj_nota), dias: r.dj_dias, vitorias: r.dj_vitorias, partidas: r.dj_partidas}))
    };
  }

  // ----- Rotas -----

  const rotas = {
    'GET /saude': async ({req}) => ({ok: true, cloudflare: conexao(req, producao).cf, ...(radar ? {radar: radar.estado()} : {})}),

    // Cópia de segurança diária, criptografada (ver copia.mjs). Só a tarefa do repositório privado de backup recebe.
    'GET /copia': async ({req}) => {
      if (!o.verificarCopia) throw new Erro(404, 'Endereço não encontrado.');
      const kIp = 'cop:' + ipDe(req);
      if (lim.estourou(kIp, 10)) throw new Erro(429, MSG.muitas);
      lim.contar(kIp, HORA);
      const m = /^Bearer\s+(\S+)$/.exec(req.headers.authorization || '');
      try { if (!m || !await o.verificarCopia(m[1])) throw 0; } catch { throw new Erro(401, 'Sem permissão.'); }
      return async res => {
        res.writeHead(200, {'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'});
        // Se falhar no meio, a conexão cai: quem busca vê o erro em vez de guardar uma cópia pela metade.
        try { await escreverCopia(db, res); } catch (e) { console.error('[copia]', e.message); res.destroy(); }
      };
    },

    'GET /config': async () => ({google: googleClientId || null, email: !!enviarEmail}),

    'POST /cadastro': async ({req, corpo}) => {
      const ip = ipDe(req);
      if (lim.estourou('cad:' + ip, limiteCadastro)) throw new Erro(429, 'Muitas contas criadas desta conexão. Tente de novo mais tarde.');
      const nome = normNome(corpo.nome);
      if (!nome) throw new Erro(400, MSG.nome, {campo: 'nome'});
      if (RESERVADOS.has(chaveNome(nome))) throw new Erro(400, MSG.nomeReservado, {campo: 'nome'});
      const email = normEmail(corpo.email);
      if (!email) throw new Erro(400, MSG.email, {campo: 'email'});
      if (!senhaOk(corpo.senha)) throw new Erro(400, MSG.senha, {campo: 'senha'});
      // Quem insiste em e-mails que já têm conta pode estar montando uma lista deles.
      if (lim.estourou('cade:' + ip, 15)) throw new Erro(429, MSG.muitas);
      lim.contar('cad:' + ip, HORA);
      try {
        if (await um('SELECT 1 AS x FROM usuarios WHERE nome_chave = $1', [chaveNome(nome)])) throw new Erro(409, MSG.nomeUsado, {campo: 'nome'});
        if (await um('SELECT 1 AS x FROM usuarios WHERE email = $1', [email])) {
          lim.contar('cade:' + ip, HORA);
          throw new Erro(409, MSG.emailUsado, {campo: 'email'});
        }
        const hash = await senhas.gerar(corpo.senha);
        const u = await um(
          'INSERT INTO usuarios (nome, nome_chave, email, senha_hash) VALUES ($1, $2, $3, $4) RETURNING *',
          [nome, chaveNome(nome), email, hash]);
        lembrar(u, ip);
        return sessao(u, {novo: true});
      } catch (e) {
        lim.devolver('cad:' + ip); // só conta criada de verdade gasta o limite
        if (!ehDuplicado(e)) throw e;
        const nomeUsado = await um('SELECT 1 AS x FROM usuarios WHERE nome_chave = $1', [chaveNome(nome)]);
        throw new Erro(409, nomeUsado ? MSG.nomeUsado : MSG.emailUsado, {campo: nomeUsado ? 'nome' : 'email'});
      }
    },

    'POST /entrar': async ({req, corpo}) => {
      const email = normEmail(corpo.email);
      const senha = typeof corpo.senha === 'string' ? corpo.senha.slice(0, SENHA_MAX * 2) : '';
      if (!email || !senha) throw new Erro(400, 'Digite o e-mail e a senha.');
      // 8 erros por conexão em cada conta; 40 por conta somando todas as conexões, menos as que já entraram nela.
      // Assim, quem erra a senha dos outros de propósito tranca a própria conexão, e não o dono da conta.
      const ip = ipDe(req);
      const kIp = 'ent:' + ip, kPar = `entp:${email}|${ip}`, kConta = 'entc:' + email;
      const conhecida = lim.estourou(kConhecida(email, ip), 1);
      if (lim.estourou(kIp, 30) || lim.estourou(kPar, 8) || (!conhecida && lim.estourou(kConta, 40))) throw new Erro(429, MSG.muitas);
      const usados = conhecida ? [kIp, kPar] : [kIp, kPar, kConta];
      for (const k of usados) lim.contar(k, 15 * MIN);
      let u, ok;
      try {
        u = await um('SELECT * FROM usuarios WHERE email = $1', [email]);
        ok = await senhas.conferir(senha, u?.senha_hash || HASH_FALSO);
      } catch (e) {
        for (const k of usados) lim.devolver(k); // o erro foi nosso, não de quem tentou
        throw e;
      }
      // A mesma resposta para e-mail sem conta, conta só do Google e senha errada: não revela quem tem conta.
      if (!u || !u.senha_hash || !ok) throw new Erro(401, googleClientId ? MSG.loginGoogle : MSG.login);
      for (const k of usados) lim.devolver(k);
      lim.limpar(kPar);
      lembrar(u, ip);
      return sessao(u);
    },

    'POST /google': async ({req, corpo}) => {
      if (!googleClientId || !verificarGoogle) throw new Erro(503, 'O login com Google ainda não está disponível.');
      const kIp = 'goo:' + ipDe(req);
      if (lim.estourou(kIp, 60)) throw new Erro(429, MSG.muitas);
      lim.contar(kIp, 15 * MIN);
      if (typeof corpo.credencial !== 'string' || corpo.credencial.length > 4096) throw new Erro(400, 'Pedido inválido.');
      let g;
      try { g = await verificarGoogle(corpo.credencial); }
      catch { throw new Erro(401, 'Não deu para confirmar a sua conta Google. Tente de novo.'); }
      if (!g || typeof g.sub !== 'string') throw new Erro(401, 'Não deu para confirmar a sua conta Google. Tente de novo.');
      const email = g.email_verified === true || g.email_verified === 'true' ? normEmail(g.email) : null;

      let u = await um('SELECT * FROM usuarios WHERE google_id = $1', [g.sub]);
      if (u) return sessao(u);

      if (email) {
        u = await um('SELECT * FROM usuarios WHERE email = $1', [email]);
        if (u) {
          // A conta já existia com esse e-mail. O Google provou que a pessoa é dona do e-mail, então
          // as contas são ligadas. Se o e-mail da conta antiga nunca tinha sido confirmado, quem a
          // criou pode não ser o dono: a senha antiga deixa de valer e as sessões abertas caem.
          u = await um(
            `UPDATE usuarios SET google_id = $2, email_verificado = true,
               senha_hash = CASE WHEN email_verificado THEN senha_hash ELSE NULL END,
               versao_sessao = CASE WHEN email_verificado THEN versao_sessao ELSE versao_sessao + 1 END
             WHERE id = $1 RETURNING *`, [u.id, g.sub]);
          return sessao(u, {vinculada: true});
        }
      }

      for (let tentativa = 0; ; tentativa++) {
        const nome = await nomeLivre(g.given_name || g.name || (email ? email.split('@')[0] : ''));
        try {
          u = await um(
            `INSERT INTO usuarios (nome, nome_chave, email, email_verificado, google_id)
             VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [nome, chaveNome(nome), email, !!email, g.sub]);
          return sessao(u, {novo: true});
        } catch (e) {
          if (!ehDuplicado(e) || tentativa >= 2) throw e;
          // Dois cliques ao mesmo tempo: a conta pode ter acabado de ser criada pelo outro pedido.
          const ja = await um('SELECT * FROM usuarios WHERE google_id = $1', [g.sub]);
          if (ja) return sessao(ja);
        }
      }
    },

    'GET /eu': async ({req}) => {
      const {u, sid, renovar} = await autenticar(req, true);
      return {
        usuario: publico(u),
        progresso: u.progresso ?? null,
        progressoEm: quando(u.progresso_em),
        ...(renovar ? {token: await emitir(u, sid)} : {})
      };
    },

    // Cancela a sessão deste aparelho: o token deixa de valer mesmo que alguém tenha guardado uma cópia.
    'POST /sair': async ({req}) => {
      const {sid} = await autenticar(req);
      await db.query('DELETE FROM sessoes_encerradas WHERE expira_em < now()');
      await db.query(`INSERT INTO sessoes_encerradas (sid, expira_em) VALUES ($1, now() + $2 * interval '1 second') ON CONFLICT DO NOTHING`, [sid, DURACAO]);
      return {ok: true};
    },

    // Salva o progresso do site. "base" é a data do último progresso que este aparelho viu:
    // se outro aparelho salvou depois, a API recusa (409) e devolve o progresso mais novo.
    'PUT /progresso': async ({req, corpo}) => {
      const {u} = await autenticar(req);
      // O site espera 1 segundo entre salvamentos; mais que isto é robô.
      if (lim.estourou('prog:' + u.id, 300)) throw new Erro(429, MSG.muitas);
      lim.contar('prog:' + u.id, 5 * MIN);
      const p = corpo.progresso;
      if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Erro(400, 'Progresso inválido.');
      delete p.q;
      if (JSON.stringify(p).length > 200_000) throw new Erro(413, 'Progresso grande demais.');
      if (!corpo.forcar && u.progresso_em) {
        const base = corpo.base ? Date.parse(corpo.base) : NaN;
        if (!(base >= new Date(u.progresso_em).getTime())) {
          const n = await um('SELECT progresso, progresso_em FROM usuarios WHERE id = $1', [u.id]);
          throw new Erro(409, 'Outro aparelho salvou um progresso mais novo.', {progresso: n?.progresso ?? null, progressoEm: quando(n?.progresso_em)});
        }
      }
      const e = estatisticas(p);
      const r = await um(
        `UPDATE usuarios SET progresso = $2, progresso_em = date_trunc('milliseconds', now()),
           fav = $3, cs_max = $4, cs_vitorias = $5, cs_chutes = $6,
           dj_nota = $7, dj_dias = $8, dj_partidas = $9, dj_vitorias = $10
         WHERE id = $1 RETURNING progresso_em`,
        [u.id, JSON.stringify(p), e.fav, e.cs_max, e.cs_vitorias, e.cs_chutes, e.dj_nota, e.dj_dias, e.dj_partidas, e.dj_vitorias]);
      return {progressoEm: quando(r.progresso_em)};
    },

    'POST /nome': async ({req, corpo}) => {
      const {u} = await autenticar(req);
      const nome = normNome(corpo.nome);
      if (!nome) throw new Erro(400, MSG.nome);
      const k = chaveNome(nome);
      if (k !== u.nome_chave) {
        if (RESERVADOS.has(k)) throw new Erro(400, MSG.nomeReservado);
        if (lim.estourou('nome:' + u.id, 5)) throw new Erro(429, 'Você já trocou de nome várias vezes hoje. Tente de novo amanhã.');
        if (await um('SELECT 1 AS x FROM usuarios WHERE nome_chave = $1', [k])) throw new Erro(409, MSG.nomeUsado);
        lim.contar('nome:' + u.id, DIA);
      }
      try {
        const n = await um('UPDATE usuarios SET nome = $2, nome_chave = $3, nome_trocado_em = now() WHERE id = $1 RETURNING *', [u.id, nome, k]);
        ranking = null;
        return {usuario: publico(n)};
      } catch (e) {
        if (ehDuplicado(e)) throw new Erro(409, MSG.nomeUsado);
        throw e;
      }
    },

    // Troca a senha (ou cria uma, em conta só do Google). Os outros aparelhos saem da conta.
    'POST /senha': async ({req, corpo}) => {
      const {u} = await autenticar(req);
      if (u.senha_hash) {
        const k = 'sen:' + u.id;
        if (lim.estourou(k, 8)) throw new Erro(429, MSG.muitas);
        lim.contar(k, 15 * MIN);
        if (typeof corpo.atual !== 'string' || !await senhas.conferir(corpo.atual.slice(0, SENHA_MAX * 2), u.senha_hash)) {
          throw new Erro(403, 'A senha atual não confere.', {campo: 'atual'});
        }
        lim.devolver(k);
      }
      if (!senhaOk(corpo.nova)) throw new Erro(400, MSG.senha, {campo: 'nova'});
      const n = await um('UPDATE usuarios SET senha_hash = $2, versao_sessao = versao_sessao + 1 WHERE id = $1 RETURNING *',
        [u.id, await senhas.gerar(corpo.nova)]);
      return sessao(n);
    },

    // Sempre responde igual e no mesmo tempo, para não revelar quais e-mails têm conta: a busca e o envio
    // acontecem depois da resposta.
    'POST /esqueci': async ({req, corpo}) => {
      if (!enviarEmail) throw new Erro(503, 'A recuperação de senha por e-mail ainda não está disponível.');
      const email = normEmail(corpo.email);
      if (!email) throw new Erro(400, MSG.email);
      const kIp = 'esq:' + ipDe(req), kConta = 'esqc:' + email;
      if (lim.estourou(kIp, 10)) throw new Erro(429, MSG.muitas);
      lim.contar(kIp, HORA);
      const mandar = async () => {
        const u = await um('SELECT id, nome FROM usuarios WHERE email = $1', [email]);
        if (!u || lim.estourou(kConta, 3)) return;
        lim.contar(kConta, HORA);
        const token = randomBytes(32).toString('hex');
        await db.query('DELETE FROM tokens WHERE expira_em < now()');
        await db.query(`INSERT INTO tokens (hash, usuario_id, tipo, expira_em) VALUES ($1, $2, 'senha', now() + interval '1 hour')`,
          [sha256(token), u.id]);
        await enviarEmail({para: email, ...emailRedefinir(u.nome, `${siteUrl}#redefinir-${token}`)});
      };
      mandar().catch(e => console.error('[esqueci] falha ao enviar e-mail:', e.message));
      return {ok: true};
    },

    'POST /redefinir': async ({req, corpo}) => {
      const ip = ipDe(req), kIp = 'red:' + ip;
      if (lim.estourou(kIp, 20)) throw new Erro(429, MSG.muitas);
      if (typeof corpo.token !== 'string' || !/^[0-9a-f]{64}$/.test(corpo.token)) {
        lim.contar(kIp, HORA);
        throw new Erro(400, 'Link inválido. Peça outro em "Esqueci minha senha".');
      }
      if (!senhaOk(corpo.senha)) throw new Erro(400, MSG.senha, {campo: 'senha'});
      lim.contar(kIp, HORA);
      const vencido = () => new Erro(400, 'Esse link expirou ou já foi usado. Peça outro em "Esqueci minha senha".');
      const doLink = [sha256(corpo.token)];
      if (!await um(`SELECT 1 AS x FROM tokens WHERE hash = $1 AND tipo = 'senha' AND expira_em > now()`, doLink)) throw vencido();
      // A senha é preparada antes de gastar o link: se o servidor estiver cheio, o link continua valendo.
      const hash = await senhas.gerar(corpo.senha);
      const t = await um(`DELETE FROM tokens WHERE hash = $1 AND tipo = 'senha' AND expira_em > now() RETURNING usuario_id`, doLink);
      if (!t) throw vencido();
      lim.devolver(kIp);
      await db.query(`DELETE FROM tokens WHERE usuario_id = $1 AND tipo = 'senha'`, [t.usuario_id]);
      const u = await um(
        `UPDATE usuarios SET senha_hash = $2, versao_sessao = versao_sessao + 1, email_verificado = true
         WHERE id = $1 RETURNING *`, [t.usuario_id, hash]);
      if (!u) throw new Erro(400, 'Essa conta não existe mais.');
      lembrar(u, ip);
      return sessao(u);
    },

    'DELETE /conta': async ({req, corpo}) => {
      const {u} = await autenticar(req);
      if (typeof corpo.confirmacao !== 'string' || chaveNome(corpo.confirmacao.trim()) !== u.nome_chave) {
        throw new Erro(400, 'Digite o seu nome exatamente como aparece para confirmar.');
      }
      await db.query('DELETE FROM usuarios WHERE id = $1', [u.id]);
      ranking = null;
      return {ok: true};
    },

    'GET /ranking': async () => {
      if (!ranking || Date.now() - ranking.em > 30_000) {
        const novo = ranking = {em: Date.now(), lista: lerRanking()};
        novo.lista.catch(() => { if (ranking === novo) ranking = null; }); // falhou: a próxima visita tenta de novo
      }
      return ranking.lista;
    },

    'GET /torcedor': async ({partes}) => {
      let nome;
      try { nome = decodeURIComponent(partes[1] || ''); } catch { nome = ''; }
      const r = nome.length <= 40 ? await um(
        `SELECT nome, fav, criado_em, cs_max, cs_vitorias, cs_chutes, dj_nota, dj_dias, dj_vitorias, dj_partidas
         FROM usuarios WHERE nome_chave = $1`, [chaveNome(nome)]) : null;
      if (!r) throw new Erro(404, 'Não encontramos esse torcedor.');
      const pos = async (sql, p) => Number((await um(sql, p)).n) + 1;
      return {
        nome: r.nome,
        fav: r.fav,
        desde: r.criado_em.toISOString(),
        cs: {max: r.cs_max, vitorias: r.cs_vitorias, media: media(r),
          posicao: r.cs_max > 0 ? await pos(
            `SELECT count(*) AS n FROM usuarios WHERE cs_max > $1 OR (cs_max = $1 AND cs_vitorias > $2)`, [r.cs_max, r.cs_vitorias]) : null},
        dj: {nota: nota1(r.dj_nota), dias: r.dj_dias, vitorias: r.dj_vitorias, partidas: r.dj_partidas,
          posicao: r.dj_partidas > 0 ? await pos(
            `SELECT count(*) AS n FROM usuarios WHERE dj_partidas > 0 AND (dj_nota > $1 OR (dj_nota = $1 AND dj_dias > $2))`, [r.dj_nota, r.dj_dias]) : null}
      };
    }
  };
  const nota1 = n => Math.round(Number(n) * 10) / 10; // REAL pode voltar como 7.300000190734863
  const media = r => r.cs_vitorias ? Math.round(r.cs_chutes / r.cs_vitorias * 10) / 10 : null;
  const PUBLICAS = new Set(['GET /ranking', 'GET /torcedor']);

  function cors(req) {
    const origem = req.headers.origin;
    if (!origem) return {};
    const ok = origens.includes(origem) || (!producao && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem));
    return ok ? {
      'access-control-allow-origin': origem,
      'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '86400',
      vary: 'Origin'
    } : {vary: 'Origin'};
  }

  return async function lidar(req, res) {
    const cab = cors(req);
    try {
      if (req.method === 'OPTIONS') { res.writeHead(204, cab); res.end(); return; }
      const url = new URL(req.url, 'http://api');
      const partes = url.pathname.split('/').filter(Boolean);
      const chave = `${req.method} /${partes[0] || ''}`;
      const rota = rotas[chave];
      if (!rota || (partes.length > 1 && chave !== 'GET /torcedor')) throw new Erro(404, 'Endereço não encontrado.');
      if (chave !== 'GET /saude') { // o Railway confere /saude por dentro, sem passar pelo Cloudflare
        if (o.soCloudflare && !conexao(req, producao).cf) throw new Erro(403, 'Atualize a página do Radar para continuar.');
        const kGeral = 'ger:' + ipDe(req);
        if (lim.estourou(kGeral, limiteGeral)) throw new Erro(429, 'Muitos pedidos seguidos. Espere um minuto e tente de novo.');
        lim.contar(kGeral, MIN);
      }
      const corpo = req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE'
        ? await lerCorpo(req, chave === 'PUT /progresso' ? 300_000 : 16_000) : {};
      const out = await rota({req, corpo, partes});
      if (typeof out === 'function') return await out(res);
      responder(res, 200, out, PUBLICAS.has(chave) ? {...cab, 'cache-control': 'public, max-age=30'} : cab);
    } catch (e) {
      // 413: o resto do corpo não foi lido, então a conexão não pode ser reaproveitada.
      if (e instanceof Erro) return responder(res, e.status, {erro: e.message, ...(e.extra || {})}, e.status === 413 ? {...cab, connection: 'close'} : cab);
      if (e instanceof FilaCheia) return responder(res, 503, {erro: 'O servidor está cheio agora. Tente de novo em alguns segundos.'}, {...cab, 'retry-after': '5'});
      console.error(`[${req.method} ${req.url}]`, e);
      responder(res, 500, {erro: 'Erro no servidor. Tente de novo em instantes.'}, cab);
    }
  };
}

// ---------- E-mail ----------

const escHtml = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

export function emailRedefinir(nome, link) {
  const t = {nome: escHtml(nome), link: escHtml(link)};
  const html = `<!doctype html><html><body style="margin:0;background:#0d0d0f;font-family:Arial,Helvetica,sans-serif;color:#f2f2f2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#17171a;border:1px solid #2a2a2f;border-radius:16px;padding:28px">
<tr><td style="font-size:13px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:#d4143a;padding-bottom:6px">Radar do Brasileirão</td></tr>
<tr><td style="font-size:22px;font-weight:bold;padding:8px 0">Criar uma senha nova</td></tr>
<tr><td style="font-size:15px;line-height:1.5;color:#c9c9cf;padding-bottom:22px">Oi, ${t.nome}. Alguém pediu para trocar a senha da sua conta no Radar do Brasileirão. Se foi você, use o botão abaixo. O link vale por 1 hora e funciona uma vez só.</td></tr>
<tr><td style="padding-bottom:22px"><a href="${t.link}" style="display:inline-block;background:#d4143a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Criar senha nova</a></td></tr>
<tr><td style="font-size:12px;line-height:1.5;color:#8a8a92;word-break:break-all;padding-bottom:16px">${t.link}</td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#8a8a92">Se não foi você, ignore este e-mail: a sua senha continua a mesma.</td></tr>
</table></td></tr></table></body></html>`;
  const texto = `Criar uma senha nova\n\nOi, ${nome}. Alguém pediu para trocar a senha da sua conta no Radar do Brasileirão. Se foi você, abra o link abaixo. Ele vale por 1 hora e funciona uma vez só.\n\n${link}\n\nSe não foi você, ignore este e-mail: a sua senha continua a mesma.`;
  return {assunto: 'Criar uma senha nova no Radar do Brasileirão', html, texto};
}
