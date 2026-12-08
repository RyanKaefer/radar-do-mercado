
/* ---------- Simulador: temporada inteira (calendário provisório) ---------- */
const RD=38,rdGames=n=>FX.filter(f=>f.r===n);
const hasSc=x=>x&&x[0]!==''&&x[1]!==''&&x[0]!=null&&x[1]!=null;
const AVISO=`<div class="aviso" role="note"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg><p><b>Tabela de jogos provisória.</b> A CBF ainda não divulgou os confrontos do Brasileirão 2027 (a tabela de 2026 saiu em 15/12/2025). Até lá, os jogos daqui são um sorteio do Radar, em turno e returno, só para você simular. O que já é oficial: a Série A 2027 vai de 27/01 a 01/12/2027, com pausa durante a Copa do Mundo Feminina.</p></div>`;
const firstOpen=()=>{for(let n=1;n<=RD;n++)if(rdGames(n).some(f=>!hasSc(S.ss[f.k])))return n;return RD};
function fxPanel(){
  const n=S.rd,G=rdGames(n),done=G.filter(f=>hasSc(S.ss[f.k])).length,all=FX.filter(f=>hasSc(S.ss[f.k])).length;
  return `<div class="rnav"><button class="ib" data-rd="-1" aria-label="Rodada anterior"${n<=1?' disabled':''}>‹</button><label class="rsel"><span class="sr">Escolher rodada</span><select id="rdsel">${Array.from({length:RD},(_,i)=>`<option value="${i+1}"${i+1===n?' selected':''}>Rodada ${i+1}</option>`).join('')}</select></label><button class="ib" data-rd="1" aria-label="Próxima rodada"${n>=RD?' disabled':''}>›</button></div>
<p class="rinfo"><span>${n<=19?'1º turno':'2º turno'} · jogos ${n<=19?'de ida':'de volta'}</span><span id="rdone">${done} de 10 com placar</span></p>
${G.map(f=>{const x=S.ss[f.k]||['',''],H=CM[f.h],A=CM[f.a];return `<div class="fx${S.fav&&(f.h===S.fav||f.a===S.fav)?' me':''}"><span class="h">${nm(H)}${crest(H,28)}</span><input aria-label="Gols do ${H.n} contra o ${A.n}" inputmode="numeric" autocomplete="off" data-k="${f.k}" data-s="0" value="${x[0]}"><span class="x">×</span><input aria-label="Gols do ${A.n} contra o ${H.n}" inputmode="numeric" autocomplete="off" data-k="${f.k}" data-s="1" value="${x[1]}"><span class="a">${crest(A,28)}${nm(A)}</span></div>`}).join('')}
<div class="sbt"><button class="btn pri" data-simr>Simular esta rodada</button><button class="btn" data-clrr>Limpar rodada</button></div>
<div class="prog"><div class="pbar"><i id="pbar" style="width:${(all/3.8).toFixed(1)}%"></i></div><span id="pall">${all} de 380 jogos com placar</span></div>
<div class="sbt"><button class="btn" data-sima>Simular o resto da temporada</button><button class="btn ghost" data-clra>Limpar tudo</button></div>`;
}
const drawFx=()=>{const p=$('#fxp');if(p)p.innerHTML=fxPanel()};
const updProg=()=>{const G=rdGames(S.rd),done=G.filter(f=>hasSc(S.ss[f.k])).length,all=FX.filter(f=>hasSc(S.ss[f.k])).length;const a=$('#rdone'),b=$('#pbar'),c=$('#pall');if(a)a.textContent=`${done} de 10 com placar`;if(b)b.style.width=(all/3.8).toFixed(1)+'%';if(c)c.textContent=`${all} de 380 jogos com placar`};
const simFill=L=>{L.forEach(f=>{if(!hasSc(S.ss[f.k]))S.ss[f.k]=[String(goals(CM[f.h].str+.1)),String(goals(CM[f.a].str))]});save();drawFx();drawTable()};

