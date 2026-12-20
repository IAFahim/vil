import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildTile} from '../tools/export-world.mjs';
import * as world from '../src/world.mjs';
import {haatMud,haatMudMesh,MUD_REACH_TILE} from '../src/haat-mud-reach.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';

const label='Haat submerged-toe silt shelves',owner=MUD_REACH_TILE.split(',').map(Number);
function read(x,z,segments){
 const data=buildTile(world,x,z,{segments,textureSize:8}).bytes;
 const len=data.readUInt32LE(12),g=JSON.parse(data.subarray(20,20+len)),bin=data.subarray(28+len);
 function get(name){
  const node=g.nodes.find(n=>n.name===name);
  if(!node)return null;
  const prim=g.meshes[node.mesh].primitives[0];
  const access=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];return new Type(bin.buffer,bin.byteOffset+(v.byteOffset??0)+(a.byteOffset??0),a.count*(a.type==='VEC3'?3:1));};
  const attr=key=>access(prim.attributes[key]);
  return {node,position:attr('POSITION'),normals:attr('NORMAL'),indices:access(prim.indices),color:prim.attributes.COLOR_0==null?null:attr('COLOR_0'),material:g.materials[prim.material]};
 }
 return {g,get};
}
function equivalent(a,b){
 return Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength));
}
test('export preserves actual browser mud shelves at normal terrain quality',()=>{
 const [x,z]=owner,grid=world.terrainGridAt(x,z,32),ox=x*250,oz=z*250,p=[];
 for(const zz of grid.zs)for(const xx of grid.xs)p.push(xx-ox,grid.refined?grid.heightAt(xx,zz):world.sampleAt(xx,zz).height,zz-oz);
 const sampler=terrainTriangleSampler(Float32Array.from(p),grid.xs.length,ox,oz);
 const a=haatMud(sampler,world.sampleAt,world.WORLD.waterLevel);
 const browser=haatMudMesh(T,a,new T.MeshStandardMaterial()).mesh;
 const {g,get}=read(x,z,32),out=get(label);
 assert.ok(out,'normal GLB omits the visible silt shelves');
 assert(equivalent(out.position,browser.geometry.attributes.position.array));
 assert(equivalent(out.normals,browser.geometry.attributes.normal.array));
 assert(equivalent(out.color,browser.geometry.attributes.color.array));
 assert(equivalent(out.indices,browser.geometry.index.array));
 assert.equal(out.indices.length/3,3000);
 assert.equal(out.material.pbrMetallicRoughness.roughnessFactor,.96);
 assert.equal(out.material.doubleSided,true);
 assert.equal(out.node.extras.collision,false);
 assert(!out.node.translation);
 assert(g.nodes.find(n=>n.name==='Village assets').children.includes(g.nodes.indexOf(out.node)));
 assert(equivalent(get('Terrain').position,Float32Array.from(p)));
 browser.geometry.dispose();browser.material.dispose();
});
test('low-resolution owner folds fail closed without affecting neighbors or terrain nodes',()=>{
 const [x,z]=owner;
 for(const n of [4,8,16])assert.equal(read(x,z,n).get(label),null);
 for(const [dx,dz] of [[0,-1],[1,0],[0,1],[-1,0]])assert.equal(read(x+dx,z+dz,32).get(label),null);
 const hi=read(x,z,64).get(label);
 assert.equal(hi?.indices.length/3,3000);
});
