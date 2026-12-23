// Tela do dono: vê cada figurinha criada sozinha, troca a imagem se quiser e aprova ou deixa fora.
// As decisões ficam no servidor. Nada entra nos pacotes antes do botão "Colocar no álbum".
(async () => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], app = $('#app'), { api, PREVIA, token, entraPrevia } = window.CONTA, { T } = window.FIG, A = window.ARTE, NV = { c: 'Comum', p: 'Prata', o: 'Ouro', l: 'Lendária' };
  const PEDIDA = +new URLSearchParams(location.search).get('r') || 0, diz = (t, p, b = '') => { app.innerHTML = `<section class="apr"><h1>${t}</h1><p>${p}</p>${b}</section>`; };
  let avT; const aviso = s => { const a = $('#aviso'); a.textContent = s; a.classList.add('on'); clearTimeout(avT); avT = setTimeout(() => a.classList.remove('on'), 4200); };
  if (!token()) { diz('Aprovar figurinhas', 'Entre com a conta que cuida do Radar.', PREVIA ? '<div class="acoes"><button type="button" class="bt">Entrar como Ryan (dono)</button></div>' : '<div class="acoes"><a class="bt" href="../#conta">Entrar</a></div>'); if (PREVIA) $('.bt').onclick = async () => { await entraPrevia('dono'); location.reload(); }; return; }
  let RS, D; try { RS = (await api('GET', '/aprovacao')).rodadas; const alvo = RS.find(q => q.r === PEDIDA) || RS.findLast(q => !q.publicada) || RS[0]; if (!alvo) return diz('Aprovar figurinhas', 'Nenhuma rodada esperando aprovação. As figurinhas aparecem aqui quando a primeira rodada de 2027 terminar.'); D = await api('GET', '/aprovacao/' + alvo.r); }
  catch (e) { return diz('Aprovar figurinhas', e.status ? e.message : 'Não consegui falar com o servidor. Atualize a página.', PREVIA ? '<div class="acoes"><button type="button" class="bt">Entrar como Ryan (dono)</button></div>' : '') || (PREVIA && ($('.bt').onclick = async () => { await entraPrevia('dono'); location.reload(); })); }
  const RODADA = D.r, M = D.cartas.map(c => c.lance), op = Object.fromEntries(D.cartas.map(c => [c.lance.id, c.op.map(o => o.foto)])); let NOAR = D.publicada, S = D.decisoes, mudou = false;
  // cada opção de imagem vira uma "carta" própria para o desenho
  await A.pronto; await Promise.all(D.cartas.flatMap(c => c.op.map((o, i) => { const id = `${c.lance.id}~${i}`; window.FOTOS[id] = { ...o.foto, m: c.lance.m }; return A.traz(id, o.mascara); })));
  // Salva sozinho, na ordem, meio segundo depois da última mudança
  let guT, fila = Promise.resolve(); const guarda = publicar => fila = fila.catch(() => {}).then(() => api('POST', '/aprovacao/' + RODADA, { decisoes: S, publicar })), salva = () => { clearTimeout(guT); guT = setTimeout(() => guarda().catch(e => aviso('Não salvou: ' + e.message)), 500); };
  const est = m => S[m.id] ||= { i: 0, d: '', nome: 'clube' }, nomeDe = m => est(m).nome === 'jogador' ? m.quem : T[m.c][0], carta = (m, i = est(m).i) => ({ ...m, id: `${m.id}~${i}`, quem: nomeDe(m) });
  let n = Math.max(0, M.findIndex(m => !est(m).d)), v = 'l';
  const cv = (m, i, k, p, w, cl) => `<canvas class="${cl}" width="${w}" height="${w * 1.4}" data-n="${M.indexOf(m)}" data-i="${i}" data-k="${k}" data-p="${p}"></canvas>`, mini = (m, i, k) => `<span class="fig">${cv(m, i, k, '', 220, 'fundo')}</span>`;
  const pinta = r => $$('canvas[data-n]', r).forEach(c => { const x = c.getContext('2d'), s = c.width / 600; x.setTransform(s, 0, 0, s, 0, 0); A.pinta(x, carta(M[c.dataset.n], +c.dataset.i), c.dataset.k, false, c.dataset.p || undefined); });
  const placar = () => { const a = M.filter(m => est(m).d === 'ok').length, f = M.filter(m => est(m).d === 'nao').length; $('.placar').textContent = `${a} de ${M.length} aprovadas${f ? `, ${f} fora` : ''}`; return a + f; };
  function tela() {
    const m = M[n], e = est(m), O = op[m.id], o = O[e.i], feitas = placar(), ehTime = m.quem === T[m.c][0] || / x /i.test(m.quem);
    app.innerHTML = `<section class="apr"><h1>Rodada ${RODADA}</h1><p>${NOAR ? 'Esta rodada já está no álbum. Se você mudar alguma coisa, toque em Atualizar o álbum no fim.' : 'As figurinhas abaixo foram criadas sozinhas. Só entra no álbum a que você aprovar.'}</p>${RS.length > 1 ? `<nav class="nomes" aria-label="Rodadas">${RS.map(q => `<a href="?r=${q.r}" ${q.r === RODADA ? 'aria-current="page"' : ''}>Rodada ${q.r}${q.publicada ? '' : ' · esperando'}</a>`).join('')}</nav>` : ''}
      <nav class="fila" aria-label="Figurinhas da rodada">${M.map((q, i) => `<button type="button" data-vai="${i}" class="${est(q).d}" aria-current="${i === n}" aria-label="${q.tt}, ${T[q.h][0]} ${q.gh} a ${q.ga} ${T[q.a][0]}">${op[q.id].length ? mini(q, est(q).i, 'l') : '<span class="falta">?</span>'}</button>`).join('')}</nav>
      ${o ? `<div class="ap-duas"><div class="ap-carta"><div class="zf"><span class="fig v-${v}">${cv(m, e.i, v, 'fundo', 900, 'fundo')}${cv(m, e.i, v, 'jogador', 900, 'jogador')}${cv(m, e.i, v, 'frente', 900, 'frente')}</span></div><div class="decide"><button type="button" class="sim" data-d="ok">Aprovar</button><button type="button" class="nao-bt" data-d="nao">Deixar fora</button></div></div>
      <div class="ficha-ap"><h2>${m.tt}</h2><p>${m.tx}</p>
        ${!ehTime ? `<p class="alerta">O sistema não reconhece rostos. Se quem aparece é ${m.quem}, escolha o nome abaixo. Se não for, deixe o nome do clube.</p>` : ''}
        <fieldset><legend>Imagem</legend><div class="ops">${O.map((_, i) => `<button type="button" data-op="${i}" aria-pressed="${i === e.i}" aria-label="Imagem ${i + 1}">${mini(m, i, 'c')}</button>`).join('')}</div></fieldset>
        <fieldset><legend>Versões</legend><div class="quatro">${Object.keys(NV).map(k => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${mini(m, e.i, k)}<small class="t-${k}">${NV[k]}</small></button>`).join('')}</div></fieldset>
        ${ehTime ? '' : `<fieldset><legend>Nome na figurinha</legend><div class="nomes">${[['jogador', m.quem], ['clube', T[m.c][0]]].map(([q, r]) => `<button type="button" data-nome="${q}" aria-pressed="${q === e.nome}">${r}</button>`).join('')}</div></fieldset>`}
        <p class="ap-pe">Imagem: ${o.cr}, no YouTube. <a href="https://www.youtube.com/watch?v=${o.v}" target="_blank" rel="noopener">Ver o vídeo</a></p></div></div>`
      : `<div class="ficha-ap"><h2>${m.tt}</h2><p>${m.tx}</p><p class="alerta">Nenhuma imagem deste jogo ficou boa o bastante. Ela fica fora até aparecer uma melhor.</p><div class="decide"><button type="button" class="nao-bt" data-d="nao">Deixar fora</button></div></div>`}
      ${feitas === M.length && (!NOAR || mudou) ? (k => `<div class="fecho"><h2>Tudo decidido</h2><p>${k ? `${k} ${k > 1 ? 'figurinhas entram' : 'figurinha entra'} nos pacotes assim que você confirmar.${NOAR ? '' : ' Elas ficam até a próxima rodada entrar, e por sete dias no mínimo.'}` : 'Você deixou todas fora. Aprove pelo menos uma para a rodada entrar no álbum.'}</p>${k ? `<button type="button" class="bt" data-vaiaoar>${NOAR ? 'Atualizar o álbum' : `Colocar ${k} no álbum`}</button>` : ''}</div>`)(M.filter(q => est(q).d === 'ok').length) : ''}</section>`;
    pinta(app); $('.fila [aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const zf = $('.zf'), z = zf && $('.fig', zf); if (zf) { zf.onpointermove = q => { zf.classList.add('mao'); const b = zf.getBoundingClientRect(); z.style.cssText = `--rx:${(.5 - (q.clientY - b.top) / b.height) * 22}deg;--ry:${((q.clientX - b.left) / b.width - .5) * 26}deg`; }; zf.onpointerleave = () => { zf.classList.remove('mao'); z.style.cssText = ''; }; }
  }
  app.onclick = async q => {
    const b = q.target.closest('button'); if (!b) return; const m = M[n], e = est(m), d = b.dataset;
    if ('vaiaoar' in d) { b.disabled = true; clearTimeout(guT); try { const r = await guarda(true); NOAR = true; mudou = false; RS.find(z => z.r === RODADA).publicada = true; tela(); scrollTo(0, 0); aviso(`${r.noAlbum} figurinhas da rodada ${RODADA} estão nos pacotes.`); } catch (x) { b.disabled = false; aviso(x.message); } return; }
    if (d.op || d.nome || d.d) mudou = true;
    if (d.vai) n = +d.vai; else if (d.op) { e.i = +d.op; e.d = ''; e.nome = 'clube'; } else if (d.v) v = d.v; else if (d.nome) e.nome = d.nome;
    else if (d.d) { e.d = d.d; const p = M.findIndex((x, i) => i > n && !est(x).d), g = p < 0 ? M.findIndex(x => !est(x).d) : p; if (g >= 0) n = g; }
    if (!d.vai && !d.v) salva(); const y = scrollY; tela(); scrollTo(0, y);
  };
  tela(); window.PRONTO = 1;
})();
