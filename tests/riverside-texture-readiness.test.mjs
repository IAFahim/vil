import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
import {DISTRICTS,districtToWorld} from '../src/districts.mjs';
import {WORLD,sampleAt,tileAt} from '../src/world.mjs';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(three);
const {GLTFLoader}=await import('../vendor/three-0.180.0/loaders/GLTFLoader.js');
const {installDistricts}=await import('../src/district-view.mjs');
const [school]=DISTRICTS;
const {x,z,id}=school;
const event=()=>new Promise(r=>setImmediate(r));
const deferred=()=>{let ok,fail;const promise=new Promise((a,b)=>{ok=a;fail=b;});return {promise,ok,fail};};
const file=readFileSync(new URL('../'+school.asset,import.meta.url)),jsonLength=file.readUInt32LE(12);
const data=JSON.parse(file.subarray(20,20+jsonLength).toString()), binary=file.subarray(28+jsonLength);
assert.equal(file.length,955508);assert.equal(binary.length,data.buffers[0].byteLength);
function selectedSchoolMesh(){
 // Use actual authored positions/indices in a genuine Three Scene, without
 // decoding the GLB's unrelated embedded image or opening a renderer.
 const p=data.meshes.flatMap(m=>m.primitives).find(p=>p.mode===undefined||p.mode===4);
 const a=data.accessors[p.attributes.POSITION],v=data.bufferViews[a.bufferView],i=data.accessors[p.indices],w=data.bufferViews[i.bufferView];
 const pos=new Float32Array(a.count*3),ind=new (i.componentType===5125?Uint32Array:Uint16Array)(i.count);
 assert.equal(v.byteStride??12,12);
 for(let k=0;k<pos.length;k++)pos[k]=binary.readFloatLE((v.byteOffset??0)+(a.byteOffset??0)+k*4);
 for(let k=0;k<ind.length;k++)ind[k]=binary[i.componentType===5125?'readUInt32LE':'readUInt16LE']((w.byteOffset??0)+(i.byteOffset??0)+k*ind.BYTES_PER_ELEMENT);
 const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(pos,3)).setIndex(new T.BufferAttribute(ind,1));
 const group=new T.Group();group.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0x717163})));return {scene:group};
}
function fixture(t){
 const original=globalThis.document;
 globalThis.document={getElementById:()=>null};t.after(()=>{globalThis.document=original;});
 const model=deferred(),modelRetry=deferred(),texture=deferred(),terrain=deferred(),log=[],notes=[],teleported=[],floor=new Map(),solids=new Map();
 const scene=new T.Scene();
 let allowCommit=true,modelRequests=0;
 t.mock.method(GLTFLoader.prototype,'loadAsync',async u=>{assert(u.endsWith('/'+school.asset));log.push('glb-request');return (++modelRequests===1?model:modelRetry).promise;});
 t.mock.method(T.TextureLoader.prototype,'loadAsync',async u=>{assert(u.endsWith('/riverside-school/garden-path.png'));log.push('texture-request');return texture.promise;});
 const ui={
  setFloor:(k,f)=>f?floor.set(k,f):floor.delete(k),
  setSolids:(k,s)=>s.length?solids.set(k,s):solids.delete(k),
  note:(s)=>notes.push(s),invalidateShadows:()=>log.push('shadow'),
  async prepareAtlasTerrain(a,b,signal){
   log.push('terrain-request');await terrain.promise;
   signal.throwIfAborted();
   return ()=>{
    signal.throwIfAborted();
    assert(floor.has(id)&&solids.has(id),'school floor and solids must exist during original terrain validation');
    assert.deepEqual([a,b],districtToWorld(school,...school.spawn));
    if(!allowCommit)throw Error('fixture terrain refused');
    log.push('terrain-commit');
   };
  },
  teleport(p,prepared){
   assert.equal(prepared,true);assert(floor.has(id)&&solids.has(id));
   assert(scene.getObjectByName(id)?.visible);teleported.push(p);log.push('teleport');
  }
 };
 const view=installDistricts(scene,ui);
 t.after(()=>view.cancelFocus());
 return {view,model,modelRetry,texture,terrain,log,teleported,notes,floor,solids,scene,deny:()=>{allowCommit=false;},
  distance:d=>view.update(x+d,z,false),school:()=>view.status().find(p=>p.id===id),
  trail:()=>scene.getObjectByName(id)?.getObjectByName('Measured dirt access')};
}
test('Riverside moving route loads core with held optional dirt, preserves exact fades, and applies late dirt only after a hidden visit boundary',async t=>{
 const f=fixture(t),dirt=new T.Texture();
 f.distance(250.01);assert.deepEqual(f.log,[]);
 f.distance(250);await event();
 assert.deepEqual(f.log,['glb-request','texture-request'],'texture must start concurrently with the core');
 f.model.ok(selectedSchoolMesh());await event();
 assert(f.school().loaded,'held decoration may not keep first model off the road');
 assert.equal(f.school().visible,false);assert(!f.floor.has(id)&&!f.solids.has(id),'a hidden school has no active new floor or solids');
 f.distance(183);assert.equal(f.school().reveal,0);
 f.distance(159);assert.equal(f.school().reveal,.5);
 const faded=f.trail().material;assert(faded.alphaHash&&faded.opacity===.5&&!faded.map);
 assert(f.floor.has(id)&&f.solids.has(id));
 f.distance(135);assert.equal(f.school().reveal,1);
 const grayMore=f.trail().material;
 assert.equal(grayMore.color.getHex(),0x9e885f);
 assert.equal(grayMore.polygonOffsetFactor,-2);assert.equal(grayMore.map,null);
 f.texture.ok(dirt);await event();f.distance(122);
 assert.strictEqual(f.trail().material,grayMore);assert.equal(grayMore.map,null,'no visible late material switch');
 f.distance(159);assert.strictEqual(f.trail().material,faded);assert.equal(faded.map,null,'whole outgoing visibility episode is stable');
 f.distance(183.01);assert(!f.school().visible);assert(!f.floor.has(id)&&!f.solids.has(id));
 f.distance(159);const fade2=f.trail().material;
 assert.notStrictEqual(fade2,faded,'stale original material clone must not serve new visit');
 assert.equal(fade2.map,dirt);assert.equal(fade2.opacity,.5);assert(fade2.alphaHash);
 f.distance(135);
 const full=f.trail().material;
 assert.equal(full.map,dirt);assert.equal(full.alphaTest,.5);assert.equal(full.color.getHex(),0xffffff);
 assert.equal(full.alphaHash,false);assert.equal(full.polygonOffsetFactor,-2);
 assert.equal(dirt.colorSpace,T.SRGBColorSpace);assert.equal(dirt.wrapT,T.RepeatWrapping);
 assert.equal(f.log.filter(a=>a==='texture-request').length,1);
});
test('Atlas terrain and collision commit while decorative texture stalls; near material stays quiet until a natural later visit',async t=>{
 const f=fixture(t);const travel=f.view.focus(id);
 f.terrain.ok();await event();assert.deepEqual(f.teleported,[]);
 f.model.ok(selectedSchoolMesh());await event();
 assert.equal(f.teleported.length,1,'named travel may not wait on the independent texture');
 assert.equal(await travel,true);
 const p=f.teleported[0];assert(sampleAt(p.x,p.z).waterDistance>1);assert(f.log.indexOf('terrain-commit')<f.log.indexOf('teleport'));
 assert(f.school().visible);assert.equal(f.trail().material.map,null);
 f.texture.fail(Error('decorative texture 404'));await event();
 f.distance(240);assert(!f.school().visible&&!f.floor.has(id)&&!f.solids.has(id));
 f.distance(126);assert(f.school().visible);assert.equal(f.trail().material.color.getHex(),0x9e885f);
 assert.equal(f.trail().material.map,null);assert.equal(f.log.filter(x=>x==='texture-request').length,1);
});
test('cancel and staged refusal create no active hidden floor afterward; an on-time texture keeps exact authored material',async t=>{
 for(const mode of ['cancel before ready','terrain refused','on time'])await t.test(mode,async t=>{
  const f=fixture(t),dirt=new T.Texture(),travel=f.view.focus(id);
  if(mode==='cancel before ready'){
   f.view.cancelFocus();assert.equal(await travel,false);
   f.model.ok(selectedSchoolMesh());f.texture.ok(dirt);f.terrain.ok();await event();
   assert(f.school().loaded&&!f.school().visible);
   assert(!f.floor.has(id)&&!f.solids.has(id)&&!f.teleported.length);
   return;
  }
  if(mode==='terrain refused')f.deny();
  f.texture.ok(dirt);
  // A genuinely on-time path must be eligible without waiting for GLB.
  await event();assert(f.log.includes('texture-request'));
  f.model.ok(selectedSchoolMesh());f.terrain.ok();
  assert.equal(await travel,mode==='on time');
  if(mode==='terrain refused'){
   assert(!f.school().visible&&!f.floor.has(id)&&!f.solids.has(id)&&!f.teleported.length);return;
  }
  assert(f.trail().geometry.attributes.uv.count>0);assert(f.trail().material.map===dirt&&f.trail().material.color.getHex()===0xffffff);
  assert.equal(f.trail().material.alphaTest,.5);assert.equal(f.trail().material.roughness,1);assert.equal(f.trail().material.polygonOffsetFactor,-2);
 });
});

