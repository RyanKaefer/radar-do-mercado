// Jogadores do Chapéu: lê elencos, fotos e negócios do próprio site e grava dados.js.
// Uso: node prototipo-leilao/gerar.mjs
//      node prototipo-leilao/gerar.mjs notas   (só recalcula as notas; elencos, fotos e rostos ficam como estão)
//      node prototipo-leilao/gerar.mjs times   (só passa para o clube novo quem o site já dá como anunciado; depois rodar rostos.py e servidor/copiar-chapeu.mjs)
// Nota = valor de mercado corrigido pela idade e pelo quanto jogou em 2026 (e gols/assistências de quem
// ataca), comparado com os outros. É a mesma régua para todo mundo: nenhum jogador é ajustado à mão.
// O mercado paga o futuro: por isso o valor de quem é novo é descontado, e o de veterano que segue jogando, aumentado.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.resolve(AQUI, '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const L = ler('index.html').split('\n');
const EF = new Function(L.find(l => l.startsWith('const EF=')) + ';return EF')();
const w = {};
new Function('window', ler('dados/radar-auto.js'))(w);
const ini = L.findIndex(l => l.startsWith('const C=[')), fim = L.findIndex(l => l.startsWith('const FX='));
const {R, PH} = new Function('window', L.slice(ini, fim + 1).join('\n') + ';return {R,PH}')({RADAR_AUTO: w.RADAR_AUTO});
const FIG = {};
new Function('window', ler('prototipo-figurinhas/clubes.js'))(FIG);
const CL = FIG.FIG.T, SERIE_A = FIG.FIG.serieA;

// O mesmo jogador com nome diferente no Transfermarkt e no site do clube
const APELIDO = {
  pal: {'jose manuel lopez': 'flaco lopez'}, flu: {'luciano acosta': 'lucho acosta'}, bah: {'cristian olivera': 'kike olivera'},
  vas: {'jose luis rodriguez': 'puma rodriguez'}, san: {'gabriel barbosa': 'gabigol', miguelito: 'miguel terceros'}, cap: {leo: 'leo pele'}
};
const NOME = {'flaco lopez': 'Flaco López', 'lucho acosta': 'Lucho Acosta', 'kike olivera': 'Kike Olivera', 'puma rodriguez': 'Puma Rodríguez', gabigol: 'Gabigol', 'leo pele': 'Léo Pelé'};
const reta = (x, l) => { const i = l.findIndex(p => x <= p[0]); if (i < 1) return (i ? l.at(-1) : l[0])[1]; const [a, u] = l[i - 1], [b, v] = l[i]; return u + (v - u) * (x - a) / (b - a); };
// quanto multiplicar o valor de mercado para comparar com quem tem de 25 a 28 anos (goleiro envelhece dois anos depois)
const IDADE = [[17, .3], [19, .42], [21, .6], [23, .82], [25, 1], [28, 1], [30, 1.5], [32, 2.5], [34, 4.2], [36, 7], [38, 10]];
const setor = p => /goleiro/i.test(p) ? 'G' : /zagueiro|lateral/i.test(p) ? 'D' : /volante|meia|meio/i.test(p) ? 'M' : 'A';
const POS = {'Lateral Esq.': 'Lateral-esquerdo', 'Lateral Dir.': 'Lateral-direito', 'Meia Ofensivo': 'Meia', 'Meia Central': 'Meio-campista', 'Seg. Atacante': 'Atacante'};

