// Busca os resultados do Brasileirão e grava em dados/resultados.js, que o site lê na classificação e no simulador.
// Uso: node ferramentas/resultados/rodar.mjs   (roda na nuvem junto com o Radar automático)
// Fonte: placares públicos da ESPN, sem chave. Se ela falhar, o arquivo fica como estava.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, lerSite } from '../radar/site.mjs';
import { apurar, meses } from './motor.mjs';

const ARQ = path.join(RAIZ, 'dados', 'resultados.js');
const URL_MES = 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard?limit=100&dates=';
const INICIO = 'window.RESULTADOS=';

const antes = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8').trim().slice(INICIO.length).replace(/;$/, '')) : { now: 0, j: {} };
const agora = Date.now(), eventos = [];
for (const m of meses(agora)) {
  const r = await fetch(URL_MES + m, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`a fonte dos resultados respondeu ${r.status} em ${m}`);
  const { events } = await r.json();
  if (!Array.isArray(events)) throw new Error(`a fonte dos resultados mudou de formato em ${m}`);
  if (events.length >= 100) throw new Error(`a fonte cortou a lista de jogos de ${m}`);
  eventos.push(...events);
}
const { j, avisos } = apurar(eventos, lerSite().FX.map(f => f.k), antes.j, agora);
for (const a of avisos) console.log(`::warning::Resultados: ${a}`);
const muda = Object.keys({ ...antes.j, ...j }).filter(k => String(antes.j[k]) !== String(j[k]));
if (muda.length || !fs.existsSync(ARQ)) {
  fs.writeFileSync(ARQ, `${INICIO}${JSON.stringify({ now: agora, j })};\n`);
  for (const k of muda) console.log(`${k}: ${j[k] ? j[k].join(' x ') : 'retirado'}`);
}
console.log(`::notice::Resultados: ${eventos.length} jogos lidos na fonte, ${Object.keys(j).length} encerrados, ${muda.length} mudança(s).`);
