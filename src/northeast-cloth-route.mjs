import {noise} from './world-network.mjs';
// Original exchange frontage on existing Union Road 1; browser and GLB both use this recipe.
export const CLOTH_TILES=Object.freeze(['49,5','50,5']);
export const CLOTH_NAME='Northeast Union Road cloth exchange';
export const CLOTH_EW=Object.freeze([[12488,1420.70],[12493.2,1420.70],[12498.2,1421.10],[12504.2,1421.70],[12512.35,1421.58],[12520.4,1421.57],[12533,1421.53],[12542.35,1421.72],[12543.58,1420.18],[12545.6,1420.18],[12547.75,1420.42]]);
export const CLOTH_HOUSE=Object.freeze([[12542.35,1421.72],[12543.63,1419.28],[12543.59,1417.96]]);
export const CLOTH_CROSS=Object.freeze([[12498.2,1421.1],[12498.4,1422.76],[12499.5,1426.31],[12500.85,1429.87],[12500.78,1432.24],[12500.65,1436.10]]);
const colorTable={
  earth:[130,104,74], wear:[156,122,84], moss:[120,112,76], earthDeep:[95,73,48],
  brick:[150,91,65], brickPale:[176,118,86], grout:[121,107,86],
  bamboo:[161,132,77], poleCut:[192,157,91], node:[104,83,44], timber:[96,67,46],
  grain:[147,105,67], knot:[65,52,38], rust:[153,84,56], iron:[89,104,97],
  zinc:[119,130,125], oxide:[98,75,52], ochre:[205,166,87], cream:[206,174,123],
  madder:[142,73,66], deepRed:[108,56,51], indigo:[55,75,103], wornBlue:[85,107,123],
  cane:[178,140,81], olive:[93,113,64], leaf:[70,106,50], highLeaf:[131,151,66],
  skin:[156,144,84], sap:[130,115,61], darkLeaf:[59,85,49]
};
const linear=x=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const PALETTE=Object.fromEntries(Object.entries(colorTable).map(([k,v])=>[k,v.map(linear)]));
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const length=v=>Math.hypot(...v);
const norm=v=>{const l=length(v);return v.map(x=>x/l);};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const distance=(x,z,A,B)=>{
 const d=[B[0]-A[0],B[1]-A[1]],t=clamp(((x-A[0])*d[0]+(z-A[1])*d[1])/dot(d,d));
 return Math.hypot(x-A[0]-d[0]*t,z-A[1]-d[1]*t);
};
export const clothPathDistance=(x,z)=>Math.min(...[CLOTH_EW,CLOTH_HOUSE,CLOTH_CROSS].flatMap(row=>row.slice(1).map((p,i)=>distance(x,z,row[i],p))));
const smooth=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t);};
const earthPalettes=[[144,118,84],[164,140,102],[133,111,77],[159,133,93]].map(a=>a.map(linear));
function oval(x,z,cx,cz,rx,rz,jitter){return ((x-cx)/rx)**2+((z-cz)/rz)**2+jitter;}
export function clothSoilAt(x,z,sample){
 if(x<12484||x>12556||z<1415.4||z>1437.5)return [0,0,0,0];
 const road=sample(x,z).roadDistance;
 // The center road and sufficient shoulder buffer have identically zero coverage.
 if(!(road>.72))return [0,0,0,0];
 const warp=(noise(x*.61,z*.61,712)-.5)*.45+(noise(x*.21,z*.21,713)-.5)*.26;
 const route=clothPathDistance(x,z)+warp;
 const end=smooth(12486.2,12489.4,x);
 const trail=(1-smooth(.20,1.21,route))*end*.62;
 const yard=(1-smooth(.28,1.12,oval(x,z,12547.4,1419.91,4.74,2.78,warp*.39)))*.86;
 const seam=(1-smooth(.25,1.07,oval(x,z,12498.65,1420.38,3.57,1.61,warp*.51)))*.53;
 const face=(1-smooth(.25,1.12,oval(x,z,12501.4,1434.36,2.84,2.81,warp*.64)))*.61;
 const grit=noise(x*3.9,z*3.9,717)*.42+noise(x*.78,z*.78,718)*.58;
 const wear=smooth(.24,.80,grit);
 const tone=earthPalettes[0].map((c,i)=>mix(mix(c,earthPalettes[1][i],wear),earthPalettes[2][i],(.45-seam*.27)*smooth(.24,.84,noise(x*.40,z*.40,719))));
 const value=Math.max(trail,yard,seam,face)*smooth(.72,1.52,road);
 const weakEdge=smooth(1415.4,1416.1,z)*(1-smooth(1436.2,1437.47,z));
 const leafShadowGrain=.895+.105*noise(x*1.91,z*1.91,720);
 return [...tone.map(t=>t*leafShadowGrain),value*weakEdge];
}

