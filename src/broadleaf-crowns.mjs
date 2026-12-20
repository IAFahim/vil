// A branch-tip volume, not a spherical whole tree. Branching habit, height
// strata and sideward spread differentiate these three delta broadleaf forms.
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
const tau=Math.PI*2,rand=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453123;return s-Math.floor(s)};
const habits=[
 // length, breadth and crown depth, spread from fork, lowest/highest leaf clusters
 {name:'spreading mango',l:.88,w:.74,d:.57,s:.77,lo:.57,hi:.843,base:0x68783c},
 {name:'ascending jackfruit',l:.68,w:.60,d:.83,s:.54,lo:.51,hi:.85,base:0x536d38},
 {name:'layered koroi',l:.98,w:.68,d:.46,s:.88,lo:.64,hi:.84,base:0x73894b}
];
// Crown coordinates are metres in the same pivot frame as the trunk.
// Five unequal, tilted branch ends expose the forks rather than hiding them in one ball.
export function broadleafRecipe({x,z,variant,canopyLimit},h,r){
 const seed=x*.233+z*.721;
 const type=Number.isInteger(variant)?(variant%3+3)%3:Math.floor(rand(seed+72)*3);
 const habit=habits[type],phase=rand(seed+21)*tau,sweep=.11+.11*rand(seed+22);
 const layers=[0,.48,.19,.70,1],boughs=[];
 for(let k=0;k<5;k++){
  const v=layers[k],a=phase+k*2.39996+(rand(seed+83+k)-.5)*.72,
   spread=habit.s*(.86+.20*rand(seed+34+k))*(1-v*.63),
   x=r*(Math.sin(a)*spread+sweep*(v+.20)),z=r*Math.cos(a)*spread,
   y=h*(habit.lo+(habit.hi-habit.lo)*v+(.07*rand(seed+9+k)-.035));
  const amp=.88+.22*rand(seed+k+1)-.08*v;
  boughs.push({x,y,z,sx:r*habit.w*amp,sy:r*habit.d*amp,sz:r*habit.l*amp,
    tilt:(type===1?.32:type===2?-.05:.10)+(.22*rand(seed+14+k)-.11),
    yaw:a,light:.84+.22*v+.10*rand(seed+60+k)});
 }
 // Respect the authored plan envelope at named shade trees, including LOD changes.
 if(canopyLimit){let m=0;for(const q of boughs)m=Math.max(m,Math.hypot(q.x,q.z)+1.29*Math.max(q.sx,q.sy,q.sz));
  const sc=Math.min(1,(canopyLimit-.045)/m);for(const q of boughs){q.x*=sc;q.z*=sc;q.sx*=sc;q.sy*=sc;q.sz*=sc;}}
 return {habit:habit.name,color:habit.base,boughs};
}
export function boughGeometry(far=false){
 const n=far?6:12,p=[],uv=[],colors=[],ix=[];
 function vertex(x,y,z,u,v,light){p.push(x,y,z);uv.push(u,v);colors.push(light,light*.986,light*.92);return p.length/3-1;}
 // A shallow, scalloped underside, a broad serrated shoulder and a smaller
 // offset upper tier. Every coarse sample occurs in the near ring as well.
 const rings=far?[[.75,-.29],[.90,.19]]:[[.75,-.29],[.90,.19],[.61,.57]];
 const bot=vertex(-.07,-.61,-.11,.5,.5,.55);
 for(let j=0;j<rings.length;j++){const [radius,y]=rings[j];
  for(let i=0;i<n;i++){const a=i*tau/n,lob=.93+.13*Math.cos(3*a+.48)+.10*Math.cos(5*a-.7)+.047*Math.cos(a);
   const x=radius*lob*Math.cos(a)+(j===2?.09:0),z=radius*lob*Math.sin(a)+(j===2?.16:0);
   vertex(x,y+.13*Math.sin(3*a+.9)+.07*Math.cos(5*a-.4)+.082*z,z,
    .51+.90*x,.50+.92*z, [.74,.92,1.0][j]+.035*Math.cos(3*a));
  }
 }
 const top=vertex(.12,.84,.25,.60,.71,1.04);
 for(let i=0;i<n;i++){const a=1+i,b=1+(i+1)%n;ix.push(bot,a,b);
  for(let j=0;j<rings.length-1;j++){const q=a+j*n,w=b+j*n;ix.push(q,q+n,w,w,q+n,w+n);}
  ix.push(top,b+(rings.length-1)*n,a+(rings.length-1)*n);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
// Deterministic, seamless foliage microstructure with real gaps. Prefiltered
// opacity prevents individual leaves shimmering at village-scale distances.
export function leafSprayTexture(){
 const n=64,data=new Uint8Array(n*n*4);
 for(let i=0;i<n*n;i++)data.set([169,179,149,0],i*4);
 for(let j=0;j<340;j++){
  const x=rand(j+912)*n,y=rand(j+819)*n,r=1.8+3.1*rand(j+249),w=.55+1.38*rand(j+466);
  const a=rand(j+32)*tau,co=Math.cos(a),si=Math.sin(a),c=.77+.23*rand(j+779);
  for(let v=Math.floor(y-r-1);v<=Math.ceil(y+r+1);v++)for(let u=Math.floor(x-r-1);u<=Math.ceil(x+r+1);u++){
   const dx=u+.5-x,dy=v+.5-y,s=(dx*co+dy*si)/r,t=(-dx*si+dy*co)/w;
   const d=1-s*s-t*t*(1+.45*Math.abs(s));if(d<=0)continue;
   const i=4*((n+v)%n*n+(n+u)%n),light=c*(.93+.07*d);
   data[i]=251*light;data[i+1]=255*light;data[i+2]=230*light;data[i+3]=Math.max(data[i+3],Math.min(255,Math.round(780*d)));
  }
 }
 const tex=new T.DataTexture(data,n,n,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;return tex;
}
