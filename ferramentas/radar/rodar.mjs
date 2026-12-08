// Radar automático: coleta notícias, valida fonte e notícia, e publica em dados/radar-auto.js.
// Uso:  node ferramentas/radar/rodar.mjs          (roda e publica)
//       node ferramentas/radar/rodar.mjs --seco   (só mostra o que faria, não grava nada)
import fs from 'node:fs';
import path from 'node:path';
import { baixar, lerFeed, UA } from './rss.mjs';
import { lerSite, RAIZ } from './site.mjs';
import { CONFIAVEIS, CONTAS_X, CORES, feeds } from './fontes.mjs';
import { coletarX } from './x.mjs';
import { estagio, clubesNoTitulo, externoNoTitulo, jogadorDeElenco, jogadorDesconhecido, origemNoTitulo, negociacaoExistente, posicaoDoTitulo, valor, redigir, chave, nrm, semAspas, foraDeCampo, formasDoNome } from './motor.mjs';
import { APELIDOS } from './fontes.mjs';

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
  itens.push(...await coletarX(estado, [...contasX.values()].map(c => c.h.slice(1)), diz));
  return itens;
}

// ---------- foto ----------
async function imagemDaMateria(url) {
  if (/news\.google\.com/.test(url)) return '';
  try {
    const h = await baixar(url, { ms: 15000 });
    const m = h.match(/<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/i) || h.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i);
    return m ? m[1].replace(/&amp;/g, '&') : '';
  } catch { return ''; }
}
async function salvarFoto(urlImg, k) {
  const r = await fetch(urlImg, { headers: { 'user-agent': UA } });
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('não é imagem');
  let buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 8000) throw new Error('imagem pequena demais');
  try {
    const sharp = (await import('sharp')).default;   // opcional: recorta em 480x600 focando o rosto
    buf = await sharp(buf).resize(480, 600, { fit: 'cover', position: 'attention' }).jpeg({ quality: 84 }).toBuffer();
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
/** Ajusta o estágio conforme a confiança da fonte. Devolve o estágio permitido. */
function estagioPermitido(st, fonte, t) {
  const max = t.src.length ? Math.max(...t.src.map(s => s.st)) : -1;
  if (fonte.w < 26 && t.src.length) st = Math.min(st, Math.max(max, 0));       // site de torcida confirma, não sobe estágio
  if (st === 3 && fonte.w < 36 && !t.src.some(s => s.h !== fonte.h && s.st >= 2)) st = 2; // "assinado" exige veículo grande ou segunda fonte
  return st;
}

// ---------- rodada ----------
const itens = await coletar();
const vistosTit = new Set();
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
  if (!fonte) { cont.fonte++; ignoradasFonte.set(it.host, (ignoradasFonte.get(it.host) || 0) + 1); estado.vistos[it.link] = agora; continue; }
  const e = estagio(it.titulo);
  if (e.ignorar) { cont.ruido++; estado.vistos[it.link] = agora; continue; }
  candidatos.push({ it, fonte, e });
}
diz(`Filtro: ${candidatos.length} manchetes de mercado em fonte confiável. Fora: ${cont.velho} antigas, ${cont.visto} já vistas, ${cont.fonte} de fonte não confiável, ${cont.ruido} sem relação com negociação.`);

const novas = new Map();   // chave -> {nome, to, fr, itens:[]}
let nAtual = 0, nDesm = 0;

