const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]);
const T={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,path.normalize(p));
if(!f.startsWith(root)){r.writeHead(403);return r.end()}fs.readFile(f,(e,d)=>{if(e){r.writeHead(404,{'Content-Type':T['.html']});return fs.readFile(path.join(root,'404.html'),(x,h)=>r.end(x?'':h))}r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});r.end(d)})}).listen(+process.argv[3]||8765,'127.0.0.1');
