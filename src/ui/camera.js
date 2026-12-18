import {R,SZ} from '../core/constants.js';
import {camera,sun} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {V3,_v,clamp,damp,rndDir} from '../core/util.js';
import {postU} from '../render/look.js';
import {menuCam} from './title.js';
import {solidAt} from '../world/buildings.js';
import {PHASE_CONFIG} from '../hero/flight-config.js';
import {GR} from '../world/terrain.js';
import {waterR} from '../world/water.js';
import {flightPhase} from '../hero/flight-phase.js';
// how far down you can look: 63 degrees on foot, straight down while flying or high up, so the planet can be aimed at
const airView=()=>P.fly||P.pos.length()-GR(P.pos)>12;
function tilt(d){gs.pitch=clamp(gs.pitch+d,Math.min(gs.pitch,airView()?-1.55:-1.1),.75)}
const CAMD=.8; // closer than before for a smaller hero, but not all the way: more of the world around him shows
// ---------- camera: over the right shoulder, pulled in when a wall is behind
function updCamera(dt){
 if(gs.pitch<-1.1&&!airView())gs.pitch=damp(gs.pitch,-1.1,6,dt); // back on foot: ease to the normal limit
 const pull=camPull(dt),kk=gs.camKickK||0,pit=gs.pitch<KICK_PITCH?gs.pitch+(KICK_PITCH-gs.pitch)*kk:gs.pitch; // after a cataclysm: from the side, not from above the column of fire
 const up=P.pos.clone().normalize(),r=new V3().crossVectors(P.fwd,up).normalize(),dir=P.fwd.clone().applyAxisAngle(r,pit);
 const head=P.pos.clone().addScaledVector(up,2.5*SZ),sh=head.clone().addScaledVector(r,1.7*SZ);
 if(!P.rag&&solidAt(sh))sh.copy(head);
 const maxD=(P.fly?12-1.5*P.spdK:10.5)*CAMD+pull+(P.ab?6*Math.min(1,P.ab.t/1.2):0)+(gs.PB&&gs.PB.fade<0?5:0);let want=maxD;for(let t=.5;t<=maxD;t+=.5){_v.copy(sh).addScaledVector(dir,-t);if(_v.length()<Math.max(GR(_v),waterR(_v))+.5||(!P.rag&&kk<.3&&solidAt(_v))){want=Math.max(P.rag?3:.9,t-.7);break}}
 gs.camDist=gs.snapCam?want:damp(gs.camDist,want,want<gs.camDist?(P.rag?6:30):(P.ab||gs.PB?2.5:5),dt);
 const cpos=sh.clone().addScaledVector(dir,-gs.camDist);
 const dk=P.fly?Math.min(1,P.lunge*1.6):P.dashT>0?1:0; // how much of a dash the camera shows; eases out in flight
 if(gs.snapCam){camera.position.copy(cpos);gs.snapCam=false}else camera.position.lerp(cpos,1-Math.exp(-Math.max(22-(P.fly?9:15)*dk,P.vel.length()/(2.2+2.3*dk))*dt));
 const fovT=70+(P.fly?5:0)+19*P.spdK+(P.fly?17:13)*dk;camera.fov=damp(camera.fov,fovT,P.dashT>0?14:4,dt);{const ps=PHASE_CONFIG[flightPhase.current].camera.shake;if(ps>0&&gs.state==='play')gs.shake=Math.max(gs.shake,ps)}camera.near=.35+3.6*spaceAlt();postU.near.value=camera.near;camera.updateProjectionMatrix();
 if(gs.shake>0){camera.position.add(rndDir().multiplyScalar(gs.shake*.5));gs.shake=Math.max(0,gs.shake-dt)}
 camera.up.crossVectors(r,dir);camera.lookAt(sh.addScaledVector(dir,16));
 sun.position.copy(P.pos).addScaledVector(up,120).addScaledVector(r,70).addScaledVector(P.fwd,-30);sun.target.position.copy(P.pos);sun.target.updateMatrixWorld();
 if(P.intro&&P.intro.to){const I=P.intro,to=I.to,u=P.pos.clone().normalize(),sd=new V3().crossVectors(to,u).normalize(),k=clamp((I.t-.2)/.6,0,1);
  const cp2=P.pos.clone().addScaledVector(to,-(2+1*k)*SZ).addScaledVector(u,(.5+.3*k)*SZ).addScaledVector(sd,3.2*SZ);camera.position.copy(cp2);const tf=to.clone().addScaledVector(u,-to.dot(u));camera.up.copy(tf.lengthSq()>.01?tf.normalize().lerp(u,.25):P.fwd).normalize();camera.lookAt(P.pos.clone().addScaledVector(to,3+9*k));
  camera.fov=66+10*k;camera.updateProjectionMatrix();gs.snapCam=true}
 if(gs.menuK>0){if(gs.state!=='start')gs.snapCam=true;menuCam(P.intro?camera.fov:fovT)}
 if(gs.spec){camera.position.copy(gs.spec.p);camera.up.copy(gs.spec.u||gs.spec.p).normalize();camera.lookAt(gs.spec.t)}}

// farther back at top speed (PHASE_CONFIG[i].camera.pull) and after a cataclysm (gs.camKick, set by hero/flight-impact.js)
const KICK_PITCH=-.72;
function camPull(dt){let w=P.fly?PHASE_CONFIG[flightPhase.current].camera.pull||0:0,fast=false,kw=0;const K=gs.camKick;
 if(K){K.t+=dt;const k=K.t<K.hold?1:Math.max(0,1-(K.t-K.hold)/K.out);kw=k;if(K.d*k>w){w=K.d*k;fast=K.t<K.hold}if(k<=0)gs.camKick=null}
 gs.camKickK=damp(gs.camKickK||0,kw,kw>(gs.camKickK||0)?5:1.5,dt);
 gs.camPull=damp(gs.camPull||0,w,fast?4:w>(gs.camPull||0)?2:1.2,dt);return gs.camPull}
const spaceAlt=()=>{const a=clamp((camera.position.length()-R-70)/170,0,1);return a*a*(3-2*a)};
export {spaceAlt,tilt,updCamera};
