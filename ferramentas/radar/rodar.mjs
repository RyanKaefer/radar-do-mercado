// Radar automático: coleta notícias, valida fonte e notícia, e publica em dados/radar-auto.js.
// Uso:  node ferramentas/radar/rodar.mjs          (roda e publica)
//       node ferramentas/radar/rodar.mjs --seco   (só mostra o que faria, não grava nada)
import fs from 'node:fs';
import path from 'node:path';
import { baixar, lerFeed, UA } from './rss.mjs';
import { lerSite, RAIZ } from './site.mjs';
import { CONFIAVEIS, CONTAS_X, CORES, feeds } from './fontes.mjs';
import { coletarX } from './x.mjs';
import { buscarCotacoes, travas } from './cotacao.mjs';
import { fotoEmCampo, fotoDoClube, fotoDaWikipedia } from './foto.mjs';
import { estagio, clubesNoTitulo, externoNoTitulo, negociacaoExistente, avaliar, trazNovidade, POS_LETRA, abrirEspaco, valor, redigir, chave, nrm, semAspas, foraDeCampo, formasDoNome, recorte, acertarGrafia, lerNegocio, semOrigemReal, clubeNoComeco, exNoTitulo, SEM_CLUBE, NAO_INFORMADO } from './motor.mjs';
import { APELIDOS } from './fontes.mjs';
import { lerMateria, conferirMateria, formasDoClube, origemNaMateria, ehJogador, estaSemClube, outroEsporte } from './materia.mjs';
import { pareceTroca, acharTroca, redigirTroca } from './troca.mjs';

const SECO = process.argv.includes('--seco');
const DIA = 86400000;
const JANELA = 4 * DIA;          // notícia mais velha que isso não entra
const MAX_FONTES_AUTO = 10;      // por negociação
const P = {
  json: path.join(RAIZ, 'dados', 'radar-auto.json'),
  js: path.join(RAIZ, 'dados', 'radar-auto.js'),
  estado: path.join(RAIZ, 'ferramentas', 'radar', 'estado.json'),
  relatorio: path.join(RAIZ, 'ferramentas', 'radar', 'relatorio.txt'),
  fotos: path.join(RAIZ, 'fotos'),
};
const lerJson = (f, padrao) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return padrao; } };

const log = [];
const diz = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };

// ---------- dados de partida ----------
const site = lerSite();
const auto = lerJson(P.json, { now: 0, fontes: {}, neg: [], fora: {}, fotos: {} });
const estado = lerJson(P.estado, { vistos: {}, pendentes: {} });
const agora = Date.now();

const nomeClube = x => site.CM[x] ? site.CM[x].n : String(x).replace(/ \(.*\)$/, '');
const idNeg = r => `${r.k}>${r.to}`;
const elencos = Object.fromEntries(Object.entries(site.ESC).map(([id, e]) => [id, e.p]));
const externos = [...new Set([...Object.keys(site.EXT), ...site.R.flatMap(r => [r.fr, r.to]).filter(x => !site.CM[x])])];

// fontes confiáveis = as que o site já usa (com domínio) + a tabela do motor
const confiaveis = new Map();
for (const j of site.J) if (/\./.test(j.h) && !j.h.startsWith('@')) confiaveis.set(j.h.replace(/^www\./, ''), { n: j.n, w: j.w, role: j.role, net: j.net, c: j.c, url: j.url });
for (const [h, [n, w, role]] of Object.entries(CONFIAVEIS)) if (!confiaveis.has(h)) confiaveis.set(h, { n, w, role, net: 'Portal', url: `https://${h}/` });
// contas do X confiáveis = as que o site já usa como fonte ("@conta") + a lista do motor
const contasX = new Map();
for (const j of site.J) if (j.h.startsWith('@')) contasX.set(j.h.toLowerCase(), { h: j.h, n: j.n, w: j.w, role: j.role, net: 'X', c: j.c, url: j.url });
for (const [h, [n, w, role]] of Object.entries(CONTAS_X)) if (!contasX.has(h.toLowerCase())) contasX.set(h.toLowerCase(), { h, n, w, role, net: 'X', url: 'https://x.com/' + h.slice(1) });
const hostDe = u => {
  try {
    const l = new URL(u), host = l.hostname.replace(/^www\./, '');
    if (host === 'x.com' || host === 'twitter.com') { const c = '@' + l.pathname.split('/')[1].toLowerCase(); return contasX.get(c)?.h || c; }
    return host;
  } catch { return ''; }
};
function fonteDe(host) {
  if (host.startsWith('@')) return contasX.get(host.toLowerCase()) || null;
  if (confiaveis.has(host)) return { h: host, ...confiaveis.get(host) };
  for (const [h, f] of confiaveis) if (host.endsWith('.' + h)) return { h, ...f };
  return null;
}

// negociações conhecidas (base do site + as que o motor já criou), com as fontes em formato único
const todas = [];
for (const r of site.R) todas.push({ id: idNeg(r), k: r.k, p: r.p, fr: r.fr, to: r.to, base: true, src: r.src.map(s => ({ h: hostDe(s.u), d: site.NOW - s.m * 60000, st: s.st, u: s.u })) });
for (const n of auto.neg) {
  let t = todas.find(x => x.id === n.id);
  if (!t) { if (!n.novo) continue; t = { id: n.id, k: n.k, p: n.novo.p, fr: n.novo.fr, to: n.novo.to, base: false, src: [] }; todas.push(t); }
  for (const s of n.src) t.src.push({ h: s.h, d: s.d, st: s.st, u: s.u });
}
const autoDe = t => { let n = auto.neg.find(x => x.id === t.id); if (!n) { n = { id: t.id, k: t.k, to: t.to, src: [] }; auto.neg.push(n); } return n; };

