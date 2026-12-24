// Arquibancada do Radar: estádio e torcedores renderizados no Blender, montados ao vivo em WebGL2.
// Cada torcedor é um recorte com a luz do estádio + um mapa que diz qual ponto da camisa aparece em cada pixel;
// por isso qualquer camisa e qualquer nome entram no tecido com dobra e sombra de verdade.
(()=>{
const IDS=['cap','cam','bah','rbb','cor','cfc','cru','fla','flu','for','gre','juv','mir','nov','pal','san','sao','vas','vno','vit'];
// cor do nome nas costas e do contorno
const TINTA={cap:['#fff','#101014'],cam:['#fff','#101014'],bah:['#17386f','#fff'],rbb:['#c4122a','#fff'],cor:['#111','#fff'],cfc:['#0b5b38','#fff'],cru:['#fff','#123a9e'],fla:['#fff','#16080a'],flu:['#fff','#3a1020'],for:['#fff','#122a78'],gre:['#fff','#0c0d10'],juv:['#0b3d20','#fff'],mir:['#0d5a34','#ffe14a'],nov:['#fff','#101014'],pal:['#fff','#0a4a29'],san:['#111','#fff'],sao:['#111','#fff'],vas:['#fff','#0c0d10'],vno:['#fff','#8e0f1f'],vit:['#fff','#16080a']};
const TONS=[[1,1,1],[.86,.76,.69],[.62,.49,.42],[.44,.32,.27],[.95,.88,.82]];
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec2 q; layout(location=1) in vec4 aPos; layout(location=2) in vec4 aRec; layout(location=3) in vec4 aInf; layout(location=4) in vec4 aNome; layout(location=5) in vec4 aCor; layout(location=6) in vec4 aMov;
uniform vec4 uCam; uniform vec2 uTela; uniform float uT; uniform vec2 uOla;
out vec2 vA; flat out vec4 vRec,vInf,vNome,vCor; out vec2 vM;
void main(){ // aPos: pé x,y, âncora x,y; aInf: fila,time,espelho,entrada; aMov: fase,força,tipo,metro
  vec2 l=q*aRec.zw; vec2 d=l-aPos.zw; if(aInf.z>.5)d.x=-d.x;
  float h=clamp(-d.y/aRec.w,0.,1.), m=aMov.w, f=uT*aMov.z+aMov.x;
  float pulo=abs(sin(f))*aMov.y; float o=exp(-pow((aPos.x-uOla.x)/170.,2.))*uOla.y; 
  d.y-=(pulo*.085+o*.20)*m; d.x+=sin(f*.5+aMov.x)*aMov.y*.045*m*h; d.y*=1.+o*.05;
  float e=aInf.w; d.y-=(1.-e)*(1.-e)*m*2.2; 
  vec2 p=aPos.xy+d; vM=p; vA=aRec.xy+l; vRec=aRec; vInf=aInf; vNome=aNome; vCor=aCor;
  vec2 s=(p-uCam.xy)*uCam.z/uTela*2.-1.; gl_Position=vec4(s.x,-s.y,0,1);
}`;
const FS=`#version 300 es
precision highp float; precision highp int;
in vec2 vA; flat in vec4 vRec,vInf,vNome,vCor; in vec2 vM; out vec4 cor;
uniform sampler2D uLuz,uMapa,uCod,uCam_,uNom; uniform vec2 uAt; 
vec4 mapa(ivec2 p){ivec2 a=ivec2(vRec.xy),b=a+ivec2(vRec.zw)-1; return texelFetch(uMapa,clamp(p,a,b),0);}
vec3 pano(vec2 uv,bool faixa){
  if(vInf.z>.5)uv.x=1.-uv.x;
  if(faixa){ if(vInf.z>.5)uv.x=uv.x; vec2 c=vec2((mod(vInf.y,5.)+clamp(uv.x,.01,.99))/5.,(floor(vInf.y/5.)+clamp(1.-uv.y,.03,.97))/4.); return texture(uNom,vec2(c.x,c.y*(256./3072.))).rgb; }
  vec2 t=vec2((mod(vInf.y,4.)+clamp(uv.x,.004,.996))/4.,(floor(vInf.y/4.)+clamp(1.-uv.y,.004,.996))/5.);
  vec3 c=texture(uCam_,t).rgb;
  vec2 n=vec2(.5-(uv.x-.5)*1.2/.40,(-(uv.y*.85-.78)-vNome.z)/(.40*vNome.w)); // o nome é lido de trás, então o eixo inverte
  if(n.x>0.&&n.x<1.&&n.y>0.&&n.y<1.&&vNome.x>=0.){vec4 k=texture(uNom,(vNome.xy+n*vec2(128.,128.))/vec2(2048.,3072.)); c=c*(1.-k.a)+k.rgb;}
  return c;
}
void main(){
  vec4 L=texture(uLuz,vA/uAt); if(L.a<.01)discard;
  // o que está na frente deste torcedor (cadeira dele e filas mais perto)
  vec2 g=vM-.5; ivec2 gi=ivec2(floor(g)); vec2 gf=fract(g); float lim=(2.*vInf.x+2.5)*10./255.;
  vec4 oc=vec4(texelFetch(uCod,gi,0).r,texelFetch(uCod,gi+ivec2(1,0),0).r,texelFetch(uCod,gi+ivec2(0,1),0).r,texelFetch(uCod,gi+ivec2(1),0).r); oc=step(oc,vec4(lim));
  float vis=mix(mix(oc.x,oc.y,gf.x),mix(oc.z,oc.w,gf.x),gf.y); float a=L.a*vis; if(a<.01)discard;
  vec3 c=L.rgb; float px=length(dFdx(vA)); vec3 tec=vec3(0); float wt=0.,wp=0.,ws=0.;
  if(px>1.25){ vec2 dx=dFdx(vA)*.25,dy=dFdy(vA)*.25;
    for(int i=0;i<4;i++){vec2 o=(i<2?dx:-dx)+((i&1)==0?dy:-dy); vec4 m=mapa(ivec2(floor(vA+o))); ws+=1.; if(m.b>.4){tec+=pano(m.rg,m.b>.9);wt+=1.;}else if(m.b>.15)wp+=1.;}
    if(wt>0.)tec/=wt;
  }else{ // de perto: média suave do mapa em volta, para a letra sair lisa
    ivec2 b=ivec2(floor(vA)); vec2 f=fract(vA)-.5; vec2 uv=vec2(0); float wf=0.,pu=0.;
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 e=vec2(x,y)-f; float d=dot(e,e); vec4 m=mapa(b+ivec2(x,y)); float w=exp(-d*1.6),l=exp(-d*.42); ws+=w; if(m.b>.4){uv+=m.rg*l;pu+=l;wt+=w;if(m.b>.9)wf+=l;}else if(m.b>.15)wp+=w;}
    if(pu>0.)tec=pano(uv/pu,wf>pu*.5);
  }
  float kp=wp/ws,kt=wt/ws; vec3 pele=c*vCor.rgb; float lum=dot(L.rgb,vec3(.33)); vec3 pan=tec*mix(L.rgb,vec3(lum),.55)*1.16+vec3(.012);
  vec3 esc=c*mix(vec3(1.),clamp(c*1.9,0.,1.),.75); c=esc*(1.-kp-kt)+pele*kp+pan*kt; c*=vCor.a;
  a*=clamp(vInf.w*2.,0.,1.); cor=vec4(c*a,a);
}`;
const VF=`#version 300 es
precision highp float; layout(location=0) in vec2 q; uniform vec4 uCam; uniform vec2 uTela; uniform vec2 uImg; out vec2 vM;
void main(){vM=q*uImg; vec2 s=(vM-uCam.xy)*uCam.z/uTela*2.-1.; gl_Position=vec4(s.x,-s.y,0,1);}`;
const FF=`#version 300 es
precision highp float; in vec2 vM; out vec4 cor; uniform sampler2D uFundo,uCod; uniform vec2 uImg; uniform float uT; uniform vec4 uSel,uHov; uniform vec2 uUp;
float cad(vec4 s){ if(s.x<0.)return 0.; vec4 z=vec4(0); float k=floor(texelFetch(uCod,ivec2(vM),0).r*25.5+.5)-2.; if(abs(k-(2.*s.x+1.))>.5)return 0.; float x=vM.x-(s.y+(s.z-vM.y)*uUp.x); return step(abs(x),s.w*.5); }
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){ vec3 c=texture(uFundo,vM/uImg).rgb;
  float b=cad(uSel); c=mix(c,vec3(1.,.97,.92)*(.35+dot(c,vec3(.9))),b*(.80+.15*sin(uT*4.))); c+=cad(uHov)*(1.-b)*vec3(.20,.17,.16);
  if(vM.y<700.&&vM.y>330.){ // celulares e flashes na torcida do outro lado
    vec2 g=floor(vM/26.); float r=h(g),t=uT*.55+r*90.; float n=h(g+floor(t)); if(n>.985){vec2 o=(vec2(h(g+3.1+floor(t)),h(g+7.7+floor(t)))*.6+.2)*26.; float d=length(vM-g*26.-o); float v=pow(max(0.,1.-abs(fract(t)*2.-1.)),6.); float base=dot(texture(uFundo,(g*26.+o)/uImg).rgb,vec3(1.)); if(base>.25)c+=v*(exp(-d*d*.06)*1.2+exp(-d*.35)*.35)*vec3(.9,.95,1.);}
  }
  cor=vec4(c,1);}`;
const carrega=s=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=s});
async function montar(cv,o){
  const gl=cv.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'}); if(!gl)throw Error('sem WebGL2');
  const B=o.base||'estadio/',D=await fetch(B+'dados.json').then(r=>r.json()),[iF,iC,iL,iM,iK]=await Promise.all(['fundo','codigo','gente-luz','gente-mapa','camisas'].map(n=>carrega(B+n+'.webp')));
  const FI=D.filas,CO=D.cols,TOTAL=FI*CO,W=D.w,H=D.h;
  const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));gl.attachShader(p,x)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}};
  const PF=prog(VF,FF),PG=prog(VS,FS);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  const tex=(u,img,mip,fmt=gl.RGBA)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,fmt===gl.RED?gl.R8:gl.RGBA8,fmt,gl.UNSIGNED_BYTE,img);for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);
    if(mip===0){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)}else{gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);if(mip>0)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,mip)}return t};
  tex(0,iF,9);tex(1,iC,0,gl.RED);tex(2,iL,2);tex(3,iM,0);tex(4,iK,3);
  // nomes: 256 px de cachecóis em cima, depois uma célula de 128 px por cadeira
  const nc=document.createElement('canvas');nc.width=2048;nc.height=3072;const nx=nc.getContext('2d',{willReadFrequently:false}),FT='"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);const tn=tex(5,nc,2);
  IDS.forEach((id,i)=>{const w=2048/5,h=64,x=i%5*w,y=(i/5|0)*h,c=o.cores[id];nx.fillStyle=c[0];nx.fillRect(x,y,w,h);nx.fillStyle=c[1];nx.fillRect(x,y,w,10);nx.fillRect(x,y+h-10,w,10);for(const k of[0,1,2]){nx.fillRect(x+8+k*18,y,9,h);nx.fillRect(x+w-17-k*18,y,9,h)}nx.fillStyle=c[2];nx.font=`900 46px ${FT}`;nx.textAlign='center';nx.textBaseline='middle';nx.fillText(o.nomes[id].toUpperCase(),x+w/2,y+h/2+3,w-130)});
  const cel=i=>[i%16*128,256+(i>>4)*128];let sujo=true;
  function escreve(i,g){const[x,y]=cel(i),[c,b]=TINTA[g.clube];nx.clearRect(x,y,128,128);nx.save();nx.beginPath();nx.rect(x+1,y+1,126,126);nx.clip();nx.textAlign='center';nx.lineJoin='round';nx.fillStyle=c;nx.strokeStyle=b;
    const mu=g.corpo==='s',yn=mu?108:20,yk=mu?48:82;let f=34;const n=g.nome.toUpperCase();do{nx.font=`800 ${f}px ${FT}`;f--}while(nx.measureText(n).width>104&&f>13);nx.textBaseline='middle';nx.lineWidth=4;nx.strokeText(n,x+64,y+yn);nx.fillText(n,x+64,y+yn);nx.font=`900 88px ${FT}`;nx.lineWidth=5;nx.strokeText(g.num,x+64,y+yk,86);nx.fillText(g.num,x+64,y+yk,86);nx.restore();sujo=true}
  // catálogo de recortes por fila e corpo
  const cat={};D.s.forEach(s=>{const k=s[0]+s[1];(cat[k]=cat[k]||{});(cat[k][s[2]]=cat[k][s[2]]||[])[s[3]]=s});
  const pe=i=>D.pe[i/CO|0][i%CO],passo=r=>D.pe[r][1][0]-D.pe[r][0][0],metro=r=>passo(r)/.56;
  const sobe=(i,h)=>{const r=i/CO|0,a=D.pe[r][i%CO],t=D.cab[r][i%CO],k=h/1.7;return[a[0]+(t[0]-a[0])*k,a[1]+(t[1]-a[1])*k]}; // ponto a h metros do piso, na perspectiva da foto
  const rnd=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)};
  let gente=new Map(),lista=[],n=0;const F=24,buf=new Float32Array(TOTAL*F),entrou=new Map();
  function figura(i,g){const r=i/CO|0,c=i%CO,corpo=g.corpo||(rnd(i,1)<.42?'m':rnd(i,1)<.74?'n':'s'),ops=cat[r+corpo],ks=Object.keys(ops),k=g.eu?(['vibra','palma','solta','faixa'].find(x=>ks.includes(x))||ks[0]):ks[Math.floor(rnd(i,2)*ks.length)],me=CO/2,esp=c<me,cd=esp?CO-1-c:c;let z=Math.max(0,Math.min(3,Math.round((cd-16)/4)));if(z===3&&cd<28){const q=ops[k][3];if(D.pe[r][28][0]-q[8]+q[6]>W-3)z=2}
    return{s:ops[k][z],esp,corpo,k}}
  function refaz(){lista=[...gente.keys()].sort((a,b)=>(a/CO|0)-(b/CO|0)||Math.abs(b%CO-CO/2)-Math.abs(a%CO-CO/2));n=0;const ag=performance.now();
    for(const i of lista){const g=gente.get(i),{s,esp,corpo,k}=figura(i,g),r=i/CO|0,p=pe(i),t=TONS[g.tom]||TONS[0],[nxx,ny]=cel(i),mu=corpo==='s';
      const for_={vibra:1,soco:.8,palma:.6,faixa:.35,solta:.10,maos:.05,cruza:.05}[k],e=entrou.has(i)?Math.min(1,(ag-entrou.get(i))/700):1;
      buf.set([p[0],p[1],s[8],s[9], s[4],s[5],s[6],s[7], r,IDS.indexOf(g.clube),esp?1:0,e, nxx,ny,mu?.265:.115,mu?.85:1, ...t,.93+rnd(i,4)*.1, IDS.indexOf(g.clube)*1.7+rnd(i,5)*1.4,for_,3.6+rnd(i,6)*1.1,metro(r)],n*F);n++}
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.DYNAMIC_DRAW)}
  const vq=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vq);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);const vb=gl.createBuffer();
  const vaF=gl.createVertexArray();gl.bindVertexArray(vaF);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const vaG=gl.createVertexArray();gl.bindVertexArray(vaG);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(let k=0;k<6;k++){gl.enableVertexAttribArray(k+1);gl.vertexAttribPointer(k+1,4,gl.FLOAT,false,F*4,k*16);gl.vertexAttribDivisor(k+1,1)}
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  /* câmera: centro (pixels da foto) e zoom (px de tela por px da foto) */
  let w=1,h=1,dpr=1,cx=W/2,cy=H*.45,z=.5,ax=cx,ay=cy,az=z,sel=-1,hov=-1,t0=performance.now(),ola=-1e9,foco=-1,confete=[],vivo=true,rapido=.09;
  const zmin=()=>Math.max(w/W,h/H),zmax=()=>Math.max(zmin()*1.6,w<700?1.15:1.8);
  const prende=()=>{az=Math.min(zmax(),Math.max(zmin(),az));const mx=w/2/az,my=h/2/az;ax=Math.min(W-mx,Math.max(mx,ax));ay=Math.min(H-my,Math.max(my,ay))};
  const cheio=()=>{const lar=w<700;az=Math.max(zmin(),lar?h/1560:0);ax=W/2+(lar?w*.34/az:0);ay=lar?H-h/2/az-70:H-h/2/az-104};
  function mede(){const r=cv.getBoundingClientRect(),z0=az/zmin();w=r.width;h=r.height;dpr=Math.min(devicePixelRatio||1,2);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);return z0}
  mede();cheio();prende();cx=ax;cy=ay;z=az;if(!o.reduzir){z=az*1.35;cy=H*.24}
  new ResizeObserver(()=>{mede();if(foco>=0)return api.verPerto(foco);if(foco===-1)cheio();prende();cx=ax;cy=ay;z=az}).observe(cv);
  const api={FI,CO,TOTAL,distancia:1};
  api.lugar=i=>({fila:String.fromCharCode(65+(i/CO|0)),cadeira:i%CO+1});
  api.encher=m=>{gente=new Map(m);entrou.clear();gente.forEach((g,i)=>escreve(i,g));refaz()};
  api.marcar=i=>{sel=i};
  api.trocar=(i,g)=>{gente.set(i,g);escreve(i,g);refaz()};
  api.sair=i=>{gente.delete(i);entrou.delete(i);refaz()};
  api.provar=(de,i,g)=>{if(de>=0)gente.delete(de);gente.set(i,g);escreve(i,g);if(!o.reduzir)entrou.set(i,performance.now());refaz()}; // o torcedor de quem está escolhendo muda de cadeira
  api.vazia=(x,y)=>{const mx=(x-w/2)/z+cx,my=(y-h/2)/z+cy;let m=-1,b=1;for(let i=0;i<TOTAL;i++){if(gente.has(i))continue;const r=i/CO|0,a=D.topo[r][i%CO],d=Math.hypot(mx-a[0],my-a[1]-metro(r)*.14)/Math.max(metro(r)*.9,26/z);if(d<b){b=d;m=i}}return m}; // cadeira livre mais perto do toque
  api.verTudo=()=>{foco=-1;cheio();prende();rapido=.075};
  api.verPerto=(i,k)=>{foco=i;const p=sobe(i,1.35);ax=p[0];ay=p[1];az=Math.min(zmax(),Math.min(k||(w<700?96:130),h*.17)/passo(i/CO|0));prende();rapido=.055};
  api.zoom=k=>{foco=-2;az*=k;prende();rapido=.14};
  api.naTela=(i,alt)=>{const p=sobe(i,alt);return{x:(p[0]-cx)*z+w/2,y:(p[1]-cy)*z+h/2}};
  api.entrar=(i,g)=>{gente.set(i,g);escreve(i,g);sel=-1;api.verPerto(i);api.chegando=true;setTimeout(()=>{entrou.set(i,performance.now());ola=performance.now()+500;const c=o.cores[g.clube],m=metro(i/CO|0),p=sobe(i,1.8);if(!o.reduzir)for(let k=0;k<170;k++)confete.push({x:p[0]+(Math.random()-.5)*m*5,y:p[1]-m*(1.5+Math.random()*4),vx:(Math.random()-.5)*m*.9,vy:m*(.3+Math.random()*.9),r:Math.random()*6,vr:(Math.random()-.5)*9,s:m*(.035+Math.random()*.04),c:[c[0],c[1],'#fff'][k%3],t:0});api.chegando=false},o.reduzir?0:900);entrou.set(i,1e15);refaz()};
  api.pega=(x,y)=>{const mx=(x-w/2)/z+cx,my=(y-h/2)/z+cy;for(let r=FI-1;r>=0;r--){const sp=passo(r);let m=-1,b=1e9;for(let c=0;c<CO;c++){const i=r*CO+c,g=gente.has(i),a=g?sobe(i,1.35):D.topo[r][c].map((v,k)=>k?v+metro(r)*.14:v),d=Math.abs(mx-a[0])/(sp*.5),e=Math.abs(my-a[1])/(metro(r)*(g?.36:.24));if(d<=1&&e<=1&&d<b){b=d;m=i}}if(m>=0)return m}return -1};
  /* toque, arraste e roda */
  const pt=new Map();let anda=0,pin=0;const loc=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{pt.set(e.pointerId,loc(e));anda=pt.size>1?99:0;pin=0;try{cv.setPointerCapture(e.pointerId)}catch{}});
  cv.addEventListener('pointermove',e=>{const l=loc(e),a=pt.get(e.pointerId);if(!a){if(e.pointerType==='mouse'){hov=api.pega(...l);o.aoMover&&o.aoMover(hov)}return}
    if(pt.size===2){pt.set(e.pointerId,l);const[p,q]=[...pt.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pin){foco=-2;az*=d/pin;prende();rapido=.35}pin=d;return}
    const dx=l[0]-a[0],dy=l[1]-a[1];anda+=Math.hypot(dx,dy);pt.set(e.pointerId,l);if(anda>5){foco=-2;ax-=dx/z;ay-=dy/z;prende();rapido=.4}});
  const solta=e=>{const a=pt.get(e.pointerId);pt.delete(e.pointerId);pin=0;if(a&&e.type==='pointerup'&&anda<=8)o.aoTocar&&(i=>o.aoTocar(i<0?api.vazia(...loc(e)):i))(api.pega(...loc(e)))};
  cv.addEventListener('pointerup',solta);cv.addEventListener('pointercancel',solta);cv.addEventListener('pointerleave',()=>{hov=-1;o.aoMover&&o.aoMover(-1)});
  cv.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();foco=-2;const l=loc(e),mx=(l[0]-w/2)/az+ax,my=(l[1]-h/2)/az+ay;az*=Math.exp(-e.deltaY*.004);prende();ax=mx-(l[0]-w/2)/az;ay=my-(l[1]-h/2)/az;prende();rapido=.25},{passive:false});
    new IntersectionObserver(e=>{vivo=e[0].isIntersecting}).observe(cv);
  const cf=o.confete&&o.confete.getContext('2d');let ant=0;
  const cadeira=i=>{if(i<0)return[-1,0,0,0];const r=i/CO|0,p=D.topo[r][i%CO];return[r,p[0],p[1],passo(r)*.99]};
  function quadro(ag){requestAnimationFrame(quadro);if(!vivo||document.hidden){ant=ag;return}const dt=Math.min(.05,(ag-ant)/1000);ant=ag;const T=o.reduzir?.6:(ag-t0)/1000;
    const k=1-Math.pow(1-rapido,dt*60);z*=Math.pow(az/z,k);cx+=(ax-cx)*k;cy+=(ay-cy)*k;{const mz=zmin();if(z<mz)z=mz;const mx=w/2/z,my=h/2/z;cx=Math.min(W-mx,Math.max(mx,cx));cy=Math.min(H-my,Math.max(my,cy))}
    api.distancia=z/zmin();
    if(sujo){sujo=false;gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,tn);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,nc);gl.generateMipmap(gl.TEXTURE_2D)}
    let mexe=false;entrou.forEach((v,i)=>{const e=(performance.now()-v)/700;if(e>=1)entrou.delete(i);mexe=true});if(mexe)refaz();
    if(!o.reduzir&&ag-ola>11000)ola=ag;const cam=[cx-w/2/z,cy-h/2/z,z*dpr,0];
    gl.viewport(0,0,cv.width,cv.height);
    gl.useProgram(PF.p);let u=PF.u;gl.uniform4fv(u.uCam,cam);gl.uniform2f(u.uTela,cv.width,cv.height);gl.uniform2f(u.uImg,W,H);gl.uniform1f(u.uT,T);gl.uniform1i(u.uFundo,0);gl.uniform1i(u.uCod,1);gl.uniform4fv(u.uSel,cadeira(sel));gl.uniform4fv(u.uHov,cadeira(gente.has(hov)?-1:hov));gl.uniform2f(u.uUp,0,0);gl.bindVertexArray(vaF);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(n){gl.useProgram(PG.p);u=PG.u;gl.uniform4fv(u.uCam,cam);gl.uniform2f(u.uTela,cv.width,cv.height);gl.uniform1f(u.uT,T);gl.uniform2f(u.uOla,((ag-ola)/1000)*760-400,o.reduzir?0:1);gl.uniform2f(u.uAt,D.aw,D.ah);['uLuz','uMapa','uCam_','uNom'].forEach((q,i)=>gl.uniform1i(u[q],i+2));gl.uniform1i(u.uCod,1);gl.bindVertexArray(vaG);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n)}
    if(cf){const c=o.confete;if(confete.length||c.dataset.v){if(c.width!==cv.width||c.height!==cv.height){c.width=cv.width;c.height=cv.height}cf.setTransform(1,0,0,1,0,0);cf.clearRect(0,0,c.width,c.height);confete=confete.filter(p=>p.t<4.2);c.dataset.v=confete.length?'1':'';for(const p of confete){p.t+=dt;p.vy+=(60-p.vy)*dt*.4;p.x+=(p.vx+Math.sin(p.t*3+p.r)*20)*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;const e=z*dpr;cf.globalAlpha=Math.min(1,(4.2-p.t)*1.5);cf.setTransform(Math.cos(p.r)*e,Math.sin(p.r)*e,-Math.sin(p.r)*e*Math.cos(p.r*1.7),Math.cos(p.r)*e*Math.cos(p.r*1.7),(p.x-cx)*e+cv.width/2,(p.y-cy)*e+cv.height/2);cf.fillStyle=p.c;cf.fillRect(-p.s,-p.s*.6,p.s*2,p.s*1.2)}}}
    o.aCadaQuadro&&o.aCadaQuadro(api)}
  requestAnimationFrame(quadro);return api}
/* torcedor de perto, para a carteirinha: devolve um canvas 1080x1350 */
const guarda={};const pega=s=>guarda[s]||(guarda[s]=carrega(s));
const dados=(im,w,h)=>{const c=document.createElement('canvas');c.width=w||im.naturalWidth;c.height=h||im.naturalHeight;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,c.width,c.height);return x.getImageData(0,0,c.width,c.height)};
async function perto({clube,nome,num,corpo='m',tom=0,base='estadio/'}){
  const[fu,lu,ma,mk,ca]=await Promise.all([`perto-fundo`,`perto-${corpo}`,`perto-${corpo}-mapa`,`perto-${corpo}-masc`,`camisas/${clube}`].map(n=>pega(base+n+'.webp')));
  const W=1080,H=1350,out=document.createElement('canvas');out.width=W;out.height=H;const x=out.getContext('2d');x.drawImage(fu,0,0,W,H);
  const kc=document.createElement('canvas');kc.width=1200;kc.height=850;const k=kc.getContext('2d',{willReadFrequently:true});k.drawImage(ca,0,0,1200,850);
  const mu=corpo==='s',[c,b]=TINTA[clube],FT='"Sofia Sans Extra Condensed","Arial Narrow",sans-serif',y0=mu?225:75; // as costas são lidas espelhadas
  k.save();k.translate(1200,0);k.scale(-1,1);k.textAlign='center';k.textBaseline='middle';k.lineJoin='round';k.fillStyle=c;k.strokeStyle=b;const N=nome.toUpperCase();let f=mu?92:104;do{k.font=`800 ${f}px ${FT}`;f-=2}while(k.measureText(N).width>(mu?250:330)&&f>34);k.lineWidth=11;k.strokeText(N,600,y0+(mu?292:92));k.fillText(N,600,y0+(mu?292:92));k.font=`900 ${mu?210:270}px ${FT}`;k.lineWidth=15;k.strokeText(num,600,y0+(mu?150:272),mu?230:265);k.fillText(num,600,y0+(mu?150:272),mu?230:265);k.restore();
  const K=k.getImageData(0,0,1200,850).data,L=dados(lu),M=dados(ma).data,S=dados(mk).data,d=L.data,T=TONS[tom];
  const uv=(px,py,o)=>{const fx=Math.min(358.999,Math.max(0,(px+.5)/3-.5)),fy=Math.min(448.999,Math.max(0,(py+.5)/3-.5)),ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,g=(a,e)=>{const q=((e+o)*360+a)*4;return M[q]*256+M[q+1]};return((g(ix,iy)*(1-tx)+g(ix+1,iy)*tx)*(1-ty)+(g(ix,iy+1)*(1-tx)+g(ix+1,iy+1)*tx)*ty)/65535};
  for(let y=0;y<H;y++)for(let xx=0;xx<W;xx++){const q=(y*W+xx)*4;if(!d[q+3])continue;const sh=S[q]/255,pe=S[q+1]/255;
    if(pe>0)for(let j=0;j<3;j++)d[q+j]*=1-pe+pe*T[j];
    if(sh>.01){const u=uv(xx,y,0)*1199,v=(1-uv(xx,y,450))*849,a=Math.min(1198,Math.max(0,u|0)),e=Math.min(848,Math.max(0,v|0)),tx=u-a,ty=v-e,p=(e*1200+a)*4,lm=(d[q]+d[q+1]+d[q+2])/3;for(let j=0;j<3;j++){const t=(K[p+j]*(1-tx)+K[p+4+j]*tx)*(1-ty)+(K[p+4800+j]*(1-tx)+K[p+4804+j]*tx)*ty;d[q+j]=d[q+j]*(1-sh)+Math.min(255,t/255*(d[q+j]*.45+lm*.55)*1.16+3)*sh}}}
  const lc=document.createElement('canvas');lc.width=W;lc.height=H;lc.getContext('2d').putImageData(L,0,0);x.drawImage(lc,0,0);return out}
window.ESTADIO={montar,perto,IDS,TONS};
})();
