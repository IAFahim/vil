import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import {hallSkyBytes} from './market-sky-atlas-data.mjs';

// Analytic zinc leaf envelopes from the published hall's editable builder.
// Each leaf intersects an upward ray in hall-local coordinates; low eaves and
// the raised clerestory remain separate. No change to sun, collision or GLB.
const leaves=[-1,1].flatMap(s=>[
 [12.61,.72,5,5.43+.72*(2.13/4.28),-s*(2.13/4.28),s],
 [12.69,0,1.38,6.17,-s*(.53/1.38),s]
]);
const rays=Array.from({length:96},(_,i)=>{
 const ring=Math.floor(i/16),step=i%16,rad=Math.sqrt((ring+.5)/6),phase=(step+ring*.38196601125)*Math.PI/8;
 return [rad*Math.cos(phase),Math.sqrt(1-rad*rad),rad*Math.sin(phase)];
});
const project=rays.map(([dx,dy,dz])=>leaves.map(([length,inner,outer,peak,slope,side])=>
 [length,inner,outer,peak,slope,side,1/(dy-slope*dz),dx,dz]));

export function hallRoofOcclusion(x,y,z) {
 let blocked=0;
 for(const row of project){
  for(const [length,inner,outer,peak,slope,side,inv,dx,dz] of row){
   const t=(peak+slope*z-y)*inv, hit=side*(z+dz*t);
   if(t>.02&&hit>=inner&&hit<=outer&&Math.abs(x+dx*t)<=length){blocked++;break;}
  }
 }
 return blocked/project.length;
}

const extent=[15.8,8.0],base=.15,top=6.40;
const nX=53,nZ=31,nY=6;
const smooth=(a,b)=>{const t=Math.min(1,Math.max(0,a/b));return t*t*(3-2*t);};
export function buildHallSkyMap(){
 const bytes=new Uint8Array(nX*nZ*nY);
 for(let j=0;j<nY;j++)for(let k=0;k<nZ;k++)for(let i=0;i<nX;i++){
  const x=(2*i/(nX-1)-1)*extent[0],z=(2*k/(nZ-1)-1)*extent[1],y=base+j/(nY-1)*(top-base);
  const fade=smooth(extent[0]-Math.abs(x),2.3)*smooth(extent[1]-Math.abs(z),1.8);
  bytes[(j*nZ+k)*nX+i]=Math.round(hallRoofOcclusion(x,y,z)*fade*255);
 }
 return {bytes,nX,nZ,nY};
}

let hallSky;
function atlas(){
 if(hallSky)return hallSky;
 const bytes=Uint8Array.from(atob(hallSkyBytes),x=>x.charCodeAt(0));
 hallSky=new T.DataTexture(bytes,nX,nZ*nY,T.RedFormat,T.UnsignedByteType);
 hallSky.unpackAlignment=1;hallSky.minFilter=T.LinearFilter;hallSky.magFilter=T.LinearFilter;
 hallSky.generateMipmaps=false;hallSky.needsUpdate=true;
 return hallSky;
}

class HallLightMaterial extends T.MeshStandardMaterial {
 onBeforeCompile(shader){
  shader.uniforms.marketSky={value:atlas()};
  shader.vertexShader='varying vec3 marketLightPoint;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\nmarketLightPoint=position;');
  shader.fragmentShader=`uniform sampler2D marketSky;
varying vec3 marketLightPoint;
float hallBlockedSky(){
 vec2 xz=clamp(marketLightPoint.xz/vec2(${extent[0]},${extent[1].toFixed(1)})*.5+.5,0.,1.);
 float yf=clamp((marketLightPoint.y-${base})/${(top-base).toFixed(2)},0.,1.)*${nY-1}.;
 float lo=floor(yf),hi=min(lo+1.,${nY-1}.);
 vec2 uv=vec2((xz.x*${nX-1}.+.5)/${nX}.,xz.y*${nZ-1}.+.5);
 float a=texture2D(marketSky,vec2(uv.x,(uv.y+lo*${nZ}.)/${nZ*nY}.)).r;
 float b=texture2D(marketSky,vec2(uv.x,(uv.y+hi*${nZ}.)/${nZ*nY}.)).r;
 return mix(a,b,fract(yf));
}\n`+shader.fragmentShader.replace('#include <lights_fragment_maps>',
  '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\n irradiance *= 1.0 - 0.58 * hallBlockedSky();\n#endif');
 }
}

export function applyCanalHallSky(root){
 const materials=new Map();
 // Base glTF positions are hall-local; all these seven glTF nodes have identity
 // local transforms. The separate exterior roof shell keeps its original light.
 const clone=m=>{
  if(!m?.isMeshStandardMaterial||m.isMeshPhysicalMaterial)return m;
  if(!materials.has(m))materials.set(m,new HallLightMaterial().copy(m));
  return materials.get(m);
 };
 root.traverse(o=>{
  if(o.isMesh&&!String(o.name).startsWith('03')){
   o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);
  }
 });
 return materials.size;
}
