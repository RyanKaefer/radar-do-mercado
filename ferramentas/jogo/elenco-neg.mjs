// Procura na Wikipédia em inglês os jogadores das negociações que não estão em elenco da Série A.
// Mostra os candidatos para conferência manual; os aprovados vão para elenco-neg.json.
import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) research-script/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function gj(u){for(let t=0;t<6;t++){try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(60000)});if(r.ok)return await r.json();console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(6000*(t+1))}throw new Error('fail')}
const field=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};
const W=[['Gregore','Al-Rayyan','cru'],['Crystopher','CRB','gre'],['Hereda','CRB','nov'],['Alexis Alvariño','Novorizontino','nov'],['Nicolas Careca','Novorizontino','nov'],['Thiaguinho','CRB','juv'],['Bruno Gomes','Internacional','pal'],['Bruno Rodrigues','Palmeiras','pal'],['Matheuzinho','Corinthians','cor'],['Fausto Vera','River Plate','cam'],['Joaquim','Tigres','cap'],['Johan Carbonero','Internacional','cap'],['Eduardo Ribeiro','Paysandu','vno'],['César Martins','Criciúma','vno']];
const out={};
for(const [n,club] of W){
  const j=await gj('https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=6&format=json&formatversion=2&srsearch='+encodeURIComponent(n+' footballer '+club));
  const ts=j.query.search.map(x=>x.title);if(!ts.length){console.log(n,'=> nada');continue}
  const k=await gj('https://en.wikipedia.org/w/api.php?action=query&prop=revisions|pageprops&ppprop=wikibase_item&rvprop=content&rvslots=main&rvsection=0&format=json&formatversion=2&titles='+encodeURIComponent(ts.join('|')));
  const c=k.query.pages.filter(p=>p.revisions&&/Infobox football biography/i.test(p.revisions[0].slots.main.content)).map(p=>{const t=p.revisions[0].slots.main.content;const cl=[];for(let i=1;i<=40;i++){const v=field(t,'clubs'+i);if(v)cl.push(v.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1'))}
    return {title:p.title,q:p.pageprops?.wikibase_item,bd:field(t,'birth_date'),cur:field(t,'current_?club').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1'),cl:cl.join('; '),hit:new RegExp(club,'i').test(t),t}});
  c.sort((a,b)=>b.hit-a.hit);
  console.log('\n##',n,'('+club+')');c.slice(0,3).forEach(x=>console.log('  -',x.title,'|',x.q,'|',x.bd.slice(0,50),'| atual:',x.cur,'| hit:',x.hit,'\n     ',x.cl.slice(0,260)));
  out[n]=c.filter(x=>x.hit).map(x=>({title:x.title,q:x.q,t:x.t}));
  await sleep(700)}
fs.writeFileSync('elenco-neg-cand.json',JSON.stringify(out));
