import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const base=resolve(process.argv[2]||'.');
const fixture=`<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/vendor/three-0.180.0/build/three.module.min.js"}}</script><pre id="result">WAIT</pre>
<script type=module>
import * as T from 'three';
import {GLTFLoader} from '/vendor/three-0.180.0/loaders/GLTFLoader.js';
const out=document.getElementById('result');
try {
const equal=(a,b)=>{if(a!==b)throw Error(JSON.stringify({expected:b,observed:a}));};
const loader=new GLTFLoader();
const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:false});renderer.setSize(600,450,false);
document.body.appendChild(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0xaaa594);
const sky=new T.HemisphereLight(0xfff0d9,0x8c876f,2.3);scene.add(sky);
const sun=new T.DirectionalLight(0xffd7a2,2.80);sun.position.set(-6,7,10);scene.add(sun);
const camera=new T.PerspectiveCamera(53.1,600/450,.05,50);camera.position.set(-.31,1.74,4.51);camera.lookAt(-1.52,1.28,1.46);
const manifest=await (await fetch('/assets/tea-counter/manifest.json')).json();
const base=(await loader.loadAsync('/'+manifest.base)).scene;
scene.add(base);
const draw=()=>{renderer.render(scene,camera);const s=renderer.info.render;return {calls:s.calls,tris:s.triangles};};
const gl=renderer.getContext();
const framebuffer=()=>{const bytes=new Uint8Array(600*450*4);gl.readPixels(0,0,600,450,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;};
const differing=(a,b,threshold=4)=>{let n=0;for(let i=0;i<a.length;i+=4){if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>=threshold)n++;}return n;};
const stable=draw();equal(stable.tris,manifest.baselineTriangles);equal(stable.calls,8);
const exterior=framebuffer();
const finitePose=(obj)=>obj.position.length()<1e-6 && obj.quaternion.angleTo(new T.Quaternion())<1e-5 && obj.scale.distanceTo(new T.Vector3(1,1,1))<1e-6;
equal(finitePose(base),true);
const {scene:layer}=await loader.loadAsync('/'+manifest.url);
let opaque,glass,outdated;
layer.traverse(o=>{if(o.isMesh){if(o.material.transparent){if(glass)throw Error('Extra alpha layer');glass=o;}else{if(opaque)throw Error('Extra opaque layer');opaque=o;}}});
base.traverse(o=>{if(o.userData?.name===manifest.hideOnlyWhenDetailIsVisible)outdated=o;});
equal(finitePose(layer),true);equal(!!opaque&&!!glass&&!!outdated,true);
equal(glass.material.side,T.FrontSide);equal(glass.material.map.image.width,120);equal(opaque.material.map.image.width,512);
equal(!!opaque.material.normalMap&&!!opaque.material.metalnessMap&&!!opaque.material.roughnessMap,true);
equal(glass.material.depthWrite,false);equal(glass.material.transmission||0,0);
equal(!glass.castShadow,true);
outdated.visible=false;scene.add(layer);
const near=draw();equal(near.calls,9);equal(near.tris,manifest.combinedTriangles);
const addedVisiblePixels=differing(exterior,framebuffer());if(addedVisiblePixels<3000)throw Error('The detail did not appear in the framebuffer: '+addedVisiblePixels);
scene.remove(layer);outdated.visible=true;
const restored=draw();equal(restored.tris,stable.tris);equal(restored.calls,stable.calls);
const restoredPixelDifference=differing(exterior,framebuffer(),1);equal(restoredPixelDifference,0);equal(gl.getError(),gl.NO_ERROR);
const ext=gl.getExtension('WEBGL_debug_renderer_info');
out.textContent=JSON.stringify({base:stable,detail:near,restored,addedVisiblePixels,restoredPixelDifference,resolution:[600,450],dpr:1,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)});
out.className='PASS';
}catch(e){out.textContent=String(e.stack||e);out.className='FAIL';}
</script>`;
const allow = /^(?:\/vendor\/three-0\.180\.0\/(?:build\/(?:three\.module\.min|three\.core\.min)|loaders\/GLTFLoader|utils\/BufferGeometryUtils)\.js|\/assets\/(?:tea-counter\/(?:manifest\.json|tea-counter-detail\.glb)|models\/tea-stall\.glb))$/;
const server=createServer(async(req,res)=>{
  if(req.url==='/'){res.setHeader('content-type','text/html');return res.end(fixture);}
  if(!allow.test(req.url)){res.writeHead(404);return res.end();}
  try{
    const types={'.js':'text/javascript','.glb':'model/gltf-binary','.json':'application/json'};
    res.writeHead(200,{'content-type':types[extname(req.url)],'cache-control':'no-store'});
    res.end(await readFile(resolve(base,'.'+req.url)));
  }catch{res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try {
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:600,height:450}});
  page.on('pageerror',e=>console.error(String(e)));
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
  const out=page.locator('#result.PASS,#result.FAIL');await out.waitFor({timeout:45000});
  const text=await out.textContent();if(await out.getAttribute('class')!=='PASS')throw Error(text);
  console.log(JSON.stringify({browser:await browser.version(),...JSON.parse(text)}));
}finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
