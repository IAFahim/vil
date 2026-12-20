import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import * as w from '../src/world.mjs';
import {eastDryingCourtData,eastDryingCourtMesh,EAST_DRYING_NAME} from '../src/east-drying-court.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {buildTile} from '../tools/export-world.mjs';

const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{shortCircuit:true,url:three}:n(s,c);}});
const T=await import(three),{verges,floraKits}=await import('../src/verges.mjs'),{GLTFLoader}=await import('../vendor/three-0.180.0/loaders/GLTFLoader.js');
const tx=45,tz=28,L=250,ox=tx*L,oz=tz*L,features=w.tileAt(tx,tz).features;
const components={5123:Uint16Array,5125:Uint32Array,5126:Float32Array},width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function open(bytes){
 assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
 const n=bytes.readUInt32LE(12),g=JSON.parse(bytes.toString('utf8',20,20+n)),bin=bytes.subarray(28+n);
 assert.equal(bytes.readUInt32LE(24+n),0x004e4942);
 const view=i=>{const v=g.bufferViews[i],off=v.byteOffset??0;assert(off+v.byteLength<=bin.length);return bin.subarray(off,off+v.byteLength);};
 const acc=i=>{const a=g.accessors[i],A=components[a.componentType],n=a.count*width[a.type],b=view(a.bufferView),off=a.byteOffset??0;
  assert(n*A.BYTES_PER_ELEMENT+off<=b.length);return new A(Uint8Array.from(b.subarray(off,off+n*A.BYTES_PER_ELEMENT)).buffer);};
 return {g,acc,view};
}
const prim=(o,node,i=0)=>o.g.meshes[node.mesh].primitives[i];
const build=(n,T=96)=>open(buildTile(w,tx,tz,{segments:n,textureSize:T}).bytes);
const land=(o,n)=>{
 const p=prim(o,o.g.nodes.find(f=>f.name==='Terrain')),a=o.acc(p.attributes.POSITION),i=o.acc(p.indices),side=w.terrainGridAt(tx,tz,n).xs.length;
 assert.deepEqual([...i.slice(0,6)],[0,side,1,1,side,side+1]);
 return terrainTriangleSampler(a,side,ox,oz);
};
const node=(g,label)=>{const a=g.nodes.filter(x=>x.name===label);assert.equal(a.length,1,label+' must appear exactly once');return a[0];};
const mangoLabel='East River drying court mango';
test('native drying court is cold-parsed from the ordinary owning tile export byte-for-byte at 32 segments',()=>{
 const e=build(32),grid=w.terrainGridAt(tx,tz,32),live=[];
 for(const z of grid.zs)for(const x of grid.xs)live.push(x-ox,grid.refined?grid.heightAt(x,z):w.sampleAt(x,z).height,z-oz);
 const nativeGround=terrainTriangleSampler(Float32Array.from(live),grid.xs.length,ox,oz);
 const terrain=prim(e,node(e.g,'Terrain'));
 assert.deepEqual(e.acc(terrain.attributes.POSITION),Float32Array.from(live));
 const a=eastDryingCourtData(nativeGround,w.sampleAt,features,w.WORLD.waterLevel),t=eastDryingCourtMesh(T,a);
 const p=prim(e,node(e.g,EAST_DRYING_NAME)),mat=e.g.materials[p.material],tree=node(e.g,mangoLabel);
 assert.deepEqual(e.acc(p.attributes.POSITION),t.mesh.geometry.getAttribute('position').array);
 assert.deepEqual(e.acc(p.attributes.NORMAL),t.mesh.geometry.getAttribute('normal').array);
 assert.deepEqual(e.acc(p.attributes.COLOR_0),t.mesh.geometry.getAttribute('color').array);
 assert.deepEqual(e.acc(p.indices),t.mesh.geometry.index.array);
 assert.equal(mat.doubleSided,true);assert.equal(mat.alphaMode??'OPAQUE','OPAQUE');
 assert.deepEqual(mat.pbrMetallicRoughness,{baseColorFactor:[1,1,1,1],roughnessFactor:.92,metallicFactor:0});
 assert.deepEqual(tree.scale,[.93,.93,.93]);
 t.dispose();
});
test('native and portable keep 152 anchored placements, and exact mango texture cutout and transform',async()=>{
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>({width:384,height:384,close(){}});
 const read=await readFile(new URL('../assets/flora/shade-tree/mango-shade.glb',import.meta.url)),source=open(read);
 const old=GLTFLoader.prototype.loadAsync;
 GLTFLoader.prototype.loadAsync=async function(url){const b=await readFile(new URL(url));return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
 try{await floraKits();}finally{GLTFLoader.prototype.loadAsync=old;}
 let roots;
 for(const n of [16,32,64]){
  const exported=build(n),g=land(exported,n),a=eastDryingCourtData(g,w.sampleAt,features,w.WORLD.waterLevel),
   t=node(exported.g,mangoLabel),p=prim(exported,node(exported.g,EAST_DRYING_NAME));
  const xz=a.roots.map(q=>[q.x,q.z,q.type]);if(roots)assert.deepEqual(xz,roots);else roots=xz;
  assert.equal(xz.length,152);assert.equal(a.shade.length,1);
  assert.equal(a.indices.length/3,8198);
  assert.deepEqual(exported.acc(p.attributes.POSITION),Float32Array.from(a.xyz));
  assert.equal(exported.g.accessors[p.attributes.COLOR_0].componentType,5126);
  for(const q of a.roots){assert.equal(q.y,g(q.x,q.z));assert(q.y-q.base>.051&&q.y-q.base<.13);}
  const [x,z,s,yaw]=a.shade[0];
  assert.deepEqual(t.translation,[x-ox,g(x,z),z-oz]);
  assert.deepEqual(t.rotation,[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]);
  assert.deepEqual(t.scale,[s,s,s]);
  if(n===32){
   const b=verges(tx,tz,features,g,a.shade),m=b.children.filter(q=>q.isLOD);
   assert.equal(m.length,1);assert.deepEqual(m[0].position.toArray(),t.translation);
   assert.deepEqual(m[0].quaternion.toArray(),t.rotation);
   assert.equal(g(x,z)+Math.fround(-.126)*s-t.translation[1]<-.117,true);
   b.userData.dispose();
  }
  assert.equal(t.children.length,2);
  for(const [i,id] of t.children.entries()){
   const q0=prim(source,source.g.nodes[i]),q1=prim(exported,exported.g.nodes[id]),m0=source.g.materials[q0.material],m1=exported.g.materials[q1.material];
   assert.deepEqual(exported.acc(q1.indices),source.acc(q0.indices));
   for(const [k,z] of Object.entries(q0.attributes))assert.deepEqual(exported.acc(q1.attributes[k]),source.acc(z));
   const image=(o,m)=>o.g.images[o.g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source];
   assert.deepEqual(exported.view(image(exported,m1).bufferView),source.view(image(source,m0).bufferView));
   assert.equal(m1.alphaMode??'OPAQUE',i?'MASK':'OPAQUE');
   assert.equal(m1.alphaCutoff??.5,m0.alphaCutoff??.5);
   assert.deepEqual(m1.pbrMetallicRoughness.roughnessFactor,m0.pbrMetallicRoughness.roughnessFactor);
  }
 }
});
