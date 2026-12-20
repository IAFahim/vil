import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {DISTRICTS,districtPathMesh,districtPlacement} from '../src/districts.mjs';
import {contextDeckAt,contextPathDef,contextRecipe} from '../src/district-context.mjs';
import * as w from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
const url=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{shortCircuit:true,url}:n(s,c)}});
const T=await import(url),{makeScenery}=await import('../src/scenery.mjs'),{buildTile}=await import('../tools/export-world.mjs');
const {origin,features}=w.tileAt(27,7),goods=features.find(f=>f.art==='loading-goods'),recipe=contextRecipe(goods.art);
const def=DISTRICTS.find(d=>d.id===goods.district),dp=districtPlacement(def,w.heightAt),c=Math.cos(goods.rotation),s=Math.sin(goods.rotation);
const key=p=>p.shape==='beam'?'pole':p.shape;
const W=(x,z)=>[goods.x+c*x+s*z,goods.z-s*x+c*z];
const ground=(n=32)=>{
 const grid=w.terrainGridAt(27,7,n),p=[];
 for(const z of grid.zs)for(const x of grid.xs)p.push(x-origin.x,grid.heightAt(x,z),z-origin.z);
 return terrainTriangleSampler(Float32Array.from(p),grid.xs.length,origin.x,origin.z);
};
const make=(f,active)=>makeScenery([f],origin,w.heightAt,{loadingGoodsGround:active});
function mesh(scene,type){const m=scene.children.find(m=>m.isInstancedMesh&&m.userData.shape===type);assert(m,type);return m;}
function verts(scene,type,i){
 const m=mesh(scene,type),matrix=new T.Matrix4(),v=new T.Vector3(),p=m.geometry.getAttribute('position');m.getMatrixAt(i,matrix);
 return Array.from({length:p.count},(_,j)=>{v.fromBufferAttribute(p,j).applyMatrix4(matrix);return [v.x+origin.x,v.y,v.z+origin.z];});
}
const rows=recipe.parts.map((p,i)=>[key(p),recipe.parts.slice(0,i).filter(a=>key(a)===key(p)).length]);
const byPart=(scene,i)=>verts(scene,...rows[i]);
const wheel=(scene,i)=>rows.slice(5+i*20,21+i*20).flatMap(([t,j])=>verts(scene,t,j)).reduce((a,b)=>a[1]<b[1]?a:b);
const min=(points)=>Math.min(...points);
const pathOverlay=(()=>{
 const p=districtPathMesh(contextPathDef(def),dp,w.heightAt,{tileSize:250});
 const mesh=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p.positions,3)).setIndex(p.indices),new T.MeshBasicMaterial({side:T.DoubleSide}));
 mesh.position.set(dp.x,0,dp.z);mesh.updateMatrixWorld();
 const ray=new T.Raycaster(),a=new T.Vector3(),d=new T.Vector3(0,-1,0);
 return (x,z)=>{ray.set(a.set(x,10,z),d);return ray.intersectObject(mesh).length!==0||contextDeckAt(x,z)!==null;};
})();
test('four loading props make verified contact with the rendered surface, staying off path and out of water',()=>{
 const off=make(goods,false),on=make(goods,true),g=ground(),pads=mesh(off,'box').count,offset=([x,y,z])=>y-g(x,z);
 const air=[0,1].map(i=>offset(wheel(off,i))).concat([51,57].map(i=>min(byPart(off,i).map(offset))));
 assert(air.every((x,i)=>x>[.60,.42,.23,.26][i]),air);
 assert.deepEqual(on.userData.colliders,off.userData.colliders);
 assert.equal(mesh(on,'box').count,pads+2,'place two actual load-transfer pads under the existing rims');
 for(let i=0;i<rows.length;i++){
  const old=byPart(off,i),now=byPart(on,i);
  assert(now.every((q,j)=>Math.abs(q[0]-old[j][0])<.00004&&Math.abs(q[2]-old[j][2])<.00004));
 }
 const foot=[];
 for(let i=0;i<2;i++){
  const [x,y,z]=wheel(on,i),contact=verts(on,'box',pads+i),top=Math.max(...contact.map(p=>p[1]));
  assert(top-y>=.003&&top-y<=.009,{i,top,y});
  const lx=c*(x-goods.x)-s*(z-goods.z),lz=s*(x-goods.x)+c*(z-goods.z);
  const u=contact.map(([a,,b])=>c*(a-goods.x)-s*(b-goods.z)),v=contact.map(([a,,b])=>s*(a-goods.x)+c*(b-goods.z));
  assert(lx>Math.min(...u)&&lx<Math.max(...u)&&lz>Math.min(...v)&&lz<Math.max(...v));
  assert(contact.some(p=>p[1]<top-.02));
  foot.push(...contact); 
 }
 for(const i of [51,57])foot.push(...byPart(on,i));
 const shapeBottom=(p)=>Math.min(...p.map(q=>q[1]));
 const underside=[...Array.from({length:2},(_,j)=>verts(on,'box',pads+j)),byPart(on,51),byPart(on,57)]
  .map(p=>p.filter(q=>q[1]<=shapeBottom(p)+.00001));
 const support=underside.map(p=>Math.max(...p.map(offset)));
 assert(support.every(d=>d<-.014&&d>-.030),support);
 for(const [x,,z] of foot){const q=w.sampleAt(x,z);assert(q.waterDistance>7.7&&q.roadDistance>6.5&&!pathOverlay(x,z));}
 for(const [a,b] of [[51,57],[57,rows.length]])for(let i=a+1;i<b;i++){
  const offLid=byPart(off,i)[0][1]-Math.max(...byPart(off,a).map(p=>p[1]));
  const onLid=byPart(on,i)[0][1]-Math.max(...byPart(on,a).map(p=>p[1]));
  assert(Math.abs(offLid-onLid)<.00001,'lid, strap or sack drift');
 }
 assert.deepEqual(on.children.map(m=>m.userData.shape),off.children.map(m=>m.userData.shape));
 console.log(JSON.stringify({stockAirGapMetres:air,newBottomMaxAirGapMetres:support,addedTriangles:24}));
 on.userData.discard();off.userData.discard();
});

