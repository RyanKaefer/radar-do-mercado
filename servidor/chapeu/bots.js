// Os amigos de mentira: cada um tem um jeito de gastar e uma língua solta.
// Eles usam as mesmas portas do motor que uma pessoa usa, sem ver o segredo de ninguém.
import {agir, ajuda, podeFeira, cabe, faltam, maximo, abertas, entrosamento, andamento, quemSai, forcaBot, SETOR, TAM, TEMPO} from './motor.js';

// mao: quanto paga perto do preço justo · pulo: chance de subir o lance de 5 ou 10 · zoa: sobe lance só para encarecer
// tat: a tática preferida · clube: quanto a mais paga pelo time do coração · chap: vontade de dar o chapéu · calma: demora para responder
export const TURMA = [
  {nome: 'Seu Juca', esc: 'gre', cor: '#5b9dff', tat: '5-3-2', mao: .9, pulo: .1, zoa: .02, clube: 1.15, chap: .7, calma: 1.25,
    fala: {caro: ['Com esse dinheiro eu reformava a casa.', 'Tá maluco? Isso é preço de apartamento.'], levei: ['Promoção é comigo mesmo.', 'Achado de brechó.'], perdi: ['Pode ficar. Tá caro.', 'Eu espero a liquidação.'], roubado: ['Ladrão! E eu tinha guardado a nota fiscal!'], roubei: ['Paguei mais caro, mas paguei rindo.'], gol: ['Barato e faz gol. Aprende.'], sofri: ['Foi impedimento. Foi impedimento!']}},
  {nome: 'Marquinhos da Van', esc: 'cor', cor: '#ff9f43', tat: '3-4-3', mao: 1.12, pulo: .5, zoa: .1, clube: 1.2, chap: 1.15, calma: .75,
    fala: {caro: ['Dinheiro foi feito pra gastar!', 'Bota na conta da firma!'], levei: ['É MEU! Bora, bora, bora!', 'Entrou na van, não desce mais.'], perdi: ['Eu ia dar mais, travou aqui.', 'Deixei de propósito.'], roubado: ['Ah, não! Devolve meu jogador!'], roubei: ['Chapéu com gosto! Tchau!'], gol: ['EU FALEI! EU FALEI!'], sofri: ['Calma, tá tudo sob controle.']}},
  {nome: 'Nanda Planilha', esc: 'cru', cor: '#a78bfa', tat: '4-4-2', mao: 1, pulo: .15, zoa: .04, clube: 1, chap: .95, calma: 1,
    fala: {caro: ['Isso está 30% acima da minha planilha.', 'Erro de cálculo clássico.'], levei: ['Exatamente o que eu tinha previsto.', 'Célula B7: contratado.'], perdi: ['Passou do meu teto. Sigo o plano.', 'Vai faltar dinheiro para você depois.'], roubado: ['Isso não estava na planilha.'], roubei: ['Reservei verba para isso desde o começo.'], gol: ['A probabilidade era de 34%. Obrigada.'], sofri: ['Vou recalcular tudo.']}},
  {nome: 'Betão do Chapéu', esc: 'vas', cor: '#a3e635', tat: '3-5-2', mao: 1.02, pulo: .3, zoa: .12, clube: 1.1, chap: 1.7, calma: .85,
    fala: {caro: ['Paga aí que depois eu pego.', 'Compra pra mim, compra.'], levei: ['Esse foi no lance limpo, hein.', 'Nem precisei do chapéu.'], perdi: ['Tô só anotando quem eu vou roubar.', 'Dorme com um olho aberto.'], roubado: ['Roubaram o Betão? Logo o Betão?!'], roubei: ['Com licença, isso aqui é meu.', 'Olha o chapéééu!'], gol: ['Esse aí veio com o vento.'], sofri: ['Tem volta.']}},
  {nome: 'Dona Cida', esc: 'bah', cor: '#2dd4a7', tat: '5-4-1', mao: .97, pulo: .2, zoa: .05, clube: 1.35, chap: .9, calma: 1.1,
    fala: {caro: ['Meu filho, você está bem?', 'Quem te deu esse cartão?'], levei: ['Vem com a tia, vem.', 'Esse menino é bonzinho.'], perdi: ['Deus tá vendo.', 'Tudo bem. Eu nem queria.'], roubado: ['Isso não se faz com uma senhora.'], roubei: ['Desculpa, querido. Negócios.'], gol: ['Eu rezei pra esse gol.'], sofri: ['Que juiz horroroso.']}},
  {nome: 'Léo Zoeira', esc: 'fla', cor: '#38dbff', tat: '4-2-4', mao: 1.04, pulo: .35, zoa: .28, clube: 1.12, chap: 1.1, calma: .8,
    fala: {caro: ['KKKKKK eu só queria encarecer.', 'Caiu! Caiu na minha!'], levei: ['Opa, era pra você cobrir...', 'Comprei sem querer, mas vai jogar.'], perdi: ['Valeu, meu trabalho aqui está feito.', 'Paga aí, campeão.'], roubado: ['Tá, essa foi boa. Odiei.'], roubei: ['Print nisso. PRINT NISSO.'], gol: ['Posta no grupo! Posta no grupo!'], sofri: ['Caiu minha internet.']}},
  {nome: 'Professor Abreu', esc: 'pal', cor: '#facc15', tat: '4-2-3-1', mao: 1.03, pulo: .12, zoa: .03, clube: 1.08, chap: .85, calma: 1.15,
    fala: {caro: ['Faltou leitura de jogo no seu lance.', 'Emoção não ganha campeonato.'], levei: ['Peça-chave do meu sistema.', 'Jogador inteligente, tático.'], perdi: ['Não encaixava no modelo.', 'Tenho alternativas mapeadas.'], roubado: ['Fui surpreendido. Mérito do adversário.'], roubei: ['Transição rápida. Bola recuperada.'], gol: ['Jogada treinada.'], sofri: ['Sofremos na bola parada.']}}
];

