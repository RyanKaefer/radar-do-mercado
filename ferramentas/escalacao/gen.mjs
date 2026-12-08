// Gera a linha `const ESC=...;` do index.html a partir de base.mjs + elenco da Wikipédia.
// Uso: node ferramentas/escalacao/gen.mjs   (roda na pasta do projeto)
import fs from 'fs';
import { BASE, OUT } from './base.mjs';
const SQ = JSON.parse(fs.readFileSync('ferramentas/jogo/squads.json', 'utf8'));
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s*\(.*$/, '').replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
const coarse = p => ({ GK: 'G', DF: 'D', MF: 'M', FW: 'A' })[p] || 'M';
const ROWS = { '4-3-3': [1, 4, 3, 3], '4-4-2': [1, 4, 4, 2], '3-5-2': [1, 3, 5, 2], '3-4-3': [1, 3, 4, 3], '4-2-3-1': [1, 4, 2, 3, 1] };
// nomes da Wikipédia -> nome usado no futebol brasileiro
const ALIAS = { bah: { 'Cristian Olivera': 'Kike Olivera' }, flu: { 'Luciano Acosta': 'Lucho Acosta' }, pal: { 'José Manuel López': 'Flaco López' }, san: { 'Everton Soares': 'Everton Cebolinha', 'Gabriel Barbosa': 'Gabigol', 'Arthur Melo': 'Arthur' }, vas: { 'José Luis Rodríguez': 'Puma Rodríguez' }, nov: { 'Carlos Adalberto de Oliveira Junior': 'Carlinhos' } };
const out = {};
let warn = 0;
for (const [id, b] of Object.entries(BASE)) {
  const rows = b.l;
  if (JSON.stringify(rows.map(r => r.length)) !== JSON.stringify(ROWS[b.f])) throw new Error(id + ' formação não bate');
  const t = [], r = [], pool = new Map(); // norm -> [nome, pos]
  rows.forEach((row, ri) => row.forEach(([a, z]) => {
    const pos = ri === 0 ? 'G' : ri === 1 ? 'D' : ri === rows.length - 1 ? 'A' : 'M';
    t.push(a); r.push(z);
    if (a) pool.set(norm(a), [a, pos]);
    if (z && !pool.has(norm(z))) pool.set(norm(z), [z, pos]);
  }));
  const names = [...pool.keys()];
  const used = new Set();
  const squad = SQ[id].players.map(p => { const n0 = p.disp.replace(/\s*\(.*$/, '').trim(); return { n: (ALIAS[id] || {})[n0] || n0, pos: coarse(p.pos), link: p.link }; });
  // 1) nomes idênticos
  for (const p of squad) { const k = norm(p.n); if (pool.has(k)) { used.add(k); p.m = k; } }
  // 2) nome curto contido no nome completo (ex.: Esquivel -> Lucas Esquivel)
  for (const p of squad) {
    if (p.m) continue;
    const tk = norm(p.n).split(' ');
    const c = names.filter(k => !used.has(k) && k.split(' ').every(w => tk.includes(w)));
    if (c.length === 1) { used.add(c[0]); p.m = c[0]; }
  }
  for (const k of names) if (!used.has(k)) { console.log(`  ${id}: "${pool.get(k)[0]}" não está no elenco da Wikipédia`); warn++; }
  const leave = new Set((OUT[id] || []).map(norm));
  const extra = squad.filter(p => !p.m && !leave.has(norm(p.n)) && !(p.link === null && p.n.split(' ').length >= 4)).map(p => [p.n, p.pos]);
  const P = [...pool.values(), ...extra];
  // novos no clube: estão na escalação mas não no elenco da Wikipédia e chegaram em definitivo
  out[id] = { f: b.f, src: b.src, t, r, p: P };
}
const line = 'const ESC=' + JSON.stringify(out) + ';';
const f = 'index.html';
let html = fs.readFileSync(f, 'utf8');
if (/\nconst ESC=.*;\n/.test(html)) html = html.replace(/\nconst ESC=.*;\n/, () => '\n' + line + '\n');
else html = html.replace(/\nconst ST=\[/, () => '\n' + line + '\nconst ST=[');
fs.writeFileSync(f, html);
console.log('ok, ' + line.length + ' bytes; avisos: ' + warn);
