// Busca na ESPN os jogos e gols das últimas rodadas do Brasileirão 2026 e grava jogos.json.
// Uso: node coletar.mjs
import fs from 'node:fs';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1';
const ID = { FLA:'fla',PAL:'pal',COR:'cor',SAO:'sao',SAN:'san',VAS:'vas',BOT:'bot',FLU:'flu',GRE:'gre',INT:'int',CAM:'cam',CAP:'cap',CRU:'cru',BAH:'bah',VIT:'vit',BRA:'rbb',RBB:'rbb',CFC:'cfc',MIR:'mir',REMO:'rem',CHA:'cha' };
const j = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return r.json(); };
let ev = [];
for (const m of ['202610', '202611', '202612']) ev.push(...((await j(`${ESPN}/scoreboard?dates=${m}&limit=300`)).events || []));
ev = [...new Map(ev.map(e => [e.id, e])).values()].filter(e => e.status?.type?.completed).sort((a, b) => a.date < b.date ? -1 : 1);
const out = [];
for (const e of ev.slice(-60)) {
  const s = await j(`${ESPN}/summary?event=${e.id}`), c = e.competitions[0].competitors;
  const h = c.find(x => x.homeAway === 'home'), a = c.find(x => x.homeAway === 'away');
  const quem = k => String(k.team?.id) === String(h.team.id) ? 'h' : String(k.team?.id) === String(a.team.id) ? 'a' : null;
  const ke = s.keyEvents || [];
  out.push({ id: e.id, data: e.date, h: ID[h.team.abbreviation] || h.team.abbreviation, a: ID[a.team.abbreviation] || a.team.abbreviation, gh: +h.score, ga: +a.score,
    est: s.gameInfo?.venue?.fullName || '', pub: s.gameInfo?.attendance || 0, sem: e.week?.number ?? null,
    gols: ke.filter(k => k.scoringPlay).map(k => ({ t: quem(k), min: k.clock?.displayValue, jog: k.participants?.[0]?.athlete?.displayName || '', as: k.participants?.[1]?.athlete?.displayName || '', pen: /penalty/i.test(k.type?.text || ''), contra: /own goal/i.test(k.type?.text || ''), tx: k.type?.text })),
    verm: ke.filter(k => /red card/i.test(k.type?.text || '')).map(k => ({ t: quem(k), min: k.clock?.displayValue, jog: k.participants?.[0]?.athlete?.displayName || '' })),
    outros: [...new Set(ke.map(k => k.type?.text))] });
}
fs.writeFileSync('jogos.json', JSON.stringify(out, null, 1));
for (const x of out) console.log(x.data.slice(0, 10), x.h, x.gh, x.ga, x.a, '|', x.gols.map(g => `${g.t}${g.min} ${g.jog}${g.pen ? ' (P)' : ''}${g.contra ? ' (C)' : ''}`).join('; '), '| V:', x.verm.map(v => v.t + v.min + ' ' + v.jog).join('; '));
