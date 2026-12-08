import fs from 'fs';
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const T={bot:'Botafogo de Futebol e Regatas',int:'Sport Club Internacional',cha:'Associação Chapecoense de Futebol',spt:'Sport Club do Recife',goi:'Goiás Esporte Clube',gua:'Guarani FC',pon:'Associação Atlética Ponte Preta',cea:'Ceará Sporting Club',amg:'América Futebol Clube (MG)',acg:'Atlético Clube Goianiense',cui:'Cuiabá Esporte Clube',ava:'Avaí FC',fig:'Figueirense FC',par:'Paraná Clube',por:'Associação Portuguesa de Desportos',nau:'Clube Náutico Capibaribe',stc:'Santa Cruz Futebol Clube',cri:'Criciúma Esporte Clube',rem:'Clube do Remo'};
const u='https://www.wikidata.org/w/api.php?action=wbgetentities&sites=enwiki&props=labels&languages=pt&format=json&titles='+encodeURIComponent(Object.values(T).join('|'));
let j;for(let t=0;t<6;t++){const r=await fetch(u,{headers:UA});if(r.ok){j=await r.json();break}await sleep(4000)}
const out={};for(const [q,e] of Object.entries(j.entities)){const k=Object.keys(T).find(k=>T[k]===(e.sitelinks?.enwiki?.title));out[q]=e.labels?.pt?.value}
console.log(JSON.stringify(out));
