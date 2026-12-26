import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {originalLook} from '../avatars.mjs';
import {useMemory} from '../dev/memory.mjs';
import {GAMES,rankRows,cupBracket,beatIndex,drawTwoTeams,validateScore,VIDEO_SECONDS,VIDEO_ROUNDS,videoRound,videoScore,DEMO_SECONDS,demoAt} from '../rules.mjs';
import {lock,unlock,tidyCode} from '../lock.mjs';
useMemory();
const {default:handler,BANK}=await import('../api/state.mjs');
async function api(body,pin='',url='/api/state'){
  let code=200,data;
  await handler({method:body?'POST':'GET',body,url,headers:{'x-pin':pin}},{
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
test('Mitten Unwrap is judged by the host: the opener wins and phones send nothing',async()=>{
  await host({reset:'all'});
  assert.equal((await player(0,{join:{name:'Dice0'}})).data.i,0);
  await host({id:'mitten',data:{r:'m1',v:{},who:[0]}});
  await host({id:'live',data:{g:'mitten',step:'intro'}});
  assert.equal((await player(0,{play:{g:'mitten',r:'m1',v:{n:9}}})).code,400);
  const rank=rankRows('mitten',[0,1,2].map(i=>({k:'p'+i,p:[i],v:{n:i===1?1:0}})));
  assert.deepEqual(rank.map(r=>[r.k,r.pts]),[['p1',5],['p0',1],['p2',1]]);
});
test('Virtual dice stay off until the host turns them on; then the server rolls them',async()=>{
  await host({reset:'all'});
  for(const i of [0,1])assert.equal((await player(i,{join:{name:'Dice'+i}})).data.i,i);
  await host({id:'mitten',data:{r:'m2',v:{},who:[0,1]}});
  await host({id:'live',data:{g:'mitten',step:'dice'}});
  await host({id:'setup',data:{}});
  assert.equal((await player(0,{roll:1})).code,409); // real dice
  await host({id:'setup',data:{vdice:true}});
  assert.deepEqual((await api()).data.dice,{n:0});
  assert.equal((await api({roll:1})).code,401); // only the host rolls for someone else
  let d,n=0;
  do{const r=await player(0,{roll:1});assert.equal(r.code,200);d=r.data.dice;assert.equal(d.n,++n);
    assert(d.d.length===2&&d.d.every(x=>x>=1&&x<=6));assert.equal(d.pair,d.d[0]===d.d[1]);}while(!d.pair&&n<200);
  assert.equal(d.holder,0);
  assert.equal((await player(1,{roll:1})).code,409); // the pair stays up for a moment
  await new Promise(r=>setTimeout(r,2600));
  assert.equal((await player(0,{roll:1})).code,409); // whoever has the present doesn't roll
  assert.equal((await player(1,{roll:1})).code,200);
  await host({id:'setup',data:{vdice:false}});
  assert.equal((await player(1,{roll:1})).code,409);
});
test('Translations are host-only and persist with the TV title after a reset',async()=>{
  const pairs=(await host({translations:true})).data.translations;
  assert.equal(pairs.length,5);
  assert.equal(pairs.filter(x=>x.vi==='đầu ngu').length,1);
  assert.equal((await api({translations:true})).code,401);
  for(const bad of [[],[...pairs,{vi:'Tuyết',en:' '}],Array(51).fill(pairs[0])])assert.equal((await host({translations:bad})).code,400);
  pairs[1]={vi:'Tuyết',en:'Snow'};pairs.push({vi:'Quà',en:'Gift'},{vi:'Ngôi sao',en:'Star'});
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
test('People can share a human character but not a name, and mascots stay one of a kind',async()=>{
  const {id}=(await host({event:{save:{n:'Sharing',d:'2026-12-27'}}})).data;
  const first=(await api()).data.e;await host({event:{open:id}});
  const join=(i,name,av)=>player(i,{join:{name,av}});
  const look={...originalLook(20),cut:1};
  assert.equal((await join(50,'Ann',20)).data.av,20);
  assert.equal((await join(51,'Bob',20)).data.av,20);
  for(const [i,n] of [[52,'Cam'],[53,'Dee']])assert.deepEqual((await join(i,n,look)).data.av,look);
  assert.equal((await join(54,'ann',21)).code,409);
  assert.equal((await join(54,'Eve',0)).data.av,0);
  assert.notEqual((await join(55,'Fay',0)).data.av,0);
  await host({event:{open:first}});await host({event:{drop:id}});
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
test('Any game night can be deleted, including the open one',async()=>{
  const now=async()=>(await api()).data, first=(await now()).e;
  const later=(await host({event:{save:{n:'New Year',d:'2099-12-31'}}})).data.id, soon=(await host({event:{save:{n:'Boxing Day',d:'2099-12-26'}}})).data.id;
  await host({event:{open:first}});
  assert.equal((await api({event:{drop:first}})).code,401);
  assert.equal((await host({event:{drop:first}})).code,200);
  assert.equal((await now()).e,soon);
  assert.equal((await host({event:{drop:later}})).code,200);
  assert.equal((await now()).e,soon);
  await host({e:soon,id:'setup',data:{on:['quiz']}});
  await host({event:{drop:soon}});
  const left=await now();
  assert.equal(left.events.length,1);assert.notEqual(left.e,soon);
  assert.deepEqual(left.docs.setup,{on:['quiz']});assert.deepEqual(left.seats,[]);
});
test('Fortune Wheel teams share a turn, their money and the points',async()=>{
  await host({event:{save:{n:'Wheel teams',d:'2099-11-01'}}});
  const night=(await api()).data.events.find(e=>e.n==='Wheel teams').id;await host({event:{open:night}});await host({id:'live',data:{g:'wheel',step:'play'}});
  const ids=[];for(const k of [50,51,52,53])ids.push((await player(k,{i:undefined,join:{name:'W'+k}})).data.i);
  const go=(k,m)=>player(50+k,{i:ids[k],wheel:m}),now=async()=>(await api()).data.wheel;
  await host({phrases:[{t:'zzz aa',h:'Test'},{t:'bbb',h:'Two'}]});
  await host({wheel:{next:1,id:'w1',sec:30,order:ids,teams:[[ids[0],ids[1]],[ids[2],ids[3]]]}});
  let w=await now();assert.deepEqual(w.order,[0,1]);assert.equal(w.turn,0);
  assert.equal((await go(2,{id:w.id,version:w.n,solve:'x'})).code,409); // the other team waits
  assert.equal((await go(1,{id:w.id,version:w.n,solve:'nope'})).code,200); // a teammate can play the turn
  w=await now();assert.equal(w.turn,1);
  await host({guest:{i:ids[2],remove:1}}); // the rest of the team plays on
  w=await now();assert.deepEqual(w.teams[1],[ids[3]]);assert.equal(w.turn,1);assert.deepEqual(w.out,[]);
  assert.equal((await go(3,{id:w.id,version:w.n,solve:'ZZZ AA'})).code,200);
  w=await now();assert.equal(w.phase,'solved');assert.equal(w.cash[1],500);
  assert.equal((await host({wheel:{next:1,id:'w1',sec:30,order:ids}})).code,409); // can't switch to solo half way
  await host({wheel:{next:1,id:'w1',sec:30,order:ids,teams:[[ids[0],ids[1]],[ids[3]]]}});
  w=await now();assert.equal(w.num,2);assert.equal(w.cash[1],500);
  await host({guest:{i:ids[3],remove:1}}); // an empty team is out
  w=await now();assert.deepEqual(w.out,[1]);assert.equal(w.turn,0);
  const R=rankRows('wheel',[{k:'t0',p:ids.slice(0,2),v:{n:0}},{k:'t1',p:[ids[3]],v:{n:500}}]);
  assert.deepEqual(R.map(r=>[r.k,r.pts]),[['t1',5],['t0',1]]);
});
test('Built-in quiz questions: 20 per level, four different answers, short enough for the screens',()=>{
  assert.deepEqual([1,2,3].map(l=>BANK.filter(q=>q.l===l).length),[20,20,20]);
  assert.equal(new Set(BANK.map(q=>q.t)).size,60);
  for(const q of BANK){assert.equal(new Set(q.a).size,4,q.t);assert(q.t.length<=120&&q.a.every(a=>a&&a.length<=40),q.t);}
  assert.deepEqual(BANK.slice(0,8).map(q=>q.l),[1,1,2,2,3,3,1,1]);
});
test('The quiz asks your questions first, then built-in ones; the host can pick one level',async()=>{
  await host({event:{save:{n:'Quiz night',d:'2099-10-01'}}});
  await host({event:{open:(await api()).data.events.find(e=>e.n==='Quiz night').id}});
  await player(70,{i:undefined,join:{name:'Quizzer'}});
  await host({questions:[{t:'Who burned the cookies?',a:['Dad','Mom']}]});
  await host({id:'live',data:{g:'quiz',step:'play'}});
  const next=async(num,more={})=>{if(num)await host({quiz:{id:'z1',shut:1,num}});assert.equal((await host({quiz:{id:'z1',next:1,num,...more}})).code,200);return (await api()).data.quiz};
  let q=await next();
  assert.equal(q.t,'Who burned the cookies?');assert.equal(q.total,61);assert.equal(q.l,undefined);
  q=await next(1);assert.equal(q.l,1);
  q=await next(2,{level:3});assert.equal(q.l,3);assert.equal(q.total,3+19);
  q=await next(3);assert.equal(q.l,3);assert.equal(q.lv,3);
});

test('the video game follows the rounds: a miss lands on the round playing, and finished rounds count',()=>{
  assert.equal(VIDEO_ROUNDS.length,15);
  assert.equal(videoRound(0),-1);
  assert.equal(videoRound(VIDEO_ROUNDS[0]),0);
  assert.equal(videoRound(VIDEO_ROUNDS[1]-.1),0);   // a late tap still belongs to the round just said
  assert.equal(videoRound(VIDEO_SECONDS),14);
  assert.equal(videoScore([],0),0);
  assert.equal(videoScore([],VIDEO_SECONDS),15);
  assert.equal(videoScore([0,4,9],VIDEO_SECONDS),12);
  assert.equal(videoScore([2],VIDEO_ROUNDS[2]+1),2);   // out on round 3: two said
  assert.equal(videoScore([],VIDEO_ROUNDS[5]+1),5);    // round 6 is still going
  assert.deepEqual(rankRows('onbeat',[9,15,0].map(n=>({v:{n,of:15}}))).map(r=>[r.v.n,r.pts]),[[15,5],[9,3],[0,1]]);
});
test('the locked video opens with the family code and nothing else',async()=>{
  const video=new TextEncoder().encode('ftypisom pretend video'),file=await lock(video,'abcd-efgh-jkmn');
  assert.equal(Buffer.from(file).includes('pretend video'),false);
  assert.equal(tidyCode('  ABCD efgh-JKMN '),'abcdefghjkmn');
  assert.deepEqual(new Uint8Array(await unlock(file,'ABCD EFGH JKMN')),video);
  await assert.rejects(unlock(file,'abcd-efgh-jkmp'));
  await assert.rejects(unlock(video,'abcd-efgh-jkmn'),/not a locked video/);
});
test('the demo shows two boards on the beat, then ends',()=>{
  assert.deepEqual(demoAt(0),{part:'intro',round:0,shown:0,lit:-1});
  assert.equal(demoAt(1.8).shown,1);
  assert.deepEqual(demoAt(1.8+2.6+.01),{part:'round',round:0,shown:8,lit:0});
  assert.equal(demoAt(1.8+2.6+2.59).lit,7);
  const second=[];for(let t=1.8+157/30;t<1.8+2*157/30;t+=1/60){const s=demoAt(t);if(s.lit>=0&&s.lit!==second.at(-1))second.push(s.lit);assert.equal(s.round,1)}
  assert.deepEqual(second,[0,1,2,3,4,5,6,7]);
  assert.equal(demoAt(DEMO_SECONDS-.1).part,'end');
  assert.equal(demoAt(DEMO_SECONDS+.1).part,'over');
});
test('thirty people can join at once, and the next one is told the party is full',async()=>{
  await host({reset:'all'});
  const rs=await Promise.all(Array.from({length:30},(_,i)=>player(i,{join:{name:'Crowd '+i}})));
  assert.deepEqual(rs.map(r=>r.data.i).sort((a,b)=>a-b),[...Array(30).keys()]);
  const late=await player(30,{join:{name:'One more'}});
  assert.equal(late.code,409);
  assert.match(late.data.error,/full \(30 players\)/);
});
test('phones asking at the same moment share one database read, and nobody sees an old answer after a change',async()=>{
  const plain=globalThis.fetch;let reads=0;
  globalThis.fetch=(u,o)=>{if(JSON.parse(o.body)[0]==='EVAL')reads++;return plain(u,o)};
  try{
    await host({id:'live',data:{g:'scoop',step:'intro'}});
    await Promise.all(Array.from({length:30},()=>api()));
    assert.equal(reads,1);
    await api(null,'','/api/state?fresh=1');          // a screen that just changed something
    assert.equal(reads,2);
    await host({id:'live',data:{g:'scoop',step:'score'}}); // any change drops the shared copy
    assert.equal((await api()).data.docs.live.step,'score');
    assert.equal(reads,3);
    await new Promise(r=>setTimeout(r,600));          // and it goes stale by itself
    await api();
    assert.equal(reads,4);
  }finally{globalThis.fetch=plain}
});
