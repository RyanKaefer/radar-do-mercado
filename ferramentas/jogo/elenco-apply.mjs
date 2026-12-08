// Aplica no index.html: (1) jogadores novos no fim da base, (2) escudos em comum marcados na casa "Clubes",
// (3) dica "Um dos clubes" passa a mostrar um clube que ainda não apareceu nos chutes.
// Pode rodar de novo: a base antiga (curcheck.json) é mantida e as linhas novas são regravadas.
import fs from 'fs';
const F='../../index.html';let s=fs.readFileSync(F,'utf8');
const bk='../backups/index-antes-jogadores-elenco-2026-12-07.html';if(!fs.existsSync(bk))fs.writeFileSync(bk,s);
const rep=(a,b,opt)=>{const i=s.indexOf(a);if(i<0){if(opt&&s.includes(b))return;throw new Error('não achei: '+a.slice(0,80))}if(s.indexOf(a,i+1)>=0)throw new Error('repetido: '+a.slice(0,80));s=s.slice(0,i)+b+s.slice(i+a.length)};
// 1) base
const baseN=JSON.parse(fs.readFileSync('curcheck.json')).length;
const {rows,NATS}=JSON.parse(fs.readFileSync('elenco-rows.json'));
const lines=s.split('\n');const li=lines.findIndex(l=>l.startsWith('const GP='));
const m=lines[li].match(/^const GP=(\[.*?\]);const NATS=(\[.*?\]);(.*)$/);
const GP=JSON.parse(m[1]).slice(0,baseN);
lines[li]='const GP='+JSON.stringify([...GP,...rows])+';const NATS='+JSON.stringify(NATS)+';'+m[3];
s=lines.join('\n');
// 2) casa "Clubes": mostra primeiro os escudos em comum e marca cada um
rep("return {club,pos,nat,uf,yr,ay:","return {club,sa,pos,nat,uf,yr,ay:",1);
rep("const g=GPL[i],a=gAns(),c=gCmp(g,a),more=g.cl.length>4?`<small class=\"gmore\">+${g.cl.length-4}</small>`:'';",
"const g=GPL[i],a=gAns(),c=gCmp(g,a),more=g.cl.length>4?`<small class=\"gmore\">+${g.cl.length-4}</small>`:'';\n  const hit=g.cl.filter(k=>c.sa.has(k)),shown=new Set([...hit,...g.cl.filter(k=>!c.sa.has(k))].slice(0,4));\n  const cls=g.cl.filter(k=>shown.has(k)).map(k=>`<i class=\"gk ${c.sa.has(k)?'hit':'miss'}\">${gcrest(k,22)}</i>`).join('');\n  const ctip=c.club==='near'?`<span class=\"sr\"> Em comum: ${hit.map(k=>gclub(k).n).join(', ')}.</span>`:'';",1);
rep("${gcell(c.club,`<span class=\"gcl\">${g.cl.slice(0,4).map(k=>gcrest(k,22)).join('')}${more}</span>`,'',1)}","${gcell(c.club,`<span class=\"gcl\">${cls}${more}</span>${ctip}`,'',1)}",1);
// 3) dica do clube: escolhe, na hora em que a dica é aberta, um clube que nenhum chute revelou ainda
rep("const H=[[5,'Um dos clubes',()=>`${gcrest(a.cl[a.cl.length>1?1:0],26)}<b>${gclub(a.cl[a.cl.length>1?1:0]).n}</b>`]",
"const hk=a.cl.includes(m.hr[0])?m.hr[0]:a.cl[a.cl.length>1?1:0];\n  const H=[[5,'Um dos clubes',()=>`${gcrest(hk,26)}<b>${gclub(hk).n}</b>`]",1);
rep("else if('hint' in d){gMode().hr[+d.hint]=1;save();drawGame()}",
"else if('hint' in d){const m=gMode(),j=+d.hint;let v=1;if(j===0){const a=gAns(),seen=new Set(m.gs.flatMap(i=>GPL[i].cl)),nw=a.cl.filter(k=>!seen.has(k));v=nw.length?(nw.includes(a.cl[1])?a.cl[1]:nw[0]):1}m.hr[j]=v;save();drawGame()}",1);
// casa "Clubes" verde quando todos os clubes do chute estão na resposta (ex.: chute só com Grêmio e o craque passou pelo Grêmio)
rep("const club=inter===g.cl.length&&inter===a.cl.length?'ok':inter?'near':'no';","const club=inter===g.cl.length?'ok':inter?'near':'no';",1);
rep("Clubes ficam verdes só quando a lista inteira é igual; se só alguns batem,","Clubes ficam verdes quando o craque passou por todos os clubes mostrados no chute (ele pode ter outros além desses); se só alguns batem,",1);
// textos
rep("Clubes e posição ficam amarelos quando parte bate.","Clubes ficam verdes só quando a lista inteira é igual; se só alguns batem, a casa fica amarela e os escudos em comum aparecem destacados, com contorno verde. Posição fica amarela quando parte bate.",1);
// css
rep(".gcl{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:3px;max-width:56px}",
".gcl{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:5px;max-width:60px}\n.gk{display:inline-grid;place-items:center;border-radius:50%;line-height:0}\n.gc.near .gk.hit{background:#fff;box-shadow:0 0 0 2px #fff,0 0 0 4px #0b7a3b}\n.gc.near .gk.miss{opacity:.45;filter:grayscale(1)}",1);
rep(".gcl{max-width:42px;gap:2px}",".gcl{max-width:50px;gap:5px}",1);
fs.writeFileSync(F,s);
console.log('base',GP.length,'+',rows.length,'=',GP.length+rows.length,'| NATS',NATS.length);
