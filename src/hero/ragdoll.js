import {abCancel,abRelease,toast} from '../../game.js';
import {sfx} from '../audio/sound.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,clamp,damp,orient,pick,rnd,rndDir} from '../core/util.js';
import {hurt} from '../enemies/enemy-ragdolls.js';
import {damageArea} from '../enemies/gore.js';
import {knockPlayer} from '../enemies/rival.js';
import {burst,chunk,dust} from '../fx/debris.js';
import {fxRing,fxSphere} from '../fx/effects.js';
import {cancelGrab,dropHeld} from './grab.js';
import {hero} from './model.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {carveAll} from '../world/buildings.js';
import {launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater} from '../world/water.js';
// ---------- ragdoll: the big attacks send you tumbling, smashing through buildings and ploughing a trench when you land
const _qr=new Q4(),_rgY=new V3(0,1,0);
function ragdoll(v){if(P.ab){const A=P.ab;if(A.t/1.7>=1){const pu=P.pos.clone().normalize(),d=v.clone().normalize(),side=new V3().crossVectors(d,pu).normalize(),ang=(Math.random()<.5?-1:1)*rnd(.35,.7);
  const dd=d.applyAxisAngle(pu,ang).addScaledVector(pu,rnd(.05,.25)).normalize();abRelease(A.kind,dd);toast('Deflected!','')}else abCancel()}if(gs.HOLD&&gs.HOLD.kind!=='rival')dropHeld();if(gs.grab)cancelGrab();gs.lmb=false;P.charge=0;P.hold=0;
 P.vel.copy(v);P.rag=1;P.knockT=0;P.fly=false;P.dashT=0;P.dashHeld=false;P.ragA=0;P.ragSkid=false;P.ragD=0;P.ragT=0;P.ragFree=9;
 P.ragAx.set(rnd(-1,1),rnd(-.25,.25),rnd(-1,1)).normalize();if(P.ragAx.lengthSq()<.1)P.ragAx.set(1,0,0);
 const c=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.09);gs.shake=Math.max(gs.shake,.8);starFlash(c,9,0xffffff,.22);sfx('heavy',null,.9)}
function updRag(dt){P.ragT+=dt;P.ragFree+=dt;const up=P.pos.clone().normalize(),vr=P.vel.dot(up),tan=Math.sqrt(Math.max(0,P.vel.lengthSq()-vr*vr));
 if(!P.ragSkid)P.ragA+=dt*(7+P.vel.length()*.09);if(!P.grounded)P.vel.addScaledVector(up,-42*dt);
 if(P.ragSkid&&P.pos.length()<GR(P.pos)+1.6)ragDrag(up,dt);
 // control comes back once you have slowed down enough
 if(gs.state!=='dying'&&((P.vel.length()<11&&(P.grounded||P.ragSkid||P.ragT>.5))||P.ragT>7)){P.rag=0;P.ragSkid=false;P.land=.3;P.vel.multiplyScalar(.3);
  fxRing(P.pos.clone().addScaledVector(up,.1),up,2.5,0xffffff,.3,.4);dust(P.pos.clone(),2,2)}}
function ragSmash(up,dt){const sp=P.vel.length();if(sp<1)return;const d=P.vel.clone().divideScalar(sp),c=P.pos.clone().addScaledVector(up,P.ragSkid?.6:1.1).addScaledVector(d,.9);
 const n=carveAll(c,2.7,.7,d,1.5)+carvePieces(c,2.9,2);knockProps(c,5.5,22,d);
 for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.g.position.distanceTo(c)<3.5)launchCar(k,d);
 if(n){P.vel.multiplyScalar(Math.exp(-1.6*dt));
  if(P.ragFree>.18){ // just hit a building: slow down a bit, impact frame
   P.vel.multiplyScalar(.8);hurt(5);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.06);starFlash(c,6,0xffffff,.16);sparks(c,30,20,null,d);dust(c,3,3);gs.shake=Math.max(gs.shake,.5);sfx('hit',null,1);sfx('rip',c,.6)}
  P.ragFree=0}}
