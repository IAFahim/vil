import test from 'node:test';
import assert from 'node:assert/strict';
import * as world from '../src/world.mjs';
import {districtTerrainHeightAt as rendered} from '../src/districts.mjs';
import {contextInTile,contextRecipe} from '../src/district-context.mjs';
import {courtTop,courtGrade} from '../src/union-court-surface.mjs';
import {WEAVER as f,weaverRecipe as recipe,weaverWorld as w,weaverWalk as path} from '../src/union-weaver.mjs';
import {register} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const {makeScenery}=await import('../src/scenery.mjs');
import {buildTile} from '../tools/export-world.mjs';
const owner=world.tileAt(49,5),house=owner.features.find(i=>i.id===f.parent),feature=owner.features.find(i=>i.id===f.id),base=world.heightAt(f.x,f.z),radius=.30;
const dist=(x,z,a,b,c,d)=>Math.hypot(Math.max(0,Math.abs(x-a)-c/2),Math.max(0,Math.abs(z-b)-d/2));
test('real union-road house, not an invented flower bed or a duplicate in neighboring tiles',()=>{
 assert.ok(house&&feature);assert.equal(house.roadId,'union-ew-1'); assert.deepEqual([house.x,house.z,house.rotation],[f.x,f.z,f.rotation]);
 assert.equal(feature.y,house.y);assert.strictEqual(contextRecipe(feature.art),recipe);
 for(let j=4;j<=6;j++)for(let i=48;i<=50;i++)assert.equal(contextInTile(i,j,world.heightAt).filter(s=>s.id===f.id).length,+(i===49&&j===5));
 assert.ok(world.sampleAt(...w(...path[0])).roadDistance<0);assert.ok(Math.abs(path.at(-1)[0]+house.width*.18)<.03);
 assert.ok(path.at(-1)[1]-house.depth/2>radius);
});
test('full 0.60-m avatar route to both threshold and loom bench stays dry and clear; walking through the frame fails',()=>{
 const g=makeScenery([house,feature],{x:12250,z:1250},world.heightAt),colliders=g.userData.colliders, route=[...path], branch=[[-1.76,8.24],[-.75,8.41],[.35,8.46],[1.15,8.34],[1.57,8.24],[2.27,7.74]];
 const check=(points,btn)=>{let n=0,m=Infinity;for(let i=1;i<points.length;i++)for(let j=0;j<=60;j++){
  const t=j/60,p=points[i].map((b,k)=>points[i-1][k]*(1-t)+b*t),[x,z]=w(...p),s=world.sampleAt(x,z);
  assert.ok(s.waterDistance>40);
  for(const c of colliders){const xx=x-c.x,zz=z-c.z,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw),v=dist(xx*cs-zz*sn,xx*sn+zz*cs,0,0,c.w,c.d)-radius; m=Math.min(m,v);}
  n++;
 }assert.ok(btn?m<0:m>.035,JSON.stringify({m,n}));return n;};
 assert.equal(check(route,false),305);assert.equal(check(branch,false),305);check([[2.27,8.21],[2.27,5.77]],true);g.userData.discard();
});
test('court feet, bench feet, dry-line poles and hedge stakes intersect actual 32-grid terrain, path stays near the road surface',()=>{
 let n=0;
 for(const p of recipe.parts){let point;
  if(p.shape==='beam'&&p.a[1]<0&&p.b[1]>.7)point=p.a;
  if(p.shape==='box'&&p.point[1]-p.scale[1]/2<0&&p.point[1]>.17&&p.scale[1]>.30)point=[p.point[0],p.point[1]-p.scale[1]/2,p.point[2]];
  if(!point)continue;const h=rendered(...w(point[0],point[2]),world.heightAt);
  assert.ok(base+point[1]<h+.01&&base+point[1]>h-.15);n++;
 }assert.ok(n>=14);
 for(const [u,v] of path){const h=rendered(...w(u,v),world.heightAt),top=base+courtTop(u,v);
  assert.ok(top>h+.009&&top<h+.11);assert.ok(base+courtGrade(u,v)-.04<h);}
 assert.ok(Math.abs(base+courtTop(...path[0])-(world.heightAt(...w(...path[0]))+.058))<.05);
 const forms=recipe.parts.filter(p=>p.shape==='court-gable');assert.equal(forms.length,2);assert.ok(forms.every(p=>p.point[1]+p.scale[1]>4.68));
});
test('portable tile exports a real named indexed mesh, authored strata, and retained existing house; batching remains bounded',()=>{
 const {bytes}=buildTile(world,49,5,{segments:32,textureSize:8}),j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 const node=j.nodes.find(n=>n.name===f.id);assert.deepEqual(node.translation,[f.x-12250,base,f.z-1250]);
 assert.ok(j.nodes.find(n=>n.name===house.id));
 const p=j.meshes[node.mesh].primitives[0],tri=j.accessors[p.indices].count/3;
 assert.ok(tri>2000&&tri<8300,tri);assert.ok(p.attributes.COLOR_0!==undefined);
 const s=makeScenery([feature],{x:12250,z:1250},world.heightAt);assert.ok(s.children.length<=6);assert.equal(s.userData.colliders.length,recipe.solids.length);s.userData.discard();
});
test('native shape rays catch sky through both original gables and ground the walk on continuous new earth',async()=>{
 const {Raycaster,Vector3}=await import(three);
 const rayAt=(g,u,y,v,du,dy,dv)=>{let [x,z]=w(u,v),[a,b]=w(u+du,v+dv),r=new Raycaster(new Vector3(x,base+y,z),new Vector3(a-x,dy,b-z).normalize(),0,4);
  return r.intersectObject(g,true);};
 const original=makeScenery([house],{x:12250,z:1250},world.heightAt),augmented=makeScenery([house,feature],{x:12250,z:1250},world.heightAt);
 original.updateMatrixWorld(true);augmented.updateMatrixWorld(true);let gableHits=0,groundHits=0;
 for(const side of [-1,1])for(const [u,y] of [[-.92,3.47],[.92,3.47],[.12,4.28]]){
  assert.equal(rayAt(original,u,y,side*4.2,0,0,-side).length,0);
  assert.ok(rayAt(augmented,u,y,side*4.2,0,0,-side).some(hit=>hit.object.userData.shape==='court-gable'));gableHits++;
 }
 for(let i=1;i<path.length;i++)for(let j=0;j<=16;j++){
  const t=j/16,[u,v]=path[i].map((b,k)=>path[i-1][k]*(1-t)+b*t);if(v>10.70||v<3.61)continue;
  const hits=rayAt(augmented,u,2.3,v,0,-1,0).filter(hit=>hit.object.userData.shape==='court-earth');
  assert.equal(hits.length,1);assert.ok(Math.abs(hits[0].point.y-base-courtTop(u,v))<.007);groundHits++;
 }assert.equal(gableHits,6);assert.ok(groundHits>=73);original.userData.discard();augmented.userData.discard();
});

