// Original Haat jute lighter at the existing verified cargo-boat placement.
// Mesh positions are boat-local metres; v=0 maps to the first RGB image row.
export const WORKING_DINGI_ID='district-canal-haat-cargo-dingi';
export const DINGI_HITCH=Object.freeze([.71531386075262,.289,.00317499840515]);
export const DINGI_ROUGHNESS=.86;
const W=256,H=128,tau=2*Math.PI;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const add=(a,b)=>a.map((v,i)=>v+b[i]),subtract=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,t)=>a.map(v=>v*t);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalize=a=>mul(a,1/Math.hypot(...a));
const band={dry:[2,36],wet:[42,76],jute:[82,108],rope:[114,125]};
const palette={dry:[142,107,76],wet:[77,65,53],jute:[170,142,97],rope:[121,99,63]};
const hash=(a,b)=>{const i=Math.imul((a|0)^0x39084211,1890712313)^Math.imul((b|0)^0x6717893,1081935337);return ((i^(i>>>15))>>>0)/4294967296;};
export function workingDingiAtlas(){
 const rgb=new Uint8Array(W*H*3);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const material=j<39?'dry':j<79?'wet':j<111?'jute':'rope';
  const [a,b]=band[material],x=i/(W-1),y=clamp(j,a,b)-a,p=3*(j*W+i);
  const n=hash(i,j),grain=Math.sin(y*1.93+.61*Math.sin(x*23+y*.24)+.88*Math.sin(x*6.8))*.11;
  let f;
  if(material==='dry')f=.98+grain+.13*(hash(Math.floor(i/22),j)-.5)+.07*(n-.5);
  else if(material==='wet')f=.92+grain*.75+.12*Math.sin(x*7+y*.21)+.10*(n-.5);
  else if(material==='jute'){
   const u=i%7,v=Math.floor(y)%5,top=(Math.floor(i/7)+Math.floor(y/5))%2;
   const sel=top?Math.sin(u*Math.PI/7):Math.sin(v*Math.PI/5);
   const mottling=.12*Math.sin(x*12+y*.14)+.07*Math.sin(x*41-y*.42);
   f=.77+.22*sel+.075*(n-.5)+mottling;
  }else f=.88+.13*Math.sin(i*.34+y*.65)+.055*(n-.5);
  for(let k=0;k<3;k++)rgb[p+k]=clamp(Math.round(palette[material][k]*f),0,255);
 }
 return {width:W,height:H,rgb};
}
const sections=[[-2.25,.012],[-2.07,.211],[-1.81,.410],[-1.46,.550],[-.96,.655],[-.48,.704],[0,.722],[.49,.710],[.97,.655],[1.44,.557],[1.80,.402],[2.04,.225],[2.25,.012]];
function halfWidth(z){
 let i=1;while(i<sections.length-1&&z>sections[i][0])i++;
 const [p,v]=sections[i-1],[q,w]=sections[i];return mix(v,w,clamp((z-p)/(q-p),0,1));
}
const sheer=z=>.294+.151*Math.pow(Math.abs(z)/2.25,2.95);
const across=[.30,.53,.72,.884,.968,1];
const height=[-.167,-.097,-.005,.093,.19,.294];
const designGroups=Object.freeze(['hull','fittings','cargo','mooring']);
export function workingDingi(){
 const pos=[],uv=[],col=[],idx=[],strata={};
 const shade=(s=.98)=>[s,s,s];
 const vert=(p,tag,u,v,k)=>{
  const i=pos.length/3,[a,b]=band[tag];pos.push(...p);uv.push((1+clamp(u,0,1)*(W-3))/W,(mix(a,b,clamp(v,0,1))+.5)/H);
  col.push(...(Array.isArray(k)?k:shade(k)));return i;
 };
 const triangle=(a,b,c,reverse=false)=>{idx.push(a,reverse?c:b,reverse?b:c);};
 const face=(a,b,c,d,reverse=false)=>{triangle(a,b,c,reverse);triangle(a,c,d,reverse);};
 function rect(points,tag,u0,u1,gain=1,reverse=false){
  const r=points.map((q,j)=>vert(q,tag,j===1||j===2?u1:u0,j>=2?.90:.08,gain));
  face(...r,reverse);
 }
 function box(x,y,z,w,h,d,tag,gain=1){
  const a=[x-w/2,y-h/2,z-d/2],b=[x+w/2,y-h/2,z-d/2],c=[x+w/2,y-h/2,z+d/2],e=[x-w/2,y-h/2,z+d/2];
  const top=p=>[p[0],p[1]+h,p[2]],A=top(a),B=top(b),C=top(c),E=top(e);
  rect([E,C,B,A],tag,.08,.92,gain);rect([b,a,e,c],tag,.08,.91,gain*.70);
  for(const [P,Q,R,S]of [[a,b,B,A],[b,c,C,B],[c,e,E,C],[e,a,A,E]])rect([P,Q,R,S],tag,.09,.91,gain*.83);
 }
 function tube(points,rad,tag,sides=5,gain=.98){
  const rings=points.map((P,j)=>{
   const u=normalize(subtract(points[Math.min(j+1,points.length-1)],points[Math.max(j-1,0)]));
   const n=normalize(cross(u,Math.abs(u[1])>.80?[1,0,0]:[0,1,0])),v=cross(u,n);
   return Array.from({length:sides},(_,i)=>{
    const t=tau*i/sides,r=Array.isArray(rad)?rad[j]:rad,jog=add(mul(n,r*Math.cos(t)),mul(v,r*Math.sin(t)));
    return vert(add(P,jog),tag,j/(points.length-1),i/(sides-1),gain);
   });
  });
  for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){
   const k=(j+1)%sides;face(rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]);
  }
  for(const [r,reverse]of [[rings[0],true],[rings.at(-1),false]])for(let i=1;i<sides-1;i++)triangle(r[0],r[i],r[i+1],reverse);
 }
 function group(name,f){const start=idx.length;f();strata[name]={first:start/3,count:(idx.length-start)/3};}
 const zrows=Array.from({length:27},(_,i)=>-2.25+i*4.50/26);
 const y=(z,j)=>height[j]+(sheer(z)-.294)*(.59+.082*j);
 const X=(z,j)=>halfWidth(z)*across[j];
 group('hull',()=>{
  for(const side of [-1,1])for(let j=0;j<5;j++){
   const outer=zrows.map((z,i)=>{
    const tone=.91+.07*hash(i,j)+(j===3?.12:0),tag=j<2?'wet':'dry';
    return [vert([side*(X(z,j)+(j===0?0:.009)),y(z,j)-.006,z],tag,i/26,.10,tone*.82),
     vert([side*X(z,j+1),y(z,j+1)+.009,z],tag,i/26,.93,tone)];
   });
   for(let k=1;k<outer.length;k++)face(outer[k-1][0],outer[k][0],outer[k][1],outer[k-1][1],side<0);
  }
  for(let i=1;i<zrows.length;i++){
   const a=zrows[i-1],b=zrows[i];
   rect([[-X(a,0),y(a,0),a],[-X(b,0),y(b,0),b],[X(b,0),y(b,0),b],[X(a,0),y(a,0),a]],'wet',i/28,(i+1)/28,.75);
   for(const s of [-1,1]){
    const P=(z,j)=>[s*(X(z,j)-Math.min(.024,halfWidth(z)*.46)),y(z,j)+.015,z];
    rect([P(a,0),P(a,3),P(b,3),P(b,0)],'wet',(i-1)/26,i/26,.72,s===-1);
    rect([P(a,3),P(a,5),P(b,5),P(b,3)],'dry',(i-1)/26,i/26,.80,s===-1);
   }
  }
  for(const z of [-2.25,2.25]){
   rect([[-X(z,5),y(z,0),z],[X(z,5),y(z,0),z],[X(z,5),y(z,5),z],[-X(z,5),y(z,5),z]],'wet',.17,.23,.78,z<0);
  }
  for(const s of [-1,1]){
   tube(zrows.map(z=>[s*X(z,5),sheer(z)+.014,z]),zrows.map(z=>.021+.006*(1-Math.abs(z)/2.25)),'dry',5,1.16);
   tube(zrows.filter((_,i)=>i%2===0).map(z=>[s*(X(z,3)+.013),y(z,3)-.013,z]),.010,'wet',4,.78);
  }
 });
 group('fittings',()=>{
  for(let i=0;i<19;i++){
   const z=-1.72+i*.183,w=halfWidth(z)*1.54-.043;
   box(.005,.020,z,w,.062,.174,'dry',.81+hash(i,27)*.24);
  }
  for(const z of [-1.31,-.34,1.53]){
   const w=halfWidth(z)*1.84-.025;
   for(const s of [-1,1]){
    const pts=[[s*w*.26,-.051,z],[s*w*.39,.046,z],[s*w*.474,.205,z],[s*w*.496,.274,z]];
    tube(pts,.026,'wet',4,.86);
   }
   box(0,.216,z,w,.062,.176,'dry',1.12);
   for(const s of [-1,1])tube([[s*w*.39,.244,z-.035],[s*w*.39,.253,z-.035]],.012,'wet',6,.68);
  }
  const loom=[[-.41,.243,-1.48],[-.438,.252,-.36],[-.45,.285,.46],[-.491,.325,1.63]];
  tube(loom,[.024,.030,.031,.024],'dry',6,1.05);
  rect([[-.493,.323,1.56],[-.398,.322,1.72],[-.423,.320,2.01],[-.529,.323,1.96]],'dry',.20,.84,1.17);
  rect([[-.529,.309,1.96],[-.423,.306,2.01],[-.398,.309,1.72],[-.493,.31,1.56]],'dry',.22,.82,.82);
  rect([[-.529,.323,1.96],[-.423,.320,2.01],[-.423,.306,2.01],[-.529,.309,1.96]],'dry',.53,.85,.66);
  box(.25,.095,-.97,.22,.14,.33,'wet',.83);
  box(.24,.173,-.97,.245,.033,.345,'dry',.91);
 });
 function sack(cx,z0,h,w,l,angle,shade,bend){
  const c=Math.cos(angle),s=Math.sin(angle);
  const rings=[[-1,.19],[-.91,.67],[-.72,.95],[-.47,1],[-.17,1],[.12,.96],[.39,.87],[.63,.78],[.78,.51],[.86,.27],[.93,.31],[1,.26]];
  const P=(t,a,r)=>{
   const sn=Math.sin(a),co=Math.cos(a),wx=Math.sign(co)*Math.pow(Math.abs(co),.76),wy=Math.sign(sn)*Math.pow(Math.abs(sn),.81);
   const fold=(.009+.011*Math.abs(t))*Math.sin(a*4.0+t*6.7)+.007*Math.cos(a*7.2-t*4.1);
   const X=(w*r+fold)*wx+bend*t*t*Math.sign(t),Z=l*t+.026*wx*(1-Math.abs(sn))+.013*Math.sin(a*3.0+t);
   let Y=h+.026*t+wy*(.144*r+fold*.58);
   Y=Math.max(.056+.014*Math.abs(t),Y); // settled on the floorboards
   return [cx+X*c+Z*s,Y,z0-X*s+Z*c];
  };
  const n=18,vs=rings.map(([t,r],j)=>Array.from({length:n+1},(_,i)=>{
   const a=tau*i/n,V=P(t,a,r),gain=shade*(.88+.18*Math.max(0,Math.sin(a))+.044*Math.sin(i*1.53+j*2.47));
   return vert(V,'jute',i/n,(t+1)/2,gain);
  }));
  for(let i=1;i<vs.length;i++)for(let j=0;j<n;j++)face(vs[i-1][j],vs[i-1][j+1],vs[i][j+1],vs[i][j],true);
  for(const j of [0,rings.length-1]){
   const [t,r]=rings[j],p=vert(P(t,0,0),'jute',.38,.85,shade*.85);
   for(let k=0;k<n;k++)triangle(p,vs[j][k],vs[j][k+1],j!==0);
  }
  // Loose running stitch follows the shoulder; short raised thread, not labels.
  const seam=1.14;
  for(let i=0;i<rings.length-3;i++){
   const A=rings[i],B=rings[i+1],m=(A[0]+B[0])/2,r=(A[1]+B[1])/2;
   const lift=P(m,seam,r);lift[1]+=.009;
   const from=P(m-.027,seam-.023,r);from[1]+=.009;const to=P(m+.027,seam+.031,r);to[1]+=.009;
   tube([from,lift,to],.0043,'rope',4,1.23);
  }
  for(const t of [.855,.872]){
   const knot=Array.from({length:13},(_,j)=>P(t,tau*j/12,.282));
   tube(knot,.007,'rope',4,.93);
  }
  const k=P(.89,1.54,.32);
  tube([k,add(k,[.016,.022,.011]),add(k,[.040,.013,.028]),add(k,[.061,-.011,.042])],.008,'rope',4,1.05);
 }
 group('cargo',()=>{
  sack(-.255,.78,.195,.226,.410,-.15,1.10,.018);
  sack(.257,.99,.191,.213,.355,.27,.88,-.019);
  // Low triangular hand-woven mat under the queue side of the load.
  rect([[-.53,.050,.15],[.03,.052,.143],[.24,.052,1.34],[-.49,.052,1.27]],'jute',.12,.91,.66);
 });
 group('mooring',()=>{
  const a=DINGI_HITCH;
  const ring=Array.from({length:25},(_,i)=>{
   const t=i*tau/12;return [a[0]-.016+.027*Math.cos(t),a[1]+.015+.029*Math.sin(t),a[2]-.10+i*.0051];
  });
  tube(ring,.0125,'rope',5,1.08);
  tube([a,add(a,[-.013,.025,.006]),add(a,[-.044,.042,.009]),add(a,[-.087,.013,-.013]),add(a,[-.107,-.024,-.020])],.013,'rope',5,1.07);
  const c=Array.from({length:32},(_,j)=>{const t=j*.42,r=.080+.008*j/6;return [.534+r*Math.cos(t),.153+.0026*j,-.26+r*.63*Math.sin(t)];});
  tube(c,.012,'rope',5,1.05);
  tube([c.at(-1),[.631,.197,-.206],[.668,.250,-.141],[.704,.312,-.086]],.012,'rope',5,1.05);
 });
 const nor=new Float32Array(pos.length);
 for(let i=0;i<idx.length;i+=3){
  const [a,b,c]=idx.slice(i,i+3).map(k=>k*3);
  const n=cross(subtract(pos.slice(b,b+3),pos.slice(a,a+3)),subtract(pos.slice(c,c+3),pos.slice(a,a+3)));
  if(Math.hypot(...n)<1e-10)throw Error('Dingi has degenerate face');
  for(const j of [a,b,c])for(let k=0;k<3;k++)nor[j+k]+=n[k];
 }
 for(let i=0;i<nor.length;i+=3){
  const L=Math.hypot(nor[i],nor[i+1],nor[i+2]);
  if(!L)throw Error('Dingi has unreferenced vertex');
  for(let k=0;k<3;k++)nor[i+k]/=L;
 }
 if(Object.keys(strata).join()!==designGroups.join())throw Error('Dingi groups diverged');
 return {pos:Float32Array.from(pos),nor,uv:Float32Array.from(uv),colFloat:Float32Array.from(col),idx:Uint16Array.from(idx),strata};
}
