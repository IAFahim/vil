// Seal the ends of a procedural roof without changing walls, eaves or the
// footprint. The roof boards already overhang in Z; intersect both slightly
// instead of leaving an illuminated slit between independently built parts.
export function gableFaces(w,d,pad,wallHeight,halfRoof,rise){
 const x=w*.5+.005,bottom=pad+wallHeight-.025;
 const end=pad+wallHeight+rise*(1-x/halfRoof);
 const top=pad+wallHeight+rise;
 const faces=[];
 for(const side of [1,-1]){
  const z=side*(d*.5+.003);
  const p=[[-x,bottom,z],[x,bottom,z],[x,end,z],[0,top,z],[-x,end,z]];
  for(const tri of [[0,1,3],[1,2,3],[0,3,4]])for(const i of side>0?tri:[tri[0],tri[2],tri[1]])faces.push(...p[i]);
 }
 return faces;
}
