import assert from 'node:assert/strict';
import {register} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(three),{bankReflection}=await import('../src/bank-water.mjs');
if(typeof global.gc!=='function')throw Error('Run node --expose-gc tests/reflect-release.mjs');
const next=()=>new Promise(resolve=>setImmediate(resolve));
async function check(action){
 const w=new T.MeshStandardMaterial(),camera=new T.PerspectiveCamera(),scene=new T.Scene(),renderer={shadowMap:{autoUpdate:false},clippingPlanes:[],getRenderTarget:()=>null,setRenderTarget(){},clear(){},render(){}};
 camera.position.set(3,3,4);let mesh=new T.Mesh(new T.PlaneGeometry(5,5),new T.MeshStandardMaterial()),control={name:'can be released'};
 const r=new WeakRef(mesh),c=new WeakRef(control);control=null;scene.add(mesh);
 const b=bankReflection(renderer,scene,w,.6);b.update(camera,1,1,2,[],false,1);b.update(camera,9,2,2,[],false,1);
 scene.remove(mesh);mesh=null;
 if(action==='disable')b.update(camera,10,3,2,[],true,1);else b.dispose();
 for(let i=0;i<10;i++){await next();global.gc();await next();if(!r.deref()&&!c.deref())break;}
 assert.equal(c.deref(),undefined,'Collection negative control must expire');const released=!r.deref();
 // Keep the reflection controller and Three renderer alive through collection.
 assert.equal(typeof b.stats,'function');console.log(JSON.stringify({action,collected:released}));
 return released;
}
const a=await check('disable'),b=await check('dispose');assert(a&&b,'No evicted mesh may be held by inactive mirror/source proof');
