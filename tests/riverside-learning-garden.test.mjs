import test from 'node:test';
import assert from 'node:assert/strict';
import {DISTRICTS,districtToWorld,districtPlacement,districtTerrainHeightAt} from '../src/districts.mjs';
import {heightAt,sampleAt} from '../src/world.mjs';
import {schoolGardenData,gardenPathDef,gardenBeds} from '../src/riverside-learning-garden.mjs';
const def=DISTRICTS[0],placement=districtPlacement(def,heightAt);
function nearestSegment(p,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);
}
function covered(p,paths){return paths.some(r=>r.points.slice(1).some((b,i)=>nearestSegment(p,r.points[i],b)<r.width*.5));}
test('both separate walkable approach strips and shaded bicycle perch are connected without crossing crop beds, water or the road',()=>{
 const routes=gardenPathDef(def).paths;assert.strictEqual(gardenPathDef(DISTRICTS[1]),DISTRICTS[1]);
 let probes=0,old=0,minBed=Infinity;
 for(const r of routes.slice(def.paths.length))for(let j=1;j<r.points.length;j++){
  const [a,b]=r.points.slice(j-1,j+1);const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.11);
  for(let k=0;k<=n;k++){const f=k/n,p=[a[0]*(1-f)+b[0]*f,a[1]*(1-f)+b[1]*f];
   probes++;if(covered(p,def.paths))old++;const sample=sampleAt(...districtToWorld(def,...p));
   assert.ok(sample.roadDistance>.45&&sample.waterDistance>12);
   for(const bed of gardenBeds){const d=Math.hypot(Math.max(0,Math.abs(p[0]-bed.x)-bed.w*.5),Math.max(0,Math.abs(p[1]-bed.z)-bed.d*.5));minBed=Math.min(d-r.width*.5,minBed);}
  }
 }
 assert.ok(probes>249&&old<probes*.16&&minBed>.15,{probes,old,minBed});
 for(const pos of [[.10,13.25],[11.64,12.45],[-14.75,12.35],[-7.1,13.7],[5.9,13.2]])assert.ok(covered(pos,routes));
 assert.equal(routes.length,4);
});
test('grounded posts, supported edible gourds, repeatable geometry and stable single-mesh budget',()=>{
 const g=schoolGardenData(placement,heightAt);
 assert.equal(g.roots.length,18);assert.equal(g.fruit.length,12);assert.equal(g.solids.length,2);
 for(const [x,y,z] of g.roots.slice(0,6))assert.ok(Math.abs(y-districtTerrainHeightAt(...districtToWorld(placement,x,z),heightAt))<.00001);
 assert.ok(g.gaps.every(gap=>gap>1.05&&gap<1.65));assert.equal(g.positions.length,g.colors.length);
 assert.ok(g.positions.every(Number.isFinite)&&g.colors.every(n=>Number.isInteger(n)&&n>=0&&n<=255));
 assert.ok(g.indices.every(n=>Number.isInteger(n)&&n>=0&&n<g.positions.length/3));
 assert.ok(g.indices.length/3<=5300);assert.deepEqual(schoolGardenData(placement,heightAt),g);
});
test('portable owner tile contains the same terrain-grounded garden, material and collider metadata, not a position-only sidecar',async()=>{
 const {buildTile}=await import('../tools/export-world.mjs'),world=await import('../src/world.mjs');
 for(const segments of [17,32]){
  const {bytes}=buildTile(world,33,30,{segments,textureSize:8}),size=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+size)),binary=bytes.subarray(28+size);
  const n=json.nodes.find(n=>n.name===def.id+'-garden'),art=schoolGardenData(placement,heightAt,{tileSize:250,segments});
  assert.deepEqual(n.translation,[placement.x-8250,0,placement.z-7500]);assert.deepEqual(n.extras.localBedFootprints,art.solids);
  const mesh=json.meshes[n.mesh].primitives[0],xyz=json.accessors[mesh.attributes.POSITION],v=json.bufferViews[xyz.bufferView];
  const arr=new Float32Array(binary.buffer,binary.byteOffset+v.byteOffset,xyz.count*3);
  assert.deepEqual(arr,new Float32Array(art.positions));assert.equal(json.accessors[mesh.indices].count,art.indices.length);
  assert.equal(json.materials[mesh.material].doubleSided,true);assert.equal(json.accessors[mesh.attributes.COLOR_0].normalized,true);
 }
});
test('garden access keeps original geometry and starts a fresh texture station at each disconnected strip',async()=>{
 const {gardenPathUV}=await import('../src/riverside-learning-garden.mjs'),{districtPathMesh}=await import('../src/districts.mjs');
 const p=districtPathMesh(gardenPathDef(def),placement,heightAt),uv=gardenPathUV(p.positions,p.indices);
 assert.equal(uv.length,p.positions.length*2/3);assert.equal(uv.filter((v,i)=>i%4===1&&v===0).length,4);
 for(let i=0;i<uv.length;i+=4){assert.equal(uv[i],0);assert.equal(uv[i+2],1);assert.ok(uv[i+1]>=0);assert.equal(uv[i+1],uv[i+3]);}
});
