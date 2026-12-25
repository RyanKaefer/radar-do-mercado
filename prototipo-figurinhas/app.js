// Álbum de figurinhas do Radar. Pacotes, álbum e votos ficam no servidor (servidor/figurinhas.mjs): aqui só se mostra.
(() => {
const { T, serieA } = window.FIG, FT = window.FOTOS, A = window.ARTE, { api, PREVIA } = window.CONTA, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), dlg = $('#abre'), ver = $('#ver'), CALMO = matchMedia('(prefers-reduced-motion:reduce)').matches, dorme = ms => new Promise(r => setTimeout(r, CALMO ? Math.min(ms, 60) : ms));
const CL = serieA.map((c, i) => ({ id: 'c-' + c, clube: c, n: i + 1, r: 'c' }));
// Cada figurinha existe em quatro versões, da mais comum à mais rara
const VER = ['c', 'p', 'o', 'l'], NV = { c: 'Comum', p: 'Prata', o: 'Ouro', l: 'Lendária' };

/* ---------- catálogo: as figurinhas aprovadas, iguais para todo mundo ---------- */
let RD = {}, ATUAL = 0, M = [], TODAS = CL, F = {}, PAG = ['c'], RG, CH;
const EXT = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'], ext = n => EXT[n] || String(n), Ext = n => ext(n)[0].toUpperCase() + ext(n).slice(1);
const da = p => TODAS.filter(f => f.r === p), noPacote = k => 1 - (1 - CH[k]) ** RG.porPacote;
// nível de cada figurinha (normal, difícil, muito difícil) e a chance de ela vir num pacote; quem calcula é o servidor
const NIVEL = ['Normal', 'Difícil', 'Muito difícil'], pct = v => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: v < .1 ? 1 : 0 }) + '%';
const nivel = f => S?.niveis?.[f.id] || 0, saiu = p => p !== 'c' && !(RD[p].aberta ?? p === ATUAL), vemNoPacote = f => S?.chances?.[f.id] ? pct(S.chances[f.id]) : '', selo = f => nivel(f) ? `<em class="n${nivel(f)}">${NIVEL[nivel(f)]}</em>` : '';
async function catalogo(novo) {
  const d = await api('GET', '/catalogo', null, novo ? { cache: 'reload' } : {}); RG = d.regras; CH = Object.fromEntries(VER.map(k => [k, RG.chances[k] / 1000]));
  for (const k in PCT) delete PCT[k];   // o número da rodada vai impresso no pacote
  RD = Object.fromEntries(d.rodadas.map(q => [q.r, q])); ATUAL = d.rodadas.find(q => q.atual)?.r || 0;
  M = d.rodadas.flatMap(q => q.cartas).map(f => ({ ...f, quem: f.quem || T[f.c][0] })); for (const f of M) FT[f.id] = { ...f.foto, m: f.m };
  TODAS = [...M, ...CL]; F = Object.fromEntries(TODAS.map(f => [f.id, f])); PAG = [...d.rodadas.map(q => q.r).reverse(), 'c'];
}
// Foto e contorno só das figurinhas que vão aparecer
const MSK = {}, traz = async L => {
  const l = [...new Set(L)].filter(f => f && !f.clube); await Promise.all([...new Set(l.map(f => f.r))].map(r => MSK[r] ||= api('GET', `/mascaras/${r}?v=${RD[r].versao}`).catch(e => { delete MSK[r]; throw e; })));
  await Promise.all(l.map(async f => A.traz(f.id, (await MSK[f.r])[f.id] || '')));
};

// Uma rodada fica nos pacotes até a próxima entrar, e por sete dias no mínimo
const diaMes = s => new Date(s).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: '2-digit' }).replace('-feira', ''), prazo = p => { const q = RD[p], falta = new Date(q.fica) > Date.now(); return !q.atual ? 'até ' + diaMes(q.fica) : p < 38 ? `até a rodada ${p + 1} entrar${falta ? ', pelo menos até ' + diaMes(q.fica) : ''}` : 'até o fim da temporada'; };

/* ---------- álbum de quem está com a conta aberta ---------- */
let S = null, VOTOS = {}, DONO = false;
// S.f[id] = { v: quantas de cada versão, s: melhor versão já colada (ou nada), g: inclinação }
const poe = d => { S = d.album; VOTOS = d.votos; DONO = d.dono; return d; }, meu = async () => { if (!window.CONTA.token()) { S = null; return; } const d = poe(await api('GET', '/figurinhas')); if (d.ganhou) aviso(d.ganhou > 1 ? `Você ganhou o pacote de hoje e mais ${d.ganhou - 1}.` : 'Você ganhou o pacote de hoje.'); if (d.daRodada) await catalogo(true);   // o navegador pode ter guardado o catálogo de antes da rodada
  if (d.daRodada) aviso(`A rodada ${ATUAL} chegou! Você ganhou mais ${ext(d.daRodada)} pacotes${d.ganhou ? ', além do de hoje' : ''}.`);
  if (d.trocas?.length) { if (d.trocas.some(q => !F[q.veio] || !F[q.deu])) await catalogo(true); const [q] = d.trocas; aviso(d.trocas.length > 1 ? `${Ext(d.trocas.length)} trocas suas foram fechadas. As figurinhas estão esperando no álbum.` : `Trocaram com você: chegou ${nome(F[q.veio])} no lugar da sua repetida.`); } };
const manda = async (o, corpo) => poe(await api('POST', '/figurinhas/' + o, corpo || {}));
// Avisa o erro e, se a sessão caiu, volta para a tela de entrada
const erro = e => { aviso(e.message); if (e.confirmar) { const a = document.createElement('a'); a.href = '../#conta'; a.textContent = 'Confirmar agora'; $('#aviso').append(' ', a); clearTimeout(avT); avT = setTimeout(() => $('#aviso').classList.remove('on'), 9000); } if (e.status === 401) { S = null; desenha(); } };
const ehLance = f => !f.clube && RD[f.r]?.vencedora === f.id, tem = f => S?.f[f.id], nome = f => f.clube ? T[f.clube][0] : f.tt, qt = v => VER.reduce((s, k) => s + v.v[k], 0), mel = v => VER.findLast(k => v.v[k]), nVer = l => l.reduce((s, f) => s + (tem(f) ? VER.filter(k => tem(f).v[k]).length : 0), 0);
const espera = f => tem(f) && tem(f).s !== mel(tem(f)), pend = (l = TODAS) => l.filter(espera), col = l => l.filter(f => tem(f)?.s).length;
const reps = () => TODAS.flatMap(f => tem(f) ? VER.filter(k => tem(f).v[k] > 1).map(k => ({ f, k, n: tem(f).v[k] - 1 })) : []), nRep = () => reps().reduce((s, r) => s + r.n, 0);
const tit = p => p === 'c' ? 'Clubes' : 'Rodada ' + p;

