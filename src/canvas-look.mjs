// The movement pad can own another finger; only the first canvas contact owns look.
export function bindCanvasLook(canvas,look,blocked=()=>false){
 let drag=null;
 const locked=()=>Boolean(canvas.ownerDocument.pointerLockElement);
 const cancel=()=>{drag=null;};
 canvas.addEventListener('pointerdown',e=>{
  if(blocked()||locked()||drag)return;
  canvas.focus();canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 canvas.addEventListener('pointermove',e=>{
  if(blocked()||locked()||!drag||drag.id!==e.pointerId)return;
  look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
  if(drag?.id===e.pointerId)cancel();
 });
 return cancel;
}
