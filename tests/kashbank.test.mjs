import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
import * as w from '../src/world.mjs';
import {KASHBANK as k,KASHBANK_RANGE as r,kashbankNear} from '../src/kashbank-site.mjs';
import {districtPlacement,districtToWorld} from '../src/districts.mjs';
import {makeNav} from '../assets/districts/char-hamlet/navigation.mjs';
import {buildTile,exportWorld} from '../tools/export-world.mjs';
import {verifyWorld} from '../tools/verify-world.mjs';
const uri=n=>new URL('../'+n,import.meta.url);
const layout=JSON.parse(await readFile(uri(k.layout))),nav=makeNav(layout),bytes=await readFile(uri(k.asset));
const assetSHA=createHash('sha256').update(bytes).digest('hex');
const glb=b=>{const n=b.readUInt32LE(12);return {g:JSON.parse(b.toString('utf8',20,20+n)),b:b.subarray(28+n)};};
const owner=[7,25],zone=w.tileAt(...owner),placement=districtPlacement(k,w.heightAt);

test('only the pinned tile owns Kashbank, with a non-raised and unblocked West Levee arrival',()=>{
 assert.deepEqual(zone.features.filter(f=>f.id===k.id),[placement]);
 assert.deepEqual([k.x,k.y,k.z,k.rotation],[layout.origin.x,layout.origin.y,layout.origin.z,layout.origin.yaw]);
 for(const [a,b] of [[0,-1],[0,1],[-1,0],[1,0]])assert(!w.tileAt(owner[0]+a,owner[1]+b).features.some(f=>f.id===k.id));
 const [x,z]=districtToWorld(k,...k.spawn),q=w.sampleAt(x,z);
 assert.equal(q.kind,'road');assert(q.waterDistance>60&&q.roadDistance<-2);assert.equal(nav.worldFloor(x,z),null);
 assert(!nav.blocked(...k.spawn));
 assert.deepEqual(zone.features.filter(f=>f.id===k.id).map(f=>[f.x,f.y,f.z,f.rotation]),[[1868.797,2.724,6282,Math.PI/2]]);
 assert(k.bounds[5]<k.spawn[1]&&k.spawn[1]<r.near&&r.near<r.nearLeave&&r.nearLeave<r.fetch&&r.fetch<r.show&&r.show<r.hide&&r.hide<r.evict);
 for(const [d,prev,near] of [[76,false,true],[76.01,false,false],[80,true,true],[80,false,false],[90,true,true],[90.01,true,false]])assert.equal(kashbankNear(d,prev),near);
});

