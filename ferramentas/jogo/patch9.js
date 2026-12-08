const fs=require('fs'),path=require('path');
const F=process.argv[2],G=__dirname;
let s=fs.readFileSync(F,'utf8');
const rep=(a,b)=>{const i=s.indexOf(a);if(i<0)throw new Error('not found: '+a.slice(0,80));if(s.indexOf(a,i+1)>=0)throw new Error('dup: '+a.slice(0,80));s=s.slice(0,i)+b+s.slice(i+a.length)};
const css=fs.readFileSync(path.join(G,'ui.css'),'utf8'),ui=fs.readFileSync(path.join(G,'ui.js'),'utf8'),data=fs.readFileSync(path.join(G,'hgame.js'),'utf8');
// CSS
rep('</style>',css+'</style>');
// nav
rep('<a href="#simulador" data-v="simulador">Simulador</a><a href="#fontes" data-v="fontes">Fontes</a>','<a href="#simulador" data-v="simulador">Simulador</a><a href="#jogo" data-v="jogo">Jogo</a><a href="#fontes" data-v="fontes">Fontes</a>');
rep('grid-template-columns:repeat(5,minmax(0,1fr));padding-bottom:env(safe-area-inset-bottom)','grid-template-columns:repeat(6,minmax(0,1fr));padding-bottom:env(safe-area-inset-bottom)');
rep('  <a href="#fontes" data-v="fontes"><svg','  <a href="#jogo" data-v="jogo"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" fill="currentColor"/></svg>Jogo</a>\n  <a href="#fontes" data-v="fontes"><svg');
// fixtures: 38 rodadas (método do círculo, returno espelhado)
rep("const FX=[];for(let i=0;i<20;i+=2)FX.push({r:1,h:ord[i],a:ord[i+1]});for(let i=1;i<20;i+=2)FX.push({r:2,h:ord[(i+1)%20],a:ord[i]});",
"const FX=[];{const t=[...ord];for(let r=0;r<19;r++){for(let i=0;i<10;i++){let h=t[i],a=t[19-i];if(i===0?r%2===1:i%2===1)[h,a]=[a,h];FX.push({r:r+1,h,a,k:h+'-'+a})}t.splice(1,0,t.pop())}const L=FX.length;for(let j=0;j<L;j++){const f=FX[j];FX.push({r:f.r+19,h:f.a,a:f.h,k:f.a+'-'+f.h})}}\n"+data);
rep("const S={fav:null,seen:false,sc:{},f:'all',club:'',sort:'rec',q:''};","const S={fav:null,seen:false,ss:{},rd:0,g:null,f:'all',club:'',sort:'rec',q:''};");
rep("if(S.fav&&!CM[S.fav])S.fav=null;S.q='';","if(S.fav&&!CM[S.fav])S.fav=null;S.q='';delete S.sc;if(!S.ss||typeof S.ss!=='object')S.ss={};");
// standings
rep("FX.forEach((f,i)=>{const x=sc[i];if(!x||x[0]===''||x[1]===''||x[0]==null||x[1]==null)return;","FX.forEach(f=>{const x=sc[f.k];if(!x||x[0]===''||x[1]===''||x[0]==null||x[1]==null)return;");
// club games tab
rep("const x=S.sc[f.i],sc=x&&x[0]!==''","const x=S.ss[f.k],sc=x&&x[0]!==''");
rep("const games=`${gameRows(id)}<p class=\"note\">Confrontos de exemplo: a CBF ainda vai divulgar a tabela de 2027.</p><a class=\"ul lnk\" href=\"#simulador\" style=\"display:inline-block;margin-top:14px\">Simular esses jogos ↗</a>`;",
"const games=`<p class=\"note\" style=\"margin:0 0 12px\">Calendário provisório: a CBF ainda não divulgou a tabela de jogos de 2027. Os confrontos abaixo são um sorteio do Radar, em turno e returno.</p>${gameRows(id)}<a class=\"ul lnk\" href=\"#simulador\" style=\"display:inline-block;margin-top:14px\">Simular a temporada ↗</a>`;");
rep("secH('01','Primeiras rodadas de 2027')","secH('01','Os 38 jogos de 2027')");
// home promo
rep('<h3>Simule o começo de 2027</h3><p>Chute os placares das duas primeiras rodadas e veja a tabela da Série A 2027 se formar.</p>','<h3>Simule a temporada 2027</h3><p>Chute os placares das 38 rodadas e veja a classificação da Série A 2027 se formar.</p>');
rep('<a class="pc st" href="#fontes"><span></span><div><h3>De onde vêm as notícias</h3><p>Os jornalistas e veículos monitorados, com link para cada matéria original.</p><span class="go">Ver fontes ›</span></div></a>',
'<a class="pc gm" href="#jogo"><svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true"><rect x="6" y="10" width="22" height="20" rx="4" fill="#14a452"/><rect x="31" y="10" width="22" height="20" rx="4" fill="#d99a00"/><rect x="56" y="10" width="22" height="20" rx="4" fill="#b3122f"/><rect x="6" y="33" width="22" height="20" rx="4" fill="#b3122f"/><rect x="31" y="33" width="22" height="20" rx="4" fill="#14a452"/><rect x="56" y="33" width="22" height="20" rx="4" fill="#d99a00"/><rect x="6" y="56" width="22" height="20" rx="4" fill="#14a452"/><rect x="31" y="56" width="22" height="20" rx="4" fill="#14a452"/><rect x="56" y="56" width="22" height="20" rx="4" fill="#14a452"/></svg><div><h3>Chute o Craque</h3><p>Um craque da história do Brasileirão por dia. Adivinhe pelas pistas de clube, posição, país e idade.</p><span class="go">Jogar agora ›</span></div></a>');
// vTabela
const a=s.indexOf('function vTabela(sim){'),b=s.indexOf('function drawTable(){');if(a<0||b<0)throw 'vTabela';
s=s.slice(0,a)+`function vTabela(sim){
  const head=\`<section class="ph"><div class="wrap"><span class="lbl">Série A 2027 · pré-temporada</span><h1>\${sim?'Simulador do Brasileirão 2027':'Classificação 2027'}</h1><p class="lede">\${sim?'Chute os placares das 38 rodadas, em turno e returno, e veja a classificação mudar na hora. Seus palpites ficam salvos neste navegador.':'A temporada 2027 ainda não começou: os 20 clubes partem do zero. Use o simulador para chutar as 38 rodadas.'}</p><nav class="stabs" aria-label="Tabela"><a href="#tabela"\${sim?'':' aria-current="page"'}>Classificação</a><a href="#simulador"\${sim?' aria-current="page"':''}>Simulador</a></nav></div></section>\`;
  if(!sim)return head+\`<div class="wrap sec"><div class="scroll"><table class="tbl">\${thead}<tbody>\${standings({}).map(tblRow).join('')}</tbody></table></div>\${zleg}<p class="note">Faixas de classificação de exemplo. Em caso de empate em tudo, a ordem é alfabética.</p></div>\`;
  if(!(S.rd>=1&&S.rd<=RD))S.rd=firstOpen();
  return head+\`<div class="wrap">\${AVISO}</div><div class="wrap sim"><div class="simt"><h3>Classificação simulada</h3><div class="scroll"><table class="tbl">\${thead}<tbody id="tb"></tbody></table></div>\${zleg}</div><div class="fxw" id="fxp">\${fxPanel()}</div></div>\`;
}
`+ui+'\n'+s.slice(b);
// route
rep("else if(h==='fontes'){v='fontes';html=vFontes()}","else if(h==='fontes'){v='fontes';html=vFontes()}\n  else if(h==='jogo'){v='jogo';html=vJogo()}");
rep("mGrid();drawTable();\n}","mGrid();drawTable();drawGame();\n}");
rep('standings(S.sc)','standings(S.ss)');
// handlers
rep("[data-rand],[data-zero],[data-scroll],[data-setf],[data-clear]');\n  if(!t){if(e.target===ov)closePick();return}",
"[data-scroll],[data-setf],[data-clear],[data-rd],[data-simr],[data-sima],[data-clrr],[data-clra],[data-guess],[data-gm],[data-hint],[data-share],[data-new],[data-give]');\n  if(!e.target.closest('.gin')){const gb=$('#gsug');if(gb&&!gb.hidden){gb.hidden=true;$('#gq').setAttribute('aria-expanded','false')}}\n  if(!t){if(e.target===ov)closePick();return}");
rep("  else if('rand' in d){FX.forEach((f,i)=>{S.sc[i]=[String(goals(CM[f.h].str+.1)),String(goals(CM[f.a].str))]});save();route()}\n  else if('zero' in d){S.sc={};save();route()}",
`  else if('rd' in d){S.rd=Math.min(RD,Math.max(1,S.rd+(+d.rd)));save();drawFx()}
  else if('simr' in d)simFill(rdGames(S.rd));
  else if('sima' in d)simFill(FX);
  else if('clrr' in d){rdGames(S.rd).forEach(f=>delete S.ss[f.k]);save();drawFx();drawTable()}
  else if('clra' in d){S.ss={};save();drawFx();drawTable()}
  else if('guess' in d)gGuess(+d.guess);
  else if('gm' in d){S.g.m=d.gm;save();route();window.scrollTo(0,0)}
  else if('hint' in d){gMode().hr[+d.hint]=1;save();drawGame()}
  else if('give' in d){S.g.t.gv=1;save();drawGame();window.scrollTo(0,0)}
  else if('new' in d){newTrain();save();drawGame();const q=$('#gq');if(q)q.focus()}
  else if('share' in d){const txt=gShare(),cp=$('#gcp');const ok=()=>{if(cp)cp.textContent='Resultado copiado. É só colar no grupo!'};const no=()=>{if(cp)cp.innerHTML='<textarea readonly rows="6" style="width:100%;margin-top:8px;background:var(--surf);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px">'+txt+'</textarea>';const ta=cp.querySelector('textarea');if(ta){ta.focus();ta.select()}};try{navigator.clipboard.writeText(txt).then(ok,no)}catch(err){no()}}`);
