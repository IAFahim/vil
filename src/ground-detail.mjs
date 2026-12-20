import * as T from 'three';
import {haatBankColor,haatBankRoughness} from './haat-bank-material.mjs';

// Original soil and vegetation microtexture. Field-scale variation is supplied separately by the world.
export function groundDetail(renderer){
 const N=256,out=new Uint8Array(N*N*4),layers=[];let seed=51443;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
 for(const n of [4,9,21,60,94])layers.push({n,a:Float32Array.from({length:n*n},random)});
 function noise(layer,u,v){const {n,a}=layer,xx=u*n,zz=v*n,xi=Math.floor(xx),zi=Math.floor(zz),ix=xi%n,iz=zi%n,iy=(xi+1)%n,jz=(zi+1)%n;
  let fx=xx-xi,fz=zz-zi;fx=fx*fx*(3-2*fx);fz=fz*fz*(3-2*fz);
  return ((1-fx)*a[iz*n+ix]+fx*a[iz*n+iy])*(1-fz)+((1-fx)*a[jz*n+ix]+fx*a[jz*n+iy])*fz;}
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){const u=x/N,v=z/N,i=(z*N+x)*4,ns=layers.map(l=>noise(l,u,v));
  out[i]=Math.round(255*(.40*ns[0]+.27*ns[1]+.15*ns[2]+.11*ns[3]+.07*ns[4]));
  out[i+1]=Math.round(255*(.37*ns[2]+.32*ns[3]+.19*ns[4]+.12*random()));out[i+2]=0;out[i+3]=255;
 }
 // Isolated grains, short twigs and seed husks, wrapped across tile edges.
 for(let i=0;i<640;i++){const x=Math.floor(random()*N),z=Math.floor(random()*N),theta=random()*6.283,twig=i%21===0,
  rad=twig?2+random()*4:.38+random()*1.3,short=twig?.48:rad*(.48+random()*.34),strength=.30+random()*.7,cs=Math.cos(theta),sn=Math.sin(theta),sz=Math.ceil(rad);
  for(let j=-sz;j<=sz;j++)for(let k=-sz;k<=sz;k++){const a=k*cs+j*sn,b=-k*sn+j*cs,ds=a*a/(rad*rad)+b*b/(short*short);
   if(ds>1)continue;const idx=(((z+j+N)%N)*N+(x+k+N)%N)*4,fade=(1-ds)*strength;out[idx+2]=Math.max(out[idx+2],Math.round(fade*255));}}
 const tex=new T.DataTexture(out,N,N,T.RGBAFormat,T.UnsignedByteType);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;
 return tex;
}
export function bindGround(mat,texture,road){
 mat.onBeforeCompile=s=>{
  s.uniforms.vilSoil={value:texture};
  s.vertexShader=(road?'attribute vec2 lane;varying vec2 vLane;\n':'attribute float field; varying float vCrop; varying float vTerrainY;\n')+'varying vec2 vGround;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvGround=(modelMatrix*vec4(transformed,1.)).xz;'+(road?'vLane=lane;' : 'vCrop=field;vTerrainY=(modelMatrix*vec4(transformed,1.)).y;'));
  s.fragmentShader=(road?'varying vec2 vLane;\n':'varying float vCrop; varying float vTerrainY;\n')+'uniform sampler2D vilSoil;varying vec2 vGround;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 q=vGround,sc=vec2(.937,.350);mat2 r=mat2(sc.x,sc.y,-sc.y,sc.x);
    vec3 sm=texture2D(vilSoil,q*.67).rgb, md=texture2D(vilSoil,r*q*.124).rgb, lg=texture2D(vilSoil,r*q*.031).rgb;
    float v=(sm.g-.5)*.85+(md.r-.5)*.7+(lg.r-.5)*.5;
    `+(road?`float damp=smoothstep(.57,.77,md.r*.60+lg.r*.4); diffuseColor.rgb*=1.+v*.65;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.57,.59,.53),damp*.65);
    float wob=.022*sin(vLane.y*.11)+.018*sin(vLane.y*.23);
    float rut=1.-smoothstep(.025,.14,abs(abs(vLane.x-wob)-.39));
    float dampRut=rut*(.35+.65*smoothstep(.27,.68,md.r));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.64,.68,.69),dampRut);
    float edge=smoothstep(.79,.99,abs(vLane.x)+(md.r-.5)*.2);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.88,.56),edge*.65);diffuseColor.rgb+=vec3(.07,.061,.041)*sm.b;`:`float aa=fwidth(q.x)+fwidth(q.y),row=sin(q.x*4.3+q.y*1.08+sin(q.y*.049));
    diffuseColor.rgb*=1.+v*.7+.10*row*vCrop*(1.-smoothstep(.14,1.8,aa));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.0,.79),smoothstep(.44,.69,lg.r)*.45);
    ${haatBankColor}`));
  if(!road)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n'+haatBankRoughness);
 };
}
