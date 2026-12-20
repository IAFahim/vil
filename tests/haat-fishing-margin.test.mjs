import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {DISTRICTS,districtToLocal} from '../src/districts.mjs';
import {haatFishingMargin,fishingRouteClearance,HAAT_FISHING_TILE,haatFishingMarginMesh} from '../src/haat-fishing-margin.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {terrainGridAt,tileAt,sampleAt,WORLD} from '../src/world.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';

const hall=DISTRICTS[1],tx=27,tz=7,ox=tx*250,oz=tz*250;
const grid=terrainGridAt(tx,tz,32),features=tileAt(tx,tz).features,points=[];
for(const z of grid.zs)for(const x of grid.xs)points.push(x-ox,grid.heightAt(x,z),z-oz);
const surface=terrainTriangleSampler(Float32Array.from(points),grid.xs.length,ox,oz);
const art=haatFishingMargin(surface,sampleAt,features);
const point=i=>[art.positions[i*3]+ox,art.positions[i*3+1],art.positions[i*3+2]+oz];
test('fishing margin is deterministic, rooted in exact render triangles and separate from water, old work deck and road',()=>{
 assert.equal(HAAT_FISHING_TILE,'27,7');
 assert.deepEqual(art,haatFishingMargin(surface,sampleAt,features));
 assert(art.roots.length>175);
 assert(art.roots.some(p=>p.species==='heartleaf')&&art.roots.some(p=>p.species==='hogla'));
 assert.equal(art.solids.length,2);
 assert.equal(art.contacts.filter(p=>p.type==='trap').length,8);
 for(const trap of art.contacts.filter(p=>p.type==='trap'))assert(trap.gap<=.003&&trap.gap>=-.013,trap);
 for(const p of art.roots){
  assert(Math.abs(surface(p.x,p.z)-p.base-.045)<1e-10);
  assert(p.base>=WORLD.waterLevel+.035&&sampleAt(p.x,p.z).roadDistance>1.85);
  assert(fishingRouteClearance(p.u,p.v)>.98);
 }
 const withheld=haatFishingMargin(()=>WORLD.waterLevel-.02,sampleAt,features);
 assert.equal(withheld.indices.length,0);assert.equal(withheld.solids.length,0);
});
test('the worked apron stays a thin drape, not a collision step, with a clear real deck and flow path',()=>{
 let worst=-Infinity,best=Infinity,clear=Infinity,count=0;
 const {count:n}=art.groups['worked apron'];
 assert(n>=320);
 for(let i=0;i<n*3;i+=3){
  const [A,B,C]=art.indices.slice(i,i+3).map(point);
  for(let j=0;j<=5;j++)for(let k=0;k<=5-j;k++){
   const [x,y,z]=A.map((v,p)=>v+(B[p]-v)*j/5+(C[p]-v)*k/5);
   const gap=y-surface(x,z);worst=Math.max(worst,gap);best=Math.min(best,gap);count++;
   assert(sampleAt(x,z).waterDistance>.40&&y>WORLD.waterLevel+.4);
  }
 }
 for(let i=0;i<art.positions.length/3;i++){
  const [x,y,z]=point(i);
  assert(Number.isFinite(y)&&y>WORLD.waterLevel);
  clear=Math.min(clear,fishingRouteClearance(...districtToLocal(hall,x,z)));
 }
 assert(worst<.023&&best>.004&&clear>.68,{best,worst,clear,count});
 for(const q of art.solids)for(const u of [-q.w/2,q.w/2])for(const v of [-q.d/2,q.d/2]){
  const c=Math.cos(q.yaw),s=Math.sin(q.yaw),x=q.x+c*u+s*v,z=q.z-s*u+c*v;
  assert(fishingRouteClearance(...districtToLocal(hall,x,z))>1.1);
  assert(sampleAt(x,z).waterDistance>1.8);
 }
});
test('only one local mesh, archived behind an actual true-off path; no changes to the protected collision owners',async()=>{
 assert(art.indices.length/3<=9000);
 assert(art.positions.every(Number.isFinite));
 const a=haatFishingMarginMesh(T,art);
 assert.equal(a.mesh.geometry.index.count,art.indices.length);
 assert.equal(a.mesh.geometry.getAttribute('position').count,art.positions.length/3);
 assert.equal(a.mesh.geometry.getAttribute('color').itemSize,4);
 assert(a.mesh.material.alphaHash);
 const edge=art.indices.slice(0,art.groups['worked apron'].count*3);
 assert(edge.some(i=>art.rgba[i*4+3]===0)&&edge.some(i=>art.rgba[i*4+3]===1));
 for(let i=art.groups['wet leaves'].start*3;i<art.indices.length;i++)assert.equal(art.rgba[art.indices[i]*4+3],1);
 assert(!Array.isArray(a.mesh.material));
 let freed=0;a.mesh.geometry.addEventListener('dispose',()=>freed++);a.mesh.material.addEventListener('dispose',()=>freed++);
 a.dispose();assert.equal(freed,2);
 const entry=await readFile(new URL('../src/main.mjs',import.meta.url),'utf8');
 assert.match(entry,/if\(key===HAAT_FISHING_TILE&&options\.get\('haat-fishing-margin'\)!=='0'\)/);
});