function fittedSoil(tx,tz,ground,sample,segments,yOffset){
 const X=tx*250,Z=tz*250,S=250/segments,slices=Math.ceil(S/.46),d=S/slices;
 const positions=[],rgba=[],indices=[],seams=new Map(),cache=new Map();
 function P(i,j){
  const idx=i+1e5*j;
  if(cache.has(idx))return cache.get(idx);
  const u=i===segments*slices?250:i/slices*S,v=j===segments*slices?250:j/slices*S,x=X+u,z=Z+v;
  const p={u,v,x,z,rgba:clothSoilAt(x,z,sample),index:-1};
  cache.set(idx,p);return p;
 }
 function px(p){
  if(p.index>=0)return p.index;
  const y=ground(p.x,p.z);if(!Number.isFinite(y))throw Error('Unrendered soil sample in northeast crossing');
  p.index=positions.length/3;positions.push(p.u,y+yOffset,p.v);rgba.push(...p.rgba);
  if((p.u===0||p.u===250)&&p.rgba[3]>.0001)seams.set(p.z.toFixed(8),[p.x,y+yOffset,p.z,...p.rgba]);
  return p.index;
 }
 function tri(a,b,c){
  if(a.rgba[3]<.001&&b.rgba[3]<.001&&c.rgba[3]<.001)return;
  indices.push(px(a),px(b),px(c));
 }
 // Micro-triangles use the parent's same descending diagonal. A subdivided face
 // stays coplanar with the actual Float32 terrain and never becomes a ramp.
 const i0=Math.max(0,Math.floor((12484-X)/d)),i1=Math.min(segments*slices,Math.ceil((12556-X)/d));
 const j0=Math.max(0,Math.floor((1415.4-Z)/d)),j1=Math.min(segments*slices,Math.ceil((1437.5-Z)/d));
 for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
  const a=P(i,j),b=P(i+1,j),c=P(i,j+1),e=P(i+1,j+1);tri(a,c,b);tri(b,c,e);
 }
 return {positions,rgba,indices,seam:[...seams].sort((a,b)=>a[0].localeCompare(b[0])).map(([,p])=>p)};
}

