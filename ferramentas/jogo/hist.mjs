import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0','Accept':'application/sparql-results+json'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CL={cap:'Q506832',cam:'Q270995',bah:'Q198032',rbb:'Q541744',cor:'Q35933',cfc:'Q478317',cru:'Q188277',fla:'Q17479',flu:'Q80987',for:'Q188841',gre:'Q221695',juv:'Q910453',mir:'Q2622870',nov:'Q10292312',pal:'Q80964',san:'Q80955',sao:'Q38568',vas:'Q5014111',vno:'Q1513287',vit:'Q274465',
bot:'Q80958',int:'Q80845',cha:'Q2536715',spt:'Q219098',goi:'Q816779',gua:'Q1133475',pon:'Q219120',cea:'Q1052219',amg:'Q338285',acg:'Q198034',cui:'Q2945011',ava:'Q374069',fig:'Q218334',par:'Q838534',por:'Q204675',nau:'Q73971',stc:'Q508440',cri:'Q598834',rem:'Q2552872'};
const inv={};for(const k in CL)inv[CL[k]]=k;
async function sq(q){const u='https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q);for(let t=0;t<6;t++){try{const r=await fetch(u,{headers:UA});if(r.ok)return (await r.json()).results.bindings;console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(6000)}throw 'fail'}
const id=x=>x.value.split('/').pop();
const rows=await sq(`SELECT ?p ?team ?st ?en ?sl WHERE { VALUES ?team {${Object.values(CL).map(q=>'wd:'+q).join(' ')}} ?p p:P54 ?s. ?s ps:P54 ?team. OPTIONAL{?s pq:P580 ?st} OPTIONAL{?s pq:P582 ?en} ?p wikibase:sitelinks ?sl. FILTER(?sl>=20) }`);
const P={};for(const b of rows){const q=id(b.p);const p=P[q]=P[q]||{q,sl:+b.sl.value,t:[]};p.t.push([inv[id(b.team)],b.st?+b.st.value.slice(0,4):0,b.en?+b.en.value.slice(0,4):0])}
console.log('players',Object.keys(P).length);
const qs=Object.keys(P);
for(let i=0;i<qs.length;i+=150){
  const v=qs.slice(i,i+150).map(q=>'wd:'+q).join(' ');
  const r=await sq(`SELECT ?p ?lpt ?len ?dob ?h ?pos ?c ?cs ?bp WHERE { VALUES ?p {${v}} OPTIONAL{?p rdfs:label ?lpt FILTER(lang(?lpt)='pt')} OPTIONAL{?p rdfs:label ?len FILTER(lang(?len)='en')} OPTIONAL{?p wdt:P569 ?dob} OPTIONAL{?p wdt:P2048 ?h} OPTIONAL{?p wdt:P413 ?pos} OPTIONAL{?p wdt:P27 ?c} OPTIONAL{?p wdt:P1532 ?cs} OPTIONAL{?p wdt:P19 ?bp} }`);
  for(const b of r){const p=P[id(b.p)];p.n=p.n||b.lpt?.value||b.len?.value;if(b.dob)p.dob=p.dob||b.dob.value.slice(0,10);if(b.h)p.h=p.h||+b.h.value;(p.pos=p.pos||new Set()).add(b.pos?id(b.pos):'');(p.c=p.c||new Set()).add(b.c?id(b.c):'');if(b.cs)p.cs=id(b.cs);if(b.bp)p.bp=id(b.bp)}
  await sleep(1500);console.error(i);
}
for(const q in P){P[q].pos=[...(P[q].pos||[])].filter(Boolean);P[q].c=[...(P[q].c||[])].filter(Boolean)}
fs.writeFileSync('hist.json',JSON.stringify(Object.values(P)));
