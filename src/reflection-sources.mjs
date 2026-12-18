import * as T from 'three';

// Integrators must invalidate the scene revision for a changed light, shader uniform or shadow.
// Unknown shaders, video textures and authored animation automatically fall back to live capture.
export function reflectedSources(waterMaterial){
 const nodes=[];let materials=new WeakMap(),scan=0;
 const draw=T.Object3D.prototype.onBeforeRender,compile=T.Material.prototype.onBeforeCompile;
 const textureSlots=['map','normalMap','roughnessMap','metalnessMap','emissiveMap','alphaMap','aoMap','lightMap','envMap'];
 function inspect(scene,revision){
  if(!Number.isSafeInteger(revision)||revision<0||scene.userData.dynamicReflection)return 0;
  let changed=false,animated=false,i=0;scan++;
  function material(m){
   if(!m||m===waterMaterial)return;
   let r=materials.get(m);if(r?.scan===scan)return;if(!r){r={textures:[]};materials.set(m,r);changed=true;}r.scan=scan;
   if(((m.isShaderMaterial||m.onBeforeCompile!==compile)&&!m.userData.staticReflection)||m.userData.dynamicReflection)animated=true;
   if(r.version!==m.version||r.visible!==m.visible||r.opacity!==m.opacity||r.rough!==m.roughness||r.metal!==m.metalness||r.intensity!==m.emissiveIntensity){changed=true;r.version=m.version;r.visible=m.visible;r.opacity=m.opacity;r.rough=m.roughness;r.metal=m.metalness;r.intensity=m.emissiveIntensity;}
   if(m.color){if(!r.color||!r.color.equals(m.color)){changed=true;(r.color??=new T.Color()).copy(m.color);}}
   if(m.emissive){if(!r.emissive||!r.emissive.equals(m.emissive)){changed=true;(r.emissive??=new T.Color()).copy(m.emissive);}}
   let j=0;for(const key of textureSlots){const tex=m[key];if(tex?.isVideoTexture)animated=true;
    if(r.textures[j]!==tex||r.textures[j+1]!==tex?.version)changed=true;r.textures[j++]=tex;r.textures[j++]=tex?.version;}
  }
  scene.traverseVisible(o=>{
   if(o.material===waterMaterial)return;
   if(o.isSkinnedMesh||o.morphTargetInfluences?.length||o.animations?.length||o.userData.dynamicReflection||o.onBeforeRender!==draw)animated=true;
   let r=nodes[i];if(!r){r=nodes[i]={p:new T.Vector3(),q:new T.Quaternion(),s:new T.Vector3()};changed=true;}
   const g=o.geometry,iv=o.instanceMatrix?.version,ic=o.instanceColor?.version,gv=g?.attributes.position?.version,gi=g?.index?.version;
   if(r.obj!==o||r.parent!==o.parent||r.geom!==g||r.mat!==o.material||r.cast!==o.castShadow||r.receive!==o.receiveShadow||r.count!==o.count||r.iv!==iv||r.ic!==ic||r.gv!==gv||r.gi!==gi){
    changed=true;r.obj=o;r.parent=o.parent;r.geom=g;r.mat=o.material;r.cast=o.castShadow;r.receive=o.receiveShadow;r.count=o.count;r.iv=iv;r.ic=ic;r.gv=gv;r.gi=gi;
   }
   if(o.matrixAutoUpdate){
    if(!r.p.equals(o.position)||!r.q.equals(o.quaternion)||!r.s.equals(o.scale)){changed=true;r.p.copy(o.position);r.q.copy(o.quaternion);r.s.copy(o.scale);}
   }else if(!r.matrix||!r.matrix.equals(o.matrix)){changed=true;(r.matrix??=new T.Matrix4()).copy(o.matrix);}
   if(Array.isArray(o.material)){if(!r.mats||o.material.length!==r.mats.length||o.material.some((m,j)=>m!==r.mats[j])){changed=true;r.mats=o.material.slice();}o.material.forEach(material);}
   else material(o.material);i++;
  });
  if(nodes.length!==i)changed=true;nodes.length=i;return animated?0:changed?1:2;
 }
 inspect.clear=()=>{nodes.length=0;materials=new WeakMap();};
 return inspect;
}
