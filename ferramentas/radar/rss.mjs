// Leitura de feeds RSS/Atom sem dependências.
export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export async function baixar(url, { ms = 20000 } = {}) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'pt-BR,pt;q=0.9' }, signal: c.signal, redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(t); }
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const ACENTO = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' };
export function texto(s) {
  if (!s) return '';
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z])(acute|grave|circ|tilde|uml|cedil);/gi, (_, l, a) => (l + ACENTO[a.toLowerCase()]).normalize('NFC'))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

function campo(bloco, nome) {
  const re = new RegExp('<' + nome + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + nome + '>', 'i');
  const m = bloco.match(re);
  return m ? m[1] : '';
}
function atributo(bloco, nome, attr) {
  const re = new RegExp('<' + nome + '\\s[^>]*?' + attr + '="([^"]+)"', 'i');
  const m = bloco.match(re);
  return m ? texto(m[1]) : '';
}

/** Link http(s) já no formato seguro (aspas e espaços viram %22 e %20), porque ele vai para o HTML do site. Vazio se não serve. */
export function linkSeguro(u) {
  try { const l = new URL(u); return /^https?:$/.test(l.protocol) && !l.username ? l.href.replace(/'/g, '%27') : ''; } catch { return ''; }
}

/** Devolve [{titulo, link, data(ms), resumo, fonteNome, fonteUrl, imagem}] */
export function lerFeed(xml) {
  const blocos = [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].map(m => m[0]);
  return blocos.map(b => {
    let link = texto(campo(b, 'link')) || atributo(b, 'link', 'href');
    // O Bing embrulha o endereço real em um parâmetro "url="
    const mb = link.match(/[?&]url=([^&]+)/);
    if (/bing\.com\/news\/apiclick/i.test(link) && mb) link = decodeURIComponent(mb[1]);
    link = linkSeguro(link);
    const d = Date.parse(texto(campo(b, 'pubDate') || campo(b, 'published') || campo(b, 'updated') || campo(b, 'dc:date')));
    return {
      titulo: texto(campo(b, 'title')),
      link,
      data: Number.isFinite(d) ? d : null,
      resumo: texto(campo(b, 'description') || campo(b, 'summary')).slice(0, 600),
      fonteNome: texto(campo(b, 'source') || campo(b, 'News:Source')),
      fonteUrl: atributo(b, 'source', 'url'),
      imagem: atributo(b, 'media:content', 'url') || atributo(b, 'enclosure', 'url') || texto(campo(b, 'News:Image')),
    };
  }).filter(i => i.titulo && i.link);
}
