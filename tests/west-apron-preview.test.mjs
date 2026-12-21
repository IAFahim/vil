import test from 'node:test';
import assert from 'node:assert/strict';
import * as w from '../src/world.mjs';
import {WEST_APRON_TILE,westApronWanted,westApronData,westApronLayer,westRoadAt,WEST_APRON_METRES as Q} from '../src/west-tidal-apron-preview.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
const tile=w.tileAt(7,27),origin=tile.origin,b=tile.features.find(f=>f.id==='bridge-union-ew-6-west-tidal-39');
const N=32,grid=w.terrainGridAt(7,27,N),land=Float32Array.from(grid.zs.flatMap(z=>grid.xs.flatMap(x=>[x-origin.x,w.sampleAt(x,z).height,z-origin.z])));
const g=terrainTriangleSampler(land,grid.xs.length,origin.x,origin.z);
const params=(s)=>new URLSearchParams(s);
const [OX,OZ]=[origin.x,origin.z],S=w.WORLD.tileSize;
// Recreate exactly the user's shipped road strip topology and Float32 buffers.
const P=[],I=[];
for(const R of w.ROADS){
 const A=R.points;
 for(let i=0;i<A.length-1;i++){
  const a=A[i],b=A[i+1],dist=Math.hypot(b.x-a.x,b.z-a.z),div=Math.ceil(dist/3),left=j=>{
   const u=A[Math.max(0,j-1)],v=A[Math.min(A.length-1,j+1)],l=Math.hypot(v.x-u.x,v.z-u.z);return [-(v.z-u.z)/l,(v.x-u.x)/l];
  },la=left(i),lb=left(i+1);
  for(let k=0;k<div;k++){
   const t=k/div,u=R.id==='ghat-approach'?Math.min((k+1)/div,(w.GHAT.x+w.GHAT.rear-.09-a.x)/(b.x-a.x)):(k+1)/div;
   if(u<=t)continue;
   const v=q=>[a.x+(b.x-a.x)*q,a.z+(b.z-a.z)*q,a.w+(b.w-a.w)*q,la[0]+(lb[0]-la[0])*q,la[1]+(lb[1]-la[1])*q],a0=v(t),a1=v(u);
   if(Math.floor((a0[0]+a1[0])/(2*S))!==7||Math.floor((a0[1]+a1[1])/(2*S))!==27)continue;
   const base=P.length/3;
   for(const V of [a0,a1])for(const side of [-1,-.78,.78,1]){
    const x=V[0]+V[2]*V[3]*side,z=V[1]+V[2]*V[4]*side;P.push(x-OX,w.heightAt(x,z)+.058,z-OZ);
   }
   for(let j=0;j<3;j++)I.push(base+j,base+4+j+1,base+4+j,base+j,base+j+1,base+4+j+1);
  }
 }
}
const road=westRoadAt(Float32Array.from(P),I,OX,OZ,1918,6976,1950,7000);
const A=westApronData(b,g,road,w.sampleAt,origin);
const terrainOrRoad=(x,z)=>Math.max(g(x,z),road(x,z)??-Infinity);
test('a model-off or undelivered tile can never select this west-tidal feature',()=>{
 for(const [q,key,features] of [
   ['',WEST_APRON_TILE,tile.features],['west-apron=0',WEST_APRON_TILE,tile.features],['west-apron=1&west-apron-model=0',WEST_APRON_TILE,tile.features],
   ['west-apron=1','7,28',tile.features],['west-apron=1',WEST_APRON_TILE,[]]
 ])assert.equal(westApronWanted(params(q),key,features),null);
 assert.equal(westApronWanted(params('west-apron=1'),WEST_APRON_TILE,tile.features),b);
 assert.equal(westApronData(null,g,road,w.sampleAt,origin),null);
 assert.equal(westApronData(b,g,road,()=>({kind:'water',waterDistance:-.01}),origin),null);
});
test('the dry floor is measurable in actual terrain coordinates and stays attached with the native road height',()=>{
 assert(A);
 const t0=Q.start+.003,t1=Q.end-.003,trip=[];
 let maxSlope=0,maxCross=0,maxLip=0,stockDip=0,checks=0,noRoad=0;
 for(let i=0;i<=34;i++){
  const u=(i/17-1)*2.58;
  for(let j=0;j<=168;j++){
   const t=t0+(t1-t0)*j/168,a=A.at(t,u),floor=A.floor(...a),y=w.sampleAt(...a);
   checks++;assert(Number.isFinite(floor)&&y.waterDistance>.06);
   if(road(...a)===null)noRoad++;
   if(j===0){maxLip=Math.max(maxLip,Math.abs(floor-b.deckHeight));stockDip=Math.max(stockDip,b.deckHeight-y.surfaceHeight);}
   if(j>0){const v=A.floor(...A.at(t-(t1-t0)/168,u));maxSlope=Math.max(maxSlope,Math.abs(floor-v)/((t1-t0)/168));}
   if(i>0){const v=A.floor(...A.at(t,u-2.58/17));maxCross=Math.max(maxCross,Math.abs(floor-v)/(2.58/17));}
  }
  trip.push(Math.abs(A.floor(...A.at(t1,u))-terrainOrRoad(...A.at(Q.end+.003,u))));
 }
 assert.ok(maxSlope<.0834&&maxCross<.032,{maxSlope,maxCross});
 assert.ok(maxLip<.0002&&stockDip>1.18&&Math.max(...trip)<.004,{maxLip,stockDip,trip});
 assert.equal(noRoad,0);
 assert.ok(A.idx.length/3<2850&&A.seats.length>=10);
 for(const [t,u] of [[-1,0],[25,0],[3,3.5],[-28,-8]])assert.equal(A.floor(...A.at(t,u)),null);
 console.log(JSON.stringify({checks,maxSlope,maxCross,maxLip,stockDip,endLip:Math.max(...trip),tris:A.idx.length/3,seats:A.seats.length,noRoad}));
});
test('rail-mask acts only on the intended level and exact tile lifetime, not lower shore or vanished visuals',()=>{
 const m=new T.MeshStandardMaterial(),r=new T.Mesh(new T.BufferGeometry(),m);
 let originalHook=0;
 m.onBeforeCompile=s=>{originalHook++;s.fragmentShader='varying vec2 vGround;\n'+s.fragmentShader;};
 const layer=westApronLayer(T,A,r,m);
 const q=(x,y)=>A.blocks(...x,{surfaceHeight:y},{surfaceHeight:y});
 for(const sign of [-1,1]){
  const at=A.at(3,sign*2.6),wing=A.at(.04,sign*3.20);
  assert.equal(q(at,2.52),true);
  assert.equal(q(at,1.70),false);
  assert.equal(q(wing,2.45),true);
 }
 assert.equal(q(A.at(3,0),2.52),false);
 assert.equal(q(A.at(15,2.66),2.76),false);
 assert.equal(q(A.at(2,-9),.6),false);
 assert.notEqual(r.material,m);
 const shader={fragmentShader:'#include <clipping_planes_fragment>'};
 r.material.onBeforeCompile(shader,null);
 assert.equal(originalHook,1);
 assert.match(shader.fragmentShader,/varying vec2 vGround;[\s\S]*wt >= 0\.0020000000 && wt <= 16\.2500000000 && abs\(wu\) <= 2\.7900000000/);
 const here=A.at(.21,0);const guarded=A.at(3,-2.6);
 assert.equal(layer.blocks(...guarded,{surfaceHeight:2.54},null),true);
 assert.ok(layer.floor(...here)>2.45);
 layer.mesh.visible=false;layer.refresh();assert.equal(r.material,m);
 assert.equal(layer.blocks(...guarded,{surfaceHeight:2.54},null),false);assert.equal(layer.floor(...here),null);
 layer.mesh.visible=true;layer.dispose();
 assert.equal(layer.status().visible,false);assert.equal(layer.floor(...here),null);assert.equal(layer.blocks(...guarded,{surfaceHeight:2.54},null),false);
 assert.equal(r.material,m);
 const B=westApronData(b,g,road,w.sampleAt,origin),another=westApronLayer(T,B,r,m);
 assert.equal(another.floor(...here),layer===another?null:A.floor(...here));
 another.dispose();r.geometry.dispose();m.dispose();
});

