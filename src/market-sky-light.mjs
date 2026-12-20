import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import {hallSkyBytes} from './market-sky-atlas-data.mjs';
import {HAAT_MASONRY_SURFACE} from './haat-hall-masonry.mjs';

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

export async function loadHallWear({
 url=new URL('../assets/canal-market/surfaces/east-aisle-wear.rgba.gz',import.meta.url),
 fetchBytes,signal
}={}){
 const {width,height}=HAAT_MASONRY_SURFACE,size=width*height*4;
 try{
  const request=fetchBytes??globalThis.fetch;
  if(typeof request!=='function')return null;
  if(!signal){
   if(typeof globalThis.AbortSignal?.timeout!=='function')return null;
   signal=globalThis.AbortSignal.timeout(1500);
  }
  if(signal.aborted)return null;
  const response=await request(url,{signal});
  if(!response.ok||!response.body)return null;
  const raw=await response.arrayBuffer();
  // Some static hosts may deliver this pre-baked body decoded already.
  const head=new Uint8Array(raw,0,Math.min(raw.byteLength,2));
  const gzip=head[0]===0x1f&&head[1]===0x8b;
  const Decoder=globalThis.DecompressionStream;
  if(gzip&&typeof Decoder!=='function')return null;
  const data=gzip
   ?new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new Decoder('gzip'))).arrayBuffer())
   :new Uint8Array(raw);
  if(signal.aborted||data.length!==size)return null;
  const texture=new T.DataTexture(data,width,height,T.RGBAFormat,T.UnsignedByteType);
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
 }catch{return null;} // Preserve stock roof shade if the optional bake is unavailable.
}

class HallMasonryMaterial extends HallLightMaterial {
 copy(source){
  super.copy(source);this.hallWear=source.hallWear??null;return this;
 }
 onBeforeCompile(shader){
  super.onBeforeCompile(shader);
  shader.uniforms.hallWear={value:this.hallWear};
  const {x0,x1,z0,z1,y,width,height}=HAAT_MASONRY_SURFACE;
  shader.fragmentShader='uniform sampler2D hallWear;\n'+shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
   vec4 mortarWear=vec4(0.);
   vec2 tc=((marketLightPoint.xz-vec2(${x0},${z0}))/vec2(${x1-x0},${z1-z0})*
     vec2(${width-1}.,${height-1}.)+.5)/vec2(${width}.,${height}.);
   vec2 wearDx=dFdx(tc),wearDy=dFdy(tc);
   if (abs(marketLightPoint.y-${y})<.001 && marketLightPoint.x>${x0} && marketLightPoint.x<${x1} &&
       marketLightPoint.z>${z0} && marketLightPoint.z<${z1}) {
    mortarWear=textureGrad(hallWear,tc,wearDx,wearDy);
    vec3 aggregate=mix(vec3(1.),clamp(diffuseColor.rgb/vec3(.287,.275,.207),.6,1.6),.48);
    vec3 dry=mix(vec3(.176,.159,.128),vec3(.425,.385,.309),mortarWear.r)*aggregate;
    vec3 damp=mix(dry,vec3(.087,.108,.099)*aggregate,mortarWear.g*.78);
    diffuseColor.rgb=mix(diffuseColor.rgb,damp*(1.-.45*mortarWear.b),mortarWear.a);
   }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,mix(.91,.52,mortarWear.g),mortarWear.a*.94);`)
   .replace('irradiance *= 1.0 - 0.58 * hallBlockedSky();', `float roofBlocked=hallBlockedSky();
    irradiance *= 1.0 - 0.58 * roofBlocked;
    // Warm diffuse bounce from the sheltered dusty wall, driven by the live
    // hemisphere and blocked-sky field, not an emissive/painted sunny patch.
    irradiance += irradiance * vec3(.17,.076,.018) * smoothstep(.31,.86,roofBlocked) *
       (1.-mortarWear.g) * (1.-mortarWear.b) * mortarWear.a;`);
 }
}

// Local bounce and wear on the existing east spice-bay vessels: ceramics
// keep their original shapes and textures, and the fish/rice/produce stays stock.
class HallSpiceGoodsMaterial extends HallLightMaterial {
 onBeforeCompile(shader){
  super.onBeforeCompile(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
   float spiceBay=smoothstep(7.63,7.80,marketLightPoint.x)*(1.-smoothstep(10.12,10.37,marketLightPoint.x))*
     smoothstep(1.87,2.07,marketLightPoint.z)*(1.-smoothstep(2.72,2.84,marketLightPoint.z));
   float clay=smoothstep(.015,.12,diffuseColor.r-diffuseColor.g);
   float enamel=smoothstep(.014,.071,diffuseColor.g-diffuseColor.r);
   float shoulder=exp(-pow((marketLightPoint.y-1.682)/.047,2.));
   float wash=(.5+.5*sin(marketLightPoint.x*49.8+sin(marketLightPoint.y*41.3)*.63));
   vec3 clayWear=vec3(.077,.036,.015)*(0.22+0.78*wash)*shoulder*clay;
   vec3 enamelWear=vec3(.014,.038,.037)*(0.25+0.75*wash)*shoulder*enamel;
   diffuseColor.rgb += spiceBay*(clayWear+enamelWear);
  `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.46,enamel*spiceBay*(.67-.25*shoulder));`)
   .replace('irradiance *= 1.0 - 0.58 * hallBlockedSky();', `float roofBlocked=hallBlockedSky();
    irradiance *= 1.0 - 0.58 * roofBlocked;
    float openSide=smoothstep(1.96,2.61,marketLightPoint.z);
    vec3 sideBounce=mix(vec3(.31,.46,.51),vec3(.62,.39,.24),clay);
    irradiance += irradiance*sideBounce*max(clay,enamel)*spiceBay*mix(.58,1.,openSide);`);
 }
}

export function applyCanalHallSky(root,masonry=null){
 const materials=new Map(),floorMaterials=new Map(),spiceMaterials=new Map();
 // Base glTF positions are hall-local; all these seven glTF nodes have identity
 // local transforms. The separate exterior roof shell keeps its original light.
 const clone=(m,floor,spice)=>{
  if(!m?.isMeshStandardMaterial||m.isMeshPhysicalMaterial)return m;
  const variants=floor?floorMaterials:spice?spiceMaterials:materials;
  if(!variants.has(m)){
   const material=(floor?new HallMasonryMaterial():spice?new HallSpiceGoodsMaterial():new HallLightMaterial()).copy(m);
   if(floor)material.hallWear=masonry;
   variants.set(m,material);
  }
  return variants.get(m);
 };
 root.traverse(o=>{
  if(o.isMesh&&!String(o.name).startsWith('03')){
   const floor=masonry&&String(o.name).startsWith('01'),spice=masonry&&String(o.name).startsWith('05');
   o.material=Array.isArray(o.material)?o.material.map(m=>clone(m,floor,spice)):clone(o.material,floor,spice);
  }
 });
 return materials.size+floorMaterials.size+spiceMaterials.size;
}
