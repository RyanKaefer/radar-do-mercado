// Tela do Ryan: vê cada figurinha criada sozinha, troca a imagem se quiser e aprova ou deixa fora.
// Na prévia a decisão fica só neste navegador; no site ela vai para o servidor, com login.
(async () => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], app = $('#app'), PEDIDA = +new URLSearchParams(location.search).get('r');
  const carrega = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.body.append(s); });
  if (!PEDIDA) try { await carrega('auto/rascunhos/ultima.js?t=' + Date.now()); } catch {}
  const RODADA = PEDIDA || window.ULTIMA;
  if (!RODADA) { app.innerHTML = '<section class="apr"><h1>Aprovar figurinhas</h1><p>Nenhuma rodada esperando aprovação. As figurinhas aparecem aqui quando a primeira rodada de 2027 terminar.</p></section>'; return; }
  try { await carrega(`auto/rascunhos/${RODADA}.js?t=${Date.now()}`); } catch { app.innerHTML = `<section class="apr"><h1>Rodada ${RODADA}</h1><p>O rascunho desta rodada ainda não existe. Ele aparece aqui sozinho quando a rodada terminar.</p></section>`; return; }
  const { M, op, mascaras } = window.RASCUNHO, { T } = window.FIG, NV = { c: 'Comum', p: 'Prata', o: 'Ouro', l: 'Lendária' };
  // cada opção de imagem vira uma "carta" própria para o desenho
  window.MASCARAS = mascaras; window.FOTOS = {}; for (const m of M) op[m.id].forEach((o, i) => { window.FOTOS[`${m.id}~${i}`] = { ...o, cresce: 0, m: m.b.length === 1 ? m.b[0].m + "'" : m.k === 'rede' && m.b.length ? m.b.at(-1).m + "'" : '' }; });
  await carrega('arte.js?v=14'); const A = window.ARTE; await A.pronto;
  const CH = 'radarFigAprova' + RODADA; let S = {}; try { S = JSON.parse(localStorage[CH] || '{}'); } catch {} const salva = () => { try { localStorage[CH] = JSON.stringify(S); } catch {} };
  const est = m => S[m.id] ||= { i: 0, d: '', nome: T[m.c][0] }, carta = (m, i = est(m).i) => ({ ...m, id: `${m.id}~${i}`, quem: est(m).nome });
  let n = Math.max(0, M.findIndex(m => !est(m).d)), v = 'l';
  const cv = (m, i, k, p, w, cl) => `<canvas class="${cl}" width="${w}" height="${w * 1.4}" data-n="${M.indexOf(m)}" data-i="${i}" data-k="${k}" data-p="${p}"></canvas>`, mini = (m, i, k) => `<span class="fig">${cv(m, i, k, '', 220, 'fundo')}</span>`;
  const pinta = r => $$('canvas[data-n]', r).forEach(c => { const x = c.getContext('2d'), s = c.width / 600; x.setTransform(s, 0, 0, s, 0, 0); A.pinta(x, carta(M[c.dataset.n], +c.dataset.i), c.dataset.k, false, c.dataset.p || undefined); });
  const placar = () => { const a = M.filter(m => est(m).d === 'ok').length, f = M.filter(m => est(m).d === 'nao').length; $('.placar').textContent = `${a} de ${M.length} aprovadas${f ? `, ${f} fora` : ''}`; return a + f; };
  function tela() {
    const m = M[n], e = est(m), O = op[m.id], o = O[e.i], feitas = placar(), ehTime = m.quem === T[m.c][0] || / x /i.test(m.quem);
    app.innerHTML = `<section class="apr"><h1>Rodada ${RODADA}</h1><p>As figurinhas abaixo foram criadas sozinhas. Só entra no site a que você aprovar.</p>
      <nav class="fila" aria-label="Figurinhas da rodada">${M.map((q, i) => `<button type="button" data-vai="${i}" class="${est(q).d}" aria-current="${i === n}" aria-label="${q.tt}, ${T[q.h][0]} ${q.gh} a ${q.ga} ${T[q.a][0]}">${op[q.id].length ? mini(q, est(q).i, 'l') : '<span class="falta">?</span>'}</button>`).join('')}</nav>
      ${o ? `<div class="ap-duas"><div class="ap-carta"><div class="zf"><span class="fig v-${v}">${cv(m, e.i, v, 'fundo', 900, 'fundo')}${cv(m, e.i, v, 'jogador', 900, 'jogador')}${cv(m, e.i, v, 'frente', 900, 'frente')}</span></div><div class="decide"><button type="button" class="sim" data-d="ok">Aprovar</button><button type="button" class="nao-bt" data-d="nao">Deixar fora</button></div></div>
      <div class="ficha-ap"><h2>${m.tt}</h2><p>${m.tx}</p>
        ${!ehTime ? `<p class="alerta">O sistema não reconhece rostos. Se quem aparece é ${m.quem}, escolha o nome abaixo. Se não for, deixe o nome do clube.</p>` : ''}
        <fieldset><legend>Imagem</legend><div class="ops">${O.map((_, i) => `<button type="button" data-op="${i}" aria-pressed="${i === e.i}" aria-label="Imagem ${i + 1}">${mini(m, i, 'c')}</button>`).join('')}</div></fieldset>
        <fieldset><legend>Versões</legend><div class="quatro">${Object.keys(NV).map(k => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${mini(m, e.i, k)}<small class="t-${k}">${NV[k]}</small></button>`).join('')}</div></fieldset>
        ${ehTime ? '' : `<fieldset><legend>Nome na figurinha</legend><div class="nomes">${[m.quem, T[m.c][0]].map(q => `<button type="button" data-nome="${q}" aria-pressed="${q === e.nome}">${q}</button>`).join('')}</div></fieldset>`}
        <p class="ap-pe">Imagem: ${o.cr}, no YouTube. <a href="https://www.youtube.com/watch?v=${o.v}" target="_blank" rel="noopener">Ver o vídeo</a></p></div></div>`
      : `<div class="ficha-ap"><h2>${m.tt}</h2><p>${m.tx}</p><p class="alerta">Nenhuma imagem deste jogo ficou boa o bastante. Ela fica fora até aparecer uma melhor.</p><div class="decide"><button type="button" class="nao-bt" data-d="nao">Deixar fora</button></div></div>`}
      ${feitas === M.length ? `<div class="fecho"><h2>Rodada decidida</h2><p>${M.filter(q => est(q).d === 'ok').length} figurinhas aprovadas. Na versão do site, é neste ponto que elas entram nos pacotes.</p><button type="button" class="bt sec" data-zera>Começar de novo</button></div>` : ''}</section>`;
    pinta(app); $('.fila [aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const zf = $('.zf'), z = zf && $('.fig', zf); if (zf) { zf.onpointermove = q => { zf.classList.add('mao'); const b = zf.getBoundingClientRect(); z.style.cssText = `--rx:${(.5 - (q.clientY - b.top) / b.height) * 22}deg;--ry:${((q.clientX - b.left) / b.width - .5) * 26}deg`; }; zf.onpointerleave = () => { zf.classList.remove('mao'); z.style.cssText = ''; }; }
  }
  app.onclick = q => {
    const b = q.target.closest('button'); if (!b) return; const m = M[n], e = est(m), d = b.dataset;
    if (d.vai) n = +d.vai; else if (d.op) { e.i = +d.op; e.d = ''; e.nome = T[m.c][0]; } else if (d.v) v = d.v; else if (d.nome) e.nome = d.nome; else if ('zera' in d) { S = {}; n = 0; }
    else if (d.d) { e.d = d.d; const p = M.findIndex((x, i) => i > n && !est(x).d), g = p < 0 ? M.findIndex(x => !est(x).d) : p; if (g >= 0) n = g; }
    salva(); const y = scrollY; tela(); scrollTo(0, y);
  };
  tela(); window.PRONTO = 1;
})();
