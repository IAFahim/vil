import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {WEAVER,weaverWorld,weaverWalk} from '../src/union-weaver.mjs';
import {stageAtlasWindow} from '../src/atlas-terrain.mjs';
import {sampleAt, tileAt} from '../src/world.mjs';

const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const {installDistricts}=await import('../src/district-view.mjs');
const id=WEAVER.id,sx=.04,sz=.04;
function setup(mode){
 const rendered=[],teleports=[],buttons=[],notes=[],live=new Map([['28,20',{origin:'Bazaar'}]]);
 const features=tileAt(49,5).features;
 let release,staged,buildCount=0,dropped=0;
 const host={append:b=>buttons.push(b)},el=()=>({dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},addEventListener(k,fn){this[k]=fn;}});
 globalThis.document={getElementById:name=>name==='districtSpots'?host:null,createElement:el};
 const ui={
  note:(s,sticky)=>notes.push([s,sticky]),
  async prepareAtlasTerrain(x,z,signal){
   assert.deepEqual([x,z],weaverWorld(...weaverWalk[0]));
   return stageAtlasWindow({pairs:[[49,5],[49,6]],keys:new Set(['49,5','49,6'])},live,signal,{
    progress:s=>staged=s,done:s=>{if(staged===s)staged=null;},
    nextFrame:()=>mode==='cancel'?new Promise(r=>{release=r;}):Promise.resolve(),
    build:(u,v)=>{buildCount++;return {u,v,features:tileAt(u,v).features};},drop:()=>{dropped++;},
    valid:prepared=>prepared.get('49,5').features.includes(features.find(f=>f.id===id))&&mode!=='blocked',
    swap(_t,detached){live.clear();for(const [k,v] of detached)live.set(k,v);}
   });
  },
  teleport:(spot,prepared)=>{
   assert.equal(prepared,true);assert.equal(live.has('49,5'),true);assert.equal(staged,null);
   teleports.push(spot);
  }
 };
 const atlas=installDistricts({add:model=>rendered.push(model)},ui);
 return {atlas,live,rendered,teleports,buttons,notes,release:()=>release?.(),staged:()=>staged,counts:()=>[buildCount,dropped]};
}
test('named button and northeast diamond are one tile-owned destination; arrive on the road facing its doorstep',async()=>{
 const f=setup('ok'),button=f.buttons.find(b=>b.dataset.district===id),[x,z]=weaverWorld(...weaverWalk[0]),[lx,lz]=weaverWorld(...weaverWalk.at(-1));
 assert.equal(button.textContent,'Weaving court');assert.equal(button.type,'button');
 assert.match(button.title,/Arrive on the road/);
 assert.equal(f.atlas.spotAt(WEAVER.x*sx,WEAVER.z*sz,sx,sz),id);
 assert.notEqual(f.atlas.spotAt(WEAVER.x*sx+8.01,WEAVER.z*sz,sx,sz),id);
 assert.ok(sampleAt(x,z).roadDistance<0&&sampleAt(x,z).waterDistance>40);
 const work=button.click();assert.equal(button.attrs['aria-busy'],'true');assert.deepEqual([...f.live.keys()],['28,20']);
 assert.equal(await f.atlas.focus(id),false); // a double-click never starts a second window
 assert.equal(await work,true);const [a]=f.teleports;
 assert.deepEqual([a.x,a.z,a.yaw],[x,z,Math.atan2(x-lx,z-lz)]);
 assert.deepEqual(f.counts(),[2,0]);assert.equal(button.attrs['aria-busy'],undefined);
 assert.equal(f.rendered.length,0);assert.ok(f.atlas.status().every(s=>s.id!==id));
});
test('blocked terrain guard and cancellation keep the original world live and recover the Atlas button',async()=>{
 for(const mode of ['blocked','cancel']){
  const f=setup(mode),button=f.buttons.find(b=>b.dataset.district===id),job=button.click();
  if(mode==='cancel'){
   await Promise.resolve();f.release();await Promise.resolve();await Promise.resolve();
   f.atlas.cancelFocus();f.release();
  }
  assert.equal(await job,false);assert.deepEqual([...f.live.keys()],['28,20']);
  assert.equal(f.teleports.length,0);assert.equal(f.staged(),null);
  assert.equal(f.counts()[0],f.counts()[1]);assert.ok(f.counts()[0]>0);
  assert.equal(button.attrs['aria-busy'],undefined);
  assert.match(f.notes.at(-1)[0],mode==='blocked'?/could not open/:/cancelled/);
 }
});
