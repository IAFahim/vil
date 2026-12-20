export const NO_ATLAS_LANDING=Symbol('No nearby accessible bank');
const RETARGET=Symbol('Landing crossed a tile boundary');

// The first dry projection predates detached colliders. Recheck against the
// complete staged window; certify any neighboring owner before publication.
export async function commitAtlasDestination(start,survey,signal,{prepare,owner,project}){
 let destination=start;
 try{
  const commit=await prepare(start,signal,window=>{
   if(survey)return true;
   destination=project(start,window);
   if(!destination)throw NO_ATLAS_LANDING;
   if(owner(destination)!==owner(start))throw RETARGET;
   return true;
  });
  signal.throwIfAborted();commit();return destination;
 }catch(e){if(e!==RETARGET)throw e;}
 signal.throwIfAborted();
 const commit=await prepare(destination,signal,window=>{
  const point=project(destination,window);
  if(!point||point[0]!==destination[0]||point[1]!==destination[1])throw NO_ATLAS_LANDING;
  return true;
 });
 signal.throwIfAborted();commit();return destination;
}

// Historic analytic nav can say dry even when the real coarse triangle is
// submerged. Check the existing avatar radius at the candidate shore only.
export function renderedShoreClear([x,z],water,sample){
 for(let i=-1;i<8;i++){
  const a=i*Math.PI/4,r=i<0?0:.28;
  const h=sample(x+Math.cos(a)*r,z+Math.sin(a)*r);
  if(!Number.isFinite(h)||h<water+.01)return false;
 }
 return true;
}
