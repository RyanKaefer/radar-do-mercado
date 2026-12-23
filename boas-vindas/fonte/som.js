// Trilha própria, feita na hora pelo navegador (nenhuma música de terceiros). Tempo em batidas de 126 bpm.
const B = 60 / 126;
export function trilha(audio) {
  const C = audio && audio.state !== 'closed' ? audio : new (window.AudioContext || window.webkitAudioContext)(); let g = null;
  const ru = (() => { const b = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  return {
    // o navegador só libera som depois de um toque na página; se ele barrar, a cena segue muda e o botão continua lá
    libera: () => Promise.race([C.resume().catch(() => {}), new Promise(r => setTimeout(r, 250))]).then(() => C.state === 'running'),
    fecha() { this.para(); setTimeout(() => C.close().catch(() => {}), 450); },
    para() { if (g) { const v = g; g = null; v.gain.cancelScheduledValues(C.currentTime); v.gain.setTargetAtTime(0, C.currentTime, .06); setTimeout(() => v.disconnect(), 400); } },
    liga(pos, cortes, jog) {
      this.para(); C.resume(); const m = g = C.createGain(), cp = C.createDynamicsCompressor(), z = C.currentTime + .03 - pos; m.gain.value = .55; m.connect(cp).connect(C.destination);
      const em = (k, dur, f) => { const t = z + k * B; if (t < C.currentTime) return; const v = C.createGain(); v.connect(m); f(t, v, t + dur); };
      const tom = (k, tipo, f0, f1, dur, vol) => em(k, dur, (t, v, x) => { const o = C.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, x); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + .008); v.gain.exponentialRampToValueAtTime(.0001, x); o.connect(v); o.start(t); o.stop(x); });
      const sopro = (k, dur, f0, f1, vol, sobe) => em(k, dur, (t, v, x) => { const s = C.createBufferSource(), f = C.createBiquadFilter(); s.buffer = ru; s.loop = true; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, x); v.gain.setValueAtTime(sobe ? .0001 : vol, t); v.gain.exponentialRampToValueAtTime(sobe ? vol : .0001, x); s.connect(f).connect(v); s.start(t); s.stop(x); });
      const bumbo = (k, vol) => tom(k, 'sine', 150, 42, .32, vol), acorde = (k, ns, dur, vol) => ns.forEach(n => { const f = 440 * 2 ** ((n - 69) / 12); tom(k, 'sawtooth', f, f, dur, vol); });
      const fim = cortes[cortes.length - 1], pistas = cortes.slice(1, jog ? -2 : -1), ent = jog ? cortes[cortes.length - 2] : 0, impacto = (k, v) => { tom(k, 'sine', 95, 28, 1.5, v); sopro(k, 1.2, 5000, 300, .45 * v, false); };
      sopro(0, 1.2 * B, 3000, 300, .2, false); for (let k = 0; k < 4; k++) bumbo(k, .4); for (let k = 1.75; k < 3.1; k += .25) tom(k, 'triangle', 90 + k * 25, 60, .09, .3); // chega e treme
      for (let k = 3.1; k < 4.5; k += .07) sopro(k, .035, 5200 + Math.random() * 2500, 3500, .34, false); // papel metálico rasgando
      sopro(4.3, 2.2 * B, 200, 7500, .5, true); for (const k of [5, 5.5, 5.75, 6, 6.25]) bumbo(k, .4);
      pistas.forEach((k, i) => { impacto(k, .75); const n = [57, 60, 64][i % 3]; acorde(k, [n - 12, n, n + 7], 1.3, .07); bumbo(k + 1, .6); bumbo(k + 2, .5); sopro(k + .95, .12, 7000, 3000, .3, false); sopro(k + 2.2, .8 * B, 300, 6000, .3, true); });
      if (jog) { impacto(ent, .9); acorde(ent, [33, 40, 45], 2.4, .09); for (let k = .9; k < 5; k += 1.05) { tom(ent + k, 'sine', 120, 45, .16, .5); sopro(ent + k, .05, 900, 400, .25, false); } // passos
        impacto(ent + 2.5, .8); acorde(ent + 2.5, [45, 52, 57, 61, 64], 1.4, .06); em(ent + .3, 2.6, (t, v, x) => { const s = C.createBufferSource(), f = C.createBiquadFilter(); s.buffer = ru; s.loop = true; f.type = 'bandpass'; f.frequency.value = 950; f.Q.value = .5; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(.22, x - .5); v.gain.linearRampToValueAtTime(.0001, x); s.connect(f).connect(v); s.start(t); s.stop(x); }); sopro(ent + 4, 1 * B, 300, 7000, .4, true); } // torcida subindo
      sopro(fim, 1 * B, 300, 6000, .3, true); impacto(fim + 1, 1); acorde(fim + 1, [45, 52, 57, 61, 64, 69], 2.6, .07); impacto(fim + 3.9, .6); acorde(fim + 4, [50, 57, 62, 66, 69], 2.4, .065); for (const k of [2, 3, 5, 6, 7]) bumbo(fim + k, .5);
    }
  };
}
