import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import * as w from '../src/world.mjs';
import {eastDryingCourtData} from '../src/east-drying-court.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';

const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,next){return s==='three'?{shortCircuit:true,url:three}:next(s,c);}});
const T=await import(three),{GLTFLoader}=await import('../vendor/three-0.180.0/loaders/GLTFLoader.js');
const {verges,floraKits}=await import('../src/verges.mjs');
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:384,height:384,close(){}});
const realLoad=GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync=async function(url){
 const bytes=await readFile(new URL(url));
 return this.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
};
try{await floraKits();}finally{GLTFLoader.prototype.loadAsync=realLoad;}
const findTree=(v,x,z,tx,tz)=>v.children.find(n=>n.isLOD&&Math.hypot(n.position.x+tx*250-x,n.position.z+tz*250-z)<.002);
function faces(lod,d){
 lod.updateMatrixWorld();
 const camera=new T.PerspectiveCamera();camera.position.copy(lod.position);camera.position.z+=d;camera.updateMatrixWorld();
 lod.update(camera);
 const visible=[];lod.traverseVisible(o=>{if(o.isMesh)visible.push(o);});
 return {visible,triangles:visible.reduce((n,m)=>n+m.geometry.index.count/3,0)};
}
test('East court shares its real near crown during walk while its bark and Survey keep independent levels',()=>{
 const tx=45,tz=28,ox=tx*250,oz=tz*250,features=w.tileAt(tx,tz).features,grid=w.terrainGridAt(tx,tz,32),coords=[];
 for(const z of grid.zs)for(const x of grid.xs)coords.push(x-ox,grid.refined?grid.heightAt(x,z):w.sampleAt(x,z).height,z-oz);
 const at=terrainTriangleSampler(Float32Array.from(coords),grid.xs.length,ox,oz),yard=eastDryingCourtData(at,w.sampleAt,features,w.WORLD.waterLevel);
 assert.equal(yard.shade.length,1);const [[x,z,size,yaw]]=yard.shade,v=verges(tx,tz,features,at,yard.shade),tree=findTree(v,x,z,tx,tz);
 assert(tree);assert.equal(tree.position.y,at(x,z));assert.deepEqual(tree.scale.toArray(),[size,size,size]);assert.equal(tree.rotation.y,yaw);
 assert.deepEqual(v.userData.trunks,[{x,z,w:.53*size,d:.53*size,yaw}]);
 const near=faces(tree,22),far=faces(tree,26);
 assert.equal(near.visible.length,2);assert.equal(far.visible.length,2);
 assert.deepEqual([near.triangles,far.triangles],[4897,4236]);
 assert.equal(far.visible[1].geometry,near.visible[1].geometry);assert.equal(far.visible[1].material,near.visible[1].material);
 assert.notEqual(far.visible[0].geometry,near.visible[0].geometry);
 // A high crown never vanishes again at an additional farther threshold.
 assert.equal(faces(tree,110).triangles,4236);
 v.userData.update(x,z,true,false);
 assert.deepEqual([faces(tree,22).triangles,faces(tree,26).triangles],[4897,1884]);
 v.userData.update(x,z,false,false);
 assert.equal(faces(tree,26).triangles,4236);
 v.userData.dispose();
});
test('the unrelated public Bazaar mango retains both original authored levels',()=>{
 const tx=28,tz=20,v=verges(tx,tz,w.tileAt(tx,tz).features),m=findTree(v,7023.8,5010.5,tx,tz);
 assert(m);assert.deepEqual([faces(m,22).triangles,faces(m,26).triangles],[4897,1884]);
 assert.deepEqual([faces(m,22).visible.length,faces(m,26).visible.length],[2,2]);
 v.userData.dispose();
});
