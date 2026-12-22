// Projeção do Brasileirão 2027: lê clubes, escalações e negociações do próprio site
// (index.html + dados/radar-auto.js), mede quanto o mercado muda cada elenco e
// simula o campeonato inteiro, jogo a jogo, pela tabela oficial. Sem API externa.
// Uso: node projecao/gerar.mjs  → grava projecao/dados.js (lido pela aba Projeção do site, em index.html)
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { fileURLToPath } from 'url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const SIMS = 20000;

// 1) Carrega os dados do site do mesmo jeito que a página faz
const L = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8').split('\n');
const ini = L.findIndex(l => l.startsWith('const C=['));
const fim = L.findIndex(l => l.startsWith('const FX='));
if (ini < 0 || fim < 0) throw new Error('Não achei as constantes do site no index.html');
const w = {};
new Function('window', fs.readFileSync(path.join(RAIZ, 'dados/radar-auto.js'), 'utf8'))(w);
const ctx = { window: { RADAR_AUTO: w.RADAR_AUTO }, console };
vm.createContext(ctx);
vm.runInContext(L.slice(ini, fim + 1).join('\n') + '\n;globalThis.OUT={C,R,ESC,FX,J,ST,PH};', ctx);
const { C, R, ESC, FX, J, ST } = ctx.OUT;
const CM = Object.fromEntries(C.map(c => [c.id, c]));

// 1b) Base de cada time = campanha real de 2026, não a nota fixa do site.
//     Série A 2026, classificação final (38 rodadas, CBF): [pos, pontos, saldo]
const SERIE_A_2026 = {
  fla: [1, 82, 43], pal: [2, 75, 35], cru: [3, 72, 11], flu: [4, 63, 13], bah: [5, 60, 6],
  cap: [6, 58, 6], san: [7, 56, 5], rbb: [8, 53, 5], vas: [9, 53, 0], cam: [10, 52, 1],
  sao: [11, 49, 1], cor: [12, 47, 3], cfc: [13, 47, -11], vit: [14, 44, -16], mir: [15, 44, -8],
  gre: [16, 44, -8], bot: [17, 43, -16], int: [18, 41, -8], rem: [19, 32, -25], cha: [20, 25, -37],
};
//     Série B 2026: os quatro que subiram. [pos, pontos, saldo, como subiu]
const SERIE_B_2026 = {
  nov: [1, 73, 35, 'campeão da Série B'], juv: [2, 71, 25, 'vice da Série B'],
  vno: [3, 66, 14, 'pelos playoffs da Série B'], for: [4, 65, 12, 'pelos playoffs da Série B'],
};
// Saldo de gols prevê o ano seguinte melhor que os pontos (tem menos sorte nos empates e
// gols no fim). Por isso o desempenho mistura metade pontos, metade "pontos que o saldo indica".
const lin = Object.values(SERIE_A_2026);
const mx = lin.reduce((a, r) => a + r[2], 0) / lin.length, my = lin.reduce((a, r) => a + r[1], 0) / lin.length;
const inc = lin.reduce((a, r) => a + (r[2] - mx) * (r[1] - my), 0) / lin.reduce((a, r) => a + (r[2] - mx) ** 2, 0);
const ptsSaldo = sg => my + inc * (sg - mx);
// Quem sobe da Série B costuma render como time da parte de baixo da Série A. Equivalência
// usada: 66 pontos na B ≈ 43 na A, e cada ponto a mais na B vale meio ponto na A.
const EQ_B = { base: 43, ref: 66, fator: .5 };
// Um ano só tem sorte e azar: a projeção guarda 70% da distância de cada time para a média.
const REGRESSAO = .7;
const desempenho = {};
for (const c of C) {
  const a = SERIE_A_2026[c.id], b = SERIE_B_2026[c.id];
  if (a) { desempenho[c.id] = (a[1] + ptsSaldo(a[2])) / 2; c.h26 = { liga: 'A', pos: a[0], pts: a[1], sg: a[2] }; }
  else if (b) { desempenho[c.id] = EQ_B.base + EQ_B.fator * (b[1] - EQ_B.ref); c.h26 = { liga: 'B', pos: b[0], pts: b[1], sg: b[2], como: b[3] }; }
  else throw new Error('Sem campanha de 2026 para ' + c.id);
}
const mediaD = Object.values(desempenho).reduce((a, b) => a + b, 0) / C.length;
// Total de pontos de um campeonato de 380 jogos com ~27% de empates ≈ 1037, média 51,9 por time
const MEDIA_PTS = 51.9;
const alvo = Object.fromEntries(C.map(c => [c.id, MEDIA_PTS + REGRESSAO * (desempenho[c.id] - mediaD)]));

// Modelo de jogo (o mesmo da simulação): gols por Poisson, mando de campo
const K = 1.45, CASA = 1.42, FORA = 1.02;
const pmf = l => { const o = [Math.exp(-l)]; for (let k = 1; k <= 10; k++) o.push(o[k - 1] * l / k); return o; };
const ptsEsperados = (fh, fa) => {
  const dh = fh - fa, ph = pmf(CASA * Math.exp(K * dh)), pa = pmf(FORA * Math.exp(-K * dh));
  let v = 0, e = 0, d = 0;
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const p = ph[i] * pa[j]; if (i > j) v += p; else if (i === j) e += p; else d += p; }
  return [3 * v + e, 3 * d + e];
};
// Acha a força de cada time que, nesta tabela de jogos, rende os pontos-alvo
const forca0 = Object.fromEntries(C.map(c => [c.id, .5]));
for (let it = 0; it < 80; it++) {
  const ep = Object.fromEntries(C.map(c => [c.id, 0]));
  for (const f of FX) { const [h, a] = ptsEsperados(forca0[f.h], forca0[f.a]); ep[f.h] += h; ep[f.a] += a; }
  for (const c of C) forca0[c.id] += (alvo[c.id] - ep[c.id]) / 120;
  const m = Object.values(forca0).reduce((a, b) => a + b, 0) / C.length;
  for (const c of C) forca0[c.id] += .5 - m;
}
for (const c of C) { c.strSite = c.str; c.str = +forca0[c.id].toFixed(4); c.alvo = +alvo[c.id].toFixed(1); c.desemp = +desempenho[c.id].toFixed(1); }