function ragGround(up,dt){const vr=P.vel.dot(up);if(vr<0)P.vel.addScaledVector(up,-vr);
 const tanV=P.vel.clone().addScaledVector(up,-P.vel.dot(up)),sp=tanV.length();
 if(!P.ragSkid){ // slam into the ground
  P.ragSkid=true;P.ragD=0;P.ragA=-1.45;const c=P.pos.clone();hurt(8);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.08);gs.shake=Math.max(gs.shake,.7);
  crater(c,4.5,2.4);carveAll(c,3,.6,null,1.2);knockProps(c,9,20);burst(c.clone().addScaledVector(up,.3),0x6f6888,16,.7,10);dust(c,4,4);fxRing(c.clone().addScaledVector(up,.2),up,7,0xffffff,.35,.5);starFlash(c.clone().addScaledVector(up,1),8,0xffffff,.18);sfx('heavy',c);
  for(let i=0;i<16;i++)chunk(c.clone().addScaledVector(up,.5),rndDir().multiplyScalar(rnd(4,10)).addScaledVector(up,rnd(6,14)),rnd(.3,.8),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
  P.vel.copy(tanV.multiplyScalar(.85));P.ragDir.copy(sp>4?tanV:P.fwd).normalize()}}
// dragged along the ground, ploughing a trench
function ragDrag(up,dt){const tanV=P.vel.clone().addScaledVector(up,-P.vel.dot(up)),sp=tanV.length();
 const ns=Math.max(0,sp-dt*(26+sp*.35));if(sp>.01)P.vel.copy(tanV).multiplyScalar(ns/sp);if(sp>4)P.ragDir.lerp(tanV.clone().normalize(),.2).normalize();
 P.ragD+=sp*dt;const c=P.pos.clone();
 if(Math.random()<.8)dust(c.clone().addScaledVector(up,.2),1.4+sp*.03,1);
 if(Math.random()<.6)chunk(c.clone().addScaledVector(up,.4),tanV.clone().normalize().multiplyScalar(-rnd(2,6)).add(rndDir().multiplyScalar(4)).addScaledVector(up,rnd(4,10)),rnd(.2,.6),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
 if(Math.random()<.5)sparks(c.clone().addScaledVector(up,.3),3,8,[0xffffff,0xffd9a8]);
 gs.shake=Math.max(gs.shake,.15+Math.min(.25,sp*.006));if(Math.random()<.08)sfx('rumble',null,.5);
 if(P.ragD>3.6&&sp>8){P.ragD=0;crater(c,2.6,1.3);knockProps(c,5,12)}}
function ragPose(up,dt){if(P.ragSkid){orient(hero.root,up,P.ragDir.clone().addScaledVector(up,-P.ragDir.dot(up)).normalize());P.ragA=damp(P.ragA,-1.45,10,dt);hero.root.rotateX(P.ragA+Math.sin(gs.T*25)*.04);hero.root.position.addScaledVector(up,.32);return}
 hero.root.quaternion.multiply(_qr.setFromAxisAngle(P.ragAx,P.ragA));const c=_rgY.set(0,1,0).applyQuaternion(hero.root.quaternion);hero.root.position.addScaledVector(up,1).addScaledVector(c,-1)}
function eballExplode(p){const up=p.clone().normalize(),hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2),d=hd.distanceTo(p);
 carveAll(p,7,.5,null,1.4);knockProps(p,14,22);damageArea(p,8,120);
 sparks(p,90,22,[0xff4fd0,0xffffff,0xc59bff]);starFlash(p,16,0xff9be8,.3);fxSphere(p,9,0xff4fd0,.45,.6);fxRing(p,up,14,0xff9be8,.5,.6);dust(p,6,6,0x8a6aa0);
 impactFrame(p,d<60?1:0);gs.shake=Math.max(gs.shake,clamp(1-d/90,0,1)*.7);sfx('heavy',p);sfx('boom',p);
 if(d<11){hurt(Math.round(30*(1-d/11))+8);knockPlayer(hd.clone().sub(p).normalize().multiplyScalar(44).addScaledVector(P.pos.clone().normalize(),16),.6)}}
export {_qr,_rgY,ragGround,ragPose,ragSmash,ragdoll,updRag};
