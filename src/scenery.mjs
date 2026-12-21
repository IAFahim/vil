import {ruralThreshold,thresholdAcrossTiles} from './rural-thresholds.mjs';
import * as T from 'three';
import {WORKING_DINGI_ID,DINGI_ROUGHNESS,workingDingi,workingDingiAtlas} from './haat-working-dingi.mjs';
import {broadleafRecipe,boughGeometry,leafSprayTexture} from './broadleaf-crowns.mjs';
import {gableFaces} from './roof-gables.mjs';
import {dressUnits} from './instance-shapes.mjs';
import {bridgeBedRange,bridgeSupportParts} from './bridge-supports.mjs';
import {WORLD,heightAt as worldHeightAt,sampleAt as worldSampleAt,terrainGridAt} from './world.mjs';
import {steepPlinth,plinthCourses} from './steep-road-plinth.mjs';
import {isDoorCourt,doorCourtMesh,doorCourtFloor} from './kashbank-doorcourt.mjs';
import {districtTerrainHeightAt} from './districts.mjs';
import {wetAt,nearestRoad} from './world-network.mjs';
import {contextRecipe} from './district-context.mjs';
import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';

const A=new T.Vector3(),B=new T.Vector3(),D=new T.Vector3(),Q=new T.Quaternion(),S=new T.Vector3(),Y=new T.Vector3(0,1,0),M=new T.Matrix4(),R=new T.Matrix4(),C=new T.Color();
const unit={
 ...dressUnits,
 canopy:boughGeometry(false),crownFar:boughGeometry(true),
 cloud:new T.IcosahedronGeometry(1,0),
 plane:new T.ConeGeometry(.7,1,4)
};
function frond(){
 const p=[],idx=[];for(let i=0;i<=8;i++){const t=i/8,q=Math.sin(Math.PI*t);
  p.push(-(.015+.25*q), .45*Math.sin(t*2.97)-.13*t,t, .015+.25*q, .45*Math.sin(t*2.97)-.13*t,t);
  if(i){let j=i*2;idx.push(j-2,j-1,j,j-1,j+1,j)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
unit.frond=frond();
const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.92,metalness:0,flatShading:true});
const gableMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true});
const broadleafMat=new T.MeshStandardMaterial({vertexColors:true,map:leafSprayTexture(),alphaTest:.32,roughness:.96});
const mortarMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.99});
const porchMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide});
const leafmat=new T.MeshStandardMaterial({color:0xffffff,roughness:.96,side:T.DoubleSide,flatShading:true});
let dingiBase;
function workingDingiMesh(){
 if(!dingiBase){
  const a=workingDingi(),g=new T.BufferGeometry(),tex=workingDingiAtlas(),rgba=new Uint8Array(tex.width*tex.height*4);
  for(let i=0,j=0;i<tex.rgb.length;i+=3,j+=4){rgba[j]=tex.rgb[i];rgba[j+1]=tex.rgb[i+1];rgba[j+2]=tex.rgb[i+2];rgba[j+3]=255;}
  const map=new T.DataTexture(rgba,tex.width,tex.height,T.RGBAFormat);
  Object.assign(map,{colorSpace:T.SRGBColorSpace,flipY:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,needsUpdate:true});
  for(const [name,buf,size] of [['position',a.pos,3],['normal',a.nor,3],['color',a.colFloat,3],['uv',a.uv,2]])g.setAttribute(name,new T.BufferAttribute(buf,size));
  g.setIndex(new T.BufferAttribute(a.idx,1));g.computeBoundingSphere();
  const m=new T.MeshStandardMaterial({vertexColors:true,map,roughness:DINGI_ROUGHNESS,side:T.DoubleSide});
  m.userData.staticReflection=true;dingiBase={g,m};
 }
 const mesh=new T.Mesh(dingiBase.g,dingiBase.m);mesh.name='Moored working dingi';mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}

