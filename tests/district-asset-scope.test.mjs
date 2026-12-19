import assert from 'node:assert/strict';
import test from 'node:test';
import {ownDistrictModels,openDistrictModels} from '../src/district-asset-scope.mjs';

function fixture(){
 const events=[];
 const bitmap={close(){events.push('bitmap');}};
 const geometry={dispose(){events.push('geometry');}};
 const map={isTexture:true,source:{data:bitmap},dispose(){events.push('map');}};
 const emissiveMap={isTexture:true,source:{data:bitmap},dispose(){events.push('emissiveMap');}};
 const material={map,emissiveMap,dispose(){events.push('material');}};
 const root=name=>({
  removeFromParent(){events.push(name);},
  traverse(fn){fn({});fn({geometry,material});fn({geometry,material:[material]});}
 });
 return {events,root};
}

test('district ownership disposes shared-within-model resources exactly once and never touches the trail material',()=>{
 const {root,events}=fixture();
 const trailMaterial={dispose(){events.push('global trail material');}};
 const trail={material:trailMaterial};
 const a=ownDistrictModels([root('shell'),root('accessories')]);
 assert.deepEqual(a.stats,{models:2,geometries:1,materials:1,textures:2,bitmaps:1});
 a.dispose();a.dispose();
 assert.deepEqual(events,['shell','accessories','material','map','emissiveMap','bitmap','geometry']);
 assert.equal(trail.material,trailMaterial);
});

test('missing accessory disposes successes even when another parse completes after the error',async()=>{
 const {root,events}=fixture();
 const c=new AbortController(),bad=new Error('HTTP 404');
 let finish;
 const load=openDistrictModels(['shell','hardware','interiors'],{
  signal:c.signal,open:id=>id==='hardware'?Promise.reject(bad):id==='shell'?new Promise(resolve=>{finish=resolve;}):root(id)
 });
 const rejected=assert.rejects(load,e=>e===bad);
 finish(root('shell'));
 await rejected;
 assert.ok(events.includes('shell')&&events.includes('interiors'));
 assert.equal(events.filter(e=>e==='bitmap').length,1);
});

test('abort during decoding disposes even a model that resolves after cancellation',async()=>{
 const {root,events}=fixture();
 const c=new AbortController(),stop=new Error('superseded');
 let finish;
 const load=openDistrictModels(['shell'],{signal:c.signal,open:()=>new Promise(resolve=>{finish=resolve;})});
 const rejected=assert.rejects(load,e=>e===stop);
 c.abort(stop);finish(root('shell'));
 await rejected;
 assert.deepEqual(events,['shell','material','map','emissiveMap','bitmap','geometry']);
});

import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
import {BOKUL_PREVIEW} from '../src/bokul-preview.mjs';
import {KASHBANK} from '../src/kashbank-site.mjs';
import {CLINIC} from '../src/clinic-site.mjs';
import {DISTRICTS,districtToWorld} from '../src/districts.mjs';
import {sampleAt,WORLD} from '../src/world.mjs';
import {STANDARD_DISTRICT_EVICT} from '../src/district-asset-scope.mjs';

const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent("export function resolve(s,c,n){return s==='three'?{url:"+JSON.stringify(three)+",shortCircuit:true}:n(s,c)}"),import.meta.url);
const {Scene}=await import(three);
const {installDistricts}=await import('../src/district-view.mjs');

function sceneFixture(intercept,options){
 const previous={fetch:globalThis.fetch,document:globalThis.document,self:globalThis.self,createImageBitmap:globalThis.createImageBitmap};
 const floors=new Map(),solids=new Map(),walkers=new Map(),images=new Set(),arrivals=[];
 const scene=new Scene(),home=[WORLD.spawn.x,WORLD.spawn.z];
 globalThis.document={getElementById:()=>null};globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>{
  const image={width:1,height:1,close(){assert(images.delete(image),'ImageBitmap closed more than once');}};
  images.add(image);return image;
 };
 globalThis.fetch=async(url,opts)=>{
  const address=new URL(url instanceof Request?url.url:url);
  if(address.protocol==='blob:')return previous.fetch(url,opts);
  assert.equal(address.protocol,'file:');
  const response=await intercept?.(address,opts?.signal);
  return response??new Response(await readFile(address));
 };
 let view;
 const mark=(map,id,val)=>val?map.set(id,val):map.delete(id);
 view=installDistricts(scene,{
  setFloor:(id,f)=>mark(floors,id,f),
  setSolids:(id,rows)=>mark(solids,id,rows.length?rows:null),
  registerWalker:(id,placement,nav,floor)=>{walkers.set(id,nav);floors.set(id,floor);},
  unregisterWalker:id=>walkers.delete(id),
  teleport:p=>{arrivals.push(p);view.update(p.x,p.z,false);}
 },options);
 const status=id=>view.status().find(p=>p.id===id);
 return {scene,view,floors,solids,walkers,images,arrivals,status,home,restore(){Object.assign(globalThis,previous);}};
}

