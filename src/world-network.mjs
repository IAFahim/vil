/* Original, synthetic lower-delta geography. Distances, including signed distances, are metres. */
export const WIDTH=14000, DEPTH=10000, TILE=250, WATER_Y=.6;
export function clamp(n,a,b){return Math.max(a,Math.min(b,n))}
export const mix=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
export function hash(i,j=0,k=0) {
  let n=Math.imul(i|0,0x1f1f1f1f)^Math.imul(j|0,0x5bd1e995)^Math.imul((k|0)+31,0x27d4eb2d);
  n=Math.imul(n^(n>>>16),0x85ebca6b); n=Math.imul(n^(n>>>13),0xc2b2ae35);return ((n^(n>>>16))>>>0)/4294967296;
}
export function noise(x,z,k=0) {
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
  const a=u*u*(3-2*u),b=v*v*(3-2*v);
  return mix(mix(hash(i,j,k),hash(i+1,j,k),a),mix(hash(i,j+1,k),hash(i+1,j+1,k),a),b);
}
const SIN=Math.sin;
export const canalX=z=>7041+125*SIN((z-5000)/680)+46*SIN((z-5000)/235)+215*SIN((z-5000)/2180);
export const bazaarX=z=>canalX(z)-41-3*SIN((z-5000)/148);
export const riverX=z=>2360+520*SIN(z/1650+.34)+285*SIN(z/666+1.6)+160*SIN(z/3400);
export const eastX=z=>11204+355*SIN(z/1234+1.5)+142*SIN(z/591)+218*SIN(z/3550+2);
const shape=(id,role,type,width,sample,t0,t1,step=52)=>{
 const points=[],segs=[]; let distance=0;
 for(let i=0,n=Math.ceil((t1-t0)/step);i<=n;i++){
  const t=mix(t0,t1,i/n),[x,z]=sample(t),w=typeof width==='function'?width(t):width;
  if(i){const p=points.at(-1),dx=x-p.x,dz=z-p.z,ds=Math.hypot(dx,dz);
   segs.push({id:id+':'+(i-1),line:id,type,role,x:p.x,z:p.z,dx,dz,len:ds,d2:ds*ds,a:p.w,b:w,s0:distance,i:i-1});distance+=ds;}
  points.push({x,z,w,s:distance});
 }
 return {id,type,role,points,segs,length:distance}
};
const zline=(id,role,type,width,x,z0=-200,z1=DEPTH+200)=>shape(id,role,type,width,z=>[x(z),z],z0,z1);
const waterLines=[
 zline('west-tidal','water','river',z=>60+11*SIN(z/350)+8*SIN(z/1270),riverX),
 zline('bazaar-khal','water','canal',z=>12.1+2.8*SIN((z-5000)/812)+1.4*SIN((z-5000)/92),canalX),
 zline('east-river','water','river',z=>36+9*SIN(z/850),eastX),
];
const cuts=[{id:'north-cut',h:1880,ph:.4,b:4.8},{id:'south-cut',h:8070,ph:1.3,b:6.8}];
for(const c of cuts){
 const zz=x=>c.h+190*SIN(x/840+c.ph)+98*SIN(x/368+c.ph)+90*SIN(x/1700);
 waterLines.push(shape(c.id,'water','khal',x=>c.b+1.1*SIN(x/450),x=>[x,zz(x)],-150,WIDTH+150,43));
}
const roadLines=[
 zline('bazaar-spine','road','bazaar road',3.9,bazaarX),
 zline('west-levy','road','embankment lane',3.5,z=>riverX(z)+115+25*SIN(z/330)),
 zline('east-levy','road','embankment lane',3.1,z=>eastX(z)-97-14*SIN(z/330)),
];
const xBases=[545,1425,3520,4515,5620,8280,9350,10230,12300,13280];
for(let i=0;i<xBases.length;i++){
 const b=xBases[i];roadLines.push(zline('local-ns-'+i,'road',i%3===0?'union road':'village lane',i%3===0?2.8:1.95,z=>b+95*SIN(z/740+i*.8)+72*SIN(z/370+i)+115*SIN(z/2020+i*.5)));
}
const zBases=[515,1375,2710,3750,4720,5980,7010,8870,9660];
for(let i=0;i<zBases.length;i++){
 const b=zBases[i],fz=x=>b+125*SIN(x/702+i*.63)+52*SIN(x/317+i)+85*SIN(x/1750+.4*i);
 if(i===1||i===4||i===6){
  roadLines.push(shape('union-ew-'+i,'road','union road',3.2,x=>[x,fz(x)],-180,WIDTH+180));
 }else{
  // Local paths end at the bank instead of inventing another bridge across a tidal river.
  const ranges=[[-150,riverX(fz(2500))-124],[riverX(fz(2500))+135,eastX(fz(11300))-125],[eastX(fz(11300))+125,WIDTH+150]];
  for(let j=0;j<3;j++)roadLines.push(shape('local-ew-'+i+'-'+j,'road','village lane',1.9,x=>[x,fz(x)],...ranges[j]));
 }
}
roadLines.push(shape('ghat-approach','road','ghat path',1.8,x=>[x,5000],bazaarX(5000),canalX(5000)-18,5));
export const LINES=Object.freeze([...waterLines,...roadLines]);
export const RIVERS=Object.freeze(waterLines),ROADS=Object.freeze(roadLines);
const BUCKET=125,NX=Math.ceil(WIDTH/BUCKET)+6;
const key=(gx,gz)=>(gz+3)*NX+(gx+3);
const buckets=()=>new Map();
function addRect(grid,x0,z0,x1,z1,obj){
 for(let iz=Math.floor(z0/BUCKET);iz<=Math.floor(z1/BUCKET);iz++)for(let ix=Math.floor(x0/BUCKET);ix<=Math.floor(x1/BUCKET);ix++){
  const k=key(ix,iz);let row=grid.get(k);if(!row)grid.set(k,row=[]);row.push(obj);
 }
}
const indices={water:buckets(),road:buckets(),pond:buckets(),bridge:buckets()};
for(const line of LINES)for(const s of line.segs){
 const ex=Math.max(s.a,s.b)+(s.role==='water'?85:54);
 addRect(indices[s.role],Math.min(s.x,s.x+s.dx)-ex,Math.min(s.z,s.z+s.dz)-ex,Math.max(s.x,s.x+s.dx)+ex,Math.max(s.z,s.z+s.dz)+ex,s);
}
function nearest(x,z,role){
 const segs=indices[role].get(key(Math.floor(x/BUCKET),Math.floor(z/BUCKET)));let dist=Infinity,best=null,t=0;
 if(segs)for(const s of segs){const px=x-s.x,pz=z-s.z,u=clamp((px*s.dx+pz*s.dz)/s.d2,0,1);
  const d=Math.hypot(px-u*s.dx,pz-u*s.dz)-mix(s.a,s.b,u);if(d<dist){dist=d;best=s;t=u;}}
 return {d:dist,s:best,t};
}
export const nearestRoad=(x,z)=>nearest(x,z,'road');
export const nearestStream=(x,z)=>nearest(x,z,'water');
export function atDistance(line,d) {
 const a=line.segs; let lo=0,hi=a.length-1;
 while(lo<hi){const m=lo+hi>>1;if(a[m].s0+a[m].len<d)lo=m+1;else hi=m;}
 const s=a[lo],t=clamp((d-s.s0)/s.len,0,1);
 return {x:s.x+s.dx*t,z:s.z+s.dz*t,ux:s.dx/s.len,uz:s.dz/s.len,w:mix(s.a,s.b,t),type:s.type,line:s.line};
}
export const PONDS=[];
for(let iz=0;iz<Math.ceil(DEPTH/365);iz++)for(let ix=0;ix<Math.ceil(WIDTH/365);ix++){
 if(hash(ix,iz,23)>.24)continue;const x=(ix+.2+.6*hash(ix,iz,24))*365,z=(iz+.2+.6*hash(ix,iz,25))*365;
 const rx=10+24*hash(ix,iz,28),rz=8+19*hash(ix,iz,29),a=hash(ix,iz,30)*2.2;
 if(x<40||z<40||x>WIDTH-40||z>DEPTH-40||Math.hypot(x-7000,z-5000)<125)continue;
 if(nearestRoad(x,z).d<Math.max(rx,rz)+12||nearestStream(x,z).d<Math.max(rx,rz)+14)continue;
 const p={id:'pond-'+ix+'-'+iz,x,z,rx,rz,a,ca:Math.cos(a),sa:SIN(a)};
 PONDS.push(p);addRect(indices.pond,x-80,z-80,x+80,z+80,p);
}
export function wetAt(x,z){
 const w=nearestStream(x,z);let d=w.d,type=w.s?.type??null,id=w.s?.line??null;const pp=indices.pond.get(key(Math.floor(x/BUCKET),Math.floor(z/BUCKET)));
 if(pp)for(const p of pp){let dx=x-p.x,dz=z-p.z,u=(dx*p.ca+dz*p.sa)/p.rx,v=(-dx*p.sa+dz*p.ca)/p.rz;
  const pd=(Math.hypot(u,v)-1)*Math.min(p.rx,p.rz);if(pd<d){d=pd;id=p.id;type='pond';}}
 return {d,type,id};
}
const cross=(x1,z1,x2,z2)=>x1*z2-z1*x2;
export const BRIDGES=[];
for(const road of roadLines)for(const s of road.segs){
 const mx=s.x+s.dx/2,mz=s.z+s.dz/2,list=indices.water.get(key(Math.floor(mx/BUCKET),Math.floor(mz/BUCKET)))||[];
 for(const w of list){const det=cross(s.dx,s.dz,w.dx,w.dz),sn=Math.abs(det)/(s.len*w.len);
  if(sn<.42)continue;
  const qx=w.x-s.x,qz=w.z-s.z,u=cross(qx,qz,w.dx,w.dz)/det,v=cross(qx,qz,s.dx,s.dz)/det;
  if(u<0||u>=1||v<0||v>=1)continue;
  const x=s.x+u*s.dx,z=s.z+u*s.dz;if(x<0||x>=WIDTH||z<0||z>=DEPTH)continue;
  if(BRIDGES.some(b=>Math.hypot(b.x-x,b.z-z)<8))continue;
  const width=2*mix(s.a,s.b,u)+.85;const length=2*(mix(w.a,w.b,v)+3.1)/sn;
  const b={id:'bridge-'+s.line+'-'+w.line+'-'+s.i,kind:'bridge',x,z,y:2.45,rotation:Math.atan2(s.dx,s.dz),scale:1,
    width,length,depth:length,roadId:s.line,waterId:w.line,ux:s.dx/s.len,uz:s.dz/s.len,deckHeight:2.45};
  BRIDGES.push(b);const r=length/2+24;addRect(indices.bridge,x-r,z-r,x+r,z+r,b);
 }
}
export function bridgeAt(x,z) {
 const list=indices.bridge.get(key(Math.floor(x/BUCKET),Math.floor(z/BUCKET)))||[];
 for(const b of list){const dx=x-b.x,dz=z-b.z;if(Math.abs(dx*b.ux+dz*b.uz)<=b.length/2&&Math.abs(dx*b.uz-dz*b.ux)<=b.width/2)return b;}
 return null;
}

export function bridgeApproachAt(x,z) {
 const list=indices.bridge.get(key(Math.floor(x/BUCKET),Math.floor(z/BUCKET)))||[];
 let best=null,weight=0;
 for(const b of list){
  const dx=x-b.x,dz=z-b.z,along=Math.abs(dx*b.ux+dz*b.uz)-b.length/2,side=Math.abs(dx*b.uz-dz*b.ux);
  if(along< -5||along>=14||side>=b.width/2+3)continue;
  const longitudinal=along< -1?smooth(-5,-1,along):1-smooth(0,14,Math.max(0,along));
  const w=longitudinal*(1-smooth(b.width/2,b.width/2+3,side));
  if(w>weight){weight=w;best=b;}
 }
 return best?{deck:best.deckHeight,weight}:null;
}