// 2) Qualidade de cada jogador = valor de mercado no Transfermarkt (temporada 2026, lido em 21/12/2026).
//    Arquivo valores-tm.txt: elencos dos 20 clubes (mais Botafogo e Internacional) e os jogadores das negociações.
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const SQ = {}, JOG = {};
for (const l of fs.readFileSync(path.join(AQUI, 'valores-tm.txt'), 'utf8').split('\n')) {
  if (!l.trim() || l.startsWith('#')) continue;
  const [c, resto] = [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)];
  for (const reg of resto.split('|')) {
    const f = reg.split(';');
    if (c === 'jog') { const [k, n, clube, pos, v, age] = f; JOG[k] = { n, clube, pos, v: v === '?' ? null : +v, age: +age || null }; continue; }
    let [n, pos, v, age] = f; v = +v; age = +age;
    if (v >= 40 || (v === 25 && age >= 33)) v = v / 1000; // na página era "mil €"
    (SQ[c] = SQ[c] || []).push({ n, pos, v, age });
  }
}
// Posições num 4-3-3: goleiro, 2 zagueiros, 2 laterais, 3 meios, 2 pontas e 1 centroavante
const VAGAS = { GOL: 1, ZAG: 2, LD: 1, LE: 1, MEI: 3, PON: 2, CA: 1 };
const NOME_G = { GOL: 'goleiro', ZAG: 'zagueiro', LD: 'lateral-direito', LE: 'lateral-esquerdo', MEI: 'meio-campo', PON: 'ponta', CA: 'centroavante' };
const grupo = pos => {
  const s = norm(pos);
  if (/goleiro/.test(s)) return 'GOL';
  if (/zagueiro|defensor/.test(s)) return 'ZAG';
  if (/lateral.?dir|^ld$/.test(s)) return 'LD';
  if (/lateral.?esq|^le$/.test(s)) return 'LE';
  if (/centroavante|seg\. atacante|^ca$/.test(s)) return 'CA';
  if (/ponta|^pd$|^pe$|atacante/.test(s)) return 'PON';
  return 'MEI';
};
// O valor de mercado cai com a idade mesmo quando o jogador ainda rende (revenda), e sobe em
// jovens pela promessa. Para medir o rendimento de hoje, o valor é corrigido pela idade.
const ajIdade = a => !a ? 1 : a >= 29 ? Math.min(3, 1 + .25 * (a - 28)) : a <= 20 ? .6 : a <= 22 ? .8 : 1;
// 2b) Condição de cada jogador, além do valor: quanto jogou em 2026, se está lesionado,
//     se vem de lesões e o que a imprensa diz. Arquivo minutos-2026.txt (Transfermarkt, 21/12/2026).
const MIN = {}, MIN_ID = {}, LES = {}, HIST = {}, GA = {};
for (const l of fs.readFileSync(path.join(AQUI, 'minutos-2026.txt'), 'utf8').split('\n')) {
  if (!l.trim() || l.startsWith('#')) continue;
  const c = l.slice(0, l.indexOf('=')), resto = l.slice(l.indexOf('=') + 1).trim();
  for (const reg of resto.split('|')) {
    const f = reg.split('~');
    if (c === 'ga') { for (const x of resto.split(',')) { const [id, g, a] = x.split(':'); const o = (GA[id] = GA[id] || { g: 0, a: 0 }); o.g += +g; o.a += +a; } break; }
    if (c === 'les') { LES[f[0] + '|' + norm(f[1])] = { tipo: f[2], ini: f[3], volta: f[4] || '' }; continue; }
    if (c === 'hist') { HIST[f[0]] = { dias: +f[1] || 0, obs: f[2] || '' }; continue; }
    const [n, id, m] = f;
    (MIN[c] = MIN[c] || []).push({ n, id, m: +m });
    MIN_ID[id] = (MIN_ID[id] || 0) + +m; // soma os clubes de quem trocou de time no meio do ano
  }
}
// Imprensa: só o que a matéria diz, com o link. Fator sobre o rendimento esperado.
const IMPRENSA = {
  cvi: { f: 1.05, t: 'Foi eleito o melhor jogador de fevereiro do Brasileirão, mas em outubro vivia seca de gols e perdia espaço no ataque', l: [['Grêmio', 'https://gremio.net/noticias/detalhes/30175/carlos-vinicius-eleito-o-melhor-jogador-de-fevereiro-do-brasileirao'], ['Imirante', 'https://m.imirante.com/esporte/maranhao/2026/10/14/carlos-vinicius-vive-seca-perde-espaco-ataque-gremio']] },
  mor: { f: 1.1, t: 'Foi convocado pela primeira vez para a seleção brasileira em 2026', l: [['Um Dois Esportes', 'https://www.umdoisesportes.com.br/coritiba/pedro-morisco-convocado-selecao-brasileira-primeira-vez-coritiba/']] },
  dan: { f: 1.1, t: 'A imprensa o trata como o destaque do Botafogo na temporada', l: [['Band', 'https://www.band.com.br/esportes/apito-final/noticias/quesada-palmeiras-descartou-repatriar-danilo-atual-destaque-do-botafogo-202604210034']] },
  dsa: { f: 1.1, t: 'Foi titular do Brasil na Copa do Mundo de 2026', l: [['Diário do Rio', 'https://diariodorio.com/esporte/2026/11/12/titular-do-brasil-na-copa-do-mundo-revela-sondagem-do-flamengo-fico-feliz.html']] },
  ter: { f: .9, t: 'Foi descartado pelo Athletico ao fim da temporada', l: [['Um Dois Esportes', 'https://www.umdoisesportes.com.br/athletico/sao-paulo-busca-zagueiro-descartado-athletico/']] },
  ner: { f: .95, t: 'O Napoli quer vendê-lo depois de um ano marcado por lesões', l: [['A Bola', 'https://www.abola.pt/noticias/mercado-deixou-saudades-na-luz-e-napoles-quer-vende-lo-2026073115533825026']] },
  kjo: { f: 1.1, t: 'Fez 16 gols no Brasileirão 2026, e o Cruzeiro já se prepara para propostas da Europa', l: [['Revista Oeste', 'https://revistaoeste.com/esporte/noticias-do-cruzeiro-hoje-04-12-2026/']] },
  yur: { f: 1, t: 'Sofreu nova lesão na coxa em julho e reviveu a sequência de problemas físicos no clube', l: [['O Povo', 'https://www.opovo.com.br/agencia/jogada10/2026/08/01/yuri-alberto-sofre-nova-lesao-e-revive-sequencia-de-problemas-fisicos-no-corinthians.html']] },
  ara: { f: 1, t: 'O Flamengo confirmou uma lesão no joelho esquerdo em julho, sem necessidade de cirurgia', l: [['Band', 'https://www.band.com.br/esportes/flamengo-confirma-lesao-de-luiz-araujo-e-atualiza-situacoes-de-leo-ortiz-e-paqueta-202607191300']] },
};
const minutosDe = (n, clube) => {
  const l = (MIN[clube] || []).filter(x => norm(x.n) === norm(n));
  if (!l.length) return null;
  const x = l.sort((a, b) => b.m - a.m)[0];
  return { m: MIN_ID[x.id], ga: GA[x.id] || { g: 0, a: 0 } };
};
// Rendimento de quem ataca: gols + assistências por 90 minutos em 2026, comparado com a mediana
// da posição na Série A. Peso calibrado para valer tanto quanto o valor de mercado na nota
// (desvio do log do valor ÷ desvio do log da produção). Poucos minutos puxam para a média.
const PROD = { CA: { ref: .45, k: 2.5 }, PON: { ref: .33, k: 2.4 }, MOF: { ref: .41, k: 1.6 } };
const prodGrupo = pos => { const s = norm(pos); return /centroavante|seg\. atacante/.test(s) ? 'CA' : /ponta|atacante/.test(s) ? 'PON' : /meia ofensivo/.test(s) ? 'MOF' : null; };
const dataBR = s => { const [d, m, a] = s.split('/').map(Number); return new Date(a, m - 1, d); };
const fmtN = n => n.toLocaleString('pt-BR');
// Junta os fatores. Forma: quem jogou 3 mil minutos ou mais vale inteiro; quem não jogou, 70%.
function condicao(n, clube, k, pos) {
  const md = minutosDe(n, clube), m = md ? md.m : null, motivos = [];
  let forma = .95, les = 1, imp = 1, prod = 1;
  if (m != null) { forma = .7 + .3 * Math.min(1, m / 3000); motivos.push(`jogou ${fmtN(m)} minutos em 2026`); }
  else motivos.push('sem minutos medidos no Brasil em 2026');
  const pg = prodGrupo(pos);
  if (pg && m != null) {
    const { ref, k: K } = PROD[pg], ga = md.ga.g + md.ga.a, prior = 600;
    const p90 = (ga + ref * prior / 90) / ((m + prior) / 90);
    prod = Math.min(2.5, Math.max(.4, (p90 / ref) ** K));
    const r90 = m ? ga * 90 / m : 0;
    motivos.push(`${md.ga.g} ${md.ga.g === 1 ? 'gol' : 'gols'} e ${md.ga.a} ${md.ga.a === 1 ? 'assistência' : 'assistências'} (${String(r90.toFixed(2)).replace('.', ',')} por jogo; a média da posição é ${String(ref.toFixed(2)).replace('.', ',')})`);
  }
  const L = LES[clube + '|' + norm(n)];
  if (L) {
    const grave = /ligament|rotura|ruptura|fratura|operad|aquiles/i.test(L.tipo);
    les = L.volta && dataBR(L.volta) >= new Date(2027, 3, 1) ? .5 : grave && dataBR(L.ini) >= new Date(2026, 6, 1) ? .6 : .85;
    motivos.push(`lesionado (${L.tipo.toLowerCase()} desde ${L.ini}${L.volta ? ', volta prevista em ' + L.volta : ''})`);
  } else if (k && HIST[k]) {
    const h = HIST[k];
    les = h.dias >= 120 ? .85 : h.dias >= 60 ? .9 : h.dias >= 40 ? .95 : 1;
    if (h.dias >= 40) motivos.push(`ficou ${h.dias} dias fora por lesão no último ano${h.obs ? ' (' + h.obs + ')' : ''}`);
    else if (h.obs) motivos.push(h.obs);
  }
  const I = k && IMPRENSA[k];
  if (I) imp = I.f;
  const f = forma * les * imp * prod;
  return { f, forma, les, imp, prod, m, t: motivos.join('; '), imprensa: I ? { t: I.t, l: I.l, f: I.f } : null };
}
for (const c in SQ) SQ[c].forEach(x => { x.g = grupo(x.pos); x.cond = condicao(x.n, c, null, x.pos); x.q = x.v * ajIdade(x.age) * x.cond.f; });
// Nota do jogador: logaritmo do valor. Dobrar o valor soma sempre o mesmo tanto;
// um titular de € 20 mi não vale dez vezes um de € 2 mi.
const nota = v => Math.log(v + .2);
// Força do elenco = soma das notas dos 11 titulares (os mais valiosos de cada posição)
// + um quarto da nota do primeiro reserva de cada posição.
// Titular é quem jogou mais em 2026 na posição (o time de verdade, não o mais caro).
// Reforço só toma a vaga se render mais que o titular mais fraco; senão, vira reserva.
function escalacao(lista, g) {
  const n = VAGAS[g], ps = lista.filter(x => x.g === g);
  const velhos = ps.filter(x => !x.novo).sort((a, b) => (b.cond?.m ?? -1) - (a.cond?.m ?? -1) || b.q - a.q);
  const tit = velhos.slice(0, n), res = velhos.slice(n);
  for (const x of ps.filter(x => x.novo).sort((a, b) => b.q - a.q)) {
    if (tit.length < n) { tit.push(x); continue; }
    const fraco = tit.reduce((a, b) => (b.q < a.q ? b : a));
    if (x.q > fraco.q) { tit[tit.indexOf(fraco)] = x; res.push(fraco); } else res.push(x);
  }
  res.sort((a, b) => b.q - a.q);
  return { tit, res };
}
function forcaElenco(lista) {
  let s = 0;
  for (const [g, n] of Object.entries(VAGAS)) {
    const { tit, res } = escalacao(lista, g);
    for (let i = 0; i < n; i++) s += nota(tit[i]?.q ?? .05);
    s += .25 * nota(res[0]?.q ?? .05);
  }
  return s;
}
// Valor de quem não foi achado no Transfermarkt: média da liga de onde vem
const valorEstimado = fr => /\((ING|ESP|ITA|ALE|FRA|POR|HOL|RUS)\)/.test(fr) ? 3 : /\(/.test(fr) && !/Série/.test(fr) ? 1 : /Série B/.test(fr) ? .4 : .2;

// 3) Só entra na conta o que está fechado ou quase: assinado vale 100%; negócio com confiança
//    de 85% ou mais no Radar vale pela confiança. Sondagem e negociação em aberto ficam fora.
//    Jogador disputado por vários clubes: as chances são divididas para não somar mais de 100%.
const CORTE = 85;
const conta = r => r.st === 3 || r.cf >= CORTE;
const chance = r => r.st === 3 ? 1 : r.cf >= CORTE ? r.cf / 100 : 0;
const chanceSite = r => r.st === 3 ? 1 : Math.min(.92, r.cf / 100 * .9);
const porJog = {};
R.forEach(r => (porJog[r.k] = porJog[r.k] || []).push(r));
const pReal = new Map();
for (const lista of Object.values(porJog)) {
  const soma = lista.reduce((a, r) => a + chance(r), 0);
  lista.forEach(r => pReal.set(r, soma > 1 ? chance(r) / soma : chance(r)));
}

// 4) Mercado: cada clube vira uma lista de movimentos (entra / sai) sobre o elenco de 2026.
//    Quem já estava no elenco de 2026 e só renovou ou foi comprado não muda nada: já jogou 2026 lá.
const movs = {}; C.forEach(c => (movs[c.id] = []));
const fmtV = v => v == null ? 'sem valor' : v >= 1 ? `€ ${String(+v.toFixed(1)).replace('.', ',')} mi` : `€ ${Math.round(v * 1000)} mil`;
for (const r of R) {
  const p = pReal.get(r), j = JOG[r.k] || {};
  const est = j.v == null;
  const pl = { n: j.n || r.p, v: est ? valorEstimado(r.fr) : j.v, g: grupo(j.pos && j.pos !== '?' ? j.pos : r.pos), est, novo: true, age: r.age || j.age || null };
  pl.cond = condicao(pl.n, j.clube || r.fr, r.k, j.pos && j.pos !== '?' ? j.pos : r.pos);
  pl.q = pl.v * ajIdade(r.age || j.age) * pl.cond.f;
  const fs0 = r.src.find(s => s.st === r.st) || r.src[0]; // notícia mais recente que sustenta o estágio
  const item = { k: r.k, p: r.p, pos: r.pos, age: r.age || j.age || null, fr: r.fr, to: r.to, frN: CM[r.fr]?.n || r.fr, toN: CM[r.to]?.n || r.to,
    st: r.st, stN: ST[r.st], cf: r.cf, conta: conta(r), pr: Math.round((conta(r) ? p : chanceSite(r)) * 100), v: r.v || '', val: pl.v, valT: fmtV(pl.v) + (est ? ' (estimado)' : ''),
    g: pl.g, fato: fs0.t, fonte: J[fs0.j]?.n || '', url: fs0.u, nf: r.fn };
  if (CM[r.to]) {
    const ja = SQ[r.to].some(x => norm(x.n) === norm(pl.n));
    movs[r.to].push({ tipo: 'in', p, pl, item, nada: ja, fora: !conta(r) });
  }
  if (CM[r.fr]) {
    const alvo = SQ[r.fr].find(x => norm(x.n) === norm(pl.n));
    if (alvo && !alvo.condK) { alvo.condK = r.k; alvo.cond = condicao(alvo.n, r.fr, r.k, alvo.pos); alvo.q = alvo.v * ajIdade(alvo.age) * alvo.cond.f; }
    movs[r.fr].push({ tipo: 'out', p, pl: alvo || pl, item, nada: !alvo, fora: !conta(r) });
  }
}
const aplicar = (base, lista) => {
  let l = base.slice();
  for (const m of lista) {
    if (m.nada || m.fora) continue;
    if (m.tipo === 'in') l.push(m.pl); else l = l.filter(x => x !== m.pl);
  }
  return l;
};
// Calibra a régua: quanto a força do elenco (valor) explica a força em campo de 2026
const sB = Object.fromEntries(C.map(c => [c.id, forcaElenco(SQ[c.id])]));
const xs = C.map(c => sB[c.id]), ys = C.map(c => c.str);
const mxs = xs.reduce((a, b) => a + b) / xs.length, mys = ys.reduce((a, b) => a + b) / ys.length;
const REGUA = xs.reduce((a, x, i) => a + (x - mxs) * (ys[i] - mys), 0) / xs.reduce((a, x) => a + (x - mxs) ** 2, 0);
// A força de partida mistura duas coisas, metade cada: a campanha de 2026 e o elenco que o clube
// tem (titulares pelo rendimento). A campanha sozinha trata como iguais um time grande que foi mal
// e um time pequeno que foi bem; o elenco corrige isso. O elenco é posto na mesma escala da campanha.
const PESO_ELENCO = .5;
const sdv = v => { const m = v.reduce((a, b) => a + b) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
const escalaE = sdv(ys) / sdv(xs);
const rankElenco = Object.keys(sB).sort((a, b) => sB[b] - sB[a]);
for (const c of C) {
  c.strCamp = c.str;
  c.strElenco = mys + escalaE * (sB[c.id] - mxs);
  c.str = +((1 - PESO_ELENCO) * c.strCamp + PESO_ELENCO * c.strElenco).toFixed(4);
  c.rkElenco = rankElenco.indexOf(c.id) + 1;
}
const rkCamp = C.slice().sort((a, b) => b.strCamp - a.strCamp).map(c => c.id);
C.forEach(c => (c.rkCamp = rkCamp.indexOf(c.id) + 1));
// Sorteia 2000 mercados possíveis por clube (cada negócio sai ou não pela sua chance) e tira a média
let sd = 7;
const rnd0 = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
const efeito = {};
for (const c of C) {
  const base = SQ[c.id], ms = movs[c.id];
  let soma = 0; const N = 2000;
  for (let i = 0; i < N; i++) soma += forcaElenco(aplicar(base, ms.filter(m => rnd0() < m.p)));
  const d = REGUA * (soma / N - sB[c.id]);
  const e = { in: [], out: [], d };
  for (const m of ms) {
    const it = { ...m.item, cond: { t: m.pl.cond.t, f: +m.pl.cond.f.toFixed(2), imprensa: m.pl.cond.imprensa } };
    if (m.nada) {
      it.imp = 0;
      it.cmp = m.tipo === 'in' ? `Já estava no elenco em 2026: não muda a força.` : `Não estava no elenco de 2026 do clube: não muda a força.`;
      it.curto = m.tipo === 'in' ? 'já estava no elenco' : 'não estava no elenco de 2026';
    } else {
      const mn = x => `${x.age ? `, ${x.age} anos` : ''}${x.cond?.m != null ? `, ${fmtN(x.cond.m)} min em 2026` : ''}`;
      const quem = x => `${x.n} (${fmtV(x.v)}${mn(x)})`;
      const lista = l => l.length > 1 ? l.slice(0, -1).map(x => x.n).join(', ') + ' e ' + l[l.length - 1].n : l.map(x => x.n).join('');
      // Compara com o elenco já mexido pelos outros negócios que entram na conta
      const ctx = aplicar(base, ms.filter(x => x !== m && !x.fora && !x.nada));
      it.imp = m.fora ? 0 : (m.tipo === 'out' ? x => Math.min(0, x) : x => x)(+(REGUA * m.p * (forcaElenco(aplicar(ctx, [{ ...m, fora: false }])) - forcaElenco(ctx)) * 100).toFixed(2));
      const g = m.pl.g, nome = NOME_G[g];
      // Time final da posição (com todos os negócios que contam, mais este se estiver fora da conta)
      const comEste = aplicar(ctx, [{ ...m, fora: false }]);
      const TF = escalacao(comEste, g).tit;
      const se = m.fora ? 'Se fechar, ' : '';
      if (m.tipo === 'in') {
        // sem os reforços: quem jogaria na posição só com as saídas
        const semNovos = escalacao(comEste.filter(x => !x.novo), g).tit;
        const novosTit = TF.filter(x => x.novo).sort((a, b) => b.q - a.q);
        const deslocados = semNovos.filter(x => !TF.includes(x)).sort((a, b) => a.q - b.q);
        const k = novosTit.indexOf(m.pl), alvoD = deslocados[k];
        if (k >= 0) {
          it.curto = alvoD ? `entra no time no lugar de ${alvoD.n}` : `vira titular de ${nome}`;
          it.cmp = alvoD ? `${se}rende mais que ${quem(alvoD)}, que seria o titular de ${nome}: entra no time.` : `${se}vira titular de ${nome}, posição em que o elenco tinha pouca gente.`;
        } else {
          it.curto = `chega como reserva de ${nome}`;
          it.cmp = `${se}fica atrás de ${lista(TF)}, que rendem mais na posição: chega como reserva de ${nome}.`;
        }
      } else {
        const titBase = escalacao(base, g).tit, eraTit = titBase.includes(m.pl);
        const novoNaVaga = TF.filter(x => !titBase.includes(x)).sort((a, b) => b.q - a.q)[0];
        it.curto = !eraTit ? `era reserva de ${nome}` : novoNaVaga ? `era titular; ${novoNaVaga.n} ${novoNaVaga.novo ? 'chega para a vaga' : 'assume a vaga'}` : `era titular, e não há reserva de ${nome}`;
        it.cmp = !eraTit ? `Era reserva de ${nome} em 2026: a perda é pequena.`
          : novoNaVaga ? `Era titular de ${nome} em 2026. ${se ? 'Se sair, a' : 'A'}${novoNaVaga.novo ? ` vaga fica com o reforço ${quem(novoNaVaga)}` : ` vaga fica com ${quem(novoNaVaga)}`}.`
          : `Era titular de ${nome}, e o elenco não tem reserva na posição.`;
      }
      it.cmp = it.cmp.charAt(0).toUpperCase() + it.cmp.slice(1);
    }
    if (m.fora && !m.nada) it.cmp += ` Por enquanto fica fora da conta: ainda é ${it.stN.toLowerCase()}, com ${it.cf}% de confiança, e só conta negócio assinado ou com ${CORTE}% ou mais.`;
    (m.tipo === 'in' ? e.in : e.out).push(it);
  }
  const junta = l => Object.values(l.reduce((o, x) => { const y = o[x.k]; if (y) { y.pr += x.pr; y.conta = y.conta || x.conta; y.imp = +(y.imp + x.imp).toFixed(2); y.toN += ' ou ' + x.toN; } else o[x.k] = { ...x }; return o; }, {}));
  e.in = junta(e.in); e.out = junta(e.out);
  efeito[c.id] = e;
}

// 5) Simulação: gols por Poisson, mando de campo, 20 mil campeonatos com a tabela oficial
let seed = 20270127;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const poisson = l => { let k = 0, p = 1; const e = Math.exp(-l); do { k++; p *= rnd(); } while (p > e); return k - 1; };
function simular(forca) {
  seed = 20270127; // mesmos sorteios nos dois cenários: a diferença vem só do mercado
  const ids = C.map(c => c.id), n = ids.length;
  const pos = Object.fromEntries(ids.map(i => [i, new Array(n).fill(0)]));
  const pts = Object.fromEntries(ids.map(i => [i, 0]));
  const ptsL = Object.fromEntries(ids.map(i => [i, []]));
  const jogos = FX.map(f => {
    const dh = forca[f.h] - forca[f.a];
    return { h: f.h, a: f.a, lh: CASA * Math.exp(K * dh), la: FORA * Math.exp(-K * dh) };
  });
  for (let s = 0; s < SIMS; s++) {
    const t = {}; ids.forEach(i => (t[i] = { p: 0, v: 0, sg: 0, gp: 0, r: rnd() }));
    for (const j of jogos) {
      const gh = poisson(j.lh), ga = poisson(j.la);
      const H = t[j.h], A = t[j.a];
      H.gp += gh; A.gp += ga; H.sg += gh - ga; A.sg += ga - gh;
      if (gh > ga) { H.p += 3; H.v++; } else if (gh < ga) { A.p += 3; A.v++; } else { H.p++; A.p++; }
    }
    const ord = ids.slice().sort((x, y) => t[y].p - t[x].p || t[y].v - t[x].v || t[y].sg - t[x].sg || t[y].gp - t[x].gp || t[y].r - t[x].r);
    ord.forEach((id, i) => { pos[id][i]++; pts[id] += t[id].p; if (s < 4000) ptsL[id].push(t[id].p); });
  }
  const out = {};
  for (const id of ids) {
    const dist = pos[id].map(x => x / SIMS);
    const media = dist.reduce((a, p, i) => a + p * (i + 1), 0);
    let acc = 0, p10 = 1, p90 = n;
    for (let i = 0; i < n; i++) { acc += dist[i]; if (acc >= .1 && p10 === 1 && i > 0) p10 = i + 1; if (acc >= .1 && i === 0) p10 = 1; if (acc >= .9) { p90 = i + 1; break; } }
    const pl = ptsL[id].sort((a, b) => a - b);
    out[id] = {
      media: +media.toFixed(2), moda: dist.indexOf(Math.max(...dist)) + 1, faixa: [p10, p90],
      pts: Math.round(pts[id] / SIMS), ptsF: [pl[Math.floor(pl.length * .1)], pl[Math.floor(pl.length * .9)]],
      tit: +(dist[0] * 100).toFixed(1), g6: +(dist.slice(0, 6).reduce((a, b) => a + b, 0) * 100).toFixed(1),
      sul: +(dist.slice(6, 12).reduce((a, b) => a + b, 0) * 100).toFixed(1),
      z4: +(dist.slice(16).reduce((a, b) => a + b, 0) * 100).toFixed(1),
      dist: dist.map(x => +(x * 100).toFixed(1)),
    };
  }
  return out;
}

const fAtual = Object.fromEntries(C.map(c => [c.id, c.str]));
const fMerc = Object.fromEntries(C.map(c => [c.id, +(c.str + efeito[c.id].d).toFixed(4)]));
const atual = simular(fAtual);
const merc = simular(fMerc);

// 6) Leitura de cada time, montada só com o que está nos dados
const ordem = (o, id) => Object.keys(o).sort((a, b) => o[a].media - o[b].media).indexOf(id) + 1;
const rankF = f => Object.keys(f).sort((a, b) => f[b] - f[a]);
const rA = rankF(fAtual), rM = rankF(fMerc);
const nomesLista = l => [...new Set(l.map(x => x.p))].join(', ').replace(/, ([^,]*)$/, ' e $1');
const dec = x => (x >= 0 ? '+' : '') + x.toFixed(1).replace('.', ',');
// Versão curta para o painel: uma manchete e poucos motivos
function leituraCurta(c) {
  const e = efeito[c.id], m = merc[c.id], h = c.h26;
  const pm = ordem(merc, c.id), pa = ordem(atual, c.id), ra = rA.indexOf(c.id) + 1, rm = rM.indexOf(c.id) + 1;
  const sg = (h.sg > 0 ? '+' : '') + h.sg;
  const meta = m.tit >= 15 ? `Briga pelo título: ${String(m.tit.toFixed(0))}% de chance` : m.g6 >= 50 ? `Vaga no G-6 em ${Math.round(m.g6)}% das simulações` : m.z4 >= 50 ? `Luta contra a queda: ${Math.round(m.z4)}% de risco de Z-4` : m.z4 >= 20 ? `Meio de baixo: ${Math.round(m.z4)}% de risco de Z-4` : m.g6 >= 15 ? `Meio de cima: ${Math.round(m.g6)}% de chance de G-6` : `Meio de tabela: ${Math.round(m.z4)}% de risco de Z-4`;
  const mot = [];
  mot.push({ tom: 'base', t: (h.liga === 'B' ? `Subiu ${h.como} com ${h.pts} pontos (vale uns ${Math.round(c.desemp)} na Série A)` : `Fez ${h.pts} pontos em 2026 (${h.pos}º, saldo ${sg})`) + ` e tem o ${c.rkElenco}º elenco da Série A: começa como o ${ra}º mais forte.` });
  const conta = [...e.in, ...e.out].filter(x => x.conta && Math.abs(x.imp) >= .05).sort((a, b) => Math.abs(b.imp) - Math.abs(a.imp)).slice(0, 3);
  conta.forEach(x => mot.push({ tom: x.imp > 0 ? 'up' : 'dn', t: `${x.p}: ${x.curto}.` }));
  const d = e.d * 100;
  if (!conta.length) mot.push({ tom: 'eq', t: [...e.in, ...e.out].some(x => x.conta) ? 'O que fechou no mercado não muda o time titular.' : 'Nada fechou no mercado ainda: entra o elenco de 2026.' });
  else mot.push({ tom: d > .15 ? 'up' : d < -.15 ? 'dn' : 'eq', t: `Mercado ${d > .15 ? 'reforça' : d < -.15 ? 'enfraquece' : 'quase não muda'} o time (${dec(d)} na força): ${rm === ra ? `continua o ${rm}º elenco` : `passa a ser o ${rm}º elenco`}.` });
  return { pos: pm, pts: m.pts, meta, mot, semMerc: pa };
}
function leitura(c) {
  const e = efeito[c.id], a = atual[c.id], m = merc[c.id];
  const pa = ordem(atual, c.id), pm = ordem(merc, c.id);
  const ins = e.in.slice().sort((x, y) => y.imp - x.imp), outs = e.out.slice().sort((x, y) => x.imp - y.imp);
  const firmes = ins.filter(x => x.st === 3), acerto = ins.filter(x => x.st !== 3 && x.conta);
  const conversa = ins.filter(x => !x.conta && x.pr >= 30);
  const saiu = outs.filter(x => x.st === 3), quaseSai = outs.filter(x => x.st !== 3 && x.conta), podeSair = outs.filter(x => !x.conta && x.pr >= 30);
  const t = [];
  const h = c.h26, ra = rA.indexOf(c.id) + 1;
  const sg = (h.sg > 0 ? '+' : '') + h.sg;
  if (h.liga === 'B') t.push(`${c.n} subiu ${h.como}, com ${h.pts} pontos e saldo ${sg}. Pela régua de quem sobe, isso equivale a uns ${Math.round(c.desemp)} pontos na Série A, e o elenco é o ${c.rkElenco}º da Série A. Juntando os dois, começa como o ${ra}º time mais forte.`);
  else {
    const fase = h.pos === 1 ? 'campeão' : h.pos <= 6 ? `${h.pos}º, no G-6` : h.pos >= 14 ? `${h.pos}º, a poucos pontos do Z-4` : `${h.pos}º`;
    t.push(`${c.n} terminou 2026 em ${fase}, com ${h.pts} pontos e saldo ${sg}. Pela campanha, seria o ${c.rkCamp}º time; pelo elenco, o ${c.rkElenco}º. Juntando os dois, começa 2027 como o ${ra}º time mais forte.`);
  }
  if (firmes.length) t.push(`Já assinou com ${nomesLista(firmes)}.`);
  if (acerto.length) t.push(`Está perto de fechar com ${nomesLista(acerto)}.`);
  const temIn = firmes.length + acerto.length > 0;
  if (saiu.length || quaseSai.length) t.push(`${temIn ? 'Em compensação, perde' : 'Perde'} ${nomesLista([...saiu, ...quaseSai])}.`);
  if (conversa.length || podeSair.length) t.push(`${conversa.length ? `Ainda conversa com ${nomesLista(conversa)}` : ''}${conversa.length && podeSair.length ? ', e ' : ''}${podeSair.length ? `${conversa.length ? 'há' : 'Há'} conversas pela saída de ${nomesLista(podeSair)}` : ''}, mas isso fica fora da conta até fechar.`);
  if (!ins.length && !outs.length) t.push('O Radar ainda não registrou chegadas nem saídas, então o elenco fica como está.');
  else if (!temIn && !saiu.length && !quaseSai.length) t.push('Nada fechado ainda: o elenco entra na conta como terminou 2026.');
  const titIn = ins.filter(x => x.conta && x.imp > 0 && /entra no time/.test(x.cmp)).slice(0, 2);
  const resIn = ins.filter(x => /chega como reserva/.test(x.cmp) && x.conta).sort((a, b) => b.st - a.st || b.val - a.val).slice(0, 3);
  const perdaT = outs.filter(x => /Era titular/.test(x.cmp) && x.conta).slice(0, 2);
  const cmp = [];
  titIn.forEach(x => cmp.push(`${x.p} (${x.valT}) ${x.cmp.replace(/^Rende/, 'rende').replace(/: entra no time\.$/, '')}, e entra no time`));
  resIn.forEach(x => cmp.push(`${x.p} (${x.valT}) chega como reserva, porque os titulares da posição rendem mais`));
  perdaT.forEach(x => cmp.push(`sem ${x.p} (${x.valT}), a vaga fica com ${x.cmp.match(/herda a vaga é (.*)\.$/)?.[1] || 'um reserva'}`));
  if (cmp.length) t.push('Posição por posição: ' + cmp.join('; ') + '.');
  const imprensa = [...ins, ...outs].filter(x => x.cond?.imprensa && x.conta).slice(0, 2);
  imprensa.forEach(x => t.push(`Sobre ${x.p}: ${x.cond.imprensa.t.charAt(0).toLowerCase() + x.cond.imprensa.t.slice(1)}.`));
  const lesIn = ins.filter(x => x.conta && /lesionado|dias fora/.test(x.cond?.t || '')).slice(0, 2);
  lesIn.forEach(x => t.push(`${x.p} pesa menos na conta porque ${x.cond.t.split('; ').filter(s => /lesionado|dias fora/.test(s))[0]}.`));
  const d = e.d * 100, rm = rM.indexOf(c.id) + 1;
  const sinal = Math.abs(d) <= .15 && !e.in.concat(e.out).some(x => x.conta && x.imp) ? 'o que já fechou não muda o nível' : d > .5 ? 'o mercado deixa o time claramente mais forte' : d > .15 ? 'o mercado dá um reforço moderado' : d < -.5 ? 'o mercado enfraquece o time de forma visível' : d < -.15 ? 'o mercado tira um pouco de força' : 'o mercado praticamente não muda o nível';
  t.push(`Contando só o que fechou ou está perto de fechar, ${sinal}: ${dec(d)} na força, ${rm === 1 ? 'e segue o melhor elenco' : rm === ra ? `e continua o ${rm}º elenco` : `e passa a ser o ${rm}º elenco`}.`);
  const alvo = m.tit >= 15 ? `briga pelo título, com ${m.tit.toFixed(1).replace('.', ',')}% de chance` : m.g6 >= 50 ? `vaga no G-6, que vem em ${Math.round(m.g6)}% das simulações` : m.z4 >= 50 ? `fuga do rebaixamento, com ${Math.round(m.z4)}% de risco de Z-4` : m.z4 >= 20 ? `meio para baixo, de olho no Z-4 (${Math.round(m.z4)}% de risco)` : m.g6 >= 15 ? `meio de cima, sonhando com o G-6 (${Math.round(m.g6)}%)` : `meio de tabela, sem grande risco (${Math.round(m.z4)}% de Z-4)`;
  t.push(`Nas ${SIMS.toLocaleString('pt-BR')} simulações, termina em média em ${pm}º, com ${m.pts} pontos: ${alvo}.`);
  if ((pm < pa && d > .15) || (pm > pa && d < -.15)) t.push(`Sem mexer no elenco de 2026, a projeção seria ${pa}º.`);
  return t.join(' ');
}

const times = C.map(c => ({
  id: c.id, n: c.n, s: c.s, org: c.org, ac: c.ac, on: c.on, h26: c.h26, alvo: c.alvo,
  fA: Math.round(c.str * 1000) / 10, fM: Math.round(fMerc[c.id] * 1000) / 10,
  d: +(efeito[c.id].d * 100).toFixed(2),
  in: efeito[c.id].in.sort((x, y) => y.imp - x.imp), out: efeito[c.id].out.sort((x, y) => x.imp - y.imp),
  A: { ...atual[c.id], pos: ordem(atual, c.id) }, M: { ...merc[c.id], pos: ordem(merc, c.id) },
  esc: ESC[c.id] ? { f: ESC[c.id].f, t: ESC[c.id].t } : null,
  txt: leitura(c),
  r: leituraCurta(c),
}));

// Sem hora de geração: a conta é fixa (mesma semente), então o arquivo só muda quando o mercado muda.
const saida = { dadosDe: w.RADAR_AUTO?.now || null, sims: SIMS, negocios: R.length, times };
fs.writeFileSync(path.join(AQUI, 'dados.js'), '// Gerado por projecao/gerar.mjs. Não editar à mão.\nwindow.PROJ=' + JSON.stringify(saida) + ';\n');
const tab = times.slice().sort((a, b) => a.M.pos - b.M.pos);
console.log('pos  time            força(A→M)  pts  tít   G6    Z4   (sem mercado)');
for (const x of tab) console.log(String(x.M.pos).padStart(2), x.n.padEnd(16), String(x.fA).padStart(5), '→', String(x.fM).padEnd(5), String(x.M.pts).padStart(4), String(x.M.tit).padStart(5), String(x.M.g6).padStart(5), String(x.M.z4).padStart(5), `  ${x.A.pos}º ${x.A.pts}pts`);
