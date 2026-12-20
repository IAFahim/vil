import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const url=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(k,c,n){return k==='three'?{url,shortCircuit:true}:n(k,c);}});
const T=await import(url),W=await import('../src/world.mjs');
const {makeScenery}=await import(process.env.VIL_STEP_STOCK==='1'?'../src/scenery.stock.mjs':'../src/scenery.mjs');
const {terrainTriangleSampler}=await import('../src/haat-south-terrain.mjs'),NET=await import('../src/world-network.mjs');
const audit=JSON.parse(readFileSync(new URL('./fixtures/rural-thresholds.json',import.meta.url)));
const worldGround=(tile)=>{
 const {tx,tz,origin}=tile,g=W.terrainGridAt(tx,tz,32),p=[];
 for(const z of g.zs)for(const x of g.xs)p.push(x-origin.x,g.refined?g.heightAt(x,z):W.sampleAt(x,z).height,z-origin.z);
 return terrainTriangleSampler(Float32Array.from(p),g.xs.length,origin.x,origin.z);
};
let measurements=[];
for(const row of audit)test(row.quad+' '+row.id+' gets two physically supported treads on its pinned road approach',()=>{
 const tile=W.tileAt(...row.tile),f=tile.features.find(f=>f.id===row.id),g=worldGround(tile);
 assert(f);const stock=makeScenery([f],tile.origin,W.heightAt),on=makeScenery([f],tile.origin,W.heightAt,{thresholdGround:g});
 const obj=on.children.find(x=>x.userData.shape==='box'),before=stock.children.find(x=>x.userData.shape==='box');
 if(row.id==='local-ew-2-1-59-0'){
  // The selected facade and the whole approach land on a neighbor, not this owner tile.
  assert.equal(Math.floor(row.to[1]/250),row.tile[1]-1);
  assert.equal(obj.count,before.count);
  assert.deepEqual(obj.instanceMatrix.array,before.instanceMatrix.array);
  assert.equal(on.userData.ruralThresholdAt,undefined);
  return;
 }
 assert.equal(obj.count-before.count,2,'no terrain-supported treads on original approach');
 assert.deepEqual(stock.userData.colliders,on.userData.colliders,'no change to original blocking house silhouette');
 assert.strictEqual(before.material,obj.material);assert.strictEqual(obj.geometry,before.geometry);
 assert.deepEqual([...obj.instanceMatrix.array.slice(0,before.instanceMatrix.array.length)],[...before.instanceMatrix.array]);
 const threshold=on.userData.ruralThresholdAt;
 assert.equal(typeof threshold,'function');const c=Math.cos(f.rotation),s=Math.sin(f.rotation),door=-.18*f.width,front=f.depth*.5;
 const at=(u,v)=>[f.x+c*u+s*v,f.z-s*u+c*v];
 const matrices=[before.count,before.count+1].map(i=>{const m=new T.Matrix4();obj.getMatrixAt(i,m);return m;});
 let maxAbove=-Infinity,maxDiff=0,minSeated=Infinity,maxRiser=0,minRoad=Infinity,minWater=Infinity,maxBuried=0,h0;
 const walk=[];for(let i=0;i<=172;i++){const t=i/172,x=row.from[0]+(row.to[0]-row.from[0])*t,z=row.from[1]+(row.to[1]-row.from[1])*t;
  const base=W.sampleAt(x,z).surfaceHeight,step=threshold(x,z),h=step==null?base:Math.max(base,step);
  if(h0!=null)maxRiser=Math.max(maxRiser,h-h0);h0=h;walk.push([x,h,z]);}
 for(const m of matrices){
  for(let i=0;i<13;i++)for(let j=0;j<13;j++){
   const p=new T.Vector3((i+.01)/12.02-.5,-.5,(j+.01)/12.02-.5).applyMatrix4(m),q=new T.Vector3((i+.01)/12.02-.5,.5,(j+.01)/12.02-.5).applyMatrix4(m);
   const x=p.x+tile.origin.x,z=p.z+tile.origin.z,h=g(x,z);
   assert(Number.isFinite(h));maxAbove=Math.max(maxAbove,p.y-h);maxBuried=Math.max(maxBuried,h-p.y);minSeated=Math.min(minSeated,q.y-h);
   minRoad=Math.min(minRoad,NET.nearestRoad(x,z).d);minWater=Math.min(minWater,NET.wetAt(x,z).d);
   maxDiff=Math.max(maxDiff,Math.abs(threshold(x,z)-q.y));assert(threshold(x,z)!=null);
  }
 }
 const gradeAt=at(door,front+.285),end=threshold(...gradeAt);
 assert(Math.abs(end-(f.y+.253))<1e-7 && maxAbove<=-.013 && maxDiff<2e-6 && minSeated>.031);
 assert(maxRiser<.186&&minRoad>.75&&minWater>2.99,JSON.stringify({id:row.id,maxRiser,minRoad,minWater}));
 assert.equal(threshold(...row.from),null);assert.equal(threshold(...at(door-1.01,front+.90)),null);
 assert(Math.abs(end-row.stockEnd)>.183,'witness was not stock-missing');
 const fbox=(u,v)=>Math.abs(u)<f.width*.5+.28&&Math.abs(v)<f.depth*.5+.28;
 assert(!fbox(door,front+.285)&&fbox(door,front-.01));
 measurements.push({id:row.id,quad:row.quad,seamMaxM:maxAbove,renderNavMismatchM:maxDiff,sideGroundClearanceM:minSeated,maxRiserM:maxRiser,minRoadEdgeClearanceM:minRoad,minWetEdgeClearanceM:Number.isFinite(minWater)?minWater:null,maxGroundPenetrationM:maxBuried,endFloor:end,endGainM:end-row.stockEnd,paintedSteps:obj.count-before.count});
 console.log('SITE '+JSON.stringify(measurements.at(-1)));
 stock.userData.discard();on.userData.discard();
});
test('known protected dressings and unrelated article are unchanged, with no changes across an unsupported tile edge',()=>{
 const a=W.tileAt(11,9),f=a.features.find(f=>f.id==='west-levy-78-1'),g=worldGround(a);
 const is=makeScenery([f],a.origin,W.heightAt,{thresholdGround:g}),was=makeScenery([f],a.origin,W.heightAt);
 for(let i=0;i<was.children.length;i++){assert.equal(is.children[i].name,was.children[i].name);if(was.children[i].isInstancedMesh)assert.deepEqual([...is.children[i].instanceMatrix.array],[...was.children[i].instanceMatrix.array]);}
 assert.equal(is.userData.ruralThresholdAt?.(f.x,f.z)??null,null);
 const tree=a.features.find(t=>t.kind==='tree'||t.kind==='palm');assert(tree);
 const old=makeScenery([tree],a.origin,W.heightAt),keep=makeScenery([tree],a.origin,W.heightAt,{thresholdGround:g});
 for(let i=0;i<old.children.length;i++)assert.deepEqual(keep.children[i].instanceMatrix.array,old.children[i].instanceMatrix.array);
});
