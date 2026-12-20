import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {register} from 'node:module';
import {WORLD,heightAt,sampleAt,tileAt} from '../src/world.mjs';
import {DISTRICTS,districtPlacement,districtToWorld,districtToLocal,districtFloorAt,districtSolids,districtPathMesh,districtTerrainHeightAt} from '../src/districts.mjs';

const root=new URL('../',import.meta.url),assetUrl=path=>new URL(path,root),three=assetUrl('vendor/three-0.180.0/build/three.module.min.js').href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(three);
const {GLTFLoader}=await import(assetUrl('vendor/three-0.180.0/loaders/GLTFLoader.js'));
const {makeScenery}=await import('../src/scenery.mjs');
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});

const [school,haat]=DISTRICTS,epsilon=1e-6;
const records=new Map(),meshes=new Map();
const readAsset=async(path,sha)=>{
 const b=await readFile(assetUrl(path));
 assert.equal(createHash('sha256').update(b).digest('hex'),sha);
 const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
 scene.traverse(o=>{if(o.isMesh)o.material.side=T.DoubleSide;});scene.updateMatrixWorld(true);
 return scene;
};
const hashes=[
 '0064270bb7691e68e0b0817bcb2ec9faad0702ad0fc404e26427c6245064c1a8',
 '87a8a1cd0a7172f57f73c291380a45b91772c4124aefafb9d7eadf3afda9b2a8'
];
for(const [i,d] of [school,haat].entries()){
 const tx=Math.floor(d.x/WORLD.tileSize),tz=Math.floor(d.z/WORLD.tileSize);
 const p=tileAt(tx,tz).features.find(f=>f.id===d.id);assert(p);
 records.set(d.id,p);meshes.set(d.id,await readAsset(d.asset,hashes[i]));
}
const hits=(boxes,x,z,r=.28)=>boxes.some(b=>{
 const u=x-b.x,v=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
 return Math.abs(u*c-v*s)<b.w*.5+r&&Math.abs(u*s+v*c)<b.d*.5+r;
});
function routeSamples(points,step=.12,offsets=[0]){
 const out=[];
 for(let i=0;i<points.length-1;i++){
  const [x,z]=points[i],[b,c]=points[i+1],u=b-x,v=c-z,l=Math.hypot(u,v),n=Math.ceil(l/step);
  for(let j=0;j<=n;j++)for(const o of offsets)out.push([x+u*j/n-v*o/l,z+v*j/n+u*o/l]);
 }
 return out;
}
function nearby(x,z){
 const tx=Math.floor(x/WORLD.tileSize),tz=Math.floor(z/WORLD.tileSize),f=[];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)f.push(...tileAt(tx+i,tz+j).features);
 return f.filter(o=>o.kind!=='district').map(o=>({x:o.x,z:o.z,w:o.kind==='tree'||o.kind==='palm'?.82:o.width,d:o.kind==='tree'||o.kind==='palm'?.82:o.depth,yaw:o.rotation}));
}
function samplesIn(d,p,nx,nz){
 const [a,,b,c,,e]=d.bounds,out=[];
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++)out.push(sampleAt(...districtToWorld(p,a+(c-a)*i/nx,b+(e-b)*j/nz)));
 return out;
}
for(const d of [school,haat]){
 test(d.atlas+': one metric tile record without encroaching on road or water',()=>{
  const p=records.get(d.id),world=districtPlacement(d,heightAt);
  assert.deepEqual(p,world);assert.equal(p.scale,1);
  const tx=Math.floor(d.x/WORLD.tileSize),tz=Math.floor(d.z/WORLD.tileSize);
  let count=0;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)count+=tileAt(tx+i,tz+j).features.filter(f=>f.id===d.id).length;
  assert.equal(count,1);
  const probes=samplesIn(d,p,70,50);
  const nearWater=Math.min(...probes.map(s=>s.waterDistance)),nearRoad=Math.min(...probes.map(s=>s.roadDistance));
  const grade=probes.map(s=>s.height),relief=Math.max(...grade)-Math.min(...grade);
  assert(nearWater>12.3&&nearRoad>4.8&&relief<.068,{nearRoad,nearWater,relief});
  const [x,z]=districtToLocal(p,...districtToWorld(p,5.12,-2.61));
  assert(Math.abs(x-5.12)+Math.abs(z+2.61)<epsilon);
  const bad={...p,x:p.x+(d===school?-14:19),z:p.z};
  assert(samplesIn(d,bad,20,14).some(s=>s.roadDistance<-.8),'move the building onto the road and require the same test to fail');
 });
 test(d.atlas+': continuous entrances and compact positive-winding grade ribbons',()=>{
  const p=records.get(d.id),obstacles=nearby(p.x,p.z),body=districtSolids(d,p);
  for(const [i,path] of d.paths.entries()){
   const endpoint=sampleAt(...districtToWorld(p,...path.points[0]));
   if(d===school||i===0)assert.equal(endpoint.kind,'road','the main approach does not join the road');
   for(const offset of [-.35,0,.35]){
    let last;
    for(const local of routeSamples(path.points,.25,[offset])){
     const [x,z]=districtToWorld(p,...local),q=sampleAt(x,z),floor=districtFloorAt(d,p,x,z,q.surfaceHeight)??q.surfaceHeight;
     assert(q.waterDistance>11&& !hits(obstacles,x,z,.12)&&!hits(body,x,z,.11),`path blocked at ${JSON.stringify([local,x,z])}`);
     if(last!==undefined)assert(Math.abs(floor-last)<.22,'access has a discontinuity at '+local);
     last=floor;
    }
   }
  }
  const {positions,indices}=districtPathMesh(d,p,heightAt,{tileSize:WORLD.tileSize});
  assert(positions.length>100&&positions.length<1100);
  for(let i=0;i<positions.length;i+=3){
   const x=positions[i]+p.x,z=positions[i+2]+p.z,y=positions[i+1],grade=districtTerrainHeightAt(x,z,heightAt,{tileSize:WORLD.tileSize});
   assert(Math.abs(y-grade-.012)<epsilon);
  }
  for(let i=0;i<indices.length;i+=3){
   const [a,b,c]=indices.slice(i,i+3).map(j=>3*j);
   const ny=(positions[b+2]-positions[a+2])*(positions[c]-positions[a])-(positions[b]-positions[a])*(positions[c+2]-positions[a+2]);
   assert(ny>1e-5,'reversed or degenerate walkway face');
  }
 });
}

