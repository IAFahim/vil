import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {boughGeometry,broadleafRecipe,leafSprayTexture} from '../src/broadleaf-crowns.mjs';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent('export function resolve(s,c,n){return s==="three"?{url:'+JSON.stringify(three)+',shortCircuit:true}:n(s,c)}'),import.meta.url);
const {makeScenery}=await import('../src/scenery.mjs'),T=await import(three);
test('spreading, ascending and tiered branch habits are reproducible and not identical profiles',()=>{
 const tree={x:2234.5,z:509.2},cases=Array.from({length:3},(_,variant)=>broadleafRecipe({...tree,variant},8,2.8));
 assert.deepEqual(cases,Array.from({length:3},(_,variant)=>broadleafRecipe({...tree,variant},8,2.8)));
 assert.equal(new Set(cases.map(c=>c.habit)).size,3);
 const ratio=c=>c.boughs.reduce((v,b)=>v+b.sz/b.sy,0)/c.boughs.length;
 assert(ratio(cases[1])<1&&ratio(cases[0])>1.5&&ratio(cases[2])>2);
 for(const c of cases){assert.equal(c.boughs.length,5);assert(c.boughs.every(b=>b.y>2&&b.y<8.5&&b.sy>0&&b.light>0));}
});
test('resident foliage uses one shared static cutout and bounded per-tree geometry in both LODs',()=>{
 const raw=leafSprayTexture().image.data,alpha=raw.filter((_,i)=>i%4===3);
 assert.deepEqual(raw,leafSprayTexture().image.data); const mean=alpha.reduce((a,b)=>a+b,0)/(255*alpha.length);
 assert(mean>.45&&mean<.78,'prefiltered distant leaves cannot dissolve or become a solid mass');
 assert(alpha.filter(v=>v===0).length>300); assert.equal(boughGeometry(false).index.count/3,72);assert.equal(boughGeometry(true).index.count/3,24);
 const f={kind:'tree',variant:2,x:102,z:128,y:1.2,height:8,rotation:.66,contextShade:true,canopyLimit:3.2};
 const a=makeScenery([f],{x:100,z:100},()=>-100);
 assert.deepEqual(a.userData.colliders,[{x:102,z:128,w:.64,d:.64,yaw:.66}]);
 const m=new T.Matrix4(),p=new T.Vector3(),bb=new T.Box3(),pole=a.children.find(q=>q.userData.shape==='pole');
 pole.getMatrixAt(0,m);bb.setFromBufferAttribute(pole.geometry.attributes.position);
 p.set(0,bb.min.y,0).applyMatrix4(m);assert(p.distanceTo(new T.Vector3(2,1.2,28))<1e-5,'root pivot moved');
 const tri=()=>a.children.filter(q=>q.userData.shape!=='pole').reduce((sum,q)=>sum+q.count*((q.geometry.index?.count??q.geometry.attributes.position.count)/3),0);
 assert.equal(tri(),360);a.userData.setFar(true);assert.equal(tri(),120);a.userData.setFar(false);assert.equal(tri(),360);
 const cut=a.children.find(q=>q.userData.shape==='canopy');assert.equal(cut.material.alphaTest,.32);
 assert(cut.material.map.generateMipmaps);a.userData.discard();
});
test('every exposed bough joins a physical leader or fork in all three crown habits',()=>{
 for(let variant=0;variant<3;variant++){
  const f={kind:'tree',x:200,z:240,y:0,height:8,radius:2.8,rotation:0,variant};
  const scene=makeScenery([f],{x:f.x,z:f.z},()=>0),wood=scene.children.find(o=>o.userData.shape==='pole');
  const matrix=new T.Matrix4(),ends=[];for(let i=0;i<wood.count;i++){wood.getMatrixAt(i,matrix);ends.push(new T.Vector3(0,.5,0).applyMatrix4(matrix))}
  const targets=broadleafRecipe(f,f.height,f.radius).boughs;
  for(const i of [0,2,3,4]){const {x,y,z}=targets[i],at=new T.Vector3(x,y,z);
   assert(ends.some(t=>t.distanceTo(at)<2e-5),'unattached outer crown, habit '+variant+', limb '+i);}
  scene.userData.discard();
 }
});
