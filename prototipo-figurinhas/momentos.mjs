// Regras que transformam um jogo real (placar, autores, minutos, expulsões) no lance da figurinha.
// Só usa o que está nos dados. Nada é inventado. Usado por gerar.mjs (prévia) e auto/rodada.mjs (automático).
import assert from 'node:assert/strict';

// id: [nome, artigo, sigla, cor de destaque, cor sobre ela, desenho da camisa, cores do desenho]
export const T = {
  cap:['Athletico-PR','o','CAP','#d4143a','#ffffff','h',['#c8102e','#111111']], cam:['Atlético-MG','o','CAM','#f2f2f2','#111111','v',['#ffffff','#111111']],
  bah:['Bahia','o','BAH','#1f6fd1','#ffffff','band',['#0057a8','#ffffff','#d71920']], rbb:['Bragantino','o','RBB','#e3002b','#ffffff','plain',['#ffffff','#d6001c']],
  cor:['Corinthians','o','COR','#f2f2f2','#111111','plain',['#ffffff','#111111']], cfc:['Coritiba','o','CFC','#00995a','#ffffff','h',['#ffffff','#00573f']],
  cru:['Cruzeiro','o','CRU','#2257d6','#ffffff','plain',['#0033a0','#ffffff']], fla:['Flamengo','o','FLA','#e0112b','#ffffff','h',['#c8102e','#111111']],
  flu:['Fluminense','o','FLU','#a3203f','#ffffff','tri',['#7a1c32','#ffffff','#00703c']], for:['Fortaleza','o','FOR','#2257d6','#ffffff','htri',['#d6001c','#ffffff','#0033a0']],
  gre:['Grêmio','o','GRE','#1a9ae0','#ffffff','tri',['#0d80bf','#111111','#ffffff']], juv:['Juventude','o','JUV','#0f9a4a','#ffffff','v',['#00843d','#ffffff']],
  mir:['Mirassol','o','MIR','#ffd200','#111111','plain',['#ffd200','#00843d']], nov:['Novorizontino','o','NOV','#ffcc00','#111111','plain',['#ffcc00','#111111']],
  pal:['Palmeiras','o','PAL','#0a9b4a','#ffffff','plain',['#006437','#ffffff']], san:['Santos','o','SAN','#f2f2f2','#111111','plain',['#ffffff','#111111']],
  sao:['São Paulo','o','SAO','#e3002b','#ffffff','band',['#ffffff','#d6001c','#111111']], vas:['Vasco','o','VAS','#f2f2f2','#111111','sash',['#111111','#ffffff']],
  vno:['Vila Nova','o','VIL','#e3002b','#ffffff','plain',['#d6001c','#ffffff']], vit:['Vitória','o','VIT','#e3172b','#ffffff','h',['#d71920','#111111']],
  bot:['Botafogo','o','BOT','#f2f2f2','#111111','v',['#111111','#ffffff']], int:['Internacional','o','INT','#e3002b','#ffffff','plain',['#d6001c','#ffffff']],
  rem:['Remo','o','REM','#2d4fa8','#ffffff','plain',['#0b1f5c','#ffffff']], cha:['Chapecoense','a','CHA','#0f9a4a','#ffffff','plain',['#00843d','#ffffff']],
};
export const SERIE_A27 = ['cap','cam','bah','rbb','cor','cfc','cru','fla','flu','for','gre','juv','mir','nov','pal','san','sao','vas','vno','vit'];

