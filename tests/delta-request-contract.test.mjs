import t from 'node:test';
import a from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const main=readFileSync(new URL('../src/main.mjs',import.meta.url),'utf8');
const delta='haat-delta-route';
t('the old optional loader really requests at Home; new opt-in must not',async()=>{
 const source=main.match(/^ const groveModel=.+$/m)?.[0];
 a.ok(source);
 const requests=[];
 const sandbox={options:new URLSearchParams('haat-north-grove=1'),GLTFLoader:class{
  async loadAsync(href){requests.push(href);return {scene:{}};}
 },URL,globalThis,console};
 await vm.runInNewContext('(async()=>{'+source.replace('import.meta.url',JSON.stringify('https://test.invalid/vil/src/main.mjs'))+';return groveModel;})()',sandbox);
 a.equal(requests.length,1,'control must exercise an actual loadAsync request');
 // Make exact absence an executable regression, independent of any proof screenshot.
 // On stock the only way to receive the house was selecting the eager opt-in above.
 const candidate=await import('../src/haat-delta-readiness.mjs').catch(()=>null),actual=requests.length;
 a.ok(candidate,`stock model option sends ${actual} Delta request at Home; private ${delta} route loader unavailable`);
 const route=candidate.createDeltaReadiness({load(){requests.push('Delta route load');},attach(){return null;},drop(){}});
 route.step({x:7000,z:5000,overview:false});a.equal(requests.length,1);
});
