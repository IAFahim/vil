// Original, fictional rice-sorting threshold at the existing levee house.
// The Kashbank district asset and its leased ramp are not replaced.
export const DOOR_HOUSE=Object.freeze({id:'west-levy-202-0',x:1894.4044091848727,z:6272.381181418918,y:2.7163935680204543,rotation:1.5319324163393395});
const H=DOOR_HOUSE,c=Math.cos(H.rotation),s=Math.sin(H.rotation);
export const doorWorld=(u,v)=>[H.x+c*u+s*v,H.z-s*u+c*v];
export const doorLocal=(x,z)=>[(x-H.x)*c-(z-H.z)*s,(x-H.x)*s+(z-H.z)*c];
export const doorWalk=Object.freeze([
 [-8.55,9.28,2.946],[-7.56,9.09,2.922],[-5.95,8.38,2.881],[-4.52,7.37,2.853],[-3.05,6.20,2.828],[-1.85,5.11,2.854],[-1.52,4.47,2.974],[-1.517,3.40,2.975]
]);
export const doorStops=Object.freeze([[-.38,4.67,.13,.13],[-.38,5.68,.13,.13],[3.13,4.67,.13,.13],[3.13,5.68,.13,.13],[1.26,4.85,1.56,.70],[2.60,4.16,.39,.46],
 [-.68,6.48,.27,.29]]);
