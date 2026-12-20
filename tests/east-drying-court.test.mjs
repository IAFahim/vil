import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {eastDryingCourtData,eastDryingCourtMesh,eastCourtPath,eastCourtDistance,eastCourtCoverage,eastCourtSoilMaterial,EAST_DRYING_TILE} from '../src/east-drying-court.mjs';
import {tileAt,terrainGridAt,sampleAt,WORLD} from '../src/world.mjs';
import {pathDistance,yardSoilMaterial} from '../src/east-hogla-yard.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';

const tx=45,tz=28,ox=tx*250,oz=tz*250,g=terrainGridAt(tx,tz,32),P=[];
for(const z of g.zs)for(const x of g.xs)P.push(x-ox,g.heightAt(x,z),z-oz);
const ground=terrainTriangleSampler(Float32Array.from(P),g.xs.length,ox,oz),features=tileAt(tx,tz).features;
const a=eastDryingCourtData(ground,sampleAt,features,WORLD.waterLevel);
test('East court anchors 4 real bamboo stakes and the original mango to render triangles, not the analytic plane',()=>{
 assert.equal(EAST_DRYING_TILE,'45,28');
 assert.deepEqual(a,eastDryingCourtData(ground,sampleAt,features,WORLD.waterLevel));
 assert.equal(a.roots.filter(p=>p.type==='pole').length,4);
 assert(a.roots.filter(p=>p.type==='leaf').length>125);
 assert.equal(a.shade.length,1);assert.equal(a.sockets.length,8);
 assert(a.indices.length/3<=8500);
 for(const p of a.roots){
  const h=ground(p.x,p.z),s=sampleAt(p.x,p.z);
  assert(Math.abs(p.y-h)<1e-10);assert(p.base<=h-.052&&p.base>=h-.13);
  assert(p.base>WORLD.waterLevel+.50&&s.waterDistance>2.79&&s.roadDistance>1.14&&!s.bridge);
  assert(pathDistance(p.x,p.z)>=1.16&&eastCourtDistance(p.x,p.z)>=1.17);
 }
 for(const {x,z,drop,y} of a.sockets){
  assert(y-ground(x,z)>1.55);
  assert(y-drop-ground(x,z)>.29);
 }
 const flooded=eastDryingCourtData(()=>WORLD.waterLevel-.20,sampleAt,features,WORLD.waterLevel);
 assert(flooded.indices.length===0&&flooded.shade.length===0&&flooded.solids.length===0);
});
test('both cloth lines and the local mango are clear of the real existing shed and the new open work route',()=>{
 let clear=Infinity;
 for(const p of a.solids)for(const u of [-p.w/2,0,p.w/2])for(const v of [-p.d/2,0,p.d/2]){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),X=p.x+c*u+s*v,Z=p.z-s*u+c*v;
  clear=Math.min(clear,eastCourtDistance(X,Z));
  assert(pathDistance(X,Z)>3.7&&sampleAt(X,Z).roadDistance>1.5);
 }
 assert(clear>1.25,clear);
 let joined=0;
 for(let i=1;i<eastCourtPath.length;i++)for(let u=0;u<=20;u++){
  const [x,z]=eastCourtPath[i-1].map((v,j)=>v+(eastCourtPath[i][j]-v)*u/20);
  assert(ground(x,z)>2.78&&sampleAt(x,z).roadDistance>2.50);
  if(eastCourtCoverage(x,z)>.45)joined++;
 }
 assert(joined>93,joined);
 assert(eastCourtCoverage(11340,7117)<.001&&eastCourtCoverage(11324,7113)<.001);
 assert(eastCourtCoverage(11334.2,7110.62)>.70);
});
test('local layered soil preserves the existing yard material and the artwork is one bounded mesh',async()=>{
 const entry=await readFile(new URL('../src/main.mjs',import.meta.url),'utf8');
 assert.match(entry,/key===EAST_DRYING_TILE&&options\.get\('east-soaking-yard'\)!=='0'/);
 const orig=new T.MeshStandardMaterial(),old=yardSoilMaterial(orig),court=eastCourtSoilMaterial(old);
 assert.notEqual(court,old);assert.notEqual(court.customProgramCacheKey(),old.customProgramCacheKey());
 const sh={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>',uniforms:{}};
 court.onBeforeCompile(sh);
 assert(sh.fragmentShader.includes('uniform float hoglaSoil')&&sh.fragmentShader.includes('float amount=max(walk,yard)'));
 const batch=eastDryingCourtMesh(T,a);assert(batch.mesh.castShadow&&batch.mesh.receiveShadow);
 assert.equal(batch.mesh.geometry.index.count,a.indices.length);
 assert.equal(a.xyz.length,a.rgb.length);
 assert.equal(batch.solids.length,8);
 assert(!Array.isArray(batch.mesh.material));
 let freed=0;batch.mesh.geometry.addEventListener('dispose',()=>freed++);batch.mesh.material.addEventListener('dispose',()=>freed++);batch.dispose();assert.equal(freed,2);
});
