import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{url:three,shortCircuit:true}:n(s,c);}});
const T=await import(three),W=await import('../src/world.mjs');
const {makeScenery}=await import('../src/scenery.mjs');
const {wetAt,nearestRoad}=await import('../src/world-network.mjs');
const testMat=new T.MeshBasicMaterial({side:T.DoubleSide});
const expected=[
 [28,32,'bazaar-spine-246-0'],
 [28,24,'local-ew-5-1-157-1'],
 [41,28,'union-ew-6-312-1'],
 [21,2,'local-ew-0-1-66-0'],
];
const get=(x,z,id)=>{const tile=W.tileAt(x,z),f=tile.features.find(v=>v.id===id);assert(f,id);return [f,tile.origin];};
const box=s=>s.children.find(f=>f.userData.shape==='box');
const sample=(v,i)=>{const m=new T.Matrix4();v.getMatrixAt(i,m);return m;};
const grounds=new Map();
function surface(x,z){
 const u=Math.floor(x/250),v=Math.floor(z/250),key=u+','+v;
 if(!grounds.has(key)){
  const g=W.terrainGridAt(u,v,32),vertices=[],faces=[],n=g.xs.length;
  for(let j=0;j<g.zs.length;j++)for(let i=0;i<n;i++){
   const x=g.xs[i],z=g.zs[j];
   vertices.push(x-u*250,g.refined?g.heightAt(x,z):W.sampleAt(x,z).height,z-v*250);
   if(i&&j){const d=j*n+i,a=d-n-1,b=d-n,c=d-1;faces.push(a,c,b,b,c,d);}
  }
  const m=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3)).setIndex(faces),testMat);
  m.position.set(u*250,0,v*250);m.updateMatrixWorld(true);grounds.set(key,m);
 }
 return grounds.get(key);
}
const topRay=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0));
const downRay=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
function bearing(scene,f,o){
 const b=box(scene);
 const awning=new T.Mesh(b.geometry,testMat);awning.matrixAutoUpdate=false;
 awning.matrix.copy(sample(b,9));awning.matrix.elements[12]+=o.x;awning.matrix.elements[14]+=o.z;awning.updateMatrixWorld(true);
 const supports=[];
 for(const i of [10,11]){
  const m=sample(b,i),x=o.x+m.elements[12],z=o.z+m.elements[14];
  const ground=[],roof=[],safe=[],topEdge=[];
  for(let j=0;j<=8;j++)for(let k=0;k<=8;k++){
   const low=new T.Vector3(j/8-.5,-.5,k/8-.5).applyMatrix4(m),hi=new T.Vector3(j/8-.5,.5,k/8-.5).applyMatrix4(m);
   const a=low.x+o.x,v=low.z+o.z;
   downRay.ray.origin.set(a,70,v);topRay.ray.origin.set(a,hi.y-1,v);
   const terrain=downRay.intersectObject(surface(a,v),false)[0]?.point.y,ceil=topRay.intersectObject(awning,false);
   assert(Number.isFinite(terrain)&&ceil.length>=2,f.id+' should hit actual grade and panel');
   ground.push(low.y-terrain);roof.push(ceil[0].point.y-hi.y);topEdge.push(ceil.at(-1).point.y-hi.y);
   safe.push([wetAt(a,v).d,nearestRoad(a,v).d,ceil[0].point.y-terrain]);
  }
  supports.push({x,z,floor:[Math.min(...ground),Math.max(...ground)],roof:[Math.min(...roof),Math.max(...roof)],
   protrusionRoom:Math.min(...topEdge),wet:Math.min(...safe.map(p=>p[0])),road:Math.min(...safe.map(p=>p[1])),
   clearHeight:Math.min(...safe.map(p=>p[2]))});
 }
 return supports;
}
for(const [x,z,id] of expected)test('native Three geometry has grounded both ends of '+id,()=>{
 const [f,o]=get(x,z,id),on=makeScenery([f],o,W.heightAt),off=makeScenery([f],o,W.heightAt,{commercialAwning:false});
 const a=bearing(on,f,o),b=bearing(off,f,o);
 console.log('BEARING '+JSON.stringify({id,kind:f.kind,on:a,off:b}));
 assert(a.every(p=>p.floor[1]<=-.016&&p.floor[0]>=-.27),'air under actual post');
 assert(a.every(p=>p.roof[1]<=-.006&&p.protrusionRoom>.05),'air below/through actual roof panel');
 assert(a.every(p=>p.road>1.7&&p.wet>=2&&p.clearHeight>=1.95),'invalid protected route or wet margin');
 assert(b.some(p=>p.floor[0]>.12),'disabled fault fixture must show a real gap');
 assert.deepEqual(on.userData.colliders,off.userData.colliders);
 const p=box(on),q=box(off);assert.equal(p.count,q.count);assert.equal(p.geometry,q.geometry);assert.equal(p.material,q.material);
 assert.deepEqual(p.instanceColor.array,q.instanceColor.array);
 for(let i=0;i<p.instanceMatrix.array.length;i++)if(![10*16+5,10*16+13,11*16+5,11*16+13].includes(i))assert.equal(p.instanceMatrix.array[i],q.instanceMatrix.array[i]);
 on.userData.discard();off.userData.discard();
});
test('existing published special house and bridge stay byte-identical with new commerce disabled or enabled',()=>{
 const protectedObjects=[[11,9,'west-levy-78-1'],[27,18,'bridge-union-ew-4-bazaar-khal-136']];
 for(const [x,z,id] of protectedObjects){
  const [f,o]=get(x,z,id),a=makeScenery([f],o,W.heightAt),b=makeScenery([f],o,W.heightAt,{commercialAwning:false});
  assert.deepEqual(a.userData.colliders,b.userData.colliders);
  assert.deepEqual(box(a).instanceMatrix.array,box(b).instanceMatrix.array);
  a.userData.discard();b.userData.discard();
 }
});
test('retain original geometry at the actual close road-edge and low-headroom exclusions',()=>{
 for(const [x,z,id,why] of [[52,5,'union-ew-1-394-1','road'],[40,0,'local-ns-7-11-1','clearHeight']]){
  const [f,o]=get(x,z,id),a=makeScenery([f],o,W.heightAt),b=makeScenery([f],o,W.heightAt,{commercialAwning:false});
  const v=bearing(a,f,o);
  assert(v.some(p=>p[why]<(why==='road'?1.7:1.95)),id+' must preserve a real guard witness');
  assert(v.every(p=>p.floor[0]>.12),id+' is intentionally untreated');
  assert.deepEqual(box(a).instanceMatrix.array,box(b).instanceMatrix.array);
  assert.deepEqual(a.userData.colliders,b.userData.colliders);
  a.userData.discard();b.userData.discard();
 }
});