const R = (S, a, b) => a + S.r() * (b - a);
/** Quanto este jogador vale para este técnico, agora. */
export function vale(S, T, j) {
  const P = T.bot || T.auto, L = S.lote;
  const cole = T.time.filter(x => x.j.c === j.c).length;
  let v = S.ref(j.o + (cole ? Math.min(3, cole) * 3.2 : 0));
  if (ajuda(S, T, j, L?.lance || 0)) v *= 1.3;
  if (j.c === T.esc) v *= P.clube;
  // Quem tem mais dinheiro por vaga que os outros pode pagar mais; quem tem menos, segura
  const porVaga = t => t.grana / Math.max(1, faltam(S, t)), outros = S.t.filter(t => faltam(S, t) > 0);
  const media = outros.reduce((s, t) => s + porVaga(t), 0) / Math.max(1, outros.length);
  v *= Math.max(.55, Math.min(2.5, (porVaga(T) / media) ** .8 * (media / (200 / TAM)) ** .7));
  // Poucos lotes para as vagas que faltam: não dá para escolher muito
  const vem = S.lotes.slice(S.il + 1).filter(l => cabe(S, T, l.j)).length;
  if (vem < faltam(S, T) * 2.2) v *= 1.25;
  return v * P.mao;
}

// ---------- janela: quanto o time melhora, em pontos de nota somados, se sair um jogador e entrar outro
function pontos(S, T, meu) { const e = T.time.reduce((s, x) => s + x.j.o + entrosamento(T, x.j), 0); return e + (meu && T.missao && andamento(S, T).ok ? 22 : 0); }
export function melhora(S, T, sai, entra, meu = true) { const antes = pontos(S, T, meu), t = {...T, time: T.time.map(x => (x.j === sai ? {...x, j: entra} : x))}; return pontos(S, t, meu) - antes; }
const MOEDA = 3; // R$ mi que um ponto vale na troca
/** Até quanto este técnico paga num lote da janela: o dinheiro não serve para mais nada depois, então no fim ele solta a mão. */
export function valeJan(S, T, j) {
  const L = S.lote; if (L.jan.de === T.id) return 0;
  const g = melhora(S, T, quemSai(T, j.s).j, j), falta = L.jan.m - L.jan.k;
  return g < 1 ? 0 : Math.min(T.grana, g * 3.4 * (T.bot || T.auto).mao * (1 + 1.3 / (falta + 1)));
}
function negocia(S, B, bots) {
  const J = S.jan; if (B.jan !== J) { B.jan = J; B.tro = {}; B.viu = {}; }
  for (const t of bots) {
    const m = B.tro[t.id] ||= {prox: S.agora + R(S, 2500, 11000), n: 0, vit: false, nao: {}};
    if (!m.vit) { // põe na vitrine alguém que não entrosa com o time, menos o craque
      m.vit = true; const l = t.time.filter(x => x.j.s !== 'G' && !entrosamento(t, x.j)).sort((a, b) => b.j.o - a.j.o).slice(1);
      if (t.bot && l.length && S.r() < .6) agir(S, t.id, {tipo: 'vitrine', j: l[Math.floor(S.r() * l.length)].j.i});
    }
    const p = J.props.find(p => p.para === t.id);
    if (p) {
      const em = B.viu[p.n] ??= S.agora + R(S, 1300, 3600); if (S.agora < em) continue;
      const g = melhora(S, t, S.t[t.id].time.find(x => x.j.i === p.quer)?.j, S.t[p.de].time.find(x => x.j.i === p.da)?.j), v = g * MOEDA + Math.max(-60, Math.min(60, p.din));
      agir(S, t.id, {tipo: t.bot && v >= 1 + R(S, 0, 4) ? 'aceitar' : 'recusar', n: p.n}); continue;
    }
    if (!t.bot || S.agora < m.prox || m.n >= 2 || J.props.some(p => p.de === t.id)) continue;
    m.prox = S.agora + R(S, 7000, 16000); m.n++;
    // procura uma troca boa para ele e que o outro tenha motivo para aceitar (sem saber a missão do outro)
    let bom = null, nota = 0;
    for (const o of S.t) if (o !== t && !J.props.some(p => p.para === o.id)) for (const y of o.time) for (const x of t.time) {
      if (x.j.s !== y.j.s || m.nao[x.j.i + '-' + y.j.i]) continue;
      const a = melhora(S, t, x.j, y.j), b = melhora(S, o, y.j, x.j, false); if (a <= 1) continue;
      const din = b >= 1 ? 0 : Math.ceil((1.5 - b) * MOEDA); if (din > t.grana * .6 || din > a * MOEDA) continue;
      const n = (a - din / MOEDA + Math.max(0, b) * .5) * R(S, .5, 1.3) * (o.bot ? 1 : 1.5); if (n > nota) { nota = n; bom = {para: o.id, da: x.j.i, quer: y.j.i, din}; }
    }
    if (bom) { m.nao[bom.da + '-' + bom.quer] = 1; agir(S, t.id, {tipo: 'propor', ...bom}); }
  }
}