test('selected far meshes remove only three clothed room interiors, never walking slabs, walls, doors or roofs',async()=>{
 const url=uri('vendor/three-0.180.0/build/three.module.min.js').href;
 register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(url)},shortCircuit:true}:n(s,c)}`),import.meta.url);
 globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
 const T=await import(url),{GLTFLoader}=await import(uri('vendor/three-0.180.0/loaders/GLTFLoader.js').href),{inspectKashbank,canMountKashbank}=await import('../src/kashbank-view.mjs');
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const body=inspectKashbank(scene);assert.equal(body.triangles,34456);assert.equal(body.farTriangles,32260);
 assert.equal(new Set(body.rooms.map(o=>o.userData.name.split(' | ')[0])).size,3);
 scene.updateMatrixWorld(true);const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 function witness(u,v){
  const y=nav.tileFloor(u,v);assert.notEqual(y,null);
  ray.set(new T.Vector3(u,y+.035,v),down);ray.far=.065;
  const h=ray.intersectObject(scene,true).find(a=>a.object.visible);assert(h,'model surface at '+u+','+v);assert(Math.abs(h.point.y-y)<.027,[u,v,h.point.y,y]);return h.point.y;
 }
 const p=(h,u,v)=>[h.x+u*Math.cos(h.yaw)+v*Math.sin(h.yaw),h.z-u*Math.sin(h.yaw)+v*Math.cos(h.yaw)];
 const samples=[[0,36],[0,20],[0,12],[0,0],...layout.model.steps.map(o=>[0,(o.near+o.far)/2]),[0,-21],...layout.houses.map(h=>p(h,.20,.04)),p(layout.work,0,.2)];
 const before=samples.map(s=>witness(...s));
 for(const o of body.rooms)o.visible=false;
 assert.deepEqual(samples.map(s=>witness(...s)),before);
 const dry=(u,v,over=false)=>{const [x,z]=nav.toWorld(u,v);return canMountKashbank(nav,x,z,w.sampleAt(x,z).surfaceHeight,over);};
 assert(dry(...k.spawn)&&dry(0,34));
 assert(!dry(0,0)&&dry(0,0,true),'late mount cannot pull a grounded walker up to the courtyard');
 assert(!dry(...p(layout.houses[0],-1.01,layout.houses[0].d/2)),'late mount cannot enclose a grounded walker inside a wall');
 for(const h of layout.houses){assert(nav.blocked(...p(h,-.99,h.d/2)));assert(nav.blocked(...p(h,h.w/2,0)));assert(!nav.blocked(...p(h,.20,.04)));}
});

test('the 7,25 tile packages all 26 native meshes once and keeps its original terrain and water buffers',()=>{
 const opt={segments:32,textureSize:32},base=buildTile({...w,tileAt:(x,z)=>({...w.tileAt(x,z),features:w.tileAt(x,z).features.filter(f=>f.id!==k.id)})},...owner,opt),added=buildTile(w,...owner,opt);
 assert.equal(added.tile.authoredModelSources[k.id],assetSHA);
 const before=glb(base.bytes),after=glb(added.bytes),mount=after.g.nodes.find(o=>o.name===k.id&&o.extras?.authoredKit===k.id);
 assert(mount);assert.equal(mount.children.length,26);assert(!after.g.nodes.some(o=>o.name===k.id+'-path'));
 assert.deepEqual(mount.translation,[k.x-zone.origin.x,k.y,k.z-zone.origin.z]);
 assert.deepEqual(mount.rotation,[0,Math.sin(k.rotation/2),0,Math.cos(k.rotation/2)]);
 const read=(f,i)=>{const a=f.g.accessors[i],v=f.g.bufferViews[a.bufferView];return f.b.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
 function mesh(f,n){const x=f.g.meshes.find(q=>q.name===n).primitives[0];return [...Object.values(x.attributes),x.indices].filter(Number.isInteger).map(i=>read(f,i));}
 for(const n of ['Terrain','Water'])assert.deepEqual(mesh(after,n),mesh(before,n));
 const original=glb(bytes),roots=original.g.scenes[0].nodes;
 for(let i=0;i<26;i++){
  const a=original.g.nodes[roots[i]],b=after.g.nodes[mount.children[i]];assert.equal(a.name,b.name);
  const p=original.g.meshes[a.mesh].primitives[0],q=after.g.meshes[b.mesh].primitives[0];
  for(const key of Object.keys(p.attributes))assert.deepEqual(read(after,q.attributes[key]),read(original,p.attributes[key]));
  assert.deepEqual(read(after,q.indices),read(original,p.indices));
 }
});

test('the cold verifier accepts one native baked approach and still requires the market dirt path',async()=>{
 const out=await mkdtemp(join(tmpdir(),'kashbank-export-'));
 try{
  await exportWorld(w,{out,tiles:[[7,25],[27,8]],textureSize:8});
  const r=await verifyWorld(out);
  assert.equal(r.tiles,2);assert.equal(r.districtModels,2);assert.equal(r.districtPaths,1);
 }finally{await rm(out,{recursive:true,force:true});}
});

test('completing a fetch between Survey exit and the next animation frame never activates stale collision',async()=>{
 const url=uri('vendor/three-0.180.0/build/three.module.min.js').href;
 register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(url)},shortCircuit:true}:n(s,c)}`),import.meta.url);
 const T=await import(url),{installDistricts}=await import('../src/district-view.mjs');
 globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
 const prev={document:globalThis.document,fetch:globalThis.fetch},floors=new Map(),solids=new Map();
 globalThis.document={getElementById:()=>null};
 let release,view;
 globalThis.fetch=async (url,...opts)=>{
  if(String(url instanceof Request?url.url:url).startsWith('blob:'))return prev.fetch(url,...opts);
  if(String(url).endsWith('kashbank-river-court.glb'))await new Promise(r=>{release=r;});
  return new Response(await readFile(url));
 };
 const task=()=>new Promise(r=>setTimeout(r,10));
 try{
  view=installDistricts(new T.Scene(),{
   setFloor:(id,f)=>f?floors.set(id,f):floors.delete(id),
   setSolids:(id,a)=>a.length?solids.set(id,a):solids.delete(id)
  });
  const [x,z]=nav.toWorld(0,-2.9),peek=()=>view.status().find(d=>d.id===k.id);
  view.update(x,z,true);
  for(let i=0;i<400&&!release;i++)await task();assert(release);
  release();
  for(let i=0;i<400&&peek().loading;i++)await task();
  assert(peek().loaded&&!peek().loading);
  assert(!peek().visible&&!floors.has(k.id)&&!solids.has(k.id),'async resolution must not reuse the pre-input Survey pose');
  view.update(x,z,false);
  assert(peek().deferred&&!peek().visible&&!floors.has(k.id));
  view.update(...nav.toWorld(...k.spawn),false);
  assert(peek().visible&&!peek().deferred&&floors.has(k.id)&&solids.get(k.id).length===67);
  view.update(...nav.toWorld(0,r.evict+1),false);
  assert(!peek().loaded&&!floors.has(k.id)&&!solids.has(k.id));
 }finally{globalThis.document=prev.document;globalThis.fetch=prev.fetch;}
});
