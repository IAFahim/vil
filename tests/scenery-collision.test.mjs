import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';

const base=new URL('../',import.meta.url),url=p=>new URL(p,base).href,three=url('vendor/three-0.180.0/build/three.module.min.js');
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(three);
const {makeScenery,library}=await import(url('src/scenery.mjs'));
const {tileAt,heightAt,sampleAt}=await import(url('src/world.mjs'));
const buf=readFileSync(new URL('assets/models/tea-stall.glb',base)),len=buf.readUInt32LE(12),g=JSON.parse(buf.subarray(20,20+len)),data=buf.subarray(28+len);
function read(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],dim={SCALAR:1,VEC3:3}[a.type],bytes={5121:1,5123:2,5125:4,5126:4}[a.componentType];
 const fn={5121:'readUInt8',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[a.componentType],out=[];
 for(let j=0;j<a.count;j++)for(let k=0;k<dim;k++)out.push(data[fn]((v.byteOffset??0)+(a.byteOffset??0)+j*(v.byteStride??dim*bytes)+k*bytes));
 return out;
}
const kit=new T.Group(),mat=new T.MeshBasicMaterial({side:T.DoubleSide});let counter;
for(const ni of g.scenes[g.scene??0].nodes){
 const n=g.nodes[ni];assert.equal(n.matrix??n.translation??n.scale??n.rotation,undefined,'fixture expects pre-baked mesh transforms');
 for(const p of g.meshes[n.mesh].primitives){
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(read(p.attributes.POSITION),3));geom.setIndex(read(p.indices));
  const part=new T.Mesh(geom,mat);kit.add(part);if(n.name.includes('seller counter'))counter=part;
 }
}
kit.updateMatrixWorld(true);library.set('tea-stall',kit);
const dims=new T.Box3().setFromObject(kit).getSize(new T.Vector3());
const features=[...tileAt(27,19).features,...tileAt(28,19).features];
function at(f,x,z){
 x*=f.width/dims.x;z*=f.depth/dims.z;const c=Math.cos(f.rotation),s=Math.sin(f.rotation);
 return [f.x+x*c+z*s,f.z-x*s+z*c];
}
function hits(boxes,[x,z]){
 return boxes.some(o=>{const dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw),s=Math.sin(o.yaw);return Math.abs(dx*c-dz*s)<o.w*.5+.28&&Math.abs(dx*s+dz*c)<o.d*.5+.28;});
}
const counterProbes=[[-1.54,1.5],[-1.81,1.52]];
test('compiled counter geometry occupies the positive probes',()=>{
 assert.ok(counter);
 for(const [x,z] of counterProbes){const ray=new T.Raycaster(new T.Vector3(x,3,z),new T.Vector3(0,-1,0));const y=ray.intersectObject(counter)[0]?.point.y;assert.ok(y>1&&y<1.12,String(y));}
});
for(const id of ['hero-tea','hero-ghat-tea'])test(id+' has a solid counter and clear public aisle',()=>{
 const f=features.find(f=>f.id===id);assert.ok(f);const s=makeScenery([f],{x:0,z:0},heightAt),boxes=s.userData.colliders;assert.equal(s.userData.heroCount,1);
 try {
  for(const [x,z] of counterProbes){const w=at(f,x,z);assert.ok(sampleAt(...w).waterDistance>0);assert.ok(hits(boxes,w),'walks through counter at '+w);}
  for(const z of [2.12,1.66,1.2,.88,.42])assert.equal(hits(boxes,at(f,.48,z)),false,'blocked public aisle at '+z);
 } finally {s.userData.discard();}
});

test('authored workshop preserves the entire fallback footprint and its public lane',()=>{
 const f=features.find(o=>o.id==='hero-jute-workshop'), origin={x:6750,z:4750};
 const base=makeScenery([f],origin,heightAt), model=new T.Group();
 model.add(new T.Mesh(new T.BoxGeometry(13.9,4.98,9.86),mat));
 library.set('jute-workshop',model);
 const built=makeScenery([f],origin,heightAt);
 try {
  assert.equal(built.userData.heroCount,1);
  assert.deepEqual(built.userData.colliders,base.userData.colliders);
  assert.deepEqual(built.children[0].scale.toArray(),[1,1,1]);
  assert.ok(hits(built.userData.colliders,[f.x,f.z]));
  for(const point of [[6984.85,4966.85],[6988.5,4974],[6992.2,4981.4]]){
   assert.equal(sampleAt(...point).kind,'road');
   assert.equal(hits(built.userData.colliders,point),false);
  }
 }finally{library.delete('jute-workshop');base.userData.discard();built.userData.discard();}
});
