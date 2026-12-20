import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {stageAtlasWindow} from '../src/atlas-terrain.mjs';
import {DISTRICTS,districtToWorld} from '../src/districts.mjs';
import {WORLD, sampleAt, tileAt} from '../src/world.mjs';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(three);
const {GLTFLoader}=await import('../vendor/three-0.180.0/loaders/GLTFLoader.js');
const {installDistricts}=await import('../src/district-view.mjs');
const [school,haat]=DISTRICTS, event=()=>new Promise(r=>setImmediate(r));
const deferred=()=>{let ok,fail;const promise=new Promise((a,b)=>{ok=a;fail=b;});return {promise,ok,fail};};

function setup(t,d=haat){
 const [x,z]=districtToWorld(d,...d.spawn),tx=Math.floor(x/250),tz=Math.floor(z/250);
 const target={pairs:[],keys:new Set()};
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const pp=[tx+i,tz+j];target.pairs.push(pp);target.keys.add(pp.join(','));}
 const old=new Map([['28,20',{site:'home'}]]),current=new Map(old),records=[],buttons=[],mounted=[];
 const model=deferred(),first=deferred(),remaining=deferred();
 let staged=null,created=0,disposed=0,modal=true,attempt=0,valid=true;
 const oldDoc=globalThis.document;
 globalThis.document={getElementById:()=>({append:b=>buttons.push(b)}),createElement:()=>({dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},addEventListener(k,fn){this[k]=fn;}})};
 t.after(()=>{globalThis.document=oldDoc;});
 t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>{records.push('model-request');return await model.promise;});
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async()=>new T.Texture());
 const ui={note:(m,sticky)=>records.push(['note',m,sticky]),setFloor:(id,reader)=>records.push(['floor',id,typeof reader]),
  setSolids:(id,list)=>records.push(['solids',id,list.length]),invalidateShadows:()=>{},
  async prepareAtlasTerrain(a,b,signal){
   assert.deepEqual([a,b],[x,z]);attempt++;
   return stageAtlasWindow(target,current,signal,{
    progress:state=>{staged=state;records.push('terrain-begin');},done:state=>{if(staged===state)staged=null;},
    nextFrame:()=>created===0?first.promise:remaining.promise,
    build(a,b){created++;return {features:tileAt(a,b).features};},drop:()=>disposed++,
    valid(win){
     records.push('terrain-validate');
     return valid&&win.get(tx+','+tz)?.features.some(f=>f.id===d.id)&&records.some(a=>Array.isArray(a)&&a[0]==='solids'&&a[1]===d.id);
    },
    swap(target,entries){current.clear();for(const [k,v] of entries)current.set(k,v);records.push('terrain-commit');}
   });
  },
  teleport(spot,stagedFlag){
   records.push(['teleport',spot,stagedFlag,current.size]);
   if(stagedFlag)modal=false;
  },atlasClose(){modal=false;}
 };
 const atlas=installDistricts({add:o=>mounted.push(o)},ui),button=buttons.find(b=>b.dataset.district===d.id);
 return {atlas,button,model,first,remaining,records,mounted,old,current,closed:()=>!modal,valid:NO=>{valid=NO;},
  audit:()=>({staged,created,disposed,attempt}),assertOld(){assert.deepEqual([...current],[...old]);assert(modal);}};
}
const group=()=>({scene:new T.Group()});
const teleports=f=>f.records.filter(v=>v[0]==='teleport');
for(const d of [haat,school])test('named '+d.atlas+' joins staged terrain and collision-ready model before exposing the destination',async t=>{
 const f=setup(t,d);const [x,z]=districtToWorld(d,...d.spawn),[lx,lz]=districtToWorld(d,...d.look);
 assert(sampleAt(x,z).waterDistance>1);
 const travel=f.button.click();f.first.ok();f.model.ok(group());await event();
 assert.equal(await f.atlas.focus(d.id),false,'a duplicate must not replace its own staged transaction');
 assert.equal(f.audit().attempt,1);
 f.assertOld();assert.equal(f.audit().created,1);assert.equal(teleports(f).length,0);assert.equal(f.button.attrs['aria-busy'],'true');
 f.remaining.ok();assert.equal(await travel,true);
 assert.deepEqual(teleports(f),[['teleport',{x,z,yaw:Math.atan2(x-lx,z-lz),pitch:-.035,label:d.name},true,25]]);
 assert.equal(f.audit().disposed,0);assert(f.closed());assert.equal(f.button.attrs['aria-busy'],undefined);
 assert(f.records.indexOf('terrain-commit')<f.records.findIndex(a=>a[0]==='teleport'));
 assert.equal(f.atlas.status().find(a=>a.id===d.id).visible,true);
});
test('terrain finishing before its intended named model does not expose a world with missing authored floor/collision',async t=>{
 const f=setup(t);const travel=f.button.click();
 f.first.ok();f.remaining.ok();await event();
 f.assertOld();
 assert.equal(f.audit().created,25);assert.equal(f.audit().staged.ready,25);assert.equal(teleports(f).length,0);
 f.model.ok(group());assert(await travel);
 assert(f.closed());assert.equal(f.current.size,25);
});
test('cancel and timeout release staged chunks and button; an eventual old model cannot teleport or reveal itself',async t=>{
 for(const phase of ['close','timeout']){
  await t.test(phase,async t=>{
   t.mock.timers.enable({apis:['setTimeout']});
   const f=setup(t),travel=f.button.click();f.first.ok();await event();
   assert.equal(f.audit().created,1);if(phase==='close')f.atlas.cancelFocus();else t.mock.timers.tick(30000);
   assert.equal(await travel,false);
   f.model.ok(group());f.remaining.ok();await event();
   f.assertOld();assert.equal(f.audit().staged,null);assert.equal(f.audit().disposed,1);
   assert(!teleports(f).length);assert.equal(f.button.attrs['aria-busy'],undefined);
   assert.equal(f.atlas.status().find(a=>a.id===haat.id).visible,false);
   assert.match(f.records.filter(a=>a[0]==='note').at(-1)[1],phase==='close'?/Canal market travel cancelled/:/taking too long/);
  });
 }
});
test('model refusal and blocked route never replace the old scene while detached resources are released',async t=>{
 for(const phase of ['model refusal','blocked staged approach']){
  await t.test(phase,async t=>{
   const f=setup(t),travel=f.button.click();f.first.ok();f.remaining.ok();f.valid(phase==='model refusal');
   await event();assert.equal(f.audit().created,25);
   if(phase==='model refusal')f.model.fail(Error('network refused'));else f.model.ok(group());
   assert.equal(await travel,false);
   f.assertOld();assert(!teleports(f).length);assert.equal(f.audit().disposed,25);
   assert.equal(f.button.attrs['aria-busy'],undefined);assert.equal(f.audit().staged,null);
  });
 }
});
