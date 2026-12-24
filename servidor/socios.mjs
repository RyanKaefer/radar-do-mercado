// Sócio do Radar: a Arquibancada. Cada sócio tem uma cadeira, um número e um torcedor com o nome nas costas.
//
// Caminho de uma compra: a pessoa escolhe a cadeira → ela fica separada por uma hora → paga por Pix, com o QR Code na
// própria página, ou com cartão na página do Mercado Pago → o servidor confere o pagamento lá e só então a cadeira é
// dela. O navegador nunca diz "paguei".
// Passe vencido: a cadeira continua guardada, e o torcedor volta quando a pessoa renova.
// Dinheiro devolvido pelo painel do Mercado Pago: o passe daquele pagamento sai sozinho.

import {randomBytes} from 'node:crypto';
import {CLUBES} from './figurinhas.mjs';
import {PIX_MIN, numeroOk} from './mercadopago.mjs';

export const FILAS = 10, COLUNAS = 30, POR_SETOR = FILAS * COLUNAS;
export const PRECOS = {temporada: 7990, mes: 990};           // centavos
const TESTE = {nome: 'Teste do dono', centavos: 100, dias: 30}; // só para o dono e só com a venda fechada
const MIN = 60_000, HORA = 60 * MIN, DIA = 24 * HORA;
const SEGURA = HORA, ANALISE = 3 * DIA;  // cartão em análise pode levar até dois dias
const RENOVA = 15 * DIA;                                      // antes disso, renovar não faz sentido

/** O que está à venda hoje. Em dezembro já é a temporada do ano seguinte. */
export function planos(hoje) {
  const [a, m] = hoje.split('-').map(Number), ano = m === 12 ? a + 1 : a;
  return {temporada: {nome: `Temporada ${ano}`, centavos: PRECOS.temporada, ate: `${ano}-12-31T23:59:59-03:00`}, mes: {nome: 'Um mês', centavos: PRECOS.mes, dias: 30}};
}

/** Até quando valem os pagamentos feitos, do primeiro ao último. Sempre refeito do zero, então devolver um não bagunça os outros. */
export function validade(pagos) {
  let v = 0;
  for (const p of [...pagos].sort((a, b) => new Date(a.pago_em) - new Date(b.pago_em))) v = p.ate ? Math.max(v, Date.parse(p.ate)) : Math.max(v, +new Date(p.pago_em)) + p.dias * DIA;
  return v;
}

