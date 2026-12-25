import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {useMemory} from './memory.mjs';
useMemory();
const {default:handler}=await import('../api/state.mjs');
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.bin':'application/octet-stream','.svg':'image/svg+xml','.woff2':'font/woff2'};
createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/api/state'){
    let data='';for await(const c of req)data+=c;req.body=data||{};
    res.status=n=>{res.statusCode=n;return res};
    res.json=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))};
    return handler(req,res);
  }
  const file=resolve('.'+(pathname==='/'?'/index.html':pathname));
  if(file.startsWith(process.cwd()+'/')&&types[extname(file)]&&!/^\/(api|dev|tests)\//.test(pathname)){
    try{const b=await readFile(file);res.setHeader('Content-Type',types[extname(file)]);return res.end(b)}catch{}
  }
  res.writeHead(404);res.end();
}).listen(+process.env.PORT||4173,'127.0.0.1',()=>console.log('Local game night on port '+(process.env.PORT||4173)+' (test PIN 1234, memory only)'));
