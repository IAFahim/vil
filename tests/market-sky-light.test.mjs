import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { Group, Mesh, MeshStandardMaterial, BoxGeometry } from '../vendor/three-0.180.0/build/three.module.min.js';
import { applyCanalHallSky, buildHallSkyMap, hallRoofOcclusion } from '../src/market-sky-light.mjs';
import { hallSkyBytes } from '../src/market-sky-atlas-data.mjs';

test('published hall roof covers the central aisle, opening smoothly to the apron',async()=>{
 const contents=await fs.readFile(new URL('../assets/canal-market/kadamtala-canal-haat.glb',import.meta.url));
 const glb=JSON.parse(contents.subarray(20,20+contents.readUInt32LE(12)));
 assert.equal(glb.asset.version,'2.0');
 assert(glb.nodes.find(x=>x.name.startsWith('03 | Corrugated zinc')));
 assert(glb.nodes.every(n=>!n.translation&&!n.rotation&&!n.scale&&!n.matrix));
 assert(hallRoofOcclusion(0,.48,0)>.82);
 assert(hallRoofOcclusion(0,.48,4)<.70);
 assert(hallRoofOcclusion(0,.48,7)<.21);
 assert(hallRoofOcclusion(0,7,0)===0);
 const {bytes,nX,nY,nZ}=buildHallSkyMap();
 assert.deepEqual(bytes,Uint8Array.from(atob(hallSkyBytes),c=>c.charCodeAt(0)));
 for(let j=0;j<nY;j++)for(let z=0;z<nZ;z++){
  assert.equal(bytes[(j*nZ+z)*nX],0);assert.equal(bytes[(j*nZ+z+1)*nX-1],0);
 }
});

test('occlusion shades indirect diffuse only and survives distance material cloning',()=>{
 const root=new Group(),mat=new MeshStandardMaterial(),geo=new BoxGeometry();
 const floor=new Mesh(geo,mat),goods=new Mesh(geo,mat),roof=new Mesh(geo,mat);
 roof.name='03Corrugatedzinc';root.add(floor,goods,roof);
 assert.equal(applyCanalHallSky(root),1);
 assert.equal(roof.material,mat);assert.notEqual(floor.material,mat);
 assert.equal(floor.material,goods.material);
 assert.equal(floor.geometry,geo);
 const fade=floor.material.clone(),uncompiled='#include <lights_fragment_maps>\n#include <lights_fragment_end>';
 const sh={vertexShader:'#include <begin_vertex>',fragmentShader:uncompiled,uniforms:{}};
 fade.onBeforeCompile(sh);
 assert(sh.fragmentShader.includes('irradiance *= 1.0 - 0.58 * hallBlockedSky()'));
 assert(!sh.fragmentShader.includes('directDiffuse *'));
 assert(sh.vertexShader.includes('marketLightPoint=position'));
 assert.equal(sh.uniforms.marketSky.value.image.data.length,9858);
 assert.equal(fade.customProgramCacheKey(),floor.material.customProgramCacheKey());
});

test('ordinary district loading binds the hall shader only to Canal Market',async()=>{
 const src=await fs.readFile(new URL('../src/district-view.mjs',import.meta.url),'utf8');
 assert.match(src,/if\(def\.id==='district-canal-haat'\)applyCanalHallSky\(root,await hallWear\);/);
});
