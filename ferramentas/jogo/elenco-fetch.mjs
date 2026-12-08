// Busca os dados dos jogadores dos elencos atuais (players.json) que ainda não estão na base do jogo.
// Saída: elenco-ib.json (infobox bruto), tq.json (atualizado), elenco-uf.json (estado natal pelo Wikidata)
import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) research-script/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function gj(u,opt={}){for(let t=0;t<6;t++){try{const r=await fetch(u,{headers:UA,...opt,signal:AbortSignal.timeout(60000)});if(r.ok)return await r.json();console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(5000*(t+1))}throw new Error('fail '+u.slice(0,120))}
const CC=JSON.parse(fs.readFileSync('curcheck.json'));const have=new Set(CC.map(r=>r[5]));
const SQ=JSON.parse(fs.readFileSync('players.json'));
const miss=SQ.filter(s=>s.link&&!have.has(s.q));
console.log('faltam',miss.length);
// 1) infobox (seção 0) da Wikipédia em inglês
const ib=fs.existsSync('elenco-ib.json')?JSON.parse(fs.readFileSync('elenco-ib.json')):{};
const titles=[...new Set(miss.map(s=>s.link))].filter(t=>!ib[t]);
for(let i=0;i<titles.length;i+=25){const ts=titles.slice(i,i+25);
  const j=await gj('https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&rvsection=0&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(ts.join('|')));
  const red={};[...(j.query.normalized||[]),...(j.query.redirects||[])].forEach(r=>red[r.from]=r.to);
  const pg={};j.query.pages.forEach(p=>pg[p.title]=p.revisions?p.revisions[0].slots.main.content:'');
  for(const t of ts){let x=red[t]||t;x=red[x]||x;ib[t]=pg[x]||''}
  await sleep(600)}
fs.writeFileSync('elenco-ib.json',JSON.stringify(ib));
console.log('infobox',Object.values(ib).filter(Boolean).length,'de',Object.keys(ib).length);
// 2) clubes citados -> item do Wikidata
const field=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};
const tq=JSON.parse(fs.readFileSync('tq.json'));const targets=new Set();
for(const t of Object.values(ib)){for(let n=1;n<=40;n++){const m=field(t,'clubs'+n).match(/\[\[([^\]|#]+)/);if(m)targets.add(m[1].trim())}}
const todo=[...targets].filter(t=>!(t in tq));console.log('clubes novos a resolver',todo.length);
for(let i=0;i<todo.length;i+=50){const ts=todo.slice(i,i+50);
  const j=await gj('https://en.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(ts.join('|')));
  const red={};[...(j.query.normalized||[]),...(j.query.redirects||[])].forEach(x=>red[x.from]=x.to);const pg={};j.query.pages.forEach(p=>pg[p.title]=p.pageprops?.wikibase_item||'');
  for(const t of ts){let x=red[t]||t;x=red[x]||x;tq[t]=pg[x]||''}
  await sleep(500)}
fs.writeFileSync('tq.json',JSON.stringify(tq));
// 3) estado natal e país esportivo pelo Wikidata
const qs=miss.map(s=>s.q).filter(Boolean);const uf={},full={};
const id=x=>x.value.split('/').pop();
for(let i=0;i<qs.length;i+=100){
  const q=`SELECT ?p ?ufl ?lpt WHERE { VALUES ?p {${qs.slice(i,i+100).map(q=>'wd:'+q).join(' ')}} OPTIONAL{?p wdt:P19 ?bp. ?bp wdt:P131* ?uf. ?uf wdt:P31 wd:Q485258. ?uf rdfs:label ?ufl FILTER(lang(?ufl)='pt')} OPTIONAL{?p rdfs:label ?lpt FILTER(lang(?lpt)='pt')} }`;
  const j=await gj('https://query.wikidata.org/sparql',{method:'POST',headers:{...UA,'Accept':'application/sparql-results+json','Content-Type':'application/x-www-form-urlencoded'},body:'format=json&query='+encodeURIComponent(q)});
  for(const b of j.results.bindings){const k=id(b.p);if(b.ufl)uf[k]=b.ufl.value;if(b.lpt)full[k]=b.lpt.value}
  await sleep(1200)}
fs.writeFileSync('elenco-uf.json',JSON.stringify({uf,full}));
console.log('com estado (wikidata)',Object.keys(uf).length,'rótulos pt',Object.keys(full).length);
