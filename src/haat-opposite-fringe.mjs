// Low flood-margin planting across the North Cut from the Haat loading deck.
// A local, fictional landscape treatment: dwarf bamboo upslope, sedges at
// the exposed toe and visible openings between the two. No terrain changes.
export const HAAT_FRINGE_TILE='27,7';
const OX=6750,OZ=1750,TAU=6.283185307179586;
const farMargin=Object.freeze({xmin:6837,xmax:6883,zmin:1963.4,zmax:1969.75});
const wetLip=x=>1965.14+.080*(x-6840);
const approach=[[6893.1,1957.5],[6890.6,1957.67],[6888.15,1958.41],[6886.76,1959.72],[6886.6,1961.77],[6886.6,1969.92]];
const routeGap=(x,z)=>Math.min(...approach.slice(1).map(([X,Z],i)=>{
 const [u,v]=approach[i],dx=X-u,dz=Z-v,t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-u-t*dx,z-v-t*dz);
}));
const random=(s=0x05ae1355)=>()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/2**32);
const add=(a,b)=>a.map((x,i)=>x+b[i]),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const linear=n=>(n/=255)<.04045?n/12.92:((n+.055)/1.055)**2.4;
const pal=Object.fromEntries(Object.entries({
 culm:[118,140,78],joint:[92,115,64],sheath:[153,131,82],twig:[105,122,70],
 leaf:[70,113,52],young:[114,147,73],deep:[54,90,49],old:[154,151,84],
 reed:[123,148,73],base:[90,112,65],ochre:[161,147,93],seed:[152,133,83]
}).map(([k,v])=>[k,v.map(linear)]));
export function oppositeFringeData(ground,sample,features,water=.6){
 const rng=random(),positions=[],colors=[],indices=[],roots=[],groups={};let species;
 const vertex=([x,y,z],k,s=1)=>{const i=positions.length/3;positions.push(x-OX,y,z-OZ);colors.push(...pal[k].map(n=>Math.min(1,n*s)));return i;};
 const tri=(a,b,c)=>indices.push(a,b,c),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 const stage=k=>{species=k;groups[k]={start:indices.length/3,count:0};};
 const finish=()=>{groups[species].count=indices.length/3-groups[species].start;};
 const solids=features.filter(f=>['house','shop','teaStall','workshop','bridge','dressing','district'].includes(f.kind));
 function base(x,z,r,type){
  const g=ground(x,z),s=sample(x,z);
  if(!Number.isFinite(g)||g<water+.125||s.waterDistance<.38||s.roadDistance<r+1.15||s.bridge||routeGap(x,z)<r+2.04)return null;
  if(x<farMargin.xmin||x>farMargin.xmax||z<farMargin.zmin||z>farMargin.zmax)return null;
  if(solids.some(f=>Math.hypot(x-f.x,z-f.z)<r+Math.max(.35,Math.min(6,Math.hypot(f.width??0,f.depth??0)*.5))))return null;
  const y=g-.055;
  roots.push({x,y,z,type});return [x,y,z];
 }
 function contour(p,a,r,n){return Array.from({length:n},(_,j)=>{const t=a+j*TAU/n;return [p[0]+r*Math.cos(t),p[1],p[2]+r*Math.sin(t)];});}
 function tier(p,r,a,n,shade,tint){return contour(p,a,r,n).map((q,k)=>vertex(q,shade,tint*(.94+.11*Math.sin(k*1.5+.3))));}
 function join(a,b){for(let i=0;i<a.length;i++){const j=(i+1)%a.length;quad(a[i],a[j],b[j],b[i]);}}
 function twig(p,q,r){
  const dx=q[0]-p[0],dz=q[2]-p[2],a=Math.atan2(dz,dx)+.29;
  join(tier(p,r,a,3,'twig',.95),tier(q,r*.22,a,3,'joint',1.12));
 }
 function lance(p,angle,l,w,dy,k,shade){
  const dx=Math.cos(angle),dz=Math.sin(angle),q=(t,s,h)=>[p[0]+dx*l*t-dz*w*s,p[1]+dy*t+h,p[2]+dz*l*t+dx*w*s];
  const root=vertex(p,k,shade*.82),L=vertex(q(.38,.81,0),k,shade*.96),R=vertex(q(.41,-1,0),k,shade*.87),
   keel=vertex(q(.54,0,l*.085),k,shade*1.08),tip=vertex(q(1,0,-l*.10),k,shade*.81);
  tri(root,keel,L);tri(L,keel,tip);tri(tip,keel,R);tri(R,keel,root);
 }
 stage('bamboo');
 // Deliberately asymmetric spacing, including bare runoff lanes. Bent stems
 // are topped with a connected plume of angled leaves, not silhouettes/cards.
 for(const [cx,cz,N,h,spread] of [[6842.8,1964.68,4,2.34,.88],[6847.0,1964.15,6,3.06,1.06],
  [6859.4,1965.18,7,3.42,1.14],[6864.5,1966.16,4,2.47,.72],[6873.8,1966.38,6,3.17,1.14],
  [6878.1,1967.18,6,3.52,.93]]){
  const phi=rng()*TAU;
  for(let i=0;i<N;i++){
   const t=phi+2.39996323*i,a=t+(rng()-.5)*.85,dx=Math.cos(a),dz=Math.sin(a);
   const r=(.17+.49*rng())*spread,p=base(cx+Math.cos(t)*r,cz+Math.sin(t)*r,.17,'bamboo');if(!p)continue;
   const H=h*(.64+.41*rng()),bow=H*(.16+.23*rng()),back=(rng()-.5)*.285*H,rad=.036+.009*rng(),tint=.86+.30*rng();
   const along=t=>[p[0]+dx*bow*t*t-dz*back*t*t*t,p[1]+H*t,p[2]+dz*bow*t*t+dx*back*t*t*t];
   let last=null;
   for(const f of [0,.28,.30,.59,.61,.79,.81,1]){
    const collar=f===.30||f===.61||f===.81?1.15:1,c=collar>1?'joint':i%4===0?'sheath':'culm';
    const ring=tier(along(f),rad*(1-.86*f)*collar,a,5,c,tint);
    if(last)join(last,ring);last=ring;
   }
   for(let j=0;j<5;j++){
    const level=.41+j*.124,rise=(.10+.28*rng())*(1-(j/6)),q=along(level),theta=a+.45+(j-1.86)*1.65+(rng()-.5)*.53,
     ux=Math.cos(theta),uz=Math.sin(theta),len=(.42+.36*rng())*H*(.34+.66*Math.sin((j/5+.16)*Math.PI)),knee=add(q,[len*.51*ux,rise*.79,len*.51*uz]),
     end=add(q,[len*ux,rise*.67,len*uz]);twig(q,knee,.014);twig(knee,end,.009);
    for(let m=0;m<8;m++){
     const v=.21+.73*m/7,p=v<.51?mix(q,knee,v/.51):mix(knee,end,(v-.51)/.49),w=(m%2?1:-1)*(.41+.71*rng()),
      shade=rng()<.2?'young':rng()<.18?'old':m%3?'leaf':'deep',l=(.27+.22*rng())*(1-.27*v)*(.73+.21*H);
     lance(p,theta+w,l,.052+.024*rng(),(.24-rng()*.53)*l,shade,.85+.24*rng());
    }
   }
  }
 }
 finish();stage('sedges');
 const patches=[[6840.9,1.08,2.1,22,.49],[6846.3,.67,2.4,20,.58],[6854.8,.94,2.0,13,.42],[6861.6,.68,3.0,24,.67],
  [6867.3,1.18,1.48,13,.43],[6872.2,.76,2.5,23,.60],[6878.8,.73,3.2,18,.56]];
 for(const [cx,back,half,n,h] of patches){
  for(let i=0;i<n;i++){
   const x=cx+(rng()-.5)*half*2,z=wetLip(x)-back+.48*Math.sin((x-cx)/half*2.4)+(rng()-.5)*1.18,
    p=base(x,z,.11,'sedge');if(!p)continue;
   for(let j=0;j<8;j++){
    const a=rng()*TAU,dx=Math.cos(a),dz=Math.sin(a),H=h*(.68+.67*rng()),run=(.26+.74*rng())*H,w=.018+.019*rng();
    const v=(t,side,y,k,sh)=>vertex([p[0]+(.025+run*t*t)*dx-side*w*dz,p[1]+H*y,p[2]+(.025+run*t*t)*dz+side*w*dx],k,sh);
    const tone=j===6?'ochre':'reed',a0=v(0,-.78,0,'base',.75),b0=v(0,.78,0,'base',.83),a1=v(.53,-.56,.66,tone,.90),b1=v(.53,.52,.66,tone,1.07);
    quad(a0,b0,b1,a1);tri(a1,b1,v(1,0,.83+rng()*.17,tone,1.07));
   }
   if(i%4===0){
    const H=h*(1.1+.23*rng()),u=add(p,[.023,H*.64,.015]),v=add(p,[.12,H,.02]);twig(p,u,.007);twig(u,v,.006);
    for(let m=0;m<3;m++)lance(mix(u,v,m*.12+.64),m*2.39,.074+m*.011,.012,.041,'seed',1.11);
   }
  }
 }
 // Scattered creeping graminoids provide low cover under portions of the reed
 // edge. Sparse exposed mud between the root groups is intentional.
 for(const [cx,dist,n] of [[6843.5,1.02,5],[6851.6,.72,4],[6860.3,.54,7],[6874.8,.82,8],[6879.3,.88,6]]){
  for(let i=0;i<n;i++){
   const x=cx+(rng()-.5)*2.2,z=wetLip(x)-dist+(rng()-.5)*.66,p=base(x,z,.05,'creeping grass');if(!p)continue;
   for(let j=0;j<5;j++){
    const u=j*2.39996+.16*rng(),dx=Math.cos(u),dz=Math.sin(u),len=.13+.24*rng(),h=.08+.13*rng();
    const put=(t,spread,dy,k,r)=>vertex([p[0]+dx*len*t-dz*spread,p[1]+dy,p[2]+dz*len*t+dx*spread],k,r);
    const p0=put(0,0,0,'base',.82),p1=put(.47,.020,h*.72,'reed',.93),p2=put(.52,-.016,h*.72,'reed',1.03),tip=put(1,0,h,'young',.83);
    tri(p0,p1,p2);tri(p1,tip,p2);
   }
  }
 }
 finish();
 return {positions,colors,indices,roots,groups};
}
export function oppositeFringeMesh(T,art){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(art.positions,3));g.setAttribute('color',new T.Float32BufferAttribute(art.colors,3));g.setIndex(art.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name='Haat opposite-bank bamboo and sedges';mesh.receiveShadow=true;
 // All stems are clustered below the open upper bank. Walkable grass, no new solids.
 return {mesh,solids:[],refresh(){},dispose(){g.dispose();m.dispose();}};
}
