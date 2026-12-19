import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import * as w from '../src/world.mjs';
import {DISTRICTS,districtToWorld,districtToLocal,districtTerrainHeightAt} from '../src/districts.mjs';
import {contextPathDef,contextDeckAt,contextGroundAt} from '../src/district-context.mjs';
import {haatArrivalGeometry,haatArrivalInTile,haatArrivalDistance} from '../src/haat-arrival.mjs';
import {buildTile} from '../tools/export-world.mjs';
const haat=DISTRICTS.find(d=>d.id==='district-canal-haat');
const baseline=JSON.parse(await readFile(new URL('./fixtures/haat-arrival-before.json',import.meta.url)));
const owners=[[27,7],[27,8]],pin=[...haatArrivalInTile(27,7),...haatArrivalInTile(27,8)];
const bundle=pin.map(f=>({
 f,near:haatArrivalGeometry(f,w.heightAt,w.sampleAt),
 far:haatArrivalGeometry(f,w.heightAt,w.sampleAt,{detail:'far'})
}));
function inSolid(f,x,z,r=.28){
 const [a,b]=districtToLocal({x:f.x,z:f.z,rotation:f.yaw},x,z);
 return Math.abs(a)<f.w*.5+r&&Math.abs(b)<f.d*.5+r;
}
function walk(points,fn,step=.14,r=.24){
 for(let i=1;i<points.length;i++){
  const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),n=Math.ceil(l/step);
  for(let j=0;j<=n;j++)for(const q of [-r,0,r]){
   const x=ax+dx*j/n-dz*q/l,z=az+dz*j/n+dx*q/l;
   fn(x,z);
  }
 }
}
const localWorld=(x,z)=>districtToWorld(haat,x,z);
function wrap(shape,f){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(shape.pos,3));g.setIndex(shape.idx);
 const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));m.position.set(f.x,0,f.z);m.updateMatrixWorld(true);
 return m;
}
function wetClearance(x,z,y){
 const q=w.sampleAt(x,z);return {kind:q.kind,depth:y-w.WORLD.waterLevel,waterId:q.waterId,road:q.roadDistance,water:q.waterDistance};
}

