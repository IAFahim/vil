import {seatMarketLoading} from './market-loading-ground.mjs';
import {WEAVER,weaverRecipe} from './union-weaver.mjs';
import {gardenPathDef} from './riverside-learning-garden.mjs';
import {DISTRICTS,districtToLocal,districtToWorld,districtTerrainHeightAt} from './districts.mjs';

const [school,haat]=DISTRICTS;
const shade=[
 [school,[1,-16.5,8,3.2,8.1],[2,-18,14,1.7,10.6],[5,-14.5,-11,3,7.5],[7,12,-12,3.2,8.6],[9,20,1,3,7.8],[10,19,7,1.6,9.7]],
 [haat,[1,-17.5,-7.5,1.8,10.3],[4,-8,9,1.65,9.6],[5,1,10,1.65,10.7],[6,11,10,2.6,7.9],[7,18,5,1.9,10.1],[9,5,-12,1.8,10.0]]
];
const shore={inlet:-22.25,outer:-29.10,centre:2.24,half:.86,run:.47,
 levels:[1.95,1.80,1.68,1.56,1.44,1.33,1.22,1.11,1.00],deck:.96};
const wraps=[
 {width:1.20,points:[[-13.40,0],[-16.60,.17],[-19.4,.85],[-21.28,1.75],[-22.32,2.24]]},
 {width:1.18,points:[[9.75,-7.32],[14.04,-7.45],[16.6,-6.89],[17.36,-5.18],[17.82,-2.95],[20.89,-3.22]]}
];
export const contextPathDef=d=>d===haat?{...d,paths:[...d.paths,...wraps]}:gardenPathDef(d);
export const contextSpot={x:-28.58,z:2.24};
function feature(d,label,u,v,yaw,w,dep,h,art,grade){
 const [x,z]=districtToWorld(d,u,v);
 return {kind:'dressing',id:d.id+'-'+art,style:label,district:d.id,x,z,rotation:d.rotation+yaw,width:w,depth:dep,height:h,scale:1,art,grade};
}
const spec=[
 feature(school,'School waiting bench and bicycle rack',-14.95,10.85,.22,4.5,2.15,1.24,'school-perch','grade'),
 feature(haat,'Handcart and jute loading stack',-19.35,-1.75,.15,3.0,2.0,1.15,'loading-goods','grade'),
 feature(haat,'Independent tea and weighing shelter',22.25,-2.9,-Math.PI/2,4.68,3.9,2.83,'weigh-stall','grade'),
 feature(haat,'Timber bank steps and loading deck',-25.675,shore.centre,0,6.85,1.72,2.82,'loading-deck','zero'),
 feature(haat,'Moored plank dingi with sacks',-30.63,4.48,.32,1.50,4.54,1.16,'cargo-dingi','water')
];
const definitionTiles=new Map();
function put(f){
 const key=Math.floor(f.x/250)+','+Math.floor(f.z/250);
 if(!definitionTiles.has(key))definitionTiles.set(key,[]);
 definitionTiles.get(key).push(Object.freeze(f));
}
for(const [d,...rows] of shade)for(const [i,u,v,R,h] of rows){
 const [x,z]=districtToWorld(d,u,v),palm=R<2;
 put({id:d.id+'-grove-'+i,kind:palm?'palm':'tree',district:d.id,contextShade:true,x,z,
  height:h,width:R*2,depth:R*2,radius:palm?R*.66:R/1.39,canopyLimit:R,
  rotation:d.rotation+.45*i,scale:1});
}
for(const f of spec)put(f);
put(WEAVER);
export function contextInTile(tx,tz,heightAt,waterLevel=.6){
 return (definitionTiles.get(tx+','+tz)??[]).map(f=>{
  const y=f===WEAVER?heightAt(f.x,f.z):f.grade==='zero'?0:f.grade==='water'?waterLevel:(f.kind==='dressing'?
   Math.max(heightAt(f.x,f.z),districtTerrainHeightAt(f.x,f.z,heightAt))-.02:
   Math.min(heightAt(f.x,f.z),districtTerrainHeightAt(f.x,f.z,heightAt))-.025);
  return Object.freeze({...f,y});
 });
}
export function contextDeckAt(x,z){
 if(Math.hypot(x-haat.x,z-haat.z)>36)return null;
 const [u,v]=districtToLocal(haat,x,z);
 if(u>shore.inlet+.0000001||u<shore.outer-.0000001||Math.abs(v-shore.centre)>shore.half)return null;
 const n=Math.max(0,Math.ceil((shore.inlet-u)/shore.run-1e-8)-1);
 return shore.levels[n]??shore.deck;
}
export function contextGroundAt(x,z,heightAt,current){
 if(Math.hypot(x-haat.x,z-haat.z)>31)return null;
 const [u,v]=districtToLocal(haat,x,z);
 if(u>-14.02||u<shore.inlet-.0001)return null;
 let nearest=Infinity;
 const a=wraps[0].points;
 for(let i=1;i<a.length;i++){
  const [p,q]=a[i-1],[r,s]=a[i],m=r-p,n=s-q;
  const t=Math.max(0,Math.min(1,((u-p)*m+(v-q)*n)/(m*m+n*n)));
  nearest=Math.min(nearest,Math.hypot(u-p-m*t,v-q-n*t));
 }
 if(nearest>2.2)return null;
 const strength=Math.min(1,(2.2-nearest)/1.45,(-u-14.02)/1.4);
 return current+(districtTerrainHeightAt(x,z,heightAt)-current)*strength;
}
const palette={brown:0x6b5139,edge:0x8f7351,dark:0x4b4232,teal:0x50796e,jade:0x74917a,
 jute:0xb69761,tin:0x92988e,rust:0xa57555,brick:0x946c53,foot:0x72634e,handle:0x393d32,clay:0xb16f52};
