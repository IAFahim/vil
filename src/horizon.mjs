import * as T from 'three';
import {WORLD,sampleAt,RIVERS} from './world.mjs';

// A coarse, continuous backcloth built from the same metre-space height field fills
// the distant horizon only; the walkable surface and collision use the streamed tiles.
export function regionalHorizon(){
 const center={value:new T.Vector2(WORLD.spawn.x,WORLD.spawn.z)};
 const nx=140,nz=100,p=[],col=[],idx=[],t=new T.Color(),g=new T.BufferGeometry();
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=i*WORLD.width/nx,z=j*WORLD.depth/nz,s=sampleAt(x,z);
  p.push(x,s.height-2.4,z);t.set(s.kind==='water'?0x667b62:s.kind==='field'?s.fieldTone>.69?0xa1a063:0x889954:0x809052);col.push(t.r,t.g,t.b);
  if(i&&j){const d=j*(nx+1)+i,a=d-nx-2,b=d-nx-1,e=d-1;idx.push(a,e,b,b,e,d);}}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.98});const base=new T.Group();base.add(new T.Mesh(g,m));const q=[],si=[];
 for(const line of RIVERS)for(const s of line.segs){const nx=-s.dz/s.len,nz=s.dx/s.len,i=q.length/3;
  for(const [x,z,w] of [[s.x,s.z,s.a],[s.x+s.dx,s.z+s.dz,s.b]])q.push(x+nx*w,WORLD.waterLevel-.27,z+nz*w,x-nx*w,WORLD.waterLevel-.27,z-nz*w);
  si.push(i,i+2,i+1,i+1,i+2,i+3);}
 const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(q,3));gg.setIndex(si);gg.computeVertexNormals();
 base.add(new T.Mesh(gg,new T.MeshStandardMaterial({color:0x72968b,roughness:.79,side:T.DoubleSide})));
 for(const o of base.children)o.material.onBeforeCompile=s=>{
  s.uniforms.nearCentre=center;s.vertexShader='varying vec2 tileGround;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntileGround=position.xz;');
  s.fragmentShader='varying vec2 tileGround;uniform vec2 nearCentre;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(distance(nearCentre,tileGround)<435.)discard;');
 };base.userData.focus=(x,z)=>center.value.set(x,z);return base;
}
