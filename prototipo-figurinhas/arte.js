// Monta as figurinhas em canvas: a imagem real do lance (fotos.js) dentro da moldura do Radar.
// Cada carta tem quatro versões: c comum, p prata, o ouro, l lendária. Ela é feita em camadas de 600 x 840
// (fundo, jogador, frente) para o brilho passar atrás do jogador.
window.ARTE = (() => {
  const { T } = window.FIG, FT = window.FOTOS, W = 600, H = 840, F = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
  const IMG = {}, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
  const FOTO = {}, MASC = {}, JOG = {}, carrega = (id, u) => new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { FOTO[id] = i; delete JOG[id]; r(1); }; i.onerror = () => r(0); i.src = u; });
  const doVideo = id => carrega(id, `https://i.ytimg.com/vi/${FT[id].v}/${FT[id].q}.jpg`);
  const mascara = (k, u) => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = u; MASC[k] = i; });
  const pronto = Promise.all([ ...Object.entries(window.ESCUDOS).map(([k, u]) => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = u; IMG[k] = i; })),
    ...['900 40px ', '800 40px ', '700 40px '].map(p => document.fonts.load(p + F, 'AÇ0').catch(() => 0))]);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = h => { const [r, g, b] = rgb(h); return (r * .299 + g * .587 + b * .114) / 255; };
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const noPreto = h => { let c = h; while (lum(c) < .46) c = mix(c, '#ffffff', .15); return c; };
  const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
  const cabe = (x, s, max, px, peso = 900) => { do x.font = `${peso} ${px}px ${F}`; while (x.measureText(s).width > max && --px > 14); return px; };

  const ficha = (x, s, cx, cy, fundo, cor, px = 38) => { x.font = `900 ${px}px ${F}`; const w = x.measureText(s).width + px * .7; x.fillStyle = fundo; x.save(); x.translate(cx, cy); x.transform(1, 0, -.18, 1, 0, 0); x.fillRect(-w / 2, -px * .56, w, px * 1.12); x.restore(); x.fillStyle = cor; x.textAlign = 'center'; x.fillText(s, cx, cy + px * .34); };

  /* fundo na cor do clube, com o desenho da camisa, os anéis do radar e a retícula */
  function camisa(x, id, k) {
    const [, , , , , p, c] = T[id], [a, b, d] = c; x.save(); x.globalAlpha = k; const f = (q, ...r) => { x.fillStyle = q; x.fillRect(...r); };
    if (p === 'v') for (let i = 0; i < 9; i++) f(i % 2 ? b : a, i * W / 9, 0, W / 9 + 1, H);
    else if (p === 'h') for (let i = 0; i < 10; i++) f(i % 2 ? b : a, 0, i * 84, W, 85);
    else if (p === 'tri') for (let i = 0; i < 12; i++) f([a, b, d][i % 3], i * 50, 0, 51, H);
    else if (p === 'htri') for (let i = 0; i < 12; i++) f([a, b, d][i % 3], 0, i * 70, W, 71);
    else if (p === 'band') { f(a, 0, 0, W, H); f(b, 0, 250, W, 84); f(d, 0, 334, W, 84); }
    else if (p === 'sash') { f(a, 0, 0, W, H); x.fillStyle = b; x.beginPath(); x.moveTo(0, 60); x.lineTo(0, 250); x.lineTo(W, 720); x.lineTo(W, 530); x.fill(); }
    else { f(a, 0, 0, W, H); x.globalAlpha = k * .16; for (let i = -6; i < 12; i++) { x.fillStyle = b; x.beginPath(); x.moveTo(i * 100, H); x.lineTo(i * 100 + 40, H); x.lineTo(i * 100 + 400, 0); x.lineTo(i * 100 + 360, 0); x.fill(); } }
    x.restore();
  }
  const esc = (x, id, cx, cy, s) => { const im = IMG[id]; if (!im?.width) return; const k = s / Math.max(im.width, im.height); x.drawImage(im, cx - im.width * k / 2, cy - im.height * k / 2, im.width * k, im.height * k); };
  const TINTA = { c: ['#ffffff', '#c3c6ce', '#ffffff', '#8f939d', '#eceef2'], p: ['#ffffff', '#8fa9c4', '#f4fbff', '#6d86a3', '#e2f1ff'], o: ['#fff6c2', '#e0a21a', '#fff0a6', '#a96c05', '#ffe27a'], l: ['#fff3b0', '#ff7ac8', '#a18bff', '#5fe0ff', '#a6ffb8', '#ffe27a', '#ff8ad0'] };
  const metal = (x, v, x0 = 0, y0 = 0, x1 = W, y1 = H) => { const g = x.createLinearGradient(x0, y0, x1, y1), L = TINTA[v]; L.forEach((c, i) => g.addColorStop(i / (L.length - 1), c)); return g; };
  const acaso = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  function raios(x, cx, cy, n, cor, k, s = 7) { const r = acaso(s); x.save(); x.fillStyle = cor; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .1, w = (.25 + r() * .6) * TAU / n; x.globalAlpha = k * (.35 + r() * .65); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 1100, cy + Math.sin(a) * 1100); x.lineTo(cx + Math.cos(a + w) * 1100, cy + Math.sin(a + w) * 1100); x.fill(); } x.restore(); }
  const aneis = (x, cor, k) => { x.save(); x.strokeStyle = cor; for (let i = 1; i < 8; i++) { x.globalAlpha = k * (1 - i * .1); x.lineWidth = i % 2 ? 5 : 2; x.beginPath(); x.arc(300, 320, i * 74, 0, TAU); x.stroke(); } x.restore(); };

  /* onde a imagem cai dentro da carta */
  const caixa = f => { const im = FOTO[f.id], q = FT[f.id]; if (!im) return null; if (q.fd && !im.proprio) { const k = 690 / (im.height * q.z); return { im, k, dx: 300 - im.width * q.x * k, dy: 363 - im.height * q.y * k }; } const p = im.proprio ? { x: .5, y: .5, z: 1 } : q; let h = im.height * p.z, w = h * 564 / 690; if (w > im.width) { w = im.width; h = w * 690 / 564; } const k = 564 / w, sx = cl(im.width * p.x - w / 2, 0, im.width - w), sy = cl(im.height * p.y - h / 2, 0, im.height - h); return { im, k, dx: 18 - sx * k, dy: 18 - sy * k, sx, sy, w, h }; };
  // Aplica o contorno e limpa a borda: a cor do gramado que vaza no cabelo dá lugar à cor do próprio jogador
  function recorte(f) {
    const im = FOTO[f.id], m = MASC[f.id]; if (!im || im.proprio || !m?.width) return null; if (JOG[f.id]) return JOG[f.id];
    const w = im.width, h = im.height, novo = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const [c, y] = novo(), [, z] = novo(), [n, q] = novo(); y.drawImage(im, 0, 0); z.drawImage(m, 0, 0, w, h); const O = y.getImageData(0, 0, w, h), K = z.getImageData(0, 0, w, h).data, o = O.data;
    if (FT[f.id].verde) for (let i = 0; i < o.length; i += 4) if (K[i + 3]) o[i + 1] = Math.min(o[i + 1], Math.max(o[i], o[i + 2]) * 1.02);
    const D = q.createImageData(w, h); for (let i = 0; i < o.length; i += 4) if (K[i + 3] > 250) { D.data[i] = o[i]; D.data[i + 1] = o[i + 1]; D.data[i + 2] = o[i + 2]; D.data[i + 3] = 255; } q.putImageData(D, 0, 0);
    const [, e] = novo(); for (const r of [2, 4, 9, 18]) { e.globalCompositeOperation = 'destination-over'; e.filter = `blur(${r}px)`; e.drawImage(n, 0, 0); } const E = e.getImageData(0, 0, w, h).data;
    for (let i = 0; i < o.length; i += 4) { const A = K[i + 3]; if (A && A < 251 && E[i + 3] > 8) { const t = (A / 255) ** 2; for (let k = 0; k < 3; k++) o[i + k] = o[i + k] * t + E[i + k] * (1 - t); } o[i + 3] = A; }
    y.putImageData(O, 0, 0); const [d, u] = novo(); u.filter = `contrast(1.1) saturate(1.18) brightness(${FT[f.id].luz || 1.05})`; u.drawImage(c, 0, 0); return JOG[f.id] = d;
  }
  const cena = (x, f, filtro) => { const b = caixa(f); if (!b) return camisa(x, f.c, .6); x.filter = filtro; x.imageSmoothingQuality = 'high'; const d = b.w ? 0 : FT[f.id].fd; if (d) { const h = b.im.height * d[2], w = h * .82; x.filter = filtro.replace(/blur\(.*?\)/, '') + ' blur(9px)'; x.drawImage(b.im, cl(b.im.width * d[0] - w / 2, 0, b.im.width - w), cl(b.im.height * d[1] - h / 2, 0, b.im.height - h), w, h, -30, -30, 660, 800); } else x.drawImage(b.im, b.sx, b.sy, b.w, b.h, 10, 10, 580, 710); x.filter = 'none'; };

  function fundo(x, f, v) {
    const id = f.clube || f.c, ac = T[id][3], cor = noPreto(ac), viva = Math.max(...rgb(ac)) - Math.min(...rgb(ac)) < 40 ? '#7b3cff' : cor, rec = f.clube || recorte(f); x.clearRect(0, 0, W, H); x.save(); rr(x, 6, 6, W - 12, H - 12, 30); x.clip(); x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, W, H);
    const pinta = (op, c, k = 1) => { x.globalCompositeOperation = op; x.globalAlpha = k; x.fillStyle = c; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; };
    if (v === 'c') { if (f.clube) camisa(x, id, .8); else cena(x, f, rec ? 'contrast(1.05) saturate(1.1) brightness(.78) blur(1.6px)' : 'contrast(1.08) saturate(1.14)'); }
    else if (!rec) { cena(x, f, 'contrast(1.12) saturate(1.2)'); }
    else if (v === 'p') { if (f.clube) camisa(x, id, .5); else cena(x, f, 'grayscale(1) contrast(1.3) brightness(.85) blur(1.4px)'); pinta('color', cor, .75); pinta('multiply', '#b9c8d8'); raios(x, 300, 320, 40, '#ffffff', .22); aneis(x, '#ffffff', .4); }
    else if (v === 'o') { if (f.clube) camisa(x, id, .35); else cena(x, f, 'grayscale(1) contrast(1.35) brightness(1.05) blur(1.4px)'); pinta('multiply', '#f2ad1c'); const g = x.createRadialGradient(300, 320, 20, 300, 320, 470); g.addColorStop(0, '#ffe88acc'); g.addColorStop(.45, '#e39d1077'); g.addColorStop(1, '#3a200000'); pinta('screen', g, .8); raios(x, 300, 320, 46, '#fff3b0', .42, 11); aneis(x, '#7a4a00', .45); }
    else {
      const g = x.createRadialGradient(300, 330, 10, 300, 330, 560); g.addColorStop(0, '#ffffff'); g.addColorStop(.12, mix(viva, '#ffffff', .3)); g.addColorStop(.36, viva); g.addColorStop(.7, mix(viva, '#12041f', .7)); g.addColorStop(1, '#05030a'); x.fillStyle = g; x.fillRect(0, 0, W, H); const r = acaso(97 + f.n * 31); x.globalCompositeOperation = 'screen';
      ['#ff2f9c', '#6a4bff', '#17c8ff', '#ffb52e', '#33ff9e'].forEach((c, i) => { const a = i / 5 * TAU + f.n, X = 300 + Math.cos(a) * 270, Y = 330 + Math.sin(a) * 330, q = x.createRadialGradient(X, Y, 0, X, Y, 300); q.addColorStop(0, c + 'a8'); q.addColorStop(1, c + '00'); x.fillStyle = q; x.fillRect(0, 0, W, H); }); x.globalCompositeOperation = 'source-over';
      raios(x, 300, 330, 54, '#ffffff', .26, 13 + f.n); raios(x, 300, 330, 34, '#0a0014', .7, 29 + f.n); aneis(x, '#ffffff', .75);
      for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 170 + r() * 330, s = 10 + r() * 34, X = 300 + Math.cos(a) * d, Y = 330 + Math.sin(a) * d; x.save(); x.translate(X, Y); x.rotate(a); x.globalAlpha = .25 + r() * .5; x.fillStyle = metal(x, 'l', -s, -s, s, s); x.beginPath(); x.moveTo(s * 1.9, 0); x.lineTo(0, s * .3); x.lineTo(-s * .5, 0); x.lineTo(0, -s * .3); x.fill(); x.restore(); }
      const m = f.clube ? '' : FT[f.id].m || `${f.gh}x${f.ga}`; if (m) { x.save(); x.textAlign = 'center'; cabe(x, m, 640, 430); x.globalAlpha = .9; x.lineWidth = 7; x.strokeStyle = '#ffffff'; x.strokeText(m, 300, 440); x.globalAlpha = .2; x.fillStyle = '#fff'; x.fillText(m, 300, 440); x.restore(); }
    }
    const s = x.createLinearGradient(0, 470, 0, 700); s.addColorStop(0, '#05030700'); s.addColorStop(1, '#050307'); x.fillStyle = s; x.fillRect(0, 470, W, 400); x.restore();
  }
  // moldura de metal: sempre por cima do jogador, para braço nenhum terminar num corte à vista
  function moldura(x, v) {
    const t = v === 'l' ? 15 : 19, anel = () => { x.beginPath(); x.roundRect(0, 0, W, H, 34); x.roundRect(t, t, W - 2 * t, H - 2 * t, 20); };
    x.save(); x.shadowColor = '#000000d0'; x.shadowBlur = 16; anel(); x.fillStyle = metal(x, v); x.fill('evenodd'); x.restore(); x.strokeStyle = '#0009'; x.lineWidth = 3; rr(x, t + 1, t + 1, W - 2 * t - 2, H - 2 * t - 2, 19); x.stroke(); x.strokeStyle = '#ffffffb0'; x.lineWidth = 2; rr(x, 2, 2, W - 4, H - 4, 32); x.stroke();
  }
  function filete(x, v) { if (v === 'c') return; x.save(); x.strokeStyle = metal(x, v, W, 0, 0, H); x.lineWidth = v === 'p' ? 3 : 4; const a = (v === 'l' ? 15 : 19) + 12, b = W - a, c = H - a, n = 46; x.beginPath(); x.moveTo(a + n, a); x.lineTo(b - n, a); x.lineTo(b, a + n); x.lineTo(b, c - n); x.lineTo(b - n, c); x.lineTo(a + n, c); x.lineTo(a, c - n); x.lineTo(a, a + n); x.closePath(); x.stroke(); x.restore(); }
  function jogador(x, f, v) {
    const brilho = { c: '#000000cc', p: '#dff1ff', o: '#fff0a6', l: '#ffffff' }[v]; x.save(); x.shadowColor = brilho; x.shadowBlur = v === 'c' ? 22 : v === 'l' ? 46 : 30;
    if (f.clube) { x.shadowOffsetY = v === 'c' ? 14 : 0; esc(x, f.clube, 300, 322, v === 'c' ? 340 : 380); x.restore(); return; }
    const r = recorte(f), b = caixa(f); if (!r) return x.restore(); rr(x, 0, 0, W, H, 34); x.clip();
    x.imageSmoothingQuality = 'high'; const e = FT[f.id].cresce && v !== 'c' ? v === 'l' ? 1.1 : 1.05 : 1; x.translate(300, 640); x.scale(e, e); x.translate(-300, -640); x.drawImage(r, b.dx, b.dy, b.im.width * b.k, b.im.height * b.k); x.restore();
  }
  function frente(x, f, v, lance) {
    const id = f.clube || f.c, cor = noPreto(T[id][3]), q = FT[f.id] || {}, t = v === 'l' ? 15 : 19, tt = (f.clube ? T[id][0] : f.tt).toUpperCase(), quem = f.clube ? 'Série A 2027' : f.quem;
    x.save(); rr(x, t + 1, t + 1, W - 2 * t - 2, H - 2 * t - 2, 19); x.clip(); const placa = d => { x.beginPath(); x.moveTo(0, 690 + d); x.lineTo(96, 650 + d); x.lineTo(504, 650 + d); x.lineTo(600, 690 + d); x.lineTo(600, 840); x.lineTo(0, 840); x.closePath(); };
    placa(0); const g = x.createLinearGradient(0, 650, 0, 830); g.addColorStop(0, mix(T[id][3], '#08080b', v === 'l' ? .5 : .72)); g.addColorStop(1, '#08080b'); x.fillStyle = g; x.fill(); placa(0); x.strokeStyle = metal(x, v, 0, 650, 600, 690); x.lineWidth = v === 'c' ? 6 : 9; x.stroke(); x.restore();
    // título em metal, com contorno
    x.save(); x.translate(300, 664); x.transform(1, 0, -.1, 1, 0, 0); x.textAlign = 'center'; x.lineJoin = 'round'; const p = cabe(x, tt, 500, 122), y = p * .3; x.shadowColor = '#000'; x.shadowBlur = 16; x.strokeStyle = '#07060a'; x.lineWidth = 20; x.strokeText(tt, 0, y); x.shadowBlur = 0; if (v !== 'c') { x.strokeStyle = metal(x, v, -260, 0, 260, 0); x.lineWidth = 9; x.strokeText(tt, 0, y); x.strokeStyle = '#07060a'; x.lineWidth = 4; x.strokeText(tt, 0, y); }
    const m = x.createLinearGradient(0, y - p * .72, 0, y); (({ c: ['#ffffff', '#ffffff', '#dfe2e8'], p: ['#ffffff', '#b9d0e6', '#ffffff', '#7f9ab6'], o: ['#fffbe0', '#ffd23c', '#fff3b0', '#c98508'], l: ['#ffffff', '#ffe27a', '#ffffff', '#ffb8ec', '#b8ecff'] })[v]).forEach((c, i, L) => m.addColorStop(i / (L.length - 1), c)); x.fillStyle = m; x.fillText(tt, 0, y); x.restore();
    x.textAlign = 'center'; x.fillStyle = v === 'c' ? cor : metal(x, v, 150, 0, 450, 0); cabe(x, quem.toUpperCase(), 480, 48, 800); x.fillText(quem.toUpperCase(), 300, 746);
    if (!f.clube) { x.fillStyle = '#fff'; x.font = `900 52px ${F}`; x.fillText(`${f.gh}  x  ${f.ga}`, 300, 803); esc(x, f.h, 204, 786, 46); esc(x, f.a, 396, 786, 46); } else { x.fillStyle = '#a1a1a8'; x.font = `800 30px ${F}`; x.fillText(`CLUBE ${String(f.n).padStart(2, '0')} DE 20`, 300, 796); }
    // selo da versão e minuto
    const L = 62, selo = { c: ['#0a0a0c', '#fff'], p: [metal(x, 'p', 30, 30, 100, 110), '#15202c'], o: [metal(x, 'o', 30, 30, 100, 110), '#2a1700'], l: ['#0a0014', '#fff'] }[v]; x.save(); x.translate(76, 80); x.shadowColor = '#000a'; x.shadowBlur = 12; x.beginPath(); for (let i = 0; i < 6; i++) x[i ? 'lineTo' : 'moveTo'](Math.sin(i * TAU / 6) * L * .64, -Math.cos(i * TAU / 6) * L * .64); x.closePath(); x.fillStyle = selo[0]; x.fill(); x.shadowBlur = 0; x.strokeStyle = metal(x, v, -40, -40, 40, 40); x.lineWidth = 5; x.stroke(); x.restore(); simbolo(x, 76, 79, 42, selo[1]);
    if (q.m) { x.font = `900 58px ${F}`; const w = x.measureText(q.m).width; ficha(x, q.m, 548 - w / 2 - 14, 76, v === 'c' ? '#d4143a' : v === 'l' ? '#0a0014' : selo[0], v === 'c' || v === 'l' ? '#fff' : selo[1], 54); }
    if (lance) { x.save(); x.translate(300, 604); x.transform(1, 0, -.18, 1, 0, 0); x.fillStyle = '#d4143a'; x.fillRect(-118, -21, 236, 38); x.restore(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `900 33px ${F}`; x.fillText('LANCE DA RODADA', 300, 596 + 14); }
  }
  const limpa = x => { x.clearRect(0, 0, W, H); x.textBaseline = 'alphabetic'; };
  // parte: 'fundo', 'jogador', 'frente' ou 'topo' (jogador e frente juntos); sem parte, a carta inteira
  function pinta(x, f, v = 'c', lance = false, parte) { if (!parte || parte === 'fundo') { x.textBaseline = 'alphabetic'; fundo(x, f, v); } else if (parte !== 'topo') limpa(x); if (parte === 'topo') limpa(x); if (!parte || parte === 'jogador' || parte === 'topo') { filete(x, v); jogador(x, f, v); } if (!parte || parte === 'frente' || parte === 'topo') { moldura(x, v); frente(x, f, v, lance); } }
  const SIMB = new Path2D('M14.05 26.24L33.05 26.24L19 126.24L0 126.24ZM32.45 26.24L46.65 26.24L43.98 45.24L29.78 45.24ZM26.69 67.24L40.89 67.24L38.22 86.24L24.02 86.24ZM46.05 26.24C62.62 26.24 74.17 39.67 71.84 56.24C69.51 72.81 54.19 86.24 37.62 86.24L40.29 67.24C46.37 67.24 51.98 62.32 52.84 56.24C53.69 50.17 49.46 45.24 43.38 45.24ZM28.51 76.74L49.41 76.74L62 126.24L41.48 126.24ZM48.04 56.24C47.56 59.67 44.39 62.44 40.97 62.44C37.54 62.44 35.16 59.67 35.64 56.24C36.12 52.82 39.29 50.04 42.71 50.04C46.13 50.04 48.52 52.82 48.04 56.24ZM51.18 11.85C73.09 13.4 88.23 31.01 86.67 53.14L78.1 53.73C79.37 35.83 67.12 21.58 49.4 20.33ZM61.7 0C82.56 4.57 97.26 21 99.58 42.33L92.05 44.15C90.03 25.6 77.25 11.31 59.11 7.34Z');
  const simbolo = (x, cx, cy, h, cor = '#fff') => { x.save(); x.translate(cx - h * .39, cy - h / 2); x.scale(h / 126, h / 126); x.fillStyle = cor; x.fill(SIMB); x.restore(); };
  function verso(x, v) {
    const cor = { c: '#d4143a', p: '#a9c8e8', o: '#ffd23c', l: '#c79bff' }[v]; x.clearRect(0, 0, W, H); x.save(); rr(x, 0, 0, W, H, 34); x.clip(); x.fillStyle = '#0a0810'; x.fillRect(0, 0, W, H);
    if (v !== 'c') raios(x, 300, 420, 48, cor, v === 'l' ? .5 : .28, 17); if (v === 'l') { x.globalCompositeOperation = 'multiply'; x.fillStyle = metal(x, 'l'); x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
    x.strokeStyle = v === 'c' ? cor : metal(x, v); for (let i = 1; i < 8; i++) { x.globalAlpha = 1 - i * .11; x.lineWidth = 5; x.beginPath(); x.arc(300, 420, 80 + i * 62, 0, TAU); x.stroke(); } x.globalAlpha = 1; x.fillStyle = v === 'c' ? cor : metal(x, v, 180, 300, 420, 540); x.beginPath(); x.arc(300, 420, 124, 0, TAU); x.fill(); simbolo(x, 300, 418, 152, v === 'c' ? '#fff' : '#120a1c'); x.restore();
    x.beginPath(); x.roundRect(0, 0, W, H, 34); x.roundRect(19, 19, W - 38, H - 38, 20); x.fillStyle = metal(x, v); x.fill('evenodd');
  }
  // Bola de ouro e grafite calculada ponto a ponto: 12 pentágonos e 20 hexágonos numa esfera com luz
  let BOLA; function bola() {
    if (BOLA) return BOLA; const R = 250, c = document.createElement('canvas'); c.width = c.height = R * 2; const y = c.getContext('2d'), D = y.createImageData(R * 2, R * 2), d = D.data, g = (1 + 5 ** .5) / 2;
    const un = v => { const n = Math.hypot(...v); return v.map(a => a / n); }, P = [], X = []; for (const a of [-1, 1]) for (const b of [-g, g]) P.push(un([0, a, b]), un([a, b, 0]), un([b, 0, a]));
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const e = (p, q) => P[p][0] * P[q][0] + P[p][1] * P[q][1] + P[p][2] * P[q][2]; if (e(i, j) > .4 && e(j, k) > .4 && e(i, k) > .4) X.push(un(P[i].map((a, q) => a + P[j][q] + P[k][q]))); }
    // gira a esfera até um hexágono ficar de frente: é nele que entra o símbolo do Radar
    const f = X.reduce((a, b) => b[2] > a[2] ? b : a), az = Math.atan2(f[0], f[2]), ax = Math.atan2(f[1], Math.hypot(f[0], f[2])), gira = ([a, b, e]) => { const u = a * Math.cos(az) - e * Math.sin(az), w = a * Math.sin(az) + e * Math.cos(az); return [u, b * Math.cos(ax) - w * Math.sin(ax), b * Math.sin(ax) + w * Math.cos(ax)]; };
    const N = [...P.map(p => [...gira(p), .02, 1]), ...X.map(p => [...gira(p), 0, 0])], luz = un([-.45, -.65, .62]), meia = un([-.45, -.65, 1.62]), contra = un([.8, .5, -.15]);
    for (let q = 0; q < R * 2; q++) for (let p = 0; p < R * 2; p++) {
      const a = (p - R + .5) / R, b = (q - R + .5) / R, r2 = a * a + b * b; if (r2 > 1) continue; const e = Math.sqrt(1 - r2); let m1 = -9, m2 = -9, n1, n2; for (const n of N) { const s = a * n[0] + b * n[1] + e * n[2] - n[3]; if (s > m1) { m2 = m1; n2 = n1; m1 = s; n1 = n; } else if (s > m2) { m2 = s; n2 = n; } }
      // costura funda e gomo estufado
      const s = m1 - m2, v = Math.min(1, s / .085), t = (1 - v) ** 2 * .55, nx = a + (n2[0] - n1[0]) * t, ny = b + (n2[1] - n1[1]) * t, nz = e + (n2[2] - n1[2]) * t, L = Math.hypot(nx, ny, nz), h = [nx / L, ny / L, nz / L], dif = Math.max(0, h[0] * luz[0] + h[1] * luz[1] + h[2] * luz[2]), esp = Math.max(0, h[0] * meia[0] + h[1] * meia[1] + h[2] * meia[2]) ** 46, rim = Math.max(0, h[0] * contra[0] + h[1] * contra[1] + h[2] * contra[2]) ** 2.2 * (1 - e) * 2;
      const faixa = .5 + .5 * Math.sin(h[1] * 7 + h[0] * 3), k = (.13 + dif * .92) * (.35 + .65 * Math.min(1, s / .03)), preto = n1[4], B = preto ? [46, 22, 40] : [236, 164 + faixa * 28, 44 + faixa * 46], i = (q * R * 2 + p) * 4, A = preto ? .55 : 1, q0 = preto ? [18, 4, 16] : [74, 20, 14], w0 = Math.min(1, k * 1.15);
      d[i] = q0[0] + (B[0] * 1.06 - q0[0]) * w0 + 255 * esp * A + 255 * rim; d[i + 1] = q0[1] + (B[1] * 1.04 - q0[1]) * w0 + 238 * esp * A + 70 * rim; d[i + 2] = q0[2] + (B[2] - q0[2]) * w0 + 190 * esp * A + 90 * rim; d[i + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * R / 1.4);
    }
    y.putImageData(D, 0, 0); y.save(); y.shadowColor = '#fff2b8'; y.shadowOffsetY = 2; simbolo(y, R, R, 118, '#3a0a14'); y.restore(); return BOLA = c;
  }
  // A embalagem é uma só. topo = só o que fica por cima do reflexo (bola e textos)
  function pacote(x, rodada, topo) {
    const w = 640, h = 960, cx = 320, cy = 418; x.clearRect(0, 0, w, h); x.save();
    // corte em zigue-zague nas duas pontas, como em pacote de verdade
    x.beginPath(); x.moveTo(0, 8); for (let i = 0; i < 40; i++) { x.lineTo(i * 16 + 8, 0); x.lineTo(i * 16 + 16, 8); } x.lineTo(w, h - 8); for (let i = 40; i > 0; i--) { x.lineTo(i * 16 - 8, h); x.lineTo(i * 16 - 16, h - 8); } x.closePath(); x.clip();
    if (!topo) {
      const g = x.createRadialGradient(cx, cy, 30, cx, cy, 640); [[0, '#ff4a5c'], [.2, '#d90f38'], [.44, '#8e0628'], [.7, '#3a0318'], [1, '#0d010a']].forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.fillRect(0, 0, w, h);
      // folha metalizada em facetas
      const r = acaso(73), G = []; for (let j = 0; j < 13; j++) for (let i = 0; i < 9; i++) G.push([(i - .5 + (r() - .5) * .8) * 80 + (j % 2) * 40, (j - .5 + (r() - .5) * .8) * 80]);
      const tri = (a, b, c) => { const X = (a[0] + b[0] + c[0]) / 3, Y = (a[1] + b[1] + c[1]) / 3, q = Math.hypot(X - cx, Y - cy) / 620, k = r(); x.fillStyle = k > .52 ? '#ffffff' : '#12000c'; x.globalAlpha = k > .52 ? (k - .5) * .42 * (1.05 - q * .8) : (.52 - k) * .7; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.lineTo(...c); x.closePath(); x.fill(); x.globalAlpha = .1; x.strokeStyle = '#ffd9c0'; x.lineWidth = 1; x.stroke(); };
      for (let j = 0; j < 12; j++) for (let i = 0; i < 8; i++) { const a = G[j * 9 + i], b = G[j * 9 + i + 1], c = G[j * 9 + i + 9], d = G[j * 9 + i + 10]; if (j % 2) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); } } x.globalAlpha = 1;
      x.save(); x.globalCompositeOperation = 'screen'; [['#ff6a1f', -170, 190], ['#d61a6e', 210, -190], ['#5a2bd0', 250, 250], ['#ff9a2e', -210, -200]].forEach(([c, a, b]) => { const q = x.createRadialGradient(cx + a, cy + b, 0, cx + a, cy + b, 270); q.addColorStop(0, c + '4c'); q.addColorStop(1, c + '00'); x.fillStyle = q; x.fillRect(0, 0, w, h); });
      // clarão atrás da bola
      const f = acaso(19); for (let i = 0; i < 44; i++) { const a = f() * TAU, l = 260 + f() * 420, e = .008 + f() * .03, q = x.createRadialGradient(cx, cy, 150, cx, cy, l); q.addColorStop(0, i % 3 ? '#ffd98ac0' : '#ffffffc8'); q.addColorStop(1, '#ff8a3a00'); x.fillStyle = q; x.beginPath(); x.moveTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); x.lineTo(cx + Math.cos(a - e) * l, cy + Math.sin(a - e) * l); x.lineTo(cx + Math.cos(a + e) * l, cy + Math.sin(a + e) * l); x.fill(); } x.restore();
    }
    const fora = (a0, a1) => { [[286, 74, 15], [318, 90, 5]].forEach(([rx, ry, l]) => { x.save(); x.translate(cx, cy + 14); x.rotate(-.32); const g = x.createLinearGradient(-rx, 0, rx, 0); ['#8a5200', '#ffe27a', '#fffbe0', '#e0a21a', '#fff0a6', '#a96c05'].forEach((c, i) => g.addColorStop(i / 5, c)); x.strokeStyle = g; if (a0 === 0) { x.shadowColor = '#000b'; x.shadowBlur = 12; } x.lineWidth = l; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, a0 - .02, a1 + .02); x.stroke(); x.restore(); }); };
    // anéis do radar passando por trás e pela frente da bola
    fora(Math.PI, TAU); const R = 186; x.save(); x.shadowColor = '#ffcf6a'; x.shadowBlur = 60; x.fillStyle = '#5a1a00'; x.beginPath(); x.arc(cx, cy, R - 3, 0, TAU); x.fill(); x.restore(); x.imageSmoothingQuality = 'high'; x.drawImage(bola(), cx - R, cy - R, R * 2, R * 2); fora(0, Math.PI);
    // lascas de ouro soltas
    const r = acaso(57); for (let i = 0; i < 30; i++) { const a = r() * TAU, d = 215 + r() * 190, s = 5 + r() * 15, X = cx + Math.cos(a) * d, Y = cy + Math.sin(a) * d * 1.02; if (Y < 214 || Y > 600) continue; x.save(); x.translate(X, Y); x.rotate(a + r()); x.fillStyle = metal(x, 'o', -s, -s, s, s); x.shadowColor = '#000a'; x.shadowBlur = 6; x.beginPath(); x.moveTo(s * 1.7, 0); x.lineTo(s * .1, s * .5); x.lineTo(-s * .8, s * .1); x.lineTo(0, -s * .45); x.fill(); x.restore(); }
    const s = x.createLinearGradient(0, 580, 0, 740); s.addColorStop(0, '#16020e00'); s.addColorStop(1, '#16020ee6'); x.fillStyle = s; x.fillRect(0, 580, w, 380);
    // letreiro em ouro com volume
    x.save(); x.translate(320, 744); x.transform(1, -.045, -.12, 1, 0, 0); x.textAlign = 'center'; x.lineJoin = 'round'; const T1 = 'FIGURINHAS'; cabe(x, T1, 570, 170); x.shadowColor = '#000'; x.shadowBlur = 30; x.strokeStyle = '#16020e'; x.lineWidth = 34; x.strokeText(T1, 0, 6); x.shadowBlur = 0;
    for (let i = 11; i > 0; i--) { x.fillStyle = x.strokeStyle = mix('#7a3d00', '#2a0c00', i / 11); x.lineWidth = 8; x.strokeText(T1, i * .35, i); } x.strokeStyle = metal(x, 'o', -290, -60, 290, 0); x.lineWidth = 9; x.strokeText(T1, 0, 0); const m = x.createLinearGradient(0, -112, 0, 2); [[0, '#ffffff'], [.44, '#fff3c4'], [.5, '#ffcf3a'], [.56, '#f0a010'], [1, '#fff0a6']].forEach(([a, c]) => m.addColorStop(a, c)); x.fillStyle = m; x.fillText(T1, 0, 0); x.restore();
    x.textAlign = 'center'; x.fillStyle = '#fff'; cabe(x, 'RADAR DO BRASILEIRÃO', 420, 48, 800); x.fillText('RADAR DO BRASILEIRÃO', 320, 196); ficha(x, rodada.length ? `RODADA${rodada.length > 1 ? 'S' : ''} ${rodada.join(' E ')}` : 'SÉRIE A 2027', 320, 812, '#d4143a', '#fff', 48); x.fillStyle = '#ffdf8a'; x.font = `800 31px ${F}`; x.fillText('5 FIGURINHAS', 320, 876); x.restore(); if (topo) return;
    // solda das pontas, volume do plástico e dobras que saem da solda
    x.save(); x.globalCompositeOperation = 'source-atop'; for (const y of [0, h - 52]) { x.fillStyle = metal(x, 'o', 0, y, w, y + 52); x.fillRect(0, y, w, 52); for (let i = 0; i < 80; i++) { x.fillStyle = i % 2 ? '#fffbe038' : '#3a160060'; x.fillRect(i * 8, y, 8, 52); } const g = x.createLinearGradient(0, y, 0, y + 52); ['#ffffff50', '#ffffff00', '#2a0c0090'].forEach((c, i) => g.addColorStop(i / 2, c)); x.fillStyle = g; x.fillRect(0, y, w, 52); }
    const q = acaso(41); x.filter = 'blur(3px)'; for (let i = 0; i < 34; i++) { const cima = i % 2, X = q() * w, L = 40 + q() * 80, d = (q() - .5) * 60, y = cima ? 52 : h - 52, k = cima ? L : -L; x.fillStyle = q() > .5 ? '#ffb08a24' : '#00000048'; x.beginPath(); x.moveTo(X - 7, y); x.lineTo(X + 7, y); x.lineTo(X + d, y + k); x.fill(); } x.filter = 'none';
    const v = x.createLinearGradient(0, 0, w, 0); [[0, '#000000a0'], [.035, '#ffb8a03c'], [.085, '#ffb8a000'], [.8, '#ffb8a000'], [.9, '#ffb8a01e'], [.95, '#ffb8a000'], [1, '#000000b0']].forEach(([a, c]) => v.addColorStop(a, c)); x.fillStyle = v; x.fillRect(0, 0, w, h);
    const u = x.createLinearGradient(0, 52, 0, h - 52); [[0, '#00000070'], [.07, '#00000000'], [.93, '#00000000'], [1, '#00000080']].forEach(([a, c]) => u.addColorStop(a, c)); x.fillStyle = u; x.fillRect(0, 52, w, h - 104); x.restore();
  }
  // Traz a imagem e o contorno de uma figurinha (FOTOS[id] já preenchido). Cada uma vem uma vez só.
  const VEM = {}, traz = (id, u) => VEM[id] ||= Promise.all([doVideo(id), mascara(id, u)]);
  return { W, H, pronto, pinta, verso, pacote, simbolo, traz, temRecorte: f => !!f.clube || !!recorte(f), F };
})();
