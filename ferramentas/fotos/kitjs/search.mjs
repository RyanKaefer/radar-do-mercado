import fs from 'fs'; import path from 'path';
const out=process.argv[2]; const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RadarPrototype/1.0'};
const Q={cvi:['Carlos Vinícius Grêmio','Carlos Vinícius Fulham','Carlos Vinícius Benfica','Carlos Vinicius PSV'],
and:['André Corinthians','André Carrillo Corinthians 2025 volante'],dan:['Danilo Botafogo','Danilo Nottingham Forest','Danilo Palmeiras'],
dsa:['Douglas Santos Zenit','Douglas Santos Atlético Mineiro','Douglas Santos Hamburger'],gan:['Ganso Fluminense','Paulo Henrique Ganso São Paulo','Ganso Santos'],
jvi:['João Victor Vasco','João Victor Benfica zagueiro','João Victor Corinthians'],kce:['Kaio César Vitória','Kaio César Corinthians'],
lmo:['Lucas Moura São Paulo','Lucas Moura Tottenham','Lucas Moura PSG'],ner:['David Neres Ajax','David Neres Napoli','David Neres Benfica','David Neres São Paulo'],
pla:['Gonzalo Plata Flamengo','Gonzalo Plata Valladolid','Gonzalo Plata Sporting'],vit:['Vitinho Botafogo','Vitinho Burnley','Vitinho Corinthians lateral']};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function j(u){for(let t=0;t<5;t++){const r=await fetch(u,{headers:UA});if(r.ok)return r.json();await sleep(2000*(t+1));}return {};}
const meta={};
for(const [k,qs] of Object.entries(Q)){meta[k]=[];const seen=new Set();
 for(const q of qs){const u='https://commons.wikimedia.org/w/api.php?format=json&action=query&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch='+encodeURIComponent(q+' filetype:bitmap')+'&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=360';
  const d=await j(u);for(const p of Object.values(d.query?.pages||{}).sort((a,b)=>a.index-b.index)){if(seen.has(p.title))continue;seen.add(p.title);const ii=p.imageinfo?.[0];if(!ii)continue;
   const em=ii.extmetadata||{};meta[k].push({t:p.title,q,w:ii.width,h:ii.height,th:ii.thumburl,url:ii.url,a:(em.Artist?.value||'').replace(/<[^>]*>/g,'').trim(),lic:em.LicenseShortName?.value});}
  await sleep(500);}
 let i=0;for(const m of meta[k].slice(0,24)){const r=await fetch(m.th,{headers:UA});if(r.ok){m.f=`${k}_${String(i).padStart(2,'0')}.jpg`;fs.writeFileSync(path.join(out,m.f),Buffer.from(await r.arrayBuffer()));i++;}await sleep(150);}
 console.log(k,meta[k].length);}
fs.writeFileSync(path.join(out,'..','meta.json'),JSON.stringify(meta,null,1));
