// The last 135 m of the walk keeps the original opaque meshes. Make the
// approach visible before that, and begin fetching while still out of view.
const walk=Object.freeze({opaque:135,visible:183,fetch:250});
const survey=Object.freeze({opaque:220,visible:270,fetch:338});
export const districtRevealRange=(overview=false)=>overview?survey:walk;

export function districtRevealAt(distance,overview=false){
 const {opaque,visible,fetch}=districtRevealRange(overview);
 const t=Math.max(0,Math.min(1,(visible-distance)/(visible-opaque)));
 return {amount:Number.isFinite(t)?t*t*(3-2*t):0,fetch:distance<=fetch};
}

// No blended meshes: fragments either write ordinary color/depth or are
// discarded. Only the intermediate band uses clones; at full coverage the
// exact original material and shadow flags are restored.
export function bindDistrictReveal(asset){
 const original=[],pairs=new Map();
 asset.traverse(o=>{if(o.isMesh)original.push({o,material:o.material,casts:o.castShadow});});
 function clone(m){
  let f=pairs.get(m);
  if(!f){f=m.clone();f.alphaHash=true;pairs.set(m,f);}
  return f;
 }
 let phase=-1;
 return amount=>{
  const next=amount<=0?0:amount>=1?2:1;
  if(next!==phase){
   asset.visible=next>0;
   if(next)for(const {o,material,casts} of original){
    o.material=next===2?material:Array.isArray(material)?material.map(clone):clone(material);
    o.castShadow=next===2&&casts;
   }
   phase=next;
   if(next===1)for(const [m,f] of pairs)f.opacity=m.opacity*amount;
   return true;
  }
  if(next===1)for(const [m,f] of pairs)f.opacity=m.opacity*amount;
  return false;
 };
}