// ---------- coleta ----------
async function coletar() {
  const lista = feeds();
  const itens = [];
  let googleFora = false, okFeeds = 0;
  const fila = [...lista];
  async function trabalhador() {
    for (;;) {
      const f = fila.shift();
      if (!f) return;
      if (f.tipo === 'google' && googleFora) continue;
      try {
        const L = lerFeed(await baixar(f.url));
        okFeeds++;
        for (const i of L) {
          let titulo = i.titulo, link = i.link, host = hostDe(link);
          if (f.tipo === 'google') { host = hostDe(i.fonteUrl); titulo = titulo.replace(/ - [^-]+$/, ''); }
          itens.push({ titulo, link, host, data: i.data, imagem: /^https?:/.test(i.imagem) && !/bing\.com\/th/.test(i.imagem) ? i.imagem : '', clube: f.clube, tipo: f.tipo });
        }
      } catch (e) {
        if (f.tipo === 'google' && /429|403/.test(e.message)) { if (!googleFora) diz('· Google News limitou as consultas; sigo sem ele nesta rodada.'); googleFora = true; }
        else diz(`· feed fora do ar (${f.tipo}${f.clube ? ' ' + f.clube : ''}): ${e.message}`);
      }
      await new Promise(r => setTimeout(r, f.tipo === 'google' ? 1500 : 250));
    }
  }
  await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
  diz(`Coleta: ${okFeeds} de ${lista.length} feeds responderam, ${itens.length} itens.`);
  // a API do X entrega cada post uma vez só; os que ficaram aguardando segunda fonte ou foto voltam daqui
  const guardadosX = (estado.xAguardando || []).filter(i => agora - i.data <= JANELA);
  if (guardadosX.length) diz(`· X: ${guardadosX.length} post(s) de rodadas anteriores ainda aguardando.`);
  const guardados = (estado.aguardando || []).filter(i => agora - i.data <= JANELA && i.tipo !== 'x' && !itens.some(x => x.link === i.link));
  itens.push(...guardados, ...guardadosX, ...await coletarX(estado, [...contasX.values()].map(c => c.h.slice(1)), diz));
  return itens;
}

// ---------- foto ----------
/** fundo: cor para retrato recortado (PNG sem fundo); nesse caso o rosto fica no alto e o corte parte de cima. */
async function salvarFoto(urlImg, k, { cliente = UA, fundo = '', pronto = null } = {}) {
  if (pronto) { if (!SECO) fs.writeFileSync(path.join(P.fotos, k + '.jpg'), pronto); return; }   // foto em campo já vem enquadrada
  const r = await fetch(urlImg, { headers: { 'user-agent': cliente } });
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('não é imagem');
  let buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 8000) throw new Error('imagem pequena demais');
  try {
    const sharp = (await import('sharp')).default;   // opcional: recorta em 480x600 focando o rosto
    buf = fundo
      ? await sharp(buf).flatten({ background: fundo }).resize(480, 600, { fit: 'cover', position: 'top' }).jpeg({ quality: 86 }).toBuffer()
      : await sharp(buf).resize(480, 600, { fit: 'cover', position: 'attention' }).jpeg({ quality: 84 }).toBuffer();
  } catch (e) { if (!/Cannot find package|ERR_MODULE_NOT_FOUND/.test(String(e.code) + e.message)) throw e; }
  if (!SECO) fs.writeFileSync(path.join(P.fotos, k + '.jpg'), buf);
}

/** Recorta o jogador da tira de fotos oficiais do elenco (fotos/esc/<clube>.jpg). Exige o pacote sharp. */
async function fotoDoElenco(clube, nome, k) {
  const e = site.EF && site.EF[clube];
  const i = e ? e.m[nrm(nome).trim()] : undefined;
  if (i === undefined || !k) return false;
  try {
    const sharp = (await import('sharp')).default;
    const tira = path.join(P.fotos, 'esc', clube + '.jpg');
    const { width, height } = await sharp(tira).metadata();
    const cel = width / e.n, w = Math.round(height * 0.8);
    const buf = await sharp(tira).extract({ left: Math.round(i * cel + (cel - w) / 2), top: 0, width: w, height: height - 1 })
      .resize(480, 600, { kernel: 'lanczos3' }).sharpen({ sigma: 1.2 }).jpeg({ quality: 86 }).toBuffer();
    if (!SECO) fs.writeFileSync(path.join(P.fotos, k + '.jpg'), buf);
    return true;
  } catch { return false; }
}

// ---------- validação ----------
/** A matéria existe mesmo? 404/410/erro de servidor derrubam; 403/429 são só bloqueio a robô e passam. */
const vivos = new Map();
async function linkVivo(url) {
  if (/news\.google\.com|^https:\/\/x\.com\//.test(url)) return true;   // post do X veio da API oficial: existe
  if (vivos.has(url)) return vivos.get(url);
  let ok = false;
  try {
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), 15000);
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: c.signal, redirect: 'follow' });
    clearTimeout(tm); try { await r.body?.cancel(); } catch {}
    ok = r.status < 400 || r.status === 403 || r.status === 429;
  } catch { ok = false; }
  vivos.set(url, ok);
  return ok;
}
/** Texto da matéria, lido uma vez por rodada. null se o link não abre para robô. */
const lidas = new Map();
async function materia(link) {
  if (/^https:\/\/(news\.google\.com|x\.com)\//.test(link)) return null;
  if (!lidas.has(link)) { let m = null; try { m = lerMateria(await baixar(link, { ms: 15000 })); } catch { /* portal bloqueia robô */ } lidas.set(link, m); }
  return lidas.get(link);
}
/** Lê a matéria e confere jogador, clube, data e estágio. Sem acesso ao texto, vale só a manchete. */
async function conferir(it, a, t) {
  const alvo = { jogador: t.p, para: formasDoClube(t.to, nomeClube(t.to)), st: a.st, fraco: a.fraco, dataFeed: it.data };
  let m = { completa: false };
  m = await materia(it.link) || m;
  const r = conferirMateria(m, alvo);
  if (!r.ok) diz(`✗ REPROVADA ${t.p} → ${nomeClube(t.to)}: ${r.motivo}. "${it.titulo}"`);
  else if (r.motivo) diz(`  estágio baixou para ${r.st}: ${r.motivo}. "${it.titulo}"`);
  return r;
}
/** Ajusta o estágio conforme a confiança da fonte. Devolve o estágio permitido. */
function estagioPermitido(st, fonte, t) {
  const max = t.src.length ? Math.max(...t.src.map(s => s.st)) : -1;
  if (fonte.w < 26 && t.src.length) st = Math.min(st, Math.max(max, 0));       // site de torcida confirma, não sobe estágio
  if (st === 3 && fonte.w < 36 && !t.src.some(s => s.h !== fonte.h && s.st >= 2)) st = 2; // "assinado" exige veículo grande ou segunda fonte
  return st;
}

// ---------- rodada ----------
const itens = await coletar();
const nomesDoSite = [...new Set(todas.map(t => t.p))];
const vistosTit = new Set();
const alertas = [];      // fonte de fora da lista falando em troca: não entra no site, só faz o radar procurar
const candidatos = [];   // {item, fonte, e, existente?} ou novo
const cont = { velho: 0, visto: 0, fonte: 0, ruido: 0 };
const ignoradasFonte = new Map();
const ordem = { ge: 0, x: 1, feed: 2, bing: 3, google: 4 };
itens.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || (a.data || 0) - (b.data || 0));