test('fit is a no-op for unpinned, missing-bed, unsafe and deeply eroded props',()=>{
 const flat=(a,b)=>({min:2.2,max:2.2}),sampleAt=()=>({roadDistance:8,waterDistance:8});
 const got=(p=goods,bedRange=flat,q=sampleAt)=>contextRecipe(goods.art,{feature:p,bedRange,sampleAt:q});
 assert.notEqual(got(),recipe);
 for(const v of [got({...goods,id:'other'}),got({...goods,x:goods.x+.01}),got(goods,()=>null),
   got(goods,()=>({min:1.0,max:2.0})),got(goods,flat,()=>({roadDistance:8,waterDistance:.1})),
   got(goods,flat,()=>({roadDistance:.1,waterDistance:8})),got(goods,()=>({min:0,max:0}))])assert.equal(v,recipe);
 const other=features.find(a=>a.art==='loading-deck');
 assert.equal(contextRecipe(other.art,{feature:other,bedRange:flat,sampleAt}),contextRecipe(other.art));
});

const rangeFor=n=>(...args)=>bridgeBedRange(w.WORLD,w.terrainGridAt,n,...args);
const {bridgeBedRange}=await import('../src/bridge-supports.mjs');
function glbPoints(bytes){
 const jsonLen=bytes.readUInt32LE(12),dataStart=28+jsonLen;
 const g=JSON.parse(bytes.toString('utf8',20,20+jsonLen));
 const node=g.nodes.find(n=>n.extras?.contextArt==='loading-goods');
 assert.deepEqual(node.translation,[goods.x-origin.x,goods.y,goods.z-origin.z]);
 const mesh=g.meshes[node.mesh],p=mesh.primitives[0],a=g.accessors[p.attributes.POSITION],v=g.bufferViews[a.bufferView];
 const flat=Array.from({length:a.count},(_,i)=>{
  const b0=dataStart+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??12);
  return [0,4,8].map(n=>bytes.readFloatLE(b0+n));});
 return {flat,triangles:g.accessors[p.indices].count/3,node};
}
test('portable 16/32/64 geometry seats both parking blocks and both crates at its own precision',()=>{
 const scene=make(goods,false);
 const count=Object.fromEntries(['box','pole','tuft'].map(k=>[k,mesh(scene,k).geometry.getAttribute('position').count]));
 scene.userData.discard();
 const baseTriangles=recipe.parts.reduce((x,p)=>x+(p.shape==='beam'?28:p.shape==='box'?12:80),0);
 const results=[];
 for(const n of [16,32,64]){
  const g=ground(n),fit=contextRecipe(goods.art,{feature:goods,sampleAt:w.sampleAt,bedRange:rangeFor(n)}),
   {flat,triangles}=glbPoints(buildTile(w,27,7,{segments:n}).bytes);
  assert.equal(fit.parts.length,recipe.parts.length+2);
  assert.equal(flat.length,fit.parts.reduce((sum,p)=>sum+count[key(p)],0));
  assert.equal(triangles,baseTriangles+24);
  let cursor=0;const contacts=[];
  for(const [i,part] of fit.parts.entries()){
   const j=cursor;cursor+=count[key(part)];
   if(![51,57,65,66].includes(i))continue;
   const verts=flat.slice(j,cursor),lo=Math.min(...verts.map(p=>p[1])),hi=Math.max(...verts.map(p=>p[1]));
   assert(Math.abs(lo-(part.point[1]-part.scale[1]/2))<1e-7);
   assert(Math.abs(hi-(part.point[1]+part.scale[1]/2))<1e-7);
   // The finest grid cuts under the foot between corners. Sample its
   // whole rectangle, not just the four transmitted box corner vertices.
   const vertsX=verts.map(p=>p[0]),vertsZ=verts.map(p=>p[2]),a0=Math.min(...vertsX),a1=Math.max(...vertsX),b0=Math.min(...vertsZ),b1=Math.max(...vertsZ);
   const range=(i,j)=>goods.y+lo-g(...W(a0+(a1-a0)*i/32,b0+(b1-b0)*j/32));
   let support=-Infinity;for(let j=0;j<=32;j++)for(let i=0;i<=32;i++)support=Math.max(support,range(i,j));
   assert(support<-.01799&&support>-.0195,{n,i,support});
   contacts.push(support);
  }
  results.push({segments:n,triangleCount:triangles,contacts});
 }
 console.log(JSON.stringify({portable:results}));
});
