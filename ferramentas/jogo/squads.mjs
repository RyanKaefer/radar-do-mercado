import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function J(u){for(let t=0;t<6;t++){const r=await fetch(u,{headers:UA});const x=await r.text();try{return JSON.parse(x)}catch(e){await sleep(4000*(t+1))}}throw new Error('fail '+u)}
const CL={cap:'Q506832',cam:'Q270995',bah:'Q198032',rbb:'Q541744',cor:'Q35933',cfc:'Q478317',cru:'Q188277',fla:'Q17479',flu:'Q80987',for:'Q188841',gre:'Q221695',juv:'Q910453',mir:'Q2622870',nov:'Q10292312',pal:'Q80964',san:'Q80955',sao:'Q38568',vas:'Q5014111',vno:'Q1513287',vit:'Q274465'};
const e=await J('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks&sitefilter=enwiki&ids='+Object.values(CL).join('|'));
const out={};
for(const[k,q]of Object.entries(CL)){const title=e.entities[q].sitelinks.enwiki.title;
 const raw=await (await fetch('https://en.wikipedia.org/w/index.php?action=raw&title='+encodeURIComponent(title),{headers:UA})).text();
 // section: from "Current squad"/"First-team squad"/"Players" to next == heading or "Out on loan"
 let i=raw.search(/==+\s*(Current squad|First[- ]team squad|First team squad|Squad|Current roster)\s*==+/i);
 if(i<0){i=raw.search(/\{\{\s*Fs start/i)}
 let seg=raw.slice(i);
 const stop=seg.slice(10).search(/\n==+\s*(Out on loan|Loaned out|On loan|Reserves|Youth|Under-|B team|Players with|Retired|Staff|Technical|Management|Club officials|Personnel|Coaching|Notable|Former|Honours|Women|Records)/i);
 if(stop>0)seg=seg.slice(0,stop+10);
 const fsEnd=seg.search(/\{\{\s*Fs end\s*\}\}/i); // first block only if multiple blocks w/ loans
 const players=[...seg.matchAll(/\{\{\s*Fs player\s*\|([^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*)\}\}/gi)].map(m=>{const o={};m[1].split('|').forEach(p=>{const a=p.indexOf('=');if(a>0)o[p.slice(0,a).trim().toLowerCase()]=p.slice(a+1).trim()});return o}).filter(o=>o.name);
 out[k]={title,players:players.map(o=>{const lm=o.name.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);return{no:o.no||'',nat:o.nat||'',pos:o.pos||'',link:lm?lm[1]:null,disp:lm?(lm[2]||lm[1]).replace(/\s*\(.*\)$/,''):o.name.replace(/\[|\]/g,''),other:o.other||''}})};
 console.log(k,title,out[k].players.length,out[k].players.slice(0,4).map(p=>p.disp).join(', '));
 await sleep(800);}
fs.writeFileSync('squads.json',JSON.stringify(out,null,1));
