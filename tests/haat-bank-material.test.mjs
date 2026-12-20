import test from 'node:test';import assert from 'node:assert/strict';
import {WORLD,sampleAt,terrainGridAt} from '../src/world.mjs';
import {REACH,haatBankColor,haatBankRoughness} from '../src/haat-bank-material.mjs';
test('Haat art reach brackets both banks of the signed canal, not upland field or road',()=>{
 for(let x=REACH.x-REACH.full;x<=REACH.x+REACH.full;x+=5){
  let mid=REACH.z+(x-REACH.x)*REACH.grade;
  assert.ok(sampleAt(x,mid).waterDistance<0);
  for(const side of [-1,1]){
   const toe=Array.from({length:151},(_,i)=>sampleAt(x,mid+side*i*.1)).find(s=>s.height>=WORLD.waterLevel+.1);
   assert.ok(toe?.kind==='land'&&toe.waterDistance<4,`missing exposed toe at ${x}`);
   assert.ok(sampleAt(x,mid+side*REACH.outer).height>WORLD.waterLevel+1.4);
  }
 }
});
test('uses the interpolated elevation and shared water datum; dry and away terrain retain native roughness',()=>{
 assert.ok(haatBankColor.includes('vTerrainY-'+WORLD.waterLevel.toFixed(3)));
 assert.match(haatBankColor,/float film=0\./);assert.match(haatBankColor,/film=exposed\*wetFilm/);
 assert.ok(!/texture|discard|cameraPosition/.test(haatBankColor));assert.match(haatBankRoughness,/roughnessFactor,.53,film/);
});

test('both actual 32-segment triangle banks carry a continuous exposed band across the reach',()=>{
 const grid=terrainGridAt(27,7,32),scale=250/32;
 const y=(x,z)=>{
  const fx=(x-grid.xs[0])/scale,fz=(z-grid.zs[0])/scale,i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j;
  const h=(a,b)=>Math.fround(grid.heightAt(grid.xs[i+a],grid.zs[j+b]));
  return u+v<=1?(1-u-v)*h(0,0)+u*h(1,0)+v*h(0,1):(u+v-1)*h(1,1)+(1-u)*h(0,1)+(1-v)*h(1,0);
 };
 let witnesses=0;
 for(let x=REACH.x-REACH.full;x<=REACH.x+REACH.full;x+=2){
  const mid=REACH.z+(x-REACH.x)*REACH.grade;
  for(const side of [-1,1]){
   let low=Infinity,high=-Infinity,n=0;
   for(let d=0;d<REACH.outer;d+=.125){
    const above=y(x,mid+side*d)-WORLD.waterLevel;
    if(above>=.04&&above<=.70){low=Math.min(low,d);high=d;n++;}
   }
   assert.ok(n>=3&&high-low>.3,`no near-water rendered silt band at ${x}/${side}`);
   assert.ok(high<=REACH.outer);
   witnesses++;
  }
 }
 assert.equal(witnesses,60);
});