export const library=new Map(), assetFailures=new Set();
const nativeKeys={house:'homestead',shop:'tea-stall',teaStall:'tea-stall',ghat:'pond-ghat'};
export async function prepareKits(){await Promise.all(['homestead','tea-stall','pond-ghat'].map(async name=>{
 try{const result=await new GLTFLoader().loadAsync(new URL('../assets/models/'+name+'.glb',import.meta.url).href);
 result.scene.updateMatrixWorld(true);result.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}});library.set(name,result.scene);}
 catch{assetFailures.add(name)}
}));}
const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453123;return s-Math.floor(s)};
const rgb=(base,n=.0)=>C.set(base).multiplyScalar(1+n).clone();
function localMatrix(f){return new T.Matrix4().makeRotationY(f.rotation||0).setPosition(f.x,f.y,f.z)}
// Height-only extension of the existing road-generated masonry plinth.
// Fit against the same indexed terrain triangles used by the renderer,
// not the analytic point beneath the building (important at tile seams).
export function proceduralFootingExtra(f,y,w,d,bedRange,wet=wetAt){
 if(!['house','shop','teaStall'].includes(f.kind)||f.hero||f.landmark||
    typeof f.roadId!=='string'||!f.id?.startsWith(f.roadId+'-')||
    ![f.x,f.z,y,w,d,f.rotation].every(Number.isFinite)||w<=0||d<=0)return 0;
 const c=Math.cos(f.rotation),s=Math.sin(f.rotation),hx=w/2,hz=d/2;
 const ex=Math.abs(c)*hx+Math.abs(s)*hz,ez=Math.abs(s)*hx+Math.abs(c)*hz;
 if(f.x-ex<0||f.z-ez<0||f.x+ex>WORLD.width||f.z+ez>WORLD.depth)return 0;
 const bed=bedRange(f.x,f.z,hx,hz,c,s);
 if(!bed||!Number.isFinite(bed.min)||!Number.isFinite(bed.max)||
    bed.min<WORLD.waterLevel+.045||bed.max<bed.min||bed.max-bed.min>1.50)return 0;
 const drop=y-bed.min;
 if(drop<=.08||drop+.02>1.50)return 0;
 // Require a dry margin across the complete footprint, including between
 // the center and corner samples used when the road parcel was placed.
 const nx=Math.ceil(w/1.4),nz=Math.ceil(d/1.4);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=(i/nx-.5)*w,v=(j/nz-.5)*d;
  if(!(wet(f.x+c*u+s*v,f.z-s*u+c*v).d>=1.20))return 0;
 }
 return drop+.02;
}
// The walk model has one high deck and its adjoining lower land. A guard
// stops either transition across its own deck edge, not movement on terrain
// wholly outside the deck. Direct spawn checks have no source.
export function bridgeGuardApplies(guard,to,from=null){
 const id=guard.bridgeGuardFor;
 return !id||to?.bridgeId===id||from?.bridgeId===id;
}
const sceneryBedRange=(...rect)=>bridgeBedRange(WORLD,terrainGridAt,32,...rect);
// Fit only the two extant posts of ordinary seeded roadside commerce. The
// roof, passage, collision, material and all XZ extents remain as authored.
function commercialAwningBearing(f,fy,w,h,pad,lz){
 if(!['shop','teaStall'].includes(f.kind)||typeof f.roadId!=='string'||!f.id?.startsWith(f.roadId+'-')||
    ![fy,w,h,pad,lz,f.rotation].every(Number.isFinite))return null;
 const half=.06,c=Math.cos(f.rotation),s=Math.sin(f.rotation),slope=Math.tan(.14);
 // Same yaw and positive pitch as the awning stock instance; the farther
 // edge has the lowest underside, so seat just above the higher edge.
 const ceiling=pad+h*.84-.105/(2*Math.cos(.14))-(.58-half)*slope;
 const top=ceiling+.012,lowCeiling=ceiling-2*half*slope;
 const posts=[];
 for(const side of [-1,1]){
  const lx=side*w*.40,x=f.x+lx*c+lz*s,z=f.z-lx*s+lz*c,r=half*(Math.abs(c)+Math.abs(s));
  if(x-r<0||z-r<0||x+r>WORLD.width||z+r>WORLD.depth)return null;
  for(const j of [-half,half])for(const i of [-half,half]){
   const a=x+i*c+j*s,b=z-i*s+j*c;
   if(wetAt(a,b).d<2||nearestRoad(a,b).d<=1.70)return null;
  }
  const grade=sceneryBedRange(x,z,half,half,c,s);
  if(!grade||!Number.isFinite(grade.min)||!Number.isFinite(grade.max)||
     grade.min<WORLD.waterLevel+.045||grade.max<grade.min||grade.max-grade.min>.24||
     fy+pad-grade.max<.12||fy+pad-grade.min+.020>1.10||
     fy+lowCeiling-grade.max<1.95)return null;
  posts.push({bottom:grade.min-fy-.020,top});
 }
 return posts;
}