const fala = (S, T, que, B) => { if (!T.bot || S.agora < (T.mudo || 0)) return; const l = T.bot.fala[que]; if (!l) return; T.mudo = S.agora + 7000; B.falas.push({t: T.id, tx: l[Math.floor(S.r() * l.length)], em: S.agora}); };

export function criarBots() { return {falas: [], lote: null, visto: 0}; }

const jeito = t => t.bot || t.auto;
/** Zoeiras prontas da sala online: as únicas mensagens que um jogador manda para o outro. */
export const ZOAS = ['Tá caro!', 'Leva, leva!', 'É meu!', 'Que pechincha!', 'Ladrão!', 'Kkkkk', 'Golaço!', 'Foi roubado!', 'Chora!', 'Bora!'];

/** Chamar logo depois de andar(). B guarda o que os bots estão pensando. */
export function pensar(S, B) {
  // auto: a pessoa caiu da sala online, e alguém da turma joga por ela até a volta
  const bots = S.t.filter(t => t.bot || t.auto), L = S.lote;
  if (S.fase === 'missao') { for (const t of bots) if (!t.missao) agir(S, t.id, {tipo: 'missao', id: t.opcoes[Math.floor(S.r() * 2)]}); }

  if (S.fase === 'trocas') negocia(S, B, bots);
  if (L && B.lote !== L) { // lote novo: cada um decide até onde vai
    B.lote = L; B.p = {};
  }
  if (L) {
    for (const t of bots) {
      if (B.p[t.id]) continue;
      if (L.jan) { B.p[t.id] = {teto: Math.floor(Math.min(t.grana, valeJan(S, t, L.j) * R(S, .8, 1.15))), em: 0, chap: 0}; continue; }
      const v = vale(S, t, L.j) * R(S, .82, 1.2);
      const zoa = S.r() < jeito(t).zoa ? S.ref(L.j.o) * R(S, .5, .85) : 0;
      B.p[t.id] = {teto: Math.min(maximo(S, t), Math.max(1, Math.round(Math.max(v, zoa)))), em: 0, chap: 0};
    }
  }
  if (S.fase === 'lance' && L) {
    const gente = S.t.some(t => !t.bot && !t.auto && !L.passou[t.id]), ritmo = gente ? 1 : .55;
    for (const t of bots) {
      const p = B.p[t.id];
      if (L.passou[t.id]) continue;
      if (L.tipo === 'cegas') {
        if (!L.envios[t.id]) { p.em ||= S.agora + R(S, 1200, 6500) * ritmo; if (S.agora >= p.em) agir(S, t.id, {tipo: 'envelope', v: Math.min(maximo(S, t), Math.max(1, Math.round(p.teto * R(S, .72, 1))))}); }
      } else if (L.tipo === 'queda') {
        p.alvo ??= p.teto * R(S, .8, 1.02);
        if (L.lance <= p.alvo) { p.em ||= S.agora + R(S, 120, 900); if (S.agora >= p.em && agir(S, t.id, {tipo: 'pega'})) break; }
      } else if (L.lider !== t.id) {
        if (p.teto <= L.lance) { p.em = 0; if (S.r() < .06) agir(S, t.id, {tipo: 'passar'}); continue; }
        if (!p.em || p.vi !== L.lance) { p.vi = L.lance; p.em = S.agora + R(S, 500, 2300) * jeito(t).calma * ritmo; }
        if (S.agora >= p.em) {
          const folga = p.teto - L.lance, pula = S.r() < jeito(t).pulo;
          let v = L.lance + (folga > 24 && pula ? 10 : folga > 9 && (pula || L.lance < p.teto * .45) ? 5 : folga > 4 && S.r() < .3 ? 2 : 1);
          if (agir(S, t.id, {tipo: 'lance', v: Math.min(v, p.teto)})) break;
        }
      }
    }
  }
  if (S.fase === 'martelo' && L) for (const t of bots) {
    if (!L.podem.includes(t.id) || L.semChapeu[t.id] || L.chapeu) continue;
    const p = B.p[t.id];
    if (!p.chap) { // guardar o chapéu vale algo no começo e nada no fim
      const passado = Math.min(1, S.t.reduce((s, x) => s + x.time.length, 0) / (S.t.length * TAM));
      const quer = vale(S, t, L.j) * R(S, .8, 1.1) * (1.05 + .55 * passado) * (.6 + .4 * jeito(t).chap) * (L.hab ? 1.22 : 1);
      p.chap = quer > L.custo && L.j.o >= 74 ? S.agora + R(S, 1300, 3900) : -1;
    }
    if (p.chap < 0) { if (S.r() < .05) agir(S, t.id, {tipo: 'passar'}); } else if (S.agora >= p.chap && agir(S, t.id, {tipo: 'chapeu'})) break;
  }
  if (S.fase === 'feira') { const t = S.t[S.feira.vez]; if (t.auto) S.ate = Math.min(S.ate, S.agora + 900); if ((t.bot || t.auto) && S.ate - S.agora < 150) agir(S, t.id, {tipo: 'feira', j: podeFeira(S).sort((a, b) => b.o + T3(t, b) - a.o - T3(t, a))[0].i}); }
  if (S.fase === 'jogo') for (const g of S.camp.jogos) for (const [id, dif] of [[g.a, g.ga - g.gb], [g.b, g.gb - g.ga]]) {
    const t = S.t[id]; if (!(t.bot || t.auto) || g.fim) continue;
    const quer = g.m < 55 ? 'normal' : dif < 0 ? 'atacar' : dif > 0 && g.m > 72 ? 'segurar' : 'normal';
    if (t.postura !== quer && S.r() < .02) agir(S, id, {tipo: 'postura', p: quer});
  }
  if (S.fase === 'penalti' && !S.pen.res) for (const [id, k] of [[S.pen.bate, 'canto'], [S.pen.pega, 'pulo']]) {
    if (!(S.t[id].bot || S.t[id].auto) || S.pen[k] != null) continue;
    const x = S.r(); if (S.ate - S.agora < TEMPO.escolha - 1700) agir(S, id, {tipo: 'penalti', ...(k === 'canto' && {f: forcaBot(S, S.pen)}), l: x < .42 ? 0 : x < .58 ? 1 : 2});
  }

  // Provocações
  for (const e of S.ev) {
    if (e.i < B.visto) continue;
    B.visto = e.i + 1;
    const T = S.t[e.t], outro = () => { const l = bots.filter(t => t.id !== e.t); return l[Math.floor(S.r() * l.length)]; };
    if (e.tipo === 'vendido') {
      const ref = S.ref(e.j.o);
      if (e.preco > ref * 1.4 && e.preco > 15) { const o = outro(); if (o) fala(S, o, 'caro', B); }
      else if (S.r() < .4) { if (T.bot) fala(S, T, 'levei', B); else { const o = outro(); if (o) fala(S, o, 'perdi', B); } }
    } else if (e.tipo === 'chapeu') { T.mudo = 0; S.t[e.de].mudo = 0; fala(S, T, 'roubei', B); fala(S, S.t[e.de], 'roubado', B); }
    else if (e.tipo === 'troca') fala(S, S.t[S.r() < .5 ? e.t : e.de], 'levei', B);
    else if (e.tipo === 'gol') { if (S.r() < .6) fala(S, T, 'gol', B); if (S.r() < .4) fala(S, S.t[e.contra], 'sofri', B); }
  }
  if (B.falas.length > 40) B.falas.splice(0, 20);
}
const T3 = (t, j) => 4 * t.time.filter(x => x.j.c === j.c).length;
export {abertas, SETOR};
