import {abCancel,maybeHeal,overlay,toast} from '../../game.js';
import {sfx} from '../audio/sound.js';
import {G,R} from '../core/constants.js';
import {P,gs,items} from '../core/state.js';
import {$,V3,clamp,orient,perp,pick,rnd,rndDir} from '../core/util.js';
import {capDist,damageEnemy} from './enemies.js';
import {bossDie,gore,unflash} from './gore.js';
import {jetShatter} from './jets.js';
import {rivalKnock} from './rival.js';
import {burst,chunk,dust} from '../fx/debris.js';
import {fxBeam,fxRing,fxSphere} from '../fx/effects.js';
import {cancelGrab,dropHeld} from '../hero/grab.js';
import {camDir,punchDmg,punchPoint,punchRad} from '../hero/model.js';
import {_qr,_rgY,ragdoll} from '../hero/ragdoll.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {carveAll} from '../world/buildings.js';
import {launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater,splash,waterDepth} from '../world/water.js';
// ---------- enemy ragdolls: launched by a dashing charged punch, they tumble through buildings and plough the ground
gs.rags=[];
function ragdollEnemy(e,dir,at,quiet){const up=e.pos.clone().normalize(),rv=e.type==='rival',tk=e.type==='tank';
 if(e.laser){gs.world.remove(e.laser);e.laser=null}if(e.b)e.b.sniper=null;if(rv){if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;e.st='rag';e.hp-=140;e.flash=.25}
 e.thrown=true;e.grabbed=false;if(!rv)unflash(e);const sp=rv?85:tk?62:78;dir=dir.clone().addScaledVector(up,-dir.dot(up)).normalize();
 e.rg={vel:dir.clone().multiplyScalar(sp).addScaledVector(up,rv?18:tk?12:16),ax:new V3(rnd(-1,1),rnd(-.3,.3),rnd(-1,1)).normalize(),ang:0,t:0,free:9,skid:false,d:0,hd:dir.clone()};gs.rags.push(e);if(!rv&&Math.random()<.55)gore(e,at||null,dir,1);
 const c=(at||e.pos).clone();if(!quiet||rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.18:quiet?.06:.12);gs.shake=Math.max(gs.shake,rv?1:.6);starFlash(c,rv?14:8,0xffffff,.24);sparks(c,rv?90:40,24,null,dir);fxRing(c,dir,rv?9:5,0xffffff,.4,.6);sfx('heavy',c);
 if(rv)toast('Launched!','')}
