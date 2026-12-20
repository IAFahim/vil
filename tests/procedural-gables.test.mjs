import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{url:three,shortCircuit:true}:n(s,c);}});
const T=await import(three),{makeScenery}=await import('../src/scenery.mjs');
const {gableFaces}=await import('../src/roof-gables.mjs');
const {tileAt,heightAt}=await import('../src/world.mjs');
function vertices(w,d){const half=w*.5+.38;return gableFaces(w,d,.26,2.9,half,Math.min(1.75,half*.51));}
test('gable faces are outward, reach the exact roof centreline and overlap the wall',()=>{
 for(const [w,d] of [[4.8,4.2],[8.7,6.1],[13,10]]){
  const verts=vertices(w,d);assert.equal(verts.length,54);
  for(let i=0;i<verts.length;i+=9){
   const a=new T.Vector3().fromArray(verts,i),b=new T.Vector3().fromArray(verts,i+3),c=new T.Vector3().fromArray(verts,i+6);
   assert(Math.abs(a.z)-d*.5<.004);assert(a.z===b.z&&b.z===c.z);
   assert(new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a)).z*a.z>0);
   const half=w*.5+.38,rise=Math.min(1.75,half*.51);
   for(const p of [a,b,c])assert(p.y<=3.16+rise*(1-Math.abs(p.x)/half)+1e-12);
   assert(Math.min(a.y,b.y,c.y)<.26+2.9);
  }
 }
});
test('Kashbank arrival house blocks both physical roof-gap rays using one disposable tile batch',()=>{
 const t=tileAt(7,25),f=t.features.find(f=>f.id==='west-levy-202-0');
 assert(f);
 const group=makeScenery([f],t.origin,heightAt);group.updateMatrixWorld(true);
 const seal=group.children.find(o=>o.name==='Procedural roof end walls');
 try{
  const c=Math.cos(f.rotation),s=Math.sin(f.rotation), ry=f.y+.26+Math.min(f.height*.64,5.5)+.61;
  for(const side of [1,-1]){
   const rr=new T.Raycaster(new T.Vector3(f.x+s*7*side,ry,f.z+c*7*side),new T.Vector3(-s*side,0,-c*side));
   assert.equal(rr.intersectObjects(group.children.filter(o=>o!==seal))[0],undefined,'red control: existing wall and roof do not stop this sightline');
   const hit=rr.intersectObjects(group.children)[0];
   assert(hit?.object===seal,'no sky through the rooftop gap');
   assert(Math.abs(hit.distance-(7-f.depth*.5-.003))<.00002);
  }
  assert.equal(seal.geometry.attributes.position.count,18);
  assert.equal(group.children.filter(o=>o.name==='Procedural roof end walls').length,1);
  assert.deepEqual(group.userData.colliders,[{x:f.x,z:f.z,w:f.width,d:f.depth,yaw:f.rotation}]);
 }finally{group.userData.discard();}
});

test('the authored weaving house retains its own gables without duplicate wall layers',()=>{
 const t=tileAt(49,5),host=t.features.find(f=>f.id==='union-ew-1-374-1');
 assert(host);
 const group=makeScenery([host],t.origin,heightAt);
 try{assert(!group.children.some(o=>o.name==='Procedural roof end walls'));}finally{group.userData.discard();}
});
