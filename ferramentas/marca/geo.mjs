// Geometria da marca Radar do Mercado: letras desenhadas a partir de barras e arcos (o "arco de radar").
// Tudo vira contornos fechados em sentido horário, então várias peças da mesma cor viram um único <path>.
const D2R = Math.PI / 180;
const f = n => +n.toFixed(2);

function arc(cx, cy, r, a0, a1) {
  const out = [], n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 90 - 1e-9)), da = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    const s = (a0 + i * da) * D2R, e = (a0 + (i + 1) * da) * D2R, k = 4 / 3 * Math.tan((e - s) / 4);
    const p0 = [cx + r * Math.cos(s), cy + r * Math.sin(s)], p3 = [cx + r * Math.cos(e), cy + r * Math.sin(e)];
    out.push(['C', [p0[0] - k * r * Math.sin(s), p0[1] + k * r * Math.cos(s)], [p3[0] + k * r * Math.sin(e), p3[1] - k * r * Math.cos(e)], p3]);
  }
  return out;
}
const at = (cx, cy, r, a) => [cx + r * Math.cos(a * D2R), cy + r * Math.sin(a * D2R)];

export function ring(cx, cy, ro, ri, a0, a1) {
  return { start: at(cx, cy, ro, a0), segs: [...arc(cx, cy, ro, a0, a1), ['L', at(cx, cy, ri, a1)], ...arc(cx, cy, ri, a1, a0)] };
}
export function disc(cx, cy, r) { return { start: at(cx, cy, r, 0), segs: arc(cx, cy, r, 0, 360) }; }
export function poly(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  if (a < 0) pts = [...pts].reverse();
  return { start: pts[0], segs: pts.slice(1).map(p => ['L', p]) };
}
export const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

export function toD(contours, T = p => p) {
  return contours.map(c => {
    const P = p => T(p).map(f).join(' ');
    return 'M' + P(c.start) + c.segs.map(s => s[0] === 'L' ? 'L' + P(s[1]) : 'C' + P(s[1]) + ' ' + P(s[2]) + ' ' + P(s[3])).join('') + 'Z';
  }).join('');
}
export const bbox = (contours, T = p => p) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const c of contours) for (const p of [c.start, ...c.segs.flatMap(s => s.slice(1))]) {
    const [x, y] = T(p); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
};