test('same ready school state across dry measured 159/135/18 m; independent late texture cannot pop the whole landmark in at the stationary close point',async t=>{
 const f=fixture(t),reads=[],dirt=new T.Texture();
 function check(d,phase){
  assert(sampleAt(x+d,z).waterDistance>45);
  const r=f.school();reads.push({d,phase,loaded:r.loaded,visible:r.visible,amount:r.reveal,floor:f.floor.has(id),
   solids:f.solids.get(id)?.length??0,textured:f.trail()?.material.map===dirt});
 }
 f.distance(250);f.model.ok(selectedSchoolMesh());await event();
 for(const d of [183,159,135,18]){f.distance(d);check(d,'image held');}
 f.texture.ok(dirt);await event();f.distance(18);check(18,'image completed');
 console.log('RIVERSIDE_TEXTURE_CONTROL '+JSON.stringify(reads));
 assert(reads.slice(1,4).every(r=>r.loaded&&r.visible&&r.floor&&r.solids>0&&!r.textured));
 assert.deepEqual(reads.slice(1).map(r=>r.amount),[.5,1,1,1]);
 assert.deepEqual({...reads[3],phase:'image completed'},reads[4],'settling décor must not change the near stationary scene');
});

test('genuinely refused GLB still aborts Atlas, stays non-solid, and a named retry uses its independent ready texture once',async t=>{
 const f=fixture(t),dirt=new T.Texture();
 const first=f.view.focus(id);f.terrain.ok();f.texture.ok(dirt);
 f.model.fail(Error('core refused'));
 assert.equal(await first,false);
 assert(f.school().error&&!f.school().visible&&!f.floor.has(id)&&!f.solids.has(id));
 assert.deepEqual(f.teleported,[]);
 const later=f.view.focus(id);await event();
 assert.equal(f.log.filter(x=>x==='glb-request').length,2);
 assert.equal(f.log.filter(x=>x==='texture-request').length,1);
 f.modelRetry.ok(selectedSchoolMesh());assert.equal(await later,true);
 assert.equal(f.teleported.length,1);assert.equal(f.trail().material.map,dirt);
});
