// Álbum de figurinhas: pacotes, colagem, votação e a aprovação do dono.
// Quem sorteia e guarda é o servidor. O navegador só pede "abrir", "colar", "trocar" e "votar",
// então não dá para inventar pacote nem lendária.
//
// Caminho de uma rodada: a nuvem do GitHub monta o rascunho (prototipo-figurinhas/auto) → este servidor busca,
// guarda e avisa o dono por e-mail → ele aprova carta por carta → só as aprovadas entram nos pacotes.

import {createHash, randomBytes, randomInt} from 'node:crypto';

export const VERSOES = ['c', 'p', 'o', 'l'];                 // comum, prata, ouro, lendária
export const CHANCES = {c: 780, p: 170, o: 42, l: 8};        // em mil
// A troca precisa custar bem mais do que vem num pacote. Quando cinco repetidas viravam um pacote de cinco,
// dava para girar as mesmas figurinhas até quase não sobrar repetida, e o álbum enchia no primeiro dia.
export const REGRAS = {semana: 60, garante: 20, favor: 40, inicio: 2, diasVoto: 3, porPacote: 5, troca: 20, pagina: 3, semanaCheia: 3, rodada: 2, fica: 7, anuncios: 5, querAte: 5};
// Como nos jogos de card: cada figurinha tem um nível, e o sorteio escolhe primeiro o nível, pela porcentagem, e depois
// uma figurinha dentro dele. `parte` é quanto da página é daquele nível; `chance` é em mil. Normal, difícil, muito difícil.
export const NIVEIS = [{parte: .6, chance: 840}, {parte: .3, chance: 140}, {parte: .1, chance: 20}];
export const CLUBES = ['cap', 'cam', 'bah', 'rbb', 'cor', 'cfc', 'cru', 'fla', 'flu', 'for', 'gre', 'juv', 'mir', 'nov', 'pal', 'san', 'sao', 'vas', 'vno', 'vit'];
const DIA = 864e5, QUADROS = ['maxresdefault', 'maxres1', 'maxres2', 'maxres3'];
const zero = () => ({c: 0, p: 0, o: 0, l: 0});
const melhor = v => VERSOES.findLast(k => v[k] > 0) || '';
const porPeso = l => [...l].sort((a, b) => b.peso - a.peso || a.n - b.n);   // do lance mais falado para o menos falado
const doClube = id => id.startsWith('c-');

// ---------- Álbum (regras puras: recebem e mudam o objeto guardado no banco) ----------

export const novoAlbum = (hoje, vitorias = 0, rodada = 0) => ({rod: rodada, sd: randomInt(2 ** 31), pk: REGRAS.inicio, sem: 0, abertos: 0, f: {}, dia: hoje, marcados: 1, feitas: {}, votou: {}, pag: {}, djv: vitorias});

/** Primeira visita do dia: um pacote. A cada sete dias, mais três. Devolve quantos entraram. */
export function entrar(a, hoje) {
  if (a.dia >= hoje) return 0;
  a.dia = hoje; a.marcados++;
  const n = 1 + (a.marcados % 7 === 0 ? REGRAS.semanaCheia : 0);
  a.pk += n;
  return n;
}

/** Entrou rodada nova: cada álbum ganha pacotes para ela. */
export function rodadaNova(a, r) {
  a.rod ??= r;
  if (a.rod >= r) return 0;
  a.rod = r; a.pk += REGRAS.rodada;
  return REGRAS.rodada;
}

/**
 * Nível de cada figurinha: {id: 0, 1 ou 2}. Nas rodadas vale para todo mundo: `paginas` traz os lances do mais falado para
 * o menos falado, e os mais falados são os mais raros. Nos clubes sai do número do álbum, para nenhum ser raro para todos.
 */
export function niveis(a, paginas = {}) {
  const ordem = id => createHash('sha256').update(a.sd + ':' + id).digest('hex'), out = {};
  for (const [p, l] of Object.entries(paginas)) {
    const L = p === 'c' ? l.map(id => [ordem(id), id]).sort((x, y) => x[0] < y[0] ? -1 : 1).map(x => x[1]) : l;
    const n2 = Math.round(L.length * NIVEIS[2].parte), n1 = Math.round(L.length * NIVEIS[1].parte);
    L.forEach((id, i) => { out[id] = i < n2 ? 2 : i < n2 + n1 ? 1 : 0; });
  }
  return out;
}

// De onde sai cada figurinha do pacote: os lances das rodadas abertas, ou os clubes. Uma rodada fica aberta até a próxima
// entrar e por `fica` dias no mínimo: com jogo no meio da semana, duas ficam abertas juntas e dividem o espaço por igual.
const clubesTodos = CLUBES.map(c => 'c-' + c);
const chanceSemana = i => i === REGRAS.porPacote - 1 ? 1 : REGRAS.semana / 100;

