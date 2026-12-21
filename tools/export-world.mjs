import {HAAT_FISHING_TILE,FISHING_MARGIN_NAME,haatFishingMargin} from '../src/haat-fishing-margin.mjs';
import {EAST_DRYING_NAME,EAST_DRYING_TILE,eastDryingCourtData,eastCourtCoverage} from '../src/east-drying-court.mjs';
import {MUD_REACH_TILE,haatMud} from '../src/haat-mud-reach.mjs';
import {COURT_TILE,COURT_STALL,southwestCourtData,courtSoilColor} from '../src/southwest-cycle-court.mjs';
import {CLOTH_NAME,CLOTH_TILES,clothRouteData} from '../src/northeast-cloth-route.mjs';
import {BACKCOUNTRY_TILES,backcountryData} from '../src/haat-backcountry.mjs';
import {doorCourtMesh,isDoorCourt} from '../src/kashbank-doorcourt.mjs';
import {gableFaces} from '../src/roof-gables.mjs';
import {HAAT_FRINGE_TILE,oppositeFringeData} from '../src/haat-opposite-fringe.mjs';
import {HOGLA_TILE,eastHoglaData,yardSoilColor} from '../src/east-hogla-yard.mjs';
import {VERGE_TILE,BANK_BRIDGE,southBankData,bankSoilColor} from '../src/south-cut-verge.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import { readFileSync } from 'node:fs';
import { mkdir, writeFile, rename, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { districtById, districtPathMesh, districtPlacement, districtTerrainHeightAt } from '../src/districts.mjs';
import { teaApronMesh } from "../src/bazaar-tea-apron.mjs";
import {schoolGardenData,gardenPathUV} from '../src/riverside-learning-garden.mjs';
import {washYardData,washYardId} from '../src/riverside-wash-yard.mjs';
import {WEAVER,weaverHostRecipe} from '../src/union-weaver.mjs';
import { contextPathDef, contextRecipe } from '../src/district-context.mjs';
import { haatArrivalGeometry, haatArrivalOwner } from '../src/haat-arrival.mjs';
import { bridgeBedRange, bridgeSupportParts } from '../src/bridge-supports.mjs';
import { dressUnits } from '../src/instance-shapes.mjs';
import {WORKING_DINGI_ID,DINGI_ROUGHNESS,workingDingi,workingDingiAtlas} from '../src/haat-working-dingi.mjs';
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Vector3, Quaternion, Matrix4, Matrix3, Euler } from '../vendor/three-0.180.0/build/three.module.min.js';

const sha = b => createHash('sha256').update(b).digest('hex');
const vec = (x,y,z) => [x,y,z];
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const mix = (a,b,t) => a+(b-a)*t;
const norm = a => {const d=Math.hypot(...a)||1; return a.map(x=>x/d);};
const linear = c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
const srgb = c => c <= .0031308 ? c*12.92 : 1.055*c**(1/2.4)-.055;
function eastDryingAlbedo(x,z,c,sz){
 // Reuse the browser's small terrain mask, not its WebGL material-atlas
 // shaders. Area sampling prevents the narrow aisle from disappearing at
 // normal tile atlas resolution. Keep every unrelated texel unchanged.
 const h=sz/2;
 if(x+h<=11324.7||x-h>=11342||z+h<=7106.9||z-h>=7115)return c;
 let w=0;
 for(const a of [-.375,-.125,.125,.375])for(const b of [-.375,-.125,.125,.375]){
  const X=x+a*sz,Z=z+b*sz;
  if(X>11324.7&&X<11342&&Z>7106.9&&Z<7115)w+=eastCourtCoverage(X,Z)/16;
 }
 return w?[.263,.185,.106].map((soil,i)=>Math.round(255*srgb(mix(linear(c[i]/255),soil,w)))):c;
}
const named = n => String(n).replace(/[^A-Za-z0-9_.-]/g,'_');
const tau = Math.PI*2;
const json = v => JSON.stringify(v,null,2)+'\n';
const tint = (rgb,f) => rgb.map(v=>clamp(Math.round(f*v),0,255));
const isInt=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const lut = Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=(i&1)?(0xedb88320^(i>>>1)):(i>>>1);return i>>>0;});
function png(w,h,raw) {
 const chunk=(name,b)=>{const t=Buffer.from(name);let c=0xffffffff;for(const v of Buffer.concat([t,b]))c=lut[(c^v)&255]^(c>>>8);const r=Buffer.alloc(12+b.length);r.writeUInt32BE(b.length);t.copy(r,4);b.copy(r,8);r.writeUInt32BE((c^0xffffffff)>>>0,r.length-4);return r;};
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=2;
 const s=Buffer.alloc(h*(1+3*w));for(let z=0;z<h;z++)raw.copy(s,z*(1+w*3)+1,z*w*3,(z+1)*w*3);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(s,{level:6})),chunk('IEND',Buffer.alloc(0))]);
}
class Glb {
 constructor(){this.g={asset:{version:'2.0',generator:'VIL portable world exporter'},scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],materials:[],buffers:[{}],bufferViews:[],accessors:[]};this.parts=[];this.size=0;}
 view(bytes,target){const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);const n=this.g.bufferViews.push({buffer:0,byteOffset:this.size,byteLength:b.length,...(target?{target}:{})})-1;this.parts.push(b);this.size+=b.length;const pad=(4-this.size%4)%4;if(pad){this.parts.push(Buffer.alloc(pad));this.size+=pad;}return n;}
 acc(vals,ct,type,target,minmax=false,normalized=false){const c={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type];const A={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[ct];const arr=A.from(vals);const a={bufferView:this.view(arr,target),componentType:ct,count:arr.length/c,type,...(normalized?{normalized:true}:{})};if(minmax){a.min=Array(c).fill(Infinity);a.max=Array(c).fill(-Infinity);for(let i=0;i<arr.length;i++){a.min[i%c]=Math.min(a.min[i%c],arr[i]);a.max[i%c]=Math.max(a.max[i%c],arr[i]);}} return this.g.accessors.push(a)-1;}
 mat(name,color,roughness=1,metallic=0){return this.g.materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...color.map(x=>linear(x/255)),1],roughnessFactor:roughness,metallicFactor:metallic}})-1;}
 textureMaterial(bytes){this.g.images=[{name:'Local terrain albedo',mimeType:'image/png',bufferView:this.view(bytes)}];this.g.samplers=[{wrapS:33071,wrapT:33071,magFilter:9729,minFilter:9987}];this.g.textures=[{source:0,sampler:0}];const m=this.mat('Earth, paths and crops',[255,255,255]);this.g.materials[m].pbrMetallicRoughness.baseColorTexture={index:0};return m;}
 prim(data,mat){const p={attributes:{POSITION:this.acc(data.pos,5126,'VEC3',34962,true),NORMAL:this.acc(data.nor,5126,'VEC3',34962)},indices:this.acc(data.idx,data.pos.length/3>65535?5125:5123,'SCALAR',34963),material:mat};if(data.uv?.length)p.attributes.TEXCOORD_0=this.acc(data.uv,5126,'VEC2',34962);if(data.rgbaFloat?.length)p.attributes.COLOR_0=this.acc(data.rgbaFloat,5126,'VEC4',34962);else if(data.colFloat?.length)p.attributes.COLOR_0=this.acc(data.colFloat,5126,'VEC3',34962);else if(data.col?.length)p.attributes.COLOR_0=this.acc(data.col,5121,'VEC4',34962,false,true);return p;}
 mesh(name,primitives){return this.g.meshes.push({name,primitives})-1;}
 node(o,parent){const n=this.g.nodes.push(o)-1;if(parent!==undefined)(this.g.nodes[parent].children??=[]).push(n);return n;}
 finish(){this.g.buffers[0].byteLength=this.size;const s=Buffer.from(JSON.stringify(this.g));const js=Buffer.alloc((s.length+3)&~3,32);s.copy(js);const bin=Buffer.concat(this.parts,this.size);const out=Buffer.alloc(28+js.length+bin.length);out.writeUInt32LE(0x46546c67);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(js.length,12);out.writeUInt32LE(0x4e4f534a,16);js.copy(out,20);out.writeUInt32LE(bin.length,20+js.length);out.writeUInt32LE(0x004e4942,24+js.length);bin.copy(out,28+js.length);return out;}
}
const blank=()=>({pos:[],nor:[],idx:[],col:[],uv:[]});
function tri(d,a,b,c,rgb,force){const n=force||norm([(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])]);const base=d.pos.length/3;d.pos.push(...a,...b,...c);d.nor.push(...n,...n,...n);d.idx.push(base,base+1,base+2);if(rgb){const col=rgb.map(v=>Math.round(linear(v/255)*255));d.col.push(...col,255,...col,255,...col,255);}}
function quad(d,a,b,c,e,col){tri(d,a,b,c,col);tri(d,a,c,e,col);}
function box(d,x,y,z,w,h,l,c){const a=[x-w/2,y,z-l/2],b=[x+w/2,y,z-l/2],e=[x+w/2,y,z+l/2],f=[x-w/2,y,z+l/2];const top=p=>[p[0],p[1]+h,p[2]],A=top(a),B=top(b),E=top(e),F=top(f);
 quad(d,b,a,A,B,c);quad(d,e,b,B,E,c);quad(d,f,e,E,F,c);quad(d,a,f,F,A,c);quad(d,F,E,B,A,c);quad(d,a,b,e,f,c);}
