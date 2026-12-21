// Confere o que já está no site: abre as matérias citadas e aponta texto que elas não sustentam.
// Não altera nada. Uso: node ferramentas/radar/conferir.mjs [dias]   (padrão: fontes dos últimos 25 dias)
// Rodar sempre que uma notícia for escrita ou corrigida à mão, antes de publicar.
import fs from 'node:fs';
import path from 'node:path';
import { baixar } from './rss.mjs';
import { lerSite, RAIZ } from './site.mjs';
import { nrm } from './motor.mjs';
import { lerMateria, conferirMateria, formasDoClube } from './materia.mjs';

const dias = +process.argv[2] || 25;
const site = lerSite(JSON.parse(fs.readFileSync(path.join(RAIZ, 'dados', 'radar-auto.json'), 'utf8')));
const nome = x => site.CM[x] ? site.CM[x].n : String(x).replace(/ \(.*\)$/, '');
const EST = ['sondagem', 'negociação', 'acerto', 'assinado'];
const fila = [];
let semLeitura = 0, ok = 0;
for (const r of site.R) {
  if (nrm(nome(r.fr)) === nrm(nome(r.to)) || nrm(r.p) === nrm(nome(r.to))) console.log(`ERRO     ${r.p} → ${nome(r.to)}: jogador ou origem igual ao destino`);
  for (const s of r.src) if (s.m <= dias * 1440) { if (/news\.google\.com|\/\/(x|twitter)\.com/.test(s.u)) semLeitura++; else fila.push({ r, s }); }
}
const achados = [];
// recuo afirmado no texto do site tem de aparecer na matéria
const RECUO = /\b(perdeu forca|esfri\w+|desist\w+|descart\w+|recus\w+|nega\w*|cautela|encerr\w+)\b/;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (fila.length) {
    const { r, s } = fila.shift(), rot = `${r.p} → ${nome(r.to)}`;
    let m; try { m = lerMateria(await baixar(s.u, { ms: 12000 })); } catch { semLeitura++; continue; }
    if (!m.completa) { semLeitura++; continue; }
    const c = conferirMateria(m, { jogador: r.p, para: formasDoClube(r.to, nome(r.to)), st: s.st, dataFeed: site.NOW - s.m * 60000 });
    const txt = nrm(m.frases.join(' ')), nosso = nrm(s.t), av = [];
    if (!c.ok) av.push(c.motivo); else if (c.st !== s.st) av.push(`${EST[s.st]} deveria ser ${EST[c.st]}: ${c.motivo}`);
    const num = (nosso.replace(/\b20\d\d\b/g, '').match(/\d+(?:[.,]\d+)?/g) || []).filter(n => !txt.includes(n));
    if (num.length) av.push(`número que não está na matéria: ${num.join(', ')}`);
    const rec = nosso.match(RECUO); if (rec && !new RegExp('\\b' + rec[1].slice(0, 5)).test(txt)) av.push(`"${rec[1]}" não está na matéria`);
    if (av.length) achados.push(`CONFERIR ${rot}: ${av.join('; ')}\n         texto do site: ${s.t}\n         ${s.u}`); else ok++;
  }
}));
console.log(achados.sort().join('\n') || 'Nenhum problema encontrado.');
console.log(`\n${ok} fontes conferidas sem problema, ${achados.length} para olhar, ${semLeitura} sem acesso ao texto.`);
process.exit(0);
