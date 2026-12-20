// The open southeast approach to the original South Cut footbridge. Side/along coordinates
// follow the road, not world axes. This is an authored habitat, not a species survey.
export const VERGE_TILE='13,31', BANK_BRIDGE='bridge-local-ns-2-south-cut-156';
const OX=3250,OZ=7750,TAU=Math.PI*2;
export const bankPoint=(b,s,a)=>[b.x+b.uz*s+b.ux*a,b.z-b.ux*s+b.uz*a];
export const trackAt=s=>24.1-.70*s+.84*Math.sin(.36*s);
function rand(){let k=0xC057CB;return()=>((k=(Math.imul(1664525,k)+1013904223)>>>0)/2**32);}
const linear=x=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const cols=Object.fromEntries(Object.entries({
 clay:[123,107,81],wet:[94,87,65],lint:[152,132,90],greenClay:[126,134,88],
 stem:[91,124,67],shoot:[116,146,78],leaf:[72,123,70],leaf2:[92,139,81],
 midrib:[136,159,99],sedge:[106,128,64],reed:[137,146,79],straw:[164,145,95],
 litter:[130,112,79]
}).map(([k,c])=>[k,c.map(linear)]));
export function southBankData(bridge,surface,water=.6){
 if(bridge?.id!==BANK_BRIDGE)return null;
 const rng=rand(),pos=[],col=[],idx=[],roots=[],ranges={},groups={};let layer;
 const begin=k=>{layer=k;ranges[k]=[idx.length,0];};
 const finish=()=>{ranges[layer][1]=idx.length-ranges[layer][0];};
 const v=(p,k,f=1)=>{const n=pos.length/3;pos.push(p[0]-OX,p[1],p[2]-OZ);col.push(...cols[k].map(x=>Math.min(1,x*f)));return n;};
 const tri=(a,b,c)=>idx.push(a,b,c),quad=(a,b,c,d)=>{tri(a,c,b);tri(b,c,d);};
 const at=(s,a)=>bankPoint(bridge,s,a);
 const sample=(x,z)=>{const y=surface(x,z);if(!Number.isFinite(y))throw Error('Verge outside terrain tile');return y;};
 
 const root=(s,a,type)=>{
  const [x,z]=at(s,a),y=sample(x,z);if(y<water+.022||Math.abs(a-trackAt(s))<1.36||s<3.65)return null;
  const p=[x,y-.016,z];roots.push({type,s,a,p});return p;
 };
 // Slices of folded, arching grass blades. Taller stands follow wetter microtopography.
 begin('sedges');
 function grass(p,h,leafN,straw=false){
  for(let j=0;j<leafN;j++){
   const a=rng()*TAU,dx=Math.cos(a),dz=Math.sin(a),l=h*(.62+.50*rng()),w=(.014+.020*rng())*(1+.5*h),lean=l*(.27+.65*rng());
   const xf=(t,side,rise)=>[p[0]+.06*dx+lean*t*t*dx-w*side*dz,p[1]+l*rise,p[2]+.06*dz+lean*t*t*dz+w*side*dx];
   const k=straw||rng()<.13?'straw':rng()<.57?'sedge':'reed',c=.70+.22*rng(),A=v(xf(0,-.42,0),k,c),B=v(xf(0,.42,0),k,c*.91),
     C=v(xf(.55,-.70,.69),k,c*1.11),D=v(xf(.55,.70,.69),k,c*1.25),E=v(xf(1,0,.75+.25*rng()),k,c*1.29);
   quad(A,B,C,D);tri(C,D,E);
  }
 }
 for(const [s0,a0,ls,la,n,H] of [[4.6,12.3,2.4,2.8,21,.57],[8.7,10.8,4.1,2.3,35,.79],[14.5,10.8,2.9,1.7,22,.62],[20,10.2,2.9,2.1,21,.68],[6.7,18.9,2.7,2.5,24,.38],[13,20.5,3.0,2.6,24,.35],[20,15.8,2.9,2.8,22,.42],[4.2,24.6,1.0,2.1,10,.33]]){
  for(let j=0;j<n;j++){const a=rng()*TAU,r=Math.sqrt(rng()),s=s0+ls*r*Math.cos(a),along=a0+la*r*Math.sin(a),p=root(s,along,'sedge');if(p)grass(p,H*(.72+.36*rng()),5+Math.floor(6*rng()),rng()<.08);}
 }
 finish();begin('taro');
 // Distinct stalk per shield-shaped leaf; veins radiate from an interior attachment,
 // not a flat leaf card. The heel lobes turn back and the long central tip droops.
 const rim=[[-.09,-.26],[-.22,-.33],[-.41,-.17],[-.50,.09],[-.47,.32],[-.34,.59],[-.19,.81],[0,1],[.20,.80],[.34,.60],[.46,.34],[.49,.09],[.40,-.17],[.23,-.33],[.10,-.27],[0,-.10]];
 function taro(p,h,count){
  const baseAngle=rng()*TAU;
  for(let j=0;j<count;j++){
   const a=baseAngle+j*2.39996+.35*rng(),dx=Math.cos(a),dz=Math.sin(a),l=h*(.48+.32*rng()),w=l*(.70+.14*rng()),up=h*(.65+.32*rng());
   const tip=[p[0]+dx*.27*up,p[1]+up,p[2]+dz*.27*up],half=.014*up;
   const side=(P,k,r)=>[P[0]+r*Math.cos(k*TAU/4),P[1],P[2]+r*Math.sin(k*TAU/4)];
   const stemA=[],stemB=[];for(let k=0;k<4;k++){stemA.push(v(side(p,k,half*1.65),'stem',.71));stemB.push(v(side(tip,k,half),'shoot',.90));}
   for(let k=0;k<4;k++)quad(stemA[k],stemA[(k+1)%4],stemB[k],stemB[(k+1)%4]);
   const point=(u,t)=>[tip[0]+dx*l*t-dz*w*u,tip[1]+l*(.19*Math.sin(2.9*t)-.36*t*t-.24*u*u+.08*Math.abs(u)),tip[2]+dz*l*t+dx*w*u];
   const k=rng()<.42?'leaf':'leaf2',tint=.82+.24*rng(),center=v(tip,k,tint*.88);
   const mid=rim.map(([u,t],i)=>{const q=point(u*.53,t*.53);q[1]+=.042*l;return v(q,k,tint*(1.05+.055*Math.cos(i*.53)));});
   const sides=rim.map(([u,t],i)=>v(point(u,t),k,tint*(.93+.09*Math.sin(i*.94))));
   for(let i=0;i<sides.length;i++){const n=(i+1)%sides.length;tri(center,mid[n],mid[i]);quad(mid[n],mid[i],sides[n],sides[i]);}
   for(const [u,t] of [[0,.94],[-.31,.54],[.34,.50],[-.38,.19],[.38,.17],[-.30,-.16],[.30,-.18]]){
    // vein joins the same fan triangle fan surface; no detached stripe at tips
    const edge=rim.reduce((prev,x)=>Math.hypot(u-x[0],t-x[1])<Math.hypot(u-prev[0],t-prev[1])?x:prev,rim[0]);
    const small=.006*l;
    const ep=point(edge[0]*.53,edge[1]*.53);ep[1]+=.042*l+.003;
    const mi=v(ep,'midrib',tint*.76);tri(v([tip[0]-dz*small,tip[1]+.004,tip[2]+dx*small],'midrib',tint*.82),mi,v([tip[0]+dz*small,tip[1]+.004,tip[2]-dx*small],'midrib',tint*.82));
   }
  }
 }
 for(const [s0,a0,num] of [[5.1,14.7,4],[9,13.2,5],[12.1,14.4,4],[17.3,13.5,4],[19.2,18.2,3]]){
  for(let j=0;j<num;j++){const a=j*2.39996,r=j===0?0:.50+.62*rng(),p=root(s0+r*Math.cos(a),a0+r*Math.sin(a),'taro');if(p)taro(p,.70+.32*rng(),4+Math.floor(3*rng()));}
 }
 finish();groups.triangles=idx.length/3;
 return {pos,col,idx,roots,ranges,groups};
}
export function southBankMesh(T,art){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(art.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(art.col,3));g.setIndex(art.idx);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name='South Cut wet-season verge';mesh.receiveShadow=true;
 return {mesh,solids:[],refresh(){},dispose(){g.dispose();m.dispose();}};
}

