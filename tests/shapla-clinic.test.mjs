import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {CLINIC as D,CLINIC_INTAKE_ASSET} from '../src/clinic-site.mjs';
import {districtFloorAt,districtToWorld,districtTerrainHeightAt} from '../src/districts.mjs';
import {ROADS,WORLD,heightAt,sampleAt,tileAt} from '../src/world.mjs';

const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent('export function resolve(s,c,n){return s==="three"?{url:'+JSON.stringify(three)+',shortCircuit:true}:n(s,c)}'),import.meta.url);
const T=await import(three),{GLTFLoader}=await import('../vendor/three-0.180.0/loaders/GLTFLoader.js');
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const b=await readFile(new URL('../'+D.asset,import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
scene.updateMatrixWorld(true);
const t=(x,z)=>districtToWorld(D,x,z);
const q=(x,z)=>sampleAt(...t(x,z));
const sample=(x,z)=>districtFloorAt(D,D,...t(x,z),q(x,z).surfaceHeight)??q(x,z).surfaceHeight;
const collide=(x,z,r=.28)=>D.solids.some(o=>Math.abs(x-o.x)<o.w*.5+r&&Math.abs(z-o.z)<o.d*.5+r);
const routeArms=[
 [[0,24.98],[0,10.6],[0,8.06],[0,2.10],[0,-.2],[0,-5.55],[0,-8.21]],
 [[-10.18,24.92],[-10.18,19.43],[-10.18,8.10],[-6.21,8.10],[-6.21,4.49],[-9.40,4.49]],
 [[0,7.8],[1.2,5.4],[3.8,2.35],[7.79,1.43],[8.32,.06],[8.32,-5.32],[8.32,-8.6]],
 [[0,7.8],[-3.9,2.3],[-3.75,-2.65],[-8.50,-2.65],[-8.50,-5.25],[-8.50,-8.20]]
];
function ray(x,z,y,up=false,max=.15,scene_=scene){
 const r=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,up?1:-1,0),0,max);
 return r.intersectObject(scene_,true)[0];
}
function pairs(route,step=.10,os=[-.21,0,.21]){
 const result=[];
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z),N=Math.ceil(l/step);
  for(const o of os)for(let j=0;j<=N;j++)result.push([a[0]+x*j/N-z*o/l,a[1]+z*j/N+x*o/l,i,o,j]);
 }
 return result;
}
test('Shapla uses an empty metre-scale dry approach on its single existing owner tile',()=>{
 const tx=Math.floor(D.x/250),tz=Math.floor(D.z/250),placed=tileAt(tx,tz).features.find(x=>x.id===D.id);
 assert.deepEqual([tx,tz],[27,19]);assert.equal(placed.y,D.y);assert.equal(placed.scale,1);
 const nmap=[];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)nmap.push(...tileAt(tx+i,tz+j).features);
 assert.equal(nmap.filter(x=>x.id===D.id).length,1);
 for(const f of nmap){
  if(f.id===D.id||Math.hypot(f.x-D.x,f.z-D.z)>65)continue;
  const u=f.x-D.x,v=f.z-D.z,x=u*Math.cos(D.rotation)-v*Math.sin(D.rotation),z=u*Math.sin(D.rotation)+v*Math.cos(D.rotation),r=Math.hypot(f.width??4,f.depth??4)*.5;
  assert(!(Math.abs(x)<13.6+r&&z>-12.6-r&&z<9.25+r),f.id+' overlaps the existing clinic parcel');
 }
 let road=Infinity,water=Infinity;
 for(let x=-13.45;x<=13.45;x+=.45)for(let z=-12.34;z<=9.18;z+=.45){const p=q(x,z);water=Math.min(water,p.waterDistance);road=Math.min(road,p.roadDistance);}
 assert(road>10.6&&water>35);
 for(const path of D.paths){
  const [sx,sz]=path.points[0];assert.equal(q(sx,sz).roadId,'bazaar-spine');assert.equal(q(sx,sz).kind,'road');
  const [x,z]=path.points.at(-1),[a,c]=t(x,z);
  const actual=ray(x,z,.60,false,.60),y=districtTerrainHeightAt(a,c,heightAt);
  assert(actual.point.y+D.y-y>=.012);
 }
 assert.equal(q(...D.spawn).kind,'road');
 const moved=q(0,25);assert.ok(moved.roadDistance<-3.7);
 assert(ROADS.some(r=>r.id==='bazaar-spine'));
});
test('two visitor entrances and four accessible in-game rooms have native support, clearance and physical wall denial',()=>{
 let walks=0,support=0,maxStep=0;
 for(const route of routeArms){
  const prev=new Map();
  for(const [x,z,segment,offset,j] of pairs(route)){
   const v=q(x,z),y=sample(x,z);
   assert(v.waterDistance>20&&!collide(x,z),'route collision at '+[x.toFixed(2),z.toFixed(2)]);
   if(j){const jump=Math.abs(prev.get(offset)-y);maxStep=Math.max(maxStep,jump);assert(jump<.20);}
   prev.set(offset,y);
   if(y>v.surfaceHeight+.012){
    const hit=ray(x,z,y-D.y+.03);
    assert(hit&&Math.abs(hit.point.y-(y-D.y))<.009,'no model support at '+[x.toFixed(2),z.toFixed(2)]);
    support++;
   }
   assert(!ray(x,z,y-D.y+.11,true,1.97),'blocked standing headroom at '+[x.toFixed(2),z.toFixed(2)]);
   walks++;
  }
 }
 assert(walks>2600&&support>1900);
 for(const [x,z,axis] of [[-10.0,-3.78,0],[-4.35,-6.8,1],[-7.2,2.8,1],[9.73,5.8,1],[11.82,2.01,0]]){
  assert(collide(x,z),'wall or object not represented in collision '+[x,z]);
  const r=new T.Raycaster(new T.Vector3(x+axis*1.4,.72,z+(1-axis)*1.4),new T.Vector3(-axis,0,axis-1),0,1.58);
  assert.ok(r.intersectObject(scene,true).length,'missing an actual obstruction '+[x,z]);
 }
 assert.equal(ray(0,3.6,1.0,true,10),undefined,'the court must stay open to the sky');
 assert.equal(D.y+.48,3.662);
 const assembly=scene.children.find(x=>x.name.includes('courtyard_paving'));
 assert(assembly);
 const [probeX,probeZ]=[0,5.4], probeY=sample(probeX,probeZ)-D.y+.03;
 assert(ray(probeX,probeZ,probeY));
 assembly.visible=false;
 const without=scene.clone();without.remove(without.children.find(x=>x.name===assembly.name));
 assert.equal(ray(probeX,probeZ,probeY,false,.055,without),undefined,'removed support control did not fail');
 console.log(JSON.stringify({walkProbes:walks,nativeSupport:support,maxStep}));
});

