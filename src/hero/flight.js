import {sfx} from '../audio/sound.js';
import {R} from '../core/constants.js';
import {P} from '../core/state.js';
import {V3,clamp,damp} from '../core/util.js';
import {FLIGHT_CONFIG} from './flight-config.js';
import {altMul,carryRound,flyBoost,flyVelocity,maxSpeed} from './flight-controller.js';
import {flightPhase} from './flight-phase.js';
import {flightStats} from './flight-stats.js';
// ---------- flight by momentum: speed builds up while you steer, carries on when you let go, and is the weapon.
// The speed phase is flightPhase.current (flight-phase.js; thresholds and per-phase numbers in flight-config.js PHASE_CONFIG).
// P.spdK is speed against the full phase 4 speed (0..1): the camera's distance and FOV still follow it.
// Movement: flight-controller.js. Ramming, ground slams, the trench and what speed costs: flight-impact.js.
// Here: air density, boost charges, the phase update and the bank. Upgradeable numbers: flightStats.v (flight-stats.js).

// how thick the air is: 1 up to 80 m above the surface, 0 from 170 m. No air means no wind, no fire and no wind noise
const airAt=p=>{const k=clamp((170-(p.length()-R))/90,0,1);return k*k*(3-2*k)};
const FS=flightStats.v;
const dashMax=()=>Math.max(0,Math.round(FS.boostCharges));
// dash charges refill one at a time
function updCharges(dt){const n=dashMax();if(P.charges>=n){P.charges=n;P.chargeT=0;return}
 P.chargeT+=dt/Math.max(.05,FS.boostRecharge);if(P.chargeT>=1){P.chargeT=0;P.charges++;sfx('pickup',null,.18)}}

// speed phase (flight-phase.js does the thresholds and hysteresis). Thin air carries him faster without making him stronger
function updStage(on){const sp=on?P.vel.length():0,v=sp/altMul();P.spdK=clamp(v/(flightPhase.threshold(4)*1.07),0,1);
 flightPhase.update(v);
 if(on&&sp>6)P.dashDir.copy(P.vel).divideScalar(sp)}

// leaning into turns: bank angle from the measured sideways acceleration (+ = left), like an aircraft: atan(a / bankRef)
const _bu=new V3(),_bl=new V3();
function updBank(dt){const O=FLIGHT_CONFIG.orient;let tgt=0;
 if(P.fly&&!P.rag){_bu.copy(P.pos).normalize();_bl.crossVectors(_bu,P.vel);const l=_bl.length();if(l>.01)tgt=clamp(Math.atan(P.latAcc.dot(_bl)/l/Math.max(1,O.bankRef)),-O.bankMax,O.bankMax)}
 P.bank=damp(P.bank,tgt,O.bankSmooth,dt);if(!P.fly)P.turn=0}
export {airAt,carryRound,dashMax,flyBoost,flyVelocity,maxSpeed,updBank,updCharges,updStage};
