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
import { estagio, clubesNoTitulo, externoNoTitulo, jogadorDeElenco, jogadorDesconhecido, origemNoTitulo, negociacaoExistente, avaliar, trazNovidade, POS_LETRA, abrirEspaco, posicaoDoTitulo, valor, redigir, chave, nrm, semAspas, foraDeCampo, formasDoNome, recorte, destinoNoTitulo, acertarGrafia } from './motor.mjs';
import { APELIDOS } from './fontes.mjs';
import { lerMateria, conferirMateria, formasDoClube, origemNaMateria } from './materia.mjs';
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
  itens.push(...guardadosX, ...await coletarX(estado, [...contasX.values()].map(c => c.h.slice(1)), diz));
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
const origens = new Map();   // jogador>destino -> origem achada na matéria: serve às outras manchetes do mesmo negócio
const semOrigem = [];        // acerto ou anúncio sem origem na manchete: tento de novo depois de ler as outras matérias

const novas = new Map();   // chave -> {nome, to, fr, itens:[]}
let nAtual = 0, nDesm = 0, nEspera = 0;
const suspeitas = new Map();   // id da negociação -> itens cuja manchete fala em troca ou condição
const suspeitar = (t, i) => { if (!site.ESC[t.to] || auto.fora[t.id] || t.src.some(s => s.st === 3)) return; if (!suspeitas.has(t.id)) suspeitas.set(t.id, { t, itens: [] }); suspeitas.get(t.id).itens.push(i); };
for (const it of alertas) { const t = negociacaoExistente(it.titulo, todas, nomeClube, it.clube ? [it.clube] : []); if (t) suspeitar(t, { it, fonte: null }); }
const papelDe = t => ({ jogador: t.p, fr: t.fr, to: t.to, nome: nomeClube });

