import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0','Accept':'application/sparql-results+json','Content-Type':'application/x-www-form-urlencoded'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function sq(q){for(let t=0;t<6;t++){try{const r=await fetch('https://query.wikidata.org/sparql',{method:'POST',headers:UA,body:'format=json&query='+encodeURIComponent(q),signal:AbortSignal.timeout(60000)});if(r.ok)return (await r.json()).results.bindings;console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(6000)}throw 'fail'}
const id=x=>x.value.split('/').pop();
const P=JSON.parse(fs.readFileSync('hplayers.json'));const R=JSON.parse(fs.readFileSync('curcheck.json'));
const pool=new Set(R.filter(r=>r[4]).map(r=>r[0]));
// mapeia nome final -> q (o build renomeia duplicados; usa curcheck ordem? refaz pelo nome base)
const qs=P.filter(p=>p.sl>=15).map(p=>p.q);
const out={};
for(let i=0;i<qs.length;i+=150){
  for(const b of await sq(`SELECT ?p ?team ?tl ?st ?en ?nt WHERE { VALUES ?p {${qs.slice(i,i+150).map(q=>'wd:'+q).join(' ')}} ?p p:P54 ?s. ?s ps:P54 ?team. OPTIONAL{?s pq:P580 ?st} OPTIONAL{?s pq:P582 ?en} OPTIONAL{?team wdt:P31 ?nt FILTER(?nt IN (wd:Q6979593,wd:Q1194951,wd:Q23905105,wd:Q23847779))} OPTIONAL{?team rdfs:label ?tl FILTER(lang(?tl)='pt')} }`)){
    if(b.nt)continue;const q=id(b.p);(out[q]=out[q]||[]).push([b.tl?.value||id(b.team),b.st?b.st.value.slice(0,10):'',b.en?b.en.value.slice(0,10):''])}
  await sleep(1200)}
fs.writeFileSync('wdcur.json',JSON.stringify(out));console.log(Object.keys(out).length);
