import {renderer} from '../core/renderer.js';
import {P,gs,keys} from '../core/state.js';
import {tilt} from './camera.js';
import {punch} from '../hero/combat.js';
import {releaseGrab,startGrab,throwHeld} from '../hero/grab.js';
import {pressSpace,startDash} from '../hero/player.js';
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
addEventListener('mousemove',e=>{if(gs.state!=='play')return;if(document.pointerLockElement||gs.rmb){gs.yaw+=e.movementX*.0025;tilt(-e.movementY*.0022)}});
addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
 if(gs.state==='play'&&e.code==='ArrowUp')tilt(.06);if(gs.state==='play'&&e.code==='ArrowDown')tilt(-.06);
 if(gs.state!=='play')return;
 if(e.code==='Space'&&!e.repeat)pressSpace();
 if(e.code==='KeyQ'&&!e.repeat)abStart('ball');if(e.code==='KeyE'&&!e.repeat)abStart('beam');if(e.code==='KeyR'&&!e.repeat)laserStart();
 if(e.code.startsWith('Shift')&&!e.repeat&&!gs.grab)startDash();
 if(e.code==='KeyM'){gs.muted=!gs.muted;toast(gs.muted?'Sound off':'Sound on','Press M to toggle')}
 if(e.code==='Escape'&&gs.noLock){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyQ')abRelease('ball');if(e.code==='KeyE')abRelease('beam');});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;gs.rmb=gs.lmb=false;if(gs.grab)releaseGrab()});
function punchDown(){if(gs.state!=='play'||gs.grab||P.rag||P.intro)return;if(gs.HOLD){if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62)return;throwHeld();return}gs.lmb=true;P.hold=0;punch(0)}
function punchUp(){if(gs.lmb&&P.charge>.05){punch(P.charge)}gs.lmb=false;P.hold=0;P.charge=0}
export {punchDown,punchUp};
