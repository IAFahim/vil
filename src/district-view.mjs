import * as T from 'three';
import {contextPathDef} from './district-context.mjs';
import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';
import {WORLD,heightAt,tileAt} from './world.mjs';
import {DISTRICTS,districtFloorAt,districtPathMesh,districtSolids,districtToWorld} from './districts.mjs';

export function installDistricts(scene,ui){
 const mat=new T.MeshStandardMaterial({color:0x9e885f,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
 const places=DISTRICTS.map(def=>({def,asset:null,wanted:false,task:null,error:false,
  placement:tileAt(Math.floor(def.x/WORLD.tileSize),Math.floor(def.z/WORLD.tileSize)).features.find(f=>f.id===def.id)})).filter(p=>p.placement);
 const near=(p,x,z,r)=>Math.hypot(p.def.x-x,p.def.z-z)<r;
 let serial=0;
 function load(p,retry=false){
  if(p.asset)return Promise.resolve(p.asset);
  if(p.task)return p.task;
  if(p.error&&!retry)return Promise.resolve(null);
  p.error=false;
  p.task=(async()=>{
   const {def,placement}=p;
   const url=new URL('../'+placement.asset,import.meta.url);
   const {scene:root}=await new GLTFLoader().loadAsync(url.href);
   const asset=new T.Group();
   asset.name=def.id;
   root.name=def.name;
   root.position.set(placement.x,placement.y,placement.z);
   root.rotation.y=placement.rotation;
   root.scale.setScalar(placement.scale);
   root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
   asset.add(root);
   const {positions,indices}=districtPathMesh(contextPathDef(def),placement,heightAt,{tileSize:WORLD.tileSize});
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
   const trail=new T.Mesh(g,mat);
   trail.name='Measured dirt access';trail.position.set(placement.x,0,placement.z);trail.receiveShadow=true;asset.add(trail);
   ui.setFloor(def.id,(x,z,ground)=>districtFloorAt(def,placement,x,z,ground));
   ui.setSolids(def.id,districtSolids(def,placement));
   p.asset=asset;
   asset.visible=p.wanted;
   scene.add(asset);
   ui.invalidateShadows?.();
   return asset;
  })().catch(e=>{
   p.error=true;console.warn('District scene unavailable:',p.def.id,e.message);return null;
  }).finally(()=>{p.task=null;});
  return p.task;
 }
 async function focus(id){
  const p=places.find(p=>p.def.id===id);if(!p)return false;
  const t=++serial,button=p.button;
  if(button)button.setAttribute('aria-busy','true');
  ui.note?.('Opening '+p.def.atlas.toLowerCase()+'…');
  const asset=await load(p,true);
  if(button)button.removeAttribute('aria-busy');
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
    const wanted=near(p,x,z,overview?220:135);
    if(wanted!==p.wanted){
     p.wanted=wanted;
     if(p.asset){p.asset.visible=wanted;ui.invalidateShadows?.();}
    }
    if(wanted&&!p.asset&&!p.task&&!p.error)void load(p);
   }
  },
  status:()=>places.map(p=>({id:p.def.id,loaded:!!p.asset,visible:p.asset?.visible??false,loading:!!p.task,error:p.error,
   position:[p.placement.x,p.placement.y,p.placement.z],rotation:p.placement.rotation})),
  forEachVisible(fn){for(const p of places)if(p.asset?.visible)fn(p.asset);},
  drawMap(ctx,sx,sz){
   ctx.save();ctx.lineWidth=1.4;ctx.strokeStyle='#302e16';ctx.fillStyle='#eccd73';
   for(const {def} of places){const u=def.x*sx,v=def.z*sz;ctx.beginPath();ctx.moveTo(u,v-5.5);ctx.lineTo(u+5.5,v);ctx.lineTo(u,v+5.5);ctx.lineTo(u-5.5,v);ctx.closePath();ctx.fill();ctx.stroke();}
   ctx.restore();
  },
  spotAt(px,py,sx,sz){return places.find(p=>Math.hypot(p.def.x*sx-px,p.def.z*sz-py)<=8)?.def.id??null;}
 };
}
