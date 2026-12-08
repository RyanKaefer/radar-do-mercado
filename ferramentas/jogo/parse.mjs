import fs from 'fs';
const ib=JSON.parse(fs.readFileSync('ib.json'));
const field=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};
const out={};const targets=new Set();
for(const [title,t] of Object.entries(ib)){if(!t)continue;
  const clubs=[];for(let n=1;n<=40;n++){const v=field(t,'clubs'+n);if(!v)continue;const yr=field(t,'years'+n);const m=v.match(/\[\[([^\]|#]+)/);if(m){const tg=m[1].trim();targets.add(tg);clubs.push([tg,yr,/→|loan/i.test(v)])}}
  out[title]={clubs,pos:field(t,'position'),bp:field(t,'birth_place'),ht:field(t,'height')};
}
fs.writeFileSync('ibp.json',JSON.stringify(out));fs.writeFileSync('targets.json',JSON.stringify([...targets]));
console.log(Object.keys(out).length,'targets',targets.size);
for(const k of ['Neymar','Zico','Pelé','Kaká','Robinho','Keiji Tamada'])console.log(k,JSON.stringify(out[k]).slice(0,500));