function ring(d,x,z,y,r,y2,r2,n,c){for(let i=0;i<n;i++){const a=tau*i/n,b=tau*(i+1)/n;const p=(theta,rr,yy)=>[x+rr*Math.cos(theta),yy,z+rr*Math.sin(theta)];quad(d,p(b,r,y),p(a,r,y),p(a,r2,y2),p(b,r2,y2),tint(c,.94+.12*(i%2)));}}
function prototype(kind){const d=blank();const wood=[117,80,51],tin=[120,137,137],roof=[109,89,73];
 if(['house','workshop','shop','teaStall'].includes(kind)){
 const shop=kind!=='house';const w=shop?8:6.6,l=shop?5:5.4,h=shop?3.1:2.9,wy=.32;
 const wall=shop?[169,130,87]:[156,146,113];box(d,0,0,0,w+.44,wy,l+.45,[123,108,88]);
 // Preserve the extents which will actually be transmitted as Float32.
 d.footing={end:d.pos.length,w:2*Math.fround((w+.44)/2),d:2*Math.fround((l+.45)/2)};
 box(d,0,wy,0,w,h,l,wall);
 const f=z=>[-w/2-.46,h+wy-.05,z],r=z=>[w/2+.46,h+wy-.05,z],t=x=>[x,h+wy+1.35,0];const zz=l/2+.60;
 quad(d,f(zz),r(zz),t(w/2+.46),t(-w/2-.46),tin);quad(d,r(-zz),f(-zz),t(-w/2-.46),t(w/2+.46),tint(tin,.88));
 for(const x of[-w/2,w/2]){let a=[x,h+wy,l/2],b=[x,h+wy,-l/2],c=[x,h+wy+1.27,0];if(x<0)tri(d,a,b,c,wall);else tri(d,b,a,c,wall);}
 box(d,0,wy,l/2+.025,1.05,2.15,.045,[65,83,75]);
 for(const x of[-w*.32,w*.32]){box(d,x,1.14,l/2+.035,1.05,1.08,.07,[61,83,80]);box(d,x,1.19,l/2+.082,.08,.97,.05,wood);}
 if(shop){
  const underside=2.65,z=l/2+1.52,posts=[];
  box(d,0,underside,l/2+.78,w+.36,.14,1.78,roof);
  for(const x of[-w*.42,w*.42]){
   const begin=d.pos.length;
   box(d,x,0,z,.12,2.66,.12,wood);posts.push({x,z,begin,end:d.pos.length});
  }
  d.awning={underside,posts};
  box(d,-w*.25,.4,l/2+.77,2.1,.15,.45,wood);
 }
 }else if(kind==='tree'){
 ring(d,0,0,0,.23,3,.17,7,wood);for(const [x,z,y,r] of [[0,0,2.3,2.2],[-1,.3,2.8,1.55],[1,.2,3.05,1.6]]){ring(d,x,z,y,.26,y+1.0,r,8,[61,101,49]);ring(d,x,z,y+1.0,r,y+2.65,.10,8,[79,122,59]);}
 }else if(kind==='palm'){
 ring(d,0,0,0,.22,6,.105,8,[122,108,76]);for(let k=0;k<10;k++){const a=k*tau/10,dx=Math.cos(a),dz=Math.sin(a),vx=-dz*.34,vz=dx*.34;const base=[0,6.1,0],tip=[dx*3.05,5.35+(k%3)*.12,dz*3.05],m=[dx*1.22,6.70,dz*1.22],L=[m[0]+vx,m[1]-.20,m[2]+vz],R=[m[0]-vx,m[1]-.20,m[2]-vz];quad(d,base,L,tip,m,[70,110,55]);quad(d,base,m,tip,R,[81,131,62]);}
 }else if(kind==='ghat'){for(let i=0;i<7;i++)box(d,0,0,1.25-i*.4,3.0,.14*(i+1),.46,[144,117,87]);}
 else if(kind==='bridge'){box(d,0,.55,0,4,.4,12,[130,113,89]);for(const side of[-1,1]){for(let i=-2;i<=2;i++)box(d,side*1.85,.95,i*2.6,.11,.95,.11,wood);box(d,side*1.85,1.80,0,.13,.13,11.8,wood);}}
 else if(kind==='boat'){const a=[0,.07,-2.6],b=[0,.07,2.6],l=[-.72,.54,0],r=[.72,.54,0],lo=[0,-.12,0];tri(d,a,l,b,wood);tri(d,a,b,r,wood);tri(d,a,lo,l,tint(wood,.8));tri(d,b,l,lo,tint(wood,.8));tri(d,a,r,lo,wood);tri(d,b,lo,r,wood);}
 else return null;return d;}
