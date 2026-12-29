// Leilão do Brasileirão: regras do leilão e do campeonato. Não sabe nada de tela.
// Tudo passa por três portas: criar(), agir() (o que um técnico faz) e andar() (o relógio).
// Assim o mesmo arquivo roda hoje no navegador, contra bots, e depois no servidor, com amigos.

export const REGRAS = {
  grana: 200,
  lance: 9000, minimo: 4000,        // tempo do lote e o que cada lance garante
  cegas: 14000, janela: 4500,       // lote às cegas e tempo para dar o chapéu
  multa: .3, multaMin: 3,           // o chapéu custa 30% a mais, e o extra vai para quem foi roubado
  entrosa: 1, entrosaMax: 3,        // cada colega do mesmo clube vale +1, até +3
  feira: 1.6,                       // no fim de feira, 60% acima do preço justo
  missao: 2,
  habil: .15,                       // chance de o jogador vir com habilidade na compra
  verba: 10, minJan: .5, prazoProposta: 25000 // janela: dinheiro extra de cada técnico, lance inicial (parte do preço justo) e validade da proposta
};
export const TAM = 11;
// Funções em campo: s setor (qual jogador serve), n nome da vaga, f profundidade (1 é o próprio gol, 0 é o meio do campo).
// Ala é vaga de lateral, e ponta é vaga de atacante: é assim que os clubes usam.
export const FUNCAO = {
  GOL: {s: 'G', n: 'goleiro', f: .97}, ZAG: {s: 'D', n: 'zagueiro', f: .63}, LE: {s: 'D', n: 'lateral-esquerdo', f: .57}, LD: {s: 'D', n: 'lateral-direito', f: .57}, AE: {s: 'D', n: 'ala-esquerdo', f: .3}, AD: {s: 'D', n: 'ala-direito', f: .3},
  VOL: {s: 'M', n: 'volante', f: .43}, MC: {s: 'M', n: 'meio-campista', f: .32}, ME: {s: 'M', n: 'meia-esquerda', f: .27}, MD: {s: 'M', n: 'meia-direita', f: .27}, MEI: {s: 'M', n: 'meia', f: .14},
  PE: {s: 'A', n: 'ponta-esquerda', f: -.01}, PD: {s: 'A', n: 'ponta-direita', f: -.01}, SA: {s: 'A', n: 'segundo atacante', f: .05}, CA: {s: 'A', n: 'centroavante', f: -.08}
};
const ABERTAS = ['LE', 'LD', 'AE', 'AD', 'ME', 'MD', 'PE', 'PD'];
// A tática define as vagas do leilão, o desenho em campo (linhas, da defesa para o ataque, da esquerda para a direita) e o risco:
// g > 0 abre o jogo dos dois lados, g < 0 fecha. Não existe tática melhor: o que muda é o tipo de jogo e quem você precisa comprar.
const TT = (l, g, d) => { const c = {D: 0, M: 0, A: 0}; l = l.split('|').map(x => { const v = x.split(' '); v.forEach(r => c[FUNCAO[r].s]++); return {v, n: v.length}; }); return {...c, l, g, d}; };
const Q4 = 'LE ZAG ZAG LD|', T3Z = 'ZAG ZAG ZAG|', Q5 = 'LE ZAG ZAG ZAG LD|';
export const TATICAS = {
  '4-3-3': TT(Q4 + 'MC VOL MC|PE CA PD', .08, 'Um volante, dois meio-campistas e dois pontas abertos.'),
  '4-4-2': TT(Q4 + 'ME VOL VOL MD|CA CA', 0, 'Duas linhas de quatro e dupla de ataque.'),
  '4-2-3-1': TT(Q4 + 'VOL VOL|PE MEI PD|CA', .05, 'Dois volantes, um meia armador, dois pontas e o centroavante.'),
  '4-1-4-1': TT(Q4 + 'VOL|PE MC MC PD|CA', -.02, 'Um volante atrás, e os pontas voltam para fechar o meio.'),
  '4-5-1': TT(Q4 + 'ME MC VOL MC MD|CA', -.1, 'Fechada: cinco no meio e um só na frente.'),
  '4-3-2-1': TT(Q4 + 'MC VOL MC|MEI MEI|CA', -.02, 'Árvore de Natal: dois meias por dentro, sem pontas.'),
  '4-1-2-1-2': TT(Q4 + 'VOL|MC MC|MEI|CA CA', .03, 'Losango no meio e dupla de ataque.'),
  '4-3-1-2': TT(Q4 + 'MC VOL MC|MEI|CA CA', .02, 'Um meia armador atrás de dois atacantes.'),
  '4-4-1-1': TT(Q4 + 'ME VOL VOL MD|SA|CA', -.04, 'Duas linhas de quatro e um segundo atacante.'),
  '4-2-1-3': TT(Q4 + 'VOL VOL|MEI|PE CA PD', .1, 'Um armador para três atacantes.'),
  '4-2-4': TT(Q4 + 'VOL VOL|PE CA CA PD', .18, 'Dois pontas e dois centroavantes, com o meio vazio.'),
  '3-5-2': TT(T3Z + 'AE MC VOL MC AD|CA CA', .04, 'Três zagueiros, laterais soltos como alas e dupla de ataque.'),
  '3-4-3': TT(T3Z + 'AE VOL VOL AD|PE CA PD', .15, 'Alas e pontas abertos: para cima, com espaço atrás.'),
  '3-4-1-2': TT(T3Z + 'AE VOL VOL AD|MEI|CA CA', .06, 'Alas, um armador e dupla de ataque.'),
  '3-4-2-1': TT(T3Z + 'AE VOL VOL AD|MEI MEI|CA', .03, 'Alas abertos e dois meias por dentro, atrás do centroavante.'),
  '5-3-2': TT(Q5 + 'MC VOL MC|CA CA', -.12, 'Retranca com contra-ataque: os laterais ficam.'),
  '5-4-1': TT(Q5 + 'ME VOL VOL MD|CA', -.2, 'O ônibus na frente do gol.'),
  '5-2-3': TT(Q5 + 'VOL VOL|PE CA PD', -.02, 'Cinco atrás e três prontos para correr.')
};
export const vagas = T => ({G: 1, ...TATICAS[T.tatica]});
/** Onde cada vaga da linha fica na largura do campo: -1 é a lateral esquerda, 1 é a direita. */
export function largura(v) {
  const meio = v.filter(r => !ABERTAS.includes(r)).length, k = [0, 0, .27, v[0] === 'ZAG' ? .5 : .42][meio]; let i = 0;
  return v.map((r, a) => ABERTAS.includes(r) ? (a ? 1 : -1) * (v[0] === 'PE' && v.length === 3 ? .78 : .84) : meio > 1 ? (i++ / (meio - 1) * 2 - 1) * k : 0);
}
// Quanto cada posição estranha cada vaga (0 é a dela)
const ENCAIXA = {
  Zagueiro: {ZAG: 0, LE: 2, LD: 2, AE: 3, AD: 3}, 'Lateral-esquerdo': {LE: 0, AE: 0, LD: 3, AD: 3, ZAG: 4}, 'Lateral-direito': {LD: 0, AD: 0, LE: 3, AE: 3, ZAG: 4},
  Volante: {VOL: 0, MC: 1, ME: 3, MD: 3, MEI: 4}, 'Meio-campista': {MC: 0, VOL: 1.2, ME: 1.6, MD: 1.6, MEI: 1.6}, Meia: {MEI: 0, ME: 1, MD: 1, MC: 1.5, VOL: 4},
  'Ponta-Esquerda': {PE: 0, PD: 1.5, SA: 2, CA: 3}, 'Ponta-Direita': {PD: 0, PE: 1.5, SA: 2, CA: 3}, Centroavante: {CA: 0, SA: 1, PE: 4, PD: 4}
};
/** Quem joga onde: uma lista por linha da tática (goleiro primeiro), com cada vaga {r, s, x} da esquerda para a direita. */
export function escala(T) {
  const L = [{v: ['GOL']}, ...TATICAS[T.tatica].l].map(x => x.v.map(r => ({r, s: FUNCAO[r].s, x: null})));
  for (const s of 'GDMA') { // a combinação do setor em que menos gente fica fora da própria posição
    const v = L.flat().filter(x => x.s === s), t = T.time.filter(x => x.j.s === s).slice(0, v.length); let bom = null, mc = 1e9; const usa = [];
    const tenta = (i, c) => { if (c >= mc) return; if (i === t.length) { mc = c; bom = usa.slice(); return; } for (let k = 0; k < v.length; k++) if (!usa.includes(k)) { usa[i] = k; tenta(i + 1, c + (ENCAIXA[t[i].j.p]?.[v[k].r] ?? 0)); usa.length = i; } };
    tenta(0, 0); bom?.forEach((k, i) => (v[k].x = t[i]));
  }
  return L;
}
export const SETOR = {G: 'goleiro', D: 'defensor', M: 'meio-campista', A: 'atacante'};
const PAULISTAS = ['cor', 'pal', 'sao', 'san', 'rbb', 'mir', 'nov'], SUL = ['gre', 'juv', 'cap', 'cfc'];

