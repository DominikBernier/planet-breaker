import {emitter} from '../core/events.js';
import {FLIGHT_CONFIG,PHASE_CONFIG,TOP_PHASE} from './flight-config.js';
// ---------- the speed phase (0..4) from absolute speed, with hysteresis. current: the phase, progress: 0..1 inside it,
// cfg: its PHASE_CONFIG entry. Emits 'phaseExit' {phase, next} then 'phaseEnter' {phase, prev} when it changes
// (once per change, even if a boost skips a phase).
const clamp01=x=>x<0?0:x>1?1:x;
const flightPhase={current:0,progress:0,cfg:PHASE_CONFIG[0],ev:emitter(),
 on(e,f){return this.ev.on(e,f)},
 threshold(i){return PHASE_CONFIG[Math.max(0,Math.min(TOP_PHASE,i))].threshold},
 speed:0, // the speed the phase was measured on (after the thin-air factor)
 // 0..1 across all the phases (phase + progress, over the top phase): one smooth number for wind sound, blur, streaks
 get intensity(){return (this.current+this.progress)/TOP_PHASE},
 update(speed){this.speed=speed;let s=this.current;const T=i=>PHASE_CONFIG[i].threshold,h=1-FLIGHT_CONFIG.hysteresis;
  while(s<TOP_PHASE&&speed>=T(s+1))s++;while(s>0&&speed<T(s)*h)s--;
  this.progress=s<TOP_PHASE?clamp01((speed-T(s))/(T(s+1)-T(s))):clamp01((speed-T(s))/(T(s)*FLIGHT_CONFIG.phase4Span));
  if(s!==this.current){const prev=this.current;this.current=s;this.cfg=PHASE_CONFIG[s];this.ev.emit('phaseExit',{phase:prev,next:s});this.ev.emit('phaseEnter',{phase:s,prev})}
  return s}};
export {flightPhase};
