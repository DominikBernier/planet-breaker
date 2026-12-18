import {sfx} from '../audio/sound.js';
import {SZ} from '../core/constants.js';
import {emitter} from '../core/events.js';
import {P,gs} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {V3,clamp,pick,rnd,rndDir} from '../core/util.js';
import {capDist,damageArea,damageEnemy} from '../enemies/enemies.js';
import {fireBlast,jetShatter} from '../enemies/jets.js';
import {rivalArmored,rivalKnock} from '../enemies/rival.js';
import {chunk,dust} from '../fx/debris.js';
import {fxRing} from '../fx/effects.js';
import {screenFlash,toonBlast} from '../fx/toon-blast.js';
import {bigHeld,groundBlast,heldBlast} from './grab.js';
import {land,meteorStrike} from './player.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {carveAll,collide} from '../world/buildings.js';
import {explodeCar,launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR,furrowAt} from '../world/terrain.js';
import {cracks,crater,trench,waterDepth} from '../world/water.js';
import {FLIGHT_CONFIG,PHASE_CONFIG} from './flight-config.js';
import {updStage} from './flight.js';
import {flightPhase} from './flight-phase.js';
import {flightStats} from './flight-stats.js';
// ---------- flying into things. Every frame he rams, an impact is described once (makeImpact): where, which way,
// how fast, the phase and the progress through it, and impactPower. Holes, damage, shoves, the ground slam and the
// trench all read from it; how much each phase does is PHASE_CONFIG[i].destruction. Hooks for items:
// impactEvents.on('smash', {impact, blocks}) after a ram breaks something, and on('groundSlam', {impact, pos}).
// Speed is what he pays with: every hit costs a share of it (spend, TUNE.cost x the hitCost stat).

const FS=flightStats.v,IC=FLIGHT_CONFIG.impact,impactEvents=emitter();
const spend=k=>{P.vel.multiplyScalar(1-clamp(TUNE.cost[k]*FS.hitCost,0,.95))};
const impact={pos:new V3(),dir:new V3(),speed:0,phase:1,progress:0,power:1,scale:1,cfg:PHASE_CONFIG[1].destruction};
function makeImpact(up){const ph=Math.max(1,flightPhase.current);
 impact.phase=ph;impact.progress=flightPhase.current>=1?flightPhase.progress:0;impact.power=FS.impactPower;impact.cfg=PHASE_CONFIG[ph].destruction;
 impact.scale=IC.scaleLow+(IC.scaleHigh-IC.scaleLow)*impact.progress; // a phase hits harder near its top than just past its threshold
 impact.speed=P.vel.length();impact.dir.copy(P.dashDir);impact.pos.copy(P.pos).addScaledVector(up,1.2*SZ).addScaledVector(impact.dir,.9);return impact}

// ramming: the faster, the bigger the hole, the harder the hit and the less it slows you down
function flightSmash(up){const im=makeImpact(up),st=im.phase,I=im.cfg,pw=im.power*im.scale,d=im.dir.clone(),r=I.radius*Math.sqrt(pw),dmg=I.dmg*pw,c=im.pos.clone();
 const N=new V3();if(!I.passWalls)collide(c.clone(),r,N); // which way the wall faces, before it breaks
 const nb=carveAll(c,r,.5,d,1+.3*st),n=nb+carvePieces(c,r+.4,2+st);knockProps(c,r+2+st,12+6*st,d);
 for(const e of gs.enemies)if(!e.ko&&!e.dead&&!e.held&&!e.thrown&&!(gs.T-e.ramAt<.5)&&capDist(e,c)<r){e.ramAt=gs.T;hitEnemy(e,d,c,st,dmg,up,I)}
 for(const k of gs.cars)if(!k.dead&&!k.held&&!k.thrown&&k.pos.distanceTo(c)<r+1.5){if(I.carsExplode){explodeCar(k);spend('car')}else if(!k.fly){launchCar(k,d);spend('car')}}
 if(!n)return;
 impactEvents.emit('smash',{impact:im,blocks:n});
 if(bigHeld()){heldBlast(c.clone().addScaledVector(d,1.5),false);P.vel.multiplyScalar(.6);return}
 // too slow to get through: he leaves a dent and is thrown back. Someone who came in faster keeps going, and so does a graze
 if(I.passWalls)P.thruAt=gs.T;else if(nb&&gs.T-P.thruAt<.8)P.thruAt=gs.T;else if(nb&&N.normalize().dot(d)<-.4){wallBounce(c,d,N);return}
 if(P.impCd>0)return;
 const fresh=gs.T-(P.smashAt===undefined?-9:P.smashAt)>.8;P.impCd=.14;P.smashAt=gs.T;{const v=P.vel.length();spend('wall');const lo=Math.min(v,flightPhase.threshold(1)*1.1);if(P.vel.length()<lo)P.vel.setLength(lo)} // never so slow that he gets stuck inside
 sparks(c,14+6*st,14+5*st,null,d);dust(c,2+.5*st,2);gs.shake=Math.max(gs.shake,.18+.1*st);
 if(!I.blast){impactFrame(c,0);starFlash(c,r*2.2,0xffffff,.14);sfx(st>=3?'heavy':'hit',null,.8);if(fresh)gs.hitstop=Math.max(gs.hitstop,.02+.015*st);return}
 // top speed: the hero is the bomb, and every building he goes through goes up in a cartoon fireball
 const b=I.blast.radius*Math.sqrt(pw);carveAll(c,b,.35,d,2);carvePieces(c,b+.5,8);damageArea(c,b+2,I.blast.dmg*pw);knockProps(c,b*2,30);
 fireBlast(c,.85,true);dust(c,4,3,0x3a3236);fxRing(c,d,b*2,0xffb36b,.4,.7);starFlash(c,12,0xffc48a,.2);impactFrame(c,fresh?1:0);if(fresh)gs.hitstop=Math.max(gs.hitstop,.07);
 if(I.blast.toon){const tb=b*I.blast.toon;toonBlast(c.clone().addScaledVector(d,-1),tb,fresh?34:18,{spread:.12});
  if(fresh){toonBlast(c.clone().addScaledVector(d,b*.8).addScaledVector(up,b*.3),tb*.6,10,{delay:.08});screenFlash('#ff3a1e',.35,.35)}}}
