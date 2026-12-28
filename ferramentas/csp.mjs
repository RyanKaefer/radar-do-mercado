// Trava de segurança das páginas (Content-Security-Policy). Roda na publicação (.github/workflows/pages.yml),
// sobre a cópia que vai ao ar: node ferramentas/csp.mjs _site
// O navegador passa a rodar só os scripts que estavam na página na hora de publicar (conferidos por hash).
// Se um texto de fora trouxer código escondido, ele aparece na tela no máximo como texto e não roda.
// Site novo que as páginas passem a usar (fonte, imagem, API) precisa entrar na lista abaixo.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const API = process.env.API_SITE || 'https://api.radardobrasileirao.com.br';

// Contador de visitas do Cloudflare. Ele mesmo põe o programa nas páginas; sem isto aqui, a trava barra.
const VISITAS = 'https://static.cloudflareinsights.com';

// As figurinhas usam quadros que o próprio YouTube serve.
const IMAGENS = {'figurinhas/index.html': ['https://i.ytimg.com'], 'figurinhas/aprovar.html': ['https://i.ytimg.com']};
// O vídeo das boas-vindas (boas-vindas/) é baixado pelo site e tocado da memória.
const VIDEOS = {'index.html': 'blob:'};
// O Leilão do Brasileirão desenha a partida com o three.js (só esta versão, só deste endereço) e mostra a imagem da noite feita na hora.
const TRES = {'leilao/index.html': 'https://cdn.jsdelivr.net/npm/three@0.185.0/build/'};
export const PAGINAS = ['leilao/index.html', 'index.html', 'privacidade.html', 'termos.html', 'socio/index.html', ...Object.keys(IMAGENS)];

export function comTrava(html, pagina = '') {
  if (/http-equiv=["']?Content-Security-Policy/i.test(html)) throw new Error('a página já tem a trava');
  // o navegador lê o arquivo com quebras de linha normalizadas; o hash precisa ser do mesmo texto
  html = html.replace(/\r\n?/g, '\n');
  const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const regras = [
    "default-src 'none'",
    `script-src 'self' https://accounts.google.com/gsi/client ${VISITAS} ${TRES[pagina] || ''} ${hashes.join(' ')}`.replace(/ +/g, ' ').trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
    'font-src https://fonts.gstatic.com',
    ["img-src 'self' data:", ...(IMAGENS[pagina] || []), ...(TRES[pagina] ? ['blob:'] : [])].join(' '),
    `connect-src 'self' ${API} https://accounts.google.com/gsi/ https://cloudflareinsights.com`,
    ...(VIDEOS[pagina] ? [`media-src ${VIDEOS[pagina]}`] : []),
    'frame-src https://accounts.google.com/gsi/',
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'"
  ].join('; ');
  const meta = `<meta http-equiv="Content-Security-Policy" content="${regras}">\n<meta name="referrer" content="strict-origin-when-cross-origin">\n`;
  const pos = html.search(/<meta charset[^>]*>/i);
  if (pos < 0) throw new Error('não achei <meta charset> na página');
  const fim = html.indexOf('>', pos) + 1;
  return html.slice(0, fim) + '\n' + meta + html.slice(fim).replace(/^\n/, '');
}

const pasta = process.argv[2];
if (pasta && import.meta.url === pathToFileURL(process.argv[1]).href) for (const f of PAGINAS) {
  const arq = path.join(pasta, f);
  fs.writeFileSync(arq, comTrava(fs.readFileSync(arq, 'utf8'), f));
  console.log('trava aplicada em', f);
}
