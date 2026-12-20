// An original river-edge hogla sorting shade on the east approach of Union Road 6.
// Reference for use and plant morphology: Banglapedia, "Hogla", and UNESCO,
// "Mat Weaving — 385". This site is fictional; the terrain and bridge already exist.
export const HOGLA_TILE='45,28';
export const HOGLA_SHED=Object.freeze({x:11323.4,z:7113.45});
const OX=11250,OZ=7000,TAU=Math.PI*2;
const {x:X,z:Z}=HOGLA_SHED;
const pathNodes=Object.freeze([[11324.8,7121.65],[11324.55,7117.4],[11324.43,7112.0],
 [11323.35,7108.4],[11319.5,7107.2],[11315,7107.3],[11311.1,7108.15],[11309.2,7109.0]]);
const rad=(x)=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const C=Object.fromEntries(Object.entries({
 mortar:[136,114,87], brick:[152,95,70], brick2:[127,86,68], bamboo:[122,116,67], shaft:[150,135,82],
 joint:[102,96,53], fiber:[172,138,86], straw:[188,163,110], aged:[125,102,65], binding:[89,75,50],
 roof:[143,110,92], roof2:[149,122,105], zinc:[135,132,121], zincLow:[95,96,86], rust:[121,82,59],
 teak:[149,107,63], teakShade:[112,85,53], leaf:[99,137,65], green:[127,154,74], bronze:[148,129,80],
 plinth:[110,93,74], seed:[133,103,63], cloth:[69,111,106]
}).map(([k,c])=>[k,c.map(rad)]));
const rand=()=>{let s=0xade461;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);};
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const norm=(v)=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
const distanceSeg=(x,z,[a,b],[c,d])=>{
 const u=c-a,v=d-b,s=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));
 return Math.hypot(x-a-s*u,z-b-s*v);
};
export const pathDistance=(x,z)=>Math.min(...pathNodes.slice(1).map((p,i)=>distanceSeg(x,z,pathNodes[i],p)));
export const hoglaRoute=pathNodes;
export function yardSoilCoverage(x,z){
 const d=pathDistance(x,z)+.07*Math.sin(x*1.61+z*.29)+.06*Math.sin(z*3.05+x*.20),
  roadFade=(1-smooth(7120.05,7121.00,z)),bankFade=smooth(11308.80,11310.25,x);
 const aisle=(1-smooth(.30,1.03,d))*.72*roadFade*bankFade;
 const pit=((x-X)/3.35)**2+((z-Z)/2.75)**2,middle=(1-smooth(.18,1.24,pit))*.67;
 return Math.max(aisle,middle);
}
const earth=[142,119,85];
export function yardSoilColor(x,z,c){
 const w=yardSoilCoverage(x,z),gain=.98+.039*Math.sin(x*6+z*8);
 return c.map((v,i)=>Math.round(v*(1-w)+earth[i]*gain*w));
}
export function yardSoilMaterial(base){
 const mat=base.clone(),prior=base.onBeforeCompile.bind(base),value={value:1};mat.userData.hoglaSoil=value;mat.userData.staticReflection=true;
 mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'|east-hogla-yard';
 const path=pathNodes.slice(1).map(([c,d],i)=>{
  const [a,b]=pathNodes[i];return `dist=min(dist,distance(q,vec2(${a.toFixed(3)},${b.toFixed(3)})+segment${i}*clamp(dot(q-vec2(${a.toFixed(3)},${b.toFixed(3)}),segment${i})/dot(segment${i},segment${i}),0.,1.)));`;
 }).join('\n');
 const segments=pathNodes.slice(1).map(([c,d],i)=>`vec2 segment${i}=vec2(${(c-pathNodes[i][0]).toFixed(3)},${(d-pathNodes[i][1]).toFixed(3)});`).join('\n');
 mat.onBeforeCompile=(sh,r)=>{
  prior(sh,r);sh.uniforms.hoglaSoil=value;
  sh.fragmentShader='uniform float hoglaSoil;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   if(abs(q.x-11317.)<12. && abs(q.y-7114.)<10.) {
    float dist=1000.;
    ${segments}
    ${path}
    dist+=.07*sin(q.x*1.61+q.y*.29)+.06*sin(q.y*3.05+q.x*.20);
    float a=(1.-smoothstep(.30,1.03,dist))*.72*(1.-smoothstep(7120.05,7121.00,q.y))*smoothstep(11308.8,11310.25,q.x);
    vec2 rel=(q-vec2(${X},${Z}))/vec2(3.35,2.75);
    float b=(1.-smoothstep(.18,1.24,dot(rel,rel)))*.67;
    float w=max(a,b)*hoglaSoil;
    vec3 c=vec3(.2705,.1845,.0908)*(1.+v*.83+.14*sm.b+.07*sin(q.x*15.+q.y*3.));
    diffuseColor.rgb=mix(diffuseColor.rgb,c,w*(.87+.24*md.g));
   }`);
 };
 return mat;
}
export function eastHoglaData(ground,sample,water=.6){
 const pos=[],col=[],idx=[],solids=[],roots=[],contact=[],ranges={},r=rand();
 const y=ground(X,Z);if(!Number.isFinite(y))return null;
 const v=([x,y,z],k,s=1)=>{const i=pos.length/3;pos.push(x-OX,y,z-OZ);col.push(...C[k].map(c=>Math.min(1,c*s)));return i;};
 const tri=(a,b,c)=>idx.push(a,b,c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 const q=(a,b,c,d,k,s=.9)=>quad(v(a,k,s),v(b,k,s),v(c,k,s*1.03),v(d,k,s*.99));
 const p=(x,h,z)=>[X+x,y+h,Z+z];
 const sampleGround=(x,z)=>{const h=ground(x,z);if(!Number.isFinite(h))throw Error('Missing East River terrain');return h;};
 const foot=(x,z,d=-.04)=>[x,sampleGround(x,z)+d,z];
 const block=(x,z,w,d)=>solids.push({x,z,w,d,yaw:0});
 const start=k=>{ranges[k]=[idx.length/3,0];};const end=k=>{ranges[k][1]=idx.length/3-ranges[k][0];};
 function box(center,w,h,d,k,s=1){
  const [x,y,z]=center;
  for(const [a,b,c,e] of [[[1,1,1],[-1,1,1],[-1,1,-1],[1,1,-1]],[[1,-1,1],[1,1,1],[1,1,-1],[1,-1,-1]],
   [[-1,-1,-1],[-1,1,-1],[-1,1,1],[-1,-1,1]],[[-1,-1,1],[-1,1,1],[1,1,1],[1,-1,1]],
   [[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,-1]],[[-1,-1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]]]){
   const f=[a,b,c,e].map(([i,j,k])=>[x+i*w/2,y+j*h/2,z+k*d/2]);q(...f,k,s*(.79+.20*r()));
  }
 }
 function pipe(a,b,r0,r1,k,n=6,tint=1,cap=true){
  const d=norm(sub(b,a)),u=norm(cross(d,Math.abs(d[1])>.87?[1,0,0]:[0,1,0])),v2=cross(d,u),
   ring=(p,r)=>Array.from({length:n},(_,i)=>{const t=i*TAU/n;return p.map((s,k)=>s+r*(u[k]*Math.cos(t)+v2[k]*Math.sin(t)));}),
   g=ring(a,r0),h=ring(b,r1);
  for(let i=0;i<n;i++){const l=(i+1)%n;q(g[i],g[l],h[l],h[i],k,tint*(.81+.20*Math.sin(i*.79+.6)**2));}
  if(cap)for(let i=1;i<n-1;i++)tri(v(h[0],k,tint),v(h[i],k,tint*.88),v(h[i+1],k,tint*.95));
 }
 start('shade');
 const colx=[-2.45,2.43],rows=[-1.60,1.53];
 for(const x of colx)for(const z of rows){
  const a=p(x,0,z),base=foot(a[0],a[2],-.11);contact.push(base);
  const brickTop=y+.23,bottom=base[1]-.08;
  box([a[0],(brickTop+bottom)/2,a[2]],.34,brickTop-bottom,.33,'mortar');
  for(let m=0;m<3;m++)for(let k=-1;k<=1;k++)box([a[0]+.113*k,brickTop-.04-m*.077,a[2]-.155],.107,.063,.026,(m+k)%3?'brick':'brick2');
  pipe([a[0],brickTop-.04,a[2]],p(x+.037,2.61,z),.102,.084,'shaft',7);
  for(const h of [.35,.84,1.41,2.00,2.48])pipe(p(x,h,z),p(x,h+.047,z),.108,.106,'joint',7,1,false);
  block(a[0],a[2],.36,.36);
 }
 const roofY=z=>3.41-.36*Math.sqrt(z*z+.045);
 for(const z of rows)pipe(p(-3.03,2.58,z),p(3.11,2.58,z),.097,.075,'teak',7);
 for(const x of [-2.61,-1.31,.01,1.31,2.64]){
  for(const s of [-1,1])pipe(p(x,roofY(0)-.07,0),p(x,roofY(2.21)-.07,2.21*s),.057,.039,'shaft',6);
  if(Math.abs(x)>2.5)pipe(p(x,2.57,-1.55),p(x,2.57,1.54),.082,.066,'bamboo',6);
 }
 for(const z of [-2.06,-1.43,-.84,0,.84,1.43,2.06])pipe(p(-3.13,roofY(z)-.09,z),p(3.13,roofY(z)-.09,z),.037,.032,'joint',6);
 for(const z of rows)for(const x of colx)
  pipe(p(x,1.94,z),p(x-sign(x)*.74,2.57,z),.035,.027,'bamboo',6);
 function sign(a){return a<0?-1:1;}
 for(const s of [-1,1]){
  for(let j=0;j<58;j++){
   const w=.1075,a=-3.12+w*j,b=a+w,d=.013*Math.sin(j*1.03)+.010*Math.sin(j*2.7+s),k=j>=42&&j<=48?'zinc':(j%13===0?'rust':j%3?'roof':'roof2'),
    m=.82+.15*r(),end1=(2.25+d*.58),end2=end1-.018;
   const point=(u,z,t)=>p(u,roofY(z)+t,z*s);
   for(const [u,v0,t,t2] of [[a,a+w*.43,0,.025],[a+w*.43,b,.025,0]])q(point(u,.015,t),point(v0,.015,t2),point(v0,end2,t2),point(u,end1,t),k,m);
  }
 }
 for(let r0=0;r0<5;r0++){
  let a=-3.12+r0*1.249,b=a+1.29;
  q(p(a,3.365,-.178),p(b,3.365,-.178),p(b,3.456,0),p(a,3.456,0),r0===2?'zincLow':'rust',1.04);
  q(p(a,3.456,0),p(b,3.456,0),p(b,3.365,.178),p(a,3.365,.178),r0===2?'zincLow':'roof',1.08);
 }
 // River-side lattice interrupts glare but stays permeable. Partial height so
 // wind and floodwater can pass and the north opening continues to the bank.
 for(const z of [-1.49,-.39,1.52])pipe(p(-2.46,.32,z),p(-2.46,2.26,z),.044,.04,'bamboo',5);
 for(const h of [.55,1.01,1.48,1.94])pipe(p(-2.46,h,-1.48),p(-2.46,h,1.52),.036,.030,'teakShade',5);
 for(let i=0;i<24;i++){const z=-1.43+i*.122;pipe(p(-2.466,.51,z),p(-2.463,2.06,z+.075*Math.sin(i)),.021,.015,i%3?'bamboo':'aged',5);}
 block(X-2.46,Z+.03,.14,3.00);
 end('shade');start('work');
 function bench(x,z,w,d,h){
  const lift=.068;
  for(const a of [-1,1])for(const b of [-1,1]){
   const k=p(x+a*(w/2-.17),h-.06,z+b*(d/2-.115)),g=foot(k[0],k[2],-.055);contact.push(g);
   pipe(g,k,.042,.039,'teakShade',5);
  }
  for(let i=0;i<8;i++)box(p(x,h-lift/2,z-d/2+(i+.5)*d/8),w,lift,d/8-.006,i%2?'teak':'shaft');
  block(X+x,Z+z,w,d);
 }
 bench(-1.36,-.39,1.55,2.02,.68);
 bench(-1.42,1.13,1.56,.73,.44);
 bench(-3.66,-2.53,1.86,1.13,.52);
 // Fresh blades separate from dried stock, with repeating dark binding still
 // tracing a navigable process: sorting bench → flat rack → rolled finished mat.
 for(let i=0;i<37;i++){
  const x=-1.94+.032*i,z=.48+.10*r(),L=(.62+.87*r()),w=.018+.016*r(),u=(r()-.5)*.19,h=.684+(i%3)*.012;
  const a=p(x,h,z),b=p(x-w,h+.025,z-.52*L),c=p(x+u,h+.010,z-L),d=p(x+w,h+.010,z-.57*L);
  q(a,b,c,d,i%3?'fiber':'straw',.82+.23*r());
  if(i%6===2)q(p(-2.13,.54+i*.0002,.97+w),p(-.69,.54+i*.0002,.97+w),p(-.69,.54+i*.0002,.99+w),p(-2.13,.54+i*.0002,.99+w),'binding',.89);
 }
 for(const [x,z,h,L] of [[-1.63,-.63,.79,1.34],[-1.35,-.72,.83,1.13],[-1.10,-.78,.77,.90],[-3.57,-2.50,.64,.86]]){
  pipe(p(x,h,z-L*.5),p(x,h,z+L*.5),.113,.105,'fiber',11);
  for(const d of [-.32,.35])pipe(p(x,h,z+L*d-.019),p(x,h,z+L*d+.019),.117,.117,'binding',9,1,false);
  for(const [rad,ink]of [[.084,'aged'],[.064,'fiber'],[.043,'binding'],[.027,'straw']])pipe(p(x,h,z+L*.5),p(x,h,z+L*.5+.003),rad,rad,ink,13,1);
 }
 const sheets=[[-4.13,-2.62],[-3.73,-2.65],[-3.32,-2.54]];
 for(const [x,z] of sheets)for(let j=0;j<15;j++){
  const f=.049*j,u=x+(j%4)*.006;for(let k=0;k<6;k++){
   const width=.124,a=u+(k-3)*.058,h=.531+.006*Math.sin(j*2);
   q(p(a,h,z+f-.40),p(a+width,h+.005,z+f-.40),p(a+width,h,z+f-.355),p(a,h+.003,z+f-.355),(j+k)%5?'straw':'aged',.70+.25*r());
  }
 }
 // Two supports and loose tied stalks outside the walking path, held clear of
 // damp ground; the vertical hanging screen reads visibly as woven material.
 for(const [x,z] of [[-3.80,-2.03],[-4.58,-2.03]]){
  const a=p(x,.74,z);pipe(foot(a[0],a[2],-.061),a,.035,.027,'bamboo',5);
 }
 pipe(p(-4.68,.69,-2.03),p(-3.70,.69,-2.03),.039,.030,'shaft',5);
 end('work');start('plants');
 function blade(P,a,h,L,w,c,off){
  const dx=Math.cos(a),dz=Math.sin(a),q0=(t,o,y)=>[P[0]+dx*L*t*t-o*w*dz,P[1]+h*y,P[2]+dz*L*t*t+o*w*dx],
   a0=v(q0(0,-.39,0),c,off*.80),b0=v(q0(0,.47,0),c,off*.78),a1=v(q0(.49,-.87,.63),c,off*1.05),b1=v(q0(.49,.69,.61),c,off*.91),
   a2=v(q0(.78,-.45,.86),c,off*1.04),b2=v(q0(.78,.41,.83),c,off*.96),t=v(q0(1,0,.84+.12*r()),c,off*1.07);
  quad(a0,b0,b1,a1);quad(a1,b1,b2,a2);tri(a2,b2,t);
 }
 const patches=[[11308.2,7103.2,10,1.68,1.65,1.34],[11309.3,7106,12,1.16,1.07,1.58],
  [11310.65,7109.8,14,1.03,1.38,1.81],[11311.65,7113.0,11,1.15,1.62,1.61],[11312.25,7116.22,7,1.03,1.29,.97],
  [11316.3,7104.1,10,2.1,1.28,.56],[11321.0,7110.2,6,1.2,.71,.51],[11317.4,7116.8,8,1.77,.89,.47]];
 for(const [cx,cz,n,rx,rz,H] of patches)for(let j=0;j<n;j++){
  const a=r()*TAU,d=Math.sqrt(r()),x=cx+rx*d*Math.cos(a),z=cz+rz*d*Math.sin(a),G=sampleGround(x,z),s=sample(x,z);
  if(G<water+.10||s.waterDistance<.28||s.roadDistance<1.16||s.bridge||pathDistance(x,z)<1.10)continue;
  const P=[x,G-.047,z];roots.push({x,z,y:P[1],wet:H>=.90});
  for(let i=0;i<8;i++){const a=i*2.39996+r()*.65,h=H*(.78+.51*r()),c=i===6?'bronze':i%3?'leaf':'green';blade(P,a,h,(.19+.48*r())*h,(.017+.031*r())*Math.sqrt(h),c,.93+.12*r());}
  if(H>.9&&j%4===1)for(let v0=0;v0<2;v0++){
   const stalk=add(P,[.045+.06*r(),H*(.99+.26*r()),.025+.05*r()]);
   pipe(P,stalk,.013,.008,'green',5,1,false);pipe(add(stalk,[0,-.05,0]),add(stalk,[.005,.22,0]),.027+.004*r(),.023,'seed',6);
  }
 }
 end('plants');
 return {pos,col,idx,solids,roots,contact,ranges};
}
export function eastHoglaMesh(T,art){
 if(!art||!art.idx.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(art.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(art.col,3));g.setIndex(art.idx);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name='East River hogla sorting yard';mesh.receiveShadow=mesh.castShadow=true;
 return {mesh,solids:art.solids,refresh(){},dispose(){g.dispose();m.dispose();}};
}
