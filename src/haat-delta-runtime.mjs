import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';
import {HOMESTEAD,northGrove} from './haat-north-grove.mjs';
import {DELTA_ID,createDeltaReadiness,deltaBodyOverlaps,deltaFootprint} from './haat-delta-readiness.mjs';

const source=new URL('../assets/districts/haat-north-grove/delta-do-chala-lod2.glb',import.meta.url);
const pinned='c885e0033dc0f10958358775a6990f5a8ddae618659589ea8a60c617e729f47c';
function release(root){
 const geometry=new Set(),materials=new Set(),textures=new Set(),images=new Set();
 root.traverse(o=>{if(o.isMesh){geometry.add(o.geometry);for(const m of [o.material].flat())materials.add(m);}});
 for(const m of materials){for(const z of Object.values(m))if(z?.isTexture)textures.add(z);m.dispose();}
 for(const z of textures){if(z.source.data?.close)images.add(z.source.data);z.dispose();}
 for(const im of images)im.close();
 for(const g of geometry)g.dispose();
}
async function load(signal){
 const r=await fetch(source,{signal});
 if(!r.ok)throw Error('Delta asset unavailable: '+r.status);
 const b=await r.arrayBuffer();signal.throwIfAborted();
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
 if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==pinned)throw Error('Unexpected Delta asset revision');
 signal.throwIfAborted();
 const {scene}=await new GLTFLoader().parseAsync(b,new URL('.',source).href);
 if(signal.aborted){release(scene);signal.throwIfAborted();}
 return scene;
}
export function installDeltaRoute({scene,setSolids,sampleAt,ground,invalidate}){
 const footprint=deltaFootprint(HOMESTEAD.x,HOMESTEAD.z,HOMESTEAD.yaw);
 let visible=null;
 const r=createDeltaReadiness({
  load,drop:release,safe:(x,z)=>!deltaBodyOverlaps(footprint,x,z,.30),
  attach(asset){
   const atGround=ground();if(!atGround)return null;
   const layer=northGrove(atGround,sampleAt,[],asset,true);
   layer.mesh.position.set(6750,0,1750);
   // The same synchronous transaction controls both render ownership and solid registration.
   try{
    setSolids(DELTA_ID,[footprint]);scene.add(layer.mesh);visible=layer.mesh;invalidate();
   }catch(e){setSolids(DELTA_ID,[]);layer.mesh.removeFromParent();visible=null;layer.dispose();throw e;}
   return ()=>{setSolids(DELTA_ID,[]);layer.mesh.removeFromParent();visible=null;layer.dispose();invalidate();};
  }
 });
 return {...r,forEachVisible(fn){if(visible)fn(visible);}};
}
