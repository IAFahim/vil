// An inhabited tea-and-cycle stop joined to the existing southwest lane. All
// original road, stall, shutter, and doorway geometry stays in place.
export const COURT_TILE='5,38', COURT_STALL='local-ew-8-0-42-0';
const OX=1250,OZ=9500,TAU=Math.PI*2;
const A=Object.freeze({x:1277.8990794201454,z:9656.33905481807,rotation:2.970814072845325,fy:2.8025172203682063,width:7.139985197139905,depth:5.592988404426259});
const CS=Math.cos(A.rotation),SN=Math.sin(A.rotation),door=-A.width*.18;
export const courtWorld=(u,v)=>[A.x+u*CS+v*SN,A.z-u*SN+v*CS];
export const courtLocal=(x,z)=>[(x-A.x)*CS-(z-A.z)*SN,(x-A.x)*SN+(z-A.z)*CS];
export const courtWalk=Object.freeze([[door,14.42],[door,12.30],[door,10.2],[door,8.8],[door,7.1],[door,5.6],[door,4.7],[door,3.142]]);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const rng=()=>{let z=0xaf403d14;return()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/2**32);};
const lin=c=>(c/=255)<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const pal=Object.fromEntries(Object.entries({brick:[157,95,71],brick2:[140,96,77],lime:[147,124,96],
 timber:[136,111,75],timber2:[112,85,60],bamboo:[154,140,91],rope:[111,90,58],paint:[94,125,111],
 darkPaint:[72,102,91],steel:[131,140,130],black:[55,63,57],rim:[175,168,139],rust:[131,85,63],
 roof:[151,133,105],patch:[131,136,125],amber:[155,110,60],earthen:[166,111,75],indigo:[84,112,127],
 sack:[156,135,97],glaze:[215,203,156],leaf:[105,135,72],green:[126,140,70],clay:[164,141,98]}).map(([k,c])=>[k,c.map(lin)]));
