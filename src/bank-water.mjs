import * as T from 'three';
import {reflectedSources} from './reflection-sources.mjs';

// A single low-resolution reflection is shared by all visible water tiles.
// It uses the real, streamed scene, not a painted panorama or a stock image.
export function bankReflection(renderer,scene,waterMat,waterY,shore=null){
 const rt=new T.WebGLRenderTarget(384,240,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 rt.texture.generateMipmaps=false;const matrix=new T.Matrix4(),cam=new T.PerspectiveCamera(),dir=new T.Vector3(),flat=new T.Plane(new T.Vector3(0,1,0),-waterY-.025);
 const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 let passFrame=-1,lastSource=null,captures=0,reused=0;
 const priorLook=new T.Vector3(1e4,1e4,1e4),priorWorld=new T.Matrix4(),priorProjection=new T.Matrix4();
 const sourceProof=reflectedSources(waterMat);
 const uniforms={tide:{value:0},bankMirror:{value:rt.texture},bankMatrix:{value:matrix},bankOn:{value:0}};
 waterMat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms,shore?.uniforms);
  s.vertexShader='varying vec3 vWater;varying vec4 vWaterUV;uniform mat4 bankMatrix;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvec4 wp=(modelMatrix*vec4(transformed,1.));vWater=wp.xyz;vWaterUV=bankMatrix*wp;');
  s.fragmentShader=(shore?.declarations??'')+'uniform float tide;uniform float bankOn;uniform sampler2D bankMirror;varying vec3 vWater;varying vec4 vWaterUV;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float angle=clamp(abs(normalize(cameraPosition-vWater).y),0.,1.);
   vec2 rip=vec2(sin(vWater.x*.54+vWater.z*1.91+tide*.76)+.6*sin(vWater.x*2.3-vWater.z*.71-tide*.4),
            cos(vWater.z*.91+vWater.x*1.6+tide*.54)+.45*cos(vWater.z*2.1-vWater.x*.9));
   float nearBlend=1.-smoothstep(45.,190.,distance(vWater,cameraPosition));
   normal=normalize(normal+vec3(rip.x*.032,0.,rip.y*.03)*(.3+.7*nearBlend));
  `).replace('#include <opaque_fragment>',`
   ${shore?.surface??''}
   vec2 puv=vWaterUV.xy/max(.001,vWaterUV.w);
   if(bankOn>.5&&vWaterUV.w>0.&&all(greaterThan(puv,vec2(.012)))&&all(lessThan(puv,vec2(.988)))){
    vec3 rcol=texture2D(bankMirror,puv+rip*(.0006+.0026*nearBlend)).rgb;
    rcol*=vec3(.50,.56,.47);float fresnel=.24+.42*pow(1.-angle,3.);
    outgoingLight=mix(outgoingLight,rcol,fresnel*nearBlend);
   }
   #include <opaque_fragment>`);
 };
 function update(camera,frame,time,waterDistance,allWater,skip,sourceRevision=null){
  uniforms.tide.value=time;shore?.enable(camera.position.x,camera.position.z);
  if(skip||waterDistance>110||camera.position.y<waterY+.15){uniforms.bankOn.value=0;if(passFrame>=0)sourceProof.clear();passFrame=-1;lastSource=null;return;}
  camera.updateMatrixWorld(true);camera.getWorldDirection(dir);
  // Re-capture on significant motion immediately; still water need not re-render every frame.
  const largeMove=priorLook.distanceToSquared(camera.position)>7;
  if(passFrame>=0&&!largeMove&&(frame-passFrame)<8)return;
  passFrame=frame;
  const proof=sourceProof(scene,sourceRevision);
  if(proof===2&&lastSource===sourceRevision&&priorWorld.equals(camera.matrixWorld)&&priorProjection.equals(camera.projectionMatrix)){reused++;return;}
  cam.position.set(camera.position.x,waterY*2-camera.position.y,camera.position.z);
  cam.up.set(0,-1,0);cam.lookAt(cam.position.x+dir.x,cam.position.y-dir.y,cam.position.z+dir.z);
  cam.near=camera.near;cam.far=camera.far;cam.projectionMatrix.copy(camera.projectionMatrix);cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);cam.updateMatrixWorld(true);
  matrix.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  const old=renderer.getRenderTarget(),cl=renderer.clippingPlanes,sh=renderer.shadowMap.autoUpdate;
  const waters=allWater.filter(w=>w.visible);for(const w of waters)w.visible=false;
  try{renderer.clippingPlanes=[flat];renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,cam);}
  catch(error){sourceProof.clear();passFrame=-1;lastSource=null;throw error;}
  finally{renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=sh;renderer.clippingPlanes=cl;for(const w of waters)w.visible=true;}
  priorLook.copy(camera.position);priorWorld.copy(camera.matrixWorld);priorProjection.copy(camera.projectionMatrix);
  lastSource=proof?sourceRevision:null;captures++;uniforms.bankOn.value=1;
 }
 return {update,stats:()=>({captures,reused}),dispose:()=>{sourceProof.clear();rt.dispose();}};
}
