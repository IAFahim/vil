import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
const url=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve(k,c,n){return k==='three'?{url,shortCircuit:true}:n(k,c);}});
const root=process.env.VIL_THRESHOLD_BASE?pathToFileURL(process.env.VIL_THRESHOLD_BASE+'/'):new URL('../',import.meta.url);
const load=p=>import(new URL('src/'+p+'.mjs',root));
const T=await import(url), W=await load('world'), thresholds=await load('rural-thresholds');
const {makeScenery}=await load('scenery'), {terrainTriangleSampler}=await load('haat-south-terrain');
const {wetAt,nearestRoad}=await load('world-network');
const owner=W.tileAt(19,11), neighbor=W.tileAt(19,10), id='local-ew-2-1-59-0';
const f=owner.features.find(f=>f.id===id), from=[4903.285128670689,2736.8429386634925], to=[4904.191129400567,2748.0322119419448];
function actual(tx,tz) {
 const grid=W.terrainGridAt(tx,tz,32),p=[];
 for(const z of grid.zs)for(const x of grid.xs)p.push(x-tx*250,grid.heightAt(x,z),z-tz*250);
 return terrainTriangleSampler(Float32Array.from(p),grid.xs.length,tx*250,tz*250);
}
const g0=actual(19,11),g1=actual(19,10), ctor=(opts={})=>makeScenery([f],owner.origin,W.heightAt,{thresholdGround:g0,...opts});
test('the raised Union Lane doorstep stays attached and walkable across its owner seam',()=>{
 const stock=ctor(), candidate=ctor({thresholdAcrossTiles:true});
 assert.equal(Math.floor(f.z/250),11);assert.equal(Math.floor(to[1]/250),10);
 const target=f.y+.253,base=g1(...to);
 assert(target-base>.22,'pinned stock gap must exceed one walkable step');
 assert.equal(stock.userData.ruralThresholdAt?.(...to)??null,null,'owner-only seam has no threshold');
 assert.equal(candidate.userData.ruralThresholdAt?.(...to)??null,target,'both steps must exist at the exact far side supported by the original house owners');
 assert(Math.abs(W.sampleAt(...to).surfaceHeight-base)<.005);
 const n=makeScenery(neighbor.features,neighbor.origin,W.heightAt,{thresholdGround:g1,thresholdAcrossTiles:true});
 const window=new Map([['19,10',{scenery:n}],['19,11',{scenery:candidate}]]);
 let hMin=Infinity,maxRiser=0,active=0,prior,delta=0;
 for(let j=0;j<=1440;j++){
  const pos=from.map((a,i)=>a+(to[i]-a)*j/1440),ground=(Math.floor(pos[1]/250)===10?g1:g0)(...pos);
  const nav=thresholds.thresholdAtWindow(window,...pos,250),next=Math.max(W.surfaceHeightAt(...pos),nav);
  if(Number.isFinite(nav)){active++;hMin=Math.min(hMin,nav-ground);}
  if(prior!=null)maxRiser=Math.max(maxRiser,Math.abs(next-prior));prior=next;delta=next-ground;
  assert(wetAt(...pos).d>3);
 }
 assert(active>100&&hMin>=.032&&maxRiser<.18&&Math.abs(delta-.253)<.001,{active,hMin,maxRiser,delta});
 window.delete('19,11');
 assert(!Number.isFinite(thresholds.thresholdAtWindow(window,...to,250)),'the streamed owner disappears together with its step collision');
 window.set('19,11',{scenery:candidate});window.delete('19,10');
 assert(!Number.isFinite(thresholds.thresholdAtWindow(window,...to,250)),'the terrain under the tread must also be resident');
 window.set('19,10',{scenery:n});
 assert.equal(thresholds.thresholdAtWindow(window,...to,250),target);
 // An ordinary floor payload isn't visible just because its neighboring owner loads.
 const fake=new Map([['19,10',{scenery:{userData:{}}}],['19,11',{scenery:{userData:{ruralThresholdAt:()=>19}}}]]);
 assert(!Number.isFinite(thresholds.thresholdAtWindow(fake,...to,250)));
 // Neither the public lane nor the sides of this house gain a remote walk surface.
 const cos=Math.cos(f.rotation),sin=Math.sin(f.rotation);
 for(let i=0;i<=18;i++)for(let j=0;j<=18;j++){
  const x=from[0]+(i-9)*.14,z=from[1]+(j-9)*.10;
  assert(!Number.isFinite(thresholds.thresholdAtWindow(window,x,z,250)));
  for(const side of [-1,1]){
   const lateral=-f.width*.18+side*(.78+i*.065), front=f.depth*.5+.19+j*.088;
   const a=f.x+lateral*cos+front*sin,b=f.z-lateral*sin+front*cos;
   assert(!Number.isFinite(thresholds.thresholdAtWindow(window,a,b,250)));
  }
 }
 const oldBatch=stock.children.find(x=>x.userData.shape==='box'),newBatch=candidate.children.find(x=>x.userData.shape==='box');
 assert.equal(candidate.children.length,stock.children.length,'existing batch only');
 assert.equal(newBatch.count-oldBatch.count,2);
 assert.deepEqual(stock.userData.colliders,candidate.userData.colliders,'keep the closed doorway and wall obstacle unchanged');
 assert.equal(newBatch.geometry,oldBatch.geometry);assert.equal(newBatch.material,oldBatch.material);
 let baseGap=-Infinity;
 for(let k=oldBatch.count;k<newBatch.count;k++){
  const m=new T.Matrix4();newBatch.getMatrixAt(k,m);
  for(let i=0;i<13;i++)for(let j=0;j<13;j++){
   const sample=(y)=>new T.Vector3((i+.01)/12.02-.5,y,(j+.01)/12.02-.5).applyMatrix4(m);
   const p=sample(-.5),q=sample(.5),x=p.x+owner.origin.x,z=p.z+owner.origin.z,g=(Math.floor(z/250)===10?g1:g0)(x,z);
   assert(wetAt(x,z).d>3&&nearestRoad(x,z).d>.75);
   baseGap=Math.max(baseGap,p.y-g);
   assert(Math.abs(thresholds.thresholdAtWindow(window,x,z,250)-q.y)<2e-6);
  }
 }
 assert(baseGap<-.015);
 console.log(JSON.stringify({id,baselineRise:target-base,candidateRiseMax:maxRiser,endFloor:prior,baseGap,sharedGroundCalls:candidate.children.length-stock.children.length,geometryDeltaTris:24,supportedRouteSamples:active}));
 stock.userData.discard();candidate.userData.discard();n.userData.discard();
});


test('sparse neighboring points exactly match the real Float32 triangles',()=>{
 const sample=thresholds.thresholdAcrossTiles(g0,owner.origin,W.WORLD,W.terrainGridAt,()=>null);
 for(let j=0;j<23;j++)for(let i=0;i<31;i++){
  const x=4884+i*.83,z=2735+j*.69;
  assert.equal(sample.ground(x,z),(z<2750?g1:g0)(x,z));
 }
 // Verify the non-uniform tile sampler upstream of the hero masonry stair too.
 // This checks pure same-mesh support math; those protected tiles get no treads.
 const tx=Math.floor(W.GHAT.x/250),tz=Math.floor(W.GHAT.z/250);
 const south=actual(tx,tz),north=actual(tx,tz-1);
 const bank=thresholds.thresholdAcrossTiles(north,{x:tx*250,z:(tz-1)*250},W.WORLD,W.terrainGridAt,()=>null);
 for(let j=0;j<19;j++)for(let i=0;i<37;i++){
  const x=W.GHAT.x-6.234+i*.261,z=W.GHAT.z+1e-7+j*.214;
  assert.equal(bank.ground(x,z),south(x,z));
 }
});