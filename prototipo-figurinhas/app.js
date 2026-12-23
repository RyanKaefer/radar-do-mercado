// Prévia do álbum de figurinhas do Radar. Guarda tudo só neste navegador (localStorage).
(() => {
const { T, serieA } = window.FIG, FT = window.FOTOS, M = window.FIG.M.filter(f => FT[f.id]).map(f => ({ ...f, quem: FT[f.id].quem || f.quem })), A = window.ARTE, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), dlg = $('#abre'), ver = $('#ver'), CALMO = matchMedia('(prefers-reduced-motion:reduce)').matches, dorme = ms => new Promise(r => setTimeout(r, CALMO ? Math.min(ms, 60) : ms));
const ATUAL = 38, CL = serieA.map((c, i) => ({ id: 'c-' + c, clube: c, n: i + 1, r: 'c' })), TODAS = [...M, ...CL], F = Object.fromEntries(TODAS.map(f => [f.id, f])), PAG = [38, 'c'], da = p => TODAS.filter(f => f.r === p);
// Os finalistas da votação são os quatro momentos de maior peso da rodada
const FINAL = M.filter(f => f.r === ATUAL).sort((a, b) => b.peso - a.peso).slice(0, 4);
// Cada figurinha existe em quatro versões, da mais comum à mais rara
const VER = ['c', 'p', 'o', 'l'], NV = { c: 'Comum', p: 'Prata', o: 'Ouro', l: 'Lendária' };
// O pacote é sempre o mesmo. A raridade está na chance de cada figurinha.
const CH = { c: .78, p: .17, o: .042, l: .008 }, SEMANA = .6, GARANTE = 20, FAVOR = .4, noPacote = k => 1 - (1 - CH[k]) ** 5;

/* ---------- estado ---------- */
const NOVO = () => ({ pk: 4, f: {}, dia: 0, marcados: 1, feitas: {}, voto: null, sem: 0, pag: {}, abertos: 0, img: {} });
// f[id] = { v: quantas de cada versão, s: melhor versão já colada (ou nada), g: inclinação }
function le() { try { if (localStorage.radarFig2) return { ...NOVO(), ...JSON.parse(localStorage.radarFig2) }; const o = JSON.parse(localStorage.radarFig || 'null'); if (o) { const f = {}; for (const k in o.f) { const q = o.f[k], p = q.b ? 1 : 0; f[k] = { v: { c: q.n - p, p, o: 0, l: 0 }, s: q.c ? (p ? 'p' : 'c') : '', g: q.g }; } return { ...NOVO(), ...o, f, pk: o.pk + (o.ouro || 0), sem: 0 }; } } catch {} return NOVO(); }
let S = le(); if (S.bri || S.len) S.pk += (S.bri || 0) + (S.len || 0); delete S.bri; delete S.len;
// Só na prévia: os 24 primeiros pacotes vêm arrumados e mostram todas as cartas nas quatro versões (os 8 primeiros são os lances da rodada). Depois valem as chances.
const ROTEIRO = 24; if (S.rot === undefined) { S.rot = 0; S.pk = Math.max(S.pk, ROTEIRO); }
const arrumado = n => { const clube = n >= 8, m = clube ? n - 8 : n, B = clube ? 4 : 2, l = clube ? CL : M, g = m % B, v = Math.floor(m / B); return [0, 1, 2, 3, 4].map(j => ({ f: l[g * 5 + j], k: VER[(j + v) % 4] })); };
const salva = () => { try { localStorage.radarFig2 = JSON.stringify(S); } catch {} };
const ehLance = f => S.voto === f.id, tem = f => S.f[f.id], nome = f => f.clube ? T[f.clube][0] : f.tt, qt = v => VER.reduce((s, k) => s + v.v[k], 0), mel = v => VER.findLast(k => v.v[k]), nVer = l => l.reduce((s, f) => s + (tem(f) ? VER.filter(k => tem(f).v[k]).length : 0), 0);
const espera = f => tem(f) && tem(f).s !== mel(tem(f)), pend = (l = TODAS) => l.filter(espera), col = l => l.filter(f => tem(f)?.s).length;
const reps = () => TODAS.flatMap(f => tem(f) ? VER.filter(k => tem(f).v[k] > 1).map(k => ({ f, k, n: tem(f).v[k] - 1 })) : []), nRep = () => reps().reduce((s, r) => s + r.n, 0);
const tit = p => p === 'c' ? 'Clubes' : 'Rodada ' + p;

/* ---------- sorteio ---------- */
const um = l => l[Math.floor(Math.random() * l.length)], sorteia = t => { let r = Math.random(); for (const k in t) if ((r -= t[k]) < 0) return k; return Object.keys(t)[0]; };
const ganha = (n = 1) => { S.pk += n; };
function abrePacote() {
  const L = [], usa = f => !L.some(q => q.f === f);
  if (S.rot < ROTEIRO) L.push(...arrumado(S.rot++)); else for (let i = 0; i < 5; i++) {
    let k = sorteia(CH); if (i === 4 && S.sem >= GARANTE - 1 && !L.some(q => q.k === 'l')) k = 'l';
    const clube = i < 4 && Math.random() >= SEMANA; let f = um(TODAS.filter(f => !!f.clube === clube && usa(f))); if (k === 'l' && !clube && S.voto && usa(F[S.voto]) && Math.random() < FAVOR) f = F[S.voto]; L.push({ f, k });
  }
  S.sem = L.some(q => q.k === 'l') ? 0 : S.sem + 1; S.abertos++; S.pk--;
  for (const q of L) { const v = tem(q.f); q.nova = !v; q.versao = !!v && !v.v[q.k]; q.subiu = !!v && VER.indexOf(q.k) > VER.indexOf(mel(v)); if (v) v.v[q.k]++; else S.f[q.f.id] = { v: { c: 0, p: 0, o: 0, l: 0, [q.k]: 1 }, s: '', g: +(Math.random() * 5 - 2.5).toFixed(1) }; q.n = tem(q.f).v[q.k]; }
  const p = q => VER.indexOf(q.k) * 2 + (q.f.clube ? 0 : 1); L.sort((a, b) => p(a) - p(b)); salva(); return L;
}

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
function menu(v) { $$('.nav a').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); const n = { pacotes: S.pk, album: pend().length, trocas: nRep() }; for (const k in n) { const i = $(`.nav [data-v=${k}] i`); i.hidden = !n[k]; i.textContent = n[k]; } }