/** Sorteia as figurinhas de um pacote, todas diferentes. `cat` = {abertas: [{ids, vencedora}], paginas}. */
export function sortear(a, cat) {
  const ultima = REGRAS.porPacote - 1, L = [], nv = niveis(a, cat.paginas);
  const um = l => {
    const por = NIVEIS.map((_, n) => l.filter(id => (nv[id] || 0) === n)), vale = n => por[n].length ? NIVEIS[n].chance : 0;
    let x = randomInt(vale(0) + vale(1) + vale(2));
    const g = por.find((_, n) => (x -= vale(n)) < 0);
    return g[randomInt(g.length)];
  };
  for (let i = 0; i <= ultima; i++) {
    let x = randomInt(1000), k = 'c';
    for (const z of VERSOES) if ((x -= CHANCES[z]) < 0) { k = z; break; }
    L.push({id: '', k, lance: randomInt(100) < chanceSemana(i) * 100});
  }
  if (a.sem >= REGRAS.garante - 1 && !L.some(q => q.k === 'l')) L[ultima].k = 'l';
  // As lendárias escolhem primeiro: a vencedora da votação não pode já ter saído como comum no mesmo pacote.
  for (const q of [...L].sort((x, y) => (y.k === 'l') - (x.k === 'l'))) {
    const livre = l => l.filter(id => !L.some(z => z.id === id)), abertas = q.lance ? cat.abertas.filter(r => livre(r.ids).length) : [];
    const r = abertas.length ? abertas[randomInt(abertas.length)] : null, l = livre(r ? r.ids : clubesTodos);
    q.id = r && q.k === 'l' && l.includes(r.vencedora) && randomInt(100) < REGRAS.favor ? r.vencedora : um(l);
  }
  return L.map(({id, k}) => ({id, k}));
}

/**
 * Chance de cada figurinha vir num pacote, em qualquer versão: {id: de 0 a 1}. É a conta exata do sorteio acima, já
 * contando que todas são diferentes. Só fica de fora o empurrão da vencedora da votação, que vale nas lendárias.
 */
export function chances(a, cat) {
  const nv = niveis(a, cat.paginas), M = [...cat.abertas.map(r => r.ids), clubesTodos], C = M.length - 1, qtd = M.map(l => NIVEIS.map((_, n) => l.filter(id => (nv[id] || 0) === n).length));
  const vem = qtd.map(l => l.map(() => 0));                  // quantas de cada nível saem por pacote, em média
  (function passo(i, p, tem) {
    if (i === REGRAS.porPacote) return;
    const vivas = tem.filter((l, m) => m < C && l.some(Boolean)).length, s = vivas ? chanceSemana(i) : 0;
    tem.forEach((l, m) => {
      const pm = m === C ? 1 - s : l.some(Boolean) ? s / vivas : 0, total = NIVEIS.reduce((t, z, n) => t + (tem[m][n] ? z.chance : 0), 0);
      if (pm && total) NIVEIS.forEach((z, n) => {
        if (!tem[m][n]) return;
        const q = p * pm * z.chance / total;
        vem[m][n] += q;
        passo(i + 1, q, tem.map((l, j) => l.map((v, k) => v - (j === m && k === n))));
      });
    });
  })(0, 1, qtd);
  return Object.fromEntries(M.flatMap((l, m) => l.map(id => [id, vem[m][nv[id] || 0] / qtd[m][nv[id] || 0]])));
}

/** Põe uma figurinha no álbum, ainda sem colar. */
const guardar = (a, id, k) => ++(a.f[id] ||= {v: zero(), s: '', g: (randomInt(51) - 25) / 10}).v[k];

export function abrir(a, cat) {
  if (a.pk < 1) return null;
  const L = sortear(a, cat);
  a.pk--; a.abertos++;
  a.sem = L.some(q => q.k === 'l') ? 0 : a.sem + 1;
  for (const q of L) {
    const f = a.f[q.id];
    q.nova = !f;
    q.versao = !!f && !f.v[q.k];
    q.subiu = !!f && VERSOES.indexOf(q.k) > VERSOES.indexOf(melhor(f.v));
    q.n = guardar(a, q.id, q.k);
  }
  // as mais raras ficam para o fim; empatadas, os lances depois dos clubes
  const peso = q => VERSOES.indexOf(q.k) * 2 + (doClube(q.id) ? 0 : 1);
  return L.sort((x, y) => peso(x) - peso(y));
}

/** Cola (ou melhora) as figurinhas pedidas. Devolve as páginas que ficaram completas agora. */
export function colar(a, ids, paginas) {
  for (const id of ids) if (Object.hasOwn(a.f, id)) a.f[id].s = melhor(a.f[id].v);
  const cheias = [];
  for (const [p, l] of Object.entries(paginas)) {
    if (!a.pag[p] && l.length && l.every(id => a.f[id]?.s)) { a.pag[p] = 1; a.pk += REGRAS.pagina; cheias.push(p); }
  }
  return cheias;
}

/** Vinte repetidas viram um pacote, das mais comuns para as mais raras e, na mesma versão, das que mais saem para as que
 *  não saem mais, que valem no mercado. Nunca gasta a única de uma versão. `vem` = resultado de chances(). */
export function trocar(a, vem = {}) {
  const L = Object.entries(a.f).sort((x, y) => (vem[y[0]] || 0) - (vem[x[0]] || 0)).map(x => x[1]);
  const reps = VERSOES.flatMap(k => L.flatMap(f => Array(Math.max(0, f.v[k] - 1)).fill([f, k])));
  if (reps.length < REGRAS.troca) return false;
  for (const [f, k] of reps.slice(0, REGRAS.troca)) f.v[k]--;
  a.pk++;
  return true;
}

