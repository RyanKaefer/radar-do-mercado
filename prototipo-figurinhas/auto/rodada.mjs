// Quando uma rodada do Brasileirão termina, monta sozinho o rascunho das figurinhas dela. Nada vai ao ar aqui:
// o rascunho fica em auto/rascunhos/, o servidor busca e ele espera a aprovação em aprovar.html.
// Uso: node auto/rodada.mjs                                  (procura rodada de 2027 que terminou e ainda não tem rascunho)
//      node auto/rodada.mjs --teste LANCES.json VIDEOS.json RODADA PASTA   (refaz uma rodada antiga, para testar)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lerSite } from '../../ferramentas/radar/site.mjs';
import { ANO, CLUBES, meses } from '../../ferramentas/resultados/motor.mjs';
import { T, rodada } from '../momentos.mjs';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAS = path.join(AQUI, 'rascunhos'), MODELO = process.env.MODELO_RECORTE || path.join(os.homedir(), '.u2net', 'birefnet-general.onnx');
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1', HORA = 36e5;
const pede = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`a ESPN respondeu ${r.status}`); return r.json(); };
const roda = (c, a) => new Promise((ok, erro) => spawn(c, a, { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf8' } }).on('error', erro).on('close', n => n ? erro(new Error(`${path.basename(a[0])} falhou`)) : ok()));

/** Rodada pronta: todos os jogos encerrados, ou no máximo dois adiados e dois dias desde o último jogo. Sempre 6 horas depois do último, para dar tempo de saírem os vídeos. */
export function pronta(jogos, agora) {
  const fim = jogos.filter(j => j.fim), ult = Math.max(...fim.map(j => Date.parse(j.data) + 2 * HORA)); if (fim.length < 8) return false;
  return agora - ult >= (fim.length === jogos.length ? 6 : 48) * HORA;
}
/** Gols e expulsões de um jogo, na ordem em que saíram. */
export async function detalhe(e, fonte = pede) {
  const s = await fonte(`${ESPN}/summary?event=${e.id}`), c = e.competitions[0].competitors, H = c.find(x => x.homeAway === 'home'), A = c.find(x => x.homeAway === 'away'), ke = s.keyEvents || [];
  const quem = k => String(k.team?.id) === String(H.team.id) ? 'h' : 'a', ev = k => ({ t: quem(k), min: k.clock?.displayValue, jog: k.participants?.[0]?.athlete?.displayName || '' });
  return { h: CLUBES[H.team.id], a: CLUBES[A.team.id], gh: +H.score, ga: +A.score, data: e.date, gols: ke.filter(k => k.scoringPlay).map(k => ({ ...ev(k), pen: /penalty/i.test(k.type?.text || ''), contra: /own goal/i.test(k.type?.text || '') })), verm: ke.filter(k => /red card/i.test(k.type?.text || '')).map(ev) };
}
/** Acha a primeira rodada encerrada sem rascunho. fonte e agora só mudam nos testes. */
export async function procura(agora = Date.now(), fonte = pede) {
  const ev = {}; for (const m of meses(agora)) for (const e of (await fonte(`${ESPN}/scoreboard?limit=100&dates=${m}`)).events || []) { if (e.season?.year !== ANO) continue; const c = e.competitions[0].competitors, t = l => CLUBES[c.find(x => x.homeAway === l).team.id]; ev[`${t('home')}-${t('away')}`] = e; }
  const FX = lerSite().FX;
  for (let r = 1; r <= 38; r++) {
    if (fs.existsSync(path.join(RAS, r + '.json'))) continue;
    const L = FX.filter(f => f.r === r).map(f => ({ k: f.k, e: ev[f.k], data: ev[f.k]?.date, fim: ev[f.k]?.status?.type?.name === 'STATUS_FULL_TIME' }));
    if (L.length && pronta(L, agora)) { const J = []; for (const x of L.filter(x => x.fim)) J.push(await detalhe(x.e, fonte)); return { r, M: rodada(r, J) }; }
  }
  return null;
}
async function monta({ r, M }, videos, pasta) {
  fs.mkdirSync(pasta, { recursive: true }); fs.mkdirSync(RAS, { recursive: true }); const lances = path.join(pasta, 'lances.json'); fs.writeFileSync(lances, JSON.stringify({ T, M }));
  await roda(process.execPath, [path.join(AQUI, 'candidatas.mjs'), lances, videos, pasta]);
  if (!M.every(m => fs.existsSync(path.join(pasta, `opcoes-${m.id}.json`)))) await roda(process.env.PYTHON || "python", [path.join(AQUI, "escolher.py"), pasta, MODELO]);   // um processo só: o modelo ocupa vários GB de memória
  const op = {}, mascaras = {}, foto = JSON.parse(fs.readFileSync(path.join(pasta, 'candidatas.json'), 'utf8'));
  for (const m of M) op[m.id] = JSON.parse(fs.readFileSync(path.join(pasta, `opcoes-${m.id}.json`), 'utf8')).map((o, i) => { mascaras[`${m.id}~${i}`] = o.mascara; const { mascara, det, arq, ...resto } = o; return { ...resto, autor: !!foto.find(q => q.id === m.id).fotos.find(q => q.arq === arq)?.autor }; });
  // O servidor do Radar lê estes dois arquivos do repositório, guarda o rascunho e avisa o dono (servidor/figurinhas.mjs).
  fs.writeFileSync(path.join(RAS, r + '.json'), JSON.stringify({ r, feito: new Date().toISOString(), M, op, mascaras }));
  fs.writeFileSync(path.join(RAS, 'lista.json'), JSON.stringify(fs.readdirSync(RAS).map(a => +(a.match(/^(\d+)\.json$/) || [])[1]).filter(Boolean).sort((a, b) => a - b)));
  const sem = M.filter(m => !op[m.id].length); console.log(`Rodada ${r}: ${M.length} figurinhas em rascunho, esperando aprovação.${sem.length ? ' Sem imagem boa: ' + sem.map(m => m.id).join(', ') : ''}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [modo, lances, videos, r, pasta] = process.argv.slice(2);
  if (modo === '--teste') await monta({ r: +r, M: JSON.parse(fs.readFileSync(lances, 'utf8')).M }, videos, pasta);
  else if (modo === '--ver') { const p = await procura(); console.log('rodada=' + (p ? p.r : '')); }   // só responde se há rodada para montar
  else { const p = await procura(); if (p) await monta(p, path.join(AQUI, 'videos.json'), path.join(os.tmpdir(), 'figurinhas-' + p.r)); else console.log('Nenhuma rodada terminou desde a última vez.'); }
}
