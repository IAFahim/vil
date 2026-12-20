import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Group,Mesh,MeshStandardMaterial,BoxGeometry } from '../vendor/three-0.180.0/build/three.module.min.js';
import { applyCanalHallSky,loadHallWear } from '../src/market-sky-light.mjs';
import { HAAT_MASONRY_SURFACE,hallMasonryAt,hallMasonryBytes } from '../src/haat-hall-masonry.mjs';

test('wood stall contact, worn aisle and rain margin share a bounded atlas; the rice-side floor is not changed',()=>{
 const {width,height,x0,x1,z0,z1}=HAAT_MASONRY_SURFACE;
 const a=hallMasonryBytes(),b=hallMasonryBytes();
 assert.deepEqual(a,b);
 assert.equal(a.length,width*height*4);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const alpha=a[(j*width+i)*4+3];
  if(i===0||j===0||i===width-1||j===height-1)assert.equal(alpha,0);
 }
 for(const [x,z] of [[x1+.04,1],[x0-.1,0],[7,z0],[7,z1],[7,z0-.01],[5,z1+.1],[-5,2]])assert.deepEqual(hallMasonryAt(x,z),[0,0,0,0]);
 for(const x of [5,7,10]){
  const dry=hallMasonryAt(x,.13),eave=hallMasonryAt(x,4.20);
  assert(dry[0]-eave[0]>.16&&dry[1]<.12&&dry[3]>.98);
  assert(eave[0]<.34&&eave[1]>.40&&eave[3]>.98);
 }
 assert(hallMasonryAt(7.4,4.14)[2]>.99&&hallMasonryAt(7.4,3.45)[2]<.01);
 assert(hallMasonryAt(9+1.17,2.37+.32)[2]>.99&&hallMasonryAt(9,2.37+.32)[2]<.01);
});

test('only the true top-floor masonry mesh gets the extra surface sampler; stock retains full roof shade',async()=>{
 const file=await readFile(new URL('../assets/canal-market/kadamtala-canal-haat.glb',import.meta.url));
 const glb=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
 const mats=glb.nodes.map(n=>n.name),m=mats.find(n=>n.startsWith('01'));
 assert(m.includes('covered floor'));
 assert(glb.nodes.every(n=>!n.translation&&!n.rotation&&!n.scale&&!n.matrix));
 const orig=new MeshStandardMaterial(),g=new BoxGeometry();
 const make=()=>{const o=new Group();for(const n of mats){const m=new Mesh(g,orig);m.name=n;o.add(m);}return o;};
 const on=make(),off=make();
 const url=new URL('../assets/canal-market/surfaces/east-aisle-wear.rgba.gz',import.meta.url);
 const fetchBytes=async url=>new Response(await readFile(url));
 const atlas=await loadHallWear({url,fetchBytes});
 assert.deepEqual(atlas.image.data,hallMasonryBytes());
 const redAbort=new AbortController();redAbort.abort();
 for(const options of [{fetchBytes:()=>Promise.resolve(new Response('broken texture bytes'))},
  {fetchBytes:()=>Promise.resolve(new Response(null,{status:404}))},{fetchBytes,signal:redAbort.signal}]){
  assert.equal(await loadHallWear({url,...options}),null);
 }
 applyCanalHallSky(on,atlas);applyCanalHallSky(off,null);
 const compile=m=>{const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <lights_fragment_maps>',uniforms:{}};m.onBeforeCompile(shader);return shader;};
 for(let i=0;i<mats.length;i++){
  const a=on.children[i],b=off.children[i];assert.equal(a.geometry,b.geometry);
  const _on=compile(a.material),_off=compile(b.material);
  if(mats[i]===m){
   assert.equal(_on.uniforms.hallWear.value.image.data.length,320*192*4);
   assert.match(_on.fragmentShader,/abs\(marketLightPoint\.y-0\.48\)<\.001/);
   assert.match(_on.fragmentShader,/textureGrad\(hallWear/);
   assert.match(_on.fragmentShader,/irradiance \+= irradiance/);
   assert.equal(a.material.customProgramCacheKey(),a.material.clone().customProgramCacheKey());
   assert.equal(compile(a.material.clone()).uniforms.hallWear.value,atlas);
   assert.notEqual(a.material.customProgramCacheKey(),b.material.customProgramCacheKey());
   assert(!_off.uniforms.hallWear);
   assert.match(_off.fragmentShader,/irradiance \*= 1\.0 - 0\.58 \* hallBlockedSky/);
  }else if(mats[i].startsWith('05')){
   assert.match(_on.fragmentShader,/float spiceBay=smoothstep\(7\.63,7\.80/);
   assert.match(_on.fragmentShader,/irradiance \+= irradiance\*sideBounce/);
   assert(!_on.uniforms.hallWear);
   assert(!_off.fragmentShader.includes('float spiceBay'));
  }else{
   assert.equal(_on.fragmentShader,_off.fragmentShader);
   assert(!_on.uniforms.hallWear);
  }
 }
});

test('older WebViews missing AbortSignal.timeout fall back before dispatching an optional request',async()=>{
 const proto=globalThis.AbortSignal;
 const descriptor=Object.getOwnPropertyDescriptor(proto,'timeout');
 let calls=0;
 Object.defineProperty(proto,'timeout',{configurable:true,value:undefined});
 try{
  assert.equal(await loadHallWear({fetchBytes:async()=>{calls++;throw Error('unexpected dispatch');}}),null);
  assert.equal(calls,0);
 }finally{Object.defineProperty(proto,'timeout',descriptor);}
});


test('missing optional request or gzip support does not reject the hall load',async()=>{
 const fetchDescriptor=Object.getOwnPropertyDescriptor(globalThis,'fetch');
 const decoderDescriptor=Object.getOwnPropertyDescriptor(globalThis,'DecompressionStream');
 const url=new URL('../assets/canal-market/surfaces/east-aisle-wear.rgba.gz',import.meta.url);
 try{
  Object.defineProperty(globalThis,'fetch',{configurable:true,value:undefined});
  assert.equal(await loadHallWear(),null);
  Object.defineProperty(globalThis,'DecompressionStream',{configurable:true,value:undefined});
  const fetchBytes=async url=>new Response(await readFile(url));
  assert.equal(await loadHallWear({url,fetchBytes}),null);
  const fromDecodedHost=async()=>new Response(hallMasonryBytes());
  const direct=await loadHallWear({url,fetchBytes:fromDecodedHost});
  assert.deepEqual(direct.image.data,hallMasonryBytes());
 }finally{
  Object.defineProperty(globalThis,'fetch',fetchDescriptor);
  Object.defineProperty(globalThis,'DecompressionStream',decoderDescriptor);
 }
});
