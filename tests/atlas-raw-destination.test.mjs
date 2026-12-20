import test from 'node:test';
import assert from 'node:assert/strict';
import {stageAtlasWindow} from '../src/atlas-terrain.mjs';
import {commitAtlasDestination,NO_ATLAS_LANDING,renderedShoreClear} from '../src/atlas-raw-destination.mjs';
const owner=point=>point.map(x=>Math.floor(x/250)).join(',');
function fixture(initial=[4000,5000]){
 const window=point=>{
  const [x,z]=owner(point).split(',').map(Number);
  const pairs=Array.from({length:25},(_,i)=>[x+i%5-2,z+Math.floor(i/5)-2]);
  return {pairs,keys:new Set(pairs.map(p=>p.join(',')))};
 };
 const live=new Map(window(initial).pairs.map(p=>[p.join(','),{prior:true}]));
 const original=new Map(live),stages=[],drops=[],publishes=[];
 const api={
  owner,project(point){return point;},nextFrame:async()=>{},
  prepare(point,signal,valid){
   stages.push(point);
   return stageAtlasWindow(window(point),live,signal,{
    valid,nextFrame:()=>api.nextFrame(),build:(x,z)=>({x,z}),progress(){},done(){},drop:p=>drops.push(p),
    swap(target,prepared){
     for(const k of live.keys())if(!target.keys.has(k))live.delete(k);
     for(const [k,v]of prepared)live.set(k,v);
     publishes.push([...live.keys()]);
    }
   });
  }
 };return {api,live,original,stages,drops,publishes};
}
test('draft center is never published when dry validation shifts into an adjacent owner',async()=>{
 for(const point of [[6249,6251],[6251,6249],[6251,6251],[6249,6249]]){
  const f=fixture(),c=new AbortController(),other=point.map(x=>12500-x);
  f.api.project=(p,tiles)=>{assert.ok(tiles.has(owner(p)));return other;};
  const end=await commitAtlasDestination(point,false,c.signal,f.api);
  assert.deepEqual(end,other);
  assert.deepEqual(f.stages,[point,other]);
  assert.equal(f.drops.length,25);assert.equal(f.publishes.length,1);
  assert.equal(f.live.size,25);assert.ok(f.live.has(owner(other)));
 }
});
test('same-owner dry projection and Survey are safe without blocking altitude or heading',async()=>{
 const start=[6200,6251];
 for(const survey of [true,false]){
  const f=fixture(),c=new AbortController();let consulted=0;
  f.api.project=([x,z])=>{consulted++;return [x+.4,z+.8];};
  const end=await commitAtlasDestination(start,survey,c.signal,f.api);
  assert.deepEqual(end,survey?start:[6200.4,6251.8]);
  assert.equal(consulted,Number(!survey));assert.equal(f.publishes.length,1);
 }
});
test('unavailable landing and cancellation across both possible windows preserve origin',async()=>{
 const start=[6249,6251],other=[6251,6249];
 for(const control of ['no-bank','second-owner-blocked','first-abort','second-abort']){
  const f=fixture(),c=new AbortController();let n=0;
  f.api.project=()=>control==='no-bank'||(control==='second-owner-blocked'&&f.stages.length===2)?null:other;
  f.api.nextFrame=async()=>{n++;if(control==='first-abort'&&n===7||control==='second-abort'&&n===32)c.abort();};
  await assert.rejects(commitAtlasDestination(start,false,c.signal,f.api),e=>e===NO_ATLAS_LANDING||e?.name==='AbortError');
  assert.deepEqual(f.live,f.original);
  assert.equal(f.publishes.length,0);assert.ok(f.drops.length>0);
 }
});
test('walking Atlas shore rejects visibly submerged center, toes and missing data',()=>{
 const p=[2510.751563574067,5082.860006022873];
 assert.equal(renderedShoreClear(p,.6,()=>.5630129),false);
 assert.equal(renderedShoreClear(p,.6,()=>.625),true);
 assert.equal(renderedShoreClear(p,.6,(x,z)=>x>p[0]+.25?.57:.625),false);
 assert.equal(renderedShoreClear(p,.6,(x,z)=>x<p[0]-.25?null:.625),false);
});
