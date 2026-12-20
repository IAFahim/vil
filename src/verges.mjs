import * as T from 'three';
import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';
import {heightAt,sampleAt} from './world.mjs';
import {lodGeo,lodMat} from './flora-lod.mjs';

const KITS=['banana','areca','reedbed'],kits=new Map(),shade=new Map();
export async function floraKits(){
 await Promise.all([Promise.all(['mango-shade','mango-shade-lod1'].map(async id=>{try{
  const g=await new GLTFLoader().loadAsync(new URL('../assets/flora/shade-tree/'+id+'.glb',import.meta.url).href);
  g.scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});shade.set(id,g.scene);
 }catch{}})),Promise.all(KITS.map(async id=>{try{
  const g=await new GLTFLoader().loadAsync(new URL('../assets/flora/'+id+'.glb',import.meta.url).href);
  g.scene.updateMatrixWorld(true);const primitives=[];g.scene.traverse(o=>{if(o.isMesh)primitives.push({shape:o.geometry,material:o.material,placement:o.matrixWorld.clone()})});kits.set(id,primitives);
 }catch{ /* The understory and low shrubs remain visible if an optional kit is missing. */ }}))]);
}
export const floraStatus=()=>[...kits.keys()];
const C=new T.Color(),obj=new T.Object3D(),mat=new T.Matrix4();
function random(seed){let q=seed|0;return()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296;}}
const cull=(x,z,obs)=>obs.some(f=>{if(!['house','shop','teaStall','workshop','ghat','bridge'].includes(f.kind))return false;
 const dx=x-f.x,dz=z-f.z,c=Math.cos(f.rotation||0),s=Math.sin(f.rotation||0);return Math.abs(dx*c-dz*s)<f.width/2+.5&&Math.abs(dx*s+dz*c)<f.depth/2+.6;});
