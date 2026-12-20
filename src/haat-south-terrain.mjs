// Sample the indexed Float32 terrain mesh, not the higher-resolution analytic world.
export function terrainTriangleSampler(p,cols,originX,originZ){
 const rows=p.length/(3*cols),atX=i=>p[3*i],atZ=j=>p[3*j*cols+2];
 const cell=(v,n,f)=>{let a=0,b=n-1;while(b-a>1){const m=(a+b)>>1;if(v<f(m))b=m;else a=m;}return a;};
 const at=(worldX,worldZ)=>{
  const x=worldX-originX,z=worldZ-originZ;
  if(!(x>=atX(0)&&x<=atX(cols-1)&&z>=atZ(0)&&z<=atZ(rows-1)))return null;
  const i=cell(x,cols,atX),j=cell(z,rows,atZ),k=3*(j*cols+i)+1;
  const u=(x-atX(i))/(atX(i+1)-atX(i)),v=(z-atZ(j))/(atZ(j+1)-atZ(j));
  const a=p[k],b=p[k+3],c=p[k+3*cols],d=p[k+3*cols+3];
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
 };
 // Exact barycentric RGB of the rendered terrain triangle, not a fresh
 // analytic category lookup that would change discontinuously at the bank.
 at.bindColors=rgb=>(worldX,worldZ)=>{
  const x=worldX-originX,z=worldZ-originZ;
  if(!(x>=atX(0)&&x<=atX(cols-1)&&z>=atZ(0)&&z<=atZ(rows-1)))return null;
  const i=cell(x,cols,atX),j=cell(z,rows,atZ),a=3*(j*cols+i),b=a+3,c=a+3*cols,d=c+3;
  const u=(x-atX(i))/(atX(i+1)-atX(i)),v=(z-atZ(j))/(atZ(j+1)-atZ(j));
  return [0,1,2].map(k=>u+v<=1?rgb[a+k]+(rgb[b+k]-rgb[a+k])*u+(rgb[c+k]-rgb[a+k])*v:
      rgb[d+k]+(rgb[c+k]-rgb[d+k])*(1-u)+(rgb[b+k]-rgb[d+k])*(1-v));
 };
 // Exact height envelope under an oriented rectangle. Every clipped face is
 // planar, so its min/max lies on a polygon vertex, including an edge crossing.
 at.footprintRange=(cx,cz,hx,hz,c,s,partial=false)=>{
  if(![cx,cz,hx,hz,c,s].every(Number.isFinite)||hx<=0||hz<=0||Math.abs(c*c+s*s-1)>1e-6)return null;
  cx-=originX;cz-=originZ;
  const ex=Math.abs(c)*hx+Math.abs(s)*hz,ez=Math.abs(s)*hx+Math.abs(c)*hz;
  const x0=cx-ex,x1=cx+ex,z0=cz-ez,z1=cz+ez;
  // Owning sampler alone still fails closed; only the world union can
  // request a clipped contribution from a single neighbor mesh.
  const xmin=atX(0),xmax=atX(cols-1),zmin=atZ(0),zmax=atZ(rows-1);
  if((!partial&&(x0<xmin||x1>xmax||z0<zmin||z1>zmax))||x1<xmin||x0>xmax||z1<zmin||z0>zmax)return null;
  const i0=cell(Math.max(x0,xmin),cols,atX),i1=cell(Math.min(x1,xmax),cols,atX),
        j0=cell(Math.max(z0,zmin),rows,atZ),j1=cell(Math.min(z1,zmax),rows,atZ);
  function corner(i,j){
   const k=3*(j*cols+i),x=p[k]-cx,z=p[k+2]-cz;
   return [x*c-z*s,x*s+z*c,p[k+1]];
  }
  function clip(poly,k,limit,sign){
   const out=[];if(!poly.length)return out;
   let a=poly.at(-1),av=sign*(a[k]-limit);
   for(const b of poly){
    const bv=sign*(b[k]-limit);
    if((av<=0)!==(bv<=0)){
     const q=av/(av-bv);out.push([a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,a[2]+(b[2]-a[2])*q]);
    }
    if(bv<=0)out.push(b);
    a=b;av=bv;
   }
   return out;
  }
  let min=Infinity,max=-Infinity;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const a=corner(i,j),b=corner(i+1,j),e=corner(i,j+1),d=corner(i+1,j+1);
   for(let face of [[a,e,b],[b,e,d]]){
    face=clip(clip(clip(clip(face,0,hx,1),0,-hx,-1),1,hz,1),1,-hz,-1);
    for(const pt of face){min=Math.min(min,pt[2]);max=Math.max(max,pt[2]);}
   }
  }
  return Number.isFinite(min)?{min,max}:null;
 };
 return at;
}