const mn = m => { const [a, b] = m.replace(/'/g, '').split('+').map(Number); return { t: b ? `${a}+${b}` : `${a}`, v: a + (b || 0), a, x: b || 0 }; };
const O = t => (T[t][1] === 'a' ? 'A ' : 'O ') + T[t][0], o = t => T[t][1] + ' ' + T[t][0], do_ = t => 'd' + T[t][1] + ' ' + T[t][0];
const NUM = ['zero', 'um', 'dois', 'Três', 'Quatro', 'Cinco', 'Seis'];
const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a.at(-1);

export function momento(g) {
  const gs = g.gols.map(x => ({ ...x, m: mn(x.min) }));
  let h = 0, a = 0; const pl = [];
  for (const x of gs) { x.t === 'h' ? h++ : a++; pl.push([h, a]); }
  assert.deepEqual([h, a], [g.gh, g.ga], `gols e placar não batem: ${g.h} x ${g.a}`);
  const lado = g.gh > g.ga ? 'h' : g.ga > g.gh ? 'a' : null, V = lado && g[lado], P = lado && g[lado === 'h' ? 'a' : 'h'];
  const gv = Math.max(g.gh, g.ga), gp = Math.min(g.gh, g.ga), pv = `${gv} a ${gp}`, tot = h + a;
  const dif = i => lado === 'a' ? pl[i][1] - pl[i][0] : pl[i][0] - pl[i][1];
  // gol que deu a vantagem definitiva ao vencedor
  let dec = null; if (lado) for (let i = 0; i < gs.length; i++) if (dif(i) === 1 && gs[i].t === lado && gs.slice(i).every((_, k) => dif(i + k) >= 1)) { dec = i; break; }
  const atras = lado ? pl.findIndex((_, i) => dif(i) < 0) : -1;
  const autores = {}; gs.forEach(x => { if (!x.contra) (autores[x.t + x.jog] ||= []).push(x); });
  const maior = Object.values(autores).sort((x, y) => y.length - x.length || (x[0].t === lado ? -1 : 1))[0];
  const ult = gs.at(-1), emp = !lado && tot ? gs.findLastIndex((_, i) => pl[i][0] === pl[i][1]) : -1;
  const tag = x => ({ m: x.m.t, t: g[x.t] });
  const de = x => x.contra ? `gol contra de ${x.jog}` : `${x.jog}${x.pen ? ', de pênalti' : ''}`;
  const exp = g.verm.find(v => mn(v.min).v < 90);
  const L = []; const add = (peso, k, tt, quem, sub, tx, ex) => L.push({ peso, k, tt, quem, sub, tx, ...ex });

  if (maior?.length >= 3) { const c = g[maior[0].t]; add(100, 'rede', 'Hat-trick', maior[0].jog, maior.map(x => x.m.t + "'").join(' · '), `${maior[0].jog} fez três gols, aos ${lista(maior.map(x => x.m.t))}, na vitória ${do_(V)} por ${pv} sobre ${o(P)}.`, { c, b: maior.map(tag) }); }
  if (atras >= 0) { const d = gs[dec], fim = d.m.a >= 86; add(fim ? 95 : 84, 'virada', fim ? 'Virada no fim' : 'A virada', d.contra ? T[V][0] : d.jog, `${d.m.t}' · ${pl[atras].join(' a ')} virou ${g.gh} a ${g.ga}`, `${O(V)} saiu atrás, virou e venceu ${o(P)} por ${pv}. O gol que decidiu saiu aos ${d.m.t}: ${de(d)}.`, { c: V, b: [tag(d)], de: pl[atras], pra: [g.gh, g.ga] }); }
  if (lado && gs[dec].m.a >= 90 && atras < 0) { const d = gs[dec]; add(88, d.pen ? 'penalti' : 'relogio', d.pen ? 'Pênalti no último suspiro' : 'Nos acréscimos', d.jog, `${d.m.t}'`, `${O(V)} venceu ${o(P)} por ${pv} com gol aos ${d.m.t}: ${de(d)}.`, { c: V, b: [tag(d)] }); }
  if (emp >= 0 && gs[emp].m.a >= 90) { const d = gs[emp], c = g[d.t], u = g[d.t === 'h' ? 'a' : 'h'], menos = g.verm.some(v => v.t === d.t && mn(v.min).v < d.m.v); add(menos ? 86 : 80, d.pen ? 'penalti' : 'relogio', d.pen ? 'Pênalti aos ' + d.m.t : menos ? 'Com um a menos' : 'Empate no fim', d.jog, `${d.m.t}'`, `${O(c)} buscou o ${g.gh} a ${g.ga} contra ${o(u)} aos ${d.m.t}, com ${de(d)}${menos ? ', e já jogava com um a menos' : ''}.`, { c, b: [tag(d)] }); }
  if (lado && gv - gp >= 4) add(82, 'chuva', 'Goleada', T[V][0], `${g.gh} a ${g.ga}`, `${O(V)} goleou ${o(P)} por ${pv}.`, { c: V, b: gs.filter(x => x.t === lado).map(tag) });
  if (tot >= 6) add(81, 'chuva', 'Chuva de gols', T[V || g.h][0], `${tot} gols em um jogo`, `Saíram ${tot} gols: ${T[g.h][0]} ${g.gh} x ${g.ga} ${T[g.a][0]}.`, { c: V || g.h, b: gs.map(tag) });
  const ct = gs.find(x => x.contra); if (ct && (!lado || gv - gp === 1 || dec === gs.indexOf(ct))) { const dono = g[ct.t === 'h' ? 'a' : 'h']; add(74, 'contra', 'Contra o próprio gol', ct.jog, `${ct.m.t}'`, `${ct.jog}, ${do_(dono)}, marcou contra aos ${ct.m.t} no ${g.gh} a ${g.ga} entre ${T[g.h][0]} e ${T[g.a][0]}.`, { c: dono, b: [tag(ct)] }); }
  if (gs[0] && gs[0].m.v <= 3) { const d = gs[0], c = g[d.t]; add(70, 'raio', 'Gol relâmpago', d.contra ? T[c][0] : d.jog, `${d.m.t}' de jogo`, `${d.m.v === 1 ? 'No primeiro minuto' : `Aos ${d.m.t} minutos`}, ${o(c)} já estava na frente, com ${de(d)}. O jogo terminou ${T[g.h][0]} ${g.gh} x ${g.ga} ${T[g.a][0]}.`, { c, b: [tag(d)] }); }
  if (maior?.length === 2) { const c = g[maior[0].t]; add(66, 'rede', 'Dois de ' + maior[0].jog.split(' ').at(-1), maior[0].jog, maior.map(x => x.m.t + "'").join(' · '), `${maior[0].jog} marcou duas vezes, aos ${lista(maior.map(x => x.m.t))}. O jogo terminou ${T[g.h][0]} ${g.gh} x ${g.ga} ${T[g.a][0]}.`, { c, b: maior.map(tag) }); }
  if (lado) { const r = gs.filter(x => x.t === lado && x.m.a >= 65); if (r.length >= 3) add(72, 'relogio', 'Três na reta final', T[V][0], r.map(x => x.m.t + "'").join(' · '), `${O(V)} fez três gols a partir dos ${r[0].m.t}: ${lista(r.map(x => x.jog))}. Vitória por ${pv} sobre ${o(P)}.`, { c: V, b: r.map(tag) }); }
  if (lado && gv - gp === 3) { const r = gs.filter(x => x.t === lado); add(50, 'rede', `${NUM[gv]} a ${NUM[gp]}`, T[V][0], lista([...new Set(r.map(x => x.contra ? x.jog + ' (contra)' : x.jog))]), `${O(V)} venceu ${o(P)} por ${pv}. Gols: ${lista(r.map(x => `${de(x)} (${x.m.t})`))}.`, { c: V, b: r.map(tag) }); }
  if (lado && gv === 1) { const d = gs[0]; add(exp && g[exp.t] === V ? 60 : 45, 'rede', exp && g[exp.t] === V ? 'Segurou com dez' : 'Um bastou', d.jog, `${d.m.t}'`, `${O(V)} venceu ${o(P)} por 1 a 0, com gol de ${de(d)}, aos ${d.m.t}.`, { c: V, b: [tag(d)] }); }
  if (!tot) add(20, 'muro', 'Ninguém passou', `${T[g.h][2]} x ${T[g.a][2]}`, '0 a 0', `${T[g.h][0]} e ${T[g.a][0]} ficaram no 0 a 0.`, { c: g.h, b: [] });
  if (emp >= 0) { const d = gs[emp]; add(40, 'virada', 'Buscou o empate', d.contra ? T[g[d.t]][0] : d.jog, `${d.m.t}'`, `${O(g[d.t])} chegou ao ${g.gh} a ${g.ga} aos ${d.m.t}, com ${de(d)}.`, { c: g[d.t], b: [tag(d)], de: pl[emp - 1] || [0, 0], pra: pl[emp] }); }
  if (lado) { const r = gs.filter(x => x.t === lado), d = gs[dec], perto = r.length === 2 && r[1].m.v - r[0].m.v; add(perto && perto <= 12 ? 44 : 30, 'rede', perto && perto <= 12 ? `Dois em ${perto} minutos` : r.length === 2 ? (lado === 'a' ? 'Dois fora de casa' : 'Dois em casa') : gv > 2 ? `${NUM[gv]} a ${NUM[gp]}` : 'O gol da vitória', r.length >= 2 ? T[V][0] : d.jog, r.map(x => x.m.t + "'").join(' · '), `${O(V)} venceu ${o(P)} por ${pv}. ${r.length > 1 ? 'Gols' : 'Gol'}: ${lista(r.map(x => `${de(x)} (${x.m.t})`))}.`, { c: V, b: r.map(tag) }); }
  return L.sort((x, y) => y.peso - x.peso);
}

const dia = d => new Date(Date.parse(d) - 3 * 36e5).toISOString().slice(0, 10);
// n = número da rodada; jogos = lista com h, a, gh, ga, data, gols e verm
export function rodada(n, jogos, comLance = false) {
  const M = [], usados = new Set(), l = jogos.map(g => ({ g, op: momento(g) })).sort((x, y) => y.op[0].peso - x.op[0].peso);
  // título não se repete na página: o jogo de maior peso escolhe primeiro
  for (const x of l) { x.m = x.op.find(p => !usados.has(p.tt)) || x.op[0]; usados.add(x.m.tt); }
  l.sort((x, y) => y.m.peso - x.m.peso);
  const lance = l[0]; l.sort((x, y) => x.g.data < y.g.data ? -1 : x.g.data > y.g.data ? 1 : 0);
  l.forEach((x, i) => M.push({ id: `${n}-${i + 1}`, r: n, n: i + 1, h: x.g.h, a: x.g.a, gh: x.g.gh, ga: x.g.ga, dia: dia(x.g.data), lance: comLance && x === lance ? 1 : 0, ...x.m,
    gols: x.g.gols.map(q => [mn(q.min).t, q.jog, x.g[q.t], q.pen ? 'pênalti' : q.contra ? 'contra' : '']) }));
  return M;
}