// ---------- Mercado: troca entre torcedores, uma por uma e sempre na mesma versão ----------
// Quem anuncia entrega uma repetida e diz o que aceita. Quem tem uma repetida que serve fecha na hora, sem conversa.

/** O que o dono do anúncio ainda aceita: só o que não tem naquela versão. */
export const aceita = (a, {versao, quer}, id) => !a.f[id]?.v[versao] && (!quer.length || quer.includes(id));

/** Tira uma repetida do álbum. Falso se não tiver: a única de uma versão nunca sai. */
export function tirarRepetida(a, id, k) {
  if (!VERSOES.includes(k) || !Object.hasOwn(a.f, id) || !(a.f[id].v[k] > 1)) return false;
  a.f[id].v[k]--;
  return true;
}

/** Fecha a troca nos dois álbuns: `de` anunciou, `para` aceitou e entrega `id`. Falso se alguma parte não vale mais. */
export function fechar(de, para, anuncio, id) {
  if (!aceita(de, anuncio, id) || !tirarRepetida(para, id, anuncio.versao)) return false;
  guardar(de, id, anuncio.versao); guardar(para, anuncio.carta, anuncio.versao);
  de.rec = [...(de.rec || []), {deu: anuncio.carta, veio: id, k: anuncio.versao}].slice(-20);
  return true;
}

// ---------- Rascunho que chega da nuvem ----------