// ---------- sorteio com semente (dá para repetir uma partida igual nos testes)
export function sorteador(sem) {
  let a = sem >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const entre = (S, a, b) => a + S.r() * (b - a);
const um = (S, l) => l[Math.floor(S.r() * l.length)];
const baralha = (S, l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(S.r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// ---------- missões secretas
const conta = (T, f) => T.time.filter(x => f(x.j, x)).length;
export const MISSOES = {
  gringos: {n: 'Legião estrangeira', q: 5, d: q => `Tenha ${q} estrangeiros no time`, f: j => j.e},
  base: {n: 'Vem da base', q: 4, d: q => `Tenha ${q} jogadores de até 22 anos`, f: j => j.a <= 22},
  cascudos: {n: 'Time de cascudos', q: 5, d: q => `Tenha ${q} jogadores de 31 anos ou mais`, f: j => j.a >= 31},
  paulista: {n: 'Sotaque paulista', q: 5, d: q => `Tenha ${q} jogadores de clubes paulistas`, f: j => PAULISTAS.includes(j.c)},
  sul: {n: 'Frio do Sul', q: 4, d: q => `Tenha ${q} jogadores de clubes do Sul`, f: j => SUL.includes(j.c)},
  feirao: {n: 'Rei do feirão', q: 6, d: q => `Pague R$ 7 mi ou menos em ${q} jogadores`, f: (j, x) => x && x.preco <= 7, livre: 1},
  craques: {n: 'Só craque', q: 3, d: q => `Tenha ${q} jogadores com nota 84 ou mais`, f: j => j.o >= 84},
  bairrista: {n: 'Panelinha', q: 4, d: q => `Tenha ${q} jogadores do mesmo clube`, igual: 1}
};
export function andamento(S, T, id = T.missao) {
  const m = MISSOES[id], q = m.q;
  let n;
  if (m.igual) { const c = {}; T.time.forEach(x => (c[x.j.c] = (c[x.j.c] || 0) + 1)); n = Math.max(0, ...Object.values(c)); }
  else n = conta(T, (j, x) => m.f(j, x));
  return {id, n: m.n, d: m.d(q), tem: Math.min(n, q), q, ok: n >= q};
}
/** Este jogador ajuda a missão do técnico? */
export function ajuda(S, T, j, preco = 0) {
  const m = MISSOES[T.missao];
  if (!m || andamento(S, T).ok) return false;
  if (m.igual) return T.time.some(x => x.j.c === j.c);
  return !!m.f(j, {preco});
}

// ---------- habilidades: sorteadas na hora da compra, ficam com o jogador (e vão junto no chapéu)
// p: peso no sorteio por setor · conv: chance de gol na jogada especial (a comum é .3) · mult: o que ela muda em um lance
export const HABS = {
  bici: {n: 'Bicicleta', d: 'Aparece mais na área e tenta gol de bicicleta em metade das chances.', p: {A: 45, M: 8}, conv: .5},
  testa: {n: 'Cabeçada', d: 'Sobe mais que a zaga e finaliza cruzamento de cabeça.', p: {A: 25, D: 35}, conv: .5},
  bomba: {n: 'Bomba de longe', d: 'Chuta forte de fora da área, difícil de pegar.', p: {A: 25, M: 38}, conv: .48},
  garcom: {n: 'Garçom', d: 'Dá mais passes para gol e deixa o companheiro em melhor posição.', p: {A: 15, M: 41}, mult: .14},
  carrinho: {n: 'Carrinho', d: 'Corta parte das chances do adversário antes do chute.', p: {D: 65, M: 15}, mult: .12},
  paredao: {n: 'Paredão', d: 'Pega bolas que seriam gol e defende mais pênaltis.', p: {G: 1}, mult: .16}
};
const NORMAL = .3, ESPECIAL = .5; // chance comum de virar gol; parte das chances que sai do jeito especial
const sorteiaHab = (S, j) => { if (S.r() >= REGRAS.habil) return null; return sorteiaPeso(S, Object.keys(HABS).filter(h => HABS[h].p[j.s]), h => HABS[h].p[j.s]); };
export const habDe = (T, j) => T.time.find(x => x.j === j)?.hab || null;
const quemTem = (T, h) => T.time.filter(x => x.hab === h).map(x => x.j);

// ---------- vagas, dinheiro e força
export function abertas(S, T) { // vagas livres por setor
  const v = vagas(T), c = {G: 0, D: 0, M: 0, A: 0};
  T.time.forEach(x => c[x.j.s]++);
  return {G: v.G - c.G, D: v.D - c.D, M: v.M - c.M, A: v.A - c.A};
}
/** Dá para trocar de tática no leilão, e entre as rodadas, enquanto o elenco couber na nova. */
export function podeTatica(S, T, n) {
  const v = TATICAS[n], L = S.lote;
  if (!v || !['missao', 'abre', 'lance', 'revela', 'martelo', 'chapeu', 'encalhou', 'trocas', 'missoes', 'pre', 'pos'].includes(S.fase)) return false;
  const c = {D: 0, M: 0, A: 0, G: 0}; T.time.forEach(x => c[x.j.s]++);
  if (!L?.jan && ['lance', 'revela'].includes(S.fase) && (L.lider === T.id || L.envios[T.id]?.v > 0)) c[L.j.s]++; // já ofereceu por este
  return ['D', 'M', 'A'].every(s => c[s] <= v[s]);
}
export const faltam = (S, T) => TAM - T.time.length;
export const cabe = (S, T, j) => abertas(S, T)[j.s] > 0;
export const maximo = (S, T) => Math.max(0, T.grana - Math.max(0, faltam(S, T) - 1)); // guarda R$ 1 mi por vaga vazia
export const custoChapeu = p => Math.max(p + REGRAS.multaMin, Math.ceil(p * (1 + REGRAS.multa)));

export const entrosamento = (T, j) => Math.min(REGRAS.entrosaMax, REGRAS.entrosa * T.time.filter(x => x.j !== j && x.j.c === j.c).length);
export function forca(S, T) {
  if (!T.time.length) return {nota: 0, ent: 0, missao: 0, total: 0, ata: 0, def: 0};
  const PA = {G: 0, D: .2, M: .7, A: 1.1}, PD = {G: 1.2, D: 1, M: .5, A: .1};
  let n = 0, e = 0, a = 0, wa = 0, d = 0, wd = 0;
  for (const {j} of T.time) { const en = entrosamento(T, j), o = j.o + en; n += j.o; e += en; a += PA[j.s] * o; wa += PA[j.s]; d += PD[j.s] * o; wd += PD[j.s]; }
  const q = T.time.length, m = T.missao && andamento(S, T).ok ? REGRAS.missao : 0;
  return {nota: n / q, ent: e / q, missao: m, total: n / q + e / q + m, ata: (wa ? a / wa : 60) + m, def: (wd ? d / wd : 60) + m};
}

// ---------- montar a partida
export function criar({tecnicos, sem = Date.now(), jogadores}) {
  const S = {sem, r: sorteador(sem), agora: 0, fase: 'missao', ate: 0, ev: [], nev: 0, il: -1, hist: [], sobra: [], lote: null, camp: null, jan: null};
  S.t = tecnicos.map((t, i) => ({id: i, nome: t.nome, esc: t.esc, bot: t.bot || null, grana: REGRAS.grana, time: [], chapeu: true, missao: null, opcoes: [], gols: 0,
    tatica: TATICAS[t.tatica] ? t.tatica : t.bot?.tat && S.r() < .6 ? t.bot.tat : um(S, Object.keys(TATICAS))}));
  const n = S.t.length;
  // a oferta de cada setor acompanha as táticas da mesa, com uma folga
  const q = {G: n + 1}, folga = 4;
  for (const s of ['D', 'M', 'A']) q[s] = S.t.reduce((x, t) => x + TATICAS[t.tatica][s], 0) + folga;
  const total = q.G + q.D + q.M + q.A;
  // Clubes da noite: poucos, para o entrosamento valer a briga
  const todos = [...new Set(jogadores.map(j => j.c))], nc = Math.min(todos.length, Math.max(6, Math.round(total / 4.5)));
  const fixos = [...new Set(S.t.filter(t => !t.bot && todos.includes(t.esc)).map(t => t.esc))];
  // metade sai dos dez elencos mais fortes, para toda noite ter craque
  const peso = c => jogadores.filter(j => j.c === c).map(j => j.o).sort((x, y) => y - x).slice(0, 8).reduce((s, o) => s + o, 0);
  const rk = todos.slice().sort((x, y) => peso(y) - peso(x)), A = baralha(S, rk.slice(0, 10).filter(c => !fixos.includes(c))), Z = baralha(S, rk.slice(10).filter(c => !fixos.includes(c)));
  S.clubes = fixos.slice();
  while (S.clubes.length < nc && A.length + Z.length) S.clubes.push(((S.clubes.filter(c => rk.indexOf(c) < 10).length <= S.clubes.length / 2 && A.length) || !Z.length ? A : Z).pop());
  const lotes = [];
  for (const s of ['G', 'D', 'M', 'A']) {
    let l = jogadores.filter(j => j.s === s && S.clubes.includes(j.c));
    if (l.length < q[s]) l = l.concat(baralha(S, jogadores.filter(j => j.s === s && !S.clubes.includes(j.c))).slice(0, q[s] - l.length));
    // quem tem nota maior aparece mais, mas sempre vem perna de pau junto
    lotes.push(...l.map(j => [j, Math.pow(S.r(), 1 / Math.exp((j.o - 75) / 9))]).sort((a, b) => b[1] - a[1]).slice(0, q[s]).map(x => x[0]));
  }
  S.reserva = jogadores.filter(j => S.clubes.includes(j.c) && !lotes.includes(j));
  // Goleiros espalhados; o primeiro lote é sempre jogador de linha
  const linha = baralha(S, lotes.filter(j => j.s !== 'G')), gol = baralha(S, lotes.filter(j => j.s === 'G'));
  const ordem = linha.slice();
  gol.forEach((g, i) => ordem.splice(Math.min(ordem.length, Math.round((i + .35 + S.r() * .5) * (total / gol.length))) || 1, 0, g));
  S.lotes = ordem.map(j => ({j, tipo: 'normal'}));
  let k = 2 + Math.floor(S.r() * 2), tipo = S.r() < .5 ? 'cegas' : 'queda';
  while (k < S.lotes.length) { S.lotes[k].tipo = tipo; tipo = tipo === 'cegas' ? 'queda' : 'cegas'; k += 3 + Math.floor(S.r() * 3); }
  // Preço de referência: o dinheiro da mesa dividido pela qualidade do que vai a leilão
  const usados = S.lotes.map(l => l.j.o).sort((a, b) => b - a).slice(0, n * TAM), soma = usados.reduce((s, o) => s + Math.exp((o - 75) / 10.5), 0);
  S.ref = o => Math.max(1, n * REGRAS.grana * .94 * Math.exp((o - 75) / 10.5) / soma);
  // Missões possíveis com o que vai a leilão
  const cabeM = Object.keys(MISSOES).filter(id => { const m = MISSOES[id]; return m.livre || m.igual || S.lotes.filter(l => m.f(l.j, null)).length >= m.q * 2 + 1; });
  let mao = [];
  for (const t of S.t) { while (t.opcoes.length < 2) { if (!mao.length) mao = baralha(S, cabeM); const x = mao.find(m => !t.opcoes.includes(m)); if (!x) { mao = []; continue; } mao.splice(mao.indexOf(x), 1); t.opcoes.push(x); } }
  return S;
}

const evento = (S, tipo, d = {}) => { S.ev.push({i: S.nev++, tipo, em: S.agora, ...d}); if (S.ev.length > 400) S.ev.splice(0, 200); };
export {evento};

// ---------- andamento do leilão
const incompletos = S => S.t.filter(t => faltam(S, t) > 0);
const podeDar = (S, T, v) => S.lote.jan ? T.id !== S.lote.jan.de && T.grana >= v : faltam(S, T) > 0 && cabe(S, T, S.lote.j) && maximo(S, T) >= v;

function proximo(S) {
  S.il++;
  // Sobrou um técnico só (ou acabaram os lotes): fim de feira, sem ficar esperando lote sem disputa
  if (S.il >= S.lotes.length || incompletos(S).length <= 1) return abreFeira(S);
  const {j, tipo} = S.lotes[S.il];
  if (!S.t.some(t => faltam(S, t) > 0 && cabe(S, t, j))) { S.sobra.push(j); return proximo(S); }
  const L = S.lote = {j, tipo, n: S.il + 1, lance: 0, lider: null, passou: {}, hist: [], envios: {}, preco: 0, dono: null, chapeu: null};
  if (tipo === 'queda') { L.ini = Math.max(8, Math.min(REGRAS.grana - TAM + 1, Math.ceil(S.ref(j.o) * 1.75))); L.passo = Math.max(100, Math.round(15000 / L.ini)); L.lance = L.ini; }
  for (const t of S.t) if (!podeDar(S, t, 1)) L.passou[t.id] = 'fora';
  S.fase = 'abre'; S.ate = S.agora + (tipo === 'normal' ? 1300 : 3000);
  evento(S, 'lote', {j, lote: tipo});
}
export const precoQueda = (S, L = S.lote) => Math.max(0, L.ini - Math.floor((S.agora - L.comeco) / L.passo));

function vende(S, T, preco, como) {
  const L = S.lote;
  T.grana -= preco;
  const hab = sorteiaHab(S, L.j); T.time.push({j: L.j, preco, como, hab});
  Object.assign(L, {dono: T.id, preco, custo: custoChapeu(preco), hab, vendeu: S.agora});
  L.podem = S.t.filter(t => t !== T && t.chapeu && podeDar(S, t, L.custo)).map(t => t.id);
  L.semChapeu = {};
  S.fase = 'martelo';
  S.ate = S.agora + (L.podem.length ? REGRAS.janela : 2000) + (hab ? 900 : 0);
  evento(S, 'vendido', {j: L.j, t: T.id, preco, hab});
}
function encalha(S) { if (!S.lote.jan) S.sobra.push(S.lote.j); S.fase = 'encalhou'; S.ate = S.agora + 1500; evento(S, 'encalhou', {j: S.lote.j}); }
function abreEnvelopes(S) {
  const L = S.lote;
  L.ordem = Object.entries(L.envios).map(([id, e]) => ({t: +id, v: e.v, em: e.em})).filter(e => e.v > 0).sort((a, b) => a.v - b.v || b.em - a.em);
  S.fase = 'revela'; S.ate = S.agora + 900 + L.ordem.length * 900;
  evento(S, 'envelopes', {n: L.ordem.length});
}
function fechaCompra(S) { const L = S.lote; S.hist.push({j: L.j, tipo: L.jan ? 'janela' : L.tipo, t: L.dono, preco: L.preco, ref: Math.round(S.ref(L.j.o)), chapeu: L.chapeu, ...(L.jan && {de: L.jan.de, foi: L.foi})}); }

// ---------- fim de feira: cada vaga vazia escolhe entre três que sobraram, a preço de tabela
// (sem isso, ficar parado o leilão inteiro e pegar as sobras de graça ganhava o campeonato)
function abreFeira(S) {
  S.lotes.slice(S.il).forEach(l => S.sobra.push(l.j));
  S.lote = null;
  S.feira = {fila: incompletos(S).sort((a, b) => a.time.length - b.time.length).map(t => t.id)};
  if (S.feira.fila.length) evento(S, 'feira');
  vezFeira(S);
}
function vezFeira(S) {
  const F = S.feira;
  while (F.fila.length && !faltam(S, S.t[F.fila[0]])) F.fila.shift();
  if (!F.fila.length) return fechaLeilao(S);
  const T = S.t[F.fila[0]], v = abertas(S, T), s = ['G', 'D', 'M', 'A'].find(k => v[k] > 0);
  const serve = j => j.s === s;
  let l = S.sobra.filter(serve);
  if (l.length < 3) l = l.concat(baralha(S, S.reserva.filter(j => serve(j) && !l.includes(j))).slice(0, 3 - l.length));
  const op = baralha(S, l).slice(0, 3), max = maximo(S, T), barato = l.reduce((a, b) => b.o < a.o ? b : a);
  const tabelado = j => Math.max(1, Math.ceil(S.ref(j.o) * REGRAS.feira));
  if (!op.some(j => tabelado(j) <= max)) { op[0] = barato; for (let i = 2; i > 0; i--) if (op[i] === barato) op.splice(i, 1); } // sempre tem um que dá para pagar
  Object.assign(F, {vez: T.id, setor: s, op, precos: Object.fromEntries(op.map(j => [j.i, j === barato && op[0] === j ? Math.min(max, tabelado(j)) : tabelado(j)]))});
  S.fase = 'feira'; S.ate = S.agora + (T.bot ? 900 : 20000);
}
/** As opções que cabem no bolso de quem está na vez, da melhor para a pior. */
export const podeFeira = S => S.feira.op.filter(j => S.feira.precos[j.i] <= maximo(S, S.t[S.feira.vez])).sort((a, b) => b.o - a.o);
function pegaFeira(S, T, j) {
  const preco = S.feira.precos[j.i];
  const hab = sorteiaHab(S, j); T.grana -= preco; T.time.push({j, preco, como: 'feira', hab});
  S.sobra = S.sobra.filter(x => x !== j); S.reserva = S.reserva.filter(x => x !== j);
  S.hist.push({j, tipo: 'feira', t: T.id, preco, ref: Math.round(S.ref(j.o)), chapeu: null});
  evento(S, 'feirou', {j, t: T.id, hab});
  vezFeira(S);
}
function fechaLeilao(S) { S.feira = null; abreJanela(S); }

// ---------- janela: com os times fechados, trocas entre os técnicos e um segundo leilão. Todo time fica com 11 o tempo todo:
// na troca, sai um e entra um do mesmo setor; no leilão, quem vence entrega um jogador do mesmo setor (para o vendedor, se o lote era de alguém).
function abreJanela(S) {
  const q = S.t.length / 2 + 1, tem = {G: 0, D: 0, M: 0, A: 0}, livres = [...new Set([...S.sobra, ...S.reserva])], ref = [];
  while (ref.length < q) { const l = livres.filter(j => !ref.includes(j) && tem[j.s] < (j.s === 'G' ? 1 : 2)); if (!l.length) break; const j = sorteiaPeso(S, l, x => Math.exp((x.o - 75) / 2.5)); ref.push(j); tem[j.s]++; }
  S.sobra = S.sobra.filter(j => !ref.includes(j)); S.reserva = S.reserva.filter(j => !ref.includes(j));
  S.t.forEach(t => { t.grana += REGRAS.verba; t.sai = {}; });
  S.jan = {vit: {}, ref: ref.sort((a, b) => a.o - b.o), props: [], np: 0, trocas: [], fila: null, k: 0};
  S.lote = null; S.fase = 'trocas'; S.ate = Infinity; evento(S, 'janela');
}
const item = (T, i) => T.time.find(x => x.j.i === i), poeNo = (T, sai, entra) => { T.time[T.time.indexOf(sai)] = entra; };
/** A proposta ainda vale? de entrega `da` e recebe `quer`; din > 0 sai do caixa de quem propôs, din < 0 do outro. */
export function trocaVale(S, p) {
  const A = S.t[p.de], B = Number.isInteger(p.para) ? S.t[p.para] : null, x = A && item(A, p.da), y = B && item(B, p.quer);
  return !!([p.para, p.da, p.quer].every(Number.isInteger) && x && y && A !== B && x.j.s === y.j.s && Number.isInteger(p.din) && A.grana >= p.din && B.grana >= -p.din);
}
function fazTroca(S, p) {
  const A = S.t[p.de], B = S.t[p.para], x = item(A, p.da), y = item(B, p.quer), J = S.jan;
  poeNo(A, x, {...y, como: 'troca'}); poeNo(B, y, {...x, como: 'troca'}); A.grana -= p.din; B.grana += p.din;
  J.trocas.push({de: A.id, para: B.id, da: p.da, quer: p.quer, din: p.din});
  for (const id of [A.id, B.id]) if ([p.da, p.quer].includes(J.vit[id])) delete J.vit[id];
  J.props = J.props.filter(o => o !== p && trocaVale(S, o));
  evento(S, 'troca', {t: A.id, de: B.id, j: x.j, p: y.j, din: p.din});
}
/** Quem deixa o time se ele vencer um lote deste setor: o escolhido pelo técnico ou, sem escolha, o que rende menos. */
export function quemSai(T, s) { const l = T.time.filter(x => x.j.s === s); return l.find(x => x.j.i === T.sai?.[s]) || l.slice().sort((a, b) => a.j.o + entrosamento(T, a.j) - b.j.o - entrosamento(T, b.j))[0]; }
function comecaJanela(S) {
  const J = S.jan; J.props = [];
  J.fila = [...baralha(S, Object.entries(J.vit).map(([t, i]) => ({j: item(S.t[t], i).j, de: +t}))), ...J.ref.map(j => ({j, de: null}))];
  proximoJan(S);
}
function proximoJan(S) {
  const J = S.jan, f = J.fila[J.k++]; if (!f) return fechaJanela(S);
  if (f.de != null && !item(S.t[f.de], f.j.i)) return proximoJan(S);
  const L = S.lote = {j: f.j, tipo: 'normal', n: S.lotes.length + J.k, lance: Math.max(1, Math.round(S.ref(f.j.o) * REGRAS.minJan)) - 1, lider: null, passou: {}, hist: [], envios: {}, preco: 0, dono: null, chapeu: null, jan: {k: J.k, m: J.fila.length, de: f.de}};
  for (const t of S.t) if (!podeDar(S, t, L.lance + 1)) L.passou[t.id] = 'fora';
  S.fase = 'abre'; S.ate = S.agora + 2400; evento(S, 'lote', {j: f.j, lote: 'normal'});
}
function vendeJan(S, T, preco) {
  const L = S.lote, V = L.jan.de == null ? null : S.t[L.jan.de], sai = quemSai(T, L.j.s), meu = V && item(V, L.j.i), hab = V ? meu.hab : sorteiaHab(S, L.j);
  poeNo(T, sai, {j: L.j, preco, como: 'janela', hab}); T.grana -= preco;
  if (V) { poeNo(V, meu, {...sai, como: 'troca'}); V.grana += preco; } else S.reserva.push(sai.j);
  Object.assign(L, {dono: T.id, preco, custo: null, hab, foi: sai.j.i, vendeu: V ? S.agora - 5000 : S.agora, podem: [], semChapeu: {}});
  S.fase = 'martelo'; S.ate = S.agora + 2600 + (hab && !V ? 900 : 0);
  evento(S, 'vendido', {j: L.j, t: T.id, preco, hab: V ? null : hab});
}
function fechaJanela(S) {
  S.lote = null; S.fase = 'missoes'; S.ate = Infinity;
  S.t.forEach(t => { t.f = forca(S, t); t.res = andamento(S, t); });
  evento(S, 'fimLeilao');
}

// ---------- o que um técnico pode fazer
export function agir(S, id, a) {
  const T = S.t[id], L = S.lote;
  if (!T) return false;
  switch (a.tipo) {
    case 'missao':
      if (S.fase !== 'missao' || T.missao || !T.opcoes.includes(a.id)) return false;
      T.missao = a.id;
      if (S.t.every(t => t.missao)) proximo(S);
      return true;
    case 'tatica': {
      if (T.tatica === a.v || !podeTatica(S, T, a.v)) return false;
      T.tatica = a.v;
      if (L && ['abre', 'lance'].includes(S.fase)) {
        if (!podeDar(S, T, L.tipo === 'normal' ? L.lance + 1 : 1)) L.passou[id] ||= 'fora'; else if (L.passou[id] === 'fora') delete L.passou[id];
      } else if (L && !L.jan && S.fase === 'martelo') L.podem = S.t.filter(t => t.id !== L.dono && t.chapeu && podeDar(S, t, L.custo)).map(t => t.id);
      return true;
    }
    case 'lance': {
      const v = Math.floor(a.v);
      if (a.n && L?.n !== a.n) return false; // toque atrasado, de um lote que já passou
      if (S.fase !== 'lance' || L.tipo !== 'normal' || L.lider === id || L.passou[id] || !(v > L.lance) || !podeDar(S, T, v)) return false;
      L.lance = v; L.lider = id; L.hist.push({t: id, v});
      S.ate = Math.max(S.ate, S.agora + REGRAS.minimo);
      for (const t of S.t) if (t !== T && !L.passou[t.id] && !podeDar(S, t, v + 1)) L.passou[t.id] = 'teto';
      evento(S, 'lance', {t: id, v});
      apressa(S);
      return true;
    }
    case 'passar':
      if (a.n && L?.n !== a.n) return false;
      if (S.fase === 'martelo') { if (!L.podem.includes(id)) return false; L.semChapeu[id] = 1; if (L.podem.every(x => L.semChapeu[x])) S.ate = Math.min(S.ate, S.agora + 700); return true; }
      if (S.fase !== 'lance' || L.passou[id] || L.lider === id) return false;
      if (L.tipo === 'cegas') return agir(S, id, {tipo: 'envelope', v: 0});
      L.passou[id] = 'passou';
      apressa(S);
      return true;
    case 'envelope': {
      const v = Math.floor(a.v);
      if (a.n && L?.n !== a.n) return false;
      if (S.fase !== 'lance' || L.tipo !== 'cegas' || L.passou[id] || L.envios[id] || !(v >= 0) || (v > 0 && !podeDar(S, T, v))) return false;
      L.envios[id] = {v, em: Object.keys(L.envios).length};
      evento(S, 'enviou', {t: id});
      if (S.t.every(t => L.passou[t.id] || L.envios[t.id])) S.ate = Math.min(S.ate, S.agora + 500);
      return true;
    }
    case 'pega': {
      if (a.n && L?.n !== a.n) return false;
      if (S.fase !== 'lance' || L.tipo !== 'queda' || L.passou[id]) return false;
      const v = precoQueda(S);
      if (v < 1 || !podeDar(S, T, v)) return false;
      L.lance = v;
      vende(S, T, v, 'queda');
      return true;
    }
    case 'chapeu': {
      if (a.n && L?.n !== a.n) return false;
      if (S.fase !== 'martelo' || !L.podem.includes(id) || L.chapeu || !T.chapeu) return false;
      const V = S.t[L.dono], c = L.custo;
      V.time.pop(); V.grana += c; // devolve o que pagou e fica com a multa
      T.chapeu = false; T.grana -= c; T.time.push({j: L.j, preco: c, como: 'chapeu', hab: L.hab});
      L.chapeu = {de: V.id, por: id, antes: L.preco}; L.dono = id; L.preco = c;
      S.fase = 'chapeu'; S.ate = S.agora + 3600;
      evento(S, 'chapeu', {j: L.j, t: id, de: V.id, preco: c});
      return true;
    }
    case 'feira': {
      if (S.fase !== 'feira' || S.feira.vez !== id) return false;
      const j = S.feira.op.find(x => x.i === a.j);
      if (!j || S.feira.precos[j.i] > maximo(S, T)) return false;
      pegaFeira(S, T, j);
      return true;
    }
    case 'propor': { // uma proposta aberta por técnico: a nova toma o lugar da antiga
      const p = {de: id, para: a.para, da: a.da, quer: a.quer, din: a.din};
      if (S.fase !== 'trocas' || !trocaVale(S, p)) return false;
      const J = S.jan; J.props = J.props.filter(o => o.de !== id); J.props.push({n: ++J.np, ...p, em: S.agora, ate: S.agora + REGRAS.prazoProposta});
      return true;
    }
    case 'aceitar': case 'recusar': {
      const p = S.fase === 'trocas' && S.jan.props.find(o => o.n === a.n);
      if (!p || (p.para !== id && (p.de !== id || a.tipo === 'aceitar'))) return false;
      if (a.tipo === 'aceitar') { if (!trocaVale(S, p)) return false; fazTroca(S, p); return true; }
      S.jan.props = S.jan.props.filter(o => o !== p); if (p.para === id) evento(S, 'recusou', {t: id, de: p.de});
      return true;
    }
    case 'vitrine': { // põe um jogador seu no leilão da janela; sem jogador, tira
      if (S.fase !== 'trocas') return false;
      if (a.j == null) { delete S.jan.vit[id]; return true; }
      if (!item(T, a.j)) return false;
      S.jan.vit[id] = a.j; return true;
    }
    case 'libera': { // quem deixa o time se você vencer um lote deste setor
      const x = item(T, a.j); if (!x || !S.jan || !['trocas', 'abre', 'lance'].includes(S.fase)) return false;
      T.sai[x.j.s] = a.j; return true;
    }
    case 'segue': // as telas entre uma etapa e outra
      if (S.fase === 'trocas') { comecaJanela(S); return true; }
      if (S.fase === 'missoes') { comecaCampeonato(S); return true; }
      if (S.fase === 'pre') { S.fase = 'jogo'; S.ate = S.agora; S.camp.jogos.forEach(g => (g.ate = S.agora)); evento(S, 'apito'); return true; }
      if (S.fase === 'pos') { proximaRodada(S); return true; }
      return false;
    case 'postura': {
      if (!S.camp || !['atacar', 'normal', 'segurar'].includes(a.p)) return false;
      const antes = T.postura; T.postura = a.p;
      const g = S.camp.jogos?.find(g => g.a === id || g.b === id);
      if (S.fase === 'jogo' && g && antes !== a.p) g.ev.push({m: g.m, tipo: 'tatica', t: id, tx: `${T.nome} manda o time ${a.p === 'atacar' ? 'para cima' : a.p === 'segurar' ? 'segurar o jogo' : 'jogar normal'}.`});
      return true;
    }
    case 'penalti': {
      const P = S.pen;
      if (S.fase !== 'penalti' || !P || P.res || ![0, 1, 2].includes(a.l)) return false;
      if (id === P.bate && P.canto == null) { P.canto = a.l; if (Number.isFinite(a.f)) P.f = Math.max(0, Math.min(1, a.f)); } else if (id === P.pega && P.pulo == null) P.pulo = a.l; else return false;
      if (P.canto != null && P.pulo != null) cobra(S);
      return true;
    }
  }
  return false;
}
// Todo mundo saiu da disputa: não precisa esperar o relógio
function apressa(S) {
  const L = S.lote, vivos = S.t.filter(t => !L.passou[t.id] && L.lider !== t.id);
  if (!vivos.length) S.ate = Math.min(S.ate, S.agora + (L.lider == null ? 500 : 1100));
}

/** Fases em que a missão e a nota dos outros ainda são segredo. */
export const FECHADAS = ['missao', 'abre', 'lance', 'revela', 'martelo', 'chapeu', 'encalhou', 'feira', 'trocas'];
/** Avança o relógio até `agora` (milissegundos desde o começo). */
export function andar(S, agora) {
  if (agora > S.agora) S.agora = agora;
  const L = S.lote;
  if (S.fase === 'lance' && L.tipo === 'queda') {
    L.lance = precoQueda(S);
    if (L.lance < 1 || S.t.every(t => L.passou[t.id])) return encalha(S);
    return;
  }
  if (S.fase === 'jogo') return andaJogo(S);
  if (S.fase === 'trocas') { const J = S.jan; if (J.props.some(p => p.ate <= S.agora)) J.props = J.props.filter(p => p.ate > S.agora); return; }
  if (S.agora < S.ate) return;
  switch (S.fase) {
    case 'abre': S.fase = 'lance'; L.comeco = S.agora; S.ate = L.tipo === 'normal' ? S.agora + REGRAS.lance : L.tipo === 'cegas' ? S.agora + REGRAS.cegas : Infinity; evento(S, 'valendo'); break;
    case 'lance':
      if (L.tipo === 'cegas') abreEnvelopes(S);
      else if (L.lider == null) encalha(S); else if (L.jan) vendeJan(S, S.t[L.lider], L.lance); else vende(S, S.t[L.lider], L.lance, 'lance');
      break;
    case 'revela': { const g = L.ordem.at(-1); if (g) vende(S, S.t[g.t], g.v, 'cegas'); else encalha(S); break; }
    case 'martelo': case 'chapeu': fechaCompra(S); L.jan ? proximoJan(S) : proximo(S); break;
    case 'encalhou': L.jan ? proximoJan(S) : proximo(S); break;
    case 'feira': pegaFeira(S, S.t[S.feira.vez], podeFeira(S)[0]); break;
    case 'penalti': andaPenalti(S); break;
  }
}

// ---------- campeonato: todos contra todos e final entre os dois primeiros
function comecaCampeonato(S) {
  const ids = S.t.map(t => t.id), n = ids.length, rod = [];
  let l = baralha(S, ids);
  for (let r = 0; r < n - 1; r++) {
    rod.push(Array.from({length: n / 2}, (_, i) => r % 2 ? [l[n - 1 - i], l[i]] : [l[i], l[n - 1 - i]]));
    l = [l[0], l[n - 1], ...l.slice(1, n - 1)];
  }
  S.t.forEach(t => Object.assign(t, {pts: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, postura: 'normal'}));
  S.camp = {rod, r: -1, final: false, art: {}, campeao: null};
  proximaRodada(S);
}
export const tabela = S => S.t.slice().sort((a, b) => b.pts - a.pts || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp || b.v - a.v || b.grana - a.grana || (a.o ?? a.id) - (b.o ?? b.id));
function proximaRodada(S) {
  const C = S.camp;
  if (C.final) { S.fase = 'fim'; S.ate = Infinity; return; }
  C.r++;
  let pares = C.rod[C.r];
  if (!pares) { C.final = true; const [a, b] = tabela(S); pares = [[a.id, b.id]]; }
  C.jogos = pares.map(([a, b]) => ({a, b, m: 0, ga: 0, gb: 0, ev: [], bola: 0, posse: a, lance: null, xa: 0, xb: 0, fim: false, tempo: 1}));
  S.t.forEach(t => (t.postura = 'normal'));
  S.fase = 'pre'; S.ate = Infinity;
  evento(S, 'pre', {final: C.final});
}
// Postura: para cima, chove chance dos dois lados e a bola fica no campo do outro; segurando, o jogo morre.
const ATAQUE = {atacar: 1.9, normal: 1, segurar: .4}, CEDE = {atacar: 1.85, normal: 1, segurar: .4}, BOLA = {atacar: 1.9, normal: 1, segurar: .5}, CAMPO = {atacar: .22, normal: 0, segurar: -.22};
const risco = T => TATICAS[T.tatica].g;
// PESO: quanto menor, mais a diferença de nota decide o jogo
const PESO = 10;
export function gols(A, B) { return 1.5 * Math.exp((A.f.ata - B.f.def) / PESO + risco(A) + risco(B)) * ATAQUE[A.postura] * CEDE[B.postura]; }
const PG = {D: .5, M: 1.6, A: 3.2}, pesoGol = x => PG[x.j.s] * Math.exp((x.j.o - 75) / 10) * (HABS[x.hab]?.conv ? 1.6 : 1), linhaDe = T => T.time.filter(x => x.j.s !== 'G');
const cortes = V => Math.min(2, quemTem(V, 'carrinho').length) * HABS.carrinho.mult, pesoPasse = x => (x.hab === 'garcom' ? 3 : 1);
/** Quanto as habilidades dos dois times mudam os gols de A contra B (1 = nada). */
export function efeito(A, B) {
  const l = linhaDe(A), W = l.reduce((s, x) => s + pesoGol(x), 0), Q = l.reduce((s, x) => s + pesoPasse(x), 0); let c = 0;
  for (const x of l) { const e = HABS[x.hab]?.conv, g = l.reduce((s, y) => s + (y !== x && y.hab === 'garcom' ? 3 : 0), 0) / (Q - pesoPasse(x)); c += pesoGol(x) / W * ((e ? ESPECIAL * e + (1 - ESPECIAL) * NORMAL : NORMAL) + g * HABS.garcom.mult * (e ? 1 - ESPECIAL : 1)); }
  return c / NORMAL * (1 - cortes(B)) * (quemTem(B, 'paredao').length ? 1 - HABS.paredao.mult : 1);
}
/** Chance de o time `a` do jogo ganhar, empatar e perder se nada mudar até o fim. */
export function previsao(S, g) {
  const A = S.t[g.a], B = S.t[g.b], r = Math.max(0, 90 - g.m) / 90, P = l => { let p = Math.exp(-l); return Array.from({length: 13}, (_, k) => { const x = p; p *= l / (k + 1); return x; }); }, pa = P(gols(A, B) * efeito(A, B) * r), pb = P(gols(B, A) * efeito(B, A) * r), s = [0, 0, 0];
  pa.forEach((x, i) => pb.forEach((y, k) => { const d = g.ga + i - g.gb - k; s[d > 0 ? 0 : d ? 2 : 1] += x * y; })); const t = s[0] + s[1] + s[2]; return s.map(v => v / t);
}
const sorteiaPeso = (S, l, w) => { let x = S.r() * l.reduce((s, y) => s + w(y), 0); for (const y of l) if ((x -= w(y)) <= 0) return y; return l.at(-1); };

const NARRA = {
  gol: ['{p} bate no canto, e é gol!', '{p} sai na cara do goleiro e não perdoa!', '{p} sobe mais que todo mundo e testa para o gol!', 'Golaço! {p} manda no ângulo!', '{p} aproveita o rebote e guarda!', 'Contra-ataque mortal, e {p} faz!'],
  golA: ['{q} enfia a bola, e {p} faz o gol!', '{q} cruza na medida, e {p} completa para o gol!', 'Tabela linda de {q} com {p}: gol!'],
  def: ['{g} se estica todo e salva o chute de {p}.', '{p} chuta forte, e {g} faz grande defesa.', '{g} voa e tira o gol de {p}.', '{p} bate cruzado, e {g} espalma.'],
  fora: ['{p} arrisca de longe, e a bola passa perto.', '{p} isola. A bola foi parar no estacionamento.', '{p} chuta para fora.', '{p} pega embaixo da bola, e ela sobe demais.'],
  imp: ['{q} lança {p}, mas o bandeirinha levanta: impedimento.', '{p} saiu antes da hora. Impedimento marcado.', '{q} demora a soltar a bola, e {p} fica impedido.', 'A zaga sai junta e deixa {p} impedido.'],
  trave: ['NA TRAVE! {p} quase marca.', '{p} solta a bomba, e a bola explode no travessão!'],
  corte: ['{c} dá um carrinho limpo e tira a bola de {p}.', 'Carrinho salvador de {c}! {p} ia chutar.'],
  paredao: ['Paredão! {g} pega um chute que era gol de {p}.', '{g} faz milagre, e {p} não acredita.'],
  bici: {gol: ['DE BICICLETA! {p} faz um golaço!', '{p} voa de costas, acerta a bicicleta e marca!'], def: ['{p} tenta a bicicleta, e {g} salva!'], fora: ['Bicicleta de {p}! Passou perto.'], trave: ['Bicicleta de {p} NA TRAVE!']},
  testa: {gol: ['{q} cruza, {p} sobe mais que todo mundo e faz de cabeça!', 'Testada firme de {p}: gol!'], def: ['{p} cabeceia no canto, e {g} busca.'], fora: ['{p} sobe bem, mas cabeceia para fora.'], trave: ['Cabeçada de {p} na trave!']},
  bomba: {gol: ['QUE BOMBA! {p} acerta de muito longe!', '{p} enche o pé de fora da área: golaço!'], def: ['{p} solta a bomba de longe, e {g} espalma.'], fora: ['A bomba de {p} sai por pouco.'], trave: ['A bomba de {p} faz a trave tremer!']}
};
// O jogo da tela para o relógio quando sai uma chance: a jogada acontece inteira (g.lance) e só no fim dela o placar muda.
// Nos outros jogos da rodada a chance se resolve na hora.
export const TEMPO = {escolha: 12000, corre: 1600, penalti: 4600, minuto: 230, lance: 3700, festa: 2700, folga: 700, impedido: 2700, bandeira: 2300, var: 3500, anulado: 2200, confirmado: 3900, bici: 5650, intervalo: 5600};
// Impedimento: vem além das chances normais, então não tira gol de ninguém. A cada chance esperada, IMP viram bandeira na hora
// e ANULA viram gol que o VAR anula. VARGOL é a parte dos gols legais que também passa pela checagem.
const IMP = .5, ANULA = .13, VARGOL = .13;
const duraLance = l => (l.tipo === 'imp' ? TEMPO.impedido : l.jog === 'bici' ? TEMPO.bici : TEMPO.lance);
const duraDepois = l => l.var && !l.checando ? TEMPO.var : l.anula ? TEMPO.anulado : l.tipo === 'imp' ? TEMPO.bandeira : l.tipo !== 'gol' ? TEMPO.folga : l.var ? TEMPO.confirmado : TEMPO.festa;
export const naTela = S => noAr(S)[0];
/** Jogos com alguém assistindo: cada um tem o próprio relógio. Só com bots, vale o primeiro. */
const noAr = S => { const l = S.camp.jogos.filter(g => !S.t[g.a].bot || !S.t[g.b].bot); return l.length ? l : S.camp.jogos.slice(0, 1); };
// Depois de uma jogada, a bola é de quem recomeça o jogo: até o minuto `ate` ela não muda de lado, e até `calma` nem sai chance
// (é a hora de cobrar o impedimento ou dar a saída). A chance sorteada nesse meio tempo não se perde: espera na fila.
const segura = (g, t, ate, calma) => { g.trava = {t, ate: g.m + ate, calma: g.m + calma}; };
function minuto(S, g) {
  const A = S.t[g.a], B = S.t[g.b], fila = g.fila ||= [];
  g.m++;
  const la = gols(A, B), lb = gols(B, A), tr = g.trava && g.m <= g.trava.ate && g.m < 87 ? g.trava : null;
  // quem está melhor fica mais com a bola e mais perto do gol
  if (tr) g.posse = tr.t;
  else if (S.r() < .3) { const pa = la / ATAQUE[A.postura] / CEDE[B.postura] * BOLA[A.postura], pb = lb / ATAQUE[B.postura] / CEDE[A.postura] * BOLA[B.postura]; g.posse = S.r() < pa / (pa + pb) ? g.a : g.b; }
  g.bola = Math.max(-.8, Math.min(.8, g.bola * .5 + (g.posse === g.a ? 1 : -1) * entre(S, 0, .6) + CAMPO[A.postura] - CAMPO[B.postura]));
  for (const [T, V, l] of [[A, B, la], [B, A, lb]]) if (S.r() < l / 90 / NORMAL) fila.push({t: T.id, v: V.id});
  if (!fila.length) for (const [T, V, l] of [[A, B, la], [B, A, lb]]) { const x = S.r() * 90 / l; if (x < IMP + ANULA) { fila.push({t: T.id, v: V.id, imp: x < ANULA ? 'anula' : 'imp'}); break; } }
  const i = tr ? (g.m <= tr.calma ? -1 : fila.findIndex(f => f.t === tr.t)) : 0;
  if (fila[i]) { const [f] = fila.splice(i, 1); return chance(S, g, S.t[f.t], S.t[f.v], f.imp); }
  vira(S, g);
}
function chance(S, g, T, V, imp) {
  if (imp) return arma(S, g, T, V, imp === 'anula' ? {tipo: 'gol', anula: true, var: true, cm: entre(S, 5, 42)} : {tipo: 'imp'});
  const {p, q} = dupla(S, T);
  if (S.r() < cortes(V)) return arma(S, g, T, V, {p, q, tipo: 'corte', c: um(S, quemTem(V, 'carrinho'))});
  // jogada especial de quem finaliza, ou o passe do garçom
  const hp = habDe(T, p), jog = HABS[hp]?.conv && S.r() < ESPECIAL ? hp : null, gar = !jog && habDe(T, q) === 'garcom', conv = jog ? HABS[jog].conv : NORMAL + (gar ? HABS.garcom.mult : 0);
  const y = S.r(), x = S.r(); let tipo = y < conv ? 'gol' : x < .46 ? 'def' : x < .89 ? 'fora' : 'trave', pega = false;
  if (tipo === 'gol' && quemTem(V, 'paredao').length && S.r() < HABS.paredao.mult) { tipo = 'def'; pega = true; }
  const chec = tipo === 'gol' && !jog && S.r() < VARGOL;
  return arma(S, g, T, V, {p, q, tipo, passe: tipo === 'gol' && (gar || chec || S.r() < .55), ...(jog && {jog}), ...(gar && {gar}), ...(pega && {pega}), ...(chec && {var: true, cm: entre(S, 4, 34)})});
}
const dupla = (S, T) => { const l = linhaDe(T), p = sorteiaPeso(S, l, x => pesoGol(x)), q = sorteiaPeso(S, l.filter(x => x !== p), pesoPasse); return {p: p.j, q: q.j}; };
/** Monta a jogada: p finaliza (ou é pego impedido) e q dá o passe. */
function arma(S, g, T, V, d) {
  const {p, q} = d.p ? d : dupla(S, T);
  g.posse = T.id;
  g.lance = {n: g.nl = (g.nl || 0) + 1, t: T.id, contra: V.id, ...d, p, q, cm: d.cm && Math.round(d.cm)};
  if (noAr(S).includes(g)) return evento(S, 'ataque', {t: T.id, p, g: [g.a, g.b]});
  resolve(S, g);
}
function resolve(S, g) {
  const {t, contra, p, q, tipo, passe, anula, cm} = g.lance, eA = t === g.a, gol = S.t[contra].time.find(x => x.j.s === 'G')?.j, ao = noAr(S).includes(g), G = [g.a, g.b];
  if (g.lance.var && !g.lance.checando && ao) { // bola na rede, mas o placar só muda depois da checagem
    g.lance.checando = true; g.ev.push({m: g.m, tipo: 'var', t, p: p.i, tx: `Bola na rede, mas o VAR checa a posição de ${p.n}.`}); return evento(S, 'var', {t, p, g: G});
  }
  const l = g.lance; g.lance = null;
  if (anula || tipo === 'imp') {
    g.imp = (g.imp || 0) + 1; g.ev.push({m: g.m, tipo: anula ? 'anulado' : 'imp', t, p: p.i, tx: anula ? `Gol anulado! ${p.n} estava ${cm} cm impedido.` : um(S, NARRA.imp).replace('{p}', p.n).replace('{q}', q.n)});
    if (ao) evento(S, anula ? 'anulado' : 'impedido', {t, p, cm, g: G});
    g.posse = contra; g.bola = 0; segura(g, contra, 14, 7); return vira(S, g);
  }
  if (eA) g.xa++; else g.xb++;
  const lista = l.jog ? NARRA[l.jog][tipo] : NARRA[l.pega ? 'paredao' : tipo], novas = lista.filter(f => !(g.usou ||= []).includes(f)); // não repete frase até gastar todas
  let fr = um(S, novas.length ? novas : lista);
  if (!novas.length) g.usou = g.usou.filter(f => !lista.includes(f));
  g.usou.push(fr);
  const ev = {m: g.m, tipo, t, p: p.i};
  if (tipo === 'gol') {
    if (eA) g.ga++; else g.gb++;
    S.camp.art[p.i] = (S.camp.art[p.i] || 0) + 1;
    if (passe && !l.jog) { fr = um(S, NARRA.golA).replace('{q}', q.n); ev.q = q.i; }
    if (l.checando) fr = `Gol confirmado! Por ${cm} cm, ${p.n} estava em posição legal.`;
    evento(S, 'gol', {t, contra, p, g: G, cm: l.checando && cm, jog: l.jog});
  } else if (ao) evento(S, 'quase', {t, g: G, res: tipo, contra, heroi: l.c || (l.pega && gol) || null});
  ev.tx = fr.replace('{p}', p.n).replace('{q}', q.n).replace('{c}', l.c?.n).replace('{g}', gol ? gol.n : 'o goleiro');
  g.ev.push(ev);
  g.posse = contra; g.bola = 0; segura(g, contra, 6, 1); // a saída é de quem se defendeu
  vira(S, g);
}
function vira(S, g) {
  if (g.m === 45) g.ev.push({m: 45, tipo: 'meio', tx: 'Intervalo. Os times trocam de lado.'});
  if (g.m >= 90) { g.fim = true; g.ev.push({m: 90, tipo: 'fim', tx: 'Fim de jogo.'}); }
}
function andaJogo(S) {
  const C = S.camp, ar = noAr(S), resto = C.jogos.filter(g => !ar.includes(g));
  while (S.fase === 'jogo') {
    const vivos = ar.filter(g => !g.acabou);
    if (vivos.length) { // anda o jogo que está mais atrasado; os que ninguém vê acompanham o minuto do mais adiantado
      const d = vivos.reduce((x, g) => (g.ate < x.ate ? g : x));
      S.ate = d.ate; if (S.agora < d.ate) return;
      if (d.lance) { d.ate += duraDepois(d.lance); resolve(S, d); if (ar.every(g => g.fim && !g.lance)) for (const g of resto) while (!g.fim) minuto(S, g); }
      else if (d.fim) d.acabou = true;
      else if (d.m >= 45 && d.tempo !== 2) { // intervalo: os times saem, trocam de lado e quem não deu a primeira saída recomeça
        if (!d.pausa) { d.pausa = true; d.ate += TEMPO.intervalo; evento(S, 'intervalo', {g: [d.a, d.b]}); }
        else { d.pausa = false; d.tempo = 2; d.posse = d.b; d.bola = 0; segura(d, d.b, 6, 2); d.ev.push({m: 46, tipo: 'meio', tx: 'Começa o segundo tempo.'}); d.ate += 400; evento(S, 'segundo', {g: [d.a, d.b]}); }
      }
      else { const m = d.m; C.jogos.forEach(g => { if (g === d || (resto.includes(g) && !g.fim && g.m <= m)) minuto(S, g); }); d.ate += d.lance ? duraLance(d.lance) : TEMPO.minuto; }
      continue;
    }
    for (const g of resto) while (!g.fim) minuto(S, g);
    if (C.final) {
      const g = C.jogos[0];
      if (g.ga === g.gb) return comecaPenaltis(S, g);
      return campeao(S, g.ga > g.gb ? g.a : g.b);
    }
    for (const g of C.jogos) {
      const A = S.t[g.a], B = S.t[g.b];
      A.gp += g.ga; A.gc += g.gb; B.gp += g.gb; B.gc += g.ga;
      if (g.ga > g.gb) { A.pts += 3; A.v++; B.d++; } else if (g.ga < g.gb) { B.pts += 3; B.v++; A.d++; } else { A.pts++; B.pts++; A.e++; B.e++; }
    }
    S.fase = 'pos'; S.ate = Infinity; evento(S, 'apitoFinal');
  }
}
function campeao(S, id) { S.camp.campeao = id; S.camp.vice = S.camp.jogos[0].a === id ? S.camp.jogos[0].b : S.camp.jogos[0].a; S.fase = 'fim'; S.ate = Infinity; evento(S, 'campeao', {t: id}); }

// ---------- pênaltis (só na final)
function comecaPenaltis(S, g) {
  const ordem = id => S.t[id].time.map(x => x.j).filter(j => j.s !== 'G').sort((a, b) => 'AMD'.indexOf(a.s) - 'AMD'.indexOf(b.s) || b.o - a.o);
  S.pen = {a: g.a, b: g.b, na: 0, nb: 0, ca: [], cb: [], oa: ordem(g.a), ob: ordem(g.b)};
  S.fase = 'penalti';
  evento(S, 'penaltis');
  proximoPenalti(S);
}
function proximoPenalti(S) {
  const P = S.pen, eA = P.ca.length === P.cb.length;
  Object.assign(P, {bate: eA ? P.a : P.b, pega: eA ? P.b : P.a, canto: null, pulo: null, f: null, q: null, res: null});
  const o = eA ? P.oa : P.ob; P.j = o[(eA ? P.ca : P.cb).length % o.length];
  S.ate = S.agora + TEMPO.escolha;
}
/** A barra de força desta cobrança: c = ponto certo (0 a 1), v e a = meia largura do verde e do amarelo, ms = tempo de uma ida.
 *  Batedor de nota alta tem o verde maior; a cada cobrança o ponteiro corre mais e, da quinta em diante, o verde aperta. */
export function barra(P) {
  const n = (P.bate === P.a ? P.ca : P.cb).length - (P.res ? 1 : 0), v = Math.max(.028, Math.min(.052, .028 + (P.j.o - 64) * .0011)) * (n > 3 ? .8 : 1);
  return {c: [.72, .64, .78, .68, .74][(n + P.j.i) % 5], v, a: v + .085, ms: Math.max(680, 940 - n * 45)};
}
/** Força de quem não segura a barra (bot ou quem caiu da sala): erra mais ou menos conforme a nota. */
export function forcaBot(S, P) { const b = barra(P), g = Math.sqrt(-2 * Math.log(1 - S.r())) * Math.cos(2 * Math.PI * S.r()); return Math.max(0, Math.min(1, b.c + g * Math.max(.055, .1 - (P.j.o - 64) * .0014))); }
export function qualidade(P, f = P.f) { const b = barra(P), d = f - b.c; return Math.abs(d) <= b.v ? 'perfeito' : Math.abs(d) <= b.a ? 'bom' : d < 0 ? 'fraco' : 'forte'; }
function cobra(S) {
  const P = S.pen; P.f ??= forcaBot(S, P); const q = P.q = qualidade(P), x = S.r(), y = S.r(), igual = P.canto === P.pulo, muro = quemTem(S.t[P.pega], 'paredao').length;
  if (q === 'forte') P.res = x < .75 ? (y < .3 ? 'trave' : 'fora') : igual && y < .5 ? 'defendeu' : 'gol';
  else if (q === 'fraco') P.res = igual ? (x < .97 ? 'defendeu' : 'gol') : P.pulo === 1 && x < .75 ? 'defendeu' : 'gol'; // o goleiro que esperou no meio ainda chega na bola fraca
  else if (igual) P.res = x < (q === 'bom' ? (muro ? .92 : .76) : muro ? .6 : .36) ? 'defendeu' : 'gol';
  else P.res = q === 'bom' && x > .95 ? 'trave' : 'gol';
  const eA = P.bate === P.a; (eA ? P.ca : P.cb).push(P.res === 'gol' ? 1 : 0);
  if (P.res === 'gol') eA ? P.na++ : P.nb++;
  S.ate = S.agora + TEMPO.penalti;
  evento(S, 'cobranca', {res: P.res, t: P.bate, q});
}
function andaPenalti(S) {
  const P = S.pen;
  if (!P.res) { if (P.canto == null) { P.canto = Math.floor(S.r() * 3); P.f = S.r(); } P.pulo ??= Math.floor(S.r() * 3); return cobra(S); } // o tempo acabou: sai de qualquer jeito
  const ra = Math.max(0, 5 - P.ca.length), rb = Math.max(0, 5 - P.cb.length);
  const acabou = P.ca.length < 5 || P.cb.length < 5 ? P.na > P.nb + rb || P.nb > P.na + ra : P.ca.length === P.cb.length && P.na !== P.nb;
  if (acabou) return campeao(S, P.na > P.nb ? P.a : P.b);
  proximoPenalti(S);
}

// ---------- resumo da noite
export function premios(S) {
  const pago = S.hist.filter(h => h.tipo !== 'feira' && h.tipo !== 'janela'), dif = h => h.preco - h.ref;
  const por = (l, f) => l.slice().sort((a, b) => f(b) - f(a))[0];
  const art = Object.entries(S.camp?.art || {}).sort((a, b) => b[1] - a[1])[0];
  const acha = i => S.t.flatMap(t => t.time.map(x => ({t: t.id, j: x.j}))).find(x => x.j.i === +i);
  return {
    pior: por(pago, dif), assalto: por(pago.filter(h => dif(h) < 0), h => (h.ref - h.preco)), caro: por(pago, h => h.preco),
    chapeu: por(pago.filter(h => h.chapeu), h => h.preco), artilheiro: art ? {...acha(art[0]), gols: art[1]} : null
  };
}

// ---------- o que cada técnico pode ver (o segredo dos outros não sai daqui)
export function visao(S, id) {
  const L = S.lote, J = S.jan, aberto = !FECHADAS.includes(S.fase);
  return {
    fase: S.fase, tam: TAM, eu: id, resta: S.ate === Infinity ? null : Math.max(0, S.ate - S.agora), clubes: S.clubes, il: S.il, total: S.lotes.length,
    t: S.t.map(t => ({id: t.id, nome: t.nome, esc: t.esc, bot: !!t.bot, grana: t.grana, time: t.time, chapeu: t.chapeu, tatica: t.tatica, falta: faltam(S, t), pronto: !!t.missao, f: aberto ? t.f : t.id === id ? forca(S, t) : null, res: aberto ? t.res : null, postura: t.postura, pts: t.pts, v: t.v, e: t.e, d: t.d, gp: t.gp, gc: t.gc})),
    opcoes: S.t[id].missao ? null : S.t[id].opcoes.map(m => andamento(S, S.t[id], m)),
    taticas: Object.fromEntries(Object.keys(TATICAS).map(n => [n, n === S.t[id].tatica || podeTatica(S, S.t[id], n)])),
    missao: S.t[id].missao ? andamento(S, S.t[id]) : null,
    lote: L && {j: L.j, tipo: L.tipo, n: L.n, lance: L.lance, lider: L.lider, passou: L.passou, hist: L.hist.slice(-4), ini: L.ini, enviou: Object.keys(L.envios).map(Number), meu: L.envios[id]?.v, ordem: S.fase === 'lance' ? null : L.ordem, dono: L.dono, preco: L.preco, custo: L.custo, podem: L.podem, semChapeu: L.semChapeu, chapeu: L.chapeu, hab: L.hab, giro: L.vendeu != null ? S.agora - L.vendeu : 0,
      jan: L.jan, foi: L.foi, sai: L.jan && L.jan.de !== id ? quemSai(S.t[id], L.j.s) : null, cabe: L.jan ? L.jan.de !== id : cabe(S, S.t[id], L.j), max: maximo(S, S.t[id]), ent: S.t[id].time.filter(x => x.j !== L.j && x.j.c === L.j.c).length, ajuda: ajuda(S, S.t[id], L.j)},
    feira: S.feira && {vez: S.feira.vez, setor: S.feira.setor, op: S.feira.op, precos: S.feira.precos},
    jan: J && {vit: J.vit, ref: J.ref, trocas: J.trocas, comecou: !!J.fila, k: J.k, props: J.props.filter(p => p.de === id || p.para === id)},
    camp: S.camp, pen: S.pen && {...S.pen, canto: S.pen.res || S.pen.bate === id ? S.pen.canto : null, pulo: S.pen.res || S.pen.pega === id ? S.pen.pulo : null, f: S.pen.res || S.pen.bate === id ? S.pen.f : null}
  };
}