for (const it of itens) {
  if (!it.data || agora - it.data > JANELA || it.data > agora + DIA) { cont.velho++; continue; }
  if (estado.vistos[it.link]) { cont.visto++; continue; }
  const chaveTit = it.host + '|' + nrm(it.titulo).slice(0, 70);
  if (vistosTit.has(chaveTit)) continue;
  vistosTit.add(chaveTit);
  const fonte = fonteDe(it.host);
  if (!fonte && pareceTroca(it.titulo)) alertas.push(it);
  if (!fonte) { cont.fonte++; ignoradasFonte.set(it.host, (ignoradasFonte.get(it.host) || 0) + 1); estado.vistos[it.link] = agora; continue; }
  it.titulo = acertarGrafia(it.titulo, nomesDoSite);
  const e = estagio(it.titulo);
  if (e.ignorar && !(/sem verbo|ambígua/.test(e.ignorar) && pareceTroca(it.titulo))) { cont.ruido++; estado.vistos[it.link] = agora; continue; }
  candidatos.push({ it, fonte, e });
}
diz(`Filtro: ${candidatos.length} manchetes de mercado em fonte confiável. Fora: ${cont.velho} antigas, ${cont.visto} já vistas, ${cont.fonte} de fonte não confiável, ${cont.ruido} sem relação com negociação.`);

