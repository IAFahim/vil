import {DISTRICTS,districtToWorld,districtTerrainHeightAt} from './districts.mjs';

const market=DISTRICTS.find(d=>d.id==='district-canal-haat');
const role=(tx,tz,label)=>Object.freeze({kind:'arrival',id:label,style:label==='haat-silt-bank'?'Haat landing, planted silt bench and erosion toes':'Haat arrival, bamboo edge and cultivated floodplain',
 x:(tx+.5)*250,z:(tz+.5)*250,y:0,rotation:0,scale:1,tx,tz});
const rows=[role(27,7,'haat-silt-bank'),role(27,8,'haat-field-arrival')];
export const haatArrivalInTile=(tx,tz)=>rows.filter(o=>o.tx===tx&&o.tz===tz);
export const haatArrivalOwner=id=>rows.find(o=>o.id===id);
export function haatArrivalDistance(id,x,z){
 const marks=id==='haat-silt-bank'?[[-24,9],[-19,24]]:[[-7,-10],[29,-2]];
 return Math.min(...marks.map(o=>{const [a,b]=districtToWorld(market,...o);return Math.hypot(a-x,b-z);}));
}
const bankSwaths=[[-3.1,-1.1],[4.45,14.5],[15.25,28.50]];
const fenceRuns=[
 [[-11.65,-11.44],[-10.0,-10.65],[-7.4,-10.32],[-4.5,-10.49],[-1.35,-10.89]],
 [[.18,-11.01],[2.0,-11.15],[3.25,-11.18]]
];
const fieldRows=[
 [[25.45,-6.4],[28.4,-5.35],[33.55,-4.35],[36.4,-4.12]],
 [[25.26,-4.75],[28.2,-3.79],[33.44,-2.86],[37.0,-2.8]],
 [[25.05,-3.10],[28.3,-2.16],[33.6,-1.43],[37.70,-1.44]],
 [[25.56,-1.28],[28.5,-.43],[33.75,.14],[38.25,.20]],
 [[26.3,.36],[29.0,1.24],[34.1,1.65],[38.75,1.84]]
];
const cropCrests=[[25.2,-7.8],[28.4,-6.75],[34,-5.70],[37.3,-5.5]];
const palette={
 mud:[89,67,46],silt:[124,101,69],bank:[114,115,65],sod:[121,134,73],edge:[132,148,80],
 soil:[122,88,62],loam:[154,113,80],light:[170,138,92],bark:[116,90,57],
 cane:[149,126,80],bamboo:[171,149,96],pole:[130,106,66],brick:[142,95,68],brickLight:[163,110,75],
 leaf:[72,112,50],fresh:[103,145,57],yellow:[140,164,68],shade:[58,92,47],
 crop:[111,147,74],crop2:[92,134,72],leafBase:[108,128,65]
};
const tau=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),noise=x=>.5+.5*Math.sin(47.57*x+Math.sin(18.25*x));
const tint=(rgb,t)=>rgb.map(v=>clamp(Math.round(v*t),0,255));
const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),plus=(a,b)=>a.map((v,i)=>v+b[i]),times=(a,k)=>a.map(v=>v*k);
const unit=a=>times(a,1/(Math.hypot(...a)||1));
function walkLine(points,gap){
 const out=[];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/gap);
  for(let j=0;j<n;j++)out.push(a.map((v,k)=>v+(b[k]-v)*j/n));
 }
 out.push(points.at(-1));
 return out;
}
function offset(points,i,w){
 const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
 const dx=b[0]-a[0],dz=b[1]-a[1],n=w/(Math.hypot(dx,dz)||1);
 const [x,z]=points[i];
 return [x-dz*n,z+dx*n];
}
export function haatArrivalGeometry(record,heightAt,sampleAt,options={}){
 const layout=haatArrivalOwner(record.id);
 if(!layout||layout.x!==record.x||layout.z!==record.z)throw Error('Arrival mesh has an unknown owner.');
 const pos=[],nor=[],idx=[],col=[],solids=[],witness=[],far=options.detail==='far',vertices=new Map();
 const world=(x,z)=>districtToWorld(market,x,z),grade=(x,z)=>districtTerrainHeightAt(...world(x,z),heightAt,options);
 const foot=(x,z,y=0)=>[x,grade(x,z)+y,z];
 const yaw=(x,z,offset=0)=>{const a=world(x,z);return {x:a[0],z:a[1],yaw:market.rotation+offset};};
 const place=(x,y,z)=>{const [u,v]=world(x,z);return [u-record.x,y,v-record.z];};
 const meta=(part,x,z,footprint)=>witness.push({part,local:[x,z],world:world(x,z),footprint});
 function triangle(a,b,c,colors,flip=false){
  const p=[place(...a),place(...b),place(...c)];
  if(flip){[p[1],p[2]]=[p[2],p[1]];[colors[1],colors[2]]=[colors[2],colors[1]];}
  const n=cross(sub(p[1],p[0]),sub(p[2],p[0])),len=Math.hypot(...n);
  if(len<1e-9)return;
  const k=times(n,1/len),normal=k.map(v=>Math.round(v*1e5)).join(',');
  for(let i=0;i<3;i++){
   const c=colors[i].map(v=>Math.round(linear(v/255)*255)),key=p[i].map(v=>Math.round(v*1e5)).join(',')+'|'+normal+'|'+c.join(',');
   let j=vertices.get(key);
   if(j===undefined){j=pos.length/3;vertices.set(key,j);pos.push(...p[i]);nor.push(...k);col.push(...c,255);}
   idx.push(j);
  }
 }
 function face(a,b,c,d,colors,up=false){
  const cc=Array.isArray(colors[0])?colors:[colors,colors,colors,colors];
  const flip=up&&cross(sub(b,a),sub(c,a))[1]<0;
  triangle(a,b,c,[cc[0],cc[1],cc[2]],flip);triangle(a,c,d,[cc[0],cc[2],cc[3]],flip);
 }
 function cuboid(origin,w,h,d,turn,C){
  const [x,y,z]=origin,co=Math.cos(turn),si=Math.sin(turn),v=[
   [-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]
  ].map(([a,b,c])=>[x+.5*(a*w*co+c*d*si),y+b*h,z+.5*(-a*w*si+c*d*co)]);
  for(const [a,b,c,d,t] of [[0,3,2,1,.73],[4,5,6,7,1.12],[0,1,5,4,.88],[1,2,6,5,.96],[2,3,7,6,.91],[3,0,4,7,.85]])
   face(v[a],v[b],v[c],v[d],tint(C,t));
 }
 function tube(a,b,r0,r1,C,N=5){
  const d=unit(sub(b,a)),side=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),other=cross(d,side);
  const ring=(p,r,i)=>plus(p,plus(times(side,r*Math.cos(tau*i/N)),times(other,r*Math.sin(tau*i/N))));
  for(let i=0;i<N;i++){
   const a0=ring(a,r0,i),a1=ring(a,r0,i+1),b0=ring(b,r1,i),b1=ring(b,r1,i+1);
   face(a0,b0,b1,a1,tint(C,.90+.12*i/N));
  }
  for(let i=1;i<N-1;i++)triangle(ring(b,r1,0),ring(b,r1,i),ring(b,r1,i+1),[C,C,C]);
 }
 function soilRibbon(points,levels,pal,seed=1){
  const arr=points.map((p,i)=>levels.map(([width,dy],j)=>{
   const [x,z]=offset(points,i,width*(1+.09*Math.sin(i*.43+seed)));
   const h=dy>0?dy*(.91+.12*noise(i+j+seed)):dy;
   return {p:foot(x,z,h),c:tint(pal[j],.965+.07*noise(i+j*3+seed))};
  }));
  for(let i=1;i<arr.length;i++){
   const a=arr[i-1],b=arr[i];
   for(let k=1;k<a.length;k++)face(a[k-1].p,b[k-1].p,b[k].p,a[k].p,[a[k-1].c,b[k-1].c,b[k].c,a[k].c],true);
  }
 }
 function blade(x,z,y,dir,length,h,width,C,bend=.13,steps=4){
  const side=[-Math.sin(dir),0,Math.cos(dir)],front=[Math.cos(dir),0,Math.sin(dir)],orig=[x,y,z];
  const arr=[];
  for(let i=0;i<=steps;i++){
   const t=i/steps,u=Math.sin(t*Math.PI),spread=width*(.024+.976*Math.pow(Math.max(0,u),.82));
   const centre=plus(orig,plus(times(front,length*t),[0,h*(2*t-t*t)+bend*u,0]));
   const l=plus(centre,plus(times(side,spread),[0,-width*.22*u,0])),r=plus(centre,plus(times(side,-spread),[0,-width*.24*u,0]));
   arr.push([l,centre,r]);
  }
  for(let i=1;i<arr.length;i++)for(let j=0;j<2;j++){
   const a=arr[i-1],b=arr[i],c=tint(C,(j?.95:1.055)+i/steps*.09),vein=tint(C,1.12);
   face(a[j],b[j],b[j+1],a[j+1],j?[vein,vein,c,c]:[c,c,vein,vein],true);
  }
 }
 function grass(x,z,n,seed,s){
  for(let i=0;i<(far?Math.min(n,2):n);i++){
   const a=i*2.399963+seed,rr=.22*s*noise(i+seed),u=x+rr*Math.cos(a),v=z+rr*Math.sin(a);
   blade(u,v,grade(u,v)+.014,a,.16*s+.32*s*noise(i+4),(.24+.50*noise(i+9))*s,(.022+.05*noise(i+17))*s,
    [palette.shade,palette.leaf,palette.fresh,palette.bank][i%4],.04,far?2:3);
  }
  meta('sedge',x,z,.34*s);
 }
 function banana(x,z,H,seed){
  const base=grade(x,z),dx=.12*Math.sin(seed),dz=.14*Math.cos(seed),top=[x+dx,base+H,z+dz],bot=[x,base-.02,z];
  tube(bot,[x+dx*.5,base+.59*H,z+dz*.5],.102,.087,palette.leafBase,6);
  tube([x+dx*.5,base+.59*H,z+dz*.5],top,.087,.051,palette.fresh,6);
  for(let n=0;n<(far?5:7);n++){
   const angle=n*2.39996+seed,h=H*(.77+.032*n),len=H*(.48+.20*noise(n+seed));
   blade(x+dx*.73,z+dz*.73,base+h,angle,len,H*(.08+.10*noise(seed+n+12)),len*.178,
    [palette.fresh,palette.crop2,palette.leaf,palette.yellow][n%4],.24,far?3:5);
  }
  meta('banana',x,z,.23);
  solids.push({...yaw(x,z),w:.40,d:.40});
 }
 function bank(v,d){
  let lo=-40,hi=-12;
  for(let j=0;j<33;j++){
   const mid=(lo+hi)*.5,q=sampleAt(...world(mid,v));
   if(q.waterDistance>d)hi=mid;else lo=mid;
  }
  const x=(lo+hi)*.5,q=sampleAt(...world(x,v));
  if(q.waterId!=='north-cut'||Math.abs(q.waterDistance-d)>.01||q.roadDistance<.85)throw Error('Canal bench no longer fits the approved bank near '+[x,v,q.waterId,q.roadDistance]);
  return x;
 }
 if(record.id==='haat-silt-bank'){
  const distances=[.34,.60,1.1,1.74,2.52,3.45],heights=[.016,.026,.061,.109,.062,.015],colors=[palette.mud,palette.silt,palette.bank,palette.sod,palette.sod,palette.edge];
  for(const [a,b] of bankSwaths){
   const n=Math.ceil((b-a)/.52),strips=[];
   for(let i=0;i<=n;i++){
    const v=a+(b-a)*i/n;
    strips.push(distances.map((k,j)=>{
     const x=bank(v,k+(j?.11*Math.sin(.8*v+j):0));
     return {p:foot(x,v,heights[j]*(.91+.13*noise(i+j))),c:tint(colors[j],.94+.12*noise(i+j+13))};
    }));
   }
   for(let i=1;i<=n;i++)for(let j=1;j<distances.length;j++){
    const a=strips[i-1][j-1],b=strips[i][j-1],c=strips[i][j],d=strips[i-1][j];
    face(a.p,b.p,c.p,d.p,[a.c,b.c,c.c,d.c],true);
   }
   for(let v=a+.45;v<b-.16;v+=1.39){
    const x=bank(v,.93+.28*noise(v));
    grass(x,v,4,2*v,.77+.41*noise(v));
    if(Math.floor(v)%2===0)grass(bank(v,2.45),v+.32,3,3*v,.81);
   }
  }
  for(const [u,v,lift] of [[6.1,11.27,.22],[17.5,21.31,.17]]){
   for(let z=u;z<v;z+=.54){
    const w=z+.274,x=bank(w,2.83),a=bank(w-.15,2.83),b=bank(w+.15,2.83),turn=Math.atan2(b-a,.3);
    cuboid(foot(x,w,-.009),.43,lift,.531,turn,tint(palette.brick,.87+.16*noise(z)));
    if(Math.floor(z*2.0)%5!==3)cuboid(foot(x+.02,w+.08,lift-.046),.38,.066,.35,turn,tint(palette.brickLight,.94+.10*noise(z+8)));
   }
  }
  for(const [v,d,h] of [[7.15,5.05,1.93],[8.62,5.69,2.22],[13.96,4.23,2.33],[22.26,4.60,2.16],[24.2,4.95,1.75]]){
   const x=bank(v,d);banana(x,v,h,v*.43);
  }
 }else{
  for(const [j,route] of fenceRuns.entries()){
   const stations=walkLine(route,1.56),skin=walkLine(route,.65);
   soilRibbon(skin,[[-.78,.015],[-.46,.084],[-.13,.163],[.25,.170],[.63,.082],[.97,.015]],
    [palette.edge,palette.sod,palette.silt,palette.loam,palette.bank,palette.edge],j+25);
   for(const [i,[x,z]] of stations.entries()){
    tube(foot(x,z,-.04),foot(x,z,.91+.08*noise(i+j)),.053,.046,tint(palette.pole,.88+.18*noise(i)),5);
    solids.push({...yaw(x,z),w:.20,d:.20});
   }
   for(let i=1;i<stations.length;i++){
    const [x,z]=stations[i-1],[a,b]=stations[i],len=Math.hypot(a-x,b-z);
    for(const h of far?[.59]:[.31,.69])tube(foot(x,z,h),foot(a,b,h-.05),.027,.024,palette.bamboo,4);
    for(let j=1;j<=5;j+=far?2:1){
     const t=j/6,u=x+(a-x)*t,v=z+(b-z)*t;
     tube(foot(u,v,.175),foot(u+(a-x)*.12,v+(b-z)*.12,.76),.018,.014,tint(palette.cane,.86+.21*noise(j+i)),4);
    }
    solids.push({...yaw((x+a)*.5,(z+b)*.5,Math.atan2(a-x,b-z)),w:.16,d:len});
    meta('fence span',(x+a)*.5,(z+b)*.5,len*.5);
   }
  }
  for(const [x,z,h,s] of [[-11.05,-11.8,2.42,2],[-7.55,-11.25,2.92,5],[-6.4,-12.08,2.40,2.6],[-3.35,-13.3,2.22,9.9],[26.7,-7.25,2.49,7],[29.3,4.75,2.93,5.4],[32.2,6.9,2.27,8.2],[38.0,3.23,2.04,2.44]]){
   banana(x,z,h,s);
  }
  soilRibbon(walkLine(cropCrests,.63),[[-.64,.015],[-.35,.09],[0,.255],[.34,.087],[.63,.015]],
   [palette.edge,palette.bank,palette.sod,palette.soil,palette.edge],31);
  for(const [j,row] of fieldRows.entries()){
   const stations=walkLine(row,.78);
   soilRibbon(stations,[[-.56,.015],[-.32,.071],[-.14,.176],[.24,.117],[.51,.015]],
    [palette.edge,palette.soil,palette.loam,palette.loam,palette.bank],j+44);
   for(let i=1;i<stations.length-1;i+=far?3:2){
    const [x,z]=stations[i];
    for(let k=0;k<(far?2:3);k++){
     const a=i*2.39+k*1.58+j*.68,s=.82+.26*noise(i+j);
     blade(x,z,grade(x,z)+.16,a,.241*s,.39*s,.073*s,[palette.shade,palette.leaf,palette.crop,palette.yellow][k],.041,far?1:2);
    }
    meta('cultivated bed',x,z,.29);
   }
  }
 }
 if(idx.length===0||pos.some(p=>!Number.isFinite(p)))throw Error('Invalid arrival geometry in '+record.id);
 return {pos,nor,idx,col,solids,witness};
}
