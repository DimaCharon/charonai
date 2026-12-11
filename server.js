// CharonAI static server and fixed-host NVIDIA relay. No dependencies required.
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = __dirname;
const port = Number(process.env.PORT || 8000);
const host = process.env.HOST || '0.0.0.0';
const files = {'/':'index.html','/index.html':'index.html','/styles.css':'styles.css','/app.js':'app.js'};
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
function error(res, code, message) { if(!res.headersSent) res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); if(!res.writableEnded)res.end(JSON.stringify({error:{message}})); }
const server = http.createServer(async (req,res) => {
  const route = new URL(req.url, 'http://localhost').pathname;
  if(route === '/api/nvidia/chat/completions') {
    if(req.method !== 'POST') return error(res,405,'Метод не поддерживается.');
    if(req.headers['sec-fetch-site'] === 'cross-site') return error(res,403,'Запрос с другого сайта запрещён.');
    const auth=req.headers.authorization || '';
    if(!/^Bearer \S+$/.test(auth)) return error(res,401,'Укажите API-ключ NVIDIA.');
    if(!(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return error(res,415,'Требуется JSON.');
    let chunks=[], size=0;
    try {
      for await (const chunk of req) { size+=chunk.length; if(size>2*1024*1024) return error(res,413,'Слишком большой запрос.'); chunks.push(chunk); }
      const body=Buffer.concat(chunks).toString('utf8');
      JSON.parse(body);
      const abort=new AbortController();
      res.on('close',()=>{if(!res.writableEnded)abort.abort();});
      const timer=setTimeout(()=>abort.abort(),125000);
      try {
        const upstream=await fetch('https://integrate.api.nvidia.com/v1/chat/completions',{method:'POST',headers:{'Authorization':auth,'Content-Type':'application/json','Accept':'application/json'},body,signal:abort.signal});
        const result=await upstream.arrayBuffer();
        res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type') || 'application/json','Cache-Control':'no-store'});
        res.end(Buffer.from(result));
      } finally {clearTimeout(timer);}
    } catch(e) {if(!res.destroyed)error(res,e instanceof SyntaxError?400:502,e instanceof SyntaxError?'Некорректный JSON.':'Не удалось связаться с NVIDIA.');}
    return;
  }
  if(req.method !== 'GET' && req.method !== 'HEAD') return error(res,405,'Метод не поддерживается.');
  if(!files[route]) return error(res,404,'Не найдено.');
  const file=path.join(root,files[route]);
  fs.readFile(file,(err,data)=>{if(err)return error(res,404,'Не найдено.');res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(req.method === 'HEAD' ? undefined : data);});
});
server.listen(port,host,()=>console.log(`CharonAI listening on ${host}:${port}`));
