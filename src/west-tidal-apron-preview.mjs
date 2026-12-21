const AP_ID='bridge-union-ew-6-west-tidal-39';
export const WEST_APRON_TILE='7,27';
const start=.002,end=16.25,half=2.79,rail=2.70,railHalf=.075,railEnd=13.55,columns=4,rows=65;
const mix=(a,b,t)=>a+(b-a)*t,clamp=(a,lo,hi)=>Math.max(lo,Math.min(a,hi));
const smooth=(a,b,x)=>{const n=clamp((x-a)/(b-a),0,1);return n*n*(3-2*n);};
const col=(r,g,b)=>[r,g,b].map(n=>(n/=255)<=.04045?n/12.92:((n+.055)/1.055)**2.4);
const sw={top:col(142,112,74),edge:col(100,76,50),stone:col(134,119,99),rail:col(118,87,55)};
const edgeY=.94,wing0=.008,wing1=.132;
function worldFrame(b){
 const X=b.x+b.ux*b.length/2,Z=b.z+b.uz*b.length/2;
 const project=(x,z)=>[(x-X)*b.ux+(z-Z)*b.uz,(x-X)*b.uz-(z-Z)*b.ux];
 const at=(t,u)=>[X+b.ux*t+b.uz*u,Z+b.uz*t-b.ux*u];
 return {X,Z,project,at};
}
// Floor and guard ownership use the exact loaded/staged owner, never a
// neighboring or stale tile. The caller retains unrelated navigation.
export function westApronWindow(window,x,z){
 if(x<=1920||x>=1947||z<=6980||z>=6997)return null;
 return window?.get(WEST_APRON_TILE)?.westApron??null;
}
export function westApronWanted(params,key,features){
 return params.get('west-apron')==='1'&&params.get('west-apron-model')!=='0'&&key===WEST_APRON_TILE?
  features.find(f=>f.id===AP_ID&&f.kind==='bridge')??null:null;
}
// Indexed ground and road run in the same tile frame. Test the latter so the
// diagnostic approaches native road height; the portable sidecar is unchanged.
export function westRoadAt(p,indices,ox,oz,minX,minZ,maxX,maxZ){
 if(!p||!indices)return ()=>null;
 const tris=[];
 for(let i=0;i<indices.length;i+=3){
  const ids=[indices[i]*3,indices[i+1]*3,indices[i+2]*3],q=ids.map(j=>[p[j]+ox,p[j+1],p[j+2]+oz]),xx=q.map(r=>r[0]),zz=q.map(r=>r[2]);
  if(Math.max(...xx)>=minX&&Math.min(...xx)<=maxX&&Math.max(...zz)>=minZ&&Math.min(...zz)<=maxZ)tris.push(q);
 }
 return (x,z)=>{let highest=null;
  for(const [a,b,c] of tris){
   const dx=x-a[0],dz=z-a[2],ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
   if(Math.abs(det)<1e-10)continue;const s=(dx*vz-dz*vx)/det,t=(ux*dz-uz*dx)/det;
   if(s>=-1e-8&&t>=-1e-8&&s+t<=1+1e-8){const y=a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]);highest=highest===null?y:Math.max(y,highest);}
  }return highest;
 };
}
export function westApronData(b,ground,road,sample,origin){
 if(b?.id!==AP_ID||!Number.isFinite(b.deckHeight)||!ground||!road||!sample)return null;
 const {X,Z,project,at}=worldFrame(b),t=(i)=>mix(start,end,i/rows),u=(j)=>mix(-half,half,j/columns);
 const seats=[],p=[],c=[],idx=[],vertices=[];
 const y=(t,u)=>{
  const base=b.deckHeight+.026*Math.min(t,12.5);
  if(t<=11.6)return base;
  const a=at(t,u),g=ground(...a),r=road(...at(t,clamp(u,-2.54,2.54)));
  // Continue the measured inboard road shoulder plane to the narrow outboard
  // apron lip instead of making a dip where the old road mesh stops.
  if(!Number.isFinite(g))return NaN;
  return mix(base,Math.max(g,r??g)-.0008,smooth(11.6,end,t));
 };
 const wp=(t,y,u)=>{const [a,b]=at(t,u);return [Math.fround(a-origin.x),Math.fround(y),Math.fround(b-origin.z)];};
 const point=(pos,color)=>{const j=p.length/3;p.push(...pos);c.push(...color);return j;};
 const quad=(a,b,c,d)=>idx.push(a,c,b,a,d,c);
 const row=(a,b,c,d,color)=>quad(point(a,color),point(b,color),point(c,color),point(d,color));
 const box=(t0,t1,u0,u1,low,high,m)=>{
  const a=wp(t0,low,u0),b=wp(t1,low,u0),d=wp(t0,low,u1),e=wp(t1,low,u1),A=wp(t0,high,u0),B=wp(t1,high,u0),D=wp(t0,high,u1),E=wp(t1,high,u1);
  row(A,D,E,B,m);row(a,b,e,d,m);row(a,A,B,b,m);row(b,B,E,e,m);row(e,E,D,d,m);row(d,D,A,a,m);
 };
 for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
  const a=t(i),b=u(j),h=y(a,b),[xx,zz]=at(a,b),s=sample(xx,zz);
  if(!Number.isFinite(h)||s.kind==='water'||s.waterDistance<.045)return null;
  const pos=wp(a,h,b);vertices.push(pos);point(pos,sw.top.map(x=>x*(.94+.075*Math.sin(i*3.71)+.02*Math.cos(.66*j))));
 }
 for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
  const a=i*(columns+1)+j,b=a+1,d=a+columns+1,e=d+1;quad(a,b,e,d);
 }
 // Roof and foot targets sample the transmitted float positions, not curves.
 const fp=new Float32Array(vertices.flat()),floorIdx=idx.slice(),floor=westRoadAt(fp,floorIdx,origin.x,origin.z,X-20,Z-20,X+24,Z+22);
 for(let side of [-1,1]){
  for(let i=0;i<rows;i++){
   const a=t(i),b=t(i+1),v=side*half,h=y(a,v),g=y(b,v);
   const A=wp(a,h,v),B=wp(b,g,v),C=wp(b,g-.15,v),D=wp(a,h-.15,v);
   if(side<0)row(A,B,C,D,sw.edge);else row(D,C,B,A,sw.edge);
  }
  const v=side*rail;
  for(let i=0;i<8;i++){
   const a=mix(start,railEnd,i/8),b=mix(start,railEnd,(i+1)/8),h=y(a,v),j=y(b,v);
   for(const off of [.47,.93]){
    const w=.060,Y=off,H=.036,
    A=wp(a,h+Y-H,v-w),B=wp(b,j+Y-H,v-w),C=wp(b,j+Y-H,v+w),D=wp(a,h+Y-H,v+w),
    E=wp(a,h+Y+H,v-w),F=wp(b,j+Y+H,v-w),G=wp(b,j+Y+H,v+w),I=wp(a,h+Y+H,v+w);
    row(E,I,G,F,sw.rail);row(A,B,C,D,sw.rail);row(A,E,F,B,sw.rail);row(B,F,G,C,sw.rail);row(C,G,I,D,sw.rail);row(D,I,E,A,sw.rail);
   }
  }
  for(let i=0;i<=8;i++){
   const a=mix(start,railEnd,i/8),h=y(a,v);
   box(Math.max(start,a-.061),a+.06,v-.063,v+.063,h-.11,h+1.01,sw.edge);
  }
  const a=side<0?-b.width*.5:rail,d=side<0?-rail:b.width*.5;
  for(const h of [.47,.93])box(wing0,wing1,a,d,b.deckHeight+h-.045,b.deckHeight+h+.045,sw.rail);
 }
 for(const a of [.33,2.5,4.75,6.95,9.15,11.35]){
  for(const v of [-2.52,0,2.52]){
   let lo=Infinity,hi=-Infinity;
   for(const dt of [-.18,0,.18])for(const du of [-.18,0,.18]){
    const loc=at(a+dt,v+du),q=sample(...loc),h=ground(...loc);
    if(q.kind==='water'||q.waterDistance<.055||!Number.isFinite(h))return null;
    lo=Math.min(lo,h);hi=Math.max(hi,h);
   }
   const roof=y(a,v)-.11;
   if(roof>hi+.068){box(a-.18,a+.18,v-.18,v+.18,lo-.07,roof,sw.stone);seats.push([a,v,lo]);}
  }
 }
 const rect=(x,z,pad=0)=>{const [t,u]=project(x,z);return t>=start-pad&&t<=end+pad&&Math.abs(u)<=half+pad;};
 const blocks=(x,z,sampleHere,from,r=.28)=>{
  const [t,u]=project(x,z);
  if(t<start-r||t>railEnd+r||Math.abs(u)>b.width/2+r)return false;
  const level=y(clamp(t,start,end),clamp(u,-half,half));
  const h=from?.surfaceHeight??sampleHere.surfaceHeight;
  if(!Number.isFinite(h)||h<level-.36||h>level+1.63)return false;
  if(Math.abs(Math.abs(u)-rail)<railHalf+r)return true;
  return t>wing0-r&&t<wing1+r&&Math.abs(u)>rail-r&&Math.abs(u)<b.width*.5+r;
 };
 return {p,c,idx,seats,rect,project,at,floor:(x,z)=>rect(x,z)?floor(x,z):null,blocks,top:y,X,Z,bridge:b};
}
export function westApronLayer(T,data,road,material){
 if(!data)return null;
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(data.p,3)).setAttribute('color',new T.Float32BufferAttribute(data.c,3));
 g.setIndex(data.idx);g.computeVertexNormals();
 const m=new T.Mesh(g,material);m.name='West Tidal | dry bridge approach';m.castShadow=true;m.receiveShadow=true;
 let active=true;
 const stock=road?.material;
 let masked=null;
 if(stock){
  masked=stock.clone();const before=stock.onBeforeCompile;
  masked.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer);
   const n=x=>x.toFixed(10);
   shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    vec2 wa = vGround - vec2(${n(data.X)},${n(data.Z)});
    float wt = dot(wa,vec2(${n(data.bridge.ux)},${n(data.bridge.uz)}));
    float wu = dot(wa,vec2(${n(data.bridge.uz)},${n(-data.bridge.ux)}));
    if (wt >= ${n(start)} && wt <= ${n(end)} && abs(wu) <= ${n(half)}) discard;`);
  };
  masked.customProgramCacheKey=()=>stock.customProgramCacheKey()+'|west-dry-apron-polygon-01';
  road.material=masked;
 }
 return {mesh:m,solids:[],refresh(){if(masked&&active)road.material=m.visible?masked:stock;},floor(x,z){return active&&m.visible?data.floor(x,z):null;},
  blocks(x,z,q,from){return active&&m.visible&&data.blocks(x,z,q,from);},
  status(){return {loaded:active,visible:active&&m.visible,triangles:g.index.count/3,seats:data.seats.length};},
  dispose(){active=false;if(masked){if(road.material===masked)road.material=stock;masked.dispose();}g.dispose();}};
}
export const WEST_APRON_METRES=Object.freeze({start,end,half,rail,railEnd,edgeY,wing0,wing1});
