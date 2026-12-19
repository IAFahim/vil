// Refine only abutment cells. A one-cell transition ring shares every split edge
// with its neighbour, even if the neighbour belongs to a different exported GLB.
export function bridgeGround(bridges=[],ox,oz,size,count) {
 const step=size/count,div=Math.ceil(step/.8);
 if(div<=1||!bridges.length)return null;
 const radius=step*Math.SQRT1_2, margin=radius+step;
 const sites=[];
 for(const b of bridges)for(const s of [-1,1]){
  const ux=b.ux*s,uz=b.uz*s,x=b.x+ux*b.length/2,z=b.z+uz*b.length/2,half=b.width/2+1;
  const reach=16+half+margin;
  if(x>=ox-reach&&x<=ox+size+reach&&z>=oz-reach&&z<=oz+size+reach)sites.push({x,z,ux,uz,half});
 }
 if(!sites.length)return null;
 const cache=new Map();
 function refined(i,j){const k=i+','+j;if(cache.has(k))return cache.get(k);const x=ox+(i+.5)*step,z=oz+(j+.5)*step;
  const result=sites.some(s=>{const dx=x-s.x,dz=z-s.z,t=dx*s.ux+dz*s.uz,w=dx*s.uz-dz*s.ux;
   return t>=-1-radius&&t<=15+radius&&Math.abs(w)<=s.half+radius;});
  cache.set(k,result);return result;
 }
 return function emit(i,j,vertex,triangle){
  const x0=ox+i*step,z0=oz+j*step,v=(u,v)=>vertex(x0+step*u/div,z0+step*v/div);
  if(refined(i,j)){
   const row=Array.from({length:div+1},(_,n)=>v(n,0));
   for(let vj=0;vj<div;vj++){const next=Array.from({length:div+1},(_,n)=>v(n,vj+1));
    for(let ui=0;ui<div;ui++){triangle(row[ui],next[ui],row[ui+1]);triangle(row[ui+1],next[ui],next[ui+1]);}
    for(let n=0;n<=div;n++)row[n]=next[n];
   }return true;
  }
  const edges=[refined(i-1,j),refined(i,j+1),refined(i+1,j),refined(i,j-1)];
  if(!edges.some(Boolean))return false;
  const center=vertex(x0+step/2,z0+step/2),ring=[];
  for(let side=0;side<4;side++){const n=edges[side]?div:1;for(let a=0;a<n;a++){const k=a*div/n;
    ring.push(side===0?v(0,k):side===1?v(k,div):side===2?v(div,div-k):v(div-k,0));}}
  for(let k=0;k<ring.length;k++)triangle(center,ring[k],ring[(k+1)%ring.length]);return true;
 };
}
