import {nearestRoad,wetAt} from './world-network.mjs';

// An exterior doorstep, not an open interior. Keep authored, levee and market
// art on its own site-specific paths. Only replace the missing ordinary entry.
const excluded=new Set(['7,25','7,24','27,6','27,7','27,8','27,19','28,19','27,20','28,20','33,30','45,28']);
const HEX=[0x92755e,0x9f8064];
export function ruralThreshold(f,y,w,d,origin,ground,walkingGrade){
 if(f.kind!=='house'||f.hero||f.landmark||!f.roadId||!(/^(local-|union-|east-levy)/).test(f.roadId)||
  f.id==='union-ew-1-374-1'||excluded.has(origin.x/250+','+origin.z/250)||!ground?.footprintRange)return null;
 const a=f.rotation,c=Math.cos(a),s=Math.sin(a),u=-w*.18,front=d*.5,lo=front+.267,joint=front+.80,hi=front+1.22,half=.73;
 const at=(x,z)=>[f.x+c*x+s*z,f.z-s*x+c*z];
 const near=at(u,front),far=at(u,hi),r0=nearestRoad(...near),r1=nearestRoad(...far);
 if(r0.s?.line!==f.roadId||r1.s?.line!==f.roadId||!(r0.d-r1.d>.53&&r1.d>1.16))return null;
 // A one-tile feature must not bridge an unloaded neighbor by accident.
 const safe=(x,z)=>x>origin.x+.32&&x<origin.x+249.68&&z>origin.z+.32&&z<origin.z+249.68;
 for(const x of [u-half,u+half])for(const z of [lo,hi+.07]){
  const p=at(x,z);if(!safe(...p)||wetAt(...p).d<3||nearestRoad(...p).d<.75)return null;
 }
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
 return {px,pz,reach,floor,rows:[[lo,joint,upper,slab.min],[joint,hi,lower,step.min]].map(([n,m,t,b],i)=>({x:u,z:(n+m)/2,bottom:b-y-.02,top:t-y,w:half*2,d:m-n,color:HEX[i]}))};
}
