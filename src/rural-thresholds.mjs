import {nearestRoad,wetAt} from './world-network.mjs';

// An exterior doorstep, not an open interior. Keep authored, levee and market
// art on its own site-specific paths. Only replace the missing ordinary entry.
const excluded=new Set(['7,25','7,24','27,6','27,7','27,8','27,19','28,19','27,20','28,20','33,30','45,28']);
const HEX=[0x92755e,0x9f8064];
export function ruralThreshold(f,y,w,d,origin,ground,walkingGrade,across=null){
 if(f.kind!=='house'||f.hero||f.landmark||!f.roadId||!(/^(local-|union-|east-levy)/).test(f.roadId)||
  f.id==='union-ew-1-374-1'||excluded.has(origin.x/250+','+origin.z/250)||!ground?.footprintRange)return null;
 const a=f.rotation,c=Math.cos(a),s=Math.sin(a),u=-w*.18,front=d*.5,lo=front+.267,joint=front+.80,hi=front+1.22,half=.73;
 const at=(x,z)=>[f.x+c*x+s*z,f.z-s*x+c*z];
 const near=at(u,front),far=at(u,hi),r0=nearestRoad(...near),r1=nearestRoad(...far);
 if(r0.s?.line!==f.roadId||r1.s?.line!==f.roadId||!(r0.d-r1.d>.53&&r1.d>1.16))return null;
 // Keep ordinary one-tile results unchanged. Only the world renderer can
 // opt into a real neighboring terrain sampler for a seam-spanning entry.
 const safe=(x,z)=>x>origin.x+.32&&x<origin.x+249.68&&z>origin.z+.32&&z<origin.z+249.68;
 const corners=[at(u-half,lo),at(u-half,hi+.07),at(u+half,lo),at(u+half,hi+.07)];
 const cross=!corners.every(p=>safe(...p));
 if(cross){
  if(!across||!corners.every(([x,z])=>across.covers(x,z)))return null;
  const xs=corners.map(p=>p[0]),zs=corners.map(p=>p[1]),L=across.size;
  for(let tx=Math.floor(Math.min(...xs)/L);tx<=Math.floor(Math.max(...xs)/L);tx++)
   for(let tz=Math.floor(Math.min(...zs)/L);tz<=Math.floor(Math.max(...zs)/L);tz++)
    if(excluded.has(tx+','+tz))return null;
  // Buffered clearance checks are stricter than the old four corners.
  for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
   const p=at(u+half*(i/3-1),lo+(hi+.07-lo)*j/6);
   if(wetAt(...p).d<3||nearestRoad(...p).d<.75)return null;
  }
  ground=across.ground;
 }else for(const p of corners)if(wetAt(...p).d<3||nearestRoad(...p).d<.75)return null;
 const [x0,z0]=at(u,(lo+joint)/2),[x1,z1]=at(u,(joint+hi)/2);
 const slab=ground.footprintRange(x0,z0,half,(joint-lo)/2,c,s),step=ground.footprintRange(x1,z1,half,(hi-joint)/2,c,s);
 if(!slab||!step||!Number.isFinite(slab.min+slab.max+step.min+step.max))return null;
 const r=[];
 for(const dx of [-half,0,half]){
  const p=at(u+dx,hi+.036),a=ground(...p),b=walkingGrade(...p);
  if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>.075)return null;
  r.push(a,b);
 }
 const upper=y+.253,entryLow=Math.min(...r),entryHigh=Math.max(...r),lower=(upper+entryHigh)*.5;
 if(lower-entryLow>.178||lower-entryHigh<.055||upper-lower>.178||
    upper-slab.max<.034||lower-step.max<.034||upper-slab.min>.50||lower-step.min>.44)return null;
 const floor=(x,z)=>{
  const X=x-f.x,Z=z-f.z,dx=X*c-Z*s-u,dz=X*s+Z*c;
  return Math.abs(dx)<=half&&dz>=lo&&dz<=hi?(dz<joint?upper:lower):null;
 };
 const [px,pz]=at(u,(lo+hi)/2),reach=(hi-lo)/2+half+.08;
 return {px,pz,reach,floor,cross,rows:[[lo,joint,upper,slab.min],[joint,hi,lower,step.min]].map(([n,m,t,b],i)=>({x:u,z:(n+m)/2,bottom:b-y-.02,top:t-y,w:half*2,d:m-n,color:HEX[i]}))};
}


