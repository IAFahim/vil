import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBokulNav} from '../src/bokul-floor-nav.mjs';

const quad=(a,b,c,d)=>[...a,...b,...c,...a,...c,...d];
const floor=(y)=>quad([-3,y,-3],[-3,y,3],[3,y,3],[3,y,-3]);
const nav=(...geometry)=>makeBokulNav(Float32Array.from(geometry.flat()),()=>null);

test('Bokul keeps each level reachable at identical map coordinates without switching floors',()=>{
 const n=nav(floor(0),floor(3));
 for(const y of [0,3]){
  const s=n.spawn(0,0,y);
  assert.deepEqual(s,{x:0,z:0,y});
  const step=n.step(s,.2,0).state;
  assert.ok(Math.abs(step.x-.2)<1e-8);
  assert.equal(step.z,0);
  assert.equal(step.y,y);
 }
 assert.equal(n.spawn(0,0,1.5),null);
});

test('Bokul rejects unsupported edges instead of dropping onto a lower floor',()=>{
 const n=nav(floor(0),floor(3)),s=n.spawn(2.64,0,3);
 const moved=n.step(s,2.85,0);
 assert.equal(moved.reason,'unsupported-edge');
 assert.equal(moved.state,undefined);
 assert.equal(n.step(s,3,0).reason,'jump');
});

test('Bokul detects walls between two supported positions and obstructed headroom',()=>{
 const wall=quad([0,0,-3],[0,2.5,-3],[0,2.5,3],[0,0,3]),w=nav(floor(0),wall);
 assert.equal(w.step(w.spawn(-.12,0,0),.10,0).reason,'obstacle');
 const ceiling=quad([-3,1.6,-3],[-3,1.6,3],[3,1.6,3],[3,1.6,-3]);
 const c=nav(floor(0),ceiling);
 assert.equal(c.step(c.spawn(0,0,0),.2,0).reason,'headroom');
});
