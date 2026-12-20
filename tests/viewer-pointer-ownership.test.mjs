import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Execute the real viewer's input installation and movement-axis source, not
// a hand-written "old behavior" fixture. Isolate it from WebGL and terrain.
const source=readFileSync(new URL('../src/main.mjs',import.meta.url),'utf8');
const start=source.indexOf(' function look(');
const end=source.indexOf(' const resize=',start);
const atlasStart=source.indexOf(' function atlas('),atlasEnd=source.indexOf(' function fly(',atlasStart);
assert(atlasStart>=0&&atlasEnd>atlasStart,'atlas input extraction changed');
const atlasSource=source.slice(atlasStart,atlasEnd);
const axis=source.match(/^  let f=.+;$/m)?.[0];
assert(start>=0&&end>start&&axis,'viewer input/axes extraction changed; refresh explicit source anchors');
const bindings={};
for(const [,bind,path] of source.matchAll(/^import \{(bindCanvasLook|bindTouchMovement)\} from '(\.\/[^']+)'/gm))
 bindings[bind]=(await import(new URL('../src/'+path.slice(2),import.meta.url)))[bind];
const run=new Function('canvas','document','window','$','bindCanvasLook','bindTouchMovement',`
 let yaw=0,pitch=0,drag=null;
 const keys=new Set(),lim=(x,a,b)=>Math.max(a,Math.min(b,x));
 const log=[];
 const status=()=>{},fly=()=>{},daylight=()=>{},bank=()=>{},landing=()=>{},reset=()=>{},detail=()=>{},mapDraw=()=>log.push('draw atlas');
 const districts=null,cancelRawAtlas=()=>{};
 ${atlasSource}
 ${source.slice(start,end)}
 return {aim:()=>[Math.round(-yaw/.0022*1e6)/1e6||0,Math.round(-pitch/.0022*1e6)/1e6||0],
         axes:()=>{${axis};return [f,s];},atlas:log};
`);
class Target {
 constructor(dataset={}){this.dataset=dataset;this.listen=new Map();this.captures=[];this.focuses=0;}
 addEventListener(t,f){const li=this.listen.get(t)??[];li.push(f);this.listen.set(t,li);}
 setPointerCapture(id){this.captures.push(id);}
 focus(){this.focuses++;}
 fire(type,fields={}){
  const e={type,currentTarget:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...fields};
  if(typeof this['on'+type]==='function')this['on'+type](e);
  for(const f of this.listen.get(type)??[])f(e);
  return e;
 }
}
function setup(){
 const canvas=new Target(),doc=new Target(),win=new Target();
 const w=new Target({move:'KeyW'}),d=new Target({move:'KeyD'});
 const ui=new Map();ui.set('mapPanel',Object.assign(new Target(),{hidden:true}));const lookup=k=>{if(!ui.has(k))ui.set(k,new Target());return ui.get(k);};
 canvas.ownerDocument=doc;doc.pointerLockElement=null;
 doc.querySelectorAll=s=>{assert.equal(s,'[data-move]');return [w,d];};
 doc.exitPointerLock=()=>{doc.pointerLockElement=null;};
 const lock=target=>{doc.pointerLockElement=target;doc.fire('pointerlockchange');};
 const start=()=>lookup('start').onclick();
 canvas.requestPointerLock=()=>{lock(canvas);};
 const send=(target,type,id,x=0,y=0,isPrimary=true)=>target.fire(type,{pointerId:id,clientX:x,clientY:y,isPrimary});
 const app=run(canvas,doc,win,lookup,bindings.bindCanvasLook,bindings.bindTouchMovement);
 return {canvas,doc,win,w,d,lock,start,send,aim:app.aim,axes:app.axes,atlas:app.atlas,lookup};
}

test('second canvas finger cannot retarget camera or stop its owner on release',()=>{
 const {canvas:c,send:p,aim}=setup();
 p(c,'pointerdown',10,150,50);p(c,'pointermove',10,160,55);
 p(c,'pointerdown',11,320,80,false);p(c,'pointermove',11,330,90,false);
 p(c,'pointermove',10,170,56);p(c,'pointerup',11,330,90,false);p(c,'pointermove',10,180,58);
 assert.deepEqual({aim:aim(),captures:c.captures},{aim:[30,8],captures:[10]});
});

