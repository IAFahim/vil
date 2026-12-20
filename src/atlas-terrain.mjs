// Atlas preparation owns only detached geometry; the ordinary streaming window stays live.
export async function stageAtlasWindow(target,live,signal,api){
 const detached=new Map(),state={ready:0,total:target.pairs.length,detached:0};
 let complete=false;
 api.progress(state);
 const clean=()=>{
  if(complete)return;
  complete=true;
  for(const entry of detached.values())api.drop(entry);
  detached.clear();api.done(state);
 };
 signal.addEventListener('abort',clean,{once:true});
 try{
  signal.throwIfAborted();
  for(const pair of target.pairs){
   signal.throwIfAborted();
   const key=pair.join(',');
   if(!live.has(key)){
    await api.nextFrame();
    signal.throwIfAborted();
    if(!live.has(key)){detached.set(key,api.build(...pair));state.detached=detached.size;}
   }
   state.ready++;
  }
  return ()=>{
   signal.throwIfAborted();
   if(complete)throw Error('Atlas destination was already resolved');
   try{
    if([...target.keys].some(k=>!detached.has(k)&&!live.has(k)))throw Error('Atlas destination window changed');
    if(!api.valid(new Map([...live,...detached])))throw Error('No walkable landmark entrance');
    api.swap(target,detached);
    detached.clear();clean();
   }catch(e){clean();throw e;}
   finally{signal.removeEventListener('abort',clean);}
  };
 }catch(e){signal.removeEventListener('abort',clean);clean();throw e;}
}
