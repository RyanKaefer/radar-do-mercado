// Leilão do Brasileirão com amigos: conversa com a sala no servidor (servidor/salas.mjs) e refaz aqui o estado do jogo,
// com você sempre no lugar 0. A tela lê esse espelho do mesmo jeito que lê o jogo contra bots.
import {precoQueda} from './motor.js';
import {JOG, versao, renova} from './elenco.js';

const CASA = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), API = CASA ? `http://${location.hostname}:8787` : 'https://api.radardobrasileirao.com.br';
export const TEM = !/\.workers\.dev$/.test(location.hostname); // o endereço de teste não fala com o servidor
const dorme = ms => new Promise(r => setTimeout(r, ms));

// segredo deste navegador: é ele que devolve a pessoa ao mesmo lugar da mesa
let chave = null; try { chave = localStorage.getItem('chapeu-k'); } catch {}
if (!/^[0-9a-f]{32}$/.test(chave || '')) { chave = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('chapeu-k', chave); } catch {} }

async function pede(caminho, corpo = {}, op = {}) {
  let r; try { r = await fetch(API + '/sala' + caminho, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({k: chave, ...corpo}), ...op}); }
  catch (e) { throw Object.assign(new Error('Sem conexão com a sala. Confira a internet e tente de novo.'), {rede: true}); }
  if (r.ok) return op.cru ? r : r.json();
  const d = await r.json().catch(() => ({})); throw Object.assign(new Error(d.erro || 'A sala não respondeu. Tente de novo.'), {status: r.status, ...d, rede: r.status >= 500});
}
export const abreSala = perfil => pede('', perfil).then(r => r.cod);
/** Senta na mesa de quem também está procurando. troca = nome do bot de quem você assumiu o time, se a partida já corria. */
export const procuraSala = perfil => pede('', {...perfil, geral: true});
export const entraSala = (cod, perfil) => pede(`/${encodeURIComponent(cod)}/entra`, perfil).then(r => r.cod);

const aplica = (a, m) => { for (const k of m.x || []) delete a[k]; Object.assign(a, m.s); for (const k in m.d || {}) aplica(a[k], m.d[k]); };

/** Fica ligado na sala até sair(). ouve = {mudou(novaNoite), rede(ok), fim(motivo)} */
export function conecta(cod, perfil, ouve) {
  let vivo = true, corte = null, ultimo = performance.now(), tent = 0, desvios = [];
  const on = {
    cod, c: null, p: null, ev: [], evVisto: 0,
    /** Relógio da sala agora. O atraso da rede só faz a conta parecer menor, então vale a maior das últimas. */
    agora: () => performance.now() + Math.max(...desvios, -1e15),
    manda: a => pede(`/${cod}/acao`, {a}).then(r => r.ok, e => { if (e.status === 429 || e.rede) ouve.aviso?.(e.rede ? 'Sem conexão. O toque não chegou.' : e.message); return false; }),
    sair() { vivo = false; clearInterval(vigia); removeEventListener('visibilitychange', volta, true); removeEventListener('offline', semNet); corte?.abort(); }
  };
  const recebe = async l => {
    const m = JSON.parse(l), antes = on.c?.noite; ultimo = performance.now();
    if (m.c) on.c = m.c; else if (!on.c) return; if (m.d) aplica(on.c, m.d);
    const nova = on.c.noite !== antes; if (nova || m.c) { on.ev = []; on.evVisto = m.c ? m.nev : 0; desvios = []; }
    desvios.push(m.a - ultimo); if (desvios.length > 40) desvios.shift();
    if (m.e) { on.ev.push(...m.e); if (on.ev.length > 200) on.ev.splice(0, 100); }
    if (m.p) on.p = m.p; if (on.c.v > versao()) { await renova(on.c.v); if (!vivo) return; } // entrou gente nova no elenco depois que esta página abriu
    if (m.c || m.d || m.e || m.p) ouve.mudou(nova);
  };
  async function laco() {
    while (vivo) {
      try {
        corte = new AbortController(); ultimo = performance.now();
        const r = await pede(`/${cod}/fluxo`, {}, {signal: corte.signal, cru: true}), le = r.body.getReader(), dec = new TextDecoder(); let resto = '';
        for (;;) {
          const {value, done} = await le.read(); if (done) break;
          resto += dec.decode(value, {stream: true}); const l = resto.split('\n'); resto = l.pop(); for (const x of l) if (x && vivo) await recebe(x);
          if (tent) { tent = 0; ouve.rede(true); }
        }
      } catch (e) {
        if (!vivo) return;
        if (e.entrar) { try { await entraSala(cod, perfil()); continue; } catch (f) { if (!f.rede) return acaba(f); } }
        else if (e.status === 404 || e.status === 403 || e.status === 409) return acaba(e);
      }
      if (!vivo) return; if (++tent > 1) ouve.rede(false); await dorme(Math.min(4000, 250 * 2 ** tent));
    }
  }
  const acaba = e => { if (vivo) { on.sair(); ouve.fim(e.message); } };
  // o servidor manda sinal de vida a cada 4 segundos: sem ele, a ligação morreu calada
  const vigia = setInterval(() => { if (performance.now() - ultimo > 11_000) corte?.abort(); }, 2000);
  const volta = () => { if (!document.hidden && performance.now() - ultimo > 5500) corte?.abort(); };
  const semNet = () => { corte?.abort(); ouve.rede(false); };
  addEventListener('visibilitychange', volta, true); addEventListener('offline', semNet); laco();
  return on;
}

