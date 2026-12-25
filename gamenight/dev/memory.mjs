// Isolated development server and API fixtures. No production requests.
export function useMemory() {
  process.env.HOST_PIN='1234';
  process.env.KV_REST_API_URL='https://example.invalid';
  process.env.KV_REST_API_TOKEN='development';
  const store=new Map();
  const fields=k=>Object.entries(store.get(k)||{}).flat();
  function run([op,k,...a]){
    const row=store.get(k)??{};
    switch(op){
      case 'PING':return 'PONG';
      case 'HGETALL':return fields(k);
      case 'EVAL':{
        const [,events,root]=a, id=store.get(events)?.now||'main';
        return [id,fields(events),fields(id==='main'?root:root+':e:'+id)];
      }
      case 'HMGET':return a.map(f=>row[f]??null);
      case 'HGET':return row[a[0]]??null;
      case 'HDEL':for(const f of a)delete row[f];return 1;
      case 'HSETNX':if(a[0] in row)return 0;
      case 'HSET':for(let i=0;i<a.length;i+=2)row[a[i]]=a[i+1];store.set(k,row);return 1;
      case 'GET':return store.get(k)??null;
      case 'SET':if(a.includes('NX')&&store.has(k))return null;store.set(k,a[0]);return 'OK';
      case 'INCR':store.set(k,(store.get(k)||0)+1);return store.get(k);
      case 'EXPIRE':return 1;
      case 'DEL':for(const f of [k,...a])store.delete(f);return 1;
      default:throw Error(op);
    }
  }
  globalThis.fetch=async(url,opts)=>Response.json({result:run(JSON.parse(opts.body))});
}
