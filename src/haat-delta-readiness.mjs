// Pure, private opt-in Canal Market scenery prewarm. No dependency on scene/render startup.
export const DELTA_CENTER=Object.freeze([6873,1973]);
export const DELTA_RANGE=Object.freeze({fetch:330,mount:185,late:120,rearm:149,hide:230,evict:490});
export const DELTA_WAIT_MS=1400,DELTA_FETCH_MS=7000;
export const DELTA_ID='haat-delta-route-shell', DELTA_ATLAS='district-canal-haat';
export const deltaDistance=(x,z)=>Math.hypot(x-DELTA_CENTER[0],z-DELTA_CENTER[1]);

// Native release GLB world-local X[-4.009,4.009], Z[-2.99,5.25]. Broad scenery blocker covers even the
// forward step/porch; the legacy grove's original footprint remains untouched.
export function deltaFootprint(x,z,yaw){
 const localCenterZ=(5.25-2.99)/2;
 return Object.freeze({x:x+Math.sin(yaw)*localCenterZ,z:z+Math.cos(yaw)*localCenterZ,w:8.020,d:8.242,yaw});
}
export function deltaBodyOverlaps(foot,x,z,margin=.28){
 const dx=x-foot.x,dz=z-foot.z,c=Math.cos(foot.yaw),s=Math.sin(foot.yaw);
 return Math.abs(dx*c-dz*s)<foot.w*.5+margin&&Math.abs(dx*s+dz*c)<foot.d*.5+margin;
}
export function createDeltaReadiness({load,attach,drop,safe=()=>true,setTimer=setTimeout,clearTimer=clearTimeout,waitMs=DELTA_WAIT_MS,fetchMs=DELTA_FETCH_MS}){
 let pos={x:Infinity,z:Infinity,overview:false},job=null,asset=null,mounted=null,ticket=null,late=false,failed=false,attempts=0,evictions=0,retired=false;
 function retireAsset(){
  if(mounted){const release=mounted;mounted=null;release();}
  if(asset){const a=asset;asset=null;drop(a);evictions++;}
 }
 const dist=()=>deltaDistance(pos.x,pos.z);
 const eligible=()=>!pos.overview&&dist()<=DELTA_RANGE.fetch;
 function prewarm(){
  if(asset||failed||retired)return Promise.resolve();
  if(job)return job.settled;
  const j={abort:new AbortController(),timer:null,settled:null};job=j;attempts++;
  j.timer=setTimer(()=>{failed=true;j.abort.abort('timeout');},fetchMs);
  j.settled=Promise.resolve().then(()=>{
   j.abort.signal.throwIfAborted();return load(j.abort.signal);
  }).then(value=>{
   if(j.abort.signal.aborted||retired){if(value)drop(value);return;}
   if(!value)throw Error('Delta asset unavailable');
   asset=value;
  }).catch(()=>{
   if(!j.abort.signal.aborted)failed=true;
  }).finally(()=>{
   clearTimer(j.timer);
   if(job===j)job=null;
  });
  return j.settled;
 }
 function mount(p){
  if(!asset||mounted||retired||p.overview||!safe(p.x,p.z))return false;
  try{
   const release=attach(asset,p);
   if(typeof release!=='function')return false;
   mounted=release;
   return true;
  }catch{failed=true;return false;}
 }
 function leavePhysical(){
  late=false;
  if(ticket)return;
  if(job&&!job.abort.signal.aborted)job.abort.abort('left');
  retireAsset();failed=false;
 }
 function step(next){
  pos=next;
  const d=dist();
  if(d>=DELTA_RANGE.evict){leavePhysical();return;}
  if(pos.overview||d>DELTA_RANGE.hide){
   if(mounted){const release=mounted;mounted=null;release();}
  }
  if(d>=DELTA_RANGE.rearm)late=false;
  if(eligible()&&!ticket&&!asset&&!failed)void prewarm();
  // Atlas is a prepared transaction; leave precisely one mount decision to its commit.
  if(ticket||pos.overview||mounted||late||d>DELTA_RANGE.mount)return;
  if(asset&&mount(pos))return;
  if(d<=DELTA_RANGE.late)late=true;
 }
 function prepare(signal){
  if(retired||signal.aborted)return null;
  ticket?.cancel();
  failed=false;
  const t={cancel:null,timer:null,open:true};ticket=t;
  let finishWait;
  const waited=new Promise(resolve=>{finishWait=resolve;});
  const detach=()=>{
   if(!t.open)return false;
   t.open=false;clearTimer(t.timer);
   signal.removeEventListener('abort',t.cancel);finishWait();
   if(ticket===t)ticket=null;
   return true;
  };
  t.cancel=()=>{
   if(!detach())return;
   // Keep an approach-owned request; cancel intent-only network and prevent stale UI commits.
   if(!eligible()&&job&&!job.abort.signal.aborted)job.abort.abort('atlas cancelled');
   if(!eligible()&&dist()>=DELTA_RANGE.evict)retireAsset();
  };
  signal.addEventListener('abort',t.cancel,{once:true});
  t.timer=setTimer(finishWait,waitMs);
  void (async()=>{
   // A stale abort may still be decoding. Never open a second simultaneous request.
   if(job?.abort.signal.aborted)await job.settled;
   if(t.open&&!signal.aborted)await prewarm();
  })().finally(finishWait);
  return {wait:waited,commit(x,z){
   if(signal.aborted||!detach())return false;
   pos={x,z,overview:false};late=false;
   if(mounted||mount(pos))return true;
   late=dist()<=DELTA_RANGE.late;
   return false;
  }};
 }
 return {step,prepare,status:()=>({loading:!!job,ready:!!asset,visible:!!mounted,fallback:late,failed,attempts,evictions,pendingAtlas:!!ticket}),
  dispose(){retired=true;ticket?.cancel();if(job&&!job.abort.signal.aborted)job.abort.abort('disposed');retireAsset();}};
}
