import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';

const SHA='a6133e4dad2c57a80f65d805f9bb3076569b686d4765f5a7f8e1785cfd9d376b';
const URL_DETAIL=new URL('../assets/tea-counter/tea-counter-detail.glb',import.meta.url);
const originalName='Tea stall | kettle, stove, tea glasses and tins';
const trimmedGlass='Tea counter close detail | glass';
const defer=()=>new Promise(resolve=>typeof requestIdleCallback==='function'?requestIdleCallback(resolve,{timeout:800}):setTimeout(resolve,20));
const mathCount=(o)=>o.geometry.index?.count/3||o.geometry.attributes.position.count/3;
function dispose(root){
 const maps=new Set(),mats=new Set(),geometries=new Set();
 root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);mats.add(o.material);for(const v of Object.values(o.material))if(v?.isTexture)maps.add(v);}});
  const pixels=new Set();
 for(const t of maps){t.dispose();if(t.source.data?.close)pixels.add(t.source.data);}
 for(const p of pixels)p.close();
 for(const t of mats)t.dispose();
 for(const t of geometries)t.dispose();
}
function validate(scene,world){
 const group=[];scene.traverse(o=>{if(o.isMesh)group.push(o);});
 if(group.length!==2||!scene.position.equals(scene.position.clone().setScalar(0))||Math.abs(scene.quaternion.w-1)>1e-6||!scene.scale.equals(scene.scale.clone().setScalar(1)))throw new Error('Invalid tea layer origin/assembly');
 const glass=group.find(o=>o.userData.name===trimmedGlass),opaque=group.find(o=>o!==glass);
 if(!glass||!opaque||!glass.material.transparent||opaque.material.transparent||mathCount(glass)!==1560||mathCount(opaque)!==4849)throw new Error('Invalid tea layer primitive layout');
 if(!glass.material.map||!opaque.material.map||!opaque.material.roughnessMap||!opaque.material.normalMap)throw new Error('Tea materials absent');
 opaque.castShadow=opaque.receiveShadow=true;glass.castShadow=false;glass.receiveShadow=true;
 // The village renderer uses a hemisphere light, not an environment light. A rough oxidized
 // kettle and thin glass should not read as black mirror metal under the awning.
 if(!world.environment){
  opaque.material.metalness*=.55;
  opaque.material.color.multiplyScalar(1.24);
  glass.material.color.multiplyScalar(1.20);
 }
 return [...new Set(group.flatMap(m=>Object.values(m.material).filter(x=>x?.isTexture)))];
}
export function installTeaCounter(renderer,targetScene,camera,dirty){
 let binding=null,original=null,asset=null,wanted=false,latch=false,displayed=false,quiet=false,error='',job=null,abort=null,distance=Infinity,lastFrame=0,waitingTiles=0,settledFrames=0,triesOnBinding=0,metrics={loads:0,switches:0,fallbacks:0,overlapFrames:0,gapFrames:0,requests:[],lastError:''};
 function toggle(on){
  if(on===displayed)return;
  if(on){if(!asset||!original||!binding)return;asset.visible=false;binding.model.add(asset);original.visible=false;asset.visible=true;}
  else{if(asset){asset.visible=false;asset.removeFromParent();}if(original)original.visible=true;}
  displayed=on;metrics.switches++;dirty();
 }
 function setTarget(slot){
  if(slot===binding)return;
  toggle(false);abort?.abort();abort=null;
  if(asset){dispose(asset);asset=null;}
  binding=slot;original=null;wanted=false;latch=false;error='';triesOnBinding=0;job=null;
  if(slot){slot.model.traverse(o=>{if(o.userData.name===originalName)original=o;});}
 }
 async function load(tag){
  let model=null;
  try{
   await defer();
   if(!quiet||!wanted||binding!==tag||!original)return;
   if(!globalThis.crypto?.subtle)throw Error('Tea detail needs HTTPS or localhost for verification');
   const c=abort=new AbortController();latch=true;
   const record={frame:lastFrame,distance:+distance.toFixed(3),quiet,waitingTiles,settledFrames,when:performance.now()};
   metrics.requests.push(record);metrics.loads++;triesOnBinding++;
   const response=await fetch(URL_DETAIL,{signal:c.signal,cache:'default'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const bytes=await response.arrayBuffer();
   if(bytes.byteLength!==702896)throw Error('Unexpected tea-layer size');
   const sum=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
   if(sum!==SHA)throw Error('Unexpected tea-layer content');
   if(binding!==tag||c.signal.aborted)return;
   await defer();
   if(binding!==tag||c.signal.aborted)return;
   model=(await new GLTFLoader().parseAsync(bytes,URL_DETAIL.href)).scene;
   const textures=validate(model,targetScene);
   for(const texture of textures){
    await defer();if(binding!==tag||c.signal.aborted)return;
    renderer.initTexture(texture);
   }
   await renderer.compileAsync(model,camera,targetScene);
   if(binding!==tag||c.signal.aborted)return;
   asset=model;asset.visible=false;model=null;
  }catch(ex){
   if(binding===tag&&ex.name!=='AbortError'){
    error=String(ex.message);metrics.fallbacks++;metrics.lastError=error;toggle(false);
   }
  }finally{
   if(model)dispose(model);
  }
 }
 return {
  update(slot,{x,z,overview,canLoad,frame,queued=0,stable=4}){
   setTarget(slot);
   quiet=canLoad;lastFrame=frame;waitingTiles=queued;settledFrames=stable;
   if(!binding||!original)return;
   distance=Math.hypot(x-binding.x,z-binding.z);
   wanted=!overview&&(distance<=10||latch&&distance<14);
   if(!wanted){
    latch=false;
    if(displayed)toggle(false);
    if(error&&distance>=14)error='';
    if(job&&abort)abort.abort();
   }else if(quiet){
    if(asset){latch=true;toggle(true);}
    else if(!job&&!error&&triesOnBinding<2){
     const tag=binding;const p=load(tag);
     job=p;
     void p.finally(()=>{if(job===p){job=null;abort=null;}});
    }
   }
   if(original.visible&&asset?.visible&&asset.parent===binding.model)metrics.overlapFrames++;
   if(!original.visible&&!(asset?.visible&&asset.parent===binding.model))metrics.gapFrames++;
  },
  status(){
   return {id:binding?.id??null,distance:binding&&Number.isFinite(distance)?+distance.toFixed(4):null,
    phase:displayed?'visible':error?'fallback':asset?'cached':job?'pending':'base',wanted,oldVisible:original?.visible??true,
    newVisible:!!(asset?.parent&&asset.visible),error,triesOnBinding,...metrics};
  }
 };
}
