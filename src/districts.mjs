import {KASHBANK} from './kashbank-site.mjs';

const slab=(x0,z0,x1,z1,y)=>({x0,z0,x1,z1,y});
const solid=(x,z,w,d)=>({x,z,w,d});
const span=(x0,x1,z,d)=>solid((x0+x1)/2,z,x1-x0,d);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const schoolFloors=[
 slab(-10.83,-7.08,10.83,1.27,.60),slab(-11.55,1.27,12.56,10,.018),
 slab(-10.70,1.28,10.74,2.80,.036),slab(-10.64,3.35,-4.44,9.50,.12),
 slab(10.81,-.61,12.53,1.25,.60),slab(10.84,-.58,12.51,1.23,.604),
 {...slab(10.82,1.25,12.52,9.65,.60),axis:'z',end:.019}
];
const schoolSolids=[
 span(-10.65,10.65,-6.88,.19),solid(11.35,-5.65,1.52,1.52),
 ...[-10.65,-3.55,3.55,10.65].map(x=>solid(x,-4.03,.17,5.82)),
 ...[-10.50,-7.0,-3.48,3.48,7.0,10.5].map(x=>solid(x,.905,.32,.33)),
 ...[10.875,12.465].map(x=>solid(x,5.45,.071,8.47)),
 ...[-10.39,-4.67].flatMap(x=>[3.65,6.42,9.18].map(z=>solid(x,z,.34,.34))),
 ...[4.32,8.54].map(z=>solid(-7.56,z,4,.44))
];
for(let i=0;i<4;i++){
 const z=2.86-i*.4,h=.15*(i+1);
 schoolFloors.push(slab(-1.55,z-.4,1.55,z,h),slab(-1.57,z-.06,1.57,z+.011,h+.003));
}
for(const cx of [-7.1,0,7.1]){
 schoolSolids.push(span(cx-3.55,cx-.716,-1.18,.27),span(cx+.716,cx+3.55,-1.18,.27),solid(cx-.666,-1.919,.19,1.42));
 for(const dx of [-2,2])for(const z of [3,4.40,5.65])schoolSolids.push(solid(cx+dx,-z+.204,1.58,.881));
}
const marketFloors=[
 slab(-12.325,-4.65,12.325,4.65,.48),slab(.40,-6.31,2.55,-4.50,.48),
 {...slab(2.53,-6.27,8.83,-4.74,.48),axis:'x',end:.012}
];
// Bulky objects on the existing rice stall mat. The flat mat/wear never blocks the aisle.
const marketSolids=[solid(-5.70,1.52,.74,.54),solid(-4.67,1.46,.77,.73),solid(-6.35,1.58,.30,.28)];
for(let j=0;j<3;j++){
 const h=.12*(3-j),fz=4.80+.37*j,ez=12.493+.36*j;
 marketFloors.push(slab(-1.55,fz-.1925,1.55,fz+.1925,h));
 for(const s of [-1,1]){
  const x=s*11.83,z=4.81+.35*j;
  marketFloors.push(slab(x-.56,z-.18,x+.56,z+.18,h));
 }
 marketFloors.push(slab(-ez-.183,-1.225,-ez+.183,1.225,h),slab(ez-.183,-1.225,ez+.183,1.225,h));
}
for(const s of [-1,1]){
 for(const x of [-11.10,-7.40,-3.70,-1.85,1.85,3.70,7.40,11.10])
  marketSolids.push(solid(x,s*4.14,Math.abs(x)===1.85?.45:.50,Math.abs(x)===1.85?.45:.50));
 for(const x of [-9,-5.28,5.28,9])
  marketSolids.push(solid(x,s*2.37,2.60,.90),solid(x,s*4.13,2.76,.16));
}
for(const [a,b] of [[-11.19,-1.55],[1.55,11.19]])
 marketSolids.push(span(a,b,4.54,.106));
for(const z of [-6.25,-4.76])marketSolids.push(span(2.53,8.83,z,.064));

