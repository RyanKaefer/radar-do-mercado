import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T=JSON.parse(fs.readFileSync('targets.json'));
const map=fs.existsSync('tq.json')?JSON.parse(fs.readFileSync('tq.json')):{};
const todo=T.filter(t=>!(t in map));
for(let i=0;i<todo.length;i+=50){const ts=todo.slice(i,i+50);
  for(let k=0;k<8;k++){const r=await fetch('https://en.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(ts.join('|')),{headers:UA});
    if(r.ok){const j=await r.json();const red={};[...(j.query.normalized||[]),...(j.query.redirects||[])].forEach(x=>red[x.from]=x.to);const pg={};j.query.pages.forEach(p=>pg[p.title]=p.pageprops?.wikibase_item||'');for(const t of ts){let x=red[t]||t;x=red[x]||x;map[t]=pg[x]||''}break}
    await sleep(8000*(k+1))}
  await sleep(400)}
fs.writeFileSync('tq.json',JSON.stringify(map));console.log(Object.keys(map).length,Object.values(map).filter(Boolean).length);
