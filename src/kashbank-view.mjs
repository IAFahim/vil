import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';
import {makeNav} from '../assets/districts/char-hamlet/navigation.mjs';
import {KASHBANK} from './kashbank-site.mjs';

const pinned={
 model:'4b06f58937d0b21ce3d98befc9cfd9ed2319dd91444a9930f35b2dc3cedcee40',
 layout:'bbacc0fdb2c745556e2283be4aa7c3706b849a890200a17df4b037719bb2c617'
};
async function read(url,sha,signal){
 if(!globalThis.crypto?.subtle)throw Error('Landmark assets need HTTPS or localhost');
 const response=await fetch(url,{signal,cache:'no-cache'});
 if(!response.ok)throw Error('HTTP '+response.status);
 const b=await response.arrayBuffer(),sum=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
 if(Array.from(sum,d=>d.toString(16).padStart(2,'0')).join('')!==sha)throw Error('Unexpected Kashbank asset revision');
 return b;
}
export function inspectKashbank(root){
 const rooms=[];let nodes=0,triangles=0,nearOnly=0;
 root.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,n=(g.index?.count??g.attributes.position.count)/3;
  nodes++;triangles+=n;o.castShadow=o.receiveShadow=true;
  if(/\| woven bed, jars and daily tools$/.test(o.userData.name??'')){rooms.push(o);nearOnly+=n;}
 });
 if(nodes!==26||triangles!==34456||rooms.length!==3||nearOnly!==2196)throw Error('Unexpected Kashbank assembly');
 return {rooms,triangles,farTriangles:triangles-nearOnly};
}
function release(root){
 const geo=new Set(),mats=new Set(),maps=new Set(),pixels=new Set();
 root.removeFromParent();
 root.traverse(o=>{if(o.isMesh){geo.add(o.geometry);for(const m of [o.material].flat())mats.add(m);}});
 for(const m of mats){for(const x of Object.values(m))if(x?.isTexture)maps.add(x);m.dispose();}
 for(const x of maps){if(x.source.data?.close)pixels.add(x.source.data);x.dispose();}
 for(const x of pixels)x.close();for(const g of geo)g.dispose();
}
export function canMountKashbank(nav,x,z,ground,overview){
 if(overview)return true;
 const [u,v]=nav.toLocal(x,z),h=nav.worldFloor(x,z);
 return !nav.blocked(u,v)&&(h===null||h-ground<=.22);
}
export async function loadKashbank(placement,signal){
 const url=new URL('../'+placement.asset,import.meta.url),layoutUrl=new URL('../'+KASHBANK.layout,import.meta.url);
 const [bytes,blueprint]=await Promise.all([read(url,pinned.model,signal),read(layoutUrl,pinned.layout,signal)]);
 signal.throwIfAborted();const layout=JSON.parse(new TextDecoder().decode(blueprint)),pin=layout.origin;
 if(layout.id!==placement.id||pin.x!==placement.x||pin.y!==placement.y||pin.z!==placement.z||pin.yaw!==placement.rotation||placement.scale!==1)throw Error('Kashbank grade or rotation changed');
 const nav=makeNav(layout),solids=nav.getSolids();
 const {scene:root}=await new GLTFLoader().parseAsync(bytes,new URL('.',url).href);
 try{
  signal.throwIfAborted();
  const parts=inspectKashbank(root);
  root.name=placement.id;root.position.set(placement.x,placement.y,placement.z);root.rotation.y=placement.rotation;root.scale.setScalar(placement.scale);
  const [lx,,lz,hx,,hz]=KASHBANK.bounds;
  return {root,solids,
   floor(x,z,ground){const [u,v]=nav.toLocal(x,z);if(u<lx||u>hx||v<lz||v>hz)return null;
    const y=nav.tileFloor(u,v);return y===null?null:Math.max(ground,y+placement.y);},
   safe(x,z,ground,overview){return canMountKashbank(nav,x,z,ground,overview);},
   detail(near){for(const o of parts.rooms)o.visible=near;},
   triangles(near){return near?parts.triangles:parts.farTriangles;},
   dispose(){release(root);}
  };
 }catch(e){release(root);throw e;}
}
