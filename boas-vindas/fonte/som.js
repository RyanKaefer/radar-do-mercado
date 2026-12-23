// Som da cinematic: efeitos gravados, juntos em sons.mp3 (feito por video-comercial/fonte/cinematic-som/cortes.py). Tempo em batidas de 126 bpm.
const B = 60 / 126;
// onde cada som está em sons.mp3: [início, duração, ponto forte], em segundos
const T = {"amassa":[0.0,0.73,0.0],"rasgo":[0.81,0.93,0.0],"chega":[1.82,1.08,0.0],"v1":[2.98,0.91,0.44],"v2":[3.97,0.85,0.29],"v3":[4.9,0.86,0.38],"sobe":[5.84,1.86,1.83],"b1":[7.78,2.118,0.0],"b2":[9.978,2.228,0.0],"b3":[12.286,2.203,0.0],"bate":[14.569,1.083,0.0],"entra":[15.732,2.563,0.0],"luz":[18.375,3.1,0.226],"fundo":[21.555,5.2,0.0],"cresce":[26.835,4.3,1.6],"grito1":[31.215,5.4,0.6],"grito2":[36.695,2.72,1.2],"grito3":[39.495,4.4,0.9],"berro":[43.975,2.3,0.7],"p1":[46.355,0.346,0.006],"p2":[46.781,0.346,0.006],"p3":[47.207,0.346,0.006]};

// Marca todos os sons a partir do instante z (início da cinematic). C pode ser o som da página ou um de teste, que só calcula.
export function agenda(C, saida, buf, z, cortes, jog) {
  const m = C.createGain(), cp = C.createDynamicsCompressor(); m.gain.value = .6; cp.threshold.value = -10; cp.knee.value = 8; cp.ratio.value = 6; cp.attack.value = .004; cp.release.value = .16; m.connect(cp).connect(saida);
  // s = segundo em que o ponto forte do som cai; ligado no meio da cena, entra de onde deveria estar
  const p = (nome, s, vol, { vel = 1, lado = 0, filtro } = {}) => {
    const [ini, dur, forte] = T[nome], t = z + s - forte / vel, ja = Math.max(0, C.currentTime - t); if (ja * vel >= dur - .05) return;
    const n = C.createBufferSource(), g = C.createGain(); n.buffer = buf; n.playbackRate.value = vel; g.gain.setValueAtTime(ja ? .0001 : vol, t + ja); if (ja) g.gain.linearRampToValueAtTime(vol, t + ja + .08);
    let fim = n; if (filtro) { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.setValueAtTime(filtro[0], t + ja); f.frequency.exponentialRampToValueAtTime(filtro[1], t + dur / vel); fim = n.connect(f); }
    if (lado && C.createStereoPanner) { const l = C.createStereoPanner(); l.pan.value = lado; fim = fim.connect(l); } fim.connect(g).connect(m); n.start(t + ja, ini + ja * vel, dur - ja * vel);
  };
  const fim = cortes[cortes.length - 1] * B, pistas = cortes.slice(1, jog ? -2 : -1).map(k => k * B), ent = jog ? cortes[cortes.length - 2] * B : 0, p0 = pistas[0] ?? fim;
  // o pacote chega, treme, rasga e a luz engole a tela
  p('chega', 0, .5); p('amassa', 1.7 * B, .42); p('rasgo', 3.1 * B, .6); p('sobe', p0, .6);
  // cada pista: pancada no corte, batida menor quando a palavra cai e o vento que leva para a próxima
  pistas.forEach((s, i) => { p(['b1', 'b2', 'b3'][i % 3], s, 1.15); p('bate', s + .95 * B, .42, { vel: 1.15 }); p(['v1', 'v2', 'v3'][i % 3], s + 2.8 * B, .42, { lado: i % 2 ? .3 : -.3 }); });
  if (jog) {
    p('fundo', ent - 4.5, .3, { filtro: [300, 1500] }); // torcida abafada, como de dentro do túnel
    p('entra', ent, .95); [.72, 1.37, 2.02].forEach((s, i) => p('p' + (i + 1), ent + s, .8, { vel: .86, lado: i % 2 ? .12 : -.12 })); // os passos caem junto com o pé do vídeo
    p('luz', ent + 2.5 * B, 1); p('cresce', ent + 3.6 * B, .36);
  } else p('cresce', fim - .3 * B, .36);
  // a carta estoura e a torcida grita: várias gravações juntas, espalhadas de um lado ao outro, que somem aos poucos
  p('v2', fim + .7 * B, .5); p('entra', fim + 1 * B, 1); p('berro', fim + 1.4 * B, .45); p('grito2', fim + 2 * B, .42, { lado: .1 }); p('grito1', fim + 1.7 * B, .48, { lado: -.45 }); p('grito3', fim + 1.9 * B, .4, { lado: .5 }); p('bate', fim + 3.9 * B, .4, { vel: 1.1 });
}

export function trilha(audio, sons) {
  const C = audio && audio.state !== 'closed' ? audio : new (window.AudioContext || window.webkitAudioContext)(); let g = null, vez = 0;
  const buf = Promise.resolve(sons).then(b => b && C.decodeAudioData(b.slice(0))).catch(() => null);
  return {
    // o navegador só libera som depois de um toque na página; se ele barrar, a cena segue muda e o botão continua lá
    libera: () => Promise.race([Promise.all([C.resume().catch(() => {}), buf]), new Promise(r => setTimeout(r, 400))]).then(() => C.state === 'running'),
    fecha() { this.para(.16); setTimeout(() => C.close().catch(() => {}), 1100); },
    para(t = .06) { vez++; if (g) { const v = g; g = null; v.gain.cancelScheduledValues(C.currentTime); v.gain.setTargetAtTime(0, C.currentTime, t); setTimeout(() => v.disconnect(), 1000); } },
    async liga(tempo, cortes, jog) { // tempo = performance.now() em que a cinematic começou
      this.para(); const eu = vez; C.resume(); const b = await buf; if (!b || eu !== vez) return;
      const s = g = C.createGain(); s.connect(C.destination); agenda(C, s, b, C.currentTime - (performance.now() - tempo) / 1000 + .02, cortes, jog);
    }
  };
}