const geo={clump:blades(),leaf:new T.SphereGeometry(1,5,3),reed:new T.CylinderGeometry(.03,.065,1,4),twig:new T.CylinderGeometry(.35,.52,1,5),board:new T.BoxGeometry(1,1,1),pot:new T.SphereGeometry(1,9,6)};
const greens=new T.MeshStandardMaterial({color:'white',side:T.DoubleSide,roughness:.93,vertexColors:false});
function blades(){const p=[],ix=[],rc=random(174);
 for(let i=0;i<14;i++){const a=rc()*Math.PI*2,xx=(rc()-.5)*.4,zz=(rc()-.5)*.4,rx=Math.cos(a),rz=Math.sin(a),len=(.22+.8*rc()),width=.016+.074*rc(),run=.10+.35*rc();
  const j=p.length/3;p.push(xx-width*rz,0,zz+width*rx,xx+width*rz,0,zz-width*rx,
   xx+rx*run*.33-width*.57*rz,len*.64,zz+rz*run*.33+width*.57*rx,xx+rx*run*.33+width*.57*rz,len*.64,zz+rz*run*.33-width*.57*rx,xx+rx*run,len,zz+rz*run);
  ix.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
// The East drying court's authored shade reads as a landmark, not a swappable
// silhouette. Both bark LODs can share its existing crown without a second
// draw, extra loading, an alpha transition, or changes to the tree's roots.
function applyEastMangoCrown(lod){
 const crown=group=>{
  if(!group||group.children.length!==2||group.position.lengthSq()||
   group.quaternion.x||group.quaternion.y||group.quaternion.z||group.quaternion.w!==1||
   group.scale.x!==1||group.scale.y!==1||group.scale.z!==1)return null;
  return group.children.find(o=>o.isMesh&&/^Crown \| attached folded sprays/.test(o.userData.name??o.name));
 };
 const [near,far]=lod.levels.map(l=>crown(l.object));
 if(!near||!far)return false; // Leave unfamiliar replacement assets alone.
 const held=near.clone();
 lod.add(held);
 lod.userData.walkCrown=walk=>{
  held.visible=walk;near.visible=far.visible=!walk;
 };
 lod.userData.walkCrown(true);
 return true;
}
export function verges(tx,tz,features,renderedGround,localShade=[]){
 // Analytic heights drive placement, but visible roots belong on the indexed mesh.
 // Clumps that extend across a tile border still use the analytic fallback.
 const ground=(x,z,analytic)=>renderedGround?.(x,z)??analytic;
 const x0=tx*250,z0=tz*250,group=new T.Group(),rng=random(tx*924817+tz*35291+101),all={},plants=Object.fromEntries(KITS.map(k=>[k,[]]));
 const push=(key,x,y,z,scx,scy,scz,shade,turn=0,lean=0)=>{obj.position.set(x-x0,y,z-z0);obj.rotation.set(0,turn,lean,'YXZ');obj.scale.set(scx,scy,scz);obj.updateMatrix();(all[key]??=[]).push([obj.matrix.clone(),C.set(shade).multiplyScalar(.90+.17*rng()).clone()])};
 const plant=(k,x,y,z,size,turn)=>{if(!kits.has(k)||Math.hypot(x-7010,z-5000)>73)return false;obj.position.set(x-x0,ground(x,z,y),z-z0);obj.rotation.set(0,turn,0);obj.scale.setScalar(size);obj.updateMatrix();plants[k].push(obj.matrix.clone());return true;};
 const swatches=[0x71823c,0x6c7e35,0x84954a,0x819144,0x54703a,0x92975b],sw=()=>swatches[Math.floor(rng()*swatches.length)];
 const owned=(x,z)=>x>=x0&&x<x0+250&&z>=z0&&z<z0+250;
 const clump=(x,z,size)=>push('clump',x,ground(x,z,heightAt(x,z))-.025,z,size,size*(.55+rng()*.4),size,sw(),rng()*6.28);
 // Close planting on the field atlas's central four tiles. Two separate seeded passes produce
 // wild bunches rather than a rectangular planting grid. Outside the bazaar use lighter fringes.
 const near=x0<7140&&x0+250>6910&&z0<5100&&z0+250>4880,N=near?3300:90;
 for(let i=0;i<N;i++){let x=near?6910+rng()*230:x0+rng()*250,z=near?4880+rng()*220:z0+rng()*250;
  if(!owned(x,z))continue;const farFromBazaar=Math.hypot(x-7014,z-5000)>45;if((farFromBazaar||!near)&&rng()>.20)continue;const s=sampleAt(x,z);if(s.roadDistance<.35||s.waterDistance<.18||cull(x,z,features))continue;
  const bank=s.waterDistance<6.8,edge=s.roadDistance<4.5,paddy=s.kind==='field';
  if(!bank&&!edge&&(!paddy||rng()>.30))continue;
  const size=(bank?.67:edge?.47:.48)*(.60+rng()*.86);
  const radius=.9+1.3*rng(),n=1+Math.floor(rng()*(bank?11:edge?9:5));
  for(let k=0;k<n;k++){const dx=(rng()-.5)*radius,dz=(rng()-.5)*radius;if(s.roadDistance>radius+.2||sampleAt(x+dx,z+dz).roadDistance>.10)clump(x+dx,z+dz,size);}
  if(bank&&rng()<.16){if(!plant('reedbed',x,s.height,z,.48+rng()*.50,rng()*6.28))clump(x,z,1.15);}
  if(!edge&&!bank&&rng()<.07){const y=s.height,sz=.38+rng()*.5;for(let t=0;t<5;t++)push('leaf',x+(rng()-.5)*sz,y+sz*.44+rng()*.2,z+(rng()-.5)*sz,sz*.47,sz*.58,sz*.45,sw(),rng()*6.28);}
 }
 function decorate(x,z,kind,scale,turn=0){
  if(!owned(x,z)||cull(x,z,features))return;const s=sampleAt(x,z);if(!s.bridge&&s.waterDistance>.26&&s.roadDistance>.28){
   if(!plant(kind,x,s.height,z,scale,turn))clump(x,z,scale*2.2);
  }}
 // Original garden planting: grouped areca, bananas and undergrowth at home plots;
 // keep central road and landing steps free, never plant a broadleaf in a canal.
 for(const f of features)if(['house','shop','teaStall','workshop'].includes(f.kind)){
  const r=(f.rotation||0),c=Math.cos(r),s=Math.sin(r);
  for(let j=0;j<(near?7:3);j++){const side=j%2?1:-1,lx=side*(f.width*.5+1.2+rng()*3),lz=(rng()-.55)*(f.depth+2.7);
   decorate(f.x+lx*c+lz*s,f.z-lx*s+lz*c,j%3?'banana':'areca',.69+.45*rng(),rng()*6.28);}
 }
 for(const [x,z,t,size] of [[7014,4992,'banana',1.12],[7011,4993,'areca',1.20],[7018,4992,'areca',1.06],[7020,4994,'banana',1.10],[7021.8,5011.3,'banana',.85],[7021,5004,'areca',1.12],[7027,5007,'banana',.98],[7025,5009,'areca',1.18],[7022,5013,'areca',1.05],[7029,5021,'banana',1.03],[7019,4989,'areca',1.22],[6997,4993,'banana',1.10],[6990,4991,'areca',1.08],[6984,5002,'banana',1.22],[6991,5010,'areca',1.05],[7047,4994,'areca',.96],[7048,5007,'banana',1.28],[7055,4998,'areca',1.2],[7053,4991,'banana',1.1]])decorate(x,z,t,size,rng()*6.28);
 // Bamboo yard edges and earthen pots belong to the editable bazaar dressing, not collidable homes.
 function beam(x,y,z,x2,y2,z2,thick,col){let a=new T.Vector3(x-x0,y,z-z0),b=new T.Vector3(x2-x0,y2,z2-z0),d=b.clone().sub(a);
  obj.position.copy(a).add(b).multiplyScalar(.5);obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());obj.scale.set(thick,d.length(),thick);obj.updateMatrix();
  (all.twig??=[]).push([obj.matrix.clone(),C.set(col).clone()]);}
 for(const [x,z,x2,z2] of [[7011.2,4996.0,7014.8,4995.7],[7019.1,4995.4,7023.4,4995.8],[6986.2,5002.6,6989.8,5004.6],[7009.7,5005.5,7015.6,5005.6],[7021.0,5006.2,7024.2,5008.4]]){
  if(!owned(x,z))continue;let h=heightAt(x,z),h2=heightAt(x2,z2);
  if(cull((x+x2)/2,(z+z2)/2,features))continue;
  const n=Math.ceil(Math.hypot(x2-x,z2-z)/.95);
  for(let k=0;k<=n;k++){const t=k/n,px=x+(x2-x)*t,pz=z+(z2-z)*t,py=h+(h2-h)*t;beam(px,py,pz,px+.035*rng(),py+.76+.18*rng(),pz+.04*rng(),.063,0x90764c);}
  for(const dy of [.26,.56])beam(x,h+dy,z,x2,h2+dy,z2,.058,0xad915b);
 }
 for(const [key,rows] of Object.entries(all)){if(!rows.length)continue;const m=new T.InstancedMesh(geo[key],greens,rows.length);
  rows.forEach(([mx,col],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,col)});m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
  m.castShadow=key!=='clump';m.receiveShadow=true;m.computeBoundingSphere();group.add(m);}
 const shades=[];let eastMangoLod=null;
 if(shade.size===2)for(const spec of [[7010.15,4995.3,1.02,.71],[7023.8,5010.5,.86,2.12],[6984.8,4990.6,.92,1.4],...localShade]){
  const [x,z,size,r]=spec,localCrown=tx===45&&tz===28&&x===11339.62&&z===7104.78&&localShade.includes(spec);
  if(!owned(x,z)||cull(x,z,features)||sampleAt(x,z).waterDistance<.28)continue;
  const lod=new T.LOD();for(const [id,d] of [['mango-shade',0],['mango-shade-lod1',24]])lod.addLevel(shade.get(id).clone(true),d);
  if(localCrown&&applyEastMangoCrown(lod))eastMangoLod=lod;
  lod.position.set(x-x0,ground(x,z,heightAt(x,z)),z-z0);lod.scale.setScalar(size);lod.rotation.y=r;group.add(lod);shades.push({x,z,w:.53*size,d:.53*size,yaw:r});
 }
 group.userData.trunks=shades;
 const lodSets=[];let lastX=-Infinity,lastZ=-Infinity,lastMode=-1,lastFine=-1;
 for(const [key,poses] of Object.entries(plants)){if(!poses.length)continue;
  const low=new T.InstancedMesh(lodGeo[key],lodMat,poses.length);low.castShadow=low.receiveShadow=true;low.count=0;low.visible=false;group.add(low);
  const fine=kits.get(key).map(sub=>{const mesh=new T.InstancedMesh(sub.shape,sub.material,poses.length);mesh.castShadow=mesh.receiveShadow=true;mesh.count=0;mesh.visible=false;group.add(mesh);return {mesh,sub};});
  lodSets.push({key,poses,low,fine});
 }
 group.userData.update=(px,pz,overview,fineMode=false)=>{
  if(lastMode!==overview)eastMangoLod?.userData.walkCrown(!overview);
  if(lastFine===fineMode&&lastMode===overview&&Math.hypot(px-lastX,pz-lastZ)<1.6)return;lastX=px;lastZ=pz;lastMode=overview;lastFine=fineMode;
  for(const {key,poses,low,fine} of lodSets){let n=0,l=0;
   for(const p of poses){let a=p.elements,dx=a[12]+x0-px,dz=a[14]+z0-pz;
    if(!overview&&dx*dx+dz*dz<(key==='reedbed'?(fineMode?15*15:8*8):(fineMode?23*23:13*13))){
     for(const {mesh,sub} of fine)mesh.setMatrixAt(n,mat.copy(p).multiply(sub.placement));n++;
    }else low.setMatrixAt(l++,p);
   }
   for(const {mesh} of fine){mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;if(n)mesh.computeBoundingSphere();}
   low.count=l;low.visible=l>0;low.instanceMatrix.needsUpdate=true;if(l)low.computeBoundingSphere();
  }
 };
 group.userData.plants=Object.fromEntries(Object.entries(plants).map(([k,v])=>[k,v.length]));group.userData.dispose=()=>group.traverse(o=>o.isInstancedMesh&&o.dispose());
 return group;
}