function ragShock(p,big){const up=p.clone().normalize();fxRing(p.clone().addScaledVector(up,.3),up,big?10:7,0xffffff,.45,.6);fxSphere(p,big?4:2.6,0xffb36b,.3,.5);sparks(p,big?40:24,16);dust(p,big?4:2.6,3);knockProps(p,big?9:6,20);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,p)<(big?7:5))damageEnemy(o,150,o.pos.clone().sub(p).normalize());
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<(big?8:5))launchCar(c,c.g.position.clone().sub(p).normalize());sfx('boom',p,.7)}
function updRags(dt){for(const e of gs.rags){const g=e.rg,m=e.m,s=e.d.s,rv=e.type==='rival',tk=e.type==='tank';g.t+=dt;g.free+=dt;let up=e.pos.clone().normalize();
  g.vel.addScaledVector(up,-(G+62)*dt);if(!g.skid)g.ang+=dt*(7+g.vel.length()*.08);
  e.pos.addScaledVector(g.vel,dt);up=e.pos.clone().normalize();const sp=g.vel.length(),d=g.vel.clone().divideScalar(sp||1),c=e.pos.clone().addScaledVector(up,s*.9);
  const n=carveAll(c,rv?3.4:tk?2.6:1.5,.7,d,1.5)+carvePieces(c,rv?3.6:tk?2.8:1.8,2);knockProps(c,rv?6:3.5,20,d);
  for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.g.position.distanceTo(c)<(rv?4:2.5))launchCar(k,d);
  for(const o of gs.enemies)if(o!==e&&!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,c)<(rv?3:1.6))damageEnemy(o,200,d);
  if(n){g.vel.multiplyScalar(Math.exp(-1.6*dt));if(g.free>.18){g.vel.multiplyScalar(.8);if(rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.07:.04);starFlash(c,rv?7:4,0xffffff,.15);sparks(c,rv?34:16,18,null,d);dust(c,rv?3:2,2);if(rv)gs.shake=Math.max(gs.shake,.5);sfx('hit',c,.9);if(rv){e.hp-=100;e.flash=.15}if(g.shock)ragShock(c,tk)}g.free=0}
  const gr=GR(e.pos);if(e.pos.length()<=gr){e.pos.setLength(gr);const vr=g.vel.dot(up);if(vr<0)g.vel.addScaledVector(up,-vr);
   if(!g.skid){g.skid=true;g.d=0;crater(e.pos.clone(),rv?5.5:tk?3.6:2.4,rv?2.4:tk?1.6:1.1);if(rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.09:.05);gs.shake=Math.max(gs.shake,rv?.8:.04);
    burst(e.pos.clone().addScaledVector(up,.3),0x6f6888,rv?18:9,.6,10);dust(e.pos.clone(),rv?4:2.5,rv?4:2);fxRing(e.pos.clone().addScaledVector(up,.2),up,rv?9:5,0xffffff,.35,.5);sfx('heavy',e.pos,.8);if(rv){e.hp-=120;e.flash=.15}if(g.shock)ragShock(e.pos.clone(),tk)}
   const tv=g.vel.clone().addScaledVector(up,-g.vel.dot(up)),ts=tv.length(),ns=Math.max(0,ts-dt*(24+ts*.4));if(ts>.01)g.vel.copy(tv).multiplyScalar(ns/ts);
   g.d+=ts*dt;if(Math.random()<.7)dust(e.pos.clone().addScaledVector(up,.2),1+ts*.03,1);if(Math.random()<.4)chunk(e.pos.clone().addScaledVector(up,.4),d.clone().multiplyScalar(-rnd(2,5)).addScaledVector(up,rnd(4,9)),rnd(.2,.5),pick([0x6f5f58,0x5a4a68]));
   if((rv||tk)&&g.d>4&&ts>8){g.d=0;crater(e.pos.clone(),rv?3:2.2,rv?1.4:1)}}
  // pose: tumbling in the air, flat on the back while dragged
  m.root.position.copy(e.pos);const hd=g.hd.clone().addScaledVector(up,-g.hd.dot(up)).normalize();orient(m.root,up,hd.lengthSq()>.5?hd:perp(up));
  if(g.skid){m.root.rotateX(1.45);m.root.position.addScaledVector(up,.35*s)}
  else{m.root.quaternion.multiply(_qr.setFromAxisAngle(g.ax,g.ang));const cc=_rgY.set(0,1,0).applyQuaternion(m.root.quaternion);m.root.position.addScaledVector(up,s).addScaledVector(cc,-s)}
  if(rv&&e.hp<=0){g.done=1;bossDie(e);continue}
  if((g.skid&&sp<6)||g.t>6){g.done=1;e.rg=null;e.thrown=false;
   if(rv){e.st='stun';e.t=0;e.vel.set(0,0,0)}
   else{e.dead=true;if(m.head&&!e.gibbed)gore(e,e.pos.clone(),g.hd,2);gs.world.remove(m.root);maybeHeal(e.pos.clone());burst(e.pos.clone().setLength(Math.max(R+.5,e.pos.length())),e.d.armor,tk?16:7,tk?.6:.35,7);if(tk){burst(e.pos.clone(),0xff8a3c,10,.6,10);sfx('boom',e.pos)}}}}
 gs.rags=gs.rags.filter(e=>!e.rg||!e.rg.done);gs.rags=gs.rags.filter(e=>e.rg)}
// quick punches chain into a 4-hit combo: jab, cross, uppercut, then a heavy lunging finisher
function punch(hc){ // hc 0 = quick jab, >0 = charged smash (0..1)
 if(gs.state!=='play'||(!hc&&(P.cd>0||P.finT>0)))return;hc=hc||0;
 if(hc>0){P.ccd=3;P.cd=.45;P.punchT=0;P.side=1;P.heavyT=0;P.combo=-1;strike(hc,0);return}
 const c=(P.comboT>0&&P.combo>=0&&P.combo<3)?P.combo+1:0;P.combo=c;P.comboT=.75;P.punchT=0;P.side=c%2;
 lunge(c);if(c<3){P.cd=.24;P.finT=.06;P.finC=c}else{P.cd=.62;P.finT=.1;P.finC=3;P.heavyT=-.1;sfx('whoosh',null,.6)}}
// each combo hit steps into the punch; if an enemy is close in front, the step closes the gap to it
function lunge(c){const up=P.pos.clone().normalize(),f=camDir(),fl=P.fly?f.clone():f.clone().addScaledVector(up,-f.dot(up)).normalize();
 let d=[1.6,1.9,1.3,3.2][c],dir=fl,best=null,bd=7.5;
 for(const e of gs.enemies){if(e.ko||e.dead||e.held||e.thrown||e.type==='jet')continue;const to=e.pos.clone().addScaledVector(e.pos.clone().normalize(),1.1*e.d.s).sub(P.pos.clone().addScaledVector(up,1.1)),l=to.length();
  if(l<bd&&to.dot(fl)/l>.6){bd=l;best=to}}
 if(best){if(!P.fly)best.addScaledVector(up,-best.dot(up));const l=best.length();dir=best.divideScalar(l||1);d=clamp(l-1.7,0,c===3?5:4)}
 P.lgD=dir;P.lgT0=P.lgT=c===3?.18:.13;P.lgV=2*d/P.lgT0} // finisher: short wind-up, then the hit
