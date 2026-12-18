/* Scoped navigation for a future asset mount; this file does not modify VIL's scene. */
const between=(x,a,b)=>x>=Math.min(a,b)-1e-6&&x<=Math.max(a,b)+1e-6;
const mix=(a,b,t)=>a+(b-a)*t;
function inPolygon(x,z,P){
 let inside=false;for(let i=0,j=P.length-1;i<P.length;j=i++){
  const [a,b]=P[i],[c,d]=P[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
 }return inside;
}
const inv=(H,x,z)=>{let c=Math.cos(H.yaw),s=Math.sin(H.yaw),a=x-H.x,b=z-H.z;return [a*c-b*s,a*s+b*c];};
const jn=(H,x,z)=>{let c=Math.cos(H.yaw),s=Math.sin(H.yaw);return [H.x+x*c+z*s,H.z-x*s+z*c];};
const riseInside=(a,b,x,z)=>{
 const v=(z-a[0].z)/(b[0].z-a[0].z);
 if(v<0||v>1)return null;
 for(let i=1;i<a.length;i++)if(between(x,a[i-1].x,a[i].x)){
  const u=(x-a[i-1].x)/(a[i].x-a[i-1].x);
  const [a0,a1,b0,b1]=[a[i-1].y,a[i].y,b[i-1].y,b[i].y];
  if(b[0].z>a[0].z)return u+v<=1?a0+(a1-a0)*u+(b0-a0)*v:b1+(b0-b1)*(1-u)+(a1-b1)*(1-v);
  return v>=u?a0+(b1-b0)*u+(b0-a0)*v:a0+(a1-a0)*u+(b1-a1)*v;
 }return null;
};
export function makeNav(site){
 const d=site.model,h=d.deck,solids=[];
 const localBox=(h,x,z,w,d)=>{const [u,v]=jn(h,x,z);solids.push({x:u,z:v,w,d,yaw:h.yaw});};
 for(const H of site.houses){
  const a=H.w/2,b=H.d/2,cx=.20,p=H.porch;
  const from=-a,throwing=cx-.57,reveal=cx+.57;
  localBox(H,(from+throwing)*.5,b,throwing-from,.12);
  localBox(H,(reveal+a)*.5,b,a-reveal,.12);
  localBox(H,0,-b,H.w,.106);
  for(const x of [-a,a])localBox(H,x,0,.12,H.d);
  localBox(H,reveal+.108,b-.45,.062,.86);
  for(const z of [-b+.14,b-.12,b+p-.11])for(const x of[-a+.13,a-.13])localBox(H,x,z,.20,.21);
  for(const x of[-a+.60])localBox(H,x,b+.75,1.13,.39);
  localBox(H,-a+.98,-.48,1.25,2.07);
  localBox(H,a-.9,-b+.36,1.14,.36);
  if(H.id!=='h3-net-family'){
   localBox(H,-.83,-b+.28,.12,.56);
   localBox(H,-.83,(-.37+b-.77)/2,.12,b-.40);
  }
 }
 const work=site.work;
 for(const x of[-work.w/2+.12,work.w/2-.12])for(const z of[-work.d/2+.09,work.d/2-.08])localBox(work,x,z,.228,.228);
 localBox(work,0,-work.d/2+.12,work.w,.13);
 localBox(work,-.27,-.51,3.41,.69);
 for(const x of[-1.34,1.34])solids.push({x,z:-13.58,w:.13,d:1.88,yaw:0});
 for(const x of[-2.62,2.62])solids.push({x,z:12.78,w:2.13,d:.15,yaw:0});
 for(const [x,z,w,dd] of [[5.46,3.13,1.44,1.18],[-15.53,-10.26,.40,.40],[-16.30,-7.06,.32,.32],[15.60,-9.01,.39,.39],[-14.85,9.61,.30,.30],[14.53,10.63,.37,.37],[-6.67,7.9,.48,.48],[-5.48,8.54,1.71,.42]])solids.push({x,z,w,d:dd,yaw:0});
 const blocked=(x,z,r=.28)=>solids.some(H=>{const [u,v]=inv(H,x,z);return Math.abs(u)<H.w/2+r&&Math.abs(v)<H.d/2+r;});
 function tileFloor(x,z){
  let sy=inPolygon(x,z,d.terracePolygon)?h:null;
  function set(y){if(y!==null)sy=sy===null?y:Math.max(sy,y);}
  for(const rows of[d.main,d.rear])if(between(z,rows[0][0].z,rows.at(-1)[0].z))
   for(let i=1;i<rows.length;i++)if(between(z,rows[i-1][0].z,rows[i][0].z)){set(riseInside(rows[i-1],rows[i],x,z));break;}
  if(Math.abs(x)<=1.244)for(const o of d.steps)if(between(z,o.near,o.far))set(o.height);
  for(const H of site.houses){
   const [u,v]=inv(H,x,z),b=H.d/2,a=H.w/2,p=H.porch;
   if(Math.abs(u)<=a+.0835&&between(v,-b-.0975,b+p+.0975))set(h+H.floor);
   if(Math.abs(u-.20)<=.835&&between(v,b+p-.04,b+p+.25))set(h+H.floor);
   if(Math.abs(u-.20)<=.825&&between(v,b+p+.08,b+p+.48))set(h+H.floor*.48);
  }
  return sy;
 }
 const c=Math.cos(site.origin.yaw),s=Math.sin(site.origin.yaw);
 function toWorld(x,z){return [site.origin.x+x*c+z*s,site.origin.z-x*s+z*c];}
 function toLocal(x,z){const xx=x-site.origin.x,zz=z-site.origin.z;return [xx*c-zz*s,xx*s+zz*c];}
 return Object.freeze({
  blocked,tileFloor,toWorld,toLocal,
  worldFloor(x,z){const y=tileFloor(...toLocal(x,z));return y===null?null:y+site.origin.y;},
  getSolids(){return solids.map(b=>{const [x,z]=toWorld(b.x,b.z);return {...b,x,z,yaw:b.yaw+site.origin.yaw};});}
 });
}
