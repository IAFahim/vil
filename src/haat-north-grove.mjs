import * as T from 'three';

export const GROVE_TILE='27,7';
export const HOMESTEAD=Object.freeze({x:6862.1,z:1945.7,yaw:-.25});
const rad=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const route=[[6893.1,1957.5],[6890.6,1957.67],[6888.15,1958.41],[6886.76,1959.72],[6886.6,1961.77],[6886.6,1969.92]];
const distance=(x,z,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v)));return rad([x,z],[a[0]+u*t,a[1]+v*t]);};
export function approachClearance(x,z){
 return Math.min(...route.slice(1).map((p,i)=>distance(x,z,route[i],p)));
}
const H=HOMESTEAD,OX=6750,OZ=1750;
const sheltered=[ [6874,1954.1,7.1,2.7],[6881.1,1953.2,6.4,2.45],[6871,1946.4,8.6,3.4],
 [6885.6,1944.0,5.6,2.3],[6904.5,1953.2,7.0,2.75],[6910.4,1958.1,5.5,2.25],[6857.7,1952.1,5.8,2.45]];
const bamboo=[[6876.5,1958.4,5.1],[6878.9,1957.1,5.75],[6873.2,1957.9,4.65],[6900.3,1955.8,4.8],[6902,1960.2,5.85],[6907.6,1961.3,5.25],[6859.3,1955.8,4.6],[6865.6,1953.9,4.75]];
const fronds=[[6867.3,1963.7],[6870,1963.6],[6872.1,1964.2],[6874.8,1963.0],[6875.6,1961.5],[6877.1,1963.6],[6878,1964.1],[6881.6,1963.6],[6890.7,1963.6],[6900.1,1963.8],[6902.6,1963.9],[6904.8,1962.6],[6908.5,1963.3]];
const seed=(s)=>()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const tau=Math.PI*2;

