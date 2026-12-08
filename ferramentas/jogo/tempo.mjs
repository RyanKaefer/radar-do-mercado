// Tempo de clube: para cada jogador da base, os anos de cada passagem pelos clubes de "Clubes no Brasil".
// Fonte: quadro (infobox) da Wikipédia em inglês já baixado (ibp.json e elenco-ib.json); onde falta, P54 do Wikidata (hist.json).
// Grava tempo.json: uma string por jogador, na mesma ordem da base, com um trecho por clube separado por ";".
// Cada trecho: passagens separadas por "+", cada uma "início-fim" (anos com 4 dígitos), "ano" (um ano só) ou "início-" (ainda no clube).
// Com --apply, grava no index.html como 11º campo de cada linha de GP.
import fs from 'fs';
const CL={cap:'Q506832',cam:'Q270995',bah:'Q198032',rbb:'Q541744',cor:'Q35933',cfc:'Q478317',cru:'Q188277',fla:'Q17479',flu:'Q80987',for:'Q188841',gre:'Q221695',juv:'Q910453',mir:'Q2622870',nov:'Q10292312',pal:'Q80964',san:'Q80955',sao:'Q38568',vas:'Q5014111',vno:'Q1513287',vit:'Q274465',
bot:'Q80958',int:'Q80845',cha:'Q2536715',spt:'Q219098',goi:'Q816779',gua:'Q1133475',pon:'Q219120',cea:'Q1052219',amg:'Q338285',acg:'Q198034',cui:'Q2945011',ava:'Q374069',fig:'Q218334',par:'Q838534',por:'Q204675',nau:'Q73971',stc:'Q508440',cri:'Q598834',rem:'Q2552872'};
const inv={};for(const k in CL)inv[CL[k]]=k;
const NOW=2026;
const F='../../index.html';let html=fs.readFileSync(F,'utf8');
const lines=html.split('\n');const li=lines.findIndex(l=>l.startsWith('const GP='));
const mm=lines[li].match(/^const GP=(\[.*?\]);const NATS=(\[.*?\]);(.*)$/);
const GP=JSON.parse(mm[1]);
const CC=JSON.parse(fs.readFileSync('curcheck.json'));const baseN=CC.length;
const {ex}=JSON.parse(fs.readFileSync('hist2.json'));
const IBP=JSON.parse(fs.readFileSync('ibp.json')),TQ=JSON.parse(fs.readFileSync('tq.json'));
const HIST={};JSON.parse(fs.readFileSync('hist.json')).forEach(p=>HIST[p.q]=p.t);
const EIB=JSON.parse(fs.readFileSync('elenco-ib.json'));
const SQ=JSON.parse(fs.readFileSync('players.json'));const NEG=fs.existsSync('elenco-neg.json')?JSON.parse(fs.readFileSync('elenco-neg.json')):[];
const field=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};

// "1978–1984", "2022–", "2004<ref…", "1993, 1996" -> [[início,fim]]; fim 0 = em aberto
function spans(raw){
  let s=(raw||'').replace(/<ref[^>]*\/>/g,'').replace(/<ref[\s\S]*?(<\/ref>|$)/g,'').replace(/<!--[\s\S]*?-->/g,'').replace(/\{\{[^{}]*\}\}/g,'').replace(/&ndash;|&mdash;|—|−/g,'–').replace(/\s+/g,' ').trim();
  const out=[];const re=/((?:18|19|20)\d\d)(?:\s*[–-]\s*((?:18|19|20)\d\d|\d\d(?!\d)|(?=$|[,;/ ])))?/g;let m;
  while((m=re.exec(s))){const a=+m[1];let b=a;
    if(m[2]!==undefined){if(m[2]==='')b=0;else if(m[2].length===2){b=Math.floor(a/100)*100+ +m[2];if(b<a)b+=100}else b=+m[2]}
    if(b&&(b<a||b-a>30))continue;if(a>NOW)continue;out.push([a,b])}
  return out;
}
// junta passagens sobrepostas ou em anos seguidos do mesmo clube (empréstimo que virou contrato, quadro repetido)
function merge(L){
  const a=L.map(x=>[x[0],x[1]||9999]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]),o=[];
  for(const x of a){const l=o[o.length-1];if(l&&x[0]<=l[1]+1)l[1]=Math.max(l[1],x[1]);else o.push([...x])}
  return o.map(x=>[x[0],x[1]===9999?0:x[1]]);
}
const enc=L=>merge(L).map(([a,b])=>b===a?''+a:b?a+'-'+b:a+'-').join('+');

