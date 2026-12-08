// Jogadores das negociações aprovados na conferência manual (título na Wikipédia em inglês).
import fs from 'fs';
const OK={'Gregore':['Gregore','Brazil'],'Hereda':['Hereda','Brazil'],'Alexis Alvariño':['Iván Alvariño','ARG'],'Nicolas Careca':['Nicolas Careca','Brazil'],'Thiaguinho':['Thiago Fernandes (footballer, born 2001)','Brazil'],'Bruno Gomes':['Bruno Gomes (footballer, born 2001)','Brazil'],'Bruno Rodrigues':['Bruno Rodrigues (footballer, born 1997)','Brazil'],'Matheuzinho':['Matheuzinho (footballer, born 2000)','Brazil'],'Fausto Vera':['Fausto Vera','ARG'],'Joaquim':['Joaquim Henrique','Brazil'],'Johan Carbonero':['Johan Carbonero','COL'],'César Martins':['César Martins','Brazil']};
const C=JSON.parse(fs.readFileSync('elenco-neg-cand.json'));const ib=JSON.parse(fs.readFileSync('elenco-ib.json'));
const out=[];
for(const [n,[title,nat]] of Object.entries(OK)){const c=(C[n]||[]).find(x=>x.title===title);if(!c){console.log('faltou',n);continue}
  ib[title]=c.t;out.push({name:n,link:title,q:c.q,nat,club:null,neg:1,al:title.replace(/\s*\(.*\)/,'')})}
fs.writeFileSync('elenco-ib.json',JSON.stringify(ib));fs.writeFileSync('elenco-neg.json',JSON.stringify(out));console.log('ok',out.length);