for (const c of candidatos) {
  const { it, fonte, e } = c;
  const ctx = it.clube ? [it.clube] : [];
  const t = negociacaoExistente(it.titulo, todas, nomeClube, ctx);
  if (t) {
    estado.vistos[it.link] = agora;
    if (t.src.some(s => s.u === it.link)) continue;
    // outro clube da Série A citado ANTES do destino: a ação da manchete é dele, não desta negociação
    const ordemClubes = clubesNoTitulo(it.titulo);
    const iTo = ordemClubes.indexOf(t.to), iOutro = ordemClubes.findIndex(x => x !== t.to && x !== t.fr);
    if (!e.desmente && iOutro >= 0 && (iTo < 0 || iOutro < iTo)) continue;
    const ultima = Math.max(...t.src.map(s => s.d));
    const maxSt = Math.max(...t.src.map(s => s.st));
    if (e.desmente) {
      // só derruba negociação aberta, com fonte forte e notícia mais nova que tudo que já temos
      if (maxSt < 3 && fonte.w >= 30 && it.data > ultima && !auto.fora[t.id]) {
        auto.fora[t.id] = { d: it.data, h: fonte.h, u: it.link, p: t.p };
        nDesm++; diz(`✗ SAI DO SITE  ${t.p} → ${nomeClube(t.to)}: desmentido/recuo em ${fonte.n}. "${it.titulo}"`);
      }
      continue;
    }
    const st = estagioPermitido(e.st, fonte, t);
    if (t.src.some(s => s.h === fonte.h && s.st >= st)) continue;                 // essa fonte não trouxe nada novo
    if (!await linkVivo(it.link)) { diz(`· link quebrado, ignorado: ${it.link}`); continue; }
    const n = autoDe(t);
    if (n.src.length >= MAX_FONTES_AUTO) continue;
    if (auto.fora[t.id] && fonte.w >= 30 && it.data > auto.fora[t.id].d) { delete auto.fora[t.id]; diz(`↺ VOLTA AO SITE ${t.p} → ${nomeClube(t.to)}: notícia nova em ${fonte.n}.`); }
    const texto = redigir({ st, jogador: t.p, de: nomeClube(t.fr), para: nomeClube(t.to), titulo: it.titulo });
    const s = { h: fonte.h, d: it.data, st, t: texto, u: it.link };
    n.src.push(s); t.src.push({ h: s.h, d: s.d, st, u: s.u });
    auto.fontes[fonte.h] = fonte;
    nAtual++; diz(`+ ATUALIZA  ${t.p} → ${nomeClube(t.to)} [${['sondagem', 'negociação', 'acerto', 'assinado'][st]}] ${fonte.n}: "${it.titulo}"`);
    continue;
  }
  if (e.desmente) { estado.vistos[it.link] = agora; continue; }

  // negociação que o site ainda não tem
  if (foraDeCampo(it.titulo)) { c.motivo = 'assunto de técnico, dirigente ou fora de campo'; continue; }
  const tit = semAspas(it.titulo);
  const clubes = clubesNoTitulo(tit);
  const jog = jogadorDeElenco(tit, elencos, [...clubes, ...ctx], clubes);
  let nome, fr, to, pos = posicaoDoTitulo(tit);
  if (jog) {
    nome = jog.nome; fr = jog.clube; pos = pos || jog.pos;
    to = clubes.find(x => x !== fr) || externoNoTitulo(tit, externos);
  } else {
    nome = jogadorDesconhecido(tit);
    to = clubes[0];
    if (nome && to) {
      const o = origemNoTitulo(tit, nome);
      if (o) {
        const idA = Object.entries(APELIDOS).find(([, f]) => f.some(x => nrm(x) === nrm(o)));
        fr = idA ? idA[0] : externos.find(x => nrm(x.replace(/ \(.*\)$/, '')) === nrm(o)) || o;
        if (fr === to) to = clubes.find(x => x !== fr);
      }
    }
  }
  if (!nome || !to || !fr || fr === to) { c.motivo = !nome ? 'não identifiquei o jogador' : !to ? 'sem clube de destino' : 'sem clube de origem'; continue; }
  // jogador que já tem negociação no site: não duplico o mesmo destino nem crio o caminho inverso
  const mesmo = todas.filter(x => formasDoNome(x.p).some(f => nrm(f) === nrm(nome)) || formasDoNome(nome).some(f => nrm(f) === nrm(x.p)));
  if (mesmo.some(x => x.to === to || (x.to === fr && x.fr === to))) { c.motivo = 'jogador já tem essa negociação no site (manchete não bateu com ela)'; continue; }
  const ch = nrm(nome) + '>' + to;
  if (!novas.has(ch)) novas.set(ch, { nome, fr, to, pos, itens: [], elenco: jog ? jog.clube : null });
  const g = novas.get(ch); g.itens.push(c); g.pos = g.pos || pos;
}

