import fs from 'fs';
const ib=JSON.parse(fs.readFileSync('ib.json'));
const field=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};
const out={};
for(const [title,t] of Object.entries(ib)){if(!t)continue;
  const cc=field(t,'current_?club');
  let last=null;for(let n=1;n<=40;n++){const v=field(t,'clubs'+n);if(!v)continue;const yr=field(t,'years'+n);last={v,yr}}
  const open=last&&/[–-]\s*$/.test(last.yr.replace(/<!--.*?-->/g,'').replace(/\{\{[^}]*\}\}/g,'').trim());
  out[title]={cc,last:last?last.v:'',lastyr:last?last.yr:'',open};
}
fs.writeFileSync('cur2.json',JSON.stringify(out));
for(const k of ['Arthur (footballer, born 1996)','Vinícius Júnior','Neymar','Zico','Hulk (footballer)','Carlos Tévez','Gabriel Barbosa','Memphis Depay','Lucas Moura','Thiago Silva','Philippe Coutinho'])console.log(k,'=>',JSON.stringify(out[k]));
const v=Object.values(out);console.log('cc',v.filter(x=>x.cc).length,'open',v.filter(x=>x.open).length,'both',v.filter(x=>x.cc&&x.open).length,'total',v.length);
