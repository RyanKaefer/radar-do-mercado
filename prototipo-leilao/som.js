// Sons feitos na hora, sem arquivo. Ligam só depois do primeiro toque (regra dos navegadores).
let ctx, geral, ligado = true;
try { ligado = localStorage.getItem('chapeu-som') !== '0'; } catch {}
export const somLigado = () => ligado;
export function alternaSom() { ligado = !ligado; try { localStorage.setItem('chapeu-som', ligado ? '1' : '0'); } catch {} return ligado; }
export function acorda() { if (!ctx) { try { ctx = new AudioContext(); geral = ctx.createGain(); geral.gain.value = .5; geral.connect(ctx.destination); } catch { return; } } if (ctx.state === 'suspended') ctx.resume(); }

function nota(f, t = 0, dur = .12, vol = .2, tipo = 'triangle', ate) {
  const o = ctx.createOscillator(), g = ctx.createGain(), i = ctx.currentTime + t;
  o.type = tipo; o.frequency.setValueAtTime(f, i); if (ate) o.frequency.exponentialRampToValueAtTime(ate, i + dur);
  g.gain.setValueAtTime(vol, i); g.gain.exponentialRampToValueAtTime(.0001, i + dur);
  o.connect(g).connect(geral); o.start(i); o.stop(i + dur + .02);
}
function ruido(t = 0, dur = .2, vol = .2, f = 1200, q = .8, ate) {
  const n = ctx.sampleRate * dur | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), i = ctx.currentTime + t;
  s.buffer = b; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f, i); if (ate) bp.frequency.exponentialRampToValueAtTime(ate, i + dur);
  g.gain.setValueAtTime(.0001, i); g.gain.linearRampToValueAtTime(vol, i + dur * .15); g.gain.exponentialRampToValueAtTime(.0001, i + dur);
  s.connect(bp).connect(g).connect(geral); s.start(i);
}
const martelo = t => { nota(190, t, .09, .5, 'square', 70); ruido(t, .07, .5, 900); };
// som gravado do pé na bola
let chute = null, pedido = false, ultimo = 0;
export function preparaChute() { if (pedido || !ctx) return; pedido = true; fetch(new URL('sons/chute.wav', import.meta.url)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(b => ctx.decodeAudioData(b)).then(b => (chute = b)).catch(() => { pedido = false; }); }
export function bateBola(forca) {
  if (!ligado || !ctx || !chute || ctx.currentTime - ultimo < .07) return; ultimo = ctx.currentTime;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = chute; s.playbackRate.value = (forca < 1 ? 1.08 : .97) + Math.random() * .06; g.gain.value = forca * 1.6; s.connect(g).connect(geral); s.start();
}
const SONS = {
  lance: () => nota(520, 0, .07, .12), meu: () => { nota(660, 0, .08, .18); nota(880, .06, .1, .18); },
  lote: () => ruido(0, .22, .14, 600, 1, 2400), surpresa: () => [392, 494, 587, 784].forEach((f, i) => nota(f, i * .09, .22, .16)),
  tique: () => nota(1100, 0, .04, .09, 'square'), martelo: () => { martelo(0); martelo(.17); },
  ganhei: () => { martelo(0); martelo(.17); [523, 659, 784].forEach((f, i) => nota(f, .3 + i * .08, .25, .18)); },
  chapeu: () => { ruido(0, .45, .5, 300, 1.2, 3200); nota(880, .42, .3, .25, 'sawtooth', 220); martelo(.5); },
  envelope: () => ruido(0, .12, .25, 2600), nada: () => nota(220, 0, .3, .14, 'sine', 130),
  apito: () => { nota(2300, 0, .16, .12, 'square'); nota(2350, .2, .3, .12, 'square'); },
  ataque: () => ruido(0, 2.8, .2, 420, .5, 900), quase: () => ruido(0, 1, .34, 700, .6, 340),
  habil: () => { [659, 880, 1109, 1319, 1760].forEach((f, i) => nota(f, i * .06, .22, .13)); },
  impedido: () => { nota(2300, 0, .34, .13, 'square'); ruido(.1, .8, .22, 600, .6, 340); }, var: () => { ruido(0, 1.1, .4, 700, .5, 1000); [880, 880].forEach((f, i) => nota(f, .55 + i * .16, .09, .15, 'sine')); },
  anulado: () => { nota(2300, 0, .16, .12, 'square'); nota(2350, .2, .3, .12, 'square'); ruido(.1, 1, .3, 600, .6, 300); },
  trava: () => nota(1320, 0, .06, .16, 'square'), trave: () => { nota(410, 0, .5, .35, 'triangle', 380); nota(1130, 0, .25, .14, 'sine'); ruido(0, .06, .4, 1800); },
  gol: () => { ruido(0, 1.5, .55, 700, .5, 1100); [392, 523, 659, 784].forEach((f, i) => nota(f, i * .07, .3, .16)); },
  sofri: () => { ruido(0, .7, .25, 420, .6); nota(300, 0, .4, .14, 'sine', 160); },
  campeao: () => { [523, 523, 523, 698, 880, 784, 698, 880, 1047].forEach((f, i) => nota(f, i * .15, .3, .2)); ruido(0, 2.5, .5, 800, .5); }
};
export function toca(n) { if (ligado && ctx && SONS[n]) try { SONS[n](); } catch {} }