// negociações novas: exigem fonte forte ou duas fontes diferentes, e foto
let nNova = 0, nEspera = 0;
const chavesUsadas = new Set([...todas.map(t => t.k), ...fs.readdirSync(P.fotos).map(f => f.replace(/\..*$/, ''))]);
for (const [ch, g] of novas) {
  const vivosG = [];
  for (const c of g.itens) if (await linkVivo(c.it.link)) vivosG.push(c); else { estado.vistos[c.it.link] = agora; diz(`· link quebrado, ignorado: ${c.it.link}`); }
  g.itens = vivosG;
  if (!g.itens.length) continue;
  const hosts = new Set(g.itens.map(c => c.fonte.h));
  const forte = g.itens.some(c => c.fonte.w >= 36);   // sozinho, só grande veículo; os demais precisam de segunda fonte
  const rot = `${g.nome}: ${nomeClube(g.fr)} → ${nomeClube(g.to)}`;
  if (!forte && hosts.size < 2) { nEspera++; diz(`… AGUARDA  ${rot}: só ${[...hosts].join(', ')} noticiou; espero uma segunda fonte.`); continue; } // links NÃO viram "vistos": tento de novo
  // jogador que já tem foto no site (outra negociação dele): reaproveito a mesma chave e a mesma foto
  const jaTem = todas.find(x => (site.PH[x.k] || auto.fotos[x.k]) && (formasDoNome(x.p).some(f => nrm(f) === nrm(g.nome)) || formasDoNome(g.nome).some(f => nrm(f) === nrm(x.p))));
  let k = jaTem ? jaTem.k : null, credito = null;
  if (jaTem) g.nome = jaTem.p;
  else if (g.elenco && await fotoDoElenco(g.elenco, g.nome, k = chave(g.nome, chavesUsadas))) {
    // jogador de elenco da Série A: foto oficial do clube (rosto e camisa certos, sem depender da matéria)
    chavesUsadas.add(k);
    auto.fotos[k] = ['Foto oficial', nomeClube(g.elenco), site.EF[g.elenco].u];
  } else {
    let img = g.itens.map(c => c.it.imagem).find(Boolean); credito = g.itens.find(c => c.it.imagem);
    if (!img) for (const c of g.itens) { img = await imagemDaMateria(c.it.link); if (img) { credito = c; break; } }
    k = chave(g.nome, chavesUsadas);
    if (!img || !k) { nEspera++; diz(`… AGUARDA  ${rot}: sem foto do jogador ainda.`); continue; }
    try { await salvarFoto(img, k); } catch (e) { nEspera++; diz(`… AGUARDA  ${rot}: não consegui baixar a foto (${e.message}).`); continue; }
    chavesUsadas.add(k);
  }
  const t = { id: `${k}>${g.to}`, k, p: g.nome, fr: g.fr, to: g.to, base: false, src: [] };
  const n = { id: t.id, k, to: g.to, novo: { p: g.nome, pos: g.pos || 'Jogador', fr: g.fr, to: g.to }, src: [] };
  g.itens.sort((a, b) => b.fonte.w - a.fonte.w || a.it.data - b.it.data);
  for (const c of g.itens) {
    estado.vistos[c.it.link] = agora;
    if (n.src.some(s => s.h === c.fonte.h)) continue;
    const st = estagioPermitido(c.e.st, c.fonte, t);
    const s = { h: c.fonte.h, d: c.it.data, st, t: redigir({ st, jogador: g.nome, de: nomeClube(g.fr), para: nomeClube(g.to), titulo: c.it.titulo }), u: c.it.link };
    n.src.push(s); t.src.push({ h: s.h, d: s.d, st, u: s.u });
    auto.fontes[c.fonte.h] = c.fonte;
    const v = valor(c.it.titulo); if (v && !n.novo.v) n.novo.v = v;
  }
  auto.neg.push(n); todas.push(t);
  if (credito) auto.fotos[k] = ['Reprodução', credito.fonte.n, credito.it.link];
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
auto.now = agora;
diz(`\nResultado: ${nNova} negociações novas, ${nAtual} atualizações, ${nDesm} retiradas, ${nEspera} aguardando.${SECO ? '  (modo seco: nada foi gravado)' : ''}`);
if (!SECO) {
  fs.mkdirSync(path.dirname(P.json), { recursive: true });
  fs.writeFileSync(P.json, JSON.stringify(auto, null, 1));
  fs.writeFileSync(P.js, '// Gerado por ferramentas/radar/rodar.mjs. Não editar à mão.\nwindow.RADAR_AUTO=' + JSON.stringify(auto) + ';\n');
  fs.writeFileSync(P.estado, JSON.stringify(estado));
  fs.writeFileSync(P.relatorio, `Rodada de ${new Date(agora).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}\n\n` + log.join('\n') + '\n');
}