/* ---------- pedaços de tela ---------- */
// Duas camadas por carta: fundo e jogador. O brilho corre no meio, atrás do jogador.
// De perto (w = 900) são três: a moldura fica parada na frente e o fundo e o jogador deslizam atrás dela.
const CACHE = {}, camada = (f, k, p) => { const l = ehLance(f), i = [f.id, k, p, l].join(); if (!CACHE[i]) { const c = CACHE[i] = document.createElement('canvas'); c.width = 420; c.height = 588; const x = c.getContext('2d'); x.scale(.7, .7); A.pinta(x, f, k, l, p); } return CACHE[i]; };
// Estrelas que piscam em pontos fixos de cada carta: poucas na prata, muitas na lendária
const estrelas = (f, k) => { let r = f.n * 7919 + VER.indexOf(k) * 104729 + (f.clube ? 53 : 0); const z = () => (r = r * 16807 % 2147483647) / 2147483647; z(); z(); return `<i class="est">${Array.from({ length: { p: 4, o: 8, l: 14 }[k] }, () => `<b style="left:${6 + z() * 88 | 0}%;top:${5 + z() * 86 | 0}%;--t:${(7 + z() * 9).toFixed(1)}%;animation-duration:${(1.6 + z() * 2.2).toFixed(2)}s;animation-delay:-${(z() * 4).toFixed(2)}s"></b>`).join('')}</i>`; };
const fig = (f, k, w = 420) => { const h = w * 1.4, c = (p, e) => `<canvas class="${p}" width="${w}" height="${h}" data-f="${f.id}" data-k="${k}" data-p="${p}" ${e}></canvas>`; return `<span class="fig v-${k}">${c('fundo', `role="img" aria-label="${nome(f)}${f.quem ? ', ' + f.quem : ''}, versão ${NV[k].toLowerCase()}"`)}${k === 'c' ? '' : `${k === 'p' ? '' : '<i class="gira"><b></b></i>'}<i class="foil"><b></b></i>`}${w === 900 ? c('jogador', 'aria-hidden="true"') + c('frente', 'aria-hidden="true"') : c('topo', 'aria-hidden="true"')}${k === 'c' ? '' : `<i class="luz"><b></b></i>${k === 'p' ? '' : '<i class="fio"><b></b></i>'}${estrelas(f, k)}`}</span>`; };
// Só anima o que está na tela
const OLHO = new IntersectionObserver(L => L.forEach(e => e.target.classList.toggle('pausa', !e.isIntersecting)), { rootMargin: '60px' });
const enche = r => { $$('.fig:not(.v-c)', r).forEach(f => OLHO.observe(f)); $$('canvas[data-f]', r).forEach(c => { const x = c.getContext('2d'), { f, k, p } = c.dataset; if (c.width === 420) { x.clearRect(0, 0, 420, 588); x.drawImage(camada(F[f], k, p), 0, 0); } else { x.setTransform(c.width / 600, 0, 0, c.width / 600, 0, 0); A.pinta(x, F[f], k, ehLance(F[f]), p); } }); };
let avT; const aviso = s => { const a = $('#aviso'); a.textContent = s; a.classList.add('on'); clearTimeout(avT); avT = setTimeout(() => a.classList.remove('on'), 3200); };
const falta = () => { const d = new Date(), sp = new Date(d.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })), s = 86400 - (sp.getHours() * 3600 + sp.getMinutes() * 60 + sp.getSeconds()); return [s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'); };
function menu(v) { $$('.nav a').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); const n = { pacotes: S?.pk || 0, album: S ? pend().length : 0, trocas: S ? nRep() : 0 }; $('.nav .dono').hidden = !DONO || !S; for (const k in n) { const i = $(`.nav [data-v=${k}] i`); i.hidden = !n[k]; i.textContent = n[k]; } }