// Minutos, gols e assistências de 2026
const MIN = {}, TOT = {}, GA = {};
for (const l of ler('projecao/minutos-2026.txt').split('\n')) {
  const m = l.match(/^([a-z]+)=(.*)/);
  if (!m || m[1] === 'les' || m[1] === 'hist') continue;
  if (m[1] === 'ga') { for (const x of m[2].split(',')) { const [id, g, a] = x.split(':'); GA[id] = (GA[id] || 0) + +g + +a; } continue; }
  for (const r of m[2].split('|')) { const [n, id, t] = r.split('~'); (MIN[m[1]] ||= {})[norm(n)] = id; TOT[id] = (TOT[id] || 0) + (+t || 0); }
}
// Nacionalidade: só interessa se é estrangeiro (missão "Legião estrangeira")
const NAT = {};
const squads = JSON.parse(ler('ferramentas/jogo/squads.json'));
for (const [c, s] of Object.entries(squads)) for (const p of s.players) for (const n of [p.link, p.disp]) if (n) NAT[c + '|' + norm(n).replace(/ \(.*/, '')] = p.nat;
const achaNat = (c, ...ns) => {
  for (const n of ns) if (NAT[c + '|' + norm(n)]) return NAT[c + '|' + norm(n)];
  for (const n of ns) { const t = norm(n).split(/[ -]/); const k = Object.keys(NAT).filter(k => k.startsWith(c + '|') && t.length > 1 && t.every(x => k.slice(4).split(/[ -]/).includes(x))); if (k.length === 1) return NAT[k[0]]; }
  return null;
};
const acha = (keys, a) => {
  if (keys.includes(a)) return a;
  const A = a.split(/[ -]/), c = keys.filter(x => { const X = x.split(/[ -]/); return X.every(t => A.includes(t)) || A.every(t => X.includes(t)); });
  return c.length === 1 ? c[0] : null;
};

const lista = [], semNat = [];
for (const l of ler('projecao/valores-tm.txt').split('\n')) {
  const m = l.match(/^([a-z]{3})=(.*)/);
  if (!m || !EF[m[1]] || !SERIE_A.includes(m[1])) continue;
  const c = m[1], keys = Object.keys(EF[c].m), usados = new Set();
  for (const reg of m[2].split('|')) {
    let [n, pos, v, id] = reg.split(';'); v = +v; id = +id;
    if (v >= 40 || (v === 25 && id >= 33)) v /= 1000;
    const a = norm(n), k = acha(keys, APELIDO[c]?.[a] || a);
    if (!k || usados.has(k)) continue; // sem foto oficial, fica fora
    usados.add(k);
    const mid = MIN[c]?.[a], min = mid ? TOT[mid] : 0;
    if (!v || min < 300) continue;     // só quem jogou de verdade em 2026
    const nat = achaNat(c, n, k);
    if (!nat) semNat.push(c + ' ' + n);
    const s = setor(pos), jogou = Math.min(1, min / 3500), jI = reta(s === 'G' && id > 28 ? Math.max(28, id - 2) : id, IDADE), ajI = jI > 1 ? 1 + (jI - 1) * jogou : jI;
    const forma = .55 + .45 * jogou;
    let prod = 1;
    if (s === 'A' || pos === 'Meia Ofensivo') { const ref = /Centro|Seg/.test(pos) ? .45 : s === 'A' ? .33 : .41; prod = Math.min(2.2, Math.max(.45, ((((GA[mid] || 0) + ref * 600 / 90) / ((min + 600) / 90)) / ref) ** (s === 'A' ? 2.2 : 1.6))); }
    lista.push({n: NOME[k] || n, k, c, s, pos: POS[pos] || pos, id, nat, q: Math.log(v * ajI * forma * prod + .2), f: EF[c].m[k], de: c});
  }
}
// Metade da nota compara com todos, metade com quem joga no mesmo setor (goleiro vale menos no mercado)
const est = v => { const m = v.reduce((a, b) => a + b, 0) / v.length; return [m, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)]; };
// Seleções do Brasileirão 2026, eleitas em 03/12/2026: Prêmio Futebol do Brasil (CBF) e Bola de Prata (ESPN). Quem trocou de clube fica com o de 2026.
const ELEITOS = {gre: ['Weverton'], pal: ['Carlos Miguel', 'Agustín Giay', 'Gustavo Gómez', 'Marlon Freitas'], fla: ['Léo Pereira', 'Jorginho', 'Giorgian de Arrascaeta', 'Samuel Lino', 'Pedro'],
  bah: ['Luciano Juba'], flu: ['Martinelli'], cru: ['Matheus Pereira'], cap: ['Kevin Viveros']};
