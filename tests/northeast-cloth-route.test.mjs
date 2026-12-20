import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import * as W from '../src/world.mjs';
import {buildTile} from '../tools/export-world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {WEAVER,weaverWalk,weaverWorld,weaverRecipe} from '../src/union-weaver.mjs';
import {CLOTH_TILES,CLOTH_NAME,clothRouteMesh,clothRouteData,CLOTH_EW,CLOTH_HOUSE,CLOTH_CROSS,clothSoilAt} from '../src/northeast-cloth-route.mjs';

function makeGround(tx,tz,n=32){
 const g=W.terrainGridAt(tx,tz,n),X=tx*250,Z=tz*250;
 return terrainTriangleSampler(Float32Array.from(g.zs.flatMap(b=>g.xs.flatMap(a=>[a-X,g.heightAt(a,b),b-Z]))),g.xs.length,X,Z);
}
const make=(tx,n=32)=>clothRouteData(tx+',5',makeGround(tx,5,n),W.sampleAt,W.tileAt(tx,5).features,W.WORLD.waterLevel,{segments:n});
const A=make(49),B=make(50);
const fat=(p,x,z,pad=.28)=>{
 const c=Math.cos(p.yaw??p.rotation??0),s=Math.sin(p.yaw??p.rotation??0),u=x-p.x,v=z-p.z;
 return Math.abs(c*u-s*v)<(p.w??p.width)*.5+pad&&Math.abs(s*u+c*v)<(p.d??p.depth)*.5+pad;
};
function probes(route,fn){
 let taken=0,n0=0;
 for(let k=1;k<route.length;k++){
  const P=route[k-1],Q=route[k],dx=Q[0]-P[0],dz=Q[1]-P[1],l=Math.hypot(dx,dz),N=Math.ceil(l/.15);
  for(let n=0;n<=N;n++)for(const i of [-.32,0,.32]){fn(P[0]+dx*n/N-i*dz/l,P[1]+dz*n/N+i*dx/l,i);taken++;if(!i)n0++;}
 }
 return {taken,n0};
}
test('road link retains the stock loom approach and lets a full capsule reach both new working places',()=>{
 const occupied=[49,50].flatMap(tx=>W.tileAt(tx,5).features).filter(p=>['house','shop','workshop','teaStall'].includes(p.kind));
 for(const path of [CLOTH_EW,CLOTH_HOUSE,CLOTH_CROSS]){
  const p=probes(path,(x,z)=>{
   assert(W.sampleAt(x,z).waterDistance>10);
   assert(![...A.solids,...B.solids,...occupied].some(p=>fat(p,x,z)),'blocked route at '+[x,z]);
  });assert(p.n0>=14);
 }
 for(const [x,z] of weaverWalk.map(p=>weaverWorld(...p)))assert(![...A.solids,...B.solids].some(p=>fat(p,x,z)));
 assert(weaverRecipe.solids.length>0);
 assert(B.solids.filter(p=>fat(p,12548.24,1418.8)).length>=1,'negative control must forbid walking through cloth table');
 assert(B.solids.filter(p=>fat(p,12503.0,1434.51)).length>=1,'facing textile rail must remain solid');
 assert(W.sampleAt(...CLOTH_CROSS[2]).roadDistance<0,'crossing uses original road');
});
test('bounded geometry is deterministic, rooted, open under the shade, and seam reaches match',()=>{
 assert.deepEqual(A,make(49));assert.deepEqual(B,make(50));
 for(const [tx,g] of [[49,A],[50,B]]){
  assert(g.indices.length/3>220&&g.indices.length/3<15000);
  assert.equal(g.colors.length,g.positions.length);
  assert(g.positions.every(Number.isFinite)&&g.colors.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  for(const [x,y,z,h] of g.roots){
   assert.equal(h,makeGround(tx,5)(x,z));assert(h-y>=.04-1e-8&&h-y<=.081+1e-8);
   const q=W.sampleAt(x,z);assert(q.waterDistance>10&&q.roadDistance>1.2);
  }
  const build=clothRouteMesh(T,g),m=build.cast;
  assert(m.castShadow&&m.receiveShadow&&m.geometry.getAttribute('color').count>0);
  assert(!build.soil.castShadow&&build.soil.receiveShadow&&build.soil.material.transparent&&!build.soil.material.depthWrite);
  assert.equal(build.soil.geometry.getAttribute('color').itemSize,4);
  if(tx===50){
   let shadow=0;
   for(let x=12545.4;x<12550.4;x+=.45){
    const z=1420.7,h=makeGround(tx,5)(x,z);
    const R=new T.Raycaster(new T.Vector3(x-12500,h+.6,z-1250),new T.Vector3(0,1,0),0,4);
    const hit=R.intersectObject(m,false)[0];
    if(hit?.distance>1.55&&hit.distance<2.13)shadow++;
   }
   assert(shadow>=10,shadow+' roof shadow rays');
   // Rays in the old rear fascia gap must now hit the folded zinc cap itself.
   const rz0=1418.31-.29,ground=makeGround(tx,5),eave=ground(12547.75,1420.7)+2.60-.103*(rz0-1418.31);
   let closed=0;
   for(let x=12544.86;x<12550.70;x+=.13){
    const ray=new T.Raycaster(new T.Vector3(x-12500,eave-.061,rz0-1250-.022),new T.Vector3(0,0,1),0,.060);
    if(ray.intersectObject(m,false).length)closed++;
   }
   assert(closed>=45,'bright fascia gaps remain: '+closed);
  }
  build.dispose();
 }
 for(const n of [16,32]){
  const a=make(49,n),b=make(50,n);assert(a.seam.length>=7&&b.seam.length>=7);
  assert.equal(a.seam.length,b.seam.length);
  for(let i=0;i<a.seam.length;i++)for(let k=0;k<a.seam[i].length;k++)
   assert(Math.abs(a.seam[i][k]-b.seam[i][k])<1e-8,'joint gap '+[n,i,k,a.seam[i],b.seam[i]]);
 }
});
test('feathered dry soil sits on the actual terrain and leaves the public road completely transparent',()=>{
 for(const [tx,g] of [[49,A],[50,B]]){
  const a=g.soil,b=makeGround(tx,5);let soft=0,visible=0,gap=0;
  for(let i=0;i<a.indices.length;i+=3){
   const tri=a.indices.slice(i,i+3),p=tri.map(j=>a.positions.slice(j*3,j*3+3));
   const q=[0,1,2].map(k=>p.reduce((sum,m)=>sum+m[k],0)/3);
   gap=Math.max(gap,Math.abs(q[1]-b(tx*250+q[0],1250+q[2])));
   const opacity=tri.reduce((z,j)=>z+a.rgba[j*4+3],0)/3;
   if(opacity>.02)visible++;
   if(opacity>.02&&opacity<.36)soft++;
   if(W.sampleAt(tx*250+q[0],1250+q[2]).roadDistance<=0)assert.equal(opacity,0);
  }
  assert(visible>100&&soft>80);assert(gap<.000025,gap+' raised floor');
 }
 assert(clothSoilAt(12548.20,1419.26,W.sampleAt)[3]>.6,'worked earth must cover under table');
 assert.equal(clothSoilAt(12500,1426.33,W.sampleAt)[3],0,'stock center road');
 assert.equal(clothSoilAt(12547,1439.0,W.sampleAt)[3],0,'away land');
});
function decodeTile(r){
 const n=r.bytes.readUInt32LE(12);
 return {data:JSON.parse(r.bytes.subarray(20,20+n)),bin:r.bytes.subarray(28+n)};
}
test('both portable owners carry exact recipe positions and honor stock earth outside',()=>{
 for(const n of [16,32])for(const tx of [49,50]){
  const w=make(tx,n),g=decodeTile(buildTile(W,tx,5,{segments:n,textureSize:16})),node=g.data.nodes.find(x=>x.name===CLOTH_NAME);
  assert(node&&node.extras.localSolidFootprints.length===w.solids.length);
  const prim=g.data.meshes[node.mesh].primitives[0],a=g.data.accessors[prim.attributes.POSITION],v=g.data.bufferViews[a.bufferView];
  assert.deepEqual(new Float32Array(g.bin.buffer,g.bin.byteOffset+v.byteOffset,a.count*3),Float32Array.from(w.positions));
  assert.equal(g.data.accessors[prim.indices].count,w.indices.length);
  const b=makeGround(tx,5,n),soil=clothRouteData(tx+',5',b,W.sampleAt,W.tileAt(tx,5).features,W.WORLD.waterLevel,{segments:n,portable:true}).soil;
  const decal=g.data.nodes.find(x=>x.name===CLOTH_NAME+' worn ground'),d=g.data.meshes[decal.mesh].primitives[0];
  assert.equal(g.data.materials[d.material].alphaMode,'BLEND');
  assert.equal(g.data.accessors[d.attributes.COLOR_0].type,'VEC4');
  const ps=g.data.accessors[d.attributes.POSITION],vs=g.data.bufferViews[ps.bufferView];
  assert.deepEqual(new Float32Array(g.bin.buffer,g.bin.byteOffset+vs.byteOffset,ps.count*3),Float32Array.from(soil.positions));
  assert.equal(g.data.accessors[d.indices].count,soil.indices.length);
  assert(!decal.extras.collision&&!decal.extras.castShadow);
 }
 assert.equal(clothRouteData('51,5',makeGround(51,5),W.sampleAt,[]),null);
 assert(!decodeTile(buildTile(W,51,5,{segments:16,textureSize:16})).data.nodes.some(x=>x.name===CLOTH_NAME));
});