test('all 2,240 original tile records are unchanged, including every starter and optional-tea tile',()=>{
 const hash=createHash('sha256'),changed=[];
 let count=0;
 for(let z=0;z<w.WORLD.tilesZ;z++)for(let x=0;x<w.WORLD.tilesX;x++){
  const tile=w.tileAt(x,z),ordinary=tile.features.filter(f=>f.kind!=='arrival'&&!['district-kashbank-hamlet','district-kalabari-guava','district-shapla-clinic'].includes(f.id));
  const arrivals=tile.features.filter(f=>f.kind==='arrival').length;
  if(arrivals)changed.push([x,z,arrivals]);
  hash.update(JSON.stringify(ordinary)+'\n');count+=ordinary.length;
 }
 assert.equal(count,baseline.features);assert.equal(hash.digest('hex'),baseline.placementFingerprint);
 assert.deepEqual(changed,owners.map(p=>[...p,1]));
 for(let tx=26;tx<31;tx++)for(let tz=18;tz<23;tz++)assert.equal(haatArrivalInTile(tx,tz).length,0);
});
test('dry retaining edges and planting obey water/road exclusions; both meshes have a smaller collidable-identical middle distance LOD',()=>{
 for(const {f,near,far} of bundle){
  assert.deepEqual(near.solids,far.solids);
  assert(far.idx.length/near.idx.length<.68);
  assert(near.idx.length/3<4750);
  assert(near.pos.length/3===near.nor.length/3&&near.col.length/4===near.pos.length/3);
  assert(near.pos.every(Number.isFinite));
  assert(near.col.every(Number.isFinite));
  let minDry=Infinity,maxRoadConflict=0;
  for(const {world,part} of near.witness){
   const [x,z]=world,s=w.sampleAt(x,z);
   assert(s.waterDistance>(part==='sedge'?.57:2.60),JSON.stringify({part,world,water:s.waterDistance}));
   assert(s.roadDistance>1.4,JSON.stringify({part,world,road:s.roadDistance}));
   minDry=Math.min(minDry,s.waterDistance);maxRoadConflict=Math.max(maxRoadConflict,1.4-s.roadDistance);
  }
  assert(minDry>.57&&maxRoadConflict===0);
  for(let i=0;i<near.pos.length;i+=3){
   const [x,y,z]=[near.pos[i]+f.x,near.pos[i+1],near.pos[i+2]+f.z],q=wetClearance(x,z,y);
   assert(q.road>.55,f.id+' projects into the actual road '+[x,y,z,q.road]);
   assert(y>-1, 'piece fell through the landscape');
  }
  const closest=near.witness[0].world;assert(haatArrivalDistance(f.id,...closest)<55);
  assert(haatArrivalDistance(f.id,haat.x+120,haat.z+90)>64);
 }
});
test('walking, ramps, dock access and original line of sight survive the new site skin and physical barriers',()=>{
 const blockers=bundle.flatMap(p=>p.near.solids),arr=bundle.map(({f,near})=>wrap(near,f));
 const ray=new T.Raycaster(),up=new T.Vector3(0,1,0);
 let probes=0;
 function verify(x,z){
  const [u,v]=localWorld(x,z),q=w.sampleAt(u,v),deck=contextDeckAt(u,v),approach=contextGroundAt(u,v,w.heightAt,q.surfaceHeight);
  const stand=deck??Math.max(approach??q.surfaceHeight,districtTerrainHeightAt(u,v,w.heightAt));
  assert(!blockers.some(f=>inSolid(f,u,v)),`new arrival street obstacle at ${x},${z}`);
  ray.set(new T.Vector3(u,stand+.20,v),up);ray.far=1.88;
  assert.equal(ray.intersectObjects(arr,true).length,0,`new arrival geometry intrudes into headroom at ${x},${z}`);
  probes++;
 }
 for(const a of contextPathDef(haat).paths)walk(a.points,verify);
 walk([[-13.45,0],[13.45,0]],verify);
 walk([[-22.25,2.24],[-28.60,2.24]],verify);
 walk([[-12.7,-7.45],[14.7,-7.45],[14.7,7],[-12.8,7]],verify);
 assert(probes>950);
 const view=new T.Vector3(6902.386,4.273,1990.107),target=new T.Vector3(...(() => {const q=localWorld(-30.4,4.02);return [q[0],.87,q[1]];})());
 ray.set(view,target.clone().sub(view).normalize());ray.far=view.distanceTo(target)-.10;
 assert.equal(ray.intersectObjects(arr,true).length,0,'the approach planting hides the moored dingi from the established street shot');
});
test('both original terrain and water buffers stay exact in the scoped new Blender tile meshes',async()=>{
 function parse(glb){
  const n=glb.readUInt32LE(12),g=JSON.parse(glb.subarray(20,20+n));
  return {g,b:glb.subarray(28+n)};
 }
 function get({g,b},mesh){
  const p=g.meshes.find(m=>m.name===mesh).primitives[0];
  const read=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],s=v.byteOffset??0;return b.subarray(s,s+v.byteLength);};
  return {pos:read(p.attributes.POSITION),nor:read(p.attributes.NORMAL),idx:read(p.indices),color:p.attributes.COLOR_0===undefined?null:read(p.attributes.COLOR_0)};
 }
 for(const [x,z] of owners){
  const tile=w.tileAt(x,z),old={...w,tileAt:(q,r)=>{const v=w.tileAt(q,r);return {...v,features:v.features.filter(f=>f.kind!=='arrival')};}};
  const options={segments:32,textureSize:32},prev=buildTile(old,x,z,options),next=buildTile(w,x,z,options);
  assert.equal(prev.tile.featureCount+1,next.tile.featureCount);
  const before=parse(prev.bytes),after=parse(next.bytes);
  for(const m of ['Terrain','Water'])assert.deepEqual(get(after,m),get(before,m));
  const role=tile.features.find(f=>f.kind==='arrival'),node=after.g.nodes.find(o=>o.extras?.arrivalArt===role.id);
  assert(node&&node.mesh!==undefined);assert.deepEqual(node.translation,[role.x-tile.origin.x,0,role.z-tile.origin.z]);
  const shape=haatArrivalGeometry(role,w.heightAt,w.sampleAt,{tileSize:250,segments:32});
  const p=after.g.meshes[node.mesh].primitives[0];
  assert.equal(after.g.accessors[p.indices].count,shape.idx.length);
  assert.equal(after.g.accessors[p.attributes.POSITION].count,shape.pos.length/3);
 }
 for(const [x,z] of [[28,20],[33,30],[27,9],[35,20]]){
  const old={...w,tileAt:(q,r)=>{const v=w.tileAt(q,r);return {...v,features:v.features.filter(f=>f.kind!=='arrival')};}};
  assert(buildTile(w,x,z,{textureSize:32}).bytes.equals(buildTile(old,x,z,{textureSize:32}).bytes));
 }
});
