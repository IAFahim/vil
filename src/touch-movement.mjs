// A finger releases only its own hold. Keyboard input is tracked by the viewer separately.
export function bindTouchMovement(buttons){
 const held=new Map();
 for(const button of buttons){
  const key=button.dataset.move;
  let contacts=held.get(key);
  if(!contacts){contacts=new Set();held.set(key,contacts);}
  button.addEventListener('pointerdown',e=>{
   e.preventDefault();
   button.setPointerCapture(e.pointerId);
   contacts.add(e.pointerId);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>contacts.delete(e.pointerId));
 }
 return {has:key=>Boolean(held.get(key)?.size),clear(){for(const contacts of held.values())contacts.clear();}};
}
