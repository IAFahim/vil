import {CLINIC,CLINIC_INTAKE_ASSET} from './clinic-site.mjs';
import * as T from 'three';
import {openDistrictModels,STANDARD_DISTRICT_EVICT} from './district-asset-scope.mjs';
import {BOKUL_PREVIEW} from './bokul-preview.mjs';
import {KASHBANK,KASHBANK_RANGE,kashbankNear} from './kashbank-site.mjs';
import {contextPathDef} from './district-context.mjs';
import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';
import {WORLD,heightAt,sampleAt,tileAt} from './world.mjs';
import {DISTRICTS,districtFloorAt,districtPathMesh,districtPlacement,districtSolids,districtToWorld} from './districts.mjs';

export function installDistricts(scene,ui,{clinicIntake=false}={}){
 const mat=new T.MeshStandardMaterial({color:0x9e885f,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
 const places=[...DISTRICTS,BOKUL_PREVIEW].map(def=>({def,asset:null,wanted:false,task:null,error:false,
  scope:null,abort:null,focusTicket:0,loads:0,evictions:0,errorText:'',
  ...(def===KASHBANK?{distance:Infinity,deferred:false,close:false}:{}),
  placement:def===BOKUL_PREVIEW?districtPlacement(def,heightAt):tileAt(Math.floor(def.x/WORLD.tileSize),Math.floor(def.z/WORLD.tileSize)).features.find(f=>f.id===def.id)})).filter(p=>p.placement);
 const near=(p,x,z,r)=>Math.hypot(p.def.x-x,p.def.z-z)<r;
 let serial=0;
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
 function clearStandardSupport(id){
  ui.unregisterWalker?.(id);ui.setFloor(id,null);ui.setSolids(id,[]);
 }
 function releaseStandard(p){
  p.abort?.abort();
  if(!p.asset)return;
  clearStandardSupport(p.def.id);
  p.asset.removeFromParent();p.scope.dispose();p.asset=null;p.scope=null;p.evictions++;
  ui.invalidateShadows?.();
 }
 async function parseModel(loader,url,signal,allowMissing){
  const response=await fetch(url,{signal});
  signal.throwIfAborted();
  if(allowMissing&&response.status===404)return null;
  if(!response.ok)throw Error('HTTP '+response.status);
  const bytes=await response.arrayBuffer();
  signal.throwIfAborted();
  const {scene}=await loader.parseAsync(bytes,new URL('.',url).href);
  return scene;
 }
 function load(p,retry=false){
  if(p.asset)return Promise.resolve(p.asset);
  if(p.task&&!p.abort.signal.aborted)return p.task;
  if(p.error&&!retry)return Promise.resolve(null);
  p.error=false;p.errorText='';p.loads++;
  const c=p.abort=new AbortController();
  p.task=(async()=>{
   const {def,placement}=p;
   const urls=[placement.asset,...(def.accessories??[])].map(path=>new URL('../'+path,import.meta.url));
   const intake=clinicIntake&&def===CLINIC?new URL('../'+CLINIC_INTAKE_ASSET,import.meta.url):null;
   if(intake)urls.push(intake);
   const loader=new GLTFLoader();
   const model=await openDistrictModels(urls,{signal:c.signal,open:(url,signal)=>parseModel(loader,url,signal,url===intake)});
   const asset=new T.Group(),[root,...extras]=model.roots;
   let access,attached=false;
   try{
    for(const child of extras)root.add(child);
    asset.name=def.id;
    root.name=def.name;
    root.position.set(placement.x,placement.y,placement.z);
    root.rotation.y=placement.rotation;
    root.scale.setScalar(placement.scale);
    root.traverse(o=>{
     if(!o.isMesh)return;
     o.receiveShadow=true;
     o.castShadow=!(def===BOKUL_PREVIEW&&/^North[ _]entrance/.test(o.name));
    });
    asset.add(root);
    const {positions,indices}=districtPathMesh(contextPathDef(def),placement,heightAt,{tileSize:WORLD.tileSize});
    access=new T.BufferGeometry();
    access.setAttribute('position',new T.Float32BufferAttribute(positions,3));access.setIndex(indices);access.computeVertexNormals();
    const trail=new T.Mesh(access,mat);
    trail.name='Measured dirt access';trail.position.set(placement.x,0,placement.z);trail.receiveShadow=true;asset.add(trail);
    const floor=(x,z,ground)=>districtFloorAt(def,placement,x,z,ground);
    let nav;
    if(def===BOKUL_PREVIEW){
     const {makeBokulNav,collectBokulTriangles}=await import('./bokul-floor-nav.mjs');
     nav=makeBokulNav(collectBokulTriangles(root,placement),(x,z)=>{
      const q=sampleAt(x+placement.x,z+placement.z);
      return q.waterDistance>=.1||q.bridge?q.surfaceHeight:null;
     });
    }
    c.signal.throwIfAborted();
    asset.visible=p.wanted;
    scene.add(asset);attached=true;
    if(nav)ui.registerWalker(def.id,placement,nav,floor);
    else{ui.setFloor(def.id,floor);ui.setSolids(def.id,districtSolids(def,placement));}
    p.scope={resources:{...model.stats,accessGeometries:1},dispose(){model.dispose();access.dispose();}};
    p.asset=asset;
    ui.invalidateShadows?.();
    return asset;
   }catch(e){
    if(attached){asset.removeFromParent();clearStandardSupport(def.id);}
    model.dispose();access?.dispose();
    throw e;
   }
  })().catch(e=>{
   if(!c.signal.aborted){p.error=true;p.errorText=e.message;console.warn('District scene unavailable:',p.def.id,e.message);}
   return null;
  }).finally(()=>{if(p.abort===c){p.abort=null;p.task=null;}});
  return p.task;
 }
 async function focus(id){
  const p=places.find(p=>p.def.id===id);if(!p)return false;
  if(p.def===KASHBANK){
   serial++;p.error=false;p.errorText='';
   const [x,z]=districtToWorld(p.placement,...p.def.spawn),[lx,lz]=districtToWorld(p.placement,...p.def.look);
   ui.teleport({x,z,yaw:Math.atan2(x-lx,z-lz),pitch:-.05,label:'Kashbank River Court · follow the levee path west'});
   return true;
  }
  const t=++serial,button=p.button;p.focusTicket=t;
  if(button)button.setAttribute('aria-busy','true');
  ui.note?.('Opening '+p.def.atlas.toLowerCase()+'…');
  const asset=await load(p,true);
  if(p.focusTicket===t){p.focusTicket=0;button?.removeAttribute('aria-busy');}
  if(t!==serial)return false;
  if(!asset){ui.note?.(p.def.atlas+' could not load. Choose it again to retry.');return false;}
  const [x,z]=districtToWorld(p.placement,...p.def.spawn),[lx,lz]=districtToWorld(p.placement,...p.def.look);
  p.wanted=asset.visible=true;
  ui.teleport({x,z,yaw:Math.atan2(x-lx,z-lz),pitch:-.035,label:p.def.name});
  ui.atlasClose?.();
  ui.invalidateShadows?.();
  return true;
 }
 const host=document.getElementById('districtSpots');
 if(host)for(const p of places){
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
  cancelFocus(){serial++;},
  update(x,z,overview){
   for(const p of places){
    if(p.def===KASHBANK){
     p.distance=Math.hypot(p.def.x-x,p.def.z-z);
     if(p.distance>KASHBANK_RANGE.evict){releaseScoped(p);p.wanted=false;p.error=false;p.errorText='';continue;}
     p.wanted=p.distance<=(p.asset?.visible?KASHBANK_RANGE.hide:KASHBANK_RANGE.show);
     if(p.asset)refreshScoped(p,x,z,overview);
     else if(p.distance<=KASHBANK_RANGE.fetch&&!p.task&&!p.error)void loadScoped(p);
     continue;
    }
    const wanted=near(p,x,z,overview?220:135);
    if(Math.hypot(p.def.x-x,p.def.z-z)>STANDARD_DISTRICT_EVICT&&(!p.focusTicket||p.focusTicket!==serial)){
     p.wanted=false;releaseStandard(p);p.error=false;p.errorText='';continue;
    }
    if(wanted!==p.wanted){
     p.wanted=wanted;
     if(p.asset){p.asset.visible=wanted;ui.invalidateShadows?.();}
    }
    if(wanted&&!p.asset&&!p.task&&!p.error)void load(p);
   }
  },
  status:()=>places.map(p=>({id:p.def.id,loaded:!!p.asset,visible:p.asset?.visible??false,loading:!!p.task,error:p.error,
   position:[p.placement.x,p.placement.y,p.placement.z],rotation:p.placement.rotation,loads:p.loads,evictions:p.evictions,errorText:p.errorText,
   ...(p.def===KASHBANK?{lod:p.asset?.visible?(p.close?'near':'far'):null,triangles:p.asset?.visible?p.scope.triangles(p.close):0,deferred:p.deferred}:{resources:p.scope?.resources??null})})),
  forEachVisible(fn){for(const p of places)if(p.asset?.visible)fn(p.asset);},
  drawMap(ctx,sx,sz){
   ctx.save();ctx.lineWidth=1.4;ctx.strokeStyle='#302e16';ctx.fillStyle='#eccd73';
   for(const {def} of places){const u=def.x*sx,v=def.z*sz;ctx.beginPath();ctx.moveTo(u,v-5.5);ctx.lineTo(u+5.5,v);ctx.lineTo(u,v+5.5);ctx.lineTo(u-5.5,v);ctx.closePath();ctx.fill();ctx.stroke();}
   ctx.restore();
  },
  spotAt(px,py,sx,sz){return places.find(p=>Math.hypot(p.def.x*sx-px,p.def.z*sz-py)<=8)?.def.id??null;}
 };
}
