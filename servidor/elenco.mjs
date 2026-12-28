// Elenco das salas do Leilão. O Radar troca os times sozinho no site; daqui o servidor busca o arquivo publicado a cada
// 10 minutos e usa nas partidas que ainda vão começar, sem reiniciar. chapeu/dados.js é a reserva, se o site não responder.
import * as RESERVA from './chapeu/dados.js';

const CLUBES = Object.keys(RESERVA.CLUBES), ok = j => j && Number.isInteger(j.i) && j.i >= 0 && j.i < 1e6 && typeof j.n === 'string' && j.n.length > 0 && j.n.length < 60 && CLUBES.includes(j.c) && ['G', 'D', 'M', 'A'].includes(j.s) && typeof j.p === 'string' && j.p.length < 30 && j.a > 14 && j.a < 50 && Number.isInteger(j.o) && j.o >= 50 && j.o <= 95;
/** Lê o texto de dados.js como dados (nunca roda o que chega) e só aceita um elenco inteiro. */
export function lerElenco(tx) {
  const D = {}; for (const l of String(tx).split('\n')) { const m = l.match(/^export const (V|JOGADORES)=(.*);$/); if (m) D[m[1]] = JSON.parse(m[2]); }
  const {V, JOGADORES: J} = D, n = s => J.filter(j => j.s === s).length;
  if (!Number.isInteger(V) || !Array.isArray(J) || J.length > 3000 || !J.every(ok) || new Set(J.map(j => j.i)).size !== J.length || n('G') < 25 || n('D') < 110 || n('M') < 110 || n('A') < 90) throw new Error('elenco incompleto');
  return {V, JOGADORES: J};
}
export function criarElenco({url, buscar = fetch, cada = 10 * 60_000, diz = console.log} = {}) {
  let E = {V: RESERVA.V, JOGADORES: RESERVA.JOGADORES}, timer = null;
  async function olha() {
    try {
      const r = await buscar(url, {signal: AbortSignal.timeout(20_000), headers: {'user-agent': 'radar-servidor'}}); if (!r.ok) throw new Error('o site respondeu ' + r.status);
      const N = lerElenco(await r.text()); if (N.V > E.V) { E = N; diz(`Leilão: elenco ${N.V}, ${N.JOGADORES.length} jogadores`); }
      return true;
    } catch (e) { diz('Leilão: fico com o elenco que já tenho (' + e.message + ')'); return false; }
  }
  return {agora: () => E, olha, iniciar() { if (!url) return; olha(); timer = setInterval(olha, cada); timer.unref?.(); }, parar: () => clearInterval(timer)};
}
