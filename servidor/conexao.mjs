// De quem é o pedido. O caminho no ar é: visitante → Cloudflare → Railway → este servidor.
// O Railway diz em X-Real-IP quem se conectou a ele. Quando é um endereço do Cloudflare, o visitante de
// verdade está em CF-Connecting-IP, que o Cloudflare sempre reescreve. Vindo de outro lugar, esse
// cabeçalho não vale nada: qualquer um pode inventar.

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
  let ip = '';
  if (producao) {
    ip = limpo(req.headers['x-real-ip']);
    if (!ip) ip = limpo(String(req.headers['x-forwarded-for'] || '').split(',').pop());
    const visitante = limpo(req.headers['cf-connecting-ip']);
    if (isIP(visitante) && doCloudflare(ip)) return {ip: agrupar(visitante), cf: true};
  }
  return {ip: agrupar(ip || req.socket.remoteAddress || '?'), cf: false};
}

// Temporário, para conferir o que o Railway entrega: só o tipo de cada endereço, nunca o endereço.
export function caminho(req) {
  const h = req.headers, visitante = limpo(h['cf-connecting-ip']);
  const tipo = v => (v = limpo(v), !v ? '-' : doCloudflare(v) ? 'cloudflare' : v === visitante ? 'visitante' : isIP(v) ? 'outro' : 'nome');
  return {real: tipo(h['x-real-ip']), xff: String(h['x-forwarded-for'] || '').split(',').map(tipo), cab: !!visitante, host: h.host, fhost: h['x-forwarded-host'],
    nomes: Object.keys(h).filter(k => /^(cf-|x-|via|cdn-|forwarded|true-)/.test(k)).sort(), socket: tipo(req.socket.remoteAddress)};
}