// A continuous mask on the *terrain*, not a second raised strip. Its boundary cannot
// produce geometry seams or intersect the bridge's shoulder at shallow camera angles.
// The portable bake and the local tile shader use the same analytic mask and core tone.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function bankSoilMask(s,a){
 const w=.84+.12*Math.sin(s*1.12)+.12*Math.sin(s*.47+1.7);
 const edge=Math.abs(a-trackAt(s)+.12*Math.sin(s*2.13+.41*a));
 const line=smooth(2.78,4.9,s)*(1-smooth(16.9,19.5,s))*(1-smooth(w*.25,w+.42,edge));
 const r=((a-10.65-.38*Math.sin(s*.53))*.70)**2+((s-10.8)*.135)**2;
 return Math.max(line*.73,(1-smooth(.20,1.8,r))*.51);
}
const soilBase=[129,114,86];
export function bankSoilColor(b,x,z,c){
 const dx=x-b.x,dz=z-b.z,s=dx*b.uz-dz*b.ux,a=dx*b.ux+dz*b.uz;
 const m=bankSoilMask(s,a),grain=.99+.025*Math.sin(a*8+s*3);
 return c.map((v,i)=>Math.round(v+(soilBase[i]*grain-v)*m));
}
export function bankSoilMaterial(base,b){
 const mat=base.clone(),prior=base.onBeforeCompile.bind(base),amount={value:1};
 mat.userData.southCutAmount=amount;mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'|south-cut-ground-v2';
 mat.onBeforeCompile=(shader,renderer)=>{prior(shader,renderer);shader.uniforms.southCutAmount=amount;
  shader.fragmentShader='uniform float southCutAmount;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 delta=q-vec2(${b.x.toFixed(8)},${b.z.toFixed(8)});
    float side=dot(delta,vec2(${b.uz.toFixed(9)},${(-b.ux).toFixed(9)})),along=dot(delta,vec2(${b.ux.toFixed(9)},${b.uz.toFixed(9)}));
    float sw=.84+.12*sin(side*1.12)+.12*sin(side*.47+1.7);
    float ed=abs(along-(24.1-.70*side+.84*sin(.36*side))+.12*sin(side*2.13+.41*along));
    float line=smoothstep(2.78,4.9,side)*(1.-smoothstep(16.9,19.5,side))*(1.-smoothstep(sw*.25,sw+.42,ed));
    vec2 rr=vec2((along-10.65-.38*sin(side*.53))*.70,(side-10.8)*.135);
    float scWet=(1.-smoothstep(.20,1.8,dot(rr,rr)))*.51;
    float mask=max(line*.73,scWet)*southCutAmount;
    vec3 clay=vec3(.2195,.1683,.0931)*(1.+v*.90+(sm.r-.5)*.25);
    diffuseColor.rgb=mix(diffuseColor.rgb,clay,clamp(mask*(.88+.34*md.g),0.,1.));
    roughnessFactor=mix(roughnessFactor,.64,scWet*southCutAmount);`);
 };
 return mat;
}
