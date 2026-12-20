import {paddySurface} from './kashbank-paddy-surface.mjs';
// An original, authored harvest landscape beside the west levee. This is not a surveyed parcel.
// Geometry lives in one existing stream tile, in metres. No independent proximity switch.
export const PADDY_TILE='7,25';
const X0=1750,Z0=6250;
const TAU=2*Math.PI, mix=(a,b,t)=>a+(b-a)*t;
const w=v=>29.8+.064*v+1.5*Math.sin(v*.123),cut=u=>11.7+.09*u+1.1*Math.sin(u*.37)+.48*Math.sin(u*1.5);
export function mapField(u,v){return [1931.6-.095*v+u+.48*Math.sin(.13*v),6283.8+v+.050*u+.31*Math.sin(u*.21)];}
const rand=()=>{let a=0x78adf314;return()=>((a=(Math.imul(1664525,a)+1013904223)>>>0)/4294967296);};
// Convert the authored sRGB paint palette once; three's vertex-colors use linear RGB.
const palette=Object.fromEntries(Object.entries({stubble:'#91845c',soil:'#8b8066',dry:'#a99974',mud:'#716e59',water:'#6e7767',land:'#8a855f',
 grass:'#697b36',blade:'#828b38',tips:'#b2a452',seeds:'#be9b4b',brass:'#aa8648',leaf:'#747e32',straw:'#b39058',strawLit:'#c6a765',strawDark:'#846235',cord:'#695138',
 path:'#a49b81',dust:'#aea389',white:'#ffffff'}).map(([k,v])=>[k,[1,3,5].map(c=>{let n=parseInt(v.slice(c,c+2),16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;})]));
export function paddyData(surface){
 const rng=rand(),positions=[],colors=[],uv=[],skin=[],ranges={},roots=[],way=[],stacks=[];
 const p=(x,z,dy=0)=>{let y=surface(x,z);if(!Number.isFinite(y))throw Error('Paddy crossed its terrain owner');return [x,y+dy,z];};
 const f=(u,v,dy=0)=>p(...mapField(u,v),dy);
 let layer='';const start=k=>{layer=k;return ranges[k]=[positions.length/9,0]},end=k=>{ranges[k][1]=positions.length/9-ranges[k][0];};
 function tri(a,b,c,k,shade=1){const co=palette[k];for(const q of [a,b,c]){uv.push(q[3]??.125,q[4]??.875);skin.push(layer==='ripe'?0:layer==='sheaves'?2:1);positions.push(q[0]-X0,q[1],q[2]-Z0);for(const v of co)colors.push(v*shade);}}
 function quad(a,b,c,d,k,shade){tri(a,d,b,k,shade);tri(b,d,c,k,shade);}
 // All marking layers follow the actual Float32 terrain triangles. Access paths/lips stay under 8cm.
 function ribbon(points,width,dy,k,roadSocket=false){let prev=null;for(let i=0;i<points.length;i++){let j=Math.min(i+1,points.length-1),a=points[i],b=points[j],c=points[Math.max(0,i-1)],dx=b[0]-c[0],dz=b[1]-c[1],n=Math.hypot(dx,dz)||1,nx=-dz/n*width*.5,nz=dx/n*width*.5;
   let next=[p(a[0]+nx,a[1]+nz,dy),p(a[0]-nx,a[1]-nz,dy)];
   if(roadSocket&&i===0)next=[1,-1].map(sign=>{
    // Barycentric east edge of the rendered West Levee ribbon at the crossing; 1 cm lap avoids a crack.
    const dz=sign*width/2;return [1912.05396064-.09749426*dz-.01,2.93077396+.00203250*dz+(k==='dust'?.002:0),6295.15+dz];});
   if(prev)quad(...prev,next[1],next[0],k,.97+.055*rng());prev=next;}}
 const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
 start('plots');
 for(let v=0;v<36;v+=2)for(let i=0;i<12;i++){
  const a=i/12,b=(i+1)/12;quad(f(a*w(v),v,.027),f(b*w(v),v,.027),f(b*w(v+2),v+2,.027),f(a*w(v+2),v+2,.027),v<cut(w(v)*a)?'soil':'land',.987+.025*rng());}
 // Shared irrigation draw: dark bed and narrower damp center separated from the working access strip.
 const channel=line(26,t=>mapField(-.72+.13*Math.sin(t*7),t*36));
 ribbon(channel,.96,.035,'mud');ribbon(channel,.34,.043,'water');
 for(const u of [-1.45,.15])ribbon(line(26,t=>mapField(u,.05+35.9*t)),.23,.065,'grass');
 const access=line(25,t=>{const a=[1912.05396064,6295.15],b=mapField(-1.5,12.4);return [mix(a[0],b[0],t),mix(a[1],b[1],t)+.42*Math.sin(t*Math.PI)];});
 way.push(...access);ribbon(access,1.22,.038,'path',true);ribbon(access,.57,.045,'dust',true);
 // Continue the headland across the plots, with a compacted crossing over the shallow draw.
 const crossing=line(26,t=>mapField(mix(-1.7,w(13)+1.05,t),13.15+.5*Math.sin(t*4)));way.push(...crossing);ribbon(crossing,1.12,.072,'path');
 for(const v of [0,36])ribbon(line(22,t=>mapField(t*w(v),v)),.53,.057,'grass');
 ribbon(line(24,t=>mapField(w(t*36),36*t)),.58,.061,'grass');end('plots');
 start('ripe');
 // Alternating rows of tufts: individual root/shoot/rice-head geometry, not intersecting flat cards
 // or a solid yellow box. Exposed cut ends follow an irregular harvesting front.
 for(let i=0;i<43;i++){let u=.48+i*.72;for(let v=.45;v<35.75;v+=.64){
  const ss=v+.10*Math.sin(i*.65+v*.27)+.16*(rng()-.5),uu=u+.15*Math.sin(v*.28+i*.09)+.13*(rng()-.5);
  if(ss<cut(uu)||Math.abs(ss-(13.15+.5*Math.sin(uu/31*4)))<.78||uu>w(ss)-.46)continue;
  const [x,z]=mapField(uu,ss),base=p(x,z,-.008),h=.72+.23*rng()+.055*Math.sin(uu*.4+ss*.25);roots.push([x,z,base[1]]);
  const a=rng()*Math.PI,spread=.60+rng()*.16,tint=.85+.145*rng();
  for(let k=0;k<2;k++){const angle=a+k*Math.PI/2,dx=Math.cos(angle)*spread,dz=Math.sin(angle)*spread,id=1+Math.floor(rng()*15),bx=(id%4)/4,by=1-Math.floor(id/4)/4;
   const q=(side,frac,tx,ty)=>[x+dx*side+.13*frac*frac,base[1]+h*frac,z+dz*side+.07*frac*frac,bx+(.015+.97*tx)/4,by-(.015+.97*ty)/4];
   const bl=q(-.8,0,0,1),br=q(.8,0,1,1),ml=q(-1,.57,0,.43),mr=q(1,.57,1,.43),tl=q(-1,1,0,0),tr=q(1,1,1,0);
   quad(bl,br,mr,ml,'white',tint);quad(ml,mr,tr,tl,'white',tint);
  }
 }}
 end('ripe');start('cut');
 // Stubble registers remaining rows and straw lies in short irregular swaths, not evenly packed.
 for(let r=0;r<26;r++){const u=.61+r*1.13;for(let v=.5;v<cut(u);v+=.78){if(Math.abs(v-13.15)<.96)continue;
  const [x,z]=mapField(u,v+.19*rng()),b=p(x,z,-.01),h=.07+.072*rng();for(let k=0;k<2;k++)tri(p(x-.06+k*.13,z,.024),p(x+.019+k*.13,z+.056,.024),[x+.032,b[1]+h,z+.09*k],k?'strawDark':'stubble',1+.25*rng());}}
 for(let i=0;i<6;i++){const v=1.2+i*1.56;for(let u=.53+rng();u<w(v)-2.2;){
  let len=.23+.64*rng(),[x,z]=mapField(u,v+.32*Math.sin(u*.47+i)+.26*rng());
  for(let j=0;j<5;j++){const dz=(rng()-.5)*.28,l=len*(.51+.75*rng());tri(p(x,z+dz,.043),p(x+l*.4,z+dz+.035,.057),p(x+l,z+dz+.08,.04),'dry',.89+.21*rng());}
  u+=len+.17+1.33*rng();}}
 end('cut');start('sheaves');
 // Three conical groups of bundled harvested rice, leaning heads inward at the tied neck.
 for(const [u,v,n] of [[4.2,8.4,6],[12.9,9.9,5],[20.1,6.8,7]]){
 const [cx,cz]=mapField(u,v),scale=.91+.18*rng();stacks.push([cx,cz]);
 for(let j=0;j<n;j++){const a=TAU*j/n+.11*rng(),dx=Math.cos(a),dz=Math.sin(a),x=cx+dx*.41,z=cz+dz*.41;const b=p(x,z,-.014);
  const rings=[[.27,-.014,.15],[.23,.33,.04],[.084,.84,-.17],[.088,.87,-.18],[.125,1.04,-.24]].map(([radius,y,shift])=>
   Array.from({length:7},(_,k)=>{const theta=k*TAU/7+a;return [x+shift*dx+radius*Math.cos(theta)*scale,b[1]+y*scale,z+shift*dz+radius*Math.sin(theta)*scale];}));
  for(let v=0;v<37;v++){const a=rng()*TAU,rr=.10+.06*rng(),t=[x-.24*dx+Math.cos(a)*rr,b[1]+1.01*scale,z-.24*dz+Math.sin(a)*rr],lean=.07+.13*rng();
   tri(t,[t[0]+.023*Math.sin(a),t[1]+.035,t[2]-.023*Math.cos(a)],[t[0]+Math.cos(a)*lean,t[1]+(.1+rng()*.15)*scale,t[2]+Math.sin(a)*lean],'strawLit',.71+.37*rng());}
  for(let t=0;t<4;t++)for(let k=0;k<7;k++){let l=(k+1)%7;quad(rings[t][k],rings[t][l],rings[t+1][l],rings[t+1][k],t===2?'cord':k%3?'straw':'strawLit',.88+.16*rng());}
 }}end('sheaves');
 return {positions,colors,uv,skin,ranges,roots,way,stacks,origin:[X0,Z0],solids:stacks.map(([x,z])=>({x,z,w:1.34,d:1.34,yaw:0}))};}

export function paddyMesh(T,surface,soil){
 const d=paddyData(surface),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setAttribute('color',new T.Float32BufferAttribute(d.colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(d.uv,2));g.setAttribute('skin',new T.Float32BufferAttribute(d.skin,1));
 g.computeVertexNormals();g.computeBoundingSphere();
 const m=paddySurface(T,soil);
 const mesh=new T.Mesh(g,m);mesh.name='Kashbank harvest plots';mesh.receiveShadow=true;
 return {mesh,solids:d.solids,refresh(){},dispose(){m.map?.dispose();m.dispose();g.dispose();}};
}
