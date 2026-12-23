// Baixa os quadros candidatos de cada jogo da rodada, a partir dos vídeos que o vigia guardou.
// Uso: node auto/candidatas.mjs LANCES.json VIDEOS.json PASTA
import fs from 'node:fs';
import path from 'node:path';
import { CANAIS, doJogo, limpo } from './regras.mjs';
const [lances, videos, pasta] = process.argv.slice(2), { T, M } = JSON.parse(fs.readFileSync(lances, 'utf8')), V = JSON.parse(fs.readFileSync(videos, 'utf8'));
const NOTA = Object.fromEntries(Object.values(CANAIS).map(([n, k]) => [limpo(n), k]));
async function baixa(u, arq) { if (fs.existsSync(arq)) return true; const r = await fetch(u, { signal: AbortSignal.timeout(20000) }).catch(() => null); if (!r?.ok) return false; const b = Buffer.from(await r.arrayBuffer()); if (b.length < 15000) return false; fs.writeFileSync(arq, b); return true; }
fs.mkdirSync(pasta, { recursive: true }); const saida = [];
for (const g of M) {
  const vids = V.map(v => ({ ...v, ...doJogo(g, v.tt, v.canal, v.quando, T, NOTA[limpo(v.canal)] || 0) })).filter(v => v.nota !== undefined).sort((a, b) => b.nota - a.nota).slice(0, 12), fotos = [];
  await Promise.all(vids.flatMap(v => ['maxresdefault', 'maxres1', 'maxres2', 'maxres3'].map(async q => { const arq = `${v.v}_${q}.jpg`; if (await baixa(`https://i.ytimg.com/vi/${v.v}/${q}.jpg`, path.join(pasta, arq))) fotos.push({ arq, v: v.v, q, cr: v.canal, nota: v.nota, autor: v.autor }); })));
  saida.push({ ...g, fotos }); console.log(g.id, `${g.h} ${g.gh}x${g.ga} ${g.a}`, '|', g.tt, '|', g.quem, `| ${vids.length} vídeos, ${fotos.length} imagens |`, vids.map(v => v.canal + (v.autor ? '*' : '')).join(', '));
}
fs.writeFileSync(path.join(pasta, 'candidatas.json'), JSON.stringify(saida, null, 1));
