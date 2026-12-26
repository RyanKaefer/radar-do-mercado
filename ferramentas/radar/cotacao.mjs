// Cotação de fechamento do Banco Central (PTAX, venda), dia a dia, para a Calculadora do mercado.
// Cada negócio em moeda estrangeira vale a cotação do dia em que foi acertado e não muda depois.
// Sem chave e sem custo. Se o Banco Central não responder ou vier número estranho, fica o que já estava guardado.
const MOEDAS = ['EUR', 'USD', 'GBP'];   // ordem gravada em auto.cots: { 'AAAA-MM-DD': [euro, dólar, libra] }
const INICIO = Date.UTC(2026, 10, 1);   // começo da janela para 2027
const LIMITE = 0.15;                    // variação maior que isso entre dias vizinhos é tratada como erro da fonte
const DIA = 86400000;

const dataBC = ms => { const d = new Date(ms); return `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}-${d.getUTCFullYear()}`; };
export const urlBC = (moeda, de, ate) => `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@m,dataInicial=@i,dataFinalCotacao=@f)?@m='${moeda}'&@i='${dataBC(de)}'&@f='${dataBC(ate)}'&$format=json`;

/** listas = [linhas do euro, do dólar, da libra]. Devolve só os dias novos com fechamento das três moedas; dia já guardado não muda. */
export function diasNovos(listas, hist = {}) {
  const dias = {};
  listas.forEach((L, i) => { for (const x of L || []) if (x.tipoBoletim === 'Fechamento' && x.cotacaoVenda > 0) (dias[String(x.dataHoraCotacao).slice(0, 10)] ||= [])[i] = x.cotacaoVenda; });
  const tudo = { ...hist }, novos = {};
  for (const d of Object.keys(dias).sort()) {
    if (hist[d] || !/^\d{4}-\d\d-\d\d$/.test(d) || !MOEDAS.every((_, i) => dias[d][i] > 0)) continue;
    const ant = Object.keys(tudo).filter(k => k < d).sort().pop();
    if (ant && Date.parse(d) - Date.parse(ant) < 30 * DIA && dias[d].some((v, i) => Math.abs(v / tudo[ant][i] - 1) > LIMITE)) continue;
    tudo[d] = novos[d] = dias[d];
  }
  return novos;
}

export async function buscarCotacoes(hist, agora, baixar) {
  const ultima = Object.keys(hist || {}).sort().pop();
  const de = ultima ? Date.parse(ultima) - 5 * DIA : INICIO;
  const listas = await Promise.all(MOEDAS.map(async m => JSON.parse(await baixar(urlBC(m, de, agora), { ms: 12000 })).value));
  return diasNovos(listas, hist);
}

/** Dia do acerto de cada negociação, para travar a cotação. Quem deixou de ter acerto perde a trava. */
export const travas = R => Object.fromEntries(R.filter(r => r.st >= 2 && r.ac).map(r => [r.k + '>' + r.to, r.ac]));
