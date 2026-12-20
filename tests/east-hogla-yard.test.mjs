import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/world.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {eastHoglaData,eastHoglaMesh,hoglaRoute,yardSoilCoverage,yardSoilColor,HOGLA_TILE,HOGLA_SHED} from '../src/east-hogla-yard.mjs';
import {buildTile} from '../tools/export-world.mjs';
const tx=45,tz=28,ox=tx*250,oz=tz*250;
function terrain(n){
 const g=W.terrainGridAt(tx,tz,n);
 return terrainTriangleSampler(Float32Array.from(g.zs.flatMap(z=>g.xs.flatMap(x=>[x-ox,g.heightAt(x,z),z-oz]))),g.xs.length,ox,oz);
}
const ground=terrain(32),data=eastHoglaData(ground,W.sampleAt);
const obstructed=(x,z)=>data.solids.some(q=>Math.abs(x-q.x)<q.w/2+.28&&Math.abs(z-q.z)<q.d/2+.28);
test('every actual shade or work foot and wetland root intersects rendered float32 earth, not floating above it',()=>{
 assert.equal(HOGLA_TILE,'45,28');assert.deepEqual(eastHoglaData(ground,W.sampleAt),data);
 assert(data.ranges.shade[1]>1900&&data.ranges.work[1]>1800&&data.ranges.plants[1]>3000);
 assert(data.idx.length/3<=8400&&data.roots.length>=58);
 assert(data.roots.filter(d=>d.wet).length>=40);
 for(const [x,y,z] of data.contact){const f=ground(x,z);assert(f-y>=.039&&f-y<.12);assert(W.sampleAt(x,z).roadDistance>3.8);}
 for(const r of data.roots){
  const y=ground(r.x,r.z),s=W.sampleAt(r.x,r.z);
  assert(Math.abs(y-r.y-.047)<3e-8&&r.y>W.WORLD.waterLevel+.052);
  assert(s.waterDistance>.279&&s.roadDistance>1.15&&!s.bridge);
 }
 for(let i=0;i<data.idx.length;i+=3){
  const p=data.idx.slice(i,i+3).map(j=>data.pos.slice(j*3,j*3+3)),a=p[1].map((n,k)=>n-p[0][k]),b=p[2].map((n,k)=>n-p[0][k]);
  assert(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-9);
 }
 const m=eastHoglaMesh(T,data);assert(m.mesh.castShadow&&m.mesh.receiveShadow);assert.equal(m.mesh.geometry.index.count,data.idx.length);
 assert.deepEqual(m.solids,data.solids);m.dispose();
});
test('the original road leads through the human-sized aisle to the dry storage and down toward the water',()=>{
 let routeCount=0,slope=0,last=null;
 for(let j=1;j<hoglaRoute.length;j++)for(let i=0;i<=30;i++){
  const [x,z]=hoglaRoute[j].map((v,k)=>hoglaRoute[j-1][k]+(v-hoglaRoute[j-1][k])*i/30);
  assert(!obstructed(x,z),JSON.stringify({x,z,j,i}));
  assert(W.sampleAt(x,z).waterDistance>.7);
  if(last){const d=Math.hypot(x-last[0],z-last[1]);if(d>1e-7)slope=Math.max(slope,Math.abs(ground(x,z)-ground(...last))/d);}
  last=[x,z];routeCount++;
 }
 assert.equal(routeCount,217);assert(slope<.37,slope);
 const m=eastHoglaMesh(T,data).mesh;let minimum=Infinity;
 for(let j=0;j<12;j++)for(let i=0;i<4;i++){
  const x=11324.30+i*.10,z=7111.6+j*.28;
  const hits=new T.Raycaster(new T.Vector3(x-ox,ground(x,z)+.12,z-oz),new T.Vector3(0,1,0),0,5).intersectObject(m);
  assert(hits.length>0);
  minimum=Math.min(minimum,hits[0].distance+.12);
 }
 assert(minimum>2.37,minimum);
 assert(obstructed(HOGLA_SHED.x-1.34,HOGLA_SHED.z-.39));
 assert(yardSoilCoverage(11324.6,7119.4)>.5);assert(yardSoilCoverage(11324.6,7123)<.001);
 assert.deepEqual(yardSoilColor(11340,7124,[155,171,83]),[155,171,83]);
});
test('the portable tile contains exactly the same shade, work props, and planting from both sampled terrain qualities',()=>{
 const open=({bytes})=>{const n=bytes.readUInt32LE(12);return [JSON.parse(bytes.subarray(20,20+n)),bytes.subarray(28+n)];};
 for(const n of [16,32]){
  const [g,p]=open(buildTile(W,tx,tz,{segments:n,textureSize:16}));
  const a=eastHoglaData(terrain(n),W.sampleAt),node=g.nodes.find(v=>v.name==='East River hogla sorting yard');
  const mesh=g.meshes[node.mesh];assert.equal(mesh.primitives.length,1);
  const q=mesh.primitives[0],r=g.accessors[q.attributes.POSITION],o=g.bufferViews[r.bufferView].byteOffset;
  assert.deepEqual(new Float32Array(p.buffer,p.byteOffset+o,r.count*3),Float32Array.from(a.pos));
  assert.equal(g.accessors[q.indices].count,a.idx.length);
 }
 const [g]=open(buildTile(W,tx-1,tz,{segments:16,textureSize:16}));
 assert(!g.nodes.some(v=>v.name==='East River hogla sorting yard'));
});