test('clinic brick UVs share continuous course height on walls and keep a single small repeat map',()=>{
 const n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);
 const mat=g.materials.findIndex(m=>m.name==='Shapla | fired-clay running bond');
 assert.ok(mat>=0);
 const t=g.textures[g.materials[mat].pbrMetallicRoughness.baseColorTexture.index];
 const image=g.images[t.source],view=g.bufferViews[image.bufferView];
 assert.equal(image.name,'shapla-running-bond');
 assert.equal(image.mimeType,'image/png');
 assert.ok(view.byteLength<175000);
 const png=bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength);
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[896,448]);
 const sampler=g.samplers[t.sampler];
 assert.equal(sampler.wrapS??10497,10497);
 assert.equal(sampler.wrapT??10497,10497);
 const read=(i,j,k,count)=>{
  const a=g.accessors[i],v=g.bufferViews[a.bufferView];
  assert.equal(a.componentType,5126);
  return bin.readFloatLE((v.byteOffset??0)+(a.byteOffset??0)+(v.byteStride??count*4)*j+k*4);
 };
 let wall=0,ground=0;
 for(const m of g.meshes)for(const p of m.primitives)if(p.material===mat){
  const {POSITION:pos,NORMAL:normal,TEXCOORD_0:uv}=p.attributes;
  for(let j=0;j<g.accessors[pos].count;j++){
   const x=read(pos,j,0,3),y=read(pos,j,1,3),z=read(pos,j,2,3);
   const [a,h,c]=[0,1,2].map(k=>Math.abs(read(normal,j,k,3)));
   const horizontal=h>=Math.max(a,c);
   if(horizontal)ground++;else wall++;
   const u=(horizontal||a<=c?x:z)/2.88,v=1-(horizontal?z:y)/1.248;
   assert.ok(Math.abs(read(uv,j,0,2)-u)<.00001);
   assert.ok(Math.abs(read(uv,j,1,2)-v)<.00001);
  }
 }
 assert.ok(wall>14000&&ground>9000);
});

