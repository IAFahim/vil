import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import * as W from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {COURT_STALL,courtSoilMaterial,southwestCourtData,southwestCourtMesh,courtFloor,courtWorld,courtLocal,courtWalk,courtSoilColor,courtSoilMask} from '../src/southwest-cycle-court.mjs';
import {buildTile} from '../tools/export-world.mjs';
const tx=5,tz=38,ox=1250,oz=9500,f=W.tileAt(tx,tz).features.find(f=>f.id===COURT_STALL);
function terrain(n){
 const g=W.terrainGridAt(tx,tz,n);
 return terrainTriangleSampler(Float32Array.from(g.zs.flatMap(z=>g.xs.flatMap(x=>[x-ox,g.heightAt(x,z),z-oz]))),g.xs.length,ox,oz);
}
const ground=terrain(32),a=southwestCourtData(f,ground,W.sampleAt);
const blocked=(x,z)=>([...a.solids,{x:f.x,z:f.z,w:f.width,d:f.depth,yaw:f.rotation}]).some(y=>{
 const u=x-y.x,v=z-y.z,c=Math.cos(y.yaw),s=Math.sin(y.yaw);
 return Math.abs(u*c-v*s)<y.w/2+.28&&Math.abs(u*s+v*c)<y.d/2+.28;
});
test('one original parcel owns the new courtyard; the service roof and repair rack feet have real contact',()=>{
 assert(a);assert.equal(southwestCourtData({...f,x:f.x+.03},ground,W.sampleAt),null);
 assert.deepEqual(southwestCourtData(f,ground,W.sampleAt).idx,a.idx);
 assert.equal(a.pos.length,a.col.length);
 assert(a.idx.length/3>4800&&a.idx.length/3<6700);
 assert(a.contacts.length>=20);
 for(const [u,y,v] of a.contacts){
  const [x,z]=courtWorld(u,v),base=ground(x,z),probe=W.sampleAt(x,z);
  assert(base-y>.04&&base-y<.12,JSON.stringify({u,y,v,base}));assert(probe.waterDistance>20&&probe.roadDistance>1.7);
 }
 for(let i=0;i<a.idx.length;i+=3){
  const p=a.idx.slice(i,i+3).map(j=>a.pos.slice(j*3,j*3+3)),x=p[1].map((n,k)=>n-p[0][k]),y=p[2].map((n,k)=>n-p[0][k]);
  assert(Math.hypot(x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0])>1e-9);
 }
 const result=southwestCourtMesh(T,a);assert(result.mesh.castShadow&&result.mesh.receiveShadow);assert.deepEqual(result.solids,a.solids);result.dispose();
});
test('open human route meets the real closed doorway, its low ramp is actually walkable, and the wheels remain solid only at the stand',()=>{
 const h=(x,z)=>courtFloor(ground,x,z,ground(x,z))??ground(x,z);
 let raised=0,road=0,dy=0,last;
 for(let j=1;j<courtWalk.length;j++)for(let k=0;k<=30;k++){
  const [u,v]=courtWalk[j].map((x,i)=>courtWalk[j-1][i]+(x-courtWalk[j-1][i])*k/30),[x,z]=courtWorld(u,v),H=h(x,z),world=W.sampleAt(x,z);
  assert(world.waterDistance>30);assert(!blocked(x,z),JSON.stringify({u,v}));
  if(world.roadDistance<0)road++;if(H-ground(x,z)>.035)raised++;
  if(last!==undefined)dy=Math.max(dy,Math.abs(H-last));
  last=H;
 }
 assert(raised>=15&&road>=15&&dy<.035);
 assert(Math.abs(last-(f.y+.26))<.022,last);
 assert(blocked(...courtWorld(2.49,9.29)));
 assert(blocked(...courtWorld(-f.width*.18,2.79)));
 assert(courtSoilMask(-1.28,11.3)>.4&&courtSoilMask(-1.28,13.7)<.001);
 assert.deepEqual(courtSoilColor(...courtWorld(10,10),[123,151,84]),[123,151,84]);
 const m=southwestCourtMesh(T,a);
 for(let i=0;i<18;i++){
  const [x,z]=courtWorld(-1.285,4.52+i*.158);
  const hits=new T.Raycaster(new T.Vector3(x-ox,h(x,z)+.45,z-oz),new T.Vector3(0,1,0),0,6).intersectObject(m.mesh);
  assert(hits.length>0&&hits[0].distance+.45>2.24);
 }
 // The walk floor meets the actual triangles, including the small decorative
 // seam lines: 261 rays through the operational center of the ramp.
 for(let row=0;row<29;row++)for(let i=0;i<9;i++){
  const [x,z]=courtWorld(-1.285+(i-4)*.12,3.11+row*.064),H=h(x,z);
  const t=new T.Raycaster(new T.Vector3(x-ox,H+.24,z-oz),new T.Vector3(0,-1,0),0,.46).intersectObject(m.mesh)[0];
  assert(t&&Math.abs(t.point.y-H)<.0031);
 }
 m.dispose();
});
test('the 16- and 32-segment portable tiles carry the actual detailed court geometry and leave surrounding tiles unchanged',()=>{
 const open=({bytes})=>{const n=bytes.readUInt32LE(12);return [JSON.parse(bytes.subarray(20,20+n)),bytes.subarray(28+n)];};
 for(const n of [16,32]){
  const [g,p]=open(buildTile(W,tx,tz,{segments:n,textureSize:16})),a=southwestCourtData(f,terrain(n),W.sampleAt),o=g.nodes.find(v=>v.name==='Southwest tea-and-cycle court');
  const m=g.meshes[o.mesh];assert.equal(m.primitives.length,1);
  const q=m.primitives[0],acc=g.accessors[q.attributes.POSITION],o0=g.bufferViews[acc.bufferView].byteOffset;
  assert.deepEqual(new Float32Array(p.buffer,p.byteOffset+o0,acc.count*3),Float32Array.from(a.pos));
  assert.equal(g.accessors[q.indices].count,a.idx.length);
  assert(g.nodes.some(v=>v.name===COURT_STALL));
 }
 const [adjacent]=open(buildTile(W,tx,tz-1,{segments:16,textureSize:16}));
 assert(!adjacent.nodes.some(v=>v.name==='Southwest tea-and-cycle court'));
});

test('the actual GLSL builder groups negative and positive door offsets as finite literals',()=>{
 const base=new T.MeshStandardMaterial({vertexColors:true});base.onBeforeCompile=src=>{
  src.fragmentShader='void main(){float v=0.;vec3 sm=vec3(0.),md=vec3(0.);vec2 q=vec2(0.);vec4 diffuseColor=vec4(1.);\n#include <roughnessmap_fragment>\n}';
 };
 const same=(input,expected)=>{
  const m=courtSoilMaterial(base,input),shader={fragmentShader:'',uniforms:{}};
  m.onBeforeCompile(shader,null);
  assert.match(shader.fragmentShader,expected);
  assert.doesNotMatch(shader.fragmentShader,/u--/);
  assert.equal(shader.uniforms.cycleCourtSoil.value,1);
  m.dispose();
 };
 same(undefined,/abs\(u-\(-1\.28519734\)-/);
 same({doorOffset:1.75},/abs\(u-\(1\.75000000\)-/);
 for(const doorOffset of [NaN,Infinity,-Infinity,'1.75',undefined,null]){
  if(doorOffset===undefined)continue; // option omission selects the real anchor
  assert.throws(()=>courtSoilMaterial(base,{doorOffset}),/finite door offset/);
 }
 base.dispose();
});
