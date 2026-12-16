import {P,gs,keys} from '../core/state.js';
import {tilt} from './camera.js';
import {$,TOUCH,damp} from '../core/util.js';
import {releaseGrab,startGrab} from '../hero/grab.js';
import {pressSpace,startDash} from '../hero/player.js';
import {abRelease,abStart,laserStart} from '../powers/specials.js';
import {overlay,toast} from './hud.js';
import {punchDown,punchUp} from './input.js';
// ---------- touch controls (phones and tablets): joystick to move, drag to look, buttons for everything else
const joy={x:0,y:0};let autoCam=true,lastLook=-9;
// auto camera (touch): steering sideways swings the view round to follow, and the view levels out when you stop dragging
function autoCamStep(dt){if(!TOUCH||!autoCam||gs.state!=='play'||gs.grab)return;const idle=gs.T-lastLook;if(idle<.7)return;
 const k=Math.min(1,(idle-.7)*2);gs.yaw+=joy.x*Math.min(1,Math.abs(joy.x)*1.4)*1.7*dt*k;if(!P.fly&&!gs.lmb)gs.pitch=damp(gs.pitch,-.2,1.6*k,dt)}
if(TOUCH){document.body.classList.add('touch');gs.noLock=true;
 $('keys').innerHTML='<kbd>Left stick</kbd><span>Move (or fly where you look)</span><kbd>Drag right side</kbd><span>Look around</span><kbd>Punch</kbd><span>Tap to punch, hold to charge a smash. Throws what you are holding</span><kbd>Grab</kbd><span>Tap a soldier, hold on tanks, cars, walls or the ground to rip them up. Tap again to drop</span><kbd>Ball / Beam</kbd><span>Hold to charge a special, release to fire it (12s cooldown)</span><kbd>Laser</kbd><span>Tap for 2 seconds of cutting eye lasers where you look (12s cooldown)</span><kbd>Jump</kbd><span>Jump. Tap again in the air to fly, then hold to rise</span><kbd>Dash</kbd><span>Spend a charge for a burst of speed</span><kbd>Down</kbd><span>Sink while flying. Touch the ground with it held to land</span>';
 $('note').textContent='Plays best with the phone turned sideways.';
 // floating joystick: touching anywhere on the left side puts the stick under your thumb
 const zone=$('joyzone'),base=$('joy'),knob=$('knob');let jid=null,cx=0,cy=0;
 zone.addEventListener('pointerdown',e=>{if(jid!==null)return;jid=e.pointerId;try{zone.setPointerCapture(jid)}catch(_){};cx=e.clientX;cy=e.clientY;
  base.style.left=(cx-62)+'px';base.style.top=(cy-62)+'px';base.style.bottom='auto';base.classList.add('live');mv(e)});
 const mv=e=>{if(e.pointerId!==jid)return;let dx=e.clientX-cx,dy=e.clientY-cy;const l=Math.hypot(dx,dy),m=52;if(l>m){dx*=m/l;dy*=m/l}joy.x=dx/m;joy.y=dy/m;knob.style.transform=`translate(${dx}px,${dy}px)`};
 zone.addEventListener('pointermove',mv);
 const jend=e=>{if(e.pointerId!==jid)return;jid=null;joy.x=joy.y=0;knob.style.transform='';base.classList.remove('live');base.style.left=base.style.top=base.style.bottom=''};
 zone.addEventListener('pointerup',jend);zone.addEventListener('pointercancel',jend);
 const pad=$('lookpad');let lid=null,lx=0,ly=0;
 pad.addEventListener('pointerdown',e=>{lid=e.pointerId;try{pad.setPointerCapture(lid)}catch(_){};lx=e.clientX;ly=e.clientY});
 pad.addEventListener('pointermove',e=>{if(e.pointerId!==lid||gs.state!=='play')return;lastLook=gs.T;gs.yaw+=(e.clientX-lx)*.0058;tilt(-(e.clientY-ly)*.0048);lx=e.clientX;ly=e.clientY});
 const lend=e=>{if(e.pointerId===lid)lid=null};pad.addEventListener('pointerup',lend);pad.addEventListener('pointercancel',lend);
 const acts={punch:[punchDown,punchUp],grab:[()=>startGrab(),()=>releaseGrab()],jump:[()=>{keys.Space=true;pressSpace()},()=>{keys.Space=false}],
  dash:[()=>{if(!gs.grab)startDash()},()=>{}],cam:[()=>{autoCam=!autoCam;document.querySelector('[data-a=cam]').textContent=autoCam?'Auto':'Free';toast(autoCam?'Auto camera':'Free camera',autoCam?'The view follows where you steer':'Drag to look around')},()=>{}],down:[()=>{keys.KeyC=true},()=>{keys.KeyC=false}],ball:[()=>abStart('ball'),()=>abRelease('ball')],beam:[()=>abStart('beam'),()=>abRelease('beam')],laser:[()=>laserStart(),()=>{}],pause:[()=>{if(gs.state==='play'){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}},()=>{}]};
 document.querySelectorAll('#touch [data-a]').forEach(b=>{const[d,u]=acts[b.dataset.a];
  b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){};b.classList.add('on');d()});
  const up=e=>{b.classList.remove('on');u()};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)});
 document.addEventListener('contextmenu',e=>e.preventDefault())}
export {autoCamStep,joy};
