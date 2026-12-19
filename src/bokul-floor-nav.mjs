const CELL=1.30,R=.27,CEIL=2.05,STEP=.178,EPS=1e-8;
const inside=(x,z)=>x>-35&&x<35&&z>-57.5&&z<30;
const key=(x,z)=>((x+64)*128+z+64);
const bins=(x0,x1,z0,z1,visit)=>{
 for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)
  for(let z=Math.floor(z0/CELL);z<=Math.floor(z1/CELL);z++)visit(key(x,z));
};
const offsets=[[0,0],[R,0],[-R,0],[0,R],[0,-R],[R*.707,R*.707],[R*.707,-R*.707],[-R*.707,R*.707],[-R*.707,-R*.707]];
const levels=[.28,.72,1.10,1.53,1.94];

export function collectBokulTriangles(root,placement) {
 const out=[];
 root.updateMatrixWorld(true);
 root.traverse(obj=>{
  if(!obj.isMesh)return;
  const g=obj.geometry,p=g.attributes.position,i=g.index,e=obj.matrixWorld.elements,count=i?i.count:p.count;
  if(count%3)throw Error('Bokul: malformed mesh primitive');
  for(let k=0;k<count;k++){
   const v=i?i.getX(k):k,x=p.getX(v),y=p.getY(v),z=p.getZ(v);
   out.push(e[0]*x+e[4]*y+e[8]*z+e[12]-placement.x,
            e[1]*x+e[5]*y+e[9]*z+e[13],
            e[2]*x+e[6]*y+e[10]*z+e[14]-placement.z);
  }
 });
 return Float32Array.from(out);
}

export function makeBokulNav(vertices,ground) {
 if(vertices.length%9||typeof ground!=='function')throw TypeError('Bokul: triangle data and local ground sampler required');
 const cells=new Map(),a=new Float32Array(vertices.length),seen=new Uint32Array(vertices.length/9);
 let stamp=0,registered=0;
 for(let i=0;i<a.length;i+=9){
  const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
  const u=vertices[i+3]-x,v=vertices[i+4]-y,w=vertices[i+5]-z;
  const r=vertices[i+6]-x,s=vertices[i+7]-y,t=vertices[i+8]-z;
  if(![x,y,z,u,v,w,r,s,t].every(Number.isFinite))throw TypeError('Bokul: nonfinite vertex');
  if(Math.hypot(v*t-w*s,w*r-u*t,u*s-v*r)<EPS)continue;
  a.set([x,y,z,u,v,w,r,s,t],i);
  const l=Math.min(x,x+u,x+r),h=Math.max(x,x+u,x+r),n=Math.min(z,z+w,z+t),m=Math.max(z,z+w,z+t);
  if(h<-35||l>35||m<-57.5||n>30)continue;
  bins(l,h,n,m,k=>{let list=cells.get(k);if(!list)cells.set(k,list=[]);list.push(i);});
  registered++;
 }
 function supportCandidates(x,z,top,bottom,out) {
  const base=ground(x,z);
  if(Number.isFinite(base)&&base<=top&&base>=bottom)out.push(base);
  const c=cells.get(key(Math.floor(x/CELL),Math.floor(z/CELL)));
  if(!c)return;
  for(const i of c){
   const ux=a[i+3],uy=a[i+4],uz=a[i+5],vx=a[i+6],vy=a[i+7],vz=a[i+8];
   const ny=uz*vx-ux*vz;
   if(ny<=EPS||ny<.89*Math.hypot(uy*vz-uz*vy,ny,ux*vy-uy*vx))continue;
   const xx=x-a[i],zz=z-a[i+2],u=(zz*vx-xx*vz)/ny,v=(xx*uz-zz*ux)/ny;
   if(u<-.00001||v<-.00001||u+v>1.00001)continue;
   const h=a[i+1]+u*uy+v*vy;
   if(h<=top&&h>=bottom)out.push(h);
  }
 }
 const candidates=[];
 function at(x,z,near) {
  candidates.length=0;
  supportCandidates(x,z,near+STEP,near-STEP,candidates);
  if(!candidates.length)return null;
  let best=candidates[0];
  for(const h of candidates)if(h>best)best=h;
  return best;
 }
 function blocked(x,y,z,xx,yy,zz) {
  const dx=xx-x,dy=yy-y,dz=zz-z;
  if(Math.hypot(dx,dy,dz)<EPS)return false;
  if(++stamp===0xffffffff){seen.fill(0);stamp=1;}
  let hit=false;
  bins(Math.min(x,xx),Math.max(x,xx),Math.min(z,zz),Math.max(z,zz),k=>{
   if(hit)return;
   const c=cells.get(k);
   if(!c)return;
   for(const i of c){
    const visit=i/9;if(seen[visit]===stamp)continue;seen[visit]=stamp;
    const ux=a[i+3],uy=a[i+4],uz=a[i+5],vx=a[i+6],vy=a[i+7],vz=a[i+8];
    const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx;
    const det=ux*px+uy*py+uz*pz;if(Math.abs(det)<EPS)continue;
    const tx=x-a[i],ty=y-a[i+1],tz=z-a[i+2],u=(tx*px+ty*py+tz*pz)/det;
    if(u<-.00001||u>1.00001)continue;
    const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux;
    const v=(dx*qx+dy*qy+dz*qz)/det;
    if(v<-.00001||u+v>1.00001)continue;
    const f=(vx*qx+vy*qy+vz*qz)/det;if(f>EPS&&f<1.00001){hit=true;break;}
   }
  });
  return hit;
 }
 function spawn(x,z,floorHint=ground(x,z)){
  if(![x,z,floorHint].every(Number.isFinite))return null;
  const y=at(x,z,floorHint);
  return y===null?null:{x,z,y};
 }
 function step(from,xx,zz){
  if(!from||![from.x,from.z,from.y,xx,zz].every(Number.isFinite))return {reason:'invalid'};
  const dx=xx-from.x,dz=zz-from.z,d=Math.hypot(dx,dz);
  if(d>.31)return {reason:'jump'};
  if(!d)return {state:from};
  const n=Math.ceil(d/.072),u=dx/d,v=dz/d;
  let{x,z,y}=from;
  for(let i=1;i<=n;i++){
   const nx=from.x+i*dx/n,nz=from.z+i*dz/n,ny=at(nx,nz,y);
   if(ny===null)return {reason:'unsupported',where:[nx,nz,y]};
   for(const [ox,oz] of offsets){
    if(at(nx+ox,nz+oz,ny)===null)return {reason:'unsupported-edge',where:[nx+ox,nz+oz,ny]};
    if(blocked(nx+ox,ny+.20,nz+oz,nx+ox,ny+CEIL,nz+oz))
     return {reason:'headroom',where:[nx+ox,nz+oz,ny]};
   }
   for(const h of levels){
    if(blocked(nx-v*R,ny+h,nz+u*R,nx+v*R,ny+h,nz-u*R))
     return {reason:'obstacle',where:[nx,nz,ny]};
    for(const side of [-R,0,R])
     if(blocked(x-v*side,y+h,z+u*side,nx-v*side,ny+h,nz+u*side))
      return {reason:'obstacle',where:[nx,nz,ny]};
   }
   x=nx;z=nz;y=ny;
  }
  return {state:{x,z,y}};
 }
 return {inside,spawn,step,support:at,counts:{cells:cells.size,triangles:registered}};
}
