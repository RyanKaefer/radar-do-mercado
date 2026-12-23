// Sons feitos na hora pelo navegador, sem arquivo de áudio.
window.SOM = (() => {
  let c, on = true, rui; const ac = () => { if (!on) return null; try { c ||= new AudioContext(); if (c.state === 'suspended') c.resume(); } catch { return null; } if (!rui) { rui = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = rui.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return c; };
  const nota = (f, t = 0, d = .2, v = .12, tp = 'triangle', f2) => { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), n = a.currentTime + t; o.type = tp; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0008, n + d); o.connect(g).connect(a.destination); o.start(n); o.stop(n + d + .02); };
  const chia = (t, d, v, f, q = 1, f2) => { const a = ac(); if (!a) return; const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), n = a.currentTime + t; s.buffer = rui; b.type = 'bandpass'; b.frequency.setValueAtTime(f, n); if (f2) b.frequency.exponentialRampToValueAtTime(f2, n + d); b.Q.value = q; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + d); s.connect(b).connect(g).connect(a.destination); s.start(n, Math.random() * .5, d + .02); };
  return {
    liga(v) { on = v; }, rasga: v => chia(0, .07, .1 + v * .16, 2600 + v * 2600, .8), abriu() { chia(0, .4, .4, 5200, .6, 900); nota(90, 0, .35, .3, 'sine', 42); },
    vira() { chia(0, .13, .16, 1500, .8, 4200); }, nova() { nota(660, .02, .16); nota(990, .1, .28); }, repetida() { nota(300, .02, .14, .07); },
    tique: k => nota(420 + k * 620, 0, .05, .06, 'square'), especial() { nota(70, 0, .8, .4, 'sine', 36); chia(0, .9, .26, 6500, .5, 1200); [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, .06 + i * .075, .75, .11)); },
    cola() { chia(0, .07, .45, 700, .7, 240); nota(150, 0, .11, .3, 'sine', 60); }, completa() { [392, 523, 659, 784, 1047].forEach((f, i) => nota(f, i * .11, .6, .13)); },
  };
})();
