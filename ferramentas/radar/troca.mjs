// Troca de jogadores: o clube que vende pede (ou recebe) um atleta do comprador para liberar o jogador negociado.
// Lê a manchete e a matéria de uma negociação que já está no site e acha o outro jogador envolvido.
// Regras puras, sem IA de terceiros. Uma troca citada vale no máximo "negociação": acerto só com notícia própria.
import { nrm, formasDoNome, posicaoDoTitulo } from './motor.mjs';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const L = 'A-Za-zÀ-ÖØ-öø-ÿ';
const POS = '(?:goleiro|zagueiro|lateral(?:[- ](?:direito|esquerdo))?|volante|meia(?:-atacante)?|meio-campista|atacante|centroavante|ponta)';

/** A manchete sugere troca, condição ou compensação? Só serve para decidir abrir a matéria. */
export const pareceTroca = titulo => /\b(troca|em troca|contrapartida|compensacao|exige|exigencia|exigiu|condicao|condiciona|moeda de troca|pede (?:o |um |a )?(?:jogador|jovem|joia|lateral|zagueiro|volante|meia|atacante|goleiro|inclusao)|(?:aceita|topa) (?:liberar|incluir|ceder|condicao|exigencia|pedido)|inclui\w*|incluir|inclusao|envolve\w*|envolvendo)\b/.test(nrm(titulo));

const R_PEDE = /\b(ped(?:e|iu|em|iram)|exig(?:e|iu|em|iram)|solicit\w+|quer|receber|recebe|recebera|inclu\w+|envolv\w+|ced(?:e|er|eu)|oferec\w+|libera\w*)\b[^.;]{0,60}\btroc_/;
const R_CONTEXTO = /\b(troca|liberar|liberacao|inclu\w+|envolv\w+|contrapartida|compensacao|condicao|parte d[ao] (?:negoc\w+|acordo|pagamento)|na (?:negociacao|operacao))\b/;
const R_NA_TROCA = /\btroc_[^.;]{0,50}\b(em troca|na troca|entra\w* n[ao] (?:troca|negocio|negociacao|operacao)|como (?:parte|moeda)|inclu[ií]d\w+|envolvid\w+)\b/;
const R_OS_DOIS = /\b(troca|condic\w+|exigencia\w*|pedido)\b[^.;]{0,40}\b(jog_ e (?:o |a )?troc_|troc_ e (?:o |a )?jog_|(?:entre|de) troc_ (?:e|por) (?:o )?jog_|(?:entre|de) jog_ (?:e|por) (?:o )?troc_)/;
const R_NEGA = /\b(nao|nega\w*|descart\w+|recus\w+|rejeit\w+|sem (?:incluir|envolver)|fora d[ao] (?:troca|negoci\w+|operacao))\b/;
const R_ACEITA = /\b(aceit(?:a|ou|am|aram)|concord(?:a|ou|aram)|topa|topou)\b[^.;]{0,45}\b(condic\w+|termos|pedido|exigencia\w*|inclu\w+|liberar|ceder|modelo|troca)\b/;
const R_JOGADOR_ACEITA = /\b(jog_|troc_|jogador|atleta|atacante|lateral|zagueiro|volante|meia|goleiro) (?:ja |tambem )?(?:aceit|concord|top)/;
const R_FALTA_JOGADOR = /\b(?:jog_|jogador|atleta|atacante|zagueiro|lateral|volante|meia|goleiro)\b[^.;]{0,40}\b(?:pediu (?:alguns dias|(?:um )?tempo|prazo)|ainda (?:nao (?:deu|respondeu|decidiu)|precisa (?:responder|decidir)))|\bdepende\w*[^.;]{0,25} d[aeo] (?:uma )?(?:decisao|resposta|definicao|sim)\b/;

/** Troca o nome por uma marca. Nome de uma palavra só vale com a posição colada antes ("lateral Marlon"). */
function marcarJogador(frase, nome) {
  const re = / /.test(nome)
    ? new RegExp(`(^|[^${L}])${esc(nome)}(?! (?:de |da |do )?[A-ZÀ-Ö])(?![${L}])`, 'g')
    : new RegExp(`(\\b${POS} )${esc(nome)}(?! [A-ZÀ-Ö])(?![${L}])`, 'g');
  return frase.replace(re, (m, a) => a + 'troc_');
}

/**
 * Procura a troca nas frases (manchete primeiro). neg = {jogador, elenco: [[nome, letra], ...] do clube comprador}.
 * Devolve {nome, letra, pos, aceita, falta} ou null. Dois nomes possíveis ou recusa: null, não arrisco.
 */
export function acharTroca(frases, { jogador, elenco }) {
  const marcaJog = f => formasDoNome(jogador).sort((a, b) => b.length - a.length).reduce((t, n) => t.replace(new RegExp(`(^|[^${L}])${esc(n)}(?![${L}])`, 'g'), (m, a) => a + 'jog_'), f);
  const F = frases.map(marcaJog);
  if (!F.some(f => /jog_/.test(f))) return null;
  const achados = [];
  for (const [nome, letra] of elenco || []) {
    if (!nome || formasDoNome(jogador).includes(nome)) continue;
    let sim = 0, nao = 0, pos = '';
    for (const f of F) {
      const m = marcarJogador(f, nome);
      if (!/troc_/.test(m)) continue;
      const t = nrm(m);
      const p = t.match(new RegExp(`(${POS}) troc_`));
      if (p && !pos) pos = posicaoDoTitulo(p[1]);
      if (!(R_PEDE.test(t) && R_CONTEXTO.test(t)) && !R_NA_TROCA.test(t) && !R_OS_DOIS.test(t)) continue;
      if (R_NEGA.test(t)) nao++; else sim++;
    }
    if (sim && !nao) achados.push({ nome, letra, pos });
  }
  if (achados.length !== 1) return null;
  const T = F.map(f => nrm(marcarJogador(f, achados[0].nome)));
  return {
    ...achados[0],
    aceita: T.some(t => R_ACEITA.test(t) && !R_JOGADOR_ACEITA.test(t) && !R_NEGA.test(t)),
    falta: T.some(t => R_FALTA_JOGADOR.test(t))
  };
}

/** Textos dos dois cards: o do jogador negociado e o do que entra na troca. */
export function redigirTroca({ jogador, outro, de, para, aceita, falta }) {
  const fim = falta ? ` Falta a resposta de ${jogador}.` : '';
  return {
    principal: `${de} pede ${outro} para liberar ${jogador}${aceita ? `, e o ${para} aceita` : ''}.${fim}`,
    outro: `${de} pede ${outro}, do ${para}, em troca de ${jogador}.${aceita ? ` O ${para} aceita.` : ''}${fim}`
  };
}