const eleito = p => ELEITOS[p.de]?.includes(p.n);
function notas(l) {
  const [mt, dt] = est(l.map(p => p.q)), porS = Object.fromEntries(['G', 'D', 'M', 'A'].map(s => [s, est(l.filter(p => p.s === s).map(p => p.q))]));
  for (const p of l) { const z = .5 * (p.q - mt) / dt + .5 * (p.q - porS[p.s][0]) / porS[p.s][1]; p.o = Math.round(Math.max(58, 74 + 22 * Math.tanh(7.8 * z / 22))); }
  // eleito o melhor da posição fica 2 acima do melhor não eleito dela; o teto de 90 não deixa o prêmio inflar o topo
  const melhor = {}; for (const p of l) if (!eleito(p)) melhor[p.pos] = Math.max(melhor[p.pos] || 0, p.o);
  for (const p of l) if (eleito(p)) p.o = Math.max(p.o, Math.min(90, (melhor[p.pos] || 0) + 2));
  const falta = Object.entries(ELEITOS).flatMap(([c, n]) => n.filter(n => !l.some(p => p.de === c && p.n === n))); if (falta.length) console.log('Eleito fora da lista (nome mudou ou saiu da Série A):', falta.join(', '));
}
if (process.argv[2] === 'notas') {
  const arq = path.join(AQUI, 'dados.js'), tx = fs.readFileSync(arq, 'utf8'), J = JSON.parse(tx.match(/JOGADORES=(\[.*\]);/)[1]), de = JSON.parse(fs.readFileSync(path.join(AQUI, 'fontes.json'), 'utf8'));
  const par = J.map(j => lista.find(p => p.n === j.n && p.c === de.find(f => f.i === j.i).de)), sem = J.filter((_, k) => !par[k]);
  if (sem.length) throw new Error('Sem dados para: ' + sem.map(j => j.n).join(', '));
  notas(par); J.forEach((j, k) => (j.o = par[k].o));
  fs.writeFileSync(arq, tx.replace(/JOGADORES=\[.*\];/, () => `JOGADORES=${JSON.stringify(J)};`));
  console.log(J.length, 'notas refeitas'); process.exit();
}
if (process.argv[2] === 'times') {
  const arq = path.join(AQUI, 'dados.js'), arqF = path.join(AQUI, 'fontes.json'), tx = fs.readFileSync(arq, 'utf8'), J = JSON.parse(tx.match(/JOGADORES=(\[.*\]);/)[1]), F = JSON.parse(fs.readFileSync(arqF, 'utf8'));
  const mudou = [], sai = [];
  for (const r of R.filter(r => r.st === 3 && r.to !== r.fr)) {
    const j = J.find(j => j.c === r.fr && acha([norm(j.n)], norm(r.p))); if (!j) continue;
    if (!SERIE_A.includes(r.to)) { sai.push(`${j.n} (${r.fr} > ${r.to})`); continue; }
    if (!PH[r.k]) { console.log('Sem foto, não mudou:', j.n); continue; }
    j.c = r.to; F.find(f => f.i === j.i).foto = r.k; mudou.push(`${j.n} (${r.fr} > ${r.to})`);
  }
  fs.writeFileSync(arq, tx.replace(/JOGADORES=\[.*\];/, () => `JOGADORES=${JSON.stringify(J)};`)); fs.writeFileSync(arqF, JSON.stringify(F));
  console.log('Mudaram de time:', mudou.join(', ') || 'ninguém', '| Foram para fora da Série A, só saem gerando tudo:', sai.join(', ') || 'ninguém'); process.exit();
}
// Negócio assinado entre clubes da Série A muda a camisa; quem assinou para fora sai do leilão
let trocas = 0, saiu = 0;
for (const r of R.filter(r => r.st === 3)) {
  const i = lista.findIndex(p => p.c === r.fr && acha([p.k], norm(r.p)));
  if (i < 0) continue;
  if (r.to === r.fr) continue;
  if (SERIE_A.includes(r.to)) { if (!PH[r.k]) continue; lista[i].c = r.to; lista[i].foto = r.k; trocas++; } else { lista.splice(i, 1); saiu++; }
}
for (const p of lista) { // foto grande do Radar, quando existe
  if (p.foto) continue;
  const r = R.find(r => PH[r.k] && (r.fr === p.c || r.to === p.c) && norm(r.p) === norm(p.n));
  if (r && fs.existsSync(path.join(RAIZ, 'fotos', r.k + '.jpg'))) p.foto = r.k;
}
notas(lista);
lista.sort((a, b) => b.o - a.o || a.n.localeCompare(b.n));
const J = lista.map((p, i) => ({i, n: p.n, c: p.c, s: p.s, p: p.pos, a: p.id, e: p.nat && !/^(bra|brazil|brasil)$/i.test(p.nat.trim()) ? 1 : 0, o: p.o, ...(p.foto ? {f: p.foto} : {f: [p.f]})}));
const clubes = Object.fromEntries(SERIE_A.map(c => [c, {n: CL[c][0], s: CL[c][2], cor: CL[c][3], tx: CL[c][4], nf: EF[c].n}]));
fs.writeFileSync(path.join(AQUI, 'dados.js'), `// Falta rodar rostos.py\nexport const CLUBES=${JSON.stringify(clubes)};\nexport const JOGADORES=${JSON.stringify(J)};\n`);

fs.writeFileSync(path.join(AQUI, 'fontes.json'), JSON.stringify(lista.map((p, i) => ({i, de: p.de, f: p.f, foto: p.foto}))));
console.log(J.length, 'jogadores |', trocas, 'trocaram de camisa |', saiu, 'saíram | com foto grande', J.filter(p => typeof p.f === 'string').length);
console.log('Por setor', Object.fromEntries(['G', 'D', 'M', 'A'].map(s => [s, J.filter(p => p.s === s).length])), 'estrangeiros', J.filter(p => p.e).length);
console.log('Por clube', SERIE_A.map(c => c + ':' + ['G', 'D', 'M', 'A'].map(s => J.filter(p => p.c === c && p.s === s).length).join('/')).join(' '));
console.log('Topo', J.slice(0, 25).map(p => p.n + ' ' + p.o).join(', '));
const h = {}; J.forEach(p => { const k = Math.floor(p.o / 5) * 5; h[k] = (h[k] || 0) + 1; }); console.log('Notas', h);
console.log('Sem nacionalidade', semNat.length, semNat.join(', '));
