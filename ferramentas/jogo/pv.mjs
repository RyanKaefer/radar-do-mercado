import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const P=JSON.parse(fs.readFileSync('hplayers.json'));
const pt={};
for(let i=0;i<P.length;i+=50){const ids=P.slice(i,i+50).map(p=>p.q);
  for(let k=0;k<8;k++){const r=await fetch('https://www.wikidata.org/w/api.php?action=wbgetentities&props=sitelinks&sitefilter=ptwiki&format=json&ids='+ids.join('|'),{headers:UA});
    if(r.ok){const j=await r.json();for(const q of ids)pt[q]=j.entities[q]?.sitelinks?.ptwiki?.title||'';break}await sleep(6000*(k+1))}
  await sleep(300)}
console.log('pt titles',Object.values(pt).filter(Boolean).length);
const pv={};const qs=P.map(p=>p.q).filter(q=>pt[q]);
async function one(q){const t=encodeURIComponent(pt[q].replace(/ /g,'_'));const u=`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/pt.wikipedia/all-access/user/${t}/monthly/20251201/20261130`;
  for(let k=0;k<5;k++){try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(15000)});if(r.ok){const j=await r.json();pv[q]=j.items.reduce((s,x)=>s+x.views,0);return}if(r.status===404){pv[q]=0;return}}catch(e){}await sleep(3000*(k+1))}pv[q]=-1}
for(let i=0;i<qs.length;i+=8){await Promise.all(qs.slice(i,i+8).map(one));if(i%200===0)console.log(i);await sleep(150)}
fs.writeFileSync('pv.json',JSON.stringify({pt,pv}));console.log('pv',Object.keys(pv).length,'fail',Object.values(pv).filter(x=>x<0).length);
