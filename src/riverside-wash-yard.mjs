// Riverside's independent eastern arrival: a shaded, three-bay handwashing point.
// Fictional school fixtures in metres, not a water-quality or construction specification.
import {districtTerrainHeightAt,districtToWorld} from './districts.mjs';
import {ShapeUtils,Vector2} from '../vendor/three-0.180.0/build/three.module.min.js';
export const washYardId='district-riverside-school-wash-yard';
export const washApproach=Object.freeze([[11.70,14.40],[11.72,12.75],[13.05,12.15],[14.63,11.52],[14.80,9.83],[14.84,7.15]]);
const lin=u=>u<=.04045?u/12.92:((u+.055)/1.055)**2.4;
const threshold=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const plus=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const norm=v=>v.map(x=>x/Math.hypot(...v));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
export function washYardData(placement,heightAt,options){
 const positions=[],colors=[],indices=[],supports=[],solids=[],taps=[],planting=[];
 const grd=(x,z)=>districtTerrainHeightAt(...districtToWorld(placement,x,z),heightAt,options);
 const vertex=(p,rgb,k)=>{
  const i=positions.length/3;positions.push(...p);
  for(const c of [rgb>>16&255,rgb>>8&255,rgb&255])colors.push(Math.round(threshold(lin(c/255)*k,0,1)*255));
  return i;
 };
 const tri=(a,b,c,r,k=1)=>{const n=vertex(a,r,k);vertex(b,r,k);vertex(c,r,k);indices.push(n,n+1,n+2);};
 const quad=(a,b,c,d,r,k=1)=>{const n=vertex(a,r,k);vertex(b,r,k);vertex(c,r,k);vertex(d,r,k);indices.push(n,n+1,n+2,n,n+2,n+3);};
 const rng=(i,k=0)=>{const x=Math.sin(i*73.912+k*13.87)*9273.616;return x-Math.floor(x);};
 const boxes=(x,y,z,w,h,d,c,k=1)=>{
  const X=[x-w/2,x+w/2],Y=[y,y+h],Z=[z-d/2,z+d/2],a=(i,j,k)=>[X[i],Y[j],Z[k]];
  quad(a(0,1,0),a(0,1,1),a(1,1,1),a(1,1,0),c,k);quad(a(0,0,0),a(0,0,1),a(0,1,1),a(0,1,0),c,.88*k);
  quad(a(1,0,1),a(1,0,0),a(1,1,0),a(1,1,1),c,.85*k);
  quad(a(1,0,0),a(0,0,0),a(0,1,0),a(1,1,0),c,.93*k);quad(a(0,0,1),a(1,0,1),a(1,1,1),a(0,1,1),c,.94*k);
 };
 const cyl=(a,b,r,c,n=6,taper=1)=>{
  const w=norm(plus(b,a,-1)),u=norm(cross(w,Math.abs(w[1])>.88?[1,0,0]:[0,1,0])),v=cross(w,u);
  const pt=(k,p,q)=>plus(plus(p,u,q*Math.cos(2*Math.PI*k/n)),v,q*Math.sin(2*Math.PI*k/n));
  for(let j=0;j<n;j++){const a0=pt(j,a,r),a1=pt(j+1,a,r),b0=pt(j,b,r*taper),b1=pt(j+1,b,r*taper);quad(a0,a1,b1,b0,c,.83+.20*rng(j,1));tri(b,b0,b1,c);}
 };
 const hit=(x,z,w,d)=>solids.push({x,z,w,d});
 const rooted=(x,z,w,d)=>{const y=Math.min(...[-1,1].flatMap(a=>[-1,1].map(b=>grd(x+a*w*.5,z+b*d*.5))))-.038;supports.push({x,y,z,w,d});return y;};
 // A contiguous compacted-clay tongue merges into the existing right ramp approach, outside handrails.
 const edge=[[11.05,13.82],[11.21,12.80],[11.83,12.28],[12.64,11.79],[13.45,11.42],[13.98,10.88],
 [13.72,10.07],[13.74,8.71],[13.66,7.72],[13.77,6.41],[14.06,5.91],[15.04,5.72],[16.21,5.55],
 [16.80,6.24],[16.99,7.76],[16.90,9.12],[16.86,10.56],[16.52,11.17],[15.53,11.81],[14.89,12.41],
 [13.71,12.84],[12.54,13.36],[12.34,13.95],[11.85,14.32]];
 const colorEarth=0x9d8161;
 function grade([x,z]){return grd(x,z)+.023;}
 function layer(outline,tone,top,k=1){
  const f=ShapeUtils.triangulateShape(outline.map(p=>new Vector2(...p)),[]),pt=p=>[p[0],top(p),p[1]];
  const mid=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
  const face=(a,b,c,depth)=>{
   if(depth){let ab=mid(a,b),bc=mid(b,c),ac=mid(a,c);face(a,ab,ac,depth-1);face(ab,b,bc,depth-1);face(ac,bc,c,depth-1);face(ab,bc,ac,depth-1);return;}
   // Match color at every shared coordinate so earcut edges cannot read as floorboards.
   // Broad warm wear sits under the route; smaller variation gives the clay a soft aggregate.
   const tint=([x,z])=>.975+.055*Math.sin(x*4.8+z*1.21)*Math.cos(x*.44-z*3.41)+
     .030*Math.sin(x*3.81-z*5.63)+.041*Math.exp(-((x-14.65)**2+(z-9.1)**2)*.43);
   const sign=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
   for(const u of [a,sign>0?b:c,sign>0?c:b])indices.push(vertex(pt(u),tone,tint(u)));
  };
  f.forEach(([a,b,c])=>face(outline[a],outline[b],outline[c],k));
 }
 layer(edge,colorEarth,grade,2);
 const pave=[[13.89,10.47],[13.87,6.35],[16.71,6.03],[16.95,9.14],[16.73,10.43],[15.93,10.75],[14.33,10.73]];
 layer(pave,0xb09a7d,p=>grade(p)+.037,2);
 for(let i=0;i<=15;i++){
  const z=6.45+i*.257,x=13.99+.035*Math.sin(i*.81),y=grd(x,z);
  boxes(x,y-.029,z,.225,.114,.240,[0xa76852,0x9d604d,0xa47060][i%3]); // worn brick toe around the wet apron
 }
 // The route is clearly outside the roof posts. Lean-to drains east, away from ramp and queue.
 const dark=0x594735,bamboo=0xa78f62,tin=[0x657875,0x65716e,0x86877b,0x8d7871],teal=0x416b60,brick=0x9c624d,iron=0x505b55;
 const y0=grd(15.47,7.7);
 const top=x=>y0+2.93-(x-13.56)*.17;
 for(const x of [13.64,17.15])for(const z of [5.38,10.52]){
  const y=rooted(x,z,.27,.30);
  boxes(x,y,z,.27,grd(x,z)-y+.145,.30,brick);boxes(x,grd(x,z)+.12,z,.118,top(x)-grd(x,z)-.09,.126,dark);
  cyl([x,top(x)-.43,z],[x,top(x)-.11,z+(z<8?.55:-.55)],.045,bamboo);hit(x,z,.28,.30);
 }
 for(const x of [13.64,14.7,15.9,17.15])cyl([x,top(x),5.07],[x,top(x),10.84],.052,bamboo);
 for(const z of [5.35,7.04,8.86,10.51])cyl([13.29,top(13.29)-.033,z],[17.44,top(17.44)-.033,z],.058,dark);
 for(let i=0;i<30;i++){
  const a=13.31+i*.141,b=a+.141,m=(a+b)*.5;
  for(let j=0;j<3;j++){
   const c=5.03+j*1.956,d=c+1.96,yp=x=>top(x)+.09,h=.026;
   quad([a,yp(a),c],[a,yp(a),d],[m,yp(m)+h,d],[m,yp(m)+h,c],tin[(j+Math.floor(i/7))%tin.length]);
   quad([m,yp(m)+h,c],[m,yp(m)+h,d],[b,yp(b),d],[b,yp(b),c],tin[(j+Math.floor(i/7))%tin.length],.87);
  }
 }
 // Edge gutter, downpipe and a cleanout grate visible beside the catchment.
 cyl([17.57,top(17.57)+.10,5.07],[17.57,top(17.57)+.06,10.8],.08,0x747b73,8);
 cyl([17.57,top(17.57)+.06,10.8],[17.62,grd(17.62,10.89)+.22,10.89],.043,teal,8);
 cyl([17.62,grd(17.62,10.89)+.22,10.89],[17.87,grd(17.87,10.89)+.10,10.9],.047,iron,8);
 hit(17.62,10.89,.12,.12);
 // Split apron: a reachable western standing aisle, then a recessed basin with three faucets.
 const bx=16.21,by=grd(bx,7.8),z0=6.95,z1=9.85,M=(z0+z1)*.5;
 boxes(bx,rooted(bx,M,.69,z1-z0),M,.69,.69,z1-z0,0xb07156);
 for(let row=0;row<4;row++)for(let i=0;i<12;i++){
  const z=z0+.115+i*.238+.075*(row%2);
  boxes(bx-.346,by+.075+row*.145,z,.026,.126,.220,[0xa6634b,0xb4795d,0x9b634f][(i+row)%3]);
 }
 boxes(bx,by+.615,M,.74,.08,z1-z0+.06,0x9d9c90);
 for(const x of [bx-.34,bx+.34])boxes(x,by+.68,M,.093,.182,z1-z0+.16,0xb7b4a1);
 for(const z of [z0-.035,z1+.035])boxes(bx,by+.68,z,.68,.183,.105,0xacaa98);
 for(const z of [7.45,8.40,9.34]){
  boxes(bx,by+.702,z,.515,.024,.87,0x899087);
  cyl([bx,by+.733,z],[bx,by+.755,z],.055,0x5d665c,10);
  for(let i=0;i<3;i++)boxes(bx,by+.756,z+(i-1)*.026,.07,.008,.006,0x394741);
  const a=[bx+.235,by+.707,z],b=[bx+.235,by+1.10,z],c=[bx-.029,by+1.10,z],d=[bx-.11,by+1.035,z];
  cyl(a,b,.018,iron,8);cyl(b,c,.018,iron,8);cyl(c,d,.018,iron,8);
  cyl([bx+.235,by+1.08,z-.065],[bx+.235,by+1.08,z+.065],.017,teal,8);
  taps.push({x:d[0],z,y:d[1],basinY:by+.726});
 }
 hit(bx,M,.80,z1-z0+.18);
 // The separate old-style hand pump feeds via a visible closed pipe, not the school's existing roof tank.
 const px=16.81,pz=6.33,py=grd(px,pz),green=0x4b6856;
 boxes(px,rooted(px,pz,.50,.48),pz,.50,.174,.48,0x827960);
 cyl([px,py+.12,pz],[px,py+1.01,pz],.081,green,12,.85);
 cyl([px,py+.95,pz],[px,py+1.11,pz],.111,green,12,.83);
 cyl([px,py+1.03,pz],[px-.07,py+1.03,pz-.31],.031,iron,8);
 cyl([px-.07,py+1.03,pz-.31],[px-.07,py+.61,pz-.31],.027,iron,8);
 cyl([px-.07,py+.61,pz-.31],[bx+.23,by+.61,z0+.03],.024,iron,8);
 cyl([px+.01,py+1.07,pz],[px+.28,py+1.10,pz-.11],.027,green,8);
 cyl([px+.28,py+1.10,pz-.11],[px+.44,py+.83,pz-.27],.023,green,8);
 hit(px,pz,.57,.52);
 // Wash station indicator: original cream water-drop mark on a jade painted board.
 const sx=14.77,sz=10.625,sy=top(sx)-.10;
 boxes(sx,sy-.33,sz,1.36,.32,.075,teal);
 for(const k of [-1,0,1]){const x=sx+k*.29,z=sz+.04;
  tri([x,sy-.062,z],[x-.056,sy-.193,z],[x+.056,sy-.193,z],0xe2ddba);
  tri([x-.056,sy-.193,z],[x,sy-.245,z],[x+.056,sy-.193,z],0xe2ddba);
 }
 // Planted soakaway where gutter and wash outflow enter, catching the roof water on this side.
 const bedRing=[[17.70,5.50],[18.39,5.65],[18.70,6.24],[18.47,7.27],[18.37,9.14],[18.65,10.12],
 [18.44,11.16],[17.69,11.39],[17.41,10.86],[17.58,9.39],[17.54,7.55]];
 layer(bedRing,0x76694a,p=>grd(...p)+.042,1);
 for(let i=0;i<14;i++){
  const z=6.04+i*.374,x=17.52+.075*Math.sin(i*.63),yy=grd(x,z);
  boxes(x,yy-.034,z,.232,.130,.32,[0x966453,0xa87660,0x87584a][i%3]);
 }
 for(let i=0;i<8;i++){
  const z=7.16+i*.424,x=17.87+.12*Math.sin(i*.56),y=grd(x,z);
  boxes(x,y-.018,z,.21,.052,.26,0x565f50);
  for(let j=0;j<3;j++)boxes(x+(j-1)*.064,y+.037,z,.022,.018,.232,iron);
 }
 // Rooted broadleaf clusters at the far posts, tan seed stalks and young banana by the dry leeward corner.
 const greens=[0x536b3c,0x698246,0x7b8a4a,0x627844,0x416a40];
 const shapedLeaf=(o,a,L,W,rise,co)=>{
  const dir=[Math.cos(a),0,Math.sin(a)],side=[-dir[2],0,dir[0]],p=(t,s,h)=>plus(plus(plus(o,dir,t*L),side,W*s),[0,h,0]);
  let mid=p(.45,0,rise),tip=p(1,0,rise-L*.24),l=p(.48,-1,rise-.05),r=p(.54,1,rise-.04),
    l0=p(.16,-.49,rise*.52),r0=p(.18,.49,rise*.52),l1=p(.78,-.62,rise*.93),r1=p(.79,.66,rise*.91);
  for(const [p1,p2,cl] of [[o,l0,.88],[l0,l,.88],[l,l1,.90],[l1,tip,.84],[tip,r1,.97],[r1,r,.96],[r,r0,1.06],[r0,o,1.01]])tri(p1,p2,mid,co,cl);
 };
 for(let i=0;i<29;i++){
  const z=5.88+i*.179,x=17.98+rng(i,9)*.32-(i>23?.12:0),y=grd(x,z),h=.125+rng(i,8)*.31;
  planting.push({x,z,y});
  if(i%4===0)cyl([x,y-.015,z],[x-.043,y+h+.18,z-.02],.017,greens[i%5],5,.60);
  for(let j=0;j<4+(i%3);j++)shapedLeaf([x,y+(j%3)*h*.37,z],(i*.619+j*2.399),.18+rng(i+j,8)*.39,.022+.045*rng(i+j,1),h*.85,greens[(i+j)%5]);
 }
 for(const [x,z,L] of [[17.94,5.77,1.03],[18.26,11.19,1.28]]){
  const y=rooted(x,z,.128,.14),a=[x,y,z],b=[x+.024,y+L*.90,z+.027];
  cyl(a,b,.081,0x88955c,9,.75);hit(x,z,.15,.15);
  for(let i=0;i<7;i++){const o=plus(b,[0,0,0]);o[1]-=i*.068;
   shapedLeaf(o,1.12+i*2.398,.61+(i%3)*.17,.26+(i%3)*.037,.30+.014*i,greens[i%5]);}
 }
 return {positions,colors,indices,supports,solids,taps,planting};
}
