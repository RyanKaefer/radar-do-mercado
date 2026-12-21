// Regras dos resultados do Brasileirão: transforma a resposta da fonte em placares da tabela do site.
// Sem rede e sem disco, para dar para testar (teste.mjs).

export const ANO = 2027;

// código do clube na ESPN → código no site
export const CLUBES = {
  819: 'fla', 874: 'cor', 2022: 'cru', 2026: 'sao', 2029: 'pal', 2674: 'san', 3445: 'flu', 3454: 'vas', 3456: 'cfc', 3457: 'vit',
  3458: 'cap', 6079: 'rbb', 6270: 'juv', 6272: 'for', 6273: 'gre', 7632: 'cam', 9169: 'mir', 9967: 'bah', 9973: 'vno', 18127: 'nov'
};

// Placar decidido fora de campo (W.O., tribunal) ou errado na fonte. Vale mais que a fonte. Ex.: 'fla-vas': [3, 0]
export const CORRECOES = {};

/** Meses que já podem ter jogo encerrado: '202701', '202702'... Antes da temporada só confere janeiro, para a falha aparecer cedo; para um mês depois do fim. */
export function meses(agora) {
  const d = new Date(agora), n = (d.getUTCFullYear() - ANO) * 12 + d.getUTCMonth() + 1;
  return n > 13 ? [] : Array.from({ length: Math.max(1, Math.min(n, 12)) }, (_, i) => `${ANO}${String(i + 1).padStart(2, '0')}`);
}

const gols = c => /^\d{1,2}$/.test(String(c?.score ?? '')) ? Number(c.score) : null;

/**
 * Junta os jogos da fonte com os placares já publicados.
 * Só entra jogo encerrado. Jogo que some da fonte fica como estava; jogo que volta a aparecer como não encerrado sai.
 */
export function apurar(eventos, tabela, antes = {}, agora = Date.now(), correcoes = CORRECOES) {
  const valida = new Set(tabela), fim = {}, aberto = new Set(), avisos = [];
  for (const e of eventos) {
    if (e?.season?.year !== ANO) continue;
    const comp = e.competitions?.[0], lado = l => comp?.competitors?.find(c => c.homeAway === l), H = lado('home'), A = lado('away');
    const h = CLUBES[H?.team?.id], a = CLUBES[A?.team?.id], k = `${h}-${a}`, st = (comp?.status || e.status)?.type;
    if (!valida.has(k)) { avisos.push(`jogo fora da tabela: ${e.name || e.id}`); continue; }
    if (!(st?.completed === true && st.name === 'STATUS_FULL_TIME')) {
      // adiado, em andamento, cancelado: ainda não vale
      if (st?.completed === true) avisos.push(`${k}: situação ${st.name}, conferir à mão`);
      aberto.add(k); continue;
    }
    const x = [gols(H), gols(A)];
    if (x.includes(null) || !(Date.parse(e.date) < agora)) { avisos.push(`${k}: encerrado sem placar ou com data errada`); continue; }
    if (fim[k] && String(fim[k]) !== String(x)) { avisos.push(`${k}: dois placares na fonte`); continue; }
    fim[k] = x;
  }
  const j = {};
  for (const k of tabela) {
    const x = correcoes[k] || fim[k] || (aberto.has(k) ? null : antes[k]);
    if (x) j[k] = x;
  }
  return { j, avisos };
}
