import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0','Accept':'application/sparql-results+json'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function sq(q){const u='https://query.wikidata.org/sparql';for(let t=0;t<6;t++){try{const r=await fetch(u,{method:'POST',headers:{...UA,'Content-Type':'application/x-www-form-urlencoded'},body:'format=json&query='+encodeURIComponent(q)});if(r.ok)return (await r.json()).results.bindings;console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(6000)}throw 'fail'}
const id=x=>x.value.split('/').pop();
const P=JSON.parse(fs.readFileSync('hist.json'));
const pos=new Set(),ctry=new Set();P.forEach(p=>{p.pos.forEach(x=>pos.add(x));p.c.forEach(x=>ctry.add(x));if(p.cs)ctry.add(p.cs)});
const L={};
for(const b of await sq(`SELECT ?x ?l ?le ?ct WHERE { VALUES ?x {${[...pos,...ctry].map(q=>'wd:'+q).join(' ')}} OPTIONAL{?x rdfs:label ?l FILTER(lang(?l)='pt')} OPTIONAL{?x rdfs:label ?le FILTER(lang(?le)='en')} OPTIONAL{?x wdt:P30 ?ct} }`)){const x=id(b.x);L[x]=L[x]||{l:b.l?.value||b.le?.value,ct:[]};if(b.ct)L[x].ct.push(id(b.ct))}
const ex={};
for(let i=0;i<P.length;i+=200){
  const v=P.slice(i,i+200).map(p=>'wd:'+p.q).join(' ');
  for(const b of await sq(`SELECT ?p ?sex ?uf ?ufl ?len ?enw WHERE { VALUES ?p {${v}} OPTIONAL{?p wdt:P21 ?sex} OPTIONAL{?p rdfs:label ?len FILTER(lang(?len)='en')} OPTIONAL{?enw schema:about ?p; schema:isPartOf <https://en.wikipedia.org/>} OPTIONAL{?p wdt:P19 ?bp. ?bp wdt:P131* ?uf. ?uf wdt:P31 wd:Q485258. ?uf rdfs:label ?ufl FILTER(lang(?ufl)='pt')} }`)){const q=id(b.p);const e=ex[q]=ex[q]||{};if(b.sex)e.sex=id(b.sex);if(b.uf)e.uf=b.ufl.value;if(b.len)e.en=b.len.value;if(b.enw)e.enw=decodeURIComponent(b.enw.value.split('/wiki/')[1]).replace(/_/g,' ')}
  await sleep(1500);console.error(i);
}
fs.writeFileSync('hist2.json',JSON.stringify({L,ex}));
console.log(Object.entries(L).filter(([k])=>pos.has(k)).map(([k,v])=>k+'='+v.l).join(' | '));
