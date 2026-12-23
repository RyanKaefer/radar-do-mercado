// Quanto tempo leva para completar o álbum: node simular-figurinhas.mjs
// Rode depois de mexer em REGRAS, NIVEIS ou CHANCES. Usa o sorteio de verdade.
import {CLUBES, NIVEIS, REGRAS, abrir, colar, entrar, novoAlbum, rodadaNova, trocar} from './figurinhas.mjs';

// Dias entre uma rodada e a seguinte na tabela básica de 2027 da CBF. A última fica como uma semana.
const DIAS = [7, 7, 7, 21, 4, 7, 10, 4, 7, 7, 7, 7, 7, 7, 7, 7, 7, 10, 42, 4, 3, 4, 7, 10, 7, 4, 7, 7, 17, 4, 7, 7, 3, 7, 18, 7, 3, 7];
const dia = d => new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10), clubes = CLUBES.map(c => 'c-' + c);
const rodada = r => Array.from({length: 10}, (_, i) => `${r}-${i + 1}`), meio = l => l.sort((a, b) => a - b)[l.length >> 1], pc = l => Math.round(l.reduce((a, b) => a + b, 0) / l.length * 100) + '%';
/** Abre e troca tudo o que tem. Devolve as páginas que ficaram completas. */
function gasta(a, cat) { const cheias = []; do { while (a.pk) abrir(a, cat); cheias.push(...colar(a, Object.keys(a.f), cat.paginas)); } while (a.pk || trocar(a)); return cheias; }

console.log(JSON.stringify(REGRAS), JSON.stringify(NIVEIS));
for (const [quem, extras] of [['só entra no site', 0], ['ganha um jogo por dia', 1], ['ganha os dois jogos', 2]]) {
  const dias = [], um = [], sete = [], cheia = {curta: [], semana: [], longa: []}, faltou = [];
  for (let n = 0; n < 300; n++) {
    const a = novoAlbum(dia(0)), cat = {abertas: [], paginas: {c: clubes}}; let fez = 0;
    for (let d = 0; d < 7 || (!fez && d < 400); d++) { entrar(a, dia(d)); a.pk += extras; if (gasta(a, cat).length) fez = d + 1; if (d === 0) um.push(Object.keys(a.f).length); if (d === 6) sete.push(Object.keys(a.f).length); }
    dias.push(fez || 400);
  }
  for (let n = 0; n < 50; n++) {
    const a = novoAlbum(dia(0)); let d = 1, ab = []; a.pk = 0;
    const fecha = q => { cheia[q.g < 5 ? 'curta' : q.g > 10 ? 'longa' : 'semana'].push(q.ids.every(id => a.f[id]) ? 1 : 0); faltou.push(q.ids.filter(id => !a.f[id]).length); };
    DIAS.forEach((g, i) => {
      const r = i + 1; ab.push({r, ids: rodada(r), g, ate: d + REGRAS.fica});
      rodadaNova(a, r); a.pk++;                              // o pacote do voto
      for (let k = 0; k < g; k++) {
        ab = ab.filter(q => q.r === r || q.ate > d || fecha(q));
        entrar(a, dia(d++)); a.pk += extras; gasta(a, {abertas: ab, paginas: {c: clubes, ...Object.fromEntries(ab.map(q => [q.r, q.ids]))}});
      }
    });
    ab.forEach(fecha);
  }
  const m = l => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
  console.log(`${quem}: 1º dia ${m(um)} dos 20 clubes; 1 semana ${m(sete)}; página dos clubes: metade em ${meio(dias)} dias\n   página da rodada completa antes de fechar: com outra 3 ou 4 dias depois ${pc(cheia.curta)}, de uma semana ${pc(cheia.semana)}, longas ${pc(cheia.longa)}; faltam em média ${m(faltou)} de 10`);
}