function wallBounce(c,d,N){const B=TUNE.impact.bounce,h=c.clone().addScaledVector(d,.8);
 carveAll(h,B.radius,.7,d,1.8);carvePieces(h,B.radius+.4,5);knockProps(c,B.radius+4,20,d);
 P.vel.copy(N).addScaledVector(d,-1).setLength(B.speed);P.dashDir.copy(P.vel).normalize();P.bncT=B.time;P.dashT=0;P.dashBuf=0;P.lunge=0;P.boostT=0;P.impCd=.14;P.smashAt=gs.T;
 sparks(c,30,20,null,d);dust(h,3.5,4);fxRing(c.clone(),d,6,0xffffff,.3,.7);starFlash(c,6,0xffffff,.16);impactFrame(c,0);gs.shake=Math.max(gs.shake,.45);gs.hitstop=Math.max(gs.hitstop,.06);sfx('heavy',null,.7);sfx('crumble',null,.8)}
const _te=new V3();
function hitEnemy(e,d,c,st,dmg,up,I){const big=e.type==='rival'||e.type==='boss',heavy=big||e.type==='tank'||e.type==='armor';
 sparks(c,12+5*st,14+4*st,null,d);sfx(st>=3||heavy?'heavy':'hit',null,.8);gs.shake=Math.max(gs.shake,.15+.08*st);impactFrame(c,0);
 // how fast he hits them: his speed toward them, so clipping one at the side shoves less than a head-on hit
 _te.copy(e.pos).sub(P.pos);const v0=_te.lengthSq()>1e-4?Math.max(0,P.vel.dot(_te.normalize())):P.vel.length();
 spend(big?'boss':TUNE.cost[e.type]?e.type:'soldier');
 if(e.type==='jet'){e.lastHit=c.clone();if(e.hp<=dmg)jetShatter(e,d.clone(),c);else damageEnemy(e,dmg,d,c);return}
 if(e.type==='rival'&&rivalArmored(e)){rivalKnock(e,d,c);P.vel.multiplyScalar(.6);return} // wound up for an attack: you bounce off
 if(!big&&!I.kills){ // not fast enough to kill: send them flying back, hurt but alive
  damageEnemy(e,Math.min(dmg*.2,Math.max(0,e.hp-1)),null,c);const v=v0*TUNE.impact.shove*(heavy?.45:1);
  e.vel.copy(d).addScaledVector(up,-d.dot(up)).multiplyScalar(8+v).addScaledVector(up,heavy?3:7);e.stag=heavy?.7:1.3;e.cd=Math.max(e.cd,1.2);if(e.type==='sniper'&&e.charge>0)e.charge=-1;return}
 damageEnemy(e,big?dmg*TUNE.impact.bossMul:dmg,d,c);if(e.dead||e.ko)return;
 if(e.type==='rival'){if(I.kills)rivalKnock(e,d,c,.5+.15*st);else{e.vel.addScaledVector(d,14);if(e.st==='hover'){e.st='recover';e.t=0}}return}
 e.vel.addScaledVector(d,heavy?5:13).addScaledVector(up,heavy?1:5);e.stag=heavy?.4:.8;e.cd=Math.max(e.cd,.9);if(e.type==='sniper'&&e.charge>0)e.charge=-1}

