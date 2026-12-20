// Riverside's teaching garden: one open bamboo macha above a bottle-gourd bed
// and an adjacent low greens bed. Dimensions in metres; fictional school, not a survey.
import {districtToWorld,districtTerrainHeightAt} from './districts.mjs';

const SCHOOL='district-riverside-school';
const paths=[
 {width:1.13,points:[[-14.75,12.35],[-13.20,13.22],[-10.9,13.77],[-6.6,13.70],[-2.7,13.32],[.08,13.23]]},
 {width:1.16,points:[[.08,13.23],[3.80,13.32],[7.71,13.03],[11.65,12.62]]}
];
export const gardenPathDef=def=>def.id===SCHOOL?{...def,paths:[...def.paths,...paths]}:def;
export const gardenBeds=Object.freeze([
 Object.freeze({x:-8.5,z:11.80,w:4.20,d:1.29}),
 Object.freeze({x:-4.26,z:11.79,w:2.55,d:1.17})]);
const TAU=2*Math.PI;
const plus=(a,b)=>a.map((n,i)=>n+b[i]),diff=(a,b)=>a.map((n,i)=>n-b[i]);
const norm=a=>{let l=Math.hypot(...a);return a.map(v=>v/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mul=(a,s)=>a.map(x=>x*s);
const lin=i=>{let s=i/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4};
const rgb=c=>[lin(c>>16&255),lin(c>>8&255),lin(c&255)];
const color=(c,k=1)=>rgb(c).map(v=>Math.min(255,Math.round(255*v*k)));
export function schoolGardenData(placement,heightAt,grid){
 const p=[],col=[],idx=[],roots=[],fruit=[],gaps=[],solids=[];
 let seed=81861;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const grd=(x,z)=>districtTerrainHeightAt(...districtToWorld(placement,x,z),heightAt,grid);
 const vert=(v,c)=>{const n=p.length/3;p.push(...v);col.push(...c);return n;};
 const quad=(a,b,c,d,hex,shade=1)=>{let h=color(hex,shade),v=vert(a,h);vert(b,h);vert(c,h);vert(d,h);idx.push(v,v+1,v+2,v,v+2,v+3);};
 const tri=(a,b,c,hex,shade=1)=>{let h=color(hex,shade),v=vert(a,h);vert(b,h);vert(c,h);idx.push(v,v+1,v+2);};
 const cylinder=(a,b,r,hex,n=6,taper=.92)=>{
  const axis=norm(diff(b,a)),U=norm(cross(Math.abs(axis[1])<.9?[0,1,0]:[1,0,0],axis)),V=cross(axis,U),ring=(i,o,w)=>plus(o,plus(mul(U,w*Math.cos(i*TAU/n)),mul(V,w*Math.sin(i*TAU/n))));
  for(let i=0;i<n;i++){const a0=ring(i,a,r),a1=ring(i+1,a,r),b0=ring(i,b,r*taper),b1=ring(i+1,b,r*taper);quad(a0,a1,b1,b0,hex,1-.08*(i%2));if(r>.022)tri(b0,b1,b,hex,1);}
 };
 const leaf=(base,a,L,W,rise,hex,lobes=true)=>{
  const D=[Math.cos(a),0,Math.sin(a)],S=[-D[2],0,D[0]],point=(l,w,h)=>plus(plus(plus(base,mul(D,l*L)),mul(S,w*W)),[0,h,0]);
  const b=point(0,0,0),crest=point(.49,0,rise+.10*L),tip=point(1,0,rise-.26*L);
  const sides=lobes?[[.04,.40,.02],[.18,.78,.09],[.28,.57,.10],[.43,1,.12],[.61,.60,.10],[.72,.68,.08],[.84,.33,0]]:[[.22,.63,.04],[.50,1,.06],[.77,.50,.03]];
  for(let s of [-1,1]){let prev=b;for(let [l,w,h] of sides){let v=point(l,w*s,rise*l+h*L);tri(prev,v,crest,hex,s>0?.87:1);prev=v;}tri(prev,tip,crest,hex,s>0?.86:.99);}
 };
 for(let bi=0;bi<gardenBeds.length;bi++){let {x,z,w,d}=gardenBeds[bi];
  solids.push({x,z,w,d});
  // Earth mounds follow actual coarse terrain faces instead of using one constant plane.
  const ring=(s,h)=>Array.from({length:16},(_,i)=>{const a=i*TAU/16,px=x+w*.5*s*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.24,pz=z+d*.5*s*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.43;return [px,grd(px,pz)+h,pz];});
  const foot=ring(1,-.028),lip=ring(.92,.132),top=[x,grd(x,z)+.161,z];
  for(let i=0;i<16;i++){let n=(i+1)%16;quad(foot[i],lip[i],lip[n],foot[n],0x75523b,.9+.13*rnd());tri(lip[i],top,lip[n],0x69513b,.84+.17*rnd());}
  // Reused, sun-worn brick edging on the front aisle, with small honest gaps.
  const bricks=Math.floor(w/.27);for(let j=0;j<bricks;j++){
   const px=x+(j+.5-bricks/2)*.255,pz=z+d*.46,ty=grd(px,pz),l=.23+.014*rnd(),h=.13+.04*rnd(),q=.12;
   const block=(a,b,c)=>[px+a,ty+b,pz+c],tone=[0x9f6047,0xac7861,0x9d6e53,0x876551][Math.floor(rnd()*4)];
   quad(block(-l/2,h,-q/2),block(-l/2,h,q/2),block(l/2,h,q/2),block(l/2,h,-q/2),tone);quad(block(-l/2,-.02,q/2),block(l/2,-.02,q/2),block(l/2,h,q/2),block(-l/2,h,q/2),tone,.84);
  }
 }
 const tx=[-10.28,-8.49,-6.73],tz=[11.23,12.35],top=(x,z)=>grd(x,z)+1.79+.018*Math.sin(x);
 for(let x of tx)for(let z of tz){
  const y=grd(x,z);roots.push([x,y,z]);cylinder([x,y-.06,z],[x+.024,top(x,z)+.11,z],.038,0x9c8859,7,.78);
  for(let k=1;k<6;k++)cylinder([x+.004*k,y+k*.29,z],[x+.004*k,y+k*.29+.025,z],.038-.001*k,0x85724e,6);
  cylinder([x-.023,top(x,z)-.061,z],[x+.035,top(x,z)+.035,z],.050,0x735a3f,6);
 }
 for(let z of tz){cylinder([tx[0]-.15,top(tx[0],z),z],[tx[2]+.14,top(tx[2],z),z],.032,0xa78b55,6,.88);}
 for(let i=0;i<8;i++){let x=tx[0]+i*(tx[2]-tx[0])/7;cylinder([x,top(x,tz[0])+.04,11.08],[x+.07,top(x,tz[1])+.041,12.49],.027,i%2?0x958653:0xa38f60,6);}
 // Climbing stems snake up the poles; lateral runners stay connected to them.
 const palette=[0x516c37,0x607b3c,0x738447,0x68813f,0x8d9657];
 for(let r=0;r<3;r++){
  let x=tx[r],z=tz[r%2],y=grd(x,z),P=[x,y+.075,z];
  for(let i=1;i<=9;i++){let t=i/9,q=[x+Math.sin(t*9+r)*.105,y+(top(x,z)-y+.08)*t,z+Math.cos(t*11+r)*.09];cylinder(P,q,.012,0x778040,5);if(i%2)leaf(q,r+i*2,.21+rnd()*.16,.095+rnd()*.055,.04,palette[(r+i)%5]);P=q;}
  for(let side=0;side<2;side++){let prev=P;for(let j=1;j<=5;j++){
   let q=[P[0]+(side?1:-1)*j*.31,P[1]-.06*Math.sin(j*.68)+.045*rnd(),P[2]+(r%2?-1:1)*j*.13];
   cylinder(prev,q,.014,0x6c783e,5);for(let k=0;k<2;k++)leaf(q,(side?1:-1)*.91+j*1.35+k*2.56,.26+.12*rnd(),.12+.04*rnd(),.085*rnd(),palette[(r+j+k+side)%5]);prev=q;
   if(j===3||j===5){
    let h=.25+.22*rnd(),w=.055+.032*rnd(),z0=q[2],y0=q[1]-.10,x0=q[0];
    cylinder(q,[x0,y0,z0],.008,0x785e40,5);let profile=[[0,.16],[.09,.42],[.40,.43],[.53,.73],[.73,1],[.90,.82],[1,.22]];
    for(let k=1;k<profile.length;k++){let [u,a]=profile[k-1],[v,b]=profile[k];cylinder([x0,y0-h*u,z0],[x0,y0-h*v,z0],w*a,0x96a96b,7,b/a);}
    fruit.push([x0,y0-h,z0]);gaps.push(y0-h-grd(x0,z0));
   }
  }}
 }
 // Two staggered, highly readable rows of broad leafy greens in the teaching bed.
 for(let r=0;r<2;r++)for(let j=0;j<6;j++){
  const x=-5.23+j*.365+(r%2)*.055,z=11.54+r*.485+.024*rnd(),y=grd(x,z)+.145,a=rnd()*TAU;
  roots.push([x,y,z]);
  for(let i=0;i<8;i++)leaf([x,y+.02,z],a+i*2.4,.17+.08*rnd(),.064+.02*rnd(),.085+.1*rnd(),[0x678b4d,0x6d914f,0x82a060,0x557b46][i%4],false);
 }
 return {positions:p,colors:col,indices:idx,solids,roots,fruit,gaps};
}

// The measured district paths have two vertices at each station. Preserve the
// path geometry; use metric longitudinal UVs and a tapered, weathered edge.
export function gardenPathUV(positions,indices){
 const uv=[];let last=null,length=0;
 // A disconnected strip has a fresh pair with no triangles back to the prior pair.
 const linked=new Set();for(let i=0;i<indices.length;i+=6)linked.add(Math.max(...indices.slice(i,i+6))-1);
 for(let i=0;i<positions.length/3;i+=2){
  let p=[(positions[i*3]+positions[(i+1)*3])*.5,(positions[i*3+2]+positions[(i+1)*3+2])*.5];
  if(last&&linked.has(i))length+=Math.hypot(p[0]-last[0],p[1]-last[1]);else length=0;
  uv.push(0,length/2.48,1,length/2.48);last=p;
 }
 return uv;
}