/** Clubes que podem ser a origem de um reforço: Série A e os de fora que o site já conhece. */
const CLUBES_ORIGEM = [...Object.entries(APELIDOS), ...externos.filter(x => !/^(América|Nacional|Racing|Independiente|Guarani|Sport|Internacional)( \(|$)/.test(x)).map(x => [x, [x.replace(/ \(.*\)$/, '')]])];
const papelDe = t => ({ jogador: t.p, fr: t.fr, to: t.to, nome: nomeClube });
const origens = new Map();   // jogador>destino -> origem achada na matéria: serve às outras manchetes do mesmo negócio

/** Nome lido que na verdade é clube ou palavra solta. */
const nomeRuim = x => !!x.nome && !x.elenco && externos.some(k => nrm(k.replace(/ \(.*\)$/, '')) === nrm(x.nome));
let nBuscas = 0;
const MAX_BUSCAS = 40;           // consultas extras por rodada
/** Matérias de fonte confiável achadas numa busca, as mais novas primeiro. */
async function buscarMaterias(q, serve) {
  if (nBuscas >= MAX_BUSCAS) return [];
  nBuscas++;
  let L = [];
  try { L = lerFeed(await baixar(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=pt-br&cc=BR&qft=${encodeURIComponent('sortbydate="1"')}`)); } catch { /* busca fora do ar */ }
  L = L.filter(i => i.data && agora - i.data <= 12 * DIA && fonteDe(hostDe(i.link)) && serve(i)).slice(0, 5);
  return (await Promise.all(L.map(async i => ({ i, m: await materia(i.link) })))).filter(x => x.m?.completa);
}
/** Lê na matéria o negócio que a manchete só insinua. A frase tem de citar um clube da manchete e sustentar o estágio. */
async function lerNaMateria(it, fonte, e, ctx) {
  const doTitulo = new Set([...clubesNoTitulo(it.titulo), ...ctx]);
  if (!doTitulo.size || e.st < 1) return null;
  let fontes = [await materia(it.link)].filter(m => m?.completa);
  if (!fontes.length) fontes = (await buscarMaterias(it.titulo, i => nrm(i.titulo).slice(0, 45) === nrm(it.titulo).slice(0, 45))).map(x => x.m);
  // a manchete já diz quem é: a matéria só completa o negócio DELE, nunca o de outro jogador citado no texto
  const nomeTit = lerNegocio(semAspas(it.titulo), { elencos, externos, ctx }).nome;
  const mesmoNome = (a, b) => formasDoNome(a).some(f => nrm(f) === nrm(b)) || formasDoNome(b).some(f => nrm(f) === nrm(a));
  // "São Paulo acerta mais uma saída": sem outro clube na manchete, é ele quem vende
  const vende = doTitulo.size === 1 && /\b(?:sa[ií]da|venda|empr[ée]stimo|libera\w*|negocia\w* com (?:clube|time))\b/i.test(it.titulo) && [...doTitulo][0];
  // "O clube oficializou...": é o clube que abre a manchete
  const ator = clubesNoTitulo(it.titulo)[0], comeca = ator && APELIDOS[ator].some(x => nrm(it.titulo.slice(0, 45)).replace(/^(?:[a-z]+ )?(?:o |a )?/, '').startsWith(nrm(x)) || nrm(it.titulo).startsWith(nrm(x)));
  for (const m of fontes) for (const f of m.frases.filter(x => x.length > 45 && !/^(?:Obrigado|N[óo]s usaremos|Por |BLOGS|Com localiza|Compartilhe)/.test(x)).slice(0, 10)) {
    if (f.length > 420) continue;
    let s = acertarGrafia(semAspas(f), nomesDoSite);
    if (comeca) s = s.replace(/\b([Oo]) (?:clube|time|Tricolor)(?: (?:gaúcho|paulista|carioca|mineiro|goiano|baiano|cearense|paranaense))?(?= [a-zà-ÿ])/, (x, o) => o + ' ' + APELIDOS[ator][0]);
    const ef = estagio(s);
    if (ef.desmente || ef.ignorar && !/sem verbo/.test(ef.ignorar) || foraDeCampo(s)) continue;
    const lido = lerNegocio(s, { elencos, externos, ctx: [] });
    if (nomeTit && lido.nome && !mesmoNome(nomeTit, lido.nome)) continue;
    if (vende && lido.nome && !lido.fr && lido.to && lido.to !== vende) lido.fr = vende;
    if (!lido.nome || !lido.to || nomeRuim(lido) || !(doTitulo.has(lido.to) || doTitulo.has(lido.fr))) continue;
    if (!lido.elenco && !ehJogador(m, lido.nome)) continue;
    const a = avaliar(s, papelDe({ p: lido.nome, fr: lido.fr || NAO_INFORMADO, to: lido.to }), { estrito: true });
    if (a.st >= Math.min(e.st, 2)) return { lido, frase: s, m };
    // "Trata-se do lateral Fulano, que está de saída para o Sport": a frase diz quem e para onde, a manchete diz o estágio
    if (/sem verbo/.test(a.ignorar || '')) return { lido, frase: null, m };
  }
  // a manchete diz quem é, mas não para onde ("empréstimo de Fulano a clube da Série A"): o destino está na matéria
  const base = lerNegocio(semAspas(it.titulo), { elencos, externos, ctx });
  if (base.nome && base.fr && !base.to) for (const m of fontes) {
    const nomes = formasDoNome(base.nome).map(nrm), votos = new Set();
    m.frases.slice(0, 14).forEach((f, i, F) => {
      const cita = x => nomes.some(n => nrm(x || '').includes(n));
      if (!cita(f) && !(cita(F[i - 1]) && /^(?:O|A|Ele) /.test(f))) return;
      for (const r of [/\b(?:defender|reforçar|assinar com|acertado com|acerto com|acordo com|negociaç\S+ (?:avançada )?com|tratativas (?:avançadas )?com|proposta d[oa]|oferta d[oa]|emprestado ao?|vendido ao?|rumo ao?|saída para|transferência para) (?:o |a )?(.+)$/]) {
        const k = f.match(r); if (!k) continue;
        const sa = clubesNoTitulo('o ' + k[1]).find(c => APELIDOS[c].some(x => k[1].startsWith(x))), c = sa || externos.find(x => k[1].startsWith(x.replace(/ \(.*\)$/, ''))) || clubeNoComeco(k[1]);
        if (c && c !== base.fr && !nomes.some(n => nrm(c).includes(n))) votos.add(c);
      }
    });
    if (votos.size === 1) return { lido: { ...base, to: [...votos][0] }, frase: null, m };
  }
  return null;
}
/**
 * De onde vem o jogador que a manchete não diz. Ordem: a matéria, outras matérias sobre ele, "sem clube" se alguma disser,
 * e por fim "clube não informado". Só devolve null se nada confirmar que se trata de um jogador de futebol.
 */
async function acharOrigem(nome, to, it, fonte, lida) {
  const ch = nrm(nome) + '>' + to;
  const guardada = origens.get(ch);
  if (guardada && !semOrigemReal(guardada)) return guardada;
  const M = [lida, await materia(it.link)].filter(m => m?.completa);
  const op = { jogador: nome, to, clubes: CLUBES_ORIGEM };
  let o = M.map(m => origemNaMateria(m, op)).find(Boolean), onde = fonte.n;
  if (!o && !guardada) {
    const outras = await buscarMaterias(`"${nome}" ${nomeClube(to)}`, i => formasDoNome(nome).some(f => nrm(i.titulo).includes(nrm(f))));
    const votos = {};
    for (const { i, m } of outras) { M.push(m); const x = origemNaMateria(m, op); if (x) (votos[x] ||= []).push(fonteDe(hostDe(i.link)).n); }
    const V = Object.entries(votos).sort((a, b) => b[1].length - a[1].length);
    if (V.length === 1 || V.length > 1 && V[0][1].length > V[1][1].length) { o = V[0][0]; onde = V[0][1].join(', '); }
  }
  if (!o && guardada) return guardada;
  // matéria fechada para o robô: vale a posição escrita na própria manchete
  const negocioNaManchete = /\b(?:proposta de compra|proposta por|oferta por|empr[ée]stimo|compra|venda|transfer[êe]ncia) (?:de |do |por )?$/.test(it.titulo.slice(0, Math.max(0, it.titulo.indexOf(nome))));
  if (!M.some(m => ehJogador(m, nome)) && !(!M.some(outroEsporte) && (negocioNaManchete || !M.length && new RegExp(`(?:goleiro|zagueiro|lateral|volante|meia|atacante|centroavante|ponta)[a-z-]* ${nrm(nome)}`).test(nrm(it.titulo))))) return null;
  // jogador do próprio elenco do destino, sem origem conhecida: é notícia do clube, não reforço
  if (!o && elencos[to]?.some(([n]) => nrm(n) === nrm(nome))) return null;
  // "Fulano, ex-Náutico": pode ser clube antigo. Só vale se uma matéria ligar o jogador a esse clube nesta temporada
  if (!o) { const x = exNoTitulo(it.titulo, nome); if (x && M.some(m => m.frases.some(f => nrm(f).includes(nrm(x)) && new RegExp(`\\b(?:${new Date(agora - 180 * DIA).getUTCFullYear()}|nesta temporada|na temporada|ultima temporada)\\b`).test(nrm(f))))) { o = Object.keys(APELIDOS).find(k => APELIDOS[k].some(f => nrm(f) === nrm(x))) || externos.find(k => nrm(k.replace(/ \(.*\)$/, '')) === nrm(x)) || (/^Inter$/.test(x) ? externos.find(k => /^Internacional/.test(k)) : null) || x; if (o === to) o = null; else onde = fonte.n + ', manchete'; } }
  if (!o) { o = M.some(m => estaSemClube(m, nome)) ? SEM_CLUBE : NAO_INFORMADO; onde = 'nenhuma matéria diz'; }
  origens.set(ch, o); diz(`  origem de ${nome}: ${nomeClube(o)} (${onde})`);
  return o;
}

const novas = new Map();   // chave -> {nome, to, fr, itens:[]}
let nAtual = 0, nDesm = 0, nEspera = 0;
const suspeitas = new Map();   // id da negociação -> itens cuja manchete fala em troca ou condição
const suspeitar = (t, i) => { if (!site.ESC[t.to] || auto.fora[t.id] || t.src.some(s => s.st === 3)) return; if (!suspeitas.has(t.id)) suspeitas.set(t.id, { t, itens: [] }); suspeitas.get(t.id).itens.push(i); };
for (const it of alertas) { const t = negociacaoExistente(it.titulo, todas, nomeClube, it.clube ? [it.clube] : []); if (t) suspeitar(t, { it, fonte: null }); }

/** Assinou com um clube: as outras negociações abertas dele, saindo do mesmo clube, acabaram. */
function fecharOutras(t, d, h, u) {
  for (const x of todas) {
    if (x.id === t.id || x.fr !== t.fr || nrm(x.p) !== nrm(t.p) || auto.fora[x.id] || !x.src.length || x.src.some(s => s.st === 3 || s.d > d)) continue;
    auto.fora[x.id] = { d, h, u, p: x.p };
    nDesm++; diz(`✗ SAI DO SITE  ${x.p} → ${nomeClube(x.to)}: assinou com o ${nomeClube(t.to)}.`);
  }
}
/** Notícia de negociação que já está no site. frase = manchete, ou a frase da matéria quando a manchete não diz quem é. */
async function atualizar(t, c, frase = c.it.titulo) {
  const { it, fonte } = c;
  estado.vistos[it.link] = agora;
  if (pareceTroca(recorte(it.titulo, t.p))) suspeitar(t, { it, fonte });
  if (t.src.some(s => s.u === it.link)) return;
  const a = frase ? avaliar(frase, papelDe(t)) : { st: Math.min(c.e.st, 2) };
  if (frase !== it.titulo && a.st > c.e.st) a.st = c.e.st;
  if (a.ignorar) { c.motivo = a.ignorar; return; }
  // outro clube da Série A citado ANTES do destino: a ação da manchete é dele, não desta negociação
  const ordemClubes = clubesNoTitulo(it.titulo);
  const iTo = ordemClubes.indexOf(t.to), iOutro = ordemClubes.findIndex(x => x !== t.to && x !== t.fr);
  if (frase === it.titulo && !a.desmente && a.st < 3 && iOutro >= 0 && (iTo < 0 || iOutro < iTo)) return;
  const ultima = Math.max(...t.src.map(s => s.d));
  const maxSt = Math.max(...t.src.map(s => s.st));
  if (a.desmente) {
    // só derruba negociação aberta, com fonte forte e notícia mais nova que tudo que já temos
    if (maxSt < 3 && fonte.w >= 30 && it.data > ultima && !auto.fora[t.id]) {
      auto.fora[t.id] = { d: it.data, h: fonte.h, u: it.link, p: t.p };
      for (const n of auto.neg) if (n.troca === t.id && !auto.fora[n.id] && !n.src.some(s => s.st >= 2)) { auto.fora[n.id] = { ...auto.fora[t.id], p: n.novo.p }; diz(`✗ SAI DO SITE  ${n.novo.p}: dependia da troca por ${t.p}.`); }
      nDesm++; diz(`✗ SAI DO SITE  ${t.p} → ${nomeClube(t.to)}: desmentido/recuo em ${fonte.n}. "${it.titulo}"`);
    }
    return;
  }
  if (maxSt === 3 && a.st < 3) return;                                         // já assinou: notícia de negociação é velha
  let st = estagioPermitido(a.st, fonte, t);
  if (!trazNovidade(t.src, { h: fonte.h, st, d: it.data }, fonte.w >= 30 && auto.fora[t.id])) return;
  if (!await linkVivo(it.link)) { diz(`· link quebrado, ignorado: ${it.link}`); return; }
  const conf = await conferir(it, { ...a, st }, t);
  if (!conf.ok) return;
  if (conf.st !== st) { st = conf.st; if (maxSt === 3 && st < 3 || !trazNovidade(t.src, { h: fonte.h, st, d: it.data }, fonte.w >= 30 && auto.fora[t.id])) return; }
  const n = autoDe(t);
  if (n.novo && semOrigemReal(t.fr)) { const o = origemNaMateria(await materia(it.link), { jogador: t.p, to: t.to, clubes: CLUBES_ORIGEM }); if (o) { t.fr = n.novo.fr = o; diz(`  ${t.p}: agora sei que vem de ${nomeClube(o)} (${fonte.n})`); } }
  if (n.src.length >= MAX_FONTES_AUTO && st <= maxSt && it.data <= ultima) return;
  abrirEspaco(n.src, MAX_FONTES_AUTO);
  if (auto.fora[t.id] && fonte.w >= 30 && it.data > auto.fora[t.id].d) { delete auto.fora[t.id]; diz(`↺ VOLTA AO SITE ${t.p} → ${nomeClube(t.to)}: notícia nova em ${fonte.n}.`); }
  const texto = redigir({ st, jogador: t.p, de: nomeClube(t.fr), para: nomeClube(t.to), titulo: recorte(it.titulo, t.p), forma: a.forma, cautela: conf.cautela });
  const s = { h: fonte.h, d: it.data, st, t: texto, u: it.link };
  n.src.push(s); t.src.push({ h: s.h, d: s.d, st, u: s.u });
  // saiu o acerto com valor: ele toma o lugar do valor da proposta (valor conferido à mão, vc, não muda)
  const vAcerto = st >= 2 && n.novo && !n.novo.vc && !(n.novo.vs >= st) && valor(recorte(it.titulo, t.p));
  if (vAcerto && (!n.novo.v || n.novo.vs !== undefined)) { n.novo.v = vAcerto; n.novo.vs = st; }
  auto.fontes[fonte.h] = fonte;
  if (st === 3) fecharOutras(t, it.data, fonte.h, it.link);
  nAtual++; diz(`+ ATUALIZA  ${t.p} → ${nomeClube(t.to)} [${['sondagem', 'negociação', 'acerto', 'assinado'][st]}] ${fonte.n}: "${it.titulo}"`);
  return;
}

const filaC = [...candidatos];
for (let iC = 0; iC < filaC.length; iC++) {   // a lista cresce: manchete que faltou dado volta uma vez no fim, quando as outras já foram lidas
  const c = filaC[iC];
  if (iC >= candidatos.length) delete c.motivo;
  const { it, fonte, e } = c;
  const ctx = it.clube ? [it.clube] : [];
  const t = negociacaoExistente(it.titulo, todas, nomeClube, ctx);
  if (t) { await atualizar(t, c); continue; }
  if (e.desmente || e.ignorar) { estado.vistos[it.link] = agora; continue; }

  // negociação que o site ainda não tem
  if (foraDeCampo(it.titulo)) { c.motivo = 'assunto de técnico, dirigente ou fora de campo'; continue; }
  let lido = lerNegocio(semAspas(it.titulo), { elencos, externos, ctx }), frase = it.titulo;
  const falta = x => !x.nome || !x.to || !site.CM[x.to] && !site.CM[x.fr] && x.fr;
  // manchete que não diz quem é ou para onde vai ("Grêmio anuncia meia destaque da Série B"): a própria matéria diz
  if (falta(lido) || nomeRuim(lido)) {
    const x = await lerNaMateria(it, fonte, e, ctx);
    if (x) { lido = x.lido; frase = x.frase; c.leitura = x.m; }
  }
  let { nome, fr, to, pos } = lido;
  if (!nome || !to || nomeRuim(lido)) { c.motivo = !nome || nomeRuim(lido) ? 'não identifiquei o jogador' : 'sem clube de destino'; continue; }
  if (!site.CM[to] && fr && !site.CM[fr]) { c.motivo = 'nenhum clube da Série A no negócio'; continue; }
  // clube de destino que o site ainda não conhece: só com a matéria lida, porque a manchete sozinha engana
  if (lido.novoClube && !(await materia(it.link))?.completa && !(await buscarMaterias(`"${nome}" ${to}`, i => nrm(i.titulo).includes(nrm(nome)))).some(x => x.m.frases.some(f => nrm(f).includes(nrm(to))))) { c.motivo = 'destino desconhecido e matéria fechada'; continue; }
  if (!fr) {
    fr = await acharOrigem(nome, to, it, fonte, c.leitura);
    // o site já conhece esse jogador e a manchete cita o clube dele
    if (fr && semOrigemReal(fr)) { const x = todas.find(x => nrm(x.p) === nrm(nome) && x.fr !== to && !semOrigemReal(x.fr) && (clubesNoTitulo(it.titulo).includes(x.fr) || externoNoTitulo(it.titulo, [x.fr]) === x.fr)); if (x) fr = x.fr; }
    if (!fr) { c.motivo = 'não confirmei na matéria que é jogador'; if (iC < candidatos.length) filaC.push(c); continue; }
    if (!site.CM[to] && !site.CM[fr]) { c.motivo = 'nenhum clube da Série A no negócio'; continue; }
  }
  if (fr === to) { c.motivo = 'origem igual ao destino'; continue; }
  // jogador que já tem negociação no site: não duplico o mesmo destino nem crio o caminho inverso
  const mesmo = todas.filter(x => formasDoNome(x.p).some(f => nrm(f) === nrm(nome)) || formasDoNome(nome).some(f => nrm(f) === nrm(x.p))
    || x.to === to && x.fr === fr && nrm(x.p).split(' ')[0] === nrm(nome).split(' ')[0]);   // "Riquelme" é o Riquelme Felipe do mesmo negócio
  const igual = mesmo.find(x => x.to === to);
  if (igual && frase !== it.titulo) { await atualizar(igual, c, frase); continue; }
  if (mesmo.some(x => x.to === to || (x.to === fr && x.fr === to))) { c.motivo = 'jogador já tem essa negociação no site (manchete não bateu com ela)'; continue; }
  let a = frase ? avaliar(frase, papelDe({ p: nome, fr, to }), { estrito: true }) : { st: Math.min(e.st, 2) };   // sem frase inteira, no máximo acerto
  if (frase && frase !== it.titulo && a.st > e.st) a.st = e.st;   // a matéria nunca passa do que a manchete afirma
  // o elenco dizia um clube, mas a manchete mostra que quem vende é o outro (jogador que estava emprestado)
  if (a.invertido) { [fr, to] = [to, fr]; a = avaliar(frase, papelDe({ p: nome, fr, to }), { estrito: true }); if (a.invertido) { c.motivo = a.ignorar; continue; } }
  if (mesmo.some(x => x.to === to)) { c.motivo = 'jogador já tem essa negociação no site (manchete não bateu com ela)'; continue; }
  if (a.ignorar || a.desmente) { c.motivo = a.ignorar || 'recuo de negociação que não está no site'; continue; }
  // notícia mais velha que o acerto dele com outro clube: esse interesse já passou
  const fechou = mesmo.find(x => x.to !== to && (x.fr === fr || semOrigemReal(fr)) && !auto.fora[x.id] && x.src.some(s => s.st >= 2 && s.d > it.data));
  if (fechou && a.st < 3) { c.motivo = `notícia anterior ao acerto dele com o ${nomeClube(fechou.to)}`; continue; }
  c.e = a;
  const ch = nrm(nome) + '>' + to;
  if (!novas.has(ch)) novas.set(ch, { nome, fr, to, pos, itens: [], elenco: lido.elenco });
  const g = novas.get(ch); g.itens.push(c); if (semOrigemReal(g.fr) && !semOrigemReal(fr)) g.fr = fr; g.pos = g.pos || pos;
}

// ---------- trocas: quem mais entra na negociação? ----------
for (const { t, itens: L } of suspeitas.values()) {
  const provas = [], pistas = [], abertas = new Set();
  // fonte de fora da lista dá só a pista do nome; quem prova é fonte confiável
  const olhar = async ({ it, fonte }) => {
    if (abertas.has(it.link) || fonte && provas.some(p => p.fonte.h === fonte.h)) return;
    abertas.add(it.link);
    const m = await materia(it.link);
    if (m?.data && agora - m.data > JANELA) return;
    const x = acharTroca([recorte(it.titulo, t.p), ...(m?.frases || [])], { jogador: t.p, elenco: site.ESC[t.to].p });
    // a busca às vezes traz só o dia; a hora certa é a da própria matéria
    if (x) (fonte ? provas : pistas).push({ ...x, it: { ...it, data: m?.data && m.data <= agora ? m.data : it.data }, fonte });
  };
  const bing = q => ({ url: `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=pt-br&cc=BR&qft=${encodeURIComponent('sortbydate="1"')}` });
  const google = q => ({ url: `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:4d')}&hl=pt-BR&gl=BR&ceid=BR:pt-419`, g: true });
  const buscar = async ({ url, g }, nomes) => {
    let L = []; try { L = lerFeed(await baixar(url)); } catch { /* busca fora do ar: vale o que já li */ }
    L = L.filter(i => i.data && agora - i.data <= JANELA && nomes.some(n => nrm(i.titulo).includes(nrm(n))))
      .map(i => g ? { ...i, titulo: i.titulo.replace(/ - [^-]+$/, ''), host: hostDe(i.fonteUrl) } : { ...i, host: hostDe(i.link) });
    for (const it of L.slice(0, g ? 20 : 8)) await olhar({ it, fonte: fonteDe(it.host) });
  };
  for (const i of L) await olhar(i);
  const bastam = () => new Set(provas.map(p => p.fonte.h)).size >= 2;
  if (!bastam()) await buscar(bing(`"${t.p}" ${nomeClube(t.fr)} ${nomeClube(t.to)} troca`), [t.p]);
  const nomePista = (provas[0] || pistas[0])?.nome;
  if (nomePista && !bastam()) await buscar(bing(`"${nomePista}" "${t.p}"`), [t.p, nomePista]);
  if (nomePista && !bastam()) await buscar(google(`"${nomePista}" "${t.p}"`), [t.p, nomePista]);
  if (!provas.length) { diz(`· a manchete fala em troca por ${t.p}, mas não achei o outro jogador em fonte confiável${nomePista ? ` (pista: ${nomePista})` : ''}.`); continue; }
  const votos = {}; for (const p of provas) (votos[p.nome] ||= []).push(p);
  const [nome, P1] = Object.entries(votos).sort((a, b) => b[1].length - a[1].length)[0];
  const aceita = P1.filter(p => p.aceita).length * 2 >= P1.length, falta = P1.some(p => p.falta);
  P1.sort((a, b) => (b.aceita === aceita) - (a.aceita === aceita) || b.fonte.w - a.fonte.w || b.it.data - a.it.data);
  const textos = redigirTroca({ jogador: t.p, outro: nome, de: nomeClube(t.fr), para: nomeClube(t.to), aceita, falta });
  // card do jogador negociado: registro uma vez, e de novo só se o comprador passar a aceitar
  const n = autoDe(t);
  if (!n.src.some(s => s.troca === nome && (s.aceita || !aceita)) && !t.src.some(s => s.st === 3)) {
    const p = P1[0], ja = n.src.findIndex(s => s.u === p.it.link);
    const s = { h: p.fonte.h, d: p.it.data, st: 1, t: textos.principal, u: p.it.link, troca: nome, ...(aceita ? { aceita } : {}) };
    if (ja >= 0) n.src[ja] = { ...s, st: Math.max(1, n.src[ja].st) }; else { abrirEspaco(n.src, MAX_FONTES_AUTO); n.src.push(s); t.src.push({ h: s.h, d: s.d, st: 1, u: s.u }); }
    auto.fontes[p.fonte.h] = p.fonte; nAtual++;
    diz(`⇄ TROCA     ${textos.principal} (${P1.map(x => x.fonte.n).join(', ')})`);
  }
  // card do outro jogador, no caminho inverso
  const outra = todas.find(x => x.to === t.fr && x.fr === t.to && nrm(x.p) === nrm(nome));
  if (outra) continue;
  const ch = nrm(nome) + '>' + t.fr, pos = P1.map(p => p.pos).find(Boolean) || POS_LETRA[P1[0].letra] || '';
  novas.set(ch, { nome, fr: t.to, to: t.fr, pos, elenco: t.to, troca: { id: t.id, por: t.p, texto: textos.outro }, itens: P1.map(p => ({ it: p.it, fonte: p.fonte, e: { st: 1 } })) });
}

/** Procura a foto do jogador e grava em fotos/k.jpg. Devolve o crédito, ou null se nenhuma fonte tem. g = {nome, fr, to, pos, itens, elenco, troca} */
async function acharFoto(g, k) {
  // Ordem:
  //  1. foto dele em campo: imagem da própria notícia ou de matéria recente sobre ele, de fonte confiável,
  //     com legenda que cita o jogador (a cena fica inteira; só é ajustada ao quadro vertical do site);
  //  2. retrato dele no cadastro, quando o cadastro o coloca no clube da notícia;
  //  3. retrato da Wikipédia;
  //  4. retrato do cadastro mesmo com outro clube (último clube conhecido);
  //  5. foto de matéria fechada só no rosto, quando não há nenhuma mais aberta;
  //  6. só em último caso, a miniatura da tira do elenco: ela tem 96 px e ampliada fica borrada.
  let credito = null;
  const tentar = async o => { if (!o || !(o.img || o.pronto) || !k) return false; try { await salvarFoto(o.img, k, o); credito = o; return true; } catch { return false; } };
  const clubesG = [g.fr, g.to].filter(x => !semOrigemReal(x)).map(nomeClube);
  const proprias = g.troca ? [] : g.itens.filter(c => !/^https:\/\/(x\.com|news\.google\.com)\//.test(c.it.link)).map(c => ({ link: c.it.link, fonte: c.fonte.n, img: c.it.imagem }));
  const campo = k ? await fotoEmCampo(g.nome, clubesG, fonteDe, hostDe, { baixar, lerFeed, UA }, proprias, g.troca?.por).catch(() => null) : null;
  let ok = !!campo && !campo.fechada && await tentar(campo);
  const cad = !ok && k ? await fotoDoClube(g.nome, clubesG, g.pos) : null;
  if (!ok && cad && cad.clubeBate) ok = await tentar({ ...cad, como: `retrato do cadastro, clube atual (${cad.clube})` });
  if (!ok && k) { const w = await fotoDaWikipedia(g.nome); ok = await tentar(w && { ...w, como: 'retrato da Wikipédia' }); }
  if (!ok && cad) ok = await tentar({ ...cad, como: `retrato do cadastro, último clube conhecido (${cad.clube})` });
  if (!ok && campo) ok = await tentar(campo);
  // última busca: imagem de qualquer site, desde que a legenda traga o nome do jogador. Só a foto vem daí, a notícia não
  if (!ok && k) { const q = await fotoEmCampo(g.nome, clubesG, h => fonteDe(h) || { n: h }, hostDe, { baixar, lerFeed, UA }, [], g.troca?.por, true).catch(() => null); ok = await tentar(q); }
  if (!ok && g.elenco && await fotoDoElenco(g.elenco, g.nome, k)) { ok = true; credito = { rotulo: 'Foto oficial', fonte: nomeClube(g.elenco), link: site.EF[g.elenco].u, como: 'miniatura do elenco (baixa resolução, trocar)' }; }
  return ok ? { como: 'foto', ...credito } : null;
}

// negociações novas: entram com qualquer fonte da lista de confiáveis. Sem foto também entram, e a foto continua sendo procurada nas próximas rodadas
let nNova = 0;
const aguardando = [], guardar = g => { for (const c of g.itens) if (c.it.tipo !== 'x') aguardando.push(c.it); };
const chavesUsadas = new Set([...todas.map(t => t.k), ...fs.readdirSync(P.fotos).map(f => f.replace(/\..*$/, ''))]);
for (const [ch, g] of novas) {
  const vivosG = [];
  for (const c of g.itens) if (await linkVivo(c.it.link)) vivosG.push(c); else { estado.vistos[c.it.link] = agora; diz(`· link quebrado, ignorado: ${c.it.link}`); }
  g.itens = [];
  for (const c of vivosG) {
    c.conf = await conferir(c.it, c.e, { p: g.nome, to: g.to });
    if (c.conf.ok) g.itens.push(c); else estado.vistos[c.it.link] = agora;
  }
  if (!g.itens.length) continue;
  const hosts = new Set(g.itens.map(c => c.fonte.h));
  const forte = g.itens.some(c => c.fonte.w >= 36);   // veículo menor sozinho também entra, mas o site segura a nota em 45 até outra fonte confirmar
  const rot = `${g.nome}: ${nomeClube(g.fr)} → ${nomeClube(g.to)}`;
  if (!forte && hosts.size < 2) diz(`  ${rot}: só ${[...hosts].join(', ')} noticiou; entra com nota baixa até outra fonte confirmar.`);
  // jogador que já está no site (outra negociação dele): mesma chave, e a mesma foto se já houver
  // nome de uma palavra só (Vitinho) pode ser outra pessoa: aí o clube atual também tem de ser o mesmo
  const jaTem = todas.find(x => (/ /.test(g.nome) && / /.test(x.p) || x.fr === g.fr) && (formasDoNome(x.p).some(f => nrm(f) === nrm(g.nome)) || formasDoNome(g.nome).some(f => nrm(f) === nrm(x.p))));
  let k = jaTem ? jaTem.k : null, credito = null;
  if (jaTem) g.nome = jaTem.p;
  else {
    k = chave(g.nome, chavesUsadas);
    if (!k) { nEspera++; diz(`… AGUARDA  ${rot}: sem chave livre para a foto.`); guardar(g); continue; }
    credito = await acharFoto(g, k);
    if (credito) diz(`  foto de ${g.nome}: ${credito.como}, ${credito.link}`); else { diz(`  ${rot}: entra sem foto; sigo procurando nas próximas rodadas.`); (estado.semFoto ||= {})[k] = agora; }
    chavesUsadas.add(k);
  }
  const t = { id: `${k}>${g.to}`, k, p: g.nome, fr: g.fr, to: g.to, base: false, src: [] };
  const n = { id: t.id, k, to: g.to, novo: { p: g.nome, pos: g.pos || 'Jogador', fr: g.fr, to: g.to, ...(g.troca ? { v: `Troca por ${g.troca.por}` } : {}) }, ...(g.troca ? { troca: g.troca.id } : {}), src: [] };
  g.itens.sort((a, b) => b.fonte.w - a.fonte.w || a.it.data - b.it.data);
  for (const c of g.itens) {
    estado.vistos[c.it.link] = agora;
    if (n.src.some(s => s.h === c.fonte.h)) continue;
    const st = estagioPermitido(c.conf.st, c.fonte, t);
    const s = { h: c.fonte.h, d: c.it.data, st, t: g.troca ? g.troca.texto : redigir({ st, jogador: g.nome, de: nomeClube(g.fr), para: nomeClube(g.to), titulo: recorte(c.it.titulo, g.nome), forma: c.e.forma, cautela: c.conf.cautela }), u: c.it.link };
    n.src.push(s); t.src.push({ h: s.h, d: s.d, st, u: s.u });
    auto.fontes[c.fonte.h] = c.fonte;
    // vs = estágio da notícia de onde saiu o valor: a calculadora do site só soma valor de acerto ou assinatura
    const v = valor(recorte(c.it.titulo, g.nome)); if (v && (!n.novo.v || n.novo.vs !== undefined && st > n.novo.vs)) { n.novo.v = v; n.novo.vs = st; }
  }
  auto.neg.push(n); todas.push(t);
  { const a = n.src.find(s => s.st === 3); if (a) fecharOutras(t, a.d, a.h, a.u); }
  if (credito) auto.fotos[k] = [credito.rotulo || 'Reprodução', credito.fonte, credito.link];
  nNova++; diz(`★ NOVA      ${rot} [${['sondagem', 'negociação', 'acerto', 'assinado'][Math.max(...n.src.map(s => s.st))]}] ${plural(n.src.length)}: "${g.itens[0].it.titulo}"`);
}
function plural(n) { return n === 1 ? '1 fonte' : n + ' fontes'; }


// ---------- negociação que entrou sem foto: continuo procurando, as que esperam há mais tempo primeiro ----------
{
  const doSite = lerSite(auto).R, semFoto = estado.semFoto ||= {}, falta = [];
  for (const n of auto.neg) if (n.novo && !site.PH[n.k] && !auto.fotos[n.k] && !auto.fora[n.id] && semFoto[n.k] !== agora && doSite.some(r => r.k === n.k) && !falta.some(x => x.k === n.k)) falta.push(n);
  falta.sort((a, b) => (semFoto[a.k] || 0) - (semFoto[b.k] || 0));
  for (const n of falta.slice(0, 4)) {
    semFoto[n.k] = agora;
    const { p, fr, to, pos } = n.novo, dono = [fr, to].find(c => elencos[c]?.some(([x]) => nrm(x) === nrm(p)));
    const c = await acharFoto({ nome: p, fr, to, pos, elenco: dono, itens: n.src.map(s => ({ it: { link: s.u }, fonte: auto.fontes[s.h] || { n: s.h } })) }, n.k);
    if (!c) { diz(`· ${p} segue sem foto; procuro de novo na próxima rodada.`); continue; }
    auto.fotos[n.k] = [c.rotulo || 'Reprodução', c.fonte, c.link]; delete semFoto[n.k];
    diz(`+ FOTO      ${p}: ${c.como}, ${c.link}`);
  }
  for (const k of Object.keys(semFoto)) if (!auto.neg.some(n => n.k === k) || site.PH[k] || auto.fotos[k]) delete semFoto[k];
}

const semEncaixe = candidatos.filter(c => c.motivo);
if (semEncaixe.length) {
  diz(`\n${semEncaixe.length} manchetes de mercado ficaram de fora por falta de dado:`);
  for (const c of semEncaixe.slice(0, 40)) diz(`   (${c.motivo}) ${c.fonte.n}: "${c.it.titulo}"`);
  // acerto ou anúncio de clube da Série A que não consegui ler: tento de novo nas próximas rodadas antes de desistir
  estado.tentativas = Object.fromEntries(Object.entries(estado.tentativas || {}).filter(([, x]) => agora - x.d < JANELA));
  for (const c of semEncaixe) {
    const repete = c.e.st >= 2 && /identifiquei|destino|não confirmei/.test(c.motivo), x = estado.tentativas[c.it.link] || { n: 0, d: agora };
    if (repete && x.n < 3) estado.tentativas[c.it.link] = { n: x.n + 1, d: agora }; else { estado.vistos[c.it.link] = agora; delete estado.tentativas[c.it.link]; }
  }
}
if (ignoradasFonte.size) diz(`\nFontes fora da lista de confiáveis (ignoradas): ${[...ignoradasFonte].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([h, n]) => `${h} (${n})`).join(', ')}`);

// ---------- grava ----------
for (const f of Object.values(auto.fontes)) if (!f.c) f.c = CORES[[...f.h].reduce((a, c) => a + c.charCodeAt(0), 0) % CORES.length];
for (const [u, d] of Object.entries(estado.vistos)) if (agora - d > 12 * DIA) delete estado.vistos[u];
// posts do X que ainda não foram resolvidos (aguardando segunda fonte ou foto) ficam guardados para a próxima rodada
estado.xAguardando = [...new Map(itens.filter(i => i.tipo === 'x' && !estado.vistos[i.link] && agora - i.data <= JANELA).map(i => [i.link, i])).values()];
// cotação do Banco Central, dia a dia: a calculadora do site usa a do dia em que cada negócio foi acertado
try { const c = await buscarCotacoes(auto.cots, agora, baixar); auto.cots = { ...auto.cots, ...c }; for (const [d, v] of Object.entries(c)) diz(`Cotação do Banco Central de ${d}: € ${v[0]} · US$ ${v[1]} · £ ${v[2]}`); }
catch (e) { diz(`· cotação do Banco Central fora do ar (${e.message}); tento de novo na próxima rodada.`); }
estado.aguardando = aguardando.filter(i => !estado.vistos[i.link]);
auto.now = agora;
auto.trava = travas(lerSite(auto).R);   // o dia do acerto fica gravado: não muda quando a notícia antiga sai da lista
diz(`\nResultado: ${nNova} negociações novas, ${nAtual} atualizações, ${nDesm} retiradas, ${nEspera} aguardando.${SECO ? '  (modo seco: nada foi gravado)' : ''}`);
if (!SECO) {
  fs.mkdirSync(path.dirname(P.json), { recursive: true });
  fs.writeFileSync(P.json, JSON.stringify(auto, null, 1));
  fs.writeFileSync(P.js, '// Gerado por ferramentas/radar/rodar.mjs. Não editar à mão.\nwindow.RADAR_AUTO=' + JSON.stringify(auto) + ';\n');
  fs.writeFileSync(P.estado, JSON.stringify(estado));
  fs.writeFileSync(P.relatorio, `Rodada de ${new Date(agora).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}\n\n` + log.join('\n') + '\n');
}
