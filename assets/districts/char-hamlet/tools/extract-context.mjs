import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeNav} from '../navigation.mjs';

const repo=process.argv[2];assert.ok(repo,'Pass the pinned VIL checkout root.');
const out=new URL('../design/render-context.json',import.meta.url);
const S=JSON.parse(fs.readFileSync(new URL('../design/layout-site.json',import.meta.url))),nav=makeNav(S),O=S.origin;
const M=await import(pathToFileURL(resolve(repo,'src/world.mjs'))),N=await import(pathToFileURL(resolve(repo,'src/world-network.mjs')));
const span=94,T=N.TILE;
const vx=[],faces=[],tiles=[],cache=new Map(),s=i=>+i.toFixed(5);
function tileGrid(i,j){
 const key=`${i},${j}`;
 if(!cache.has(key)){
  const g=M.terrainGridAt(i,j,32);
  cache.set(key,{...g,y:g.zs.map(v=>g.xs.map(u=>g.refined?g.heightAt(u,v):M.sampleAt(u,v).height))});
 }
 return cache.get(key);
}
for(let i=Math.floor((O.x-span)/T);i<=Math.floor((O.x+span)/T);i++)for(let j=Math.floor((O.z-span)/T);j<=Math.floor((O.z+span)/T);j++){
 const g=tileGrid(i,j),A=g.xs.map((x,i)=>({d:x,j:i})).filter(({d})=>Math.abs(d-O.x)<=span+12),B=g.zs.map((z,i)=>({d:z,j:i})).filter(({d})=>Math.abs(d-O.z)<=span+12);
 if(A.length<2||B.length<2)continue;
 tiles.push([i,j]);
 for(let y=0;y<B.length;y++)for(let x=0;x<A.length;x++){
  const u=A[x],v=B[y],N0=M.sampleAt(u.d,v.d),[lx,lz]=nav.toLocal(u.d,v.d),id=vx.length;
  vx.push([s(lx),s(lz),s(g.y[v.j][u.j]-O.y),N0.kind,s(N0.waterDistance)]);
  if(x&&y){const b=id-A.length,a=b-1,e=id-1;faces.push([a,e,b],[b,e,id]);}
 }
}
function hAt(x,z){
 const g=tileGrid(Math.floor(x/T),Math.floor(z/T)),i=g.xs.findIndex((u,j)=>j>0&&x<=u)-1,j=g.zs.findIndex((u,k)=>k>0&&z<=u)-1;
 const a=g.y[j][i],b=g.y[j][i+1],c=g.y[j+1][i],d=g.y[j+1][i+1],u=(x-g.xs[i])/(g.xs[i+1]-g.xs[i]),v=(z-g.zs[j])/(g.zs[j+1]-g.zs[j]);
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
const route=N.ROADS.find(x=>x.id==='west-levy'),strip=[];
for(let z=O.z-span+3;z<=O.z+span-3;z+=1.5){
 const a=route.segs.find(s=>z>=s.z&&z<s.z+s.dz),q=(z-a.z)/a.dz,x=a.x+a.dx*q,half=a.a+(a.b-a.a)*q;
 strip.push([-1,-.54,0,.54,1].map(b=>{const xx=x+half*b*a.dz/a.len,zz=z-half*b*a.dx/a.len,[u,v]=nav.toLocal(xx,zz);return [s(u),s(v),s(hAt(xx,zz)-O.y+.021)];}));
}
fs.writeFileSync(out,JSON.stringify({verts:vx,triangles:faces,waterLevel:N.WATER_Y-O.y,siteTiles:tiles,roadPreview:strip},null,2)+'\n');
console.log('KASHBANK CONTEXT EXCERPT',JSON.stringify({tiles,verts:vx.length,triangles:faces.length,roadStations:strip.length}));