export function groveData(ground,sample,siteProps=[],houseOnly=false){
 const wood={p:[],c:[]},leaf={p:[],c:[]},colliders=[],roots=[];
 const rand=seed(457089),palette=[[64,88,44],[82,104,46],[93,116,53],[49,75,43],[108,126,57],[59,94,52]].map(hex=>new T.Color().setRGB(...hex.map(x=>x/255),T.SRGBColorSpace));
 const bark=new T.Color(0x756146),culm=new T.Color(0x69794a),old=new T.Color(0x87906a),stone=new T.Color(0x927c5c);
 function emit(m,a,b,c,sh,k=1){for(const v of [a,b,c]){m.p.push(v[0]-OX,v[1],v[2]-OZ);m.c.push(sh.r*k,sh.g*k,sh.b*k);}}
 const q=(m,a,b,c,d,sh,k=1)=>{emit(m,a,b,c,sh,k);emit(m,a,c,d,sh,k);};
 function tube(a,b,r0,r1,sh,n=5,show=true,cap=true){
  if(!show){for(let i=0;i<n;i++)rand();return;}
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize(),u=dir.clone().cross(new T.Vector3(1,.03,0)).normalize(),v=dir.clone().cross(u);
  const ring=(P,r,i)=>{const t=i*tau/n;return P.map((x,j)=>x+r*(u.getComponent(j)*Math.cos(t)+v.getComponent(j)*Math.sin(t)));};
  for(let i=0;i<n;i++)q(wood,ring(a,r0,i),ring(b,r1,i),ring(b,r1,i+1),ring(a,r0,i+1),sh,.79+.19*rand());
  if(cap)for(let i=1;i<n-1;i++)emit(wood,ring(b,r1,0),ring(b,r1,i),ring(b,r1,i+1),sh,.95);
 }
 function blade(a,theta,len,width,rise,sh,k,show=true){
  if(!show)return;
  const dx=Math.cos(theta),dz=Math.sin(theta),s=(t,o,y)=>[a[0]+len*t*dx-o*dz,a[1]+rise*t+y,a[2]+len*t*dz+o*dx],
   b=s(.46,width,0),c=s(.46,-width,0),mid=s(.52,0,len*.10),tip=s(1,0,-len*.07);
  emit(leaf,a,b,mid,sh,k*.88);emit(leaf,a,mid,c,sh,k);emit(leaf,b,tip,mid,sh,k*.96);emit(leaf,mid,tip,c,sh,k*1.08);
 }
 const clear=(x,z,r,minWater=.55)=>{
  const s=sample(x,z);
  return s.roadDistance>r+.25&&s.waterDistance>r+minWater&&approachClearance(x,z)>r+1.15&&
   Math.hypot(x-6884.1,z-1960.42)>r+1.85&&Math.hypot(x-H.x,z-H.z)>r+5.5&&
   siteProps.every(f=>Math.hypot(x-f.x,z-f.z)>r+Math.min(2.8,(f.width??.8)/2));
 };
 if(!houseOnly)for(let j=0;j<sheltered.length;j++){
  const [x,z,h,r]=sheltered[j];if(!clear(x,z,.36)){continue;}
  const g=ground(x,z),base=[x,g-.055,z],jog=[x+.15*(j%2?1:-1),g+h*.45,z+.15];
  roots.push({kind:'canopy',x,z,y:base[1],ground:g});tube(base,jog,.27,.16,bark,7);
  tube(jog,[x-.15,g+h*.94,z-.17],.16,.048,bark,7);
  for(let i=0;i<6;i++){
   const t=i*2.399963+j*.85,spread=r*(.52+rand()*.23),bx=x+Math.cos(t)*spread,bz=z+Math.sin(t)*spread,by=g+h*(.68+.22*rand());
   tube(lerp(base,jog,.87+Math.min(i,1)*.13),[bx,by,bz],.088,.031,bark,5);
   for(let spray=0;spray<4;spray++){
    const a=t+spray*1.91,ca=Math.cos(a),sa=Math.sin(a),d=r*(.19+rand()*.20),c=[bx+ca*d,by+(.11+rand()*.49)*r,bz+sa*d];
    if(spray<3)tube([bx,by,bz],c,.028,.008,bark,4);
    for(let l=0;l<13;l++){
     const w=a+2.399963*l+(rand()-.5)*.81,jitter=r*(.2+rand()*.27),p=[c[0]+Math.cos(w)*jitter*.70,c[1]+(rand()-.43)*r*.57,c[2]+Math.sin(w)*jitter*.70],
       sh=palette[(i+spray+Math.floor(rand()*3))%palette.length];
     blade(p,w,r*(.17+rand()*.33),r*(.035+rand()*.057),(rand()-.24)*r*.28,sh,.72+rand()*.46);
    }
   }
  }
  for(let i=0;i<9;i++){const t=tau*i/9,r0=.47+rand()*.2,bx=x+Math.cos(t)*r0,bz=z+Math.sin(t)*r0;
   tube([x,g+.13,z],[bx,ground(bx,bz)-.025,bz],.07,.009,bark,4);}
  colliders.push({x,z,w:.55,d:.55,yaw:0});
 }
 if(!houseOnly)for(let j=0;j<bamboo.length;j++){
  const [x,z,h]=bamboo[j];if(!clear(x,z,.7))continue;
  for(let i=0;i<6;i++){
   const t=i*2.399963+j,sp=.18+rand()*.40,xx=x+Math.cos(t)*sp,zz=z+Math.sin(t)*sp,L=h*(.73+rand()*.33),g=ground(xx,zz),
    a=[xx,g-.035,zz],b=[xx+Math.cos(t)*L*.10,g+L*.66,zz+Math.sin(t)*L*.10],c=[xx+Math.cos(t)*L*.28,g+L,zz+Math.sin(t)*L*.28],w=.030+rand()*.021;
   roots.push({kind:'bamboo',x:xx,z:zz,y:a[1],ground:g});tube(a,b,w,w*.75,culm,5);tube(b,c,w*.75,.012,old,5);
   for(let k=0;k<5;k++){
    const p=lerp(a,b,(k+1)/6);tube([p[0],p[1]-.013,p[2]],[p[0],p[1]+.015,p[2]],w*1.10,w*1.09,old,5,k===2,false);
   }
   for(let k=0;k<5;k++){
    const P=lerp(b,c,.10+.19*k),q0=k*2.399963+t,r0=.34+rand()*.74,Q=[P[0]+Math.cos(q0)*r0,P[1]-.02+rand()*.2,P[2]+Math.sin(q0)*r0];
    tube(P,Q,.012,.004,culm,4,k!==2,false);
    for(let l=0;l<7;l++){const f=(l+2)/8,p=lerp(P,Q,f),s=q0+(l%2?1:-1)*(.48+.43*rand());blade(p,s,.16+rand()*.52,.031+rand()*.034,(rand()-.45)*.24,palette[(j+k)%4],.85+rand()*.34,k!==2&&l<6);}
   }
  }
  colliders.push({x,z,w:1.05,d:.86,yaw:0});
 }
 if(!houseOnly)for(let i=0;i<84;i++){
  const [x,z]=fronds[i%fronds.length].map((v,j)=>v+(rand()-.50)*(j===0?2.2:2.8));
  if(!clear(x,z,.56,.30))continue;
  const g=ground(x,z),s=.31+rand()*.47,shade=palette[i%palette.length];
  roots.push({kind:'understory',x,z,y:g-.022,ground:g});
  for(let j=0;j<7;j++){
   const t=j*2.399963+i,sp=s*(.24+.42*rand()),r=.052+rand()*.07,a=[x,g-.022,z],
    b=[x+Math.cos(t)*sp,g+s*(.57+rand()*.38),z+Math.sin(t)*sp];
   tube(a,b,.014,.007,culm,4,j<5,false);
   for(let m=0;m<3;m++){
    const p=lerp(a,b,.42+.24*m);
    for(const k of [-1,1])blade(p,t+k*.78,s*(.39+.25*rand()),r*(1-m*.18),s*(rand()*.21-.09),shade,.80+rand()*.27,j<5&&m!==1);
   }
  }
 }
 function skirt(cx,cz,w,d,turn,top){
  const c=Math.cos(turn),s=Math.sin(turn);
  const corners=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>[cx+c*x+s*z,cz-s*x+c*z]);
  for(let j=0;j<4;j++){
   const a=corners[j],b=corners[(j+1)%4];
   q(wood,[a[0],ground(...a)-.05,a[1]],[b[0],ground(...b)-.05,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],stone,.67+.09*j);
  }
 }
 const houseY=ground(H.x,H.z)+.006;
 skirt(H.x,H.z,3.56,2.65,H.yaw,houseY+.02);
 colliders.push({x:H.x,z:H.z,w:7.2,d:5.4,yaw:H.yaw});
 return {wood,leaf,colliders,roots,houseY,triangles:(wood.p.length+leaf.p.length)/9};
}

const stemMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide,flatShading:true});
const leafMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide,flatShading:true});
for(const m of [stemMaterial,leafMaterial])m.userData.staticReflection=true;
export function northGrove(ground,sample,features,house,houseOnly=false){
 const detail=groveData(ground,sample,features.filter(f=>['house','workshop','tree','palm','bridge'].includes(f.kind)),houseOnly),mesh=new T.Group();
 mesh.name=houseOnly?'Haat route-prewarmed Delta do-chala':'Haat rooted north-bank garden';
 for(const [key,mat] of (houseOnly?[['wood',stemMaterial]]:[['wood',stemMaterial],['leaf',leafMaterial]])){
  const v=detail[key],g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v.p,3));g.setAttribute('color',new T.Float32BufferAttribute(v.c,3));
  g.computeVertexNormals();
  const p=new T.Mesh(g,mat);p.name='Haat grove '+key;p.castShadow=p.receiveShadow=true;mesh.add(p);
 }
 const obj=house.clone(true);obj.name='Delta four-post do-chala, IAFahim/3D verified release LOD2';
 obj.position.set(H.x-OX,detail.houseY,H.z-OZ);obj.rotation.y=H.yaw;
 obj.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;}});
 mesh.add(obj);
 return {mesh,solids:detail.colliders,refresh(){},dispose(){for(const p of mesh.children)if(p.isMesh)p.geometry.dispose();}};
}

