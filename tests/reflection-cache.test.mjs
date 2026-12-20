import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return s==='three'?{url:${JSON.stringify(three)},shortCircuit:true}:n(s,c)}`),import.meta.url);
const T=await import(three),{bankReflection}=await import('../src/bank-water.mjs');
function fixture(){
 const water=new T.Mesh(),scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1.5,.07,4000);
 camera.position.set(10,3.9,4);camera.rotation.set(-.05,-.2,0,'YXZ');scene.add(water);
 const old={name:'caller target'},states=[];let target=old;
 const renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,clippingPlanes:[],shadowMap:{autoUpdate:false},clear(){},render(s,cam){
  assert.equal(s,scene);assert(!water.visible,'source pass must not sample its own image');assert.notEqual(target,old);
  states.push({matrix:cam.matrixWorld.elements.slice(),projection:cam.projectionMatrix.elements.slice(),visible:scene.children.filter(z=>z.visible).length,width:target.width,height:target.height});
 }};
 const mat=new T.MeshStandardMaterial(),reflect=bankReflection(renderer,scene,mat,.6);
 const shader={vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <normal_fragment_maps>\n#include <opaque_fragment>',uniforms:{}};mat.onBeforeCompile(shader);
 const run=(f,revision=0,skip=false,balanced=false,distance=3)=>{reflect.update(camera,f,f/60,distance,[water],skip,revision,balanced);assert.equal(target,old);assert(water.visible);};
 return {run,camera,scene,states,uniforms:shader.uniforms};
}
test('only one static reflection scene draw in 128 displayed frames, water ripples keep changing',()=>{
 const x=fixture();for(let f=1;f<=128;f++){x.run(f);assert.equal(x.uniforms.tide.value,f/60);assert.equal(x.uniforms.bankOn.value,1);}
 assert.equal(x.states.length,1);
});
test('source revision invalidates static mirror, fresh camera or lens is never skipped indefinitely',()=>{
 const x=fixture();x.run(1);x.run(9);assert.equal(x.states.length,1);
 x.scene.add(new T.Group());x.run(17,1);assert.equal(x.states.length,2);
 x.run(25,1);assert.equal(x.states.length,2);
 x.camera.rotation.y+=.1;x.run(33,1);assert.equal(x.states.length,3);assert.notDeepEqual(x.states[2].matrix,x.states[1].matrix);
 x.camera.aspect=2;x.camera.updateProjectionMatrix();x.run(41,1);assert.equal(x.states.length,4);assert.notDeepEqual(x.states[3].projection,x.states[2].projection);
 x.run(49,1,true);assert.equal(x.uniforms.bankOn.value,0);x.run(50,1);assert.equal(x.states.length,5);
});
test('unchanged pacing while moving; a large displacement is still refreshed immediately',()=>{
 const x=fixture();for(let f=0;f<33;f++){x.camera.position.x+=.03;x.run(f,1);}
 assert.equal(x.states.length,5);x.camera.position.x+=3;x.run(33,1);assert.equal(x.states.length,6);
});
test('missing proof or dynamic scene content retains existing update cadence',()=>{
 for(const mode of ['unknown','scene','node','skin','morph','clip']){
  const x=fixture(),obj=mode==='skin'?new T.SkinnedMesh():new T.Group();x.scene.add(obj);
  if(mode==='scene')x.scene.userData.dynamicReflection=true;if(mode==='node')obj.userData.dynamicReflection=true;
  if(mode==='morph')obj.morphTargetInfluences=[.3];if(mode==='clip')obj.animations.push(new T.AnimationClip('walk',1,[]));
  for(let f=0;f<33;f++)x.run(f,mode==='unknown'?null:4);
  assert.equal(x.states.length,5,mode+' cadence');
 }
});
test('a changed static node, hidden prop, or edited instances invalidate even at the same camera/revision',()=>{
 const x=fixture(),o=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial()),i=new T.InstancedMesh(new T.BoxGeometry(),o.material,2);
 x.scene.add(o,i);x.run(1,5);x.run(9,5);assert.equal(x.states.length,1);
 o.position.x=.6;x.run(17,5);assert.equal(x.states.length,2);
 o.visible=false;x.run(25,5);assert.equal(x.states.length,3);
 i.setMatrixAt(0,new T.Matrix4().makeTranslation(0,1,0));i.instanceMatrix.needsUpdate=true;x.run(33,5);assert.equal(x.states.length,4);
 i.material=o.material.clone();x.run(41,5);assert.equal(x.states.length,5);
 x.run(49,5);assert.equal(x.states.length,5);
});
test('unknown custom shading conservatively refreshes; known static shading notices a tint change',()=>{
 const x=fixture(),m=new T.ShaderMaterial(),o=new T.Mesh(new T.BoxGeometry(),m);x.scene.add(o);
 for(let f=1;f<=25;f++)x.run(f,3);assert.equal(x.states.length,4);
 m.userData.staticReflection=true;x.run(33,3);x.run(41,3);assert.equal(x.states.length,5);
 const base=new T.MeshStandardMaterial();o.material=base;x.run(49,3);x.run(57,3);assert.equal(x.states.length,6);
 base.color.r=.31;x.run(65,3);assert.equal(x.states.length,7);
});

test('Balanced draws actual water at quarter pixel count near shore, never at spawn or inland',()=>{
 const x=fixture();for(let f=0;f<160;f++){x.camera.position.x+=.025;x.run(f,1,false,true,12);}
 assert.equal(x.states.length,5);assert(x.states.every(s=>s.width===192&&s.height===120));
 x.run(161,1,false,true,25.198542809);assert.equal(x.uniforms.bankOn.value,0);assert.equal(x.states.length,5);
 x.run(162,1,false,true,20);assert.equal(x.uniforms.bankOn.value,1);assert(x.uniforms.bankReach.value>0&&x.uniforms.bankReach.value<1);
 x.run(163,1,false,true,24);assert.equal(x.uniforms.bankOn.value,0);
 x.run(164,1,false,false,20);assert.equal(x.states.at(-1).width,384);assert.equal(x.uniforms.bankReach.value,1);
});
test('Balanced capture is reused at rest, refreshed on facing reversal, and disabled by skip',()=>{
 const x=fixture();for(let f=0;f<97;f++)x.run(f,2,false,true);assert.equal(x.states.length,1);
 x.camera.rotation.y+=Math.PI;x.run(97,2,false,true);assert.equal(x.states.length,2);
 x.run(98,2,true,true);assert.equal(x.uniforms.bankOn.value,0);
 x.run(99,2,false,true);assert.equal(x.states.length,3);
});