function checkRoute(d,points,{offsets=[-.21,0,.21],maxRise=.22,expected=0,width=.28,name=''}={}){
 const p=records.get(d.id),scene=meshes.get(d.id),block=districtSolids(d,p),external=nearby(p.x,p.z);
 const ray=new T.Raycaster(),dir=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0),probes=[];
 for(const o of offsets){
  let previous;
  for(const [u,v] of routeSamples(points,.15,[o])){
   const [x,z]=districtToWorld(p,u,v),q=sampleAt(x,z),y=districtFloorAt(d,p,x,z,q.surfaceHeight)??q.surfaceHeight;
   assert(!hits(block,x,z,width)&&!hits(external,x,z,.12),`${name}: blocked at ${u.toFixed(3)},${v.toFixed(3)}`);
   assert(q.waterDistance>0,`${name}: unbridged water`);
   if(previous!==undefined)assert(Math.abs(y-previous)<=maxRise+epsilon,`${name}: abrupt step ${Math.abs(y-previous)}m at ${u},${v}`);
   previous=y;
   if(y>q.surfaceHeight+.008){
    ray.set(new T.Vector3(u,y-p.y+.045,v),dir);ray.far=.13;
    const hit=ray.intersectObject(scene,true)[0];
    assert(hit&&Math.abs(hit.point.y+p.y-y)<.012,`${name}: unsupported floor at ${u.toFixed(3)},${v.toFixed(3)}`);
    probes.push(y-p.y);
   }
   ray.set(new T.Vector3(u,y-p.y+.075,v),up);ray.far=1.97;
   assert.equal(ray.intersectObject(scene,true).length,0,`${name}: blocked headroom at ${u.toFixed(3)},${v.toFixed(3)}`);
  }
 }
 assert(probes.length>=expected,`${name} measured only ${probes.length} support points`);
 return probes;
}
test('school: both landings, three walkable classrooms and assembly have actual exported support',()=>{
 const model=records.get(school.id),trailEnd=school.paths[1].points.at(-1);
 assert.deepEqual(trailEnd,[11.70,9.15]);
 for(const u of [11.35,11.7,12.05]){
  const toe=districtToWorld(model,u,9.65),soil=districtTerrainHeightAt(...toe,heightAt)-model.y-.019;
  assert(soil>.018&&soil<.025);
  const end=districtToWorld(model,u,trailEnd[1]),grade=districtTerrainHeightAt(...end,heightAt)+.012;
  const deck=districtFloorAt(school,model,...end,-Infinity);
  assert(deck>=grade&&deck-grade<.009,'school dirt extends to the exposed part of the ramp');
 }
 const stairs=checkRoute(school,[[0,13],[0,.36]],{name:'school steps',expected:110});
 for(const y of [.15,.30,.45,.60])assert(stairs.some(v=>Math.abs(v-y)<.004));
 checkRoute(school,[[11.70,10.35],[11.70,.18],[0,.18]],{name:'school ramp and gallery',expected:390,maxRise:.13});
 for(const x of [-7.10,0,7.10])checkRoute(school,[[x,.36],[x,-1.18],[x,-5.95]],{name:'school center aisle '+x,expected:120,maxRise:.003});
 checkRoute(school,[[-2.75,7.40],[-7.88,7.40],[-8.30,6.55]],{name:'school bench circulation',expected:68});
});
test('haat: street ramp, cross-aisles, end steps and exterior circuit remain open',()=>{
 checkRoute(haat,[[9.30,-5.50],[1.05,-5.50],[1.05,-4.52],[0,-3.60],[0,0]],{name:'market ramp and arrival',expected:195,maxRise:.10});
 const market=records.get(haat.id),trailEnd=haat.paths[0].points.at(-1);
 assert.deepEqual(trailEnd,[7.98,-5.52]);
 for(const v of [-5.72,-5.52,-5.32]){
  const start=districtToWorld(market,8.83,v),hidden=districtTerrainHeightAt(...start,heightAt)-market.y-.012;
  assert(hidden>.040&&hidden<.060,'ramp foot should embed into grade instead of leaving a visible curb');
  const end=districtToWorld(market,trailEnd[0],v);
  const grade=districtTerrainHeightAt(...end,heightAt)+.012,deck=districtFloorAt(haat,market,...end,-Infinity);
  assert(deck>=grade&&deck-grade<.009,'dirt approach ends just beyond the eased ramp join');
 }
 const walk=checkRoute(haat,[[-14.35,0],[-12,0],[12,0],[14.35,0]],{name:'market long aisle and both steps',expected:500});
 for(const y of [.12,.24,.36,.48])assert(walk.some(v=>Math.abs(v-y)<.003));
 checkRoute(haat,[[0,0],[0,6.0]],{name:'market cross-aisle and canal stair',expected:90});
 for(const x of [-11.83,11.83])checkRoute(haat,[[x,6.08],[x,0]],{name:'canal-side end aisle '+x,expected:90,offsets:[-.19,0,.19]});
 checkRoute(haat,[[-14.70,-7.45],[14.70,-7.45],[14.70,7.00],[-12.8,7.00],[-14.70,4.25],[-14.70,-7.45]],{name:'market exterior loop',expected:0});
});
test('negative barriers reject wall, desk, counter and unsupported floor bypasses',()=>{
 for(const [d,obstacles] of [
  [school,[[3.55,-4.04],[-5.10,-4.40],[-7.56,4.32]]],
  [haat,[[-9,2.37],[1.85,-4.14],[4.7,4.54],[-8.9,4.54],[8.9,4.54]]]
 ]){
  const p=records.get(d.id),block=districtSolids(d,p),scene=meshes.get(d.id);
  for(const [x,z] of obstacles){
   const w=districtToWorld(p,x,z);
   assert(hits(block,...w),'runtime did not block an occupied part');
   const ray=new T.Raycaster(new T.Vector3(x,3.2,z),new T.Vector3(0,-1,0),0,2.70);
   assert(ray.intersectObject(scene,true).some(r=>r.point.y>.51&&r.point.y<2.80),'world barrier is not tied to exported art');
  }
  if(d===haat)for(const x of [-8.9,8.9])assert.equal(districtFloorAt(d,p,...districtToWorld(p,x,5.16),-Infinity),null,'old dead-end stair did not disappear from walking surfaces');
  for(const [a,b] of d===school?[[[4,1.31],[4,1.22]],[[-10.94,0],[-10.78,0]]]:[[[4.0,-4.69],[4.0,-4.63]],[[13.5,2.2],[12.2,2.2]]]){
   const y=v=>{const [x,z]=districtToWorld(p,...v),q=sampleAt(x,z);return districtFloorAt(d,p,x,z,q.surfaceHeight)??q.surfaceHeight;};
   assert(Math.abs(y(a)-y(b))>.22,'deck side became an artificial entrance');
  }
 }
});
function triangles(g,m){
 const p=g.attributes.position,a=g.index,N=a?.count??p.count,out=[];
 for(let i=0;i<N;i+=3){
  const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,a?a.getX(i+j):i+j).applyMatrix4(m));
  out.push([v,new T.Box3().setFromPoints(v)]);
 }
 return out;
}
test('haat: adjacent real seeded canopy survives without touching the exported building',()=>{
 const p=records.get(haat.id),tree=tileAt(27,7).features.find(f=>f.id==='canopy-286-82');assert(tree);
 const group=makeScenery([tree],{x:tree.x,z:tree.z},heightAt);
 const [x,z]=districtToLocal(p,tree.x,tree.z),worldToHaat=new T.Matrix4().makeRotationY(-p.rotation).setPosition(x,-p.y,z);
 const building=[];
 meshes.get(haat.id).traverse(o=>{if(o.isMesh)building.push(...triangles(o.geometry,o.matrixWorld));});
 assert.equal(building.length,14652+1155);
 const ray=new T.Ray(),to=new T.Vector3();
 function cuts(a,b){
  for(let i=0;i<3;i++){
   ray.origin.copy(a[i]);ray.direction.subVectors(a[(i+1)%3],a[i]);
   const r=ray.direction.length();if(r<1e-8)continue;ray.direction.divideScalar(r);
   const hit=ray.intersectTriangle(...b,false,to);
   if(hit&&hit.distanceToSquared(a[i])<=r*r+1e-8)return true;
  }
  return false;
 }
 function count(dx=0,dy=0,dz=0,actual=false){
  let crossings=0;
  const offset=new T.Matrix4().makeTranslation(dx,dy,dz);
  for(const o of group.children)for(let i=0;i<o.count;i++){
   const m=new T.Matrix4();o.getMatrixAt(i,m);m.premultiply(worldToHaat).premultiply(offset);
   const t=triangles(o.geometry,m),bounds=new T.Box3();
   for(const [,b] of t)bounds.union(b);
   for(const [a,ab] of building)if(ab.intersectsBox(bounds))for(const [b,bb] of t)if(ab.intersectsBox(bb)&&(!actual||cuts(a,b)||cuts(b,a)))crossings++;
  }
  return crossings;
 }
 assert.equal(count(),0);
 assert.equal(count(.25,-.25,-.25),0,'less than 25 cm robust canopy clearance');
 assert(count(4,-2,-3,true)>100,'shift canopy into the building to prove injected intrusion is detected');
 group.userData.setFar(true);assert.equal(count(),0);group.userData.discard();
});

