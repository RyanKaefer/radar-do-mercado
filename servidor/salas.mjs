// Leilão do Brasileirão (antes, Chapéu) com amigos: salas na memória, sem conta e sem banco. Quem cria manda o link; lugar vazio vira bot.
// O jogo inteiro roda aqui, com o mesmo motor do navegador (chapeu/motor.js). Cada pessoa recebe por um fluxo
// aberto (uma linha de JSON por mudança) só o que pode ver, e manda os toques em pedidos separados.
//   POST /sala                {k, nome, esc, tat, n}  abre a sala
//   POST /sala                {k, ..., geral: true}      procura partida: senta com quem também está procurando
//   POST /sala/COD/entra      {k, nome, esc, tat}
//   POST /sala/COD/fluxo      {k}                     fica aberto: {a: relógio, c: tudo} e depois {a, d: mudança, e: eventos, p: só seu}
//   POST /sala/COD/acao       {k, a: {tipo, ...}}
// k é o segredo de cada navegador: reconecta no mesmo lugar e nunca vai para os outros.
import {randomInt} from 'node:crypto';
import {criar, agir, andar, tabela, premios, FECHADAS, TATICAS} from './chapeu/motor.js';
import {TURMA, ZOAS, criarBots, pensar} from './chapeu/bots.js';
import {CLUBES} from './chapeu/dados.js';
import {criarElenco} from './elenco.mjs';
import {ofensivo} from './nomes.mjs';

export const NOITES = 5, PONTOS = [5, 3, 2, 1];
const PRAZO = {missao: 40_000, missoes: 45_000, trocas: 80_000, pre: 15_000, pos: 12_000}; // ninguém fica preso esperando quem saiu para beber água
// Partida geral: mesa de 4, 6 ou 8 que abre sozinha; se os pedidos forem diferentes, vale o maior. Quem chega logo no começo do leilão assume o time de um bot.
const BUSCA = {espera: 30_000, chegou: 10_000, cheia: 5_000, ateLote: 12};
const LETRAS = 'BCDFGHJKMNPQRSTVWXZ23456789', MESAS = [4, 6, 8], MAX_GENTE = 8;
const CORES = ['#ff3b5c', '#4dd0ff', '#ffd23f', '#7ee081', '#c79bff', '#ff9f43', '#ff8fc7', '#9fb4c7'];

// ---------- o que mudou entre dois retratos: {s: valores novos, x: chaves que sumiram, d: mudanças lá dentro}
export function muda(a, b) {
  const s = {}, d = {}, x = []; let tem = false;
  for (const k in b) {
    const p = a[k], q = b[k];
    if (p === q) continue;
    if (p && q && typeof p === 'object' && typeof q === 'object' && Array.isArray(p) === Array.isArray(q) && !(Array.isArray(p) && q.length < p.length)) {
      const m = muda(p, q); if (m) { d[k] = m; tem = true; }
    } else if (!(k in a) || !(p !== p && q !== q)) { s[k] = q; tem = true; }
  }
  for (const k in a) if (!(k in b)) { x.push(k); tem = true; }
  return tem ? {...(Object.keys(s).length && {s}), ...(x.length && {x}), ...(Object.keys(d).length && {d})} : null;
}