test('portable host roof, porch and offset door match every native box transform, not the generic cross-ridge proxy',async()=>{
 const {Matrix4,Vector3,Quaternion,Euler}=await import(three),{weaverHostRecipe}=await import('../src/union-weaver.mjs');
 const g=makeScenery([house],{x:house.x,z:house.z},world.heightAt),native=g.children.find(c=>c.userData.shape==='box');
 const recipe=weaverHostRecipe(house),baseMatrix=new Matrix4().makeRotationY(house.rotation).setPosition(0,base,0);
 assert.equal(native.count,recipe.parts.length);
 recipe.parts.forEach((p,i)=>{
  let n=new Matrix4();native.getMatrixAt(i,n);
  const m=new Matrix4().compose(new Vector3(...p.point),new Quaternion().setFromEuler(new Euler(p.pitch,p.yaw,p.roll,'YXZ')),new Vector3(...p.scale)).premultiply(baseMatrix);
  n.elements.forEach((v,k)=>assert.ok(Math.abs(v-m.elements[k])<.00001));
 });
 const {bytes}=buildTile(world,49,5,{segments:32,textureSize:8}),j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12))),n=j.nodes.find(n=>n.name===house.id),mesh=j.meshes[n.mesh];
 assert.equal(mesh.name,'Weaving court homestead');assert.equal(j.accessors[mesh.primitives[0].indices].count,36*native.count);g.userData.discard();
});
