// O motor do Leilão do Brasileirão é o mesmo no navegador e na sala online. O Railway só recebe a pasta servidor/, então
// as regras vão copiadas para cá. Rode sempre que mudar motor.js ou bots.js: node servidor/copiar-chapeu.mjs
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const REGRAS = ['motor.js', 'bots.js'], ARQS = [...REGRAS, 'dados.js']; // dados.js é só a reserva: o elenco em dia vem do site (elenco.mjs)
export const origem = f => new URL('../prototipo-leilao/' + f, import.meta.url), copia = f => new URL('./chapeu/' + f, import.meta.url);
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(new URL('./chapeu/', import.meta.url), {recursive: true});
  for (const f of ARQS) writeFileSync(copia(f), readFileSync(origem(f), 'utf8').replace(/\r\n/g, '\n'));
  console.log('Regras do Leilão do Brasileirão copiadas:', ARQS.join(', '));
}
