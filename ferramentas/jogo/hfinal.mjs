import fs from 'fs';
const P=JSON.parse(fs.readFileSync('hplayers.json'));const {ex,L}=JSON.parse(fs.readFileSync('hist2.json'));
const IB=JSON.parse(fs.readFileSync('ibp.json')),TQ=JSON.parse(fs.readFileSync('tq.json'));
const UFW=JSON.parse(fs.readFileSync('uf.json'));const PV=JSON.parse(fs.readFileSync('ptlen.json')).len;
const CL={cap:'Q506832',cam:'Q270995',bah:'Q198032',rbb:'Q541744',cor:'Q35933',cfc:'Q478317',cru:'Q188277',fla:'Q17479',flu:'Q80987',for:'Q188841',gre:'Q221695',juv:'Q910453',mir:'Q2622870',nov:'Q10292312',pal:'Q80964',san:'Q80955',sao:'Q38568',vas:'Q5014111',vno:'Q1513287',vit:'Q274465',
bot:'Q80958',int:'Q80845',cha:'Q2536715',spt:'Q219098',goi:'Q816779',gua:'Q1133475',pon:'Q219120',cea:'Q1052219',amg:'Q338285',acg:'Q198034',cui:'Q2945011',ava:'Q374069',fig:'Q218334',par:'Q838534',por:'Q204675',nau:'Q73971',stc:'Q508440',cri:'Q598834',rem:'Q2552872'};
const inv={};for(const k in CL)inv[CL[k]]=k;
const UFS={'Acre':'AC','Alagoas':'AL','Amapá':'AP','Amazonas':'AM','Bahia':'BA','Ceará':'CE','Distrito Federal':'DF','Federal District':'DF','Espírito Santo':'ES','Goiás':'GO','Maranhão':'MA','Mato Grosso':'MT','Mato Grosso do Sul':'MS','Minas Gerais':'MG','Pará':'PA','Paraíba':'PB','Paraná':'PR','Pernambuco':'PE','Piauí':'PI','Rio de Janeiro':'RJ','Rio Grande do Norte':'RN','Rio Grande do Sul':'RS','Rondônia':'RO','Roraima':'RR','Santa Catarina':'SC','São Paulo':'SP','Sergipe':'SE','Tocantins':'TO'};
const UF2=new Set(Object.values(UFS));
const NFIX={'Polónia':'Polônia','Países Baixos':'Holanda','República Federal da Jugoslávia':'Sérvia','República Democrática do Congo':'RD Congo','Emirados Árabes Unidos':'Emirados Árabes','Irlanda do Norte':'Irl. do Norte'};
const CT={Q18:'AS',Q46:'EU',Q15:'AF',Q48:'AS2',Q49:'AN'};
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
// clube atual: elenco da Série A 2027 (Wikipédia) > current_club do quadro > último clube em aberto
const RAW=JSON.parse(fs.readFileSync('ib.json'));
const SQ=JSON.parse(fs.readFileSync('players.json'));const sqT={},sqN={};SQ.forEach(s=>{sqT[s.link]=s.club;sqN[s.name]=s.club});
const fld=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=\\s*([\\s\\S]*?)(?=\\|\\s*[a-z_0-9]+\\s*=|\\n|\\}\\}\\s*$)','i'));return m?m[1].trim():''};
const STAFF=/coach|assistant|manager|director|coordinator|staff|president|executive|scout|analyst|ambassador|chairman|sporting/i;
const linkOf=v=>{const m=v.match(/\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/);return m?{t:m[1].trim(),d:(m[2]||m[1]).replace(/\s*\(.*?\)\s*/g,'').trim()}:null};
const CURLOG=[];
function curOf(title,p){
  const t=RAW[title]||'';
  if(sqT[title])return '@'+sqT[title];
  let cc=fld(t,'current_?club').replace(/<ref[\s\S]*?(<\/ref>|\/>)/g,'').replace(/<!--[\s\S]*?-->/g,'');
  let last=null;for(let n=1;n<=40;n++){const v=fld(t,'clubs'+n);if(v)last={v,yr:fld(t,'years'+n).replace(/<!--[\s\S]*?-->/g,'').replace(/\{\{[^}]*\}\}/g,'').trim()}}
  const open=last&&/[–-]$/.test(last.yr);
  const retiredHint=/retired|aposentado/i.test(cc);
  if(cc&&!STAFF.test(cc)&&!retiredHint){
    if(/free agent|unattached|without club|sem clube/i.test(cc))return '~';
    const l=linkOf(cc.replace(/\(on loan[\s\S]*$/i,''));if(l){const k=inv[TQ[l.t]];if(k)return '@'+k;
      // clube atual sem data em aberto e jogador veterano: quadro desatualizado
      if(!open&&p.y<1985)return '';return l.d}
  }
  if(open&&!(cc&&STAFF.test(cc))){const l=linkOf(last.v);if(l){const k=inv[TQ[l.t]];if(k)return '@'+k;return l.d}}
  const ey=last&&last.yr.match(/([0-9]{4})[ ]*$/);if(ey&&+ey[1]>=2025&&p.y>=1975&&!(cc&&STAFF.test(cc)))return '~';
  return p.y<1988?'':'~';
}
const rows=[],nat=[],natIx={},drop=[];
for(const p of P){
  const e=ex[p.q]||{},ib=IB[e.enw];if(!ib){drop.push(p.n+' (sem infobox)');continue}
  const cl=[];for(const [tg] of ib.clubs){const k=inv[TQ[tg]];if(k&&!cl.includes(k))cl.push(k)}
  if(!cl.length){drop.push(p.n+' ['+p.cl.join('/')+']');continue}
  let ps=posOf(ib.pos);if(!ps.length)ps=p.pos;if(ps.includes('G'))ps=['G'];
  const h=htOf(ib.ht)||p.h||0;
  let uf='';if(p.c==='Q155'){uf=UFS[UFW[p.q]]||ufOf(ib.bp)||''}
  const nm=(NFIX[L[p.c].l]||L[p.c].l);const cont=L[p.c].ct.map(x=>CT[x]).find(Boolean)||'?';
  if(!(nm in natIx)){natIx[nm]=nat.length;nat.push([nm,cont])}
  let cur=curOf(e.enw,p);if(!cur.startsWith('@')&&sqN[p.n])cur='@'+sqN[p.n];
  if(cur.startsWith('@')&&!cl.includes(cur.slice(1)))cl.push(cur.slice(1));
  rows.push({q:p.q,n:p.n,al:p.al,cl,ps,na:natIx[nm],uf,y:p.y,h,pv:PV[p.q]??-1,sl:p.sl,br:p.c==='Q155',cur});
}
// nomes duplicados: o mais famoso fica com o nome; os outros usam outro rótulo curto e único, ou o ano
const groups={};rows.forEach(r=>(groups[r.n]=groups[r.n]||[]).push(r));
for(const g of Object.values(groups)){if(g.length<2)continue;g.sort((a,b)=>b.sl-a.sl);for(const r of g.slice(1)){const alt=r.al.find(a=>a&&a.length<=22&&a.split(' ').length<=3&&!rows.some(o=>o.n===a));r.al=[r.n,...r.al.filter(x=>x!==alt)];r.n=alt||r.n+' ('+r.y+')'}}
// pool: os mais vistos na Wikipédia em português, com todos os dados
const EXC=new Set(['Felipão','Tite','Dorival Júnior','Cuca','Abel Braga','Telê Santana','Adílson Batista','Falcão','Luiz Felipe Scolari','Adenor Leonardo Bacchi']);
const ok=rows.filter(r=>r.h&&(!r.br||r.uf)&&!EXC.has(r.n)&&r.y>=1925);
const key=r=>(r.pv>0?r.pv:0)+r.sl*500;
ok.sort((a,b)=>key(b)-key(a));const POOLN=260;const pool=new Set(ok.slice(0,POOLN).map(r=>r.q));
rows.sort((a,b)=>a.n.localeCompare(b.n,'pt'));
const GP=rows.map(r=>[r.n,r.al.filter(a=>a&&a!==r.n).join(' | '),r.cl.join(','),r.ps.join(''),r.na,r.uf,r.y,r.h,pool.has(r.q)?1:0,r.cur]);
fs.writeFileSync('curcheck.json',JSON.stringify(rows.map(r=>[r.n,r.cur,r.cl.join('/'),r.y,pool.has(r.q)?1:0,r.q])));
fs.writeFileSync('hgame.js','const GP='+JSON.stringify(GP)+';const NATS='+JSON.stringify(nat)+';');
console.log('rows',rows.length,'dropped',drop.length,'pool',pool.size,'size',fs.statSync('hgame.js').size,'noUF(br)',rows.filter(r=>r.br&&!r.uf).length,'noH',rows.filter(r=>!r.h).length);
console.log('DROP sample:',drop.slice(0,40).join('; '));
console.log('POOL:',ok.slice(0,POOLN).map(r=>r.n+'('+Math.round(key(r)/1000)+')').join(', '));