function sceneSignature(group){
 const digest=createHash('sha256');
 group.updateMatrixWorld(true);
 group.traverse(o=>{
  if(!o.geometry)return;
  digest.update(JSON.stringify([o.name,o.matrixWorld.elements,o.castShadow,o.receiveShadow]));
  for(const a of [o.geometry.index,...Object.values(o.geometry.attributes)])if(a)digest.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
 });
 return digest.digest('hex');
}

test('standard district GLBs preserve geometry, support and route state while discarding only their owned resources',async()=>{
 const f=sceneFixture(),all=[...DISTRICTS.filter(d=>d!==KASHBANK),BOKUL_PREVIEW];
 let sharedTrail;
 try{
  for(const d of all){
   const key=d.id,witness=()=>{
    const placement={x:d.x,z:d.z,rotation:d.rotation};
    const floors=d.floors.map(a=>{const [x,z]=districtToWorld(placement,(a.x0+a.x1)/2,(a.z0+a.z1)/2);return f.floors.get(key)(x,z,sampleAt(x,z).surfaceHeight);});
    const nav=f.walkers.get(key);
    return {floors,solids:f.solids.get(key),nav:nav&&{counts:nav.counts,contacts:[[0,-21.49,2.58],[0,-10,2.58],[0,0,5.18]].map(p=>nav.spawn(...p))}};
   };
   assert(await f.view.focus(key));
   const original=f.scene.children[0],path=original.children.at(-1),profile=f.status(key).resources;
   assert(original.visible&&profile.geometries>0&&profile.textures>0);
   assert.equal(profile.models,1+(d.accessories?.length??0));
   sharedTrail??=path.material;
   assert.equal(path.material,sharedTrail);
   let pathDisposed=0,materialDisposed=0;
   path.geometry.addEventListener('dispose',()=>pathDisposed++);
   const note=()=>materialDisposed++;
   sharedTrail.addEventListener('dispose',note);
   const fingerprint=sceneSignature(original),physics=witness(),arrival=f.arrivals.at(-1);
   if(d===BOKUL_PREVIEW)assert(physics.nav.contacts.some(Boolean),'real Bokul navigation witness');
   else assert(physics.floors.some(Number.isFinite)&&physics.solids.length>0,'real district walking floors and solids');
   f.view.update(d.x+STANDARD_DISTRICT_EVICT-1,d.z,true);
   assert(f.status(key).loaded&&!f.status(key).visible);
   f.view.update(d.x+STANDARD_DISTRICT_EVICT+1,d.z,true);
   assert(!f.status(key).loaded&&!f.floors.has(key)&&!f.solids.has(key)&&!f.walkers.has(key));
   assert.equal(f.scene.children.length,0);assert.equal(f.images.size,0);
   assert.equal(pathDisposed,1);assert.equal(materialDisposed,0);
   sharedTrail.removeEventListener('dispose',note);
   assert(await f.view.focus(key));
   assert.deepEqual(f.arrivals.at(-1),arrival);
   assert.deepEqual(witness(),physics);
   assert.equal(sceneSignature(f.scene.children[0]),fingerprint);
   assert.deepEqual(f.status(key).resources,profile);
   f.view.update(d.x+STANDARD_DISTRICT_EVICT+1,d.z,true);
   assert.equal(f.status(key).loads,2);assert.equal(f.status(key).evictions,2);
   assert.equal(f.images.size,0);
  }
 }finally{f.restore();}
});

test('failed Bokul accessory or canceled atlas focus never installs stale floors and can retry',async()=>{
 let broken=true,hold=false,release,requestSignal;
 const f=sceneFixture(async(address,signal)=>{
  if(!address.pathname.endsWith('/bokul-campus-hardware.glb'))return;
  if(broken)return new Response(null,{status:404});
  if(hold){requestSignal=signal;await new Promise(done=>{release=done;});}
 });
 const b=BOKUL_PREVIEW.id;
 try{
  const clean=()=>{
   assert.equal(f.arrivals.length,0);assert.equal(f.scene.children.length,0);
   assert(!f.floors.has(b)&&!f.walkers.has(b)&&!f.status(b).loaded);
   assert.equal(f.images.size,0);
  };
  assert.equal(await f.view.focus(b),false);clean();assert.equal(f.status(b).errorText,'HTTP 404');
  broken=false;hold=true;
  const obsolete=f.view.focus(b);
  f.view.update(...f.home,false);
  assert(release&&requestSignal&&!requestSignal.aborted,'remote atlas focus stays pinned while loading');
  f.view.cancelFocus();f.view.update(...f.home,false);
  assert(requestSignal.aborted);
  hold=false;
  const latest=f.view.focus(b);
  release();
  assert.equal(await obsolete,false);
  assert(await latest);
  assert.equal(f.arrivals.length,1);
  assert(f.floors.has(b)&&f.walkers.has(b)&&f.status(b).visible);
  f.view.update(...f.home,false);
  assert(!f.floors.has(b)&&!f.walkers.has(b)&&!f.status(b).loaded);
  assert.equal(f.images.size,0);assert.equal(f.scene.children.length,0);
 }finally{f.restore();}
});