// Read just the touched Float32 cell, including the rendered diagonal.
// Match positions/y rounding of the mesh without constructing 1,089 vertices.
const cell=(knots,origin,p)=>{
 let lo=0,hi=knots.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(p<Math.fround(knots[mid]-origin))hi=mid;else lo=mid;}
 return lo;
};
function thresholdGridPoint(grid,ox,oz,x,z){
 const X=x-ox,Z=z-oz,{xs,zs,heightAt}=grid,i=cell(xs,ox,X),j=cell(zs,oz,Z);
 const a=xs[i],b=xs[i+1],c=zs[j],d=zs[j+1],ax=Math.fround(a-ox),az=Math.fround(c-oz);
 const u=(X-ax)/(Math.fround(b-ox)-ax),v=(Z-az)/(Math.fround(d-oz)-az);
 const lo=Math.fround(heightAt(a,c)),right=Math.fround(heightAt(b,c)),back=Math.fround(heightAt(a,d)),hi=Math.fround(heightAt(b,d));
 return u+v<=1?lo+(right-lo)*u+(back-lo)*v:hi+(back-hi)*(1-u)+(right-hi)*(1-v);
}
// Read neighboring terrain lazily. Swapping a chunk does not change the fit,
// and the geometry remains entirely owned by its original house.
export function thresholdAcrossTiles(ownerGround,origin,world,gridAt,bedRange){
 const L=world.tileSize;let adjacent;
 const ground=(x,z)=>{
  const local=ownerGround(x,z);if(Number.isFinite(local))return local;
  const tx=Math.floor(x/L),tz=Math.floor(z/L),key=tx+','+tz;
  if(tx<0||tz<0||tx>=world.tilesX||tz>=world.tilesZ)return null;
  adjacent??=new Map();
  let grid=adjacent.get(key);if(!grid){grid=gridAt(tx,tz,32);adjacent.set(key,grid);}
  return thresholdGridPoint(grid,tx*L,tz*L,x,z);
 };
 ground.footprintRange=bedRange;
 const covers=(x,z)=>x>.32&&x<world.width-.32&&z>.32&&z<world.depth-.32&&
  x>origin.x-8&&x<origin.x+L+8&&z>origin.z-8&&z<origin.z+L+8;
 return {size:L,ground,covers};
}

const ownerFloor=(window,tx,tz,x,z)=>window.get(tx+','+tz)?.scenery.userData.ruralThresholdOtherTileAt?.(x,z)??-Infinity;
// Cross-seam floors live on the house owner until that tile is evicted.
// Ordinary positions only check one tile, as before.
export function thresholdAtWindow(window,x,z,L){
 const tx=Math.floor(x/L),tz=Math.floor(z/L),u=x-tx*L,v=z-tz*L;
 const dx=u<8?-1:u>L-8?1:0,dz=v<8?-1:v>L-8?1:0;
 const current=window.get(tx+','+tz);
 if(!current)return -Infinity;
 let y=current.scenery.userData.ruralThresholdAt?.(x,z)??-Infinity;
 if(dx)y=Math.max(y,ownerFloor(window,tx+dx,tz,x,z));
 if(dz)y=Math.max(y,ownerFloor(window,tx,tz+dz,x,z));
 if(dx&&dz)y=Math.max(y,ownerFloor(window,tx+dx,tz+dz,x,z));
 return y;
}