rep("if(t.matches('.fx input')){t.value=t.value.replace(/\\D/g,'').slice(0,2);const k=t.dataset.i;S.sc[k]=S.sc[k]||['',''];S.sc[k][+t.dataset.k]=t.value;save();drawTable()}",
"if(t.matches('.fx input')){t.value=t.value.replace(/\\D/g,'').slice(0,2);const k=t.dataset.k;S.ss[k]=S.ss[k]||['',''];S.ss[k][+t.dataset.s]=t.value;if(S.ss[k][0]===''&&S.ss[k][1]==='')delete S.ss[k];save();drawTable();updProg()}\n  else if(t.id==='gq')gSuggest();");
rep("document.addEventListener('change',e=>{const t=e.target;if(t.id==='fclub')","document.addEventListener('change',e=>{const t=e.target;if(t.id==='rdsel'){S.rd=+t.value;save();drawFx()}else if(t.id==='fclub')");
rep("document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)closePick()});",
"document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)closePick();if(e.target.id==='gq'){const box=$('#gsug');if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!gSug.length)return;e.preventDefault();gAct=(gAct+(e.key==='ArrowDown'?1:-1)+gSug.length)%gSug.length;gDrawSug()}else if(e.key==='Enter'){e.preventDefault();if(gSug.length&&!box.hidden)gGuess(gSug[gAct].i)}else if(e.key==='Escape'){box.hidden=true;e.target.setAttribute('aria-expanded','false')}}});");
fs.writeFileSync(F,s);console.log('ok',s.length);