export function isDoorCourt(f){
 return f?.id===H.id&&f.kind==='house'&&Math.abs(f.rotation-H.rotation)<.00001&&Math.hypot(f.x-H.x,f.z-H.z)<.001&&Math.abs(f.y-H.y)<.002;
}
const segs=doorWalk.slice(1).map((b,i)=>{const a=doorWalk[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);return {a,b,dx,dz,len,nx:-dz/len,nz:dx/len};});
function heightOnRoute(u,v){
 let best=Infinity,y=0;
 for(const {a,b,dx,dz,len} of segs){
  const q=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dz)/(len*len))),d=Math.hypot(u-a[0]-q*dx,v-a[1]-q*dz);
  if(d<best){best=d;y=a[2]+q*(b[2]-a[2]);}
 }
 return [y,best];
}
export function doorCourtFloor(x,z,base){
 if(Math.abs(x-H.x)>13||Math.abs(z-H.z)>13)return null;
 const [u,v]=doorLocal(x,z);
 if(v<3.365||u< -8.19)return null; // do not replace Kashbank's existing ramp at the overlapping join
 const [y,d]=heightOnRoute(u,v);
 if(d>.68)return null;
 const a=Math.min(1,(.68-d)/.22);
 return Math.max(base,base+(y-base)*a);
}
const palette={clay:0x9a8060,wet:0x8a7559,stone:0x968370,brick:0xa07762,wood:0x74604a,bamboo:0xb29964,lash:0x67583b,leaf:0x637b45};
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,t)=>a.map(v=>v*t);
const norm=a=>mul(a,1/Math.hypot(...a));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix=(a,b,t)=>a+(b-a)*t;
const lin=x=>{const c=x/255;return c<.04045?c/12.92:((c+.055)/1.055)**2.4;};
export function doorCourtMesh(ground){
 const p=[],colors=[],idx=[],solids=[];let n=4001;
 const turn=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
 const G=(x,z)=>ground(...doorWorld(x,z));
 const point=(v,k,d)=>{const n=p.length/3;p.push(v[0],v[1]-H.y,v[2]);colors.push(...[k>>16&255,k>>8&255,k&255].map(x=>Math.min(1,lin(x)*d)));return n;};
 const face=(vertices,k,d=1,flip=false)=>{
  const a=vertices.map(v=>point(v,k,d));
  for(let i=2;i<a.length;i++)idx.push(a[0],a[flip?i:i-1],a[flip?i-1:i]);
 };
 const bar=(a,b,R,k,r=R,n=6,cap=false)=>{
  const v=norm(sub(b,a)),u=norm(cross(Math.abs(v[1])>.92?[1,0,0]:[0,1,0],v)),w=cross(v,u),C=(i,o,r)=>add(o,add(mul(u,r*Math.cos(i*2*Math.PI/n)),mul(w,r*Math.sin(i*2*Math.PI/n))));
  for(let i=0;i<n;i++){const A=C(i,a,R),B=C(i+1,a,R),D=C(i,b,r),E=C(i+1,b,r);
   face([A,B,E,D],k,.94+.10*turn());if(cap)face([D,E,b],k);}
 };
 const box=(x,y,z,w,h,d,k)=>{
  const pts=(a,b,c)=>[x+a*w*.5,y+b*h*.5,z+c*d*.5];
  const corners=[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]].map(a=>pts(...a));
  for(const f of [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7],[3,2,1,0]])face(f.map(i=>corners[i]),k,.93+.14*turn(),true);
 };
 const A=[-.68,-.56,-.38,0,.38,.56,.68],rows=[];
 const joints=doorWalk.map(([u,v,y],i)=>{
  const a=segs[Math.max(0,i-1)],b=segs[Math.min(i,segs.length-1)],d=1+a.nx*b.nx+a.nz*b.nz;
  return [u,v,y,(a.nx+b.nx)/d,(a.nz+b.nz)/d];
 });
 for(let i=0;i<segs.length;i++){
  const a=joints[i],b=joints[i+1],n=Math.ceil(segs[i].len/.30);
  for(let k=0;k<n;k++)rows.push(a.map((v,j)=>mix(v,b[j],k/n)));
 }
 rows.push(joints.at(-1));
 const band=[];
 for(let i=0;i<rows.length;i++){
  const [u,v,y,lx,lz]=rows[i],r=[];
  for(let j=0;j<A.length;j++){
   const side=A[j],q=side*(Math.abs(side)>.5?1+.070*Math.sin(i*.66+j*1.8):1);
   const x=u+lx*q,z=v+lz*q,ground=G(x,z),top=j===0||j===6?ground-.018:Math.max(ground+.011,mix(y,ground+.012,Math.max(0,(Math.abs(side)-.48)*3.5)));
   r.push([x,top,z]);band.push(point(r.at(-1),j<2||j>4?palette.wet:palette.clay,.90+.15*turn()));
  }
 }
 for(let i=1;i<rows.length;i++)for(let j=1;j<A.length;j++){
  const a=band[(i-1)*A.length+j-1],b=band[(i-1)*A.length+j],c=band[i*A.length+j],d=band[i*A.length+j-1];
  idx.push(a,b,c,a,c,d);
 }
 // A sparse edging of reclaimed burnt brick, deliberately not a sealed wall.
 for(let i=2;i<rows.length-3;i++){
  if(i%3===1)continue;
  const [u,v,y,lx,lz]=rows[i];for(const side of [-1,1]){
   if(turn()>.74)continue;
   const x=u+lx*.54*side,z=v+lz*.54*side,foot=G(x,z),top=Math.max(foot+.040,mix(foot,y,.46));
   box(x,(top+foot)/2,z,.15+turn()*.10,top-foot+.024,.125,palette.brick);
  }
 }
 // Original facade gets a grain-stained closed timber leaf and a legible jamb.
 // This is an exterior, not a simulated unlockable or missing interior.
 const door=-1.517,jamb=3.486,low=H.y+.268,high=low+1.83;
 for(let i=0;i<7;i++)box(door+(i-3)*.12,(low+high)/2,jamb,.116,high-low,.037,[0x6e7767,0x626d62,0x657365,0x6c7666][i%4]);
 for(const u of [-.476,.476])box(door+u,(low+high)/2,jamb+.008,.089,high-low+.09,.095,0x534d3d);
 box(door,high+.059,jamb+.015,1.058,.097,.128,0x534d3d);
 box(door+.296,low+.87,jamb+.037,.140,.042,.067,0x635e49);
 // Shaded stone threshold and a bamboo screen against driving rain.
 const T=H.y+.248;
 const toe=Math.min(...[-2.30,-.72].flatMap(x=>[3.38,4.28].map(z=>G(x,z))))-.028;
 box(-1.51,(T+toe)*.5,3.83,1.58,T-toe,.90,palette.stone);
 for(let i=0;i<6;i++)box(-2.15+i*.257,T+.006,3.96,.242,.013,.57,palette.brick);
 const roof=(x,z)=>mix(4.94,4.75,(z-4.35)/1.42)+.021*Math.cos(x);
 for(const x of [-.38,3.13])for(const z of [4.67,5.68]){
  const g=G(x,z);bar([x,g-.04,z],[x,roof(x,z),z],.060,palette.bamboo,.046);
  box(x,g+.037,z,.17,.15,.17,palette.stone);
  for(let n=0;n<3;n++)bar([x,roof(x,z)-.102+n*.024,z],[x,roof(x,z)-.084+n*.024,z],.062,palette.lash,.060);
 }
 for(const z of [4.42,5.71])bar([-.50,roof(-.50,z),z],[3.25,roof(3.25,z),z],.060,palette.wood,.060);
 for(let i=0;i<7;i++){const x=-.45+i*.605;bar([x,roof(x,4.35),4.35],[x,roof(x,5.84),5.84],.040,palette.bamboo,.035);}
 for(let i=0;i<13;i++){const x=-.54+i*.30;
  face([[x,roof(x,4.35)+.035,4.35],[x,roof(x,5.85)+.035,5.85],[x+.28,roof(x,5.85)+.046,5.85],[x+.28,roof(x,4.35)+.046,4.35]],i%3===0?0x9a8f67:0xa59870,.98);
 }
 // Low rice sorting table, shallow woven tray, and capped clay storage pot.
 const sx=1.26,sz=4.85,foot=G(sx,sz),y=foot+.63;
 box(sx,y,sz,1.64,.095,.68,palette.wood);
 for(const i of [-1,1])for(const j of [-1,1]){const x=sx+i*.62,z=sz+j*.24;
  bar([x,G(x,z)-.025,z],[x,y-.025,z],.045,palette.wood,.032);
 }
 for(const q of [[sx-.34,sz-.07,.235],[sx+.31,sz+.05,.210]]){
  const [x,z,R]=q;
  bar([x,y+.060,z],[x,y+.104,z],R*.71,0xa68957,R,10,true);
  bar([x,y+.110,z],[x,y+.123,z],R*.84,0xb7a075,R*.85,10,true);
 }
 const [qx,qz]=[2.60,4.16],q=G(qx,qz),s0=[q,q+.11,q+.27,q+.39,q+.53],rr=[.123,.191,.201,.140,.109];
 for(let i=1;i<s0.length;i++)bar([qx,s0[i-1],qz],[qx,s0[i],qz],rr[i-1],0xa37353,rr[i],9);
 box(qx,q+.534,qz,.249,.030,.24,0x806249);
 // Rooted leafy pots follow the swept opening instead of decorating the travel lane.
 const [ux,uz]=[-.68,6.48],base=G(ux,uz);
 bar([ux,base-.03,uz],[ux,base+.22,uz],.127,0x8e7055,.168,8,true);
 for(let i=0;i<8;i++){
  const a=i*2.4,height=.28+.20*turn(),dx=Math.cos(a),dz=Math.sin(a),p=[ux,base+.18,uz],q=[ux+dx*.13,base+height,uz+dz*.13],r=[ux+dx*.27,base+height-.035,uz+dz*.27];
  bar(p,q,.009,0x71814e,.007,4);
  face([p,q,r],palette.leaf,.92+.20*turn());face([q,[q[0]-dz*.057,q[1]+.065,q[2]+dx*.057],r],palette.leaf);
 }
 for(const [u,v,w,d] of doorStops){const [x,z]=doorWorld(u,v);solids.push({x,z,w,d,yaw:H.rotation});}
 return {positions:p,colors,indices:idx,solids};
}
