// Motor de regras do Radar: lê uma manchete e decide jogador, clubes, estágio e texto.
// Sem IA de terceiros. Tudo aqui é função pura, coberta por teste.mjs.
import { APELIDOS } from './fontes.mjs';

export const nrm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const L = 'A-Za-zÀ-ÖØ-öø-ÿ';
/** Palavra inteira, respeitando acentos e maiúsculas (nomes próprios). */
const temNome = (txt, nome) => new RegExp(`(^|[^${L}])${esc(nome)}(?![${L}])`).test(txt);

// ---------- estágio ----------
const R_DESMENTE = /\b(nega|negou|negam|desmente|desmentiu|descarta|descartou|descartam|desiste|desistiu|desistem|recua|recuou|esfria|esfriou|esfriam|melou|fracassa|fracassou|nao vai contratar|fora dos planos|sem acordo|encerra as? (negociac\w+|conversas|tratativas)|encerra (negociac\w+|conversas|tratativas)|renova com|renovou com|renova contrato|renovou contrato|renovacao|permanece no|vai ficar no|fica no|vai permanecer)\b/;
const R_NAO_DESMENTE = /\b(nao descarta|nao desiste|nao nega|nao esfria|nao fica|nao permanece|nao renova|sem renovar|nao vai renovar)\b/;
const R_AMBIGUO = /\b(recusa|recusou|recusam|rejeita|rejeitou|trava|travou|emperra|impasse|esbarra|dificulta|complica)\b/;
const R3 = /\b(assinar|anunciar|anuncia|anunciou|anunciam|anunciado|anunciada|oficializa|oficializou|oficializado|oficial|assina|assinou|assinam|e apresentado|apresenta|apresentou|apresentado|fecha a contratacao|fecha contratacao|fechou a contratacao|fecha com|fechou com|contrata|contratou|contratado|reforco confirmado|confirma a contratacao|confirma contratacao|confirma a chegada|confirma a venda|vende|vendeu|vendido|regulariza|regularizado|bid)\b/;
const R2 = /\b(acertar|encaminhar|comprar|acerta|acertou|acertam|acerto|acertado|encaminha|encaminhou|encaminhado|encaminhada|acordo|fica perto|ficou perto|perto de|proximo de|proxima de|a um passo|por detalhes|a detalhes|bate o martelo|bateu o martelo|sacramenta|exerce|exerceu|comprou|aceita|aceitou|sinal verde|aval|exames medicos|desembarca|viaja para assinar|pre-contrato)\b/;
const R1 = /\b(negociar|negocia|negociam|negociou|negociacao|negociacoes|proposta|propostas|oferta|ofertas|oferece|ofereceu|avanca|avancou|avancam|conversa|conversas|tratativas|abre conversas|formaliza|formalizou|investida|tenta|tentou|tentam|faz consulta|pede|pediu|envia|enviou)\b/;
const R0 = /\b(contratar|interesse|interessa|interessado|sonda|sondou|sondagem|sondado|monitora|monitoram|mira|miram|no radar|na mira|de olho|alvo|observa|observam|consulta|consultou|quer|querem|sonha|cogita|avalia|avaliam|especulado|oferecido|pauta|lista de reforcos|deseja|pretende)\b/;
const R_CONDICIONAL = /\b(pode|podera|podem|deve|devera|devem|deveria|estaria|teria|seria|tenta|quer|espera|aguarda|pretende|planeja)\b/;
const R_RUIDO = /\b(veja|confira|relembre|saiba|entenda|quem e|quiz|enquete|opiniao|analise|quem chega|quem sai|vai e vem|vaivem|resumo|lista|ao vivo|tempo real|escalacao|onde assistir|palpite|sub-20|sub-17|sub-15|sub-23|feminino|feminina|brabas|cabulosas|sereias|gurias|meninas|futsal|basquete|volei|e-sports)\b/;
const R_CARGO = /\b(novo|nova|contrata|anuncia|apresenta|demite|busca|procura|acerta com|negocia com|sonda|quer|mira) (o |a |um |novo |nova )*(tecnico|treinador|auxiliar|diretor|executivo|coordenador|preparador|ceo|gerente)\b/;

