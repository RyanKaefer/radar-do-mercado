import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function J(u){for(let t=0;t<6;t++){const r=await fetch(u,{headers:UA});const x=await r.text();try{return JSON.parse(x)}catch(e){await sleep(4000*(t+1))}}throw new Error('fail '+u)}
const sq=JSON.parse(fs.readFileSync('squads.json','utf8'));
const all=[];for(const[k,v]of Object.entries(sq))v.players.forEach(p=>{if(p.link&&p.no)all.push({...p,club:k})});
const titles=[...new Set(all.map(p=>p.link))];const t2q={};
for(let i=0;i<titles.length;i+=50){const b=titles.slice(i,i+50);const j=await J('https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageprops&ppprop=wikibase_item&redirects=1&titles='+encodeURIComponent(b.join('|')));
 const norm={};(j.query.normalized||[]).forEach(n=>norm[n.from]=n.to);const red={};(j.query.redirects||[]).forEach(n=>red[n.from]=n.to);
 const byT={};Object.values(j.query.pages).forEach(p=>{if(p.pageprops)byT[p.title]=p.pageprops.wikibase_item});
 b.forEach(t=>{let x=norm[t]||t;x=red[x]||x;if(byT[x])t2q[t]=byT[x]});await sleep(300)}
const qs=[...new Set(Object.values(t2q))];const E={};
for(let i=0;i<qs.length;i+=50){const j=await J('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|sitelinks|labels&languages=pt|en&ids='+qs.slice(i,i+50).join('|'));Object.assign(E,j.entities);await sleep(1200)}
const out=all.map(p=>{const q=t2q[p.link];const e=q&&E[q];const c=e?.claims||{};const dob=c.P569?.[0]?.mainsnak?.datavalue?.value?.time?.slice(1,11)||'';
 const hq=c.P2048?.find(x=>x.mainsnak?.datavalue)?.mainsnak.datavalue.value;let h='';if(hq){h=+hq.amount;if(hq.unit.endsWith('Q174728'))h=h/100;if(h>3)h='';}
 const foot=c.P552?.[0]?.mainsnak?.datavalue?.value?.id||'';
 return{club:p.club,no:+p.no,nat:p.nat,pos:p.pos,name:p.disp.replace(/\s*\(.*$/,''),link:p.link,q,dob,h,foot,sl:e?Object.keys(e.sitelinks||{}).length:0,loan:/on loan from/i.test(p.other)}});
fs.writeFileSync('players.json',JSON.stringify(out,null,1));
console.log(out.length,'dob',out.filter(p=>p.dob).length,'h',out.filter(p=>p.h).length,'foot',out.filter(p=>p.foot).length);
console.log([...new Set(out.map(p=>p.foot))]);
console.log([...new Set(out.map(p=>p.nat))].join(','));