export function makeScenery(features,origin,heightAt,opts={}){
 const buffers={},group=new T.Group(),colliders=[],gableVertices=[],gableColors=[],thresholds=[]; let heroCount=0;
 group.position.set(origin.x,0,origin.z);
 const thresholdNeighbors=opts.thresholdAcrossTiles&&opts.thresholdGround&&heightAt===worldHeightAt
  ?thresholdAcrossTiles(opts.thresholdGround,origin,WORLD,terrainGridAt,sceneryBedRange):null;
 // Water crossings and settlements already maintain an opaque working-props
 // batch (or can add one as a district streams). Ordinary greenery-only tiles
 // draw every crown, including its inner leader, in a single leaf batch.
 const opaqueCores=features.some(f=>f&&['bridge','boat','district','workshop'].includes(f.kind));
 function push(key,base,lx,ly,lz,sx,sy,sz,col,roll=0,pitch=0,yaw=0){
  Q.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));M.compose(A.set(lx,ly,lz),Q,S.set(sx,sy,sz)).premultiply(base);
  const arr=buffers[key]??=([]);arr.push([M.clone(),typeof col==='number'?rgb(col):col]);
 }
 function beam(base,a,b,r,col){
  A.fromArray(a);B.fromArray(b);D.subVectors(B,A);const len=D.length();
  Q.setFromUnitVectors(Y,D.normalize());M.compose(A.add(B).multiplyScalar(.5),Q,S.set(r,len,r)).premultiply(base);
  (buffers.pole??=[]).push([M.clone(),rgb(col)]);
 }
 function box(base,x,y,z,w,h,d,col,roll=0,pitch=0){push('box',base,x,y,z,w,h,d,col,roll,pitch)}
 for(const f of features){if(!f||!Number.isFinite(f.x)||!Number.isFinite(f.z))continue;
  const fy=f.kind==='boat'?(f.y??.6):(f.y??heightAt(f.x,f.z));
  const b=localMatrix({...f,x:f.x-origin.x,z:f.z-origin.z,y:fy});
  const seed=f.x*.233+f.z*.721;
  const variant=rnd(seed),isHero=(f.hero||f.landmark||Math.hypot(f.x-7000,f.z-5000)<130);
  const kind=f.kind,roof=[0x998576,0xa58c70,0x92877b,0x9e6047,0x9b8d71,0x909598][Math.floor(variant*6)];
  let pw=f.width??(kind==='shop'?5.2:6.8), pd=f.depth??f.length??(kind==='shop'?4:5);
  const isBuilding=['house','shop','workshop','teaStall','homestead','tea-stall'].includes(kind);
  const key=nativeKeys[kind]??(kind==='homestead'||kind==='tea-stall'||kind==='pond-ghat'?kind:null);
  if(kind==='dressing'){
   if(f.id===WORKING_DINGI_ID&&f.art==='cargo-dingi'){
    const mesh=workingDingiMesh();mesh.matrixAutoUpdate=false;mesh.matrix.copy(b);group.add(mesh);continue;
   }
   const recipe=contextRecipe(f.art,f.art==='loading-goods'&&opts.loadingGoodsGround!==false?
    {feature:f,bedRange:sceneryBedRange,sampleAt:worldSampleAt}:undefined);
   if(!recipe)throw Error('Unknown context art: '+f.art);
   for(const p of recipe.parts){
    if(p.shape==='beam')beam(b,p.a,p.b,p.w,p.color);
    else push(p.shape,b,...p.point,...p.scale,p.color,p.roll,p.pitch,p.yaw);
   }
   const c=Math.cos(f.rotation),s=Math.sin(f.rotation);
   for(const o of recipe.solids)colliders.push({x:f.x+o.x*c+o.z*s,z:f.z-o.x*s+o.z*c,w:o.w,d:o.d,yaw:f.rotation+o.yaw});
   continue;
  }
  if(key&&isHero&&library.has(key)){
   const obj=library.get(key).clone(true),bb=new T.Box3().setFromObject(obj),dims=bb.getSize(new T.Vector3());let sx=pw/Math.max(1,dims.x),sz=pd/Math.max(1,dims.z);
   if(kind==='ghat'){sx=sz=f.scale??1}
   obj.scale.set(sx,Math.min(1.35,Math.max(.8,Math.sqrt(sx*sz))),sz);
   obj.position.set(f.x-origin.x,fy,f.z-origin.z);obj.rotation.y=f.rotation||0;group.add(obj);heroCount++;
   if(opts.teaCounter&&f.id==='hero-ghat-tea'&&key==='tea-stall')group.userData.teaCounter={id:f.id,x:f.x,z:f.z,model:obj};
   if(kind==='ghat'){
    // Native masonry has nine paired tapered cheek blocks, not one solid footprint.
    // The contact corridor and descending footprint remain entirely open between them.
    const rot=f.rotation||0,cs=Math.cos(rot),sn=Math.sin(rot),sc=f.scale||1;
    const obstacle=(lx,lz,w,d)=>colliders.push({x:f.x+(lx*cs+lz*sn)*sc,z:f.z+(-lx*sn+lz*cs)*sc,w:w*sc,d:d*sc,yaw:rot});
    for(let i=0;i<9;i++)for(const side of [-1,1])obstacle(side*((3.55-i*.067)/2+.128),-.868+.405*(i+.5),.268,.417);
    for(const side of [-1,1])for(const zz of [-1.49,1.03,2.59])obstacle(side*1.70,zz,.092,.092);
   }
   if(isBuilding){
    // Treat the walls, not the footprint, as solid: the public porch and doorway can be entered.
    const rot=f.rotation||0,cs=Math.cos(rot),sn=Math.sin(rot);
    const wall=(lx,lz,w,d)=>colliders.push({x:f.x+lx*cs+lz*sn,z:f.z-lx*sn+lz*cs,w,d,yaw:rot});
    if(key==='tea-stall')wall(-1.54*sx,1.50*sz,2.41*sx,.60*sz);
    wall(-pw*.47,0,.2,pd*.9);wall(pw*.47,0,.2,pd*.9);wall(0,-pd*.44,pw*.9,.25);
    if(kind==='house'||kind==='homestead'){wall(-pw*.31,pd*.20,pw*.27,.20);wall(pw*.31,pd*.20,pw*.27,.20)}
   }
   continue;
  }
  if(isBuilding){
   const w=pw,d=pd,h=f.height?Math.min(f.height*.64,5.5):2.6+variant*.6,pad=.26;
   const wall=[0xb5a07c,0xbc936b,0x91a08b,0xbca880,0xb28f77,0xb7b4a1][Math.floor(rnd(seed+1)*6)];
   const extra=!isHero&&opts.proceduralFootings!==false&&heightAt===worldHeightAt
    ?proceduralFootingExtra(f,fy,w+.55,d+.55,sceneryBedRange):0;
   box(b,0,(pad-extra)*.5,0,w+.55,pad+extra,d+.55,0x8d7861);box(b,0,pad+h*.5,0,w,h,d,wall);
   const eave=.38,rw=w/2+eave,rise=Math.min(1.75,rw*.51),angle=Math.atan2(rise,rw),len=Math.hypot(rise,rw);
   box(b,-rw/2,pad+h+rise/2,0,len+.1,.12,d+.9,roof,angle);box(b,rw/2,pad+h+rise/2,0,len+.1,.12,d+.9,roof,-angle);
   box(b,0,pad+h+rise+.03,0,.17,.15,d+.92,0x88796c);
   if(f.id!=='union-ew-1-374-1'){
   const fill=gableFaces(w,d,pad,h,rw,rise),paint=rgb(wall);
   for(let k=0;k<fill.length;k+=3){
    A.fromArray(fill,k).applyMatrix4(b);gableVertices.push(A.x,A.y,A.z);
    gableColors.push(paint.r,paint.g,paint.b);
   }
   }
   // Timber door, louvered shade and sill are real solids, not projections.
   box(b,-w*.18,pad+.96,d*.5+.045,1.04,1.93,.09,0x493f31);
   box(b,w*.24,pad+1.4,d*.5+.045,.95,.87,.08,0x4e655e);
   box(b,w*.24,pad+1.4,d*.5+.10,.07,.87,.10,0xa39071);
   box(b,w*.24,pad+.92,d*.5+.12,1.08,.085,.20,0x77644f);
   if(kind!=='house'||variant>.31){let d0=d*.5+.32;
    box(b,0,pad+h*.84,d0+.42,w*.94,.105,1.48,roof,0,.14);
    const lz=d0+1,bearing=!isHero&&opts.commercialAwning!==false&&heightAt===worldHeightAt?
     commercialAwningBearing(f,fy,w,h,pad,lz):null;
    for(const side of [-1,1]){
     const lx=side*w*.40;
     let mid=pad+h*.39,height=h*.78;
     if(bearing){const {bottom,top}=bearing[side===-1?0:1];mid=(bottom+top)*.5;height=top-bottom;}
     // The two posts are outside the plinth at this measured West Levee homestead.
     // Fit to the renderer's triangle grade and seat under the same tilted panel.
     if(f.id==='west-levy-78-1'&&!isHero&&opts.westLevyAwning!==false&&heightAt===worldHeightAt){
      const c=Math.cos(f.rotation),s=Math.sin(f.rotation),x=f.x+lx*c+lz*s,z=f.z-lx*s+lz*c;
      const bed=sceneryBedRange(x,z,.06,.06,c,s);
      if(bed&&bed.min>=WORLD.waterLevel+.045&&bed.max-bed.min<.025&&nearestRoad(x,z).d>8.9&&wetAt(x,z).d>71.9){
       const roof=pad+h*.84-.105/(2*Math.cos(.14))-(1-.42-.06)*Math.tan(.14);
       const bottom=bed.min-fy-.02,top=roof+.01;mid=(bottom+top)*.5;height=top-bottom;
       colliders.push({x,z,w:.12,d:.12,yaw:f.rotation});
      }
     }
     box(b,lx,mid,lz,.12,height,.12,0x76624d);
    }
   }
   if(isHero){
    // Near houses expose actual slats, tie posts, shaded shutters and a narrow public step.
    const timber=0x776047,trim=0x938265,edgeOfRoof=d*.5+.42;
    for(let k=0;k<8;k++){
     const xx=-rw+(k+.45)*2*rw/8,hh=pad+h+rise*(1-Math.min(1,Math.abs(xx)/rw))+.067;
     box(b,xx,hh,0,.034,.037,d+.78,0x82756a,0,0);
    }
    for(const side of [-1,1]){
     for(let k=0;k<7;k++){const zz=(-.42+k*.14)*d;box(b,side*(w*.5+.032),pad+h*.52,zz,.052,h*.93,.053,trim);}
     for(const pos of [-.26,.25]){const zz=pos*d,xx=side*(w*.5+.067);box(b,xx,pad+h*.55,zz,.08,1.0,1.30,0x485547);
      box(b,xx+side*.064,pad+h*.55,zz,.07,.86,.046,timber);
      for(let k=0;k<5;k++)box(b,xx+side*.068,pad+h*.55-.35+k*.17,zz,.08,.055,1.18,trim);
      box(b,xx+side*.095,pad+h*.55-.54,zz,.19,.07,1.46,0x78684e);}
    }
    box(b,-w*.18,.11,d*.5+.38,1.42,.21,.75,0x958569);
    for(const zz of [-1,1])for(const sx of [-1,1])beam(b,[sx*rw*.71,pad+h-.21,zz*edgeOfRoof],[sx*rw*.91,pad+h+.13,zz*edgeOfRoof],.095,timber);
    if(kind==='workshop'){
     for(let k=0;k<4;k++){const xx=w*(.02+.115*k),zz=d*.5+.23+(k%2)*.35,hh=.56+.1*(k%3);
      push('tuft',b,xx,pad+hh*.40,zz,.38,hh*.53,.28,0x9a8863,.02*k,0,k*.66);
      box(b,xx,pad+hh*.61,zz,.43,.048,.37,0x756849);}
    }
   }
   const special=!isHero&&opts.steepPlinth!==false&&heightAt===worldHeightAt&&extra===0
    ?steepPlinth(f,w+.55,d+.55,sceneryBedRange,wetAt,WORLD.waterLevel):null;
   if(special){
    for(const p of special.sections)box(b,0,(p.top+p.bottom)*.5,p.z,p.w,p.top-p.bottom,p.d,p.shade);
    const a=plinthCourses(special),g=new T.BufferGeometry(),vertex=[];
    for(const v of a.colors){C.setHex(v);vertex.push(C.r,C.g,C.b);}
    g.setAttribute('position',new T.Float32BufferAttribute(a.positions,3));g.setAttribute('color',new T.Float32BufferAttribute(vertex,3));
    g.setIndex(a.indices);g.computeVertexNormals();
    const detail=new T.Mesh(g,mortarMaterial);detail.name='Stepped dry-bank masonry courses';detail.matrixAutoUpdate=false;detail.matrix.copy(b);
    detail.receiveShadow=true;detail.userData.disposableBankMasonry=true;group.add(detail);
   }
   if(isDoorCourt(f)&&heightAt===worldHeightAt&&opts.kashbankCourt===true){
    const a=doorCourtMesh((x,z)=>districtTerrainHeightAt(x,z,heightAt)),g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(a.positions,3));g.setAttribute('color',new T.Float32BufferAttribute(a.colors,3));
    g.setIndex(a.indices);g.computeVertexNormals();
    const porch=new T.Mesh(g,porchMat);porch.name='Kashbank rice-sorting doorstep';porch.matrixAutoUpdate=false;porch.matrix.copy(b);
    porch.castShadow=porch.receiveShadow=true;porch.userData.disposableDoorCourt=true;group.add(porch);group.userData.doorCourtFloor=doorCourtFloor;colliders.push(...a.solids);
   }
   if(!isHero&&heightAt===worldHeightAt&&opts.thresholdGround){
    const art=ruralThreshold(f,fy,w,d,origin,opts.thresholdGround,heightAt,thresholdNeighbors);
    if(art){
     for(const r of art.rows)box(b,r.x,(r.bottom+r.top)/2,r.z,r.w,r.top-r.bottom,r.d,r.color);
     thresholds.push(art);
    }
   }
   colliders.push({x:f.x,z:f.z,w,d,yaw:f.rotation||0});continue;
  }
  if(kind==='tree'||kind==='palm'){
   const scale=f.scale??1;const h=f.height??(kind==='palm'?(9+variant*5):(5.5+variant*5))*scale;
   const radius=f.radius??f.crownRadius??(kind==='palm'?h*.37:h*.36);
   if(kind==='palm'){
    const bend=(variant-.5)*.6*(f.contextShade?.45:1);beam(b,[0,0,0],[bend,h*.57,0],.29+variant*.12,0x857760);beam(b,[bend,h*.56,0],[bend*3,h,0],.23+variant*.1,0x81785c);
    for(let k=0;k<10;k++){let yaw=k*2.399+variant;
     push('frond',b,bend*3,h-.10,0,radius*.64,1.2+radius*.57,radius*(.78+.28*rnd(seed+k+41)),rgb([0x637535,0x718440,0x505c31,0x778a42][k%4],.09*rnd(seed+k)),(k%3-1)*.25,.10+.18*(k%3),yaw);
    }
   }else{
    const crown=broadleafRecipe(f,h,radius),ends=crown.boughs;
    const top=ends[4];
    beam(b,[0,0,0],[top.x,top.y,top.z],.51+variant*.26,0x76644d);
    for(let k=0;k<ends.length;k++){
     const q=ends[k];
     if(k===0||k===2||k===3){const t=.43+.055*k;beam(b,[top.x*t,top.y*t,top.z*t],[q.x,q.y,q.z],.23,0x77694e);}
     // The sheltered inner leader shares the opaque tuft batch with non-foliage
     // props. Four exposed boughs carry the fine broken edge and leaf color.
     if(k===1){push(opaqueCores?'tuft':'canopy',b,q.x*.43,q.y+.025*h,q.z*.43,q.sx*.95,q.sy*.90,q.sz*.95,rgb(crown.color,-.34),0,q.tilt,q.yaw);continue;}
     push('canopy',b,q.x,q.y,q.z,q.sx,q.sy,q.sz,rgb(crown.color,q.light-1),0,q.tilt,q.yaw);
    }
   }if(f.contextShade)colliders.push({x:f.x,z:f.z,w:.64,d:.64,yaw:f.rotation});continue;
  }
  if(kind==='ghat'||kind==='pond-ghat'){
   let w=f.width??4.2;
   for(let i=0;i<9;i++)box(b,0,-.11-i*.16,-2+i*.52,w,.25,.58,0xb79c7c);
   for(const x of [-w*.54,w*.54])beam(b,[x,-.2,-1.9],[x,-.1,1.6],.11,0x825e37);
  }else if(kind==='boat'){
   let s=f.scale??1;
   push('tuft',b,0,.10,0,.84*s,.22*s,3.1*s,0x654530);
   box(b,0,.29,0,1.00*s,.11,3.18*s,0x977a52);
   box(b,0,.38,.58*s,1.48*s,.10,.24*s,0x6d5037);
  }else if(kind==='bridge'){
   const w=f.width??5,d=f.length??f.depth??14;
   box(b,0,-.18,0,w,.36,d,0x9d9782);
   for(const p of bridgeSupportParts(f,sceneryBedRange))
    box(b,p.x,(p.bottom+p.top)/2,p.z,p.w,p.top-p.bottom,p.d,p.color);
   // Match the two existing handrails. Supports are below the deck and get
   // no walk colliders; the open ends and full center crossing stay clear.
   const guardWidth=.095,c=Math.cos(f.rotation||0),s=Math.sin(f.rotation||0);
   for(const sx of [-1,1]){
    const u=sx*w*.48;
    box(b,u,.82,0,guardWidth,.135,d,0xb7ac91);
    colliders.push({x:f.x+u*c,z:f.z-u*s,w:guardWidth,d,yaw:f.rotation||0,bridgeGuardFor:f.id});
    for(let j=0;j<=Math.ceil(d/3);j++)box(b,u,.43,-d*.5+j*d/Math.ceil(d/3),.12,.88,.12,0xa6a18d);
   }
  }
 }
 for(const [key,rows] of Object.entries(buffers)){const mesh=new T.InstancedMesh(unit[key],key==='canopy'?broadleafMat:key==='frond'?leafmat:material,rows.length);for(let i=0;i<rows.length;i++){mesh.setMatrixAt(i,rows[i][0]);mesh.setColorAt(i,rows[i][1]);}
  mesh.userData.shape=key;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
 }
 let gables=null;
 if(gableVertices.length){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(gableVertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(gableColors,3));geo.computeVertexNormals();
  gables=new T.Mesh(geo,gableMat);gables.name='Procedural roof end walls';
  gables.castShadow=gables.receiveShadow=true;group.add(gables);
 }
 let farMode=false;
 group.userData.setFar=far=>{if(farMode===far)return;farMode=far;for(const o of group.children)
  if(o.isInstancedMesh){const s=o.userData.shape;if(s==='tuft')o.geometry=far?unit.cloud:unit.tuft;else if(s==='canopy')o.geometry=far?unit.crownFar:unit.canopy;else continue;o.computeBoundingSphere();}};
 if(thresholds.length){
  const floors=list=>(x,z)=>{
   let top=null;
   for(const a of list)if(Math.abs(x-a.px)<a.reach&&Math.abs(z-a.pz)<a.reach){
    const floor=a.floor(x,z);if(floor!=null&&(top==null||floor>top))top=floor;
   }
   return top;
  };
  group.userData.ruralThresholdAt=floors(thresholds);
  const seams=thresholds.filter(a=>a.cross);
  if(seams.length)group.userData.ruralThresholdOtherTileAt=floors(seams);
 }
 group.userData.colliders=colliders;group.userData.heroCount=heroCount;group.userData.discard=()=>{gables?.geometry.dispose();group.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if((o.userData.disposableBankMasonry||o.userData.disposableDoorCourt))o.geometry.dispose();});};
 return group;
}
