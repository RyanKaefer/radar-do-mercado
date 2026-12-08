import fs from 'fs';
const P=JSON.parse(fs.readFileSync('hist.json'));const {L,ex}=JSON.parse(fs.readFileSync('hist2.json'));
const PM={Q201330:'G',Q336286:'D',Q268258:'D',Q90173132:'D',Q12366105:'D',Q193592:'M',Q904289:'M',Q1201458:'M',Q6008848:'M',Q8025128:'M',Q18691898:'M',Q90326494:'M',Q280658:'A',Q9731197:'A',Q1642283:'A',Q2827965:'A',Q3446915:'A',Q6037916:'A',Q11681748:'A',Q18451027:'A'};
const CT={Q18:'AS',Q46:'EU',Q15:'AF',Q48:'AS2',Q49:'AN',Q538:'OC',Q55643:'OC',Q3960:'OC'};
const UFS={'Acre':'AC','Alagoas':'AL','Amapá':'AP','Amazonas':'AM','Bahia':'BA','Ceará':'CE','Distrito Federal':'DF','Espírito Santo':'ES','Goiás':'GO','Maranhão':'MA','Mato Grosso':'MT','Mato Grosso do Sul':'MS','Minas Gerais':'MG','Pará':'PA','Paraíba':'PB','Paraná':'PR','Pernambuco':'PE','Piauí':'PI','Rio de Janeiro':'RJ','Rio Grande do Norte':'RN','Rio Grande do Sul':'RS','Rondônia':'RO','Roraima':'RR','Santa Catarina':'SC','São Paulo':'SP','Sergipe':'SE','Tocantins':'TO'};
const strip=s=>s&&s.replace(/\s*\(.*\)$/,'').trim();
const out=[],nat={},miss=new Set();
for(const p of P){
  const e=ex[p.q]||{};if(e.sex!=='Q6581097')continue;
  const pos=[...new Set(p.pos.map(x=>PM[x]).filter(Boolean))];if(!pos.length)continue;
  const pos2=pos.includes('G')?['G']:'GDMA'.split('').filter(x=>pos.includes(x));
  const c=p.cs||(p.c.includes('Q155')?'Q155':p.c[0]);if(!c||!L[c]){miss.add(c);continue}
  const cont=(L[c].ct.map(x=>CT[x]).find(Boolean))||'?';nat[c]=[L[c].l,cont];
  const names=[p.n,e.en,strip(e.enw)].filter(Boolean);const n=[...names].sort((a,b)=>a.length-b.length)[0];
  const clubs=[...new Set(p.t.map(t=>t[0]))];
  const uf=c==='Q155'?(UFS[e.uf]||''):'';
  out.push({q:p.q,n,al:[...new Set(names)].filter(x=>x!==n),cl:clubs,pos:pos2,c,y:+p.dob.slice(0,4),h:p.h?Math.round(p.h*(p.h<3?100:1)):0,uf,sl:p.sl});
}
console.log('players',out.length,'miss',[...miss]);
console.log(JSON.stringify(nat));
fs.writeFileSync('hplayers.json',JSON.stringify(out));
