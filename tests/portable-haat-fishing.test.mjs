import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as w from '../src/world.mjs';
import {DISTRICTS,districtToLocal} from '../src/districts.mjs';
import {FISHING_MARGIN_NAME,haatFishingMargin,haatFishingMarginMesh,fishingRouteClearance} from '../src/haat-fishing-margin.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';

const [tx,tz,L]=[27,7,250],ox=tx*L,oz=tz*L;
const hall=DISTRICTS[1],features=w.tileAt(tx,tz).features,water=w.WORLD.waterLevel;
const cli=fileURLToPath(new URL('../tools/export-world.mjs',import.meta.url));
function open(bytes){
 assert.equal(bytes.toString('ascii',0,4),'glTF');
 assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
 const n=bytes.readUInt32LE(12),g=JSON.parse(bytes.toString('utf8',20,20+n)),bin=bytes.subarray(28+n);
 assert.equal(bytes.readUInt32LE(24+n),0x004e4942);
 const accessor=index=>{
  const a=g.accessors[index],v=g.bufferViews[a.bufferView],offset=(v.byteOffset??0)+(a.byteOffset??0),
   Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType],
   size=a.count*{SCALAR:1,VEC3:3,VEC4:4}[a.type]*Type.BYTES_PER_ELEMENT;
  assert(size<=v.byteLength&&offset+size<=bin.length);
  return new Type(Uint8Array.from(bin.subarray(offset,offset+size)).buffer);
 };
 const node=name=>{
  const entries=g.nodes.filter(v=>v.name===name);assert.equal(entries.length,1,name+' must appear exactly once');return entries[0];
 };
 return {g,accessor,node};
}
function nativeGround(){
 const grid=w.terrainGridAt(tx,tz,32),out=[];
 for(const z of grid.zs)for(const x of grid.xs)out.push(x-ox,grid.refined?grid.heightAt(x,z):w.sampleAt(x,z).height,z-oz);
 const pos=Float32Array.from(out);
 return {pos,ground:terrainTriangleSampler(pos,grid.xs.length,ox,oz)};
}
function parseTerrain(out,n){
 const p=out.g.meshes[out.node('Terrain').mesh].primitives[0],a=out.accessor(p.attributes.POSITION),indices=out.accessor(p.indices),side=w.terrainGridAt(tx,tz,n).xs.length;
 for(let z=0,k=0;z<a.length/3/side-1;z++)for(let x=0;x<side-1;x++,k+=6){
  const v=z*side+x;assert.deepEqual(Array.from(indices.subarray(k,k+6)),[v,v+side,v+1,v+1,v+side,v+side+1]);
 }
 return {pos:a,ground:terrainTriangleSampler(a,side,ox,oz)};
}
const placement=p=>[p.x,p.z,p.species];
test('the ordinary CLI cold export contains its native fishing art at 32 and no unsafe reseeding on other terrain detail',()=>{
 const dir=mkdtempSync(join(tmpdir(),'vil-haat-fishing-'));
 try{
  const base=nativeGround(),native=haatFishingMargin(base.ground,w.sampleAt,features,water),nativeRoots=native.roots.map(placement);
  assert.equal(native.roots.length,194);
  for(const n of [32,16,64]){
   const dst=join(dir,String(n));
   execFileSync(process.execPath,[cli,'--out',dst,'--segments',String(n),'--tile','27,7','--tile','27,8']);
   const out=open(readFileSync(join(dst,'tiles/27-7.glb'))),object=out.node(FISHING_MARGIN_NAME);
   const terrain=parseTerrain(out,n);
   if(n===32)assert.deepEqual(terrain.pos,base.pos);
   const result=haatFishingMargin(terrain.ground,w.sampleAt,features,water,base.ground),
    allowed=native.roots.filter(p=>terrain.ground(p.x,p.z)>=water+.08);
   assert.deepEqual(result.roots.map(placement),allowed.map(placement));
   assert.equal(result.roots.length,n===64?188:194);
   assert.deepEqual(result.solids,native.solids);
   const nativeMesh=haatFishingMarginMesh(T,n===32?native:result),geometry=nativeMesh.mesh.geometry;
   const parts=out.g.meshes[object.mesh].primitives;
   assert.equal(parts.length,2);
   const tile=out.node('Tile_27_7');assert.deepEqual(tile.translation,[ox,0,oz]);
   assert(out.g.nodes[tile.children.find(i=>out.g.nodes[i].name==='Village assets')].children.includes(out.g.nodes.indexOf(object)));
   assert.deepEqual(object,{name:FISHING_MARGIN_NAME,mesh:object.mesh});
   const apron=result.groups['worked apron'].count*3;
   const take=(a,b,k,step)=>geometry.getAttribute(a).array.slice(b*step,k*step);
   let firstVertex=0;
   for(const [i,p] of parts.entries()){
    const start=i?apron:0,end=i?geometry.index.count:apron,indices=geometry.index.array.slice(start,end);
    const lastVertex=Math.max(...indices)+1;
    assert.deepEqual(out.accessor(p.indices),indices.map(v=>v-firstVertex));
    for(const [name,k,width] of [['position','POSITION',3],['normal','NORMAL',3],['color','COLOR_0',4]])
     assert.deepEqual(out.accessor(p.attributes[k]),take(name,firstVertex,lastVertex,width));
    firstVertex=lastVertex;
    const color=out.g.accessors[p.attributes.COLOR_0],mat=out.g.materials[p.material];
    assert.equal(color.componentType,5126);assert.equal(color.type,'VEC4');
    assert.equal(mat.alphaMode??'OPAQUE',i?'OPAQUE':'BLEND');assert.equal(mat.doubleSided,true);
    assert.deepEqual(mat.pbrMetallicRoughness,{baseColorFactor:[1,1,1,1],roughnessFactor:.9,metallicFactor:0});
    const alpha=out.accessor(p.attributes.COLOR_0).filter((_,j)=>j%4===3);
    if(i)assert(alpha.every(a=>a===1));
    else assert(alpha.includes(0)&&alpha.includes(1)&&alpha.some(a=>a>0&&a<1));
   }
   for(const p of result.roots){
    assert.equal(terrain.ground(p.x,p.z),p.y);assert(p.y-p.base>.04499&&p.y-p.base<.04501);
   }
   const coords=geometry.getAttribute('position').array;
   for(let i=0;i<coords.length;i+=3){
    const x=coords[i]+ox,y=coords[i+1],z=coords[i+2]+oz,s=w.sampleAt(x,z);
    assert(y>water&&s.kind!=='water'&&s.roadDistance>1.85);
    assert(fishingRouteClearance(...districtToLocal(hall,x,z))>.98);
   }
   for(let i=0;i<apron;i+=3){
    const [A,B,C]=[0,1,2].map(k=>coords.slice(geometry.index.array[i+k]*3,geometry.index.array[i+k]*3+3));
    for(let a=0;a<=4;a++)for(let b=0;b<=4-a;b++){
     const x=ox+A[0]+(B[0]-A[0])*a/4+(C[0]-A[0])*b/4,
      y=A[1]+(B[1]-A[1])*a/4+(C[1]-A[1])*b/4,
      z=oz+A[2]+(B[2]-A[2])*a/4+(C[2]-A[2])*b/4;
     const gap=y-terrain.ground(x,z);assert(gap>.0079&&gap<.0201);
     assert(y>water+.4&&w.sampleAt(x,z).waterDistance>.4);
    }
   }
   for(const p of result.contacts.filter(q=>q.type==='trap'))assert(p.gap>=-.013&&p.gap<=.003);
   const neighbor=open(readFileSync(join(dst,'tiles/27-8.glb')));
   assert(!neighbor.g.nodes.some(q=>q.name===FISHING_MARGIN_NAME));
   nativeMesh.dispose();
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('portable work margin fails closed under a deliberate submerged export grade',()=>{
 const base=nativeGround(),a=haatFishingMargin(()=>water-.1,w.sampleAt,features,water,base.ground);
 assert.equal(a.indices.length,0);assert.equal(a.roots.length,0);assert.equal(a.solids.length,0);
});
