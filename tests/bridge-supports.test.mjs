import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {BRIDGES,WORLD,sampleAt,terrainGridAt,heightAt} from '../src/world.mjs';
import * as world from '../src/world.mjs';
import {bridgeBedRange,bridgeSupportParts} from '../src/bridge-supports.mjs';
import {buildTile} from '../tools/export-world.mjs';

const url=p=>new URL('../'+p,import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(url('vendor/three-0.180.0/build/three.module.min.js'))},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(url('vendor/three-0.180.0/build/three.module.min.js'));
const {makeScenery}=await import(url('src/scenery.mjs'));
const L=WORLD.tileSize,witness=BRIDGES.find(x=>x.id==='bridge-union-ew-4-bazaar-khal-136');
const bed=(seg,...a)=>bridgeBedRange(WORLD,terrainGridAt,seg,...a);
const at=(f,x,z)=>[f.x+x*Math.cos(f.rotation)+z*Math.sin(f.rotation),f.z-x*Math.sin(f.rotation)+z*Math.cos(f.rotation)];
const owner=f=>[Math.floor(f.x/L),Math.floor(f.z/L)];
function independentlyInterpolate(wx,wz){
 const tx=Math.floor(wx/L),tz=Math.floor(wz/L),ox=tx*L,oz=tz*L,g=terrainGridAt(tx,tz,32);
 const x=wx-ox,z=wz-oz;
 const xs=g.xs.map(v=>Math.fround(v-ox)),zs=g.zs.map(v=>Math.fround(v-oz));
 const i=Math.min(xs.length-2,xs.findIndex(v=>v>x)-1),j=Math.min(zs.length-2,zs.findIndex(v=>v>z)-1);
 assert(i>=0&&j>=0);
 const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
 const y=(dx,dz)=>Math.fround(g.heightAt(g.xs[i+dx],g.zs[j+dz]));
 return u+v<=1?(1-u-v)*y(0,0)+u*y(1,0)+v*y(0,1):(u+v-1)*y(1,1)+(1-u)*y(0,1)+(1-v)*y(1,0);
}
test('all 41 rendered crossings have integrated support and a clear center channel',()=>{
 let supportCount=0,minimumWidth=Infinity,crossTile=0,naturalBanks=0;
 for(const f of BRIDGES){
  const parts=bridgeSupportParts(f,(...a)=>bed(32,...a));
  assert(parts.length>=1,f.id);
  const c=Math.cos(f.rotation),s=Math.sin(f.rotation);
  for(const sign of [-1,1]){
   if(parts.some(p=>p.kind==='abutment'&&Math.sign(p.z)===sign))continue;
   const d=Math.min(f.length*.19,1.42),centre=at(f,0,sign*(f.length*.5-d*.57));
   const natural=bed(32,...centre,f.width*.93/2,d/2,c,s);
   assert(natural.min>=f.deckHeight-.33,f.id+' unsupported end');
   naturalBanks++;
  }
  for(const p of parts){
   supportCount++;
   assert(p.top>p.bottom&&p.top<0&&Math.abs(p.z)+p.d/2<f.length/2);
   const c0=at(f,p.x,p.z), hx=p.w/2,hz=p.d/2;
   if(p.kind==='pier-cap'){
    const shaft=parts.find(a=>a.kind==='pier'&&a.z===p.z);
    assert(shaft&&shaft.top>p.bottom&&shaft.w<p.w,f.id);continue;
   }
   const contacts=new Set(),bottom=f.deckHeight+p.bottom;
   const actualRange=bed(32,...c0,hx,hz,c,s);
   assert(Math.abs(actualRange.min-bottom-.10)<1e-10,f.id+' grounding');
   let outer=Infinity;
   for(let iz=0;iz<=8;iz++)for(let ix=0;ix<=8;ix++){
    const [a,b]=at(f,p.x-hx+ix*p.w/8,p.z-hz+iz*p.d/8);
    contacts.add(Math.floor(a/L)+','+Math.floor(b/L));
    const y=independentlyInterpolate(a,b);
    assert(y-bottom>.09999,f.id+' independently measured grounding');
    outer=Math.min(outer,y);
   }
   assert(outer-bottom<.18,f.id+' fit; excess embed '+(outer-bottom));
   if(contacts.size>1)crossTile++;
  }
  // Keep at least one central clear span beneath the deck. Dimensions are
  // plan clearance, not a claim about a vessel's turning route.
  const span=2*Math.min(...parts.map(p=>Math.abs(p.z)-p.d/2));minimumWidth=Math.min(minimumWidth,span);
  assert(span>=4.55,f.id+' width '+span);
  for(let a=-f.length/2+.01;a<f.length/2;a+=.25)
   assert.equal(sampleAt(...at(f,0,a)).surfaceHeight,f.deckHeight,f.id);
  assert.equal(sampleAt(f.x,f.z).bridgeId,f.id);
 }
 assert.equal(BRIDGES.length,41);
 assert.equal(naturalBanks,1);
 assert.equal(supportCount,181);
 assert(crossTile>0);
 console.log({supportCount,minimumWidth,crossTile,naturalBanks});
});
test('viewer instances contain all six fitted supports; only the two guards get walk colliders',()=>{
 const origin={x:6750,z:4500}, scene=makeScenery([witness],origin,heightAt);
 const parts=bridgeSupportParts(witness,(...a)=>bed(32,...a));assert.equal(parts.length,6);
 const mesh=scene.children.find(o=>o.userData.shape==='box');
 const stockBoxCount=1+2*(2+Math.ceil(witness.length/3));
 assert.equal(mesh.count,stockBoxCount+parts.length);
 assert.equal(scene.userData.colliders.length,2);
 assert(scene.userData.colliders.every(c=>c.bridgeGuardFor===witness.id));
 const matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
 for(const [i,shape] of parts.entries()){
  mesh.getMatrixAt(i+1,matrix);matrix.decompose(p,q,s);
  const [x,z]=at(witness,shape.x,shape.z);
  const actual=[p.x,p.y,p.z,s.x,s.y,s.z],expected=[x-origin.x,witness.deckHeight+(shape.bottom+shape.top)/2,z-origin.z,shape.w,shape.top-shape.bottom,shape.d];
  assert(actual.every((v,k)=>Math.abs(v-expected[k])<.00001));
 }
 scene.userData.discard();
});
const parse=b=>JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
for(const n of [17,32])test('real tile GLB contains separately fitted supports at terrain resolution '+n,()=>{
 const [x,z]=owner(witness),{bytes}=buildTile(world,x,z,{segments:n}),g=parse(bytes),root=g.nodes.find(a=>a.extras?.bridgeSupportFor===witness.id),parts=bridgeSupportParts(witness,(...a)=>bed(n,...a));
 assert.ok(root);assert.deepEqual(root.translation,[witness.x-x*L,witness.deckHeight,witness.z-z*L]);
 const p=g.meshes[root.mesh].primitives[0],acc=g.accessors[p.attributes.POSITION];
 assert.equal(g.accessors[p.indices].count,parts.length*36);
 assert.equal(acc.min[1],Math.fround(Math.min(...parts.map(p=>p.bottom))));
 assert(Math.abs(acc.max[1]+.33)<1e-6);
});
