import {R} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,clamp} from '../core/util.js';
import {FLIGHT_CONFIG} from './flight-config.js';
import {flightStats} from './flight-stats.js';
// ---------- flight movement. Reads the upgradeable numbers from flightStats.v and the feel numbers from
// FLIGHT_CONFIG.handling / .boost; writes P.vel, P.boostT, P.latAcc (measured sideways acceleration, smoothed) and
// P.turn (that acceleration against full grip, -1..1, + = turning left).
//  - acceleration = maxSpeed / timeToMaxSpeed, easing out over the last accelEase share of top speed. Upgrading top
//    speed raises acceleration with it, so getting there always takes about the same time.
//  - a boost raises the target to boostSpeed for boostDuration, reached at (boostSpeed - maxSpeed) / boostRampTime.
//    Above the target, speed decays back toward it.
//  - turning: at most lateralAccel sideways, so the turn rate is lateralAccel / speed and the radius speed^2 / lateralAccel.
//    Below hoverSpeed he follows the stick directly instead (blended over gripBlend). Pulling against the motion
//    brakes; slower means tighter turns, so a U-turn needs no special case.
//  - thin air high up multiplies top speed, acceleration and grip (altMul), up to thinAirMax.
// All smoothing uses 1 - exp(-k dt) or rates x dt, so it plays the same at any frame rate.

const FS=flightStats.v,H=FLIGHT_CONFIG.handling,B=FLIGHT_CONFIG.boost;
const altMul=()=>1+clamp((P.pos.length()-R-H.thinAirFrom)/Math.max(1,H.thinAirSpan),0,Math.max(0,H.thinAirMax-1));
const maxSpeed=()=>FS.maxSpeed;
const _v=new V3(),_d=new V3(),_n=new V3(),_ax=new V3(),_v0=new V3(),_up=new V3(),_q=new Q4();

// speed toward lim at rate a, easing out over the last `ease` of it (exponential, so it is frame-rate independent)
function approach(sp,lim,a,dt){if(a<=0||lim<=0)return sp;const ez=Math.max(.01,H.accelEase*lim),room=lim-sp;
 if(room>ez){const t=Math.min(dt,(room-ez)/a);sp+=a*t;dt-=t;if(dt<=0)return sp}
 return lim-(lim-sp)*Math.exp(-a/ez*dt)}

// velocity for one tick. w: where the player steers (length 0..1). back: he is backing away (no top speed in reverse)
function flyVelocity(dt,w,back){
 const am=altMul(),hov=H.hoverSpeed*am,mag=w.length();let sp=P.vel.length();_v0.copy(P.vel);
 P.boostT=Math.max(0,P.boostT-dt);
 if(gs.grab||P.ab){P.vel.multiplyScalar(Math.exp(-(gs.grab?8:2.5)*dt));measure(dt,am);return}
 const g=clamp((sp/hov-1)/Math.max(.01,H.gripBlend),0,1),grip=1-g*g*(3-2*g); // 1: hover handling, 0: momentum
 if(mag<.05){ // nothing pressed: glide, slowly losing speed (stops quickly when hovering)
  P.vel.setLength(Math.max(0,sp*Math.exp(-(H.coast+(H.handling-H.coast)*grip*(1-P.lunge))*dt)-H.coastDrag*dt));measure(dt,am);return}
 const d=_d.copy(w).divideScalar(mag),boost=P.boostT>0;
 const top=(boost?Math.max(FS.boostSpeed,FS.maxSpeed):FS.maxSpeed)*am*mag*(back?H.reverseTop:1);
 const acc=FS.maxSpeed*am/Math.max(.05,FS.timeToMaxSpeed);
 const accT=boost?Math.max(acc,(FS.boostSpeed-FS.maxSpeed)*am/Math.max(.05,FS.boostRampTime)):acc;
 // hover handling: sideways speed fades, speed along d is pulled up to hover speed and keeps building from there
 const e=1-Math.exp(-H.handling*dt),al=P.vel.dot(d);
 const near=_n.copy(P.vel).addScaledVector(d,-al).multiplyScalar(1-e).addScaledVector(d,al<top?Math.min(top,al+Math.max((hov*mag-al)*e,accT*dt*clamp(al/hov,0,1))):al);
 if(grip>=1||sp<.01){P.vel.copy(near);measure(dt,am);return}
 // momentum: turn toward d with limited sideways grip...
 const v=_v.copy(P.vel).divideScalar(sp),dot=clamp(v.dot(d),-1,1),ang=Math.acos(dot);
 const turn=Math.min(ang,FS.lateralAccel*am/Math.max(1,sp)*dt);
 if(ang>1e-4){_ax.crossVectors(v,d);if(_ax.lengthSq()>1e-8)v.applyAxisAngle(_ax.normalize(),turn)}
 // ...speed up with the part of the stick along the motion, brake with the part against it
 if(dot>=0)sp=sp<=top?approach(sp,top,accT*dot,dt):top+(sp-top)*Math.exp(-H.overDecay*dt);
 else sp=Math.max(0,sp+H.brake*dot*dt);
 sp*=Math.exp(-H.turnBleed*Math.sin(Math.min(ang,Math.PI/2))*dt); // hard turns cost some speed
 P.vel.copy(v.multiplyScalar(sp)).lerp(near,grip);
 measure(dt,am)}

// the sideways part of this tick's change in velocity, smoothed: drives bank, camera look-ahead and the debug overlay
function measure(dt,am){if(dt<=0)return;const sp=P.vel.length();_ax.subVectors(P.vel,_v0).divideScalar(dt);
 if(sp>.5){_v.copy(P.vel).divideScalar(sp);_ax.addScaledVector(_v,-_ax.dot(_v))}else _ax.set(0,0,0);
 P.latAcc.lerp(_ax,1-Math.exp(-H.latSmooth*dt));
 _up.copy(P.pos).normalize();_d.crossVectors(_up,P.vel);const sl=_d.length(); // points to his left
 P.turn=sl>.01?clamp(P.latAcc.dot(_d)/sl/Math.max(1,FS.lateralAccel*am),-1,1):0}

// following the curve of the planet: level flight stays level
function carryRound(up0){_q.setFromUnitVectors(up0,_ax.copy(P.pos).normalize());P.vel.applyQuaternion(_q)}

// a dash charge in the air: a kick of speed toward d (never past boostSpeed), then boostDuration of boost (they add up)
function flyBoost(d){const sp=P.vel.length(),keep=sp>1?sp*Math.max(0,(1+P.vel.dot(d)/sp)/2):0;
 P.vel.copy(d).multiplyScalar(Math.max(sp*.2,Math.min(Math.max(sp,FS.boostSpeed*altMul()),keep+B.kick)));
 P.boostT=Math.min(FS.boostDuration*2.5,P.boostT+FS.boostDuration)}

export {altMul,carryRound,flyBoost,flyVelocity,maxSpeed};
