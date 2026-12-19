export const STANDARD_DISTRICT_EVICT=340;

export function ownDistrictModels(roots){
 const geometry=new Set(),materials=new Set(),textures=new Set(),bitmaps=new Set(),skeletons=new Set();
 for(const root of roots)root.traverse(o=>{
  if(o.geometry)geometry.add(o.geometry);
  if(o.skeleton)skeletons.add(o.skeleton);
  for(const m of [o.material].flat())if(m)materials.add(m);
 });
 for(const m of materials)for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
 for(const t of textures)if(t.source?.data?.close)bitmaps.add(t.source.data);
 const stats={models:roots.length,geometries:geometry.size,materials:materials.size,textures:textures.size,bitmaps:bitmaps.size};
 let disposed=false;
 return {stats,dispose(){
  if(disposed)return;
  disposed=true;
  for(const root of roots)root.removeFromParent();
  for(const m of materials)m.dispose();
  for(const t of textures)t.dispose();
  for(const b of bitmaps)b.close();
  for(const g of geometry)g.dispose();
  for(const s of skeletons)s.dispose();
 }};
}

export async function openDistrictModels(urls,{signal,open}){
 const completed=[];
 const settled=await Promise.allSettled(urls.map(async url=>{
  signal.throwIfAborted();
  const root=await open(url,signal);
  if(root!==null)completed.push(root);
  return root;
 }));
 const failure=settled.find(r=>r.status==='rejected');
 if(signal.aborted||failure){
  ownDistrictModels(completed).dispose();
  signal.throwIfAborted();
  throw failure.reason;
 }
 const roots=settled.map(r=>r.value).filter(root=>root!==null);
 return {roots,...ownDistrictModels(roots)};
}
