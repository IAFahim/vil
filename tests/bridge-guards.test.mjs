import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {BRIDGES,WORLD,heightAt,sampleAt,terrainGridAt} from '../src/world.mjs';
import {bridgeBedRange,bridgeSupportParts} from '../src/bridge-supports.mjs';
const url=p=>new URL('../'+p,import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(url('vendor/three-0.180.0/build/three.module.min.js'))},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(url('vendor/three-0.180.0/build/three.module.min.js'));
const {makeScenery,bridgeGuardApplies}=await import(url('src/scenery.mjs'));
const witness=BRIDGES.find(f=>f.id==='bridge-union-ew-6-bazaar-khal-143');
const place=(b,u,v)=>[b.x+Math.cos(b.rotation)*u+Math.sin(b.rotation)*v,b.z-Math.sin(b.rotation)*u+Math.cos(b.rotation)*v];
const local=(f,x,z)=>[(x-f.x)*Math.cos(f.rotation)-(z-f.z)*Math.sin(f.rotation),(x-f.x)*Math.sin(f.rotation)+(z-f.z)*Math.cos(f.rotation)];
const geom=(b)=>makeScenery([b],{x:Math.floor(b.x/250)*250,z:Math.floor(b.z/250)*250},heightAt);
const hit=(g,x,z)=>g.userData.colliders.some(o=>{const [u,v]=local({x:o.x,z:o.z,rotation:o.yaw},x,z);return Math.abs(u)<o.w*.5+.28&&Math.abs(v)<o.d*.5+.28;});

test('all 41 crossings have only two real safety guards with rendered positions and footprints',()=>{
 const m=new T.Matrix4(),pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3();
 let count=0,clear=Infinity,maxLength=0;
 for(const b of BRIDGES){
  const art=geom(b),guards=art.userData.colliders,boxes=art.children.find(o=>o.userData.shape==='box');
  const supportCount=bridgeSupportParts(b,(...a)=>bridgeBedRange(WORLD,terrainGridAt,32,...a)).length;
  assert.equal(guards.length,2,b.id);
  for(const [i,o] of guards.entries()){
   assert.equal(o.bridgeGuardFor,b.id);
   boxes.getMatrixAt(1+supportCount+i*(2+Math.ceil(b.length/3)),m);
   m.decompose(pos,rot,scale);
   const O=art.position,s=1e-5;
   assert(Math.abs(o.x-(pos.x+O.x))<s&&Math.abs(o.z-(pos.z+O.z))<s,b.id);
   assert(Math.abs(scale.x-o.w)<s&&Math.abs(scale.z-o.d)<s,b.id);
   assert(Math.abs(rot.y-Math.sin(o.yaw/2))<s,b.id);
   assert(Math.abs(local(b,o.x,o.z)[0]-(-1+2*i)*b.width*.48)<s,b.id);
   count++;maxLength=Math.max(maxLength,o.d);
  }
  for(const v of [-b.length*.5-.45,-b.length*.5,0,b.length*.5,b.length*.5+.45]){
   for(const u of [-1.1,0,1.1])assert(!hit(art,...place(b,u,v)),b.id+' central corridor');
  }
  const lanes=2*Math.min(...guards.map(g=>Math.abs(local(b,g.x,g.z)[0])-g.w*.5-.28));
  clear=Math.min(clear,lanes);
  art.userData.discard();
 }
 assert.equal(count,82);assert(clear>3.55);assert(maxLength>139);
 console.log({count,clear,maxLength});
});
test('a real side approach started on the deck cannot cross the visible guard into the low dry edge',()=>{
 const b=witness,art=geom(b),v=b.length*.5-1.4,rail=b.width*.48;
 const deck=sampleAt(...place(b,rail-.65,v));
 const edge=sampleAt(...place(b,b.width*.5+.21,v));
 assert.equal(deck.surfaceHeight,b.deckHeight);
 assert(edge.waterDistance>.10&&edge.surfaceHeight<deck.surfaceHeight-1.33);
 assert(!hit(art,...place(b,rail-.6,v)));
 assert(hit(art,...place(b,rail-.30,v))&&hit(art,...place(b,rail,v)));
 // Ordinary pedestrians can still enter or leave via the two ends.
 assert(!hit(art,...place(b,rail,b.length*.5+.36)));
 assert(!hit(art,...place(b,-rail,-b.length*.5-.36)));
 art.userData.discard();
});

test('the rail protects its exact bridge in both directions without blocking the real lower banks',()=>{
 let points=0,sides=0;
 for(const f of BRIDGES){
  const art=geom(f),h=f.length*.5;
  for(const side of [-1,1]){
   const guard=art.userData.colliders[side===1?1:0],deck=sampleAt(...place(f,side*f.width*.48,h-1));
   assert.equal(deck.bridgeId,f.id);
   assert(bridgeGuardApplies(guard,deck)); // dry/spawn/Atlas call without a movement source
   let w=0;
   for(let v=-h+.2;v<h-.2;v+=.15){
    const point=place(f,side*(f.width*.5+.09),v),q=sampleAt(...point);
    if(q.bridge||q.waterDistance<.1||q.surfaceHeight>=f.deckHeight-.22)continue;
    assert(hit(art,...point)); // real witness: a plan-only rail blocks this dry point
    assert(!bridgeGuardApplies(guard,q,q));
    assert(!bridgeGuardApplies(guard,q)); // non-bridge raw destination remains usable
    assert(bridgeGuardApplies(guard,q,deck)); // cannot leave through guard
    assert(bridgeGuardApplies(guard,deck,q)); // cannot enter through guard
    assert(!bridgeGuardApplies(guard,q,{bridgeId:'a different bridge'}));
    w++;points++;
   }
   if(w)sides++;
  }
  art.userData.discard();
 }
 assert.equal(sides,82);
 assert.equal(points,1453);
});