test('Canal rice bay is loadable in the real hall, keeps the aisle open and blocks the full containers',()=>{
 const p=records.get(haat.id), mesh=meshes.get(haat.id), bodies=districtSolids(haat,p), corner=mesh.children.find(n=>n.name.startsWith('08'));
 assert(corner?.isMesh && corner.geometry.index.count/3===1155);
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 for(const [x,z,min,max] of [[-5.84,1.52,1.065,1.080],[-5.70,1.52,1.11,1.125],[-6.35,1.58,.59,.62],[-4.67,1.46,.55,.58]]){
  ray.set(new T.Vector3(x,2,z),down);
  const hit=ray.intersectObject(corner)[0];assert(hit && hit.point.y>=min && hit.point.y<=max,JSON.stringify({x,z,min,max,hit:hit?.point.y}));
  assert(hits(bodies,...districtToWorld(p,x,z),0),'solid must match real prop');
 }
 const route=checkRoute(haat,[[9.30,-5.50],[1.1,-5.50],[1.1,-4.50],[0,-3.6],[0,.05],[-5.7,.50],[-8.3,.05],[-12.1,0]],{name:'street ramp to rice corner and west exit',offsets:[-.13,0,.13],width:.24,expected:480,maxRise:.10});
 assert(route.length>480);
});
