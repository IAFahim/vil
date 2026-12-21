import {WEST_APRON_TILE,westApronWanted,westApronData,westApronLayer,westRoadAt,westApronWindow} from './west-tidal-apron-preview.mjs';
import {thresholdAtWindow} from './rural-thresholds.mjs';
import {COURT_TILE,COURT_STALL,southwestCourtData,southwestCourtMesh,courtSoilMaterial} from './southwest-cycle-court.mjs';
import {CLOTH_TILES,clothRouteData,clothRouteMesh} from './northeast-cloth-route.mjs';
import {MUD_REACH_TILE,haatMud,haatMudMesh} from './haat-mud-reach.mjs';
import {HAAT_FISHING_TILE,haatFishingMargin,haatFishingMarginMesh} from './haat-fishing-margin.mjs';
import {HAAT_FRINGE_TILE,oppositeFringeData,oppositeFringeMesh} from './haat-opposite-fringe.mjs';
import {HOGLA_TILE,eastHoglaData,eastHoglaMesh,yardSoilMaterial} from './east-hogla-yard.mjs';
import {EAST_DRYING_TILE,eastCourtSoilMaterial,eastDryingCourtData,eastDryingCourtMesh} from './east-drying-court.mjs';
import * as T from 'three';
import {BACKCOUNTRY_TILES,backcountryData,backcountryMesh} from './haat-backcountry.mjs';
import {VERGE_TILE,BANK_BRIDGE,southBankData,southBankMesh,bankSoilMaterial} from './south-cut-verge.mjs';
import {stageAtlasWindow} from './atlas-terrain.mjs';
import {commitAtlasDestination,NO_ATLAS_LANDING,renderedShoreClear} from './atlas-raw-destination.mjs';
import {paddyMesh,PADDY_TILE} from './kashbank-paddy.mjs';
import {teaApronMesh} from './bazaar-tea-apron.mjs';
import {northGrove,GROVE_TILE} from './haat-north-grove.mjs';
import {terrainTriangleSampler} from './haat-south-terrain.mjs';
import {GLTFLoader} from '../vendor/three-0.180.0/loaders/GLTFLoader.js';
import {contextDeckAt,contextGroundAt} from './district-context.mjs';
import {haatArrivalDistance,haatArrivalGeometry} from './haat-arrival.mjs';
import {WORLD,GHAT,heightAt,surfaceHeightAt,sampleAt,tileAt,terrainGridAt,ROADS,RIVERS,PONDS} from './world.mjs';
import {bridgeGuardApplies,makeScenery,prepareKits,library,assetFailures} from './scenery.mjs';
import {verges,floraKits,floraStatus} from './verges.mjs';
import {bindGround,groundDetail} from './ground-detail.mjs';
import {bankReflection} from './bank-water.mjs';
import {regionalHorizon} from './horizon.mjs';
import {bindCanvasLook} from './canvas-look.mjs';
import {bindTouchMovement} from './touch-movement.mjs';

const $=s=>document.getElementById(s), lim=(x,a,b)=>Math.max(a,Math.min(b,x));
let view;
try{view=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});}
catch{const n=$('fault');n.hidden=false;n.textContent='This viewer needs WebGL 2. Enable hardware acceleration or open it on a WebGL 2-capable device. The terrain and model files can still be used independently.';$('status').textContent='';}
if(view) start().catch(e=>{console.error(e);$('status').textContent='';$('fault').hidden=false;$('fault').textContent='The landscape could not open. Serve the project over HTTP and make sure its local modules and model files are present.'});

