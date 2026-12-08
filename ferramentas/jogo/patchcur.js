const fs=require('fs'),path=require('path');
const F=path.join(__dirname,'ui.js');let s=fs.readFileSync(F,'utf8');
const rep=(a,b)=>{const i=s.indexOf(a);if(i<0)throw new Error('nf: '+a.slice(0,70));s=s.slice(0,i)+b+s.slice(i+a.length)};
rep("pool:r[8],s:fold(r[0]+' | '+r[1])}));","pool:r[8],cur:r[9]||'',s:fold(r[0]+' | '+r[1])}));\nconst curName=p=>p.cur[0]==='@'?gclub(p.cur.slice(1)).n:p.cur==='~'?'Sem clube':p.cur?p.cur:'Aposentado';\nconst curTxt=p=>p.cur&&p.cur!=='~'?'Hoje: '+curName(p):curName(p);\nconst ICO_GLOBE='<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18\"/></svg>',ICO_OFF='<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M8 12h8\"/></svg>';\nconst curAv=(p,z)=>p.cur[0]==='@'?gcrest(p.cur.slice(1),z):`<span class=\"cav\" style=\"width:${z}px;height:${z}px\" title=\"${curTxt(p)}\">${p.cur&&p.cur!=='~'?ICO_GLOBE:ICO_OFF}</span>`;");
rep('<div class="gn">${gcrest(g.cl[0],28)}<span>${g.n}</span></div>','<div class="gn">${curAv(g,28)}<span><b>${g.n}</b><small>${curTxt(g)}</small></span></div>');
rep('<div class="gwc">${gcrest(a.cl[0],72)}</div>','<div class="gwc">${curAv(a,72)}</div>');
rep("· nascido em ${a.y}</p>","· nascido em ${a.y} · ${curTxt(a)}</p>");
rep("A base tem ${GPL.length} jogadores","O escudo ao lado do nome é o clube onde o jogador está hoje; \"Clubes no Brasil\" mostra, em ordem, todos os clubes da base por onde ele passou (inclusive o atual). A base tem ${GPL.length} jogadores");
rep('${gcrest(p.cl[0],26)}<span><b>${p.n}</b><small>${p.ps.map(x=>POSN[x]).join(\' / \')} · ${NATS[p.na][0]} · ${p.y}</small>','${curAv(p,26)}<span><b>${p.n}</b><small>${curTxt(p)} · ${p.ps.map(x=>POSN[x]).join(\' / \')} · ${p.y}</small>');
fs.writeFileSync(F,s);
let c=fs.readFileSync(path.join(__dirname,'ui.css'),'utf8');
if(!c.includes('.cav{'))c+=`.cav{flex:none;display:inline-grid;place-items:center;border-radius:50%;background:var(--rt);color:var(--mut)}
.cav svg{width:62%;height:62%}
.gn>span{display:grid;gap:1px;min-width:0}
.gn small{color:var(--mut);font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:700px){.gn>span{display:flex;align-items:baseline;gap:8px}.gn small{font-size:12px}}
`;
fs.writeFileSync(path.join(__dirname,'ui.css'),c);console.log('ok');
