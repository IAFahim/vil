import test from 'node:test';
import assert from 'node:assert/strict';
import {KALABARI_WATER,kalabariShoreDepth,kalabariWaterMaterial} from '../src/kalabari-water.mjs';
import {heightAt,WORLD} from '../src/world.mjs';

test('landing water stores real, correctly oriented bed depth at world-space texel centres',()=>{
 const {x,z,half,size,maxDepth}=KALABARI_WATER,mask=kalabariShoreDepth(),step=2*half/size;
 assert.equal(mask.byteLength,16384);
 assert.deepEqual(kalabariShoreDepth(),mask);
 let shallow=0,land=0,deep=0;
 for(let r=1;r<size;r+=3)for(let c=2;c<size;c+=3){
  const depth=Math.max(0,WORLD.waterLevel-heightAt(x-half+(c+.5)*step,z-half+(r+.5)*step));
  const m=mask[r*size+c];
  assert.ok(Math.abs(m-Math.min(depth/maxDepth,1)*255)<=.5+1e-8);
  if(m===0)land++;else if(m>=200)deep++;else shallow++;
 }
 assert.ok(shallow>70&&land>500&&deep>40);
});

test('the inexpensive shore map allocates only once, near the site, and eases in/out',()=>{
 let alloc=0;
 class DataTexture {constructor(...args){alloc++;this.args=args;}}
 class Vector2 {constructor(x,y){this.x=x;this.y=y;}}
 const T={DataTexture,Vector2,RedFormat:1028,UnsignedByteType:1009,LinearFilter:1006};
 const {x,z}=KALABARI_WATER,sky={top:{value:{}},horizon:{value:{}}},s=kalabariWaterMaterial(T,sky);
 assert.equal(s.uniforms.kalabariSky,sky.top);
 assert.equal(s.uniforms.kalabariHaze,sky.horizon);
 s.enable(x+140,z);assert.equal(alloc,0);assert.equal(s.uniforms.kalabariOn.value,0);
 s.enable(x+113,z);assert.equal(alloc,1);assert.equal(s.uniforms.kalabariOn.value,.5);
 assert.equal(s.uniforms.kalabariDepth.value.args[0].byteLength,16384);
 s.enable(x,z);assert.equal(s.uniforms.kalabariOn.value,1);
 s.enable(x+150,z);assert.equal(s.uniforms.kalabariOn.value,0);
 s.enable(x,z);assert.equal(alloc,1);
});
