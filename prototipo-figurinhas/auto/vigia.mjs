// De hora em hora: lê o feed público dos canais (sem chave e sem busca) e guarda os vídeos de jogos do Brasileirão.
// O feed só traz os 15 últimos vídeos de cada canal; por isso ele precisa rodar durante a rodada, não só no fim.
// Uso: node auto/vigia.mjs [ARQUIVO]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANAIS, citaDois } from './regras.mjs';
import { T } from '../momentos.mjs';
const ARQ = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), 'videos.json'), V = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : [];
const tem = new Set(V.map(v => v.v)), pega = (e, t) => (e.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1] || '', texto = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
let lidos = 0, novos = 0; const falhas = [];
for (const [id, [canal]] of Object.entries(CANAIS)) {
  const r = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + id, { signal: AbortSignal.timeout(20000) }).catch(e => ({ status: e.message }));
  if (r.status !== 200) { falhas.push(`${canal} (${r.status})`); continue; }
  for (const e of (await r.text()).split('<entry>').slice(1)) { lidos++; const v = pega(e, 'yt:videoId'), tt = texto(pega(e, 'title')); if (v && !tem.has(v) && citaDois(tt, T)) { tem.add(v); novos++; V.push({ v, canal, tt, quando: pega(e, 'published') }); } }
  await new Promise(r => setTimeout(r, 300));
}
if (falhas.length === Object.keys(CANAIS).length) throw new Error('nenhum canal respondeu: ' + falhas[0]);
const velho = Date.now() - 45 * 864e5; fs.writeFileSync(ARQ, JSON.stringify(V.filter(v => Date.parse(v.quando) > velho), null, 1));
console.log(`${lidos} vídeos lidos em ${Object.keys(CANAIS).length - falhas.length} canais, ${novos} de jogo guardados.${falhas.length ? ' Sem resposta: ' + falhas.join(', ') : ''}`);
