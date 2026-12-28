// O elenco vivo: quem está com a página aberta desde antes de uma contratação recebe o jogador novo quando a sala começa outra partida.
import * as D from './dados.js';

export const {CLUBES, JOGADORES} = D, JOG = Object.fromEntries([...D.JOGADORES, ...D.SAIRAM].map(j => [j.i, j]));
let v = D.V, vez = 0;
export const versao = () => v;
/** Busca no site um elenco que seja pelo menos da versão pedida e troca os dados aqui mesmo, sem recarregar a página. */
export async function renova(quer) {
  const N = await import(`./dados.js?v=${quer}.${vez++}`); if (!(N.V >= quer)) throw new Error('elenco novo ainda não publicado');
  for (const c in N.CLUBES) Object.assign(CLUBES[c], N.CLUBES[c]);
  for (const j of [...N.JOGADORES, ...N.SAIRAM]) Object.assign(JOG[j.i] ||= {}, j);
  JOGADORES.splice(0, Infinity, ...N.JOGADORES.map(j => JOG[j.i])); v = N.V;
}