for(const ending of ['pointerup','pointercancel','lostpointercapture']){
 test('nonowner canvas '+ending+' cannot stop the owner',()=>{
  const {canvas:c,send:p,aim}=setup();
  p(c,'pointerdown',10,150);p(c,ending,11);p(c,'pointermove',10,160);
  assert.deepEqual(aim(),[10,0]);
 });
 test('owner canvas '+ending+' stops stale motion before next owner',()=>{
  const {canvas:c,send:p,aim}=setup();
  p(c,'pointerdown',10,150);p(c,ending,10);p(c,'pointermove',10,160);
  p(c,'pointerdown',12,190,0);p(c,'pointermove',12,210,0);
  assert.deepEqual(aim(),[20,0]);
 });
 test('one same-direction pad '+ending+' leaves the other contact walking',()=>{
  const {w,send:p,axes}=setup();const trace=[];
  assert(p(w,'pointerdown',41).defaultPrevented);trace.push(axes()[0]);
  p(w,'pointerdown',42);trace.push(axes()[0]);
  p(w,ending,41);trace.push(axes()[0]);p(w,'lostpointercapture',41);trace.push(axes()[0]);
  p(w,'pointercancel',42);trace.push(axes()[0]);
  assert.deepEqual({trace,captures:w.captures},{trace:[1,1,1,1,0],captures:[41,42]});
 });
}

test('primary pad does not prevent nonprimary canvas look, and each can release independently',()=>{
 const {canvas:c,w,send:p,aim,axes}=setup();
 p(w,'pointerdown',41);p(c,'pointerdown',42,100,70,false);p(c,'pointermove',42,114,74,false);
 assert.deepEqual([axes(),aim()],[[1,0],[14,4]]);
 p(c,'pointercancel',42);p(c,'pointermove',42,130,74,false);assert.deepEqual([axes(),aim()],[[1,0],[14,4]]);
 p(w,'pointerup',41);assert.deepEqual(axes(),[0,0]);
});

test('releasing touch does not release a real key hold and keyup does not release touch',()=>{
 const {win,w,d,send:p,axes}=setup();
 win.fire('keydown',{code:'KeyW'});p(w,'pointerdown',2);p(d,'pointerdown',3);
 p(w,'pointercancel',2);assert.deepEqual(axes(),[1,1]);
 p(w,'pointerdown',4);win.fire('keyup',{code:'KeyW'});assert.deepEqual(axes(),[1,1]);
 p(d,'pointerup',3);assert.deepEqual(axes(),[1,0]);
 win.fire('blur');p(w,'pointerup',4);assert.deepEqual(axes(),[0,0]);
});

test('ordinary unlocked drag and locked mouse use their original scales and labels',()=>{
 const {canvas:c,doc,send:p,aim,start,lock,atlas,lookup}=setup();
 p(c,'pointerdown',1,110,30);p(c,'pointermove',1,122,32);p(c,'pointerup',1);
 start();p(c,'pointerdown',2,145,37);p(c,'pointermove',2,149,39);
 assert.equal(lookup('start').textContent,'Walking · Esc');
 doc.fire('mousemove',{movementX:8,movementY:-6});assert.deepEqual(aim(),[20,-4]);
 lock(null);doc.fire('mousemove',{movementX:45,movementY:45});
 assert.equal(lookup('start').textContent,'Enter walk');
 assert.deepEqual({aim:aim(),captures:c.captures,atlas},{aim:[20,-4],captures:[1],atlas:[]});
});

test('entering pointer lock cannot leak the old drag after unlock',()=>{
 const {canvas:c,doc,send:p,aim,start,lock}=setup();
 p(c,'pointerdown',1,110,80);p(c,'pointermove',1,122,82);
 start();doc.fire('mousemove',{movementX:8,movementY:0});lock(null);
 p(c,'pointermove',1,160,90);
 p(c,'pointerdown',3,178,100);p(c,'pointermove',3,198,104);
 assert.deepEqual(aim(),[40,6]);
});

test('Atlas disables a canvas contact begun under the overlay; only a new touch can look after travel or closing',()=>{
 const {canvas:c,send:p,aim,lookup}=setup();
 lookup('atlas').onclick();assert.equal(lookup('mapPanel').hidden,false);
 p(c,'pointerdown',7,110);p(c,'pointermove',7,142);
 assert.deepEqual({aim:aim(),captures:c.captures},{aim:[0,0],captures:[]});
 lookup('closeMap').onclick();p(c,'pointermove',7,178);
 assert.deepEqual(aim(),[0,0]);
 p(c,'pointerdown',8,178);p(c,'pointermove',8,190);
 assert.deepEqual(aim(),[12,0]);
});

test('Atlas opening revokes an existing canvas owner and keeps it revoked after close',()=>{
 const {canvas:c,send:p,aim,lookup}=setup();
 p(c,'pointerdown',7,110);p(c,'pointermove',7,122);assert.deepEqual(aim(),[12,0]);
 lookup('atlas').onclick();p(c,'pointermove',7,150);
 assert.deepEqual(aim(),[12,0]);
 lookup('closeMap').onclick();p(c,'pointermove',7,170);
 assert.deepEqual(aim(),[12,0]);
 p(c,'pointerup',7);p(c,'pointerdown',8,177);p(c,'pointermove',8,180);
 assert.deepEqual(aim(),[15,0]);
});
