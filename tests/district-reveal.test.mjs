import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,PlaneGeometry,MeshStandardMaterial} from '../vendor/three-0.180.0/build/three.module.min.js';
import {bindDistrictReveal,districtRevealAt,districtRevealRange} from '../src/district-reveal.mjs';

test('ordinary landmark fetch begins before the visible band, at both travel speeds',()=>{
 for(const overview of [false,true]){
  const {fetch,visible,opaque}=districtRevealRange(overview);
  assert(fetch>visible&&visible>opaque);
  assert.deepEqual(districtRevealAt(fetch+.01,overview),{fetch:false,amount:0});
  assert.deepEqual(districtRevealAt(fetch,overview),{fetch:true,amount:0});
  assert.deepEqual(districtRevealAt(visible,overview),{fetch:true,amount:0});
  assert.equal(districtRevealAt((visible+opaque)/2,overview).amount,.5);
  assert.equal(districtRevealAt(opaque,overview).amount,1);
  assert.equal(districtRevealAt(0,overview).amount,1);
  let last=0;
  for(let s=visible;s>opaque;s-=.303){
   const {amount}=districtRevealAt(s,overview);
   assert(amount>=last&&amount-last<.010);
   last=amount;
  }
  assert(1-last<.001);
 }
 assert.equal(districtRevealAt(Infinity).amount,0);
 assert.equal(districtRevealAt(NaN).fetch,false);
});

test('shared cloned mask writes ordinary depth, returns to original materials and never mutates shared inputs',()=>{
 const p=new Group(),g=new PlaneGeometry(1,1);
 const standard=new MeshStandardMaterial({color:'tomato'}),path=new MeshStandardMaterial({opacity:.9,polygonOffset:true});
 const a=new Mesh(g,standard),b=new Mesh(g,standard),c=new Mesh(g,path);a.castShadow=b.castShadow=true;
 const parent=new Group();parent.add(b);p.add(a,parent,c);
 const reveal=bindDistrictReveal(p);
 assert(reveal(0));assert(!p.visible);
 assert(reveal(.2));assert(p.visible);
 assert(a.material!==standard&&a.material===b.material);
 assert(a.material.alphaHash&&a.material.depthWrite&&!a.material.transparent&&!a.castShadow);
 assert(c.material.polygonOffset);
 assert.equal(a.material.opacity,.2);assert(Math.abs(c.material.opacity-.18)<1e-12);
 const clone=a.material;
 assert(!reveal(.7));assert.equal(a.material,clone);assert.equal(clone.opacity,.7);
 assert.equal(standard.opacity,1);assert(!standard.alphaHash);
 assert(reveal(1));assert(a.material===standard&&b.material===standard&&c.material===path);
 assert(a.castShadow&&b.castShadow&&!c.castShadow);
 assert(reveal(0));assert(!p.visible);
 assert(reveal(.5));assert(a.material===clone&&clone.opacity===.5);
 assert.equal(a.geometry,g);assert.deepEqual(a.position.toArray(),[0,0,0]);
});

test('direct arrival is always opaque from the original materials, not a faded near scene',()=>{
 const asset=new Group(),m=new MeshStandardMaterial(),o=new Mesh(new PlaneGeometry(1,1),m);
 asset.add(o);const reveal=bindDistrictReveal(asset),{amount}=districtRevealAt(18);
 reveal(amount);assert(o.material===m&&asset.visible&&!o.material.alphaHash);
});
