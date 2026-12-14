import {BEAM,RINGG,SPH,fxMat} from '../core/constants.js';
import {scene} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {V3,YAX,ZAX,ZERO,_c,_o,_v,pick,rnd,rndDir} from '../core/util.js';
import {THREE} from '../lib/three.js';
// ---------- effects
function addFx(m,dur,s0,s1,o0){gs.world.add(m);gs.fx.push({m,t:0,dur,s0,s1,o0})}
function fxSphere(p,rad,col,dur,o){if(col===0xffffff){col=0xffe2b8;o*=.8}const m=new THREE.Mesh(SPH,fxMat(col,o));m.position.copy(p);addFx(m,dur,rad*.35,rad,o)}
function fxRing(p,up,rad,col,dur,o){if(col===0xffffff){col=0xffe2b8;o*=.8}const m=new THREE.Mesh(RINGG,fxMat(col,o));m.material.side=THREE.DoubleSide;m.position.copy(p);m.quaternion.setFromUnitVectors(ZAX,up);addFx(m,dur,.2,rad,o)}
function fxBeam(a,b,col,w,dur,o){const m=new THREE.Mesh(BEAM,fxMat(col,o)),d=b.clone().sub(a),l=d.length();m.position.copy(a).addScaledVector(d,.5);
 m.quaternion.setFromUnitVectors(YAX,d.divideScalar(l||1));m.scale.set(w,l,w);gs.world.add(m);gs.fx.push({m,t:0,dur,o0:o,beam:1})}
function updFx(dt){for(const f of gs.fx){f.t+=dt;const k=Math.min(1,f.t/f.dur);if(!f.beam)f.m.scale.setScalar(f.s0+(f.s1-f.s0)*(1-(1-k)*(1-k)));f.m.material.opacity=f.o0*(1-k)}
 gs.fx=gs.fx.filter(f=>{if(f.t<f.dur)return true;gs.world.remove(f.m);return false})}

// ---------- converging energy: glowing motes that spiral in from far away onto a charging attack
const CVN=1400,CVG=new THREE.IcosahedronGeometry(1,1),cvMesh=new THREE.InstancedMesh(CVG,new THREE.MeshBasicMaterial({toneMapped:false}),CVN),cvGlow=new THREE.InstancedMesh(CVG,new THREE.MeshBasicMaterial({transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),CVN);
cvMesh.frustumCulled=cvGlow.frustumCulled=false;scene.add(cvMesh,cvGlow);const CV=[];let cvI=0;
for(let i=0;i<CVN;i++){CV.push({a:new V3(),ax:new V3(),tg:null,t:1,dur:1,s:.2});cvMesh.setMatrixAt(i,ZERO);cvMesh.setColorAt(i,_c.set(0xffffff));cvGlow.setMatrixAt(i,ZERO);cvGlow.setColorAt(i,_c)}
function converge(tg,n,r0,r1,cols,size){for(let i=0;i<n;i++){const c=CV[cvI],id=cvI;cvI=(cvI+1)%CVN;c.tg=tg;c.a.copy(tg).add(rndDir().multiplyScalar(rnd(r0,r1)));c.ax.copy(rndDir());c.t=0;c.dur=rnd(.55,1);c.s=size*rnd(.6,1.3);const col=pick(cols);cvMesh.setColorAt(id,_c.set(col));cvGlow.setColorAt(id,_c.set(col===0xffffff?cols[0]:col))}cvMesh.instanceColor.needsUpdate=cvGlow.instanceColor.needsUpdate=true}
function updConverge(dt){for(let i=0;i<CVN;i++){const c=CV[i];if(c.t>=1){if(c.tg){c.tg=null;cvMesh.setMatrixAt(i,ZERO);cvGlow.setMatrixAt(i,ZERO)}continue}
 c.t=Math.min(1,c.t+dt/c.dur);const k=c.t*c.t;_v.copy(c.a).sub(c.tg).applyAxisAngle(c.ax,c.t*3.5).multiplyScalar(1-k);_o.position.copy(c.tg).add(_v);
 _v.copy(c.tg).sub(_o.position);const dl=_v.length();if(dl>.01)_o.quaternion.setFromUnitVectors(ZAX,_v.divideScalar(dl));const ss=c.s*(.55+c.t*.8);_o.scale.set(ss,ss,ss*(1+2.6*(1-c.t)));_o.updateMatrix();cvMesh.setMatrixAt(i,_o.matrix);
 _o.scale.multiplyScalar(1.7);_o.updateMatrix();cvGlow.setMatrixAt(i,_o.matrix)}cvMesh.instanceMatrix.needsUpdate=cvGlow.instanceMatrix.needsUpdate=true}
let atmoTarget=new THREE.Color(.85,.1,.45);
const BALLC=[0xff1fb4,0xff4fd8,0xb53cff,0xffffff,0xff2a6a],BEAMC=[0x00d8ff,0x38f2ff,0x2f6bff,0xffffff,0x7dfcff];
export {BALLC,BEAMC,atmoTarget,converge,fxBeam,fxRing,fxSphere,updConverge,updFx};
