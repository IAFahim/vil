// Two settled garden bands behind the north bank. Local invented Pirojpur scenery,
// not a surveyed village. The irregular spacing keeps the low cultivated openings.
export const BACKCOUNTRY_TILES=Object.freeze(['27,7','27,6']);
const groups=[
 // tile, center E/S, radii E/S, vegetation; the middle openings remain unplanted.
 ['27,7',6856,1923,17,13,'jbbabaaapbj'],
 ['27,7',6810,1904,26,16,'jjbajpapjbjbjj'],
 ['27,7',6772,1928,16,19,'abjpjbaba'],
 ['27,7',6820,1855,33,20,'bjjapjbjpapjbjjp'],
 ['27,7',6870,1823,22,24,'jjbapjpjabjaa'],
 ['27,7',6772,1774,15,19,'jbpbajbpj'],
 ['27,6',6802,1722,38,22,'jjbajpajjjbjpajb'],
 ['27,6',6840,1687,33,25,'bjpajjpbjbajj']
];
const sheds=[['27,7',6835,1905,.31,8.0,4.6,0x987663],['27,7',6801,1845,-.16,7.3,4.9,0x707b71]];
const tau=2*Math.PI,clamp=(t,a,b)=>Math.max(a,Math.min(b,t));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Selection is normally from the same rendered mesh as the root heights.
// Portable exports may select from browser detail while rooting on their own triangles.
export function backcountryData(key,ground,sample,features,selectionGround=ground){
 if(!BACKCOUNTRY_TILES.includes(key))return null;
 const [ix,iz]=key.split(',').map(Number),ox=ix*250,oz=iz*250;
 const xyz=[],rgb=[],roots=[],solids=[],components=[];
 let seed=(831915+ix*3571+iz*941)>>>0;
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 const tint=(base,s)=>[(base>>16&255)*s,(base>>8&255)*s,(base&255)*s];
 const tri=(a,b,c,color,gain=1)=>{const col=tint(color,gain);for(const p of [a,b,c]){xyz.push(p[0]-ox,p[1],p[2]-oz);rgb.push(...col);}};
 const quad=(a,b,c,d,col,k=1)=>{tri(a,b,c,col,k);tri(a,c,d,col,k);};
 function tube(a,b,width,tip,col,sides=5){
  const u=b.map((q,i)=>q-a[i]),m=Math.hypot(...u);if(m<.001)return;
  const axis=u.map(q=>q/m),ref=Math.abs(axis[1])>.84?[1,0,0]:[0,1,0];
  const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
  let n=cross(axis,ref);const mag=Math.hypot(...n);n=n.map(q=>q/mag);
  const v=cross(axis,n),at=(P,r,i)=>P.map((q,j)=>q+r*(Math.cos(i*tau/sides)*n[j]+Math.sin(i*tau/sides)*v[j]));
  for(let i=0;i<sides;i++)quad(at(a,width,i),at(a,width,i+1),at(b,tip,i+1),at(b,tip,i),col,.84+.21*i/sides);
 }
 function leaf(a,az,L,span,rise,dip,col,split=false){
  const c=Math.cos(az),s=Math.sin(az),p=(f,o,y)=>[a[0]+c*L*f-s*o,a[1]+y,a[2]+s*L*f+c*o];
  const base=a,end=p(1,0,dip),rib=p(.48,0,rise);
  const lo=p(.42,span,rise-.15*span),hi=p(.42,-span,rise-.15*span);
  tri(base,hi,rib,col,1.06);tri(base,rib,lo,col,.88);tri(rib,hi,end,col,1.00);tri(rib,end,lo,col,.90);
  if(split){
   const P=p(.62,0,.7*rise+.3*dip);
   tri(P,p(.63,span*.74,.54*rise),p(.83,0,.34*rise+.66*dip),col,.85);
   tri(P,p(.83,0,.34*rise+.66*dip),p(.72,-span*.63,.34*rise),col,.98);
  }
 }
 function lobe(x,y,z,rx,ry,rz,col,twist){
  const ring=(r,h,i)=>{const a=twist+i*tau/7,noise=.87+.22*rand();return [x+Math.cos(a)*rx*r*noise,y+ry*h+(rand()-.5)*ry*.21,z+Math.sin(a)*rz*r*noise];};
  const hi=Array.from({length:7},(_,i)=>ring(1,.12,i));
  const upper=Array.from({length:7},(_,i)=>ring(.57,.62,i+.52)),top=[x+rx*.12,y+ry*.82,z-rz*.11],bottom=[x,y-ry*.72,z];
  for(let i=0;i<7;i++){
   const j=(i+1)%7,k=.83+.22*rand();
   tri(bottom,hi[i],hi[j],col,.79*k);
   quad(hi[i],upper[i],upper[j],hi[j],col,.98*k);
   tri(upper[i],top,upper[j],col,1.07*k);
  }
 }
 const obstacles=features.filter(f=>f.x!=null&&f.z!=null&&['house','shop','workshop','tree','palm','dressing','bridge','district'].includes(f.kind));
 function open(x,z,r){
  if(x<ox+r+1||x>ox+249-r||z<oz+r+1||z>oz+249-r)return false;
  const q=sample(x,z),h=selectionGround(x,z);
  return Number.isFinite(h)&&h>1.20&&q.roadDistance>r+4.5&&q.waterDistance>r+5.6&&
   obstacles.every(f=>Math.hypot(x-f.x,z-f.z)>r+Math.min(6,(f.width??2)*.45)+.5)&&
   components.every(c=>Math.hypot(x-c.x,z-c.z)>r+c.space);
 }
 const treeColors=[0x425d33,0x475e36,0x566b3a,0x4b6537,0x5d6d42,0x415934];
 function plant(type,x,z,index){
  const h=ground(x,z),root=h-.035,g=[x,root,z],az=rand()*tau,col=treeColors[index%treeColors.length];
  if(type==='j'){
   const L=6.9+rand()*3.65,R=2.04+rand()*1.47,mid=[x+.20*Math.cos(az),h+L*.47,z+.20*Math.sin(az)];
   tube(g,mid,.22,.14,0x746047,6);tube(mid,[x-.15,h+L*.92,z+.08],.14,.042,0x6f5b40,5);
   for(let i=0;i<5;i++){
    const t=az+i*2.399963,dx=Math.cos(t),dz=Math.sin(t),rx=R*(.48+.29*rand()),y=h+L*(.69+.23*rand()),P=[x+dx*rx,y,z+dz*rx];
    tube(mix(g,mid,.76+.27*rand()),P,.114,.039,0x756247,5);
    lobe(P[0],P[1],P[2],R*(.53+.22*rand()),R*(.78+.16*rand()),R*(.53+.24*rand()),treeColors[(index+i)%treeColors.length],t);
    if(i%2===0)for(let j=0;j<3;j++)leaf([P[0]+dx*rx*.76,P[1]+(rand()-.4)*.75,P[2]+dz*rx*.76],t+(j-1)*.66,.71+rand()*.45,.11,.29,-.23,col);
   }
   solids.push({x,z,w:.69,d:.69,yaw:0});
  }else if(type==='p'){
   const L=8.2+rand()*5.4,dx=Math.cos(az),dz=Math.sin(az),mid=[x+.24*dx,h+L*.63,z+.24*dz],end=[x+.73*dx,h+L,z+.73*dz];
   tube(g,mid,.13,.094,0x948263,5);tube(mid,end,.094,.09,0x887554,5);
   for(let j=0;j<9;j++){
    const t=az+j*2.399963,l=1.32+rand()*.97;
    leaf(end,t,l,.22,.39,-.31,treeColors[(j+index)%treeColors.length],true);
    leaf(mix(end,[end[0]+Math.cos(t)*l,end[1]-.31,end[2]+Math.sin(t)*l],.39),t+.31,l*.63,.10,.12,-.45,col);
   }
   solids.push({x,z,w:.39,d:.39,yaw:0});
  }else if(type==='b'){
   const L=4.25+rand()*2.90;
   for(let i=0;i<5;i++){
    const t=az+i*2.399963,dx=Math.cos(t),dz=Math.sin(t),a=[x+dx*.39,h-.035,z+dz*.39],y=ground(a[0],a[2]);
    if(!Number.isFinite(y))continue;a[1]=y-.034;
    const b=[x+dx*.72,h+L*.65,z+dz*.72],P=[x+dx*(.89+.44*rand()),h+L*(.82+rand()*.25),z+dz*(.89+.41*rand())];
    roots.push({type:'culm',x:a[0],z:a[2],base:a[1],terrain:y});tube(a,b,.045,.035,0x6f7c46,4);tube(b,P,.035,.012,0x7e8950,4);
    for(let j=0;j<3;j++){
     const w=t+(j-1.1)*.72,from=mix(b,P,.32+j*.22),tip=[from[0]+Math.cos(w)*.72,from[1]+.11,from[2]+Math.sin(w)*.72];
     tube(from,tip,.015,.005,0x798653,4);
     for(let k=0;k<2;k++)leaf(mix(from,tip,(k+2)/4),w+(k-.5)*.68,.45+rand()*.32,.055+rand()*.022,.16,-.09,col);
    }
   }
   solids.push({x,z,w:.86,d:.86,yaw:0});
  }else{
   const L=1.85+rand()*1.52,end=[x+.22*Math.cos(az),h+L,z+.22*Math.sin(az)];
   tube(g,end,.083,.043,0x859853,5);
   for(let j=0;j<8;j++)leaf(end,az+j*2.399963,.67+rand()*1.05,.17+rand()*.10,.35,-.42,[0x68783a,0x59703a,0x748446][j%3],true);
  }
  roots.push({type,x,z,base:root,terrain:h});
 }
 function shed(x,z,yaw,w,d,roof){
  const c=Math.cos(yaw),s=Math.sin(yaw),y=ground(x,z),eave=y+2.65,high=eave+1.36;
  const P=(u,v,h)=>[x+c*u+s*v,h,z-s*u+c*v],u=w/2,v=d/2;
  const corners=[[-u,-v],[u,-v],[u,v],[-u,v]];
  for(let i=0;i<4;i++){
   const A=corners[i],B=corners[(i+1)%4],a=P(...A,y-.025),b=P(...B,y-.025);
   const ga=ground(a[0],a[2]),gb=ground(b[0],b[2]);
   roots.push({type:'shed',x:a[0],z:a[2],base:ga-.045,terrain:ga});
   quad([a[0],ga-.045,a[2]],[b[0],gb-.045,b[2]],P(...B,y+.22),P(...A,y+.22),0x8f7358,.89+.07*i);
   const front=i===2,lo=P(...A,y+.22),hi=P(...B,y+.22);
   tube(lo,P(...A,eave),.095,.080,0x6b5240,4);
   if(!front)quad(lo,hi,P(...B,eave),P(...A,eave),0xa18c6d,.81+.07*i);
   else{
    for(const [loX,hiX] of [[-u,-1.05],[1.11,u]])quad(P(loX,v,y+.22),P(hiX,v,y+.22),P(hiX,v,eave),P(loX,v,eave),0xa99877);
    tube(P(-1.05,v,y+.22),P(-1.05,v,eave),.098,.077,0x6f5942,4);
    tube(P(1.11,v,y+.22),P(1.11,v,eave),.098,.077,0x6f5942,4);
   }
  }
  quad(P(-u,-v,y+.22),P(u,-v,y+.22),P(u,v,y+.22),P(-u,v,y+.22),0x8b765d);
  for(const sign of [-1,1]){
   tri(P(-u,sign*v,eave),P(0,sign*v,high),P(u,sign*v,eave),0x85745b);
   for(let i=0;i<8;i++){
    const a=-v-.41+(d+.82)*i/8,b=-v-.41+(d+.82)*(i+1)/8;
    const k=.86+.17*rand();quad(P(0,a,high+.028),P(sign*(u+.49),a,eave-.17),P(sign*(u+.49),b,eave-.17),P(0,b,high+.028),roof,k);
   }
  }
  tube(P(0,-v-.43,high+.03),P(0,v+.43,high+.03),.066,.066,0x887864,5);
  solids.push({x,z,w,d,yaw});
 }
 for(const [k,x,z,yaw,w,d,roof] of sheds)if(k===key&&open(x,z,Math.hypot(w/2,d/2)+.52)){
  components.push({type:'shed',x,z,space:Math.hypot(w/2,d/2)+.52});shed(x,z,yaw,w,d,roof);
 }
 for(const [k,x,z,rx,rz,plants] of groups)if(k===key)for(let i=0;i<plants.length;i++){
  const type=plants[i],r=type==='j'?2.75:type==='p'?1.95:type==='b'?1.52:1.05;
  for(let n=0;n<10;n++){
   const a=tau*rand(),rad=Math.sqrt(rand()),px=x+Math.cos(a)*rx*rad,pz=z+Math.sin(a)*rz*rad;
   if(!open(px,pz,r))continue;
   components.push({type,x:px,z:pz,space:r});plant(type,px,pz,i+ix+iz);break;
  }
 }
 const colors=new Float32Array(rgb.length);for(let i=0;i<colors.length;i++){
  const v=clamp(rgb[i]/255,0,1);colors[i]=v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
 }
 return {position:Float32Array.from(xyz),colors,roots,components,solids,triangles:xyz.length/9};
}
let material;
export function backcountryMesh(T,data){
 if(!data?.triangles)return null;
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(data.position,3));
 geometry.setAttribute('color',new T.BufferAttribute(data.colors,3));geometry.computeVertexNormals();
 material??=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
 material.userData.staticReflection=true;
 const mesh=new T.Mesh(geometry,material);mesh.name='Haat inland orchard and work yards';mesh.castShadow=mesh.receiveShadow=true;
 return {mesh,solids:data.solids,refresh(){},dispose(){geometry.dispose();}};
}