// low and fast: the hero ploughs a trench along his path and throws the dirt out to both sides
function digTrench(up){const D=TUNE.dig,k=clamp((flightPhase.intensity-D.from)/Math.max(.05,.95-D.from),0,1);
 const h=P.pos.length()-GR(P.pos)+furrowAt(P.pos),reach=D.reach*(.45+.55*k),lo=clamp(1.3*(1-h/reach),0,1); // height over the ground as it was before digging
 if(k<=0||lo<=0||waterDepth(P.pos)>.3){P.dig=null;return}
 const d=P.vel.clone().addScaledVector(up,-P.vel.dot(up));if(d.lengthSq()<1)return;d.normalize();
 if(!P.dig)P.dig=P.pos.clone().addScaledVector(d,-1);else if(P.dig.distanceToSquared(P.pos)<5)return;
 const w=(2.3+(D.width-2.3)*k)*(.75+.25*lo)*Math.sqrt(FS.impactPower),dep=(.6+(D.depth-.6)*k)*lo,side=new V3().crossVectors(d,up);
 trench(P.dig,P.pos.clone().addScaledVector(d,w*.9),w,dep);P.dig.copy(P.pos); // a little ahead too, so he flies in the trench and not into its end
 const g=P.pos.clone().setLength(GR(P.pos)+dep*.6);knockProps(g,w*2,10+10*k,d);
 for(const s of[-1,1]){for(let i=0;i<2+5*k;i++)chunk(g.clone().addScaledVector(side,s*w*rnd(.5,1)).addScaledVector(d,rnd(-1,2)),side.clone().multiplyScalar(s*rnd(4,9)*(.6+k)).addScaledVector(up,rnd(5,12)*(.6+.6*k)).addScaledVector(d,rnd(4,12)),rnd(.25,.6)*(.7+.8*k),pick(DIRT));
  if(Math.random()<.5)dust(g.clone().addScaledVector(side,s*w),1.2+2*k,1,0x6f5f58)}
 gs.shake=Math.max(gs.shake,.06+.14*k*lo);sfx('crumble',null,.25+.5*k*lo)}
const DIRT=[0x6f5f58,0x5a4a48,0x8a7a6a,0x4a3a3c];

// meeting the ground at speed. vIn: velocity along up before contact. Steep and fast is a slam (true = landed);
// shallow just skims along. What a slam does comes from the phase: crater, blast, or at the top the cataclysm
function flightGround(up,vIn){const st=flightPhase.current,G=PHASE_CONFIG[st].destruction.ground,sp=P.dashDir.dot(up);if(G==='none'||vIn>-IC.slamSpeed||sp>-.5){
  if(G!=='none'&&P.impCd<=0){P.impCd=.1;dust(P.pos.clone(),1.2+.4*st,1);sparks(P.pos.clone().addScaledVector(up,.2),6,8,null,up)}return false}
 const p=P.pos.clone().setLength(GR(P.pos)),im=makeImpact(up);
 if(G==='cataclysm')cataclysm(p,up,im);else if(G==='meteor')meteorStrike(p,.45,false);else if(G==='blast')groundBlast(p,false);
 else{crater(p,3.6,1.3);carveAll(p,3.5,.6,null,1.4);knockProps(p,9,18);damageArea(p,5,60);dust(p,3,4);sparks(p,30,16);fxRing(p.clone().addScaledVector(up,.3),up,9,0xffffff,.4,.6);impactFrame(p,0);gs.hitstop=Math.max(gs.hitstop,.05);gs.shake=Math.max(gs.shake,.5);sfx('heavy',p)}
 impactEvents.emit('groundSlam',{impact:im,pos:p});
 P.vel.copy(up).multiplyScalar(7);P.boostT=0;P.dashT=0;land(up);updStage(false);return true}

