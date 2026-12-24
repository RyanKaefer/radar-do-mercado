// Testes de segurança das páginas: node ferramentas/teste-seguranca.mjs (roda antes de cada publicação)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {lerFeed, linkSeguro} from './radar/rss.mjs';
import {lerSite} from './radar/site.mjs';
import {PAGINAS, comTrava} from './csp.mjs';

const mau = 'https://ge.globo.com/m?" onmouseover="alert(1)';
// 1. O coletor limpa o link que vem no feed.
const [i] = lerFeed(`<item><title>Vasco contrata Fulano</title><link>${mau.replace(/"/g, '&quot;')}</link></item>`);
assert.ok(i.link.startsWith('https://ge.globo.com/m?%22') && !/["<>\s]/.test(i.link), i.link);
assert.equal(linkSeguro('javascript:alert(1)'), '');
assert.equal(linkSeguro('https://ge.globo.com/a-b,c.html?x=1&y=2'), 'https://ge.globo.com/a-b,c.html?x=1&y=2');
// 2. O site limpa de novo o que está em dados/, venha de onde vier.
const agora = Date.UTC(2026, 11, 21), alvo = {k: 'zzz', p: 'Fulano <img src=x onerror=alert(1)>', pos: 'Atacante', fr: 'fla', to: 'vas'};
const d = lerSite({now: agora, fontes: {}, fora: {}, fotos: {zzz: ['"><script>', 'x', 'javascript:alert(1)']},
  neg: [{id: 'zzz>vas', k: 'zzz', to: 'vas', novo: alvo, src: [{h: 'ge.globo.com', d: agora, st: 1, t: '<b>oi</b> "x"', u: mau}]}]});
const r = d.R.find(x => x.k === 'zzz');
assert.ok(!/[<"]/.test(r.p + r.src[0].t + r.src[0].u + d.PH.zzz.join('')), JSON.stringify([r.p, r.src, d.PH.zzz]));
assert.equal(d.PH.zzz[2], '#');
// 3. Os dados de verdade continuam iguais depois da limpeza.
const auto = JSON.parse(fs.readFileSync(new URL('../dados/radar-auto.json', import.meta.url), 'utf8')), real = lerSite(auto);
assert.ok(real.R.length > 20 && real.R.every(x => !/[<"]/.test(x.p)));
// 4. A trava libera exatamente os scripts da página, e o script principal é válido.
for (const f of PAGINAS) {
  const html = comTrava(fs.readFileSync(new URL('../' + f.replace(/^(figurinhas|socio)\//, 'prototipo-$1/'), import.meta.url), 'utf8'), f);
  const regra = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.ok(!/script-src[^;]*unsafe/.test(regra));
  assert.equal(regra.includes('i.ytimg.com'), f.startsWith('figurinhas/'), f + ': só as figurinhas usam imagens do YouTube');
  assert.equal((regra.match(/media-src ([^;]+)/) || [])[1], f === 'index.html' ? 'blob:' : undefined, f + ': só o site principal toca vídeo, e só da memória');
  for (const m of html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    new vm.Script(m[1]);
    assert.ok(regra.includes(createHash('sha256').update(m[1]).digest('base64')));
  }
  assert.ok(!/<[a-z][^>]*\son[a-z]+=/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, '')), f + ': evento escrito no HTML não roda com a trava');
}
console.log('Segurança das páginas: tudo certo.');
