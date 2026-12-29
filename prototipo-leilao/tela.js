// Leilão do Brasileirão: as telas. Só lê a visão do técnico (motor.visao) e manda ações (motor.agir).
import {criar, agir, andar, visao, premios, entrosamento, forca, tabela, escala, largura, previsao, TATICAS, FUNCAO, TEMPO, SETOR, REGRAS, MISSOES, HABS, barra, qualidade} from './motor.js';
import {TURMA, ZOAS, criarBots, pensar} from './bots.js';
import {TEM, abreSala, entraSala, procuraSala, conecta, espelho, acerta, ligaDe} from './online.js';
import {JOGADORES, CLUBES, JOG, versao} from './elenco.js';
import {toca, acorda, alternaSom, somLigado, preparaChute, bateBola} from './som.js';

const $ = s => document.querySelector(s), app = $('#app'), cena = $('#cena'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const guarda = (k, v) => { try { localStorage.setItem('chapeu-' + k, JSON.stringify(v)); } catch {} };
const pega = (k, p) => { try { return JSON.parse(localStorage.getItem('chapeu-' + k)) ?? p; } catch { return p; } };
const NOITES = 5, PONTOS = [5, 3, 2, 1];

let ON = null; // sala com amigos: S vira o espelho do que o servidor manda
let S = null, B = null, rel = 0, ult = 0, evVisto = 0, tique = 0, valor = 0, valorDe = null, salvo = false, vel = 1, fimEm = 0;
const conf = Object.assign({nome: '', esc: 'gre', n: 4}, pega('conf', {}));
if (!TATICAS[conf.tat]) conf.tat = '4-3-3';
let liga = pega('liga', null);

// ---------- pedaços
const din = v => `R$ ${v}<small> mi</small>`;
const dinT = v => `R$ ${v} mi`;
const chap = (c = '') => `<svg class="chp ${c}" viewBox="0 0 64 44" aria-hidden="true"><use href="#ic-chapeu"/></svg>`;
const escudo = (c, z = 28, hd = z > 60) => `<img class="esc" src="${imgUrl((hd ? 'g' : 'e') + CLUBES[c].x + '.png')}" width="${z}" height="${z}" alt="${CLUBES[c]?.n || ''}">`;
// Rosto grande usa o retrato do próprio jogador; a tira do clube fica por baixo e aparece enquanto ele carrega
const foto = (j, cl = '') => {
  const C = CLUBES[j.c], g = cl === 'g', url = f => `url(${imgUrl(f)})`;
  const st = `background-image:${g ? url(`p${j.i}.jpg`) + ',' : ''}${url(C.r + '.jpg')};background-size:${g ? '100% 100%,' : ''}${C.nf * 100}% 100%;background-position:${g ? '0 0,' : ''}${C.nf > 1 ? j.f[0] / (C.nf - 1) * 100 : 0}% 0`;
  return `<span class="foto ${cl}" role="img" aria-label="${esc(j.n)}" style="--cl:${C.cor};${st}"></span>`;
};
// Imagem que falha (rede ruim) é pedida de novo, até 4 vezes; as tiras de rosto são carregadas antes do leilão
const NOVA = {}, imgUrl = f => 'img/' + f + (NOVA[f] ? '?t=' + NOVA[f] : '');
document.addEventListener('error', e => { const m = e.target.tagName === 'IMG' && /img\/(\w+\.\w+)/.exec(e.target.getAttribute('src')); if (m) deNovo(m[1], () => { if (e.target.isConnected) e.target.src = imgUrl(m[1]); }); }, true);
function deNovo(f, pronto) { const n = (deNovo.n ||= {})[f] = (deNovo.n[f] || 0) + 1; if (n <= 4) setTimeout(() => { NOVA[f] = n; pronto(); }, 500 * n * n); }
function adianta(f) { const i = new Image(); i.onerror = () => deNovo(f, () => adianta(f)); i.src = imgUrl(f); }
// ---------- habilidades
const IH = {
  bici: '<circle cx="4.500" cy="12.500" r="2"/><path d="M7 13.500l6 1 2.200-7.500M13 14.500l5.500 3.500M8 14l-1.500 4"/><circle cx="17.500" cy="4.500" r="2"/>',
  testa: '<circle cx="18" cy="5" r="2.600"/><circle cx="10" cy="9.500" r="3.500"/><path d="M3 21c0-4.500 3-6.500 7-6.500s7 2 7 6.500"/>',
  bomba: '<circle cx="16.500" cy="12" r="4.500"/><path d="M2 8h7M1.500 12h7M2 16h7"/>',
  garcom: '<path d="M2.500 16h19M5 16a7 7 0 0 1 14 0M9 20h6"/><circle cx="12" cy="6.500" r="1.400"/>',
  carrinho: '<circle cx="6" cy="6.500" r="2"/><path d="M7 9.500l4 6.500 10.500 1M11 16l3.500-3M7.500 11L4 15M2 20.500h20"/>',
  paredao: '<path d="M3 5h18v14H3zM3 9.700h18M3 14.300h18M9 5v4.700M15.500 5v4.700M6 9.700v4.600M12.500 9.700v4.600M18 9.700v4.600M9 14.300V19M15.500 14.300V19"/>'
};
const iconeH = h => `<svg class="ih" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IH[h]}</svg>`;
const seloH = h => (h ? `<u class="hb" title="${HABS[h].n}: ${HABS[h].d}">${iconeH(h)}</u>` : '');
// enquanto a sorte roda, a habilidade ainda não aparece no elenco
const rodando = x => S?.fase === 'martelo' && S.lote?.j === x.j && S.agora - S.lote.vendeu < 950, habV = x => (rodando(x) ? null : x.hab);
const listaH = (T, vazio) => { const l = T.time.filter(habV); return l.length || vazio ? `<div class="habs"><h3>Habilidades</h3>${l.map(x => `<div>${seloH(x.hab)}<span><b>${esc(curto(x.j.n))}: ${HABS[x.hab].n}</b>${HABS[x.hab].d}</span></div>`).join('') || `<p>Nenhuma ainda. É na sorte: ${Math.round(REGRAS.habil * 100)}% das compras vêm com uma.</p>`}</div>` : ''; };
function mostraH(j, h) { toca('habil'); momento(`<div class="ch-c hbm">${foto(j, 'g')}<p><b>${esc(j.n)}</b> veio com habilidade!</p><h2>${iconeH(h)}${HABS[h].n}</h2><p>${HABS[h].d}</p></div>`, 1900, 'ch hbx'); }
const curto = n => { const p = n.split(' '); return n.length <= 12 || p.length === 1 ? n : p.at(-1).length < 3 ? n : p.at(-1); };
const cor = t => (t && S.t[t].cor) || S.t[t].bot?.cor || '#ff3b5c';
const doClube = t => CLUBES[S.t[t].esc].cor; // em campo vale a cor do clube, que é a da camisa
const quem = t => t === 0 ? 'Você' : S.t[t].nome;

// Cada região só é redesenhada quando muda, para não perder o toque nem reiniciar animação
const cache = new Map();
function poe(id, html) { const el = document.getElementById(id); if (!el || (cache.get(id)?.el === el && cache.get(id).html === html)) return false; el.innerHTML = html; cache.set(id, {el, html}); return true; }
let telaAtual = '';
function tela(nome, html) { if (telaAtual === nome) return; telaAtual = nome; cache.clear(); app.className = 't-' + nome; app.innerHTML = html; scrollTo(0, 0); }

// ---------- início
function inicio() {
  S = null; vel = 1; $('#bsair').hidden = true; telaAtual = ''; cena.innerHTML = ''; const cv = convite();
  $('#passos').innerHTML = '';
  const emLiga = liga && liga.noite < NOITES;
  tela('inicio', `
  <section class="capa">
    <div class="capa-t">
      <h1>Compre bem.<br>Ou roube<br>de quem comprou.</h1>
      <p>Você e os rivais têm ${dinT(REGRAS.grana)} cada para montar um time de 11 no leilão. Uma vez por noite, dá para passar o chapéu e levar o jogador que um rival acabou de comprar. No fim, a janela abre para trocas e um segundo leilão.</p>
    </div>
    <form class="ficha" id="fconf">
      ${cv ? `<div class="noite"><b>Mesa ${cv}</b><span>Você foi chamado para jogar</span></div>` : emLiga ? `<div class="noite"><b>Noite ${liga.noite + 1} de ${NOITES}</b><span>Liga da galera em andamento</span></div>` : ''}
      <label class="cpo"><span>Seu nome de técnico</span><input name="nome" maxlength="16" autocomplete="off" placeholder="Ex.: Professor" value="${esc(conf.nome)}"></label>
      <div class="cpo"><span>Seu escudo</span><div class="escs" role="radiogroup" aria-label="Seu escudo">${Object.entries(CLUBES).map(([c, x]) => `<button type="button" role="radio" aria-checked="${c === conf.esc}" data-a="esc" data-v="${c}" title="${x.n}">${escudo(c, 30)}</button>`).join('')}</div></div>
      ${cv ? '' : `<div class="cpo"><span>Tamanho da mesa</span><div class="seg">${[4, 6, 8].map(n => `<button type="button" data-a="n" data-v="${n}" aria-pressed="${n === conf.n}">${n}</button>`).join('')}</div><p class="nota">Você contra ${conf.n - 1} rivais. ${{4: 'Uns 10 minutos', 6: 'Uns 15 minutos', 8: 'Uns 20 minutos'}[conf.n]} de leilão.</p></div>`}
      ${botaoT(conf.tat, true)}
      ${cv ? `<button class="b1" type="submit" data-vai="entra">Entrar na sala</button><p class="erro" id="erro" role="alert"></p><p class="nota"><button type="button" class="lk" data-a="sembots">Prefiro jogar contra bots</button></p>` : `${TEM ? '<button class="b1" type="submit" data-vai="busca">Procurar partida</button><div class="dois"><button class="b1 b3" type="submit" data-vai="abre">Chamar os amigos</button>' : '<a class="b1 bfull" href="https://radardobrasileirao.com.br/leilao/">Procurar partida</a><div class="dois"><a class="b1 b3" href="https://radardobrasileirao.com.br/leilao/">Chamar os amigos</a>'}<button class="b1 b4" type="submit" data-vai="bots">${emLiga ? `Abrir a noite ${liga.noite + 1}` : 'Jogar contra bots'}</button></div><p class="erro" id="erro" role="alert"></p>
      <p class="nota">Procurar partida junta quem está no site. Com amigos, você manda o link. Lugar vazio vira bot.${emLiga && liga.n !== conf.n ? ` A liga da galera continua com os mesmos ${liga.n} técnicos. Para mudar, comece outra liga.` : ''}</p>`}
      <p class="nota"><a class="lk" href="../">Voltar ao Radar</a></p>
    </form>
  </section>
  ${liga && !cv ? `<section class="bloco"><div class="cab"><h2>Liga da galera</h2>${emLiga ? '<button class="lk" data-a="novaliga">Começar outra liga</button>' : ''}</div>${tabLiga()}</section>` : ''}`);
}
function tabLiga() {
  const l = liga.tec.map((t, i) => ({...t, i})).sort((a, b) => b.pts - a.pts || b.tit - a.tit);
  return `<div class="liga"><table><thead><tr><th></th><th>Técnico</th><th>Títulos</th><th>Pontos</th></tr></thead><tbody>${l.map((t, k) => `<tr class="${t.i === 0 ? 'eu' : ''}"><td>${k + 1}</td><td>${escudo(t.esc, 22)} ${esc(t.i === 0 && !ON ? conf.nome || t.nome : t.nome)}</td><td>${t.tit || '–'}</td><td><b>${t.pts}</b></td></tr>`).join('')}</tbody></table>
  <ol class="noites">${liga.hist.map((h, i) => `<li><b>Noite ${i + 1}</b><span>Campeão: ${esc(h.campeao)}</span>${h.pior ? `<span>Pior compra: ${esc(h.pior)}</span>` : ''}</li>`).join('')}</ol></div>`;
}

function comecar() {
  if (!liga || liga.noite >= NOITES) {
    const livres = Object.keys(CLUBES).filter(c => c !== conf.esc && !TURMA.some(b => b.esc === c));
    const turma = TURMA.map(b => [Math.random(), b]).sort((a, b) => a[0] - b[0]).slice(0, conf.n - 1).map(x => x[1]);
    liga = {n: conf.n, noite: 0, hist: [], tec: [{nome: conf.nome || 'Você', esc: conf.esc, pts: 0, tit: 0}, ...turma.map(b => ({nome: b.nome, esc: b.esc === conf.esc ? livres[0] : b.esc, pts: 0, tit: 0}))]};
    guarda('liga', liga);
  }
  Object.assign(liga.tec[0], {nome: conf.nome || 'Você', esc: conf.esc});
  const usados = new Set([conf.esc]);
  for (const t of liga.tec.slice(1)) { if (usados.has(t.esc)) t.esc = Object.keys(CLUBES).find(c => !usados.has(c) && !liga.tec.some(x => x.esc === c)); usados.add(t.esc); }
  const sem = +new URLSearchParams(location.search).get('sem') || Math.floor(Math.random() * 1e9);
  S = criar({sem, jogadores: JOGADORES, tecnicos: liga.tec.map((t, i) => ({nome: t.nome, esc: t.esc, tatica: i ? null : conf.tat, bot: i ? TURMA.find(b => b.nome === t.nome) : null}))});
  B = criarBots(); rel = 0; ult = performance.now(); evVisto = 0; salvo = false; valorDe = null; vel = 1; fimEm = 0; olha = null;
  S.clubes.forEach(c => adianta(CLUBES[c].r + '.jpg'));
  if (location.hash === '#teste') Object.assign(window, {CH: {get campo() { return campo; }, S, B, agir, vel: v => (vel = v)}});
  $('#bsair').hidden = false; if (!M3) { sem3d = false; carrega3d(); }
  desenha();
}

// ---------- meu time em campo
function campinho(V, T, meu) {
  const vaga = v => { const x = v.x; return x ? `<div class="pj" style="--cl:${CLUBES[x.j.c].cor}">${foto(x.j)}<i>${x.j.o}</i>${entrosamento(T, x.j) ? `<em title="Entrosamento">+${entrosamento(T, x.j)}</em>` : ''}${seloH(habV(x))}<b>${esc(curto(x.j.n))}</b>${meu ? `<small>${x.como === 'chapeu' ? chap() : ''}${x.preco}</small>` : ''}</div>` : `<div class="pj vz"><span></span><b>${FUNCAO[v.r].n.replace(/-(esq|dir)\w+/, '-$1.')}</b></div>`; };
  return `<div class="campo">${escala(T).reverse().map(l => `<div class="q${l.length}">${l.map(vaga).join('')}</div>`).join('')}</div>`;
}
// Desenho pequeno da tática, com o ataque para cima
function desenhoT(n) {
  const l = TATICAS[n].l, K = {D: '#5b9dff', M: '#ffd23f', A: '#ff5c7a'};
  return `<svg viewBox="0 0 60 72" aria-hidden="true"><rect x="1" y="1" width="58" height="70" rx="5" fill="#123d28" stroke="#ffffff38"/><path d="M1 36h58M20 71v-7h20v7" fill="none" stroke="#ffffff38"/><circle cx="30" cy="67" r="3" fill="#fff"/>${l.map((x, a) => { const y = 56 - a * (46 / (l.length - 1)), U = largura(x.v); return x.v.map((r, i) => `<circle cx="${(30 + U[i] * 27).toFixed(1)}" cy="${(y - (/^(PE|PD|AE|AD)$/.test(r) && x.n > 2 ? 3 : 0)).toFixed(1)}" r="3.400" fill="${K[FUNCAO[r].s]}"/>`).join(''); }).join('')}</svg>`;
}
const botaoT = (n, d) => `<button type="button" class="tatb" data-a="taticas">${desenhoT(n)}<span><small>Tática</small><b>${n}</b>${d ? `<em>${TATICAS[n].d}</em>` : ''}</span><i>Trocar</i></button>`;
function escolheT() {
  const V = S && visao(S, 0), at = V ? V.t[0].tatica : conf.tat, l = Object.entries(TATICAS), risco = g => g > .05 ? 'aberta' : g < -.03 ? 'fechada' : 'equilibrada';
  abre(`<h2>Tática do time</h2><p>${V && V.t[0].falta === 0 ? 'Com o time fechado, dá para usar as que têm as mesmas vagas do seu elenco.' : 'Ela decide quem você precisa comprar. Aberta traz mais gols dos dois lados; fechada, menos.'}</p><p class="leg"><i class="D"></i>defensor<i class="M"></i>meio-campista<i class="A"></i>atacante</p>${[[4, 'Quatro atrás'], [3, 'Três atrás'], [5, 'Cinco atrás']].map(([k, t]) => `<h3>${t}</h3><div class="tats">${l.filter(([, x]) => x.l[0].n === k).map(([n, x]) => `<button data-a="tat" data-v="${n}" aria-pressed="${n === at}" ${V && !V.taticas[n] ? 'disabled' : ''}>${desenhoT(n)}<span><b>${n}</b><em>${x.d}</em><small class="${risco(x.g)}">${risco(x.g)}</small></span></button>`).join('')}</div>`).join('')}`);
}
const missaoHtml = m => `<div class="mis ${m.ok ? 'ok' : ''}"><span>Missão secreta</span><b>${m.n}</b><p>${m.d}</p><div class="prog">${Array.from({length: m.q}, (_, i) => `<i class="${i < m.tem ? 'on' : ''}"></i>`).join('')}<em>${m.ok ? 'cumprida' : `${m.tem} de ${m.q}`}</em></div></div>`;

// ---------- tela da missão
function tMissao(V) {
  if (V.missao) { // na sala, quem já escolheu espera os outros
    const l = S.t.filter(t => t.id && !t.bot && !t.pronto).map(t => t.nome);
    tela('missao2', '<section class="miss"><h1>Missão escolhida</h1><div id="mm2"></div><p class="sub" id="esp2"></p><p class="nota" id="cont"></p></section>');
    poe('mm2', missaoHtml(V.missao)); return poe('esp2', l.length ? `Esperando ${esc(lista(l))}.` : 'Todos prontos. O leilão vai abrir.');
  }
  tela('missao', `<section class="miss"><h1>Escolha sua missão secreta</h1><p class="sub">Ninguém vê a sua até o fim do leilão. Cumprida, ela soma +${REGRAS.missao} na nota do time inteiro.${ON ? ' <span id="cont"></span>' : ''}</p>
  <div class="cartas">${V.opcoes.map(m => `<button class="carta" data-a="missao" data-v="${m.id}"><b>${m.n}</b><span>${m.d}.</span><em>Quero esta</em></button>`).join('')}</div>
  <h2>Clubes no leilão de hoje</h2><p class="sub">Jogadores do mesmo clube rendem mais juntos: +${REGRAS.entrosa} na nota de cada um por colega.</p><div class="hoje">${V.clubes.map(c => `<span>${escudo(c, 34)}${CLUBES[c].n}</span>`).join('')}</div></section>`);
}

// ---------- tela do leilão
const TIPO = {normal: '', cegas: 'Às cegas', queda: 'Preço caindo'};
function tLeilao(V) {
  tela('leilao', `<div class="lei"><section class="palco" id="palco"></section><section class="acoes" id="acoes"></section><section class="rivais" id="rivais"></section>${ON ? '<section class="zoas" id="zoas"></section>' : ''}<section class="meu" id="meu"></section></div>`);
  const L = V.lote, eu = V.t[0]; zoas();
  if (V.fase === 'feira') return tFeira(V);
  const cl = CLUBES[L.j.c];
  // Palco
  const selo = V.fase === 'encalhou' ? '<div class="carimbo nada">Ninguém quis</div>' : V.fase === 'martelo' ? `<div class="carimbo ${L.dono === 0 ? 'eu' : ''}">${L.dono === 0 ? 'É seu' : 'Vendido'}</div>` : '';
  if (poe('palco', `<div class="lote ${L.tipo}" style="--cl:${cl.cor}">
      <img class="fundo" src="${imgUrl('g' + CLUBES[L.j.c].x + '.png')}" alt="">
      <div class="lt"><span>${L.jan ? `Janela, lote ${L.jan.k} de ${L.jan.m}` : `Lote ${L.n} de ${V.total}`}</span>${L.jan ? `<b class="tp">${L.jan.de == null ? 'Reforço' : L.jan.de === 0 ? 'Seu jogador' : 'De ' + esc(V.t[L.jan.de].nome)}</b>` : ''}${L.tipo !== 'normal' ? `<b class="tp">${TIPO[L.tipo]}</b>` : ''}</div>
      <div class="ret">${foto(L.j, 'g')}<strong class="ovr">${L.j.o}</strong><div id="selo"></div></div>
      <div class="info"><h2>${esc(L.j.n)}</h2><p>${escudo(L.j.c, 22)} ${cl.n} · ${L.j.p} · ${L.j.a} anos${L.j.e ? ' · estrangeiro' : ''}</p>
      <div class="dicas" id="dicas"></div></div>
      <div class="rel" id="rel"></div><div class="preco" id="preco"></div></div>`)) ['preco', 'selo', 'dicas'].forEach(k => cache.delete(k));
  poe('selo', selo);
  if (['abre', 'lance'].includes(V.fase)) poe('dicas', `${!L.cabe && L.dono !== 0 ? `<span class="nao">${L.jan ? 'Quem vencer paga para você e manda um jogador do mesmo setor' : eu.falta ? `Sem vaga para ${SETOR[L.j.s]} no ${eu.tatica}` : 'Seu time está fechado'}</span>` : `${L.ent ? `<span class="ent">Entrosa com ${L.ent} do seu time</span>` : ''}${L.ajuda ? '<span class="aj">Serve para a sua missão</span>' : ''}`}`);
  if (['martelo', 'chapeu'].includes(V.fase)) { // a sorte roda e para
    const r = Object.keys(HABS), g = Math.floor(L.giro / 95);
    poe('dicas', L.jan && L.jan.de != null ? (L.hab ? `<span class="hb2">${iconeH(L.hab)}<span><b>${HABS[L.hab].n}</b> ${HABS[L.hab].d}</span></span>` : '') : L.giro < 950 && V.fase === 'martelo' ? `<span class="gira">${iconeH(r[g % r.length])}Habilidade?</span>` : L.hab ? `<span class="hb2">${iconeH(L.hab)}<span><b>${HABS[L.hab].n}</b> ${HABS[L.hab].d}</span></span>` : '<span class="nao">Veio sem habilidade</span>');
  }
  // Preço
  const P = {
    abre: () => L.tipo === 'normal' ? '<span>Vai começar</span>' : `<span class="anun">${L.tipo === 'cegas' ? 'Lote surpresa: cada um escreve quanto paga, sem ver o dos outros.' : 'Lote surpresa: o preço vai caindo, e o primeiro que apertar leva.'}</span>`,
    lance: () => L.tipo === 'cegas' ? `<div class="envs">${V.t.map(t => L.passou[t.id] ? '' : `<i class="${L.enviou.includes(t.id) ? 'on' : ''}" title="${esc(t.nome)}">${escudo(t.esc, 24)}</i>`).join('')}</div><span>${L.enviou.length} envelope${L.enviou.length === 1 ? '' : 's'} na mesa</span>`
      : L.tipo === 'queda' ? `<b id="queda">${din(L.lance)}</b><span>caindo até alguém apertar</span>`
      : L.lider == null ? `<b class="vz">Sem lance</b><span>começa em ${dinT(L.lance + 1)}</span>` : `<b class="pulo">${din(L.lance)}</b><span class="lid" style="--c:${cor(L.lider)}">${quem(L.lider)} está na frente</span>`,
    revela: () => { const passo = Math.floor((900 + L.ordem.length * 900 - V.resta) / 900); return `<ol class="abertos">${L.ordem.map((e, i) => i < passo ? `<li class="${i === L.ordem.length - 1 ? 'venceu' : ''}">${escudo(V.t[e.t].esc, 24)}<span>${esc(quem(e.t))}</span><b>${din(e.v)}</b></li>` : '').join('')}</ol>${L.ordem.length ? '' : '<span>Ninguém quis pagar nada</span>'}`; },
    martelo: () => `<b>${din(L.preco)}</b><span class="lid" style="--c:${cor(L.dono)}">${L.dono === 0 ? 'Você levou' : quem(L.dono) + ' levou'}</span>`,
    chapeu: () => `<b>${din(L.preco)}</b><span class="lid" style="--c:${cor(L.dono)}">${L.dono === 0 ? 'Agora é seu' : 'Agora é de ' + quem(L.dono)}</span>`,
    encalhou: () => '<b class="vz">–</b>'
  }[V.fase]?.() || '';
  poe('preco', P);
  // Relógio
  const rl = $('#rel'), tot = V.fase === 'lance' ? (L.tipo === 'cegas' ? REGRAS.cegas : REGRAS.lance) : V.fase === 'martelo' && L.podem.length ? REGRAS.janela : 0;
  if (rl) { const on = tot && V.resta != null; rl.classList.toggle('on', !!on); if (on) { const s = Math.ceil(V.resta / 1000); rl.style.setProperty('--p', Math.min(1, V.resta / tot)); rl.classList.toggle('fim', s <= 3); if (rl.textContent !== String(s)) { rl.textContent = s; if (s <= 3 && s > 0 && V.fase === 'lance') toca('tique'); } } }
  acoes(V, L, eu); rivais(V, L);
  poe('meu', `${caixa(eu)}${missaoHtml(V.missao)}${botaoT(eu.tatica)}${campinho(V, eu, true)}${listaH(eu, true)}`);
}
// Na janela, quem vence um lote entrega um jogador do mesmo setor: por padrão o que rende menos
const quemVai = L => L.sai ? `<p class="vai"><span>Se você levar, sai</span>${foto(L.sai.j)}<b>${esc(curto(L.sai.j.n))}</b><i>${L.sai.j.o}</i><button class="lk" data-a="escolheSai">Trocar</button></p>` : '';
const caixa = eu => `<div class="cx"><div><span>Seu caixa</span><b>${din(eu.grana)}</b></div><div><span>${eu.falta ? 'Média por vaga' : 'Time fechado'}</span><b>${eu.falta ? din(Math.floor(eu.grana / eu.falta)) : '✓'}</b></div>${S.jan ? '' : `<div class="${eu.chapeu ? '' : 'ja'}"><span>Chapéu</span><b>${chap()}${eu.chapeu ? '' : ' usado'}</b></div>`}<div><span>Nota do time</span><b>${eu.time.length ? eu.f.total.toFixed(1).replace('.', ',') : '–'}</b></div></div>`;
function acoes(V, L, eu) {
  let h = '';
  const fora = L.passou[0];
  if (V.fase === 'martelo' && L.podem.includes(0) && !L.semChapeu[0]) h = `<div class="ac-ch"><button class="bch" data-r="chapeu">${chap()}<span>Dar o chapéu<small>leva por ${dinT(L.custo)}<kbd> · tecla C</kbd></small></span></button><button class="b2" data-r="passar">Deixa pra lá</button></div>`;
  else if (V.fase === 'martelo' && L.dono === 0 && L.podem.length) h = `<p class="esp alerta">${chap()} Segura! ${L.podem.length === 1 ? quem(L.podem[0]) + ' ainda pode' : `${L.podem.length} rivais ainda podem`} dar o chapéu. Se derem, você recebe ${dinT(L.custo)}.</p>`;
  else if (V.fase === 'lance' && !fora) {
    if (L.tipo === 'normal') h = L.lider === 0 ? `<p class="esp bom">Você está na frente. Agora é torcer.</p>${quemVai(L)}` : `<div class="ac-l">${[1, 5, 10].map((k, i) => `<button class="bl" data-r="lance" data-v="${k}" ${L.lance + k > L.max ? 'disabled' : ''}><b>+${k}</b><small>${dinT(L.lance + k)}</small><kbd>${i + 1}</kbd></button>`).join('')}<button class="b2" data-r="passar">Passar<kbd>P</kbd></button></div>${quemVai(L)}`;
    else if (L.tipo === 'queda') h = `<div class="ac-q"><button class="bq" data-r="pega" ${L.lance > L.max ? 'disabled' : ''}>${L.lance > L.max ? `Seu limite é ${dinT(L.max)}` : 'É meu!'}<kbd>espaço</kbd></button></div>`;
    else if (L.meu != null) h = `<p class="esp">${L.meu ? `Seu envelope: <b>${dinT(L.meu)}</b>. Esperando os outros.` : 'Você ficou de fora deste.'}</p>`;
    else {
      if (valorDe !== L.n) { valorDe = L.n; valor = Math.min(L.max, Math.max(1, Math.floor(eu.grana / eu.falta))); }
      h = `<div class="ac-c"><div class="vl"><button class="b2" data-r="val" data-v="-5">−5</button><button class="b2" data-r="val" data-v="-1">−1</button><output id="oval">${din(valor)}</output><button class="b2" data-r="val" data-v="1">+1</button><button class="b2" data-r="val" data-v="5">+5</button></div><input id="rval" type="range" min="1" max="${L.max}" value="${valor}" aria-label="Quanto você paga"><button class="b1" data-r="envelope">Lacrar o envelope</button><button class="b2" data-r="passar">Não quero</button></div>`;
    }
  } else if (V.fase === 'lance') h = `<p class="esp">${fora === 'passou' ? 'Você passou este.' : fora === 'teto' ? 'Passou do que você pode pagar.' : L.jan ? (L.jan.de === 0 ? 'Este é o seu. O dinheiro do lance vai para o seu caixa.' : 'Você não tem dinheiro para este.') : eu.falta ? `Sem vaga para ${SETOR[L.j.s]}. Assista à briga.` : 'Seu time está fechado. Assista à briga e fique de olho.'}</p>`;
  else if (V.fase === 'martelo' && L.jan && L.foi != null) h = `<p class="esp">${esc(JOG[L.foi].n)} ${L.jan.de == null ? `sai do time de ${L.dono === 0 ? 'você' : esc(quem(L.dono))}` : `vai para ${L.jan.de === 0 ? 'o seu time' : 'o time de ' + esc(quem(L.jan.de))}`}.</p>`.replace('do time de você', 'do seu time');
  else if (V.fase === 'chapeu') h = `<p class="esp">${L.chapeu.de === 0 ? `Levaram o seu, mas você recebeu ${dinT(L.preco)}.` : L.chapeu.por === 0 ? 'Seu chapéu foi usado.' : `${quem(L.chapeu.de)} recebeu ${dinT(L.preco)} de volta.`}</p>`;
  poe('acoes', h);
}
function rivais(V, L) {
  poe('rivais', V.t.slice(1).map(t => {
    const f = B.falas.findLast(f => f.t === t.id && S.agora - f.em < 3400), na = L && (L.lider === t.id || (['martelo', 'chapeu'].includes(V.fase) && L.dono === t.id)), saiu = L && V.fase === 'lance' && L.passou[t.id];
    return `<button class="riv ${na ? 'na' : ''} ${saiu ? 'saiu' : ''}" data-a="time" data-v="${t.id}" style="--c:${cor(t.id)}"><span class="r1">${escudo(t.esc, 26)}<b>${esc(t.nome)}</b>${S.t[t.id].auto ? '<u class="aut" title="Caiu da sala. Joga no automático até voltar">fora</u>' : ''}<em>${din(t.grana)}</em>${chap(t.chapeu ? '' : 'ja')}</span><span class="r2">${Array.from({length: V.tam}, (_, i) => t.time[i] ? foto(t.time[i].j, habV(t.time[i]) ? 'cha' : '') : '<span class="foto vz"></span>').join('')}</span>${f ? `<span class="fala">${esc(f.tx)}</span>` : ''}</button>`;
  }).join(''));
}
function tFeira(V) {
  const F = V.feira, meu = F.vez === 0;
  poe('palco', `<div class="feira"><h2>Fim de feira</h2><p>${meu ? `Falta um ${SETOR[F.setor]} no seu time. Escolha um dos que sobraram, a preço de tabela.` : `${quem(F.vez)} está escolhendo entre as sobras.`}</p><div class="tres">${F.op.map(j => `<button ${meu ? `data-r="feira" data-v="${j.i}"${F.precos[j.i] > V.t[0].grana - V.t[0].falta + 1 ? ' disabled' : ''}` : 'disabled'} style="--cl:${CLUBES[j.c].cor}">${foto(j)}<b>${esc(j.n)}</b><small>${CLUBES[j.c].n} · ${j.p}</small><i>${j.o}</i><strong>${din(F.precos[j.i])}</strong></button>`).join('')}</div></div>`);
  poe('acoes', ''); rivais(V, null);
  const eu = V.t[0];
  poe('meu', `${caixa(eu)}${missaoHtml(V.missao)}${botaoT(eu.tatica)}${campinho(V, eu, true)}${listaH(eu, true)}`);
}

// ---------- janela: trocas entre os técnicos e escolha de quem vai a leilão
let TR = {rival: 1, da: null, quer: null, din: 0}, jaVi = 0;
const SIG = {Goleiro: 'GOL', Zagueiro: 'ZAG', 'Lateral-esquerdo': 'LE', 'Lateral-direito': 'LD', Volante: 'VOL', 'Meio-campista': 'MC', Meia: 'MEI', 'Ponta-Esquerda': 'PE', 'Ponta-Direita': 'PD', Centroavante: 'CA'};
const comTroca = (T, da, quer) => forca(S, {...T, missao: S.t[T.id].missao, time: T.time.map(x => (x.j.i === da ? {...x, j: JOG[quer]} : x))}).total;
const dinDe = d => d > 0 ? `Você paga ${dinT(d)}` : d < 0 ? `Você recebe ${dinT(-d)}` : 'Sem dinheiro';
function linhaJ(T, x, {sel, fora, vit, de}) {
  const e = entrosamento(T, x.j);
  return `<button class="jl" data-a="tr" data-v="${de}-${x.j.i}" aria-pressed="${!!sel}" ${fora ? 'disabled' : ''}>${foto(x.j)}<span><b>${esc(x.j.n)}${x.hab ? seloH(x.hab) : ''}</b><small>${SIG[x.j.p]} · ${CLUBES[x.j.c].n}${vit ? ' · <u>vai a leilão</u>' : ''}</small></span><em title="Entrosamento">${e ? '+' + e : ''}</em><i>${x.j.o}</i></button>`;
}
const elenco = (T, f) => ['G', 'D', 'M', 'A'].map(s => `<h4>${{G: 'Goleiro', D: 'Defesa', M: 'Meio', A: 'Ataque'}[s]}</h4>${T.time.filter(x => x.j.s === s).sort((a, b) => b.j.o - a.j.o).map(f).join('')}`).join('');
function tTrocas(V) {
  const J = V.jan, eu = V.t[0]; if (!V.t[TR.rival] || TR.rival === 0) TR.rival = 1;
  const riv = V.t[TR.rival]; if (!eu.time.some(x => x.j.i === TR.da)) TR.da = null; if (!riv.time.some(x => x.j.i === TR.quer)) TR.quer = null;
  const sa = JOG[TR.da]?.s, sq = JOG[TR.quer]?.s; if (sa && sq && sa !== sq) TR.da = null;
  tela('trocas', `<section class="jan"><div class="jt"><div><h1>Janela de transferências</h1><p class="sub">Todo mundo ganhou ${dinT(REGRAS.verba)}. Troque com os rivais, ponha um jogador à venda e guarde dinheiro para o leilão da janela, logo depois.</p></div><div id="jseg"></div></div><div id="jprop"></div><div class="jg"><div><h2>Seu time</h2><div id="jmeu" class="jls"></div></div><div><div id="jriv"></div><div id="jdele" class="jls"></div></div><aside><div id="jcx"></div><div id="jlei"></div><div id="jfeed"></div></aside></div>${ON ? '<div id="zoas" class="zoas"></div><div id="ditos"></div>' : ''}<div id="jmonta" class="jm"></div></section>`);
  zoas(); poe('jseg', segueB('Ir para o leilão'));
  const novas = J.props.filter(p => p.para === 0), minha = J.props.find(p => p.de === 0); if (novas.some(p => p.n > jaVi)) { jaVi = Math.max(...novas.map(p => p.n)); toca('envelope'); }
  poe('jprop', novas.map(p => { const d = comTroca(eu, p.quer, p.da) - eu.f.total; return `<article class="pp" style="--c:${cor(p.de)}"><p><b>${esc(quem(p.de))}</b> propõe uma troca</p><div class="pt">${foto(JOG[p.da])}<span><small>Você recebe</small><b>${esc(JOG[p.da].n)}</b><i>${JOG[p.da].o}</i></span><strong>⇄</strong>${foto(JOG[p.quer])}<span><small>Você entrega</small><b>${esc(JOG[p.quer].n)}</b><i>${JOG[p.quer].o}</i></span></div><p class="pn2">${p.din ? dinDe(-p.din) + ' · ' : ''}${efeitoN(d)}</p><div class="ln"><button class="b1" data-r="aceita" data-v="${p.n}">Aceitar</button><button class="b2" data-r="recusa" data-v="${p.n}">Recusar</button></div></article>`; }).join(''));
  poe('jmeu', elenco(eu, x => linhaJ(eu, x, {de: 0, sel: x.j.i === TR.da, fora: sq && x.j.s !== sq, vit: J.vit[0] === x.j.i})));
  poe('jriv', `<h2>Time de ${esc(riv.nome)}</h2><div class="jtabs" role="group" aria-label="Escolha o rival">${V.t.slice(1).map(t => `<button data-a="trRival" data-v="${t.id}" aria-pressed="${t.id === TR.rival}" title="${esc(t.nome)}">${escudo(t.esc, 28)}</button>`).join('')}<span>${dinT(riv.grana)} no caixa</span></div>`);
  poe('jdele', elenco(riv, x => linhaJ(riv, x, {de: riv.id, sel: x.j.i === TR.quer, vit: J.vit[riv.id] === x.j.i})));
  poe('jcx', `<div class="cx"><div><span>Seu caixa</span><b>${din(eu.grana)}</b></div><div><span>Nota do time</span><b>${n1(eu.f.total)}</b></div></div>${missaoHtml(V.missao)}`);
  const vend = V.t.filter(t => J.vit[t.id] != null);
  poe('jlei', `<h3>Vão a leilão</h3><div class="jref">${vend.map(t => `<div>${foto(JOG[J.vit[t.id]])}<span><b>${esc(JOG[J.vit[t.id]].n)}</b><small>${SIG[JOG[J.vit[t.id]].p]} · de ${t.id ? esc(t.nome) : 'você'}</small></span><i>${JOG[J.vit[t.id]].o}</i></div>`).join('')}${J.ref.map(j => `<div>${foto(j)}<span><b>${esc(j.n)}</b><small>${SIG[j.p]} · reforço sem time</small></span><i>${j.o}</i></div>`).join('')}</div><p class="nota">Quem vence paga o lance e entrega um jogador do mesmo setor. Se o lote tinha dono, o dinheiro e esse jogador vão para ele.</p>`);
  poe('jfeed', J.trocas.length ? `<h3>Trocas feitas</h3><ul class="jf">${feed(J.trocas.slice(-5).reverse())}</ul>` : '');
  const dito = TR.msg && S.agora - TR.em < 6000 ? TR.msg : '';
  poe('jmonta', minha ? `<p class="esp">Proposta enviada para ${esc(quem(minha.para))}: ${esc(JOG[minha.da].n)} por ${esc(JOG[minha.quer].n)}. Esperando a resposta.<button class="b2" data-r="recusa" data-v="${minha.n}">Cancelar</button></p>`
    : TR.da != null && TR.quer != null ? `<div class="pt">${foto(JOG[TR.da])}<span><small>Você entrega</small><b>${esc(JOG[TR.da].n)}</b></span><strong>⇄</strong>${foto(JOG[TR.quer])}<span><small>Você recebe</small><b>${esc(JOG[TR.quer].n)}</b></span></div><div class="jd"><button class="b2" data-r="trDin" data-v="-5" aria-label="Menos 5">−5</button><button class="b2" data-r="trDin" data-v="-1" aria-label="Menos 1">−1</button><output><b>${dinDe(TR.din)}</b><small>${efeitoN(comTroca(eu, TR.da, TR.quer) - eu.f.total)}</small></output><button class="b2" data-r="trDin" data-v="1" aria-label="Mais 1">+1</button><button class="b2" data-r="trDin" data-v="5" aria-label="Mais 5">+5</button></div><button class="b1" data-r="propoe">Enviar proposta</button>`
    : TR.da != null ? `<p class="esp">${foto(JOG[TR.da])}<span><b>${esc(JOG[TR.da].n)}</b><br>Toque em quem você quer no outro time, ou venda no leilão.</span></p><button class="b1 b3" data-r="vende" data-v="${J.vit[0] === TR.da ? '' : TR.da}">${J.vit[0] === TR.da ? 'Tirar do leilão' : 'Pôr no leilão'}</button>`
    : `<p class="esp">${dito || (TR.quer != null ? `Agora toque em quem você entrega por ${esc(JOG[TR.quer].n)}.` : 'Toque em um jogador seu e em um do rival para montar uma troca.')}</p>`);
}
const efeitoN = d => Math.abs(d) < .05 ? 'A nota do seu time não muda' : `Nota do seu time ${d > 0 ? '+' : '−'}${n1(Math.abs(d))}`;
const feed = l => l.map(x => `<li>${foto(JOG[x.da])}${foto(JOG[x.quer])}<span><b>${esc(quem(x.de))}</b> mandou ${esc(JOG[x.da].n)}${x.din > 0 ? ` e ${dinT(x.din)}` : ''} e recebeu ${esc(JOG[x.quer].n)}${x.din < 0 ? ` e ${dinT(-x.din)}` : ''} de <b>${quem(x.para) === 'Você' ? 'você' : esc(quem(x.para))}</b></span></li>`).join('');

// ---------- missões reveladas
const n1 = v => v.toFixed(1).replace('.', ',');
const timesHtml = V => `<div class="tms">${V.t.slice().sort((a, b) => b.f.total - a.f.total).map((t, i) => `<article class="${t.id === 0 ? 'eu' : ''}" style="--c:${cor(t.id)};--d:${i * .12}s"><header>${escudo(t.esc, 34)}<b>${esc(t.nome)}</b><strong>${n1(t.f.total)}</strong></header>
    <div class="ms ${t.res.ok ? 'ok' : 'no'}"><b>${t.res.n}</b><span>${t.res.d}</span><em>${t.res.ok ? `cumpriu, +${REGRAS.missao}` : `ficou em ${t.res.tem} de ${t.res.q}`}</em></div>
    <div class="fs">${t.time.map(x => `<span title="${esc(x.j.n)}, ${dinT(x.preco)}">${foto(x.j)}<i>${x.j.o}</i>${seloH(x.hab)}</span>`).join('')}</div>
    <footer>${t.tatica} · nota ${n1(t.f.nota)} · entrosamento +${n1(t.f.ent)} · sobrou ${dinT(t.grana)}</footer></article>`).join('')}</div>`;
function tMissoes(V) {
  tela('missoes', `<section class="rev"><h1>Times fechados. Missões na mesa.</h1>${timesHtml(V)}<div id="seg"></div></section>`);
  poe('seg', segueB('Ir para o campeonato'));
}

// ---------- campeonato
const CAMPO = '<div class="gram3" id="gram"><div id="tag3"></div><div id="terco"></div><div id="corta"></div><div id="avs"></div></div>';
let M3 = null, sem3d = false, campo = null;
// rede ruim: tenta de novo antes de desistir do 3D
const carrega3d = (n = 0) => import('./campo3d.js' + (n ? '?r=' + n : '')).then(m => m.pronto.then(() => (M3 = m))).catch(e => { if (n < 3) return setTimeout(() => carrega3d(n + 1), 1200 * (n + 1)); console.warn(e); sem3d = true; });
function largaCampo() { campo?.apaga(); campo = null; }
function garanteCampo(chave, A, B) {
  const el = $('#gram'); if (!el || (campo && campo.chave === chave && el.contains(campo.el))) return;
  if (sem3d) { if (!el.classList.contains('sem')) { el.classList.add('sem'); el.insertAdjacentHTML('beforeend', '<p>O campo em 3D não abriu neste navegador. Acompanhe pela narração.</p>'); } return; }
  if (!M3) return;
  largaCampo();
  try { campo = M3.criaCampo(el, A, B); campo.chave = chave; preparaChute(); campo.aoBater = bateBola; campo.aoTrave = () => toca('trave'); campo.el = el.querySelector('canvas'); if (S?.camp?.final && chave !== 'pen') setTimeout(() => M3.carregaPerto().catch(() => {}), 9000); /* final pode ir para os pênaltis: já deixa os modelos de perto baixados */ } catch (e) { console.warn(e); sem3d = true; }
}
// Velocidade só vale com a bola rolando
const ritmo = () => (S.fase === 'jogo' || S.fase === 'penalti' || location.hash === '#teste' ? vel : 1);
let ultQ = 0;
function pinta(n) {
  requestAnimationFrame(pinta); const dt = Math.min(.1, (n - ultQ) / 1000); ultQ = n;
  if (campo && !['camp', 'pen'].includes(telaAtual)) largaCampo();
  if (!campo || !S?.camp || dlg.open) return;
  const g = S.camp.jogos.find(g => g.a === 0 || g.b === 0) || S.camp.jogos[0], qts = Math.ceil(dt * ritmo() / .1) || 1; let q;
  for (let i = 1; i <= qts; i++) q = campo.quadro(dt * ritmo() / qts, {g, fase: S.fase, pen: telaAtual === 'pen' ? S.pen : null, pego: S.pen?.pega === 0, rel: S.pen?.res && S.fase === 'penalti' ? (TEMPO.penalti - S.ate + S.agora) / 1000 : null, posturas: [S.t[g.a].postura, S.t[g.b].postura], so: i < qts}); // em 4x, aparelho lento anda em mais passos
  const ids = [g.a, g.b], tag = $('#tag3'), T = q.tag;
  if (tag) { tag.hidden = !T; if (T) { const h = `<b>${esc(curto(T.j.n))}</b>`; if (tag._h !== h + T.l) { tag._h = h + T.l; tag.innerHTML = h; tag.style.setProperty('--c', campo.kits[T.l].b); } tag.style.transform = `translate(${T.x.toFixed(1)}px,${T.y.toFixed(1)}px) translate(-50%,-100%)`; } }
  const te = $('#terco'), L = q.lance, k = L ? L.j.i + '-' + S.camp.jogos.indexOf(g) : ''; if (te && te._k !== k) { te._k = k; te.innerHTML = L ? `<div style="--c:${doClube(ids[L.l])}">${foto(L.j)}<span>${L.jog ? iconeH(L.jog) + HABS[L.jog].n + '!' : ids[L.l] === 0 ? 'Chance do seu time' : 'Chance de ' + esc(S.t[ids[L.l]].nome)}</span><b>${esc(L.j.n)}</b></div>` : ''; }
  $('#gram')?.classList.toggle('rep', !!q.replay);
  if (q.corte) { const c = $('#corta'); if (c) { c.className = ''; void c.offsetWidth; c.className = 'vai'; } }
  if (telaAtual === 'pen') { const l = campo.alvos(), bs = [...document.querySelectorAll('#alvos button')]; campo.marca(bs.length ? bs.map(b => ({txt: b.textContent, on: b.className === 'on', foco: b.matches(':hover, :focus-visible')})) : null); bs.forEach((b, i) => { const a = l[i]; Object.assign(b.style, {left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px'}); }); andaBarra(); }
}
requestAnimationFrame(pinta);
const uni = l => campo ? `<i class="uni" style="background:linear-gradient(90deg,${campo.kits[l].b} 60%,${campo.kits[l].c[0]} 0)" title="Cor da camisa"></i>` : '';
const placar = g => `<b>${g.ga}</b><i>x</i><b>${g.gb}</b>`;
const classifHtml = () => `<table class="tb"><thead><tr><th></th><th></th><th>P</th><th>V</th><th>SG</th></tr></thead><tbody>${tabela(S).map((t, i) => `<tr class="${t.id === 0 ? 'eu' : ''} ${i < 2 ? 'cl' : ''}"><td>${i + 1}</td><td>${escudo(t.esc, 20)} ${esc(t.nome)}</td><td><b>${t.pts}</b></td><td>${t.v}</td><td>${t.gp - t.gc > 0 ? '+' : ''}${t.gp - t.gc}</td></tr>`).join('')}</tbody></table>`;
function tCamp(V) {
  const C = V.camp, g = C.jogos.find(g => g.a === 0 || g.b === 0) || C.jogos[0], tem = g.a === 0 || g.b === 0;
  tela('camp', `<div class="cmp"><section class="jogo"><div id="pl"></div><div id="gr"></div><div id="post"></div><div id="prev" hidden><p></p><div class="pv" role="img"><i></i><i></i><i></i></div></div>${ON ? '<div id="zoas" class="zoas"></div><div id="ditos"></div>' : ''}<ol id="narra"></ol></section><aside><div id="outros"></div><div id="tab"></div></aside></div>`);
  const A = V.t[g.a], Bt = V.t[g.b], tit = C.final ? 'Final' : `Rodada ${C.r + 1} de ${C.rod.length}`;
  poe('pl', `<div class="pl"><span class="rd">${tit}${V.fase === 'jogo' ? (g.pausa ? ' · intervalo' : ` · ${g.tempo === 2 ? 2 : 1}º tempo · ${g.m}'`) : ['pos', 'fim'].includes(V.fase) ? ' · fim' : ''}</span><div><span class="tm">${escudo(A.esc, 64, true)}<b>${esc(A.nome)}</b><small>${uni(0)}${A.f.total.toFixed(1).replace('.', ',')} · ${A.tatica}</small></span><span class="gs">${V.fase === 'pre' ? '<i>x</i>' : placar(g)}</span><span class="tm">${escudo(Bt.esc, 64, true)}<b>${esc(Bt.nome)}</b><small>${uni(1)}${Bt.f.total.toFixed(1).replace('.', ',')} · ${Bt.tatica}</small></span></div></div>`);
  poe('gr', CAMPO); garanteCampo(`${C.r}-${g.a}-${g.b}-${A.tatica}`, A, Bt);
  const eu = V.t[0]; zoas();
  poe('post', V.fase === 'pre' ? `${segueB('Bola rolando')}${tem ? botaoT(eu.tatica) : ''}` : V.fase === 'pos' ? segueB(C.r + 1 < C.rod.length ? 'Próxima rodada' : 'Ver a final')
    : V.fase === 'fim' ? '<p class="esp">Fim de jogo. Temos um campeão.</p>' : g.fim && !g.lance && ON ? '<p class="esp">Fim do seu jogo. Esperando os outros terminarem.</p>' : `${tem ? `<div class="seg pst" role="group" aria-label="Postura do time">${[['segurar', 'Segurar'], ['normal', 'Normal'], ['atacar', 'Para cima']].map(([p, n]) => `<button data-r="postura" data-v="${p}" aria-pressed="${eu.postura === p}">${n}</button>`).join('')}</div>` : '<p class="esp">Você está fora desta. Acompanhe daqui.</p>'}${ON ? '' : `<button class="b2" data-a="vel">${vel}x</button>`}`);
  const pv = $('#prev'); if (pv) { pv.hidden = V.fase !== 'jogo' || !tem || (g.fim && !g.lance); if (!pv.hidden) { // o que o botão muda, na hora
    const p = previsao(S, g), l = g.a === 0 ? p : p.slice().reverse(), n = l.map(v => Math.round(v * 100)), k = n.join() + eu.postura;
    if (pv._k !== k) { pv._k = k; pv.firstChild.textContent = {segurar: 'Time recuado: saem menos gols dos dois lados.', normal: 'Time equilibrado.', atacar: 'Time no ataque: mais chances dos dois lados.'}[eu.postura]; const b = pv.lastChild; b.setAttribute('aria-label', `Vitória ${n[0]}%, empate ${n[1]}%, derrota ${n[2]}%`); [...b.children].forEach((e, i) => { e.style.flexGrow = Math.max(.001, l[i]); e.innerHTML = l[i] > .2 ? `<b>${n[i]}%</b> ${['vitória', 'empate', 'derrota'][i]}` : l[i] > .06 ? `<b>${n[i]}%</b>` : ''; }); }
  } }
  poe('narra', g.ev.slice(-7).reverse().map(e => `<li class="${e.tipo}" style="--c:${e.t != null ? doClube(e.t) : 'var(--mut)'}"><time>${e.m}'</time>${e.t != null ? escudo(V.t[e.t].esc, 20) : ''}<span>${esc(e.tx)}</span></li>`).join('') || (V.fase === 'pre' ? `<li><span>${C.final ? 'Uma partida vale a noite. Empatou, vai para os pênaltis.' : 'Durante o jogo, mande o time para cima ou segure o resultado.'}</span></li>` : ''));
  const outros = C.jogos.filter(x => x !== g);
  poe('outros', outros.length ? `<h3>Outros jogos</h3>${outros.map(x => `<div class="oj">${escudo(V.t[x.a].esc, 24)}<span>${esc(V.t[x.a].nome)}</span><b>${V.fase === 'pre' ? 'x' : x.ga + ' x ' + x.gb}</b><span>${esc(V.t[x.b].nome)}</span>${escudo(V.t[x.b].esc, 24)}</div>`).join('')}` : '');
  poe('tab', `<h3>Classificação</h3>${classifHtml()}<p class="nota">Os dois primeiros fazem a final.</p>`);
}

// ---------- pênaltis
const bate0 = P => P.bate === P.a, CANTOS = ['na esquerda', 'no meio', 'na direita'];
// Quem bate escolhe o canto e depois segura a barra de força; só então a cobrança vai para o motor. {l: canto, ch: cobrança, t0: começo do ponteiro, f: onde parou}
let mira = null;
const chegaBola = q => (q === 'fraco' ? 860 : 640); // milissegundos entre o pé e o gol, com folga
const chavePen = P => P.ca.length + P.cb.length - (P.res ? 1 : 0) + '-' + P.bate; // a mesma antes e depois do chute
const ponteiro = () => { const b = barra(S.pen), x = (performance.now() - mira.t0) / b.ms % 2; return x > 1 ? 2 - x : x; };
function andaBarra() {
  const P = S.pen, el = $('#forca'); if (!el || !mira || mira.f != null || !P || P.res || mira.ch !== chavePen(P)) return;
  const x = ponteiro(); el.style.setProperty('--x', x); if (S.ate - S.agora < 350) chuta(x); // o tempo acabou com o ponteiro andando: vale onde ele está
}
function chuta(x) {
  const P = S?.pen; if (!mira || mira.f != null || !P || P.res || P.bate !== 0 || mira.ch !== chavePen(P)) return;
  mira.f = x ?? ponteiro(); mira.q = qualidade(P, mira.f); $('#forca')?.style.setProperty('--x', mira.f); toca('trava'); faz({tipo: 'penalti', l: mira.l, f: mira.f}); desenha();
}
function escolheCanto(l) {
  const P = S?.pen; if (!P || P.res) return;
  if (P.pega === 0) return faz({tipo: 'penalti', l});
  if (P.bate === 0 && P.canto == null && !(mira?.ch === chavePen(P) && mira.f != null)) { mira = {l, ch: chavePen(P), t0: performance.now()}; toca('lance'); desenha(); }
}
const NOTA = {perfeito: 'Na medida!', bom: 'Boa batida', fraco: 'Saiu fraco', forte: 'Forte demais'};
const claro = h => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b > .32; }; // cor clara pede letra escura
/** Faixa de transmissão com o resultado da cobrança: quem decidiu, na cor do clube dele. */
function avisoPen(V, P, res) {
  const pega = res === 'defendeu', t = pega ? (P.bate === P.a ? P.b : P.a) : P.bate, j = pega ? V.t[t].time.find(x => x.j.s === 'G')?.j || P.j : P.j, tx = {gol: 'Gol!', defendeu: 'Defendeu!', fora: 'Para fora!', trave: 'Na trave!'}[res], bom = res === 'gol' || pega;
  return `<div class="pr ${bom ? (claro(doClube(t)) ? 'claro' : '') : 'ruim'}" style="--c:${doClube(t)}" role="status" aria-label="${tx} ${esc(j.n)}"><div class="pr-f">${foto(j, 'g')}</div><div class="pr-t" aria-hidden="true"><strong>${[...tx].map((l, i) => `<i style="--i:${i}">${l === ' ' ? '&nbsp;' : l}</i>`).join('')}</strong><span>${esc(j.n)}</span></div><div class="pr-e" aria-hidden="true">${escudo(V.t[t].esc, 80)}</div></div>`;
}
function tPen(V) {
  const P = V.pen, A = V.t[P.a], Bt = V.t[P.b], bato = P.bate === 0, pego = P.pega === 0, minha = bato && mira?.ch === chavePen(P) ? mira : null;
  const saiu = P.res && V.resta < TEMPO.penalti - TEMPO.corre - chegaBola(P.q) || S.fase === 'fim', res = saiu ? P.res : null; // o placar espera a bola chegar
  const ca = P.res && !saiu && bate0(P) ? P.ca.slice(0, -1) : P.ca, cb = P.res && !saiu && !bate0(P) ? P.cb.slice(0, -1) : P.cb, soma = c => c.reduce((a, b) => a + b, 0);
  tela('pen', `<section class="pn"><div id="ppl"></div><div id="gr"></div><div id="pac"></div></section>`);
  poe('gr', CAMPO.replace('<div id="avs">', '<div id="alvos"></div><div id="bfor"></div><div id="avs">')); garanteCampo('pen', A, Bt);
  const bol = (c, n, novo) => Array.from({length: Math.max(5, n)}, (_, i) => `<i class="${c[i] == null ? '' : c[i] ? 'g' : 'e'}${novo && i === c.length - 1 ? ' novo' : ''}"></i>`).join('');
  const m = Math.max(ca.length, cb.length), escolhe = !P.res && (bato ? P.canto == null && !minha : pego && P.pulo == null), mede = !P.res && minha && minha.f == null && P.canto == null;
  poe('ppl', `<h1>Pênaltis</h1><div class="ppl"><span>${escudo(A.esc, 40)}<b>${esc(A.nome)}</b><em>${bol(ca, m, res && bate0(P))}</em></span><strong>${soma(ca)} x ${soma(cb)}</strong><span>${escudo(Bt.esc, 40)}<b>${esc(Bt.nome)}</b><em>${bol(cb, m, res && !bate0(P))}</em></span></div>`);
  // de trás do gol, a esquerda da tela é a direita de quem bate
  poe('alvos', escolhe || mede ? [0, 1, 2].map(i => `<button data-r="pen" data-v="${i}" class="${mede && minha.l === i ? 'on' : ''}">${['Esquerda', 'Meio', 'Direita'][pego ? 2 - i : i]}</button>`).join('') : '');
  if (mede || (minha?.f != null && !saiu)) { const b = barra(P), pc = x => (x * 100).toFixed(1) + '%'; poe('bfor', `<div id="forca" class="${minha.f != null ? 'parou ' + minha.q : ''}" style="--x:${minha.f ?? 0}"><b>${minha.f != null ? NOTA[minha.q] : 'Força'}</b><div><u style="left:${pc(b.c - b.a)};width:${pc(b.a * 2)}"></u><s style="left:${pc(b.c - b.v)};width:${pc(b.v * 2)}"></s><i></i></div></div>${mede ? '<button class="b1" data-r="forca">Chutar</button>' : ''}`); } else poe('bfor', '');
  poe('avs', res ? avisoPen(V, P, res) : ''); $('#avs .pr')?.classList.toggle('sai', V.resta < 260 && S.fase === 'penalti'); // sai antes do corte para a próxima cobrança
  poe('pac', `<p class="esp">${foto(P.j)}<span><b>${esc(P.j.n)}</b> bate pelo ${bato ? 'seu time' : 'time de ' + esc(quem(P.bate))}.<br>${P.res ? '&nbsp;' : bato ? (mede ? 'Pare o ponteiro no verde. Antes sai fraco, depois sobe demais.' : escolhe ? 'Escolha o canto.' : 'Pronto. Esperando o goleiro.') : pego ? (P.pulo == null ? 'Escolha o canto para onde vai pular.' : 'Pronto. Esperando a batida.') : 'Só olhando.'}</span></p>`);
}

// ---------- fim
function salvaNoite(P) {
  if (ON) { liga = ligaDe(ON); return; }
  if (salvo) return; salvo = true;
  const C = S.camp, ordem = [C.campeao, C.vice, ...tabela(S).map(t => t.id).filter(i => i !== C.campeao && i !== C.vice)];
  ordem.forEach((id, i) => (liga.tec[id].pts += PONTOS[i] || 0));
  liga.tec[C.campeao].tit++; liga.noite++;
  liga.hist.push({campeao: S.t[C.campeao].nome, pior: P.pior ? `${P.pior.j.n} por ${dinT(P.pior.preco)} (${S.t[P.pior.t].nome})` : ''});
  guarda('liga', liga);
}
const cartoes = P => [
  P.pior && ['Pior compra da noite', P.pior.j, `${quem(P.pior.t)} pagou ${dinT(P.pior.preco)}. Valia uns ${dinT(P.pior.ref)}.`],
  P.assalto && ['Assalto do leilão', P.assalto.j, `${quem(P.assalto.t)} levou por ${dinT(P.assalto.preco)}. Valia uns ${dinT(P.assalto.ref)}.`],
  P.chapeu && ['Chapéu da noite', P.chapeu.j, `${quem(P.chapeu.chapeu.por)} tirou de ${quem(P.chapeu.chapeu.de) === 'Você' ? 'você' : quem(P.chapeu.chapeu.de)} por ${dinT(P.chapeu.preco)}.`],
  P.artilheiro && ['Artilheiro', P.artilheiro.j, `${P.artilheiro.gols} gol${P.artilheiro.gols === 1 ? '' : 's'}, time de ${quem(P.artilheiro.t) === 'Você' ? 'você' : quem(P.artilheiro.t)}.`]
].filter(Boolean);
const tituloFim = () => (liga ? `Campeão da noite ${liga.noite}` : 'Campeão da partida');
let tocouFim = '';
function tFim(V) {
  if (telaAtual === 'fim') return ON && poe('fimb', fimB());
  const P = premios(S), C = S.camp, T = V.t[C.campeao], volta = tocouFim === S.camp.campeao + '-' + fimEm; salvaNoite(P); if (!volta) toca(T.id === 0 ? 'campeao' : 'gol'); tocouFim = S.camp.campeao + '-' + fimEm;
  const g = C.jogos[0], pl = (a, b) => g.a === C.campeao ? `${a} x ${b}` : `${b} x ${a}`, acabou = !!liga && liga.noite >= NOITES, dono = acabou && liga.tec.slice().sort((a, b) => b.pts - a.pts || b.tit - a.tit)[0];
  tela('fim', `<section class="fim"><div class="camp1" style="--cl:${CLUBES[T.esc].cor}">${escudo(T.esc, 150, true)}<div><span>${tituloFim()}</span><h1>${T.id === 0 ? 'Você!' : esc(T.nome)}</h1><p>${pl(g.ga, g.gb)} na final contra ${esc(quem(C.vice) === 'Você' ? 'você' : quem(C.vice))}${S.pen ? `, ${pl(S.pen.na, S.pen.nb)} nos pênaltis` : ''}.</p><div class="fs">${T.time.map(x => `<span>${foto(x.j)}<i>${x.j.o}</i></span>`).join('')}</div></div></div>
  <div class="prs">${cartoes(P).map(([t, j, d]) => `<article>${foto(j)}<div><span>${t}</span><b>${esc(j.n)}</b><p>${esc(d)}</p></div></article>`).join('')}</div>
  <div class="ln">${ON ? '<span id="fimb"></span>' : `<button class="b1" data-a="outra">${acabou ? 'Começar outra liga' : `Abrir a noite ${liga.noite + 1}`}</button>`}<button class="b2" data-a="imagem">Imagem para o grupo</button></div>
  ${!liga ? '' : `<div class="cab"><h2>${acabou ? `${esc(dono === liga.tec[0] ? 'Você' : dono.nome)} ${dono === liga.tec[0] ? 'é o dono' : 'é quem manda n'}${dono === liga.tec[0] ? ' da liga' : 'a liga'}` : `Liga da galera: ${liga.noite} de ${NOITES} noites`}</h2></div>${tabLiga()}`}</section>`);
  if (ON) poe('fimb', fimB());
}
async function imagem() {
  await Promise.all(['900 100px', '800 40px'].map(f => document.fonts.load(f + ' "Sofia Sans Extra Condensed"')));
  const c = document.createElement('canvas'), x = c.getContext('2d'), P = premios(S), T = S.t[S.camp.campeao]; c.width = 1080; c.height = 1350;
  const carrega = u => new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
  const F = (p, z) => (x.font = `${p} ${z}px "Sofia Sans Extra Condensed"`), tx = (t, a, b, k, w) => { x.fillStyle = k; x.fillText(t, a, b, w); };
  x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, 1080, 1350);
  const gr = x.createRadialGradient(820, 260, 40, 820, 260, 720); gr.addColorStop(0, CLUBES[T.esc].cor + '99'); gr.addColorStop(1, '#0d0d0f00'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 900);
  const e = await carrega(imgUrl(`g${CLUBES[T.esc].x}.png`)); if (e) x.drawImage(e, 690, 100, 310, 310);
  F(900, 54); tx('LEILÃO DO BRASILEIRÃO', 70, 110, '#ff3b5c'); const lg = x.measureText('LEILÃO DO BRASILEIRÃO').width; F(700, 34); tx('jogo do Radar', 84 + lg, 110, '#a1a1a8');
  F(800, 44); tx(tituloFim().toUpperCase(), 70, 250, '#ffffffcc'); F(900, 150); tx(T.nome.toUpperCase(), 66, 390, '#fff', 610);
  const rosto = async (j, X, Y, z) => { const i = await carrega(imgUrl(CLUBES[j.c].r + '.jpg')); x.save(); x.beginPath(); x.arc(X + z / 2, Y + z / 2, z / 2, 0, 7); x.clip(); x.fillStyle = '#222'; x.fillRect(X, Y, z, z); if (i) x.drawImage(i, j.f[0] * i.height, 0, i.height, i.height, X, Y, z, z); x.restore(); };
  const tm = T.time.slice(0, 11), z = tm.length > 5 ? 84 : 118; for (let i = 0; i < tm.length; i++) await rosto(tm[i].j, 70 + i * (tm.length > 5 ? 87 : 134), 440, z);
  let y = 630; for (const [t, j, d] of cartoes(P)) { x.fillStyle = '#17171a'; x.beginPath(); x.roundRect(70, y, 940, 144, 22); x.fill(); await rosto(j, 92, y + 20, 104); F(800, 30); tx(t.toUpperCase(), 222, y + 46, '#ff5c7a'); F(900, 48); tx(j.n, 222, y + 90, '#fff', 760); F(600, 31); tx(d.replaceAll('Você', S.t[0].nome).replace('de você', 'de ' + S.t[0].nome), 222, y + 126, '#a1a1a8', 760); y += 160; }
  F(700, 32); tx('radardobrasileirao.com.br', 70, 1306, '#a1a1a8');
  // mostra a imagem em vez de baixar: dentro do link privado o navegador bloqueia download
  c.toBlob(b => { const u = URL.createObjectURL(b); abre(`<h2>Imagem da noite</h2><p>No computador, clique com o botão direito e salve. No celular, segure o dedo em cima dela.</p><img class="fig" src="${u}" alt="Resumo da noite ${liga.noite}">`); dlg.addEventListener('close', () => URL.revokeObjectURL(u), {once: true}); }, 'image/png');
}

// ---------- momentos: o que salta na tela
function momento(html, ms, cl = '') { cena.innerHTML = `<div class="mm ${cl}">${html}</div>`; clearTimeout(momento.t); momento.t = setTimeout(() => (cena.innerHTML = ''), ms); }
function aviso(html, ms, depois) { const a = $('#avs'); if (!a) return; a.innerHTML = html; clearTimeout(eventos.t); eventos.t = setTimeout(() => { a.innerHTML = ''; depois?.(); }, ms / ritmo()); }
function eventos() {
  for (const e of S.ev) {
    if (e.i < evVisto) continue; evVisto = e.i + 1; if (ON) ON.evVisto = evVisto;
    if (e.g && e.tipo !== 'gol' && !e.g.includes(0) && !S.camp.final) continue; // jogada de outro jogo da sala
    if (e.tipo === 'lote') toca(e.lote === 'normal' ? 'lote' : 'surpresa');
    else if (e.tipo === 'lance') toca(e.t === 0 ? 'meu' : 'lance');
    else if (e.tipo === 'enviou') toca('envelope');
    else if (e.tipo === 'vendido') { toca(e.t === 0 ? 'ganhei' : 'martelo'); if (e.hab) { const n = S.lote?.n; setTimeout(() => { const L = S?.lote; if (!L || L.n !== n || L.chapeu || L.dono !== e.t) return; e.t === 0 ? mostraH(e.j, e.hab) : toca('habil'); }, 950); } }
    else if (e.tipo === 'feirou') { if (e.hab && e.t === 0) mostraH(e.j, e.hab); }
    else if (e.tipo === 'encalhou') toca('nada');
    else if (e.tipo === 'chapeu') { toca('chapeu'); momento(`<div class="ch-c" style="--c:${cor(e.t)}"><div class="ch-f">${foto(e.j, 'g')}${chap('voa')}</div><h2>Chapéu!</h2><p><b>${esc(quem(e.t))}</b> tirou ${esc(e.j.n)} de <b>${esc(quem(e.de) === 'Você' ? 'você' : quem(e.de))}</b> por ${dinT(e.preco)}${S.lote?.hab ? `, com ${HABS[S.lote.hab].n.toLowerCase()} e tudo` : ''}</p></div>`, 3300, 'ch'); }
    else if (e.tipo === 'apito' || e.tipo === 'apitoFinal') toca('apito');
    else if (e.tipo === 'gol' && (e.g.includes(0) || S.camp.final)) { toca(e.t === 0 || !e.g.includes(0) ? 'gol' : 'sofri'); const f = `<div class="gl" style="--c:${doClube(e.t)}">${foto(e.p)}<b>${e.jog ? 'Golaço!' : 'Gol!'}</b><span>${esc(e.p.n)}${e.jog ? `<em>${{bici: 'de bicicleta', testa: 'de cabeça', bomba: 'de muito longe'}[e.jog]}</em>` : ''}</span></div>`;
      if (e.cm) aviso(`<div class="vr sim"><b>VAR</b><span>Gol confirmado<em>${esc(e.p.n)}: legal por ${e.cm} cm</em></span></div>`, 1200, () => aviso(f, 2300)); else aviso(f, 2300); }
    else if (e.tipo === 'intervalo') { const g = S.camp.jogos.find(x => x.a === e.g[0]); if (!g?.pausa) continue; toca('apito'); const x = [g.a, g.b].map(i => S.t[i]); aviso(`<div class="itv"><h2>Intervalo</h2><div>${escudo(x[0].esc, 56)}<b>${g.ga} x ${g.gb}</b>${escudo(x[1].esc, 56)}</div><p>Os times trocam de lado</p></div>`, TEMPO.intervalo - 250); }
    else if (e.tipo === 'segundo') { toca('apito'); aviso('<div class="itv t2"><h2>Segundo tempo</h2></div>', 1500); }
    else if (e.tipo === 'janela') { TR = {rival: 1, da: null, quer: null, din: 0}; jaVi = 0; toca('surpresa'); }
    else if (e.tipo === 'troca') { toca(e.t === 0 || e.de === 0 ? 'ganhei' : 'envelope'); if (e.t === 0 || e.de === 0) { const eu = e.t === 0, v = eu ? e.p : e.j, vai = eu ? e.j : e.p; TR.da = TR.quer = null; TR.din = 0; momento(`<div class="ch-c hbm tro" style="--c:${cor(eu ? e.de : e.t)}"><div class="pt">${foto(vai, 'g')}<strong>⇄</strong>${foto(v, 'g')}</div><h2>Troca feita!</h2><p><b>${esc(v.n)}</b> chegou ao seu time.</p></div>`, 1900, 'ch hbx'); } }
    else if (e.tipo === 'recusou') { if (e.de === 0) { TR.msg = `${esc(quem(e.t))} recusou a proposta. Tente outro jogador ou ponha mais dinheiro.`; TR.em = S.agora; TR.da = TR.quer = null; TR.din = 0; toca('nada'); } }
    else if (e.tipo === 'ataque') toca('ataque');
    else if (e.tipo === 'impedido') { toca('impedido'); aviso(`<div class="gl imp" style="--c:${doClube(e.t)}">${foto(e.p)}<b>Impedido</b><span>${esc(e.p.n)}</span></div>`, 2100); }
    else if (e.tipo === 'var') { toca('var'); aviso(`<div class="vr"><b>VAR</b><span>Possível impedimento<em>${esc(e.p.n)}</em></span></div>`, 1e6); }
    else if (e.tipo === 'anulado') { toca('anulado'); aviso(`<div class="vr nao"><b>VAR</b><span>Gol anulado<em>${esc(e.p.n)}: ${e.cm} cm impedido</em></span></div>`, 2000); }
    else if (e.tipo === 'quase') { toca('quase'); if (e.heroi) aviso(`<div class="gl hb3" style="--c:${doClube(e.contra)}">${foto(e.heroi)}<b>${e.res === 'corte' ? 'Carrinho!' : 'Paredão!'}</b><span>${esc(e.heroi.n)}</span></div>`, 1500); }
    else if (e.tipo === 'cobranca') setTimeout(() => toca(e.t === 0 || !(S?.pen?.pega === 0) ? (e.res === 'gol' ? 'gol' : 'sofri') : e.res === 'gol' ? 'sofri' : 'gol'), (TEMPO.corre + chegaBola(e.q) - 60) / ritmo());
    else if (e.tipo === 'campeao') toca('apito');
  }
}

// ---------- laço
const PASSOS = [['missao', 'Missão'], ['leilao', 'Leilão'], ['trocas', 'Janela'], ['missoes', 'Times'], ['camp', 'Campeonato'], ['fim', 'Campeão']];
const etapa = () => PASSOS.findIndex(p => p[0] === (telaAtual.startsWith('v-') ? 'fim' : telaAtual === 'leilao' && S?.jan ? 'trocas' : {pen: 'camp', missao2: 'missao'}[telaAtual] || telaAtual));
// Rever a noite: as etapas que já passaram continuam abertas nos botões do topo. No fim elas trocam a tela; com o jogo andando, abrem numa janela.
let olha = null, placares = {};
function anota() { // guarda o placar de cada rodada, que o motor não guarda
  if (S.fase === 'missao') placares = {};
  const C = S.camp; if (C?.jogos && ['pos', 'penalti', 'fim'].includes(S.fase)) placares[C.final ? 'Final' : `Rodada ${C.r + 1}`] = C.jogos.map(g => ({a: g.a, b: g.b, ga: g.ga, gb: g.gb, pen: C.final && S.fase === 'fim' && S.pen ? `${S.pen.na} x ${S.pen.nb} nos pênaltis` : ''}));
}
const REVE = {
  missao: V => { const fim = V.t[0].res; return `<h1>Missões da noite</h1>${fim ? `<div class="tms">${V.t.map(t => `<article class="${t.id === 0 ? 'eu' : ''}"><header>${escudo(t.esc, 34)}<b>${esc(t.nome)}</b></header><div class="ms ${t.res.ok ? 'ok' : 'no'}"><b>${t.res.n}</b><span>${t.res.d}</span><em>${t.res.ok ? `cumpriu, +${REGRAS.missao}` : `ficou em ${t.res.tem} de ${t.res.q}`}</em></div></article>`).join('')}</div>` : `${V.missao ? missaoHtml(V.missao) : ''}<p class="nota">As missões dos outros aparecem quando o leilão terminar.</p>`}`; },
  leilao: V => {
    const l = S.hist.length ? S.hist.filter(h => h.t != null && h.tipo !== 'janela') : V.t.flatMap(t => t.time.map(x => ({j: x.j, t: t.id, preco: x.preco, chapeu: x.como === 'chapeu'}))).sort((a, b) => b.preco - a.preco);
    return `<h1>Compras da noite</h1><ol class="cps">${l.map(h => `<li class="${h.t === 0 ? 'eu' : ''}">${foto(h.j)}<span><b>${esc(h.j.n)}</b><small>${[h.j.o, CLUBES[h.j.c]?.n, h.tipo === 'feira' ? 'fim de feira' : h.tipo === 'janela' ? 'leilão da janela' : (TIPO[h.tipo] || '').toLowerCase(), h.chapeu ? (h.chapeu.de != null ? `chapéu em ${quem(h.chapeu.de) === 'Você' ? 'você' : esc(quem(h.chapeu.de))}` : 'no chapéu') : ''].filter(Boolean).join(' · ')}</small></span><i>${escudo(V.t[h.t].esc, 24)}<em>${esc(quem(h.t))}</em></i><strong>${din(h.preco)}</strong></li>`).join('')}</ol>`;
  },
  trocas: V => { const l = S.hist.length ? S.hist.filter(h => h.tipo === 'janela') : V.t.flatMap(t => t.time.filter(x => x.como === 'janela').map(x => ({j: x.j, t: t.id, preco: x.preco}))); return `<h1>Janela da noite</h1><h3>Trocas</h3>${V.jan?.trocas.length ? `<ul class="jf">${feed(V.jan.trocas)}</ul>` : '<p class="nota">Ninguém trocou.</p>'}<h3>Leilão da janela</h3>${l.length ? `<ol class="cps">${l.map(h => `<li class="${h.t === 0 ? 'eu' : ''}">${foto(h.j)}<span><b>${esc(h.j.n)}</b><small>${h.j.o} · ${h.de != null ? 'era de ' + (h.de === 0 ? 'você' : esc(quem(h.de))) : CLUBES[h.j.c].n}</small></span><i>${escudo(V.t[h.t].esc, 24)}<em>${esc(quem(h.t))}</em></i><strong>${din(h.preco)}</strong></li>`).join('')}</ol>` : '<p class="nota">Nenhuma compra.</p>'}`; },
  missoes: V => `<h1>Times da noite</h1>${timesHtml(V)}`,
  camp: V => `<h1>Campeonato</h1><div class="rvc"><div>${Object.entries(placares).reverse().map(([n, l]) => `<h3>${n}</h3>${l.map(x => `<div class="oj">${escudo(V.t[x.a].esc, 24)}<span>${esc(V.t[x.a].nome)}</span><b>${x.ga} x ${x.gb}</b><span>${esc(V.t[x.b].nome)}</span>${escudo(V.t[x.b].esc, 24)}</div>${x.pen ? `<p class="nota">${x.pen}</p>` : ''}`).join('')}`).join('') || '<p class="nota">Nenhuma rodada terminou ainda.</p>'}</div><div><h3>Classificação</h3>${classifHtml()}</div></div>`
};
function vaiEtapa(v) {
  if (!S) return; if (dlg.open) dlg.close();
  const at = etapa(), i = PASSOS.findIndex(p => p[0] === v), V = visao(S, 0);
  if (i < 0 || i > at) return;
  if (PASSOS[at][0] === 'fim') { olha = v === 'fim' ? null : v; return desenha(); }
  if (i < at) return abre(`<div class="rev">${REVE[v](V)}</div>`, 'larga');
  if (at > 0 && matchMedia('(max-width:760px)').matches) abre(`<h2>Rever a noite</h2><div class="etp">${PASSOS.slice(0, at).map(p => `<button class="b2" data-a="etapa" data-v="${p[0]}">${p[1]}</button>`).join('')}</div>`);
}
function desenha() {
  if (ON && !S) return tSala();
  const V = visao(S, 0), f = V.fase;
  if (f !== 'fim') olha = null;
  if (olha) tela('v-' + olha, `<section class="rev">${REVE[olha](V)}<button class="b1" data-a="etapa" data-v="fim">Voltar ao campeão</button></section>`);
  else if (f === 'missao') tMissao(V);
  else if (f === 'trocas') tTrocas(V);
  else if (f === 'missoes') tMissoes(V);
  else if (['pre', 'jogo', 'pos'].includes(f)) tCamp(V);
  else if (f === 'penalti') tPen(V);
  else if (f === 'fim') { fimEm ||= performance.now(); if (['camp', 'pen'].includes(telaAtual) && performance.now() - fimEm < (S.pen ? 2400 : 2600)) S.pen ? tPen(V) : tCamp(V); else tFim(V); }
  else tLeilao(V);
  anota(); topo();
}
function topo() {
  const at = etapa(), on = telaAtual.startsWith('v-') ? PASSOS.findIndex(p => p[0] === olha) : at;
  const h = PASSOS.map((p, i) => `<button type="button" data-a="etapa" data-v="${p[0]}" class="${i === on ? 'on' : i <= at ? 'ja' : ''}${at > 0 ? ' tem' : ''}" ${i === on ? 'aria-current="step"' : ''} ${i > at ? 'disabled' : ''}>${p[1]}</button>`).join('');
  const el = $('#passos'); if (el._h !== h || !el.innerHTML) { el.innerHTML = h; el._h = h; }
}
setInterval(() => {
  const n = performance.now(), d = Math.min(250, n - ult); ult = n;
  if (ON) { if (S) { acerta(S, ON); eventos(); desenha(); conta(); } else relogioBusca(); return; }
  if (!S || dlg.open || (S.fase === 'fim' && telaAtual === 'fim')) return;
  const v = ritmo();
  for (let k = d * v; k > 0; k -= 50) { rel += Math.min(50, k); andar(S, rel); pensar(S, B); }
  eventos(); desenha();
}, 50);

// ---------- toques
function faz(a) { if (!S) return; if (ON) { ON.manda(S.lote ? {...a, n: S.lote.n} : a); return true; } rel = Math.max(rel, S.agora); if (agir(S, 0, a)) { eventos(); desenha(); return true; } }
const RAPIDO = {
  lance: v => faz({tipo: 'lance', v: S.lote.lance + +v}), passar: () => faz({tipo: 'passar'}), pega: () => faz({tipo: 'pega'}), chapeu: () => faz({tipo: 'chapeu'}),
  envelope: () => faz({tipo: 'envelope', v: valor}), feira: v => faz({tipo: 'feira', j: +v}), postura: p => faz({tipo: 'postura', p}), pen: l => escolheCanto(+l), forca: () => chuta(),
  aceita: n => faz({tipo: 'aceitar', n: +n}), recusa: n => faz({tipo: 'recusar', n: +n}), vende: j => { faz({tipo: 'vitrine', j: j === '' ? null : +j}); TR.da = null; desenha(); },
  trDin: d => { const max = S.t[0].grana, min = -S.t[TR.rival].grana; TR.din = Math.max(min, Math.min(max, TR.din + +d)); desenha(); },
  propoe: () => faz({tipo: 'propor', para: TR.rival, da: TR.da, quer: TR.quer, din: TR.din}),
  val: d => { const r = $('#rval'); if (r) mudaValor(Math.max(1, Math.min(+r.max, valor + +d))); }
};
function mudaValor(v) { valor = v; $('#rval').value = v; $('#oval').innerHTML = din(v); }
const ACOES = {
  esc: v => { conf.esc = v; guarda('conf', conf); if (ON) { dlg.close(); return ON.manda({tipo: 'perfil', esc: v}); } document.querySelectorAll('.escs button').forEach(b => b.setAttribute('aria-checked', b.dataset.v === v)); },
  n: v => { leNome(); conf.n = +v; guarda('conf', conf); inicio(); },
  taticas: escolheT,
  tat: v => { dlg.close(); conf.tat = v; guarda('conf', conf); if (S) return faz({tipo: 'tatica', v}); if (ON) return ON.manda({tipo: 'perfil', tat: v}); leNome(); telaAtual = ''; inicio(); },
  novaliga: () => pergunta('Começar outra liga?', 'Os pontos e títulos desta liga serão apagados.', 'Começar outra', () => { liga = null; guarda('liga', null); inicio(); }),
  missao: v => faz({tipo: 'missao', id: v}), segue: () => faz({tipo: 'segue'}),
  vel: () => { vel = vel === 1 ? 2 : vel === 2 ? 4 : 1; desenha(); }, outra: comecar, imagem,
  som: () => { alternaSom(); iconeSom(); }, regras, fecha: () => dlg.close(),
  sair: () => ON?.c?.geral && (!S || S.fase === 'fim') ? largaSala(true) : ON ? pergunta(ON.c?.geral ? 'Sair da partida?' : 'Sair da sala?', ON.c?.geral ? 'O seu time joga no automático até o fim.' : S && S.fase !== 'fim' ? 'O seu time segue no automático. Pelo mesmo link, você volta para ele.' : 'Pelo mesmo link, você pode voltar.', 'Sair', () => largaSala(true)) : S?.fase === 'fim' ? inicio() : pergunta('Sair desta noite?', 'O leilão de hoje não conta para a liga.', 'Sair', inicio),
  etapa: vaiEtapa,
  tr: v => { const [de, i] = v.split('-').map(Number), k = de ? 'quer' : 'da'; TR[k] = TR[k] === i ? null : i; TR.din = 0; TR.msg = ''; desenha(); },
  trRival: v => { TR.rival = +v; TR.quer = null; TR.din = 0; desenha(); },
  escolheSai: () => { const L = S.lote; if (!L?.jan) return; const eu = S.t[0]; abre(`<h2>Quem sai se você levar?</h2><p>Precisa ser do mesmo setor de ${esc(L.j.n)}.</p><div class="jls">${eu.time.filter(x => x.j.s === L.j.s).sort((a, b) => a.j.o - b.j.o).map(x => linhaJ(eu, x, {de: 0, sel: visao(S, 0).lote.sai?.j === x.j}).replace('data-a="tr"', 'data-a="saiEste"')).join('')}</div>`); },
  saiEste: v => { dlg.close(); faz({tipo: 'libera', j: +v.split('-')[1]}); },
  time: v => { const V = visao(S, 0), t = V.t[+v]; abre(`<h2>${escudo(t.esc, 30)} ${esc(t.nome)}</h2><p>${dinT(t.grana)} no caixa · joga no ${t.tatica} · ${t.chapeu ? 'ainda tem o chapéu' : 'já usou o chapéu'}</p>${campinho(V, t, true)}${listaH(t)}`); }
};
function leNome() { const i = document.querySelector('[name=nome]'); if (i) conf.nome = i.value.trim().slice(0, 16); }
function abre(h, cl = '') { dlg.className = cl; dlg.innerHTML = h + '<button class="b1" data-a="fecha">Fechar</button>'; dlg.showModal(); dlg.scrollTop = 0; }
function pergunta(t, d, sim, f) { dlg.className = ''; dlg.innerHTML = `<h2>${t}</h2><p>${d}</p><div class="ln"><button class="b1" id="dsim">${sim}</button><button class="b2" data-a="fecha">Voltar</button></div>`; $('#dsim').onclick = () => { dlg.close(); f(); }; dlg.showModal(); }
function regras() {
  abre(`<h2>Como jogar</h2><dl class="rg">
  <dt>Procurar partida</dt><dd>Junta quem está no site, sem convite, numa mesa do tamanho que você escolheu. Se alguém pediu uma maior, vale a maior. O jogo começa em cerca de meio minuto, e lugar vazio vira bot. Quem chega logo no começo do leilão assume o time de um bot.</dd>
  <dt>Com amigos</dt><dd>Abra uma sala e mande o link. Entram até 8 pessoas, cada uma no próprio aparelho, e lugar vazio vira bot. Quem cair joga no automático até voltar pelo mesmo link.</dd>
  <dt>Leilão</dt><dd>Cada técnico tem ${dinT(REGRAS.grana)}. Um jogador por vez, e o maior lance leva. Cada lance garante mais 4 segundos. O que sobrar não vale nada. Vaga vazia no fim escolhe entre as sobras, a preço de tabela.</dd>
  <dt>${chap()} Chapéu</dt><dd>Uma vez por noite, no primeiro leilão, logo depois do martelo, você leva o jogador de quem acabou de comprar. Custa 30% a mais, e esse dinheiro vai para o dono roubado.</dd>
  <dt>Janela</dt><dd>Com os times fechados, cada técnico ganha ${dinT(REGRAS.verba)}. Primeiro vêm as trocas: você propõe um jogador seu por um do rival, do mesmo setor, com ou sem dinheiro. Depois, um segundo leilão com reforços sem time e com quem cada um pôs à venda. Quem vence paga e entrega um jogador do mesmo setor.</dd>
  <dt>Tática</dt><dd>Ela decide quantos defensores, meio-campistas e atacantes você precisa comprar. Ponta é atacante, e ala é lateral. São 18. Dá para trocar durante o leilão e antes de cada jogo, enquanto o seu elenco couber na nova. Tática aberta traz mais gols dos dois lados; fechada, menos.</dd>
  <dt>Missão secreta</dt><dd>Escolha uma de duas. Cumprida, soma na nota do time inteiro.</dd>
  <dt>Habilidades</dt><dd>Na hora da compra, na sorte: ${Math.round(REGRAS.habil * 100)}% dos jogadores vêm com uma. Ela aparece depois do martelo e vai junto se alguém der o chapéu.<div class="habs">${Object.entries(HABS).map(([k, h]) => `<div>${seloH(k)}<span><b>${h.n}</b>${h.d}</span></div>`).join('')}</div></dd>
  <dt>Entrosamento</dt><dd>Cada colega do mesmo clube vale +${REGRAS.entrosa} na nota do jogador, até +${REGRAS.entrosaMax}.</dd>
  <dt>Lote surpresa</dt><dd><b>Às cegas:</b> cada um escreve quanto paga, sem ver o dos outros. <b>Preço caindo:</b> o primeiro que apertar leva.</dd>
  <dt>Campeonato</dt><dd>Todos contra todos, e os dois primeiros fazem a final. No intervalo, os times trocam de lado. <b>Segurar</b> esfria o jogo, bom para quem está ganhando. <b>Para cima</b> abre o jogo para os dois lados, bom para quem precisa do gol.</dd>
  <dt>Pênaltis</dt><dd>Final empatada vai para os pênaltis. Para bater, escolha o canto e pare o ponteiro no verde da barra de força: antes a bola sai fraca, depois sobe demais. Jogador de nota alta tem o verde maior. Para defender, escolha o canto do pulo.</dd></dl>`);
}
const iconeSom = () => { const b = $('#bsom'), l = somLigado(); b.setAttribute('aria-label', l ? 'Desligar o som' : 'Ligar o som'); b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${l ? '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>' : '<path d="m16 9.500 5 5m0-5-5 5"/>'}</svg>`; };

// Lance vale no toque (pointerdown): a tela muda rápido e o clique completo poderia se perder
document.addEventListener('pointerdown', e => { acorda(); const b = e.target.closest('[data-r]'); if (b && !b.disabled && e.button === 0) { e.preventDefault(); RAPIDO[b.dataset.r](b.dataset.v); } });
// tocar no nome do jogo no meio da noite pergunta antes, para ninguém perder o leilão sem querer
$('.marca').addEventListener('click', e => { if (!ON && (!S || S.fase === 'fim')) return; e.preventDefault(); $('#bsair').click(); });
document.addEventListener('click', e => {
  if (e.target === dlg) return dlg.close();
  const r = e.target.closest('[data-r]'); if (r) { if (e.detail === 0 && !r.disabled) RAPIDO[r.dataset.r](r.dataset.v); return; }
  const b = e.target.closest('[data-a]'); if (b) ACOES[b.dataset.a](b.dataset.v);
});
document.addEventListener('input', e => { if (e.target.id === 'rval') mudaValor(+e.target.value); });
document.addEventListener('submit', e => { e.preventDefault(); acorda(); leNome(); guarda('conf', conf); const v = e.submitter?.dataset.vai || (convite() ? 'entra' : TEM ? 'busca' : 'bots'); v !== 'bots' ? vaiSala(v, e.submitter) : comecar(); });
document.addEventListener('keydown', e => {
  if (S?.fase === 'penalti' && !dlg.open && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { // setas escolhem o canto, espaço para a barra
    const i = ['ArrowLeft', 'ArrowUp', 'ArrowRight'].indexOf(e.key), v = i < 0 && e.key === 'ArrowDown' ? 1 : i;
    if (v >= 0 && document.querySelector('#alvos button')) { e.preventDefault(); escolheCanto(S.pen.pega === 0 ? 2 - v : v); } else if (e.key === ' ' && document.querySelector('[data-r=forca]')) { e.preventDefault(); chuta(); } return;
  }
  if (!S || dlg.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !S.lote) return;
  const k = e.key.toLowerCase(), L = S.lote;
  if (S.fase === 'lance' && L.tipo === 'normal' && '123'.includes(k)) RAPIDO.lance([1, 5, 10][k - 1]);
  else if (S.fase === 'lance' && L.tipo === 'queda' && k === ' ') { e.preventDefault(); RAPIDO.pega(); }
  else if (S.fase === 'martelo' && k === 'c') RAPIDO.chapeu();
  else if (k === 'p') RAPIDO.passar();
});

// ---------- sala com amigos
const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l.at(-1) : l[0] || '';
const convite = () => { const c = new URLSearchParams(location.search).get('sala'); return TEM && /^[a-z0-9]{5}$/i.test(c || '') ? c.toUpperCase() : null; };
const linkSala = c => `${location.origin}${location.pathname}?sala=${c}`;
const endereco = c => { const u = new URL(location.href); c ? u.searchParams.set('sala', c) : u.searchParams.delete('sala'); history.replaceState(null, '', u); };
const perfilS = () => ({nome: conf.nome, esc: conf.esc, tat: conf.tat, v: versao()});
async function vaiSala(modo, b) {
  const er = $('#erro'); if (er) er.textContent = ''; if (b) { b.disabled = true; b.dataset.t = b.textContent; b.textContent = 'Um instante...'; }
  try {
    if (modo === 'busca') { const r = await procuraSala({...perfilS(), n: conf.n}); ligaSala(r.cod); if (r.troca) ON.troca = r.troca; return; }
    ligaSala(modo === 'abre' ? await abreSala({...perfilS(), n: conf.n}) : await entraSala(convite(), perfilS())); }
  catch (e) { if (e.semSala) { guarda('sala', null); endereco(null); inicio(); } const x = $('#erro'); if (x) x.textContent = e.message; if (b?.isConnected) { b.disabled = false; b.textContent = b.dataset.t; } }
}
function ligaSala(cod) {
  guarda('sala', cod); endereco(cod); S = B = null; evVisto = 0; valorDe = null; fimEm = 0; vel = 1; telaAtual = ''; $('#bsair').hidden = false; if (!M3) { sem3d = false; carrega3d(); }
  let gente = 0;
  ON = conecta(cod, perfilS, {
    mudou(nova) {
      if (nova) { evVisto = ON.evVisto; valorDe = null; fimEm = 0; cena.innerHTML = ''; ON.c.jogo?.clubes.forEach(c => adianta(CLUBES[c].r + '.jpg')); }
      if (ON.c.gente.length > gente && gente) toca('envelope'); gente = ON.c.gente.length; liga = ligaDe(ON);
      const tinha = S; S = espelho(ON); if (S) { B = {falas: S.falas}; if (!tinha) { evVisto = Math.max(evVisto, ON.evVisto); if (location.hash === '#teste') window.CH = {get S() { return S; }, get campo() { return campo; }, get ON() { return ON; }}; } } else { fimEm = 0; if (tinha && dlg.open) dlg.close(); }
      if (S) eventos(); desenha(); conta();
      if (S && ON.troca) { this.aviso(`Você assumiu o time de ${ON.troca}.`, 4500); ON.troca = null; }
    },
    rede(ok) { document.body.classList.toggle('semrede', !ok); },
    aviso(m, ms = 1800) { const a = $('#rede'); a.textContent = m; a.classList.add('on'); clearTimeout(ON.tAv); ON.tAv = setTimeout(() => { a.classList.remove('on'); a.textContent = 'Reconectando...'; }, ms); },
    fim(m) { largaSala(false); const x = $('#erro'); if (x) x.textContent = m; }
  });
}
function largaSala(avisa) { if (avisa) ON.manda({tipo: 'sai'}); ON?.sair(); ON = null; guarda('sala', null); endereco(null); document.body.classList.remove('semrede'); liga = pega('liga', null); if (dlg.open) dlg.close(); inicio(); }
// Quanto falta para a tela andar sozinha, sem mexer no botão
function conta() { const c = $('#cont'); if (!c || !ON) return; const s = S?.prazo != null ? Math.max(0, Math.ceil((S.prazo - S.agora) / 1000)) : null, h = s == null ? '' : S.fase === 'missao' ? (S.t[0].missao ? `O leilão abre em até ${s} s.` : `Escolha em até ${s} s.`) : `${S.prontos.length} de ${S.t.filter(t => !t.bot && !t.auto).length} prontos · segue sozinho em ${s} s`; if (c.textContent !== h) c.textContent = h; }
const segueB = txt => !ON ? `<button class="b1" data-a="segue">${txt}</button>` : `<div class="sgb">${S.prontos.includes(0) ? '<button class="b1" disabled>Esperando os outros</button>' : `<button class="b1" data-a="segue">${txt}</button>`}<p class="nota" id="cont"></p></div>`;
const souDono = () => ON.c.dono === ON.p.eu, donoS = () => ON.c.gente.find(g => g.id === ON.c.dono)?.nome || 'quem abriu a sala';
const fimB = () => ON.c.geral ? '<button class="b1" data-a="outrabusca">Procurar outra partida</button>' : souDono() ? '<button class="b1" data-a="denovo">Voltar para a sala</button>' : `<span class="esp">Esperando ${esc(donoS())} abrir a próxima noite.</span>`;
function zoas() {
  if (!ON) return; const dita = B.falas.findLast(f => f.t === 0 && S.agora - f.em < 2500)?.tx;
  poe('zoas', ZOAS.map((z, i) => `<button class="${z === dita ? 'foi' : ''}" data-r="zoa" data-v="${i}">${z}</button>`).join(''));
  poe('ditos', B.falas.filter(f => S.agora - f.em < 4500).slice(-2).map(f => `<p style="--c:${cor(f.t)}"><b>${esc(quem(f.t))}</b> ${esc(f.tx)}</p>`).join(''));
}
const meuPerfil = eu => `<div class="tatb sles"><button type="button" class="lk2" data-a="escs">${escudo(eu.esc, 40)}<span><small>Seu escudo</small><b>${CLUBES[eu.esc].n}</b></span><i>Trocar</i></button></div>${botaoT(eu.tat, true)}`;
// Partida geral: a mesa enche com quem estiver procurando e abre sozinha
function tBusca(c, p, eu) {
  const n = c.gente.length;
  tela('busca', '<section class="sala"><div class="sl1"><h1 id="bs-t"></h1><p class="sub" id="bs-s"></p><div class="ln"><button class="b2" data-a="sair">Cancelar</button></div><div id="sl-eu"></div></div><div class="ficha sl2"><div id="sl-gente"></div></div></section>');
  poe('bs-t', c.jogo ? 'Entrando...' : n > 1 ? 'Partida encontrada' : 'Procurando partida');
  relogioBusca(); poe('sl-eu', meuPerfil(eu));
  poe('sl-gente', `<h2>Na mesa: ${n} de ${c.mesa}</h2><ul class="gts">${c.gente.map(g => `<li class="${g.id === p.eu ? 'eu' : ''}">${escudo(g.esc, 34)}<span><b>${esc(g.nome)}${g.id === p.eu ? ' (você)' : ''}</b><small>${g.tat}</small></span></li>`).join('')}${Array.from({length: Math.max(0, c.mesa - n)}, () => '<li class="vz"><i></i><span><b>Procurando...</b><small>vira bot se ninguém aparecer</small></span></li>').join('')}</ul>`);
  if ($('#passos').innerHTML) $('#passos').innerHTML = '';
}
function relogioBusca() {
  const c = ON?.c; if (!c?.geral || c.jogo || c.comeca == null) return; const s = Math.max(0, Math.ceil((c.comeca - ON.agora()) / 1000));
  poe('bs-s', s ? `O jogo começa em ${s} s.` : 'Abrindo o leilão...');
}
function tSala() {
  const {c, p} = ON, eu = c.gente.find(g => g.id === p.eu); if (!eu) return; if (c.geral) return tBusca(c, p, eu); const dono = souDono(), rola = !!c.jogo;
  tela('sala', `<section class="sala"><div class="sl1"><h1>Mesa ${c.cod}</h1><p class="sub" id="sl-sub"></p><div class="cv"><output id="sl-link">${esc(linkSala(c.cod).replace(/^https?:\/\//, ''))}</output><div class="ln"><button class="b1" data-a="convida">Mandar o link</button><button class="b2" data-a="copia">Copiar</button></div></div><div id="sl-eu"></div></div><div class="ficha sl2"><div id="sl-gente"></div><div id="sl-mesa"></div><div id="sl-vai"></div></div></section><section class="bloco" id="sl-liga"></section>`);
  poe('sl-sub', rola ? 'A partida já está rolando. Você entra na próxima noite.' : c.gente.length > 1 ? 'Mais alguém? O link continua valendo.' : 'Mande o link no grupo. Cada um abre no próprio celular ou computador.');
  poe('sl-gente', `<h2>Na mesa: ${c.gente.length} de ${c.mesa}</h2><ul class="gts">${c.gente.map(g => `<li class="${g.id === p.eu ? 'eu' : ''} ${g.on ? '' : 'off'}">${escudo(g.esc, 34)}<span><b>${esc(g.nome)}${g.id === p.eu ? ' (você)' : ''}</b><small>${g.id === c.dono ? 'dono da sala · ' : ''}${g.on ? g.tat : 'fora do ar'}</small></span>${dono && !rola && g.id !== p.eu ? `<button class="lk" data-a="tira" data-v="${g.id}" aria-label="Tirar ${esc(g.nome)} da sala">Tirar</button>` : ''}</li>`).join('')}${Array.from({length: c.mesa - c.gente.length}, () => '<li class="vz"><i></i><span><b>Lugar vago</b><small>vira bot se ninguém entrar</small></span></li>').join('')}</ul>`);
  poe('sl-mesa', dono && !rola ? `<div class="cpo"><span>Lugares na mesa</span><div class="seg">${[4, 6, 8].map(n => `<button type="button" data-a="mesa" data-v="${n}" aria-pressed="${n === c.mesa}" ${n < c.gente.length ? 'disabled' : ''}>${n}</button>`).join('')}</div></div>` : '');
  poe('sl-vai', rola ? '<p class="esp">Esperando esta noite terminar.</p>' : dono ? `<button class="b1" data-a="abremesa">${liga?.noite && liga.noite < NOITES ? `Abrir a noite ${liga.noite + 1}` : 'Abrir o leilão'}</button><p class="nota">${{4: 'Uns 10 minutos', 6: 'Uns 15 minutos', 8: 'Uns 20 minutos'}[c.mesa]} de leilão, e depois o campeonato.</p>` : `<p class="esp">Esperando ${esc(donoS())} abrir o leilão.</p>`);
  poe('sl-eu', meuPerfil(eu));
  poe('sl-liga', liga?.noite ? `<div class="cab"><h2>Liga da galera: ${liga.noite} de ${NOITES} noites</h2></div>${tabLiga()}` : '');
  if ($('#passos').innerHTML) $('#passos').innerHTML = '';
}
Object.assign(RAPIDO, {zoa: v => ON?.manda({tipo: 'zoa', v: +v})});
Object.assign(ACOES, {
  outrabusca: () => { largaSala(true); vaiSala('busca', document.querySelector('[data-vai=busca]')); },
  sembots: () => { endereco(null); inicio(); }, mesa: v => ON.manda({tipo: 'mesa', v: +v}), abremesa: () => ON.manda({tipo: 'comecar'}), denovo: () => ON.manda({tipo: 'denovo'}),
  tira: v => { const g = ON.c.gente.find(x => x.id === +v); if (g) pergunta(`Tirar ${esc(g.nome)}?`, 'Essa pessoa não consegue voltar para esta sala.', 'Tirar', () => ON?.manda({tipo: 'tira', id: g.id})); },
  escs: () => { const tem = new Set(ON.c.gente.filter(g => g.id !== ON.p.eu).map(g => g.esc)), eu = ON.c.gente.find(g => g.id === ON.p.eu); abre(`<h2>Seu escudo</h2><p>Cada um na mesa usa um diferente.</p><div class="escs gr">${Object.entries(CLUBES).map(([c, x]) => `<button type="button" aria-pressed="${c === eu.esc}" aria-checked="${c === eu.esc}" data-a="esc" data-v="${c}" title="${x.n}" ${tem.has(c) ? 'disabled' : ''}>${escudo(c, 40)}</button>`).join('')}</div>`); },
  copia: async () => { const b = document.querySelector('[data-a=copia]'), l = linkSala(ON.cod); try { await navigator.clipboard.writeText(l); } catch { const r = document.createRange(); r.selectNodeContents($('#sl-link')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); if (!document.execCommand('copy')) return; } if (b) { b.textContent = 'Copiado'; setTimeout(() => (b.textContent = 'Copiar'), 1600); } },
  convida: async () => { const l = linkSala(ON.cod), txt = 'Bora de Leilão do Brasileirão? Entra na minha mesa: '; if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({title: 'Leilão do Brasileirão', text: txt, url: l}); } catch {} } else open('https://wa.me/?text=' + encodeURIComponent(txt + l), '_blank', 'noopener'); }
});
iconeSom();
// recarregou a página no meio: volta sozinho para o mesmo lugar
if (convite() && pega('sala', null) === convite()) { inicio(); vaiSala('entra', document.querySelector('[data-vai=entra]')); } else inicio();
export {MISSOES, JOG};