// ---------- letras ----------
// cada letra: (x, H, t) -> { w, ink:[contornos], acc:[contornos] }
const o = 0.6; // sobreposição entre peças para não aparecer emenda
export const G = {
  R(x, H, t, W = H * 0.6, opt = {}) {
    const bh = opt.bh ?? H * 0.58, rb = bh / 2, cx = x + W - rb;
    const ink = [rect(x, 0, t, H), rect(x + t - o, 0, cx - x - t + 2 * o, t), rect(x + t - o, bh - t, cx - x - t + 2 * o, t), ring(cx, rb, rb, rb - t, -90, 90)];
    const lt = opt.leg ?? 1.08;
    ink.push(poly([[cx - t * 0.55, bh - t * 0.5], [cx + t * 0.55, bh - t * 0.5], [x + W, H], [x + W - t * lt, H]]));
    const acc = [];
    if (opt.blip) acc.push(disc(cx, rb, opt.blip));
    if (opt.waves) for (const [gap, th, a0, a1] of opt.waves) acc.push(ring(cx, rb, rb + gap + th, rb + gap, a0, a1));
    return { w: W, ink, acc, cx, cy: rb, rb };
  },
  A(x, H, t, W = H * 0.58, opt = {}) {
    const ink = [];
    if (opt.flat) {
      const top = W * 0.42, yb = H * 0.6;
      ink.push(poly([[x + (W - top) / 2, 0], [x + (W + top) / 2, 0], [x + W, H], [x + W - t * 1.05, H], [x + (W + top) / 2 - t * 0.55, t * 0.9], [x + (W - top) / 2 + t * 0.55, t * 0.9], [x + t * 1.05, H], [x, H]]));
      const sl = (W - top) / 2 / H, xl = x + sl * yb, xr = x + W - sl * yb;
      ink.push(rect(xl + t * 0.6, yb, xr - xl - t * 1.2, t * 0.8));
    } else {
      const r = W / 2;
      ink.push(ring(x + r, r, r, r - t, 180, 360), rect(x, r - o, t, H - r + o), rect(x + W - t, r - o, t, H - r + o));
      const yb = opt.bar ?? H * 0.57;
      ink.push(rect(x + t - o, yb, W - 2 * t + 2 * o, t * 0.82));
    }
    return { w: W, ink, acc: [] };
  },
  D(x, H, t, W = H * 0.6, opt = {}) {
    const r = opt.r ?? W * 0.5;
    const ink = [rect(x, 0, t, H), rect(x + t - o, 0, W - r - t + 2 * o, t), rect(x + t - o, H - t, W - r - t + 2 * o, t),
      ring(x + W - r, r, r, r - t, -90, 0), rect(x + W - t, r - o, t, H - 2 * r + 2 * o), ring(x + W - r, H - r, r, r - t, 0, 90)];
    const acc = opt.blip ? [disc(x + t + (W - 2 * t) / 2, H / 2, opt.blip)] : [];
    return { w: W, ink, acc };
  },
  O(x, H, t, W = H * 0.6) {
    const r = W / 2;
    return { w: W, acc: [], ink: [ring(x + r, r, r, r - t, 180, 360), rect(x, r - o, t, H - 2 * r + 2 * o), rect(x + W - t, r - o, t, H - 2 * r + 2 * o), ring(x + r, H - r, r, r - t, 0, 180)] };
  },
  C(x, H, t, W = H * 0.58) {
    const r = W / 2;
    return { w: W, acc: [], ink: [ring(x + r, r, r, r - t, 180, 330), rect(x, r - o, t, H - 2 * r + 2 * o), ring(x + r, H - r, r, r - t, 30, 180)] };
  },
  E(x, H, t, W = H * 0.5) {
    return { w: W, acc: [], ink: [rect(x, 0, t, H), rect(x, 0, W, t), rect(x, (H - t * 0.92) / 2, W * 0.86, t * 0.92), rect(x, H - t, W, t)] };
  },
  M(x, H, t, W = H * 0.74) {
    const vy = H * 0.7, d = t * 0.62;
    return { w: W, acc: [], ink: [rect(x, 0, t, H), rect(x + W - t, 0, t, H),
      poly([[x, 0], [x + t * 1.15, 0], [x + W / 2 + d, vy], [x + W / 2 - d, vy]]),
      poly([[x + W - t * 1.15, 0], [x + W, 0], [x + W / 2 + d, vy], [x + W / 2 - d, vy]])] };
  },
  B(x, H, t, W = H * 0.58) {
    const b = t * 0.78;                                   // barras horizontais mais finas que a haste, para o B respirar
    const ht = H * 0.47, rt = ht / 2, ct = x + W * 0.92 - rt;   // bojo de cima um pouco mais estreito
    const hb = H - ht + b, rb = hb / 2, cb = x + W - rb;
    return { w: W, acc: [], ink: [rect(x, 0, t, H),
      rect(x + t - o, 0, ct - x - t + 2 * o, b), rect(x + t - o, ht - b, Math.max(ct, cb) - x - t + 2 * o, b), ring(ct, rt, rt, rt - b, -90, 90),
      rect(x + t - o, H - b, cb - x - t + 2 * o, b), ring(cb, H - rb, rb, rb - b, -90, 90)] };
  },
  S(x, H, t, W) {
    const a = (H / 2 + t / 2) / 2; W = W ?? 2 * a; const c = x + W / 2, sx = W / (2 * a);
    // dois laços de círculo que se encontram no meio; sx achata se a largura pedir
    const up = ring(c, a, a, a - t, 90, 335), lo = ring(c, H - a, a, a - t, -90, 155);
    const fx = cn => ({ start: [c + (cn.start[0] - c) * sx, cn.start[1]], segs: cn.segs.map(s => [s[0], ...s.slice(1).map(p => [c + (p[0] - c) * sx, p[1]])]) });
    return { w: W, acc: [], ink: [fx(up), fx(lo)] };
  },
  I(x, H, t) { return { w: t, acc: [], ink: [rect(x, 0, t, H)] }; },
  L(x, H, t, W = H * 0.46) { return { w: W, acc: [], ink: [rect(x, 0, t, H), rect(x, H - t, W, t)] }; },
  'Ã'(x, H, t, W, opt = {}) {
    const g = G.A(x, H, t, W, opt);
    // til: onda grossa acima da letra
    const tw = g.w * 0.86, amp = H * 0.055, th = t * 0.82, yc = -H * 0.1 - amp - th / 2, x0 = x + (g.w - tw) / 2, n = 24;
    const top = [], bot = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, X = x0 + u * tw, Y = yc - amp * Math.sin(2 * Math.PI * u);
      const dy = -amp * 2 * Math.PI * Math.cos(2 * Math.PI * u) / tw, L = Math.hypot(1, dy), nx = -dy / L * th / 2, ny = 1 / L * th / 2;
      top.push([X - nx, Y - ny]); bot.push([X + nx, Y + ny]);
    }
    g.ink.push(poly([...top, ...bot.reverse()]));
    return g;
  },
  ' '(x, H) { return { w: H * 0.28, ink: [], acc: [] }; },
};

// palavra com tracking; widths/opts por letra opcionais
export function word(str, H, t, { track = 0, x = 0, per = {} } = {}) {
  const ink = [], acc = []; let cx = x; const glyphs = [];
  [...str].forEach((ch, i) => {
    const p = per[i] || {};
    const g = G[ch](cx, H, t, p.W, p);
    ink.push(...g.ink); acc.push(...g.acc); glyphs.push({ ch, x: cx, ...g });
    cx += g.w + (i < str.length - 1 ? track : 0);
  });
  return { ink, acc, w: cx - x, glyphs };
}

export const skew = (deg, H) => { const k = Math.tan(deg * D2R); return p => [p[0] + (H - p[1]) * k, p[1]]; };
export const move = (dx, dy, s = 1, T = p => p) => p => { const q = T(p); return [q[0] * s + dx, q[1] * s + dy]; };