// top speed into the ground: everything around goes. A huge crater, a ring of buildings levelled, and a cluster of
// cartoon fireballs that chains outward from the middle while the world flashes red
function cataclysm(p,up,im){const C=im.cfg.crash,pw=im.power*im.scale,r=C.radius*Math.sqrt(pw);
 P.blastSafe=gs.T+C.safe; // his own wreckage (exploding cars, falling floors) does not hurt him for a moment
 meteorStrike(p,1,true,true); // its crater would stack with this one
 crater(p,r*.75,r*C.craterDepth);cracks(p,r*.6,Math.max(r,C.wave*Math.sqrt(pw))*.95,C.cracks); // the ground split open as far as the fire goes, for goodcarveAll(p,r*.7,.8,null,2.2);carvePieces(p,r*.8,12);knockProps(p,r*2.6,44);damageArea(p,r*1.3,C.dmg*pw);
 for(const k of gs.cars)if(!k.dead&&!k.fly&&k.pos.distanceTo(p)<r*1.7)explodeCar(k);
 const c=p.clone().addScaledVector(up,r*.3),F=C.fireball;
 toonBlast(c,r*F,110,{spread:.35,life:1.7});
 toonBlast(c.clone().addScaledVector(up,r*F*.85),r*F*.55,40,{delay:.2,spread:.25,life:1.6}); // the column rising out of it
 toonBlast(c.clone().addScaledVector(up,r*F*1.5),r*F*.4,24,{delay:.38,spread:.2,life:1.4});
 for(let i=0;i<C.ring;i++){const a=rndDir();a.addScaledVector(up,-a.dot(up)).normalize();const q=p.clone().addScaledVector(a,r*rnd(.8,1.7));q.setLength(GR(q)+2);
  toonBlast(q,r*rnd(.2,.34),14,{delay:.15+i*.04+rnd(0,.1),spread:.12})} // the ring of buildings around it going up one after another
 fxRing(p.clone().addScaledVector(up,.5),up,r*5.5,0xffd166,1.3,.55);fxRing(p.clone().addScaledVector(up,.8),up,r*3.4,0xff5a1f,1,.7);fxRing(c,up,r*7,0xffffff,1.6,.25);
 for(let i=0;i<40;i++)chunk(p.clone().addScaledVector(up,1),rndDir().multiplyScalar(rnd(12,30)).addScaledVector(up,rnd(16,38)),rnd(.6,1.8),pick(DIRT));
 dust(p,7,6,0x4a3a3c);
 waves.push({p:p.clone(),up:up.clone(),r:r*.7,r0:r*.7,r1:Math.max(r,C.wave*Math.sqrt(pw)),t:0,dur:C.waveTime,dmg:C.waveDmg*pw,a0:Math.random()*6.28});
 gs.camKick={t:0,d:C.camPull,hold:C.camHold,out:1.6};
 screenFlash('#ff2412',.8,1.1);gs.hitstop=Math.max(gs.hitstop,.3);gs.shake=Math.max(gs.shake,2.2);sfx('asteroid',null,1);sfx('boom',p);sfx('heavy',p)}

// the cataclysm's blast wave: a ring of fire racing out over the ground like an asteroid's, levelling what it passes.
// Every few metres it moves, fireballs go up all round it and the band it just crossed is wrecked
const waves=[],_a=new V3(),_b=new V3(),_q=new V3(),WSTEP=6,WGAP=11;
function updShockwaves(dt){for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.t+=dt;const k=Math.min(1,w.t/w.dur),r=w.r0+(w.r1-w.r0)*(1-Math.pow(1-k,1.6));
  while(w.r+WSTEP<=r||(k>=1&&w.r<w.r1-.5)){w.r=Math.min(w.r1,w.r+WSTEP);waveRing(w)}
  if(k>=1)waves.splice(i,1)}}
function waveRing(w){const p=w.p,up=w.up,f=1-(w.r-w.r0)/Math.max(1,w.r1-w.r0),n=Math.max(8,Math.round(6.2832*w.r/WGAP));
 _a.set(1,0,0);if(Math.abs(_a.dot(up))>.9)_a.set(0,0,1);_a.addScaledVector(up,-_a.dot(up)).normalize();_b.crossVectors(up,_a);
 for(let j=0;j<n;j++){const ang=w.a0+j/n*6.2832+rnd(-.5,.5)/n*6.2832,dx=Math.cos(ang),dy=Math.sin(ang);
  _q.copy(p).addScaledVector(_a,dx*w.r).addScaledVector(_b,dy*w.r);_q.setLength(GR(_q)+1);const out=_q.clone().sub(p).normalize();
  toonBlast(_q.clone().addScaledVector(_q.clone().normalize(),1.8+2.4*f),3.4+4*f,4,{spread:.15,life:.75+.35*f,up:_q.clone().normalize()});
  carveAll(_q,4.5+2*f,.6,out,1.2+1.4*f);carvePieces(_q,5,10);knockProps(_q,WGAP,26*f+10);damageArea(_q,WGAP*.7,w.dmg)}
 for(const c of gs.cars){if(c.dead||c.fly)continue;const d=c.pos.distanceTo(p);if(d<w.r+2&&d>w.r-WSTEP-2)explodeCar(c)}
 fxRing(p.clone().addScaledVector(up,.6),up,w.r*1.15,0xff8a3c,.25,.35*f+.1);if(Math.random()<.5)sfx('crumble',null,.4*f+.2)}

export {digTrench,flightGround,flightSmash,impactEvents,makeImpact,spend,updShockwaves};