export const DISTRICTS=Object.freeze([
 Object.freeze({
  id:'district-riverside-school',name:'Riverside Learning Court',atlas:'Riverside school',
  description:'A raised verandah links three classrooms and a shaded assembly courtyard.',
  asset:'assets/districts/riverside-school/riverside-school.glb',x:8433,z:7672,rotation:-1.4708,
  bounds:[-11.55,-.085,-7.48,12.56,5.681,10],grade:[[0,9.95]],bury:.007,spawn:[.1,12.85],look:[0,.3],
  floors:schoolFloors,solids:schoolSolids,
  paths:[
   {width:1.46,points:[[0,16.25],[.1,13.25],[0,9.90]]},
   {width:1.26,points:[[11.70,15.25],[11.64,12.45],[11.70,9.15]]}
  ]
 }),
 Object.freeze({
  id:'district-canal-haat',name:'Kadamtala Canal Haat',atlas:'Canal market',
  description:'An open-sided riverside trading hall with eight vendor bays and a street-side ramp.',
  asset:'assets/canal-market/kadamtala-canal-haat.glb',x:6880,z:2006,rotation:4.31969,
  bounds:[-13.396,-.045,-6.31,13.396,6.265,5.733],
  grade:[[-12.28,-4.61],[-12.28,4.61],[12.28,-4.61],[12.28,4.61],[0,0]],bury:.012,
  spawn:[11.15,-9.45],look:[1.4,-.4],floors:marketFloors,solids:marketSolids,
  paths:[
   {width:1.42,points:[[-16.94,-16.60],[-13.07,-10.02],[-10,-7.42],[-4.7,-7.45],[5.0,-7.58],[8.70,-7.42],[9.89,-6.80],[9.70,-5.52],[7.98,-5.52]]},
   {width:1.25,points:[[-10.2,-7.45],[-13.25,-6.45],[-14.75,-4.30],[-14.78,-.50],[-14.18,0],[-13.395,0]]}
  ]
 }),
 KASHBANK
]);
export const districtById=id=>DISTRICTS.find(d=>d.id===id);
export function districtToWorld(placement,x,z){
 const c=Math.cos(placement.rotation),s=Math.sin(placement.rotation);
 return [placement.x+x*c+z*s,placement.z-x*s+z*c];
}
export function districtToLocal(placement,x,z){
 const u=x-placement.x,v=z-placement.z,c=Math.cos(placement.rotation),s=Math.sin(placement.rotation);
 return [u*c-v*s,u*s+v*c];
}
export function districtPlacement(def,heightAt){
 const [x0,y0,z0,x1,y1,z1]=def.bounds;
 const y=def.y??Math.min(...def.grade.map(p=>heightAt(...districtToWorld(def,...p))))-def.bury;
 return {kind:'district',id:def.id,name:def.name,asset:def.asset,x:def.x,y,z:def.z,rotation:def.rotation,scale:1,width:x1-x0,depth:z1-z0,height:y1-y0};
}
export const districtsInTile=(tx,tz,edge,heightAt)=>DISTRICTS
 .filter(d=>Math.floor(d.x/edge)===tx&&Math.floor(d.z/edge)===tz)
 .map(d=>Object.freeze(districtPlacement(d,heightAt)));
export function districtFloorAt(def,placement,x,z,ground){
 const [u,v]=districtToLocal(placement,x,z);
 if(u<def.bounds[0]-.001||v<def.bounds[2]-.001||u>def.bounds[3]+.001||v>def.bounds[5]+.001)return null;
 let y=-Infinity;
 for(const a of def.floors){
  if(u<a.x0-1e-7||u>a.x1+1e-7||v<a.z0-1e-7||v>a.z1+1e-7)continue;
  const t=a.axis==='x'?clamp((u-a.x0)/(a.x1-a.x0),0,1):a.axis==='z'?clamp((v-a.z0)/(a.z1-a.z0),0,1):0;
  y=Math.max(y,a.axis?a.y+(a.end-a.y)*t:a.y);
 }
 return Number.isFinite(y)?Math.max(ground,placement.y+y):null;
}
export function districtSolids(def,placement){
 return def.solids.map(f=>{const [x,z]=districtToWorld(placement,f.x,f.z);return {x,z,w:f.w,d:f.d,yaw:placement.rotation};});
}
export function districtTerrainHeightAt(x,z,heightAt,{tileSize=250,segments=32}={}){
 const d=tileSize/segments,tx=Math.floor(x/tileSize)*tileSize,tz=Math.floor(z/tileSize)*tileSize;
 const i=Math.floor((x-tx)/d),j=Math.floor((z-tz)/d),a=tx+i*d,b=tz+j*d,u=(x-a)/d,v=(z-b)/d;
 const A=heightAt(a,b),B=heightAt(a+d,b),C=heightAt(a,b+d),E=heightAt(a+d,b+d);
 return u+v<=1?A+(B-A)*u+(C-A)*v:E+(C-E)*(1-u)+(B-E)*(1-v);
}
export function districtPathMesh(def,placement,heightAt,options){
 const positions=[],indices=[];
 for(const route of def.paths){
  const points=route.points.map(p=>districtToWorld(placement,...p));
  const normals=points.slice(1).map(([x,z],i)=>{
   const dx=x-points[i][0],dz=z-points[i][1],l=Math.hypot(dx,dz);
   if(l<=1e-7)throw Error('Repeated district path waypoint: '+def.id);
   return [-dz/l,dx/l];
  });
  const corners=points.map(([x,z],i)=>{
   const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)],d=1+a[0]*b[0]+a[1]*b[1];
   if(d<=1e-7)throw Error('District path doubles back: '+def.id);
   const u=(a[0]+b[0])*route.width/(2*d),v=(a[1]+b[1])*route.width/(2*d);
   return [x-u,z-v,x+u,z+v];
  });
  let prev;
  function add(p){
   const base=positions.length/3;
   for(let i=0;i<4;i+=2){
    const u=p[i],v=p[i+1],y=districtTerrainHeightAt(u,v,heightAt,options)+.012;
    positions.push(u-placement.x,y,v-placement.z);
   }
   if(prev!==undefined)indices.push(prev,prev+1,base,prev+1,base+1,base);
   prev=base;
  }
  for(let i=0;i<corners.length-1;i++){
   const a=corners[i],b=corners[i+1],n=Math.ceil(Math.max(Math.hypot(b[0]-a[0],b[1]-a[1]),Math.hypot(b[2]-a[2],b[3]-a[3]))/.32);
   for(let j=0;j<n;j++)add(a.map((v,k)=>v+(b[k]-v)*j/n));
  }
  add(corners.at(-1));
 }
 return {positions,indices};
}
