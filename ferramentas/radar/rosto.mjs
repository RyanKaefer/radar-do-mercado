// Acha rostos numa imagem, tudo local (sem serviço de fora). Serve para duas coisas:
//  - descartar imagem que não mostra jogador (arte de escalação, estádio, escudo, alguém de costas);
//  - ajustar a foto em campo ao quadro vertical do site sem deixar o jogador de fora.
// A foto NÃO vira recorte de rosto: mantém a altura inteira da cena e só perde as sobras laterais.
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const LADO = 800;          // lado maior usado na detecção
let pronto = null;

async function preparar() {
  if (!pronto) pronto = (async () => {
    const tf = require('@tensorflow/tfjs');
    const wasm = require('@tensorflow/tfjs-backend-wasm');
    wasm.setWasmPaths(path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm')) + path.sep);
    await tf.setBackend('wasm');
    await tf.ready();
    const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js');
    await faceapi.nets.ssdMobilenetv1.loadFromDisk(path.join(path.dirname(require.resolve('@vladmandic/face-api/package.json')), 'model'));
    return { tf, faceapi };
  })();
  return pronto;
}

/** Rostos da imagem, do maior para o menor, em fração do quadro: [{x, y, w, h, confianca}] (x,y = canto de cima à esquerda). */
export async function rostos(buf) {
  const sharp = (await import('sharp')).default;
  const { tf, faceapi } = await preparar();
  const { data, info } = await sharp(buf).rotate().resize(LADO, LADO, { fit: 'inside', withoutEnlargement: true }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const t = tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3], 'int32');
  try {
    const D = await faceapi.detectAllFaces(t, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.45, maxResults: 20 }));
    return D.map(d => ({ x: d.box.x / info.width, y: d.box.y / info.height, w: d.box.width / info.width, h: d.box.height / info.height, confianca: d.score }))
      .sort((a, b) => b.w * b.h - a.w * a.h);
  } finally { t.dispose(); }
}

/**
 * Onde pôr a janela 4:5 dentro da foto. Pura (sem imagem), para dar para testar.
 * Devolve {left, top, width, height} em pixels, ou null se a foto não serve.
 * Regras: precisa de um rosto principal; a janela usa a altura inteira (foto deitada) ou a largura inteira (foto em pé)
 * e é posicionada para o rosto principal ficar dentro, com folga.
 */
export function janela(larg, alt, R, proporcao = 4 / 5) {
  const p = R[0];
  if (!p || p.h < 0.035) return null;                         // sem rosto, ou jogador longe demais para identificar
  if (R[1] && R[1].w * R[1].h >= 0.5 * p.w * p.h) return null;   // duas pessoas em destaque: não dá para saber qual é o jogador
  if (larg / alt >= proporcao) {                              // foto deitada: tira só as laterais
    const w = Math.round(alt * proporcao), cx = (p.x + p.w / 2) * larg;
    return { left: Math.round(Math.min(Math.max(cx - w / 2, 0), larg - w)), top: 0, width: w, height: alt };
  }
  const h = Math.round(larg / proporcao), cy = (p.y + p.h / 2) * alt;   // foto em pé: rosto a 1/3 do alto
  return { left: 0, top: Math.round(Math.min(Math.max(cy - h / 3, 0), alt - h)), width: larg, height: h };
}

/** O rosto toma metade ou mais da altura do quadro: é close, não mostra camisa nem cena. Serve só em último caso. */
export const fechada = (alt, R, j) => R[0].h * alt / j.height >= 0.5;

/** Enquadra a foto em campo no formato do site. Devolve {pronto: JPEG 480x600, fechada}, ou null se a imagem não mostra um jogador. */
export async function enquadrar(buf) {
  const sharp = (await import('sharp')).default;
  const base = sharp(buf).rotate();
  const m = await base.metadata();
  const [larg, alt] = (m.orientation || 1) >= 5 ? [m.height, m.width] : [m.width, m.height];
  if (!larg || !alt || alt < 300) return null;
  const R = await rostos(buf), j = janela(larg, alt, R);
  if (!j) return null;
  return { pronto: await base.extract(j).resize(480, 600, { fit: 'cover' }).jpeg({ quality: 86 }).toBuffer(), fechada: fechada(alt, R, j) };
}
