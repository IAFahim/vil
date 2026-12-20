import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildTile,selectTiles} from '../tools/export-world.mjs';
import {BACKCOUNTRY_TILES,backcountryData,backcountryMesh} from '../src/haat-backcountry.mjs';
import * as world from '../src/world.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {checkTerrainSeam} from '../tools/verify-world.mjs';
const LABEL='Haat inland orchard and work yards';
const HASH=(bytes)=>createHash('sha256').update(bytes).digest('hex');
const sameBytes=(a,b)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength));
const tri={VEC3:3,VEC4:4,VEC2:2,SCALAR:1};
export function parse(b){
 assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const len=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+len)),bin=b.subarray(28+len);assert.equal(b.readUInt32LE(20+len),bin.length);
 function access(id){
  const acc=g.accessors[id],bv=g.bufferViews[acc.bufferView],off=(bv.byteOffset??0)+(acc.byteOffset??0);
  const A={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[acc.componentType];
  assert.equal((bin.byteOffset+off)%A.BYTES_PER_ELEMENT,0);assert(acc.count*tri[acc.type]*A.BYTES_PER_ELEMENT<=bv.byteLength);
  return new A(bin.buffer,bin.byteOffset+off,acc.count*tri[acc.type]);
 }
 function crop(name){
  const i=g.nodes.findIndex(n=>n.name===name);if(i<0)return null;
  const node=g.nodes[i];const p=g.meshes[node.mesh].primitives[0];return {node,p,index:access(p.indices),pos:access(p.attributes.POSITION),
   color:p.attributes.COLOR_0!==undefined?access(p.attributes.COLOR_0):null,nor:access(p.attributes.NORMAL),mat:g.materials[p.material],owner:g.nodes.find(x=>x.children?.includes(i))};
 }
 return {g,access,crop};
}
const memo=new Map();
const tile=(x,z,n=32)=>{const id=x+','+z+','+n;if(!memo.has(id))memo.set(id,buildTile(world,x,z,{segments:n,textureSize:12}));return memo.get(id);};
function sampler(x,z,n){
 const grid=world.terrainGridAt(x,z,n),p=[];
 for(const zz of grid.zs)for(const xx of grid.xs)p.push(xx-x*250,grid.refined?grid.heightAt(xx,zz):world.sampleAt(xx,zz).height,zz-z*250);
 return terrainTriangleSampler(Float32Array.from(p),grid.xs.length,x*250,z*250);
}
function exportedGround(r,n){
 const {pos}=parse(r.bytes).crop('Terrain');return terrainTriangleSampler(pos,(r.tile.groundGrid?.[0]??n+1),r.tile.origin[0],r.tile.origin[2]);
}
function browser(x,z){
 const key=x+','+z,g=sampler(x,z,32),d=backcountryData(key,g,world.sampleAt,world.tileAt(x,z).features),mesh=backcountryMesh(T,d);return {d,mesh,g};
}
function exactBoundary(r,side){
 const tile=r.tile,origin=tile.origin,[nc,nr]=tile.groundGrid??[33,33];
 const {pos,nor}=parse(r.bytes).crop('Terrain');
 return Buffer.from(Float32Array.from(Array.from({length:side==='east'||side==='west'?nr:nc},(_,k)=>{
  const i=side==='east'?k*nc+nc-1:side==='west'?k*nc:side==='north'?k:(nr-1)*nc+k;
  return [...pos.slice(i*3,i*3+3).map((v,j)=>v+origin[j]),...nor.slice(i*3,i*3+3)];
 }).flat()).buffer);
}
function flags(x,z){return BACKCOUNTRY_TILES.includes(x+','+z);}
const footprint=(x,z,d)=>d.solids.map(({x:X,z:Z,...r})=>({x:X-x*250,z:Z-z*250,...r}));
test('exact browser three.js geometry/linear colour/normals exist in both normal portable owner GLBs',()=>{
 for(const key of BACKCOUNTRY_TILES){
  const [x,z]=key.split(',').map(Number), reference=browser(x,z), k=tile(x,z), gltf=parse(k.bytes), out=gltf.crop(LABEL);
  assert(out,'portable export omits the browser orchard/workyard mesh: '+key);
  const m=reference.mesh.mesh.geometry;
  assert(sameBytes(out.pos,m.attributes.position.array));assert(sameBytes(out.nor,m.attributes.normal.array));
  assert(sameBytes(out.color,m.attributes.color.array));assert(out.index.every((i,n)=>i===n));
  assert.equal(out.index.length/3,reference.d.triangles);
  assert.deepEqual(out.mat.pbrMetallicRoughness,{baseColorFactor:[1,1,1,1],roughnessFactor:.93,metallicFactor:0});
  assert.equal(out.mat.doubleSided,true);
  assert.equal(out.owner.name,'Village assets');
  assert(!out.node.translation&&!out.node.rotation&&!out.node.scale);
  assert.deepEqual(gltf.g.nodes.find(n=>n.name==='Tile_'+x+'_'+z).translation,[x*250,0,z*250]);
  assert.deepEqual(out.node.extras.localSolidFootprints,footprint(x,z,reference.d));
  for(const a of [0,2]){const attr=gltf.g.accessors[out.p.attributes.POSITION];assert(attr.min[a]>2&&attr.max[a]<248,'procedural art unexpectedly touches tile seams');}
  for(let i=0;i<out.nor.length;i+=3)assert(Math.abs(Math.hypot(out.nor[i],out.nor[i+1],out.nor[i+2])-1)<.00001);
  reference.mesh.dispose();
 }
});
test('every default neighboring export has unchanged seam alignment; only those two owners contain orchard art',()=>{
 const cells=[[26,5],[27,5],[28,5],[26,6],[27,6],[28,6],[26,7],[27,7],[28,7],[26,8],[27,8],[28,8]];
 let seams=0;
 for(const [x,z] of cells){const r=tile(x,z),o=parse(r.bytes);assert.equal(!!o.crop(LABEL),flags(x,z));
  for(const [dx,dz,a,b] of [[1,0,'east','west'],[0,1,'south','north']])if(cells.some(p=>p[0]===x+dx&&p[1]===z+dz)){
   assert.equal(checkTerrainSeam(exactBoundary(r,a),exactBoundary(tile(x+dx,z+dz),b),0),0);
   seams++;
  }
 }
 assert.equal(seams,17);
});
test('coarse exports preserve the 32-segment browser arrangement and fit roots to the selected rendered terrain',()=>{
 for(const key of BACKCOUNTRY_TILES){
  const [x,z]=key.split(',').map(Number), b=browser(x,z);
  for(const n of [4,5,8,16,24,48,64,256]){
   const r=tile(x,z,n),s=exportedGround(r,n),o=parse(r.bytes).crop(LABEL),d=backcountryData(key,s,world.sampleAt,world.tileAt(x,z).features,b.g);
   assert(o, 'portable orchard missing at alternate quality: '+key+' '+n);
   assert.deepEqual(d.components,b.d.components);assert.deepEqual(o.node.extras.localSolidFootprints,footprint(x,z,b.d));
   assert.equal(d.triangles,b.d.triangles);assert(sameBytes(o.pos,d.position));assert(sameBytes(o.color,b.d.colors));
   // Refitting culm slopes changes a few tube coordinates by a Float32 ULP, not plant centers.
   for(let i=0;i<o.pos.length;i+=3){
    assert(Math.abs(o.pos[i]-b.d.position[i])<.0001);
    assert(Math.abs(o.pos[i+2]-b.d.position[i+2])<.0001);
   }
   if(key==='27,7'&&n===8)assert.equal(backcountryData(key,s,world.sampleAt,world.tileAt(x,z).features).components.length,73);
   d.roots.forEach(v=>{assert.ok(v.terrain>world.WORLD.waterLevel+.12,'coarse mesh buries a plant in the river');assert(Math.abs(s(v.x,v.z)-v.terrain)<1e-7);assert(v.terrain-v.base>.028&&v.terrain-v.base<.05);});
  }
  b.mesh.dispose();
 }
});