/* ---------- pacote que rasga com o dedo ---------- */
const PCT = {}; const imgPac = topo => { const k = topo ? 't' : 'n'; if (!PCT[k]) { const c = PCT[k] = document.createElement('canvas'); c.width = 640; c.height = 960; A.pacote(c.getContext('2d'), ATUAL, topo); } return PCT[k]; };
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

/* ---------- revelar as cinco ---------- */
async function revela() {
  const L = abrePacote(); menu('pacotes'); let i = 0, ocup = false, virada = false, tudo = false;
  dlg.innerHTML = `<div class="rv"><p class="rvn" aria-live="polite"></p><div class="palco"><div class="raios"></div><div class="conta" aria-hidden="true"></div><button class="carta" type="button"><span class="cg"><span class="cf"></span><canvas class="cv" width="420" height="588"></canvas></span></button></div><div class="legenda" aria-live="polite"></div><div class="bdj">${L.map(() => '<span></span>').join('')}</div><button class="pular" type="button">Mostrar todas</button></div>`;
  if (!dlg.open) dlg.showModal(); const C = $('.carta', dlg), rv = $('.rv', dlg), leg = $('.legenda', dlg);
  function poe() { const q = L[i]; virada = false; rv.className = 'rv r-' + q.k; C.className = 'carta entra'; C.style.cssText = ''; $('.cf', C).innerHTML = fig(q.f, q.k); enche(C); const x = $('.cv', C).getContext('2d'); x.setTransform(.7, 0, 0, .7, 0, 0); A.verso(x, q.k); $('.rvn', dlg).textContent = `Figurinha ${i + 1} de 5`; leg.innerHTML = { c: '', p: '<b>Tem brilho nesta</b>', o: '<b>Esta é de ouro</b>', l: '<b>Isto é raro</b>' }[q.k] + '<span>Toque para virar</span>'; C.setAttribute('aria-label', 'Virar figurinha ' + (i + 1)); C.focus({ preventScroll: true }); }
  async function vira() {
    const q = L[i], forte = q.k === 'o' || q.k === 'l'; virada = true; ocup = true;
    // A contagem corre até o minuto do lance antes de a figurinha aparecer
    if (!q.f.clube && forte && FT[q.f.id].m && !tudo && !CALMO) { const c = $('.conta', dlg), alvo = FT[q.f.id].m.slice(0, -1), [a, b] = alvo.split('+').map(Number), v = a + (b || 0), n = 30; C.classList.add('treme'); c.classList.add('on'); for (let k = 1; k <= n; k++) { const e = 1 - (1 - k / n) ** 2, m = Math.round(v * e); c.textContent = (k === n ? alvo : m > a ? `${a}+${m - a}` : m) + "'"; if (k % 2) SOM.tique(k / n); await dorme(24 + 95 * (k / n) ** 4); } await dorme(220); c.classList.remove('on'); C.classList.remove('treme'); }
    if (q.k === 'l') { rv.classList.add('clarao'); navigator.vibrate?.([60, 40, 60, 40, 160]); }
    forte ? SOM.especial() : (SOM.vira(), setTimeout(() => q.k === 'p' || q.nova ? SOM.nova() : SOM.repetida(), 170)); C.classList.remove('entra'); C.classList.add('virou'); rv.classList.add('aberta'); if (forte) confete(rv, q.k);
    leg.innerHTML = `<b class="t-${q.k}">${NV[q.k]}</b><span>${q.nova ? 'Nova no álbum' : q.versao ? 'Versão nova de uma que você já tem' : `Repetida · você tem ${q.n} desta versão`}</span>`; await dorme(tudo ? 40 : 430); ocup = false;
  }
  C.addEventListener('pointermove', e => { if (!virada) return; const b = C.getBoundingClientRect(), a = (e.clientX - b.left) / b.width, d = (e.clientY - b.top) / b.height; C.style.cssText = `--rx:${(.5 - d) * 16}deg;--ry:${(a - .5) * 20}deg;--mx:${a * 100}%;--my:${d * 100}%`; });
  async function guarda() { ocup = true; const q = L[i], b = $$('.bdj>span', dlg)[i]; b.innerHTML = fig(q.f, q.k) + (q.nova || q.versao ? '<em>Nova</em>' : `<em class="rp">×${q.n}</em>`); enche(b); if (!tudo) { C.classList.add('sai'); await dorme(190); } i++; ocup = false; i < 5 ? poe() : fecho(); }
  function fecho() { const nv = new Set(L.filter(q => q.nova || q.subiu).map(q => q.f)).size, m = S.pk; rv.className = 'rv fim r-' + L[4].k; $('.palco', dlg).remove(); leg.remove(); $('.pular', dlg).remove(); $('.rvn', dlg).textContent = nv ? `${nv} ${nv > 1 ? 'novas' : 'nova'} para colar` : 'Cinco repetidas. Junte cinco e troque por outro pacote.'; rv.insertAdjacentHTML('beforeend', `<div class="acoes">${nv ? '<button class="bt" data-a="colar">Colar no álbum</button>' : '<button class="bt" data-a="trocas">Ver minhas repetidas</button>'}${m ? `<button class="bt sec" data-a="outro">Abrir outro (${m})</button>` : '<button class="bt sec" data-a="fechar">Fechar</button>'}</div>`); $('.acoes .bt', dlg).focus({ preventScroll: true }); }
  C.addEventListener('click', () => { if (ocup) return; virada ? guarda() : vira(); });
  $('.pular', dlg).addEventListener('click', async () => { if (ocup) return; tudo = true; while (i < 5) { if (!virada) { virada = true; } await guarda(); } SOM.nova(); });
  dlg.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; dlg.close(); if (a === 'colar') { const p = PAG.find(p => pend(da(p)).length); vai('album-' + p); } else if (a === 'trocas') vai('trocas'); else vPacotes(); };
  poe();
}
dlg.addEventListener('close', () => { dlg.innerHTML = ''; if (rota()[0] === 'pacotes') vPacotes(); });
function confete(r, k) { if (CALMO) return; const d = document.createElement('div'); d.className = 'confete'; const c = k === 'l' ? ['#ff7ac8', '#ffe27a', '#5fe0ff', '#a18bff'] : ['#ffd23c', '#fff3b0', '#d9a21b', '#fff']; d.innerHTML = Array.from({ length: k === 'l' ? 130 : 70 }, (_, i) => { const a = Math.random() * 6.28, v = 180 + Math.random() * 420; return `<i style="--x:${Math.cos(a) * v | 0}px;--y:${Math.sin(a) * v * .8 | 0}px;--g:${Math.random() * 900 | 0}deg;background:${c[i % 4]};animation-delay:${Math.random() * .08}s"></i>`; }).join(''); r.append(d); setTimeout(() => d.remove(), 1900); }