test('staged Atlas calls only the qualified west apron and never changes an unrelated live threshold',async()=>{
 const {readFileSync}=await import('node:fs');
 const {thresholdAtWindow}=await import('../src/rural-thresholds.mjs');
 const mod=await import('../src/west-tidal-apron-preview.mjs');
 const source=readFileSync(new URL('../src/main.mjs',import.meta.url),'utf8');
 const a=source.indexOf(' function stagedBank('),z=source.indexOf('\n function atlas(',a);
 assert(a>=0&&z>a);
 const make=new Function('westEnabled','navSample','zones','WEST_APRON_TILE','westApronWindow','WORLD','U',
  'renderedShoreClear','terrainTriangleSampler','terrainGridAt',source.slice(a,z)+';return stagedBank;');
 const other=[5001,1251],local=A.at(.61,0),out=A.at(.61,3.15);
 const key='20,5',near='19,5',live=new Map(),staged=new Map();
 const localZone={scenery:{userData:{ruralThresholdAt:()=>-Infinity}}},overBank={...localZone,
  ground:{userData:{renderedGround:()=>.49}}},liveOther={scenery:{userData:{ruralThresholdOtherTileAt:()=>1.16}}},stagedOther={scenery:{userData:{ruralThresholdOtherTileAt:()=>3.87}}};
 live.set(key,localZone);live.set(near,liveOther);staged.set(key,overBank);staged.set(near,stagedOther);
 const record=[];
 const readNav=(x,z,window=live,enabled=true)=>{
   const y=thresholdAtWindow(window,x,z,250);record.push({window,enabled,y});
   return {surfaceHeight:y,waterDistance:3};
 };
 const terrain=(point,water,at)=>at(...point)>water;
 for(const active of [false,true]){
  const gate=make(active,readNav,live,WEST_APRON_TILE,mod.westApronWindow,w.WORLD,250,terrain,terrainTriangleSampler,w.terrainGridAt);
  record.length=0;assert.equal(gate(...other,staged),false);
  // Existing live adjacent-owner threshold, not the staged surprise floor.
  assert.equal(record[0].window,live);
  assert.equal(record[0].y,1.16);
  assert.equal(record[0].enabled,false);
 }
 const gate=make(true,readNav,live,WEST_APRON_TILE,mod.westApronWindow,w.WORLD,250,terrain,terrainTriangleSampler,w.terrainGridAt);
 const t={...overBank,westApron:{floor:(x,z)=>A.floor(x,z)}};
 const bad=[new Map(),new Map([['7,28',t]]),new Map([[WEST_APRON_TILE,{...t,westApron:{floor:()=>NaN}}]]),new Map([[WEST_APRON_TILE,{...t,westApron:{floor:()=>null}}]])];
 for(const p of bad){record.length=0;assert.equal(gate(...local,p),false);assert.equal(record[0].window,live);}
 const p=new Map([[WEST_APRON_TILE,t]]);
 record.length=0;assert.equal(gate(...local,p),true);assert.equal(record.length,0);
 assert.equal(gate(...out,p),false);assert.equal(record[0].window,live);
 const off=make(false,readNav,live,WEST_APRON_TILE,mod.westApronWindow,w.WORLD,250,terrain,terrainTriangleSampler,w.terrainGridAt);
 record.length=0;assert.equal(off(...local,p),false);assert.equal(record[0].window,live);
});

