// Intersect the actual terrain triangles with the oriented support rectangle.
const clip=(poly,k,bound,sign)=>{
 const result=[];if(!poly.length)return result;
 let a=poly.at(-1),av=sign*(a[k]-bound);
 for(const b of poly){
  const bv=sign*(b[k]-bound);
  if((av<=0)!==(bv<=0)){
   const t=av/(av-bv);result.push(a.map((v,i)=>v+t*(b[i]-v)));
  }
  if(bv<=0)result.push(b);
  a=b;av=bv;
 }
 return result;
};
function rectOnBed(p,cols,rows,cx,cz,hx,hz,c,s) {
 const corner=(i,j)=>{const k=3*(j*cols+i),x=p[k]-cx,z=p[k+2]-cz;return [x*c-z*s,x*s+z*c,p[k+1]];};
 let min=Infinity,max=-Infinity;
 for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
  const a=corner(i,j),b=corner(i+1,j),e=corner(i,j+1),d=corner(i+1,j+1);
  for(let face of [[a,e,b],[b,e,d]]){
   face=clip(clip(clip(clip(face,0,hx,1),0,-hx,-1),1,hz,1),1,-hz,-1);
   for(const pt of face){min=Math.min(min,pt[2]);max=Math.max(max,pt[2]);}
  }
 }
 return Number.isFinite(min)?{min,max}:null;
}

// The viewer and GLB exporter use the same Float32 grid/winding. Fit to the
// actual piecewise planar bed, including across independent tile owners.
export function bridgeBedRange(world, gridAt, segments, cx,cz,hx,hz,c,s) {
 const L=world.tileSize, ex=Math.abs(c)*hx+Math.abs(s)*hz, ez=Math.abs(s)*hx+Math.abs(c)*hz;
 const lower=(max,p)=>Math.min(max-1,Math.max(0,Math.floor(p/L)));
 const x0=lower(world.tilesX,cx-ex),x1=lower(world.tilesX,cx+ex);
 const z0=lower(world.tilesZ,cz-ez),z1=lower(world.tilesZ,cz+ez);
 const cell=(knots,p)=>{let a=0,b=knots.length-1;while(b-a>1){const m=(a+b)>>1;if(p<knots[m])b=m;else a=m;}return a;};
 let min=Infinity,max=-Infinity;
 for(let tz=z0;tz<=z1;tz++)for(let tx=x0;tx<=x1;tx++){
  const g=gridAt(tx,tz,segments), ox=tx*L,oz=tz*L;
  const xs=g.xs.slice(cell(g.xs,cx-ex),cell(g.xs,cx+ex)+2);
  const zs=g.zs.slice(cell(g.zs,cz-ez),cell(g.zs,cz+ez)+2);
  const p=new Float32Array(xs.length*zs.length*3);let i=0;
  for(const z of zs)for(const x of xs){p[i++]=x-ox;p[i++]=g.heightAt(x,z);p[i++]=z-oz;}
  const r=rectOnBed(p,xs.length,zs.length,cx-ox,cz-oz,hx,hz,c,s);
  if(r){min=Math.min(min,r.min);max=Math.max(max,r.max);}
 }
 return Number.isFinite(min)?{min,max}:null;
}

// Separate the wing abutments from the in-channel piers. A clear center span
// remains even on long crossings. All geometry stays under the existing deck.
export function bridgeSupportParts(f,bedRange) {
 const {x,z,deckHeight:y,width:w,length:d,rotation:r}=f;
 if(![x,z,y,w,d,r].every(Number.isFinite)||w<=0||d<=0)return [];
 const c=Math.cos(r),s=Math.sin(r), parts=[];
 const support=(lx,lz,width,length,top,kind)=>{
  const wx=x+lx*c+lz*s,wz=z-lx*s+lz*c;
  const range=bedRange(wx,wz,width/2,length/2,c,s);
  if(!range||range.min>=top)return null;
  const bottom=range.min-.10-y;
  parts.push({kind,x:lx,z:lz,bottom,top:top-y,w:width,d:length,color:kind==='abutment'?0x8e8070:0x958878});
  return bottom;
 };
 for(const side of [-1,1]){
  const l=Math.min(d*.19,1.42), at=side*(d*.5-l*.57);
  support(0,at,w*.93,l,y-.33,'abutment');
  if(d>=19){
   const at=side*d/6, col=Math.max(.8,w*.19), thick=Math.min(1.25,d*.042);
   const capWidth=w*.83,capLength=thick+.32,capTop=y-.33;
   const bed=bedRange(x+at*s,z+at*c,col/2,thick/2,c,s);
   if(bed&&bed.min<capTop-.24){
    parts.push({kind:'pier-cap',x:0,z:at,bottom:-.68,top:capTop-y,w:capWidth,d:capLength,color:0xa59986});
    support(0,at,col,thick,y-.64,'pier');
   }else support(0,at,capWidth,capLength,capTop,'pier');
  }
 }
 return parts;
}
