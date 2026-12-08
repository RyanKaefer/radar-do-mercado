import fs from 'fs';
const P=JSON.parse(fs.readFileSync('players.json'));
const N={Brazil:'BRA',BRA:'BRA',Colombia:'COL',COL:'COL',Argentina:'ARG',ARG:'ARG',Uruguay:'URU',URU:'URU',Ecuador:'ECU',ECU:'ECU',Guinea:'GUI',ESP:'ESP',PAR:'PAR',Paraguay:'PAR',NED:'NED',PER:'PER',MAR:'MAR',ENG:'ENG',POR:'POR',Chile:'CHI',Venezuela:'VEN',GHA:'GHA',CRO:'CRO',DEN:'DEN',CPV:'CPV',SEN:'SEN',Cameroon:'CMR','Ivory Coast':'CIV',Bolivia:'BOL',ITA:'ITA',ANG:'ANG'};
const miss=new Set();
const pos={GK:'G',DF:'D',MF:'M',FW:'A'};
const ref=new Date('2026-12-05');
const age=d=>{const b=new Date(d);let a=ref.getFullYear()-b.getFullYear();if(ref<new Date(ref.getFullYear(),b.getMonth(),b.getDate()))a--;return a};
// pool: answer candidates
const by={};P.forEach(p=>(by[p.club]=by[p.club]||[]).push(p));
const pool=new Set();for(const k in by){by[k].sort((a,b)=>b.sl-a.sl).forEach((p,i)=>{if(p.sl>=15||i<3)pool.add(p.link)})}
const rows=P.filter(p=>p.dob).map(p=>{const n=N[p.nat];if(!n)miss.add(p.nat);return [p.name.replace(/\s*\(.*\)/,''),p.club,pos[p.pos],n,age(p.dob),p.h?Math.round(p.h*100):0,+p.no||0,pool.has(p.link)&&p.h&&+p.no&&p.name!=='Carlos Vinícius'?1:0,p.loan?1:0]});
console.log('miss',[...miss],'rows',rows.length,'pool',rows.filter(r=>r[7]).length);
fs.writeFileSync('game.js','const GP='+JSON.stringify(rows)+';');
console.log(fs.statSync('game.js').size);
