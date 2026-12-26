// Cotação de fechamento do Banco Central (PTAX, venda) para a Calculadora do mercado.
// Sem chave e sem custo. Se o Banco Central não responder ou vier número estranho, fica a última cotação boa.
const MOEDAS = { '€': 'EUR', 'US$': 'USD', '£': 'GBP' };
const LIMITE = 0.15;   // variação maior que isso entre duas cotações seguidas é tratada como erro da fonte

const dataBC = d => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}-${d.getUTCFullYear()}`;
export const urlBC = (moeda, agora) => `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@m,dataInicial=@i,dataFinalCotacao=@f)?@m='${moeda}'&@i='${dataBC(new Date(agora - 12 * 86400000))}'&@f='${dataBC(new Date(agora))}'&$format=json`;

/** listas = {'€': [linhas do BC], ...}. Usa o dia mais recente com fechamento das três moedas. Devolve {d, '€', 'US$', '£'} ou null. */
export function escolherCotacao(listas, atual) {
  const dias = {};
  for (const m of Object.keys(MOEDAS)) for (const x of listas[m] || []) {
    if (x.tipoBoletim !== 'Fechamento' || !(x.cotacaoVenda > 0)) continue;
    (dias[String(x.dataHoraCotacao).slice(0, 10)] ||= {})[m] = Math.round(x.cotacaoVenda * 100) / 100;
  }
  const d = Object.keys(dias).filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && Object.keys(MOEDAS).every(m => dias[k][m] > 0)).sort().pop();
  if (!d || atual && d <= atual.d) return null;
  // depois de um mês sem cotação nova, a comparação já não diz nada
  if (atual && Date.parse(d) - Date.parse(atual.d) < 30 * 86400000 && Object.keys(MOEDAS).some(m => atual[m] > 0 && Math.abs(dias[d][m] / atual[m] - 1) > LIMITE)) return null;
  return { d, ...dias[d] };
}

export async function buscarCotacao(atual, agora, baixar) {
  const pares = await Promise.all(Object.entries(MOEDAS).map(async ([m, cod]) => [m, JSON.parse(await baixar(urlBC(cod, agora), { ms: 10000 })).value]));
  return escolherCotacao(Object.fromEntries(pares), atual);
}
