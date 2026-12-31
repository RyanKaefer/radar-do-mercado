// Leitura da matéria: a manchete só entra no site se o texto confirmar jogador, clube, data e estágio.
// Regras puras, sem IA de terceiros. O resultado só derruba ou baixa a notícia, nunca aumenta o estágio.
import { nrm, formasDoNome, clubeNoComeco } from './motor.mjs';
import { APELIDOS } from './fontes.mjs';
import { texto } from './rss.mjs';

const DIA = 86400000;

/** HTML -> {data, frases[], completa}. Prefere o corpo que o portal declara; senão, os parágrafos. */
export function lerMateria(html) {
  const limpo = html.replace(/<!--[\s\S]*?-->/g, ' ');
  const corpo = [...limpo.matchAll(/"articleBody"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map(m => { try { return JSON.parse(`"${m[1].replace(/[\n\r\t]/g, ' ')}"`); } catch { return ''; } }).sort((a, b) => b.length - a.length)[0] || '';
  const sem = limpo.replace(/<(script|style|nav|footer|aside|header)\b[\s\S]*?<\/\1>/gi, ' ');
  const pars = [...sem.matchAll(/<(p|h1|h2|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => texto(m[2])).filter(x => x.length > 25);
  const tudo = texto(corpo).length > 300 ? [...pars.slice(0, 2), texto(corpo)] : pars;
  const frases = tudo.flatMap(p => p.split(/(?<=[.!?])(?<!\b(?:St|Sr|Jr|Dr|F\.C|S\.C)\.)\s+(?=[A-ZÀ-Ö"“])/)).map(f => f.trim()).filter(Boolean);
  const d = limpo.match(/(?:"datePublished"\s*:\s*"|article:published_time["'][^>]*content=["']|content=["'](?=[^"']+["'][^>]*article:published_time))([0-9T:.+\-Z ]{10,35})/);
  const data = d ? Date.parse(d[1]) : NaN;
  return { data: Number.isFinite(data) ? data : null, frases, completa: frases.join(' ').length > 500 };
}

const temForma = (f, formas) => formas.some(x => new RegExp(`(^|[^a-z])${nrm(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`).test(f));
export const formasDoClube = (id, nome) => [...(APELIDOS[id] || []), nome, String(id).replace(/ \(.*\)$/, ''), /^Internacional( \(|$)/.test(id) && 'Inter'].filter(Boolean);

const R_VINCULO = [
  'que (?:estava|esta) (?:no |na )', 'que (?:atuava|jogava) (?:no |na |pelo |pela )', 'que defendia (?:o |a )', 'que pertenc\\w+ (?:ao |a )', 'pertencente (?:ao |a )',
  '(?:rescis\\w+|rescind\\w+|vinculo)(?: \\w+){0,3} com (?:o |a )', '(?:deixou|deixa|deixar) (?:o |a )', 'se despediu d[oa] ',
  '(?:chega|vem|vindo|contratado|comprado|emprestado) d[oa] ', '(?:contratado|comprado|adquirido|emprestado)? ?junto (?:ao |a )',
  '(?:renov|encerr)\\w+(?: \\w+){0,3} com (?:o |a )', 'rebaixad\\w+ (?:com|pel[oa]) (?:o |a )?',
  '(?:ultima temporada|temporada passada|temporada de 20\\d\\d|em 20\\d\\d) (?:no |na |pelo |pela |com o )',
];
const R_DESTAQUE = '(?:destaque|artilheiro|titular) d[oa] ';   // só com a temporada escrita na mesma frase

/**
 * Clube de onde o jogador vem, quando a manchete não diz ("Grêmio anuncia contratação de Melk").
 * Só vale vínculo atual ou recém-encerrado, escrito perto do nome dele: "destaque do Ceará na temporada", "que estava no Ceará",
 * "rescisão com o Ceará". Clube antigo do currículo não conta. clubes = [[id, formas], ...]. Dois clubes diferentes: null.
 */
export function origemNaMateria(m, { jogador, to, clubes }) {
  if (!m?.completa) return null;
  // frase com ano de temporada passada é currículo, não o clube de onde ele vem agora
  const anoMin = new Date((m.data || Date.now()) - 180 * DIA).getUTCFullYear();
  const F = m.frases.map(nrm), nomes = formasDoNome(jogador), votos = new Map(), vistas = new Set();
  // entre o nome dele e o trecho não pode haver outro nome próprio: "...Peralta, ex-Danubio, e Ademir, que estava no Bahia" fala do Ademir
  const doJogador = (orig, f, ini, fim) => {
    if (orig.length !== f.length) return false;
    let entre = null;
    for (const n of nomes.map(nrm)) for (let p = f.indexOf(n); p >= 0; p = f.indexOf(n, p + 1)) {
      const t = p < ini ? orig.slice(p + n.length, ini) : orig.slice(fim, p);
      if (entre === null || t.length < entre.length) entre = t;
    }
    if (entre === null) entre = orig.slice(0, ini).replace(/^\S+/, '');
    return !/[A-ZÀ-Ö][a-zà-ÿ]/.test(entre);
  };
  F.forEach((f, i) => {
    // a frase cita o jogador, ou continua a que o citou ("O atleta, que estava no Ceará, assina...")
    const cita = temForma(f, nomes), segue = i > 0 && temForma(F[i - 1], nomes) && /^(?:aos \d+ anos,? )?(?:o|ele|com|na|no) (?:\w+ ){0,3}(?:atleta|jogador|atacante|meia|zagueiro|volante|lateral|goleiro|ponta|centroavante|estava|defendia)/.test(f);
    if (!cita && !segue || vistas.has(f)) return;
    if ((f.match(/\b(?:19|20)\d\d\b/g) || []).some(a => +a < anoMin)) return;
    vistas.add(f);
    const conhecidos = votos.size;
    for (const [id, formas] of clubes) {
      if (id === to) continue;
      const c = '(?:' + formas.map(x => nrm(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![a-z-])';
      const regras = [...R_VINCULO.map(r => r + c), 'defendeu (?:o |a )' + c + ' (?:em 20\\d\\d|na ultima|nesta temporada)'];
      if (/\b(?:temporada|serie [ab]|em 20\d\d|deste ano|neste ano)\b/.test(f)) regras.push(R_DESTAQUE + c);
      const forte = regras.some(r => { const k = new RegExp('\\b' + r).exec(f); return k && doJogador(m.frases[i], f, k.index, k.index + k[0].length); });
      if (forte) votos.set(id, true);
    }
    // clube que o site ainda não conhece, na mesma posição da frase: "que estava no St. Louis City"
    if (votos.size === conhecidos) for (const r of R_VINCULO) {
      const k = new RegExp('\\b' + r).exec(f);
      if (!k || !doJogador(m.frases[i], f, k.index, k.index + k[0].length)) continue;
      const c = clubeNoComeco(m.frases[i].slice(k.index + k[0].length));
      if (c && !nomes.some(n => nrm(c).includes(nrm(n))) && !clubes.some(([, fs]) => fs.some(x => nrm(c) === nrm(x) || nrm(c).startsWith(nrm(x) + '-')))) { votos.set(c, true); break; }
    }
  });
  return votos.size === 1 ? [...votos.keys()][0] : null;
}

/** A matéria trata de futebol feminino, base ou outro esporte. */
export const outroEsporte = m => (m?.frases || []).slice(0, 25).some(f => /\b(basquete|nbb|volei|futsal|futebol feminino|time feminino|elenco feminino|jogadora|zagueira|goleira|brabas|sereias|cabulosas|palestrinas)\b/.test(nrm(f)));

/** Quem a matéria apresenta é jogador de futebol masculino profissional? Técnico, dirigente, patrocinador, base e outros esportes: não. */
export function ehJogador(m, jogador) {
  if (!m?.completa) return false;
  const n = nrm(jogador).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), F = m.frases.slice(0, 25).map(nrm), dele = F.filter(f => temForma(f, formasDoNome(jogador))).slice(0, 5);
  if (!dele.length || F.slice(0, 5).some(f => /\b(basquete|nbb|volei|futsal|feminin[oa]|jogadora|zagueira|goleira|sub-?\d\d|f1|formula \d|(?:para|reforcar) as categorias de base|de 1[3-6] anos)\b/.test(f))) return false;
  const cargo = '(?:tecnico|treinador|auxiliar|diretor|executivo|coordenador|preparador|gerente|gestor|ceo|presidente|dirigente|patrocinador|empresa|banco|grupo|empresario)';
  if (dele.some(f => new RegExp(`\\b${cargo}(?: (?:de|do|da|e|executivo|futebol|tecnico|esportivo|uruguaio|argentino|portugues|interino))* ${n}\\b|\\b${n},? (?:e |como |sera |para ser )?(?:o |um )?(?:novo |ex-)?${cargo}\\b`).test(f))) return false;
  const pos = '(?:goleiro|zagueiro|lateral|lateral-direito|lateral-esquerdo|defensor|volante|meia|meia-atacante|meio-campista|meio-campo|atacante|centroavante|ponta|jogador|atleta)';
  return dele.some(f => new RegExp(`\\b${pos}\\b[^.;]{0,40}\\b${n}\\b|\\b${n}\\b[^.;]{0,60}\\b${pos}\\b`).test(f)) || F.some((f, i) => i > 0 && dele.includes(F[i - 1]) && new RegExp(`^(?:o|aos \\d+ anos,? o) ${pos}\\b`).test(f));
}
/** A matéria diz que ele está sem contrato? */
export function estaSemClube(m, jogador) {
  if (!m?.completa) return false;
  const F = m.frases.map(nrm), nomes = formasDoNome(jogador);
  return F.some((f, i) => (temForma(f, nomes) || i > 0 && temForma(F[i - 1], nomes)) && /\b(sem clube|livre no mercado|(?:estava|esta) livre|agente livre|jogador livre|sem contrato)\b/.test(f));
}

const R_OFICIAL = /\b(anunci(?:ou|a|ado|ada)|oficializ\w+|assinou|assinado|assinada|assina contrato|apresentado|apresentou|confirmou (?:a|o)|comunicado|nota oficial|contrato (?:ate|valido|por))\b/;
const R_FALTA = /\b(ainda nao (?:foi )?(?:anunci|assin|oficial)\w*|(?:ainda )?falta\w* (?:apenas |so |somente )?(?:o anuncio|a assinatura|assinar|exames|(?:os )?(?:ultimos )?detalhes)|aguarda\w* (?:o |pelo )?anuncio|deve ser anunciad\w|deve assinar|sera anunciad\w|anuncio (?:oficial )?(?:deve|sera|esta previsto))/;
const R_SEM_ACERTO = /\b(ainda nao (?:ha|houve) (?:um )?acordo|nao ha acordo|longe de um acordo|sem acordo|ainda (?:avalia|pensa|nao decidiu|nao respondeu|nao aceitou)|pediu (?:um )?tempo|pede tempo)\b/;
const R_SEM_NEGOCIO = /\b(nao (?:ha|houve|existe\w*) (?:qualquer |nenhuma )?(?:negociac\w+|proposta|conversas?|contato|tratativas?)|nega\w* (?:qualquer |ter |que )?(?:negocia\w*|interesse|contato|proposta))/;
const R_CAUTELA = /\b(cautela|nao (?:e|trata\w* como) prioridade|nao deve (?:avancar|contratar|trazer|fazer)|(?:considera\w* |valor\w* |salario\w* )(?:e |sao )?(?:alto|elevado|inviavel)\w*)/;

/**
 * Confere a notícia no texto da matéria.
 * Devolve {ok:false, motivo} ou {ok:true, st, cautela?, motivo?} (motivo explica por que o estágio baixou).
 */
export function conferirMateria(m, { jogador, para, st, fraco, dataFeed }) {
  if (!m.completa) return fraco ? { ok: true, st: 2, motivo: '"contrata" sem confirmação no texto' } : { ok: true, st, naoLida: true };
  if (m.data && dataFeed && dataFeed - m.data > 5 * DIA) return { ok: false, motivo: `matéria antiga (${new Date(m.data).toISOString().slice(0, 10)})` };
  const F = m.frases.map(nrm), formas = formasDoNome(jogador);
  const iJ = F.map((f, i) => temForma(f, formas) ? i : -1).filter(i => i >= 0);
  if (!iJ.length) return { ok: false, motivo: `o texto não cita ${jogador}` };
  if (!F.some(f => temForma(f, para))) return { ok: false, motivo: `o texto não cita ${para[0]}` };
  // frases do assunto: as que citam o jogador e a seguinte ("O atleta ainda avalia...")
  const perto = [...new Set(iJ.flatMap(i => [i, i + 1]))].map(i => F[i]).filter(Boolean);
  const comClube = perto.filter((f, i) => temForma(f, para) || temForma(perto[i - 1] || '', para));
  const acha = (re, L = perto) => L.some(f => re.test(f));
  if (st === 3) {
    if (acha(R_FALTA)) return { ok: true, st: 2, motivo: 'o texto diz que falta o anúncio ou a assinatura' };
    if (fraco && !acha(R_OFICIAL)) return { ok: true, st: 2, motivo: '"contrata" sem anúncio nem assinatura no texto' };
    return { ok: true, st };
  }
  if (st === 2 && acha(R_SEM_ACERTO)) return { ok: true, st: 1, motivo: 'o texto diz que ainda não há acerto' };
  if (st === 1 && acha(R_SEM_NEGOCIO, comClube)) return { ok: true, st: 0, motivo: 'o texto diz que não há negociação' };
  return { ok: true, st, ...(st === 0 && acha(R_CAUTELA, comClube) ? { cautela: true } : {}) };
}