// Palavrões e ofensas mais comuns: `dentro` vale em qualquer parte do nome; `inteiras`, só como palavra sozinha,
// porque aparecem dentro de nomes normais. O que escapar o dono troca (POST /socio/dono).
const FEIAS = {dentro: 'caralh buceta bucet porra foder fodas fodid putinh piroca pirok xoxota arrombad merda viado viadinh boiola bixona traveco macaco macaca crioul hitler nazis estupr pedofil punhet boquete cuzao cuzinh vagabund bosta'.split(' '), inteiras: 'cu puta putas puto pau rola gozo gozei bicha nazi'.split(' ')};
export function nomeCamisa(n) {
  if (typeof n !== 'string' || n.length > 60) return null;
  n = n.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!/^[\p{Script=Latin}\d](?:[\p{Script=Latin}\d .'-]{0,12}[\p{Script=Latin}\d.])$/u.test(n) || !/\p{L}/u.test(n)) return null;
  const s = n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[013457]/g, d => ({0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't'})[d]);
  const junto = s.replace(/[^a-z]/g, '');
  return FEIAS.dentro.some(p => junto.includes(p)) || s.split(/[^a-z]+/).some(p => FEIAS.inteiras.includes(p)) || FEIAS.inteiras.includes(junto) ? null : n;
}

/**
 * @param {object} o
 * @param {object} [o.mp]        Mercado Pago (mercadopago.mjs). Sem ele, nada é vendido
 * @param {boolean} [o.aberto]   venda aberta para todos. Fechada, só a conta do dono compra, para testar
 * @param {string} [o.vendedor]  quem vende e o contato, como aparecem na página e no e-mail
 * @param {string} o.pagina      endereço da Arquibancada, para onde o Mercado Pago devolve a pessoa
 */
export function criarSocios({db, autenticar, Erro, lim, diaBR, donoEmail, mp, aberto, vendedor, pagina, producao, enviarEmail, agora = Date.now, diz = console.log}) {
  const linhas = async (sql, p, t = db) => (await t.query(sql, p)).rows;
  const dono = donoEmail ? donoEmail.trim().toLowerCase() : '', ehDono = u => !!dono && u.email_verificado === true && u.email === dono;
  const podeTestar = u => !!mp && !aberto && ehDono(u);
  const podeComprar = u => !!mp && (!!aberto || ehDono(u)), data = ms => new Date(ms).toISOString();
  const limite = (k, n, ms) => { if (lim.estourou(k, n)) throw new Erro(429, 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'); lim.contar(k, ms); };

  // Uma mudança de cadeira por vez, no Radar inteiro: assim duas pessoas nunca ficam com a mesma, nem com o mesmo número.
  async function transacao(fazer) {
    const f = async t => { await t.query('SELECT pg_advisory_xact_lock(20270128)'); return fazer(t); };
    if (db.transaction) return db.transaction(f);
    const con = await db.connect();
    try { await con.query('BEGIN'); const v = await f(con); await con.query('COMMIT'); return v; }
    catch (e) { await con.query('ROLLBACK').catch(() => {}); throw e; }
    finally { con.release(); }
  }

  // ----- Arquibancada: igual para todo mundo, então fica 10 segundos na memória. -----
  let guardada = null;
  const esquecer = () => { guardada = null; };
  async function tudo() {
    if (!guardada || agora() - guardada.em > 10_000 || agora() < guardada.em) {
      const nova = guardada = {em: agora(), dados: (async () => ({S: await linhas('SELECT numero, setor, cadeira, nome, clube, corpo, tom, vale_ate FROM socios ORDER BY numero'),
        R: await linhas('SELECT setor, cadeira FROM socio_reservas WHERE ate > $1', [data(agora())])}))()};
      nova.dados.catch(() => { if (guardada === nova) guardada = null; });
    }
    return guardada.dados;
  }
  /** Quantos setores estão abertos: o próximo só abre quando os de antes lotam. */
  const abertos = L => { const n = {}; for (const x of L) n[x.setor] = (n[x.setor] || 0) + 1; let s = 0; while (n[s] >= POR_SETOR) s++; return s + 1; };
  const vivo = s => +new Date(s.vale_ate) > agora();
  const mostra = s => s && {num: s.numero, setor: s.setor, cadeira: s.cadeira, nome: s.nome, clube: s.clube, corpo: s.corpo, tom: s.tom, ate: data(+new Date(s.vale_ate)), ativo: vivo(s),
    renova: +new Date(s.vale_ate) - agora() < RENOVA, fundador: +new Date(s.desde) < Date.parse('2028-01-01T00:00:00-03:00')};
  const meu = async (u, t) => (await linhas('SELECT * FROM socios WHERE usuario_id = $1', [u.id], t))[0];

  function lerTorcedor(c) {
    const nome = nomeCamisa(c.nome);
    if (!nome) throw new Erro(400, 'O nome da camisa precisa ter de 2 a 14 letras ou números, sem palavrão.', {campo: 'nome'});
    if (!CLUBES.includes(c.clube) || !['m', 'n', 's'].includes(c.corpo) || !Number.isInteger(c.tom) || c.tom < 0 || c.tom > 4) throw new Erro(400, 'Torcedor inválido.');
    return {nome, clube: c.clube, corpo: c.corpo, tom: c.tom};
  }

  async function comprar(u, c) {
    if (!podeComprar(u)) throw new Erro(503, 'A venda do Sócio do Radar ainda não abriu.');
    const P = {...planos(diaBR(agora())), ...(podeTestar(u) ? {teste: TESTE} : {})}, p = Object.hasOwn(P, c.plano ?? '') ? P[c.plano] : null;
    if (!p) throw new Erro(400, 'Escolha um dos passes.');
    if (!['pix', 'cartao'].includes(c.forma)) throw new Erro(400, 'Escolha Pix ou cartão.');
    if (!u.email) throw new Erro(400, 'A sua conta está sem e-mail. Adicione um nas configurações da conta e volte aqui.');
    if (c.maior !== true) throw new Erro(400, 'A compra precisa ser feita por alguém com 18 anos ou mais.');
    limite('soc:' + u.id, 10, HORA);
    const ref = randomBytes(18).toString('base64url'), t0 = agora();
    const ja = await transacao(async t => {
      const s = await meu(u, t);
      let lugar = {}, quem = {};
      if (s) {
        const ate = +new Date(s.vale_ate);
        if (p.ate ? ate >= Date.parse(p.ate) : ate - t0 > RENOVA) throw new Erro(409, 'O seu passe já vale para esse período.');
        lugar = {setor: s.setor, cadeira: s.cadeira}; quem = {nome: s.nome, clube: s.clube, corpo: s.corpo, tom: s.tom};
      } else {
        quem = lerTorcedor(c); lugar = {setor: c.setor, cadeira: c.cadeira};
        if (!Number.isInteger(lugar.setor) || !Number.isInteger(lugar.cadeira) || lugar.setor < 0 || lugar.cadeira < 0 || lugar.cadeira >= POR_SETOR) throw new Erro(400, 'Escolha uma cadeira.');
        await t.query('DELETE FROM socio_reservas WHERE ate <= $1 OR usuario_id = $2', [data(t0), u.id]);
        const O = await linhas('SELECT setor, cadeira FROM socios UNION ALL SELECT setor, cadeira FROM socio_reservas', [], t);
        if (lugar.setor >= abertos(O)) throw new Erro(400, 'Esse setor ainda não abriu.');
        if (O.some(x => x.setor === lugar.setor && x.cadeira === lugar.cadeira)) throw new Erro(409, 'Essa cadeira acabou de ser escolhida por outra pessoa. Escolha outra.', {ocupada: true});
        await t.query('INSERT INTO socio_reservas (setor, cadeira, usuario_id, ate) VALUES ($1, $2, $3, $4)', [lugar.setor, lugar.cadeira, u.id, data(t0 + SEGURA)]);
      }
      await t.query('INSERT INTO socio_pagamentos (id, usuario_id, plano, centavos, ate, dias, setor, cadeira, torcedor, criado_em, forma) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
        [ref, u.id, p.nome, p.centavos, p.ate ?? null, p.dias ?? null, lugar.setor, lugar.cadeira, JSON.stringify(quem), data(t0), c.forma]);
      return !!s;
    });
    esquecer();
    try {
      const dados = {ref, centavos: p.centavos, email: u.email};
      const o = c.forma === 'pix' ? await mp.pix(dados) : await mp.cartao({...dados, titulo: 'Sócio do Radar: ' + p.nome, volta: pagina + '?pagamento='});
      await db.query('UPDATE socio_pagamentos SET mp_id = $2 WHERE id = $1', [ref, o.id]);
      return o.pix ? {pix: mostraPix(o.pix, p.centavos, t0)} : {link: o.link};
    } catch (e) {
      diz('[socio] não consegui abrir o pagamento:', e.message);
      await transacao(async t => { await t.query('DELETE FROM socio_pagamentos WHERE id = $1', [ref]); if (!ja) await t.query('DELETE FROM socio_reservas WHERE usuario_id = $1', [u.id]); });
      esquecer();
      throw new Erro(502, 'O Mercado Pago não respondeu. Nada foi cobrado. Tente de novo em instantes.');
    }
  }

  const mostraPix = (pix, centavos, feito) => ({...pix, centavos, vence: data(+new Date(feito) + (PIX_MIN - 1) * MIN)});

  /** A cadeira pedida ou, se o pagamento demorou e ela foi embora, a livre mais perto. */
  function lugarLivre(O, setor, cadeira) {
    const usado = new Set(O.map(x => x.setor * POR_SETOR + x.cadeira)), f = Math.floor(cadeira / COLUNAS), c = cadeira % COLUNAS;
    for (const s of [setor, ...Array(abertos(O)).keys()]) {
      let melhor = -1, d = 1e9;
      for (let i = 0; i < POR_SETOR; i++) { const k = Math.abs(Math.floor(i / COLUNAS) - f) * 1.8 + Math.abs(i % COLUNAS - c); if (k < d && !usado.has(s * POR_SETOR + i)) { d = k; melhor = i; } }
      if (melhor >= 0) return {setor: s, cadeira: melhor};
    }
    throw new Error('nenhuma cadeira livre');   // não acontece: sempre há um setor aberto com lugar
  }

  /** Recebe um pedido lido no Mercado Pago (resumo, em mercadopago.mjs) e acerta o que ele muda aqui. Pode rodar mais de uma vez para o mesmo pedido. */
  async function processar(p) {
    const {ref, id: mpId} = p;
    if (!/^[\w-]{24}$/.test(ref) || !numeroOk(mpId)) return null;
    const avisos = [];
    const out = await transacao(async t => {
      const [r] = await linhas('SELECT * FROM socio_pagamentos WHERE id = $1', [ref], t);
      if (!r || r.mp_id && r.mp_id !== mpId) return null;
      const refaz = async uid => {
        const pagos = await linhas(`SELECT pago_em, ate, dias FROM socio_pagamentos WHERE usuario_id = $1 AND situacao = 'pago'`, [uid], t);
        if (pagos.length) await t.query('UPDATE socios SET vale_ate = $2 WHERE usuario_id = $1', [uid, data(validade(pagos))]);
        else await t.query('DELETE FROM socios WHERE usuario_id = $1', [uid]);
      };
      if (p.situacao === 'pago') {
        if (r.situacao === 'pago') return 'pago';
        if (p.moeda !== 'BRL' || !(p.centavos >= r.centavos)) { if (r.situacao !== 'recusado') avisos.push(`O pagamento ${mpId} veio com valor diferente do passe (${reais(p.centavos)}, ${p.moeda}). Nada foi liberado.`); await t.query(`UPDATE socio_pagamentos SET situacao = 'recusado' WHERE id = $1`, [ref]); return null; }
        if (aberto && producao && p.teste) { diz('[socio] pagamento de teste ignorado:', mpId); return null; }
        const pago = Number.isFinite(p.quando) ? p.quando : agora();
        await t.query(`UPDATE socio_pagamentos SET situacao = 'pago', mp_id = $2, pago_em = $3 WHERE id = $1`, [ref, mpId, data(pago)]);
        if (r.usuario_id === null) { avisos.push(`O pagamento ${mpId} caiu, mas a conta foi excluída antes. Devolva no painel do Mercado Pago.`); return null; }
        await t.query('DELETE FROM socio_reservas WHERE usuario_id = $1 OR ate <= $2', [r.usuario_id, data(agora())]);
        let s = await meu({id: r.usuario_id}, t);
        const novo = !s;
        if (s && r.ate && +new Date(s.vale_ate) >= Date.parse(r.ate)) avisos.push(`O sócio nº ${s.numero} pagou duas vezes a mesma temporada. Devolva o ${mpId} no painel do Mercado Pago.`);
        if (!s) {
          const l = lugarLivre(await linhas('SELECT setor, cadeira FROM socios UNION ALL SELECT setor, cadeira FROM socio_reservas', [], t), r.setor, r.cadeira), q = r.torcedor;
          await t.query(`INSERT INTO socios (usuario_id, numero, setor, cadeira, nome, clube, corpo, tom, vale_ate, desde) VALUES ($1, (SELECT COALESCE(max(numero), 0) + 1 FROM socios), $2, $3, $4, $5, $6, $7, $8, $8)`,
            [r.usuario_id, l.setor, l.cadeira, q.nome, q.clube, q.corpo, q.tom, data(pago)]);
        }
        await refaz(r.usuario_id);
        s = await meu({id: r.usuario_id}, t);
        const [u] = await linhas('SELECT email FROM usuarios WHERE id = $1', [r.usuario_id], t);
        if (u?.email) avisos.push({para: u.email, ...emailSocio(mostra(s), r, novo, pagina, vendedor)});
        return 'pago';
      }
      if (p.situacao === 'devolvido' && r.situacao === 'pago') {
        await t.query(`UPDATE socio_pagamentos SET situacao = 'devolvido' WHERE id = $1`, [ref]);
        if (r.usuario_id !== null) await refaz(r.usuario_id);
        return 'devolvido';
      }
      if (p.situacao === 'analise' && r.situacao === 'aberto') {
        await t.query(`UPDATE socio_pagamentos SET situacao = 'analise' WHERE id = $1`, [ref]);
        await t.query('UPDATE socio_reservas SET ate = $2 WHERE usuario_id = $1', [r.usuario_id, data(agora() + ANALISE)]);
        return 'analise';
      }
      if (['recusado', 'vencido'].includes(p.situacao) && ['aberto', 'analise'].includes(r.situacao)) { await t.query('UPDATE socio_pagamentos SET situacao = $2 WHERE id = $1', [ref, p.situacao]); return p.situacao; }
      return r.situacao === 'aberto' ? 'aguardando' : r.situacao;
    });
    esquecer();
    for (const a of avisos) {
      if (typeof a === 'string') diz('[socio] ' + a);
      const m = typeof a === 'string' ? dono && {para: dono, assunto: 'Um pagamento do Radar precisa de você', html: `<p>${a}</p>`, texto: a} : a;
      if (m && enviarEmail) await enviarEmail(m).catch(e => diz('[socio] e-mail não saiu:', e.message));
    }
    return out;
  }

  /** Vê no Mercado Pago as compras recentes desta conta. Cobre o aviso que atrasou ou se perdeu. Responde pela mais nova. */
  async function conferir(u) {
    const L = await linhas(`SELECT * FROM socio_pagamentos WHERE usuario_id = $1 AND situacao <> 'devolvido' AND criado_em > $2 ORDER BY criado_em DESC LIMIT 3`, [u.id, data(agora() - 4 * DIA)]);
    let pagamento = '', pix;
    for (const r of L) {
      let s = r.situacao;
      if (['aberto', 'analise'].includes(s)) {
        const p = r.mp_id && await mp.ler(r.mp_id);
        s = p && p.situacao !== 'aguardando' && await processar(p) || 'aguardando';
        if (s === 'pago') return {pagamento: s};
        // quem fechou a página no meio do Pix encontra o mesmo código quando volta
        if (r === L[0] && s === 'aguardando' && p?.pix) pix = mostraPix(p.pix, r.centavos, r.criado_em);
      }
      pagamento ||= s;
    }
    return {pagamento, ...(pix ? {pix} : {})};
  }
  const situacao = async (u, extra = {}) => ({socio: mostra(await meu(u)) || null, pode: podeComprar(u), dono: ehDono(u), ...(podeTestar(u) ? {teste: TESTE} : {}),
    aberta: !!(await linhas(`SELECT 1 FROM socio_pagamentos WHERE usuario_id = $1 AND (situacao = 'analise' OR situacao = 'aberto' AND criado_em > $2)
      AND criado_em > COALESCE((SELECT max(criado_em) FROM socio_pagamentos WHERE usuario_id = $1 AND situacao = 'pago'), '2000-01-01') LIMIT 1`, [u.id, data(agora() - SEGURA)])).length, ...extra});

  const acoes = {
    comprar,
    async conferir(u) {
      if (!mp) return situacao(u);
      limite('socc:' + u.id, 250, 10 * MIN);   // com o Pix na tela, a página pergunta a cada 4 segundos
      let r = {pagamento: ''};
      try { r = await conferir(u); } catch (e) { diz('[socio] não consegui conferir:', e.message); }
      return situacao(u, r);
    },
    async torcedor(u, c) {
      const q = lerTorcedor(c);
      limite('soct:' + u.id, 40, HORA);
      const [s] = await linhas('UPDATE socios SET nome = $2, clube = $3, corpo = $4, tom = $5 WHERE usuario_id = $1 RETURNING *', [u.id, q.nome, q.clube, q.corpo, q.tom]);
      if (!s) throw new Erro(404, 'Você ainda não tem uma cadeira.');
      esquecer();
      return {socio: mostra(s)};
    },
    // Nome ofensivo que passou pelo filtro: o dono troca.
    async dono(u, {num, nome}) {
      if (!ehDono(u)) throw new Erro(403, 'Só para quem cuida do Radar.');
      const n = nomeCamisa(nome);
      if (!Number.isInteger(num) || !n) throw new Erro(400, 'Confira o número e o nome.');
      const [s] = await linhas('UPDATE socios SET nome = $2 WHERE numero = $1 RETURNING *', [num, n]);
      if (!s) throw new Erro(404, 'Não existe sócio com esse número.');
      esquecer();
      return {ok: true};
    }
  };

  const rotas = {
    'GET /arquibancada': async ({url}) => {
      const {S, R} = await tudo(), setores = abertos([...S, ...R]), q = Number(url.searchParams.get('setor')), setor = Number.isInteger(q) && q >= 0 && q < setores ? q : 0;
      const torcidas = {};
      for (const s of S) if (vivo(s)) torcidas[s.clube] = (torcidas[s.clube] || 0) + 1;
      return {setor, setores, torcidas, socios: Object.values(torcidas).reduce((a, b) => a + b, 0), proximo: (S.at(-1)?.numero || 0) + 1, aberto: !!(mp && aberto), vendedor: vendedor || '', planos: planos(diaBR(agora())),
        // cadeira guardada (passe vencido) ou separada para quem está pagando: só o lugar, sem nome
        lugares: [...S.filter(s => s.setor === setor).map(s => vivo(s) ? {i: s.cadeira, num: s.numero, nome: s.nome, clube: s.clube, corpo: s.corpo, tom: s.tom} : {i: s.cadeira}), ...R.filter(r => r.setor === setor).map(r => ({i: r.cadeira}))]};
    },
    'GET /socio': async ({req}) => situacao((await autenticar(req)).u),
    'POST /socio': async ({req, corpo, partes}) => {
      const {u} = await autenticar(req), f = Object.hasOwn(acoes, partes[1] || '') ? acoes[partes[1]] : null;
      if (!f) throw new Erro(404, 'Endereço não encontrado.');
      return f(u, corpo);
    },
    // Aviso do Mercado Pago. Se der erro aqui, ele manda de novo mais tarde.
    'POST /mercadopago': async ({req, corpo, url}) => {
      if (!mp) throw new Erro(404, 'Endereço não encontrado.');
      const id = url.searchParams.get('data.id') || '';
      if (!mp.avisoOk(req, id)) throw new Erro(401, 'Aviso sem assinatura válida.');
      if ((url.searchParams.get('type') || corpo.type) === 'order' && numeroOk(id)) await processar(await mp.ler(id));
      return {ok: true};
    }
  };
  return {rotas, esquecer, processar};
}

const reais = c => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const lugarTexto = s => `Setor ${String.fromCharCode(65 + s.setor % 26)}, fila ${String.fromCharCode(65 + Math.floor(s.cadeira / COLUNAS))}, cadeira ${s.cadeira % COLUNAS + 1}`;
export function emailSocio(s, r, novo, link, vendedor) {
  const ate = new Date(s.ate).toLocaleDateString('pt-BR', {timeZone: 'America/Sao_Paulo'});
  const l = [`Pagamento confirmado: ${r.plano}, ${reais(r.centavos)}.`, `Sócio nº ${s.num}. ${lugarTexto(s)}.`, `O seu passe vale até ${ate} e não é renovado sozinho.`,
    'Se mudar de ideia, você tem 7 dias para pedir o dinheiro de volta: é só responder este e-mail.', ...(vendedor ? [`Vendido por ${vendedor}.`] : [])];
  const e = x => String(x).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const titulo = novo ? 'Você está na Arquibancada do Radar' : 'O seu passe foi renovado';
  return {assunto: titulo, texto: [titulo, ...l, link].join('\n\n'), html: `<!doctype html><html><body style="margin:0;background:#0d0d0f;font-family:Arial,Helvetica,sans-serif;color:#f2f2f2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#17171a;border-radius:16px;padding:28px">
<tr><td style="font-size:22px;font-weight:bold;padding:0 0 8px">${titulo}</td></tr>${l.map(x => `<tr><td style="font-size:15px;line-height:1.5;color:#c9c9cf;padding-bottom:12px">${e(x)}</td></tr>`).join('')}
<tr><td style="padding-top:10px"><a href="${e(link)}" style="display:inline-block;background:#d4143a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Ver o meu lugar</a></td></tr></table></td></tr></table></body></html>`};
}
