// Coleta de posts do X pela API OFICIAL (pagamento por uso: cobra por post devolvido).
// Só roda se existir a variável X_BEARER_TOKEN. Sem ela, o Radar segue só com os portais.
// Para gastar pouco: a busca já filtra no servidor por contas confiáveis + palavras de mercado,
// pede só o que é novo desde a última rodada e respeita um teto mensal de posts lidos.

const PALAVRAS = ['contrata', 'contratação', 'reforço', 'acerto', 'acerta', 'acertou', 'proposta', 'negocia', 'negociação', 'anuncia', 'interesse', 'empréstimo', 'assina', 'assinou', 'sonda', 'encaminha', 'desiste', 'nega'];
const TETO_CONSULTA = 480;                                   // limite de tamanho da consulta na API
export const TETO_MES = Number(process.env.X_MAX_POSTS_MES || 1500);   // 1.500 posts ≈ US$ 7,50 a US$ 0,005 cada
const POR_RODADA = Number(process.env.X_MAX_POSTS_RODADA || 60);

/** Monta as consultas: (from:a OR from:b ...) (palavra OR ...) -is:retweet -is:reply */
export function consultas(contas) {
  const fim = ` (${PALAVRAS.join(' OR ')}) -is:retweet -is:reply`;
  const L = [];
  let grupo = [];
  const fecha = () => { if (grupo.length) L.push(`(${grupo.map(c => 'from:' + c).join(' OR ')})${fim}`); grupo = []; };
  for (const c of contas) {
    const teste = `(${[...grupo, c].map(x => 'from:' + x).join(' OR ')})${fim}`;
    if (teste.length > TETO_CONSULTA) fecha();
    grupo.push(c);
  }
  fecha();
  return L;
}

/** Limpa o texto do post para o motor ler como manchete. */
export function textoDoPost(t) {
  return (t || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#@](\w+)/g, '$1')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

/**
 * Converte a resposta da API em itens do coletor.
 * autores = { idDaConta: 'usuario' }, guardado no estado. A busca não pede os dados das contas
 * (a API cobra US$ 0,01 por conta devolvida, o dobro de um post), então o nome vem daqui.
 */
export function lerResposta(json, autores = {}) {
  const usuarios = new Map((json.includes?.users || []).map(u => [u.id, u.username]));
  return (json.data || []).map(p => {
    const usuario = usuarios.get(p.author_id) || autores[p.author_id] || '';
    return {
      id: p.id,
      titulo: textoDoPost(p.text),
      link: `https://x.com/${usuario || 'i'}/status/${p.id}`,
      host: '@' + usuario.toLowerCase(),
      data: Date.parse(p.created_at),
      imagem: '', clube: null, tipo: 'x',
    };
  }).filter(i => i.titulo && i.host.length > 1);
}

/** Ids de autor que ainda não têm nome guardado. */
export function autoresNovos(json, autores = {}) {
  return [...new Set((json.data || []).map(p => p.author_id).filter(id => id && !autores[id]))];
}

/** Descobre o nome das contas novas. Cobra uma vez por conta; depois fica guardado no estado. */
async function nomearAutores(ids, autores, token) {
  const u = new URL('https://api.x.com/2/users');
  u.searchParams.set('ids', ids.slice(0, 100).join(','));
  const r = await fetch(u, { headers: { authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Error('a API respondeu ' + r.status + ' ao identificar contas');
  for (const c of (await r.json()).data || []) autores[c.id] = c.username;
}

const maior = (a, b) => (!a || BigInt(b) > BigInt(a)) ? b : a;

/**
 * Lê os posts novos. estado.x = { mes, lidos, desde: {consulta: id} } é atualizado aqui.
 * contas = ['geglobo', 'lancenet', ...]; diz = função de log.
 */
export async function coletarX(estado, contas, diz) {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) { diz('· X: sem chave da API oficial configurada; rodada só com portais.'); return []; }
  const mes = new Date().toISOString().slice(0, 7);
  const x = estado.x && estado.x.mes === mes ? estado.x : { mes, lidos: 0, desde: (estado.x && estado.x.desde) || {}, autores: (estado.x && estado.x.autores) || {} };
  x.autores = x.autores || {};
  estado.x = x;
  if (x.lidos >= TETO_MES) { diz(`· X: teto mensal de ${TETO_MES} posts atingido; volto a ler no mês que vem.`); return []; }
  const itens = [];
  let resta = Math.min(POR_RODADA, TETO_MES - x.lidos);
  for (const q of consultas(contas)) {
    if (resta < 10) break;                                   // a API devolve no mínimo 10 por página
    const u = new URL('https://api.x.com/2/tweets/search/recent');
    u.searchParams.set('query', q);
    u.searchParams.set('max_results', String(Math.max(10, Math.min(100, resta))));
    u.searchParams.set('tweet.fields', 'created_at,author_id');   // sem "expansions": conta devolvida é cobrada à parte
    if (x.desde[q]) u.searchParams.set('since_id', x.desde[q]);
    try {
      const r = await fetch(u, { headers: { authorization: 'Bearer ' + token } });
      if (!r.ok) { diz(`· X: a API respondeu ${r.status}${r.status === 401 ? ' (chave inválida)' : r.status === 402 || r.status === 403 ? ' (sem crédito ou sem permissão)' : r.status === 429 ? ' (limite de consultas)' : ''}.`); if (r.status !== 429) break; continue; }
      const json = await r.json();
      x.lidos += (json.data || []).length;                   // é isso que a API cobra
      resta -= (json.data || []).length;
      const desconhecidos = autoresNovos(json, x.autores);
      if (desconhecidos.length) {
        await nomearAutores(desconhecidos, x.autores, token);   // se falhar, cai no catch e a consulta é refeita na próxima rodada
        diz(`· X: ${desconhecidos.length} conta(s) identificada(s) pela primeira vez (US$ 0,01 cada, uma vez só).`);
      }
      const novos = lerResposta(json, x.autores);
      for (const p of json.data || []) x.desde[q] = maior(x.desde[q], p.id);
      itens.push(...novos);
    } catch (e) { diz(`· X: falha de rede (${e.message}).`); }
  }
  diz(`X: ${itens.length} posts novos lidos pela API oficial (${x.lidos} de ${TETO_MES} no mês).`);
  return itens;
}