// Os textos vêm de fora (nomes da ESPN, títulos de canais) e viram HTML no site: sem os sinais que abrem código.
const limpo = (s, max = 400) => String(s ?? '').replace(/[<>"&`\\]/g, '').slice(0, max);
const num = (v, a, b) => { const n = Number(v); if (!Number.isFinite(n) || n < a || n > b) throw new Error('número fora do esperado: ' + v); return n; };
const time = t => { if (!/^[a-z]{3}$/.test(t)) throw new Error('clube estranho: ' + t); return t; };

/** Confere o rascunho e devolve só os campos conhecidos. Erro = rascunho recusado inteiro. */
export function lerRascunho(d) {
  const r = num(d?.r, 1, 38);
  if (!Number.isInteger(r) || !Array.isArray(d.M) || !d.M.length || d.M.length > 10) throw new Error('rascunho sem rodada ou sem jogos');
  const cartas = d.M.map((m, i) => {
    if (m.id !== `${r}-${i + 1}`) throw new Error('figurinha com número errado: ' + m.id);
    if (!/^20\d\d-\d\d-\d\d$/.test(m.dia)) throw new Error('data errada em ' + m.id);
    const lance = {id: m.id, r, n: i + 1, h: time(m.h), a: time(m.a), c: time(m.c), gh: num(m.gh, 0, 30), ga: num(m.ga, 0, 30), dia: m.dia, peso: num(m.peso, 0, 1000),
      k: limpo(m.k, 20), tt: limpo(m.tt, 60), tx: limpo(m.tx), sub: limpo(m.sub, 120), quem: limpo(m.quem, 60),
      gols: (m.gols || []).slice(0, 30).map(g => [limpo(g[0], 8), limpo(g[1], 60), time(g[2]), limpo(g[3], 12)]),
      m: m.b?.length === 1 ? limpo(m.b[0].m, 8) + "'" : m.k === 'rede' && m.b?.length ? limpo(m.b.at(-1).m, 8) + "'" : ''};
    const op = (d.op?.[m.id] || []).slice(0, 4).map((o, j) => {
      const mascara = d.mascaras?.[`${m.id}~${j}`];
      if (!/^[\w-]{11}$/.test(o.v) || !QUADROS.includes(o.q)) throw new Error('imagem estranha em ' + m.id);
      if (typeof mascara !== 'string' || mascara.length > 400_000 || !/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(mascara)) throw new Error('recorte estranho em ' + m.id);
      if (!Array.isArray(o.fd) || o.fd.length !== 3) throw new Error('imagem sem fundo em ' + m.id);
      return {foto: {v: o.v, q: o.q, cr: limpo(o.cr, 60), x: num(o.x, -2, 3), y: num(o.y, -2, 3), z: num(o.z, .01, 10), fd: o.fd.map(n => num(n, -2, 10)),
        ...(o.verde ? {verde: 1} : {}), ...(o.luz ? {luz: num(o.luz, .2, 4)} : {})}, mascara};
    });
    return {lance, op};
  });
  return {r, cartas};
}

// ---------- Rotas ----------

/**
 * @param {object} o
 * @param {{query: Function}} o.db
 * @param {(req: object) => Promise<{u: object}>} o.autenticar
 * @param {typeof Error} o.Erro
 * @param {object} o.lim                    limites contra robôs do app.mjs
 * @param {(agora?: number) => string} o.diaBR
 * @param {string} o.donoEmail              conta que aprova as figurinhas (e-mail confirmado)
 * @param {string} o.pagina                 endereço da tela de aprovação, para o e-mail
 * @param {Function} [o.enviarEmail]
 * @param {(caminho: string) => Promise<object>} [o.buscarRascunho]  lê um arquivo da pasta de rascunhos
 */
export function criarFigurinhas({db, autenticar, Erro, lim, diaBR, donoEmail, pagina, enviarEmail, buscarRascunho, agora = Date.now, diz = console.log}) {
  const linhas = async (sql, p) => (await db.query(sql, p)).rows;
  const dono = donoEmail ? donoEmail.trim().toLowerCase() : '';
  const ehDono = u => !!dono && u.email_verificado === true && u.email === dono;

  // ----- Catálogo: o que já foi aprovado. Muda pouco, então fica 30 segundos na memória. -----
  let guardado = null, feira = null;
  const esquecer = () => { guardado = null; feira = null; };
  async function lerCatalogo() {
    const [rs, cs, vs] = [await linhas('SELECT r, publicado_em, versao FROM fig_rodadas WHERE publicado_em IS NOT NULL ORDER BY r'),
      await linhas('SELECT r, dados FROM fig_cartas ORDER BY r, n'), await linhas('SELECT r, carta, count(*) AS n FROM fig_votos GROUP BY r, carta')];
    const ultima = rs.at(-1)?.r;
    return rs.map(q => {
      const cartas = cs.filter(c => c.r === q.r).map(c => c.dados), entrou = new Date(q.publicado_em).getTime(), fim = entrou + REGRAS.diasVoto * DIA, fica = entrou + REGRAS.fica * DIA;
      const final = porPeso(cartas).slice(0, 4).map(c => c.id);
      const votos = Object.fromEntries(vs.filter(v => v.r === q.r && final.includes(v.carta)).map(v => [v.carta, Number(v.n)]));
      const maior = [...final].sort((a, b) => (votos[b] || 0) - (votos[a] || 0))[0];
      return {r: q.r, versao: q.versao, atual: q.r === ultima, fim, fica, cartas, final, votos, maior: votos[maior] ? maior : null};
    });
  }
  async function catalogo(fresco) {
    if (fresco || !guardado || agora() - guardado.em > 30_000) {
      const novo = guardado = {em: agora(), dados: lerCatalogo()};
      novo.dados.catch(() => { if (guardado === novo) guardado = null; });
    }
    // aberta ou não depende da hora, então é decidido a cada pedido
    return (await guardado.dados).map(({fim, fica, maior, ...q}) => {
      const votando = q.atual && agora() < fim;
      return {...q, votando, aberta: q.atual || agora() < fica, fica: new Date(fica).toISOString(), encerra: new Date(fim).toISOString(), vencedora: votando ? null : maior};
    });
  }
  const paginas = cat => ({...Object.fromEntries(cat.map(q => [q.r, porPeso(q.cartas).map(c => c.id)])), c: CLUBES.map(c => 'c-' + c)});
  const paraSorteio = cat => ({abertas: cat.filter(q => q.aberta).map(q => ({ids: q.cartas.map(c => c.id), vencedora: q.vencedora})), paginas: paginas(cat)});

  // ----- Álbum guardado. Dois pedidos juntos: só um grava, e o outro refaz a conta em cima do resultado. -----
  async function mudar(u, fazer) {
    const hoje = diaBR(agora()), daVez = (await catalogo()).find(q => q.atual)?.r || 0;
    for (let i = 0; i < 6; i++) {
      let [l] = await linhas('SELECT a.dados, a.versao, u.dj_vitorias, u.cs_ultimo FROM usuarios u LEFT JOIN fig_album a ON a.usuario_id = u.id WHERE u.id = $1', [u.id]);
      if (!l) throw new Erro(401, 'Entre na sua conta.');
      if (!l.dados) {
        await db.query('INSERT INTO fig_album (usuario_id, dados) VALUES ($1, $2) ON CONFLICT DO NOTHING', [u.id, JSON.stringify(novoAlbum(hoje, l.dj_vitorias, daVez))]);
        continue;
      }
      const a = l.dados, antes = JSON.stringify(a); a.sd ??= randomInt(2 ** 31);   // álbum de antes dos níveis
      const ganhou = entrar(a, hoje), daRodada = rodadaNova(a, daVez), out = await fazer(a, {hoje, vitorias: l.dj_vitorias, craque: l.cs_ultimo});
      if (JSON.stringify(a) === antes) return {a, ganhou, daRodada, out};
      const ok = await linhas('UPDATE fig_album SET dados = $2, versao = versao + 1, mudou_em = now() WHERE usuario_id = $1 AND versao = $3 RETURNING versao', [u.id, JSON.stringify(a), l.versao]);
      if (ok.length) return {a, ganhou, daRodada, out};
    }
    throw new Erro(503, 'O álbum está ocupado. Tente de novo.');
  }
  async function quem(req) {
    const {u} = await autenticar(req);
    if (lim.estourou('fig:' + u.id, 400)) throw new Erro(429, 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.');
    lim.contar('fig:' + u.id, 5 * 60_000);
    return u;
  }
  const mostra = async (u, {a, ganhou, daRodada}, extra = {}) => {
    const hoje = diaBR(agora()), votos = await linhas('SELECT r, carta FROM fig_votos WHERE usuario_id = $1', [u.id]);
    const [l] = await linhas('SELECT dj_vitorias, cs_ultimo FROM usuarios WHERE id = $1', [u.id]), cat = paraSorteio(await catalogo());
    return {album: {pk: a.pk, f: a.f, marcados: a.marcados, abertos: a.abertos, pag: a.pag, niveis: niveis(a, cat.paginas), chances: Object.fromEntries(Object.entries(chances(a, cat)).map(([id, p]) => [id, Number(p.toFixed(4))])),
      missoes: {chute: a.feitas.chute === hoje ? 'feita' : l?.cs_ultimo === hoje ? 'pronta' : '', diretor: a.feitas.diretor === hoje ? 'feita' : l?.dj_vitorias > a.djv ? 'pronta' : ''}},
      votos: Object.fromEntries(votos.map(v => [v.r, v.carta])), ganhou, daRodada, dono: ehDono(u), ...extra};
  };

  // ----- Mercado -----
  // Trava os álbuns pedidos, sempre na mesma ordem, muda e grava. Quem estiver abrindo pacote ao mesmo tempo refaz a conta.
  const comAlbuns = async (ids, fazer) => { try { return await transacao(async t => {
    const A = {};
    for (const id of [...ids].sort((x, y) => x - y)) A[id] = (await t.query('SELECT dados FROM fig_album WHERE usuario_id = $1 FOR UPDATE', [id])).rows[0]?.dados;
    const out = await fazer(t, A);
    for (const id of ids) await t.query('UPDATE fig_album SET dados = $2, versao = versao + 1, mudou_em = now() WHERE usuario_id = $1', [id, JSON.stringify(A[id])]);
    return out;
  }); } finally { feira = null; } };
  const confirmado = u => { if (u.email_verificado !== true) throw new Erro(403, 'Confirme o seu e-mail na página da conta para trocar com outros torcedores.', {confirmar: true}); };
  // Os anúncios mudam pouco: ficam 10 segundos na memória. Na hora de fechar, tudo é conferido de novo no banco.
  async function anuncios() {
    if (!feira || agora() - feira.em > 10_000 || agora() < feira.em) {
      const nova = feira = {em: agora(), dados: (async () => {
        const L = await linhas('SELECT n.id, n.usuario_id, n.carta, n.versao, n.quer, u.nome FROM fig_anuncios n JOIN usuarios u ON u.id = n.usuario_id ORDER BY n.criado_em DESC, n.id LIMIT 1500');
        const A = await linhas('SELECT usuario_id, dados FROM fig_album WHERE usuario_id = ANY($1)', [[...new Set(L.map(n => n.usuario_id))]]);
        return {L, A: new Map(A.map(a => [a.usuario_id, a.dados]))};
      })()};
      nova.dados.catch(() => { if (feira === nova) feira = null; });
    }
    return feira.dados;
  }
  /** Os anúncios que este torcedor vê: primeiro os que ele não tem e pode fechar agora. `so` = só desta figurinha. */
  async function mercado(u, a, so) {
    const {L, A} = await anuncios(), ids = Object.values(paginas(await catalogo())).flat(), vale = new Set(ids);
    const meus = L.filter(n => n.usuario_id === u.id && vale.has(n.carta)).map(({id, carta, versao, quer}) => ({id, carta, versao, quer}));
    const outros = L.filter(n => n.usuario_id !== u.id && vale.has(n.carta) && (!so || n.carta === so)).map(n => {
      const de = A.get(n.usuario_id), quer = ids.filter(id => aceita(de, n, id)), dar = quer.filter(id => a.f[id]?.v[n.versao] > 1);
      return {id: n.id, nome: n.nome, carta: n.carta, versao: n.versao, qualquer: !n.quer.length, quer: quer.slice(0, REGRAS.querAte), dar, falta: !a.f[n.carta], versaoNova: !a.f[n.carta]?.v[n.versao], n: quer.length};
    }).filter(n => n.n);
    const peso = n => (n.falta ? 4 : n.versaoNova ? 2 : 0) + (n.dar.length ? 1 : 0);
    return {meus, total: outros.length, outros: outros.sort((x, y) => peso(y) - peso(x)).slice(0, 60)};
  }

  const acoes = {
    async anunciar(u, {carta, versao, quer = []}) {
      confirmado(u);
      const vale = new Set(Object.values(paginas(await catalogo())).flat());
      if (typeof carta !== 'string' || !vale.has(carta) || !VERSOES.includes(versao)) throw new Erro(400, 'Figurinha inválida.');
      if (!Array.isArray(quer) || quer.length > REGRAS.querAte || !quer.every(id => typeof id === 'string' && vale.has(id) && id !== carta)) throw new Erro(400, `Escolha até ${REGRAS.querAte} figurinhas para receber.`);
      const m = await mudar(u, () => {});
      m.a = await comAlbuns([u.id], async (t, A) => {
        if (Number((await t.query('SELECT count(*) AS n FROM fig_anuncios WHERE usuario_id = $1', [u.id])).rows[0].n) >= REGRAS.anuncios) throw new Erro(409, `Você já tem ${REGRAS.anuncios} anúncios abertos. Tire um para anunciar outro.`);
        if (!tirarRepetida(A[u.id], carta, versao)) throw new Erro(409, 'Você só pode anunciar uma figurinha repetida.');
        await t.query('INSERT INTO fig_anuncios (id, usuario_id, carta, versao, quer) VALUES ($1, $2, $3, $4, $5)', [randomBytes(9).toString('base64url'), u.id, carta, versao, JSON.stringify([...new Set(quer)])]);
        return A[u.id];
      });
      return mostra(u, m);
    },
    async desistir(u, {id}) {
      const m = await mudar(u, () => {});
      m.a = await comAlbuns([u.id], async (t, A) => {
        const [n] = (await t.query('DELETE FROM fig_anuncios WHERE id = $1 AND usuario_id = $2 RETURNING carta, versao', [String(id), u.id])).rows;
        if (!n) throw new Erro(409, 'Esse anúncio não está mais aberto. Talvez alguém tenha acabado de trocar.');
        guardar(A[u.id], n.carta, n.versao);
        return A[u.id];
      });
      return mostra(u, m);
    },
    async aceitar(u, {id, carta}) {
      confirmado(u);
      const tarde = () => new Erro(409, 'Essa troca não está mais disponível. Veja as outras do mercado.');
      if (typeof carta !== 'string' || !Object.values(paginas(await catalogo())).flat().includes(carta)) throw new Erro(400, 'Figurinha inválida.');
      const [o] = await linhas('SELECT usuario_id FROM fig_anuncios WHERE id = $1', [String(id)]);
      if (!o) throw tarde();
      if (o.usuario_id === u.id) throw new Erro(400, 'Esse anúncio é seu.');
      const m = await mudar(u, () => {});
      let veio;
      m.a = await comAlbuns([u.id, o.usuario_id], async (t, A) => {
        const [n] = (await t.query('DELETE FROM fig_anuncios WHERE id = $1 RETURNING carta, versao, quer', [String(id)])).rows;
        if (!n || !A[o.usuario_id]) throw tarde();
        if (!(A[u.id].f[carta]?.v[n.versao] > 1)) throw new Erro(409, 'Você precisa de uma repetida dessa figurinha, na mesma versão.');
        veio = {id: n.carta, k: n.versao, nova: !A[u.id].f[n.carta]};
        if (!fechar(A[o.usuario_id], A[u.id], n, carta)) throw tarde();
        return A[u.id];
      });
      return mostra(u, m, {veio});
    },
    async abrir(u) {
      const cat = paraSorteio(await catalogo());
      const m = await mudar(u, a => abrir(a, cat));
      if (!m.out) throw new Erro(409, 'Você não tem pacotes agora. Volte amanhã para ganhar outro.');
      return mostra(u, m, {cartas: m.out});
    },
    async colar(u, corpo) {
      if (!Array.isArray(corpo.ids) || corpo.ids.length > 400 || !corpo.ids.every(i => typeof i === 'string')) throw new Erro(400, 'Figurinha inválida.');
      const p = paginas(await catalogo()), m = await mudar(u, a => colar(a, corpo.ids, p));
      return mostra(u, m, {paginas: m.out});
    },
    async trocar(u) {
      const cat = paraSorteio(await catalogo()), m = await mudar(u, a => trocar(a, chances(a, cat)));
      if (!m.out) throw new Erro(409, `Você precisa de ${REGRAS.troca} repetidas para trocar por um pacote.`);
      return mostra(u, m);
    },
    // Só vale o que o servidor viu acontecer: o craque do dia acertado e uma janela do Diretor vencida com a conta aberta.
    async missao(u, corpo) {
      const q = corpo.qual;
      if (q !== 'chute' && q !== 'diretor') throw new Erro(400, 'Tarefa inválida.');
      const m = await mudar(u, (a, {hoje, vitorias, craque}) => {
        if (a.feitas[q] === hoje) return 'feita';
        if (q === 'chute' ? craque !== hoje : !(vitorias > a.djv)) return 'falta';
        a.feitas[q] = hoje; a.pk++;
        if (q === 'diretor') a.djv = vitorias;
        return 'ok';
      });
      if (m.out === 'falta') throw new Erro(409, q === 'chute' ? 'Acerte o craque de hoje no Chute o Craque com a conta aberta.' : 'Vença uma janela no Diretor de Futebol com a conta aberta.');
      return mostra(u, m);
    },
    async votar(u, corpo) {
      const at = (await catalogo()).find(q => q.atual);
      if (!at || !at.final.includes(corpo.carta)) throw new Erro(400, 'Esse lance não está na votação.');
      const [ja] = await linhas('SELECT carta FROM fig_votos WHERE usuario_id = $1 AND r = $2', [u.id, at.r]);
      if (!ja) {
        if (!at.votando) throw new Erro(409, 'A votação desta rodada já terminou.');
        await db.query('INSERT INTO fig_votos (usuario_id, r, carta) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [u.id, at.r, corpo.carta]);
        esquecer();
      }
      return mostra(u, await mudar(u, a => { if (!a.votou[at.r]) { a.votou[at.r] = 1; a.pk++; } }));
    }
  };

  // ----- Aprovação -----
  async function soDono(req) {
    const {u} = await autenticar(req);
    if (!ehDono(u)) throw new Erro(403, 'Esta página é só para quem cuida do Radar.');
    return u;
  }
  const lista = async () => (await linhas(`SELECT r, recebido_em, publicado_em, jsonb_array_length(rascunho->'cartas') AS n, decisoes,
      (SELECT count(*) FROM fig_cartas c WHERE c.r = q.r) AS no_album FROM fig_rodadas q ORDER BY r DESC`))
    .map(q => ({r: q.r, total: Number(q.n ?? 0), decididas: Object.values(q.decisoes).filter(d => d.d).length, noAlbum: Number(q.no_album), publicada: !!q.publicado_em}));

  function lerDecisoes(d, cartas) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Erro(400, 'Decisão inválida.');
    const out = {};
    for (const {lance, op} of cartas) {
      const q = Object.hasOwn(d, lance.id) ? d[lance.id] : null;
      if (!q || typeof q !== 'object') continue;
      const i = Number.isInteger(q.i) && q.i >= 0 && q.i < Math.max(1, op.length) ? q.i : 0;
      out[lance.id] = {i, nome: q.nome === 'jogador' ? 'jogador' : 'clube', d: q.d === 'nao' ? 'nao' : q.d === 'ok' && op.length ? 'ok' : ''};
    }
    return out;
  }

  // Uma conexão só para a transação: no Postgres de verdade, db é um grupo de conexões.
  async function transacao(fazer) {
    if (db.transaction) return db.transaction(fazer);
    const con = await db.connect();
    try { await con.query('BEGIN'); const v = await fazer(con); await con.query('COMMIT'); return v; }
    catch (e) { await con.query('ROLLBACK').catch(() => {}); throw e; }
    finally { con.release(); }
  }

  const rotas = {
    'GET /catalogo': async () => ({rodadas: await catalogo(), regras: {...REGRAS, chances: CHANCES, niveis: NIVEIS}}),

    // Os contornos dos jogadores são a parte pesada: vão separados, por rodada, e o endereço muda quando algo muda.
    // Só fica guardado no navegador se a versão pedida é a de agora: um pedido no meio de uma correção
    // deixaria o recorte errado (ou nenhum) preso por uma semana.
    'GET /mascaras': async ({partes, url}) => {
      const r = /^\d{1,2}$/.test(partes[1] || '') ? Number(partes[1]) : 0;
      const l = await linhas('SELECT c.id, c.mascara, q.versao FROM fig_cartas c JOIN fig_rodadas q ON q.r = c.r WHERE c.r = $1', [r]);
      if (!l.length) throw new Erro(404, 'Essa rodada ainda não está no álbum.');
      const corpo = Object.fromEntries(l.map(c => [c.id, c.mascara]));
      return String(l[0].versao) === url.searchParams.get('v') ? corpo : (res, responder, cab) => responder(res, 200, corpo, cab);
    },

    'GET /figurinhas': async ({req}) => { const u = await quem(req); const m = await mudar(u, a => { const r = a.rec || []; delete a.rec; return r; }); return mostra(u, m, {trocas: m.out}); },

    'GET /mercado': async ({req, url}) => { const u = await quem(req); return mercado(u, (await mudar(u, () => {})).a, url.searchParams.get('carta')); },

    'POST /figurinhas': async ({req, corpo, partes}) => {
      const u = await quem(req), f = Object.hasOwn(acoes, partes[1] || '') ? acoes[partes[1]] : null;
      if (!f) throw new Erro(404, 'Endereço não encontrado.');
      return f(u, corpo);
    },

    'GET /aprovacao': async ({req, partes}) => {
      await soDono(req);
      if (!partes[1]) { await procurar().catch(e => diz('[figurinhas] não consegui ver os rascunhos:', e.message)); return {rodadas: await lista()}; }
      const [q] = /^\d{1,2}$/.test(partes[1]) ? await linhas('SELECT r, rascunho, decisoes, publicado_em FROM fig_rodadas WHERE r = $1', [Number(partes[1])]) : [];
      if (!q?.rascunho) throw new Erro(404, 'Essa rodada ainda não tem figurinhas para aprovar.');
      return {r: q.r, cartas: q.rascunho.cartas, decisoes: q.decisoes, publicada: !!q.publicado_em};
    },

    // Guarda as decisões. Com "publicar", as aprovadas entram no álbum. Publicar de novo corrige imagem e nome.
    'POST /aprovacao': async ({req, corpo, partes}) => {
      await soDono(req);
      const r = /^\d{1,2}$/.test(partes[1] || '') ? Number(partes[1]) : 0, [q] = await linhas('SELECT rascunho FROM fig_rodadas WHERE r = $1', [r]);
      if (!q?.rascunho) throw new Erro(404, 'Essa rodada ainda não tem figurinhas para aprovar.');
      const cartas = q.rascunho.cartas, dec = lerDecisoes(corpo.decisoes, cartas);
      if (!corpo.publicar) { await db.query('UPDATE fig_rodadas SET decisoes = $2 WHERE r = $1', [r, JSON.stringify(dec)]); return {ok: true}; }
      if (cartas.some(c => !dec[c.lance.id]?.d)) throw new Erro(409, 'Ainda falta decidir alguma figurinha.');
      const boas = cartas.filter(c => dec[c.lance.id].d === 'ok');
      if (!boas.length) throw new Erro(409, 'Aprove pelo menos uma figurinha para a rodada entrar no álbum.');
      // Rodada fechada não sai mais nos pacotes: dá para corrigir o que já está nela, mas o que entrasse agora ninguém conseguiria.
      const esta = (await catalogo(true)).find(q => q.r === r);
      if (esta && !esta.aberta && !boas.every(c => esta.cartas.some(x => x.id === c.lance.id))) throw new Erro(409, 'Esta rodada já saiu dos pacotes. Dá para corrigir ou tirar figurinhas, mas não acrescentar.');
      await transacao(async t => {
        await t.query('DELETE FROM fig_cartas WHERE r = $1', [r]);
        for (const {lance, op} of boas) {
          const e = dec[lance.id], {foto, mascara} = op[e.i];
          // sem nome de jogador, a carta mostra o do clube
          await t.query('INSERT INTO fig_cartas (id, r, n, dados, mascara) VALUES ($1, $2, $3, $4, $5)',
            [lance.id, r, lance.n, JSON.stringify({...lance, quem: e.nome === 'jogador' ? lance.quem : '', foto}), mascara]);
        }
        await t.query('UPDATE fig_rodadas SET decisoes = $2, publicado_em = COALESCE(publicado_em, $3), versao = versao + 1 WHERE r = $1', [r, JSON.stringify(dec), new Date(agora()).toISOString()]);
      });
      esquecer();
      return {ok: true, noAlbum: boas.length};
    }
  };

  // ----- Rascunhos novos -----
  async function receber(d) {
    const ras = lerRascunho(d);
    const ok = await linhas(`INSERT INTO fig_rodadas (r, rascunho) VALUES ($1, $2)
      ON CONFLICT (r) DO UPDATE SET rascunho = EXCLUDED.rascunho WHERE fig_rodadas.rascunho IS NULL RETURNING r`, [ras.r, JSON.stringify(ras)]);
    return ok.length > 0;
  }
  async function avisar() {
    if (!dono || !enviarEmail) return;
    for (const q of await linhas(`SELECT r, jsonb_array_length(rascunho->'cartas') AS n FROM fig_rodadas WHERE avisado_em IS NULL AND publicado_em IS NULL AND rascunho IS NOT NULL ORDER BY r`)) {
      // marca antes de mandar: se o e-mail falhar, desmarca e tenta na próxima vez, sem mandar dois
      if (!(await linhas('UPDATE fig_rodadas SET avisado_em = now() WHERE r = $1 AND avisado_em IS NULL RETURNING r', [q.r])).length) continue;
      try { await enviarEmail({para: dono, ...emailRodada(q.r, Number(q.n), `${pagina}?r=${q.r}`)}); }
      catch (e) { diz(`[figurinhas] o aviso da rodada ${q.r} não saiu: ${e.message}`); await db.query('UPDATE fig_rodadas SET avisado_em = NULL WHERE r = $1', [q.r]); }
    }
  }
  let andando = null, ultima = 0;
  /** Vê se a nuvem montou rodada nova. No máximo uma vez por minuto. */
  function procurar() {
    if (andando) return andando;
    if (agora() - ultima < 60_000) return Promise.resolve();
    ultima = agora();
    return andando = (async () => {
      if (buscarRascunho) {
        const tem = new Set((await linhas('SELECT r FROM fig_rodadas WHERE rascunho IS NOT NULL')).map(q => q.r)), l = await buscarRascunho('lista.json');
        for (const r of Array.isArray(l) ? l : []) {
          if (!Number.isInteger(r) || r < 1 || r > 38 || tem.has(r)) continue;
          try { await receber(await buscarRascunho(r + '.json')); } catch (e) { diz(`[figurinhas] rascunho da rodada ${r} recusado: ${e.message}`); }
        }
      }
      await avisar();
    })().finally(() => { andando = null; });
  }
  function iniciar(cada = 15 * 60_000) {
    const vez = () => procurar().catch(e => diz('[figurinhas] não consegui ver os rascunhos:', e.message));
    vez();
    setInterval(vez, cada).unref();
  }
  return {rotas, esquecer, receber, avisar, procurar, iniciar};
}

/** Lê a pasta de rascunhos do repositório público do Radar. Sem rodada pronta ainda, a lista não existe: vale vazia. */
export const doGithub = (buscar = fetch) => async arq => {
  const r = await buscar('https://raw.githubusercontent.com/RyanKaefer/radar-do-mercado/main/prototipo-figurinhas/auto/rascunhos/' + arq, {signal: AbortSignal.timeout(20_000)});
  if (r.status === 404 && arq === 'lista.json') return [];
  if (!r.ok) throw new Error('o GitHub respondeu ' + r.status);
  const t = await r.text();
  if (t.length > 12e6) throw new Error('arquivo grande demais');
  return JSON.parse(t);
};

export function emailRodada(r, n, link) {
  const html = `<!doctype html><html><body style="margin:0;background:#0d0d0f;font-family:Arial,Helvetica,sans-serif;color:#f2f2f2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#17171a;border-radius:16px;padding:28px">
<tr><td style="font-size:22px;font-weight:bold;padding:0 0 8px">As figurinhas da rodada ${r} estão prontas</td></tr>
<tr><td style="font-size:15px;line-height:1.5;color:#c9c9cf;padding-bottom:22px">São ${n} esperando a sua aprovação. Nenhuma entra no álbum antes disso.</td></tr>
<tr><td><a href="${link}" style="display:inline-block;background:#d4143a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Ver as figurinhas</a></td></tr>
</table></td></tr></table></body></html>`;
  return {assunto: `Figurinhas da rodada ${r} para aprovar`, html, texto: `As figurinhas da rodada ${r} estão prontas.\n\nSão ${n} esperando a sua aprovação. Nenhuma entra no álbum antes disso.\n\n${link}`};
}
