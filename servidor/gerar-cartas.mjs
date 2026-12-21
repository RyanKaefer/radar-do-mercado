// Tira do index.html só os números das cartas do Diretor de Futebol (quanto cada escolha mexe) e grava em
// diretor-cartas.json, que o servidor usa para conduzir as partidas que valem para o ranking.
// Rode sempre que mudar uma carta do jogo: node servidor/gerar-cartas.mjs

import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const ARQUIVO = new URL('./diretor-cartas.json', import.meta.url);

export function lerCartas(html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')) {
  const m = /^const DJC=(\{\r?\n[\s\S]*?\r?\n\});\r?$/m.exec(html);
  if (!m) throw new Error('Não achei as cartas (const DJC) no index.html.');
  const cartas = new Function(`return ${m[1]}`)();
  const saida = o => ({e: o.e, ...(o.nx ? {nx: o.nx} : {})});
  const lado = o => ({...saida(o), ...(o.alt ? {p: o.p, alt: saida(o.alt)} : {})});
  return Object.fromEntries(Object.entries(cartas).map(([k, c]) => [k, {...(c.x ? {x: 1} : {}), l: lado(c.l), r: lado(c.r)}]));
}
export const emTexto = c => '{\n' + Object.entries(c).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const c = lerCartas();
  writeFileSync(ARQUIVO, emTexto(c));
  console.log(`${Object.keys(c).length} cartas gravadas.`);
}