// ---------- retrato da noite para todos (sem missão, envelope ou canto de pênalti de ninguém)
const ji = j => (j ? j.i : null), n2 = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const infinito = v => (v === Infinity ? null : Math.round(v));
function lanceDe(l) { if (!l) return null; const o = {...l, p: ji(l.p), q: ji(l.q)}; if (l.c) o.c = ji(l.c); return o; }
export function retrato(S, B) {
  const L = S.lote, F = S.feira, N = S.jan, C = S.camp, P = S.pen;
  const aberto = !FECHADAS.includes(S.fase);
  return {
    fase: S.fase, ate: infinito(S.ate), clubes: S.clubes.slice(), il: S.il, total: S.lotes.length,
    t: S.t.map(t => ({nome: t.nome, esc: t.esc, cor: t.cor, bot: !!t.bot, auto: !!t.auto, grana: t.grana, chapeu: t.chapeu, tatica: t.tatica, pronto: !!t.missao, postura: t.postura ?? null,
      time: t.time.map(x => [x.j.i, x.preco, x.como, x.hab]), ...(aberto && {missao: t.missao, f: t.f && Object.fromEntries(Object.entries(t.f).map(([k, v]) => [k, n2(v)])), res: t.res && {...t.res}}),
      ...(C && {pts: t.pts, v: t.v, e: t.e, d: t.d, gp: t.gp, gc: t.gc})})),
    lote: L ? {j: ji(L.j), tipo: L.tipo, n: L.n, ...(L.tipo === 'queda' && S.fase === 'lance' ? {} : {lance: L.lance}), lider: L.lider, passou: {...L.passou}, hist: L.hist.slice(-4).map(h => ({...h})), enviou: Object.keys(L.envios).map(Number),
      ini: L.ini ?? null, passo: L.passo ?? null, comeco: L.comeco ?? null, preco: L.preco, custo: L.custo ?? null, dono: L.dono, chapeu: L.chapeu && {...L.chapeu}, ordem: S.fase !== 'lance' && L.ordem ? L.ordem.map(o => ({...o})) : null,
      podem: L.podem ? L.podem.slice() : null, semChapeu: {...L.semChapeu}, hab: L.hab ?? null, vendeu: L.vendeu ?? null, ...(L.jan && {jan: {...L.jan}, foi: L.foi ?? null})} : null,
    feira: F?.op ? {vez: F.vez, setor: F.setor, op: F.op.map(ji), precos: {...F.precos}} : null,
    jan: N ? {vit: {...N.vit}, ref: N.ref.map(ji), trocas: N.trocas.map(t => ({...t})), comecou: !!N.fila, k: N.k} : null,
    camp: C ? {r: C.r, rod: C.rod, final: C.final, campeao: C.campeao, vice: C.vice ?? null, art: S.fase === 'fim' ? {...C.art} : {},
      jogos: C.jogos.map(g => ({a: g.a, b: g.b, m: g.m, ga: g.ga, gb: g.gb, bola: n2(g.bola), posse: g.posse, fim: g.fim, tempo: g.tempo, pausa: !!g.pausa, ev: g.ev.slice(), lance: lanceDe(g.lance)}))} : null,
    pen: P ? {a: P.a, b: P.b, na: P.na, nb: P.nb, ca: P.ca.slice(), cb: P.cb.slice(), j: ji(P.j), bate: P.bate, pega: P.pega, res: P.res, canto: P.res ? P.canto : null, pulo: P.res ? P.pulo : null, f: P.res ? n2(P.f) : null, q: P.res ? P.q : null} : null,
    hist: S.fase === 'fim' ? S.hist.map(h => ({...h, j: ji(h.j)})) : [],
    falas: B.falas.slice(-5)
  };
}
const evento = e => { const o = {...e}; for (const k of ['j', 'p', 'heroi']) if (o[k] && typeof o[k] === 'object') o[k] = o[k].i; return o; };
/** Só o dono do lugar recebe isto. */
export function segredo(S, id) {
  const T = S.t[id], P = S.pen;
  return {...(S.jan && {sai: {...T.sai}, props: S.jan.props.filter(p => p.de === id || p.para === id).map(p => ({...p}))}), missao: T.missao, opcoes: T.missao ? null : T.opcoes, envio: S.lote?.envios[id]?.v ?? null, canto: P && P.bate === id ? P.canto : null, pulo: P && P.pega === id ? P.pulo : null};
}