function strike(hc,c){if(gs.state!=='play')return;const fin=c===3,hk=fin?.55:hc;
 const up=P.pos.clone().normalize(),dir=camDir(),rad=punchRad()*(1+.9*hk)*(c===2?1.1:1),pp=punchPoint(rad).addScaledVector(up,c===2?.7:0),dmg=punchDmg()*(fin?3:c===2?1.3:1)*(1+3*hc);let hit=0;hc=hk;
 if(fin){P.heavyT=0}
 const cells=carveAll(pp,rad,hc?.9:.75,dir,1+hc)+carvePieces(pp,rad+.3,2+hc*3);if(cells)hit++;knockProps(pp,rad+1.2+hc*2,14+hc*12,dir);
 const sup=hc>0&&!fin&&P.dashT>0;
 for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,pp)<rad+(sup?1.2:0)){if(e.type==='jet')e.lastHit=pp.clone();if(fin&&e.type!=='rival'&&e.type!=='boss'&&e.type!=='jet'&&e.hp>dmg){e.hp-=dmg*.5;ragdollEnemy(e,dir.clone().addScaledVector(up,.35).normalize(),pp,true);hit++;continue}if(hc>0&&!fin&&e.type==='jet'){jetShatter(e,(sup?P.dashDir.clone().lerp(dir,.5):dir.clone()).normalize(),pp)}else if(sup&&(e.type!=='rival'||e.st==='dazed')){ragdollEnemy(e,P.dashDir.clone().lerp(dir,.5).normalize(),pp,true)}else{damageEnemy(e,dmg,dir,pp);if(sup&&e.type==='rival'&&!e.dead)rivalKnock(e,P.dashDir.clone().lerp(dir,.5).normalize(),pp)}hit++}
 for(const c of gs.cars)if(!c.dead&&c.g.position.distanceTo(pp)<rad+1.4){launchCar(c,dir);hit++}
 const sh=P.pos.clone().addScaledVector(up,1.85).addScaledVector(new V3().crossVectors(P.fwd,up).normalize(),P.side?.55:-.55);
 fxBeam(sh,pp,0xffffff,.22+.2*hc,.12,.35);fxSphere(pp,rad,hit?0xffa05a:0xffd9b0,.16+.1*hc,hit?.32:.14);
 if(hc||items.core)fxRing(pp,up,rad*1.5,0xff8f3f,.35,.7);if(fin){fxRing(pp,dir,rad*2.2,0xffb36b,.3,.55);ragShock(pp,false)}if(c===2&&hit)fxRing(pp,dir,rad*1.2,0xffd166,.2,.4);
 if(cells){dust(pp,2+rad*.5,hc?5:2);for(let i=0;i<5+cells/6;i++)chunk(pp.clone().add(rndDir().multiplyScalar(rad*.5)),dir.clone().multiplyScalar(rnd(10,24)*(1+hc*.6)).addScaledVector(up,rnd(3,10)).add(rndDir().multiplyScalar(5)),rnd(.5,1.3),0xa59e92)}
 if(hit){sparks(pp,18+Math.min(40,cells/3)+hc*30,16+hc*10,null,dir);starFlash(pp,rad*(1.6+hc),hc?0xffc48a:0xffffff,hc?.22:.14);impactFrame(pp,hc?1:0);gs.hitstop=fin?.1:hc?.12:c===2?.07:.055;gs.shake=Math.max(gs.shake,fin?.5:hc?.6:c===2?.3:.22);sfx(hc?'heavy':'hit');if(items.leech)P.hp=Math.min(P.max,P.hp+3*items.leech);burst(pp,0xffffff,3,.15,6)}
 else sfx('whiff');if(fin&&!hit&&waterDepth(pp)>.3)splash(pp,.6)}
function hurt(d){if(gs.state!=='play')return;P.hp-=d;sfx('hurt',null,.6);gs.shake=Math.max(gs.shake,.2);$('hurt').style.opacity=.7;setTimeout(()=>$('hurt').style.opacity=0,110);
 if(P.hp<=0){P.hp=0;gs.state='dying';dieT=0;dieAt=performance.now();gs.HOLD&&gs.HOLD.kind!=='rival'&&dropHeld();if(gs.grab)cancelGrab();abCancel();
  if(!P.rag){const pu=P.pos.clone().normalize();let d=P.vel.clone().addScaledVector(pu,-P.vel.dot(pu));if(d.lengthSq()<1)d=P.fwd.clone().negate();d.normalize();ragdoll(d.multiplyScalar(26).addScaledVector(pu,12))}
  $('death').classList.add('on');sfx('heavy',null,1);return}}
let dieT=0,dieAt=0;
function showDeath(){gs.state='dead';if(document.exitPointerLock)document.exitPointerLock();{
  overlay('Run over',`You razed ${gs.destroyed} buildings and picked up ${Object.values(items).reduce((a,b)=>a+b,0)} items.`,'Try again',false)}}
export {dieAt,hurt,punch,ragShock,ragdollEnemy,showDeath,strike,updRags};