test('combined Atlas swap keeps detached west geometry out of live Northeast and Southwest navigation',async()=>{
 const {CLOTH_TILES}=await import('../src/northeast-cloth-route.mjs');
 const {COURT_TILE}=await import('../src/southwest-cycle-court.mjs');
 const {stageAtlasWindow}=await import('../src/atlas-terrain.mjs');
 const {westApronWindow}=await import('../src/west-tidal-apron-preview.mjs');
 const points=[A.at(.61,0),[12498.2,1421.1],[1277.9,9656.34]];
 assert.deepEqual(CLOTH_TILES,['49,5','50,5']);
 assert.equal(COURT_TILE,'5,38');
 assert.notEqual(COURT_TILE,WEST_APRON_TILE);assert.ok(!CLOTH_TILES.includes(WEST_APRON_TILE));
 const target=(keys)=>({keys:new Set(keys),pairs:keys.map(s=>s.split(',').map(Number))});
 const preview=key=>key===WEST_APRON_TILE?westApronLayer(T,A,null,base):null;
 const base=new T.MeshStandardMaterial(),stock={district:'stock'},live=new Map([...CLOTH_TILES,COURT_TILE].map(k=>[k,stock]));
 const dump=[],scenery=[];
 const api={
  progress(){},done(){},nextFrame:async()=>{},
  drop(v){v.westApron?.dispose();dump.push(v);},
  build(x,z){const key=x+','+z,westApron=preview(key),a={key,westApron};scenery.push(a);return a;},
  valid(prepared){
   assert.ok(westApronWindow(prepared,...points[0])?.floor(...points[0])>2.45);
   for(const p of points.slice(1))assert.equal(westApronWindow(prepared,...p),null);
   return true;
  },
  swap(q,detached){for(const [k,v] of live)if(!q.keys.has(k)){live.delete(k);api.drop(v);}for(const [k,v] of detached)live.set(k,v);},
 };
 const west=target([WEST_APRON_TILE,'7,28']);
 const cancelled=new AbortController();
 const first=await stageAtlasWindow(west,live,cancelled.signal,api);
 const stale=scenery.find(o=>o.key===WEST_APRON_TILE).westApron;
 assert.equal(westApronWindow(live,...points[0]),null);
 assert.ok(live.has(CLOTH_TILES[0])&&live.has(COURT_TILE));
 cancelled.abort();assert.throws(first,/abort/i);
 assert.equal(stale.floor(...points[0]),null);
 assert.ok(live.has(CLOTH_TILES[0])&&live.has(COURT_TILE));
 const second=await stageAtlasWindow(west,live,new AbortController().signal,api);
 assert.equal(westApronWindow(live,...points[0]),null);
 second();const added=westApronWindow(live,...points[0]);assert.notEqual(added,stale);
 assert.ok(added.floor(...points[0])>2.45);
 assert.equal(westApronWindow(live,...points[1]),null);
 assert.equal(westApronWindow(live,...points[2]),null);
 const leave=await stageAtlasWindow(target([...CLOTH_TILES,COURT_TILE]),live,new AbortController().signal,
  {...api,valid:()=>true});
 leave();assert.equal(added.floor(...points[0]),null);
 assert.deepEqual([...live.keys()],[...CLOTH_TILES,COURT_TILE]);assert.equal(westApronWindow(live,...points[0]),null);
 base.dispose();
});