/** O estado do motor visto do meu lugar. Sem partida, ou se eu não estou nela, devolve null. */
export function espelho(on) {
  const {c, p} = on, J = c?.jogo, eu = p?.lugar; if (!J || eu == null) return null;
  const n = J.t.length, r = i => (i == null ? i : (i - eu + n) % n), chaves = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [r(+k), v])), j = i => (i == null ? null : JOG[i]);
  const t = J.t.map((_, i) => { const o = (i + eu) % n, x = J.t[o]; return {...x, id: i, o, bot: x.bot ? {cor: x.cor} : null, time: x.time.map(([a, preco, como, hab]) => ({j: j(a), preco, como, hab})), sai: i ? {} : p.sai || {}, missao: i ? x.missao ?? null : p.missao, opcoes: i ? [] : p.opcoes || []}; });
  const L = J.lote, F = J.feira, N = J.jan, C = J.camp, P = J.pen, ate = v => v ?? Infinity;
  const S = {
    fase: J.fase, ate: ate(J.ate), agora: on.agora(), clubes: J.clubes, il: J.il, lotes: {length: J.total}, t,
    lote: L && {...L, j: j(L.j), lance: L.lance ?? 0, lider: r(L.lider), dono: r(L.dono), passou: chaves(L.passou), semChapeu: chaves(L.semChapeu), hist: L.hist.map(h => ({...h, t: r(h.t)})), podem: L.podem?.map(r), jan: L.jan && {...L.jan, de: r(L.jan.de)},
      envios: Object.fromEntries(L.enviou.map(i => [r(i), {v: i === eu ? p.envio : undefined}])), chapeu: L.chapeu && {...L.chapeu, de: r(L.chapeu.de), por: r(L.chapeu.por)}, ordem: L.ordem?.map(o => ({...o, t: r(o.t)}))},
    jan: N && {...N, vit: chaves(N.vit), ref: N.ref.map(j), trocas: N.trocas.map(x => ({...x, de: r(x.de), para: r(x.para)})), fila: N.comecou ? [] : null, props: (p.props || []).map(x => ({...x, de: r(x.de), para: r(x.para)}))},
    feira: F && {...F, vez: r(F.vez), op: F.op.map(j)},
    camp: C && {...C, campeao: r(C.campeao), vice: r(C.vice), jogos: C.jogos.map(g => ({...g, a: r(g.a), b: r(g.b), posse: r(g.posse), ev: g.ev.map(e => ({...e, t: r(e.t)})), lance: g.lance && {...g.lance, t: r(g.lance.t), contra: r(g.lance.contra), p: j(g.lance.p), q: j(g.lance.q), c: j(g.lance.c)}}))},
    pen: P && {...P, a: r(P.a), b: r(P.b), bate: r(P.bate), pega: r(P.pega), j: j(P.j), canto: P.canto ?? p.canto, pulo: P.pulo ?? p.pulo},
    hist: J.hist.map(h => ({...h, j: j(h.j), t: r(h.t), ...('de' in h && {de: r(h.de)}), chapeu: h.chapeu && {...h.chapeu, de: r(h.chapeu.de), por: r(h.chapeu.por)}})),
    ev: on.ev.map(e => ({...e, t: r(e.t), de: r(e.de), contra: r(e.contra), g: e.g?.map(r), j: j(e.j), p: j(e.p), heroi: j(e.heroi)})),
    falas: J.falas.map(f => ({...f, t: r(f.t)})), prazo: c.prazo, prontos: c.prontos.map(r)
  };
  acerta(S, on); return S;
}
/** Entre um aviso e outro do servidor, só o relógio anda (e com ele o preço caindo). */
export function acerta(S, on) { S.agora = on.agora(); const L = S.lote; if (S.fase === 'lance' && L?.tipo === 'queda') L.lance = precoQueda(S); }

/** A liga da sala, comigo em primeiro na lista. */
export function ligaDe(on) {
  const l = on.c.liga; if (!l) return null; const eu = on.c.gente.find(g => g.id === on.p.eu), id = 'p' + on.p.eu, meu = l.tec.find(t => t.id === id) || {id, nome: eu?.nome || '', esc: eu?.esc || 'gre', pts: 0, tit: 0};
  return {noite: l.noite, hist: l.hist, tec: [meu, ...l.tec.filter(t => t.id !== id)]};
}
