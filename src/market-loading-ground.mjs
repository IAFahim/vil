// Terrain seat for the Canal Haat's original cart and two crates only.
// Keep the cart level on two short timber parking blocks; adapt just the
// crate bases and preserve each lid/strap/sack's offset from its crate top.
const groundMargin=.018,rimOverlap=.006,blockWidth=.13,blockDepth=.23;
// Existing 16-panel rim: the bottom end of a .053 m beam, radius .58 at
// its lower cap, pitched 11.25°. Both wheels share the same signed offset.
const rimRadius=.053*.58,angle=Math.PI/16,rimY=.06-rimRadius*Math.cos(angle),rimZ=.28+rimRadius*Math.sin(angle);
const moved=(p,y)=>p.shape==='beam'?{...p,a:[p.a[0],p.a[1]+y,p.a[2]],b:[p.b[0],p.b[1]+y,p.b[2]]}:
 {...p,point:[p.point[0],p.point[1]+y,p.point[2]]};
export function seatMarketLoading(recipe,feature,bedRange,canBuild) {
 if(!feature||!bedRange||!canBuild||!recipe.sections)return recipe;
 const {x,y,z,rotation:r}=feature,{cart,first,second}=recipe.sections;
 const c=Math.cos(r),s=Math.sin(r),world=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
 function bed(u,v,w,d){
  for(const a of [-w/2,0,w/2])for(const b of [-d/2,0,d/2])if(!canBuild(...world(u+a,v+b)))return null;
  const g=bedRange(...world(u,v),w/2,d/2,c,s);
  return g&&[g.min,g.max].every(Number.isFinite)&&g.max>=g.min?g:null;
 }
 const wheels=[-1.16,.20].map(u=>({u,g:bed(u,rimZ,blockWidth,blockDepth)}));
 const crates=[first,second].map((i,j)=>{
  const end=j===0?second:recipe.parts.length,p=recipe.parts[i],[u,h,v]=p.point,[w,H,d]=p.scale;
  const g=bed(u,v,w,d); if(!g||g.max-g.min>.16)return null;
  const dy=g.max+.012-(y+h-H/2),extend=g.max-g.min+.012+groundMargin;
  return {i,end,dy,extend};
 });
 if(wheels.some(w=>!w.g)||crates.some(f=>!f||f.dy>.06||f.dy<-.70))return recipe;
 const top=Math.max(...wheels.map(w=>w.g.max))+.037,drop=top-rimOverlap-y-rimY;
 if(drop>.04||drop<-.85||wheels.some(w=>top-w.g.min>.34))return recipe;
 const parts=recipe.parts.map((p,i)=>{
  if(i>=cart&&i<first)return moved(p,drop);
  const f=crates.find(a=>i>=a.i&&i<a.end);
  if(!f)return p;
  const q=moved(p,f.dy);
  if(i===f.i){q.point[1]-=f.extend/2;q.scale=[p.scale[0],p.scale[1]+f.extend,p.scale[2]];}
  return q;
 });
 for(const {u,g} of wheels){
  const bottom=g.min-groundMargin;
  parts.push({shape:'box',point:[u,(bottom+top)/2-y,rimZ],scale:[blockWidth,top-bottom,blockDepth],
   color:0x605741,roll:0,pitch:0,yaw:0});
 }
 return {...recipe,parts};
}
