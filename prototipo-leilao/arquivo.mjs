// Lê e grava dados.js, e monta as tiras de rosto de cada clube a partir dos retratos img/p<número do jogador>.jpg.
// O número do jogador (i) nunca muda nem é reaproveitado: sala aberta, foto e servidor contam com isso.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

export const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.resolve(AQUI, '..'), IMG = path.join(AQUI, 'img');
const ARQ = path.join(AQUI, 'dados.js'), Z = 176, NOMES = ['V', 'PELE', 'CLUBES', 'JOGADORES', 'SAIRAM'];
export const sharp = () => createRequire(path.join(RAIZ, 'ferramentas/radar/package.json'))('sharp');
export const foto = i => path.join(IMG, `p${i}.jpg`);

/** {V, PELE, CLUBES, JOGADORES, SAIRAM}: SAIRAM guarda quem foi para fora da Série A, para as partidas que já tinham começado. */
export function lerDados(tx = fs.readFileSync(ARQ, 'utf8')) {
  const D = {V: 0, PELE: [], CLUBES: {}, JOGADORES: [], SAIRAM: []};
  for (const l of tx.split('\n')) { const m = l.match(/^export const (\w+)=(.*);$/); if (m && NOMES.includes(m[1])) D[m[1]] = JSON.parse(m[2]); }
  return D;
}
export const texto = D => '// Gerado por gerar.mjs, rostos.py e times.mjs. Não editar à mão.\n' + NOMES.map(n => `export const ${n}=${JSON.stringify(D[n])};\n`).join('');
export const gravarDados = D => fs.writeFileSync(ARQ, texto(D));

/** Refaz as tiras. O nome leva um código do conteúdo: quem está com a página velha aberta continua vendo a tira velha, que fica guardada até a próxima troca. */
export async function tiras(D) {
  const S = sharp(), velhas = new Set(Object.values(D.CLUBES).map(c => c.r).filter(Boolean)), novas = new Set(); let feitas = 0;
  for (const [c, C] of Object.entries(D.CLUBES)) {
    const l = [...D.JOGADORES, ...D.SAIRAM].filter(j => j.c === c).sort((a, b) => a.i - b.i), h = createHash('sha1'); if (!l.length) continue;
    for (const j of l) h.update(j.i + ':').update(fs.readFileSync(foto(j.i)));
    const r = `r${C.x}-${h.digest('hex').slice(0, 8)}`, arq = path.join(IMG, r + '.jpg'); l.forEach((j, k) => (j.f = [k])); C.nf = l.length; C.r = r; novas.add(r);
    if (fs.existsSync(arq)) continue;
    const rostos = await Promise.all(l.map(async (j, k) => ({input: await S(foto(j.i)).resize(Z, Z, {fit: 'cover'}).png().toBuffer(), left: k * Z, top: 0})));
    await S({create: {width: Z * l.length, height: Z, channels: 3, background: '#222'}}).composite(rostos).jpeg({quality: 84, progressive: true, optimiseCoding: true}).toFile(arq); feitas++;
  }
  if (feitas) for (const f of fs.readdirSync(IMG)) if (/^r\d\d(-\w+)?\.jpg$/.test(f) && !novas.has(f.slice(0, -4)) && !velhas.has(f.slice(0, -4))) fs.rmSync(path.join(IMG, f));
  return feitas;
}

/** Rostos de homem negro no 3D. Jogador negro (tom 4 em diante) nunca entra no jogo com outro. */
export const NEGROS = [1, 2, 3, 7];
/** Não deixa ir ao ar um elenco quebrado. */
export function confere(D) {
  const todos = [...D.JOGADORES, ...D.SAIRAM], erro = m => { throw new Error('Elenco do Leilão recusado: ' + m); };
  if (new Set(todos.map(j => j.i)).size !== todos.length) erro('número de jogador repetido');
  if (Object.keys(D.CLUBES).length !== 20) erro('não são 20 clubes');
  for (const j of todos) if (!Number.isInteger(j.i) || !j.n || !D.CLUBES[j.c] || !'GDMA'.includes(j.s) || !j.p || !(j.a > 14 && j.a < 50) || !(j.o >= 50 && j.o <= 95) || !(j.k?.length === 3 && j.k[0] >= 0 && j.k[0] < 8 && j.k[2] >= 0 && j.k[2] < 8 && (j.k[0] < 4 || NEGROS.includes(j.k[2]))) || !fs.existsSync(foto(j.i))) erro('jogador incompleto: ' + JSON.stringify(j));
  const n = s => D.JOGADORES.filter(j => j.s === s).length; if (n('G') < 25 || n('D') < 110 || n('M') < 110 || n('A') < 90) erro('faltam jogadores em algum setor');
  for (const c in D.CLUBES) if (D.JOGADORES.filter(j => j.c === c).length < 12) erro('poucos jogadores no ' + c);
}
