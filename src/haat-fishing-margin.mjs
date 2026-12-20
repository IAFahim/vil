import {DISTRICTS,districtToLocal,districtToWorld} from './districts.mjs';
import {contextPathDef} from './district-context.mjs';

// A fictional working margin above the canal. Bamboo split traps stay dry
// beside a compacted staging apron; high sedge and low leaves frame clear gaps.
export const HAAT_FISHING_TILE='27,7';
export const FISHING_MARGIN_NAME='Canal Haat fishing work margin';
const hall=DISTRICTS[1], ox=6750,oz=1750,TAU=2*Math.PI;
const arms=contextPathDef(hall).paths;
const sat=x=>Math.min(1,Math.max(0,x));
function distance(x,z,p,q){
 const u=q[0]-p[0],v=q[1]-p[1],a=x-p[0],b=z-p[1],t=sat((a*u+b*v)/(u*u+v*v));
 return Math.hypot(a-t*u,b-t*v);
}
export function fishingRouteClearance(u,v){
 let nearest=Infinity;
 for(const p of arms)for(let i=1;i<p.points.length;i++){
  nearest=Math.min(nearest,distance(u,v,p.points[i-1],p.points[i])-.5*p.width);
 }
 // Unchanged outer stairs/deck: their collision is owned by district context.
 return Math.min(nearest,distance(u,v,[-22.25,2.24],[-29.1,2.24])-.86);
}
const linear=x=>(x/=255)<.04045?x/12.92:((x+.055)/1.055)**2.4;
const colors={
 silt:[109,90,58],damp:[96,81,52],dust:[135,111,70],litter:[139,139,72],
 reed:[103,119,61],reedSun:[139,151,76],seed:[148,120,65],stalk:[102,112,63],
 leaf:[54,95,53],leafSun:[83,122,63],leafUnder:[84,117,73],rib:[143,155,86],
 oldBamboo:[117,104,65],splitBamboo:[150,130,82],darkBamboo:[88,77,47],binding:[81,67,45]
};
for(const k in colors)colors[k]=colors[k].map(linear);
export function haatFishingMargin(ground,sample,features,water=.6,selectionGround=ground){
 const positions=[],rgba=[],indices=[],roots=[],contacts=[],solids=[],groups={};
 let seed=0xe5ab01;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const pt=(u,y,v)=>{const [x,z]=districtToWorld(hall,u,v);return [x-ox,y,z-oz];};
 function vertex(P,c,k=1,opacity=1){
  const i=positions.length/3;positions.push(...pt(...P));rgba.push(...colors[c].map(x=>Math.min(1,x*k)),opacity);return i;
 }
 const tri=(a,b,c)=>indices.push(a,b,c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 const stage=(name,fn)=>{
  const i=indices.length/3;fn();groups[name]={start:i,count:indices.length/3-i};
 };
 // Export detail may move the bank. Choose the same authored layout first,
 // then fit it to the actual output terrain without reseeding safe plants.
 const refit=selectionGround!==ground;
 const dry=(y,pad)=>Number.isFinite(y)&&y>=water+pad;
 const checkpoint=()=>[positions.length,rgba.length,indices.length];
 const discard=keep=>{[positions.length,rgba.length,indices.length]=keep;};
 const blocks=features.filter(f=>['district','dressing','bridge','house','shop','palm','tree'].includes(f.kind)).map(f=>{
  const [u,v]=districtToLocal(hall,f.x,f.z);
  return {u,v,r:f.kind==='district'?0:f.kind==='tree'||f.kind==='palm'?.52:Math.max(f.width??1,f.depth??1)/2,
   hall:f.id===hall.id,deck:f.id===hall.id+'-loading-deck'};
 });
 function allowed(u,v,pad,yPad){
  const [x,z]=districtToWorld(hall,u,v),chosen=selectionGround(x,z),s=sample(x,z);
  if(!dry(chosen,yPad)||s.waterDistance<.41+pad||s.roadDistance<1.85+pad||s.bridge||fishingRouteClearance(u,v)<.99+pad)return null;
  if(blocks.some(f=>f.hall?(u>-13.58-pad&&Math.abs(v)<5.85+pad):!f.deck&&Math.hypot(f.u-u,f.v-v)<pad+f.r+.17))return null;
  return {u,v,x,z,y:refit?ground(x,z):chosen};
 }
 function ribbon(P,Q,width,depth,c,k=1){
  const [ax,ay,az]=P,[bx,by,bz]=Q,dx=bx-ax,dy=by-ay,dz=bz-az,m=Math.hypot(dx,dz);
  const hx=(m>1e-6?-dz/m:1)*width*.5,hz=(m>1e-6?dx/m:0)*width*.5,v=([x,y,z],s,j)=>vertex([x+s*hx,y+j*depth,z+s*hz],c,k);
  quad(v(P,-1,0),v(P,1,0),v(Q,1,0),v(Q,-1,0));
  if(depth){quad(v(P,-1,-.5),v(P,-1,.5),v(Q,-1,.5),v(Q,-1,-.5));quad(v(P,1,.5),v(P,1,-.5),v(Q,1,-.5),v(Q,1,.5));}
 }
 stage('worked apron',()=>{
  const apron=[];
  // Asymmetric, roughly triangular shape instead of a rectangular texture card.
  for(let i=0;i<=18;i++){
   const t=i/18,u=-16.15-5.23*t,centre=4.57+2.49*t+.23*Math.sin(t*4.7),
    half=.17+1.27*Math.sin(Math.PI*t)**.71+.10*Math.cos(t*14.4),ring=[];
   for(let j=0;j<=10;j++){
    const a=(j-5)/5,v=centre+a*(half+(.04*r()-.02)),b=allowed(u,v,.08,.40);
    const fade=sat((1-Math.abs(a))/.41)*sat(t/.16)*sat((1-t)/.20);
    const p=b&&{u,v,y:b.y+.014,x:b.x,z:b.z,k:.84+.29*r(),fade,c:Math.abs(a)<.51?'dust':r()<.44?'damp':'silt'};
    ring.push(p&&(!refit||dry(b.y,.40))?p:null);
   }
   apron.push(ring);
  }
  const midpoint=(A,B)=>{
   const u=(A.u+B.u)/2,v=(A.v+B.v)/2,x=(A.x+B.x)/2,z=(A.z+B.z)/2;
   return {u,v,x,z,y:ground(x,z)+.014,c:A.c,k:(A.k+B.k)/2,fade:(A.fade+B.fade)/2};
  };
  const gt=(A,B,C,depth=0)=>{
   if(!A||!B||!C)return;
   // A candidate face can straddle two real terrain triangles. Split only that
   // face if the drape would intersect or lift over the grade break.
   for(let j=0;j<=4;j++)for(let k=0;k<=4-j;k++){
    const x=A.x+(B.x-A.x)*j/4+(C.x-A.x)*k/4,z=A.z+(B.z-A.z)*j/4+(C.z-A.z)*k/4,
     y=A.y+(B.y-A.y)*j/4+(C.y-A.y)*k/4,grade=ground(x,z),dy=y-grade;
    if(dy<.008||dy>.020||(refit&&!dry(grade,.4))){
     if(depth<2){const a=midpoint(A,B),b=midpoint(B,C),c=midpoint(C,A);
      gt(A,a,c,depth+1);gt(a,B,b,depth+1);gt(c,b,C,depth+1);gt(a,b,c,depth+1);
     }
     return;
    }
   }
   const x=(A.x+B.x+C.x)/3,z=(A.z+B.z+C.z)/3;
   contacts.push({type:'apron',x,z,gap:(A.y+B.y+C.y)/3-ground(x,z)});
   tri(...[A,B,C].map(P=>vertex([P.u,P.y,P.v],P.c,P.k,P.fade)));
  };
  for(let i=1;i<apron.length;i++)for(let j=1;j<apron[i].length;j++){
   const [a,b,c,d]=[apron[i-1][j-1],apron[i-1][j],apron[i][j-1],apron[i][j]];
   gt(a,b,c);gt(b,d,c);
  }
 });
 stage('wet leaves',()=>{
  // Irregular stands separated by the dry work space, not a ribbon monoculture.
  const pockets=[
   [-17.8,8.7,1.23,1.32,29,.66],[-19.55,9.9,1.55,1.22,30,1.32],
   [-21.4,8.9,1.23,.88,29,1.16],[-22.7,10.5,.93,1.15,23,1.15],
   [-23.3,7.24,1.12,1.36,29,1.39],[-24.82,5.6,1.03,.51,22,1.12],
   [-19.5,4.27,.66,.43,12,.52],[-21.6,5.20,1.01,.51,20,.81]
  ];
  for(const [gx,gz,rx,rz,n,height] of pockets)for(let i=0;i<n;i++){
   const a=TAU*r(),rad=Math.sqrt(r()),u=gx+Math.cos(a)*rad*rx,v=gz+Math.sin(a)*rad*rz;
   if(Math.abs(v-(4.57+(16.15+u)*-.48))<.85&&u>-21.4&&u<-16.3)continue;
   const leaf=height<.8||i%7===0,root=allowed(u,v,leaf?.25:.16,.08);if(!root)continue;
   const y=root.y-.045,stature=height*(.58+.92*r()),keep=refit&&!dry(root.y,.08)?checkpoint():null;
   if(!keep)roots.push({...root,base:y,species:leaf?'heartleaf':'hogla'});
   for(let j=0;j<(leaf?4:5+i%2);j++){
    const a=TAU*r(),cx=Math.cos(a),cz=Math.sin(a),len=stature*(.47+.48*r()),spread=(leaf?.24:.30)*stature*(.42+r()),
     hw=(leaf?.085:.021)+(leaf?.10:.022)*r(),curve=leaf?.94:.71,c=leaf?'leaf':'reed',warm=leaf?'leafSun':'reedSun';
    function blade(t,w,h,shade,k){
     const drift=spread*(t*t+.15*t),s=w*hw;
     return vertex([u+cx*drift-cz*s,y+len*h,v+cz*drift+cx*s],shade,k);
    }
    if(leaf){
     // Broad at the shoulder with rounded lobes, tapering away from the petiole.
     const stem=blade(0,0,0,'stalk',.76),neck=blade(.23,0,.43,'rib',.92);
     const center=blade(.53,0,.73,'leafSun',.93),rim=[
      neck,blade(.30,-.77,.51,c,.83),blade(.46,-1.14,.62,c,.91),blade(.69,-.92,.72,'leafUnder',.89),
      blade(1,0,.83+r()*.10,warm,.93),blade(.69,.92,.71,warm,.91),blade(.46,1.11,.59,c,1.02),blade(.30,.76,.5,c,.83)
     ];
     tri(stem,rim[1],neck);tri(stem,neck,rim[7]);
     for(let k=0;k<8;k++)tri(rim[k],rim[(k+1)%8],center);
     continue;
    }
    const base=blade(0,0,0,'stalk',.76),
      a0=blade(.34,-.71,.49,c,.95),b0=blade(.34,.77,.48,c,.92),
      ridge=blade(.38,0,.56,warm,1.03),
      a1=blade(.66,-1,.79,c,.90),b1=blade(.67,1,.76,warm,.96),
      top=blade(1,0,curve+r()*.14,warm,.88+(.2*r()));
    tri(base,a0,ridge);tri(base,ridge,b0);quad(a0,a1,top,ridge);quad(ridge,top,b1,b0);
   }
   if(!leaf&&i%3===0){
    const h=stature*1.23,k=(r()-.5)*.27,p=[u,y,v],b=[u+k,y+h,v+.066];
    ribbon(p,b,.017,.009,'stalk');ribbon(b,[u+k+.019,y+h+.125,v+.085],.042,.012,'seed',.96);
   }
   if(keep)discard(keep);
  }
 });
 stage('split bamboo cages',()=>{
  const designs=[
   [-18.93,6.40,-.11,1.25,.265,'splitBamboo'],
   [-19.80,6.47,.41,1.05,.221,'oldBamboo']
  ];
  for(const [u,v,a,L,R,col] of designs){
   const dx=Math.cos(a),dz=Math.sin(a),rx=-dz,rz=dx,b=allowed(u,v,L*.65,.48);if(!b)continue;
   const at=(s,surface)=>{const [x,z]=districtToWorld(hall,u+dx*s,v+dz*s);return surface(x,z);};
   const foot=[-.5,-.25,0,.25,.5];
   const samples=surface=>foot.map(t=>at(t*L,surface));
   const chosen=samples(selectionGround),spread=v=>Math.max(...v)-Math.min(...v);
   if(spread(chosen)>.34)continue;
   const heights=refit?samples(ground):chosen,keep=refit?checkpoint():null,feet=[];
   function mid(t){return heights[0]+(heights.at(-1)-heights[0])*(t+.5);}
   function point(t,f,pad=0){
    const theta=f*TAU,radius=R*(.85+.15*Math.cos(Math.PI*t)) + pad,d=Math.cos(theta)*radius;
    // The first ring contact follows the supporting bank; bottom-most staves
    // can nest up to a few centimetres into the uneven packed earth.
    const y=mid(t)-.006+radius+Math.sin(theta)*radius;
    return [u+L*t*dx+d*rx,y,v+L*t*dz+d*rz];
   }
   const N=24,levels=[-.5,-.31,-.12,.08,.27,.5];
   for(let j=0;j<N;j++){
    for(let t=1;t<levels.length;t++){
     const a0=levels[t-1],a1=levels[t],f=j/N,shade=.73+.50*r();
     const P=point(a0,f),Q=point(a1,f);
     // Ribbon side is made around the cylinder, not edge-on to the canal.
     quad(vertex(point(a0,f-.004),col,shade),vertex(point(a0,f+.004),col,shade+.07),
      vertex(point(a1,f+.004),col,shade+.04),vertex(point(a1,f-.004),col,shade-.02));
     if(t===1&&j%8===0) ribbon(P,Q,.006,.008,'darkBamboo');
    }
   }
   for(const t of levels){
    const w=Math.abs(t)>.4?.016:.005;
    for(let j=0;j<N;j++){
     const f=j/N,k=(j+1)/N,P=point(t-w,f,.009),Q=point(t+w,f,.009),C=point(t+w,k,.009),D=point(t-w,k,.009);
     const c=Math.abs(t)>.4&&j%4===0?'binding':col,shade=.78+.33*r();
     quad(vertex(P,c,shade),vertex(Q,c,shade),vertex(C,c,shade),vertex(D,c,shade));
    }
   }
   // A tapered open entrance recessed into the outer rim, mostly in shadow.
   for(let i=0;i<8;i++){
    const f=i/8,c0=point(-.489,f,.002),c1=point(-.289,f,-R*.54);
    ribbon(c0,c1,.011,.008,'oldBamboo',.90);
   }
   for(const t of [-.46,-.16,.17,.46]){
    const p=point(t,.75),h=at(t*L,ground),[x,z]=districtToWorld(hall,p[0],p[2]);
    feet.push({type:'trap',x,z,gap:p[1]-h});
   }
   // A cage is rigid. Do not stretch it to disguise a changed bank grade.
   if(keep&&(!dry(b.y,.48)||heights.some(y=>!dry(y,.40))||spread(heights)>.34||
    feet.some(p=>p.gap<-.013||p.gap>.003))){discard(keep);continue;}
   contacts.push(...feet);
   solids.push({x:b.x,z:b.z,w:L+.028,d:2*R+.04,yaw:hall.rotation-a});
  }
 });
 return {positions,rgba,indices,roots,contacts,solids,groups};
}
export function haatFishingMarginMesh(T,art){
 if(!art.indices.length)return null;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(art.positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(art.rgba,4));
 g.setIndex(art.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const material=new T.MeshStandardMaterial({vertexColors:true,alphaHash:true,roughness:.9,side:T.DoubleSide});
 const mesh=new T.Mesh(g,material);mesh.name=FISHING_MARGIN_NAME;mesh.receiveShadow=true;
 // This in-use margin is part of a single tile and one batch, near the existing dock.
 return {mesh,solids:art.solids,refresh(){},dispose(){g.dispose();material.dispose();}};
}
