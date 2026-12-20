import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {heightAt,tileAt} from '../src/world.mjs';
import {contextPathDef} from '../src/district-context.mjs';
import {districtById,districtPathMesh} from '../src/districts.mjs';
import {gardenPathUV} from '../src/riverside-learning-garden.mjs';
import {applyHaatPath} from '../src/haat-path-material.mjs';

test('Haat reuses the existing soil atlas, with no mesh, collision or shared material mutation',()=>{
 const soil=Object.freeze({sentinel:'existing atlas'}),unedited={roughness:1};
 const mat=applyHaatPath({...unedited},soil),shader={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <color_fragment>'};
 mat.onBeforeCompile(shader);
 assert.strictEqual(shader.uniforms.vilSoil.value,soil);
 assert.equal(shader.fragmentShader.match(/texture2D\(vilSoil/g)?.length,3);
 assert.equal(shader.fragmentShader.match(/discard/g)?.length,2); // explanatory comment and one guarded operation
 assert.match(shader.fragmentShader,/if \(across>\.875 &&[^\n]+\) discard;/);
 assert.equal(mat.customProgramCacheKey(),'vil-haat-trampled-earth-v1');
 assert.deepEqual(unedited,{roughness:1});
 const text=readFileSync(new URL('../src/district-view.mjs',import.meta.url),'utf8');
 assert.match(text,/def\.id==='district-canal-haat'&&marketPathMaterial/);
});
test('every measured Haat path strip gets stable metric UVs without moving a single vertex',()=>{
 const def=districtById('district-canal-haat'),f=tileAt(27,8).features.find(f=>f.id===def.id);
 const {positions,indices}=districtPathMesh(contextPathDef(def),f,heightAt,{tileSize:250});
 const original=[...positions],uv=gardenPathUV(positions,indices);
 assert.equal(uv.length,positions.length/3*2);
 let wrapped=0,previous=-1;
 for(let i=0;i<uv.length;i+=4){
  assert.equal(uv[i],0);assert.equal(uv[i+2],1);assert.equal(uv[i+1],uv[i+3]);
  if(uv[i+1]===0)wrapped++;else assert(uv[i+1]>previous);
  previous=uv[i+1];
 }
 assert.equal(wrapped,contextPathDef(def).paths.length);
 assert.deepEqual(positions,original);
});
