import {GUAVA} from './guava-landing.mjs';
import {clamp,wetAt} from './world-network.mjs';

export const KALABARI_WATER=Object.freeze({
 x:GUAVA.x+13,z:GUAVA.z-3,half:50,size:128,maxDepth:2.4,fadeStart:26,fadeEnd:48
});

export function kalabariShoreDepth(){
 const {x,z,half,size,maxDepth}=KALABARI_WATER,bytes=new Uint8Array(size*size),step=2*half/size;
 for(let row=0;row<size;row++)for(let col=0;col<size;col++){
  const {d}=wetAt(x-half+(col+.5)*step,z-half+(row+.5)*step);
  bytes[row*size+col]=Math.round(255*clamp(-d*.24/maxDepth,0,1));
 }
 return bytes;
}

export function kalabariWaterMaterial(T,sky){
 const {x,z,half,size,maxDepth,fadeStart,fadeEnd}=KALABARI_WATER;
 const here={value:0},depth={value:null},center={value:new T.Vector2(x,z)};
 return {
  uniforms:{kalabariOn:here,kalabariDepth:depth,kalabariCenter:center,kalabariSky:sky.top,kalabariHaze:sky.horizon},
  declarations:'uniform float kalabariOn;uniform sampler2D kalabariDepth;uniform vec2 kalabariCenter;uniform vec3 kalabariSky,kalabariHaze;\n',
  surface:`
   vec2 site=vWater.xz-kalabariCenter;
   float siteBlend=kalabariOn*(1.-smoothstep(${fadeStart}.,${fadeEnd}.,length(site*vec2(1.,.82))));
   if(siteBlend>.001){
    float depth=texture2D(kalabariDepth,site/${half*2}.+.5).r*${maxDepth};
    vec3 v=normalize(cameraPosition-vWater);
    vec3 wave=normalize(vec3(rip.x*.060,1.,rip.y*.075));
    vec3 ray=reflect(-v,wave);
    float bank=1.-smoothstep(.14,.82,depth);
    float a=1.-max(0.,dot(v,wave));float f=a*a*a*a*a;
    vec3 silt=mix(vec3(.085,.120,.087),vec3(.179,.190,.111),bank);
    vec3 air=mix(kalabariHaze,kalabariSky,smoothstep(.01,.47,max(0.,ray.y)));
    float shimmer=smoothstep(.18,.83,.50+.31*rip.y+.19*rip.x);
    vec3 color=mix(silt,air*(.57+shimmer*.13),.13+f*.46);
    float deck=(1.-smoothstep(2.15,3.5,abs(site.x-(-1.93))))*
               (1.-smoothstep(5.8,7.4,abs(site.y-3.)));
    color*=1.-deck*.28;
    outgoingLight=mix(outgoingLight,mix(color,outgoingLight,.19),siteBlend);
   }
  `,
  enable(px,pz){
   const t=clamp((124-Math.hypot(px-x,pz-z))/22,0,1);here.value=t*t*(3-2*t);
   if(!here.value||depth.value)return;
   const tex=new T.DataTexture(kalabariShoreDepth(),size,size,T.RedFormat,T.UnsignedByteType);
   tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;depth.value=tex;
  }
 };
}
