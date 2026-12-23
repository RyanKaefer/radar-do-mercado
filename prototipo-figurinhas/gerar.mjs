// Transforma os jogos reais (jogos.json) em figurinhas de momento, por regra, e grava dados.js.
// Só usa o que está nos dados: placar, autor, minuto, pênalti, gol contra e expulsão. Nada é inventado.
// Uso: node gerar.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { T, SERIE_A27, rodada } from './momentos.mjs';
const J = JSON.parse(fs.readFileSync('jogos.json', 'utf8'));

// As últimas quatro rodadas: cada uma tem 20 times diferentes (há jogos adiantados e adiados, por isso não basta a data).
const R = { 38: [], 37: [], 36: [], 35: [] };
for (const g of [...J].reverse()) { const r = [38, 37, 36, 35].find(n => !R[n].some(x => [x.h, x.a].some(t => t === g.h || t === g.a))); if (r && R[r].length < 10) R[r].push(g); }
for (const n in R) { assert.equal(new Set(R[n].flatMap(g => [g.h, g.a])).size, 20, 'rodada ' + n); R[n].reverse(); }

const M = [38, 37, 36, 35].flatMap(n => rodada(n, R[n], n < 38));
fs.writeFileSync('dados.js', '// Gerado por gerar.mjs a partir de jogos.json (ESPN). Não editar à mão.\nwindow.FIG=' + JSON.stringify({ T, serieA: SERIE_A27, M }) + ';\n');
for (const m of M) console.log(m.id.padEnd(6), String(m.peso).padStart(3), m.k.padEnd(8), (m.lance ? '★ ' : '  ') + m.tt, '|', m.quem, '|', m.sub, '|', m.tx);
