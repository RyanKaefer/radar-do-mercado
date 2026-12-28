// Quem é o reforço que chega de fora: idade, posição, valor de mercado, minutos e gols do ano. Quatro caminhos, do melhor para o pior:
//   1. busca do Transfermarkt;  2. Wikidata, que guarda o número do jogador no Transfermarkt (quando a busca não abre, como na nuvem do GitHub);
//   3. ESPN: idade e posição, sem valor;  4. o que o Radar já sabe.
// Os caminhos 3 e 4 dão uma nota provisória (prov), refeita quando um dos dois primeiros responder.
import {mesmoClube} from '../ferramentas/radar/foto.mjs';

export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const partes = s => norm(s).split(/[ -]+/).filter(Boolean);
export const parecido = (a, b) => { const A = partes(a), B = partes(b); return A.every(x => B.includes(x)) || B.every(x => A.includes(x)); };
/** Setores possíveis pela posição que o Radar escreve ("Jogador" não diz nada). */
export const setores = p => /goleiro/i.test(p) ? 'G' : /zagueiro|lateral|defensor/i.test(p) ? 'D' : /meia-atacante/i.test(p) ? 'MA' : /volante|meia|meio/i.test(p) ? 'M' : /atacante|ponta|centro/i.test(p) ? 'A' : 'GDMA';
// quem joga na beirada aparece ora como meia, ora como atacante, ora como lateral: só briga de verdade elimina
export const briga = (s, p) => { const t = setores(p); return !t.includes(s) && ((s === 'G') !== (t === 'G') || (s === 'A' && t === 'D') || (s === 'D' && t === 'A')); };

const NAVEGADOR = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9'}, CLIENTE = {'User-Agent': 'leitor-de-noticias-de-futebol/1.0 (nodejs)'};
export const pega = async (u, como, cab = NAVEGADOR) => { const r = await fetch(u, {headers: cab, signal: AbortSignal.timeout(12_000)}); if (!r.ok) throw new Error(r.status + ' ' + new URL(u).host); return r[como](); };
const API = 'https://tmapi-alpha.transfermarkt.technology/', q = encodeURIComponent;
const SIGLA = {GOL: 'G', ZAG: 'D', LE: 'D', LD: 'D', VOL: 'M', MC: 'M', MEI: 'M', ME: 'M', MD: 'M', PE: 'A', PD: 'A', SA: 'A', CA: 'A'};
// pelo número, porque o nome da posição muda com o idioma da resposta
export const POSICAO = {1: 'Goleiro', 2: 'Zagueiro', 3: 'Zagueiro', 4: 'Lateral-esquerdo', 5: 'Lateral-direito', 6: 'Volante', 7: 'Meio-campista', 8: 'Meio-campista', 9: 'Meio-campista', 10: 'Meia', 11: 'Ponta-Esquerda', 12: 'Ponta-Direita', 13: 'Centroavante', 14: 'Centroavante'};
export function linhas(html) {
  return [...html.replace(/\s+/g, ' ').matchAll(/<tr class="(?:odd|even)"> ?<td><table class="inline-table">(.*?)<\/table><\/td>(.*?)<\/tr>/g)].filter(m => /profil\/spieler/.test(m[1])).map(m => {
    const z = [...m[2].matchAll(/<td class="zentriert">([^<]*)<\/td>/g)].map(x => x[1]);
    return {id: m[1].match(/profil\/spieler\/(\d+)/)[1], n: m[1].match(/title="([^"]+)" href="[^"]*profil\/spieler/)?.[1] || '', clube: m[1].match(/<tr><td>(?:<a[^>]*>)?([^<]*)/)?.[1] || '', pos: z[0], a: +z[1] || null, valor: /\d/.test(m[2].match(/hauptlink">([^<]*)/)?.[1] || '')};
  });
}
/** A pessoa certa na busca: o clube tem de bater. Sem isso, só nome completo idêntico, único em atividade, com valor de mercado e na mesma posição. */
export function escolhe(L, r, clubes, dica) {
  const vivos = L.filter(x => !/fim de carreira|^-+$/i.test(x.clube) && parecido(x.n, r.p) && !(SIGLA[x.pos] && briga(SIGLA[x.pos], r.pos)));
  const doClube = vivos.filter(x => clubes.some(c => c && mesmoClube(c, x.clube)) || (dica?.a && x.a && Math.abs(x.a - dica.a) <= 1 && mesmoClube(dica.clube, x.clube)));
  const um = l => l.length === 1 ? l[0] : l.filter(x => norm(x.n) === norm(r.p)).length === 1 ? l.find(x => norm(x.n) === norm(r.p)) : null;
  if (doClube.length) return um(doClube);
  const iguais = vivos.filter(x => norm(x.n) === norm(r.p)); return partes(r.p).length > 1 && iguais.length === 1 && iguais[0].valor ? iguais[0] : null;
}

