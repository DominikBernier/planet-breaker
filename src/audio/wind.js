import {AC,AU} from './sound.js';
import {flightPhase} from '../hero/flight-phase.js';
import {P,gs} from '../core/state.js';
import {airAt} from '../hero/flight.js';
// ---------- wind in the ears: looping noise that rises with flight speed, with a roar of fire under it at stages 3 and 4.
// Space is silent except for a faint low hum
let W=null;
function updWind(){const a=AC;if(!a||!AU)return;const k=gs.state==='play'&&!gs.muted&&!gs.frozen&&!P.intro?flightPhase.intensity:0;if(!W&&k<.05)return;
 try{if(!W){const loop=(buf,type,f,q)=>{const s=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();s.buffer=buf;s.loop=true;fl.type=type;fl.frequency.value=f;fl.Q.value=q;g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(AU.master);s.start();return{f:fl.frequency,g:g.gain}};
   W={air:loop(AU.pink,'bandpass',400,.8),fire:loop(AU.brown,'lowpass',320,1)}}
  const t=a.currentTime,air=airAt(P.pos);W.air.g.setTargetAtTime(.5*k*k*air,t,.12);W.air.f.setTargetAtTime(300+1500*k,t,.15);W.fire.g.setTargetAtTime((k&&flightPhase.current>=3?.22*(flightPhase.current-2)*air:0)+.12*k*(1-air),t,.2)}catch(e){}}
export {updWind};
