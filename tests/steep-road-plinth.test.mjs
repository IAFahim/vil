import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(s,c,n){return s==='three'?{url:three,shortCircuit:true}:n(s,c);}});
const T=await import(three),S=await import('../src/scenery.mjs'),W=await import('../src/world.mjs');
const {bridgeBedRange}=await import('../src/bridge-supports.mjs');
const tile=W.tileAt(27,11),f=tile.features.find(f=>f.id==='bazaar-spine-90-1');
const w=f.width+.55,d=f.depth+.55,c=Math.cos(f.rotation),s=Math.sin(f.rotation),
 at=(u,v)=>[f.x+c*u+s*v,f.z-s*u+c*v],range=(...a)=>bridgeBedRange(W.WORLD,W.terrainGridAt,32,...a);
function tileGeometry(){
 const t=W.terrainGridAt(27,11,32),p=[],idx=[];
 for(let j=0;j<t.zs.length;j++)for(let i=0;i<t.xs.length;i++){
  const x=t.xs[i],z=t.zs[j];p.push(x-6750,W.sampleAt(x,z).height,z-2750);
  if(i&&j){const k=j*t.xs.length+i;idx.push(k-t.xs.length-1,k-1,k-t.xs.length,k-t.xs.length,k-1,k);}
 }
 return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3)).setIndex(idx);
}
test('steep flagged parcel has continuous support from native terrain, no altered uniform-fill rules or surrounding assets',()=>{
 let terrainGeo=tileGeometry(),terrain=new T.Mesh(terrainGeo),rendererOff=S.makeScenery([f],tile.origin,W.heightAt,{steepPlinth:false}),rendererOn=S.makeScenery([f],tile.origin,W.heightAt);
 const box=g=>g.children.find(o=>o.userData.shape==='box'),off=box(rendererOff),on=box(rendererOn),m=new T.Matrix4();
 terrain.position.set(6750,0,2750);terrain.updateMatrixWorld();
 assert.equal(S.proceduralFootingExtra(f,f.y,w,d,range),0,'uniform capital fill stays guarded');
 const support=[];
 for(let i=off.count;i<on.count;i++){on.getMatrixAt(i,m);const v=m.elements;
  support.push({u:(v[12]+6750-f.x)*c-(v[14]+2750-f.z)*s,z:(v[12]+6750-f.x)*s+(v[14]+2750-f.z)*c,
   w:Math.hypot(v[0],v[1],v[2]),d:Math.hypot(v[8],v[9],v[10]),y:v[13]-v[5]*.5,top:v[13]+v[5]*.5});
 }
 let oldGap=-Infinity,newGap=-Infinity,dry=Infinity,steps=new Set(),ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 for(let j=0;j<=24;j++)for(let i=0;i<=29;i++){
  const u=(i/29-.5)*(w-.006),v=(j/24-.5)*(d-.006),[x,z]=at(u,v);
  ray.ray.origin.set(x,30,z);const ground=ray.intersectObject(terrain)[0]?.point.y;assert(Number.isFinite(ground));
  const matches=support.filter(q=>Math.abs(u-q.u)<q.w/2+.00001&&Math.abs(v-q.z)<q.d/2+.00001);
  oldGap=Math.max(oldGap,f.y-ground);newGap=Math.max(newGap,Math.min(...matches.map(q=>q.y))-ground);
  dry=Math.min(dry,W.sampleAt(x,z).waterDistance);
  for(const q of matches){steps.add(q.y.toFixed(3));assert(q.top>=f.y+.023&&q.top<f.y+.26);}
 }
 console.log(JSON.stringify({oldGap,newGap,dry,steps:[...steps],independentRays:750}));
 assert(oldGap>1.35&&newGap<=-.021&&newGap>=-.061);assert(dry>3.6);assert.equal(steps.size,4);
 assert.deepEqual(off.instanceMatrix.array,on.instanceMatrix.array.slice(0,off.count*16));
 assert.deepEqual(off.instanceColor.array,on.instanceColor.array.slice(0,off.count*3));
 assert.deepEqual(rendererOff.userData.colliders,rendererOn.userData.colliders);
 rendererOff.userData.discard();rendererOn.userData.discard();terrain.geometry.dispose();
});
test('one-parcel support and courses fail closed on counterfeit, flooded, out-of-range or invalid geometry; threshold remains usable',async()=>{
 const {steepPlinth,plinthCourses}=await import('../src/steep-road-plinth.mjs');
 const water=(x,z)=>({d:W.sampleAt(x,z).waterDistance}),create=(v=f,r=range,a=water)=>steepPlinth(v,w,d,r,a,.6);
 const ok=create();assert.equal(ok.sections.length,4);
 assert.equal(ok.sections[0].a,-d/2);assert.equal(ok.sections.at(-1).b,d/2);
 for(let i=0;i<ok.sections.length;i++){
  const q=ok.sections[i];assert(q.bottom> -1.50&&q.top===.032);
  if(i)assert(q.a===ok.sections[i-1].b&&q.bottom-ok.sections[i-1].bottom>.23);
 }
 const art=plinthCourses(ok);assert(art.indices.length/3>260&&art.indices.length/3<1600);
 assert.equal(art.positions.length/3,art.colors.length);
 assert(art.positions.every(Number.isFinite));
 assert.deepEqual(plinthCourses(create()),art);
 for(const bad of [{...f,id:'bazaar-spine-90-2'},{...f,roadId:'benchmark'},{...f,hero:true},{...f,x:f.x+.48}])assert.equal(create(bad),null);
 assert.equal(create(f,range,()=>({d:0})),null);
 assert.equal(create(f,()=>({min:1.0,max:3.0})),null);
 assert.equal(create(f,()=>null),null);
 const fY=f.y+.26;let min=Infinity,gap=Infinity;
 const groundY=(x,z)=>range(x,z,.0001,.0001,c,s).min;
 for(let z=d/2-.165;z<=13.8;z+=.08){
  const [x,wz]=at(f.width*-.18,z),p=W.sampleAt(x,wz);min=Math.min(min,p.waterDistance);
  if(z<d/2+.11)gap=Math.min(gap,Math.abs(fY-groundY(x,wz)));
 }
 assert(min>9.5);assert(gap<.10,'the approach does not need a new step');
});