/** Cadastro completo pelo número no Transfermarkt. */
async function doNumero(id) {
  const d = (await pega(API + 'player/' + id, 'json')).data, pos = POSICAO[d.attributes?.position?.id], a = d.lifeDates?.age; if (!pos || !a) return null;
  // conta a última temporada cheia: até junho, a do ano passado
  const hoje = new Date(), ano = String(hoje.getUTCFullYear() - (hoje.getUTCMonth() < 6 ? 1 : 0)); let min = 0, ga = 0;
  for (const g of (await pega(API + 'player/' + id + '/performance-game', 'json')).data.performance) if (g.gameInformation.date?.dateTimeUTC?.startsWith(ano)) { const s = g.statistics; min += s.playingTimeStatistics.playedMinutes || 0; ga += (s.goalStatistics.goalsScoredTotal || 0) + (s.goalStatistics.assists || 0); }
  return {n: d.name, clube: d.clubAssignments?.find(c => c.type === 'current')?.clubId, pos, a, v: (d.marketValueDetails?.current?.value || 0) / 1e6 || .15, min, ga, e: d.nationalityDetails?.nationalities?.nationalityId === 26 ? 0 : 1, retrato: /default/.test(d.portraitUrl || 'default') ? null : d.portraitUrl};
}
async function daBusca(r, clubes, dica) {
  const h = await pega('https://www.transfermarkt.com.br/schnellsuche/ergebnis/schnellsuche?query=' + q(r.p), 'text');
  if (!/<title>[^<]*pesquisa/i.test(h)) throw new Error('página sem resultado, ' + h.length + ' letras, título "' + (h.match(/<title>([^<]*)/)?.[1] || '').trim().slice(0, 40) + '"');
  const x = escolhe(linhas(h), r, clubes, dica); return x ? doNumero(x.id) : null;
}
async function daWikidata(r, clubes, dica) {
  const W = 'https://www.wikidata.org/w/api.php?format=json&maxlag=5&', s = await pega(W + 'action=wbsearchentities&language=pt&uselang=pt&type=item&limit=12&search=' + q(r.p), 'json', CLIENTE); if (!s.search?.length) return null;
  const E = (await pega(W + 'action=wbgetentities&props=claims&ids=' + s.search.map(x => x.id).join('%7C'), 'json', CLIENTE)).entities, L = [];
  for (const e of Object.values(E)) { const id = e.claims?.P2446?.[0]?.mainsnak?.datavalue?.value; if (!/^\d+$/.test(id || '') || L.length > 4) continue; const x = await doNumero(id); if (x && !briga(setores(x.pos)[0], r.pos)) L.push(x); }
  const certo = []; for (const x of L) { const c = x.clube ? (await pega(API + 'club/' + x.clube, 'json')).data.name : ''; if (clubes.some(k => k && mesmoClube(k, c)) || (dica?.a && Math.abs(x.a - dica.a) <= 1 && mesmoClube(dica.clube, c))) certo.push(x); }
  return certo.length === 1 ? certo[0] : null;
}
const GERAL = {Goalkeeper: 'Goleiro', Defender: 'Zagueiro', Midfielder: 'Meio-campista', Forward: 'Centroavante'}, DO_RADAR = {Atacante: 'Centroavante', Defensor: 'Zagueiro', 'Meia-atacante': 'Meia'};
const exata = p => DO_RADAR[p] || (/^(Goleiro|Zagueiro|Lateral-esquerdo|Lateral-direito|Volante|Meio-campista|Meia|Centroavante)$/.test(p) ? p : null);
/** O jogador na busca da ESPN: nome idêntico e o clube certo. */
export const daLista = (itens, r, clubes) => { const l = (itens || []).filter(x => norm(x.displayName) === norm(r.p) && (x.teamRelationships || []).some(t => clubes.some(c => c && mesmoClube(c, t.displayName)))); return l.length === 1 ? l[0].id : null; };
async function daEspn(r, clubes) {
  const id = daLista((await pega('https://site.web.api.espn.com/apis/common/v3/search?limit=10&type=player&sport=soccer&query=' + q(r.p), 'json')).items, r, clubes); if (!id) return null;
  const d = (await pega('https://site.web.api.espn.com/apis/common/v3/sports/soccer/all/athletes/' + id, 'json')).athlete, g = GERAL[d.position?.name], p = exata(r.pos); if (!g || !(d.age > 15)) return null;
  return {pos: p && setores(p) === setores(g) ? p : g, a: d.age, v: null, min: 1800, ga: null, e: d.citizenship && d.citizenship !== 'Brazil' ? 1 : 0, retrato: null, prov: true};
}
/** {pos, a, v, min, ga, e, retrato, prov?} ou {falha}. diz recebe o que cada fonte respondeu. */
export async function ficha(r, clubes, dica, diz = () => {}) {
  let sabe = false; // alguma fonte com valor de mercado respondeu que não conhece o jogador?
  for (const [nome, f] of [['Transfermarkt', daBusca], ['Wikidata', daWikidata]]) try { const x = await f(r, clubes, dica); diz(nome + ': ' + (x ? 'achou' : 'não tem')); if (x) return x; if (f === daBusca) { sabe = true; break; } } catch (e) { diz(nome + ': ' + e.message); }
  if (!sabe) try { const x = await daEspn(r, clubes); diz('ESPN: ' + (x ? 'achou' : 'não tem')); if (x) return {...x, v: dica?.v || null}; } catch (e) { diz('ESPN: ' + e.message); }
  // jogador de liga pequena, que o Transfermarkt não tem: vale o que o Radar leu nas matérias
  const pos = dica?.pos || exata(r.pos), a = dica?.a || r.age; if (pos && a > 15) return {pos, a, v: dica?.v || (sabe ? .15 : null), min: 1800, ga: null, e: 0, retrato: null, prov: !sabe};
  return {falha: 'nenhuma fonte tem a idade dele'};
}
