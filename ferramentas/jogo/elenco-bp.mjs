// Estado natal pela cidade do infobox (Wikipédia em inglês): cidade -> item do Wikidata -> sobe P131 até a UF.
import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) research-script/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function gj(u,opt={}){for(let t=0;t<6;t++){try{const r=await fetch(u,{headers:UA,...opt,signal:AbortSignal.timeout(60000)});if(r.ok)return await r.json();console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(6000*(t+1))}throw new Error('fail')}
const sq=async q=>(await gj('https://query.wikidata.org/sparql',{method:'POST',headers:{...UA,'Accept':'application/sparql-results+json','Content-Type':'application/x-www-form-urlencoded'},body:'format=json&query='+encodeURIComponent(q)})).results.bindings;
const id=x=>x.value.split('/').pop();
const field=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};
const ib=JSON.parse(fs.readFileSync('elenco-ib.json'));
const city={};for(const [t,x] of Object.entries(ib)){const m=field(x,'birth_place').match(/\[\[([^\]|#]+)/);if(m)city[t]=m[1].trim()}
const ts=[...new Set(Object.values(city))];const cq={};
for(let i=0;i<ts.length;i+=50){const b=ts.slice(i,i+50);
  const j=await gj('https://en.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(b.join('|')));
  const red={};[...(j.query.normalized||[]),...(j.query.redirects||[])].forEach(x=>red[x.from]=x.to);const pg={};j.query.pages.forEach(p=>pg[p.title]=p.pageprops?.wikibase_item||'');
  for(const t of b){let x=red[t]||t;x=red[x]||x;cq[t]=pg[x]||''}await sleep(500)}
const states={};for(const b of await sq(`SELECT ?s ?l WHERE { wd:Q155 wdt:P150 ?s. ?s rdfs:label ?l FILTER(lang(?l)='pt') }`))states[id(b.s)]=b.l.value;states.Q119158='Distrito Federal';
const places=[...new Set(Object.values(cq).filter(Boolean))];const pst={};
for(let i=0;i<places.length;i+=120){for(const b of await sq(`SELECT ?x ?a1 ?a2 ?a3 ?a4 WHERE { VALUES ?x {${places.slice(i,i+120).map(q=>'wd:'+q).join(' ')}} OPTIONAL{?x wdt:P131 ?a1. OPTIONAL{?a1 wdt:P131 ?a2. OPTIONAL{?a2 wdt:P131 ?a3. OPTIONAL{?a3 wdt:P131 ?a4}}}} }`)){const x=id(b.x);for(const v of [b.x,b.a1,b.a2,b.a3,b.a4]){if(v&&states[id(v)]&&!pst[x])pst[x]=states[id(v)]}}await sleep(1000)}
const out={};for(const t in city){const s=pst[cq[city[t]]];out[t]={city:city[t],st:s||''}}
fs.writeFileSync('elenco-bp.json',JSON.stringify(out));
const u2=JSON.parse(fs.readFileSync('elenco-uf2.json'));const SQ=JSON.parse(fs.readFileSync('players.json'));
let a=0,c=0;for(const s of SQ){const o=out[s.link];if(!o||!/^(Brazil|BRA)$/.test(s.nat))continue;if(o.st)a++;if(o.st&&u2[s.q]&&o.st!==u2[s.q]){c++;console.log('CONFLITO',s.name,'| infobox:',o.city,'=>',o.st,'| wikidata:',u2[s.q])}if(!o.st)console.log('SEM UF',s.name,'|',o.city,'| wd',u2[s.q])}
console.log('com estado pelo infobox',a,'conflitos',c);
