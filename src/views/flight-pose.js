import {SZ} from '../core/constants.js';
import {P} from '../core/state.js';
import {Q4,V3,clamp} from '../core/util.js';
import {FLIGHT_CONFIG} from '../hero/flight-config.js';
import {flightPhase} from '../hero/flight-phase.js';
// ---------- how the hero's body lies in the air. Upright when hovering, lying along his velocity at cruise speed
// and above (so he pitches up into a climb and down into a dive), rolled into turns by P.bank (flight.js updBank,
// from the measured sideways acceleration). Built as a tilt and a roll on top of the upright pose, with quaternions
// only, and eased with slerp so it plays the same at any frame rate. Heading stays as quick as before (updFace):
// only the tilt and roll are smoothed. Numbers: FLIGHT_CONFIG.orient.

const O=FLIGHT_CONFIG.orient,H=FLIGHT_CONFIG.handling;
const off=new Q4(),_t=new Q4(),_full=new Q4(),_roll=new Q4(),_id=new Q4();
const _up=new V3(),_dir=new V3(),_f=new V3(),_y=new V3();

// how far over he leans: 0 upright, 1 lying along his velocity
function leanAmount(up){
 if(!P.fly||P.intro||P.bncT>0)return 0;
 const s=clamp((flightPhase.speed-H.hoverSpeed)/Math.max(.1,O.cruiseSpeed-H.hoverSpeed),0,1);let b=s*s*(3-2*s);
 if(P.aimT>0)b*=O.aimLean; // punching or aiming: mostly upright, facing the aim
 if(P.dashT>0||flightPhase.current>=1){const cu=P.dashDir.dot(up),cf=P.dashDir.dot(P.face);
  if((cu<-.55&&flightPhase.current<2)||cf<-.4)b=0} // poses that stay upright: dropping feet-first into a stomp, shooting backwards
 return b}

// root: the hero's root object, already placed upright at P.pos facing P.face. Adds the tilt and roll.
function placeBody(root,dt){
 _up.copy(P.pos).normalize();const sp=P.vel.length(),b=leanAmount(_up);
 _t.identity();
 if(b>0&&sp>.5){_dir.copy(P.vel).divideScalar(sp);_full.setFromUnitVectors(_up,_dir);_t.slerp(_full,b)} // tip his head toward where he goes
 // roll around his direction of travel (or facing): positive bank leans him left, into a left turn
 _f.copy(sp>.5?P.vel:P.face).addScaledVector(_up,-(sp>.5?P.vel:P.face).dot(_up));
 if(_f.lengthSq()>1e-6&&Math.abs(P.bank)>1e-4){_roll.setFromAxisAngle(_f.normalize(),-P.bank);_t.premultiply(_roll)}
 off.slerp(_t,1-Math.exp(-O.orientSmooth*dt));
 if(off.angleTo(_id)<1e-4)return;
 root.quaternion.premultiply(off);
 // pivot at the waist rather than the feet
 const hp=O.pivot*SZ;root.position.addScaledVector(_up,hp).addScaledVector(_y.set(0,1,0).applyQuaternion(root.quaternion),-hp)}
// the ragdoll takes over the body: start from upright when it lets go
function resetBody(){off.identity()}
export {leanAmount,placeBody,resetBody};
