// Material-only wear for the east half of the actual Haat floor. Coordinates
// come from the editable hall, not the camera or a shadow-map projection.
export const HAAT_MASONRY_SURFACE=Object.freeze({width:320,height:192,x0:.1,x1:12.325,z0:-4.65,z1:4.65,y:.48});
const {width,height,x0,x1,z0,z1}=HAAT_MASONRY_SURFACE;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const hash=(x,z)=>{
 let a=Math.imul(x,0x45d9f3b)^Math.imul(z,0x27d4eb2d)^0x143212ad;
 a=Math.imul(a^(a>>>16),0x7feb352d);a=Math.imul(a^(a>>>15),0x846ca68b);
 return ((a^(a>>>16))>>>0)/4294967295;
};
function noise(x,z){
 const ix=Math.floor(x),iz=Math.floor(z),u=ease(x-ix),v=ease(z-iz);
 return mix(mix(hash(ix,iz),hash(ix+1,iz),u),mix(hash(ix,iz+1),hash(ix+1,iz+1),u),v);
}
const feet=[-1,1].flatMap(s=>[
 ...[1.85,3.7,7.4,11.1].map(x=>[x,s*4.14,.23,.23]),
 ...[5.28,9].flatMap(x=>[-1.17,1.17].flatMap(dx=>[-.32,.32].map(dz=>[x+dx,s*2.37+dz,.055,.055])))
]);

// Brush abrasion (R), absorbed surface damp (G), soft fixture contact (B),
// and coverage (A). No sun is painted in, and no texture from a reference.
export function hallMasonryAt(x,z){
 const alpha=ease((x-x0)/.85)*ease((x1-x)/.42)*ease((z-z0)/.34)*ease((z1-z)/.34);
 if(!alpha)return [0,0,0,0];
 const dirt=noise(x*.66+18,z*.85), grit=noise(x*15.9,z*15.9), fine=noise(x*25-28,z*23.9);
 const walkZ=.16*Math.sin(x*.6)+.11*Math.sin(x*1.38+1.4);
 const walk=ease(1-Math.abs(z-walkZ)/1.49);
 const turn=ease(1-Math.abs(x-9.77+.18*z)/.95)*ease((-.5-z)/1.15);
 // Local trowel patch that stops at the east landing edge, not a repeated tiling grid.
 const repair=ease((x-8.66+.11*z+.12*(noise(x*1.22,z*2.3)-.5))/.31)*ease((-.22-z+.08*Math.cos(x*3))/.36);
 const arc=.5+.5*Math.cos((z+.042*(x-7.6)*(x-7.6))*(31+4*Math.sin(x*.51)));
 const worn=clamp(.21+.37*walk+.19*turn+.12*repair+.13*(dirt-.5)+.14*(grit-.5)+.045*(arc-.5)*walk);
 const eave=ease((Math.abs(z+.14*Math.sin(x*1.57)+.20*Math.sin(x*.91+z))-2.75)/1.68);
 const runnel=ease(1-Math.abs(z-3.7-(noise(x*.45,9.31)-.5)*.43)/.46)*ease((11.4-x)/.9);
 const wet=clamp(eave*(.36+.47*noise(x*1.46,z*1.04)+.11*fine)+.27*runnel)*(1-.61*walk);
 let contact=0;
 for(const [cx,cz,rx,rz] of feet){
  const dx=Math.max(0,Math.abs(x-cx)-rx);if(dx>=.35)continue;
  const dz=Math.max(0,Math.abs(z-cz)-rz);if(dz>=.35)continue;
  const d=Math.hypot(dx,dz);
  contact=Math.max(contact,ease(1-d/.35));
 }
 return [worn,wet,contact,alpha];
}
export function hallMasonryBytes(){
 const bytes=new Uint8Array(width*height*4);
 for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++){
  const c=hallMasonryAt(mix(x0,x1,i/(width-1)),mix(z0,z1,j/(height-1)));
  for(const sample of c)bytes[k++]=Math.round(255*sample);
 }
 return bytes;
}
