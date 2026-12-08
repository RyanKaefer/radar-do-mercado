// Monta as linhas novas da base (jogadores dos elencos atuais que faltavam) e grava elenco-rows.json.
// As linhas entram NO FIM da base, com pool=0: assim os índices antigos e a ordem do desafio do dia não mudam.
import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) research-script/1.0','Accept':'application/sparql-results+json','Content-Type':'application/x-www-form-urlencoded'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function sq(q){for(let t=0;t<6;t++){try{const r=await fetch('https://query.wikidata.org/sparql',{method:'POST',headers:UA,body:'format=json&query='+encodeURIComponent(q),signal:AbortSignal.timeout(60000)});if(r.ok)return (await r.json()).results.bindings;console.error('st',r.status)}catch(e){console.error(e.message)}await sleep(6000)}throw 'fail'}
const id=x=>x.value.split('/').pop();
const CL={cap:'Q506832',cam:'Q270995',bah:'Q198032',rbb:'Q541744',cor:'Q35933',cfc:'Q478317',cru:'Q188277',fla:'Q17479',flu:'Q80987',for:'Q188841',gre:'Q221695',juv:'Q910453',mir:'Q2622870',nov:'Q10292312',pal:'Q80964',san:'Q80955',sao:'Q38568',vas:'Q5014111',vno:'Q1513287',vit:'Q274465',
bot:'Q80958',int:'Q80845',cha:'Q2536715',spt:'Q219098',goi:'Q816779',gua:'Q1133475',pon:'Q219120',cea:'Q1052219',amg:'Q338285',acg:'Q198034',cui:'Q2945011',ava:'Q374069',fig:'Q218334',par:'Q838534',por:'Q204675',nau:'Q73971',stc:'Q508440',cri:'Q598834',rem:'Q2552872'};
const inv={};for(const k in CL)inv[CL[k]]=k;
const UFS={'Acre':'AC','Alagoas':'AL','Amapá':'AP','Amazonas':'AM','Bahia':'BA','Ceará':'CE','Distrito Federal':'DF','Federal District':'DF','Espírito Santo':'ES','Goiás':'GO','Maranhão':'MA','Mato Grosso':'MT','Mato Grosso do Sul':'MS','Minas Gerais':'MG','Pará':'PA','Paraíba':'PB','Paraná':'PR','Pernambuco':'PE','Piauí':'PI','Rio de Janeiro':'RJ','Rio Grande do Norte':'RN','Rio Grande do Sul':'RS','Rondônia':'RO','Roraima':'RR','Santa Catarina':'SC','São Paulo':'SP','Sergipe':'SE','Tocantins':'TO'};
const UF2=new Set(Object.values(UFS));
// país (como vem no elenco da Wikipédia) -> [nome em português, continente]
const NAT={Brazil:['Brasil','AS'],BRA:['Brasil','AS'],Colombia:['Colômbia','AS'],COL:['Colômbia','AS'],Argentina:['Argentina','AS'],ARG:['Argentina','AS'],Uruguay:['Uruguai','AS'],URU:['Uruguai','AS'],Ecuador:['Equador','AS'],ECU:['Equador','AS'],Guinea:['Guiné','AF'],ESP:['Espanha','EU'],PAR:['Paraguai','AS'],Paraguay:['Paraguai','AS'],POR:['Portugal','EU'],Chile:['Chile','AS'],Venezuela:['Venezuela','AS'],PER:['Peru','AS'],GHA:['Gana','AF'],CRO:['Croácia','EU'],CPV:['Cabo Verde','AF'],SEN:['Senegal','AF'],Cameroon:['Camarões','AF'],'Ivory Coast':['Costa do Marfim','AF'],Bolivia:['Bolívia','AS'],ANG:['Angola','AF']};
const clean=s=>s.replace(/<ref[^>]*\/>/g,'').replace(/<ref[\s\S]*?(<\/ref>|$)/g,'').replace(/<!--[\s\S]*?-->/g,'').replace(/\{\{[^{}]*\}\}/g,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/'''?/g,'');
function posOf(raw){const t=clean(raw).toLowerCase();const o=new Set();
  if(/goal ?keeper/.test(t))o.add('G');
  if(/defender|full[- ]?back|centre[- ]back|center[- ]back|left[- ]back|right[- ]back|wing[- ]back|sweeper|libero|centre[- ]half|center[- ]half/.test(t))o.add('D');
  if(/midfielder|playmaker|half[- ]?back|wing[- ]half|volante|regista/.test(t))o.add('M');
  if(/forward|striker|winger|attacker|outside (left|right)|ponta/.test(t))o.add('A');
  return 'GDMA'.split('').filter(x=>o.has(x))}
function htOf(raw){if(!raw)return 0;let m=raw.match(/m\s*=\s*([0-9.]+)/);if(m){const v=+m[1];return Math.round(v<3?v*100:v)}
  m=raw.match(/\{\{convert\|([0-9.]+)\|(m|cm)/i);if(m)return Math.round(m[2]==='m'?+m[1]*100:+m[1]);
  m=raw.match(/ft\s*=\s*(\d+)\s*\|\s*in\s*=\s*([0-9.]+)/);if(m)return Math.round((+m[1]*12+ +m[2])*2.54);
  m=raw.match(/([12][.,]\d{2})\s*m/);if(m)return Math.round(+m[1].replace(',','.')*100);return 0}
function ufOf(raw){const segs=clean(raw).split(/,|\n/).map(x=>x.trim().replace(/^State of /i,'').replace(/ \(state\)$/,''));let u='';for(const s of segs){if(UFS[s])u=UFS[s];else if(UF2.has(s))u=s}return u}
const field=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};

const html=fs.readFileSync('../../index.html','utf8');
const line=html.split('\n').find(l=>l.startsWith('const GP='));
const mm=line.match(/^const GP=(\[.*?\]);const NATS=(\[.*?\]);/);
const GP=JSON.parse(mm[1]),NATS=JSON.parse(mm[2]);
const CC=JSON.parse(fs.readFileSync('curcheck.json'));const have=new Set(CC.map(r=>r[5]));
const baseN=CC.length;const names=new Set(GP.slice(0,baseN).map(r=>r[0]));
const SQ=JSON.parse(fs.readFileSync('players.json'));const NEG=fs.existsSync('elenco-neg.json')?JSON.parse(fs.readFileSync('elenco-neg.json')):[];
const miss=[...SQ.filter(s=>s.link&&!have.has(s.q)),...NEG.filter(s=>!have.has(s.q))];
const ib=JSON.parse(fs.readFileSync('elenco-ib.json'));const tq=JSON.parse(fs.readFileSync('tq.json'));
const {full}=JSON.parse(fs.readFileSync('elenco-uf.json'));
// cidade natal do infobox tem prioridade sobre o P19 do Wikidata (que errou em alguns casos)
const BP=JSON.parse(fs.readFileSync('elenco-bp.json'));

// estado natal: P19 -> sobe até 4 níveis de P131 até achar uma UF
let UFW={};
if(fs.existsSync('elenco-uf2.json'))UFW=JSON.parse(fs.readFileSync('elenco-uf2.json'));else{
  const states={};for(const b of await sq(`SELECT ?s ?l WHERE { wd:Q155 wdt:P150 ?s. ?s rdfs:label ?l FILTER(lang(?l)='pt') }`))states[id(b.s)]=b.l.value;states.Q119158='Distrito Federal';
  const qs=miss.filter(s=>NAT[s.nat]?.[0]==='Brasil'&&s.q).map(s=>s.q);const bp={};
  for(let i=0;i<qs.length;i+=150){for(const b of await sq(`SELECT ?p ?bp WHERE { VALUES ?p {${qs.slice(i,i+150).map(q=>'wd:'+q).join(' ')}} ?p wdt:P19 ?bp }`))(bp[id(b.p)]=bp[id(b.p)]||[]).push(id(b.bp));await sleep(1000)}
  const places=[...new Set(Object.values(bp).flat())];const pst={};
  for(let i=0;i<places.length;i+=120){for(const b of await sq(`SELECT ?x ?a1 ?a2 ?a3 ?a4 WHERE { VALUES ?x {${places.slice(i,i+120).map(q=>'wd:'+q).join(' ')}} OPTIONAL{?x wdt:P131 ?a1. OPTIONAL{?a1 wdt:P131 ?a2. OPTIONAL{?a2 wdt:P131 ?a3. OPTIONAL{?a3 wdt:P131 ?a4}}}} }`)){const x=id(b.x);for(const v of [b.x,b.a1,b.a2,b.a3,b.a4]){if(v&&states[id(v)]&&!pst[x])pst[x]=states[id(v)]}}await sleep(1000)}
  for(const q in bp){const s=bp[q].map(x=>pst[x]).find(Boolean);if(s)UFW[q]=s}
  fs.writeFileSync('elenco-uf2.json',JSON.stringify(UFW));
}
const nats=NATS.map(x=>x[0]);const natIx=n=>{let i=nats.indexOf(n[0]);if(i<0){i=nats.length;nats.push(n[0]);NATS.push(n)}return i};
const PM={GK:'G',DF:'D',MF:'M',FW:'A'};
const rows=[],log={noib:[],nouf:[],noh:[],noy:[],ren:[]};
for(const s of miss){
  const t=ib[s.link]||'';if(!t)log.noib.push(s.name);
  const cl=[];for(let n=1;n<=40;n++){const m=field(t,'clubs'+n).match(/\[\[([^\]|#]+)/);if(!m)continue;const k=inv[tq[m[1].trim()]];if(k&&!cl.includes(k))cl.push(k)}
  if(s.club&&!cl.includes(s.club))cl.push(s.club);if(!cl.length){console.error('sem clube da base',s.name);continue}
  // clube de hoje: elenco da Série A, ou o current_club do infobox para quem veio das negociações
  let cur='@'+s.club;if(!s.club){const cc=field(t,'current_?club').replace(/<br\s*\/?>[\s\S]*$/i,'').replace(/\(on loan[\s\S]*$/i,'');const m=cc.match(/\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/);const k=m&&inv[tq[m[1].trim()]];cur=k?'@'+k:m?(m[2]||m[1]).replace(/\s*\(.*?\)\s*/g,'').trim():'~';if(k&&!cl.includes(k))cl.push(k)}
  let ps=posOf(field(t,'position'));if(!ps.length)ps=[PM[s.pos]].filter(Boolean);if(ps.includes('G'))ps=['G'];if(!ps.length)continue;
  const n=NAT[s.nat];if(!n){console.error('país?',s.nat,s.name);continue}
  const br=n[0]==='Brasil';
  const uf=br?(UFS[BP[s.link]?.st]||UFS[UFW[s.q]]||ufOf(field(t,'birth_place'))||''):'';if(br&&!uf)log.nouf.push(s.name);
  let y=s.dob?+s.dob.slice(0,4):0;if(!y){const m=field(t,'birth_date').match(/\|\s*((?:19|20)\d\d)\s*\|/);if(m)y=+m[1]}
  if(!y){log.noy.push(s.name);continue}
  const h=htOf(field(t,'height'))||(s.h?Math.round(s.h*100):0);if(!h)log.noh.push(s.name);
  let name=s.name.replace(/\s*\(.*\)/,'');
  const al=[];const fn=clean(field(t,'full_name')||field(t,'fullname')).trim();if(fn&&fn!==name)al.push(fn);
  const lp=full[s.q];if(s.al&&s.al!==name&&!al.includes(s.al))al.push(s.al);
  if(lp&&lp!==name&&!al.includes(lp)&&!/\(/.test(lp))al.push(lp);
  if(names.has(name)){log.ren.push(name);al.unshift(name);name=name+' ('+y+')'}
  names.add(name);
  rows.push([name,al.join(' | '),cl.join(','),ps.join(''),natIx(n),uf,y,h,0,cur]);
}
fs.writeFileSync('elenco-rows.json',JSON.stringify({rows,NATS}));
console.log('linhas novas',rows.length,'| NATS',NATS.length);
console.log('sem infobox',log.noib.join(', ')||'-');
console.log('brasileiros sem estado',log.nouf.length,log.nouf.join(', '));
console.log('sem altura',log.noh.length);
console.log('sem ano',log.noy.join(', ')||'-');
console.log('renomeados',log.ren.join(', ')||'-');
console.log(JSON.stringify(rows.find(r=>r[0]==='Carlos Vinícius')));
console.log('só 1 clube:',rows.filter(r=>!r[2].includes(',')).length);
