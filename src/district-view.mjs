import * as T from 'three';
import {schoolGardenData,gardenPathUV} from './riverside-learning-garden.mjs';
import {washYardData} from './riverside-wash-yard.mjs';
import {applyHaatPath} from './haat-path-material.mjs';
import {applyCanalHallSky,loadHallWear} from './market-sky-light.mjs';
import {bindDistrictReveal,districtRevealAt} from './district-reveal.mjs';
import {KASHBANK,KASHBANK_RANGE,kashbankNear} from './kashbank-site.mjs';
import {contextPathDef} from './district-context.mjs';
import {WEAVER,weaverWalk,weaverWorld} from './union-weaver.mjs';
import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';
import {WORLD,heightAt,sampleAt,tileAt} from './world.mjs';
import {DISTRICTS,districtFloorAt,districtPathMesh,districtSolids,districtToWorld} from './districts.mjs';

const WEAVER_ATLAS=Object.freeze({id:WEAVER.id,x:WEAVER.x,z:WEAVER.z,atlas:'Weaving court',name:'Union Road weaving court',
 description:'A handloom and dyed cloth beside a northeastern union road. Arrive on the road and follow the earthen path.',
 spawn:weaverWalk[0],look:weaverWalk.at(-1)});

export function installDistricts(scene,ui,groundAtlas){
 const mat=new T.MeshStandardMaterial({color:0x9e885f,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
 const marketPathMaterial=groundAtlas?applyHaatPath(mat.clone(),groundAtlas):null;
 const places=DISTRICTS.map(def=>({def,asset:null,wanted:false,task:null,error:false,amount:0,reveal:null,
  ...(def===KASHBANK?{distance:Infinity,deferred:false,close:false,scope:null,abort:null,loads:0,evictions:0,errorText:''}:{}),
  school:def.id==='district-riverside-school'?{asked:false,dirt:null,trail:null,textured:false,active:false,floor:null,solids:null}:null,
  placement:tileAt(Math.floor(def.x/WORLD.tileSize),Math.floor(def.z/WORLD.tileSize)).features.find(f=>f.id===def.id)})).filter(p=>p.placement);
 // This stop is in the ordinary terrain window; do not load a second model or register a district floor.
 const {x:wx,z:wz}=WEAVER_ATLAS;
 const weaving=tileAt(Math.floor(wx/WORLD.tileSize),Math.floor(wz/WORLD.tileSize)).features.some(f=>f.id===WEAVER_ATLAS.id);
 const mapPlaces=weaving?[...places,{def:WEAVER_ATLAS,tileOwned:true}]:places;
 let serial=0,pendingAtlas=null;
 function finishAtlas(job){
  if(pendingAtlas!==job)return;
  pendingAtlas=null;
  clearTimeout(job.timer);
  job.place.button?.removeAttribute('aria-busy');
 }
 function cancelFocus(){
  serial++;
  const job=pendingAtlas;
  if(!job)return;
  finishAtlas(job);
  job.controller.abort();
  if(job.place.def===KASHBANK&&job.place.distance>KASHBANK_RANGE.evict)releaseScoped(job.place);
  ui.note?.(job.place.def.atlas+' travel cancelled.');
 }
 function showScoped(p,visible){
  if(p.asset.visible===visible)return;
  p.asset.visible=visible;
  ui.setFloor(p.def.id,visible?p.scope.floor:null);ui.setSolids(p.def.id,visible?p.scope.solids:[]);
  ui.invalidateShadows?.();
 }
 function refreshScoped(p,x,z,overview){
  const close=kashbankNear(p.distance,p.close);
  if(close!==p.close){p.close=close;p.scope.detail(close);if(p.asset.visible)ui.invalidateShadows?.();}
  const wait=p.wanted&&!p.asset.visible&&!p.scope.safe(x,z,sampleAt(x,z).surfaceHeight,overview);
  if(wait&&!p.deferred)ui.note?.('Kashbank is ready. Step back to the levee to enter by its raised path.');
  p.deferred=wait;
  showScoped(p,p.wanted&&!wait);
 }
 function releaseScoped(p){
  p.abort?.abort();
  if(!p.asset)return;
  showScoped(p,false);p.scope.dispose();p.scope=null;p.asset=null;p.close=false;p.deferred=false;p.evictions++;
 }
 function loadScoped(p){
  const c=p.abort=new AbortController();p.loads++;
  p.task=(async()=>{
   const {loadKashbank}=await import('./kashbank-view.mjs');
   c.signal.throwIfAborted();
   const scope=await loadKashbank(p.placement,c.signal);
   if(c.signal.aborted){scope.dispose();return null;}
   p.scope=scope;p.asset=scope.root;p.asset.visible=false;
   scope.detail(p.close);scene.add(p.asset);
   return p.asset;
  })().catch(e=>{
   if(!c.signal.aborted){
    p.error=true;p.errorText=e.message;c.abort();
    if(p.distance<70)ui.note?.('Kashbank could not load. West Levee remains walkable; choose Kashbank in the Atlas to retry.');
   }
   return null;
  }).finally(()=>{p.abort=null;p.task=null;});
  return p.task;
 }
 function askSchoolDirt(school){
  if(school.asked)return;
  school.asked=true;
  // This optional surface does not gate school geometry or Atlas readiness.
  // Its result is kept until there is no visible visit to interrupt.
  void (async()=>{
   try{
    const texture=await new T.TextureLoader().loadAsync(new URL('../assets/districts/riverside-school/garden-path.png',import.meta.url).href);
    texture.colorSpace=T.SRGBColorSpace;texture.wrapT=T.RepeatWrapping;school.dirt=texture;
   }catch{/* The original untextured earth remains a valid route. */}
  })();
 }
 function schoolNavigation(p,active){
  const s=p.school;
  if(s.active===active)return;
  s.active=active;
  ui.setFloor(p.def.id,active?s.floor:null);ui.setSolids(p.def.id,active?s.solids:[]);
 }
 function settleSchoolDirt(p){
  const s=p.school;
  if(!s.dirt||s.textured)return;
  const m=mat.clone();m.color.set(0xffffff);m.map=s.dirt;m.alphaTest=.5;
  p.reveal.replaceHiddenMaterial(s.trail,m);s.textured=true;
 }
 function updateSchool(p,amount){
  if(!p.asset.visible)settleSchoolDirt(p);
  const changed=p.reveal(amount);
  schoolNavigation(p,p.asset.visible);
  if(changed&&!p.asset.visible)settleSchoolDirt(p);
  return changed;
 }
 function commitSchoolTerrain(p,commit){
  // Validate with the exact school collision without carrying it into a
  // failed Atlas attempt or keeping a distant unmounted school solid.
  const provisional=!p.school.active;
  if(provisional)schoolNavigation(p,true);
  try{commit();}catch(e){if(provisional)schoolNavigation(p,false);throw e;}
 }
 function load(p,retry=false){
  if(p.asset)return Promise.resolve(p.asset);
  if(p.task)return p.task;
  if(p.error&&!retry)return Promise.resolve(null);
  p.error=false;
  p.task=(async()=>{
   const {def,placement}=p;
   const url=new URL('../'+placement.asset,import.meta.url);
   const hallWear=def.id==='district-canal-haat'?loadHallWear():null;
   const model=new GLTFLoader().loadAsync(url.href);
   if(p.school)askSchoolDirt(p.school);
   const {scene:root}=await model;
   const asset=new T.Group();
   asset.name=def.id;
   root.name=def.name;
   root.position.set(placement.x,placement.y,placement.z);
   root.rotation.y=placement.rotation;
   root.scale.setScalar(placement.scale);
   if(def.id==='district-canal-haat')applyCanalHallSky(root,await hallWear);
   root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
   asset.add(root);
   const {positions,indices}=districtPathMesh(contextPathDef(def),placement,heightAt,{tileSize:WORLD.tileSize});
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
   let groundMaterial=mat;
   if(def.id==='district-canal-haat'&&marketPathMaterial){
    g.setAttribute('uv',new T.Float32BufferAttribute(gardenPathUV(positions,indices),2));
    groundMaterial=marketPathMaterial;
   }
   if(p.school)g.setAttribute('uv',new T.Float32BufferAttribute(gardenPathUV(positions,indices),2));
   const trail=new T.Mesh(g,groundMaterial);
   trail.name='Measured dirt access';trail.position.set(placement.x,0,placement.z);trail.receiveShadow=true;asset.add(trail);
   const floor=(x,z,ground)=>districtFloorAt(def,placement,x,z,ground);
   if(!p.school)ui.setFloor(def.id,floor);
   const obstacles=districtSolids(def,placement);
   if(p.school){
    const bed=schoolGardenData(placement,heightAt),bg=new T.BufferGeometry();
    bg.setAttribute('position',new T.Float32BufferAttribute(bed.positions,3));bg.setAttribute('color',new T.Uint8BufferAttribute(bed.colors,3,true));bg.setIndex(bed.indices);bg.computeVertexNormals();
    const garden=new T.Mesh(bg,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91}));
    garden.name='Riverside teaching garden';garden.position.set(placement.x,0,placement.z);garden.rotation.y=placement.rotation;
    garden.castShadow=garden.receiveShadow=true;asset.add(garden);
    const yard=washYardData(placement,heightAt),yg=new T.BufferGeometry();
    yg.setAttribute('position',new T.Float32BufferAttribute(yard.positions,3));yg.setAttribute('color',new T.Uint8BufferAttribute(yard.colors,3,true));yg.setIndex(yard.indices);yg.computeVertexNormals();
    const washing=new T.Mesh(yg,garden.material);
    washing.name='Riverside shaded wash yard';washing.position.copy(garden.position);washing.rotation.copy(garden.rotation);
    washing.castShadow=washing.receiveShadow=true;asset.add(washing);
    for(const b of [...bed.solids,...yard.solids]){const [x,z]=districtToWorld(placement,b.x,b.z);obstacles.push({x,z,w:b.w,d:b.d,yaw:placement.rotation});}
   }
   if(p.school)Object.assign(p.school,{floor,solids:obstacles,trail});
   else ui.setSolids(def.id,obstacles);
   p.asset=asset;
   p.reveal=bindDistrictReveal(asset);
   if(p.school){p.reveal(0);updateSchool(p,p.amount);}
   else p.reveal(p.amount);
   scene.add(asset);
   ui.invalidateShadows?.();
   return asset;
  })().catch(e=>{
   p.error=true;console.warn('District scene unavailable:',p.def.id,e.message);return null;
  }).finally(()=>{p.task=null;});
  return p.task;
 }
 async function focus(id){
  const p=mapPlaces.find(p=>p.def.id===id);if(!p||pendingAtlas?.place===p)return false;
  if(pendingAtlas)cancelFocus();
  const scoped=p.def===KASHBANK,owned=p.tileOwned,placeName=scoped?'Kashbank':p.def.atlas;
  const t=++serial,controller=new AbortController(),signal=controller.signal;
  const job={place:p,controller,timer:setTimeout(()=>controller.abort('timeout'),30000)};
  pendingAtlas=job;
  if(scoped){p.error=false;p.errorText='';}
  p.button?.setAttribute('aria-busy','true');
  ui.note?.('Preparing '+p.def.name+' and nearby terrain…',true);
  const toWorld=owned?weaverWorld:(u,v)=>districtToWorld(p.placement,u,v);
  const [x,z]=toWorld(...p.def.spawn),[lx,lz]=toWorld(...p.def.look);
  try{
   const model=async()=>{
    if(owned)return; // Tile owns the entire weaving court, including its collision.
    if(scoped&&p.task&&p.abort?.signal.aborted)await p.task;
    signal.throwIfAborted();
    const asset=p.asset??await (scoped?(p.task??loadScoped(p)):load(p,true));
    signal.throwIfAborted();
    if(!asset)throw Error('Landmark model refused');
   };
   // The ordinary named hall and school may straddle a tile boundary. Just
   // loading the GLB is not enough: the same staged transaction also readies
   // the whole destination window without exposing any part of it early.
   const carryDelta=id==='district-canal-haat'?ui.prepareDeltaAtlas?.(signal):null;
   const [,commitTerrain,delta]=await Promise.race([
    Promise.all([model(),ui.prepareAtlasTerrain(x,z,signal),carryDelta]),
    new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
   ]);
   if(t!==serial||signal.aborted)return false;
   if(scoped){
    if(!p.scope.safe(x,z,sampleAt(x,z).surfaceHeight,false))throw Error('No safe Kashbank entrance');
    p.distance=Math.hypot(p.def.x-x,p.def.z-z);
    p.wanted=true;p.deferred=false;p.close=kashbankNear(p.distance,false);p.scope.detail(p.close);
   }
   if(p.school)commitSchoolTerrain(p,commitTerrain);
   else{
    commitTerrain();
    delta?.commit(x,z);
   }
   if(scoped)showScoped(p,true);
   else if(!owned){
    p.amount=1;
    if(p.school)updateSchool(p,1);else p.reveal(1);
    ui.invalidateShadows?.();
   }
   finishAtlas(job);
   const label=scoped?'Kashbank River Court · follow the levee path west':owned?'Union Road weaving court · follow the earthen path':p.def.name;
   ui.teleport({x,z,yaw:Math.atan2(x-lx,z-lz),pitch:scoped?-.05:owned?-.09:-.035,label},true);
   return true;
  }catch(e){
   if(t===serial){
    finishAtlas(job);controller.abort();
    if(scoped&&p.distance>KASHBANK_RANGE.evict)releaseScoped(p);
    ui.note?.(placeName+(e==='timeout'?' is taking too long.':' could not open.')+' Choose it again to retry.');
   }
   return false;
  }
 }
 const host=document.getElementById('districtSpots');
 if(host)for(const p of mapPlaces){
  const b=document.createElement('button');
  b.type='button';
  b.textContent=p.def.atlas;
  b.dataset.district=p.def.id;
  b.title=p.def.description;
  b.addEventListener('click',()=>focus(p.def.id));
  p.button=b;host.append(b);
 }
 return {
  focus,
  cancelFocus,
  update(x,z,overview){
   for(const p of places){
    if(p.def===KASHBANK){
     p.distance=Math.hypot(p.def.x-x,p.def.z-z);
     if(p.distance>KASHBANK_RANGE.evict){
      if(pendingAtlas?.place!==p){releaseScoped(p);p.wanted=false;p.error=false;p.errorText='';}
      continue;
     }
     p.wanted=p.distance<=(p.asset?.visible?KASHBANK_RANGE.hide:KASHBANK_RANGE.show);
     if(p.asset)refreshScoped(p,x,z,overview);
     else if(p.distance<=KASHBANK_RANGE.fetch&&!p.task&&!p.error)void loadScoped(p);
     continue;
    }
    const {amount,fetch}=districtRevealAt(Math.hypot(p.def.x-x,p.def.z-z),overview);
    p.amount=amount;
    if(p.asset){if(p.school?updateSchool(p,amount):p.reveal(amount))ui.invalidateShadows?.();}
    else if(fetch&&!p.task&&!p.error)void load(p);
   }
  },
  status:()=>places.map(p=>({id:p.def.id,loaded:!!p.asset,visible:p.asset?.visible??false,loading:!!p.task,error:p.error,
   position:[p.placement.x,p.placement.y,p.placement.z],rotation:p.placement.rotation,
   ...(p.def===KASHBANK?{lod:p.asset?.visible?(p.close?'near':'far'):null,triangles:p.asset?.visible?p.scope.triangles(p.close):0,loads:p.loads,evictions:p.evictions,errorText:p.errorText,deferred:p.deferred}:{reveal:p.asset?.visible?p.amount:0})})),
  forEachVisible(fn){for(const p of places)if(p.asset?.visible)fn(p.asset);},
  drawMap(ctx,sx,sz){
   ctx.save();ctx.lineWidth=1.4;ctx.strokeStyle='#302e16';ctx.fillStyle='#eccd73';
   for(const {def} of mapPlaces){const u=def.x*sx,v=def.z*sz;ctx.beginPath();ctx.moveTo(u,v-5.5);ctx.lineTo(u+5.5,v);ctx.lineTo(u,v+5.5);ctx.lineTo(u-5.5,v);ctx.closePath();ctx.fill();ctx.stroke();}
   ctx.restore();
  },
  spotAt(px,py,sx,sz){return mapPlaces.find(p=>Math.hypot(p.def.x*sx-px,p.def.z*sz-py)<=8)?.def.id??null;}
 };
}
