import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/world.mjs';
import {districtTerrainHeightAt} from '../src/districts.mjs';
import {teaApronMesh,teaApronWorld} from '../src/bazaar-tea-apron.mjs';

const f=W.tileAt(27,19).features.find(o=>o.id==='hero-tea');
const create=(feature=f,enabled=true)=>teaApronMesh(feature,W.heightAt,W.sampleAt,enabled);
test('the native tea stall entrance is physically connected to the original road shoulder with a shallow, removable apron',()=>{
 assert.equal(create(f,false),null);
 assert.equal(create(undefined,false),null);
 assert.equal(create({...f,id:'hero-ghat-tea'}),null);
 assert.equal(create({...f,x:f.x+.25}),null);
 const a=create();
 assert.deepEqual(create(),a);
 assert(a.groups.clay[1]>0&&a.groups.brick[1]>0&&a.groups.fringe[1]>0);
 assert.equal(a.groups.drain[0]+a.groups.drain[1],a.index.length);
 const zs=a.local.filter((_,i)=>i%2),nw={rise:-Infinity,loss:Infinity,road:Infinity,water:Infinity,rooted:0};
 for(let i=0;i<a.positions.length;i+=3){
  const [x,y,z]=a.positions.slice(i,i+3),base=districtTerrainHeightAt(x,z,W.heightAt),r=y-base;
  const s=W.sampleAt(x,z);
  nw.rise=Math.max(nw.rise,r);nw.loss=Math.min(nw.loss,r);
  nw.road=Math.min(nw.road,s.roadDistance);nw.water=Math.min(nw.water,s.waterDistance);
  if(r<-.010)nw.rooted++;
  assert.equal(s.roadId,'bazaar-spine');
 }
 assert(a.index.length/3>=220&&a.index.length/3<=1650&&nw.rise<.26&&nw.loss>-.065&&nw.road>.009&&nw.water>26&&nw.rooted>=20,JSON.stringify(nw));
 assert(Math.min(...zs)<=2.48&&Math.max(...zs)>=5.29);
 // Segment-triangle coverage over the whole main route, not just endpoint distance.
 const triangle=(a,b,c,p)=>{const side=(g,h)=>((h[0]-g[0])*(p[1]-g[1])-(h[1]-g[1])*(p[0]-g[0]));return [side(a,b),side(b,c),side(c,a)].every(s=>s>=-1e-10)||[side(a,b),side(b,c),side(c,a)].every(s=>s<=1e-10);};
 let count=0, maxOriginalStep=0,last=null;
 for(let n=0;n<31;n++){
  const v=2.48+2.81*n/30,u=1.10-.23*n/30;
  const [x,z]=teaApronWorld(f,u,v),s=W.sampleAt(x,z);
  assert(s.waterDistance>25&&!s.ghatBlocked&&!s.bridge);
  if(last!==null)maxOriginalStep=Math.max(maxOriginalStep,Math.abs(s.surfaceHeight-last));last=s.surfaceHeight;
  for(let j=0;j<a.groups.clay[1];j+=3){
   const p=a.index.slice(j,j+3).map(i=>a.local.slice(2*i,2*i+2));
   if(triangle(...p,[u,v])){count++;break;}
  }
 }
 assert.equal(count,31);assert(maxOriginalStep<.015);
 console.log('VIL home tea apron finite scope:',JSON.stringify({triangles:a.index.length/3,count,maxOriginalStep,...nw}));
});