test('the optional intake fits the existing blockers and hides blank register from the side waiting cue',async()=>{
 const model=await readFile(new URL('../'+CLINIC_INTAKE_ASSET,import.meta.url));
 assert.ok(model.length<65000);
 const registration=JSON.parse(await readFile(new URL('../assets/districts/shapla-clinic/intake-placement.json',import.meta.url)));
 assert.equal(registration.assetBytes,model.length);
 assert.equal(registration.assetSha256,createHash('sha256').update(model).digest('hex'));
 assert.deepEqual(registration.translation,[D.x,D.y,D.z]);
 assert.deepEqual(registration.rotationQuaternion,[0,Math.sin(D.rotation/2),0,Math.cos(D.rotation/2)]);
 assert.deepEqual(registration.ownerTile,[27,19]);
 const {scene:fit}=await new GLTFLoader().parseAsync(model.buffer.slice(model.byteOffset,model.byteOffset+model.byteLength),'');
 fit.updateMatrixWorld(true);
 const desk=D.solids.find(o=>o.x===-2.56&&o.z===-8.80),wall=D.solids.find(o=>o.z===-10.82);
 assert.ok(desk&&wall);
 const inside=(o,x,z,extra=0)=>Math.abs(x-o.x)<=o.w/2+extra&&Math.abs(z-o.z)<=o.d/2+extra;
 let caseCount=0,wallCount=0,paintCount=0,wing;
 fit.traverse(node=>{
  if(!node.isMesh)return;
  if(node.name.includes('privacy_wing'))wing=node.parent.name.includes('privacy_wing')?node.parent:node;
  for(let j=0;j<node.geometry.attributes.position.count;j++){
   const p=new T.Vector3().fromBufferAttribute(node.geometry.attributes.position,j).applyMatrix4(node.matrixWorld);
   if(p.y<.482&&!inside(desk,p.x,p.z)){
    assert.ok(p.y>=.4808&&p.y<=.4812);
    assert.ok(!collide(p.x,p.z));
    assert.ok(Math.abs(sample(p.x,p.z)-(D.y+.48))<1e-8);
    paintCount++;
   }else if(p.z< -10){
    assert.ok(inside(wall,p.x,p.z,.025));wallCount++;
   }else{
    assert.ok(inside(desk,p.x,p.z,1e-5),JSON.stringify(p));
    assert.ok(p.y>=.484-1e-6&&p.y<=2.004);
    caseCount++;
   }
  }
 });
 assert.ok(wing&&caseCount>350&&wallCount>20&&paintCount>=40);
 const sheet=new T.Vector3(-2.63,1.290,-8.829);
 function sees([x,z]){
  assert.ok(!collide(x,z));
  const eyes=new T.Vector3(x,sample(x,z)-D.y+1.67,z),D0=new T.Vector3().subVectors(sheet,eyes);
  const r=new T.Raycaster(eyes,D0.clone().normalize(),0,D0.length()-.016);
  return !r.intersectObject(wing,true).length;
 }
 assert.equal(sees([-.64,-8.10]),false,'waiting cue must not look directly at ledger');
 assert.equal(sees([-2.61,-7.52]),true,'service position must see the counter and register');
});