// linhas novas (elencos atuais): refaz a ordem do elenco-build para saber de qual artigo veio cada linha
const have=new Set(CC.map(r=>r[5]));
const miss=[...SQ.filter(s=>s.link&&!have.has(s.q)),...NEG.filter(s=>!have.has(s.q))];
const byName={};for(const s of miss){const n=s.name.replace(/\s*\(.*\)/,'');(byName[n]=byName[n]||[]).push(s)}

const out=[],st={club:0,ok:0,wd:0,cur:0,none:0},semDado=[];
GP.forEach((r,i)=>{
  const cl=r[2].split(','),T={};let q='',wd=[];
  const add=(k,L)=>{if(k&&L.length)(T[k]=T[k]||[]).push(...L)};
  if(i<baseN){q=CC[i][5];const ib=IBP[(ex[q]||{}).enw];if(ib)for(const [tg,yr] of ib.clubs)add(inv[TQ[tg]],spans(yr));wd=HIST[q]||[]}
  else{
    const nm=r[0].replace(/\s*\((?:19|20)\d\d\)$/,'');const c=(byName[nm]||[]).filter(s=>!s.dob||+s.dob.slice(0,4)===r[6]);const s=c[0]||(byName[nm]||[])[0];
    const t=s?EIB[s.link]||'':'';
    for(let n=1;n<=40;n++){const m=field(t,'clubs'+n).match(/\[\[([^\]|#]+)/);if(!m)continue;add(inv[TQ[m[1].trim()]],spans(field(t,'years'+n)))}
  }
  for(const [k,a,b] of wd)if(!T[k]&&a)(T['~'+k]=T['~'+k]||[]).push([a,b||a]);
  const cur=r[9]&&r[9][0]==='@'?r[9].slice(1):'';
  const parts=cl.map(k=>{st.club++;
    if(T[k]){st.ok++;
      // trecho em aberto só vale se for o mais recente e o jogador ainda estiver nesse clube
      const mx=Math.max(...T[k].map(x=>x[0]));
      const L=merge(T[k].map(([a,b])=>!b&&(k!==cur||a<mx)?[a,a]:[a,b]));
      // ainda está lá, mas o quadro fechou o trecho num ano recente: reabre
      if(k===cur){const l=L[L.length-1];if(l[1]&&l[1]>=NOW-1)l[1]=0}
      return enc(L)}
    if(T['~'+k]){st.wd++;return enc(T['~'+k])}
    if(k===cur){st.cur++;return ''}
    st.none++;semDado.push(r[0]+'/'+k);return ''});
  out.push(parts.join(';'));
});
fs.writeFileSync('tempo.json',JSON.stringify(out));
console.log('clubes',st.club,'| quadro',st.ok,'| wikidata',st.wd,'| clube atual sem ano',st.cur,'| sem dado',st.none);
console.log('jogadores com tudo preenchido',out.filter(s=>s.split(';').every(Boolean)).length,'de',out.length);
console.log('sem dado (amostra):',semDado.slice(0,40).join(', '));
for(const n of ['Sócrates','Zico','Neymar','Rogério Ceni','Pelé','Romário','Hulk','Fred','Gabigol','Memphis Depay','Mycael','Arrascaeta','Túlio Maravilha'])
  {const i=GP.findIndex(r=>r[0]===n);if(i>=0)console.log(n,'|',GP[i][2],'|',out[i],'|',GP[i][9])}
if(process.argv.includes('--apply')){
  const G2=GP.map((r,i)=>[...r.slice(0,10),out[i]]);
  lines[li]='const GP='+JSON.stringify(G2)+';const NATS='+mm[2]+';'+mm[3];
  fs.writeFileSync(F,lines.join('\n'));console.log('index.html atualizado');
}
