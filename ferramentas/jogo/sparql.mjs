import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0','Accept':'application/sparql-results+json'};
const CL={cap:'Q506832',cam:'Q270995',bah:'Q198032',rbb:'Q541744',cor:'Q35933',cfc:'Q478317',cru:'Q188277',fla:'Q17479',flu:'Q80987',for:'Q188841',gre:'Q221695',juv:'Q910453',mir:'Q2622870',nov:'Q10292312',pal:'Q80964',san:'Q80955',sao:'Q38568',vas:'Q5014111',vno:'Q1513287',vit:'Q274465'};
const vals=Object.values(CL).map(q=>'wd:'+q).join(' ');
const q=`SELECT ?p ?pLabel ?club ?start ?num ?dob ?h ?sl (GROUP_CONCAT(DISTINCT ?posLabel;separator="|") AS ?pos) (GROUP_CONCAT(DISTINCT ?ctyLabel;separator="|") AS ?cty) (GROUP_CONCAT(DISTINCT ?spLabel;separator="|") AS ?sp) WHERE {
 VALUES ?club {${vals}}
 ?p p:P54 ?st. ?st ps:P54 ?club. FILTER NOT EXISTS{?st pq:P582 ?end} OPTIONAL{?st pq:P580 ?start} OPTIONAL{?st pq:P1618 ?num}
 ?p wdt:P31 wd:Q5; wdt:P106 wd:Q937857. FILTER NOT EXISTS{?p wdt:P570 ?dod}
 ?p wdt:P569 ?dob. FILTER(?dob > "1985-01-01"^^xsd:dateTime)
 OPTIONAL{?p wdt:P2048 ?h} OPTIONAL{?p wdt:P413 ?posI. ?posI rdfs:label ?posLabel FILTER(lang(?posLabel)='en')}
 OPTIONAL{?p wdt:P27 ?c. ?c rdfs:label ?ctyLabel FILTER(lang(?ctyLabel)='pt')} OPTIONAL{?p wdt:P1532 ?c2. ?c2 rdfs:label ?spLabel FILTER(lang(?spLabel)='pt')}
 ?p wikibase:sitelinks ?sl.
 SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,en". }
} GROUP BY ?p ?pLabel ?club ?start ?num ?dob ?h ?sl`;
const r=await fetch('https://query.wikidata.org/sparql?query='+encodeURIComponent(q),{headers:UA});
const t=await r.text(); if(!r.ok){console.log(r.status,t.slice(0,500));process.exit(1)}
const j=JSON.parse(t); const inv=Object.fromEntries(Object.entries(CL).map(([k,v])=>[v,k]));
const rows=j.results.bindings.map(b=>({id:b.p.value.split('/').pop(),n:b.pLabel.value,club:inv[b.club.value.split('/').pop()],start:b.start?.value?.slice(0,10)||'',num:b.num?.value||'',dob:b.dob.value.slice(0,10),h:b.h?.value||'',sl:+b.sl.value,pos:b.pos.value,cty:b.cty.value,sp:b.sp.value}));
fs.writeFileSync('raw.json',JSON.stringify(rows,null,1)); console.log(rows.length);
const by={};rows.forEach(x=>{(by[x.club]=by[x.club]||[]).push(x)});for(const k in by)console.log(k,by[k].length,by[k].sort((a,b)=>b.sl-a.sl).slice(0,6).map(x=>x.n+'('+x.sl+')').join(', '));