const heroKit={house:'homestead',shop:'tea-stall',teaStall:'tea-stall',ghat:'pond-ghat'};
const kitCache=new Map();
export function authoredAssetPath(key){
 if(['homestead','tea-stall','pond-ghat'].includes(key))return 'assets/models/'+key+'.glb';
 if(key==='mango-shade')return 'assets/flora/shade-tree/mango-shade.glb';
 return districtById(key)?.asset??null;
}
function getKit(key){
 if(kitCache.has(key))return kitCache.get(key);
 const source=authoredAssetPath(key);if(!source)throw Error('Unknown authored asset '+key);
 const b=readFileSync(new URL('../'+source,import.meta.url));if(b.toString('ascii',0,4)!=='glTF'||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length)throw Error('Invalid authored GLB: '+key);
 const n=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n),roots=g.scenes[g.scene??0].nodes;
 const flat=!districtById(key);
 if(g.buffers.length!==1||g.buffers[0].uri||g.buffers[0].byteLength>bin.length||g.extensionsRequired?.length||g.extensionsUsed?.length||g.animations?.length||g.skins?.length||g.cameras?.length||g.images?.some(i=>i.uri||i.bufferView===undefined)||g.nodes.some(o=>o.skin!==undefined||o.camera!==undefined||o.weights))throw Error('Unsupported static asset structure in '+key);
 const seen=new Set();function validateNode(id){const o=g.nodes[id];if(!o||seen.has(id))throw Error('Invalid authored node hierarchy in '+key);seen.add(id);
  if(o.mesh!==undefined&&!g.meshes[o.mesh])throw Error('Invalid authored mesh node in '+key);for(const j of o.children??[])validateNode(j);}
 for(const i of roots)validateNode(i);
 let size=null;
 if(flat){
  if(g.nodes.some(o=>o.translation||o.rotation||o.scale||o.matrix||o.children||o.mesh===undefined))throw Error('Unsupported hero dimensions in '+key);
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);for(const id of roots)for(const p of g.meshes[g.nodes[id].mesh].primitives){const a=g.accessors[p.attributes.POSITION];for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],a.min[i]);hi[i]=Math.max(hi[i],a.max[i]);}}size=hi.map((v,i)=>v-lo[i]);
 }
 const result={g,bin,roots,flat,sha256:sha(b),size};kitCache.set(key,result);return result;
}
function appendKit(glb,k){
 const {g,bin}=k, dst=glb.g;
 const views=g.bufferViews.map(v=>{const ofs=v.byteOffset??0,id=glb.view(bin.subarray(ofs,ofs+v.byteLength),v.target);if(v.byteStride)dst.bufferViews[id].byteStride=v.byteStride;return id;});
 const acc=g.accessors.map(a=>{if(a.sparse||a.bufferView===undefined)throw Error('No sparse kit accessors supported');return dst.accessors.push({...a,bufferView:views[a.bufferView]})-1;});
 const images=g.images.map(o=>dst.images.push({...o,bufferView:views[o.bufferView]})-1);
 const samplers=g.samplers.map(o=>dst.samplers.push({...o})-1);
 const textures=g.textures.map(o=>dst.textures.push({...o,source:images[o.source],...(o.sampler!==undefined?{sampler:samplers[o.sampler]}:{})})-1);
 const materials=g.materials.map(o=>{const m=structuredClone(o),p=m.pbrMetallicRoughness??{};for(const q of [p.baseColorTexture,p.metallicRoughnessTexture,m.normalTexture,m.occlusionTexture,m.emissiveTexture])if(q)q.index=textures[q.index];return dst.materials.push(m)-1;});
 const meshes=g.meshes.map(m=>glb.mesh(m.name,m.primitives.map(p=>{
  if(p.targets)throw Error('Morph targets are not supported in the static village kit');
  return {...p,attributes:Object.fromEntries(Object.entries(p.attributes).map(([k,a])=>[k,acc[a]])),...(p.indices!==undefined?{indices:acc[p.indices]}:{}),...(p.material!==undefined?{material:materials[p.material]}:{})};
 })));
 function binding(id){const o=g.nodes[id],node={name:o.name,...(o.mesh!==undefined?{mesh:meshes[o.mesh]}:{})};
  if(!k.flat)for(const key of ['matrix','translation','rotation','scale','extras'])if(o[key]!==undefined)node[key]=o[key];
  return {node,children:(o.children??[]).map(binding)};
 }
 return k.roots.map(binding);
}
function addKitNodes(glb,nodes,parent){for(const r of nodes){const id=glb.node({...r.node},parent);addKitNodes(glb,r.children,id);}}
function pathGeometry(def,f,api,options){
 const {positions:pos,indices:idx}=districtPathMesh(contextPathDef(def),f,api.heightAt,options),nor=Array(pos.length).fill(0);
 for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  if(!(y>0))throw Error('Invalid district approach triangle in '+def.id);
  for(const v of [a,b,c]){nor[v]+=x;nor[v+1]+=y;nor[v+2]+=z;}}
 for(let i=0;i<nor.length;i+=3){const d=Math.hypot(nor[i],nor[i+1],nor[i+2]);if(!(d>0))throw Error('Unused district approach vertex in '+def.id);nor[i]/=d;nor[i+1]/=d;nor[i+2]/=d;}
 return {pos,nor,idx};
}
function checkedDistricts(api,features,tx,tz,L){const definitions=new Map();
 for(const f of features){if(f.kind!=='district')continue;
  if(definitions.has(f.id))throw Error('Duplicate district '+f.id);
  const def=districtById(f.id);if(!def||f.asset!==def.asset)throw Error('Invalid district asset '+f.id);
  if(Math.floor(def.x/L)!==tx||Math.floor(def.z/L)!==tz||Math.floor(f.x/L)!==tx||Math.floor(f.z/L)!==tz)throw Error('District owner mismatch '+f.id);
  const shared=districtPlacement(def,api.heightAt);for(const axis of ['x','y','z','scale','rotation'])if(!Number.isFinite(shared[axis])||f[axis]!==shared[axis])throw Error('District transform mismatch '+f.id+' ('+axis+')');
  definitions.set(f.id,def);
 }return definitions;
}
function contextGeometry(art,recipe=contextRecipe(art)){
 if(!recipe)throw Error('Unknown context recipe: '+art);
 const d=blank(),A=new Vector3(),B=new Vector3(),P=new Vector3(),N=new Vector3(),Y=new Vector3(0,1,0),S=new Vector3();
 const Q=new Quaternion(),M=new Matrix4(),normal=new Matrix3();
 for(const p of recipe.parts){
  let geo;
  if(p.shape==='beam'){
   A.fromArray(p.a);B.fromArray(p.b).sub(A);const scale=B.length();
   Q.setFromUnitVectors(Y,B.clone().normalize());A.addScaledVector(B,.5);S.set(p.w,scale,p.w);geo=dressUnits.pole;
  }else{
   A.fromArray(p.point);S.fromArray(p.scale);Q.setFromEuler(new Euler(p.pitch??0,p.yaw??0,p.roll??0,'YXZ'));geo=dressUnits[p.shape];
  }
  M.compose(A,Q,S);normal.getNormalMatrix(M);
  const pos=geo.getAttribute('position'),nor=geo.getAttribute('normal'),base=d.pos.length/3,idx=geo.index;
  const col=[16,8,0].map(n=>Math.round(linear(((p.color>>n)&255)/255)*255));
  for(let i=0;i<pos.count;i++){
    P.fromBufferAttribute(pos,i).applyMatrix4(M);N.fromBufferAttribute(nor,i).applyNormalMatrix(normal);
    d.pos.push(P.x,P.y,P.z);d.nor.push(N.x,N.y,N.z);d.col.push(...col,255);
  }
  for(let i=0;i<(idx?.count??pos.count);i++)d.idx.push(base+(idx?idx.getX(i):i));
 }
 return d;
}
// The ordinary distance proxy has the front door in the middle and its
// facade farther inward. Bake this single pinned native host so the exact
// doorstep and dressed door touch their real wall, rather than floating.
function kashbankDoorHost(f){
 const w=f.width,d=f.depth,pad=.26,h=Math.min(f.height*.64,5.5),rw=w/2+.38,
  rise=Math.min(1.75,rw*.51),angle=Math.atan2(rise,rw),len=Math.hypot(rise,rw),z=d*.5;
 const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453123;return s-Math.floor(s);};
 const seed=f.x*.233+f.z*.721,variant=rnd(seed),
  wall=[0xb5a07c,0xbc936b,0x91a08b,0xbca880,0xb28f77,0xb7b4a1][Math.floor(rnd(seed+1)*6)],
  roof=[0x998576,0xa58c70,0x92877b,0x9e6047,0x9b8d71,0x909598][Math.floor(variant*6)];
 const parts=[],add=(x,y,z,w,h,d,color,roll=0,pitch=0)=>parts.push({shape:'box',point:[x,y,z],scale:[w,h,d],color,roll,pitch});
 add(0,pad*.5,0,w+.55,pad,d+.55,0x8d7861);add(0,pad+h*.5,0,w,h,d,wall);
 add(-rw/2,pad+h+rise/2,0,len+.1,.12,d+.9,roof,angle);add(rw/2,pad+h+rise/2,0,len+.1,.12,d+.9,roof,-angle);
 add(0,pad+h+rise+.03,0,.17,.15,d+.92,0x88796c);
 add(-w*.18,pad+.96,z+.045,1.04,1.93,.09,0x493f31);
 add(w*.24,pad+1.4,z+.045,.95,.87,.08,0x4e655e);add(w*.24,pad+1.4,z+.10,.07,.87,.10,0xa39071);add(w*.24,pad+.92,z+.12,1.08,.085,.20,0x77644f);
 if(variant>.31){add(0,pad+h*.84,z+.74,w*.94,.105,1.48,roof,0,.14);for(const side of [-1,1])add(side*w*.40,pad+h*.39,z+1.32,.12,h*.78,.12,0x76624d);}
 const out=contextGeometry(f.id,{parts}),fill=gableFaces(w,d,pad,h,rw,rise),color=[wall>>16&255,wall>>8&255,wall&255];
 for(let i=0;i<fill.length;i+=9)tri(out,fill.slice(i,i+3),fill.slice(i+3,i+6),fill.slice(i+6,i+9),color);
 return out;
}
function protoSize(data){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<data.pos.length;i++){const v=data.pos[i],j=i%3;lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v);}return hi.map((v,i)=>v-lo[i]);}
const known=new Set(['house','workshop','shop','teaStall','tree','palm','ghat','boat','bridge']);
const colors={land:[115,126,68],field:[123,141,63],road:[160,138,105],water:[76,99,82]};
function colorAt(s,x,z){
 let c=colors[s.kind]||colors.land;
 if(s.kind==='field'){const f=typeof s.fieldTone==='number'?s.fieldTone:.5;const palettes=[[105,134,65],[139,148,73],[102,144,80],[152,145,75]];const i=Math.floor(Math.abs(f)*4)%4;c=palettes[i];}
 if(s.kind==='road'&&/pav|major|trunk/.test(s.roadType||''))c=[120,119,109];
 const wave=.96+.025*Math.sin(x*.031+z*.102)+.025*Math.sin(x*.104-z*.050)+(s.kind==='field'?.045*Math.cos(x*.54+z*.25):0);return tint(c,wave);
}
function waterTri(out,pts,ds,Y){const poly=[];for(let i=0;i<3;i++){const j=(i+1)%3;if(ds[i]<=0)poly.push([pts[i][0],Y,pts[i][2]]);
 if((ds[i]<=0)!==(ds[j]<=0)){const t=clamp(ds[i]/(ds[i]-ds[j]),0,1);poly.push([mix(pts[i][0],pts[j][0],t),Y,mix(pts[i][2],pts[j][2],t)]);}}
 for(let k=1;k<poly.length-1;k++){const [a,b,c]=[poly[0],poly[k],poly[k+1]];if(Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))>1e-7)tri(out,a,b,c,null,[0,1,0]);}}