/* ---------- Chute o Craque ---------- */
const GCX={bot:['Botafogo','BOT','#111111','#ffffff','escudos/bot.png'],int:['Internacional','INT','#e30613','#ffffff','escudos/int.png'],cha:['Chapecoense','CHA','#00843d','#ffffff','escudos/cha.png'],rem:['Remo','REM','#0b2a5b','#ffffff','escudos/rem.png'],spt:['Sport','SPT','#d71920','#111111'],goi:['Goiás','GOI','#006437','#ffffff'],gua:['Guarani','GUA','#00843d','#ffffff'],pon:['Ponte Preta','PON','#111111','#ffffff'],cea:['Ceará','CEA','#111111','#ffffff'],amg:['América-MG','AMG','#00843d','#111111'],acg:['Atlético-GO','ACG','#c8102e','#111111'],cui:['Cuiabá','CUI','#006b3f','#f2c200'],ava:['Avaí','AVA','#0057a8','#ffffff'],fig:['Figueirense','FIG','#111111','#ffffff'],par:['Paraná','PAR','#0033a0','#d6001c'],por:['Portuguesa','POR','#d6001c','#00843d'],nau:['Náutico','NAU','#c8102e','#ffffff'],stc:['Santa Cruz','STC','#111111','#d6001c'],cri:['Criciúma','CRI','#f6c400','#111111']};
const gclub=k=>CM[k]?{n:CM[k].n,s:CM[k].s,img:CM[k].img}:{n:GCX[k][0],s:GCX[k][1],a:GCX[k][2],b:GCX[k][3],img:GCX[k][4]};
const gcrest=(k,z)=>{const c=gclub(k);return c.img?`<img class="crest" src="${c.img}" width="${z}" height="${z}" alt="${c.n}" title="${c.n}" decoding="async">`:`<span class="cbdg" style="--a:${c.a};--b:${c.b};width:${z}px;height:${z}px;font-size:${Math.max(8,Math.round(z*.3))}px" title="${c.n}" role="img" aria-label="${c.n}">${c.s}</span>`};
const CONT={AS:'América do Sul',EU:'Europa',AF:'África',AS2:'Ásia',AN:'América do Norte e Central'};
const RGN={AC:'N',AM:'N',AP:'N',PA:'N',RO:'N',RR:'N',TO:'N',AL:'NE',BA:'NE',CE:'NE',MA:'NE',PB:'NE',PE:'NE',PI:'NE',RN:'NE',SE:'NE',DF:'CO',GO:'CO',MT:'CO',MS:'CO',ES:'SE',MG:'SE',RJ:'SE',SP:'SE',PR:'S',RS:'S',SC:'S'};
const POSN={G:'Goleiro',D:'Defensor',M:'Meio-campo',A:'Atacante'},POSS={G:'GOL',D:'DEF',M:'MEI',A:'ATA'};
const fold=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const GPL=GP.map((r,i)=>({i,n:r[0],al:r[1],cl:r[2].split(','),ps:r[3].split(''),na:r[4],uf:r[5],y:r[6],h:r[7],pool:r[8],cur:r[9]||'',s:fold(r[0]+' | '+r[1])}));
const curName=p=>p.cur[0]==='@'?gclub(p.cur.slice(1)).n:p.cur==='~'?'Sem clube':p.cur?p.cur:'Aposentado';
const curTxt=p=>p.cur&&p.cur!=='~'?'Hoje: '+curName(p):curName(p);
const ICO_GLOBE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',ICO_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>';
const curAv=(p,z)=>p.cur[0]==='@'?gcrest(p.cur.slice(1),z):`<span class="cav" style="width:${z}px;height:${z}px" title="${curTxt(p)}">${p.cur&&p.cur!=='~'?ICO_GLOBE:ICO_OFF}</span>`;
const POOL=GPL.filter(p=>p.pool);
const tzDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dnum=k=>Math.round(Date.parse(k+'T00:00:00Z')/864e5),D0=dnum('2026-12-05');
const dkey=n=>new Date(n*864e5).toISOString().slice(0,10);
const PERM=(()=>{let s=4242;const r=()=>(s=s*16807%2147483647)/2147483647;const a=POOL.map(p=>p.i);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a})();
const dailyAns=k=>PERM[((dnum(k)-D0)%PERM.length+PERM.length)%PERM.length];
const newTrain=()=>{let a;do{a=POOL[Math.floor(Math.random()*POOL.length)].i}while(POOL.length>1&&a===S.g.t.a);S.g.t={a,gs:[],hr:[],gv:0}};
function gInit(){
  const g=S.g=S.g&&S.g.st?S.g:{m:'d',d:{k:'',gs:[],hr:[]},t:{a:null,gs:[],hr:[],gv:0},st:{w:0,cur:0,max:0,last:'',sum:0}};
  const k=tzDay();if(g.d.k!==k)g.d={k,gs:[],hr:[]};
  if(g.t.a==null||!GPL[g.t.a])newTrain();
  g.d.gs=g.d.gs.filter(i=>GPL[i]);g.t.gs=g.t.gs.filter(i=>GPL[i]);
}
const gMode=()=>S.g.m==='t'?S.g.t:S.g.d;
const gAns=()=>GPL[S.g.m==='t'?S.g.t.a:dailyAns(S.g.d.k)];
const gWon=()=>{const m=gMode(),a=gAns();return m.gs.includes(a.i)};
const gDone=()=>gWon()||(S.g.m==='t'&&S.g.t.gv);
let gAct=0,gSug=[],gFresh=-1;
function gCmp(g,a){
  const sa=new Set(a.cl),inter=g.cl.filter(c=>sa.has(c)).length;
  const club=inter===g.cl.length&&inter===a.cl.length?'ok':inter?'near':'no';
  const pi=g.ps.filter(x=>a.ps.includes(x)).length;
  const pos=pi===g.ps.length&&pi===a.ps.length?'ok':pi?'near':'no';
  const nat=g.na===a.na?'ok':NATS[g.na][1]===NATS[a.na][1]?'near':'no';
  const uf=(g.uf||'X')===(a.uf||'X')?'ok':g.uf&&a.uf&&RGN[g.uf]===RGN[a.uf]?'near':'no';
  const dy=a.y-g.y,yr=dy===0?'ok':Math.abs(dy)<=3?'near':'no';
  const dh=a.h-g.h,ht=!g.h||!a.h?'unk':dh===0?'ok':Math.abs(dh)<=3?'near':'no';
  return {club,pos,nat,uf,yr,ay:dy?(dy>0?'up':'dn'):'',ht,ah:g.h&&a.h&&dh?(dh>0?'up':'dn'):''};
}
const ARR={up:'M12 2l9 10h-5.5v10h-7V12H3z',dn:'M12 22l9-10h-5.5V2h-7v10H3z'};
const SRC={ok:'certo',near:'perto',no:'errado',unk:'sem dado'};
const gcell=(c,html,arr,d)=>`<div class="gc ${c}" style="--d:${d}">${arr?`<svg class="ar" viewBox="0 0 24 24" aria-hidden="true"><path d="${ARR[arr]}"/></svg>`:''}<span>${html}<span class="sr"> (${SRC[c]}${arr?arr==='up'?', é mais':', é menos':''})</span></span></div>`;
const hFmt=h=>h?(h/100).toFixed(2).replace('.',',')+' m':'?';
function grow(i,fresh){
  const g=GPL[i],a=gAns(),c=gCmp(g,a),more=g.cl.length>4?`<small class="gmore">+${g.cl.length-4}</small>`:'';
  return `<div class="gr${fresh?'':' old'}"><div class="gn">${curAv(g,28)}<span><b>${g.n}</b><small>${curTxt(g)}</small></span></div>${gcell(c.club,`<span class="gcl">${g.cl.slice(0,4).map(k=>gcrest(k,22)).join('')}${more}</span>`,'',1)}${gcell(c.pos,g.ps.map(x=>`<span class="lg">${POSN[x]}</span><span class="sm">${POSS[x]}</span>`).join('<br>'),'',2)}${gcell(c.nat,NATS[g.na][0],'',3)}${gcell(c.uf,g.uf||'Exterior','',4)}${gcell(c.yr,g.y,c.ay,5)}${gcell(c.ht,hFmt(g.h),c.ah,6)}</div>`;
}
const gNum=()=>dnum(S.g.d.k)-D0+1;
function gShare(){
  const m=gMode(),a=gAns(),E={ok:'🟩',near:'🟨',no:'🟥',unk:'⬛'};
  const rows=m.gs.map(i=>{const c=gCmp(GPL[i],a);return [c.club,c.pos,c.nat,c.uf,c.yr,c.ht].map(x=>E[x]).join('')});
  const n=m.gs.length,head=S.g.m==='t'?'Chute o Craque (treino)':`Chute o Craque #${gNum()}`;
  return `${head} · Radar do Mercado\n${gWon()?`Acertei em ${n} chute${n>1?'s':''}`:'Desisti'}\n${rows.slice(0,8).join('\n')}${rows.length>8?`\n+${rows.length-8}`:''}`;
}
function vJogo(){
  gInit();const t=S.g.m==='t';
  return `<section class="ph"><div class="wrap"><span class="lbl">Jogo · história do Brasileirão</span><h1>Chute o Craque</h1><p class="lede">Adivinhe o jogador que passou pela Série A. A cada chute, as cores mostram o que bate: <b class="kk ok">verde</b> é igual, <b class="kk near">amarelo</b> chega perto e <b class="kk no">vermelho</b> não tem nada a ver. As setas dizem se o ano e a altura são maiores ou menores.</p><nav class="stabs" aria-label="Modo de jogo"><button data-gm="d" aria-pressed="${!t}">Desafio do dia</button><button data-gm="t" aria-pressed="${t}">Modo treino</button></nav></div></section>
<div class="wrap sec gm"><div id="gtop"></div>
<div class="gform" id="gform"><div class="gin"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="gq" type="text" placeholder="Digite o nome de um jogador" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="gsug" aria-label="Nome do jogador"><div id="gsug" class="gsug" role="listbox" hidden></div></div><span class="gcount" id="gcount"></span></div>
<div id="ghint"></div><div class="gg" id="gg"></div><div id="gfoot"></div></div>`;
}
function drawGame(){
  if(!$('#gg'))return;
  const m=gMode(),a=gAns(),done=gDone(),won=gWon(),t=S.g.m==='t',n=m.gs.length;
  $('#gform').hidden=!!done;
  $('#gcount').innerHTML=n?`${n} chute${n>1?'s':''}`:(t?'Jogador aleatório':`Desafio nº ${gNum()}`);
  let top='';
  if(done){const st=S.g.st;
    top=`<div class="gwin${won?'':' lost'}"><div class="gwc">${curAv(a,72)}</div><div class="gwt"><span class="lbl">${won?`Acertou em ${n} chute${n>1?'s':''}!`:'Você desistiu. Era ele:'}</span><h2>${a.n}</h2><p>${a.ps.map(x=>POSN[x]).join(' e ')} · ${NATS[a.na][0]} · nascido em ${a.y} · ${curTxt(a)}</p><p class="gwcl">${a.cl.map(k=>`<span>${gcrest(k,20)}${gclub(k).n}</span>`).join('')}</p><div class="gbt"><button class="btn pri" data-share>Copiar resultado</button>${t?'<button class="btn" data-new>Novo jogador</button>':'<button class="btn" data-gm="t">Jogar no modo treino</button>'}</div><p class="gcp" id="gcp" aria-live="polite"></p>${t?'':`<p class="sub">Um novo craque aparece todo dia à meia-noite, no horário de Brasília.</p>`}</div></div>
${t?'':`<div class="kp gst"><div><b>${st.w}</b><span>Desafios vencidos</span></div><div><b>${st.cur}</b><span>Sequência atual</span></div><div><b>${st.max}</b><span>Melhor sequência</span></div><div><b>${st.w?(st.sum/st.w).toFixed(1).replace('.',','):'–'}</b><span>Média de chutes</span></div></div>`}`;
  }
  $('#gtop').innerHTML=top;
  const H=[[5,'Um dos clubes',()=>`${gcrest(a.cl[a.cl.length>1?1:0],26)}<b>${gclub(a.cl[a.cl.length>1?1:0]).n}</b>`],[9,'Inicial do nome',()=>`<b class="gbig">${a.n[0]}</b>`]];
  $('#ghint').innerHTML=done?'':`<div class="ghs">${H.map(([k,l,f],j)=>{const open=m.hr[j],can=n>=k;return `<button class="gh1${open?' on':''}" data-hint="${j}"${can&&!open?'':' disabled'}><small>Dica ${j+1} · ${l}</small>${open?`<span>${f()}</span>`:can?'<span>Toque para ver</span>':`<span>Libera em ${k-n} chute${k-n>1?'s':''}</span>`}</button>`}).join('')}${t&&n?'<button class="btn ghost" data-give>Desistir</button>':''}</div>`;
  $('#gg').innerHTML=n?`<div class="gh"><span>Jogador</span><span>Clubes no Brasil</span><span>Posição</span><span>País</span><span>Estado natal</span><span>Nascimento</span><span>Altura</span></div>${m.gs.map((i,j)=>({i,j})).reverse().map(({i,j})=>grow(i,j===gFresh)).join('')}`:`<div class="gempty"><p>Comece com qualquer jogador: ídolos antigos, craques de hoje ou aquele centroavante que você nem lembrava.</p><div class="kk3"><span class="kk ok">Igual</span><span class="kk near">Perto</span><span class="kk no">Diferente</span></div><p class="sub">Clubes e posição ficam amarelos quando parte bate. País fica amarelo no mesmo continente. Estado natal fica amarelo na mesma região. Ano e altura ficam amarelos quando a diferença é de até 3.</p></div>`;
  gFresh=-1;
  const y=dkey(dnum(S.g.d.k)-1);
  $('#gfoot').innerHTML=`<p class="note">${t?'':`O craque de ontem era <b>${GPL[dailyAns(y)].n}</b>. `}O escudo ao lado do nome é o clube onde o jogador está hoje; "Clubes no Brasil" mostra, em ordem, todos os clubes da base por onde ele passou (inclusive o atual). A base tem ${GPL.length} jogadores que passaram por 39 clubes com história na Série A (os 20 de 2027 e outros 19). "Clubes no Brasil" conta só esses clubes. Clubes, posição, nascimento, altura e estado natal vêm da <a href="https://pt.wikipedia.org/" target="_blank" rel="noopener">Wikipédia</a> e do <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>.</p>`;
}
function gSuggest(){
  const inp=$('#gq'),box=$('#gsug');if(!inp)return;
  const q=fold(inp.value.trim());const used=new Set(gMode().gs);
  if(q.length<2){box.hidden=true;inp.setAttribute('aria-expanded','false');gSug=[];return}
  const sc=p=>{const i=p.s.indexOf(q);return i<0?-1:i===0?3:/[\s|]/.test(p.s[i-1])?2:1};
  gSug=GPL.filter(p=>!used.has(p.i)).map(p=>[p,sc(p)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]||b[0].pool-a[0].pool||a[0].n.localeCompare(b[0].n,'pt')).slice(0,8).map(x=>x[0]);
  gAct=0;gDrawSug();
}
function gDrawSug(){
  const inp=$('#gq'),box=$('#gsug');
  box.innerHTML=gSug.length?gSug.map((p,j)=>`<button type="button" role="option" id="gs${j}" aria-selected="${j===gAct}" class="gsi${j===gAct?' act':''}" data-guess="${p.i}">${curAv(p,26)}<span><b>${p.n}</b><small>${curTxt(p)} · ${p.ps.map(x=>POSN[x]).join(' / ')} · ${p.y}</small></span></button>`).join(''):'<p class="gno">Nenhum jogador com esse nome na base.</p>';
  box.hidden=false;inp.setAttribute('aria-expanded','true');if(gSug.length)inp.setAttribute('aria-activedescendant','gs'+gAct);else inp.removeAttribute('aria-activedescendant');
}
function gGuess(i){
  const m=gMode();if(gDone()||m.gs.includes(i))return;
  m.gs.push(i);gFresh=m.gs.length-1;
  if(S.g.m==='d'&&gWon()){const st=S.g.st,k=S.g.d.k,y=dkey(dnum(k)-1);if(st.last!==k){st.cur=st.last===y?st.cur+1:1;st.max=Math.max(st.max,st.cur);st.w++;st.sum+=m.gs.length;st.last=k}}
  save();const inp=$('#gq');if(inp){inp.value='';$('#gsug').hidden=true;inp.setAttribute('aria-expanded','false')}gSug=[];drawGame();
  if(gDone()){const w=$('#gtop');if(w)w.scrollIntoView({behavior:'smooth',block:'start'})}else if(inp)inp.focus();
}