/* ---------- pacote que rasga com o dedo ---------- */
const PCT = {}; const imgPac = topo => { const k = topo ? 't' : 'n'; if (!PCT[k]) { const c = PCT[k] = document.createElement('canvas'); c.width = 640; c.height = 960; A.pacote(c.getContext('2d'), Object.values(RD).filter(q => !saiu(q.r)).map(q => q.r), topo); } return PCT[k]; };
function pacote(cv, fim) {
  const x = cv.getContext('2d'), im = imgPac(), frente = imgPac(true), OX = 80, OY = 150, Y = 118, jag = u => Y + Math.sin(u * .09) * 5 + Math.sin(u * .23 + 1) * 4; let p = 0, vivo = true, pega = null, t0 = performance.now(), sai = 0, ult = 0, mx = .5;
  // Plástico metalizado: a luz corre pela embalagem, atrás da bola e do letreiro, e acompanha o dedo
  function metalico(t, topo) {
    const d = CALMO ? 200 : (t / 8 + mx * 500) % 1500 - 800; x.save(); x.beginPath(); x.rect(0, Math.max(topo, 54), 640, 852 - Math.max(0, topo - 54)); x.clip(); x.globalCompositeOperation = 'color-dodge'; const g = x.createLinearGradient(d, 0, d + 620, 420); ['#000000', '#5a1a00', '#ffb52e', '#fff3d0', '#ff7a9c', '#5a0a30', '#000000'].forEach((c, i) => g.addColorStop(i / 6, c)); x.globalAlpha = .36; x.fillStyle = g; x.fillRect(0, 0, 640, 960); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(frente, 0, 0); x.restore();
    if (CALMO) return; x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const c = t / 1700 + i * .37, f = c % 1, n = Math.floor(c), X = 50 + (i * 211 + n * 137) % 540, Q = 150 + (i * 307 + n * 251) % 700, s = Math.sin(f * Math.PI) * 24; if (Q < topo) continue; x.globalAlpha = Math.sin(f * Math.PI) * .9; x.beginPath(); x.moveTo(X, Q - s); x.quadraticCurveTo(X, Q, X + s, Q); x.quadraticCurveTo(X, Q, X, Q + s); x.quadraticCurveTo(X, Q, X - s, Q); x.quadraticCurveTo(X, Q, X, Q - s); x.fill(); } x.restore();
  }
  function des(t) {
    x.clearRect(0, 0, 800, 1160); x.save(); x.translate(OX, OY + sai * 160); x.globalAlpha = 1 - Math.max(0, sai - .5) * 2;
    x.save(); x.shadowColor = '#000c'; x.shadowBlur = 46; x.shadowOffsetY = 12; x.fillStyle = '#300008'; x.fillRect(12, Y + 20, 616, 960 - Y - 30); x.restore();
    if (p > 0) { x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(p * 320, Y, 0, p * 320, Y, 90 + p * 330); g.addColorStop(0, '#fff0d0'); g.addColorStop(.3, '#ffb03080'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(-80, -150, 800, 560); x.restore(); }
    x.save(); x.beginPath(); x.moveTo(0, 960); x.lineTo(0, jag(0)); for (let u = 0; u <= 640; u += 8) x.lineTo(u, jag(u)); x.lineTo(640, 960); x.clip(); x.drawImage(im, 0, 0); if (p) metalico(t, Y); x.restore();
    if (!p) { x.drawImage(im, 0, 0); metalico(t, 0); } const S0 = 10; for (let u = 0; p && u < 640; u += S0) { const d = Math.max(0, Math.min(1.25, (p * 700 - u) / 300)), lz = d * d; x.save(); x.translate(u - lz * 34 + sai * 260, -lz * 112 - sai * 260); x.rotate(-lz * .34); x.drawImage(im, u, 0, S0 + 1, jag(u), 0, 0, S0 + 1, jag(u)); if (d > 0) { x.fillStyle = `rgba(40,0,10,${Math.min(.5, lz * .5)})`; x.fillRect(0, 0, S0 + 1, jag(u)); } x.restore(); }
    if (!p) { const k = CALMO ? .3 : ((t - t0) / 1900) % 1; x.setLineDash([14, 12]); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(24, Y); x.lineTo(616, Y); x.stroke(); x.setLineDash([]); x.globalAlpha = Math.sin(k * Math.PI); x.fillStyle = '#fff'; x.shadowColor = '#000a'; x.shadowBlur = 14; x.beginPath(); x.arc(50 + k * 520, Y, 24, 0, 7); x.fill(); x.shadowBlur = 0; x.fillStyle = '#d4143a'; x.beginPath(); x.moveTo(43 + k * 520, Y - 12); x.lineTo(62 + k * 520, Y); x.lineTo(43 + k * 520, Y + 12); x.fill(); }
    x.restore();
  }
  const laco = t => { if (!vivo || !cv.isConnected) return; if (pega === null && p > 0 && !sai) p = p > .55 ? Math.min(1, p + .06) : Math.max(0, p - .05); des(t); if (p >= 1 && !sai) return acaba(); requestAnimationFrame(laco); };
  async function acaba() { vivo = false; SOM.abriu(); navigator.vibrate?.([20, 30, 50]); const t = performance.now(); if (!CALMO) await new Promise(r => { const f = q => { sai = Math.min(1, (q - t) / 420); des(q); sai < 1 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); fim(); }
  const pos = e => { const b = cv.getBoundingClientRect(); return ((e.clientX - b.left) / b.width * 800 - OX) / 640; };
  cv.addEventListener('pointerdown', e => { if (!vivo) return; pega = pos(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { mx = pos(e); if (pega === null || !vivo) return; const n = Math.max(p, Math.min(1, (pos(e) - Math.min(pega, .25)) / .8)); if (n - ult > .035) { ult = n; SOM.rasga(n); navigator.vibrate?.(6); } p = n; });
  const solta = () => { pega = null; ult = p; }; cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
  requestAnimationFrame(laco); return { abre() { if (vivo && p < .56) { p = .56; SOM.rasga(.7); } } };
}

/* ---------- revelar as figurinhas do pacote ---------- */
async function revela() {
  let L; try { const d = await manda('abrir'); if (d.cartas.some(q => !F[q.id])) await catalogo(true); L = d.cartas.map(q => ({ ...q, f: F[q.id] })); await traz(L.map(q => q.f)); } catch (e) { if (!L) { erro(e); return S && vPacotes(); } }
  menu('pacotes'); let i = 0, ocup = false, virada = false, tudo = false;
  dlg.innerHTML = `<div class="rv"><p class="rvn" aria-live="polite"></p><div class="palco"><div class="raios"></div><div class="conta" aria-hidden="true"></div><button class="carta" type="button"><span class="cg"><span class="cf"></span><canvas class="cv" width="420" height="588"></canvas></span></button></div><div class="legenda" aria-live="polite"></div><div class="bdj">${L.map(() => '<span></span>').join('')}</div><button class="pular" type="button">Mostrar todas</button></div>`;
  if (!dlg.open) dlg.showModal(); const C = $('.carta', dlg), rv = $('.rv', dlg), leg = $('.legenda', dlg);
  function mostra() { const q = L[i]; virada = false; rv.className = 'rv r-' + q.k; C.className = 'carta entra'; C.style.cssText = ''; $('.cf', C).innerHTML = fig(q.f, q.k); enche(C); const x = $('.cv', C).getContext('2d'); x.setTransform(.7, 0, 0, .7, 0, 0); A.verso(x, q.k); $('.rvn', dlg).textContent = `Figurinha ${i + 1} de ${L.length}`; leg.innerHTML = { c: '', p: '<b>Tem brilho nesta</b>', o: '<b>Esta é de ouro</b>', l: '<b>Isto é raro</b>' }[q.k] + '<span>Toque para virar</span>'; C.setAttribute('aria-label', 'Virar figurinha ' + (i + 1)); C.focus({ preventScroll: true }); }
  async function vira() {
    const q = L[i], forte = q.k === 'o' || q.k === 'l'; virada = true; ocup = true;
    // A contagem corre até o minuto do lance antes de a figurinha aparecer
    if (!q.f.clube && forte && FT[q.f.id].m && !tudo && !CALMO) { const c = $('.conta', dlg), alvo = FT[q.f.id].m.slice(0, -1), [a, b] = alvo.split('+').map(Number), v = a + (b || 0), n = 30; C.classList.add('treme'); c.classList.add('on'); for (let k = 1; k <= n; k++) { const e = 1 - (1 - k / n) ** 2, m = Math.round(v * e); c.textContent = (k === n ? alvo : m > a ? `${a}+${m - a}` : m) + "'"; if (k % 2) SOM.tique(k / n); await dorme(24 + 95 * (k / n) ** 4); } await dorme(220); c.classList.remove('on'); C.classList.remove('treme'); }
    if (q.k === 'l') { rv.classList.add('clarao'); navigator.vibrate?.([60, 40, 60, 40, 160]); }
    forte ? SOM.especial() : (SOM.vira(), setTimeout(() => q.k === 'p' || q.nova ? SOM.nova() : SOM.repetida(), 170)); C.classList.remove('entra'); C.classList.add('virou'); rv.classList.add('aberta'); if (forte) confete(rv, q.k);
    leg.innerHTML = `<b class="t-${q.k}">${NV[q.k]}</b>${selo(q.f)}<span>${q.nova ? 'Nova no álbum' : q.versao ? 'Versão nova de uma que você já tem' : `Repetida · você tem ${q.n} desta versão`}</span>`; await dorme(tudo ? 40 : 430); ocup = false;
  }
  C.addEventListener('pointermove', e => { if (!virada) return; const b = C.getBoundingClientRect(), a = (e.clientX - b.left) / b.width, d = (e.clientY - b.top) / b.height; C.style.cssText = `--rx:${(.5 - d) * 16}deg;--ry:${(a - .5) * 20}deg;--mx:${a * 100}%;--my:${d * 100}%`; });
  async function guarda() { ocup = true; const q = L[i], b = $$('.bdj>span', dlg)[i]; b.innerHTML = fig(q.f, q.k) + (q.nova || q.versao ? '<em>Nova</em>' : `<em class="rp">×${q.n}</em>`); enche(b); if (!tudo) { C.classList.add('sai'); await dorme(190); } i++; ocup = false; i < L.length ? mostra() : fecho(); }
  function fecho() { const nv = new Set(L.filter(q => q.nova || q.subiu).map(q => q.f)).size, m = S.pk; rv.className = 'rv fim r-' + L.at(-1).k; $('.palco', dlg).remove(); leg.remove(); $('.pular', dlg).remove(); $('.rvn', dlg).textContent = nv ? `${nv} ${nv > 1 ? 'novas' : 'nova'} para colar` : `Todas repetidas. Junte ${ext(RG.troca)} e troque por outro pacote.`; rv.insertAdjacentHTML('beforeend', `<div class="acoes">${nv ? '<button class="bt" data-a="colar">Colar no álbum</button>' : '<button class="bt" data-a="trocas">Ver minhas repetidas</button>'}${m ? `<button class="bt sec" data-a="outro">Abrir outro (${m})</button>` : '<button class="bt sec" data-a="fechar">Fechar</button>'}</div>`); $('.acoes .bt', dlg).focus({ preventScroll: true }); }
  C.addEventListener('click', () => { if (ocup) return; virada ? guarda() : vira(); });
  $('.pular', dlg).addEventListener('click', async () => { if (ocup) return; tudo = true; while (i < L.length) { if (!virada) { virada = true; } await guarda(); } SOM.nova(); });
  dlg.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; dlg.close(); if (a === 'colar') { const p = PAG.find(p => pend(da(p)).length); vai('album-' + p); } else if (a === 'trocas') vai('trocas-repetidas'); };   // fechar já volta para a tela dos pacotes
  mostra();
}
dlg.addEventListener('close', () => { dlg.innerHTML = ''; if (rota()[0] === 'pacotes') vPacotes(); });
function confete(r, k) { if (CALMO) return; const d = document.createElement('div'); d.className = 'confete'; const c = k === 'l' ? ['#ff7ac8', '#ffe27a', '#5fe0ff', '#a18bff'] : ['#ffd23c', '#fff3b0', '#d9a21b', '#fff']; d.innerHTML = Array.from({ length: k === 'l' ? 130 : 70 }, (_, i) => { const a = Math.random() * 6.28, v = 180 + Math.random() * 420; return `<i style="--x:${Math.cos(a) * v | 0}px;--y:${Math.sin(a) * v * .8 | 0}px;--g:${Math.random() * 900 | 0}deg;background:${c[i % 4]};animation-delay:${Math.random() * .08}s"></i>`; }).join(''); r.append(d); setTimeout(() => d.remove(), 1900); }

/* ---------- telas ---------- */
let rel;
// Exemplo das quatro versões: o lance de maior peso da rodada da vez ou, sem rodada ainda, um clube
const vitrine = () => F[RD[ATUAL]?.final[0]] || CL[7], quatro = () => `<div class="vers">${VER.map(k => `<figure>${fig(vitrine(), k)}<figcaption class="t-${k}">${NV[k]}</figcaption></figure>`).join('')}</div>`;
const LEAD = '<h1>O Brasileirão em figurinhas</h1><p class="lead">O lance mais falado de cada jogo vira figurinha, com a imagem da hora em que aconteceu. Cada uma existe em quatro versões, e a lendária é a mais difícil.</p>';
function vEntrar() {
  app.innerHTML = `<section class="pac"><div class="mesa"><canvas id="pac" width="800" height="1160" role="img" aria-label="Pacote de figurinhas fechado"></canvas></div><div class="lado">${LEAD}${quatro()}<p>Com a sua conta do Radar você começa com ${ext(RG.inicio)} pacotes, ganha mais um por dia e o álbum acompanha você em qualquer aparelho.</p>${PREVIA ? '<div class="acoes"><button class="bt" data-como="dono">Entrar como Ryan (dono)</button><button class="bt sec" data-como="torcedor">Entrar como torcedor</button></div>' : '<div class="acoes"><a class="bt" href="../#conta">Entrar ou criar conta</a></div>'}</div></section>`;
  menu('pacotes'); enche($('.vers')); $('#pac').getContext('2d').drawImage(imgPac(), 80, 150);
  $$('[data-como]').forEach(b => b.onclick = async () => { try { await window.CONTA.entraPrevia(b.dataset.como); await meu(); desenha(); } catch (e) { erro(e); } });
}
function vPacotes() {
  clearInterval(rel); const n = S.pk, R = da(ATUAL), rd = RD[ATUAL], no = (S.marcados - 1) % 7 + 1, pc = v => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  const mis = [['dia', 'Pacote do dia', 'É só entrar no Radar', 'feita'], ['chute', 'Chute o Craque', 'Acerte o craque do dia', S.missoes.chute, '../#jogo'], ['diretor', 'Diretor de Futebol', 'Vença uma janela no cargo', S.missoes.diretor, '../#diretor'], ...(rd && (rd.votando || VOTOS[ATUAL]) ? [['voto', 'Lance da rodada', 'Vote no momento da semana', VOTOS[ATUAL] ? 'feita' : '', '#lance']] : [])];
  app.innerHTML = `<section class="pac"><div class="mesa"><canvas id="pac" width="800" height="1160" ${n ? '' : 'class="vazio"'} role="img" aria-label="${n ? 'Pacote de figurinhas fechado' : 'Sem pacotes agora'}"></canvas>${n ? `<button class="bt" id="abrir">Abrir pacote</button><p class="dica">ou puxe a ponta para rasgar${n > 1 ? ` · você tem ${n}` : ''}</p>` : `<p class="sem">Próximo pacote em <b id="rel">${falta()}</b></p>`}</div>
  <div class="lado">${LEAD}${quatro()}
  ${rd ? Object.values(RD).filter(q => !saiu(q.r)).reverse().map(q => { const l = da(q.r); return `<a class="prog" href="#album-${q.r}"><span><b>Rodada ${q.r}</b>${col(l)} de ${l.length} coladas · ${nVer(l)} de ${l.length * 4} versões${q.fica ? `<small>Nos pacotes ${prazo(q.r)}</small>` : ''}</span><span class="bar"><i style="width:${col(l) / l.length * 100}%"></i></span></a>`; }).join('') : `<a class="prog" href="#album-c"><span><b>Clubes da Série A</b>${col(CL)} de 20 coladas · os lances chegam depois da primeira rodada</span><span class="bar"><i style="width:${col(CL) * 5}%"></i></span></a>`}
  <h2>Ganhe pacotes hoje</h2><ul class="mis">${mis.map(([k, t, d, e, u]) => `<li class="${e === 'feita' ? 'ok' : ''}"><span><b>${t}</b>${d}</span>${e === 'feita' ? `<em>${k === 'dia' ? 'Recebido' : 'Feito'}</em>` : e === 'pronta' ? `<button type="button" data-m="${k}">Receber pacote</button>` : `<a href="${u}">${k === 'voto' ? 'Votar' : 'Jogar'}</a>`}</li>`).join('')}</ul>
  <h2>Sete dias, três pacotes extras</h2><ol class="sete" aria-label="Dia ${no} de 7">${[1, 2, 3, 4, 5, 6, 7].map(d => `<li class="${d <= no ? 'on' : ''} ${d === 7 ? 'g' : ''}">${d}</li>`).join('')}</ol><p class="peq">Faltou um dia? A contagem espera por você.</p>
  <details class="ch"><summary>Chances de cada figurinha</summary><table><tr><th>Versão</th><th>Em cada figurinha</th><th>Pelo menos uma no pacote</th></tr>${VER.map(k => `<tr><td class="t-${k}">${NV[k]}</td><td>${pc(CH[k])}</td><td>${pc(noPacote(k))}</td></tr>`).join('')}</table><p>O pacote é sempre o mesmo, e qualquer um pode trazer uma lendária. Depois de ${RG.garante - 1} pacotes seguidos sem nenhuma, o próximo traz. Quando sai uma lendária da rodada, há ${RG.favor}% de chance extra de ser o lance vencedor da votação.</p>${RG.niveis ? `<table><tr><th>Nível</th><th>Em cada figurinha</th><th>Quantas por página</th></tr>${RG.niveis.map((z, n) => `<tr><td class="n${n}">${NIVEL[n]}</td><td>${pct(z.chance / 1000)}</td><td>${z.parte * 10} em cada 10</td></tr>`).join('')}</table><p>O sorteio escolhe primeiro o nível e depois a figurinha. A sorte é a mesma para todo mundo: ele não olha o que você já tem. Nas rodadas, os lances mais falados são os mais difíceis. Nos clubes, cada torcedor tem os seus, sorteados. A chance de cada uma vir num pacote aparece no lugar dela no álbum.</p><p>Os lances de uma rodada saem até a próxima entrar no álbum, e por sete dias no mínimo: quando tem jogo no meio da semana, duas rodadas saem ao mesmo tempo. Depois disso, só trocando com outro torcedor. Quando entra rodada nova, você ganha ${ext(RG.rodada)} pacotes.</p>` : ''}</details></div></section>`;
  menu('pacotes'); enche($('.vers')); const cv = $('#pac');
  if (n) { const P = pacote(cv, () => revela()); $('#abrir').onclick = () => P.abre(); } else { const x = cv.getContext('2d'); x.drawImage(imgPac(), 80, 150); rel = setInterval(() => { const r = $('#rel'); r ? r.textContent = falta() : clearInterval(rel); }, 1000); }
  $$('[data-m]').forEach(b => b.onclick = async () => { b.disabled = true; try { await manda('missao', { qual: b.dataset.m }); SOM.nova(); aviso('Você ganhou um pacote.'); vPacotes(); } catch (e) { b.disabled = false; erro(e); } });
}
function vAlbum(p) {
  const L = da(p), ft = pend(L), c = col(L), i = PAG.indexOf(p), dt = L[0].dia && [...new Set([L[0].dia, L.reduce((m, f) => f.dia > m ? f.dia : m, '')])].map(d => d.split('-').reverse().slice(0, 2).join('/')).join(' a ');
  app.innerHTML = `<nav class="pgs" aria-label="Páginas do álbum">${PAG.map(q => { const l = da(q), n = pend(l).length; return `<a href="#album-${q}" ${q === p ? 'aria-current="page"' : ''}>${tit(q)}<small>${col(l)}/${l.length}</small>${n ? `<i>${n}</i>` : ''}</a>`; }).join('')}</nav>
  <section class="folha ${c === L.length ? 'cheia' : ''}"><header><b class="num" aria-hidden="true">${p === 'c' ? '20' : p}</b><div><h1>${p === 'c' ? 'Clubes da Série A 2027' : 'Rodada ' + p}</h1><p>${p === 'c' ? 'Os 20 escudos da próxima temporada' : `Jogos de ${dt}${!saiu(p) ? RD[p].fica ? ' · nos pacotes ' + prazo(p) : '' : ' · não sai mais nos pacotes, só no mercado de trocas'}`}</p></div>${c === L.length ? '<p class="selo">Página completa</p>' : ''}<div class="cont"><b>${c}</b>/${L.length}<small>${nVer(L)} de ${L.length * 4} versões</small></div></header>
  ${ft.length ? `<div class="colar"><span>${ft.length > 1 ? `${ft.length} figurinhas esperando` : 'Uma figurinha esperando'}. Toque no lugar dela para colar.</span><button type="button" class="bt" id="todas">Colar todas</button></div>` : ''}
  <div class="grade">${L.map(f => { const v = tem(f), e = espera(f), pts = v ? `<i class="pts" aria-hidden="true">${VER.map(k => `<u class="${v.v[k] ? 'tem-' + k : ''}"></u>`).join('')}</i>` : ''; return `<div class="lug">${v?.s ? `<button class="vaga col ${e ? 'pede sobe' : ''}" data-id="${f.id}" style="--g:${v.g}deg" aria-label="${e ? 'Melhorar' : 'Ver'} ${nome(f)}">${fig(f, v.s)}${e ? `<strong class="t-${mel(v)}">Colar ${NV[mel(v)].toLowerCase()}</strong>` : ''}</button>` : `<button class="vaga ${v ? 'pede' : ''}" data-id="${f.id}" ${v ? `aria-label="Colar ${nome(f)}"` : saiu(p) ? `data-busca="${f.id}" aria-label="Procurar ${nome(f)} no mercado"` : 'disabled'}><span><b>${String(f.n).padStart(2, '0')}</b><small>${f.clube ? T[f.clube][0] : T[f.h][2] + ' x ' + T[f.a][2]}</small>${v ? '<u>Colar</u>' : vemNoPacote(f) ? `<i class="vem">${vemNoPacote(f)} por pacote</i>` : saiu(p) ? '<i class="vem">Procurar troca</i>' : ''}</span>${v || saiu(p) ? '' : selo(f)}</button>`}${pts}</div>`; }).join('')}</div></section>
  <div class="vira">${i ? `<a href="#album-${PAG[i - 1]}">← ${tit(PAG[i - 1])}</a>` : '<span></span>'}${i < PAG.length - 1 ? `<a href="#album-${PAG[i + 1]}">${tit(PAG[i + 1])} →</a>` : ''}</div>`;
  enche(app); menu('album'); $('.pgs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const cola = async b => { const f = F[b.dataset.id], v = tem(f); b.className = 'vaga col cai'; b.style.setProperty('--g', v.g + 'deg'); b.innerHTML = fig(f, v.s); enche(b); b.setAttribute('aria-label', 'Ver ' + nome(f)); await dorme(170); SOM.cola(); navigator.vibrate?.(18); };
  const guarda = ids => manda('colar', { ids }).then(d => d.paginas);
  const depois = cheias => { menu('album'); if (cheias.length) { setTimeout(() => { SOM.completa(); vAlbum(p); confete($('.folha'), 'l'); aviso('Página completa! Você ganhou ' + ext(RG.pagina) + ' pacotes.'); }, 420); } else { $('.cont b').textContent = col(L); const r = pend(L).length; if (!r) $('.colar')?.remove(); else $('.colar span').textContent = `${r > 1 ? r + ' figurinhas esperando' : 'Uma figurinha esperando'}. Toque no lugar dela para colar.`; $$('.pgs a').forEach((a, k) => { const l = da(PAG[k]), n = pend(l).length; $('small', a).textContent = `${col(l)}/${l.length}`; const j = $('i', a); if (j) n ? j.textContent = n : j.remove(); }); const o = PAG.find(q => pend(da(q)).length); if (!r && o) aviso(`Ainda tem figurinha para colar em ${tit(o)}.`); } };
  $('.grade').onclick = async e => { const b = e.target.closest('.vaga'); if (!b || b.disabled) return; if (b.dataset.busca) return vai('trocas-busca-' + b.dataset.busca); if (b.classList.contains('pede')) { if (b.vai) return; b.vai = 1; try { const c = await guarda([b.dataset.id]); await cola(b); depois(c); } catch (e) { b.vai = 0; erro(e); } } else if (b.classList.contains('col')) abreFig(F[b.dataset.id]); };
  if (ft.length) $('#todas').onclick = async e => { const bt = e.currentTarget; bt.disabled = true; let c; try { c = await guarda(ft.map(f => f.id)); } catch (x) { bt.disabled = false; return erro(x); } for (const b of $$('.vaga.pede')) { if (!b.isConnected) return; await cola(b); await dorme(120); } depois(c); };
}
function vLance() {
  const rd = RD[ATUAL], v = VOTOS[ATUAL], g = rd?.vencedora, tot = rd ? Object.values(rd.votos).reduce((a, b) => a + b, 0) : 0;
  if (!rd) { app.innerHTML = '<section class="lan"><h1>Lance da rodada</h1><p class="lead">A votação abre quando a primeira rodada entrar no álbum.</p></section>'; return menu('lance'); }
  const quando = new Date(rd.encerra).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', hour: '2-digit', minute: '2-digit' });
  app.innerHTML = `<section class="lan"><h1>${!rd.votando ? g ? 'O lance da rodada ' + ATUAL : 'Votação encerrada' : v ? 'Seu voto está dado' : 'Qual foi o lance da rodada?'}</h1><p class="lead">${!rd.votando ? g ? 'O mais votado ganhou a faixa e agora é o que mais aparece quando sai uma lendária da rodada.' : 'Ninguém votou nesta rodada.' : `Quatro momentos da rodada ${ATUAL} estão na disputa. O mais votado ganha a faixa de lance da rodada e passa a sair mais vezes como lendária. A votação vai até ${quando}.`}</p><div class="quatro">${rd.final.map(id => F[id]).map(f => `<article class="${g ? g === f.id ? 'venceu' : 'fora' : ''}">${fig(f, g === f.id ? 'l' : 'c')}<p>${f.tx}</p>${v || !rd.votando ? `<b>${Math.round((rd.votos[f.id] || 0) / Math.max(1, tot) * 100)}% dos votos</b>${g === f.id ? '<b>Lance da rodada</b>' : ''}${v === f.id ? '<p class="peq">Seu voto</p>' : ''}` : `<button class="bt" data-id="${f.id}">Votar neste</button>`}</article>`).join('')}</div></section>`;
  enche(app); menu('lance'); $$('.quatro .bt').forEach(b => b.onclick = async () => { $$('.quatro .bt').forEach(x => x.disabled = true); try { await manda('votar', { carta: b.dataset.id }); await catalogo(true); SOM.especial(); aviso('Voto registrado. Você ganhou um pacote.'); vLance(); } catch (e) { $$('.quatro .bt').forEach(x => x.disabled = false); erro(e); } });
}
// Mercado: quem tem repetida anuncia e diz o que aceita; quem tem uma repetida que serve fecha na hora.
let FEIRA = { meus: [], outros: [], total: 0 };
const deOnde = f => f.clube ? 'Clubes da Série A' : `${T[f.h][2]} x ${T[f.a][2]}, rodada ${f.r}`, busca = () => (location.hash.match(/^#trocas-busca-(.+)$/) || [])[1] || '';
const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' ou ' + l.at(-1) : l[0], curto = f => f.clube ? T[f.clube][0] : `${f.tt} (rodada ${f.r})`;
const lerFeira = async () => { const b = busca(); FEIRA = await api('GET', '/mercado' + (b ? '?carta=' + encodeURIComponent(b) : '')); if ([...FEIRA.meus, ...FEIRA.outros].some(n => !F[n.carta])) await catalogo(true); };
const abas = (v, l) => `<nav class="pgs" aria-label="Trocas">${[['', 'Mercado', ''], ['repetidas', 'Minhas repetidas', nRep()], ['anuncios', 'Meus anúncios', `${FEIRA.meus.length}/${RG.anuncios}`]].map(([h, n, q]) => `<a href="#trocas${h && '-' + h}" ${h === v ? 'aria-current="page"' : ''}>${n}${q === '' ? '' : `<small>${q}</small>`}</a>`).join('')}</nav>`;
function vMercado() {
  const b = F[busca()], L = FEIRA.outros;
  app.innerHTML = `<section class="tro"><h1>Mercado de trocas</h1><p class="lead">Perdeu um lance de uma rodada que já passou? Aqui ele ainda pode aparecer. A troca é uma por uma, na mesma versão, e fecha na hora.</p>${abas('')}
  ${b ? `<div class="cinco"><p>Procurando <b>${nome(b)}</b>, ${deOnde(b)}.</p><a class="bt sec" href="#trocas">Ver todos os anúncios</a></div>` : ''}
  ${L.length ? `<ul class="feira">${L.map(n => { const f = F[n.carta]; return `<li><button type="button" class="vaga col" data-ver="${n.id}" aria-label="Ver ${nome(f)}">${fig(f, n.versao, 300)}</button><div><p class="tp"><span class="t-${n.versao}">${NV[n.versao]}</span>${n.falta ? ' · <b class="falta-nv">Falta no seu álbum</b>' : n.versaoNova ? ' · Versão que você não tem' : ''}</p><h2>${nome(f)}</h2><p>${deOnde(f)}</p><p class="quer"><b>${n.nome}</b> aceita ${n.qualquer ? `qualquer ${NV[n.versao].toLowerCase()} que ainda não tenha` : lista(n.quer.map(i => curto(F[i])))}.</p>${n.dar.length ? `<button type="button" class="bt" data-troca="${n.id}">Trocar</button>` : '<p class="peq">Você ainda não tem uma repetida que sirva.</p>'}</div></li>`; }).join('')}</ul>` : `<p class="nada">${b ? 'Ninguém está anunciando essa figurinha agora. Volte depois, ou anuncie uma repetida sua pedindo ela em troca.' : 'Nenhum anúncio aberto agora. Anuncie uma repetida sua para começar.'}</p>`}</section>`;
  enche(app); menu('trocas'); app.querySelector('.tro').onclick = e => { const q = e.target.closest('[data-ver],[data-troca]'); if (!q) return; const n = L.find(z => z.id === (q.dataset.ver || q.dataset.troca)); n.dar.length ? dTroca(n) : aviso('Você ainda não tem uma repetida que sirva para essa troca.'); };
}
// Escolhe a repetida que entrega e confirma, com as duas lado a lado
function dTroca(n, dar = n.dar.length === 1 ? n.dar[0] : '') {
  const f = F[n.carta], g = F[dar];
  ver.innerHTML = `<div class="dt"><h2>${g ? 'Fechar esta troca?' : 'O que você dá em troca?'}</h2>${g ? `<div class="par"><figure>${fig(g, n.versao, 300)}<figcaption>Você dá<small>${nome(g)}</small></figcaption></figure><span aria-hidden="true">⇄</span><figure>${fig(f, n.versao, 300)}<figcaption>Você recebe<small>${nome(f)}</small></figcaption></figure></div><p>Sai uma repetida sua. A que está no seu álbum fica. Depois de fechada, a troca não volta.</p>` : `<p>Estas são as suas repetidas que ${n.nome} aceita por ${nome(f)}.</p><div class="grade">${n.dar.map(i => `<button type="button" class="vaga col" data-dar="${i}" aria-label="Dar ${nome(F[i])}">${fig(F[i], n.versao, 300)}</button>`).join('')}</div>`}
  <div class="acoes">${g ? '<button type="button" class="bt" data-a="fecha-troca">Fechar troca</button>' : ''}${g && n.dar.length > 1 ? '<button type="button" class="bt sec" data-a="outra">Escolher outra</button>' : ''}<button type="button" class="bt sec" data-a="fecha">Cancelar</button></div></div>`;
  if (!ver.open) ver.showModal(); enche(ver); ver.onkeydown = null;
  ver.onclick = async e => { const q = e.target.closest('[data-dar]')?.dataset.dar, a = e.target.closest('[data-a]')?.dataset.a; if (q) return dTroca(n, q); if (a === 'outra') return dTroca(n, ''); if (a === 'fecha' || e.target === ver) return ver.close(); if (a !== 'fecha-troca') return;
    e.target.closest('button').disabled = true; try { await manda('aceitar', { id: n.id, carta: dar }); ver.close(); SOM.especial(); confete(document.body, n.versao === 'l' ? 'l' : 'o'); aviso(`Troca fechada! ${nome(f)} está esperando no álbum.`); } catch (x) { ver.close(); erro(x); } if (S) desenha(); };
}
function vRepetidas() {
  const R = reps(), n = nRep();
  app.innerHTML = `<section class="tro"><h1>Minhas repetidas</h1>${abas('repetidas')}<div class="cinco"><div><b>${n}</b> ${n === 1 ? 'repetida' : 'repetidas'}</div><p>Toque em uma para anunciar no mercado. Ou troque ${ext(RG.troca)} por um pacote: vão primeiro as comuns, e as que não saem mais ficam por último. Você nunca perde a única que tem de uma versão.</p><button class="bt sec" id="t5" ${n < RG.troca ? 'disabled' : ''}>Trocar ${RG.troca} por um pacote</button></div>
  ${R.length ? `<div class="grade men">${R.map(({ f, k, n }) => `<button class="vaga col" data-id="${f.id}" data-v="${k}" aria-label="Anunciar ${nome(f)}">${fig(f, k)}<em>+${n}</em></button>`).join('')}</div>` : '<p class="nada">As figurinhas que saírem de novo aparecem aqui.</p>'}</section>`;
  enche(app); menu('trocas'); $('#t5').onclick = async e => { e.currentTarget.disabled = true; try { await manda('trocar'); SOM.nova(); aviso(Ext(RG.troca) + ' repetidas viraram um pacote.'); vRepetidas(); } catch (x) { erro(x); if (S) vRepetidas(); } };
  $('.men')?.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) dAnuncia(F[b.dataset.id], b.dataset.v); });
}
// Anunciar: qualquer uma que falte, ou até cinco escolhidas
function dAnuncia(f, k) {
  const faltam = TODAS.filter(z => z !== f && !tem(z)?.v[k]), quer = new Set(); let modo = 'todas';
  ver.innerHTML = `<div class="dt an"><div class="an-fig">${fig(f, k, 300)}</div><div><h2>Anunciar ${nome(f)}</h2><p>${NV[k]} · ${deOnde(f)}. A repetida sai do seu álbum e fica guardada no anúncio. Se você desistir, ela volta.</p>
  <fieldset><legend>O que você aceita</legend><label><input type="radio" name="modo" value="todas" checked> Qualquer ${NV[k].toLowerCase()} que falte no meu álbum</label><label><input type="radio" name="modo" value="escolhidas" ${faltam.length ? '' : 'disabled'}> Só as que eu escolher (até ${ext(RG.querAte)})</label></fieldset>
  <div class="esc" hidden>${PAG.map(p => [p, faltam.filter(z => z.r === p)]).filter(q => q[1].length).map(([p, l]) => `<h3>${tit(p)}</h3><div class="nomes">${l.map(z => `<button type="button" data-q="${z.id}" aria-pressed="false">${nome(z)}${z.clube ? '' : `<small>${T[z.h][2]} x ${T[z.a][2]}</small>`}</button>`).join('')}</div>`).join('')}</div>
  <div class="acoes"><button type="button" class="bt" data-a="anuncia" ${faltam.length ? '' : 'disabled'}>Anunciar</button><button type="button" class="bt sec" data-a="perto">Ver de perto</button><button type="button" class="bt sec" data-a="fecha">Cancelar</button></div></div></div>`;
  if (!ver.open) ver.showModal(); enche(ver); ver.onkeydown = null; const bt = $('[data-a=anuncia]', ver), poeBt = () => { bt.disabled = !faltam.length || (modo !== 'todas' && !quer.size); };
  $$('[name=modo]', ver).forEach(r => r.onchange = () => { modo = r.value; $('.esc', ver).hidden = modo === 'todas'; poeBt(); });
  ver.onclick = async e => { const q = e.target.closest('[data-q]'), a = e.target.closest('[data-a]')?.dataset.a; if (q) { const id = q.dataset.q; if (quer.has(id)) quer.delete(id); else if (quer.size < RG.querAte) quer.add(id); else aviso(`Dá para escolher até ${ext(RG.querAte)}.`); q.setAttribute('aria-pressed', quer.has(id)); return poeBt(); }
    if (a === 'fecha' || e.target === ver) return ver.close(); if (a === 'perto') return abreFig(f, k); if (a !== 'anuncia') return;
    bt.disabled = true; try { await manda('anunciar', { carta: f.id, versao: k, quer: modo === 'todas' ? [] : [...quer] }); ver.close(); SOM.nova(); aviso('Anúncio no mercado. Você recebe a figurinha assim que alguém trocar.'); vai('trocas-anuncios'); } catch (x) { ver.close(); erro(x); } };
}
function vAnuncios() {
  const L = FEIRA.meus;
  app.innerHTML = `<section class="tro"><h1>Meus anúncios</h1>${abas('anuncios')}${L.length ? `<ul class="feira">${L.map(n => `<li><span class="vaga col">${fig(F[n.carta], n.versao, 300)}</span><div><p class="tp"><span class="t-${n.versao}">${NV[n.versao]}</span></p><h2>${nome(F[n.carta])}</h2><p>${deOnde(F[n.carta])}</p><p class="quer">Você aceita ${n.quer.length ? lista(n.quer.filter(i => F[i]).map(i => curto(F[i]))) : `qualquer ${NV[n.versao].toLowerCase()} que falte no seu álbum`}.</p><button type="button" class="bt sec" data-tira="${n.id}">Tirar anúncio</button></div></li>`).join('')}</ul>` : `<p class="nada">Você não tem anúncios abertos. Em <a href="#trocas-repetidas">Minhas repetidas</a>, toque em uma figurinha para anunciar. Dá para ter até ${ext(RG.anuncios)} ao mesmo tempo.</p>`}</section>`;
  enche(app); menu('trocas'); $$('[data-tira]').forEach(b => b.onclick = async () => { b.disabled = true; try { await manda('desistir', { id: b.dataset.tira }); aviso('Anúncio retirado. A repetida voltou para o seu álbum.'); } catch (x) { erro(x); } if (S) desenha(); });
}

/* ---------- só na prévia: todas as figurinhas abertas, sem precisar de pacote ---------- */
function vTodas(p) {
  const L = p === 'c' ? CL : M, V = [...VER].reverse(), pl = { c: 'Comuns', p: 'Prata', o: 'Ouro', l: 'Lendárias' };
  app.innerHTML = `<section class="tds"><h1>Todas as figurinhas</h1><p>Clique em qualquer uma para ver grande. Esta página só existe na prévia e não mexe no seu álbum.</p><nav class="pgs" aria-label="Grupos"><a href="#todas" ${p === 'c' ? '' : 'aria-current="page"'}>Lances<small>${M.length * 4}</small></a><a href="#todas-c" ${p === 'c' ? 'aria-current="page"' : ''}>Clubes<small>${CL.length * 4}</small></a></nav>${V.map(k => `<h2 class="t-${k}">${pl[k]}</h2><div class="grade">${L.map(f => `<button type="button" class="vaga col" data-id="${f.id}" data-v="${k}" aria-label="Ver ${nome(f)}, versão ${NV[k].toLowerCase()}">${fig(f, k, p === 'c' ? 300 : 420)}</button>`).join('')}</div>`).join('')}</section>`;
  enche(app); menu('todas'); const fila = V.flatMap(k => L.map(f => [f, k])); $$('.tds .vaga').forEach(b => b.onclick = () => abreFig(F[b.dataset.id], b.dataset.v, fila));
}

/* ---------- figurinha de perto: inclina, leva ao vídeo e vai como imagem ---------- */
// fila = lista para passar de uma em uma, usada na página com todas
function abreFig(f, k = tem(f).s || mel(tem(f)), fila) {
  const v = fila ? { v: { c: 1, p: 1, o: 1, l: 1 } } : tem(f), n = fila ? fila.findIndex(q => q[0] === f && q[1] === k) : 0, passa = d => { const q = fila[(n + d + fila.length) % fila.length]; abreFig(q[0], q[1], fila); }, l = ehLance(f), q = FT[f.id];
  ver.innerHTML = `<div class="zo"><div class="zf">${fig(f, k, 900)}</div><div class="zi"><p class="tp"><span class="t-${k}">${NV[k]}</span>${l ? ' · Lance da rodada' : ''}</p><h2>${nome(f)}</h2><div class="qv" role="group" aria-label="Versões">${VER.map(z => `<button type="button" data-z="${z}" ${v.v[z] ? '' : 'disabled'} aria-pressed="${z === k}">${v.v[z] ? fig(f, z) : '<span class="falta">?</span>'}<small class="t-${z}">${NV[z]}</small>${fila ? '' : `<small>${v.v[z] ? '×' + v.v[z] : 'Falta'}</small>`}</button>`).join('')}</div>${f.clube ? `<p>Clube ${f.n} de 20 da Série A 2027.</p>${fila || !vemNoPacote(f) ? '' : `<p class="peq">${NIVEL[nivel(f)]} · vem em ${vemNoPacote(f)} dos pacotes</p>`}` : `<p>${f.tx}</p>${f.gols.length ? `<ul>${f.gols.map(([m, g, c, o]) => `<li><b>${m}'</b>${g}${o ? ` (${o})` : ''}<small>${T[c][2]}</small></li>`).join('')}</ul>` : ''}`}<p class="peq">${q ? `Imagem: ${q.cr}, no YouTube.` : ''}</p>${fila ? `<div class="passa"><button type="button" class="bt" data-a="antes">← Anterior</button><b>${n + 1} de ${fila.length}</b><button type="button" class="bt" data-a="depois">Próxima →</button></div>` : ''}<div class="acoes"><button class="bt ${fila ? 'sec' : ''}" data-a="envia">Compartilhar</button>${q ? `<a class="bt sec" href="https://www.youtube.com/watch?v=${q.v}" target="_blank" rel="noopener">Ver o vídeo</a>` : ''}<button class="bt sec" data-a="fecha">Fechar</button></div></div></div>`;
  if (!ver.open) ver.showModal(); const z = $('.zf .fig', ver); enche(ver);
  ver.onkeydown = fila ? e => { if (e.key === 'ArrowLeft') passa(-1); if (e.key === 'ArrowRight') passa(1); } : null;
  const zf = $('.zf', ver); zf.onpointermove = e => { zf.classList.add('mao'); const b = zf.getBoundingClientRect(), a = (e.clientX - b.left) / b.width, d = (e.clientY - b.top) / b.height; z.style.cssText = `--rx:${(.5 - d) * 22}deg;--ry:${(a - .5) * 26}deg;--mx:${a * 100}%;--my:${d * 100}%`; }; zf.onpointerleave = () => { zf.classList.remove('mao'); z.style.cssText = ''; };
  ver.onclick = e => { const o = e.target.closest('[data-z]')?.dataset.z; if (o) return abreFig(f, o, fila); const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'fecha' || e.target === ver) ver.close(); if (a === 'antes' || a === 'depois') { passa(a === 'antes' ? -1 : 1); $(`[data-a=${a}]`, ver).focus({ preventScroll: true }); } if (a === 'envia') envia(f, l, k); };
}
ver.addEventListener('close', () => { ver.innerHTML = ''; ver.onkeydown = null; });
async function envia(f, l, k) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d'); x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, 1080, 1350); x.strokeStyle = { c: '#d4143a', p: '#a9c8e8', o: '#ffd23c', l: '#c79bff' }[k]; x.lineWidth = 4; for (let i = 1; i < 9; i++) { x.globalAlpha = .6 - i * .065; x.beginPath(); x.arc(540, 600, i * 110, 0, 7); x.stroke(); } x.globalAlpha = 1;
  const g = document.createElement('canvas'); g.width = 840; g.height = 1176; const y = g.getContext('2d'); y.scale(1.4, 1.4); A.pinta(y, f, k, l); x.save(); x.translate(540, 590); x.rotate(-.035); x.shadowColor = '#000'; x.shadowBlur = 70; x.shadowOffsetY = 30; x.drawImage(g, -378, -529, 756, 1058); x.restore();
  A.simbolo(x, 262, 1256, 92); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `900 62px ${A.F}`; x.fillText(k === 'l' ? 'TIREI A LENDÁRIA' : 'SAIU NO MEU PACOTE', 330, 1252); x.fillStyle = '#a1a1a8'; x.font = `700 40px ${A.F}`; x.fillText('radardobrasileirao.com.br', 330, 1296);
  const b = await new Promise(r => c.toBlob(r, 'image/png')), arq = new File([b], `figurinha-${f.id}.png`, { type: 'image/png' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [arq] })) { try { await navigator.share({ files: [arq] }); } catch {} return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = arq.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); aviso('Imagem salva nos seus downloads.');
}

/* ---------- caminho, som e controles ---------- */
const rota = () => (location.hash.slice(1) || 'pacotes').split('-'), vai = h => location.hash === '#' + h ? desenha() : location.hash = h;
let vez = 0;
async function desenha() {
  clearInterval(rel); const n = ++vez, [v, p] = rota(), q = p === 'c' ? 'c' : +p, pg = PAG.includes(q) ? q : PAG.find(z => S && pend(da(z)).length) ?? PAG[0];
  if (S && v === 'trocas') { try { await lerFeira(); } catch (e) { if (e.status === 401) return erro(e); aviso(e.message); } if (n !== vez) return; }
  const L = !S ? [vitrine()] : v === 'album' ? da(pg).filter(tem) : v === 'todas' ? M : v === 'lance' ? (RD[ATUAL]?.final || []).map(i => F[i]) : v === 'trocas' ? p === 'repetidas' ? reps().map(r => r.f) : p === 'anuncios' ? FEIRA.meus.map(q => F[q.carta]) : FEIRA.outros.flatMap(q => [q.carta, ...q.dar]).map(i => F[i]) : [vitrine()];
  try { await traz(L); } catch (e) { aviso(e.message); } if (n !== vez) return;   // já foi para outra tela
  if (!S) vEntrar(); else if (v === 'album') vAlbum(pg); else if (v === 'todas' && PREVIA) vTodas(p); else if (v === 'lance') vLance(); else if (v === 'trocas') p === 'repetidas' ? vRepetidas() : p === 'anuncios' ? vAnuncios() : vMercado(); else vPacotes();
}
addEventListener('hashchange', () => { desenha(); scrollTo(0, 0); });
let som = true; try { som = localStorage.radarFigSom !== '0'; } catch {} const bs = $('.som'), poeSom = () => { SOM.liga(som); bs.setAttribute('aria-pressed', som); bs.textContent = som ? 'Som ligado' : 'Som desligado'; }; bs.onclick = () => { som = !som; try { localStorage.radarFigSom = som ? '1' : '0'; } catch {} poeSom(); }; poeSom();
if (PREVIA) {
  $('.previa').hidden = false; $('.nav [data-v=todas]').hidden = false;
  $('.previa').onclick = async e => { const p = e.target.dataset?.p; if (!p) return; try { if (p === 'sair') window.CONTA.sai(); else await window.CONTA.previa(p); await catalogo(true); await meu(); } catch (x) { erro(x); } desenha(); };
}
(async () => {
  try { await Promise.all([A.pronto, catalogo()]); await meu().catch(e => { if (e.status !== 401) throw e; }); await desenha(); }
  catch (e) { app.innerHTML = `<p class="espera">Não consegui abrir o álbum agora. ${e.status ? e.message : 'Confira a sua internet e atualize a página.'}</p>`; }
})();
})();