const A=(x=0,y=0,z=0)=>[x,y,z];
const box=(x,y,z,w,h,d,color,roll=0,pitch=0,yaw=0)=>({shape:'box',point:[x,y,z],scale:[w,h,d],color,roll,pitch,yaw});
const beam=(a,b,w,color)=>({shape:'beam',a,b,w,color});
const tuft=(x,y,z,w,h,d,color)=>({shape:'tuft',point:[x,y,z],scale:[w,h,d],color});
const hit=(x,z,w,d,yaw=0)=>({x,z,w,d,yaw});
const recipes={};
const recipe=(id,fn)=>{
 const parts=[],solids=[],sections={},q={section:k=>{sections[k]=parts.length;},box:(...a)=>parts.push(box(...a)),beam:(...a)=>parts.push(beam(...a)),
  sack:(x,y,z,s,c=i=>i?palette.dark:palette.jute)=>{
   parts.push(tuft(x,y+.22*s,z,.24*s,.25*s,.21*s,c(0)));
   parts.push(box(x,y+.421*s,z,.082*s,.065*s,.077*s,c(1)));
  },
  hit:(...a)=>solids.push(hit(...a))};
 fn(q);recipes[id]=Object.freeze({parts:Object.freeze(parts),solids:Object.freeze(solids),...(Object.keys(sections).length?{sections:Object.freeze(sections)}:{})});
};
recipe('school-perch',({box,beam,hit})=>{
 for(const x of [-1.68,-.55]){
  box(x,.19,-.36,.23,.48,.26,palette.brick);
 }
 for(const z of [-.55,-.38,-.21])box(-1.115,.45,z,1.75,.08,.145,palette.edge);
 box(-1.115,.77,-.64,1.75,.18,.072,palette.teal);
 for(const x of [-1.75,-.4])beam(A(x,.33,-.47),A(x,.86,-.64),.067,palette.dark);
 hit(-1.11,-.42,1.8,.52);
 for(const x of [.05,.67,1.29,1.91]){
  beam(A(x,-.07,-.57),A(x,.68,-.57),.058,palette.handle);
  beam(A(x,.68,-.57),A(x,.68,-.04),.058,palette.handle);
  beam(A(x,.68,-.04),A(x,-.07,-.04),.058,palette.handle);
 }
 hit(.98,-.305,1.97,.57);
 for(const [cx,cz] of [[.48,.41],[1.24,.32]]){
  const wheel=(x,z)=>{
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
    beam(A(x,.36+.31*Math.sin(a),z+.31*Math.cos(a)),A(x,.36+.31*Math.sin(b),z+.31*Math.cos(b)),.038,palette.dark);
   }
  };
  wheel(cx,cz-.55);wheel(cx,cz+.55);
  const B=A(cx,.36,cz-.55),F=A(cx,.36,cz+.55),M=A(cx,.40,cz),S=A(cx,.87,cz-.14),H=A(cx,.92,cz+.36);
  for(const [a,b] of [[B,S],[B,M],[S,M],[M,H],[S,H],[H,F]])beam(a,b,.038,palette.teal);
  beam(H,A(cx,1.04,cz+.47),.038,palette.dark);box(cx,1.052,cz+.48,.44,.035,.055,palette.dark);box(cx,.901,cz-.16,.145,.052,.248,palette.dark);
  hit(cx,cz,.18,1.66);
 }
});
recipe('loading-goods',({box,beam,sack,hit,section})=>{
 section('cart');
 const w=palette.edge,k=palette.dark;
 box(-.48,.40,.18,1.41,.13,1.25,w);
 for(const x of [-1.07,.11])box(x,.52,.18,.10,.24,1.25,palette.brown);
 for(const x of [-.88,-.06])beam(A(x,.39,.62),A(x,.75,1.11),.058,k);
 for(const s of [-1,1]){
  const x=-.48+s*.68,z=.28,h=.32,r=.26;
  for(let i=0;i<16;i++){const a=i*Math.PI/8,b=(i+1)*Math.PI/8;beam(A(x,h+r*Math.sin(a),z+r*Math.cos(a)),A(x,h+r*Math.sin(b),z+r*Math.cos(b)),.053,k);}
  for(const t of [0,1,2,3])beam(A(x,h,z),A(x,h+r*Math.cos(t*1.57),z+r*Math.sin(t*1.57)),.021,w);
 }
 sack(-.76,.48,-.05,1.05);sack(-.25,.48,.13,1.1);sack(-.66,.48,.49,.91);
 for(const z of [-.53,.26]){
  section(z<0?'first':'second');
  box(.81,.21,z,.62,.44,.61,w);
  for(const v of [-.24,0,.24])box(.81+v,.224,z-.314,.044,.43,.036,k);
  for(const x of [.62,.99])box(x,.447,z,.09,.022,.62,k);
 }
 sack(.87,.452,.26,1.12);hit(-.47,.23,1.56,1.69);hit(.81,-.08,.68,1.44);
});
recipe('weigh-stall',({box,beam,sack,hit})=>{
 const timber=palette.brown;
 for(const x of [-1.87,1.87])for(const z of [-1.22,1.28]){
  box(x,-.09,z,.31,.42,.31,palette.brick);
  const top=z>0?2.52:2.78;beam(A(x,.1,z),A(x,top,z),.15,timber);
  beam(A(x,top-.78,z),A(x+(x<0?.58:-.58),top-.12,z),.095,timber);hit(x,z,.31,.31);
 }
 box(0,.029,0,4.25,.158,2.91,palette.foot);
 for(let i=0;i<14;i++){
  const x=-2.16+.333*i;
  box(x,2.676+.015*(i%3),.016,.334,.079,3.36,[palette.tin,palette.tin,palette.rust,palette.tin,palette.jade][i%5],0,.104);
 }
 beam(A(-2.19,2.52,1.61),A(2.19,2.52,1.61),.091,timber);
 beam(A(-2.13,2.72,-1.43),A(2.13,2.72,-1.43),.088,timber);
 for(let i=0;i<8;i++)box(-1.81+i*.518,2.345,1.62,.51,.39,.18,i%3?palette.teal:palette.jade,0,-.17);
 for(let i=0;i<15;i++)box(-1.80+i*.255,.86,-1.22,.199,1.50,.057,i%3?palette.edge:palette.brown);
 hit(0,-1.22,3.82,.16);
 box(-.71,.81,-.69,2.37,.14,1.06,palette.brown);
 for(const x of [-1.65,.29])for(const z of [-1.09,-.34])beam(A(x,.07,z),A(x,.82,z),.087,timber);
 hit(-.71,-.69,2.37,1.06);
 sack(-.45,.895,-.69,1.04);sack(-1.37,.895,-.80,1.05);
 beam(A(.02,2.68,-.45),A(.02,1.57,-.45),.043,palette.handle);
 beam(A(-.39,1.56,-.45),A(.45,1.56,-.45),.038,palette.handle);
 for(const x of [-.33,.37]){
  beam(A(x,1.56,-.45),A(x,1.195,-.45),.021,palette.dark);
  box(x,1.189,-.45,.254,.037,.254,palette.jute);
 }
 box(1.04,.43,1.10,1.24,.078,.36,palette.edge);
 for(const x of [.59,1.49])box(x,.215,1.10,.151,.43,.33,timber);
 hit(1.04,1.10,1.24,.36);
});
recipe('loading-deck',({box,beam,hit})=>{
 const mid=-25.675, h=shore.half, x=q=>q-mid, len=shore.run;
 for(let i=0;i<shore.levels.length;i++){
  const a=shore.inlet-len*i,b=a-len,y=shore.levels[i],c=(a+b)/2;
  const plank=[palette.edge,palette.brown,palette.edge];
  for(let j=0;j<3;j++)box(x(c),y-.048,.0+(j-1)*.565,len,.096,.567,plank[(i+j)%3]);
  box(x(b+.024),y-.04,0,.048,.08,1.74,palette.edge);
 }
 const deckStart=shore.inlet-len*shore.levels.length,span=deckStart-shore.outer,N=Math.ceil(span/.202);
 for(let i=0;i<N;i++){
  const a=deckStart-(i+.5)*span/N;
  box(x(a),shore.deck-.059,0,span/N,.118,1.72,i%4?palette.edge:palette.brown);
 }
 for(const [u,y] of [[-22.35,1.95],[-24.08,1.44],[-25.97,1.11],[-27.5,.96],[-29.05,.96]])for(const z of [-.79,.79]){
  beam(A(x(u),-.50,z),A(x(u),y+.77,z),.139,palette.brown);
 }
 for(const z of [-.785,.785]){
  for(const h of [.42,.75]){
   beam(A(x(-22.35),1.95+h,z),A(x(-26.48),.96+h,z),.067,palette.edge);
   if(z<0)beam(A(x(-26.48),.96+h,z),A(x(-29.05),.96+h,z),.067,palette.edge);
  }
  hit(x(-24.415),z,4.16,.14);
  if(z<0)hit(x(-27.765),z,2.59,.14);
 }
 for(const z of [-.68,.68])beam(A(x(-22.3),1.81,z),A(x(-26.59),.83,z),.13,palette.dark);
 beam(A(x(-29.045),1.65,-.77),A(x(-29.045),1.65,.77),.073,palette.edge);
 beam(A(x(-29.045),1.37,-.77),A(x(-29.045),1.37,.77),.064,palette.edge);
 hit(x(-29.05),0,.15,1.55);
 beam(A(x(-28.03),.45,.75),A(x(-28.03),1.50,.75),.112,palette.brown);hit(x(-28.03),.75,.13,.13);
 beam(A(x(-28.03),1.31,.75),A(x(-29.05),1.08,1.12),.029,palette.dark);
 beam(A(x(-29.05),1.08,1.12),A(x(-29.95),.889,2.018),.029,palette.dark);
});
recipe('cargo-dingi',({box,beam,sack})=>{
 const stations=[[-2.22,.005],[-1.90,.31],[-1.48,.52],[-.90,.65],[0,.71],[.94,.64],[1.55,.50],[1.99,.24],[2.25,.005]];
 for(let i=1;i<stations.length;i++){
  const [z,w]=stations[i-1],[b,k]=stations[i],m=(z+b)/2,r=(w+k)/2;
  box(0,-.071,m,Math.max(.08,r*1.84),.135,b-z+.028,palette.dark);
  for(const s of [-1,1])for(const [level,radius,size,c] of [[0,.63,.122,palette.brown],[.092,.79,.122,palette.brown],[.178,.94,.113,palette.edge],[.271,1,.101,palette.brown]]){
   const a=A(s*w*radius,level+.167*Math.abs(z/2.25)**3,z),end=A(s*k*radius,level+.167*Math.abs(b/2.25)**3,b);
   beam(a,end,size,c);
  }
  if(i>1&&i<stations.length-1)box(0,.044,m,Math.max(.10,r*1.57),.069,b-z+.024,i%3?palette.brown:palette.edge);
 }
 for(const [z,w] of [[-1.42,.88],[-.48,1.26],[.47,1.25],[1.47,.88]])box(0,.195,z,w,.080,.213,palette.edge);
 for(const z of [-2.21,2.22])beam(A(0,-.05,z),A(0,.48,z),.108,palette.dark);
 sack(-.24,.096,.83,.88);sack(.26,.095,.94,.82);
 box(.14,.232,-1.23,.43,.29,.40,palette.edge);box(.14,.383,-1.23,.48,.052,.46,palette.jute);
 beam(A(-.39,.24,-1.57),A(-.42,.39,1.50),.059,palette.edge);box(-.42,.386,1.40,.19,.045,.47,palette.brown,0,0,.05);
});
const goods=spec.find(f=>f.art==='loading-goods');
export function contextRecipe(art,{feature,bedRange,sampleAt}={}){
 if(art===WEAVER.art)return weaverRecipe;
 const recipe=recipes[art];
 if(art!==goods.art||feature?.id!==goods.id||feature.grade!==goods.grade||!sampleAt||
    ![feature.x,feature.y,feature.z,feature.rotation].every(Number.isFinite)||
    Math.hypot(feature.x-goods.x,feature.z-goods.z)>.001||Math.abs(feature.rotation-goods.rotation)>1e-8)return recipe;
 const protectsPath=(x,z)=>{
  if(contextDeckAt(x,z)!==null)return false;
  const q=sampleAt(x,z);if(!q||!(q.waterDistance>2&&q.roadDistance>.8))return false;
  const [u,v]=districtToLocal(haat,x,z);
  return contextPathDef(haat).paths.every(p=>p.points.slice(1).every(([a,b],i)=>{
   const [d,e]=p.points[i],dx=a-d,dz=b-e;
   const t=Math.max(0,Math.min(1,((u-d)*dx+(v-e)*dz)/(dx*dx+dz*dz)));
   return Math.hypot(u-d-t*dx,v-e-t*dz)>p.width/2+.30;
  }));
 };
 return seatMarketLoading(recipe,feature,bedRange,protectsPath);
}
