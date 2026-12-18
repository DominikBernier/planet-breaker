// ---------- a tiny event emitter: on(name, fn) returns a function that unsubscribes; emit(name, data) calls the listeners
function emitter(){const L={};
 return{on(e,f){(L[e]||(L[e]=[])).push(f);return()=>{L[e]=(L[e]||[]).filter(x=>x!==f)}},
  emit(e,d){const l=L[e];if(l)for(const f of l.slice())f(d)}}}
export {emitter};