/**
 * Estágio da notícia: 0 sondagem, 1 negociação, 2 acerto, 3 assinado.
 * Devolve {st} | {desmente:true} | {ignorar:motivo}
 */
export function estagio(titulo) {
  const t = nrm(titulo);
  if (R_RUIDO.test(t)) return { ignorar: 'ruído (lista, opinião, base ou outro esporte)' };
  if (R_CARGO.test(t)) return { ignorar: 'contratação de técnico ou dirigente, não de jogador' };
  if (/\?/.test(titulo)) return { ignorar: 'manchete em forma de pergunta' };
  if (R_DESMENTE.test(t) && !R_NAO_DESMENTE.test(t)) return { desmente: true };
  if (R_AMBIGUO.test(t)) return { ignorar: 'manchete ambígua (recusa/impasse)' };
  let st = R3.test(t) ? 3 : R2.test(t) ? 2 : R1.test(t) ? 1 : R0.test(t) ? 0 : -1;
  if (st < 0) return { ignorar: 'sem verbo de mercado' };
  if (st >= 2 && R_CONDICIONAL.test(t)) st -= 1; // "deve ser anunciado", "pode acertar"
  else if (st === 1 && /\b(avalia|avaliam|estuda|estudam|cogita|analisa|planeja|prepara|pode|podera|deve|estaria)\b/.test(t)) st = 0; // "avalia investida", "prepara proposta"
  return { st };
}

// ---------- clubes ----------
/** Clubes da Série A citados na manchete, na ordem em que aparecem. */
const AMBIGUOS = new Set(['san', 'vit', 'bah', 'for']); // também são sobrenome, cidade ou substantivo
export function clubesNoTitulo(titulo) {
  const achados = [];
  for (const [id, formas] of Object.entries(APELIDOS)) {
    let pos = -1;
    for (const f of formas) {
      const m = new RegExp(`(^|[^${L}])${esc(f)}(?![${L}-])`).exec(titulo);
      if (!m) continue;
      const ini = m.index + m[1].length;
      if (AMBIGUOS.has(id) && ini > 0) {
        // só vale com artigo/preposição antes: "o Santos", "do Vitória", "pelo Bahia"
        const ant = titulo.slice(0, ini).trimEnd().split(/[\s,:;]+/).pop().toLowerCase();
        if (!['o', 'do', 'no', 'ao', 'pelo', 'e', 'x', 'contra'].includes(ant)) continue;
      }
      if (pos < 0 || ini < pos) pos = ini;
    }
    if (pos >= 0) achados.push({ id, pos });
  }
  return achados.sort((x, y) => x.pos - y.pos).map(x => x.id);
}

/** Clubes de fora da Série A conhecidos pelo site (chaves como "Napoli (ITA)"). */
export function externoNoTitulo(titulo, externos) {
  for (const chave of externos) {
    const nome = chave.replace(/ \(.*\)$/, '');
    if (/^(América|Nacional|Racing|Independiente|Guarani|Sport)$/.test(nome)) continue; // há vários clubes com esse nome
    if (nome.length >= 5 && temNome(titulo, nome)) return chave;
  }
  return null;
}

// ---------- jogador ----------
const POSICOES = [
  [/\bgoleiro\b/, 'Goleiro'], [/\bzagueiro\b/, 'Zagueiro'], [/\blateral-direito\b|\blateral direito\b/, 'Lateral-direito'],
  [/\blateral-esquerdo\b|\blateral esquerdo\b/, 'Lateral-esquerdo'], [/\blateral\b/, 'Lateral'], [/\bvolante\b/, 'Volante'],
  [/\bmeia-atacante\b|\bmeia\b|\bmeio-campista\b|\bmeio-campo\b/, 'Meia'], [/\bcentroavante\b/, 'Centroavante'],
  [/\bponta\b|\batacante\b/, 'Atacante'],
];
export const posicaoDoTitulo = titulo => { const t = nrm(titulo); for (const [re, p] of POSICOES) if (re.test(t)) return p; return ''; };
export const POS_LETRA = { G: 'Goleiro', D: 'Defensor', M: 'Meio-campista', A: 'Atacante' };

