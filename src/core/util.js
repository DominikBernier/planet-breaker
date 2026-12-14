import {THREE} from '../lib/three.js';
// ---------- helpers
const V3=THREE.Vector3,Q4=THREE.Quaternion,$=id=>document.getElementById(id);
// a separate, fixed random sequence (mulberry32) for decorations generated at load time, so they don't shift Math.random
const seededRnd=s=>(a,b)=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return a+((t^t>>>14)>>>0)/4294967296*(b-a)};
const rnd=(a,b)=>a+Math.random()*(b-a),ri=(a,b)=>Math.floor(rnd(a,b+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(x,a,b)=>x<a?a:x>b?b:x,damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const rndDir=()=>{const u=rnd(-1,1),t=rnd(0,6.2832),s=Math.sqrt(1-u*u);return new V3(s*Math.cos(t),u,s*Math.sin(t))};
const perp=u=>new V3().crossVectors(Math.abs(u.y)<.9?new V3(0,1,0):new V3(1,0,0),u).normalize();
const _m=new THREE.Matrix4(),_q=new Q4(),_v=new V3(),_v2=new V3(),_w=new V3(),_o=new THREE.Object3D(),_c=new THREE.Color();
const ZERO=new THREE.Matrix4().makeScale(0,0,0),YAX=new V3(0,1,0),ZAX=new V3(0,0,1);
function basis(up,fwd,q){const r=new V3().crossVectors(fwd,up).normalize();_m.makeBasis(r,up,new V3().crossVectors(r,up));return q.setFromRotationMatrix(_m)}
const orient=(o,up,fwd)=>basis(up,fwd,o.quaternion);
const TOUCH=matchMedia('(pointer: coarse)').matches&&navigator.maxTouchPoints>0;
export {$,Q4,TOUCH,V3,YAX,ZAX,ZERO,_c,_m,_o,_q,_v,_v2,_w,basis,clamp,damp,orient,perp,pick,ri,rnd,rndDir,seededRnd};