export function courtSoilMask(u,v){
 const end=(1-smooth(11.94,12.32,v-.086*u))*smooth(2.73,3.4,v);
 const soft=Math.abs(u-door-.17*Math.sin(v*.47+.2))+.098*Math.sin(v*2.35+u*.8);
 const walk=(1-smooth(.47,1.51,soft))*.73*end;
 const oval=((u+.2)/4.75)**2+((v-6.72)/3.27)**2,work=(1-smooth(.37,1.13,oval))*.72;
 return Math.max(walk,work);
}
export function courtSoilColor(x,z,c){
 const [u,v]=courtLocal(x,z),a=courtSoilMask(u,v),p=[150,121,86],f=.96+.05*Math.sin(x*7-z*4);
 return c.map((s,i)=>Math.round(mix(s,p[i]*f,a)));
}
export function courtSoilMaterial(base,{doorOffset=door}={}){
 if(!Number.isFinite(doorOffset))throw new RangeError('Expected a finite door offset');
 // Parentheses prevent subtracting a negative literal from becoming a decrement token.
 const literal='('+doorOffset.toFixed(8)+')';
 const m=base.clone(),prev=base.onBeforeCompile.bind(base),enabled={value:1};m.userData.cycleCourtSoil=enabled;m.userData.staticReflection=true;
 m.customProgramCacheKey=()=>base.customProgramCacheKey()+'|sw-cycle-court:'+literal;
 m.onBeforeCompile=(shader,r)=>{
  prev(shader,r);shader.uniforms.cycleCourtSoil=enabled;
  shader.fragmentShader='uniform float cycleCourtSoil;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   vec2 cyclePt=q-vec2(${A.x.toFixed(6)},${A.z.toFixed(6)});
   if(abs(cyclePt.x)<11.0 && abs(cyclePt.y)<16.0){
    float u=dot(cyclePt,vec2(${CS.toFixed(10)},${(-SN).toFixed(10)})),
          w=dot(cyclePt,vec2(${SN.toFixed(10)},${CS.toFixed(10)}));
    float fade=(1.-smoothstep(11.94,12.32,w-.086*u))*smoothstep(2.73,3.4,w);
    float e=abs(u-${literal}-.17*sin(w*.47+.2))+.098*sin(w*2.35+u*.8);
    float tf=(1.-smoothstep(.47,1.51,e))*.73*fade;
    vec2 t=vec2((u+.2)/4.75,(w-6.72)/3.27);
    float yard=max(tf,(1.-smoothstep(.37,1.13,dot(t,t)))*.72);
    float grit=.055*sin(q.x*15.+q.y*3.)+.20*sm.b;
    vec3 dry=vec3(.305,.191,.093)*(1.+v*.83+grit);
    diffuseColor.rgb=mix(diffuseColor.rgb,dry,cycleCourtSoil*yard*(.86+.24*md.g));
   }`);
 };return m;
}
const ramp={u0:door-.94,u1:door+.94,z0:3.05,z1:4.95,h:A.fy+.26};
const rampStage=(v)=>clamp((ramp.z1-v)/(ramp.z1-ramp.z0),0,1);
function rampTop(u,v,ground){
 const [x,z]=courtWorld(u,v),g=ground(x,z);
 return mix(g+.012,ramp.h,rampStage(v));
}
export function courtFloor(ground,x,z,current){
 const [u,v]=courtLocal(x,z);
 if(u<ramp.u0||u>ramp.u1||v<ramp.z0||v>=ramp.z1)return null;
 const target=rampTop(u,v,ground),f=smooth(0,.21,Math.min(u-ramp.u0,ramp.u1-u));
 return Math.max(current,mix(ground(x,z),target,f));
}
export function southwestCourtData(f,ground,sample){
 if(f?.id!==COURT_STALL||['x','z','rotation','width','depth'].some(k=>Math.abs(f[k]-A[k])>1e-6))return null;
 const pos=[],col=[],idx=[],solids=[],contacts=[],ranges={},r=rng();
 const lx=(u,h,v)=>{const [x,z]=courtWorld(u,v);return [x,h,z];};
 const land=(u,v)=>ground(...courtWorld(u,v));
 const vtx=([x,y,z],k,s=1)=>{const i=pos.length/3;pos.push(x-OX,y,z-OZ);col.push(...pal[k].map(n=>Math.min(1,n*s)));return i;};
 const tri=(a,b,c)=>idx.push(a,b,c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 const q=(a,b,c,d,k,t=.98)=>quad(vtx(a,k,t),vtx(b,k,t*.95),vtx(c,k,t*1.02),vtx(d,k,t));
 const Q=(a,b,c,d,k,t=.98)=>q(lx(...a),lx(...b),lx(...c),lx(...d),k,t);
 const block=(u,v,w,d)=>{const [x,z]=courtWorld(u,v);solids.push({x,z,w,d,yaw:A.rotation});};
 const mark=k=>{ranges[k]=[idx.length/3,0];};
 const stop=k=>{ranges[k][1]=idx.length/3-ranges[k][0];};
 const foot=(u,v,d=.055)=>{const hh=land(u,v);contacts.push([u,hh-d,v]);return [u,hh-d,v];};
 function box(u,y,v,w,h,d,k,t=1){
  for(const face of [[[1,1,1],[-1,1,1],[-1,1,-1],[1,1,-1]],[[1,-1,1],[1,1,1],[1,1,-1],[1,-1,-1]],
   [[-1,-1,-1],[-1,1,-1],[-1,1,1],[-1,-1,1]],[[-1,-1,1],[-1,1,1],[1,1,1],[1,-1,1]],
   [[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,-1]],[[-1,-1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]]]){
   const s=face.map(([a,b,c])=>[u+a*w/2,y+b*h/2,v+c*d/2]);Q(...s,k,t*(.87+.12*r()));
  }
 }
 function rod(a,b,ra,rb,k,n=6,t=1,cap=true){
  const d=b.map((v,i)=>v-a[i]),ln=Math.hypot(...d);if(ln<.000001)return;
  const u=d.map(n=>n/ln),cross=([a,b,c],[v,w,x])=>[b*x-c*w,c*v-a*x,a*w-b*v],e=cross(u,Math.abs(u[1])>.8?[1,0,0]:[0,1,0]),
   l=Math.hypot(...e),vx=e.map(i=>i/l),vy=cross(u,vx);
  const ring=(p,r)=>Array.from({length:n},(_,i)=>{const m=TAU*i/n;return p.map((v,k)=>v+r*(vx[k]*Math.cos(m)+vy[k]*Math.sin(m)));});
  const m=ring(a,ra),p=ring(b,rb);
  for(let i=0;i<n;i++){let j=(i+1)%n;Q(m[i],m[j],p[j],p[i],k,t*(.8+.19*Math.sin(i*1.017+.6)**2));}
  if(cap)for(let i=1;i<n-1;i++)tri(vtx(lx(...p[0]),k,t),vtx(lx(...p[i]),k,t),vtx(lx(...p[i+1]),k,t));
 }
 mark('threshold');
 // Solid hand-laid brick incline from dry ground into the existing closed door
 // sill. Physics samples the corresponding incline and leaves the stall wall.
 const cross=[0,.12,.24,.38,.52,.64,.76,.88,1];
 const groundP=(a,v)=>{const [x,z]=courtWorld(a,v);return ground(x,z);};
 const topP=(a,z,u)=>mix(groundP(a,z),rampTop(a,z,ground),smooth(0,.21,Math.min(u-ramp.u0,ramp.u1-u)));
 let last=null;
 for(let row=0;row<=24;row++){
  const z=mix(ramp.z0,ramp.z1,row/24),line=cross.map((a,i)=>{
   const u=mix(ramp.u0,ramp.u1,a),h=topP(u,z,u);
   return vtx(lx(u,h,z),['brick2','brick','brick','lime','brick2','brick','brick','brick2','brick2'][i],.77+.21*r());
  });if(last)for(let i=1;i<line.length;i++)quad(last[i-1],last[i],line[i],line[i-1]);last=line;
 }
 for(let n=0;n<11;n++)for(let j=0;j<7;j++){
  const z=ramp.z0+.087+n*.165,u=ramp.u0+.22+j*.215+.013*(n%2),h=topP(u,z,u)+.003;
  const q0=.0035+.002*r();Q([u-.102,h,z-q0],[u+.102,h,z-q0],[u+.102,h,z+q0],[u-.102,h,z+q0],'lime',.79);
 }
 stop('threshold');mark('porch');
 const y=A.fy,dry=(u,z)=>Math.max(A.fy,land(u,z));
 // The original small roof remains. Independent timber canopy overlaps its
 // eave at a higher seam, preserving the head clearance and staff door.
 for(const u of [-3.16,3.18])for(const z of [4.45,7.38]){
  const base=foot(u,z,.102),exit=y+(z<6?2.60:2.35),top=y+.145;
  box(u,(base[1]+top)/2,z,.32,top-base[1],.30,'brick2');
  rod([u,top-.072,z],[u+.013,exit,z],.082,.066,'timber',7,1);
  for(const off of [0,.035,.067])rod([u,y+1.94+off,z],[u,y+1.963+off,z],.091,.088,'rope',8);
  rod([u,y+1.92,z],[u+(u>0?-.58:.58),exit-.07,z],.042,.037,'timber2',5);
  block(u,z,.33,.31);
 }
 const roofY=z=>y+2.755-(z-4.13)*.097-.02*(z-4.13)**2/7;
 for(const z of [4.31,4.84,5.52,6.18,6.80,7.43]){
  const cap=roofY(z)-.072;rod([-3.42,cap,z],[3.42,cap,z],.043,.043,'bamboo',6);
 }
 for(const u of [-3.22,-1.62,-.04,1.61,3.2])rod([u,roofY(4.15)-.11,4.11],[u,roofY(7.68)-.08,7.70],.062,.046,'timber',6);
 for(let j=0;j<58;j++){
  const u=-3.42+.118*j,wig=(r()-.5)*.092;
  const p=(t,z,h=0)=>[u+t,roofY(z)+h,z];for(const [a,b,c,d] of [[0,.053,0,.031],[.053,.118,.031,0]]){
   Q(p(a,4.09,c),p(b,4.09,d),p(b,7.74+wig,d),p(a,7.74+wig,c),j>40&&j<48?'patch':j%9?'roof':'rust',.82+.14*r());
  }
 }
 // A left-side split woven sun break, roof lashings, and a water jar
 // leave the center open as the lane-facing rest area.
 for(const u of [-3.10,3.14])for(const z of [4.58,7.27])
  for(let k=0;k<3;k++)rod([u-.09,y+2.253+.038*k,z],[u+.11,y+2.302+.038*k,z+.017],.014,.014,'rope',5);
 for(const h of [.25,.62,.98,1.16])
   rod([-3.135,y+h,5.04],[-3.135,y+h,7.13],.037,.031,'bamboo',6);
 for(let i=0;i<17;i++){
  const z=5.07+i*.124,t=i%3?'bamboo':'timber';
  rod([-3.143,y+.33,z],[-3.144,y+1.16,z+.015*Math.sin(i*1.12)],.018,.015,t,5);
 }
 block(-3.14,6.08,.12,2.13);
 function bench(u,z,w,d,h,k='timber'){
  const yy=dry(u,z)+h;
  for(const dx of [-.43,.43])for(const dz of [-.40,.40]){
   const x=u+dx*w,v=z+dz*d;rod(foot(x,v,.049),[x,yy-.044,v],.045,.039,'timber2',5);
  }
  for(let i=0;i<6;i++)box(u,yy-.026,z+d*((i+.5)/6-.5),w,.057,d/6-.004,i%3?k:'timber2');
  block(u,z,w,d);return yy;
 }
 const seat=bench(-2.71,6.46,.67,1.74,.46);
 for(let i=0;i<3;i++)box(-2.70,seat+.044,6.73+i*.21,.52,.043,.186,i===1?'paint':'timber');
 const counter=bench(1.60,5.72,1.83,.68,.80,'paint');
 box(1.59,counter-.35,6.057,1.74,.54,.045,'darkPaint');
 for(let j=0;j<7;j++)box(.82+j*.247,counter-.32,6.081,.032,.50,.026,'paint');
 const rack=bench(2.53,8.48,1.43,.77,.54);
 stop('porch');mark('objects');
 // Small turned surfaces: kettle, cup rims, water jar, wheel hubs.
 function turned(u,y,z,levels,k,n=12,open=false){
  let last=null;
  for(const [h,r] of levels){
   const q0=Array.from({length:n},(_,i)=>[u+r*Math.cos(TAU*i/n),y+h,z+r*Math.sin(TAU*i/n)]);
   if(last)for(let i=0;i<n;i++)Q(last[i],last[(i+1)%n],q0[(i+1)%n],q0[i],k,.91+.10*Math.sin(i*.67)**2);
   last=q0;
  }if(!open)for(let i=1;i<n-1;i++)tri(vtx(lx(...last[0]),k),vtx(lx(...last[i]),k),vtx(lx(...last[i+1]),k));
 }
 turned(1.38,counter+.01,5.62,[[0,.105],[.043,.168],[.151,.167],[.204,.112],[.247,.084],[.259,.066]],'steel',16);
 rod([1.53,counter+.14,5.63],[1.61,counter+.216,5.645],.049,.034,'steel',7);
 rod([1.61,counter+.216,5.645],[1.647,counter+.270,5.649],.034,.023,'steel',6);
 for(let j=0;j<10;j++){
  const a=j*.27,b=a+.27;
  rod([1.37-.129*Math.cos(a),counter+.222+.12*Math.sin(a),5.63],
   [1.37-.129*Math.cos(b),counter+.222+.12*Math.sin(b),5.63],.013,.013,'black',5,1,false);
 }
 for(const [u,z] of [[2.06,5.56],[2.21,5.66],[2.09,5.79],[.90,5.72]]){
  turned(u,counter+.015,z,[[0,.031],[.024,.036],[.069,.044],[.076,.042],[.070,.037],[.029,.029]],'glaze',10,true);
  turned(u,counter+.014,z,[[0,.053],[.007,.058],[.013,.051]],'clay',11);
 }
 for(let n=0;n<15;n++){
  const w=.03+.83*r(),u=.80+w,z=5.86+.15*r();
  const h=counter+.019;Q([u,h,z],[u+.022,h,z],[u+.030,h,z+.016],[u+.011,h,z+.022],n%3?'amber':'brick',.93);
 }
 const jarY=dry(-2.67,4.45)+.115;
 box(-2.67,jarY-.057,4.45,.56,.115,.55,'brick');
 turned(-2.67,jarY,4.45,[[0,.145],[.075,.234],[.249,.247],[.346,.182],[.393,.121],[.405,.132],[.410,.110],[.374,.101]],'earthen',15,true);
 block(-2.67,4.45,.55,.55);
 // Wheel truing stand, untyred spare wheel, hand pump and tools on the dry rack.
 const y0=dry(2.50,8.68);
 for(const z of [8.94,9.63])box(2.48,y0+.068,z,1.15,.136,.091,'timber');
 for(const u of [2.13,2.83]){
  for(const z of [8.88,9.66])rod(foot(u,z,.045),[u,y0+.48,z],.036,.029,'timber2',5);
  rod([u,y0+.48,8.88],[u,y0+.48,9.66],.030,.029,'timber',6);
 }
 const W=(u,v,yy,R)=>{
  for(let j=0;j<34;j++){
   const a=j*TAU/34,b=(j+1)*TAU/34;
   rod([u,yy+R*Math.sin(a),v+R*Math.cos(a)],[u,yy+R*Math.sin(b),v+R*Math.cos(b)],.022,.022,'rim',5,1,false);
  }
  rod([u-.135,yy,v],[u+.135,yy,v],.036,.034,'black',7);
  for(let j=0;j<19;j++){
   const a=j*TAU/19;
   rod([u+.023*(j%2?1:-1),yy,v],[u,yy+R*.97*Math.sin(a),v+R*.97*Math.cos(a)],.005,.004,'steel',3,1,false);
  }
 };
 rod([2.132,y0+.48,9.27],[2.372,y0+.68,9.27],.037,.029,'timber2',6);
 rod([2.828,y0+.48,9.27],[2.608,y0+.68,9.27],.037,.029,'timber2',6);
 W(2.49,9.27,y0+.68,.349);W(2.80,8.64,rack+.317,.318);
 for(const v of [8.45,8.83])box(2.80,rack+.018,v,.12,.041,.085,'timber');
 rod([2.16,rack+.043,8.34],[1.99,rack+.055,8.75],.036,.029,'paint',7);
 rod([1.99,rack+.055,8.75],[1.92,rack+.057,8.94],.014,.015,'steel',6);
 rod([1.81,rack+.057,8.92],[2.02,rack+.057,8.98],.023,.023,'black',7);
 for(let i=0;i<5;i++)rod([2.65+i*.049,rack+.027,8.32],[2.77+i*.041,rack+.026,8.57],.008+.001*i,.007,'steel',5);
 block(2.49,9.29,1.25,.98);
 stop('objects');mark('courtyard');
 // Short loose brick steps and grass only outside the wear and safe route.
 for(const [u,z,N] of [[-4.02,5.15,13],[-3.90,8.70,14],[3.76,5.38,13],[3.86,8.22,9],[-2.98,10.78,9]]){
  for(let i=0;i<N;i++){
   const xx=u+.86*(r()-.5),zz=z+.89*(r()-.5),g=land(xx,zz);
   if(sample(...courtWorld(xx,zz)).roadDistance<.82)continue;
   if(i%4===0)box(xx,g+.014,zz,.182,.043,.106,i%3?'brick':'clay',.91);
   for(let j=0;j<5;j++){
    const a=j*2.39996+r()*.54,dx=Math.cos(a),dz=Math.sin(a),h=.105+.22*r(),len=.078+.17*r(),w=.011+.013*r(),b=[xx,g-.015,zz],
     p1=[xx+dx*.45*len-dz*w*.52,g+h*.68,zz+dz*.45*len+dx*w*.52],
     p2=[xx+dx*.45*len+dz*w*.52,g+h*.68,zz+dz*.45*len-dx*w*.52],
     k=j===2?'green':'leaf';
    Q([xx-dz*w,b[1],zz+dx*w],[xx+dz*w,b[1],zz-dx*w],p2,p1,k,.87);
    tri(vtx(lx(...p1),k,.92),vtx(lx(...p2),k,1),vtx(lx(xx+dx*len,g+h,zz+dz*len),k));
   }
  }
 }
 stop('courtyard');return {pos,col,idx,solids,contacts,ranges,floor:(x,z,y)=>courtFloor(ground,x,z,y)};
}
export function southwestCourtMesh(T,a){
 if(!a)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(a.col,3));g.setIndex(a.idx);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name='Southwest tea-and-cycle court';mesh.castShadow=mesh.receiveShadow=true;
 return {mesh,solids:a.solids,floor:a.floor,refresh(){},dispose(){g.dispose();m.dispose();}};
}
