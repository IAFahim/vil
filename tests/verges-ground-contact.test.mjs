import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{url:three,shortCircuit:true}:n(s,c);}});
const T=await import(three),{GLTFLoader}=await import('../vendor/three-0.180.0/loaders/GLTFLoader.js');
const {floraKits,verges}=await import('../src/verges.mjs');
const {terrainGridAt,tileAt}=await import('../src/world.mjs');
const {terrainTriangleSampler}=await import('../src/haat-south-terrain.mjs');

function witness(tx,tz){
 const g=terrainGridAt(tx,tz,32),x0=tx*250,z0=tz*250,w=g.xs.length,p=[],index=[];
 for(let iz=0;iz<g.zs.length;iz++)for(let ix=0;ix<w;ix++){
  const x=g.xs[ix],z=g.zs[iz];p.push(x-x0,g.heightAt(x,z),z-z0);
  if(iz&&ix){const d=iz*w+ix,a=d-w-1;index.push(a,d-1,d-w,d-w,d-1,d);}
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(p,3));geom.setIndex(index);
 const m=new T.Mesh(geom,new T.MeshBasicMaterial());m.position.set(x0,0,z0);m.updateMatrixWorld(true);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 const heights=terrainTriangleSampler(geom.attributes.position.array,w,x0,z0);
 return {x0,z0,heights,groundAt(x,z){ray.ray.origin.set(x,45,z);return ray.intersectObject(m)[0]?.point.y;},drop(){geom.dispose();m.material.dispose();}};
}
test('seeded verge roots meet actual native terrain faces without relayout or geometry growth',async()=>{
 const load=GLTFLoader.prototype.loadAsync,os=globalThis.self,oi=globalThis.createImageBitmap;
 GLTFLoader.prototype.loadAsync=async function(url){const data=await readFile(new URL(url));return this.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');};
 globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}});
 try{await floraKits();}
 finally{GLTFLoader.prototype.loadAsync=load;if(os===undefined)delete globalThis.self;else globalThis.self=os;if(oi===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=oi;}
 const a=new T.Matrix4(),b=new T.Matrix4();
 for(const [tx,tz] of [[27,19],[28,19],[28,20],[7,25]]){
  const f=tileAt(tx,tz).features,w=witness(tx,tz),before=verges(tx,tz,f),after=verges(tx,tz,f,w.heights);
  const result={tile:[tx,tz],clumps:0,nativePlants:0,oldGap:0,newGap:-Infinity,buried:0};
  try{
   assert.deepEqual(before.userData.trunks,after.userData.trunks);
   assert.deepEqual(before.userData.plants,after.userData.plants);
   before.userData.update(w.x0+240,w.z0+240,true);
   after.userData.update(w.x0+240,w.z0+240,true);
   assert.equal(before.children.length,after.children.length);
   for(let k=0;k<before.children.length;k++){
    const stock=before.children[k],fixed=after.children[k];
    if(stock.isLOD){assert.equal(stock.position.x,fixed.position.x);assert.equal(stock.position.z,fixed.position.z);
     const y=w.groundAt(w.x0+fixed.position.x,w.z0+fixed.position.z);
     assert(Math.abs(fixed.position.y-y)<.000002);continue;}
    assert.equal(stock.geometry,fixed.geometry);assert.equal(stock.material,fixed.material);
    assert.equal(stock.count,fixed.count);assert.equal(stock.visible,fixed.visible);
    const faces=stock.geometry.index?.count/3,clump=faces===42,plant=[180,240,320,410].includes(faces)&&stock.material.vertexColors;
    for(let i=0;i<stock.count;i++){
     stock.getMatrixAt(i,a);fixed.getMatrixAt(i,b);
     for(let q=0;q<16;q++)if(q!==13||!clump&&!plant)assert.equal(a.elements[q],b.elements[q]);
     if(!clump&&!plant)continue;
     const x=w.x0+b.elements[12],z=w.z0+b.elements[14];
     const y=w.groundAt(x,z);if(y===undefined)continue;
     if(plant)result.nativePlants++;else result.clumps++;
     result.oldGap=Math.max(result.oldGap,a.elements[13]-y);
     result.newGap=Math.max(result.newGap,b.elements[13]-y);
     result.buried=Math.min(result.buried,b.elements[13]-y);
    }
   }
  } finally{w.drop();before.userData.dispose();after.userData.dispose();}
  console.log(JSON.stringify(result));
  if(tx===28&&tz===19)assert(result.nativePlants>=7&&result.oldGap>.035,JSON.stringify(result));
  if(result.clumps||result.nativePlants)assert(result.newGap<.000006&&result.buried>-.025008,JSON.stringify(result));
 }
});
