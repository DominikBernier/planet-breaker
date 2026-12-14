import {R} from '../core/constants.js';
import {C,E1,E2} from '../core/state.js';
import {V3,clamp} from '../core/util.js';
import {THREE} from '../lib/three.js';
// ---------- city mapping: (u,v) on the tangent plane at C, wrapped onto the sphere
function cmap(u,v,h){const d=Math.hypot(u,v),o=new V3();if(d<1e-6)return o.copy(C).multiplyScalar(R+(h||0));
 const a=d/R;o.copy(E1).multiplyScalar(u/d).addScaledVector(E2,v/d).multiplyScalar(Math.sin(a)).addScaledVector(C,Math.cos(a));return o.multiplyScalar(R+(h||0))}
function cinv(p){const n=p.clone().normalize(),cd=clamp(n.dot(C),-1,1),a=Math.acos(cd),t=n.addScaledVector(C,-cd),l=t.length();
 if(l<1e-6)return[0,0];t.divideScalar(l);return[a*R*t.dot(E1),a*R*t.dot(E2)]}
function quadGrid(arr,cols,u0,v0,u1,v1,h,color,step){const nu=Math.max(1,Math.ceil((u1-u0)/step)),nv=Math.max(1,Math.ceil((v1-v0)/step)),c=new THREE.Color(color);
 for(let a=0;a<nu;a++)for(let b=0;b<nv;b++){const ua=u0+(u1-u0)*a/nu,ub=u0+(u1-u0)*(a+1)/nu,va=v0+(v1-v0)*b/nv,vb=v0+(v1-v0)*(b+1)/nv;
  const p1=cmap(ua,va,h),p2=cmap(ub,va,h),p3=cmap(ub,vb,h),p4=cmap(ua,vb,h);
  for(const p of[p1,p2,p3,p1,p3,p4]){arr.push(p.x,p.y,p.z);cols.push(c.r,c.g,c.b)}}}
export {cinv,cmap,quadGrid};
