import test from 'node:test';
import assert from 'node:assert/strict';
import {washYardData,washYardId,washApproach} from '../src/riverside-wash-yard.mjs';
import {districtById,districtSolids,districtToWorld,districtToLocal,districtTerrainHeightAt,districtFloorAt} from '../src/districts.mjs';
import {schoolGardenData} from '../src/riverside-learning-garden.mjs';
import * as world from '../src/world.mjs';
import {buildTile} from '../tools/export-world.mjs';
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,DoubleSide,Raycaster,Vector3} from '../vendor/three-0.180.0/build/three.module.min.js';
const def=districtById('district-riverside-school'),placement=world.tileAt(33,30).features.find(f=>f.id===def.id);
const yard=washYardData(placement,world.heightAt),toWorld=(x,z)=>districtToWorld(placement,x,z),grd=(x,z)=>districtTerrainHeightAt(...toWorld(x,z),world.heightAt);
const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(yard.positions,3));geo.setIndex(yard.indices);geo.computeVertexNormals();
const mesh=new Mesh(geo,new MeshStandardMaterial({side:DoubleSide}));
const cast=(x,y,z,dy,m)=>new Raycaster(new Vector3(x,y,z),new Vector3(0,dy,0),.0001,m).intersectObject(mesh);
const sample=(path,fn)=>{
 let n=0;
 for(let j=1;j<path.length;j++)for(let i=0;i<=60;i++){
  let t=i/60;fn(path[j-1].map((q,k)=>(1-t)*q+t*path[j][k]),n++);
 }return n;
};
const old=districtSolids(def,placement).map(c=>{const [x,z]=districtToLocal(placement,c.x,c.z);return {x,z,w:c.w,d:c.d};});
function clearBodies([x,z],rows){return rows.every(r=>Math.abs(x-r.x)>=r.w*.5+.28||Math.abs(z-r.z)>=r.d*.5+.28);}
test('public eastern entrance, accessible ramp and old garden are continuous with the new western basin aisle',()=>{
 const garden=schoolGardenData(placement,world.heightAt);
 const all=[...old,...garden.solids,...yard.solids];
 const ramp=[[11.70,15.5],...def.paths[1].points,[11.67,6],[11.67,3],[11.67,.35]];
 assert.ok(world.sampleAt(...toWorld(...ramp[0])).roadDistance<0);
 assert.equal(sample(ramp,p=>assert.ok(clearBodies(p,all),p.join(','))),366);
 const route=washApproach;
 let on=0,off=0,overhead=0;
 assert.equal(sample(route,([x,z],i)=>{
  assert.ok(clearBodies([x,z],all),[x,z].join(','));
  const pos=toWorld(x,z),s=world.sampleAt(...pos),y=grd(x,z);
  assert.ok(s.waterDistance>20);
  const floor=cast(x,y+.20,z,-1,.25)[0];
  if(floor){on++;assert.ok(floor.point.y-y<.075&&floor.point.y-y>.008);}
  else{assert.ok(i<61,[x,z].join(','));off++;}
  if(z<10.43){
   assert.equal(cast(x,y+.27,z,1,1.83).length,0,'no overhead within standing volume');
   const roof=cast(x,y+2.12,z,1,1.24);assert.ok(roof.length>0);
   assert.ok(roof[0].point.y-y>2.35);overhead++;
  }
  assert.ok(districtFloorAt(def,placement,...pos,s.height)-s.height<.11);
 }),305);
 assert.ok(on>275&&off>0&&overhead>75,{on,off,overhead});
 assert.ok(clearBodies([14.84,8.5],all));assert.ok(!clearBodies([16.16,8.5],all));
});
test('grade supports every contact, visible taps align over drainable basins, site footprint leaves road and ramp alone',()=>{
 assert.equal(yard.taps.length,3);assert.equal(yard.supports.length,8);assert.equal(yard.planting.length,29);
 yard.taps.forEach(t=>{
  assert.ok(t.y-t.basinY>.26);
  assert.ok(cast(t.x,t.y-.04,t.z,-1,.36).some(h=>Math.abs(h.point.y-t.basinY)<.046));
  assert.ok(clearBodies([14.84,t.z],[...old,...yard.solids]));
 });
 for(const o of yard.supports)for(const a of [-1,1])for(const b of [-1,1]){
  const clearance=grd(o.x+a*o.w*.5,o.z+b*o.d*.5)-o.y;assert.ok(clearance>.032&&clearance<.14);
 }
 for(let i=0;i<yard.positions.length;i+=3){
  const [x,y,z]=yard.positions.slice(i,i+3),s=world.sampleAt(...toWorld(x,z));
  assert.ok(Number.isFinite(y)&&s.roadDistance>.20&&s.waterDistance>20);
 }
 for(const o of yard.planting)assert.ok(Math.abs(o.y-grd(o.x,o.z))<.000001);
 assert.deepEqual(washYardData(placement,world.heightAt),yard);
 assert.ok(yard.indices.length/3>=4200&&yard.indices.length/3<5000);
});
test('exact one owner GLB contains vertex-identical shaded school yard and solid footprints at both resolutions',()=>{
 for(const segments of [19,32]){
  const {bytes}=buildTile(world,33,30,{segments,textureSize:8});
  const length=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+length)),b=bytes.subarray(28+length);
  const node=j.nodes.find(n=>n.name===washYardId);assert.ok(node);assert.deepEqual(node.translation,[placement.x-8250,0,placement.z-7500]);
  const expected=washYardData(placement,world.heightAt,{tileSize:250,segments});
  assert.deepEqual(node.extras.localSolidFootprints,expected.solids);
  const p=j.meshes[node.mesh].primitives[0],a=j.accessors[p.attributes.POSITION],v=j.bufferViews[a.bufferView];
  assert.deepEqual(new Float32Array(b.buffer,b.byteOffset+v.byteOffset,a.count*3),new Float32Array(expected.positions));
  assert.equal(j.accessors[p.indices].count,expected.indices.length);
  assert.equal(j.materials[p.material].doubleSided,true);
 }
 for(const [x,z] of [[32,30],[33,31]]){
  const {bytes}=buildTile(world,x,z,{segments:19,textureSize:8});
  const n=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12))).nodes;assert.ok(n.every(o=>o.name!==washYardId));
 }
});
