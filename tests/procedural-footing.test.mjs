import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const url=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{url,shortCircuit:true}:n(s,c);}});
const T=await import(url),{makeScenery}=await import('../src/scenery.mjs'),W=await import('../src/world.mjs');
function renderedTile(tx,tz){
 const g=W.terrainGridAt(tx,tz,32),ox=tx*250,oz=tz*250,positions=[],indices=[];
 for(let j=0;j<g.zs.length;j++)for(let i=0;i<g.xs.length;i++){
  const x=g.xs[i],z=g.zs[j];positions.push(x-ox,g.refined?g.heightAt(x,z):W.sampleAt(x,z).height,z-oz);
  if(i&&j){const d=j*g.xs.length+i;indices.push(d-g.xs.length-1,d-1,d-g.xs.length,d-g.xs.length,d-1,d);}
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial());mesh.position.set(ox,0,oz);mesh.updateMatrixWorld();
 return mesh;
}
const slot=(group,i=0)=>{
 const box=group.children.find(o=>o.userData.shape==='box'),matrix=new T.Matrix4();box.getMatrixAt(i,matrix);return matrix;
};
const witness=[
 [28,22,'bazaar-spine-172-1',.731],[28,23,'bazaar-spine-180-1',1.419],[9,31,'west-levy-249-0',.550],[8,21,'west-levy-176-0',.846]
];
for(const [tx,tz,id,gap] of witness)test(id+' independently ray-tests a closed gap without moving any non-plinth geometry',()=>{
 const {features,origin}=W.tileAt(tx,tz),f=features.find(f=>f.id===id),ms=[renderedTile(tx,tz)];
 if(id==='west-levy-176-0')ms.push(renderedTile(9,21));
 const off=makeScenery([f],origin,W.heightAt,{proceduralFootings:false}),on=makeScenery([f],origin,W.heightAt),a=slot(off),b=slot(on);
 let old=-Infinity,now=-Infinity,seen=new Set(),p=new T.Vector3(),q=new T.Vector3(),ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0)); 
 for(let i=0;i<=25;i++)for(let j=0;j<=25;j++){
  p.set(i/25-.5,-.5,j/25-.5).applyMatrix4(a);q.set(i/25-.5,-.5,j/25-.5).applyMatrix4(b);
  ray.ray.origin.set(p.x+origin.x,50,p.z+origin.z);
  const ground=ray.intersectObjects(ms,false)[0]?.point.y;assert(Number.isFinite(ground));
  seen.add(Math.floor((p.x+origin.x)/250));old=Math.max(old,p.y-ground);now=Math.max(now,q.y-ground);
 }
 console.log(JSON.stringify({id,old,now,tiles:[...seen].sort(),rays:676}));
 assert(old>gap);assert(now<-.016&&now>-.039,'still floating or overextended: '+now);
 assert.deepEqual([...seen].sort(),ms.length===2?[8,9]:[tx]);
 assert(Math.abs(a.elements[13]+a.elements[5]/2-b.elements[13]-b.elements[5]/2)<3e-7);
 for(let k=0;k<16;k++)if(k!==5&&k!==13)assert.equal(a.elements[k],b.elements[k]);
 assert(b.elements[5]-a.elements[5]<=1.500001);
 assert.deepEqual(off.userData.colliders,on.userData.colliders);
 assert.equal(off.children.length,on.children.length);
 for(let i=0;i<off.children.length;i++){
  const A=off.children[i],B=on.children[i],n=A.userData.shape==='box'?16:0;
  assert.equal(A.name,B.name);assert.strictEqual(A.material,B.material);
  if(!A.isInstancedMesh){
   assert.equal(B.isInstancedMesh,undefined);
   for(const key of ['position','normal','color'])assert.deepEqual(A.geometry.attributes[key].array,B.geometry.attributes[key].array);
   continue;
  }
  assert.equal(A.count,B.count);assert.strictEqual(A.geometry,B.geometry);
  assert.deepEqual(A.instanceColor.array,B.instanceColor.array);
  assert.deepEqual(A.instanceMatrix.array.slice(n),B.instanceMatrix.array.slice(n));
 }
 for(const m of ms){m.geometry.dispose();m.material.dispose();}
 off.userData.discard();on.userData.discard();
});
test('authored/shore/steep/oversize cases and dry, minor variation leave actual footing footprint untouched',async()=>{
 const {proceduralFootingExtra:extra}=await import('../src/scenery.mjs');
 const f=W.tileAt(28,22).features.find(f=>f.id==='bazaar-spine-172-1'),w=f.width+.55,d=f.depth+.55,level=f.y;
 const dry=()=>({d:2}),base=(min,max)=>()=>({min,max});
 const normal=base(level-.40,level+.06);
 assert.ok(Math.abs(extra(f,level,w,d,normal,dry)-.42)<1e-12);
 for(const neg of [{...f,hero:true},{...f,landmark:true},{...f,roadId:undefined},{...f,kind:'workshop'},{...f,id:'native-kit'},{...f,x:.01},{...f,rotation:NaN}])
  assert.equal(extra(neg,level,w,d,normal,dry),0);
 assert.equal(extra(f,level,w,d,normal,()=>({d:0})),0,'detected shore within the footprint is not filled');
 for(const g of [base(.63,.7),base(level-.49,level+1.041),base(level-1.481,level),base(level-.079,level),base(level,level-1),base(NaN,level),()=>null])
  assert.equal(extra(f,level,w,d,g,dry),0);
 const rect=[];
 extra(f,level,w,d,(...rest)=>{rect.push(...rest);return {min:level-.5,max:level-.25};},dry);
 assert.deepEqual(rect,[f.x,f.z,w/2,d/2,Math.cos(f.rotation),Math.sin(f.rotation)]);
});
