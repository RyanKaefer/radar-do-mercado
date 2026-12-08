import fs from 'fs'; import path from 'path';
const [,,list,out]=process.argv; const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'};
const dec=s=>s.replace(/&([a-z]+|#\d+);/gi,(m,e)=>({amp:'&',quot:'"',ccedil:'ç',atilde:'ã',otilde:'õ',aacute:'á',eacute:'é',iacute:'í',oacute:'ó',uacute:'ú',ecirc:'ê',ocirc:'ô',acirc:'â',agrave:'à',ndash:'–',nbsp:' '}[e.toLowerCase()]??(e[0]=='#'?String.fromCharCode(+e.slice(1)):m)));
const cnt={},meta=[];
for(const line of fs.readFileSync(list,'utf8').trim().split(/\r?\n/)){const [k,u]=line.split(' ');
 try{const h=await (await fetch(u,{headers:UA})).text();
  let img=(h.match(/property="og:image" content="([^"]+)"/)||h.match(/content="([^"]+)"[^>]*property="og:image"/)||[])[1]; if(!img){console.log(k,'no og');continue}
  img=img.replace('/cf/1200/630/','/cf/1200/900/');
  const credits=[...new Set([...h.matchAll(/(Foto: [^<"]{3,90})/g)].map(m=>dec(m[1]).trim()))].slice(0,3);
  const cap=[...h.matchAll(/"caption">([^<]{3,160})</g)].map(m=>dec(m[1]).trim()).slice(0,2);
  const r=await fetch(img,{headers:UA}); if(!r.ok){console.log(k,'img',r.status);continue}
  cnt[k]=(cnt[k]||0); const f=`${k}_${String(cnt[k]++).padStart(2,'0')}.jpg`; fs.writeFileSync(path.join(out,f),Buffer.from(await r.arrayBuffer()));
  meta.push({f,k,u,img,credits,cap}); console.log(f, credits[0]||'', '|', cap[0]||'');
 }catch(e){console.log(k,'err',e.message)}}
fs.writeFileSync(path.join(out,'..','og.json'),JSON.stringify(meta,null,1));