const fila = [...candidatos];
for (let iFila = 0; iFila < fila.length || semOrigem.length; iFila++) {
  if (iFila >= fila.length) { fila.push(...semOrigem.splice(0)); }
  const c = fila[iFila];
  const { it, fonte, e } = c;
  const ctx = it.clube ? [it.clube] : [];
  const t = negociacaoExistente(it.titulo, todas, nomeClube, ctx);
  if (t) {
    estado.vistos[it.link] = agora;
    if (pareceTroca(recorte(it.titulo, t.p))) suspeitar(t, { it, fonte });
    if (t.src.some(s => s.u === it.link)) continue;
    const a = avaliar(it.titulo, papelDe(t));
    if (a.ignorar) { c.motivo = a.ignorar; continue; }
    // outro clube da Série A citado ANTES do destino: a ação da manchete é dele, não desta negociação
    const ordemClubes = clubesNoTitulo(it.titulo);
    const iTo = ordemClubes.indexOf(t.to), iOutro = ordemClubes.findIndex(x => x !== t.to && x !== t.fr);
    if (!a.desmente && a.st < 3 && iOutro >= 0 && (iTo < 0 || iOutro < iTo)) continue;
    const ultima = Math.max(...t.src.map(s => s.d));
    const maxSt = Math.max(...t.src.map(s => s.st));
    if (a.desmente) {
      // só derruba negociação aberta, com fonte forte e notícia mais nova que tudo que já temos
      if (maxSt < 3 && fonte.w >= 30 && it.data > ultima && !auto.fora[t.id]) {
        auto.fora[t.id] = { d: it.data, h: fonte.h, u: it.link, p: t.p };
        for (const n of auto.neg) if (n.troca === t.id && !auto.fora[n.id] && !n.src.some(s => s.st >= 2)) { auto.fora[n.id] = { ...auto.fora[t.id], p: n.novo.p }; diz(`✗ SAI DO SITE  ${n.novo.p}: dependia da troca por ${t.p}.`); }
        nDesm++; diz(`✗ SAI DO SITE  ${t.p} → ${nomeClube(t.to)}: desmentido/recuo em ${fonte.n}. "${it.titulo}"`);
      }
      continue;
    }
    if (maxSt === 3 && a.st < 3) continue;                                         // já assinou: notícia de negociação é velha
    let st = estagioPermitido(a.st, fonte, t);
    if (!trazNovidade(t.src, { h: fonte.h, st, d: it.data }, fonte.w >= 30 && auto.fora[t.id])) continue;
    if (!await linkVivo(it.link)) { diz(`· link quebrado, ignorado: ${it.link}`); continue; }
    const conf = await conferir(it, { ...a, st }, t);
    if (!conf.ok) continue;
    if (conf.st !== st) { st = conf.st; if (maxSt === 3 && st < 3 || !trazNovidade(t.src, { h: fonte.h, st, d: it.data }, fonte.w >= 30 && auto.fora[t.id])) continue; }
    const n = autoDe(t);
    if (n.src.length >= MAX_FONTES_AUTO && st <= maxSt && it.data <= ultima) continue;
    abrirEspaco(n.src, MAX_FONTES_AUTO);
    if (auto.fora[t.id] && fonte.w >= 30 && it.data > auto.fora[t.id].d) { delete auto.fora[t.id]; diz(`↺ VOLTA AO SITE ${t.p} → ${nomeClube(t.to)}: notícia nova em ${fonte.n}.`); }
    const texto = redigir({ st, jogador: t.p, de: nomeClube(t.fr), para: nomeClube(t.to), titulo: recorte(it.titulo, t.p), forma: a.forma, cautela: conf.cautela });
    const s = { h: fonte.h, d: it.data, st, t: texto, u: it.link };
    n.src.push(s); t.src.push({ h: s.h, d: s.d, st, u: s.u });
    // saiu o acerto com valor: ele toma o lugar do valor da proposta (valor conferido à mão, vc, não muda)
    const vAcerto = st >= 2 && n.novo && !n.novo.vc && !(n.novo.vs >= st) && valor(recorte(it.titulo, t.p));
    if (vAcerto && (!n.novo.v || n.novo.vs !== undefined)) { n.novo.v = vAcerto; n.novo.vs = st; }
    auto.fontes[fonte.h] = fonte;
    nAtual++; diz(`+ ATUALIZA  ${t.p} → ${nomeClube(t.to)} [${['sondagem', 'negociação', 'acerto', 'assinado'][st]}] ${fonte.n}: "${it.titulo}"`);
    continue;
  }
  if (e.desmente || e.ignorar) { estado.vistos[it.link] = agora; continue; }

  // negociação que o site ainda não tem
  if (foraDeCampo(it.titulo)) { c.motivo = 'assunto de técnico, dirigente ou fora de campo'; continue; }
  const tit = semAspas(it.titulo);
  const clubes = clubesNoTitulo(tit);
  const jog = jogadorDeElenco(tit, elencos, [...clubes, ...ctx], clubes);
  let nome, fr, to, pos = posicaoDoTitulo(tit);
  if (jog) {
    nome = jog.nome; fr = jog.clube; pos = pos || jog.pos;
    const dest = destinoNoTitulo(tit);
    to = (dest !== fr && dest) || clubes.find(x => x !== fr) || externoNoTitulo(tit, externos);
  } else {
    nome = jogadorDesconhecido(tit);
    to = destinoNoTitulo(tit) || clubes[0];
    if (nome && to) {
      const o = origemNoTitulo(tit, nome);
      if (o) {
        const idA = Object.entries(APELIDOS).find(([, f]) => f.some(x => nrm(x) === nrm(o)));
        fr = idA ? idA[0] : externos.find(x => nrm(x.replace(/ \(.*\)$/, '')) === nrm(o)) || o;
        if (fr === to) to = clubes.find(x => x !== fr);
      } else if (e.st >= 2) {
        const ch = nrm(nome) + '>' + to;
        if (!origens.has(ch)) { const o2 = origemNaMateria(await materia(it.link), { jogador: nome, to, clubes: CLUBES_ORIGEM }); if (o2) { origens.set(ch, o2); diz(`  origem de ${nome} lida na matéria: ${nomeClube(o2)} (${fonte.n})`); } }
        fr = origens.get(ch);
        if (!fr && !c.voltou) { c.voltou = true; semOrigem.push(c); continue; }
      }
    }
  }
  if (!nome || !to || !fr || fr === to) { c.motivo = !nome ? 'não identifiquei o jogador' : !to ? 'sem clube de destino' : 'sem clube de origem'; continue; }
  // jogador que já tem negociação no site: não duplico o mesmo destino nem crio o caminho inverso
  const mesmo = todas.filter(x => formasDoNome(x.p).some(f => nrm(f) === nrm(nome)) || formasDoNome(nome).some(f => nrm(f) === nrm(x.p)));
  if (mesmo.some(x => x.to === to || (x.to === fr && x.fr === to))) { c.motivo = 'jogador já tem essa negociação no site (manchete não bateu com ela)'; continue; }
  let a = avaliar(it.titulo, papelDe({ p: nome, fr, to }), { estrito: true });
  // o elenco dizia um clube, mas a manchete mostra que quem vende é o outro (jogador que estava emprestado)
  if (a.invertido) { [fr, to] = [to, fr]; a = avaliar(it.titulo, papelDe({ p: nome, fr, to }), { estrito: true }); if (a.invertido) { c.motivo = a.ignorar; continue; } }
  if (mesmo.some(x => x.to === to)) { c.motivo = 'jogador já tem essa negociação no site (manchete não bateu com ela)'; continue; }
  if (a.ignorar || a.desmente) { c.motivo = a.ignorar || 'recuo de negociação que não está no site'; continue; }
  c.e = a;
  const ch = nrm(nome) + '>' + to;
  if (!novas.has(ch)) novas.set(ch, { nome, fr, to, pos, itens: [], elenco: jog ? jog.clube : null });
  const g = novas.get(ch); g.itens.push(c); g.pos = g.pos || pos;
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
  if (P1.length < 2 && !P1.some(p => p.fonte.w >= 36)) { diz(`… AGUARDA  troca de ${t.p} por ${nome}: só ${P1[0].fonte.n} noticiou; espero uma segunda fonte.`); for (const i of L) delete estado.vistos[i.it.link]; nEspera++; continue; }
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

// negociações novas: exigem fonte forte ou duas fontes diferentes, e foto
let nNova = 0;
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
  const forte = g.itens.some(c => c.fonte.w >= 36);   // sozinho, só grande veículo; os demais precisam de segunda fonte
  const rot = `${g.nome}: ${nomeClube(g.fr)} → ${nomeClube(g.to)}`;
  if (!forte && hosts.size < 2) { nEspera++; diz(`… AGUARDA  ${rot}: só ${[...hosts].join(', ')} noticiou; espero uma segunda fonte.`); continue; } // links NÃO viram "vistos": tento de novo
  // jogador que já tem foto no site (outra negociação dele): reaproveito a mesma chave e a mesma foto
  // nome de uma palavra só (Vitinho) pode ser outra pessoa: aí o clube atual também tem de ser o mesmo
  const jaTem = todas.find(x => (site.PH[x.k] || auto.fotos[x.k]) && (/ /.test(g.nome) && / /.test(x.p) || x.fr === g.fr) && (formasDoNome(x.p).some(f => nrm(f) === nrm(g.nome)) || formasDoNome(g.nome).some(f => nrm(f) === nrm(x.p))));
  let k = jaTem ? jaTem.k : null, credito = null;
  if (jaTem) g.nome = jaTem.p;
  else {
    k = chave(g.nome, chavesUsadas);
    // Ordem:
    //  1. foto dele em campo: imagem da própria notícia ou de matéria recente sobre ele, de fonte confiável,
    //     com legenda que cita o jogador (a cena fica inteira; só é ajustada ao quadro vertical do site);
    //  2. retrato dele no cadastro, quando o cadastro o coloca no clube da notícia;
    //  3. retrato da Wikipédia;
    //  4. retrato do cadastro mesmo com outro clube (último clube conhecido);
    //  5. foto de matéria fechada só no rosto, quando não há nenhuma mais aberta;
    //  6. só em último caso, a miniatura da tira do elenco: ela tem 96 px e ampliada fica borrada.
    const tentar = async o => { if (!o || !(o.img || o.pronto) || !k) return false; try { await salvarFoto(o.img, k, o); credito = o; return true; } catch { return false; } };
    const proprias = g.troca ? [] : g.itens.filter(c => !/^https:\/\/(x\.com|news\.google\.com)\//.test(c.it.link)).map(c => ({ link: c.it.link, fonte: c.fonte.n, img: c.it.imagem }));
    const campo = k ? await fotoEmCampo(g.nome, [nomeClube(g.fr), nomeClube(g.to)], fonteDe, hostDe, { baixar, lerFeed, UA }, proprias, g.troca?.por).catch(() => null) : null;
    let ok = !!campo && !campo.fechada && await tentar(campo);
    const cad = !ok && k ? await fotoDoClube(g.nome, [nomeClube(g.fr), nomeClube(g.to)], g.pos) : null;
    if (!ok && cad && cad.clubeBate) ok = await tentar({ ...cad, como: `retrato do cadastro, clube atual (${cad.clube})` });
    if (!ok && k) { const w = await fotoDaWikipedia(g.nome); ok = await tentar(w && { ...w, como: 'retrato da Wikipédia' }); }
    if (!ok && cad) ok = await tentar({ ...cad, como: `retrato do cadastro, último clube conhecido (${cad.clube})` });
    if (!ok && campo) ok = await tentar(campo);
    if (!ok && g.elenco && await fotoDoElenco(g.elenco, g.nome, k)) { ok = true; credito = { rotulo: 'Foto oficial', fonte: nomeClube(g.elenco), link: site.EF[g.elenco].u, como: 'miniatura do elenco (baixa resolução, trocar)' }; }
    if (!ok) { nEspera++; diz(`… AGUARDA  ${rot}: não achei foto do jogador em nenhuma fonte.`); continue; }
    if (credito.como) diz(`  foto de ${g.nome}: ${credito.como}, ${credito.link}`);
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
  if (credito) auto.fotos[k] = [credito.rotulo || 'Reprodução', credito.fonte, credito.link];
  nNova++; diz(`★ NOVA      ${rot} [${['sondagem', 'negociação', 'acerto', 'assinado'][Math.max(...n.src.map(s => s.st))]}] ${plural(n.src.length)}: "${g.itens[0].it.titulo}"`);
}
function plural(n) { return n === 1 ? '1 fonte' : n + ' fontes'; }

const semEncaixe = candidatos.filter(c => c.motivo);
if (semEncaixe.length) {
  diz(`\n${semEncaixe.length} manchetes de mercado ficaram de fora por falta de dado:`);
  for (const c of semEncaixe.slice(0, 40)) diz(`   (${c.motivo}) ${c.fonte.n}: "${c.it.titulo}"`);
  for (const c of semEncaixe) estado.vistos[c.it.link] = agora;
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
