import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {buildTile} from '../tools/export-world.mjs';
import * as w from '../src/world.mjs';
import {DISTRICTS,districtToLocal,districtToWorld,districtTerrainHeightAt,districtPathMesh,districtSolids} from '../src/districts.mjs';
import {contextDeckAt,contextGroundAt,contextPathDef,contextRecipe} from '../src/district-context.mjs';
const [school,market]=DISTRICTS;
const root=new URL('../',import.meta.url),url=p=>new URL(p,root).href,three=url('vendor/three-0.180.0/build/three.module.min.js');
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(three),{makeScenery}=await import('../src/scenery.mjs');
const {GLTFLoader}=await import(url('vendor/three-0.180.0/loaders/GLTFLoader.js'));
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const owner=[[27,7],[27,8],[33,30]],records=owner.flatMap(t=>w.tileAt(...t).features);
const planned=JSON.parse(await readFile(new URL('./fixtures/context-baseline.json',import.meta.url)));
const digest=data=>createHash('sha256').update(data).digest('hex');
const details=records.filter(f=>f.art),trees=records.filter(f=>f.contextShade);
const get=id=>records.find(f=>f.art===id);
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function shapePoints(feature){
 const scene=makeScenery([feature],{x:feature.x,z:feature.z},w.heightAt),out=[];
 const matrix=new T.Matrix4(),p=new T.Vector3();scene.updateMatrixWorld(true);
 for(const m of scene.children)if(m.isMesh)for(let i=0;i<(m.isInstancedMesh?m.count:1);i++){
  if(m.isInstancedMesh){m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld);}else matrix.copy(m.matrixWorld);
  const a=m.geometry.attributes.position;
  for(let j=0;j<a.count;j++){p.fromBufferAttribute(a,j).applyMatrix4(matrix);out.push([p.x,p.y,p.z]);}
 }
 scene.userData.discard();return out;
}
function fits(f,x,z,pad=0){
 const [u,v]=districtToLocal(f,x,z);
 return Math.abs(u)<f.width/2+pad&&Math.abs(v)<f.depth/2+pad;
}
const dist=(x,z,[a,b],[c,d])=>{
 const u=c-a,v=d-b,t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));
 return Math.hypot(x-a-u*t,z-b-v*t);
};
function routes(d){return {original:d.paths,visible:contextPathDef(d).paths};}
function boundsFor(f){return records.filter(p=>p!==f&&near(p,f)<25);}
test('exact sealed art is unchanged; 12 selected grove anchors follow measured dry/road bounds',async()=>{
 for(const [d,rows] of [school,market].map((d,i)=>[d,planned.districts[i][1]])){
  const select=trees.filter(f=>f.district===d.id);assert.equal(select.length,6);
  for(const f of select){
   const expected=rows.find(p=>p.id===f.id);assert(expected);
   const [u,v]=districtToLocal(d,f.x,f.z);assert(Math.abs(u-expected.u)+Math.abs(v-expected.v)<1e-8);
   const R=f.canopyLimit;
   let minRoad=Infinity,minDry=Infinity;
   for(let i=0;i<48;i++){
    const a=i*Math.PI/24,q=w.sampleAt(f.x+R*Math.cos(a),f.z+R*Math.sin(a));
    minRoad=Math.min(minRoad,q.roadDistance);minDry=Math.min(minDry,q.waterDistance);
   }
   assert(minRoad>=1.64&&minDry>2.20,f.id+' exceeds dry and road boundaries: '+[minRoad,minDry]);
   const body=shapePoints(f),crown=Math.max(...body.map(([x,,z])=>Math.hypot(f.x-x,f.z-z)));
   assert(crown<R-.02,f.id+' compact browser canopy exceeded its verified envelope '+crown+' / '+R);
   for(const path of routes(d).visible){
    const gap=Math.min(...path.points.slice(1).map((b,i)=>dist(u,v,path.points[i],b)))-path.width*.5-R;
    assert(gap>=.68,f.id+' occupies a walking path, crown clearance '+gap);
   }
   for(const other of boundsFor(f)){
    if(other.kind==='district'||other.kind==='dressing')continue;
    assert(!fits(other,f.x,f.z,R*.70),f.id+' touches seeded '+other.id);
   }
  }
  const path=d.asset;
  assert.equal(digest(await readFile(new URL(url(path)))),planned.native[path]);
 }
});
test('context uses existing instanced draw groups and does not replace any seeded feature',()=>{
 for(const [tx,tz] of owner){
  const now=w.tileAt(tx,tz),same=now.features.filter(f=>!f.art&&!f.contextShade&&f.kind!=='arrival');
  assert.equal(digest(JSON.stringify(same)),planned.tiles[[tx,tz].join(',')]);
  const meshes=[same,now.features].map(rows=>makeScenery(rows,now.origin,w.heightAt));
  const groups=s=>s.children.filter(m=>m.isInstancedMesh).map(m=>m.userData.shape).sort();
  assert.deepEqual(groups(meshes[0]),groups(meshes[1]));
  for(const s of meshes)s.userData.discard();
 }
 assert.equal(details.length,5);
 const remote=w.tileAt(28,20);assert.equal(digest(JSON.stringify(remote.features)),planned.tiles['28,20']);
});
test('dry shed, perch and goods stay off the public road; hull floats beside the timber stair',()=>{
 for(const art of ['school-perch','loading-goods','weigh-stall']){
  const f=get(art),pts=shapePoints(f);let road=Infinity,dry=Infinity;
  for(const [x,,z] of pts){
   const q=w.sampleAt(x,z);road=Math.min(road,q.roadDistance);dry=Math.min(dry,q.waterDistance);
  }
  assert(road>2&&dry>5,art+' clearance '+[road,dry]);
  assert(contextRecipe(art).solids.length>0);
 }
 const boat=get('cargo-dingi'),keel=shapePoints(boat).filter(([,y])=>y<.64);
 assert(keel.length>100);
 for(const [x,y,z] of keel){
  const q=w.sampleAt(x,z),ground=districtTerrainHeightAt(x,z,w.heightAt);
  assert(q.waterId==='north-cut'&&q.waterDistance<-.60&&y>Math.max(q.height,ground)+.04,
   'hull grounded or water overlap '+[x,y,z,q.waterDistance,q.height,ground]);
 }
 const [xx,zz]=districtToWorld(market,-26.2,2.24),bad={...boat,x:xx,z:zz};
 const badPoints=shapePoints(bad).filter(([,y])=>y<.64);
 assert(badPoints.some(([x,,z])=>w.sampleAt(x,z).waterDistance>0),'the injected boat-on-bank control should fail');
});
test('new dirt lanes are dry, physically clear and join the two usable destinations',()=>{
 const p=records.find(r=>r.id===market.id),paths=contextPathDef(market).paths.slice(market.paths.length);
 const scene=makeScenery(records.filter(f=>f.district===market.id||near(f,p)<45),{x:0,z:0},w.heightAt);
 const colliders=[...scene.userData.colliders,...districtSolids(market,p)].map(a=>({x:a.x,z:a.z,width:a.w,depth:a.d,rotation:a.yaw}));
 for(const [i,path] of paths.entries()){
  const points=path.points;
  for(let j=1;j<points.length;j++){
   const [a,b]=points[j-1],[c,d]=points[j],u=c-a,v=d-b,length=Math.hypot(u,v),samples=Math.ceil(length/.13);
   for(let k=0;k<=samples;k++)for(const side of [-.23,0,.23]){
    const [x,z]=districtToWorld(market,a+u*k/samples-v*side/length,b+v*k/samples+u*side/length);
    assert(w.sampleAt(x,z).waterDistance>3.8,'dirt path attempted to substitute for the water deck');
    assert(!colliders.some(r=>fits(r,x,z,.28)),'lane collides at '+[i,j,k,side,x,z]);
   }
  }
 }
 const dockPoint=districtToWorld(market,...paths[0].points.at(-1)),dockY=contextDeckAt(...dockPoint);
 assert.equal(dockY,1.95);
 const shed=districtToWorld(market,...paths[1].points.at(-1)),counter=get('weigh-stall');
 assert(fits(counter,...shed,.028)&&!colliders.some(r=>fits(r,...shed,.28)));
 const m=districtPathMesh(contextPathDef(market),p,w.heightAt);
 assert(m.indices.length>1400);
 scene.userData.discard();
});
test('actual packed stair supports return from afloat dock with no naked water shortcut',async()=>{
 const deck=get('loading-deck'),dims=[27,7],r=buildTile(w,...dims,{segments:32,textureSize:8});
 const {scene}=await new GLTFLoader().parseAsync(r.bytes.buffer.slice(r.bytes.byteOffset,r.bytes.byteOffset+r.bytes.byteLength),'');
 scene.updateMatrixWorld(true);
 const mesh=scene.getObjectByName(deck.id);assert(mesh);
 const runtime=makeScenery([deck],{x:deck.x,z:deck.z},w.heightAt);runtime.updateMatrixWorld(true);
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
 for(const v of [1.98,2.24,2.50]){
  let previous=null,overWater=0;const levels=[];
  for(let n=0;n<=156;n++){
   const local=-21.75023-n*.043;const [x,z]=districtToWorld(market,local,v),q=w.sampleAt(x,z),deckY=contextDeckAt(x,z),ground=contextGroundAt(x,z,w.heightAt,q.surfaceHeight),y=Math.max(ground??q.surfaceHeight,deckY??-Infinity);
   if(previous!==null)assert(Math.abs(y-previous)<.22,'timber route step is too high '+[local,v,y,previous]);previous=y;
   if(deckY!==null){
    const n2=nodeY(new T.Vector3(x,deckY+.043,z),down,.11);
    assert(n2&&Math.abs(n2.point.y-deckY)<.003,'portable wooden asset floor differs from actual walk support: '+[local,v,deckY,n2?.point.y]);
    const shown=ray.intersectObject(runtime,true)[0];
    assert(shown&&Math.abs(n2.point.y-shown.point.y)<.000015,'instanced browser and packed GLB stair surfaces differ '+[local,v,deckY,n2?.point.y,shown?.point.y]);
    assert(deckY>=q.surfaceHeight-.003&&deckY>=districtTerrainHeightAt(x,z,w.heightAt)-.015);
    assert(!nodeY(new T.Vector3(x,deckY+.03,z),up,2.05),'railing pierced verified aisle');
    if(q.waterDistance<0)overWater++;
    if(!levels.includes(deckY))levels.push(deckY);
   }
  }
  assert.equal(levels.length,10);assert(overWater>11);
 }
 for(const p of [[-29.25,2.24],[-28.9,3.32],[-28.8,1.25]]){
  const [x,z]=districtToWorld(market,...p);assert(w.sampleAt(x,z).waterDistance<0);assert.equal(contextDeckAt(x,z),null);
 }
 for(let i=1;i<=9;i++)for(const delta of [-.001,.001]){
  const [x,z]=districtToWorld(market,-22.25-i*.47+delta,2.24),y=contextDeckAt(x,z);
  const hit=nodeY(new T.Vector3(x,y+.043,z),down,.11),shown=ray.intersectObject(runtime,true)[0];
  assert(hit&&shown&&Math.abs(hit.point.y-y)<.003&&Math.abs(hit.point.y-shown.point.y)<.000015,'one side of the tread seam lacks support');
 }
 const f=r.features.find(r=>r.art==='cargo-dingi'),boat=scene.getObjectByName(f.id),water=scene.getObjectByName('Water');assert(f&&boat&&water);
 for(const v of [-1.70,-.80,0,.80,1.70])for(const u of [-.22,.22]){
  const [x,z]=districtToWorld(f,u,v);
  ray.set(new T.Vector3(x,.73,z),down);ray.far=.20;
  assert(ray.intersectObject(water,true).some(o=>Math.abs(o.point.y-.60)<1e-5),'sealed GLB boat needs water under the working hull');
 }
 runtime.userData.discard();
 function nodeY(O,D,far){ray.set(O,D);ray.far=far;return ray.intersectObject(mesh,true)[0];}
});
