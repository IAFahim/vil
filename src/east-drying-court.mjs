// An original sunny drying court beside—not inside—the existing East River
// hogla shed. Soft worked earth connects to the old path; cloth, foliage and
// bamboo are one bounded native batch, no camera or global light changes.
import {pathDistance} from './east-hogla-yard.mjs';
export const EAST_DRYING_TILE='45,28';
export const EAST_DRYING_NAME='East River soaking and drying yard';
const X=11333.2,Z=7110.8,OX=11250,OZ=7000,TAU=Math.PI*2;
const slots=[
 [11333.03,7108.30,4.79,.14,1.92,[[-1.98,-.41,1.32,'ginger'],[-.18,1.76,1.49,'ochre']]],
 [11337.45,7113.11,3.85,-.22,1.64,[[-1.61,-.11,1.21,'hessian'],[.15,1.57,.96,'olive']]],
];
const grove=Object.freeze([[11339.62,7104.78,.93,1.34]]);
const line=Object.freeze([[11324.9,7112.55],[11327.5,7112.68],[11330.65,7110.76],[11335.02,7110.61],[11339.36,7111.17],[11341.2,7110.56]]);
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const distance=(x,z,A,B)=>{
 const u=B[0]-A[0],v=B[1]-A[1],p=x-A[0],q=z-A[1],d=clamp((u*p+v*q)/(u*u+v*v));
 return Math.hypot(p-u*d,q-v*d);
};
export const eastCourtDistance=(x,z)=>Math.min(...line.slice(1).map((q,i)=>distance(x,z,line[i],q)));
export const eastCourtPath=line;
export function eastCourtCoverage(x,z){
 const far=smooth(11324.8,11326.0,x)*(1-smooth(11340.4,11341.9,x));
 const d=eastCourtDistance(x,z)+.075*Math.sin((x-X)*1.78+(z-Z)*2.48)+.056*Math.sin((z-Z)*4.2);
 const aisle=(1-smooth(.32,1.11,d))*.74*far;
 const patch=(1-smooth(.34,1.06,((x-11335.6)/5.42)**2+((z-7110.62)/3.3)**2))*.54;
 return Math.max(aisle,patch);
}
export function eastCourtSoilMaterial(base){
 const result=base.clone(),prior=base.onBeforeCompile.bind(base);
 result.customProgramCacheKey=()=>base.customProgramCacheKey()+'|east-drying-court';
 result.onBeforeCompile=(sh,r)=>{
  prior(sh,r);
  const path=line.slice(1).map(([x,z],i)=>{
   const [u,v]=line[i],a=(u-X).toFixed(3),b=(v-Z).toFixed(3),dx=(x-u).toFixed(3),dz=(z-v).toFixed(3);
   return `vec2 P${i}=p-vec2(${a},${b}), D${i}=vec2(${dx},${dz}); wd=min(wd,length(P${i}-D${i}*clamp(dot(P${i},D${i})/dot(D${i},D${i}),0.,1.)));`;
  }).join('\n');
  sh.fragmentShader=sh.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   if(q.x>11324.7 && q.x<11342.0 && q.y>7106.9 && q.y<7115.0){
    vec2 p=q-vec2(11333.2,7110.8);
    float wd=999.;
    ${path}
    wd+=.075*sin(p.x*1.78+p.y*2.48)+.056*sin(p.y*4.2);
    float ends=smoothstep(11324.8,11326.0,q.x)*(1.-smoothstep(11340.4,11341.9,q.x));
    float walk=(1.-smoothstep(.32,1.11,wd))*.74*ends;
    vec2 oven=(q-vec2(11335.6,7110.62))/vec2(5.42,3.3);
    float yard=(1.-smoothstep(.34,1.06,dot(oven,oven)))*.54;
    float amount=max(walk,yard);
    vec3 compact=vec3(.263,.185,.106)*(1.+v*.69+sm.b*.15+.05*sin(p.x*11.+p.y*3.7));
    diffuseColor.rgb=mix(diffuseColor.rgb,compact,amount);
   }`);
 }; 
 return result;
}
const linear=x=>(x/=255)<.04045?x/12.92:((x+.055)/1.055)**2.4;
const colors=Object.fromEntries(Object.entries({
 bamboo:[162,142,87],brown:[104,84,53],node:[107,115,64],joint:[127,99,55], rope:[145,122,76],
 ginger:[173,113,63],ochre:[179,146,90],hessian:[161,134,93],olive:[123,133,78],edge:[102,76,53],
 oxide:[146,74,55],indigo:[65,95,86],slub:[198,162,102],shade:[93,112,64],leaf:[72,117,54],
 young:[115,143,70],dry:[132,135,77],root:[93,87,54]
}).map(([key,rgb])=>[key,rgb.map(linear)]));
const shadowBox=(f,pad)=>{const c=Math.cos(f.rotation??0),s=Math.sin(f.rotation??0);return (x,z)=>{
 const a=x-f.x,b=z-f.z;return Math.abs(c*a-s*b)<(f.width??1)/2+pad&&Math.abs(s*a+c*b)<(f.depth??1)/2+pad;
};};
export function eastDryingCourtData(ground,sample,features,water=.6){
 const xyz=[],rgb=[],indices=[],solids=[],roots=[],sockets=[],groups={},shade=[];
 let seed=0x70123;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function k(x,z,minPath=.95,minRoad=1.16,placePad=.31){
  const y=ground(x,z),s=sample(x,z);
  if(!Number.isFinite(y)||y<water+.82||s.waterDistance<2.8||s.roadDistance<minRoad||s.bridge||
     pathDistance(x,z)<1.16||eastCourtDistance(x,z)<minPath||
     features.some(f=>['house','shop','workshop','bridge','tree','palm'].includes(f.kind)&&
      (f.kind==='tree'||f.kind==='palm'?Math.hypot(x-f.x,z-f.z)<1.1+placePad:shadowBox(f,placePad)(x,z))))return null;
  if(x<11325.1||x>11348.7||z<7097.5||z>7117.0)return null;
  return {x,y,z};
 }
 function vertex([x,y,z],p,s=1){
  const I=xyz.length/3;xyz.push(x-OX,y,z-OZ);rgb.push(...colors[p].map(c=>Math.min(1,c*s)));return I;
 }
 const tri=(a,b,c)=>indices.push(a,b,c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 const stage=(name,work)=>{const start=indices.length/3;work();groups[name]={start,count:indices.length/3-start};};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const norm=a=>{const m=Math.hypot(...a);return a.map(j=>j/m);};
 function beam(A,B,w,end,p,n=6,tint=1){
  const axis=norm(B.map((x,i)=>x-A[i])),u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
  const ring=(C,R)=>Array.from({length:n},(_,i)=>{
   const t=(i+.13)*TAU/n,P=C.map((x,k)=>x+R*(u[k]*Math.cos(t)+v[k]*Math.sin(t)));
   return vertex(P,p,tint*(.78+.25*Math.sin(i*.91+.2)**2));
  });
  const a=ring(A,w),b=ring(B,end);for(let i=0;i<n;i++){const j=(i+1)%n;quad(a[i],a[j],b[j],b[i]);}
  for(let i=1;i<n-1;i++)tri(b[0],b[i],b[i+1]);
 }
 stage('woven panels and poles',()=>{
  for(const [x,z,L,a,H,mats] of slots){
   const dx=Math.cos(a),dz=Math.sin(a),P=(d,y,n=0)=>[x+d*dx-n*dz,y,z+d*dz+n*dx];
   const ends=[-.5*L,.5*L].map(t=>{const [u,,v]=P(t,0);return k(u,v,1.25,1.43);});
   if(ends.some(p=>!p))continue;
   const [A,B]=ends;
   const height=t=>A.y+H+(t/L+.5)*(B.y-A.y)-.040*(1-(t/L*2)**2);
   for(const [i,q] of ends.entries()){
    const side=i?1:-1,t=.5*L*side,top=P(t,q.y+H+.11);
    beam([q.x,q.y-.093,q.z],top,.092,.062,'bamboo',7);
    for(const h of [.37,.82,1.24])if(h<H){beam(P(t,q.y+h),P(t,q.y+h+.041),.095,.092,'node',7);}
    beam(P(t+.009,q.y+H-.07),P(t+.009,q.y+H+.01),.105,.103,'joint',7);
    roots.push({...q,base:q.y-.093,type:'pole'});
    solids.push({x:q.x,z:q.z,w:.24,d:.24,yaw:-a});
   }
   const t0=-L*.5,t1=L*.5;
   beam(P(t0,A.y+H),P(0,height(0)),.047,.039,'bamboo',6);
   beam(P(0,height(0)),P(t1,B.y+H),.039,.047,'bamboo',6);
   for(const [a0,a1,drop,p] of mats){
    const N=27,M=15, art=[];
    const level=(u,v,fold=0)=>height(u)-v*drop+v*.053*Math.sin(u*3.82)+fold;
    const sway=(u,v,edge=0)=>Math.sin(u*3.12+.51)*.065*Math.sin(v*Math.PI*.85)+.07*v*v+edge;
    const col=(i,j)=>{
     if(i===0||j===0||j===M||i===N)return 'edge';
     if(i===2||i===N-2||j===3||j===M-3)return p==='olive'?'oxide':'indigo';
     if(j===4||j===M-4||i===4||i===N-4)return 'slub';
     if(p==='ginger'&&j>=6&&j<=10&&Math.abs(i-13)<=4-Math.abs(j-8))return j%2?'indigo':'oxide';
     return p;
    };
    for(let i=0;i<=N;i++){
     const u=a0+(a1-a0)*i/N,E=Math.sin((i+.31)*.88)*.018,row=[];
     for(let j=0;j<=M;j++){
      const v=j/M,k=.84+.22*r()+.055*Math.sin(i*2.57+j*.39),d=u+(j===M?E*.21:0);
      row.push(vertex(P(d,level(d,v,j===M?E:0),sway(d,v)),col(i,j),k));
     }
     art.push(row);
    }
    for(let i=1;i<=N;i++)for(let j=1;j<=M;j++)quad(art[i-1][j-1],art[i][j-1],art[i][j],art[i-1][j]);
    for(const u of [a0+.055,a1-.061]){
     const y=height(u);
     beam(P(u,y-.034,-.052),P(u,y+.032,.062),.020,.014,'rope',5);
     sockets.push({x:P(u,y)[0],z:P(u,y)[2],y,drop,off:.034});
    }
    const [cx,,cz]=P((a0+a1)*.5,0,.056);solids.push({x:cx,z:cz,w:a1-a0+.02,d:.13,yaw:-a});
   }
  }
 });
 stage('sheltered mixed planting',()=>{
  for(const [x,z,rx,rz,n,h] of [[11329.3,7105.8,1.63,1.09,24,.61],[11337.6,7104.1,3.21,1.46,31,.89],
   [11340.8,7105.9,2.22,1.47,27,1.21],[11344.1,7109.5,2.6,1.63,30,1.39],[11338.5,7115.3,2.42,1.07,27,.58],
   [11330.8,7115.1,1.08,.58,10,.47]]){
   for(let i=0;i<n;i++){
    const a=r()*TAU,d=Math.sqrt(r()),u=x+Math.cos(a)*d*rx,v=z+Math.sin(a)*d*rz,Q=k(u,v,1.18,1.27,.35);if(!Q)continue;
    const y=Q.y-.053,L=h*(.59+.78*r());roots.push({...Q,base:y,type:'leaf'});
    for(let j=0;j<5;j++){
     const a=r()*TAU,ux=Math.cos(a),uz=Math.sin(a),reach=L*(.32+.49*r()), H=L*(.55+.62*r()),w=.042+.119*r(),tone=j%4===0?'dry':j%3?'leaf':'young';
     const vtx=(t,n,ht,k,gain)=>vertex([u+ux*reach*t-uz*w*n,y+H*ht,v+uz*reach*t+ux*w*n],k,gain);
     const root=vtx(0,0,0,'root',1),mid=vtx(.49,0,.81,'young',.9),
      A=vtx(.36,-.82,.63,tone,.83),B=vtx(.34,.82,.59,tone,.94),
      C=vtx(.74,-.69,.83,tone,.91),D=vtx(.73,.69,.81,'shade',.86),tip=vtx(1,0,.75+.21*r(),tone,1.02);
     tri(root,A,mid);tri(root,mid,B);quad(A,C,tip,mid);quad(mid,tip,D,B);
    }
   }
  }
 });
 for(const [x,z,size,yaw] of grove){
  const s=k(x,z,2.8,2.8,2.8);if(!s)continue;
  shade.push([x,z,size,yaw]);roots.push({...s,base:s.y-.126*size,type:'mango'});
 }
 return {xyz,rgb,indices,solids,roots,sockets,groups,shade};
}
export function eastDryingCourtMesh(T,a){
 if(!a.indices.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.xyz,3));
 g.setAttribute('color',new T.Float32BufferAttribute(a.rgb,3));g.setIndex(a.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name=EAST_DRYING_NAME;mesh.castShadow=mesh.receiveShadow=true;
 return {mesh,solids:a.solids,refresh(){},dispose(){g.dispose();m.dispose();}};
}
