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

/** "Proposta oficial" e "oficializa a oferta" são proposta: o "oficial" ali não anuncia ninguém. */
const semOficial = t => t.replace(/\boficializ\w+ (a |o |uma |nova |sua )*(proposta|oferta|interesse|investida)/g, 'formaliza $2')
  .replace(/\b(rescis\w+|desligamento|saida)\b([^,;:]*?) (?:no|do|pelo) bid\b/g, '$1$2')   // rescisão no BID não é contrato novo
  .replace(/\b(propostas?|ofertas?|notas?|comunicados?|site|perfil|canal|loja|jogos?|partidas?) (oficial|oficiais)\b/g, '$1');

/**
 * Estágio da notícia: 0 sondagem, 1 negociação, 2 acerto, 3 assinado.
 * Devolve {st} | {desmente:true} | {ignorar:motivo}
 */
export function estagio(titulo) {
  const t = semOficial(nrm(titulo));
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

/** Origem que não é um clube: jogador livre, ou matéria que não diz de onde ele vem. A negociação entra no site do mesmo jeito. */
export const SEM_CLUBE = 'Sem clube', NAO_INFORMADO = 'Clube não informado';
export const semOrigemReal = fr => fr === SEM_CLUBE || fr === NAO_INFORMADO;

/** Clubes de fora da Série A conhecidos pelo site (chaves como "Napoli (ITA)"). */
export function externoNoTitulo(titulo, externos) {
  // "Inter" sozinho é o Internacional; Inter Miami e Inter de Milão são outros
  if (/(^|[^A-Za-zÀ-ÿ-])Inter(?! (?:Miami|de |Mil))(?![A-Za-zÀ-ÿ-])/.test(titulo) && !/ex-Inter\b/.test(titulo)) { const i = externos.find(x => /^Internacional( \(|$)/.test(x)); if (i) return i; }
  for (const chave of externos) {
    const nome = chave.replace(/ \(.*\)$/, '');
    if (nome === 'Sport' && /(?:^| )(?:[Oo]|[dnaD]o|[Pp]elo|com o) Sport(?! [A-ZÀ-Ö])(?![A-Za-zÀ-ÿ-])/.test(titulo)) return chave;   // "o Sport" é o do Recife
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
// Palavras com maiúscula que não são nome de clube
const NAO_CLUBE = /^(?:Brasil|S[ée]rie|Brasileir|Campeonato|Copa|Libertadores|Sul-Americana|Sele[çc]|Justi[çc]|Estados|Estado|Europa|MLS|Major|Liga|Premier|Mundial|BID|CBF|Fifa|Conmebol|CNRD|Rio Grande|Minas|Paran[áa]$|Bahia$|Goi[áa]s$|Nordeste|Sul|Norte|Oriente|M[ée]xico|Argentina|Uruguai|Paraguai|Chile|Col[ôo]mbia|Equador|Peru|Bol[íi]via|Venezuela|Portugal|Espanha|It[áa]lia|Fran[çc]a|Inglaterra|Alemanha|Turquia|R[úu]ssia|China|Jap[ãa]o|Coreia|Ar[áa]bia|Emirados|Catar|Gr[ée]cia|Ucr[âa]nia|Janeiro|Fevereiro|Dezembro|Paulist|Carioca|Mineiro$|Ga[úu]ch|Estadual|Instagram|Twitter|Natal|CT |Est[áa]dio|Arena|Uol|UOL|ESPN|Globo|Tim[ãa]o|Verd[ãa]o|Tricolor|Rubro|Colorado|Alvi|Raposa|Peixe|Galo|Leia|Veja|Confira|Clube)/;
/** Lê o nome de um clube no começo do texto ("St. Louis City-EUA, da MLS" -> "St. Louis City"). null se não parece clube. */
export function clubeNoComeco(txt) {
  const m = txt.replace(/^Clube d[oe] /, '').match(/^(?:[A-ZÀ-Ö][A-Za-zÀ-ÿ'’]*\.?|[A-Z]{2,4})(?:[- ](?:(?:de|da|do|del|la|e) )?[A-ZÀ-Ö][A-Za-zÀ-ÿ'’]*)*/);
  if (!m) return null;
  const nome = m[0].replace(/-(?:[A-Z]{3}|AR|EUA)$/, '').replace(/[.'’-]+$/, '').trim();
  return nome.length < 3 || nome.split(/[ -]/).length > 4 || NAO_CLUBE.test(nome) || NAO_NOME.has(nome) ? null : nome;
}
/** Destino que o site ainda não conhece: "Trabzonspor anuncia a contratação de Fulano", "Fulano é vendido ao Krasnodar". */
export function clubeDesconhecido(titulo, jogador) {
  const alvos = [/(?:anunciad|apresentad|contratad|oficializad)[oa] (?:como [a-zà-ÿ ]+ )?(?:pelo|pela|do|da|no|na) (.+)$/, /(?:assina|acerta|fecha|acordo|acertado) (?:contrato |pr[ée]-contrato )?com (?:o |a )?(.+)$/,
    /(?:venda|vende|vendido|empr[ée]stimo|empresta|emprestado|cede|transfer[êe]ncia|ida|negocia|encaminha)\b.*? (?:ao|à|para o|para a) (.+)$/, /^(?:O |A )?(.+?)(?:, [^,]+,)? (?:anuncia|contrata|acerta|encaminha|oficializa|confirma|fecha|apresenta|compra|negocia)\b/];
  for (const re of alvos) {
    const m = titulo.match(re), c = m && clubeNoComeco(m[1]);
    if (c && !formasDoNome(jogador).some(f => nrm(c).includes(nrm(f))) && !clubesNoTitulo('o ' + c).length && !ehClube(c)) return c;
  }
  return null;
}

/** Tira o que está entre aspas: nome citado numa fala não é o jogador da notícia. */
export const semAspas = t => t.replace(/["“][^"”]*["”]/g, ' ').replace(/\s+/g, ' ').trim();
/** Manchete sobre técnico, dirigente ou assunto fora de campo: não vira negociação nova. */
const R_FORA = /\b(tecnico|tecnica|treinador|treinadora|auxiliar|executivo|dirigente|cargo|patrocinador\w*|patrocinio|socio-torcedor|socio torcedor|estadio|arena|dividas?|eleicao|eleicoes|candidato|ingressos?|uniforme|saf|acoes|base|categorias)\b/;
const R_POS_CAMPO = /\b(goleiro|zagueiro|lateral|volante|meia|meio-campista|atacante|centroavante|ponta)\b/;
/** Com a posição do jogador na manchete, "base", "dirigente" ou "arena" são só contexto. */
export const foraDeCampo = t => { const x = nrm(t); return R_FORA.test(x) && (R_CARGO.test(x) || !R_POS_CAMPO.test(x)); };

export function jogadorDeElenco(titulo, elencos, contexto = [], noTitulo = contexto) {
  let melhor = null;
  for (const [clube, lista] of Object.entries(elencos)) {
    for (const [nome, letra] of lista) {
      if (!nome || !temNome(titulo, nome)) continue;
      // jogador com nome de clube (o goleiro Santos): só com a posição escrita antes do nome
      if (nomeIgualClube(nome) && !new RegExp(`${R_POSICAO} ${esc(nome)}(?![${L}])`, 'i').test(titulo)) continue;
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

const NAO_NOME = new Set(['Série', 'Copa', 'Libertadores', 'Brasileirão', 'Brasileiro', 'Sul-Americana', 'Mundial', 'Mercado', 'Bola', 'Europa', 'Brasil', 'Seleção', 'Após', 'Sem', 'Com', 'Por', 'Para', 'Em', 'De', 'Da', 'Do', 'Na', 'No', 'Veja', 'Novo', 'Nova', 'Reforço', 'Clube', 'Diretoria', 'SAF', 'Ex', 'R$', 'US$', 'Atacante', 'Zagueiro', 'Meia', 'Volante', 'Lateral', 'Goleiro', 'Centroavante', 'Ponta', 'Meio-campista', 'Oficial', 'Exclusivo', 'Urgente', 'Agora', 'Jogador', 'Técnico', 'Revelação', 'Destaque', 'Joia', 'Cria', 'Promessa', 'Artilheiro', 'Campeão', 'Capitão', 'Ídolo', 'Titular', 'Jovem', 'Multicampeão', 'Tricampeão', 'Bicampeão', 'Grupo', 'Banco', 'Acordo', 'Proposta', 'Rival', 'Alvo', 'Presidente', 'Diretor', 'CEO', 'Justiça', 'Alvinegro', 'Tricolor', 'Colorado', 'Rubro-Negro']);
const PATRIA = '(?:(?:uruguaio|argentino|colombiano|paraguaio|chileno|equatoriano|venezuelano|peruano|boliviano|mexicano|português|espanhol|italiano|francês|angolano|nigeriano|senegalês|ganês|marfinense|camaronês|japonês|americano|norte-americano|brasileiro|jovem|experiente|veterano) )?';
const NOMEP = `[A-ZÀ-Ö][${L}'’.-]+(?: (?:de |da |do |dos )?[A-ZÀ-Ö][${L}'’.-]+){0,2}`;

/**
 * Jogador que não está em nenhum elenco: tira o nome de padrões como
 * "atacante Fulano", "contratação de Fulano", "Fulano, do Clube".
 */
export function jogadorDesconhecido(titulo) {
  const sem = titulo.replace(/["“”‘’']/g, '');
  const padroes = [
    new RegExp(`(?:goleiro|zagueiro|lateral(?:-direito|-esquerdo| direito| esquerdo)?|volante|meia(?:-atacante)?|meio-campista|atacante|centroavante|ponta(?:-direita|-esquerda)?) ${PATRIA}(${NOMEP})`),
    new RegExp(`(?:contratação|chegada|compra|empréstimo|venda|saída|retorno|volta|transferência|ida) (?:de|do) ${PATRIA}(${NOMEP})`),
    new RegExp(`(?:por|com|comprar|contrata|contratar|anuncia|anunciar|oficializa|apresenta|sonda|monitora|mira|quer) (?:o )?${PATRIA}(${NOMEP})`),
    new RegExp(`(?:^|, )(${NOMEP}),? (?:assina|acerta|fecha|é anunciado|é apresentado|é oficializado|encaminha|negocia|aceita|fica perto)`),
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
  // "ex-Ceará" sozinho não entra: pode ser clube antigo, e quem decide é a matéria. Valem "Fulano, destaque do Ceará", "Fulano, meia de 20 anos do Ceará", "Fulano, contratado do Ceará"
  const ap = new RegExp(`${esc(nome)}, (?:destaque|joia|artilheiro|titular|contratado|vindo|${R_POSICAO}(?:-[a-z]+)?)(?: de \\d+ anos)?,? (?:do|da) ([A-ZÀ-Ö][${L}'’.-]+(?: [A-ZÀ-Ö][${L}'’.-]+){0,2})(?![${L}'’.-]| e |, [A-ZÀ-Ö])`);
  const m = titulo.match(re) || titulo.match(ap) || titulo.match(new RegExp(`junto (?:ao|à) ([A-ZÀ-Ö][${L}'’.-]+(?: [A-ZÀ-Ö][${L}'’.-]+){0,2})`));
  return m ? m[1] : null;
}

/** "é anunciado pelo Vila Nova", "assina com o Grêmio": o clube que vem depois do verbo é o destino, mesmo que outro apareça antes. */
export function destinoNoTitulo(titulo) {
  const m = /(?:anunciad|apresentad|oficializad|confirmad)[oa] (?:[a-zà-ÿ-]+ ){0,5}?(?:pelo|pela|do|da|no|na) (.+)$/.exec(titulo) || /(?:assina|fecha|acerta) (?:contrato )?com (?:o |a )?(.+)$/.exec(titulo)
    || /\b(?:saída|ida|venda|empréstimo|transferência|cessão)\b[^,;:]*? (?:ao|para o|para a|a) (.+)$/.exec(titulo) || /\b(?:de saída|rumo|a caminho|negociado|vendido|emprestado|cedido|para defender|para jogar|reforçar) (?:ao|para o|para a|do|no|o) (.+)$/.exec(titulo);
  if (!m) return null;
  const c = clubesNoTitulo('o ' + m[1]);
  return c.length && APELIDOS[c[0]].some(f => m[1].startsWith(f)) ? c[0] : null;
}

/** "Maílton" na manchete e "Mailton" no site são a mesma pessoa: a manchete passa a usar a grafia do site. */
export function acertarGrafia(titulo, nomes) {
  const semAc = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const base = semAc(titulo);
  if (base.length !== titulo.length) return titulo;
  let t = titulo;
  for (const n of nomes) {
    if (n.length < 6 || t.includes(n) || nomeIgualClube(n)) continue;
    const m = new RegExp(`(^|[^A-Za-z])${esc(semAc(n))}(?![A-Za-z])`).exec(base);
    if (m && semAc(n).length === n.length) { const i = m.index + m[1].length; t = t.slice(0, i) + n + t.slice(i + n.length); }
  }
  return t;
}

/**
 * Lê um negócio inteiro numa frase (manchete ou texto da matéria): jogador, destino e, se estiver escrita, a origem.
 * Não exige a origem: quem chama procura em outro lugar. Devolve {nome, fr, to, pos, elenco, novoClube}.
 */
export function lerNegocio(tit, { elencos, externos, ctx = [] }) {
  // "Fulano, ex-Vasco": o Vasco é passado, nunca o destino
  const todosClubes = clubesNoTitulo(tit), semEx = clubesNoTitulo(tit.replace(/\b[Ee]x-(?:[A-ZÀ-Ö][A-Za-zÀ-ÿ-]*(?: [A-ZÀ-Ö][A-Za-zÀ-ÿ-]*)?(?:, | e )?)+/g, ' '));
  let dest = destinoNoTitulo(tit), jog = jogadorDeElenco(tit, elencos, [...todosClubes, ...ctx], todosClubes);
  // "Volta Redonda negocia saída de Fulano ao Juventude": homônimo ou emprestado do elenco do próprio destino
  if (jog && dest === jog.clube && / /.test(jog.nome)) jog = { ...jog, emprestado: true };
  const clubes = semEx;
  let nome, fr, to, pos = posicaoDoTitulo(tit), novoClube = false;
  const fora = () => { const x = externoNoTitulo(tit, externos); if (x) return x; const d = clubeDesconhecido(tit, nome); if (d) novoClube = true; return d; };
  if (jog) {
    nome = jog.nome; fr = jog.clube; pos = pos || jog.pos;
    if (jog.emprestado) { const x = clubes.find(c => c !== fr) || externoNoTitulo(tit, externos) || clubeDesconhecido(tit.replace(/ (?:ao|para o) .*$/, ''), nome); return x ? { nome, fr: x, to: dest, pos, elenco: null, novoClube: false } : { nome, fr, to: null, pos, elenco: jog.clube, novoClube: false }; }
    to = (dest !== fr && dest) || clubes.find(x => x !== fr) || fora();
  } else {
    nome = jogadorDesconhecido(tit);
    to = dest || clubes[0] || (nome && todosClubes.length ? fora() : null);
    const o = nome && origemNoTitulo(tit, nome);
    if (o) {
      const idA = Object.entries(APELIDOS).find(([, f]) => f.some(x => nrm(x) === nrm(o)));
      fr = idA ? idA[0] : externos.find(x => nrm(x.replace(/ \(.*\)$/, '')) === nrm(o)) || o;
      if (fr === to) to = clubes.find(x => x !== fr) || fora();
    } else if (dest && nome && /\b(?:transferência|venda|saída|empréstimo|ida|cessão)(?: \S+)? d[eo] /.test(tit)) {
      // "Grêmio negocia transferência de Fulano para o Fortaleza": quem abre a manchete é quem vende
      const x = clubes.find(c => c !== dest) || externoNoTitulo(tit, externos); if (x && x !== dest) fr = x;
    }
  }
  return { nome, fr, to, pos, elenco: jog ? jog.clube : null, novoClube };
}

/** "Fulano, ex-Náutico" -> "Náutico". Com mais de um clube na lista não dá para saber qual é o último: null. */
export function exNoTitulo(titulo, nome) {
  const m = titulo.match(new RegExp(`${esc(nome)},? ex-([A-ZÀ-Ö][${L}'’-]+(?: [A-ZÀ-Ö][${L}'’-]+){0,2})(.*)$`));
  return m && !/^(?:,? e |, )[A-ZÀ-Ö]/.test(m[2]) ? m[1] : null;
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

// ---------- manchete com vários assuntos ----------
// "Palmeiras hoje: contratação de A encaminhada, limite de R$ 93 milhões por B, desistência de C e saída de D"
const R_GIRO = /\b(hoje|ultimas|mercado|noticias|giro|resumo|bastidores|plantao|boletim)\b/;
const R_APOSTO = /^(?:d[aeo]s? |ex-|que |para |pel[ao] |aos? |diz |segundo |por |com |como |mas |goleiro|zagueiro|lateral|volante|meia|meio-campista|atacante|centroavante|ponta|jogador|destaque|joia|cria|alvo|idolo)/;
/**
 * Manchete que lista três assuntos ou mais: fica só com o que cita o jogador, junto do nome do clube que abre a lista.
 * Assim o acerto (ou o valor) de um jogador não passa para outro. Manchete de um assunto só volta igual.
 */
export function recorte(titulo, jogador) {
  const formas = formasDoNome(jogador), cita = s => formas.some(f => temNome(s, f));
  const a = titulo.match(/^([^:;]{3,60}):\s+(.+)$/), b = titulo.match(/^(.+):\s+([^:;,]{3,60})$/);
  const [cab, corpo] = a && R_GIRO.test(nrm(a[1])) ? [a[1], a[2]] : b && R_GIRO.test(nrm(b[2])) ? [b[2], b[1]] : [];
  if (!corpo || cita(cab)) return titulo;
  const itens = [];
  for (const p of corpo.split(/[,;]\s+|\s+e\s+(?=[a-zà-ÿ\d])/)) {
    if (itens.length && R_APOSTO.test(nrm(p))) itens[itens.length - 1] += ', ' + p; else itens.push(p);
  }
  const dele = itens.filter(cita);
  return itens.length >= 3 && dele.length ? `${cab}: ${dele.join(', ')}` : titulo;
}

// ---------- leitura da manchete em relação à negociação ----------
const R_POSICAO = '(?:goleiro|zagueiro|lateral|volante|meia|meio-campista|atacante|centroavante|ponta|jogador)';
const marcar = (txt, formas, marca) => {
  for (const f of [...formas].sort((a, b) => b.length - a.length)) txt = txt.replace(new RegExp(`(^|[^${L}_])${esc(f)}(?![${L}_])`, 'g'), (m, a) => a + marca);
  return txt;
};
const nomeIgualClube = nome => Object.values(APELIDOS).flat().some(c => nrm(c) === nrm(nome));
/** Troca nomes por papéis: jog_ (jogador), dest_ (destino), orig_ (clube atual), outr_ (outro clube da Série A). */
function papeis(titulo, { jogador, fr, to, nome = x => x }) {
  let x = titulo;
  if (nomeIgualClube(jogador)) {
    // jogador com nome de clube ("Santos"): só vale com a posição colada ao nome
    x = x.replace(new RegExp(`(${R_POSICAO}) ${esc(jogador)}(?![${L}])`, 'gi'), '$1 jog_');
  } else x = marcar(x, formasDoNome(jogador), 'jog_');
  const formas = id => APELIDOS[id] || [nome(id), String(id).replace(/ \(.*\)$/, ''), ...(/^Internacional( \(|$)/.test(id) ? ['Inter'] : [])];
  // "Douglas Santos", "Nuno Santos": sobrenome colado a outro nome não é o clube
  x = x.replace(new RegExp(`([A-ZÀ-Ö][a-zà-ÿ]+) (Santos|Vitória|Bahia|Fortaleza)(?! Laguna)(?![${L}])`, 'g'), (m, a, b, i) => i === 0 || ehClube(a) || NAO_NOME.has(a) ? m : a + 'sobrenome');
  x = x.replace(/Santos Laguna/g, to === 'Santos Laguna' || nome(to) === 'Santos Laguna' ? 'dest_' : 'outroclube');
  x = marcar(marcar(x, formas(to), 'dest_'), formas(fr), 'orig_');
  for (const [id, f] of Object.entries(APELIDOS)) if (id !== to && id !== fr) x = marcar(x, f, 'outr_');
  return nrm(x).replace(/\s+/g, ' ');
}
const R_VERBO = /^(avalia|mira|negocia|sonda|busca|encaminha|anuncia|contrata|tenta|quer|cede|fecha|acerta|monitora|analisa|estuda|procura|oficializa|confirma|define|planeja|desiste|descarta|perde|libera|vende|recebe|insiste|prepara)/;
/** Fica com o pedaço da manchete que fala do jogador, sem o contexto ("após acordo com...", "além de..."). */
function trecho(x) {
  const lead = x.match(/^(apos|depois d[eao]|com|sem|de saida d[eao]|livre)\b[^,]*, (.*)$/);
  if (lead && /jog_/.test(lead[2])) x = lead[2];
  const cauda = x.match(/^(.*?)[,;]? (apos|depois d[eao]|antes d[eao])\b/);
  if (cauda && /jog_/.test(cauda[1]) && /dest_|outr_/.test(cauda[1])) x = cauda[1];
  const partes = []; let resto = x;
  for (;;) {
    const m = [...resto.matchAll(/(?:;|:|(?:,| e)(?= (?:(?:o |a )?(?:dest_|orig_|outr_) )?([a-z]+)))\s*/g)].find(k => !k[1] || R_VERBO.test(k[1]));
    if (!m) { partes.push(resto); break; }
    partes.push(resto.slice(0, m.index)); resto = resto.slice(m.index + m[0].length);
  }
  const com = partes.filter(p => /jog_/.test(p));
  if (com.length === 1 && partes.length > 1 && !/^\s*jog_/.test(com[0]) && nivel(com[0]) >= 0) return (/dest_|orig_|outr_/.test(com[0]) ? '' : (x.match(/^(?:o )?(dest_|orig_|outr_)/)?.[1] || '') + ' ') + com[0];
  return x;
}
const nivel = t => R3.test(t) ? 3 : R2.test(t) ? 2 : R1.test(t) ? 1 : R0.test(t) ? 0 : -1;

/**
 * O que a manchete diz sobre ESTA negociação (jogador, clube atual e destino), e não sobre outra coisa.
 * Devolve {st, fraco?, forma?} | {desmente:true} | {ignorar:motivo}. fraco: "contrata/fecha", que só vale assinado se a matéria confirmar.
 */
export function avaliar(titulo, neg, { estrito = false } = {}) {
  const bruto = papeis(recorte(semAspas(titulo), neg.jogador), neg);
  if (!/jog_/.test(bruto)) return { ignorar: 'o jogador não é o assunto da manchete' };
  if (/\b(longe d[eao]|sem acerto com|desist\w+ d[eao]) (o |a )?jog_,? [^;]*\bdest_ (mira|busca|quer|negocia|sonda|tenta|avalia|foca|parte|procura)/.test(bruto)) return { desmente: true };
  if (/\b(alem d[eao]|depois d[eao]|longe d[eao]|substitut\w+ (de|do|para)|reposicao (a|de|para)|no lugar de|em vez de|perda de) (o |a )?jog_,? ?(,|e |dest_|orig_|outr_)/.test(bruto)) return { ignorar: 'a manchete é sobre outro jogador' };
  // o destino aparece só como ex-clube, ou o jogador foi para outro lugar
  const outroLevou = /(anunciad|apresentad|confirmad|oficializad)\w+\b[^,;]{0,45} (por|pelo|pela|no|do|de|em) (o )?(outr_|novo clube|time da serie|clube)/.test(bruto) && !/(anunciad|apresentad|confirmad|oficializad)\w+\b[^,;]{0,45}dest_/.test(bruto)
    || /\bjog_[^,;]{0,12} (assina|assinou) (com|pelo|contrato com) (o )?outr_/.test(bruto)
    || /\boutr_ (anuncia|anunciou|oficializa|oficializou|apresenta|apresentou) [^,;]{0,45}jog_/.test(bruto);
  if (outroLevou) return { desmente: true, forma: 'outro' };
  if (!/dest_/.test(bruto)) return { ignorar: 'o destino não está na manchete' };
  // "fecha com adversário do Athletico-PR": o destino é o adversário, não o clube citado
  if (/\b(adversari[oa]|rival|concorrente|vizinho)s? d[eo]s? (?:o )?dest_/.test(bruto) && !/dest_.*dest_/.test(bruto)) return { ignorar: 'a manchete fala do rival do clube citado' };
  if (new RegExp(`jog_,? (?:${R_POSICAO} |destaque |joia |cria )?(?:d[oa]|que (?:esta|estava|joga) n[oa]) dest_`).test(bruto) && !/dest_.*dest_/.test(bruto)) return { ignorar: 'o destino aparece como clube atual do jogador' };
  const semEx = bruto.replace(/\b(perto|proximo|a um passo) de (deixar|sair|rescindir|se despedir)( d?[oa])?\b/g, ' ').replace(/\b(ex-|ex |despede\w* d[eao]s? |deixa\w* (o |a )?|passagens? (por|pelo) |cria d[eao] |revelado (por|pelo) )(?:(?:orig_|outr_|dest_)(?:, | e )?)+/g, ' ');
  if (/dest_/.test(bruto) && !/dest_/.test(semEx)) return { ignorar: 'o destino aparece só como ex-clube' };
  // acerto entre o jogador e o clube ATUAL (dívida, rescisão, briga na Justiça) não é acerto com o destino
  let x = semEx.replace(/\borig_ e jog_ [^,;]*\bacordo\b[^,;]*|\bacordo( \w+){0,2} (de|entre|com) jog_ (com|e) (o )?orig_|\borig_ [^,;]{0,25}acordo( \w+){0,2} com jog_[^,;]*|\bjog_ [^,;]{0,20}acordo( \w+){0,2} com (o )?orig_[^,;]*/g, ' jog_ ')
    .replace(/\bfora dos planos d[eao] orig_/g, ' ').replace(/\s+/g, ' ');
  // negociação nova: jogador e destino têm de estar na mesma parte da manchete
  if (estrito && !x.replace(/^\s*jog_\s*:/, 'jog_ ').split(/[;:]|, e | mas /).some(p => /jog_/.test(p) && /dest_/.test(p))) return { ignorar: 'jogador e destino em partes diferentes da manchete' };
  x = trecho(x);
  if (/\b(justica|juiz\w*|tribunal|trt\w*)\b/.test(x)) return { ignorar: 'notícia de Justiça, não de negociação' };
  x = semOficial(x);
  // quem vende é o clube atual: "Coritiba encaminha a venda de Fulano ao Vitória" não é o Coritiba comprando
  if (/\bdest_ (?:ja )?(?:(?:encaminh|acert|fech|negoci|conclu|defin|confirm|anunci|aceit|avanc|oficializ)\w+ (?:a |o |na |em )?(?:venda|saida)\b|vende(?:u|m)?\b|aceit\w+ (?:a )?(?:proposta|oferta) d[eo] orig_)/.test(x)) return { ignorar: 'quem vende é o clube apontado como destino', invertido: /orig_/.test(bruto) };
  // recuo
  if (/\bnao quer (?:ir para |jogar n?|defender )?(?:o |no )?dest_|\bdest_ (?:nao (?:vai|quer|pretende|tem interesse|negocia|ira)|desiste|sai da disputa|perde (?:jog_|a (?:disputa|corrida)))|\bjog_ (?:recusa|rejeita|diz nao)[^,;]{0,25}dest_|\b(?:interrompe|congela|suspende|encerra)\w* [^,;]{0,25}(?:por|com|de) jog_/.test(x)) return { desmente: true };
  if (/\b(descarta|nega|recusa)\w* (a |o |qualquer )?(venda|vender|liberar|emprestar|emprestimo|saida|negociar|perder)/.test(x)) return { ignorar: 'o clube atual resiste, mas a negociação não acabou' };
  if (/\b(descarta|descartou|descartam)\b/.test(x) && !/\bdescart\w+ (a |o |uma )?(contratacao|contratar|negociacao|jog_|investida|acordo|proposta|compra|chegada|interesse)/.test(x)) return { ignorar: 'descarta outra coisa' };
  if (/\brenova\w*\b/.test(x) && /dest_/.test(x) && !/orig_/.test(x)) return { ignorar: 'renovação com o próprio clube citado' };
  if (R_DESMENTE.test(x) && !R_NAO_DESMENTE.test(x)) return { desmente: true };
  if (R_AMBIGUO.test(x)) return { ignorar: 'manchete ambígua (recusa/impasse)' };
  // estágio
  let st = nivel(x), forma, fraco = false;
  if (/\boferecido (ao|a|para o) /.test(x) || /\bem pauta\b/.test(x)) { st = 0; forma = /oferecido/.test(x) ? 'oferecido' : undefined; }
  if (st < 0) return { ignorar: 'sem verbo de mercado sobre esta negociação' };
  if (st === 3 && /\bapresent\w+ (uma |nova |sua )?(proposta|oferta|documento\w*|projeto|interesse)/.test(x)) st = 1;
  // "perto de ser anunciado", sem outro verbo de anúncio: ainda é acerto
  if (st === 3 && nivel(x.replace(/\b(perto|proxim[oa]|a um passo|prestes) (de|a) (ser |se tornar )?(novo reforco|anunci\w+|oficializ\w+|apresent\w+|assin\w+|contrat\w+)/g, ' perto de ')) < 3) st = 2;
  // condição ou pedido "para assinar" não é assinatura nem acerto
  if (st >= 2 && /\b(exig\w+|condic\w+|pedid[oa]|pede|cobra\w*|quer) [^,;]{0,40}\bpara (assinar|acertar|fechar)\b/.test(x) && !/\b(encaminh|acerta|assina |anuncia)/.test(x)) st = 1;
  // pré-contrato em conversa, ainda sem acerto
  if (st === 2 && /\b(negocia\w*|avanc\w+|conversa\w*|oferec\w+|prop\w+|ofert\w+|tenta\w*|discut\w+)\b[^,;]{0,30}\bpre-contrato/.test(x) && !/\b(encaminh|acert|assin|aceit)/.test(x)) st = 1;
  if (st === 3 && /\b(perto de|proximo de|a um passo de|prestes a|deve|pode|prepara|vai|para|falta\w*)\b[^,;]{0,25}(anunci|assin|oficializ|contrat)/.test(x) && !/\b(anuncia|anunciou|anunciado|oficializa|oficializou|assina|assinou)\b/.test(x)) st = 2;
  if (st === 3 && !/\b(anunci(?:a|ou|am|ado|ada)|oficial\w*|assin(?:a|ou|am)|apresent\w+|confirmad\w+|confirma a (?:contratacao|chegada)|regulariz\w+|bid)\b/.test(x)) fraco = true;
  if (st === 2 && /\b(sinal verde|aval)\b[^,;]{0,25}\b(avaliar|analisar|buscar|negociar|ouvir|sondar)/.test(x)) st = 0;
  if (st === 2 && /\b(busca\w*|buscam|tentando|esperanca|espera\w*|quer\w*|caso|se|por um|falta de|sem) [^,;]{0,45}\b(acordo|acerto|acertar)/.test(x)) st = 1;
  // comprador aceita a condição do vendedor (troca, compensação): segue em negociação
  if (st === 2 && /\bdest_ (?:ja )?(?:aceit|top|concord)\w+ (?:a |o |os |as )?(?:condic|exigenc|pedid|termos|liberar|incluir|ceder|inclusao)/.test(x) && !/\b(encaminh|acert|exames)/.test(x)) st = 1;
  // só os clubes se acertaram: o jogador ainda precisa aceitar
  if (st === 2 && /\borig_ (ja )?(aceita|aceitou|libera|da aval)|\b(aval|sinal verde) d[eao] orig_/.test(x) && !/\b(encaminh|acert|perto de|exames)/.test(x)) { st = 1; forma = 'aceite'; }
  if (st >= 2 && /\b(mas|que|jog_|jogador|atacante)\b[^,;]{0,20}\b(ainda (avalia|nao|quer|pensa)|hesita|pede tempo|avalia)\b/.test(x)) st = 1;
  if (st >= 2 && R_CONDICIONAL.test(x)) st -= 1;
  else if (st === 1 && !forma && /\b(avalia|avaliam|estuda|estudam|cogita|analisa|planeja|prepara|pode|podera|deve|estaria)\b/.test(x)) st = 0;
  return { st, ...(fraco && st === 3 ? { fraco } : {}), ...(forma ? { forma } : {}) };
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
export function redigir({ st, desmente, jogador, de, para, titulo, forma, cautela }) {
  const t = nrm(titulo);
  const livre = de === SEM_CLUBE;
  if (semOrigemReal(de)) de = '';
  const v = valor(titulo);
  const emp = /\bemprestimo\b|\bemprestado\b/.test(t);
  const origem = de ? `, do ${de}` : livre ? ', que está sem clube' : '';
  let s;
  if (desmente) s = `A negociação de ${jogador} com o ${para} esfriou.`;
  else if (forma === 'oferecido' && st === 0) s = `${jogador}${origem ? origem + ',' : ''} foi oferecido ao ${para}.`;
  else if (forma === 'aceite' && st === 1 && de) s = `${de} aceita a proposta do ${para} por ${jogador}.`;
  else if (st === 0) s = `${para} tem interesse em ${jogador}${origem}.`;
  else if (st === 1) s = /\b(proposta|oferta|oferece|ofereceu|investida)\b/.test(t) ? `${para} fez proposta por ${jogador}${origem}.` : `${para} negocia a contratação de ${jogador}${origem}.`;
  else if (st === 2) s = /pre-contrato/.test(t) ? `${jogador} tem pré-contrato encaminhado com o ${para}.` : `${para} encaminha o acerto com ${jogador}${origem}.`;
  else s = `${jogador} é confirmado como reforço do ${para}.`;
  if (cautela && !desmente) s += ' O clube trata o assunto com cautela.';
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