test('pitched shallow side rills have supported low beds, stay clear of the foot lane, and do not occupy the original road or alter the kiosk',()=>{
 const a=create();let rises=[],zero=0,minRoad=Infinity,previous=null,connected=0;
 for(const y of a.drainSections){
  const [u,v,h]=y;assert.ok(u<=-.039||u>=1.879,'open 1.92 m path');
  const w=teaApronWorld(f,u,v),before=districtTerrainHeightAt(...w,W.heightAt);rises.push(h-before);
  if(previous&&u-previous[0]<.25){assert.ok(h>previous[2],'drain path climbs against the flow');connected++;}
  previous=y;
 }
 assert.ok(connected>=26&&Math.min(...rises)>=.01799&&Math.max(...rises)<.095);
 for(let k=0;k<a.index.length;k+=3){
  const q=a.index.slice(k,k+3).map(i=>a.positions.slice(i*3,i*3+3));
  const u=q[1].map((n,j)=>n-q[0][j]),v=q[2].map((n,j)=>n-q[0][j]);
  zero+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<=1e-8;
  for(const [s,t] of [[.5,.5],[.333,.333],[.25,.5],[.75,.25]]){
   const y=q[0].map((n,j)=>n+s*u[j]+t*v[j]);minRoad=Math.min(minRoad,W.sampleAt(y[0],y[2]).roadDistance);
  }
 }
 assert.equal(zero,0);assert.ok(minRoad>.010,{minRoad});
});
test('the portable world tile has the same apron geometry as the viewer, with the original authored tea stall',async()=>{
 const {buildTile}=await import('../tools/export-world.mjs');
 for(const segments of [17,32]){
  const tile=buildTile(W,27,19,{segments,textureSize:8}),n=tile.bytes.readUInt32LE(12),g=JSON.parse(tile.bytes.subarray(20,20+n)),b=tile.bytes.subarray(28+n);
  const o=g.nodes.find(o=>o.name==='hero-tea-frontage'),p=g.meshes[o.mesh].primitives[0],v=g.accessors[p.attributes.POSITION],
   a=teaApronMesh(f,W.heightAt,W.sampleAt,true,{segments}),pos=Float32Array.from(a.positions.map((v,i)=>i%3===0?v-f.x:i%3===2?v-f.z:v));
  assert.deepEqual(o.translation,[f.x-6750,0,f.z-4750]);assert.equal(o.extras.placement,f.id);
  assert.deepEqual(new Float32Array(b.buffer,b.byteOffset+g.bufferViews[v.bufferView].byteOffset,v.count*3),pos);
  assert.equal(g.accessors[p.indices].count,a.index.length);assert.ok(g.nodes.some(o=>o.extras?.authoredKit==='tea-stall'&&o.name==='hero-tea'));
 }
 const q=buildTile(W,28,19,{textureSize:8}).bytes,n=q.readUInt32LE(12);
 assert.ok(!JSON.parse(q.subarray(20,20+n)).nodes.some(o=>o.name==='hero-tea-frontage'));
});

test('walking center is covered by the actual Float32 lift down to the shoulder; changing road anchor deactivates the art',()=>{
 const mesh=create(),good=[];
 const at=(u,v)=>{
  const ground=districtTerrainHeightAt(...teaApronWorld(f,u,v),W.heightAt),hits=[];
  for(let i=0;i<mesh.groups.clay[1];i+=3){
   const [a,b,c]=mesh.index.slice(i,i+3),[x,z]=mesh.local.slice(a*2,a*2+2),[bx,bz]=mesh.local.slice(b*2,b*2+2),[cx,cz]=mesh.local.slice(c*2,c*2+2),
    d=(bx-x)*(cz-z)-(bz-z)*(cx-x),s=((u-x)*(cz-z)-(v-z)*(cx-x))/d,t=((bx-x)*(v-z)-(bz-z)*(u-x))/d;
   if(s>=-1e-8&&t>=-1e-8&&s+t<=1+1e-8){
    const h=mesh.positions[a*3+1],g=mesh.positions[b*3+1],j=mesh.positions[c*3+1];
    hits.push(h+s*(g-h)+t*(j-h)-ground);
   }
  }
  return Math.max(...hits);
 };
 for(let i=0;i<=20;i++)for(let dx of [-.39,0,.39]){
  const v=2.52+i*(5.20-2.52)/20,u=1.11-.23*i/20+dx,raise=at(u,v);
  assert.ok(Number.isFinite(raise)&&raise<.061,JSON.stringify({u,v,raise}));good.push(raise);
 }
 assert.ok(good.filter(x=>x>.001).length>=61);
 assert.equal(teaApronMesh(f,W.heightAt,(x,z)=>({...W.sampleAt(x,z),roadDistance:.11}),true),null);
});