test('clinic intake is opt-in, leaves original scene and physics exact, and is released with its tile scope',async()=>{
 const key=CLINIC.id,signatures=[],supports=[],counts=[];
 for(const clinicIntake of [false,true]){
  const fetched=[],f=sceneFixture(url=>{if(url.pathname.endsWith('/shapla-intake.glb'))fetched.push(url.pathname);},{clinicIntake});
  try{
   assert(await f.view.focus(key));
   assert.equal(fetched.length,Number(clinicIntake));
   const g=f.scene.children[0];
   assert.equal(g.name,key);
   const rec=f.status(key).resources;
   counts.push(rec.models);
   if(clinicIntake){
    const shell=g.children[0],overlay=shell.children.at(-1);
    assert.ok(overlay.children.some(x=>x.name.includes('writing_counter')),'the overlay is a registered model at the original local origin');
    assert.deepEqual(overlay.position.toArray(),[0,0,0]);
    shell.remove(overlay);
    signatures.push(sceneSignature(g));
    shell.add(overlay);
   }else signatures.push(sceneSignature(g));
   const floor=f.floors.get(key);
   supports.push({floors:[[0,25],[0,8.0],[0,-6.0],[-.64,-8.10],[-2.61,-7.52]].map(p=>{const xz=districtToWorld(CLINIC,...p);return floor(...xz,sampleAt(...xz).surfaceHeight);}),solids:f.solids.get(key)});
   f.view.update(CLINIC.x+STANDARD_DISTRICT_EVICT+1,CLINIC.z,true);
   assert(!f.floors.has(key)&&!f.solids.has(key)&&!f.status(key).loaded&&f.images.size===0);
  }finally{f.restore();}
 }
 assert.deepEqual(counts,[1,2]);
 assert.equal(signatures[0],signatures[1],'base clinic geometry and materials remain registered exactly');
 assert.deepEqual(supports[0],supports[1]);
});

test('a missing optional intake still opens the clinic, without hiding failures in the required model',async()=>{
 const key=CLINIC.id;
 let missingShell=false,requests=0;
 const f=sceneFixture(address=>{
  if(address.pathname.endsWith('/shapla-intake.glb')){requests++;return new Response(null,{status:404});}
  if(missingShell&&address.pathname.endsWith('/shapla-clinic.glb'))return new Response(null,{status:404});
 },{clinicIntake:true});
 try{
  assert(await f.view.focus(key));
  assert.equal(requests,1);assert.equal(f.status(key).resources.models,1);
  assert(f.status(key).visible&&!f.status(key).error&&f.floors.has(key)&&f.solids.has(key)&&f.images.size>0);
  f.view.update(CLINIC.x+STANDARD_DISTRICT_EVICT+1,CLINIC.z,true);
  assert(!f.status(key).loaded&&!f.floors.has(key)&&!f.solids.has(key)&&f.images.size===0);
  missingShell=true;
  assert.equal(await f.view.focus(key),false);
  assert.equal(f.status(key).errorText,'HTTP 404');
  assert(!f.floors.has(key)&&!f.solids.has(key)&&!f.status(key).loaded&&f.images.size===0);
 }finally{f.restore();}
});

test('canceling an optional intake fetch still cancels navigation and disposes a decoded shell',async()=>{
 const key=CLINIC.id;
 let release,requestSignal;
 const f=sceneFixture(async(address,signal)=>{
  if(!address.pathname.endsWith('/shapla-intake.glb'))return;
  requestSignal=signal;
  await new Promise(done=>{release=done;});
  return new Response(null,{status:404});
 },{clinicIntake:true});
 try{
  const pending=f.view.focus(key);
  assert(release&&requestSignal&&!requestSignal.aborted);
  for(let i=0;i<100&&!f.images.size;i++)await new Promise(done=>setTimeout(done,1));
  assert(f.images.size>0,'the required shell is decoded before cancellation');
  f.view.cancelFocus();f.view.update(CLINIC.x+STANDARD_DISTRICT_EVICT+1,CLINIC.z,true);
  assert(requestSignal.aborted);release();
  assert.equal(await pending,false);
  assert(!f.status(key).loaded&&!f.status(key).error&&!f.floors.has(key)&&!f.solids.has(key));
  assert.equal(f.scene.children.length,0);assert.equal(f.images.size,0);assert.equal(f.arrivals.length,0);
 }finally{f.restore();}
});
