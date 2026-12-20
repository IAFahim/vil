import test from 'node:test';
import assert from 'node:assert/strict';
import {stageAtlasWindow} from '../src/atlas-terrain.mjs';
function fixture(shift=0){
 const pairs=Array.from({length:25},(_,i)=>[Math.floor(i/5)+shift,i%5]);
 const target={pairs,keys:new Set(pairs.map(p=>p.join(',')))};
 const live=new Map(Array.from({length:25},(_,i)=>[[Math.floor(i/5),i%5].join(','),{prior:i}]));
 const original=new Map(live),built=[],dropped=[],finished=[];
 const api={
  nextFrame:async()=>{},valid:p=>[...target.keys].every(k=>p.has(k)),
  build:(x,y)=>{const a={x,y};built.push(a);return a;},drop:a=>dropped.push(a),
  progress:s=>{api.state=s;},done:s=>finished.push(s),
  swap(t,detached){for(const k of live.keys())if(!t.keys.has(k))live.delete(k);for(const [k,v] of detached)live.set(k,v);}
 };
 return {target,live,original,built,dropped,finished,api};
}
test('every overlapping and distant atlas window remains detached until the complete swap',async()=>{
 for(let shift=0;shift<=7;shift++){
  const f=fixture(shift),c=new AbortController();
  const commit=await stageAtlasWindow(f.target,f.live,c.signal,f.api);
  assert.deepEqual(f.live,f.original);
  assert.equal(f.api.state.ready,25);
  assert.equal(f.built.length,Math.min(25,shift*5));
  commit();
  assert.deepEqual(new Set(f.live.keys()),f.target.keys);
  assert.equal(f.dropped.length,0);assert.equal(f.finished.length,1);
  assert.throws(commit,/already resolved/);
 }
});
test('cancel at any detached chunk, including after readiness, drops exactly the staged resources',async()=>{
 for(let cancelAt=0;cancelAt<=25;cancelAt++){
  const f=fixture(5),c=new AbortController();
  let frames=0;
  f.api.nextFrame=async()=>{if(frames++===cancelAt)c.abort();};
  const task=stageAtlasWindow(f.target,f.live,c.signal,f.api);
  if(cancelAt<25)await assert.rejects(task,/abort/i);
  else{const commit=await task;c.abort();assert.throws(commit,/abort/i);}
  assert.deepEqual(f.live,f.original);
  assert.equal(f.built.length,cancelAt);
  assert.deepEqual(f.dropped,f.built);assert.equal(f.finished.length,1);
 }
});
test('chunk failure and lost reuse or blocked destination do not evict the origin',async()=>{
 for(const mode of ['build','stale','blocked']){
  const f=fixture(1),c=new AbortController();
  if(mode==='build'){const build=f.api.build;f.api.build=(...a)=>{if(f.built.length>=1)throw Error('bad chunk');return build(...a);};}
  if(mode==='blocked')f.api.valid=()=>false;
  const task=stageAtlasWindow(f.target,f.live,c.signal,f.api);
  if(mode==='build')await assert.rejects(task,/bad chunk/);
  else{
   const commit=await task;
   if(mode==='stale'){f.live.delete('1,0');f.original.delete('1,0');}
   assert.throws(commit,mode==='stale'?/window changed/:/No walkable/);
  }
  assert.deepEqual(f.live,f.original);assert.deepEqual(f.dropped,f.built);
  assert.equal(f.finished.length,1);
 }
});
