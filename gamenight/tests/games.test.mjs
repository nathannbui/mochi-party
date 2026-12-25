import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {originalLook} from '../avatars.mjs';
import {useMemory} from '../dev/memory.mjs';
import {GAMES,rankRows,cupBracket,beatIndex,drawTwoTeams,validateScore} from '../rules.mjs';
useMemory();
const {default:handler}=await import('../api/state.mjs');
async function api(body,pin=''){
  let code=200,data;
  await handler({method:body?'POST':'GET',body,url:'/api/state',headers:{'x-pin':pin}},{
    setHeader(){},status(n){code=n;return this},json(d){data=d}
  });
  return {code,data};
}
const host=b=>api(b,'1234');
const player=(i,b)=>api({player:{token:'private-test-token-'+i,i,...b}});
test('Every library game has motion and reduced-motion artwork',async()=>{
  for(const g of GAMES){
    if(g==='wheel')continue;
    const image=await readFile('art/'+g+'.webp');
    assert(image.includes('ANMF'),g);
    assert.equal((await readFile('art/'+g+'.jpg')).readUInt16BE(0),0xffd8);
  }
});
test('Translations are host-only and persist with the TV title after a reset',async()=>{
  const pairs=(await host({translations:true})).data.translations;
  assert.equal(pairs.length,5);
  assert.equal(pairs.filter(x=>x.vi==='đầu ngu').length,1);
  assert.equal((await api({translations:true})).code,401);
  assert.equal((await host({translations:pairs.slice(1)})).code,400);
  pairs[1]={vi:'Tuyết',en:'Snow'};
  assert.equal((await host({translations:pairs})).code,200);
  await host({id:'marquee',data:{title:'Bùi Family Christmas'}});
  await host({reset:'all'});
  const state=(await api()).data;
  assert.equal(state.docs.marquee.title,'Bùi Family Christmas');
  assert.equal(state.docs.translations,undefined);
  assert.deepEqual((await host({translations:true})).data.translations,pairs);
});
test('Host-judged games reject player submissions and snowman turns are individual',async()=>{
  for(let i=0;i<2;i++){
    const av={...originalLook(16+i),cut:1};
    const r=await player(i,{join:{name:'P'+i,av}});
    assert.deepEqual(r.data.av,av);
  }
  const submit=(i,g)=>player(i,{play:{g,r:'r1',v:{n:2}}});
  for(const g of ['vietnamese','onbeat','icefish','relay','plow','shiver','snowman']){
    await host({id:g,data:{who:[0,1],r:'r1',v:{}}});
    await host({id:'live',data:{g,step:'score',solo:g==='snowman'?'p0':null}});
    if(g==='snowman')assert.equal((await submit(1,g)).code,409);
    assert.equal((await submit(0,g)).code,['shiver','snowman'].includes(g)?200:400);
  }
});
test('Even and odd groups split into exactly two balanced teams',()=>{
  for(let n=2;n<=16;n++){
    const p=Array.from({length:n},(_,i)=>i), t=drawTwoTeams(p);
    assert.equal(t.length,2);assert(Math.abs(t[0].length-t[1].length)<=1);
    assert.deepEqual(t.flat().sort((a,b)=>a-b),p);
  }
  for(const g of ['icefish','relay','plow'])assert.deepEqual(rankRows(g,[2,1].map(place=>({v:{place}}))).map(r=>r.pts),[5,3]);
  assert.equal(cupBracket([0,1],[1]).champion,1);
});
test('Timed word cards share a clock and zero correct gets participation only',()=>{
  for(const speed of [500,750,1000]){
    for(let b=-3;b<=8;b++)assert.equal(beatIndex(5000,5000+b*speed,speed),b);
  }
  for(const g of ['vietnamese','onbeat'])assert.deepEqual(rankRows(g,[0,4,4].map(n=>({v:{n}}))).map(r=>[r.pl,r.pts]),[[1,5],[1,5],[null,1]]);
});
test('Marching Man compares inches to old centimeter scores',()=>{
  assert.deepEqual(validateScore('march',{inches:2.25}),{inches:2.25});
  assert.deepEqual(rankRows('march',[{cm:10},{inches:0},{inches:3.94}].map(v=>({v}))).map(r=>r.pl),[1,2,2]);
});