// Nomes curtos demais ou iguais a palavras comuns só valem colados ao clube ("Fred, do Atlético-MG")
const NOME_FRACO = n => n.length <= 4 || !/ /.test(n) && /^(Santos|Vitória|Bahia|Dudu|Erick|Fred|Pedro|Lucas|Gabriel|Matheus|Bruno|Rafael|Felipe|Gustavo|Arthur|João|Carlos|André|Danilo|Jair|Hugo|Igor|Vitor|Victor|Daniel|David|Marcos|Paulo|Luiz|Luís|Léo|Rodrigo|Thiago|Diego|Alex|Caio|Kauã|Ryan|Juninho|Marlon|Wesley|Allan|Jorge|Ronaldo|Everton|Gilberto|Riquelme|Mateus|Renato|Fabrício|Fernando|William|Willian|Maurício|Mendoza|Vargas|Aguirre|Dantas)$/.test(n);

/**
 * Procura na manchete um jogador dos elencos da Série A.
 * elencos = { clubeId: [[nome, letraPosicao], ...] }
 * Devolve {nome, clube, pos} ou null. Nome fraco exige que o clube dele esteja no contexto.
 */
const ehClube = p => Object.values(APELIDOS).flat().some(c => nrm(c).split(' ')[0] === nrm(p));
function parteDeOutroNome(titulo, nome) {
  const m = new RegExp(`(?:([A-ZÀ-Ö][${L}'’.-]+) )?${esc(nome)}(?: ([A-ZÀ-Ö][${L}'’.-]+))?`).exec(titulo);
  if (!m) return false;
  const antes = m[1] && m.index > 0 && !ehClube(m[1]) && !NAO_NOME.has(m[1]);
  const depois = m[2] && !ehClube(m[2]);
  return !!(antes || depois);
}
/** Tira o que está entre aspas: nome citado numa fala não é o jogador da notícia. */
export const semAspas = t => t.replace(/["“][^"”]*["”]/g, ' ').replace(/\s+/g, ' ').trim();
/** Manchete sobre técnico, dirigente ou assunto fora de campo: não vira negociação nova. */
export const foraDeCampo = t => /\b(tecnico|tecnica|treinador|treinadora|auxiliar|executivo|dirigente|cargo|patrocinador\w*|patrocinio|socio-torcedor|socio torcedor|estadio|arena|dividas?|eleicao|eleicoes|candidato|ingressos?|uniforme|saf|acoes|base|categorias)\b/.test(nrm(t));

export function jogadorDeElenco(titulo, elencos, contexto = [], noTitulo = contexto) {
  let melhor = null;
  for (const [clube, lista] of Object.entries(elencos)) {
    for (const [nome, letra] of lista) {
      if (!nome || !temNome(titulo, nome)) continue;
      const fraco = NOME_FRACO(nome);
      if (fraco && !contexto.includes(clube)) continue;
      if (!/ /.test(nome)) {
        // nome de uma palavra: o clube dele tem de estar escrito na manchete, e o nome não pode
        // ser pedaço de outro nome ("Kauan Vitor", "Luiz Gustavo")
        if (!noTitulo.includes(clube)) continue;
        if (parteDeOutroNome(titulo, nome)) continue;
      }
      const peso = nome.length + (contexto.includes(clube) ? 100 : 0) + (fraco ? 0 : 20);
      if (!melhor || peso > melhor.peso) melhor = { nome, clube, pos: POS_LETRA[letra] || '', peso };
    }
  }
  if (melhor) delete melhor.peso;
  return melhor;
}

const NAO_NOME = new Set(['Série', 'Copa', 'Libertadores', 'Brasileirão', 'Brasileiro', 'Sul-Americana', 'Mundial', 'Mercado', 'Bola', 'Europa', 'Brasil', 'Seleção', 'Após', 'Sem', 'Com', 'Por', 'Para', 'Em', 'De', 'Da', 'Do', 'Na', 'No', 'Veja', 'Novo', 'Nova', 'Reforço', 'Clube', 'Diretoria', 'SAF', 'Ex', 'R$', 'US$', 'Atacante', 'Zagueiro', 'Meia', 'Volante', 'Lateral', 'Goleiro', 'Centroavante', 'Ponta', 'Meio-campista', 'Oficial', 'Exclusivo', 'Urgente', 'Agora', 'Jogador', 'Técnico']);
const NOMEP = `[A-ZÀ-Ö][${L}'’.-]+(?: (?:de |da |do |dos )?[A-ZÀ-Ö][${L}'’.-]+){0,2}`;

/**
 * Jogador que não está em nenhum elenco: tira o nome de padrões como
 * "atacante Fulano", "contratação de Fulano", "Fulano, do Clube".
 */
export function jogadorDesconhecido(titulo) {
  const sem = titulo.replace(/["“”‘’']/g, '');
  const padroes = [
    new RegExp(`(?:goleiro|zagueiro|lateral(?:-direito|-esquerdo| direito| esquerdo)?|volante|meia(?:-atacante)?|meio-campista|atacante|centroavante|ponta) (${NOMEP})`),
    new RegExp(`(?:contratação|chegada|compra|empréstimo|venda|saída|retorno|volta) (?:de|do) (${NOMEP})`),
    new RegExp(`(?:por|com|contrata|anuncia|apresenta|sonda|monitora|mira|quer) (${NOMEP})`),
    new RegExp(`^(${NOMEP}),? (?:assina|acerta|fecha|é anunciado|é apresentado|encaminha|negocia|aceita|fica perto)`),
  ];
  for (const re of padroes) {
    const m = sem.match(re);
    if (!m) continue;
    const nome = m[1].trim().replace(/[.,;:]+$/, '');
    const pal = nome.split(' ');
    if (pal.some(p => NAO_NOME.has(p))) continue;
    if (Object.values(APELIDOS).flat().some(c => nrm(c) === nrm(nome) || nrm(nome).startsWith(nrm(c) + ' '))) continue;
    if (nome.length < 4) continue;
    return nome;
  }
  return null;
}

/** "Fulano, do Bragantino" / "junto ao Zenit": clube de origem escrito na manchete. */
export function origemNoTitulo(titulo, nome) {
  const re = new RegExp(`${esc(nome)},? (?:do|da|ex-|que (?:está|estava|joga|atua|pertence) (?:no|na|ao|à)|atualmente no|hoje no) ([A-ZÀ-Ö][${L}'’.-]+(?: [A-ZÀ-Ö][${L}'’.-]+){0,2})`);
  const m = titulo.match(re) || titulo.match(new RegExp(`junto (?:ao|à) ([A-ZÀ-Ö][${L}'’.-]+(?: [A-ZÀ-Ö][${L}'’.-]+){0,2})`));
  return m ? m[1] : null;
}

/** Negociação que já está no site: o jogador aparece e ao menos um dos dois clubes bate. */
/** Como o jogador pode aparecer: nome completo, dois últimos nomes, primeiro ou último nome se for distintivo. */
export function formasDoNome(p) {
  const w = p.split(' ');
  const f = [p];
  if (w.length > 2) f.push(w.slice(-2).join(' '));
  if (w.length > 1) for (const x of [w[0], w[w.length - 1]]) if (x.length >= 5 && !NOME_FRACO(x)) f.push(x);
  return f;
}
export function negociacaoExistente(titulo, R, nomeClube, contexto = []) {
  const noTitulo = new Set(clubesNoTitulo(titulo));
  const clubes = new Set([...noTitulo, ...contexto]);
  let melhor = null;
  for (const r of R) {
    if (!formasDoNome(r.p).some(f => temNome(titulo, f))) continue;
    const frOk = clubes.has(r.fr) || temNome(titulo, nomeClube(r.fr));
    // o clube de DESTINO tem de estar escrito na manchete: sem isso a notícia pode ser de outro interessado
    const toOk = noTitulo.has(r.to) || temNome(titulo, nomeClube(r.to));
    if (!toOk) continue;
    const peso = (toOk ? 2 : 0) + (frOk ? 1 : 0);
    if (!melhor || peso > melhor.peso) melhor = { r, peso };
  }
  return melhor ? melhor.r : null;
}

// ---------- vale registrar? ----------
const DIA = 86400000;
/**
 * A notícia acrescenta algo à negociação? Sim se a fonte ainda não deu esse estágio, se o assunto estava
 * parado há 2 dias ou mais (mostra que segue viva e impede o esfriamento) ou se traz de volta uma negociação retirada.
 */
export function trazNovidade(src, { h, st, d }, retirada) {
  if (!src.some(s => s.h === h && s.st >= st)) return true;
  if (retirada && d > retirada.d) return true;
  return d - Math.max(...src.map(s => s.d)) >= 2 * DIA;
}
/** Abre espaço na lista cheia: sai a mais antiga de fonte repetida ou, sem repetida, a mais antiga. */
export function abrirEspaco(src, max) {
  while (src.length >= max) {
    const velhas = [...src].sort((a, b) => a.d - b.d);
    src.splice(src.indexOf(velhas.find(s => src.some(x => x !== s && x.h === s.h && x.d >= s.d)) || velhas[0]), 1);
  }
}

// ---------- valor e texto ----------
export function valor(titulo) {
  const m = titulo.match(/((?:R\$|US\$|€|£)\s?\d+(?:[.,]\d+)?)\s?(milhões|milhão|mi|bilhão|bilhões|mil)\b/i)
    || titulo.match(/(\d+(?:[.,]\d+)?)\s?(milhões|milhão|mi) de (euros|dólares|reais|libras)/i);
  if (!m) return '';
  const un = u => /^mil$/i.test(u) ? 'mil' : /bilh/i.test(u) ? 'bi' : 'mi';
  if (m[3]) return `${{ euros: '€', dólares: 'US$', reais: 'R$', libras: '£' }[m[3].toLowerCase()]} ${m[1]} ${un(m[2])}`;
  return `${m[1].replace(/\s/g, '').replace(/^(R\$|US\$|€|£)/, '$1 ')} ${un(m[2])}`;
}

/** Texto do card, escrito pelo motor (não copia a manchete). */
export function redigir({ st, desmente, jogador, de, para, titulo }) {
  const t = nrm(titulo);
  const v = valor(titulo);
  const emp = /\bemprestimo\b|\bemprestado\b/.test(t);
  const origem = de ? `, do ${de}` : '';
  let s;
  if (desmente) s = `A negociação de ${jogador} com o ${para} esfriou.`;
  else if (st === 0) s = `${para} tem interesse em ${jogador}${origem}.`;
  else if (st === 1) s = /\b(proposta|oferta|oferece|ofereceu|investida)\b/.test(t) ? `${para} fez proposta por ${jogador}${origem}.` : `${para} negocia a contratação de ${jogador}${origem}.`;
  else if (st === 2) s = /pre-contrato/.test(t) ? `${jogador} tem pré-contrato encaminhado com o ${para}.` : `${para} encaminha o acerto com ${jogador}${origem}.`;
  else s = `${jogador} é confirmado como reforço do ${para}.`;
  if (emp && !desmente) s += ' O negócio é por empréstimo.';
  if (v && !desmente) s += ` Valor citado: ${v}.`;
  return s;
}

/** Chave de 3 letras para a negociação nova (nome do arquivo da foto). */
export function chave(nome, usadas) {
  const p = nrm(nome).replace(/[^a-z ]/g, '').split(' ').filter(Boolean);
  const u = p[p.length - 1], f = p[0];
  const tent = [u.slice(0, 3), f.slice(0, 3), (f[0] + u.slice(0, 2)), (f.slice(0, 2) + u[0])];
  for (let i = 0; i < u.length - 2; i++) tent.push(u[0] + u[i + 1] + u[i + 2]);
  for (const c of 'abcdefghijklmnopqrstuvwxyz') tent.push((f[0] || 'x') + (u[0] || 'x') + c);
  return tent.find(k => k.length === 3 && !usadas.has(k)) || null;
}
