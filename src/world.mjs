import {WIDTH,DEPTH,TILE,WATER_Y,clamp,mix,smooth,hash,noise,ROADS,RIVERS,PONDS,BRIDGES,atDistance,bridgeAt,bridgeApproachAt,wetAt,nearestRoad,canalX,bazaarX} from './world-network.mjs';
export {ROADS,RIVERS,PONDS,BRIDGES} from './world-network.mjs';
export const WORLD=Object.freeze({
 name:'Kadamtala floodplain',version:1,seed:728041,units:'metres',
 width:WIDTH,depth:DEPTH,tileSize:TILE,tilesX:WIDTH/TILE,tilesZ:DEPTH/TILE,areaKm2:WIDTH*DEPTH/1e6,waterLevel:WATER_Y,
 coordinates:'X east, Y up, Z south; local metres, southwest Bengal delta inspiration',
 provenance:'Original fictional landscape inspired by Pirojpur district, Bangladesh. Not a survey, elevation product or reconstruction of the real village.',
 regionalAnchor:Object.freeze({latitude:22.620649497590605,longitude:89.95863529653963,purpose:'regional context, not a geographic registration'}),
 spawn:Object.freeze({x:7000,z:5000,yaw:-1.99}),
 heroRoute:Object.freeze([{x:6990,z:4975},{x:7000,z:5000},{x:7015,z:5000},{x:7024,z:5000}]),
});
const N=WORLD.tilesX,M=WORLD.tilesZ,TAU=2*Math.PI;
const area=(x,z)=>x>=0&&x<WIDTH&&z>=0&&z<DEPTH;
function relief(x,z){
 return 1.85+1.28*noise(x/870,z/870,4)+.59*noise(x/174,z/174,5)+.12*Math.sin(x/76+Math.sin(z/125));
}
function bed(x,z,wet,road){
 const h=relief(x,z),w=wet.d;
 // The bank profile crosses water level on the very same analytic edge as the water mesh.
 let g=w<0? WATER_Y-Math.min(wet.type==='river'?4.6:wet.type==='pond'?1.75:2.65,(-w)*.24)
             :mix(WATER_Y,h,smooth(0,9,w));
 if(w>=0&&road.d<5){
  const embank=h+.13+.06*Math.sin((x+z)/188);
  // Ghat paths at the water retain their bank profile instead of forming a vertical dam.
  const damp=smooth(0,13,w);
  g=mix(g,embank,(1-smooth(-.3,5,road.d))*damp);
 }
 if(w>0&&road.d<15){
  const approach=bridgeApproachAt(x,z);
  if(approach)g=mix(g,approach.deck,approach.weight*smooth(0,.8,w));
 }
 return g;
}
function fieldInfo(x,z){
 const u=(x+.19*z+26*Math.sin(z/385)+17*Math.sin((x+z)/550))/77;
 const v=(z-.15*x+22*Math.sin(x/336)+15*Math.sin((x-z)/470))/103;
 const i=Math.floor(u),j=Math.floor(v),fu=u-i,fv=v-j;
 const edge=Math.min(fu*77,(1-fu)*77,fv*103,(1-fv)*103),t=hash(i,j,51),f=hash(i,j,52);
 return {fieldId:i+':'+j,fieldTone:t,fieldRow: Math.sin((f<.48?u*77:v*103)*1.32+4*f),fieldEdge:edge,fieldSeason:t<.23?'wet fallow':t<.55?'young rice':t<.87?'green rice':'ripe rice'};
}
export function heightAt(x,z){
 const xx=clamp(x,0,WIDTH),zz=clamp(z,0,DEPTH);
 return bed(xx,zz,wetAt(xx,zz),nearestRoad(xx,zz));
}
export function surfaceHeightAt(x,z){
 const xx=clamp(x,0,WIDTH),zz=clamp(z,0,DEPTH),b=bridgeAt(xx,zz);
 if(b)return b.deckHeight;
 const w=wetAt(xx,zz);return w.d<0?WATER_Y:bed(xx,zz,w,nearestRoad(xx,zz));
}
export const groundHeightAt=heightAt;
export function sampleAt(x,z){
 const xx=clamp(x,0,WIDTH),zz=clamp(z,0,DEPTH);
 const wet=wetAt(xx,zz),road=nearestRoad(xx,zz),h=bed(xx,zz,wet,road),b=bridgeAt(xx,zz);
 const field=fieldInfo(xx,zz),village=1-smooth(6,46,road.d);
 const kind=wet.d<=0?'water':road.d<=0?'road':
     wet.d>8&&road.d>4.6&&noise(xx/300,zz/300,66)>.19+.4*village&&field.fieldEdge>.7?'field':'land';
 return {kind,height:h,heightM:h,y:h,waterLevel:WATER_Y,waterDepth:Math.max(0,WATER_Y-h),
   waterDistance:Math.min(85,wet.d),waterType:wet.d<85?wet.type:null,waterId:wet.d<85?wet.id:null,
   roadDistance:Math.min(54,road.d),roadType:road.d<54?road.s?.type??null:null,roadId:road.d<54?road.s?.line??null:null,
   bridge:!!b,bridgeId:b?.id??null,surfaceHeight:b?.deckHeight??(wet.d<=0?WATER_Y:h),...field};
}
const dimensions={house:[8,6.4,4.5],shop:[7.3,6.2,4.3],workshop:[12,8.5,5.6],teaStall:[6,4.7,3.6],palm:[4.4,4.4,11],tree:[6.5,6.5,8],boat:[1.9,6.9,1.5],ghat:[5.6,9.6,1.15]};
function feature(kind,id,x,z,rotation=0,scale=1,custom={}){
 const [w,d,h]=dimensions[kind]??[4,4,4];
 return {id,kind,x,z,y:heightAt(x,z),rotation,scale,width:w*scale,depth:d*scale,height:h*scale,...custom};
}
const direction=z=>Math.atan2(1,-(bazaarX(z+1)-bazaarX(z-1))*.5);
function room(kind,id,z,side,d,scale,style){
 const dx=(bazaarX(z+1)-bazaarX(z-1))*.5,r=Math.hypot(dx,1),x=bazaarX(z)+side*d/r,zz=z-side*d*dx/r;
 return feature(kind,id,x,zz,side<0?direction(z):direction(z)-Math.PI,scale,{style,hero:true,variant:Math.floor(hash(z,side,7)*7)});
}
const ghat=feature('ghat','hero-water-steps',canalX(5000)-15.35,5000,Math.PI*.5,1,{hero:true,style:'brick landing',waterLevel:WATER_Y});
const HERO=[
 room('workshop','hero-jute-workshop',4969,-1,13.6,1.17,'jute repair shed'),
 room('teaStall','hero-tea',4994,-1,9.2,1.05,'tea and glass counter'),
 room('shop','hero-corrugated-shop',5012,-1,11.5,1.01,'corrugated grocery'),
 room('house','hero-house-veranda',5038,-1,15.9,1.16,'herringbone courtyard'),
 room('house','hero-house-limes',4952,1,14,.91,'banana and lime'),
 room('shop','hero-net-repair',4983,1,12.3,.91,'net repair'),
 room('house','hero-paddy-house',5048,1,12.4,.95,'paddy household'),
 ghat,
 feature('boat','hero-cargo-dingi',canalX(4994)-4,4994,.41,.95,{y:WATER_Y,hero:true,style:'moored cargo dingi'}),
 feature('boat','hero-ferry',canalX(5019)+3,5019,.39,1.2,{y:WATER_Y,hero:true,style:'river crossing'}),
];
const HERO_HOUSES=HERO.filter(f=>['house','shop','workshop','teaStall'].includes(f.kind));
export const LANDMARKS=Object.freeze(HERO.filter(f=>f.hero).map(f=>Object.freeze({id:f.id,kind:f.kind,name:f.style??f.kind,x:f.x,z:f.z})));
const boxes=(f)=>{
 const s=Math.sin(f.rotation),c=Math.cos(f.rotation);
 const hw=f.width/2,hd=f.depth/2;
 return [Math.abs(c)*hw+Math.abs(s)*hd,Math.abs(s)*hw+Math.abs(c)*hd];
};
const owns=(tx,tz,x,z)=>Math.floor(x/TILE)===tx&&Math.floor(z/TILE)===tz;
const tileKey=(tx,tz)=>tz*N+tx;
const segments=new Map();
for(let l=0;l<ROADS.length;l++)for(const s of ROADS[l].segs){
 const d=72; const x0=clamp(Math.floor((Math.min(s.x,s.x+s.dx)-d)/TILE),0,N-1),x1=clamp(Math.floor((Math.max(s.x,s.x+s.dx)+d)/TILE),0,N-1);
 const z0=clamp(Math.floor((Math.min(s.z,s.z+s.dz)-d)/TILE),0,M-1),z1=clamp(Math.floor((Math.max(s.z,s.z+s.dz)+d)/TILE),0,M-1);
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const k=tileKey(x,z);let a=segments.get(k);if(!a)segments.set(k,a=[]);a.push([l,s]);}
}
function clearFootprint(f){
 const s=Math.sin(f.rotation),c=Math.cos(f.rotation),hw=f.width*.5+.9,hd=f.depth*.5+.9;
 // Center, corners, and edge midpoints catch canal bends and road crossings.
 for(const u of [-1,0,1])for(const v of [-1,0,1]){
  const x=f.x+u*hw*c+v*hd*s,z=f.z-u*hw*s+v*hd*c;
  if(!area(x,z)||nearestRoad(x,z).d<.7||wetAt(x,z).d<2.2)return false;
 }
 return true;
}
function footprintOverlap(a,b,extra=.65){
 const [ax,az]=boxes(a),[bx,bz]=boxes(b);
 // Conservative placement via bounding envelopes: never resolve two crossing roofs as separate.
 return Math.abs(a.x-b.x)<ax+bx+extra&&Math.abs(a.z-b.z)<az+bz+extra;
}
const stationFloor=34;
function roadHouses(tx,tz){
 const seen=new Set(),raw=[],key=tileKey(tx,tz);
 for(const [l,s] of segments.get(key)??[]) {
  const line=ROADS[l];if(line.id==='ghat-approach')continue;
  for(let i=Math.max(0,Math.floor(s.s0/stationFloor)-1);i<=Math.ceil((s.s0+s.len)/stationFloor);i++){
   const st=l+':'+i;if(seen.has(st))continue;seen.add(st);
   const d=(i+.14+.66*hash(i,l,2))*stationFloor;if(d<25||d>line.length-25)continue;
   const p=atDistance(line,d),cluster=noise(d/450,l*.74,101);
   const density=.035+.82*smooth(.24,.79,cluster);
   for(let side=0;side<2;side++){
    const j=i*2+side,sign=side?1:-1;
    if(hash(j,l,109)>density)continue;
    const setback=p.w+6.15+9*hash(j,l,110);
    const x=p.x+sign*p.uz*setback,z=p.z-sign*p.ux*setback;
    if(x<tx*TILE-24||x>(tx+1)*TILE+24||z<tz*TILE-24||z>(tz+1)*TILE+24||!area(x,z))continue;
    if(Math.hypot(x-7000,z-5000)<68)continue;
    const tag=hash(j,l,112),kind=cluster>.67&&tag>.865?(tag>.956?'teaStall':'shop'):'house';
    const scale=.79+.46*hash(j,l,113),rot=Math.atan2(-sign*p.uz,sign*p.ux)+.16*(hash(j,l,114)-.5);
    const f=feature(kind,line.id+'-'+i+'-'+side,x,z,rot,scale,{variant:Math.floor(hash(j,l,115)*8),priority:hash(j,l,116),roadId:line.id});
    if(clearFootprint(f))raw.push(f);
   }
  }
 }
 const fixed=HERO_HOUSES.filter(f=>Math.abs(f.x-(tx+.5)*TILE)<TILE/2+28&&Math.abs(f.z-(tz+.5)*TILE)<TILE/2+28);
 return raw.filter(f=>!fixed.some(g=>footprintOverlap(f,g))&&!raw.some(g=>g!==f&&(g.priority>f.priority||g.priority===f.priority&&g.id<f.id)&&footprintOverlap(f,g))).concat(fixed);
}
function grow(tx,tz,houses){
 const out=[],pitch=24;
 const loX=Math.floor(tx*TILE/pitch)-1,loZ=Math.floor(tz*TILE/pitch)-1,hiX=Math.ceil((tx+1)*TILE/pitch),hiZ=Math.ceil((tz+1)*TILE/pitch);
 for(let j=loZ;j<hiZ;j++)for(let i=loX;i<hiX;i++){
  const x=(i+.1+.8*hash(i,j,126))*pitch,z=(j+.1+.8*hash(i,j,127))*pitch;
  if(!owns(tx,tz,x,z)||!area(x,z))continue;
  const w=wetAt(x,z),r=nearestRoad(x,z);
  if(w.d<3||r.d<3.6||bridgeAt(x,z))continue;
  const p=sampleAt(x,z);
  const village=1-smooth(9,48,r.d),riparian=1-smooth(4,42,w.d),grove=smooth(.53,.8,noise(x/180,z/180,117));
  const likelihood=(p.kind==='field'?.027:.115)+.49*village+.3*riparian+.65*grove;
  if(hash(i,j,128)>likelihood)continue;
  const kind=hash(i,j,129)<.21+.28*village?'palm':'tree',sc=.82+.53*hash(i,j,130);
  const f=feature(kind,'canopy-'+i+'-'+j,x,z,hash(i,j,131)*TAU,sc,{variant:Math.floor(hash(i,j,132)*6)});
  if(!houses.some(g=>footprintOverlap(f,g,.5))&&!HERO.some(g=>g.kind==='ghat'&&footprintOverlap(f,g)))out.push(f);
 }
 return out;
}
const cache=new Map(),cacheMax=80;
export function tileAt(tx,tz){
 if(!Number.isInteger(tx)||!Number.isInteger(tz)||tx<0||tz<0||tx>=N||tz>=M)throw new RangeError('tile outside the 56 × 40 world');
 const k=tileKey(tx,tz);if(cache.has(k))return cache.get(k);
 const houses=roadHouses(tx,tz),out=houses.filter(f=>owns(tx,tz,f.x,f.z));
 out.push(...grow(tx,tz,houses));
 for(const f of HERO)if(!HERO_HOUSES.includes(f)&&owns(tx,tz,f.x,f.z))out.push(f);
 for(const b of BRIDGES)if(owns(tx,tz,b.x,b.z))out.push(b);
 // A small set of working boats follows authentic continuous channels, not arbitrary blue pixels.
 for(let i=0;i<RIVERS.length;i++){
  const line=RIVERS[i],interval=line.id==='bazaar-khal'?630:1150;
  for(let j=0;j*interval<line.length;j++){
   const d=(j+.3+.38*hash(i,j,147))*interval;if(d>=line.length||hash(i,j,148)<.32)continue;
   const p=atDistance(line,d);
   if(!owns(tx,tz,p.x,p.z)||!area(p.x,p.z)||Math.hypot(p.x-7000,p.z-5000)<120||bridgeAt(p.x,p.z))continue;
   out.push(feature('boat','boat-'+i+'-'+j,p.x,p.z,Math.atan2(p.ux,p.uz),.85+.42*hash(i,j,149),{y:WATER_Y,variant:j%5}));
  }
 }
 out.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const value=Object.freeze({tx,tz,origin:Object.freeze({x:tx*TILE,z:tz*TILE}),size:TILE,features:Object.freeze(out)});
 if(cache.size>=cacheMax)cache.delete(cache.keys().next().value);cache.set(k,value);return value;
}
