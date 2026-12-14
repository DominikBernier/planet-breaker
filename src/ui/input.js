import {renderer} from '../core/renderer.js';
import {P,gs,keys} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {clamp} from '../core/util.js';
import {punch} from '../hero/combat.js';
import {releaseGrab,startGrab,throwHeld} from '../hero/grab.js';
import {startDash} from '../hero/player.js';
import {abRelease,abStart,laserStart} from '../powers/specials.js';
import {lock,overlay,toast} from './hud.js';
document.addEventListener('pointerlockerror',()=>{gs.noLock=true});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&gs.state==='play'&&!gs.noLock){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}});
renderer.domElement.addEventListener('mousedown',e=>{if(gs.state!=='play')return;if(e.button===1){gs.rmb=true;e.preventDefault();return}
 if(!document.pointerLockElement&&!gs.noLock)lock();
 if(e.button===2){startGrab();return}
 if(e.button===0){if(gs.grab)return;if(gs.HOLD){if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62)return;throwHeld();return}gs.lmb=true;P.hold=0;punch(0)}});
addEventListener('mouseup',e=>{if(e.button===1)gs.rmb=false;if(e.button===2)releaseGrab();if(e.button===0){if(gs.lmb&&P.charge>.05)punch(P.charge);gs.lmb=false;P.hold=0;P.charge=0}});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(gs.state!=='play')return;if(document.pointerLockElement||gs.rmb){gs.yaw+=e.movementX*.0025;gs.pitch=clamp(gs.pitch-e.movementY*.0022,-1.1,.75)}});
addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
 if(gs.state==='play'&&e.code==='ArrowUp')gs.pitch=clamp(gs.pitch+.06,-1.1,.75);if(gs.state==='play'&&e.code==='ArrowDown')gs.pitch=clamp(gs.pitch-.06,-1.1,.75);
 if(gs.state!=='play')return;
 if(e.code==='Space'&&!e.repeat)spaceDown();
 if(e.code==='KeyQ'&&!e.repeat)abStart('ball');if(e.code==='KeyE'&&!e.repeat)abStart('beam');if(e.code==='KeyR'&&!e.repeat)laserStart();
 if(e.code.startsWith('Shift')&&!e.repeat&&!gs.grab)startDash();
 if(e.code==='KeyM'){gs.muted=!gs.muted;toast(gs.muted?'Sound off':'Sound on','Press M to toggle')}
 if(e.code==='Escape'&&gs.noLock){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyQ')abRelease('ball');if(e.code==='KeyE')abRelease('beam');if(e.code==='Space')spaceUp();if(e.code.startsWith('Shift'))P.dashHeld=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;gs.rmb=gs.lmb=false;P.dashHeld=false;if(gs.grab)releaseGrab()});
function spaceDown(){if(gs.grab||P.rag||P.intro)return;P.spaceT=0;if(!P.fly&&(P.grounded||P.jumps<TUNE.move.jumps)){const up=P.pos.clone().normalize();P.vel.addScaledVector(up,TUNE.move.jump-P.vel.dot(up));if(!P.grounded)P.flipT=0;P.jumps=P.grounded?1:P.jumps+1;P.grounded=false}}
function spaceUp(){if(P.fly&&P.spaceT<.2&&P.flyT>.35&&gs.state==='play')P.fly=false}
function punchDown(){if(gs.state!=='play'||gs.grab||P.rag||P.intro)return;if(gs.HOLD){if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62)return;throwHeld();return}gs.lmb=true;P.hold=0;punch(0)}
function punchUp(){if(gs.lmb&&P.charge>.05){punch(P.charge)}gs.lmb=false;P.hold=0;P.charge=0}
export {punchDown,punchUp,spaceDown,spaceUp};
