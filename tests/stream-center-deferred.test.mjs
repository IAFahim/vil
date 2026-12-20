import assert from 'node:assert/strict';import fs from 'node:fs';import {test} from 'node:test';import {WORLD,sampleAt} from '../src/world.mjs';
const live=fs.readFileSync(new URL('../src/main.mjs',import.meta.url),'utf8');
const queuedCenter='wanted.add(k);if(!zones.has(k))queue.push([nx,nz]);';
const excludedCenter='wanted.add(k);if(k!==id&&!zones.has(k))queue.push([nx,nz]);';
const base=live.replace(excludedCenter,queuedCenter);
const mk=(src,{colliders}={})=>{
 const a=src.indexOf(' function stream('),b=src.indexOf(' let x=WORLD.spawn.x',a),clause=src.match(/if\(queue.length\)\{const t=queue.shift\(\);build\(\.\.\.t\);\}/g);
 assert(a>0&&b>a&&clause?.length===1);
 return new Function('WORLD','sampleAt','makeColliders',`
 const W=WORLD.width,D=WORLD.depth,U=WORLD.tileSize,lim=(x,a,b)=>Math.max(a,Math.min(x,b));
 let zones=new Map(),queue=[],wanted=new Set(),prevKey='',dropped=0,teaSlot=null,reflectionRevision=0;
 const districtSolids=new Map(),actions=[],disposals=[];
 let lastTask=null;
 const scene={remove(v){actions.push(['removed',v]);}};
 const navSample=(x,z)=>sampleAt(x,z);
 function build(tx,tz){const key=tx+','+tz;
  if(zones.has(key)){actions.push(['duplicate',key]);return;}
  const dispose=()=>disposals.push(key);
  zones.set(key,{chunk:key,ground:{geometry:{dispose}},road:null,water:{},scenery:{userData:{discard:dispose}},verge:{userData:{dispose}},
   arrival:[],colliders:makeColliders?.(tx,tz)??[]});
  actions.push(['built',key]);
 }
 `+src.slice(a,b)+`
 const state=()=>({loaded:[...zones.keys()],queued:queue.map(r=>r.join(',')),wanted:[...wanted],dropped,actions:[...actions],disposals:[...disposals]});
 function tick(){const i=actions.length;`+clause[0]+`return actions.slice(i);}
 return {state,stream,tick,valid};
 `)(WORLD,sampleAt,colliders);
};
function drain(s){const b=[];let k=0;while(s.state().queued.length){b.push(s.tick());if(++k>26)throw Error('nonsettling queue');}return b;}
const S=[6884.463742721411,2019.9176147711112],G=[6925.7,1146.4],Home=[7000,5000];
function resident(s){return s.state().loaded.length;}
function checkSet(s){const t=s.state();assert.equal(new Set([...t.loaded,...t.queued]).size,t.wanted.length);assert(t.loaded.every(k=>t.wanted.includes(k)));assert(t.queued.every(k=>t.wanted.includes(k)&&!t.loaded.includes(k)));}
test('South/Guava cold Atlas trace: entered center is synchronous exactly once, not a pending deferred tile',()=>{
 for(const [v,loc,label] of [[S,'27,8','South'],[G,'27,4','Guava']]){
  const orig=mk(base),s=mk(live);for(const t of [orig,s]){t.stream(...Home,true);drain(t);t.stream(...v,true);}
  assert.equal(resident(orig),1);assert.equal(orig.state().queued.length,25);assert.equal(orig.state().queued[0],loc);
  assert.deepEqual(orig.tick(),[['duplicate',loc]]);
  assert.equal(s.state().queued.length,24,label+' still queues synchronous center');checkSet(s);
  assert.deepEqual(s.state().queued,orig.state().queued,label+' sorted real queue order changed');
  const expect=s.state().queued[0];assert.deepEqual(s.tick(),[['built',expect]]);
  assert.equal(resident(s),2);assert.equal(s.state().queued.length,23);
  const rest=drain(s);assert(rest.every(r=>r.length===1&&r[0][0]==='built'));
  assert.equal(rest.length,23);assert.equal(resident(s),25);assert.equal(s.state().dropped,25);
 }
});
test('center already resident, same-focus repeat, diagonal crossing, and in-bounds world corners keep prior real order and residency',()=>{
 const cases=[[Home,Home],[S,[6862,1999]],[G,[7000.20,1250.55]],[[.51,.51],[249.95,250.01]],[[WORLD.width-.51,WORLD.depth-.51],[WORLD.width-250.1,WORLD.depth-250.1]],[[.5,WORLD.depth-.5],[.6,WORLD.depth-.6]]];
 for(const [beg,end] of cases){
  const a=mk(base),b=mk(live);for(const s of [a,b]){s.stream(...beg,true);drain(s);s.stream(...end,true);}
  assert.deepEqual(a.state().loaded,b.state().loaded);assert.deepEqual(a.state().disposals,b.state().disposals);
  const aReal=a.state().queued.filter(k=>!a.state().loaded.includes(k));
  assert.deepEqual(aReal,b.state().queued);checkSet(b);
  const before=JSON.stringify(b.state());b.stream(...end);assert.equal(JSON.stringify(b.state()),before);
  assert.deepEqual(drain(a).flat().filter(r=>r[0]==='built'),drain(b).flat());
  assert.deepEqual(a.state().loaded,b.state().loaded);assert(b.state().loaded.length<=25);
 }
});
test('terrain-valid/collider behavior unchanged on settled resident window and does not lose neighbor blockers on overlap',()=>{
 // Layout real engine valid()/world-sample, synthetic test-owned blocker in known dry road corridor.
 const X=6889.0,Z=2019.5;
 const opts={colliders:(tx,tz)=>tx===27&&tz===8?[{x:X,z:Z,w:.5,d:.5}]:[]};
 const a=mk(base,opts),b=mk(live,opts);for(const s of [a,b]){s.stream(...S,true);drain(s);}
 const checked=[];
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
  const x=X+i*.45,z=Z+j*.45;const r=a.valid(x,z);checked.push(r);assert.equal(b.valid(x,z),r);
 }
 assert(checked.some(Boolean)&&checked.includes(false));assert.equal(a.valid(X,Z),false);
 for(const s of [a,b])s.stream(7000.1,Z,true);assert.equal(b.valid(X,Z),false);assert.equal(a.valid(X,Z),b.valid(X,Z));
});
