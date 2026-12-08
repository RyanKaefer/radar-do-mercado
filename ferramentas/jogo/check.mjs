import fs from 'fs';
const P=JSON.parse(fs.readFileSync('players.json'));
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
for(let i=0;i<P.length;i+=40){
  const ts=P.slice(i,i+40).map(p=>p.link);
  const u='https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(ts.join('|'));
  let j;for(let t=0;t<5;t++){try{const r=await fetch(u,{headers:UA});if(r.ok){j=await r.json();break}}catch(e){}await sleep(3000)}
  const red={};(j.query.redirects||[]).forEach(r=>red[r.from]=r.to);(j.query.normalized||[]).forEach(r=>red[r.from]=r.to);
  const pg={};j.query.pages.forEach(p=>pg[p.title]=p.revisions?p.revisions[0].slots.main.content:'');
  for(const t of ts){let x=red[t]||t;x=red[x]||x;const c=pg[x]||'';const m=c.match(/\|\s*current_?club\s*=\s*([^\n]*)/i);out[t]=m?m[1].trim():'?'}
  await sleep(800);
}
fs.writeFileSync('cur.json',JSON.stringify(out,null,1));
