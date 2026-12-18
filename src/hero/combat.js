import {SZ} from '../core/constants.js';
import {PHASE_CONFIG} from './flight-config.js';
import {sfx} from '../audio/sound.js';
import {P,gs,items} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {V3,clamp,rnd,rndDir} from '../core/util.js';
import {capDist,damageEnemy} from '../enemies/enemies.js';
import {ragShock,ragdollEnemy} from '../enemies/enemy-ragdolls.js';
import {jetShatter} from '../enemies/jets.js';
import {rivalKnock} from '../enemies/rival.js';
import {burst,chunk,dust} from '../fx/debris.js';
import {fxBeam,fxRing,fxSphere} from '../fx/effects.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {camDir,punchDmg,punchPoint,punchRad} from '../views/hero.js';
import {carveAll} from '../world/buildings.js';
import {launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {splash,waterDepth} from '../world/water.js';
import {flightPhase} from './flight-phase.js';
// ---------- melee: the punch combo (jab, charged smash) ends in a strike, with a lunge toward the target
// quick punches chain into a 4-hit combo: jab, cross, uppercut, then a heavy lunging finisher
function punch(hc){ // hc 0 = quick jab, >0 = charged smash (0..1)
 if(gs.state!=='play'||(!hc&&(P.cd>0||P.finT>0)))return;hc=hc||0;
 if(hc>0){P.ccd=TUNE.punch.chargedCooldown;P.cd=TUNE.punch.chargedRecover;P.punchT=0;P.side=1;P.heavyT=0;P.combo=-1;strike(hc,0);return}
 const c=(P.comboT>0&&P.combo>=0&&P.combo<3)?P.combo+1:0;P.combo=c;P.comboT=TUNE.punch.comboWindow;P.punchT=0;P.side=c%2;
 lunge(c);if(c<3){P.cd=TUNE.punch.jabCooldown;P.finT=.06;P.finC=c}else{P.cd=TUNE.punch.finisherCooldown;P.finT=.1;P.finC=3;P.heavyT=-.1;sfx('whoosh',null,.6)}}
// each combo hit steps into the punch; if an enemy is close in front, the step closes the gap to it
function lunge(c){const up=P.pos.clone().normalize(),f=camDir(),fl=P.fly?f.clone():f.clone().addScaledVector(up,-f.dot(up)).normalize();
 let d=[1.6,1.9,1.3,3.2][c],dir=fl,best=null,bd=7.5;
 for(const e of gs.enemies){if(e.ko||e.dead||e.held||e.thrown||e.type==='jet')continue;const to=e.pos.clone().addScaledVector(e.pos.clone().normalize(),1.1*e.d.s).sub(P.pos.clone().addScaledVector(up,1.1*SZ)),l=to.length();
  if(l<bd&&to.dot(fl)/l>.6){bd=l;best=to}}
 if(best){if(!P.fly)best.addScaledVector(up,-best.dot(up));const l=best.length();dir=best.divideScalar(l||1);d=clamp(l-1.7,0,c===3?5:4)}
 P.lgD=dir;P.lgT0=P.lgT=c===3?.18:.13;P.lgV=2*d/P.lgT0} // finisher: short wind-up, then the hit
function strike(hc,c){if(gs.state!=='play')return;const fin=c===3,hk=fin?.55:hc;
 const up=P.pos.clone().normalize(),dir=camDir(),rad=punchRad()*(1+.9*hk)*(c===2?1.1:1),pp=punchPoint(rad).addScaledVector(up,c===2?.7:0),dmg=punchDmg()*(fin?TUNE.punch.finisherMul:c===2?TUNE.punch.uppercutMul:1)*(1+TUNE.punch.chargeMul*hc);let hit=0;hc=hk;
 if(fin){P.heavyT=0}
 const cells=carveAll(pp,rad,hc?.9:.75,dir,1+hc)+carvePieces(pp,rad+.3,2+hc*3);if(cells)hit++;knockProps(pp,rad+1.2+hc*2,14+hc*12,dir);
 const sup=hc>0&&!fin&&(P.dashT>0||PHASE_CONFIG[flightPhase.current].gameplay.superPunch);
 for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,pp)<rad+(sup?1.2:0)){if(e.type==='jet')e.lastHit=pp.clone();if(fin&&e.type!=='rival'&&e.type!=='boss'&&e.type!=='jet'&&e.hp>dmg){e.hp-=dmg*.5;ragdollEnemy(e,dir.clone().addScaledVector(up,.35).normalize(),pp,true);hit++;continue}if(hc>0&&!fin&&e.type==='jet'){jetShatter(e,(sup?P.dashDir.clone().lerp(dir,.5):dir.clone()).normalize(),pp)}else if(sup&&(e.type!=='rival'||e.st==='dazed')){ragdollEnemy(e,P.dashDir.clone().lerp(dir,.5).normalize(),pp,true)}else{damageEnemy(e,dmg,dir,pp);if(sup&&e.type==='rival'&&!e.dead)rivalKnock(e,P.dashDir.clone().lerp(dir,.5).normalize(),pp)}hit++}
 for(const c of gs.cars)if(!c.dead&&c.pos.distanceTo(pp)<rad+1.4){launchCar(c,dir);hit++}
 const sh=P.pos.clone().addScaledVector(up,1.85*SZ).addScaledVector(new V3().crossVectors(P.fwd,up).normalize(),(P.side?.55:-.55)*SZ);
 fxBeam(sh,pp,0xffffff,.22+.2*hc,.12,.35);fxSphere(pp,rad,hit?0xffa05a:0xffd9b0,.16+.1*hc,hit?.32:.14);
 if(hc||items.core)fxRing(pp,up,rad*1.5,0xff8f3f,.35,.7);if(fin){fxRing(pp,dir,rad*2.2,0xffb36b,.3,.55);ragShock(pp,false)}if(c===2&&hit)fxRing(pp,dir,rad*1.2,0xffd166,.2,.4);
 if(cells){dust(pp,2+rad*.5,hc?5:2);for(let i=0;i<5+cells/6;i++)chunk(pp.clone().add(rndDir().multiplyScalar(rad*.5)),dir.clone().multiplyScalar(rnd(10,24)*(1+hc*.6)).addScaledVector(up,rnd(3,10)).add(rndDir().multiplyScalar(5)),rnd(.5,1.3),0xa59e92)}
 if(hit){sparks(pp,18+Math.min(40,cells/3)+hc*30,16+hc*10,null,dir);starFlash(pp,rad*(1.6+hc),hc?0xffc48a:0xffffff,hc?.22:.14);impactFrame(pp,hc?1:0);gs.hitstop=fin?.1:hc?.12:c===2?.07:.055;gs.shake=Math.max(gs.shake,fin?.5:hc?.6:c===2?.3:.22);sfx(hc?'heavy':'hit');if(items.leech)P.hp=Math.min(P.max,P.hp+3*items.leech);burst(pp,0xffffff,3,.15,6)}
 else sfx('whiff');if(fin&&!hit&&waterDepth(pp)>.3)splash(pp,.6)}
export {punch,strike};
