import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const url=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(specifier,ctx,next){return specifier==='three'?{url,shortCircuit:true}:next(specifier,ctx);}});
const THREE=await import(url);
const {makeScenery}=await import('../src/scenery.mjs');
const W=await import('../src/world.mjs');
const NET=await import('../src/world-network.mjs');
const tile=W.tileAt(11,9),o=tile.origin,f=tile.features.find(k=>k.id==='west-levy-78-1');
const {xs,zs}=W.terrainGridAt(11,9,32),verts=[],indices=[];
for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){verts.push(xs[i]-o.x,W.sampleAt(xs[i],zs[j]).height,zs[j]-o.z);if(i&&j){let d=j*xs.length+i;indices.push(d-xs.length-1,d-1,d-xs.length,d-xs.length,d-1,d);}}
const ground=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(verts,3)).setIndex(indices),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));ground.updateMatrixWorld(true);
const matrix=(b,i)=>{const m=new THREE.Matrix4();b.getMatrixAt(i,m);return m;};
const getbox=s=>s.children.find(o=>o.userData.shape==='box');
const terrainRay=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0)),canopyRay=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,1,0));
function witness(src){
 const arr=getbox(src);assert.equal(arr.count,12);
 const top=new THREE.Mesh(arr.geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));top.matrixAutoUpdate=false;top.matrix.copy(matrix(arr,9));top.updateMatrixWorld(true);
 const pts=[];
 for(let post of [10,11]){
  const m=matrix(arr,post),x=m.elements[12]+o.x,z=m.elements[14]+o.z;let bottom=Infinity,upper=Infinity,hiBottom=-Infinity,hiTop=-Infinity,wet=Infinity,road=Infinity;
  for(let n=0;n<=12;n++)for(let j=0;j<=12;j++){
   const low=new THREE.Vector3(n/12-.5,-.5,j/12-.5).applyMatrix4(m),high=new THREE.Vector3(n/12-.5,.5,j/12-.5).applyMatrix4(m);
   terrainRay.ray.origin.set(low.x,50,low.z);canopyRay.ray.origin.set(high.x,3.6,high.z);
   const g=terrainRay.intersectObject(ground,false)[0].point.y,r=canopyRay.intersectObject(top,false)[0].point.y;
   bottom=Math.min(bottom,low.y-g);hiBottom=Math.max(hiBottom,low.y-g);upper=Math.min(upper,r-high.y);hiTop=Math.max(hiTop,r-high.y);
   wet=Math.min(wet,NET.wetAt(low.x+o.x,low.z+o.z).d);road=Math.min(road,NET.nearestRoad(low.x+o.x,low.z+o.z).d);
  }
  pts.push({x,z,bottom,hiBottom,upper,hiTop,wet,road});
 }
 return pts;
}
test('West Levee awning posts actually contact the triangulated grade and canopy',()=>{
 const s=makeScenery([f],o,W.heightAt),w=witness(s);
 console.log('CONTACT '+JSON.stringify(w));
 assert(w.every(p=>p.hiBottom<=-.014&&p.bottom>=-.04),'air beneath the post');
 assert(w.every(p=>p.hiTop<=-.005&&p.upper>=-.05),'air beneath the awning or visible protrusion');
 assert(w.every(p=>p.road>8.9&&p.wet>71.9));
 assert.equal(s.userData.colliders.length,3);
 const c=s.userData.colliders.filter(o=>o.w===.12&&o.d===.12);
 assert(c.length===2&&c.every((v,i)=>Math.hypot(v.x-w[i].x,v.z-w[i].z)<.00002));
 const unchanged=makeScenery([f],o,W.heightAt,{westLevyAwning:false}),off=witness(unchanged);
 assert(off.every(p=>p.bottom>.26&&p.upper>.04),'fault control must reproduce the original');
 const a=getbox(s),b=getbox(unchanged);
 assert.equal(a.count,b.count);assert.strictEqual(a.geometry,b.geometry);assert.strictEqual(a.material,b.material);
 assert.deepEqual(a.instanceColor.array,b.instanceColor.array);
 for(let i=0;i<a.instanceMatrix.array.length;i++)if(![10*16+5,10*16+13,11*16+5,11*16+13].includes(i))assert.equal(a.instanceMatrix.array[i],b.instanceMatrix.array[i]);
 const near=tile.features.find(x=>x.id==='west-levy-79-0');assert(near);const v=makeScenery([near],o,W.heightAt);assert.equal(v.userData.colliders.length,1);
});
