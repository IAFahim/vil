import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindCanvasLook} from '../src/canvas-look.mjs';

function fixture(){
 const canvas=new EventTarget(),document={pointerLockElement:null},moves=[],captures=[];
 canvas.ownerDocument=document;
 canvas.focus=()=>{};
 canvas.setPointerCapture=id=>captures.push(id);
 const cancel=bindCanvasLook(canvas,(x,y)=>moves.push([x,y]));
 const fire=(type,pointerId,x=0,y=0,isPrimary=true)=>canvas.dispatchEvent(
  Object.assign(new Event(type),{pointerId,clientX:x,clientY:y,isPrimary}));
 return {canvas,document,moves,captures,cancel,fire};
}

test('the first canvas finger keeps looking when another lands, moves and lifts',()=>{
 const {fire,moves,captures}=fixture();
 fire('pointerdown',10,150,50);
 fire('pointermove',10,160,55);
 fire('pointerdown',11,320,80,false);
 fire('pointermove',11,330,90,false);
 fire('pointermove',10,170,56);
 fire('pointerup',11,330,90,false);
 fire('pointermove',10,180,58);
 assert.deepEqual(moves,[[10,5],[10,1],[10,2]]);
 assert.deepEqual(captures,[10]);
});

test('foreign cancel/lost capture does not stop the owning contact',()=>{
 const {fire,moves}=fixture();
 fire('pointerdown',10,150);
 fire('pointercancel',11);
 fire('pointermove',10,160);
 fire('lostpointercapture',11);
 fire('pointermove',10,170);
 assert.deepEqual(moves,[[10,0],[10,0]]);
});

for(const end of ['pointerup','pointercancel','lostpointercapture']){
 test('owner '+end+' ends look and a new contact can take over',()=>{
  const {fire,moves}=fixture();
  fire('pointerdown',1,30);
  fire(end,1);
  fire('pointermove',1,40);
  fire('pointerdown',2,65);
  fire('pointermove',2,70);
  assert.deepEqual(moves,[[5,0]]);
 });
}

test('a non-primary canvas finger can start look when the movement pad owns primary',()=>{
 const {fire,moves,captures}=fixture();
 fire('pointerdown',7,100,60,false);
 fire('pointermove',7,115,54,false);
 assert.deepEqual(moves,[[15,-6]]);
 assert.deepEqual(captures,[7]);
});

test('pointer lock leaves drag idle and the next unlocked drag starts cleanly',()=>{
 const {canvas,document,cancel,fire,moves,captures}=fixture();
 fire('pointerdown',1,110);
 document.pointerLockElement=canvas;cancel();
 fire('pointerdown',2,120);
 fire('pointermove',2,125);
 document.pointerLockElement=null;
 fire('pointermove',1,155);
 fire('pointerdown',3,160);
 fire('pointermove',3,178);
 assert.deepEqual(moves,[[18,0]]);
 assert.deepEqual(captures,[1,3]);
});