async function start(){
 const W=WORLD.width,D=WORLD.depth,U=WORLD.tileSize,canvas=$('view');let reflectionRevision=0;
 const options=new URLSearchParams(location.search),westEnabled=options.get('west-apron')==='1',teaEnabled=options.get('tea-detail')==='1';
 const deltaRouteEnabled=options.get('haat-delta-route')==='1'&&options.get('haat-north-grove')!=='1';
 const groveModel=options.get('haat-north-grove')==='1'?await new GLTFLoader().loadAsync(new URL('../assets/districts/haat-north-grove/delta-do-chala-lod2.glb',import.meta.url).href).then(r=>r.scene).catch(e=>{console.warn('North-bank garden asset unavailable',e);return null;}):null;
 let fine=options.get('detail')==='high',teaSlot=null,teaLayer=null,teaImport=null,teaError='',teaQuiet=0;
 view.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));view.outputColorSpace=T.SRGBColorSpace;
 view.toneMapping=T.ACESFilmicToneMapping;view.toneMappingExposure=1.04;
 view.shadowMap.enabled=true;view.shadowMap.type=T.PCFSoftShadowMap;view.shadowMap.autoUpdate=false;view.shadowMap.needsUpdate=true;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.07,4600),sun=new T.DirectionalLight(),ambient=new T.HemisphereLight();
 camera.rotation.order='YXZ';scene.add(sun,sun.target,ambient);sun.castShadow=true;
 sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-58,right:58,top:58,bottom:-58,near:4,far:190});
 sun.shadow.bias=-.0004;sun.shadow.normalBias=.042;
 const skyShader=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{
  top:{value:new T.Color()},horizon:{value:new T.Color()},sunDir:{value:new T.Vector3()},sunColor:{value:new T.Color()},cloudColor:{value:new T.Color()}},
 vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 dir;uniform vec3 top,horizon,sunDir,sunColor,cloudColor;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(dir);float y=max(d.y,0.);vec3 c=mix(horizon,top,pow(y,.48));
 vec2 p=d.xz/(.17+y)*2.7;float a=n(p)*.52+n(p*2.1)*.27+n(p*5.)*.14+n(p*10.)*.07;
 c=mix(c,cloudColor,smoothstep(.51,.75,a)*.36*smoothstep(.015,.24,y));float s=max(dot(d,sunDir),0.);
 c+=sunColor*(.22*pow(s,18.)+.50*pow(s,105.)+1.8*smoothstep(.99986,.99998,s));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 skyShader.userData.staticReflection=true;
 const sky=new T.Mesh(new T.SphereGeometry(3500,28,16),skyShader);sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
 const times=[{name:'Late morning',axis:[-.46,.73,-.57],c:'#ffefd1',h:'#cad6c4',t:'#6397ad',cloud:'#f2eee5',int:2.25,sky:'#c9dfec',ground:'#a59a77',amb:1.80},
 {name:'Golden hour',axis:[.32,.49,-.80],c:'#ffc17d',h:'#e2d8b8',t:'#7fa0b4',cloud:'#edd6b7',int:2.32,sky:'#ced9dc',ground:'#8b806a',amb:1.45},
 {name:'Overcast',axis:[.3,.73,-.45],c:'#e7eef3',h:'#bac8c8',t:'#96a8b0',cloud:'#f4f1df',int:1.1,sky:'#d8e1df',ground:'#9b9680',amb:2.05}];
 let lightIndex=1;scene.fog=new T.FogExp2(0xb8cabe,.0031);
 function lighting(){reflectionRevision++;const t=times[lightIndex],un=skyShader.uniforms;sun.color.set(t.c);sun.intensity=t.int;ambient.color.set(t.sky);ambient.groundColor.set(t.ground);ambient.intensity=t.amb;
  un.top.value.set(t.t);un.horizon.value.set(t.h);un.cloudColor.value.set(t.cloud);un.sunColor.value.set(t.c);un.sunDir.value.fromArray(t.axis).normalize();scene.fog.color.set(t.h);}
 lighting();
 let lastShadowX=Infinity,lastShadowZ=Infinity,lastShadowTiles=-1,lastShadowLight=-1;
 const horizonMesh=regionalHorizon();horizonMesh.traverse(o=>{if(o.material)o.material.userData.staticReflection=true;});scene.add(horizonMesh);
 const terrainMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0});
 const roadMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
 terrainMat.userData.staticReflection=roadMat.userData.staticReflection=true;
 const groundAtlas=groundDetail(view);bindGround(terrainMat,groundAtlas,false);bindGround(roadMat,groundAtlas,true);
 const waterMat=new T.MeshStandardMaterial({color:0x3d5140,roughness:.36,metalness:.13});
 const reflections=bankReflection(view,scene,waterMat,WORLD.waterLevel,(x,z)=>
  zones.get(Math.floor(x/U)+','+Math.floor(z/U))?.ground.userData.renderedGround(x,z));
 const terrainCols=['#8c9b56','#8c9e52','#9aab65','#798e47','#a9a158'].map(c=>new T.Color(c)),roadSoil=new T.Color('#ac9878'),mud=new T.Color('#798453'),grass=new T.Color('#7c914c'),tg=new T.Color(),rng=(x,z)=>{const n=Math.sin(x*12.9898+z*78.233)*43758.5453;return n-Math.floor(n)};
 function groundColor(s,x,z){let f=s.fieldTone??.4;
  tg.copy(s.kind==='field'?terrainCols[Math.min(4,Math.floor(f*5))]:s.kind==='road'?roadSoil:s.kind==='water'?mud:grass);
  if(s.kind==='land'&&s.roadDistance<2.8)tg.lerp(roadSoil,.52);if(s.waterDistance<2.3)tg.lerp(mud,.55);
  return tg.multiplyScalar(.94+.10*rng(Math.floor(x/3.2),Math.floor(z/3.2)));
 }
 function terrain(tx,tz){
  const p=[],col=[],field=[],ix=[],x0=tx*U,z0=tz*U;
  const grid=terrainGridAt(tx,tz,32),xx=grid.xs,zz=grid.zs,span=xx.length;
  for(let j=0;j<zz.length;j++)for(let i=0;i<xx.length;i++){const x=xx[i],z=zz[j],s=sampleAt(x,z),c=groundColor(s,x,z);
   p.push(x-x0,grid.refined?grid.heightAt(x,z):s.height,z-z0);col.push(c.r,c.g,c.b);field.push(s.kind==='field'?1:0);
   if(i&&j){const d=j*span+i,a=d-span-1,b=d-span,e=d-1;ix.push(a,e,b,b,e,d)}}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('field',new T.Float32BufferAttribute(field,1));g.setIndex(ix);g.computeVertexNormals();
  const mesh=new T.Mesh(g,terrainMat);mesh.receiveShadow=true;
  mesh.userData.renderedGround=terrainTriangleSampler(g.attributes.position.array,span,x0,z0);
  return mesh;
 }
 let teaFrontageMaterial;
 function teaFrontage(feature,ground,origin){
  if(!feature||!library.has('tea-stall'))return null;
  const position=ground.geometry.getAttribute('position'),base=terrainTriangleSampler(position.array,33,origin.x,origin.z);
  const a=teaApronMesh(feature,heightAt,sampleAt,true,{groundAt:base});if(!a)return null;
  const local=a.positions.map((v,i)=>i%3===0?v-origin.x:i%3===2?v-origin.z:v),g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(local,3));g.setAttribute('color',new T.Float32BufferAttribute(a.color,3));
  g.setAttribute('field',new T.Float32BufferAttribute(new Float32Array(local.length/3),1));
  g.setIndex(a.index);g.computeVertexNormals();
  if(!teaFrontageMaterial){
   teaFrontageMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide});
   bindGround(teaFrontageMaterial,groundAtlas,false);
  }
  const mesh=new T.Mesh(g,teaFrontageMaterial);mesh.name='Bazaar tea kiosk frontage';mesh.receiveShadow=true;
  return {mesh,solids:[],refresh(){},dispose(){g.dispose();}};
 }
 const strips=new Map();
 ROADS.forEach(line=>{
  const points=line.points;
  for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dist=Math.hypot(b.x-a.x,b.z-a.z),div=Math.ceil(dist/3.0),left=(j)=>{const u=points[Math.max(0,j-1)],v=points[Math.min(points.length-1,j+1)],l=Math.hypot(v.x-u.x,v.z-u.z);return [-(v.z-u.z)/l,(v.x-u.x)/l]},la=left(i),lb=left(i+1);
   for(let k=0;k<div;k++){const t=k/div,u=line.id==='ghat-approach'?Math.min((k+1)/div,(GHAT.x+GHAT.rear-.09-a.x)/(b.x-a.x)):(k+1)/div;if(u<=t)continue;const axis=(q)=>[a.x+(b.x-a.x)*q,a.z+(b.z-a.z)*q,a.w+(b.w-a.w)*q,la[0]+(lb[0]-la[0])*q,la[1]+(lb[1]-la[1])*q,a.s+(b.s-a.s)*q],v0=axis(t),v1=axis(u),
    tx=Math.floor((v0[0]+v1[0])/(2*U)),tz=Math.floor((v0[1]+v1[1])/(2*U));
    if(tx<0||tz<0||tx>=W/U||tz>=D/U)continue;const key=tx+','+tz;
    if(!strips.has(key))strips.set(key,[]);strips.get(key).push([v0,v1,line.type]);
   }}
 });
 function roads(tx,tz){const arr=strips.get(tx+','+tz);if(!arr)return;const p=[],colors=[],lane=[],ix=[],x0=tx*U,z0=tz*U;
  for(const [a,b,type] of arr){const base=p.length/3;for(const v of [a,b])for(const side of [-1,-.78,.78,1]){
    const x=v[0]+v[2]*v[3]*side,z=v[1]+v[2]*v[4]*side;const h=heightAt(x,z),nearLanding=type==='ghat path'&&x>GHAT.x+GHAT.rear-.98;p.push(x-x0,h+(nearLanding?.012:.058),z-z0);lane.push(side,v[5]);
    const color=new T.Color(type==='bazaar road'?'#958168':'#978467').multiplyScalar(Math.abs(side)===1?.83:.97+.05*rng(v[0],v[1]));colors.push(color.r,color.g,color.b);}
   // Both orientations use positive-Y winding; ordering follows left normal at each segment.
   for(let j=0;j<3;j++)ix.push(base+j,base+4+j+1,base+4+j,base+j,base+j+1,base+4+j+1);
  }const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('lane',new T.Float32BufferAttribute(lane,2));g.setIndex(ix);g.computeVertexNormals();
  const m=new T.Mesh(g,roadMat);m.receiveShadow=true;return m;
 }
 const waterGeom=new T.PlaneGeometry(U,U);waterGeom.rotateX(-Math.PI/2);
 const districtSolids=new Map(),districtFloors=new Map();let districts=null;
 function setSolids(id,rows=[]){
  let xmin=Infinity,zmin=Infinity,xmax=-Infinity,zmax=-Infinity;
  for(const r of rows){const d=(r.w+r.d)*.5+.31;xmin=Math.min(xmin,r.x-d);xmax=Math.max(xmax,r.x+d);zmin=Math.min(zmin,r.z-d);zmax=Math.max(zmax,r.z+d);}
  if(rows.length)districtSolids.set(id,{rows,xmin,xmax,zmin,zmax});else districtSolids.delete(id);
 }
 function navSample(px,pz,terrainWindow=zones,allowWest=westEnabled){const q=sampleAt(px,pz),y=contextDeckAt(px,pz);
  if(allowWest){
   const h=westApronWindow(terrainWindow,px,pz)?.floor(px,pz);
   if(Number.isFinite(h))return {...q,surfaceHeight:h,westApron:true};
  }
  if(y!==null)return {...q,surfaceHeight:Math.max(y,q.surfaceHeight),districtFloor:true,contextDeck:true};
  if(px>1881&&px<1908&&pz>6259&&pz<6286){const door=zones.get('7,25')?.scenery.userData.doorCourtFloor?.(px,pz,q.surfaceHeight);if(door!=null)return {...q,surfaceHeight:door,districtFloor:true};}
  if(px>1267&&px<1289&&pz>9637&&pz<9656){const h=zones.get(COURT_TILE)?.arrival.find(a=>a.court)?.floor?.(px,pz,q.surfaceHeight);if(h!=null)return {...q,surfaceHeight:h,districtFloor:true};}
  const approach=contextGroundAt(px,pz,heightAt,q.surfaceHeight);if(approach!==null)return {...q,surfaceHeight:approach,districtFloor:true};
  for(const ground of districtFloors.values()){const v=ground(px,pz,q.surfaceHeight);if(Number.isFinite(v))return {...q,surfaceHeight:v,districtFloor:true};}
  const threshold=thresholdAtWindow(terrainWindow,px,pz,U);
  if(Number.isFinite(threshold)&&threshold>q.surfaceHeight)return {...q,surfaceHeight:threshold,ruralThreshold:true};
  return q;
 }
 let arrivalMaterial;
 function arrivalScene(f,origin){
  const lod=new Map();
  let live=null;
  function fill(detail){
   const shaped=haatArrivalGeometry(f,heightAt,sampleAt,{detail});
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(shaped.pos,3));
   g.setAttribute('normal',new T.Float32BufferAttribute(shaped.nor,3));
   g.setAttribute('color',new T.Uint8BufferAttribute(shaped.col,4,true));g.setIndex(shaped.idx);
   lod.set(detail,g);return {g,solids:shaped.solids};
  }
  const first=fill('far'),mesh=new T.Mesh(first.g,arrivalMaterial??=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94,polygonOffset:true,polygonOffsetFactor:-.48,polygonOffsetUnits:-.65}));
  mesh.receiveShadow=mesh.castShadow=true;mesh.position.set(f.x-origin.x,0,f.z-origin.z);live='far';
  return {mesh,solids:first.solids,refresh(x,z){
   const d=haatArrivalDistance(f.id,x,z),show=d<=(live==='far'?55:64)?'near':'far';
   if(show!==live){mesh.geometry=(lod.get(show)??fill(show).g);live=show;lastShadowTiles=-1;reflectionRevision++;}
  },dispose(){for(const g of lod.values())g.dispose();}};
 }
 const zones=new Map();let queue=[],made=0,dropped=0,prevKey='',wanted=new Set(),longestTileMs=0;
 let southBankGround=null, hoglaGround=null, cycleCourtGround=null;
 let haatMudDirt,westMaterial;
 function createChunk(tx,tz){
  const chunk=new T.Group();chunk.position.set(tx*U,0,tz*U);
  const key=tx+','+tz;
  const ground=terrain(tx,tz),road=roads(tx,tz);chunk.add(ground);if(road)chunk.add(road);
  const water=new T.Mesh(waterGeom,waterMat);water.position.set(U/2,WORLD.waterLevel,U/2);chunk.add(water);
  const data=tileAt(tx,tz),scenery=makeScenery(data.features,data.origin,heightAt,{teaCounter:teaEnabled,proceduralFootings:options.get('procedural-footings')!=='0',steepPlinth:options.get('steep-plinth')!=='0',kashbankCourt:key==='7,25',thresholdGround:ground.userData.renderedGround,thresholdAcrossTiles:true});chunk.add(scenery);scenery.position.set(0,0,0);
  let westApron=null;
  if(westEnabled&&key===WEST_APRON_TILE){
   const f=westApronWanted(options,key,data.features),x0=data.origin.x,z0=data.origin.z;
   if(f){
    const stock=road?.geometry,r=westRoadAt(stock?.attributes.position.array,stock?.index.array,x0,z0,1918,6976,1950,7000);
    const w=westApronData(f,ground.userData.renderedGround,r,sampleAt,data.origin);
    if(w)westApron=westApronLayer(T,w,road,westMaterial??=new T.MeshStandardMaterial({vertexColors:true,roughness:.94}));
   }
  }
  const east=key===EAST_DRYING_TILE&&options.get('east-soaking-yard')!=='0'?
   eastDryingCourtData(ground.userData.renderedGround,sampleAt,data.features,WORLD.waterLevel):null;
  const verge=verges(tx,tz,data.features,ground.userData.renderedGround,east?.shade),arrival=data.features.filter(f=>f.kind==='arrival').map(f=>arrivalScene(f,data.origin));
  if(westApron)arrival.push(westApron);
  if(east){const layer=eastDryingCourtMesh(T,east);if(layer)arrival.push(layer);}
  if(key===VERGE_TILE){const b=data.features.find(f=>f.id===BANK_BRIDGE),v=southBankData(b,terrainTriangleSampler(ground.geometry.attributes.position.array,33,tx*U,tz*U));if(v){ground.material=southBankGround??=bankSoilMaterial(terrainMat,b);arrival.push(southBankMesh(T,v));}}
  if(key===HAAT_FRINGE_TILE)arrival.push(oppositeFringeMesh(T,oppositeFringeData(terrainTriangleSampler(ground.geometry.attributes.position.array,33,tx*U,tz*U),sampleAt,data.features,WORLD.waterLevel)));
  if(key===HAAT_FISHING_TILE&&options.get('haat-fishing-margin')!=='0'){
   const bank=haatFishingMarginMesh(T,haatFishingMargin(ground.userData.renderedGround,sampleAt,data.features,WORLD.waterLevel));
   if(bank)arrival.push(bank);
  }
  if(key===MUD_REACH_TILE&&options.get('haat-mud-reach')!=='0'){
   if(!haatMudDirt){
    haatMudDirt=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96});
    bindGround(haatMudDirt,groundAtlas,false);haatMudDirt.userData.staticReflection=true;
   }
   const shelves=haatMudMesh(T,haatMud(ground.userData.renderedGround,sampleAt,WORLD.waterLevel),haatMudDirt);
   if(shelves)arrival.push(shelves);
  }
  if(key===HOGLA_TILE){const a=eastHoglaMesh(T,eastHoglaData(terrainTriangleSampler(ground.geometry.attributes.position.array,33,tx*U,tz*U),sampleAt,WORLD.waterLevel));if(a){ground.material=hoglaGround??=(east?eastCourtSoilMaterial(yardSoilMaterial(terrainMat)):yardSoilMaterial(terrainMat));arrival.push(a);}}
  if(key===COURT_TILE){const a=southwestCourtMesh(T,southwestCourtData(data.features.find(f=>f.id===COURT_STALL),ground.userData.renderedGround,sampleAt));if(a){a.court=true;ground.material=cycleCourtGround??=courtSoilMaterial(terrainMat);arrival.push(a);}}
  if(key===PADDY_TILE)arrival.push(paddyMesh(T,terrainTriangleSampler(ground.geometry.attributes.position.array,33,tx*U,tz*U),groundAtlas));
  if(groveModel&&key===GROVE_TILE)arrival.push(northGrove(ground.userData.renderedGround,sampleAt,data.features,groveModel));
  if(key==='27,19'){const tea=teaFrontage(data.features.find(f=>f.id==='hero-tea'),ground,data.origin);if(tea)arrival.push(tea);}
  if(BACKCOUNTRY_TILES.includes(key)&&options.get('haat-backcountry')!=='0'){const layer=backcountryMesh(T,backcountryData(key,ground.userData.renderedGround,sampleAt,data.features));if(layer)arrival.push(layer);}
  if(CLOTH_TILES.includes(key)&&options.get('northeast-cloth-route')!=='0'){
   const a=clothRouteMesh(T,clothRouteData(key,ground.userData.renderedGround,sampleAt,data.features,WORLD.waterLevel));
   if(a)arrival.push(a);
  }
  for(const a of arrival)chunk.add(a.mesh);
  chunk.add(verge);return {chunk,scenery,verge,ground,road,water,arrival,westApron,colliders:[...scenery.userData.colliders,...verge.userData.trunks,...arrival.flatMap(a=>a.solids)]};
 }
 function mountChunk(key,v){
  if(teaEnabled&&v.scenery.userData.teaCounter)teaSlot=v.scenery.userData.teaCounter;
  scene.add(v.chunk);zones.set(key,v);made++;reflectionRevision++;
 }
 function build(tx,tz){const timer=performance.now(),key=tx+','+tz;if(zones.has(key))return;
  mountChunk(key,createChunk(tx,tz));longestTileMs=Math.max(longestTileMs,performance.now()-timer);
 }
 function discardChunk(v){
  v.ground.geometry.dispose();v.road?.geometry.dispose();v.scenery.userData.discard();v.verge.userData.dispose();for(const a of v.arrival)a.dispose();
 }
 function evictExcept(keep){
  for(const [k,v] of zones)if(!keep.has(k)){
   if(teaSlot&&v.scenery.userData.teaCounter===teaSlot)teaSlot=null;
   scene.remove(v.chunk);discardChunk(v);zones.delete(k);dropped++;reflectionRevision++;
  }
 }
 function tileWindow(x,z){
  const tx=lim(Math.floor(x/U),0,W/U-1),tz=lim(Math.floor(z/U),0,D/U-1),id=tx+','+tz,pairs=[];
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const nx=tx+i,nz=tz+j;if(nx>=0&&nz>=0&&nx<W/U&&nz<D/U)pairs.push([nx,nz]);}
  pairs.sort((a,b)=>Math.hypot((a[0]+.5)*U-x,(a[1]+.5)*U-z)-Math.hypot((b[0]+.5)*U-x,(b[1]+.5)*U-z));
  return {tx,tz,id,pairs,keys:new Set(pairs.map(p=>p.join(',')))};
 }
 function stream(x,z,flush=false){
  const id=lim(Math.floor(x/U),0,W/U-1)+','+lim(Math.floor(z/U),0,D/U-1);
  if(!flush&&id===prevKey)return;
  const next=tileWindow(x,z);prevKey=id;wanted=next.keys;queue=next.pairs.filter(p=>!zones.has(p.join(',')));
  evictExcept(wanted);if(!zones.has(id))build(next.tx,next.tz);
 }
 let atlasTerrain=null;
 function prepareAtlasTerrain(x,z,signal,validate=prepared=>valid(x,z,null,prepared)){
  return stageAtlasWindow(tileWindow(x,z),zones,signal,{
   progress:state=>{atlasTerrain=state;},
   done:state=>{if(atlasTerrain===state)atlasTerrain=null;},
   nextFrame:()=>new Promise(resolve=>requestAnimationFrame(resolve)),
   build(tx,tz){
    const timer=performance.now(),chunk=createChunk(tx,tz);
    longestTileMs=Math.max(longestTileMs,performance.now()-timer);return chunk;
   },
   drop:discardChunk,valid:validate,
   swap(target,prepared){
    evictExcept(target.keys);
    for(const [k,v] of prepared){if(zones.has(k))discardChunk(v);else mountChunk(k,v);}
    prevKey=target.id;wanted=target.keys;queue=[];
   }
  });
 }
 function valid(x,z,from=null,terrainWindow=zones){if(x<.5||z<.5||x>W-.5||z>D-.5)return false;
  const q=navSample(x,z,terrainWindow);if(from&&(q.ghat||from.ghat||q.districtFloor||from.districtFloor||q.ruralThreshold||from.ruralThreshold||q.westApron||from.westApron)&&Math.abs(q.surfaceHeight-from.surfaceHeight)>.22)return false;if(q.ghatBlocked)return false;if(q.waterDistance<.10&&!q.bridge&&!q.ghat&&!q.contextDeck)return false;
  if(westEnabled&&westApronWindow(terrainWindow,x,z)?.blocks(x,z,q,from))return false;
  const blocked=o=>{
   if(o.bridgeGuardFor&&!bridgeGuardApplies(o,q,from))return false;
   let dx=x-o.x,dz=z-o.z,c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0);
   return Math.abs(dx*c-dz*s)<o.w*.5+.28&&Math.abs(dx*s+dz*c)<o.d*.5+.28;};
  for(const {rows,xmin,xmax,zmin,zmax} of districtSolids.values())if(x>=xmin&&x<=xmax&&z>=zmin&&z<=zmax&&rows.some(blocked))return false;
  const tx=Math.floor(x/U),tz=Math.floor(z/U);
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){let zone=terrainWindow.get((tx+i)+','+(tz+j));
   for(const o of zone?.colliders??[])if(blocked(o))return false;}
  return true;
 }
 let x=WORLD.spawn.x,z=WORLD.spawn.z,yaw=.98,pitch=-.045,overview=false,eye=1.67,eyeY=surfaceHeightAt(x,z)+eye,walkPhase=0,ready=false,frame=0,clock=0,msgTimer=null;
 let atlasBase=null;const keys=new Set();const status=(s,ms=2000)=>{clearTimeout(msgTimer);$('status').textContent=s;if(ms)msgTimer=setTimeout(()=>{$('status').textContent=''},ms)};
 function reset(){districts?.cancelFocus?.();atlas(false);overview=false;$('mode').textContent='WALK';$('flight').innerHTML='Overview <kbd>F</kbd>';x=WORLD.spawn.x;z=WORLD.spawn.z;yaw=.98;pitch=-.045;eyeY=surfaceHeightAt(x,z)+eye;stream(x,z,true);status('Bazaar junction · canal landing to the east');}
 function dry(xx,zz,tiles=zones,stagedShore=false){xx=lim(xx,1,W-1);zz=lim(zz,1,D-1);
  const usable=(a,b)=>a>=1&&a<=W-1&&b>=1&&b<=D-1&&valid(a,b,null,tiles)&&(!stagedShore||stagedBank(a,b,tiles));
  if(usable(xx,zz))return [xx,zz];for(let r=2;r<=240;r+=3)for(let i=0;i<18;i++){let a=xx+Math.cos(i*Math.PI/9)*r,b=zz+Math.sin(i*Math.PI/9)*r;if(usable(a,b))return[a,b];}return null;
 }
 function stagedBank(x,z,tiles){
  // Only the staged apron is new here. Other surfaces keep their prior
  // live-window navigation lookup even while Atlas stages nearby tiles.
  if(westEnabled&&Number.isFinite(westApronWindow(tiles,x,z)?.floor(x,z)))return true;
  const q=navSample(x,z,zones,false);
  if(q.waterDistance>12||q.ghat||q.bridge||q.contextDeck||q.districtFloor)return true;
  return renderedShoreClear([x,z],WORLD.waterLevel,(a,b)=>{
   const tx=Math.floor(a/U),tz=Math.floor(b/U),ground=tiles.get(tx+','+tz)?.ground;
   if(!ground)return null;
   const sample=ground.userData.renderedGround??=terrainTriangleSampler(ground.geometry.attributes.position.array,terrainGridAt(tx,tz,32).xs.length,tx*U,tz*U);
   return sample(a,b);
  });
 }
 function atlas(on=$('mapPanel').hidden){if(!on){cancelRawAtlas();districts?.cancelFocus?.();}$('mapPanel').hidden=!on;if(on){cancelCanvasLook();if(document.pointerLockElement)document.exitPointerLock();mapDraw();$('closeMap').focus();}}
 function fly(){cancelRawAtlas();districts?.cancelFocus?.();if(overview){const landing=dry(x,z);if(!landing){status('No accessible ground here. Choose a bank in the atlas.');return;}[x,z]=landing;}
  overview=!overview;pitch=overview?-.54:-.045;$('mode').textContent=overview?'SURVEY':'WALK';$('flight').innerHTML=overview?'Walk <kbd>F</kbd>':'Overview <kbd>F</kbd>';eyeY=navSample(x,z).surfaceHeight+(overview?48:eye);status(overview?'Survey view · Shift to travel at 180 m/s':'Walking');}
 function detail(toggle=true){if(toggle)fine=!fine;$('quality').textContent=fine?'Detail: High':'Detail: Balanced';lastShadowTiles=-1;if(toggle){status(fine?'High detail · full distant foliage and bank reflections':'Balanced · distance LOD, cached near-bank reflections');}}
 detail(false);
 function daylight(){lightIndex=(lightIndex+1)%times.length;lighting();status(times[lightIndex].name);}
 function mapDraw(){const a=$('map'),ctx=a.getContext('2d'),sx=a.width/W,sz=a.height/D;
  if(!atlasBase){atlasBase=document.createElement('canvas');atlasBase.width=a.width;atlasBase.height=a.height;const c=atlasBase.getContext('2d');c.fillStyle='#748450';c.fillRect(0,0,a.width,a.height);
   for(let j=0;j<100;j++)for(let i=0;i<140;i++){const s=sampleAt(i*100+50,j*100+50),f=s.fieldTone;c.fillStyle=s.kind==='water'?'#568b85':s.kind==='field'?(f>.69?'#acaa6b':f<.30?'#85915c':'#93a467'):'#748650';c.fillRect(i*4,j*4,4,4);}
   for(const p of PONDS){c.beginPath();c.fillStyle='#568b85';c.ellipse(p.x*sx,p.z*sz,p.rx*sx,p.rz*sz,p.a,0,2*Math.PI);c.fill();}
   for(const line of [...RIVERS,...ROADS]){c.strokeStyle=line.role==='water'?'#568b85':'#cfb48a';c.lineWidth=Math.max(line.points[0].w*2*sx,line.role==='water'?1.4:.6);
    c.beginPath();line.points.forEach((p,i)=>i?c.lineTo(p.x*sx,p.z*sz):c.moveTo(p.x*sx,p.z*sz));c.stroke();}
  }ctx.drawImage(atlasBase,0,0);districts?.drawMap?.(ctx,sx,sz);const xx=x*sx,zz=z*sz;ctx.fillStyle='#f5de9f';ctx.strokeStyle='#24372c';ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(xx,zz,5.5,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 function landing(){districts?.cancelFocus?.();overview=false;$('mode').textContent='WALK';$('flight').innerHTML='Overview <kbd>F</kbd>';x=7008.4;z=5001.0;yaw=-1.29;pitch=-.07;eyeY=surfaceHeightAt(x,z)+eye;stream(x,z,true);atlas(false);status('Canal approach · tea kiosk and ghat');}
 function bank(){cancelRawAtlas();districts?.cancelFocus?.();overview=false;$('mode').textContent='WALK';$('flight').innerHTML='Overview <kbd>F</kbd>';const pos=dry(7015.7,5006.2);
  if(!pos){status('Bank viewpoint is not accessible');return;}[x,z]=pos;yaw=-.47;pitch=-.11;eyeY=surfaceHeightAt(x,z)+eye;stream(x,z,true);atlas(false);status('Bank overlook · village waterfront');}
 $('bank').onclick=bank;$('quality').onclick=()=>detail();$('landing').onclick=landing;$('market').onclick=()=>{atlas(false);reset();};
 let rawAtlasJob=null;
 function finishRawAtlas(job,abort=false){
  if(rawAtlasJob!==job)return false;
  rawAtlasJob=null;clearTimeout(job.timer);$('map').removeAttribute('aria-busy');
  if(abort)job.controller.abort();
  return true;
 }
 function cancelRawAtlas(){
  if(rawAtlasJob&&finishRawAtlas(rawAtlasJob,true))status('Atlas travel cancelled.');
 }
 async function rawAtlasTravel(xx,zz){
  const mode=overview,key=[xx,zz,mode].join(',');
  if(rawAtlasJob?.key===key)return;
  cancelRawAtlas();districts?.cancelFocus?.();
  const start=mode?[lim(xx,1,W-1),lim(zz,1,D-1)]:dry(xx,zz);
  if(!start){status('No nearby accessible bank. Choose another location.');return;}
  const controller=new AbortController(),job={key,controller,timer:0};
  rawAtlasJob=job;$('map').setAttribute('aria-busy','true');status('Preparing nearby terrain…',0);
  job.timer=setTimeout(()=>{
   if(finishRawAtlas(job,true))status('This destination is taking too long. Choose it again to retry.');
  },30000);
  try{
   const destination=await commitAtlasDestination(start,mode,controller.signal,{
    prepare:([a,b],signal,validate)=>prepareAtlasTerrain(a,b,signal,validate),
    owner:([a,b])=>Math.floor(a/U)+','+Math.floor(b/U),project:([a,b],tiles)=>dry(a,b,tiles,true)
   });
   if(!finishRawAtlas(job))return;
   [x,z]=destination;eyeY=navSample(x,z).surfaceHeight+(overview?48:eye);
   lastShadowTiles=-1;atlas(false);status('Atlas travel complete');
  }catch(e){
   if(finishRawAtlas(job,true))status(e===NO_ATLAS_LANDING?'No nearby accessible bank. Choose another location.':'This destination could not load. Choose it again to retry.');
  }
 }
 $('districtSpots').addEventListener('click',cancelRawAtlas,true);
 $('map').addEventListener('click',e=>{const b=e.currentTarget.getBoundingClientRect();const xx=(e.clientX-b.left)/b.width*W,zz=(e.clientY-b.top)/b.height*D;
  const id=districts?.spotAt?.(xx/W*e.currentTarget.width,zz/D*e.currentTarget.height,e.currentTarget.width/W,e.currentTarget.height/D);
  if(id){cancelRawAtlas();Promise.resolve(districts.focus(id)).catch(()=>status('This landmark could not load. The rest of the atlas is still available.'));return;}
  void rawAtlasTravel(xx,zz);
 });
 function look(dx,dy){if(atlasOpen())return;yaw-=dx*.0022;pitch=lim(pitch-dy*.0022,-1.29,1.28);}
 function atlasOpen(){return !$('mapPanel').hidden;}
 function enter(){canvas.focus();try{const p=canvas.requestPointerLock?.();p?.catch(()=>status('Drag the view to look around.'));}catch{status('Drag the view to look around.');}}
 $('start').onclick=enter;$('atlas').onclick=()=>atlas();$('closeMap').onclick=()=>atlas(false);$('flight').onclick=fly;$('light').onclick=daylight;$('home').onclick=reset;$('help').onclick=()=>{$('hint').hidden=!$('hint').hidden;};
 const cancelCanvasLook=bindCanvasLook(canvas,look,atlasOpen);
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)look(e.movementX,e.movementY)});
 document.addEventListener('pointerlockchange',()=>{const active=document.pointerLockElement===canvas;$('start').textContent=active?'Walking · Esc':'Enter walk';if(active){cancelCanvasLook();atlas(false)}});
 window.addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;let code=e.code;
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(code)){e.preventDefault();keys.add(code);return;}
  if(e.repeat)return;if(code==='KeyF')fly();if(code==='KeyH')reset();if(code==='KeyM')atlas();if(code==='KeyL')daylight();if(code==='KeyG')landing();if(code==='KeyB')bank();if(code==='KeyQ')detail();if(code==='Escape'){if(document.pointerLockElement)document.exitPointerLock();atlas(false);}});
 const touchMovement=bindTouchMovement(document.querySelectorAll('[data-move]'));
 const movementPressed=key=>keys.has(key)||touchMovement.has(key);
 window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();touchMovement.clear();});
 const resize=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;view.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();};
 resize();window.addEventListener('resize',resize);
 let deltaRoute=null,deltaRouteImport=null,deltaImportFailed=false;
 function wantDeltaRoute(retry=false){
  if(deltaRoute)return Promise.resolve(deltaRoute);
  if(deltaRouteImport)return deltaRouteImport;
  if(deltaImportFailed&&!retry)return Promise.resolve(null);
  return deltaRouteImport=import('./haat-delta-runtime.mjs').then(m=>deltaRoute=m.installDeltaRoute({
   scene,setSolids,sampleAt,ground:()=>zones.get(GROVE_TILE)?.ground.userData.renderedGround,
   invalidate:()=>{lastShadowTiles=-1;reflectionRevision++;}
  })).catch(()=>{deltaImportFailed=true;return null;}).finally(()=>{deltaRouteImport=null;});
 }
 async function prepareDeltaAtlas(signal){
  // Independently cap optional module startup; even a stalled import cannot gate normal Canal Market travel.
  let timer,stop;
  try{
   const route=await Promise.race([wantDeltaRoute(true),new Promise(resolve=>{
    stop=()=>resolve(null);timer=setTimeout(stop,500);signal.addEventListener('abort',stop,{once:true});
   })]);
   if(!route||signal.aborted)return null;
   const ticket=route.prepare(signal);
   if(ticket)await ticket.wait;
   return signal.aborted?null:ticket;
  }finally{clearTimeout(timer);if(stop)signal.removeEventListener('abort',stop);}
 }
 const ui={setSolids,...(deltaRouteEnabled?{prepareDeltaAtlas}:{}),setFloor:(id,fn)=>typeof fn==='function'?districtFloors.set(id,fn):districtFloors.delete(id),
  note:(msg,hold=false)=>status(String(msg),hold?0:2000),invalidateShadows:()=>{lastShadowTiles=-1;reflectionRevision++;},atlasClose:()=>atlas(false),
  prepareAtlasTerrain,teleport:(spot,prepared=false)=>{
   if(![spot.x,spot.z].every(Number.isFinite))throw new Error('Invalid district destination');
   let dest;
   if(prepared){dest=[spot.x,spot.z];}
   else{stream(spot.x,spot.z,true);dest=dry(spot.x,spot.z);if(!dest)throw new Error('No walkable landmark entrance');}
   [x,z]=dest;yaw=Number.isFinite(spot.yaw)?spot.yaw:yaw;pitch=Number.isFinite(spot.pitch)?spot.pitch:-.06;
   overview=false;eyeY=navSample(x,z).surfaceHeight+eye;$('mode').textContent='WALK';$('flight').innerHTML='Overview <kbd>F</kbd>';atlas(false);
   status(spot.label||'Landmark');lastShadowTiles=-1;
  }};
 try{const mods=await import('./district-view.mjs');districts=await mods.installDistricts(scene,ui,groundAtlas);}catch(e){console.warn('Optional landmarks did not initialize:',e.message);}

 await Promise.all([prepareKits(),floraKits()]);stream(x,z,true);
 // All four bordering chunks touch the spawn: prepare them before the first public frame.
 for(let i=0;i<3&&queue.length;i++){const t=queue.shift();build(...t);}
 const stats=()=>({ready,frame,westApron:westEnabled?(zones.get(WEST_APRON_TILE)?.westApron?.status()??{loaded:false,visible:false}):undefined,atlasTerrain:atlasTerrain&&{...atlasTerrain},tea:teaEnabled?(teaLayer?.status()??{phase:teaError?'unavailable':'base',loads:0,oldVisible:true,newVisible:false,error:teaError}):undefined,detail:fine?'high':'balanced',reflection:reflections.stats(),floorHeight:navSample(x,z).surfaceHeight,onDistrict:!!navSample(x,z).districtFloor,x,z,y:eyeY,yaw,pitch,overview,loaded:zones.size,queued:queue.length,created:made,evicted:dropped,heroModels:[...zones.values()].reduce((n,v)=>n+v.scenery.userData.heroCount,0),kits:[...library.keys()],floraKits:floraStatus(),districts:districts?.status?.(),...(deltaRouteEnabled?{deltaRoute:deltaRoute?.status()??{visible:false,attempts:0}}:{}),planted:[...zones.values()].reduce((n,v)=>n+Object.values(v.verge.userData.plants).reduce((a,b)=>a+b,0),0),missingKits:[...assetFailures],calls:view.info.render.calls,triangles:view.info.render.triangles,longestTileMs:Math.round(longestTileMs)});
 const frustum=new T.Frustum(),tmp=new T.Matrix4();
 function budget(){frustum.setFromProjectionMatrix(tmp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const totals={};function count(name,o){o.traverseVisible(mesh=>{if(!mesh.isMesh||(mesh.frustumCulled&&!frustum.intersectsObject(mesh)))return;
   const g=mesh.geometry,n=(g.index?.count??g.attributes.position.count)/3*(mesh.isInstancedMesh?mesh.count:1);totals[name]=(totals[name]??0)+n;});}
  for(const z of zones.values()){count('terrain',z.ground);count('buildingsAndTrees',z.scenery);count('understory',z.verge);for(const a of z.arrival)count('marketArrival',a.mesh);if(z.road)count('roads',z.road);count('water',z.water);}count('horizon',horizonMesh);deltaRoute?.forEachVisible(asset=>count('marketArrival',asset));districts?.forEachVisible?.(asset=>count('districts',asset));return totals;
 }
 Object.defineProperty(window,'villageBudget',{value:budget});Object.defineProperty(window,'villageStatus',{value:stats});let last=performance.now();
 function render(now){
  requestAnimationFrame(render);const dt=Math.min((now-last)/1000,.060);last=now;clock+=dt;frame++;
  if(queue.length){const t=queue.shift();build(...t);}
  let f=(movementPressed('KeyW')||movementPressed('ArrowUp')?1:0)-(movementPressed('KeyS')||movementPressed('ArrowDown')?1:0),s=(movementPressed('KeyD')||movementPressed('ArrowRight')?1:0)-(movementPressed('KeyA')||movementPressed('ArrowLeft')?1:0);
  if(!$('mapPanel').hidden)f=s=0;
  const len=Math.hypot(f,s),fast=keys.has('ShiftLeft')||keys.has('ShiftRight'),speed=overview?(fast?180:39):(fast?5.05:2.25);
  if(len){const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed*dt/len,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed*dt/len;
   if(overview){x=lim(x+dx,1,W-1);z=lim(z+dz,1,D-1)}else{if(valid(x+dx,z,navSample(x,z)))x+=dx;if(valid(x,z+dz,navSample(x,z)))z+=dz;walkPhase+=speed*dt*3.5;}stream(x,z);}
  if(deltaRouteEnabled){
   if(deltaRoute)deltaRoute.step({x,z,overview});
   else if(!overview&&Math.hypot(x-6873,z-1973)<=330)void wantDeltaRoute();
  }
  districts?.update?.(x,z,overview);const targetY=navSample(x,z).surfaceHeight+(overview?48:eye+(len?.021*Math.sin(walkPhase):0));eyeY+=(targetY-eyeY)*(1-Math.exp(-15*dt));
  horizonMesh.visible=overview||fine;horizonMesh.userData.focus(x,z);camera.position.set(x,eyeY,z);camera.rotation.set(pitch,yaw,0,'YXZ');sky.position.copy(camera.position);
  if(teaEnabled){
   teaQuiet=ready&&!queue.length&&!len&&!overview&&$('mapPanel').hidden?teaQuiet+1:0;
   const canLoad=frame>=20&&teaQuiet>=4;
   if(!teaImport&&teaSlot&&canLoad&&Math.hypot(x-teaSlot.x,z-teaSlot.z)<=10){
    teaImport=import('./tea-counter-lod.mjs').then(m=>{teaLayer=m.installTeaCounter(view,scene,camera,ui.invalidateShadows);}).catch(e=>{teaError=String(e.message);});
   }
   teaLayer?.update(teaSlot,{x,z,overview,canLoad,frame,queued:queue.length,stable:teaQuiet});
  }
  const sdir=skyShader.uniforms.sunDir.value;
  const shx=Math.round(x*.4)*2.5,shz=Math.round(z*.4)*2.5;
  const reshadow=shx!==lastShadowX||shz!==lastShadowZ||lastShadowTiles!==made||lastShadowLight!==lightIndex;
  if(reshadow){sun.target.position.set(shx,0,shz);sun.position.copy(sdir).multiplyScalar(89).add(sun.target.position);lastShadowX=shx;lastShadowZ=shz;lastShadowLight=lightIndex;lastShadowTiles=made;}

  for(const v of zones.values()){const o=v.chunk.position,dx=Math.max(o.x-x,0,x-o.x-U),dz=Math.max(o.z-z,0,z-o.z-U),nearest=Math.hypot(dx,dz);
   v.verge.visible=fine||nearest<145;if(v.verge.visible)v.verge.userData.update(x,z,overview,fine);
   v.scenery.userData.setFar?.(!fine&&nearest>210);
   for(const a of v.arrival)a.refresh(x,z);
  }
  let wet=sampleAt(x,z).waterDistance,wx=sampleAt(x+1,z).waterDistance-wet,wz=sampleAt(x,z+1).waterDistance-wet;
  let waterFacing=(Math.sin(yaw)*wx+Math.cos(yaw)*wz)/Math.max(.0001,Math.hypot(wx,wz));
  reflections.update(camera,frame,clock,wet,[...zones.values()].map(v=>v.water),overview||(wet>5&&waterFacing<-.48)||wet>110,reflectionRevision,!fine);
  if(frame%4===1||x!==Number($('position').dataset.x)||z!==Number($('position').dataset.z)){$('position').dataset.x=x;$('position').dataset.z=z;$('position').textContent='E '+Math.round(x).toLocaleString('en-US')+'  /  S '+Math.round(z).toLocaleString('en-US');if(!$('mapPanel').hidden)mapDraw();}
  if(reshadow)view.shadowMap.needsUpdate=true;
  view.render(scene,camera);if(reshadow)reflectionRevision++;if(!ready){ready=true;$('status').textContent='';}
 }requestAnimationFrame(render);
}
