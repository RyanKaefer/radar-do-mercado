import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function gj(u,opt={}){for(let t=0;t<6;t++){try{const r=await fetch(u,{headers:UA,...opt});if(r.ok)return await r.json();if(r.status===404)return null;console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(4000)}return null}
const {ex}=JSON.parse(fs.readFileSync('hist2.json'));
const P=JSON.parse(fs.readFileSync('hplayers.json'));
const ib={};
const titles=P.map(p=>ex[p.q]?.enw).filter(Boolean);
for(let i=0;i<titles.length;i+=50){
  const ts=titles.slice(i,i+50);
  const j=await gj('https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&rvsection=0&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(ts.join('|')));
  if(!j){console.error('fail',i);continue}
  const red={};[...(j.query.normalized||[]),...(j.query.redirects||[])].forEach(r=>red[r.from]=r.to);
  const pg={};j.query.pages.forEach(p=>pg[p.title]=p.revisions?p.revisions[0].slots.main.content:'');
  for(const t of ts){let x=red[t]||t;x=red[x]||x;ib[t]=pg[x]||''}
  if(i%250===0)console.error(i);await sleep(500);
}
fs.writeFileSync('ib.json',JSON.stringify(ib));
console.log(Object.values(ib).filter(Boolean).length);
