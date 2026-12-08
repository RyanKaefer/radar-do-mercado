// Conferência: compara o estado natal do Wikidata com o do infobox e mostra casos sem estado.
import fs from 'fs';
const ib=JSON.parse(fs.readFileSync('elenco-ib.json'));const u2=JSON.parse(fs.readFileSync('elenco-uf2.json'));
const SQ=JSON.parse(fs.readFileSync('players.json'));
const f=(t,k)=>{const m=t.match(new RegExp('\\|\\s*'+k+'\\s*=([^\\n]*)','i'));return m?m[1].trim():''};
const show=n=>{const s=SQ.find(x=>x.name===n);const t=ib[s.link]||'';console.log(n,'|wd:',u2[s.q],'|bp:',f(t,'birth_place'),'|h:',f(t,'height'),'|pos:',f(t,'position'));for(let i=1;i<=25;i++){const c=f(t,'clubs'+i);if(c)console.log('   ',f(t,'years'+i),c)}};
for(const n of process.argv.slice(2))show(n);
const UFS={'Acre':'AC','Alagoas':'AL','Amapá':'AP','Amazonas':'AM','Bahia':'BA','Ceará':'CE','Distrito Federal':'DF','Federal District':'DF','Espírito Santo':'ES','Goiás':'GO','Maranhão':'MA','Mato Grosso':'MT','Mato Grosso do Sul':'MS','Minas Gerais':'MG','Pará':'PA','Paraíba':'PB','Paraná':'PR','Pernambuco':'PE','Piauí':'PI','Rio de Janeiro':'RJ','Rio Grande do Norte':'RN','Rio Grande do Sul':'RS','Rondônia':'RO','Roraima':'RR','Santa Catarina':'SC','São Paulo':'SP','Sergipe':'SE','Tocantins':'TO'};
let n=0,c=0;
for(const s of SQ){if(!u2[s.q]||!ib[s.link])continue;const bp=f(ib[s.link],'birth_place').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1');let u='';for(const g of bp.split(',').map(x=>x.trim())){if(UFS[g])u=UFS[g]}if(!u)continue;n++;if(u!==UFS[u2[s.q]]){c++;console.log('CONFLITO',s.name,'| wd',u2[s.q],'| ib',bp)}}
console.log('comparados',n,'conflitos',c);
for(const s of SQ){if(ib[s.link]&&/^(Brazil|BRA)$/.test(s.nat)&&!u2[s.q]){const bp=f(ib[s.link],'birth_place');console.log('SEM WD',s.name,'|',bp)}}