function optionsFor(api,tx,tz,N,T){
 const {width,depth,tileSize:L}=api.WORLD;
 const cols=width/L,rows=depth/L;
 if(!Number.isInteger(cols)||!Number.isInteger(rows)||L<=0||!isInt(tx,0,cols-1)||!isInt(tz,0,rows-1)||!isInt(N,4,256)||!isInt(T,8,1024))throw Error('Tile or quality outside supported bounds');
 return {width,depth,L,ox:tx*L,oz:tz*L};
}
// Fit the existing first masonry box to the exact portable terrain, which
// has different mesh dimensions and may use a different subdivision from the
// viewer. Keep the browser's dry, moderate-bank and 1.50 m limits. Never
// change a feature transform, make a new primitive, or fill the water margin.
function fitRoadFooting(api,N,f,y,rot,scale,def){
 const world=api.WORLD,L=world.tileSize,foot=def.data.footing;
 if(!foot||!api.terrainGridAt||!Number.isInteger(world.tilesX)||!Number.isInteger(world.tilesZ)||
    !['house','shop','teaStall'].includes(f.kind)||f.hero||f.landmark||
    typeof f.roadId!=='string'||!f.id?.startsWith(f.roadId+'-')||!scale.every(k=>Number.isFinite(k)&&k>0)||
    ![y,rot,f.x,f.z].every(Number.isFinite))return null;
 const w=foot.w*scale[0],d=foot.d*scale[2],hx=w/2,hz=d/2,c=Math.cos(rot),s=Math.sin(rot);
 const ex=Math.abs(c)*hx+Math.abs(s)*hz,ez=Math.abs(s)*hx+Math.abs(c)*hz;
 if(f.x-ex<0||f.z-ez<0||f.x+ex>world.width||f.z+ez>world.depth)return null;
 const bed=bridgeBedRange(world,api.terrainGridAt,N,f.x,f.z,hx,hz,c,s),water=world.waterLevel??.6;
 if(!bed||![bed.min,bed.max].every(Number.isFinite)||bed.min<water+.045||
    bed.max<bed.min||bed.max-bed.min>1.50)return null;
 const drop=y-bed.min;
 if(drop<=.08||drop+.02>1.50)return null;
 const nx=Math.ceil(w/1.4),nz=Math.ceil(d/1.4);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=(i/nx-.5)*w,v=(j/nz-.5)*d,wet=api.sampleAt(f.x+c*u+s*v,f.z-s*u+c*v);
  if(wet.kind==='water'||!(wet.waterDistance>=1.20))return null;
 }
 // The local base already has vertical sides and a level bottom. Changing
 // only its bottom vertices keeps all normals, colors, indices and roof/wall
 // positions byte-equivalent. Each house is still one mesh/one primitive.
 const p=def.data.pos.slice(),floor=-(drop+.02)/scale[1];
 for(let i=1;i<foot.end;i+=3)if(p[i]===0)p[i]=floor;
 return p;
}

