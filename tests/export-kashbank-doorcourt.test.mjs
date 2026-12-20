import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {buildTile} from '../tools/export-world.mjs';
import * as W from '../src/world.mjs';
import {doorCourtMesh,doorWalk,doorWorld} from '../src/kashbank-doorcourt.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
const file=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{url:file,shortCircuit:true}:n(s,c);}});
const T=await import(file),{makeScenery}=await import('../src/scenery.mjs');
import {districtTerrainHeightAt} from '../src/districts.mjs';
const [tx,tz]=[7,25],tile=W.tileAt(tx,tz),f=tile.features.find(f=>f.id==='west-levy-202-0'),host=f.id,name=f.id+'-sorting-court';
function parse(bytes){
 const n=bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,20+n)),bin=bytes.subarray(28+n);
 const arr=i=>{const a=g.accessors[i],b=g.bufferViews[a.bufferView],C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType],c={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];return new C(bin.buffer,bin.byteOffset+b.byteOffset+(a.byteOffset??0),a.count*c);};
 const mesh=n=>g.meshes[n.mesh].primitives[0];
 return {g,arr,mesh};
}
const point=new T.Vector3();
function geometricChecks(model,p,g,position){
 const normal=model.arr(p.attributes.NORMAL);assert.equal(position.length,normal.length);
 assert(position.every(Number.isFinite)&&normal.every(Number.isFinite));
 const indices=model.arr(p.indices);assert(indices.every(i=>i>=0&&i<position.length/3));
 for(let i=0;i<normal.length;i+=3)assert.ok(Math.abs(Math.hypot(...normal.subarray(i,i+3))-1)<2e-6);
 return indices;
}
test('only owner 7,25 carries exact published sorting-court mesh and actual matching host, not a sidecar-only claim',()=>{
 const base=makeScenery([f],tile.origin,W.heightAt,{kashbankCourt:true});
 const native=base.getObjectByName('Kashbank rice-sorting doorstep').geometry;
 const db=parse(buildTile(W,tx,tz,{segments:32,textureSize:8}).bytes);
 assert.equal(db.g.nodes.filter(n=>n.name===name).length,1);
 const a=db.g.nodes.find(n=>n.name===name),p=db.mesh(a);
 assert.equal(a.extras.host,host);assert.equal(a.extras.renderOnly,true);assert.equal(a.extras.collision,undefined);
 assert.deepEqual(a.translation,[f.x-tx*250,f.y,f.z-tz*250]);assert.deepEqual(a.rotation,[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)]);
 assert.strictEqual(db.g.nodes.find(n=>n.name==='Tile_7_25').translation[0],1750);
 for(const [k,j] of [['POSITION','position'],['NORMAL','normal'],['COLOR_0','color']])assert.deepEqual(db.arr(p.attributes[k]),native.getAttribute(j).array,k+' must be byte-identical to native float attributes');
 assert.deepEqual(db.arr(p.indices),native.index.array);
 assert.equal(db.g.materials[p.material].doubleSided,true);
 assert.equal(db.g.materials[p.material].pbrMetallicRoughness.roughnessFactor,.97);
 const grip=db.g.nodes.find(n=>n.name===host),q=db.mesh(grip),actual=db.arr(q.attributes.POSITION);
 assert.deepEqual(grip.translation,a.translation);assert.deepEqual(grip.rotation,a.rotation);assert.equal(grip.scale,undefined);
 const b=base.children.find(m=>m.userData.shape==='box'),matrix=new T.Matrix4(),inverse=new T.Matrix4().fromArray(base.getObjectByName('Kashbank rice-sorting doorstep').matrix.elements).invert();
 const single=b.geometry.getAttribute('position');
 let ptr=0,maxError=0;
 for(let i=0;i<b.count;i++){b.getMatrixAt(i,matrix);for(let j=0;j<single.count;j++){
  point.fromBufferAttribute(single,j).applyMatrix4(matrix).applyMatrix4(inverse);
  maxError=Math.max(maxError,Math.hypot(point.x-actual[ptr++],point.y-actual[ptr++],point.z-actual[ptr++]));
 }}
 const gable=base.getObjectByName('Procedural roof end walls').geometry.getAttribute('position');
 for(let j=0;j<gable.count;j++){
  point.fromBufferAttribute(gable,j).applyMatrix4(inverse);
  maxError=Math.max(maxError,Math.hypot(point.x-actual[ptr++],point.y-actual[ptr++],point.z-actual[ptr++]));
 }
 assert.equal(ptr,actual.length);assert.ok(maxError<.000028,{maxError});
 geometricChecks(db,p,db.g,db.arr(p.attributes.POSITION));geometricChecks(db,q,db.g,db.arr(q.attributes.POSITION));
 console.log(JSON.stringify({exactRenderVertices:native.attributes.position.count,triangles:native.index.count/3,hostWorldProofM:maxError}));
 base.userData.discard();
});
test('all three quality settings retain connected support over independently sampled GLB terrain',()=>{
 for(const segments of [16,32,64]){
  const db=parse(buildTile(W,tx,tz,{segments,textureSize:8}).bytes),n=db.g.nodes.find(v=>v.name===name),p=db.mesh(n),a=db.arr(p.attributes.POSITION);
  const land=db.mesh(db.g.nodes.find(v=>v.name==='Terrain')),terrain=terrainTriangleSampler(db.arr(land.attributes.POSITION),segments+1,tx*250,tz*250);
  const expected=doorCourtMesh((x,z)=>districtTerrainHeightAt(x,z,W.heightAt,{segments,tileSize:W.WORLD.tileSize}));
  assert.deepEqual(a,Float32Array.from(expected.positions));
  assert.equal(geometricChecks(db,p,db.g,a).length,1798*3);
  const route=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(a,3)).setIndex(new T.BufferAttribute(db.arr(p.indices),1)),new T.MeshBasicMaterial({side:T.DoubleSide}));
  route.position.set(tx*250+n.translation[0],n.translation[1],tz*250+n.translation[2]);route.quaternion.fromArray(n.rotation);route.updateMatrixWorld();
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));let min=Infinity,max=0,nr=0;
  for(let leg=1;leg<doorWalk.length;leg++)for(let i=0;i<=15;i++){
   const f0=doorWalk[leg-1],t=i/15,pp=f0.map((k,j)=>k+(doorWalk[leg][j]-k)*t),[x,z]=doorWorld(pp[0],pp[1]);
   ray.ray.origin.set(x,3.20,z);const y=ray.intersectObject(route)[0]?.point.y,g=terrain(x,z);
   assert(Number.isFinite(y)&&Number.isFinite(g),JSON.stringify({segments,leg,i,x,z,y,g}));nr++;min=Math.min(min,y-g);max=Math.max(max,Math.abs(y-pp[2]));
  }
  console.log(JSON.stringify({segments,routeRayCount:nr,minLiftM:min,maxRouteShapeDeltaM:max}));
  assert.ok(min>.010&&max<.013,{segments,min,max});
  // The two outer skirts actually embed in each exported Float32 terrain surface.
  const rowCount=1+doorWalk.slice(1).reduce((n,b,i)=>n+Math.ceil(Math.hypot(b[0]-doorWalk[i][0],b[1]-doorWalk[i][1])/.30),0);
  let minBurial=Infinity,maxBurial=-Infinity;
  for(let i=0;i<rowCount;i++)for(const j of [0,6]){
   point.fromArray(a,(i*7+j)*3).applyMatrix4(route.matrixWorld);const d=terrain(point.x,point.z)-point.y;
   minBurial=Math.min(minBurial,d);maxBurial=Math.max(maxBurial,d);
  }
  assert.ok(minBurial>.01799&&maxBurial<.01801,{segments,minBurial,maxBurial});
  console.log(JSON.stringify({segments,bothEdgeSupports:rowCount*2,minBurial,maxBurial}));
  route.geometry.dispose();route.material.dispose();
 }
});

test('render art has no includeHero gate, and mismatched or duplicate owner data cannot fabricate a portable court',()=>{
 const at=(opts,api=W)=>parse(buildTile(api,tx,tz,opts).bytes).g.nodes;
 assert.equal(at({segments:16,textureSize:8,includeHero:false}).filter(o=>o.name===name).length,1);
 const mocked=replacement=>({...W,tileAt:(x,z)=>{
  const t=W.tileAt(x,z);return {...t,features:t.features.flatMap(o=>o.id===host?replacement(o):[o])};
 }});
 const x=mocked(o=>[{...o,x:o.x+.41}]),dup=mocked(o=>[o,{...o}]);
 assert.equal(at({segments:16,textureSize:8},x).filter(o=>o.name===name).length,0);
 assert.throws(()=>at({segments:16,textureSize:8},dup),/Duplicate Kashbank sorting-court host/);
});
