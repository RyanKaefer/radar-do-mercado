// Procura a foto do jogador em boa resolução. A miniatura do elenco (rodar.mjs) só entra se nada aqui servir.
// Regra do site: foto do jogador em campo, pelo clube atual; se não houver, pelo último clube.
//  1. fotoEmCampo: imagem de matéria recente sobre o jogador, de fonte confiável, com legenda que o cita.
//     A cena fica inteira: só é ajustada ao quadro vertical do site (rosto.mjs cuida de o jogador não sair do quadro).
//  2. fotoDoClube: retrato do jogador com a camisa do clube, pelo cadastro do TheSportsDB.
//  3. fotoDaWikipedia: retrato da página do jogador.
// O motor não reconhece rosto nem camisa: quem diz quem está na foto é a legenda da matéria.
import { nrm, origemNoTitulo } from './motor.mjs';

const q = encodeURIComponent;
const SDB = 'https://www.thesportsdb.com/api/v1/json/' + (process.env.SPORTSDB_KEY || '123');   // 123 = chave pública de uso livre
const limpo = s => nrm(s).replace(/\(.*?\)/g, ' ').replace(/\b(fc|cf|sc|ec|ac|club|clube|de|futebol|futbol|red bull)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** O clube do cadastro é o mesmo da notícia? ("Red Bull Bragantino" = "Bragantino", "Inter Miami CF" = "Inter Miami") */
export function mesmoClube(a, b) {
  const x = limpo(a), y = limpo(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [curto, longo] = x.length < y.length ? [x, y] : [y, x];
  return curto.length >= 6 && (' ' + longo + ' ').includes(' ' + curto + ' ');   // "inter" não vale por "inter miami"
}

// ---------- foto em campo: matéria recente sobre o jogador ----------
const LETRA = 'a-z0-9';
const semRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** O nome inteiro do jogador aparece na manchete, como palavra inteira? */
export function citaJogador(titulo, nome) {
  const n = semRe(nrm(nome).trim());
  return !!n && new RegExp(`(^|[^${LETRA}])${n}(?![${LETRA}])`).test(nrm(titulo));
}

/** Manchete em que o jogador é citado mas a foto tende a ser de outra coisa (escalação, ausência, transmissão, lista). */
export function manchetePoucoUtil(titulo, nome) {
  const t = nrm(titulo), n = semRe(nrm(nome).trim());
  return /escalac|onde assistir|ao vivo|melhores momentos|tempo real|palpite|relacionados|veja (os|a lista)|quem (chega|sai)|vai e vem|ficha tecnica/.test(t)
    || new RegExp(`\\b(sem|desfalque|desfalques|ausencia de|baixa de)\\b[^,.;:]{0,30}${n}`).test(t)
    || / x | vs\.? /.test(t) && !new RegExp(`^${n}`).test(t);
}

/** Manchete que fala de mais de um jogador ("Danilo e David Neres"): a foto pode ser de qualquer um deles. */
export function maisDeUmJogador(titulo, nome) {
  const i = nrm(titulo).indexOf(nrm(nome).trim());
  if (i < 0) return false;
  const antes = titulo.slice(0, i), depois = titulo.slice(i + nome.trim().length);
  return /^ e [A-ZÀ-Ý]/.test(depois) || /[A-ZÀ-Ý][A-Za-zÀ-ÿ]+ e $/.test(antes);   // com vírgula antes do "e" é outra oração, não outro jogador
}

/** Das matérias achadas, fica com as de fonte confiável sobre o jogador; a mais recente primeiro (camisa atual). */
export function escolherMaterias(itens, nome, fonteDe, hostDe) {
  const L = [];
  for (const i of itens) {
    if (!citaJogador(i.titulo, nome) || manchetePoucoUtil(i.titulo, nome) || maisDeUmJogador(i.titulo, nome)) continue;
    const fonte = fonteDe(hostDe(i.link));
    if (!fonte || L.some(x => x.link === i.link)) continue;
    L.push({ link: i.link, fonte: fonte.n, data: i.data || 0, titulo: i.titulo });
  }
  return L.sort((a, b) => b.data - a.data);
}

/**
 * Nome de uma palavra só (Vitinho, Jair, Ronald) serve a vários jogadores: a matéria da foto tem de citar o clube de onde ele vem
 * e não pode ligar o nome a outro clube ("Vitinho, destaque do Fortaleza" não é o Vitinho do Inter).
 */
export function homonimo(titulo, nome, origem) {
  if (nome.trim().includes(' ') || !origem) return false;
  const de = origemNoTitulo(titulo, nome);
  return !!de && !mesmoClube(de, origem) && !nrm(origem).startsWith(nrm(de)) || !(' ' + limpo(titulo) + ' ').includes(' ' + limpo(origem) + ' ') && !(/^internacional/.test(nrm(origem)) && /\binter\b/.test(nrm(titulo)));
}

/** Matérias recentes sobre o jogador (Bing Notícias), já filtradas e ordenadas. baixar/lerFeed vêm do rss.mjs. */
export async function materiasSobre(nome, clubes, fonteDe, hostDe, { baixar, lerFeed }) {
  const itens = [];
  const busca = async (termo, extra = '') => { try { itens.push(...lerFeed(await baixar(`https://www.bing.com/news/search?q=${q(termo)}&format=rss&setlang=pt-br&cc=BR${extra}`))); } catch { /* busca fora do ar: sigo com o que tiver */ } };
  for (const clube of clubes.filter(Boolean)) {
    await busca(`"${nome}" ${clube}`, `&qft=${q('sortbydate="1"')}`);   // as mais novas
    await busca(`"${nome}" ${clube}`);                                  // as mais relevantes
    if (escolherMaterias(itens, nome, fonteDe, hostDe).length >= 5) break;
  }
  return escolherMaterias(itens, nome, fonteDe, hostDe).slice(0, 8);
}

/** Imagem que claramente não é foto de jogo (logo do site, escudo, imagem padrão). */
export function imagemGenerica(url) {
  return /logo|escudo|placeholder|default|avatar|favicon|sprite|\.svg(\?|$)|\.gif(\?|$)/i.test(url);
}

const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const txt = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();
const meta = (html, chave) => { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${chave}["'][^>]+content=["']([^"']*)["']`, 'i')) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${chave}["']`, 'i')); return m ? txt(m[1]) : ''; };

/** Imagem principal da matéria e as legendas dela (a legenda é o que diz quem está na foto). */
export function fotoDaPagina(html) {
  const img = meta(html, 'og:image');
  const legendas = [meta(html, 'og:image:alt'), meta(html, 'twitter:image:alt')];
  for (const m of [...html.matchAll(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/gi)].slice(0, 2)) legendas.push(txt(m[1]));
  const arquivo = img.split('?')[0].split('/').pop();
  if (arquivo) { const m = html.match(new RegExp(`<img[^>]+${semRe(arquivo)}[^>]*>`, 'i')); const alt = m && m[0].match(/alt=["']([^"']*)["']/i); if (alt) legendas.push(txt(alt[1])); }
  return { img, legendas: legendas.filter(Boolean) };
}

/** A legenda diz que é o jogador? Vale o nome inteiro ou o sobrenome (5 letras ou mais). */
export function legendaConfirma(legendas, nome) {
  const partes = nome.trim().split(/\s+/), sobrenome = partes.length > 1 ? partes[partes.length - 1] : '';
  return legendas.some(l => citaJogador(l, nome) || sobrenome.length >= 5 && citaJogador(l, sobrenome));
}

/**
 * Foto do jogador em campo: imagem de matéria recente sobre ele, de fonte confiável, já no quadro do site.
 * proprias = matérias da própria notícia [{link, fonte, img}], que entram na frente das buscadas.
 * evitar = outro jogador da mesma notícia (troca): matéria que cita os dois costuma trazer a foto dele.
 * Passa primeiro só as fotos cuja legenda cita o jogador; depois, as sem legenda nenhuma.
 * Foto fechada só no rosto não é escolhida enquanto houver outra; se só houver dela, vem com fechada: true,
 * e quem chama tenta os retratos antes de usá-la.
 * soLegenda = só aceita foto com legenda que cita o jogador (usado quando a busca sai da lista de fontes confiáveis).
 * Devolve {pronto: Buffer JPEG, fonte, link, como, fechada} ou null.
 */
export async function fotoEmCampo(nome, clubes, fonteDe, hostDe, rss, proprias = [], evitar = '', soLegenda = false) {
  const { enquadrar } = await import('./rosto.mjs');
  const paginas = [];
  const candidatas = [...proprias, ...(await materiasSobre(nome, clubes, fonteDe, hostDe, rss)).filter(m => !proprias.some(p => p.link === m.link) && !(evitar && citaJogador(m.titulo, evitar)) && !homonimo(m.titulo, nome, clubes[0]))];
  for (const m of candidatas) {
    let f = { img: '', legendas: [] };
    try { f = fotoDaPagina(await rss.baixar(m.link, { ms: 15000 })); } catch { /* matéria fora do ar: fico com a imagem que veio no feed, se veio */ }
    const img = f.img || m.img || '';
    if (img && !imagemGenerica(img)) paginas.push({ ...m, img, legendas: f.legendas });
  }
  const vistas = new Map();
  const quadro = async url => {
    if (!vistas.has(url)) vistas.set(url, (async () => { try { const r = await fetch(url, { headers: { 'user-agent': rss.UA } }); return r.ok ? await enquadrar(Buffer.from(await r.arrayBuffer())) : null; } catch { return null; } })());
    return vistas.get(url);
  };
  let reserva = null;
  for (const [confirmada, como] of [[true, 'foto em campo, legenda cita o jogador'], [false, 'foto em campo, matéria sobre o jogador (sem legenda)']]) {
    for (const p of paginas) {
      if (confirmada ? !legendaConfirma(p.legendas, nome) : p.legendas.length > 0) continue;   // legenda que cita outra pessoa: não uso
      const f = await quadro(p.img);
      if (!f) continue;
      const achada = { pronto: f.pronto, fonte: p.fonte, link: p.link, como, fechada: f.fechada };
      if (!f.fechada) return achada;
      reserva ||= { ...achada, como: como + ', fechada no rosto' };
    }
    if (reserva || soLegenda) break;   // melhor close que com certeza é dele do que foto aberta sem legenda, que pode ser de outro
  }
  return reserva;
}

const GRUPO = [[/goalkeeper|goleiro/, 'G'], [/back|defender|zagueiro|lateral|defensor/, 'D'], [/midfield|meia|volante|meio/, 'M'], [/forward|wing|striker|atacante|centroavante|ponta/, 'A']];
const grupo = p => { const t = nrm(p); for (const [re, g] of GRUPO) if (re.test(t)) return g; return ''; };

/**
 * Escolhe, no resultado do cadastro, o jogador certo e a melhor foto dele.
 * Só aceita nome idêntico. Se o clube do cadastro não é o da notícia, exige que a posição confira.
 * Devolve {img, recorte, clubeBate, clube, id} ou null.
 */
export function escolherDoCadastro(jogadores, nome, clubes, pos) {
  for (const p of jogadores || []) {
    if (p.strSport !== 'Soccer' || nrm(p.strPlayer).trim() !== nrm(nome).trim()) continue;
    const img = p.strCutout || p.strRender || p.strThumb;
    if (!img) continue;
    const clubeBate = clubes.some(c => mesmoClube(c, p.strTeam || ''));
    if (!clubeBate && !(grupo(pos) && grupo(pos) === grupo(p.strPosition || ''))) continue;
    return { img, recorte: !!(p.strCutout || p.strRender), clubeBate, clube: p.strTeam || '', id: p.idPlayer };
  }
  return null;
}

/** Foto do jogador com a camisa do clube. clubes = [origem, destino]. Devolve {img, fonte, link, rotulo, ...} ou null. */
export async function fotoDoClube(nome, clubes, pos) {
  if (nome.trim().split(/\s+/).length < 2) return null;   // nome de uma palavra só é ambíguo demais para buscar sozinho
  const dados = await consultarCadastro(`${SDB}/searchplayers.php?p=${q(nome)}`);
  const e = dados && escolherDoCadastro(dados.player, nome, clubes.filter(Boolean), pos);
  return e ? { ...e, fonte: 'TheSportsDB', link: `https://www.thesportsdb.com/player/${e.id}`, rotulo: 'Reprodução', fundo: '#16181d' } : null;
}

/** A chave pública tem limite curto de consultas seguidas: espaça as chamadas e insiste quando o limite estoura. */
let ultimaConsulta = 0;
async function consultarCadastro(url, esperas = [0, 6000, 12000, 20000]) {
  for (const ms of esperas) {
    await new Promise(r => setTimeout(r, Math.max(ms, ultimaConsulta + 3000 - Date.now(), 0)));
    ultimaConsulta = Date.now();
    try {
      const r = await fetch(url);
      const txt = await r.text();
      if (r.ok && txt.trim().startsWith('{')) return JSON.parse(txt);   // limite estourado vem como "error code: 1015"
    } catch { /* rede: tento de novo */ }
  }
  return null;
}

const CLIENTE = 'leitor-de-noticias-de-futebol/1.0 (nodejs)';   // a Wikipédia recusa cliente sem identificação
const LARGURA = 1000;

/** A página é mesmo de um jogador de futebol com esse nome, e tem foto? */
export function paginaDeJogador(pagina, nome) {
  const titulo = (pagina.title || '').replace(/\s*\(.*\)$/, '');
  const img = pagina.thumbnail && pagina.thumbnail.source;
  let caminho = '';
  try { caminho = new URL(img).pathname; } catch { return false; }
  return nrm(titulo).trim() === nrm(nome).trim()
    && /futebol|footballer|soccer|futbolista/i.test(pagina.description || '')
    && /\.(jpe?g|png|webp)$/i.test(caminho)
    && pagina.thumbnail.width >= 300 && !!pagina.pageimage;
}

/** Foto livre do jogador na Wikipédia (pt, en, es). Devolve {img, fonte, link, rotulo} ou null. */
export async function fotoDaWikipedia(nome) {
  if (nome.trim().split(/\s+/).length < 2) return null;   // nome de uma palavra só é ambíguo demais para buscar sozinho
  for (const [lingua, termo] of [['pt', 'futebolista'], ['en', 'footballer'], ['es', 'futbolista']]) {
    try {
      const u = `https://${lingua}.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${q(nome + ' ' + termo)}&gsrlimit=4&prop=pageimages%7Cdescription&piprop=thumbnail%7Cname&pithumbsize=${LARGURA}&pilicense=free&redirects=1`;
      const r = await fetch(u, { headers: { 'user-agent': CLIENTE } });
      if (!r.ok) continue;
      const paginas = Object.values((await r.json()).query?.pages || {}).sort((a, b) => a.index - b.index);
      const p = paginas.find(x => paginaDeJogador(x, nome));
      // o link vai para a página do arquivo, onde estão o autor e a licença da foto
      if (p) return { img: p.thumbnail.source, fonte: 'Wikimedia Commons', link: `https://commons.wikimedia.org/wiki/File:${q(p.pageimage)}`, rotulo: 'Foto', cliente: CLIENTE };
    } catch { /* sigo para a próxima língua */ }
  }
  return null;
}
