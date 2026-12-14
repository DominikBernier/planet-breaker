import {sfx} from '../audio/sound.js';
import {BEAM,RINGG,SPH,fxMat} from '../core/constants.js';
import {scene} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {V3,YAX,ZAX,ZERO,_c,_o,_v,pick,rnd,rndDir} from '../core/util.js';
import {novaStart,rumble} from '../enemies/rival.js';
import {dust} from './debris.js';
import {THREE} from '../lib/three.js';
import {sparks,starFlash} from '../render/look.js';
import {sparkV} from '../views/hero.js';
import {carveAll} from '../world/buildings.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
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
// the Rival's beam: cupped hands, cyan charge, then a ray with a comet head that bores through buildings and detonates on you or the ground
function beamFire(e,up,s){const fd1=P.pos.clone().sub(e.pos);fd1.addScaledVector(up,-fd1.dot(up)).normalize();const hands=e.pos.clone().addScaledVector(up,1.75*s).addScaledVector(new V3().crossVectors(fd1,up).normalize(),.55*s).addScaledVector(fd1,1.5*s),aim=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2).addScaledVector(P.vel,.2),dir=aim.sub(hands).normalize();
 const outer=new THREE.Mesh(BEAM,fxMat(0x3fd8ff,.55)),core=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xe8fdff,transparent:true,opacity:.95})),
  head=new THREE.Group(),hc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xf2feff})),hg=new THREE.Mesh(SPH,fxMat(0x5fe8ff,.6)),tail=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),fxMat(0x8fe8ff,.5));
 hg.scale.setScalar(1.6);tail.rotation.x=Math.PI/2;tail.position.z=-1.6;tail.scale.set(1.5,3.4,1.5);tail.material.side=THREE.DoubleSide;head.add(hg,hc,tail);head.scale.setScalar(2.8);
 gs.world.add(outer,core,head);e.beam={orig:hands,dir,len:0,outer,core,head,fade:-1,icd:0};e.st='beam';e.t=0;if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}
 gs.shake=Math.max(gs.shake,.5);sfx('heavy',hands);sfx('whoosh',hands);fxRing(hands,dir,7,0x9ff4ff,.35,.8);starFlash(hands,10,0x9ff4ff,.25)}
function updBeam(e,dt){const b=e.beam;if(!b)return;
 if(b.fade>=0){b.fade+=dt;const o=Math.max(0,1-b.fade/.4);b.outer.material.opacity=.55*o;b.core.material.opacity=.95*o;b.head.visible=false;if(b.fade>.4){gs.world.remove(b.outer,b.core,b.head);e.beam=null}return}
 const chest=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2);b.dir.lerp(chest.clone().sub(b.orig).normalize(),1-Math.exp(-.7*dt)).normalize();
 const step=95*dt;let hit=null;
 for(let k=0;k<4&&!hit;k++){b.len+=step/4;const tip=b.orig.clone().addScaledVector(b.dir,b.len);
  if(tip.distanceTo(chest)<4)hit=tip;else if(tip.length()<GR(tip)+1.2)hit=tip;else if(b.len>170)hit=tip;
  else{const n=carveAll(tip,3.2,.5,b.dir,1.6)+carvePieces(tip,3.4,4);if(n&&b.icd<=0){b.icd=.08;sparks(tip,18,16,BEAMC,b.dir);dust(tip,2.5,1,0x9fd8e8);sfx('hit',tip,.6)}knockProps(tip,6,20,b.dir)}}
 b.icd-=dt;const tip=b.orig.clone().addScaledVector(b.dir,b.len),mid=b.orig.clone().addScaledVector(b.dir,b.len/2),w=1+.12*Math.sin(gs.T*50);
 for(const[m,r]of[[b.outer,4.2*w],[b.core,1.9]]){m.position.copy(mid);m.quaternion.setFromUnitVectors(YAX,b.dir);m.scale.set(r,b.len,r)}
 b.head.position.copy(tip);b.head.quaternion.setFromUnitVectors(ZAX,b.dir);b.head.scale.setScalar(2.8*w);
 if(Math.random()<.9)sparkV(tip.clone().add(rndDir().multiplyScalar(3)),b.dir.clone().multiplyScalar(-rnd(10,25)).add(rndDir().multiplyScalar(6)),pick(BEAMC),.35);
 gs.atmo=Math.max(gs.atmo,.9);rumble(.25);
 if(hit){novaStart(hit,true);b.fade=0;e.st='hover';e.t=0}}
export {BALLC,BEAMC,atmoTarget,beamFire,converge,fxBeam,fxRing,fxSphere,updBeam,updConverge,updFx};
