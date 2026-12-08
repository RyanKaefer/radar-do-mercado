import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const P=JSON.parse(fs.readFileSync('hplayers.json'));
const pt={};
for(let i=0;i<P.length;i+=50){const ids=P.slice(i,i+50).map(p=>p.q);
  for(let k=0;k<8;k++){try{const r=await fetch('https://www.wikidata.org/w/api.php?action=wbgetentities&props=sitelinks&sitefilter=ptwiki&format=json&ids='+ids.join('|'),{headers:UA,signal:AbortSignal.timeout(20000)});
    if(r.ok){const j=await r.json();for(const q of ids)pt[q]=j.entities[q]?.sitelinks?.ptwiki?.title||'';break}}catch(e){}await sleep(5000*(k+1))}
  await sleep(200)}
const qs=Object.keys(pt).filter(q=>pt[q]);const len={};
for(let i=0;i<qs.length;i+=50){const b=qs.slice(i,i+50);
  for(let k=0;k<8;k++){try{const r=await fetch('https://pt.wikipedia.org/w/api.php?action=query&prop=info&format=json&formatversion=2&titles='+encodeURIComponent(b.map(q=>pt[q]).join('|')),{headers:UA,signal:AbortSignal.timeout(20000)});
    if(r.ok){const j=await r.json();const red={};(j.query.normalized||[]).forEach(x=>red[x.from]=x.to);const L={};j.query.pages.forEach(p=>L[p.title]=p.length||0);for(const q of b){const t=red[pt[q]]||pt[q];len[q]=L[t]||0}break}}catch(e){}await sleep(5000*(k+1))}
  await sleep(300)}
fs.writeFileSync('ptlen.json',JSON.stringify({pt,len}));console.log('titles',qs.length,'len',Object.values(len).filter(Boolean).length);
