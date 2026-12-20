import * as T from 'three';
import {reflectedSources} from './reflection-sources.mjs';

// A single low-resolution reflection is shared by all visible water tiles.
// It uses the real, streamed scene, not a painted panorama or a stock image.
export function bankReflection(renderer,scene,waterMat,waterY,renderedGround){
 const rt=new T.WebGLRenderTarget(384,240,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 rt.texture.generateMipmaps=false;const matrix=new T.Matrix4(),cam=new T.PerspectiveCamera(),dir=new T.Vector3(),flat=new T.Plane(new T.Vector3(0,1,0),-waterY-.025);
 const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 let passFrame=-1,lastSource=null,captures=0,reused=0,quality='high';
 const priorDir=new T.Vector3();
 const priorLook=new T.Vector3(1e4,1e4,1e4),priorWorld=new T.Matrix4(),priorProjection=new T.Matrix4();
 const sourceProof=reflectedSources(waterMat),waterRay=new T.Vector3(),edge=new T.Vector4();
 // Coverage sentinels just inside the frame, not the padded UI edge.
 const sight=[[-.86,.42],[.86,.42],[-.86,.05],[.86,.05],[-.86,-.4],[.86,-.4],[-.42,.05],[.42,.05],[0,-.4]];
 function waterMirrorCoverageTurn(priorDir,dir,camera,balanced,waterDistance){
  if(!renderedGround||!balanced||waterDistance>5||priorDir.dot(dir)>.985)return false;
  const cameraPos=camera.position,drop=waterY-cameraPos.y;
  for(const [x,y] of sight){
   edge.set(x,y,0,1).applyMatrix4(camera.projectionMatrixInverse);
   waterRay.set(edge.x,edge.y,edge.z).transformDirection(camera.matrixWorld);
   const t=drop/waterRay.y;
   if(t<=0||t>40)continue;
   const px=cameraPos.x+waterRay.x*t,pz=cameraPos.z+waterRay.z*t;
   edge.set(px,waterY,pz,1).applyMatrix4(matrix);
   if(edge.w>0){
    const u=edge.x/edge.w,v=edge.y/edge.w;
    if(Math.max(-u,u-1,-v,v-1)<.06)continue; // Current shader still has valid coverage.
   }
   const ground=renderedGround(px,pz);
   if(!Number.isFinite(ground)||ground>waterY-.012)continue;
   const mx=(px+cameraPos.x)*.5,mz=(pz+cameraPos.z)*.5,mid=renderedGround(mx,mz);
   if(Number.isFinite(mid)&&mid<cameraPos.y+drop*.5)return true;
  }
  return false;
 }
 const uniforms={tide:{value:0},bankMirror:{value:rt.texture},bankMatrix:{value:matrix},bankOn:{value:0},bankReach:{value:1}};
 waterMat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms);
  s.vertexShader='varying vec3 vWater;varying vec4 vWaterUV;uniform mat4 bankMatrix;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvec4 wp=(modelMatrix*vec4(transformed,1.));vWater=wp.xyz;vWaterUV=bankMatrix*wp;');
  s.fragmentShader='uniform float tide;uniform float bankOn;uniform float bankReach;uniform sampler2D bankMirror;varying vec3 vWater;varying vec4 vWaterUV;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float angle=clamp(abs(normalize(cameraPosition-vWater).y),0.,1.);
   vec2 rip=vec2(sin(vWater.x*.54+vWater.z*1.91+tide*.76)+.6*sin(vWater.x*2.3-vWater.z*.71-tide*.4),
            cos(vWater.z*.91+vWater.x*1.6+tide*.54)+.45*cos(vWater.z*2.1-vWater.x*.9));
   float nearBlend=1.-smoothstep(45.,190.,distance(vWater,cameraPosition));
   if(bankOn>.5){
    // Short capillary wrinkles ride longer, directional current seams. Reduce fine detail when its
    // world footprint is smaller than a screen pixel, not at a fixed camera distance.
    vec2 q=vWater.xz;float s=dot(q,vec2(.86,.50)),across=dot(q,vec2(-.50,.86));
    float drift=sin(s*.31+sin(across*.29)*.7-tide*.42);
    float shortWave=sin(across*6.2+drift*1.8+s*.63-tide*1.28)
                      *(1.-smoothstep(.22,.85,fwidth(across)*6.2));
    rip=vec2(.70*shortWave+.27*drift+.3*rip.x,.42*shortWave-.47*drift+.38*rip.y);
    normal=normalize(normal+mat3(viewMatrix)*vec3(rip.x*.044,0.,rip.y*.041)*nearBlend);
   }else normal=normalize(normal+vec3(rip.x*.032,0.,rip.y*.03)*(.3+.7*nearBlend));
  `).replace('#include <opaque_fragment>',`
   vec2 puv=vWaterUV.xy/max(.001,vWaterUV.w);
   if(bankOn>.5&&vWaterUV.w>0.){
    // Reach the screen edge without the dark rectangular border produced by a UV inset.
    // While reprojecting a cached frame, taper only genuinely off-capture samples.
    vec2 outside=max(-puv,puv-1.);
    float valid=1.-smoothstep(.012,.06,max(outside.x,outside.y));
    // Mirror contains the actual buildings, foliage and lit sky, with sky scattering from
    // the main scene. Keep an earthy water body below the reflection rather than tinting it olive.
    vec3 rcol=texture2D(bankMirror,clamp(puv+rip*(.0007+.0029*nearBlend),.002,.998)).rgb;
    float fresnel=.30+.62*pow(1.-angle,2.);
    outgoingLight=mix(outgoingLight,rcol*vec3(.83,.91,.91),fresnel*nearBlend*bankReach*valid);
   }
   #include <opaque_fragment>`);
 };
 function update(camera,frame,time,waterDistance,allWater,skip,sourceRevision=null,balanced=false){
  uniforms.tide.value=time;
  const far=balanced?24:110;
  uniforms.bankReach.value=balanced?1.-T.MathUtils.smoothstep(waterDistance,14,far):1;
  if(skip||waterDistance>=far||camera.position.y<waterY+.15){uniforms.bankOn.value=0;if(passFrame>=0)sourceProof.clear();passFrame=-1;lastSource=null;return;}
  camera.updateMatrixWorld(true);camera.getWorldDirection(dir);
  // Balanced pays for a quarter-size buffer only near water: one capture per 32 ordinary
  // frames (High: eight). A new view or teleport invalidates stale projected texture.
  const next=balanced?'balanced':'high';
  if(quality!==next){quality=next;rt.setSize(balanced?192:384,balanced?120:240);passFrame=-1;lastSource=null;}
  const largeMove=priorLook.distanceToSquared(camera.position)>(balanced?36:7) || (balanced&&priorDir.dot(dir)<.64);
  // A substantial bank-side turn can expose actual water beyond the cached
  // camera's image before the ordinary Balanced interval comes due.
  if(passFrame>=0&&!largeMove&&(frame-passFrame)<(balanced?32:8)&&
     !waterMirrorCoverageTurn(priorDir,dir,camera,balanced,waterDistance))return;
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
  priorDir.copy(dir);priorLook.copy(camera.position);priorWorld.copy(camera.matrixWorld);priorProjection.copy(camera.projectionMatrix);
  lastSource=proof?sourceRevision:null;captures++;uniforms.bankOn.value=1;
 }
 return {update,stats:()=>({captures,reused}),dispose:()=>{sourceProof.clear();rt.dispose();}};
}
