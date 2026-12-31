// Páginas próprias de cada negociação e de cada clube, com título, descrição e imagem: é o que o Google lê e o que o
// WhatsApp mostra quando alguém cola o link. O site principal é uma página só, e o que vem depois do # não chega neles.
// Roda na publicação (ferramentas/montar-site.sh), com os mesmos dados que o visitante vê:
//   node ferramentas/paginas.mjs _site
// Sem código nas páginas: só texto, imagem e links. Negociação que sai do Radar cai na página 404.html.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {lerSite, RAIZ} from './radar/site.mjs';
import {comTrava} from './csp.mjs';

export const SITE = 'https://radardobrasileirao.com.br/';
const NOME = 'Radar do Brasileirão';
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const link = u => /^https?:\/\//i.test(u || '') ? e(u) : '';

/** Tudo que vai ao ar, sem escrever nada: {caminho: conteúdo}. */
export function paginas(auto) {
  const {R, C, CM, J, PH, NOW, ST, TN, SC, TETO, cl, hl, slug} = lerSite(auto);
  const dia = ms => new Intl.DateTimeFormat('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit'}).format(new Date(ms));
  const iso = ms => new Date(ms).toISOString().slice(0, 10);
  const quando = r => NOW - r.m * 60000, dos = c => R.filter(r => r.fr === c.id || r.to === c.id);
  const ordem = (a, b) => b.cf - a.cf || a.m - b.m;
  const uC = c => `/clube/${slug(c.n)}/`, uN = r => `/negociacao/${r.id}/`;
  const crest = (c, z) => `<img src="/${e(c.img)}" width="${z}" height="${z}" alt="Escudo ${e(c.n)}">`;
  const saida = {}, mapa = [];

  function pagina(caminho, {titulo, desc, imagem, corpo, noindex, data}) {
    const url = SITE + caminho.replace(/^\//, ''), foto = imagem && `/fotos/${imagem}.jpg`;
    if (!noindex) mapa.push([url, data]);
    saida[noindex ? caminho : caminho.slice(1) + 'index.html'] = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(titulo)} · ${NOME}</title>
<meta name="description" content="${e(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${NOME}">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${e(titulo)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${foto ? foto.slice(1) : 'marca/previa.jpg'}">
<meta name="twitter:card" content="${foto ? 'summary' : 'summary_large_image'}">`}
<meta name="theme-color" content="#0d0d0f">
<link rel="icon" href="/marca/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/marca/png/icone-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sofia+Sans:wght@400;600;700&family=Sofia+Sans+Extra+Condensed:wght@800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/paginas.css">
</head>
<body>
<header class="topo"><div><a class="logo" href="/"><img src="/marca-brasileirao/radar-logo-horizontal.svg" alt="${NOME}, início" height="30"></a><nav aria-label="Principal"><a href="/#mercado">Mercado</a><a href="/#clubes">Clubes</a><a href="/#jogos">Jogos</a></nav></div></header>
<main>
${corpo}
</main>
<footer><p>O ${NOME} acompanha as contratações dos 20 clubes da Série A 2027, do primeiro boato até o anúncio oficial. Site independente, sem ligação com a CBF nem com os clubes.</p><p><a href="/">Início</a> <a href="/negociacao/">Todas as negociações</a> <a href="/privacidade">Privacidade</a> <a href="/termos">Termos de Uso</a></p></footer>
</body>
</html>
`;
  }

  const linha = r => `<li><a href="${uN(r)}"><span class="par">${crest(cl(r.fr), 28)}${crest(cl(r.to), 28)}</span><span class="tx"><b>${e(r.p)}</b><small>${e(cl(r.fr).n)} → ${e(cl(r.to).n)}</small></span><span class="nt t${r.tp}">${r.cf}%<small>${TN[r.tp]}</small></span></a></li>`;
  const lista = (t, L) => L.length ? `<h2>${t} <small>${L.length}</small></h2>\n<ul class="lista">${L.map(linha).join('')}</ul>` : '';

  for (const r of R) {
    const fr = cl(r.fr), to = cl(r.to), dest = CM[r.to] || CM[r.fr], url = SITE + uN(r).slice(1), t = hl(r);
    const outras = R.filter(x => x !== r && dest && (x.to === dest.id || x.fr === dest.id)).sort(ordem).slice(0, 6), foto = PH[r.k];
    const teto = r.tu && r.tt ? ` Só um veículo noticiou: até outro confirmar, a nota para em ${r.tm}.` : r.st < 2 && r.tt ? ` Sem acerto, a nota para em ${TETO[r.st]}.` : '';
    pagina(uN(r), {titulo: t, imagem: foto && r.k, data: iso(quando(r)),
      desc: `${fr.n} → ${to.n}. Confiança: ${r.cf}% (${TN[r.tp].toLowerCase()}). Estágio: ${ST[r.st].toLowerCase()}. ${plural(r.fn, 'fonte noticiou', 'fontes noticiaram')}; a mais recente em ${dia(quando(r))}, ${J[r.src[0].j].n}.`,
      corpo: `<p class="onde"><a href="/negociacao/">Negociações</a>${dest ? ` / <a href="${uC(dest)}">${e(dest.n)}</a>` : ''}</p>
<h1>${e(t)}</h1>
<p class="lede">${e(r.pos)}${r.age ? `, ${r.age} anos` : ''}. ${plural(r.fn, 'fonte noticiou', 'fontes noticiaram')} a negociação; a mais recente em ${dia(quando(r))}.</p>
<div class="ficha${foto ? '' : ' so'}">${foto ? `<figure><img src="/fotos/${e(r.k)}.jpg" width="480" height="600" alt="${e(r.p)}"><figcaption>Foto: ${e(foto[0])} · ${link(foto[2]) ? `<a href="${link(foto[2])}" rel="noopener">${e(foto[1])}</a>` : e(foto[1])}</figcaption></figure>` : ''}
<div><div class="rota"><span>${crest(fr, 72)}<small>Sai de</small><b>${e(fr.full || fr.n)}</b></span><i aria-hidden="true">→</i><span>${crest(to, 72)}<small>Vai para</small><b>${e(to.full || to.n)}</b></span></div>
<p class="nota t${r.tp}"><b>${r.cf}%</b> <span>${TN[r.tp]}<small>Nota de confiança.${teto}</small></span></p>
<dl><dt>Estágio</dt><dd>${ST[r.st]}</dd><dt>Valor</dt><dd>${e(r.v || 'Não divulgado')}</dd></dl>
<p class="bts"><a class="bt pri" href="/#noticia-${r.id}">Abrir no Radar</a><a class="bt" href="https://wa.me/?text=${encodeURIComponent(`${t}. Confiança: ${r.cf}% no ${NOME}. ${url}`)}" rel="noopener">WhatsApp</a></p></div></div>
<h2>Linha do tempo</h2>
<ol class="tempo">${r.src.map(s => `<li><span class="est" style="--c:${SC[s.st]}">${ST[s.st]}</span> <time datetime="${iso(NOW - s.m * 60000)}">${dia(NOW - s.m * 60000)}</time><p>${e(s.t)}</p>${link(s.u) ? `<a href="${link(s.u)}" rel="noopener">${e(J[s.j].n)}</a>` : e(J[s.j].n)}</li>`).join('')}</ol>
${dest ? lista(`Mais do ${e(dest.n)}`, outras) : ''}`});
  }

  for (const c of C) {
    const L = dos(c).sort(ordem), entra = L.filter(r => r.to === c.id), sai = L.filter(r => r.to !== c.id);
    pagina(uC(c), {titulo: `${c.n}: contratações e saídas para 2027`, data: iso(L.length ? Math.max(...L.map(quando)) : NOW),
      desc: `Mercado da bola do ${c.n}: ${plural(entra.length, 'jogador pode chegar', 'jogadores podem chegar')} e ${plural(sai.length, 'pode sair', 'podem sair')}${L.length ? '. ' + L.slice(0, 3).map(r => `${r.p} (${r.cf}%)`).join(', ') : ''}.`,
      corpo: `<p class="onde"><a href="/negociacao/">Negociações</a> / Clubes</p>
<div class="clube">${crest(c, 84)}<h1>${e(c.n)}: contratações e saídas</h1></div>
<p class="lede">As negociações do ${e(c.n)} para a Série A 2027, com a nota de confiança de cada uma.</p>
${lista('Chegando', entra)}
${lista('Saindo', sai)}
${L.length ? '' : '<p>Nenhuma negociação no Radar agora.</p>'}
<p class="bts"><a class="bt pri" href="/#clube-${c.id}">Ver elenco, escalação e jogos</a></p>`});
  }

  const G = [[0, 'Quentes'], [1, 'Mornas'], [2, 'Frias'], [3, 'Confirmadas']];
  pagina('/negociacao/', {titulo: 'Mercado da bola 2027: todas as negociações da Série A', data: iso(NOW),
    desc: `${R.length} negociações dos 20 clubes da Série A 2027, com fontes e nota de confiança: quem chega, quem sai e quem já assinou.`,
    corpo: `<h1>Mercado da bola 2027</h1>
<p class="lede">Todas as ${R.length} negociações dos 20 clubes da Série A no Radar, da mais quente à mais fria.</p>
<h2>Por clube</h2>
<ul class="clubes">${C.map(c => `<li><a href="${uC(c)}">${crest(c, 40)}<span>${e(c.n)}</span></a></li>`).join('')}</ul>
${G.map(([tp, t]) => lista(t, R.filter(r => r.tp === tp).sort(ordem))).join('\n')}`});

  pagina('404.html', {titulo: 'Página não encontrada', desc: 'Esta página não existe ou saiu do Radar.', noindex: true,
    corpo: `<h1>Esta página não está no Radar</h1>
<p class="lede">Se era uma negociação, ela esfriou, foi desmentida ou mudou de destino. As que estão em andamento continuam na lista.</p>
<p class="bts"><a class="bt pri" href="/negociacao/">Ver as negociações</a><a class="bt" href="/">Ir para o início</a></p>`});

  for (const p of ['', 'leilao/', 'figurinhas/', 'socio/', 'privacidade', 'termos']) mapa.unshift([SITE + p, p === '' ? iso(NOW) : '']);
  saida['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${mapa.map(([u, d]) => `<url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  saida['robots.txt'] = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`;
  return saida;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pasta = process.argv[2];
  if (!pasta) throw new Error('diga a pasta: node ferramentas/paginas.mjs _site');
  const P = paginas(JSON.parse(fs.readFileSync(path.join(RAIZ, 'dados/radar-auto.json'), 'utf8')));
  for (const [f, txt] of Object.entries(P)) {
    const arq = path.join(pasta, f);
    fs.mkdirSync(path.dirname(arq), {recursive: true});
    fs.writeFileSync(arq, f.endsWith('.html') ? comTrava(txt, f) : txt);
  }
  fs.copyFileSync(path.join(RAIZ, 'ferramentas/paginas.css'), path.join(pasta, 'paginas.css'));
  console.log(`${Object.keys(P).length} páginas para o Google e para as redes`);
}
