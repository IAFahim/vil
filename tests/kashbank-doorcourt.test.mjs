import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
const url=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{url,shortCircuit:true}:n(s,c);}});
const T=await import(url),{makeScenery}=await import('../src/scenery.mjs');
import * as W from '../src/world.mjs';
import {districtTerrainHeightAt} from '../src/districts.mjs';
import {makeNav} from '../assets/districts/char-hamlet/navigation.mjs';
import {DOOR_HOUSE,doorWorld,doorLocal,doorWalk,isDoorCourt,doorCourtFloor,doorStops,doorCourtMesh} from '../src/kashbank-doorcourt.mjs';
const K=makeNav(JSON.parse(await readFile(new URL('../assets/districts/char-hamlet/design/layout-site.json',import.meta.url))));
const tile=W.tileAt(7,25),f=tile.features.find(f=>f.id===DOOR_HOUSE.id);
const ground=(x,z)=>districtTerrainHeightAt(x,z,W.heightAt);
test('reachable Kashbank ramp interpolates continuously to the original door without replacing or obstructing leased path',()=>{
 assert(isDoorCourt(f));assert(!isDoorCourt({...f,x:f.x+.30}));
 const attach=K.worldFloor(...doorWorld(...doorWalk[0]));
 assert.ok(Number.isFinite(attach)&&Math.abs(attach-doorWalk[0][2])<.033);
 const art=doorCourtMesh(ground),g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(art.positions,3)).setIndex(art.indices);
 const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));m.position.set(f.x,f.y,f.z);m.rotation.y=f.rotation;m.updateMatrixWorld();
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));let last=attach,minWet=Infinity,minRoad=Infinity,n=0,maxMismatch=0,maxJump=0;
 for(let j=1;j<doorWalk.length;j++){
  const a=doorWalk[j-1],b=doorWalk[j];
  for(let i=0;i<=13;i++){
   const t=i/13,u=a[0]+t*(b[0]-a[0]),v=a[1]+t*(b[1]-a[1]),[x,z]=doorWorld(u,v),p=W.sampleAt(x,z);
   const y=doorCourtFloor(x,z,p.surfaceHeight)??K.worldFloor(x,z)??p.surfaceHeight;
   minWet=Math.min(minWet,p.waterDistance);minRoad=Math.min(minRoad,p.roadDistance);
   assert(!K.blocked(...K.toLocal(x,z)));
   for(const [px,pz,w,d] of doorStops)assert(!(Math.abs(px-u)<w*.5+.28&&Math.abs(pz-v)<d*.5+.28));
   ray.ray.origin.set(x,3.18,z);const floor=ray.intersectObject(m).find(r=>r.point.y>2.77)?.point.y;
   assert(Number.isFinite(floor),JSON.stringify({j,i,u,v,y,ray:ray.intersectObject(m).map(q=>q.point.y)}));maxMismatch=Math.max(maxMismatch,Math.abs(floor-y));maxJump=Math.max(maxJump,Math.abs(y-last));last=y;n++;
  }
 }
 console.log(JSON.stringify({routeProbes:n,minWet,minRoad,maxMismatch,maxJump,triangles:art.indices.length/3}));
 assert(n===98&&minWet>55&&minRoad>1.3&&maxMismatch<.085&&maxJump<.22);
 assert(Math.abs(last-(f.y+.26))<.002);
 g.dispose();m.material.dispose();
});
test('source creates exactly one bounded mesh and seven mapped obstacle shapes only on the pinned procedural residence',()=>{
 const a=makeScenery([f],tile.origin,W.heightAt,{kashbankCourt:false}),b=makeScenery([f],tile.origin,W.heightAt,{kashbankCourt:true});
 const old=a.children.find(o=>o.isInstancedMesh&&o.userData.shape==='box'),after=b.children.find(o=>o.isInstancedMesh&&o.userData.shape==='box');
 assert.deepEqual(old.instanceMatrix.array,after.instanceMatrix.array);
 const m=b.getObjectByName('Kashbank rice-sorting doorstep');
 assert(m&&m.geometry.index.count/3>900&&m.geometry.index.count/3<1880);assert.equal(m.castShadow,true);
 assert.deepEqual(a.userData.colliders,b.userData.colliders.slice(-1));
 assert.equal(b.userData.colliders.length-a.userData.colliders.length,7);
 let gone=false;m.geometry.addEventListener('dispose',()=>{gone=true});a.userData.discard();b.userData.discard();assert(gone);
 for(const [i,r] of doorStops.entries())assert.deepEqual(doorLocal(...doorWorld(...r)).map(v=>+v.toFixed(8)),r.slice(0,2));
});
