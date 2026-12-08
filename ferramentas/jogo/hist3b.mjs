import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {ex}=JSON.parse(fs.readFileSync('hist2.json'));const P=JSON.parse(fs.readFileSync('hplayers.json'));const ib=JSON.parse(fs.readFileSync('ib.json'));
const titles=P.map(p=>ex[p.q]?.enw).filter(t=>t&&!ib[t]);console.log('missing',titles.length);
for(let i=0;i<titles.length;i+=25){const ts=titles.slice(i,i+25);
 for(let t=0;t<8;t++){const r=await fetch('https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&rvsection=0&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(ts.join('|')),{headers:UA});
  if(r.ok){const j=await r.json();const red={};[...(j.query.normalized||[]),...(j.query.redirects||[])].forEach(r=>red[r.from]=r.to);const pg={};j.query.pages.forEach(p=>pg[p.title]=p.revisions?p.revisions[0].slots.main.content:'');for(const t of ts){let x=red[t]||t;x=red[x]||x;ib[t]=pg[x]||''}break}
  await sleep(10000*(t+1))}
 await sleep(2000)}
fs.writeFileSync('ib.json',JSON.stringify(ib));console.log(Object.values(ib).filter(Boolean).length,'no enw',P.filter(p=>!ex[p.q]?.enw).length);