/* ---------- telas ---------- */
let rel;
function vPacotes() {
  clearInterval(rel); const n = S.pk, R = da(ATUAL), f = S.feitas, no = (S.marcados - 1) % 7 + 1, pc = v => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  const mis = [['dia', 'Pacote do dia', 'É só entrar no Radar', null], ['chute', 'Chute o Craque', 'Acerte o craque do dia', 'Simular acerto'], ['diretor', 'Diretor de Futebol', 'Feche uma janela no cargo', 'Simular janela'], ['voto', 'Lance da rodada', 'Vote no momento da semana', 'Votar']];
  app.innerHTML = `<section class="pac"><div class="mesa"><canvas id="pac" width="800" height="1160" ${n ? '' : 'class="vazio"'} role="img" aria-label="${n ? 'Pacote de figurinhas fechado' : 'Sem pacotes agora'}"></canvas>${n ? `<button class="bt" id="abrir">Abrir pacote</button><p class="dica">ou puxe a ponta para rasgar${n > 1 ? ` · você tem ${n}` : ''}</p>${S.rot < ROTEIRO ? `<p class="teste">Teste: pacote ${S.rot + 1} de ${ROTEIRO}, já arrumado para você ver ${S.rot < 8 ? 'os lances' : 'os clubes'} nas quatro versões.</p>` : ''}` : `<p class="sem">Próximo pacote em <b id="rel">${falta()}</b></p>`}</div>
  <div class="lado"><h1>O Brasileirão em figurinhas</h1><p class="lead">O lance mais falado de cada jogo vira figurinha, com a imagem da hora em que aconteceu. Cada uma existe em quatro versões, e a lendária é a mais difícil.</p>
  <div class="vers">${VER.map(k => `<figure>${fig(F['38-1'], k)}<figcaption class="t-${k}">${NV[k]}</figcaption></figure>`).join('')}</div>
  <a class="prog" href="#album-${ATUAL}"><span><b>Rodada ${ATUAL}</b>${col(R)} de 10 coladas · ${nVer(R)} de 40 versões</span><span class="bar"><i style="width:${col(R) * 10}%"></i></span></a>
  <h2>Ganhe pacotes hoje</h2><ul class="mis">${mis.map(([k, t, d, b]) => { const ok = k === 'dia' || (k === 'voto' ? S.voto : f[k]); return `<li class="${ok ? 'ok' : ''}"><span><b>${t}</b>${d}</span>${ok ? `<em>${k === 'dia' ? 'Recebido' : 'Feito'}</em>` : `<button type="button" data-m="${k}">${b}</button>`}</li>`; }).join('')}</ul>
  <h2>Sete dias, três pacotes extras</h2><ol class="sete" aria-label="Dia ${no} de 7">${[1, 2, 3, 4, 5, 6, 7].map(d => `<li class="${d <= no ? 'on' : ''} ${d === 7 ? 'g' : ''}">${d}</li>`).join('')}</ol><p class="peq">Faltou um dia? A contagem espera por você.</p>
  <details class="ch"><summary>Chances de cada figurinha</summary><table><tr><th>Versão</th><th>Em cada figurinha</th><th>Pelo menos uma no pacote</th></tr>${VER.map(k => `<tr><td class="t-${k}">${NV[k]}</td><td>${pc(CH[k])}</td><td>${pc(noPacote(k))}</td></tr>`).join('')}</table><p>O pacote é sempre o mesmo, e qualquer um pode trazer uma lendária. Depois de ${GARANTE - 1} pacotes seguidos sem nenhuma, o próximo traz. Quando sai uma lendária da rodada, há ${pc(FAVOR)} de chance extra de ser o lance vencedor da votação.</p></details></div></section>`;
  menu('pacotes'); enche($('.vers')); const cv = $('#pac'); 
  if (n) { const P = pacote(cv, () => revela()); $('#abrir').onclick = () => P.abre(); } else { const x = cv.getContext('2d'); x.drawImage(imgPac(), 80, 150); rel = setInterval(() => { const r = $('#rel'); r ? r.textContent = falta() : clearInterval(rel); }, 1000); }
  $$('[data-m]').forEach(b => b.onclick = () => { const k = b.dataset.m; if (k === 'voto') return vai('lance'); S.feitas[k] = 1; ganha(); salva(); SOM.nova(); aviso('Você ganhou um pacote.'); vPacotes(); });
}
function vAlbum(p) {
  const L = da(p), ft = pend(L), c = col(L), i = PAG.indexOf(p), dt = L[0].dia && [...new Set([L[0].dia, L.at(-1).dia])].map(d => d.split('-').reverse().slice(0, 2).join('/')).join(' a ');
  app.innerHTML = `<nav class="pgs" aria-label="Páginas do álbum">${PAG.map(q => { const l = da(q), n = pend(l).length; return `<a href="#album-${q}" ${q === p ? 'aria-current="page"' : ''}>${tit(q)}<small>${col(l)}/${l.length}</small>${n ? `<i>${n}</i>` : ''}</a>`; }).join('')}</nav>
  <section class="folha ${c === L.length ? 'cheia' : ''}"><header><b class="num" aria-hidden="true">${p === 'c' ? '20' : p}</b><div><h1>${p === 'c' ? 'Clubes da Série A 2027' : 'Rodada ' + p}</h1><p>${p === 'c' ? 'Os 20 escudos da próxima temporada' : `Jogos de ${dt} · saindo nos pacotes desta semana`}</p></div>${c === L.length ? '<p class="selo">Página completa</p>' : ''}<div class="cont"><b>${c}</b>/${L.length}<small>${nVer(L)} de ${L.length * 4} versões</small></div></header>
  ${ft.length ? `<div class="colar"><span>${ft.length > 1 ? `${ft.length} figurinhas esperando` : 'Uma figurinha esperando'}. Toque no lugar dela para colar.</span><button type="button" class="bt" id="todas">Colar todas</button></div>` : ''}
  <div class="grade">${L.map(f => { const v = tem(f), e = espera(f), pts = v ? `<i class="pts" aria-hidden="true">${VER.map(k => `<u class="${v.v[k] ? 'tem-' + k : ''}"></u>`).join('')}</i>` : ''; return `<div class="lug">${v?.s ? `<button class="vaga col ${e ? 'pede sobe' : ''}" data-id="${f.id}" style="--g:${v.g}deg" aria-label="${e ? 'Melhorar' : 'Ver'} ${nome(f)}">${fig(f, v.s)}${e ? `<strong class="t-${mel(v)}">Colar ${NV[mel(v)].toLowerCase()}</strong>` : ''}</button>` : `<button class="vaga ${v ? 'pede' : ''}" data-id="${f.id}" ${v ? `aria-label="Colar ${nome(f)}"` : 'disabled'}><span><b>${String(f.n).padStart(2, '0')}</b><small>${f.clube ? T[f.clube][0] : T[f.h][2] + ' x ' + T[f.a][2]}</small>${v ? '<u>Colar</u>' : ''}</span></button>`}${pts}</div>`; }).join('')}</div></section>
  <div class="vira">${i ? `<a href="#album-${PAG[i - 1]}">← ${tit(PAG[i - 1])}</a>` : '<span></span>'}${i < PAG.length - 1 ? `<a href="#album-${PAG[i + 1]}">${tit(PAG[i + 1])} →</a>` : ''}</div>`;
  enche(app); menu('album'); $('.pgs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const cola = async b => { const f = F[b.dataset.id], v = tem(f); v.s = mel(v); salva(); b.className = 'vaga col cai'; b.style.setProperty('--g', v.g + 'deg'); b.innerHTML = fig(f, v.s); enche(b); b.setAttribute('aria-label', 'Ver ' + nome(f)); await dorme(170); SOM.cola(); navigator.vibrate?.(18); };
  const depois = () => { menu('album'); const comp = col(L) === L.length; if (comp && !S.pag[p]) { S.pag[p] = 1; ganha(3); salva(); setTimeout(() => { SOM.completa(); vAlbum(p); confete($('.folha'), 'l'); aviso('Página completa! Você ganhou três pacotes.'); }, 420); } else { $('.cont b').textContent = col(L); const r = pend(L).length; if (!r) $('.colar')?.remove(); else $('.colar span').textContent = `${r > 1 ? r + ' figurinhas esperando' : 'Uma figurinha esperando'}. Toque no lugar dela para colar.`; $$('.pgs a').forEach((a, k) => { const l = da(PAG[k]), n = pend(l).length; $('small', a).textContent = `${col(l)}/${l.length}`; const j = $('i', a); if (j) n ? j.textContent = n : j.remove(); }); const o = PAG.find(q => pend(da(q)).length); if (!r && o) aviso(`Ainda tem figurinha para colar em ${tit(o)}.`); } };
  $('.grade').onclick = async e => { const b = e.target.closest('.vaga'); if (!b || b.disabled) return; if (b.classList.contains('pede')) { await cola(b); depois(); } else if (b.classList.contains('col')) abreFig(F[b.dataset.id]); };
  if (ft.length) $('#todas').onclick = async e => { e.currentTarget.disabled = true; for (const b of $$('.vaga.pede')) { if (!b.isConnected) return; await cola(b); await dorme(120); } depois(); };
}
function vLance() {
  const v = S.voto; app.innerHTML = `<section class="lan"><h1>${v ? 'Seu voto está dado' : 'Qual foi o lance da rodada?'}</h1><p class="lead">${v ? 'O escolhido ganhou a faixa de lance da rodada, e agora é o que mais aparece quando sai uma lendária.' : `Quatro momentos da rodada ${ATUAL} estão na disputa. O mais votado ganha a faixa de lance da rodada e passa a sair mais vezes como lendária.`}</p><div class="quatro">${FINAL.map(f => `<article class="${v ? v === f.id ? 'venceu' : 'fora' : ''}">${fig(f, v === f.id ? 'l' : 'c')}<p>${f.tx}</p>${v ? v === f.id ? '<b>Lance da rodada</b>' : '' : `<button class="bt" data-id="${f.id}">Votar neste</button>`}</article>`).join('')}</div><p class="peq">Nesta prévia o seu voto decide sozinho. No site, valeria a soma dos votos de quem tem conta.</p></section>`;
  enche(app); menu('lance'); $$('.quatro .bt').forEach(b => b.onclick = () => { S.voto = b.dataset.id; ganha(); salva(); SOM.especial(); vLance(); confete($('.venceu'), 'l'); aviso('Voto registrado. Você ganhou um pacote.'); $('.venceu').scrollIntoView({ block: 'center', behavior: CALMO ? 'auto' : 'smooth' }); });
}
function vTrocas() {
  const R = reps(), n = nRep(), Fa = TODAS.filter(f => !tem(f)), cod = f => f.clube ? T[f.clube][0] : `${f.r}-${String(f.n).padStart(2, '0')}`;
  const txt = `Figurinhas do Radar do Brasileirão\nTenho repetida: ${R.map(r => cod(r.f) + (r.k === 'c' ? '' : ` (${NV[r.k].toLowerCase()})`)).join(', ') || 'nenhuma'}\nPreciso: ${Fa.map(cod).join(', ') || 'nada, completei!'}`;
  app.innerHTML = `<section class="tro"><h1>Trocas</h1><div class="cinco"><div><b>${n}</b> ${n === 1 ? 'repetida' : 'repetidas'}</div><p>Cinco repetidas viram um pacote novo, começando pelas comuns. Você nunca perde a única que tem de uma versão.</p><button class="bt" id="t5" ${n < 5 ? 'disabled' : ''}>Trocar 5 por um pacote</button></div>
  ${R.length ? `<div class="grade men">${R.map(({ f, k, n }) => `<button class="vaga col" data-id="${f.id}" data-v="${k}" aria-label="Ver ${nome(f)}">${fig(f, k)}<em>+${n}</em></button>`).join('')}</div>` : '<p class="nada">As figurinhas que saírem de novo aparecem aqui.</p>'}
  <h2>Trocar com amigos</h2><p class="lead">Faltam ${Fa.length} de ${TODAS.length}. Copie a lista e mande no grupo.</p><pre>${txt}</pre><button class="bt sec" id="cop">Copiar lista</button><p class="peq">No site, com a conta aberta, a troca seria direta entre dois torcedores.</p></section>`;
  enche(app); menu('trocas'); $('#t5').onclick = () => { let k = 5; while (k) { const r = reps().sort((a, b) => VER.indexOf(a.k) - VER.indexOf(b.k) || b.n - a.n)[0]; tem(r.f).v[r.k]--; k--; } ganha(); salva(); SOM.nova(); aviso('Cinco repetidas viraram um pacote.'); vTrocas(); };
  $('.men')?.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) abreFig(F[b.dataset.id], b.dataset.v); });
  $('#cop').onclick = async () => { try { await navigator.clipboard.writeText(txt); aviso('Lista copiada.'); } catch { getSelection().selectAllChildren($('.tro pre')); aviso('Lista selecionada. Copie com Ctrl+C.'); } };
}

