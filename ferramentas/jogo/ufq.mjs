import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0','Accept':'application/sparql-results+json','Content-Type':'application/x-www-form-urlencoded'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function sq(q){for(let t=0;t<6;t++){try{const r=await fetch('https://query.wikidata.org/sparql',{method:'POST',headers:UA,body:'format=json&query='+encodeURIComponent(q)});if(r.ok)return (await r.json()).results.bindings;console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(6000)}throw 'fail'}
const id=x=>x.value.split('/').pop();
const H=JSON.parse(fs.readFileSync('hist.json'));const P=JSON.parse(fs.readFileSync('hplayers.json'));
const br=new Set(P.filter(p=>p.c==='Q155').map(p=>p.q));
const states={};for(const b of await sq(`SELECT ?s ?l WHERE { wd:Q155 wdt:P150 ?s. ?s rdfs:label ?l FILTER(lang(?l)='pt') }`))states[id(b.s)]=b.l.value;
states.Q119158='Distrito Federal';
console.log('states',Object.keys(states).length);
// P19 de todos os brasileiros (de novo, todos os valores)
const qs=[...br];const bp={};
for(let i=0;i<qs.length;i+=200){for(const b of await sq(`SELECT ?p ?bp WHERE { VALUES ?p {${qs.slice(i,i+200).map(q=>'wd:'+q).join(' ')}} ?p wdt:P19 ?bp }`))(bp[id(b.p)]=bp[id(b.p)]||[]).push(id(b.bp));await sleep(800)}
const places=[...new Set(Object.values(bp).flat())];console.log('places',places.length);
const pst={};
for(let i=0;i<places.length;i+=150){for(const b of await sq(`SELECT ?x ?a1 ?a2 ?a3 WHERE { VALUES ?x {${places.slice(i,i+150).map(q=>'wd:'+q).join(' ')}} OPTIONAL{?x wdt:P131 ?a1. OPTIONAL{?a1 wdt:P131 ?a2. OPTIONAL{?a2 wdt:P131 ?a3}}} }`)){const x=id(b.x);for(const v of [b.x,b.a1,b.a2,b.a3]){if(v&&states[id(v)]&&!pst[x])pst[x]=states[id(v)]}}await sleep(800)}
const out={};for(const q in bp){const s=bp[q].map(x=>pst[x]).find(Boolean);if(s)out[q]=s}
fs.writeFileSync('uf.json',JSON.stringify(out));console.log('players with state',Object.keys(out).length,'of',br.size);
