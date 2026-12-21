import test from 'node:test';
import assert from 'node:assert/strict';
import * as w from '../src/world.mjs';
import {buildTile} from '../tools/export-world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
const L=w.WORLD.tileSize;
const quietMat=new T.MeshBasicMaterial({side:T.DoubleSide});
function open(bytes){
 assert.equal(bytes.readUInt32LE(0),0x46546c67);
 const len=bytes.readUInt32LE(12),g=JSON.parse(bytes.toString('utf8',20,20+len)),bin=bytes.subarray(28+len);
 return {g,read(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],o=(v.byteOffset??0)+(a.byteOffset??0);
  const k={VEC3:3,VEC4:4,VEC2:2,SCALAR:1}[a.type],K={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  assert(k&&K);return new K(Uint8Array.from(bin.subarray(o,o+a.count*k*K.BYTES_PER_ELEMENT)).buffer);}};
}
const cache=new Map();
const tile=(x,z,seg=32)=>{const key=x+','+z+','+seg;if(!cache.has(key))cache.set(key,open(buildTile(w,x,z,{segments:seg}).bytes));return cache.get(key);};
const mesh=(t,id)=>{const n=t.g.nodes.find(v=>v.name===id);assert(n,id);const p=t.g.meshes[n.mesh].primitives[0];return {n,p,xyz:t.read(p.attributes.POSITION),idx:t.read(p.indices)};};
const terrainCache=new Map();
function terrain(x,z,seg,ray){
 const a=Math.floor(x/L),b=Math.floor(z/L),key=a+','+b+','+seg;
 if(!terrainCache.has(key)){
  const m=mesh(tile(a,b,seg),'Terrain'),n=w.terrainGridAt(a,b,seg).xs.length;
  assert.deepEqual([...m.idx.slice(0,6)],[0,n,1,1,n,n+1]);
  const t=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(m.xyz,3)).setIndex(new T.BufferAttribute(m.idx,1)),quietMat);
  t.position.set(a*L,0,b*L);t.updateMatrixWorld(true);
  terrainCache.set(key,{t,sample:terrainTriangleSampler(m.xyz,n,a*L,b*L)});
 }
 const {t,sample}=terrainCache.get(key);
 ray.ray.origin.set(x,80,z);const g=ray.intersectObject(t,false)[0]?.point.y;
 assert(Math.abs(g-sample(x,z))<.000015,'decoded raw triangle equals piecewise surface');
 return {owner:key,ground:g};
}
function posts(x,z,id,seg=32){
 const t=tile(x,z,seg),m=mesh(t,id),src=t.g.meshes.find(i=>i.name===m.n.extras.kind).primitives[0],
 orig=t.read(src.attributes.POSITION),n=m.n,
 f=w.tileAt(x,z).features.find(f=>f.id===id);
 assert.deepEqual(n.translation,[f.x-x*L,f.y,f.z-z*L]);assert.deepEqual(n.rotation,[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)]);
 assert.equal(m.xyz.length/3,414);
 assert.equal(src.indices,m.p.indices);assert.equal(src.attributes.NORMAL,m.p.attributes.NORMAL);assert.equal(src.attributes.COLOR_0,m.p.attributes.COLOR_0);assert.equal(src.material,m.p.material);
 const M=new T.Matrix4().compose(new T.Vector3(n.translation[0]+x*L,n.translation[1],n.translation[2]+z*L),new T.Quaternion(...n.rotation),new T.Vector3(...n.scale));
 const ro=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(m.xyz.slice((414-144)*3,(414-108)*3),3)),quietMat);
 ro.matrixAutoUpdate=false;ro.matrix.copy(M);ro.updateMatrixWorld(true);
 const ceilRay=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0)),down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0)),results=[];
 for(let k=0;k<m.xyz.length;k++){
  if(k<108&&k%3===1&&orig[k]===0)continue; // Previously-existing masonry fitting is independent.
  if(k>=(414-108)*3&&k<(414-36)*3&&k%3===1&&orig[k]===0)continue;
  assert.equal(m.xyz[k],orig[k],id+' moved a protected roof, door, or lateral coordinate');
 }
 for(let i=0;i<2;i++){
  const start=(414-108+i*36)*3,part=m.xyz.slice(start,start+108),coords=[...part];
  const p=coords.filter((v,i)=>i%3===0),q=coords.filter((v,i)=>i%3===1),r=coords.filter((v,i)=>i%3===2),
   a=Math.min(...p),b=Math.max(...p),c=Math.min(...r),d=Math.max(...r),Y=Math.min(...q),high=Math.max(...q);
  assert.equal(high,Math.fround(2.66));
  const gaps=[],roof=[],before=[],owners=new Set(),road=[],wet=[];
  for(let j=0;j<=8;j++)for(let k=0;k<=8;k++){
   const u=T.MathUtils.lerp(a,b,j/8),v=T.MathUtils.lerp(c,d,k/8),g=new T.Vector3(u,Y,v).applyMatrix4(M),p=new T.Vector3(u,high,v).applyMatrix4(M),
    {owner,ground}=terrain(g.x,g.z,seg,down);
   ceilRay.ray.origin.set(p.x,p.y-.5,p.z);const tops=ceilRay.intersectObject(ro,false);
   assert(tops.length>=2,'must hit both sides of exact canopy');
   assert(tops.at(-1).point.y-p.y>.07,'post must never pierce the roof');
   gaps.push(g.y-ground);before.push(f.y-ground);roof.push(tops[0].point.y-p.y);owners.add(owner);
   const sample=w.sampleAt(g.x,g.z);road.push(sample.roadDistance);wet.push(sample.waterDistance);
  }
  results.push({old:[Math.min(...before),Math.max(...before)],floor:[Math.min(...gaps),Math.max(...gaps)],
   roof:[Math.min(...roof),Math.max(...roof)],road:Math.min(...road),wet:Math.min(...wet),owners:[...owners],localBase:Y,posOffset:start,triangles:part.length/9});
 }
 return results;
}
const critical=[[28,32,'bazaar-spine-246-0'],[28,24,'local-ew-5-1-157-1']];
for(const [x,z,id] of critical)test(id+' two portable posts seat in actual GLB terrain and preserve every other vertex',()=>{
 const rows=posts(x,z,id);
 console.log('COLD AWNING '+JSON.stringify({id,seg:32,rows}));
 assert(rows.some(r=>r.old[0]>.12),'stock positive clearance is a real failure');
 assert(rows.every(r=>r.floor[1]<-.017&&r.floor[0]>-.265),'actual decoded post still floating or buried too deep');
 assert(rows.every(r=>r.roof[1]<-.006&&r.roof[0]>-.018),'roof connection must stay exact');
 assert(rows.every(r=>r.road>1.7&&r.wet>=2&&r.triangles===12));
});
test('real GLB tile seam and already seated witness are safe exclusions',()=>{
 const seam=posts(52,5,'union-ew-1-400-1'),safe=posts(21,2,'local-ew-0-1-66-0');
 assert.deepEqual(seam.map(r=>r.owners.flat()),[['52,5,32'],['53,5,32']]);
 assert([...seam,...safe].every(r=>r.localBase===0));
 console.log('SEAM CONTROL '+JSON.stringify(seam));
});
test('third selected release-resolution candidate retains roof seating',()=>{
 const id='bazaar-spine-26-1',rows=posts(27,2,id);
 console.log('COLD AWNING '+JSON.stringify({id,seg:32,rows}));
 assert(rows.some(r=>r.old[0]>.12));
 assert(rows.every(r=>r.floor[1]<-.017&&r.roof[1]<-.006));
});
test('same actual pair holds terrain and canopy contact on alternate 16/17/64 grids',()=>{
 for(const [x,z,id] of critical)for(const seg of [16,17,64]){
  const rows=posts(x,z,id,seg);
  console.log('COLD AWNING ALT '+JSON.stringify({id,seg,rows}));
  assert(rows.every(r=>r.floor[1]<-.017&&r.roof[1]<-.006));
 }
});
