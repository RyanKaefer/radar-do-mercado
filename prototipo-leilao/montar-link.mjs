// Junta o jogo e só as imagens que ele usa numa pasta: node montar-link.mjs <destino>
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; 
const aqui = path.dirname(fileURLToPath(import.meta.url)), raiz = path.dirname(aqui), out = path.resolve(process.argv[2]);
fs.mkdirSync(path.join(out, 'marca'), {recursive: true}); fs.copyFileSync(path.join(raiz, 'marca/favicon.svg'), path.join(out, 'marca/favicon.svg'));
for (const d of ['img', 'modelos', 'sons']) fs.cpSync(path.join(aqui, d), path.join(out, d), {recursive: true});
for (const f of ['motor.js', 'bots.js', 'dados.js', 'elenco.js', 'online.js', 'campo3d.js', 'perto.js', 'modelos.js', 'som.js', 'estilo.css']) fs.copyFileSync(path.join(aqui, f), path.join(out, f));
fs.writeFileSync(path.join(out, 'tela.js'), fs.readFileSync(path.join(aqui, 'tela.js'), 'utf8').replaceAll('href="../"', 'href="https://radardobrasileirao.com.br/"').replaceAll('../', './'));
fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(aqui, 'index.html'), 'utf8')
  .replace('href="../" aria-label="Voltar ao', 'href="https://radardobrasileirao.com.br/" target="_blank" rel="noopener" aria-label="Abrir o').replaceAll('../', './').replace(', viewport-fit=cover', '')
  .replace('</title>', '</title>\n<meta name="claude:search" content="Jogo de leilão de futebol contra bots, com partida em 3D, com jogadores da Série A 2027. Cada técnico tem dinheiro para escolher a tática, montar um time de 11, dá lances, usa o chapéu para roubar uma compra e disputa um campeonato com final e pênaltis. Tela escura com fotos dos jogadores e escudos. Também chamado de leilão de jogadores ou draft com amigos.">'));
const lista = []; (function anda(d) { for (const e of fs.readdirSync(d, {withFileTypes: true})) e.isDirectory() ? anda(path.join(d, e.name)) : lista.push(path.relative(out, path.join(d, e.name)).replaceAll('\\', '/')); })(out);
console.log(JSON.stringify(lista.map(as => ({as, path: path.join(out, as).replaceAll('\\', '/')}))));