// Portable kits have different roof/post locations and scales from the viewer.
// Seat only the original post bottoms on the actual emitted same-owner bed.
// Keep roof, door, trim, bench, matrices, topology and the earlier masonry fit.
function portableAwningFeet(api,N,f,y,rot,scale,art,ox,oz){
 const world=api.WORLD,L=world.tileSize;
 if(!art||!api.terrainGridAt||!Number.isInteger(world.tilesX)||!Number.isInteger(world.tilesZ)||
    !['shop','teaStall'].includes(f.kind)||f.hero||f.landmark||
    typeof f.roadId!=='string'||!f.id?.startsWith(f.roadId+'-')||!scale.every(k=>Number.isFinite(k)&&k>0)||
    ![y,rot,f.x,f.z].every(Number.isFinite))return null;
 const c=Math.cos(rot),s=Math.sin(rot),floor=[],water=world.waterLevel??.6;
 let hasGap=false;
 for(const p of art.posts){
  // Reconstruct the serialized Float32 rectangle, then apply the node's exact scale and yaw.
  const u0=Math.fround(p.x-.06)*scale[0],u1=Math.fround(p.x+.06)*scale[0],
   v0=Math.fround(p.z-.06)*scale[2],v1=Math.fround(p.z+.06)*scale[2],
   u=(u0+u1)/2,v=(v0+v1)/2,hx=(u1-u0)/2,hz=(v1-v0)/2;
  const x=f.x+u*c+v*s,z=f.z-u*s+v*c,ex=Math.abs(c)*hx+Math.abs(s)*hz,ez=Math.abs(s)*hx+Math.abs(c)*hz;
  if(x-ex<=ox+.001||z-ez<=oz+.001||x+ex>=ox+L-.001||z+ez>=oz+L-.001)return null;
  for(const [a,b] of [[u0,v0],[u0,v1],[u1,v0],[u1,v1],[u,v]]){
   const q=api.sampleAt(f.x+a*c+b*s,f.z-a*s+b*c);
   if(q.kind==='water'||q.bridge||q.ghat||!(q.waterDistance>=2&&q.roadDistance>1.70))return null;
  }
  const bed=bridgeBedRange(world,api.terrainGridAt,N,x,z,hx,hz,c,s);
  if(!bed||![bed.min,bed.max].every(Number.isFinite)||bed.min<water+.045||bed.max<bed.min||bed.max-bed.min>.24||
     y-bed.min+.020>1.10||y+Math.fround(art.underside)*scale[1]-bed.max<1.95)return null;
  hasGap||=y-bed.max>.12;
  floor.push(Math.min(0,(bed.min-.020-y)/scale[1]));
 }
 return hasGap?floor:null;
}
function fitPortableSite(glb,api,N,f,y,rot,scale,def,ox,oz){
 const masonry=fitRoadFooting(api,N,f,y,rot,scale,def);
 const feet=portableAwningFeet(api,N,f,y,rot,scale,def.data.awning,ox,oz);
 if(!masonry&&!feet)return def.mesh;
 const p=masonry??def.data.pos.slice();
 if(feet)for(const [j,post] of def.data.awning.posts.entries())
  for(let i=post.begin+1;i<post.end;i+=3)if(p[i]===0)p[i]=feet[j];
 const prim=glb.g.meshes[def.mesh].primitives[0];
 const detail=masonry&&feet?'fitted masonry footing and awning feet':masonry?'fitted masonry footing':'fitted awning feet';
 return glb.mesh(f.kind+' | '+detail,[{...prim,attributes:{...prim.attributes,POSITION:glb.acc(p,5126,'VEC3',34962,true)}}]);
}
export function buildTile(api,tx,tz,{segments=32,textureSize=96,includeHero=true}={}){
 const N=segments,T=textureSize,{width,depth,L,ox,oz}=optionsFor(api,tx,tz,N,T);
 const glb=new Glb(),land=blank(),water=blank(),tile=api.tileAt(tx,tz),features=tile.features;
 if(!Array.isArray(features))throw Error('tileAt must return a feature array');
 const districts=checkedDistricts(api,features,tx,tz,L);
 const sortingHosts=tx===7&&tz===25?features.filter(isDoorCourt):[];
 if(sortingHosts.length>1)throw Error('Duplicate Kashbank sorting-court host');
 const sortingHost=sortingHosts[0];
 const dryCourt=L===250&&tx+','+tz===EAST_DRYING_TILE;
 const bankBridge=tx+','+tz===VERGE_TILE?features.find(f=>f.id===BANK_BRIDGE):null;
 const rgb=Buffer.alloc(3*T*T);for(let z=0;z<T;z++)for(let x=0;x<T;x++){const X=ox+(x+.5)*L/T,Z=oz+(z+.5)*L/T;const raw=colorAt(api.sampleAt(X,Z),X,Z),c=tx+','+tz===COURT_TILE?courtSoilColor(X,Z,raw):tx+','+tz===HOGLA_TILE?yardSoilColor(X,Z,raw):bankBridge?bankSoilColor(bankBridge,X,Z,raw):raw,paint=dryCourt?eastDryingAlbedo(X,Z,c,L/T):c;const o=3*(z*T+x);rgb[o]=paint[0];rgb[o+1]=paint[1];rgb[o+2]=paint[2];}
 const mLand=glb.textureMaterial(png(T,T,rgb));const mWater=glb.mat('Delta water',[87,125,115],.32,.05);
 const mKit=glb.mat('Distance architecture and vegetation',[255,255,255],.89,0);glb.g.materials[mKit].doubleSided=true;
 const root=glb.node({name:'VIL_scene'}),base=glb.node({name:'Tile_'+tx+'_'+tz,translation:[ox,0,oz]},root);
 const dist=[],vert=[],waterY=Number.isFinite(api.WORLD.waterLevel)?api.WORLD.waterLevel:.6;
 const grid=api.terrainGridAt?.(tx,tz,N),xs=grid?.xs??Array.from({length:N+1},(_,i)=>ox+i*L/N),zs=grid?.zs??Array.from({length:N+1},(_,i)=>oz+i*L/N);
 const elevation=(X,Z)=>grid?grid.heightAt(X,Z):api.heightAt(X,Z);
 const normalAt=(X,Z)=>{
  const x1=clamp(X-1,0,width),x2=clamp(X+1,0,width),z1=clamp(Z-1,0,depth),z2=clamp(Z+1,0,depth);
  return norm([-(api.heightAt(x2,Z)-api.heightAt(x1,Z))/(x2-x1),1,-(api.heightAt(X,z2)-api.heightAt(X,z1))/(z2-z1)]);
 };
 const signedWater=(X,Z)=>{const s=api.sampleAt(X,Z);const d=Number.isFinite(s.waterDistance)?s.waterDistance:1;return s.kind==='water'?-Math.abs(d):Math.abs(d);};
 for(let z=0;z<zs.length;z++)for(let x=0;x<xs.length;x++){
  const X=xs[x],Z=zs[z],lx=X-ox,lz=Z-oz,y=elevation(X,Z);if(!Number.isFinite(y))throw Error('Invalid height at '+X+','+Z);
  const edge=grid?.coarseEdgeAt?.(X,Z);
  let normal,d;
  if(edge){const a=normalAt(edge.x0,edge.z0),b=normalAt(edge.x1,edge.z1);normal=norm(a.map((v,i)=>mix(v,b[i],edge.t)));d=mix(signedWater(edge.x0,edge.z0),signedWater(edge.x1,edge.z1),edge.t);}
  else{normal=normalAt(X,Z);d=signedWater(X,Z);}
  vert.push([lx,y,lz]);land.pos.push(lx,y,lz);land.nor.push(...normal);land.uv.push(lx/L,lz/L);dist.push(d);
 }
 for(let z=0;z<zs.length-1;z++)for(let x=0;x<xs.length-1;x++){const a=z*xs.length+x,b=a+1,c=a+xs.length,e=c+1;for(const ids of[[a,c,b],[b,c,e]]){land.idx.push(...ids);waterTri(water,ids.map(i=>vert[i]),ids.map(i=>dist[i]),waterY);}}
 glb.node({name:'Terrain',mesh:glb.mesh('Terrain',[glb.prim(land,mLand)])},base);
 if(water.idx.length)glb.node({name:'Water',mesh:glb.mesh('Water',[glb.prim(water,mWater)])},base);
 const objects=glb.node({name:'Village assets'},base);const prototypes=new Map(),kitBindings=new Map();let modeled=0,heroCount=0,dirt;

 const tileId=tx+','+tz;
 // Coarse terrain can move the sampled waterline far enough to cross the apron rows.
 // Leave that mode unmodified rather than exporting a disconnected relief mesh.
 if(tileId===MUD_REACH_TILE&&N>=32){
  const ground=terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz);
  const shelves=haatMud(ground,api.sampleAt,waterY);
  if(shelves){
   const geometry=new BufferGeometry();
   geometry.setAttribute('position',new BufferAttribute(shelves.positions,3));
   geometry.setIndex(new BufferAttribute(shelves.indices,1));geometry.computeVertexNormals();
   const name='Haat submerged-toe silt shelves',mat=glb.mat(name,[255,255,255],.96);
   glb.g.materials[mat].doubleSided=true;
   const mesh=glb.mesh(name,[glb.prim({pos:shelves.positions,nor:geometry.getAttribute('normal').array,
    colFloat:shelves.colors,idx:shelves.indices},mat)]);
   glb.node({name,mesh,extras:{fittedTile:tileId,collision:false}},objects);
   geometry.dispose();
  }
 }
 if(BACKCOUNTRY_TILES.includes(tileId)){
  const ground=terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz);
  let selectionGround=ground;
  if(N!==32){
   // Preserve the exact browser placements and random stream across export detail.
   // Feet and shed corners follow this GLB's triangles, not a floating default grade.
   const native=api.terrainGridAt?.(tx,tz,32),x32=native?.xs??Array.from({length:33},(_,i)=>ox+i*L/32),z32=native?.zs??Array.from({length:33},(_,i)=>oz+i*L/32);
   const p=[];
   for(const Z of z32)for(const X of x32)p.push(X-ox,native?.refined?native.heightAt(X,Z):api.sampleAt(X,Z).height??api.heightAt(X,Z),Z-oz);
   selectionGround=terrainTriangleSampler(Float32Array.from(p),x32.length,ox,oz);
  }
  const a=backcountryData(tileId,ground,api.sampleAt,features,selectionGround);
  if(a.triangles){
   const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(a.position,3));geo.computeVertexNormals();
   const name='Haat inland orchard and work yards',mat=glb.mat(name,[255,255,255],.93);
   glb.g.materials[mat].doubleSided=true;
   const ix=Array.from({length:a.position.length/3},(_,i)=>i);
   const mesh=glb.mesh(name,[glb.prim({pos:a.position,nor:geo.getAttribute('normal').array,colFloat:a.colors,idx:ix},mat)]);
   const localSolidFootprints=a.solids.map(({x,z,...rest})=>({x:x-ox,z:z-oz,...rest}));
   glb.node({name,mesh,extras:{backcountryTile:tileId,localSolidFootprints}},objects);
   geo.dispose();
  }
 }
 if(tx+','+tz===HAAT_FRINGE_TILE){
  const a=oppositeFringeData(terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz),api.sampleAt,features,waterY);
  if(a.indices.length){
   const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(a.positions,3));g.setIndex(a.indices);g.computeVertexNormals();
   const col=[];for(let i=0;i<a.colors.length;i+=3)col.push(...a.colors.slice(i,i+3).map(v=>Math.round(v*255)),255);
   glb.node({name:'Haat opposite-bank bamboo and sedges',mesh:glb.mesh('North Cut flood margin',[glb.prim({pos:a.positions,nor:g.getAttribute('normal').array,idx:a.indices,col},mKit)])},objects);
   g.dispose();
  }
 }
 if(CLOTH_TILES.includes(tileId)){
  const a=clothRouteData(tileId,terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz),api.sampleAt,features,waterY,{segments:N,portable:true});
  if(a?.indices.length){
   const geo=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(a.positions,3)).setIndex(a.indices);geo.computeVertexNormals();
   const mat=glb.mat(CLOTH_NAME,[255,255,255],.91);glb.g.materials[mat].doubleSided=true;
   glb.node({name:CLOTH_NAME,mesh:glb.mesh(CLOTH_NAME,[glb.prim({pos:a.positions,idx:a.indices,nor:geo.getAttribute('normal').array,colFloat:a.colors},mat)]),
    extras:{localSolidFootprints:a.solids.map(({x,z,...s})=>({x:x-ox,z:z-oz,...s}))}},objects);
   geo.dispose();
   const b=a.soil,soilGeo=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(b.positions,3)).setIndex(b.indices);soilGeo.computeVertexNormals();
   const dirtName=CLOTH_NAME+' worn ground',dirt=glb.mat(dirtName,[255,255,255],.96);
   glb.g.materials[dirt].alphaMode='BLEND';
   glb.node({name:dirtName,mesh:glb.mesh(dirtName,[glb.prim({pos:b.positions,idx:b.indices,nor:soilGeo.getAttribute('normal').array,rgbaFloat:b.rgba},dirt)]),
    extras:{collision:false,castShadow:false,portableVisibilityOffsetM:.0015}},objects);
   soilGeo.dispose();
  }
 }
 if(tx+','+tz===COURT_TILE){
  const a=southwestCourtData(features.find(f=>f.id===COURT_STALL),terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz),api.sampleAt);
  if(a){
   const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(a.pos,3));g.setIndex(a.idx);g.computeVertexNormals();
   const col=[];for(let i=0;i<a.col.length;i+=3)col.push(...a.col.slice(i,i+3).map(v=>Math.round(v*255)),255);
   glb.node({name:'Southwest tea-and-cycle court',mesh:glb.mesh('Southwest lane service and repair court',[glb.prim({pos:a.pos,nor:g.getAttribute('normal').array,idx:a.idx,col},mKit)])},objects);
   g.dispose();
  }
 }
 if(dryCourt){
  const ground=terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz);
  const a=eastDryingCourtData(ground,api.sampleAt,features,waterY);
  if(a.indices.length){
   const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(a.xyz,3)).setIndex(a.indices);
   g.computeVertexNormals();
   const mat=glb.mat(EAST_DRYING_NAME,[255,255,255],.92);
   glb.g.materials[mat].doubleSided=true;
   glb.node({name:EAST_DRYING_NAME,mesh:glb.mesh(EAST_DRYING_NAME,[
    glb.prim({pos:a.xyz,nor:g.getAttribute('normal').array,colFloat:a.rgb,idx:a.indices},mat)
   ])},objects);
   g.dispose();
  }
  // The same species and clipping materials as the browser's close kit.
  // glTF has no portable shadow flags or automatic LOD semantics.
  if(a.shade.length){
   const kit=getKit('mango-shade'),bindings=appendKit(glb,kit);
   for(const [x,z,size,turn] of a.shade){
    const parent=glb.node({name:'East River drying court mango',translation:[x-ox,ground(x,z),z-oz],
     rotation:[0,Math.sin(turn/2),0,Math.cos(turn/2)],scale:[size,size,size],
     extras:{source:authoredAssetPath('mango-shade'),sourceSha256:kit.sha256}},objects);
    addKitNodes(glb,bindings,parent);
   }
  }
 }
 if(tx+','+tz===HOGLA_TILE){
  const a=eastHoglaData(terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz),api.sampleAt,waterY);
  if(a?.idx.length){
   const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(a.pos,3));g.setIndex(a.idx);g.computeVertexNormals();
   const col=[];for(let i=0;i<a.col.length;i+=3)col.push(...a.col.slice(i,i+3).map(v=>Math.round(v*255)),255);
   glb.node({name:'East River hogla sorting yard',mesh:glb.mesh('East bank shade and working plants',[glb.prim({pos:a.pos,nor:g.getAttribute('normal').array,idx:a.idx,col},mKit)])},objects);
   g.dispose();
  }
 }
 if(tx+','+tz===VERGE_TILE){
  const art=southBankData(features.find(f=>f.id===BANK_BRIDGE),terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz));
  if(art){
   const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(art.pos,3));g.setIndex(art.idx);g.computeVertexNormals();
   const col=[];for(let i=0;i<art.col.length;i+=3)col.push(...art.col.slice(i,i+3).map(v=>Math.round(v*255)),255);
   glb.node({name:'South Cut wet-season verge',mesh:glb.mesh('Southeast bridge shoulder',[glb.prim({pos:art.pos,nor:g.getAttribute('normal').array,idx:art.idx,col},mKit)])},objects);
   g.dispose();
  }
 }
 for(const f of features){
 if(f.kind==='district'){
  const def=districts.get(f.id),k=getKit(f.id);if(!kitBindings.has(f.id))kitBindings.set(f.id,appendKit(glb,k));
  const parent=glb.node({name:f.id,translation:[f.x-ox,f.y,f.z-oz],rotation:[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)],scale:[f.scale,f.scale,f.scale],extras:{kind:f.kind,authoredKit:f.id,sourceSha256:k.sha256}},objects);
  addKitNodes(glb,kitBindings.get(f.id),parent);
  if(def.id==='district-riverside-school'){
   for(const [id,name,make,key] of [[def.id+'-garden','Riverside teaching garden',schoolGardenData,'localBedFootprints'],
    [washYardId,'Riverside shaded wash yard',washYardData,'localSolidFootprints']]){
   const art=make(f,api.heightAt,{tileSize:L,segments:N}),geo=new BufferGeometry();
   geo.setAttribute('position',new Float32BufferAttribute(art.positions,3));geo.setIndex(art.indices);geo.computeVertexNormals();
   const rgba=[];for(let i=0;i<art.colors.length;i+=3)rgba.push(art.colors[i],art.colors[i+1],art.colors[i+2],255);
   const m=glb.mat('Riverside garden | bamboo, crops and earth',[255,255,255],.91);glb.g.materials[m].doubleSided=true;
   const mesh=glb.mesh(name,[glb.prim({pos:art.positions,idx:art.indices,nor:geo.getAttribute('normal').array,col:rgba},m)]);
   glb.node({name:id,translation:[f.x-ox,0,f.z-oz],rotation:[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)],mesh,extras:{[key]:art.solids}},objects);
   geo.dispose();
   }
  }
  const trail=pathGeometry(def,f,api,{tileSize:L,segments:N});
  if(trail.idx.length){
   if(dirt===undefined)dirt=glb.mat('Dirt access paths',[158,136,95]);
   if(def.id==='district-riverside-school'){
    trail.uv=gardenPathUV(trail.pos,trail.idx);
    const img=readFileSync(new URL('../assets/districts/riverside-school/garden-path.png',import.meta.url));
    const source=glb.g.images.push({name:'Riverside garden pathway',mimeType:'image/png',bufferView:glb.view(img)})-1;
    const sampler=glb.g.samplers.push({wrapS:33071,wrapT:10497,magFilter:9729,minFilter:9987})-1;
    const index=glb.g.textures.push({source,sampler})-1;
    dirt=glb.mat('Riverside worn earth',[255,255,255]);const m=glb.g.materials[dirt];m.pbrMetallicRoughness.baseColorTexture={index};m.alphaMode='MASK';m.alphaCutoff=.5;
   }
   glb.node({name:f.id+'-path',mesh:glb.mesh(def.name+' | dirt access',[glb.prim(trail,dirt)]),translation:[f.x-ox,0,f.z-oz],extras:{districtPath:f.id}},objects);
  }
  modeled++;heroCount++;continue;
 }
 if(f.kind==='arrival'){
  const expected=haatArrivalOwner(f.id);
  if(!expected||expected.tx!==tx||expected.tz!==tz||f.x!==expected.x||f.z!==expected.z)throw Error('Arrival owner mismatch: '+f.id);
  const shape=haatArrivalGeometry(expected,api.heightAt,api.sampleAt,{tileSize:L,segments:N});
  const mesh=glb.mesh(f.style,[glb.prim(shape,mKit)]);
  glb.node({name:named(f.id),mesh,translation:[f.x-ox,0,f.z-oz],extras:{kind:'arrival',arrivalArt:f.id}},objects);
  modeled++;continue;
 }
 if(f===sortingHost){
  const placement={translation:[f.x-ox,f.y,f.z-oz],rotation:[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)]};
  const data=kashbankDoorHost(f);
  glb.node({name:named(f.id),mesh:glb.mesh('Kashbank sorting-court house',[glb.prim(data,mKit)]),...placement,extras:{kind:f.kind}},objects);
  const art=doorCourtMesh((x,z)=>districtTerrainHeightAt(x,z,api.heightAt,{tileSize:L,segments:N})),g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(art.positions,3));g.setIndex(art.indices);g.computeVertexNormals();
  const m=glb.mat('Kashbank court | clay, bamboo and timber',[255,255,255],.97);glb.g.materials[m].doubleSided=true;
  const prim=glb.prim({pos:art.positions,nor:g.getAttribute('normal').array,idx:art.indices},m);
  prim.attributes.COLOR_0=glb.acc(art.colors,5126,'VEC3',34962);
  glb.node({name:f.id+'-sorting-court',mesh:glb.mesh('Kashbank rice-sorting doorstep',[prim]),...placement,extras:{host:f.id,renderOnly:true}},objects);
  g.dispose();
  modeled++;continue;
 }
 if(f.id===WEAVER.parent&&f.kind==='house'){
  const data=contextGeometry(f.id,weaverHostRecipe(f));
  glb.node({name:named(f.id),mesh:glb.mesh('Weaving court homestead',[glb.prim(data,mKit)]),translation:[f.x-ox,f.y,f.z-oz],rotation:[0,Math.sin(f.rotation*.5),0,Math.cos(f.rotation*.5)],extras:{kind:f.kind}},objects);
  modeled++;continue;
 }
 if(f.kind==='dressing'){
  if(Math.floor(f.x/L)!==tx||Math.floor(f.z/L)!==tz)throw Error('Context owner mismatch '+f.id);
  let art=prototypes.get(f.art);
  if(f.id===WORKING_DINGI_ID&&f.art==='cargo-dingi'){
   const a=workingDingi(),tex=workingDingiAtlas(),p=png(tex.width,tex.height,Buffer.from(tex.rgb));
   const image=glb.g.images.push({name:'Dingi timber, tar, jute and rope',mimeType:'image/png',bufferView:glb.view(p)})-1;
   const sampler=glb.g.samplers.push({wrapS:33071,wrapT:33071,magFilter:9729,minFilter:9987})-1;
   const index=glb.g.textures.push({source:image,sampler})-1;
   const m=glb.mat('Working dingi | material atlas',[255,255,255],DINGI_ROUGHNESS),material=glb.g.materials[m];material.doubleSided=true;
   material.pbrMetallicRoughness.baseColorTexture={index};
   art=glb.mesh('Moored working dingi',[glb.prim(a,m)]);
  }else if(art===undefined){
   const recipe=contextRecipe(f.art,f.art==='loading-goods'?{feature:f,sampleAt:api.sampleAt,
    bedRange:(...args)=>bridgeBedRange(api.WORLD,api.terrainGridAt,N,...args)}:undefined);
   art=glb.mesh(f.style,[glb.prim(contextGeometry(f.art,recipe),mKit)]);prototypes.set(f.art,art);
  }
  glb.node({name:named(f.id),mesh:art,translation:[f.x-ox,f.y,f.z-oz],
   rotation:[0,Math.sin(f.rotation*.5),0,Math.cos(f.rotation*.5)],extras:{kind:f.kind,contextArt:f.art}},objects);
  modeled++;continue;
 }
 if(!known.has(f.kind))continue;
 const rot=f.rotation??0;const scale=Number.isFinite(f.scale)?[f.scale,f.scale,f.scale]:Array.isArray(f.scale)&&f.scale.length===3?f.scale.map(Number):[1,1,1];
 let y=Number.isFinite(f.y)?f.y:api.heightAt(f.x,f.z);
 const hero=heroKit[f.kind],near=api.WORLD.seed!==undefined&&Math.hypot(f.x-api.WORLD.spawn.x,f.z-api.WORLD.spawn.z)<130;
 if(includeHero&&hero&&(f.hero||f.landmark||near)){
  const k=getKit(hero);if(!kitBindings.has(hero))kitBindings.set(hero,appendKit(glb,k));
  const sx=f.kind==='ghat'?(f.scale??1):(f.width??k.size[0])/k.size[0],sz=f.kind==='ghat'?(f.scale??1):(f.depth??k.size[2])/k.size[2];
  const parent=glb.node({name:named(f.id??f.kind+'_'+modeled),translation:[f.x-ox,y,f.z-oz],rotation:[0,Math.sin(rot/2),0,Math.cos(rot/2)],scale:[sx,clamp(Math.sqrt(sx*sz),.8,1.35),sz],extras:{kind:f.kind,authoredKit:hero,sourceSha256:k.sha256}},objects);
  addKitNodes(glb,kitBindings.get(hero),parent);
  if(f.id==='hero-tea'){
   const art=teaApronMesh(f,api.heightAt,api.sampleAt,true,{segments:N});
   if(art){
    const pos=art.positions.map((v,i)=>i%3===0?v-f.x:i%3===2?v-f.z:v),col=[],g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setIndex(art.index);g.computeVertexNormals();
    for(let i=0;i<art.color.length;i+=3)col.push(...art.color.slice(i,i+3).map(v=>Math.round(v*255)),255);
    const m=glb.mat('Tea frontage | clay and reused brick',[255,255,255],.95);glb.g.materials[m].doubleSided=true;
    glb.node({name:'hero-tea-frontage',mesh:glb.mesh('Bazaar tea kiosk frontage',[glb.prim({pos,nor:g.getAttribute('normal').array,idx:art.index,col},m)]),
     translation:[f.x-ox,0,f.z-oz],extras:{placement:f.id,surface:'Pedestrian approach and shallow side rills'}},objects);
    g.dispose();
   }
  }
  modeled++;heroCount++;continue;
 }
 let def=prototypes.get(f.kind);if(def===undefined){const data=prototype(f.kind);def={mesh:glb.mesh(f.kind,[glb.prim(data,mKit)]),size:protoSize(data),data};prototypes.set(f.kind,def);}
 if(f.kind!=='bridge'){for(const [a,d] of [[0,f.width],[1,f.height],[2,f.depth]])if(Number.isFinite(d))scale[a]=d/def.size[a];}
 if(f.kind==='bridge'){if(Number.isFinite(f.width))scale[0]=f.width/4;if(Number.isFinite(f.length))scale[2]=f.length/12;if(Number.isFinite(f.deckHeight))y=f.deckHeight-.95*scale[1];}
 const mesh=near?def.mesh:fitPortableSite(glb,api,N,f,y,rot,scale,def,ox,oz);
 glb.node({name:named(f.id??f.kind+'_'+modeled),mesh,translation:[f.x-ox,y,f.z-oz],rotation:[0,Math.sin(rot/2),0,Math.cos(rot/2)],scale,extras:{kind:f.kind}},objects);
 if(f.kind==='bridge'&&api.terrainGridAt){
  const data=blank(), parts=bridgeSupportParts(f,(...args)=>bridgeBedRange(api.WORLD,api.terrainGridAt,N,...args));
  for(const p of parts)box(data,p.x,p.bottom,p.z,p.w,p.top-p.bottom,p.d,[p.color>>16&255,p.color>>8&255,p.color&255]);
  if(parts.length)glb.node({name:named(f.id)+'-supports',mesh:glb.mesh('Bridge abutments and piers',[glb.prim(data,mKit)]),translation:[f.x-ox,f.deckHeight,f.z-oz],rotation:[0,Math.sin(rot/2),0,Math.cos(rot/2)],extras:{bridgeSupportFor:f.id}},objects);
 }
 modeled++;}
 if(L===250&&tileId===HAAT_FISHING_TILE){
  const ground=terrainTriangleSampler(Float32Array.from(land.pos),xs.length,ox,oz);
  let selectionGround=ground;
  if(N!==32){
   const native=api.terrainGridAt?.(tx,tz,32),axis=o=>Array.from({length:33},(_,i)=>o+i*L/32),
    nx=native?.xs??axis(ox),nz=native?.zs??axis(oz),points=[];
   for(const z of nz)for(const x of nx)
    points.push(x-ox,native?.refined?native.heightAt(x,z):api.sampleAt(x,z).height??api.heightAt(x,z),z-oz);
   selectionGround=terrainTriangleSampler(Float32Array.from(points),nx.length,ox,oz);
  }
  const a=haatFishingMargin(ground,api.sampleAt,features,waterY,selectionGround);
  if(a.indices.length){
   const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(a.positions,3)).setIndex(a.indices);
   g.computeVertexNormals();
   const pos=g.getAttribute('position').array,nor=g.getAttribute('normal').array,rgba=Float32Array.from(a.rgba);
   // The shared generator appends one continuous vertex run per stage.
   // Keep the fade out of the opaque leaves and baskets' depth/sorting pass.
   const end=a.groups['worked apron'].count*3,edge=end?a.indices[end-1]+1:0;
   const parts=[['Worked bank apron',0,end,0,edge,'BLEND'],
    ['Wetland planting and split bamboo',end,a.indices.length,edge,pos.length/3,'OPAQUE']];
   const primitives=[];
   for(const [name,i,j,lo,hi,mode] of parts){
    if(i===j)continue;
    const mat=glb.mat(name,[255,255,255],.9),m=glb.g.materials[mat];
    m.doubleSided=true;m.alphaMode=mode;
    primitives.push(glb.prim({pos:pos.subarray(lo*3,hi*3),nor:nor.subarray(lo*3,hi*3),
     rgbaFloat:rgba.subarray(lo*4,hi*4),idx:a.indices.slice(i,j).map(v=>v-lo)},mat));
   }
   glb.node({name:FISHING_MARGIN_NAME,mesh:glb.mesh(FISHING_MARGIN_NAME,primitives)},objects);
   g.dispose();
  }
 }
 const bytes=glb.finish();
 return {bytes,features,tile:{tx,tz,origin:[ox,0,oz],size:L,groundVertices:land.pos.length/3,groundTriangles:land.idx.length/3,...(grid?.refined?{groundGrid:[xs.length,zs.length]}:{}),waterTriangles:water.idx.length/3,proceduralModelInstances:modeled-heroCount,authoredModelInstances:heroCount,authoredModelSources:Object.fromEntries([...kitBindings.keys()].sort().map(k=>[k,getKit(k).sha256])),featureCount:features.length,bytes:bytes.length,sha256:sha(bytes)}};
}
export function selectTiles(W,selection){
 const nx=W.width/W.tileSize,nz=W.depth/W.tileSize;let cells=[];
 if(selection.all){for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)cells.push([x,z]);}
 else if(selection.rect){const [x,z,w,h]=selection.rect;if(!isInt(w,1,nx)||!isInt(h,1,nz)||!isInt(x,0,nx-w)||!isInt(z,0,nz-h))throw Error('Invalid rectangle: x,z,width,height in tile units');for(let dz=0;dz<h;dz++)for(let dx=0;dx<w;dx++)cells.push([x+dx,z+dz]);}
 else if(selection.tiles?.length)cells=selection.tiles;
 else cells=[[Math.floor(W.spawn.x/W.tileSize),Math.floor(W.spawn.z/W.tileSize)]];
 if(cells.some(([x,z])=>!isInt(x,0,nx-1)||!isInt(z,0,nz-1)))throw Error('Tile outside world');
 return [...new Map(cells.map(p=>[p.join(','),p])).values()].sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
}
export async function exportWorld(api,options){
 const out=resolve(options.out);const cells=selectTiles(api.WORLD,options);await mkdir(out,{recursive:true});
 const final=resolve(out,'world.json');
 if(!options.overwrite){try{await stat(final);throw Error('Output already has world.json. Choose a new directory or pass --overwrite.');}catch(e){if(e.code!=='ENOENT')throw e;}}
 const W=api.WORLD,records=[];let total=0;
 for(const [x,z] of cells){const r=buildTile(api,x,z,options);const stem='tiles/'+x+'-'+z;const model=stem+'.glb',instances=stem+'.placements.json';await mkdir(dirname(resolve(out,model)),{recursive:true});
 await writeFile(resolve(out,model+'.tmp'),r.bytes);await rename(resolve(out,model+'.tmp'),resolve(out,model));
 const placementBytes=Buffer.from(json({schema:'vil.placements.1',coordinateSystem:'world-meters-X-east-Y-up-Z-south',tile:[x,z],features:r.features}));await writeFile(resolve(out,instances+'.tmp'),placementBytes);await rename(resolve(out,instances+'.tmp'),resolve(out,instances));
 records.push({...r.tile,model,placements:instances,placementsSha256:sha(placementBytes)});total+=r.bytes.length;
 if(options.progress&&(records.length===cells.length||records.length%50===0))options.progress(records.length,cells.length);}
 const manifest={schema:'vil.world.1',description:'Original procedural Bangladesh-inspired landscape; not a cadastral or terrain survey.',units:'meters',axis:'X east, Y up, Z south',boundsMeters:{x:[0,W.width],z:[0,W.depth]},fullWorldAreaKm2:W.width*W.depth/1e6,tileSizeM:W.tileSize,grid:[W.width/W.tileSize,W.depth/W.tileSize],tileCount:records.length,coveredAreaKm2:records.length*W.tileSize*W.tileSize/1e6,coverageComplete:records.length===W.width*W.depth/(W.tileSize*W.tileSize),spawn:W.spawn,segments:options.segments??32,textureSize:options.textureSize??96,geometry:'Local vertices; each GLB includes an explicit world-origin translation inside an identity scene. Import all files at identity.',featureArt:'Authored homestead, tea stall and pond landing near the starting neighborhood. Where selected, native school and market include their access paths and Kashbank includes its original walkways. Shared lightweight geometry elsewhere; placement IDs support replacing it.',artifactBytes:total,tiles:records};
 await writeFile(final+'.tmp',json(manifest));await rename(final+'.tmp',final);return manifest;
}
function parse(args){const o={tiles:[]};const num=(t)=>{if(t===undefined||!/^\d+$/.test(t))throw Error('Expected a non-negative whole number');return Number(t);};
 const csv=(s,n)=>{const a=(s??'').split(',').map(num);if(a.length!==n)throw Error('Wrong coordinate count');return a;};
 for(let i=0;i<args.length;i++){const a=args[i];if(a==='--out')o.out=args[++i];else if(a==='--tile')o.tiles.push(csv(args[++i],2));else if(a==='--rect')o.rect=csv(args[++i],4);else if(a==='--segments')o.segments=num(args[++i]);else if(a==='--texture')o.textureSize=num(args[++i]);else if(a==='--all')o.all=true;else if(a==='--overwrite')o.overwrite=true;else if(a==='--help')o.help=true;else throw Error('Unknown option: '+a);}
 if(+!!o.all+ +!!o.rect + +!!o.tiles.length>1)throw Error('Choose one of --all, --rect or --tile');return o;}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const o=parse(process.argv.slice(2));if(o.help||!o.out){console.log('node tools/export-world.mjs --out DIR [--tile X,Z ... | --rect X,Z,W,H | --all] [--segments 32] [--texture 96] [--overwrite]');process.exitCode=o.help?0:2;}
 else {const api=await import('../src/world.mjs');const m=await exportWorld(api,{...o,progress:(n,all)=>console.error('Export '+n+'/'+all)});console.log(m.tileCount+' tiles; '+m.coveredAreaKm2+' km²; '+m.artifactBytes+' GLB bytes.');}}
 catch(e){console.error(e.message);process.exitCode=1;}}