export function clothRouteData(key,ground,sample,features,water=.6,{segments=32,portable=false}={}){
 if(!CLOTH_TILES.includes(key))return null;
 const [tx,tz]=key.split(',').map(Number),X=tx*250,Z=tz*250;
 const positions=[],colors=[],indices=[],solids=[],roots=[];
 const soil=fittedSoil(tx,tz,ground,sample,segments,portable?.0015:0);
 const featuresRelevant=features.filter(p=>['house','shop','teaStall','workshop','tree','palm'].includes(p.kind));
 function packed(P,ct,t=1){
  const i=positions.length/3;positions.push(P[0]-X,P[1],P[2]-Z);colors.push(...(Array.isArray(ct)?ct:PALETTE[ct]).map(v=>clamp(v*t)));return i;
 }
 function face(A,B,C,mat,t=1){
  if(length(cross(sub(B,A),sub(C,A)))<1e-8)return;
  indices.push(packed(A,mat,t),packed(B,mat,t),packed(C,mat,t));
 }
 function quad(A,B,C,D,mat,t=1){face(A,B,C,mat,t);face(A,C,D,mat,t);}
 function footing(x,z){const y=ground(x,z);if(!Number.isFinite(y))throw Error('Unrendered exchange support');return y;}
 function safe(x,z,{road=.95,path=0,feature=.6}={}){
  if(x<X+.15||x>X+249.85||z<Z+.15||z>Z+249.85)return false;
  const s=sample(x,z);
  if(!Number.isFinite(ground(x,z))||ground(x,z)<water+.45||s.waterDistance<12||s.roadDistance<road||s.bridge)return false;
  if(path&&clothPathDistance(x,z)<path)return false;
  return !featuresRelevant.some(p=>{
   const c=Math.cos(p.rotation??0),n=Math.sin(p.rotation??0),dx=x-p.x,dz=z-p.z;
   if(p.kind==='tree'||p.kind==='palm')return Math.hypot(dx,dz)<.75+feature;
   return Math.abs(c*dx-n*dz)<p.width*.5+feature&&Math.abs(n*dx+c*dz)<p.depth*.5+feature;
  });
 }
 function box(x,y,z,w,h,d,c){
  const a=[x-w/2,y-h/2,z-d/2],b=[x-w/2,y-h/2,z+d/2],e=[x+w/2,y-h/2,z-d/2],f=[x+w/2,y-h/2,z+d/2],
   aa=[a[0],y+h/2,a[2]],bb=[b[0],y+h/2,b[2]],ee=[e[0],y+h/2,e[2]],ff=[f[0],y+h/2,f[2]];
  quad(aa,bb,ff,ee,c,1.03);quad(a,aa,ee,e,c,.82);quad(f,ff,bb,b,c,.89);quad(b,bb,aa,a,c,.80);quad(e,ee,ff,f,c,.92);quad(e,f,b,a,c,.63);
 }
 function beam(A,B,w,c,n=5,cap=true){
  const along=norm(sub(B,A)),across=norm(cross(along,Math.abs(along[1])>.9?[1,0,0]:[0,1,0])),up=cross(along,across);
  const ring=P=>Array.from({length:n},(_,i)=>{
   const t=i*Math.PI*2/n;return P.map((p,k)=>p+w*.5*(Math.cos(t)*across[k]+Math.sin(t)*up[k]));
  });
  const a=ring(A),b=ring(B);
  for(let i=0;i<n;i++)quad(a[i],a[(i+1)%n],b[(i+1)%n],b[i],c,.86+.16*Math.cos(i*2.4));
  if(cap)for(let i=1;i<n-1;i++){face(a[0],a[i+1],a[i],c,.80);face(b[0],b[i],b[i+1],c,1);}
 }
 function pole(x,z,top,w=.11){
  const g=footing(x,z);
  beam([x,g-.08,z],[x,top,z],w,'bamboo',7);
  for(let y=g+.24;y<top-.04;y+=.34)beam([x,y,z],[x,y+.017,z],w+.009,'node',7,false);
  roots.push([x,g-.08,z,g,'post']);
  solids.push({x,z,w:w+.015,d:w+.015,yaw:0});
 }
 function cloth(x0,x1,z,y,drop,mat,phase){
  const height=1+Math.floor(drop*2),nx=13;
  const t=(i,j)=>{
   const u=i/nx,v=j/height,x=mix(x0,x1,u),wave=Math.sin(u*16.2+phase)*(.030+v*.03);
   return [x,y-drop*v+.044*v*Math.sin(u*7.5+phase),z+wave+.024*v*v*Math.cos(u*12.7+phase)];
  };
  for(let j=1;j<=height;j++)for(let i=1;i<=nx;i++){
   const c=(i<3||i>nx-2)?(mat==='indigo'?'wornBlue':'deepRed'):j===height&&i%3===0?'ochre':mat;
   quad(t(i-1,j-1),t(i-1,j),t(i,j),t(i,j-1),c,.96+.1*Math.sin(i*3.2));
  }
  for(let i=1;i<=nx;i++)beam(t(i-1,height),t(i,height),.012,'cream',4,false);
 }
 function rack(x,z,w,y,mat,phase){
  pole(x-w*.5,z,y+.04,.075);pole(x+w*.5,z,y+.04,.075);
  beam([x-w*.52,y,z],[x+w*.52,y,z],.055,'poleCut',6);
  beam([x-w*.48,y-.45,z],[x+w*.48,y-.45,z],.038,'node',6);
  cloth(x-w*.43,x-.035,z,y-.035,.55,mat,phase);
  cloth(x+.035,x+w*.44,z,y-.037,.46,mat==='indigo'?'madder':'indigo',phase+2);
  solids.push({x,z,w:w+.1,d:.13,yaw:0});
 }
 function plant(x,z,h,r,seed,kind){
  if(!safe(x,z,{road:1.43,path:1.11+r*.35,feature:.61}))return;
  const g=footing(x,z),n=kind==='banana'?10:7;
  for(let k=0;k<n;k++){
   const a=k*2.399+seed,j=kind==='banana'?(k<4?.45:1):(.42+(k%3)*.23),rad=r*j,
    cx=Math.cos(a),cz=Math.sin(a),base=[x+(k%3-1)*.052,g-.05,z+((k+1)%3-1)*.052];
   const y=g+h*(.29+.053*k),mid=[x+.42*rad*cx,y+.27*h,z+.42*rad*cz];
   const tip=[x+rad*cx,y+.1*h,z+rad*cz],b=[x+.23*rad*cx,y+.09*h,z+.23*rad*cz];
   beam(base,b,kind==='banana'?.034:.019,'sap',5,false);beam(b,mid,.016,'skin',4,false);
   const wid=rad*(kind==='banana'?.20:.17);
   for(const side of [-1,1]){
    const wing=[mid[0]+side*cz*wid,mid[1]-.045,mid[2]-side*cx*wid];
    face(b,mid,wing,k%3===0?'highLeaf':'leaf',side===1?1.05:.9);
    face(wing,mid,tip,k%2===0?'olive':'darkLeaf',side===1?.97:.81);
   }
  }
  roots.push([x,g-.05,z,g,kind]);solids.push({x,z,w:.24,d:.24,yaw:0});
 }
 // A small reading point on each side marks the same cloth trade, not three generic new houses.
 if(tx===49){
  if(safe(12495.3,1420.32,{road:1.3,path:0,feature:.58})){
   // Markers outside the pedestrian track and under the actual frontage.
   rack(12495.3,1419.65,1.45,footing(12495.3,1419.65)+1.41,'madder',.3);
  }
  for(const p of [[12489,1419.25,1.42,.93,.4,'banana'],[12493.2,1418.12,.75,.55,1.4,'grass'],[12485.8,1418.67,1.61,1.32,2.2,'banana'],[12497.25,1433.6,.88,.71,3.25,'grass'],[12498.1,1435.4,1.23,.8,1.11,'banana']])plant(...p);
 }else{
  const x0=12545.03,x1=12550.6,z0=1418.31,z1=1421.42;
  const floor=footing(12547.75,1420.7);const profile=z=>floor+2.60-.103*(z-z0);
  // Two warm timber frames, raised off the occupied floor, and one working side kept open.
  for(const z of [z0+.08,z1-.08])for(const x of [x0+.16,x1-.16])pole(x,z,profile(z)-.035,.115);
  for(const z of [z0+.08,z1-.08]){
   beam([x0+.04,profile(z)-.09,z],[x1-.03,profile(z)-.09,z],.12,'timber',6);
   for(const side of [-1,1]){
    const x=side<0?x0+.16:x1-.16;
    beam([x,profile(z)-.54,z],[x-side*.57,profile(z)-.096,z],.068,'bamboo');
   }
  }
  for(const x of [x0+.18,x0+1.82,x0+3.57,x1-.18])
   beam([x,profile(z0)-.035,z0],[x,profile(z1)-.035,z1],.10,'timber',6);
  const rz0=z0-.29,rz1=z1+.28;
  // Physically contiguous corrugated zinc under a continuous drip edge. Vary panels, not geometry gaps.
  const sheets=['zinc','iron','zinc','rust','oxide','rust','zinc','iron','zinc','rust','oxide','iron'];
  const lo=x0-.22,hi=x1+.22,N=48;
  const R=(i,z)=>[mix(lo,hi,i/N),profile(z)+.026*(i%4<2?1:0),z];
  for(let i=0;i<N;i++)quad(R(i,rz0),R(i,rz1),R(i+1,rz1),R(i+1,rz0),sheets[i>>2],.96+.11*Math.sin(i*2.68));
  // Each corrugation seats into a deep folded zinc return, including the rear edge.
  // The return closes the pinhole silhouette without screening the open work bay.
  for(const z of [rz0,rz1]){
   const bottom=profile(z)-.105,t=profile(z)-.032;
   for(let i=0;i<N;i++){
    const A=R(i,z),B=R(i+1,z);
    quad(A,B,[B[0],bottom,z],[A[0],bottom,z],'iron',.93+.05*Math.cos(i*2.68));
   }
   box((lo+hi)*.5,t-.041,z,hi-lo,.062,.034,'oxide');
  }
  for(const x of [lo,hi])
   quad([x,profile(rz0)+.010,rz0],[x,profile(rz1)+.010,rz1],
        [x,profile(rz1)-.068,rz1],[x,profile(rz0)-.068,rz0],'zinc',.86);
  const z=1418.80,x=12548.24,top=floor+.777;
  for(const dx of [-.87,.87])for(const dz of [-.24,.24]){
   const ix=x+dx,iz=z+dz;beam([ix,footing(ix,iz)-.045,iz],[ix,top,iz],.076,'timber',6);roots.push([ix,footing(ix,iz)-.045,iz,footing(ix,iz),'table']);
  }
  box(x,top,z,2.05,.075,.58,'grain');solids.push({x,z,w:2.1,d:.62,yaw:0});
  for(let k=0;k<5;k++){
   const u=x-.78+k*.35,Z=z+(k%2?-.068:.048),y=top+.043;
   box(u,y+.04,Z,.29,.075,.32,['indigo','madder','ochre','cream','wornBlue'][k]);
   box(u+.048,y+.083,Z-.04,.19,.021,.24,k%2?'ochre':'wornBlue');
  }
  const rackY=floor+1.91;
  // Rack is along the back, away from the public spine and from reachable front edge of table.
  rack(12547.73,1418.02,2.16,rackY,'indigo',.88);
  const side=[12550.84,1419.60],sy=footing(...side);
  for(let k=0;k<3;k++)beam([side[0],sy+k*.10,side[1]],[side[0],sy+(k+1)*.10,side[1]],.43-k*.025,'cane',12);
  solids.push({x:side[0],z:side[1],w:.47,d:.47,yaw:0});
  rack(12503.0,1434.51,2.25,footing(12503,1434.51)+1.56,'madder',1.42);
  for(const p of [[12507.45,1418.82,1.25,.75,2.6,'banana'],[12514.0,1418.7,1.33,1.06,1.9,'banana'],[12519,1419.05,.72,.57,2.77,'grass'],[12524.35,1418.94,1.37,1.12,2.13,'banana'],[12527.6,1419.57,.57,.47,1.55,'grass'],[12535.35,1418.60,1.39,.95,2.10,'banana'],[12552.5,1418.83,1.38,1.08,4.56,'banana'],[12504.13,1436.35,1.24,.92,3.4,'banana'],[12505.0,1433.98,.66,.56,1.2,'grass'],[12504.51,1437.88,1.40,1.18,.78,'banana'],[12555.7,1415.4,2.15,1.62,3.11,'banana'],[12557.28,1416.41,1.25,1.02,1.55,'grass'],[12554.26,1416.46,1.63,1.24,2.89,'banana'],[12556.01,1419.12,.88,.74,3.37,'grass'],[12552.48,1416.2,.68,.64,1.21,'grass']])plant(...p);
 }
 return {positions,colors,indices,solids,roots,soil,seam:soil.seam};
}
export function clothRouteMesh(T,a){
 if(!a?.indices.length)return null;
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a.positions,3)).setAttribute('color',new T.Float32BufferAttribute(a.colors,3)).setIndex(a.indices);
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
 material.userData.staticReflection=true;
 const cast=new T.Mesh(g,material);cast.name=CLOTH_NAME+' solid work and cloth';cast.castShadow=cast.receiveShadow=true;
 const mesh=new T.Group();mesh.name=CLOTH_NAME;mesh.add(cast);
 const s=a.soil,sg=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(s.positions,3)).setAttribute('color',new T.Float32BufferAttribute(s.rgba,4)).setIndex(s.indices);
 sg.computeVertexNormals();sg.computeBoundingBox();sg.computeBoundingSphere();
 const dirt=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.FrontSide,roughness:.96,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 dirt.userData.staticReflection=true;
 const soil=new T.Mesh(sg,dirt);soil.name=CLOTH_NAME+' worn ground';soil.castShadow=false;soil.receiveShadow=true;mesh.add(soil);
 return {mesh,cast,soil,solids:a.solids,refresh(){},dispose(){g.dispose();sg.dispose();material.dispose();dirt.dispose();}};
}
