// A site-specific replacement for the remaining unusually steep dry bank.
// No change to the general-purpose uniform foundation limits.
export const STEEP_HOME=Object.freeze({id:'bazaar-spine-90-1',x:6839.119434009602,z:2826.3554110908626});
const swatch=[0x776153,0x7c6756,0x7b6250,0x806b58,0x776253,0x846e5b,0x796454];
const divide=[-.50,-.285,-.034,.216,.50];
export function steepPlinth(f,width,depth,bed,wet,waterLevel){
 if(f?.id!==STEEP_HOME.id||f.kind!=='house'||f.roadId!=='bazaar-spine'||f.hero||f.landmark||
    Math.hypot(f.x-STEEP_HOME.x,f.z-STEEP_HOME.z)>.001||![f.y,f.rotation,width,depth,waterLevel].every(Number.isFinite)||width<7||width>9||depth<5||depth>7)return null;
 const c=Math.cos(f.rotation),s=Math.sin(f.rotation),
 world=(u,v)=>[f.x+c*u+s*v,f.z-s*u+c*v];
 // Prove entire roof footprint dry independently of the snapped render bed.
 for(let i=0;i<=9;i++)for(let j=0;j<=8;j++){
  if(!(wet(...world((i/9-.5)*width,(j/8-.5)*depth)).d>=2.40))return null;
 }
 const full=bed(f.x,f.z,width/2,depth/2,c,s);
 if(!full||!Number.isFinite(full.min+full.max)||full.max-full.min<1.50||full.max-full.min>1.78||full.min<=waterLevel+.10)return null;
 const sections=[];
 for(let i=1;i<divide.length;i++){
  const a=divide[i-1]*depth,b=divide[i]*depth,mid=(a+b)*.5;
  const q=bed(...world(0,mid),width*.5,(b-a)*.5,c,s);
  if(!q||!Number.isFinite(q.min+q.max)||q.max-q.min>.88||q.min<=waterLevel+.12)return null;
  const bottom=Math.min(-.045,q.min-f.y-.035),top=.032;
  if(-bottom>1.50)return null;
  sections.push({a,b,z:mid,w:width,d:b-a,bottom,top,shade:[0x786354,0x776253,0x7a6555,0x7d6857][i-1]});
 }
 return {sections,w:width,d:depth};
}
export function plinthCourses({w,d,sections}){
 const positions=[],indices=[],colors=[],it=(k,n)=>(Math.imul(k+987,1529957)+Math.imul(n,85961))>>>10;
 function frontFacing(a,b,c,d,color,reverse){
  const i=positions.length/3;positions.push(...a,...b,...c,...d);
  const value=swatch[color%swatch.length];for(let j=0;j<4;j++)colors.push(value);
  indices.push(...(reverse?[i,i+2,i+1,i,i+3,i+2]:[i,i+1,i+2,i,i+2,i+3]));
 }
 // Flat recessed joints and tiny step offsets rather than a tiled screenshot.
 // Cap, top and property footprint are unchanged; faces protrude only ~3 mm.
 function coursing(a,b,bottom,pt,seed,reverse){
  const start=.014,spacing=.126;
  for(let n=0;n<14;n++){
   const high=start-spacing*n-.008,low=Math.max(high-spacing+.012,bottom+.012);
   if(high-low<.038)break;
   let x=a-(n%2)*.20,k=0;
   while(x<b){
    const l=.33+(it(seed+n,k++)%111)*.0013,i=Math.max(a+.006,x+.006),j=Math.min(b-.006,x+l-.005);x+=l;
    if(j-i<.047)continue;
    const tint=it(k+seed,n)%7,jitter=(it(k+2*n,seed)%7-3)*.0004;
    frontFacing(pt(i,low+jitter),pt(j,low),pt(j,high),pt(i,high+jitter),tint,reverse);
   }
  }
 }
 const x=w*.5+.003,back=-d*.5-.003;
 coursing(-w*.5,w*.5,sections[0].bottom,(u,y)=>[u,y,back],21,true);
 for(const [i,j] of sections.entries()){
  for(const side of [-1,1])coursing(j.a+(i?.016:0),j.b-(i<3?.016:0),j.bottom,(z,y)=>[side*x,y,z],13+i*9,side>0);
 }
 return {positions,indices,colors};
}