/* ---------- só na prévia: todas as figurinhas abertas, sem precisar de pacote ---------- */
function vTodas(p) {
  const L = p === 'c' ? CL : M, V = [...VER].reverse(), pl = { c: 'Comuns', p: 'Prata', o: 'Ouro', l: 'Lendárias' };
  app.innerHTML = `<section class="tds"><h1>Todas as figurinhas</h1><p>Clique em qualquer uma para ver grande. Esta página só existe na prévia e não mexe no seu álbum.</p><nav class="pgs" aria-label="Grupos"><a href="#todas" ${p === 'c' ? '' : 'aria-current="page"'}>Lances<small>${M.length * 4}</small></a><a href="#todas-c" ${p === 'c' ? 'aria-current="page"' : ''}>Clubes<small>${CL.length * 4}</small></a></nav>${V.map(k => `<h2 class="t-${k}">${pl[k]}</h2><div class="grade">${L.map(f => `<button type="button" class="vaga col" data-id="${f.id}" data-v="${k}" aria-label="Ver ${nome(f)}, versão ${NV[k].toLowerCase()}">${fig(f, k, p === 'c' ? 300 : 420)}</button>`).join('')}</div>`).join('')}</section>`;
  enche(app); menu('todas'); const fila = V.flatMap(k => L.map(f => [f, k])); $$('.tds .vaga').forEach(b => b.onclick = () => abreFig(F[b.dataset.id], b.dataset.v, fila));
}