export function criarSalas({Erro, lim, ipDe, relogio = () => performance.now(), max = 300, ligado = true, elenco = criarElenco()}) {
  const salas = new Map();
  const HORA = 3_600_000, sorte = l => l[randomInt(l.length)], mistura = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const chaveOk = k => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k);

  // ---------- gente
  function nomeDe(sala, bruto, eu) {
    let n = String(bruto ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._'!?-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
    if (ofensivo(n)) throw new Erro(400, 'Escolha outro nome.');
    if (!n || /^voc[eê]$/i.test(n)) n = 'Técnico';
    const usado = x => sala.gente.some(p => p !== eu && p.nome.toLowerCase() === x.toLowerCase()) || TURMA.some(b => b.nome.toLowerCase() === x.toLowerCase());
    if (!usado(n)) return n;
    for (let i = 2; ; i++) { const x = n.slice(0, 13).trim() + ' ' + i; if (!usado(x)) return x; }
  }
  const escLivre = (sala, quer, eu) => { const tem = new Set(sala.gente.filter(p => p !== eu).map(p => p.esc)), l = Object.keys(CLUBES).filter(c => !tem.has(c)); return Object.hasOwn(CLUBES, quer) && !tem.has(quer) ? quer : sorte(l); };
  const perfil = (sala, p, c) => { if ('nome' in c) p.nome = nomeDe(sala, c.nome, p); if ('esc' in c || !p.esc) p.esc = escLivre(sala, c.esc, p); if ('tat' in c || !p.tat) p.tat = Object.hasOwn(TATICAS, c.tat) ? c.tat : p.tat || '4-3-3'; };
  function novaPessoa(sala, corpo) {
    if (!Number.isInteger(corpo.v)) throw new Erro(400, 'O jogo foi atualizado. Recarregue a página para jogar com amigos.'); // página aberta desde antes dos elencos que se atualizam sozinhos
    const p = {id: sala.prox, k: corpo.k, nome: '', esc: '', tat: '', con: new Set(), visto: relogio(), zoou: 0, saiu: false};
    perfil(sala, p, {nome: corpo.nome, esc: corpo.esc, tat: corpo.tat}); sala.prox++; sala.gente.push(p); ajustaMesa(sala); return p;
  }
  const ajustaMesa = sala => { sala.mesa = Math.max(sala.quer, MESAS.find(m => m >= sala.gente.length) || 8); };
  // Assume o time do bot que menos gastou, com a missão que ele já tinha
  function assume(sala, p) {
    const {S, B} = sala; if (!S || !['missao', 'abre', 'lance', 'revela', 'martelo', 'chapeu', 'encalhou'].includes(S.fase) || S.il >= BUSCA.ateLote) return null;
    const T = S.t.filter(t => t.bot).sort((a, b) => b.grana - a.grana)[0]; if (!T) return null;
    const antes = T.nome, tem = new Set(S.t.filter(t => t !== T).map(t => t.esc)); if (tem.has(p.esc)) p.esc = sorte(Object.keys(CLUBES).filter(c => !tem.has(c)));
    Object.assign(T, {bot: null, auto: null, nome: p.nome, esc: p.esc, cor: CORES[T.id % CORES.length]}); if (S.fase === 'missao') T.missao = null;
    delete B.p?.[T.id]; if (S.lote && S.lote.passou[T.id] === 'passou') delete S.lote.passou[T.id];
    agir(S, T.id, {tipo: 'tatica', v: p.tat}); p.tat = T.tatica; sala.lugar[T.id] = p.id; B.falas.push({t: T.id, tx: 'Cheguei!', em: Math.round(S.agora)}); return antes;
  }
  function procura(corpo, ip) {
    const t = relogio(), {k} = corpo, n = MESAS.includes(corpo.n) ? corpo.n : 4, igual = s => +(s.mesa === n), l = [...salas.values()].filter(s => s.geral).sort((a, b) => igual(b) - igual(a) || b.gente.length - a.gente.length);
    const minha = l.find(s => s.S?.fase !== 'fim' && s.gente.some(p => p.k === k && !p.saiu)); if (minha) return {cod: minha.cod};
    if (lim.estourou('prc:' + ip, 240)) throw new Erro(429, 'Muitas buscas seguidas. Espere um pouco e tente de novo.'); lim.contar('prc:' + ip, HORA);
    const vaga = l.find(s => !s.S && s.gente.length < s.mesa);
    if (vaga) { vaga.quer = Math.max(vaga.quer, n); novaPessoa(vaga, corpo); vaga.comecaEm = vaga.gente.length >= vaga.mesa ? t + BUSCA.cheia : Math.max(vaga.comecaEm, t + BUSCA.chegou); vaga.mexeu = true; return {cod: vaga.cod}; }
    for (const s of l) if (s.S && s.gente.some(naSala) && !s.gente.some(p => p.k === k)) { // já começou, mas ainda dá tempo
      if (s.mesa < n || !s.S.t.some(x => x.bot) || s.S.il >= BUSCA.ateLote) continue;
      const p = novaPessoa(s, corpo), troca = assume(s, p); if (troca) { s.mexeu = true; return {cod: s.cod, troca}; } some(s, p);
    }
    return null;
  }
  const naSala = p => !p.saiu && p.con.size > 0, ausente = (p, ms) => p.saiu || (!p.con.size && relogio() - p.visto > ms);
  const doDono = sala => sala.gente.find(p => p.id === sala.dono);

  // ---------- noite
  function comeca(sala) {
    if (!sala.liga || sala.liga.noite >= NOITES) sala.liga = {noite: 0, hist: [], tec: []};
    const joga = sala.gente.filter(p => !ausente(p, 60_000)).slice(0, MAX_GENTE); if (!joga.length) return;
    const n = Math.max(sala.quer, MESAS.find(m => m >= joga.length)), usados = new Set(joga.map(p => p.esc));
    // os bots que já estão na liga voltam na noite seguinte
    const deCasa = sala.liga.tec.filter(t => t.bot).map(t => t.id), turma = mistura(TURMA).sort((a, b) => deCasa.includes(b.nome) - deCasa.includes(a.nome)).slice(0, n - joga.length);
    const tecnicos = [...joga.map(p => ({nome: p.nome, esc: p.esc, tatica: p.tat, bot: null})), ...turma.map(b => { const esc = usados.has(b.esc) ? sorte(Object.keys(CLUBES).filter(c => !usados.has(c) && !turma.some(x => x.esc === c))) : b.esc; usados.add(esc); return {nome: b.nome, esc, bot: b}; })];
    const E = elenco.agora(), S = criar({sem: randomInt(2 ** 31), jogadores: E.JOGADORES, tecnicos});
    S.t.forEach((t, i) => { t.cor = i < joga.length ? CORES[i % CORES.length] : t.bot.cor; });
    Object.assign(sala, {v: E.V, S, B: criarBots(), t0: relogio(), noite: sala.noite + 1, lugar: joga.map(p => p.id), prontos: new Set(), chaveFase: '', prazo: null, contou: false, evVisto: 0});
  }
  function fecha(sala) { // a noite acabou: pontos da liga
    sala.contou = true; const {S, liga} = sala, C = S.camp, P = premios(S);
    const ordem = [C.campeao, C.vice, ...tabela(S).map(t => t.id).filter(i => i !== C.campeao && i !== C.vice)];
    ordem.forEach((id, i) => {
      const t = S.t[id], quem = t.bot ? t.bot.nome : 'p' + sala.lugar[id]; let r = liga.tec.find(x => x.id === quem);
      if (!r) liga.tec.push(r = {id: quem, bot: !!t.bot, pts: 0, tit: 0});
      Object.assign(r, {nome: t.nome, esc: t.esc}); r.pts += PONTOS[i] || 0; if (!i) r.tit++;
    });
    liga.noite++;
    liga.hist.push({campeao: S.t[C.campeao].nome, pior: P.pior ? `${P.pior.j.n} por R$ ${P.pior.preco} mi (${S.t[P.pior.t].nome})` : ''});
  }
  const esperando = sala => sala.lugar.map((id, i) => [sala.gente.find(p => p.id === id), i]).filter(([p, i]) => p && naSala(p) && !sala.S.t[i].auto && !sala.prontos.has(i));
  function anda(sala) {
    const {S, B} = sala, alvo = relogio() - sala.t0;
    sala.lugar.forEach((id, i) => { // quem caiu joga no automático até voltar
      if (id == null) return;
      const p = sala.gente.find(x => x.id === id), fora = !p || ausente(p, 15_000), T = S.t[i];
      if (fora && !T.auto) T.auto = TURMA[i % TURMA.length]; else if (!fora && T.auto && naSala(p)) T.auto = null;
    });
    for (let i = 0; i < 60 && S.agora < alvo; i++) { andar(S, Math.min(alvo, S.agora + 50)); pensar(S, B); if (S.fase === 'fim') break; }
    if (S.agora < alvo - 1) sala.t0 += alvo - S.agora; // o servidor parou por um tempo: retoma de onde estava
    const ch = S.fase + (S.camp ? S.camp.r + '' + S.camp.final : '');
    if (ch !== sala.chaveFase) { sala.chaveFase = ch; sala.prontos = new Set(); sala.prazo = PRAZO[S.fase] ? S.agora + PRAZO[S.fase] : null; }
    if (sala.prazo != null) {
      const acabou = S.agora >= sala.prazo;
      if (S.fase === 'missao') { if (acabou) for (const t of S.t) if (!t.missao) agir(S, t.id, {tipo: 'missao', id: sorte(t.opcoes)}); }
      else if (acabou || !esperando(sala).length) { sala.prazo = null; agir(S, 0, {tipo: 'segue'}); }
    }
    if (S.fase === 'fim' && !sala.contou) fecha(sala);
  }

  // ---------- quem recebe o quê
  const comum = sala => ({
    cod: sala.cod, mesa: sala.mesa, quer: sala.quer, dono: sala.dono, noite: sala.noite, noites: NOITES, prazo: sala.prazo ?? null, prontos: sala.S ? [...sala.prontos] : [], lugar: sala.S ? Array.from(sala.lugar, x => x ?? null) : [],
    gente: sala.gente.filter(p => !p.saiu || sala.S).map(p => ({id: p.id, nome: p.nome, esc: p.esc, tat: p.tat, on: naSala(p)})),
    geral: !!sala.geral, comeca: sala.geral && !sala.S ? Math.round(sala.comecaEm - sala.nasc) : null, liga: sala.geral ? null : sala.liga && {noite: sala.liga.noite, hist: sala.liga.hist.map(h => ({...h})), tec: sala.liga.tec.map(t => ({...t}))},
    v: sala.S ? sala.v : 0, jogo: sala.S ? retrato(sala.S, sala.B) : null
  });
  const seu = (sala, p) => { const l = sala.S ? sala.lugar.indexOf(p.id) : -1; return {eu: p.id, lugar: l < 0 ? null : l, ...(l >= 0 && segredo(sala.S, l))}; };
  const agoraDe = sala => Math.round(relogio() - (sala.S ? sala.t0 : sala.nasc));
  const escreve = (c, txt) => { if (c.res.destroyed || c.res.writableEnded) return; if (c.res.writableLength > 1_500_000) return c.res.destroy(); c.res.write(txt); c.em = relogio(); };
  function espalha(sala) {
    const novo = comum(sala), d = sala.pub ? muda(sala.pub, novo) : null, S = sala.S; sala.pub = novo; sala.mexeu = false;
    const evs = S ? S.ev.filter(e => e.i >= sala.evVisto).map(evento) : []; if (S) sala.evVisto = S.nev;
    const base = `"a":${agoraDe(sala)}` + (d ? `,"d":${JSON.stringify(d)}` : '') + (evs.length ? `,"e":${JSON.stringify(evs)}` : '');
    for (const p of sala.gente) for (const c of p.con) {
      const eu = JSON.stringify(seu(sala, p)), meu = eu !== c.eu; if (!d && !evs.length && !meu) { if (relogio() - c.em > 4000) escreve(c, `{${base}}\n`); continue; }
      c.eu = eu; escreve(c, `{${base}${meu ? `,"p":${eu}` : ''}}\n`);
    }
  }
  function apaga(sala) { salas.delete(sala.cod); for (const p of sala.gente) for (const c of p.con) c.res.end(); }
  function vez() {
    const t = relogio();
    for (const sala of [...salas.values()]) try {
      if (sala.S) anda(sala);
      else if (sala.geral) { // quem fechou a página sai da fila; no fim da contagem, abre com quem estiver
        for (const p of [...sala.gente]) if (ausente(p, 8000)) { some(sala, p); sala.mexeu = true; }
        if (!salas.has(sala.cod)) continue;
        if (t >= sala.comecaEm) comeca(sala);
      }
      if (sala.gente.some(naSala)) sala.vazia = null; else sala.vazia ??= t;
      if (sala.vazia != null && t - sala.vazia > (sala.S && sala.S.fase !== 'fim' ? 5 : sala.geral ? 2 : 40) * 60_000) { apaga(sala); continue; }
      const d = doDono(sala); if (!d || ausente(d, 25_000)) { const o = sala.gente.find(naSala); if (o) { sala.dono = o.id; sala.mexeu = true; } }
      if (sala.S || sala.mexeu || t - (sala.bateu || 0) > 2000) if (sala.mexeu || t - (sala.bateu || 0) >= 95) { sala.bateu = t; espalha(sala); }
    } catch (e) { console.error('[sala]', e); apaga(sala); }
  }
  const timer = ligado ? setInterval(vez, 50) : null; timer?.unref?.();

  // ---------- pedidos
  const DA_SALA = {
    perfil(sala, p, a) { if (sala.S && sala.lugar.includes(p.id) && sala.S.fase !== 'fim') return false; perfil(sala, p, Object.fromEntries(['nome', 'esc', 'tat'].filter(k => k in a).map(k => [k, a[k]]))); return true; },
    mesa(sala, p, a) { if (sala.geral || p.id !== sala.dono || sala.S || !MESAS.includes(a.v)) return false; sala.quer = a.v; ajustaMesa(sala); return true; },
    tira(sala, p, a) { const x = sala.gente.find(q => q.id === a.id); if (sala.geral || p.id !== sala.dono || sala.S || !x || x === p) return false; sala.barrados.add(x.k); some(sala, x); return true; },
    comecar(sala, p) { if (sala.geral || p.id !== sala.dono || sala.S) return false; comeca(sala); return !!sala.S; },
    denovo(sala, p) { if (sala.geral || p.id !== sala.dono || sala.S?.fase !== 'fim') return false; sala.S = sala.B = null; sala.prazo = null; sala.gente.filter(x => x.saiu).forEach(x => some(sala, x)); return true; },
    sai(sala, p) { if (sala.S && sala.S.fase !== 'fim' && sala.lugar.includes(p.id)) { p.saiu = true; solta(p); } else some(sala, p); return true; },
    zoa(sala, p, a) { const l = sala.S ? sala.lugar.indexOf(p.id) : -1, t = relogio(); if (l < 0 || !ZOAS[a.v] || t - p.zoou < 1200) return false; p.zoou = t; sala.B.falas.push({t: l, tx: ZOAS[a.v], em: Math.round(sala.S.agora)}); return true; },
    segue(sala, p) { const l = sala.S ? sala.lugar.indexOf(p.id) : -1; if (l < 0 || sala.prazo == null || sala.S.fase === 'missao') return false; sala.prontos.add(l); return true; }
  };
  const DO_JOGO = new Set(['missao', 'tatica', 'lance', 'passar', 'envelope', 'pega', 'chapeu', 'feira', 'propor', 'aceitar', 'recusar', 'vitrine', 'libera', 'postura', 'penalti']);
  const solta = p => { for (const c of p.con) c.res.end(); p.con.clear(); };
  function some(sala, p) { solta(p); sala.gente = sala.gente.filter(x => x !== p); ajustaMesa(sala); if (!sala.gente.length) apaga(sala); }

  async function rota({req, corpo, partes}) {
    const ip = ipDe(req), {k} = corpo;
    if (!chaveOk(k)) throw new Erro(400, 'Atualize a página e tente de novo.');
    if (partes.length === 1) {
      const geral = corpo.geral === true; if (geral) { const r = procura(corpo, ip); if (r) return r; }
      if (lim.estourou('sal:' + ip, 60)) throw new Erro(429, 'Muitas salas seguidas. Espere um pouco e tente de novo.');
      if (salas.size >= max) throw new Erro(503, 'As mesas estão todas cheias agora. Tente de novo em alguns minutos.');
      let cod; do cod = Array.from({length: 5}, () => LETRAS[randomInt(LETRAS.length)]).join(''); while (salas.has(cod) || ofensivo(cod));
      const n = MESAS.includes(corpo.n) ? corpo.n : 4, sala = {cod, geral, nasc: relogio(), comecaEm: relogio() + BUSCA.espera, quer: n, mesa: n, gente: [], prox: 1, dono: 1, noite: 0, liga: null, S: null, barrados: new Set(), vazia: null, mexeu: true, evVisto: 0};
      novaPessoa(sala, corpo); salas.set(cod, sala); lim.contar('sal:' + ip, HORA);
      return {cod};
    }
    const sala = salas.get(String(partes[1]).toUpperCase());
    if (!sala) { if (lim.estourou('sem:' + ip, 200)) throw new Erro(429, 'Muitas tentativas. Espere um pouco.'); lim.contar('sem:' + ip, HORA); throw new Erro(404, 'Esta sala não existe mais. Peça um link novo ou abra a sua.', {semSala: true}); }
    let p = sala.gente.find(x => x.k === k);
    if (partes[2] === 'entra') {
      if (sala.barrados.has(k)) throw new Erro(403, 'O dono da sala tirou você desta mesa.');
      if (p) { p.saiu = false; p.visto = relogio(); if (!sala.S || !sala.lugar.includes(p.id)) perfil(sala, p, corpo); }
      else if (sala.geral) { // link de uma partida geral: só entra se ainda houver lugar
        if (sala.S || sala.gente.length >= sala.mesa) throw new Erro(409, 'Esta partida já está cheia ou já começou. Procure outra.', {semSala: true});
        p = novaPessoa(sala, corpo); sala.comecaEm = Math.max(sala.comecaEm, relogio() + BUSCA.chegou);
      } else { if (sala.gente.length >= MAX_GENTE) throw new Erro(409, 'Esta sala já tem 8 pessoas.'); p = novaPessoa(sala, corpo); }
      sala.mexeu = true; return {cod: sala.cod};
    }
    if (!p) throw new Erro(403, 'Entre na sala primeiro.', {entrar: true});
    if (partes[2] === 'fluxo') return (res, _r, cab) => {
      res.writeHead(200, {...cab, 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no', 'x-content-type-options': 'nosniff'});
      while (p.con.size >= 3) { const c = p.con.values().next().value; p.con.delete(c); c.res.end(); } // a mesma pessoa em várias abas
      if (sala.pub) espalha(sala); else sala.pub = comum(sala); // os outros ficam no mesmo retrato que vai inteiro para quem chegou
      p.saiu = false; const c = {res, eu: '', em: 0}; p.con.add(c); p.visto = relogio();
      res.on('close', () => { if (p.con.delete(c)) { p.visto = relogio(); sala.mexeu = true; } }); res.on('error', () => {});
      const eu = JSON.stringify(seu(sala, p)); c.eu = eu; escreve(c, `{"a":${agoraDe(sala)},"c":${JSON.stringify(sala.pub)},"nev":${sala.S ? sala.evVisto : 0},"p":${eu}}\n`); sala.mexeu = true;
    };
    if (partes[2] === 'acao') {
      const kA = 'sac:' + sala.cod + p.id; if (lim.estourou(kA, 80)) throw new Erro(429, 'Calma! Muitos toques seguidos.'); lim.contar(kA, 10_000);
      const a = corpo.a && typeof corpo.a === 'object' ? corpo.a : {}; let ok = false;
      if (Object.hasOwn(DA_SALA, a.tipo)) ok = DA_SALA[a.tipo](sala, p, a);
      else if (sala.S && DO_JOGO.has(a.tipo)) { const l = sala.lugar.indexOf(p.id); if (l >= 0) { anda(sala); ok = !!agir(sala.S, l, a); } }
      if (ok) { p.visto = relogio(); if (salas.has(sala.cod)) espalha(sala); }
      return {ok};
    }
    throw new Erro(404, 'Endereço não encontrado.');
  }
  return {rotas: {'POST /sala': rota}, salas, vez, parar: () => clearInterval(timer), resumo: () => ({salas: salas.size, elenco: elenco.agora().V, gente: [...salas.values()].reduce((s, x) => s + x.gente.filter(naSala).length, 0)})};
}
