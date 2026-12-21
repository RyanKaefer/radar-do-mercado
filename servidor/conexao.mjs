// De quem é o pedido. O caminho no ar é: visitante → Cloudflare → Railway → este servidor.
// O Railway escreve os dois cabeçalhos usados aqui e joga fora o que o visitante tentar inventar neles:
//   X-Real-IP        o visitante (se veio pelo Cloudflare, o Railway já traz o endereço de verdade)
//   X-Forwarded-For  "quem se conectou ao Railway, endereço interno": se o primeiro é do Cloudflare, veio por lá
// CF-Connecting-IP só vale quando a conexão é mesmo do Cloudflare; de outro lugar, qualquer um pode inventar.
// Conferido no ar em 21/12/2026.

import {BlockList, isIP} from 'node:net';

// https://www.cloudflare.com/ips/ (conferido em 21/12/2026)
const FAIXAS = `173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18
190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14
172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32
2a06:98c0::/29 2c0f:f248::/32`.split(/\s+/);
const cloudflare = new BlockList();
for (const f of FAIXAS) {
  const [rede, bits] = f.split('/');
  cloudflare.addSubnet(rede, Number(bits), rede.includes(':') ? 'ipv6' : 'ipv4');
}

const limpo = v => String(v ?? '').trim().replace(/^::ffff:(?=\d+\.)/i, '');
export function doCloudflare(ip) {
  const v = isIP(limpo(ip));
  return v > 0 && cloudflare.check(limpo(ip), v === 6 ? 'ipv6' : 'ipv4');
}

// Uma casa ou celular com IPv6 tem trilhões de endereços com o mesmo começo (/64). Contando cada um
// separado, bastaria trocar de endereço para escapar dos limites.
export function agrupar(ip) {
  ip = limpo(ip);
  if (isIP(ip) !== 6) return ip;
  const [ini, fim] = ip.split('%')[0].toLowerCase().split('::');
  const a = ini ? ini.split(':') : [];
  const b = fim ? fim.split(':') : [];
  const partes = fim === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return partes.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

/** @returns {{ip: string, cf: boolean}} cf: o pedido passou pelo Cloudflare */
export function conexao(req, producao) {
  if (!producao) return {ip: agrupar(req.socket.remoteAddress || '?'), cf: false};
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(limpo).filter(Boolean);
  const real = limpo(req.headers['x-real-ip']) || xff.at(-1) || limpo(req.socket.remoteAddress) || '?';
  const visitante = limpo(req.headers['cf-connecting-ip']);
  if (doCloudflare(real) && isIP(visitante)) return {ip: agrupar(visitante), cf: true};
  return {ip: agrupar(real), cf: xff.length > 1 && doCloudflare(xff.at(-2))};
}