/* ---------- figurinha de perto: inclina, leva ao vídeo, aceita outro print e vai como imagem ---------- */
// fila = lista para passar de uma em uma, usada na página com todas
function abreFig(f, k = tem(f).s || mel(tem(f)), fila) {
  const v = fila ? { v: { c: 1, p: 1, o: 1, l: 1 } } : tem(f), n = fila ? fila.findIndex(q => q[0] === f && q[1] === k) : 0, passa = d => { const q = fila[(n + d + fila.length) % fila.length]; abreFig(q[0], q[1], fila); }, l = ehLance(f), q = FT[f.id];
  ver.innerHTML = `<div class="zo"><div class="zf">${fig(f, k, 900)}</div><div class="zi"><p class="tp"><span class="t-${k}">${NV[k]}</span>${l ? ' · Lance da rodada' : ''}</p><h2>${nome(f)}</h2><div class="qv" role="group" aria-label="Versões">${VER.map(z => `<button type="button" data-z="${z}" ${v.v[z] ? '' : 'disabled'} aria-pressed="${z === k}">${v.v[z] ? fig(f, z) : '<span class="falta">?</span>'}<small class="t-${z}">${NV[z]}</small>${fila ? '' : `<small>${v.v[z] ? '×' + v.v[z] : 'Falta'}</small>`}</button>`).join('')}</div>${f.clube ? `<p>Clube ${f.n} de 20 da Série A 2027.</p>` : `<p>${f.tx}</p>${f.gols.length ? `<ul>${f.gols.map(([m, g, c, o]) => `<li><b>${m}'</b>${g}${o ? ` (${o})` : ''}<small>${T[c][2]}</small></li>`).join('')}</ul>` : ''}`}<p class="peq">${q ? S.img[f.id] ? 'Imagem escolhida por você.' : `Imagem: ${q.cr}, no YouTube.` : ''}</p>${fila ? `<div class="passa"><button type="button" class="bt" data-a="antes">← Anterior</button><b>${n + 1} de ${fila.length}</b><button type="button" class="bt" data-a="depois">Próxima →</button></div>` : ''}<div class="acoes"><button class="bt ${fila ? 'sec' : ''}" data-a="envia">Compartilhar</button>${q ? `<a class="bt sec" href="https://www.youtube.com/watch?v=${q.v}" target="_blank" rel="noopener">Ver o vídeo</a>` : ''}<button class="bt sec" data-a="fecha">Fechar</button></div>${q ? `<div class="print"><button type="button" data-a="print">Usar outro print</button>${S.img[f.id] ? '<button type="button" data-a="volta">Voltar para a original</button>' : ''}<input type="file" accept="image/*" hidden></div>` : ''}</div></div>`;
  if (!ver.open) ver.showModal(); const z = $('.zf .fig', ver); enche(ver);
  const muda = async u => { if (!await A.troca(f.id, u)) return aviso('Não consegui abrir essa imagem.'); u ? S.img[f.id] = u : delete S.img[f.id]; salva(); for (const k in CACHE) if (k.startsWith(f.id)) delete CACHE[k]; enche(app); abreFig(f, k, fila); };
  const inp = $('input', ver); if (inp) inp.onchange = async () => { const a = inp.files[0]; if (!a) return; try { const b = await createImageBitmap(a), k = Math.min(1, 1000 / Math.max(b.width, b.height)), d = document.createElement('canvas'); d.width = b.width * k; d.height = b.height * k; d.getContext('2d').drawImage(b, 0, 0, d.width, d.height); muda(d.toDataURL('image/jpeg', .85)); } catch { aviso('Não consegui abrir essa imagem.'); } };
  ver.muda = muda; ver.onkeydown = fila ? e => { if (e.key === 'ArrowLeft') passa(-1); if (e.key === 'ArrowRight') passa(1); } : null;
  const zf = $('.zf', ver); zf.onpointermove = e => { zf.classList.add('mao'); const b = zf.getBoundingClientRect(), a = (e.clientX - b.left) / b.width, d = (e.clientY - b.top) / b.height; z.style.cssText = `--rx:${(.5 - d) * 22}deg;--ry:${(a - .5) * 26}deg;--mx:${a * 100}%;--my:${d * 100}%`; }; zf.onpointerleave = () => { zf.classList.remove('mao'); z.style.cssText = ''; };
  ver.onclick = e => { const o = e.target.closest('[data-z]')?.dataset.z; if (o) return abreFig(f, o, fila); const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'fecha' || e.target === ver) ver.close(); if (a === 'antes' || a === 'depois') { passa(a === 'antes' ? -1 : 1); $(`[data-a=${a}]`, ver).focus({ preventScroll: true }); } if (a === 'envia') envia(f, l, k); if (a === 'print') inp.click(); if (a === 'volta') muda(null); };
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
function desenha() { clearInterval(rel); const [v, p] = rota(), q = p === 'c' ? 'c' : +p; if (v === 'album') vAlbum(PAG.includes(q) ? q : PAG.find(z => pend(da(z)).length) ?? ATUAL); else if (v === 'todas') vTodas(p); else if (v === 'lance') vLance(); else if (v === 'trocas') vTrocas(); else vPacotes(); }
addEventListener('hashchange', () => { desenha(); scrollTo(0, 0); });
let som = true; try { som = localStorage.radarFigSom !== '0'; } catch {} const bs = $('.som'), poeSom = () => { SOM.liga(som); bs.setAttribute('aria-pressed', som); bs.textContent = som ? 'Som ligado' : 'Som desligado'; }; bs.onclick = () => { som = !som; try { localStorage.radarFigSom = som ? '1' : '0'; } catch {} poeSom(); }; poeSom();
$('.previa').onclick = e => { const p = e.target.dataset?.p; if (!p) return; if (p === 'mais') S.pk += 3; if (p === 'rot') { S.rot = 0; S.pk = Math.max(S.pk, ROTEIRO); aviso('Pacotes arrumados: em 24 você vê todas as cartas.'); } if (p === 'real') { S.rot = ROTEIRO; aviso('Agora os pacotes seguem as chances de verdade.'); } if (p === 'dia') { S.dia++; S.marcados++; S.feitas = {}; ganha(); if (S.marcados % 7 === 0) { ganha(3); aviso('Sétimo dia: três pacotes extras!'); } else aviso('Novo dia: você ganhou o pacote do dia.'); } if (p === 'zerar') { S = { ...NOVO(), img: S.img, rot: 0, pk: ROTEIRO }; aviso('Álbum zerado.'); } salva(); desenha(); };
A.pronto.then(() => Promise.all(Object.entries(S.img).map(([id, u]) => A.troca(id, u)))).then(desenha);
})();
