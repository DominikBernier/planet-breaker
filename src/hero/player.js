import {sfx} from '../audio/sound.js';
import {FLIGHT_CONFIG} from './flight-config.js';
import {G,R,SZ} from '../core/constants.js';
import {P,gs,items,keys} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {$,V3,clamp,damp,pick,rnd,rndDir} from '../core/util.js';
import {capDist} from '../enemies/enemies.js';
import {ragdollEnemy} from '../enemies/enemy-ragdolls.js';
import {fireBlast} from '../enemies/jets.js';
import {bossDie,knockSmash,rivalArmored,rivalKnock} from '../enemies/rival.js';
import {spawnBoss} from '../enemies/spawn.js';
import {burst,chunk,dust} from '../fx/debris.js';
import {fxRing,fxSphere} from '../fx/effects.js';
import {strike} from './combat.js';
import {airAt,carryRound,flyBoost,flyVelocity,updBank,updCharges,updStage} from './flight.js';
import {digTrench,flightGround,flightSmash} from './flight-impact.js';
import {bigHeld,cancelGrab,dropHeld,enemySlam,heldBlast,updGrab} from './grab.js';
import {ragGround,ragSmash,ragdoll,updRag} from './ragdoll.js';
import {LZ,abCancel} from '../powers/specials.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {overlay} from '../ui/hud.js';
import {joy} from '../ui/touch.js';
import {FIRE,fireAt,socketPoint} from '../views/fx-models.js';
import {camDir,fistGlow,hero,runSpeed,sparkV,spawnGhost} from '../views/hero.js';
import {carveAll,collide} from '../world/buildings.js';
import {explodeCar,launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR,hAt} from '../world/terrain.js';
import {crater,splash,wake,waterR} from '../world/water.js';
import {flightPhase} from './flight-phase.js';
// ---------- player
const _nA=new V3();
function updPlayer(dt){
 if(P.intro){updIntro(dt);return}
 let up=P.pos.clone().normalize();
 {const alt=P.pos.length()-R;if(alt>190)P.wasSpace=true;const diving=P.wasSpace&&P.fly&&P.vel.length()>=60&&P.dashDir.dot(up)<-.45&&alt<230;
  P.heat=clamp((P.heat||0)+(diving?dt*.7:-dt*1.6),0,1);  const glow=P.heat*airAt(P.pos);fireAt(FIRE,P.pos.clone().addScaledVector(up,SZ),P.vel,glow);if(glow>.1){heatTrail(P.pos.clone().addScaledVector(up,SZ),P.vel,glow,1.2);if(Math.random()<.1)sfx('rumble',null,.4*P.heat)}if(!P.fly&&P.grounded)P.wasSpace=false}P.fwd.addScaledVector(up,-P.fwd.dot(up)).normalize();
 if(gs.yaw){P.fwd.applyAxisAngle(up,-gs.yaw);gs.yaw=0}
 const right=new V3().crossVectors(P.fwd,up).normalize(),wish=new V3();
 if(keys.KeyW)wish.add(P.fwd);if(keys.KeyS)wish.sub(P.fwd);if(keys.KeyD)wish.add(right);if(keys.KeyA)wish.sub(right);
 if(joy.x||joy.y)wish.addScaledVector(P.fwd,-joy.y).addScaledVector(right,joy.x);
 if(wish.lengthSq()>1)wish.normalize();P.wish.copy(wish);
 P.dashT-=dt;P.cd-=dt;P.punchT+=dt;P.comboT=(P.comboT||0)-dt;P.lgT=Math.max(0,(P.lgT||0)-dt);if(P.finT>0){P.finT-=dt;if(P.finT<=0){if(!P.rag&&!gs.grab)strike(0,P.finC===undefined?3:P.finC)}}P.heavyT+=dt;P.spaceT+=dt;P.throwT+=dt;P.impCd-=dt;
 {const was=P.ccd||0;P.ccd=Math.max(0,was-dt);if(was>0&&P.ccd<=0){const fp=socketPoint(hero.sockets.fistR);fxSphere(fp,.9,0xffb36b,.35,.7);sparks(fp,12,5,[0xffd166,0xffb36b,0xfff1a8]);sfx('pickup',null,.35)}
  fistGlow(P.ccd<=0&&gs.state==='play')}if(gs.lmb&&!gs.HOLD&&P.ccd<=0){P.hold+=dt;P.charge=clamp((P.hold-TUNE.punch.chargeStart)/TUNE.punch.chargeTime,0,1)}else P.charge=0;
 updGrab(dt);P.jolt=Math.max(0,(P.jolt||0)-dt);
 if(gs.grab){wish.set(0,0,0);P.wish.set(0,0,0)}
 if(!P.fly&&!gs.grab&&!P.rag&&keys.Space&&!P.grounded&&P.spaceT>TUNE.move.flyDelay)startFly(up);
 updCharges(dt);P.dashBuf-=dt;P.bncT-=dt;if(P.dashBuf>0&&P.dashT<=0)startDash();
 const dashing=P.dashT>0;if(dashing)P.dashTot+=dt;P.knockT-=dt;if(P.rag)updRag(dt);const knocked=P.knockT>0||P.rag>0;
 if(P.fly){P.flyT+=dt;
  const cd=camDir(),w3=new V3();if(keys.KeyW)w3.add(cd);if(keys.KeyS)w3.sub(cd);if(keys.KeyD)w3.add(right);if(keys.KeyA)w3.sub(right);
  if(keys.Space&&P.flyT>.25)w3.add(up);if(keys.KeyC)w3.sub(up);if(joy.x||joy.y)w3.addScaledVector(cd,-joy.y).addScaledVector(right,joy.x);if(gs.grab)w3.set(0,0,0);if(w3.lengthSq()>1)w3.normalize();P.wish3.copy(w3);
  if(P.bncT>0&&!knocked)P.vel.multiplyScalar(Math.exp(-3*dt)); // thrown back by a wall
  else if(!knocked)flyVelocity(dt,w3,!keys.Space&&!keys.KeyC&&w3.dot(cd)<-.3);else P.vel.multiplyScalar(Math.exp(-1.2*dt));
  if(P.lgT>0&&!dashing&&!knocked){const k=P.lgT/P.lgT0,v=P.lgV*k,cur=P.vel.dot(P.lgD);if(cur<v)P.vel.addScaledVector(P.lgD,v-cur)}
  P.pos.addScaledVector(P.vel,dt);if(knocked)P.lunge=0;if(P.lunge>0){P.pos.addScaledVector(P.vel,FLIGHT_CONFIG.boost.lunge*P.lunge*P.lunge*dt/Math.max(1,P.vel.length()));P.lunge=Math.max(0,P.lunge-dt/FLIGHT_CONFIG.boost.lungeFade)}carryRound(up);if(P.pos.length()>R+520)P.pos.setLength(R+520);
 }else{P.lunge=0;
  const vr=P.vel.dot(up),tan=P.vel.clone().addScaledVector(up,-vr);
  if(dashing){P.dashDir.addScaledVector(up,-P.dashDir.dot(up)).normalize();tan.copy(P.dashDir).multiplyScalar(TUNE.dash.speed)}
  else if(!knocked){const fast=tan.length()>runSpeed()*1.2&&!P.ab; // faster than he can run: slide or sail on instead of stopping dead
   tan.lerp(wish.clone().multiplyScalar(runSpeed()*(P.ab?.15:1)*(P.wade||1)),1-Math.exp(-(P.grounded?fast?5:TUNE.move.groundAccel:fast?.8:TUNE.move.airAccel)*dt))}
  if(P.lgT>0&&!dashing&&!knocked){const k=P.lgT/P.lgT0,v=P.lgV*k,cur=tan.dot(P.lgD);if(cur<v)tan.addScaledVector(P.lgD,v-cur)}
  P.vel.copy(tan).addScaledVector(up,vr-G*dt);P.pos.addScaledVector(P.vel,dt)}
 up=P.pos.clone().normalize();updStage(P.fly&&!knocked);updBank(dt);const ram=!knocked&&(flightPhase.current>=1||(P.fly&&dashing)),was=P.grounded,vIn=P.vel.dot(up);P.grounded=false;
 // flying only ends on the ground: by sinking onto it with C, or by hitting it hard. Skimming or hovering over it doesn't
 const hard=knocked||(vIn<-12&&vIn<-.5*P.vel.length()),setDown=P.fly&&P.flyT>.3&&!keys.Space&&(hard||(keys.KeyC&&flightPhase.current<2));
 const wR=waterR(P.pos),wDp=wR?wR-R-hAt(P.pos):0,body=wR?wR-P.pos.length():-9;
 {const inW=body>.2;if(inW&&!P.wet){const vi=-vIn;if(vi>7||P.vel.length()>18)splash(P.pos.clone(),clamp(Math.max(vi,P.vel.length()*.5)/18,.4,2.2))}P.wet=inW;
  P.wade=1-.45*clamp(wDp/(1.6*SZ),0,1)*(inW?1:0);P.swim=inW&&wDp>1.6*SZ&&!P.fly;
  const sp=P.vel.length();if(wR&&P.pos.length()<wR+3.5&&sp>(P.fly?16:3)){P.wkT=(P.wkT||0)-dt;if(P.wkT<=0){P.wkT=P.fly?.03:.09;wake(P.pos.clone(),P.vel.clone(),clamp(sp/22,.4,2))}}}
 const gR=Math.max(GR(P.pos),wR&&!P.fly&&!P.rag?wR-1.35*SZ:0);if(P.pos.length()<gR){P.pos.setLength(gR);const v=P.vel.dot(up);if(v<0)P.vel.addScaledVector(up,-v);P.grounded=true;if(P.heat>.35&&P.fly){const k=P.heat;P.heat=0;P.wasSpace=false;fireAt(FIRE,null,null,0);meteorStrike(P.pos.clone(),k,false);P.vel.copy(up).multiplyScalar(10);P.dashT=0;land(up);return}
 if((dashing||ram)&&gs.HOLD&&gs.HOLD.kind==='enemy'&&P.dashDir.dot(up)<-.15){enemySlam(P.pos.clone());return}if((dashing||ram)&&bigHeld()&&P.dashDir.dot(up)<-.15){heldBlast(P.pos.clone(),true);P.vel.copy(up).multiplyScalar(8);if(P.fly)land(up);return}if(ram&&flightGround(up,vIn))return;if(setDown)land(up)}
 if(ram&&flightPhase.current>=1)digTrench(up);else P.dig=null;
 if(ram)flightSmash(up);
 else if(dashing)dashSmash(up);
 else if(P.rag)ragSmash(up,dt);
 else if(knocked)knockSmash(up);
 else for(const h of[.5*SZ,1.45*SZ]){const c=P.pos.clone().addScaledVector(up,h),b0=c.clone();_nA.set(0,0,0);
  if(collide(c,.48*SZ,_nA)){P.pos.add(c.sub(b0));_nA.normalize();const vn=P.vel.dot(_nA);if(vn<0)P.vel.addScaledVector(_nA,-vn);
   if(_nA.dot(up)>.6){P.grounded=true;if(setDown&&P.vel.dot(up)<.5)land(up)}}}
 if(P.fly)P.grounded=false;
 if(P.rag&&P.grounded)ragGround(up,dt);
 if(P.grounded&&knocked&&!P.rag&&!was&&vIn<-14){hurt(8);P.knockT=0;burst(P.pos.clone(),0x6f6888,10,.5,8);dust(P.pos.clone(),2.5,2);gs.shake=Math.max(gs.shake,.35)}
 P.airT=P.grounded?0:P.airT+dt;
 if(P.grounded&&!P.rag){if(!was&&vIn<-11){P.land=.2;burst(P.pos.clone().addScaledVector(up,.2),0xbbb4a8,5,.25,4);fxRing(P.pos.clone().addScaledVector(up,.1),up,2.2,0xffffff,.3,.3)}}
 if(dashing){P.ghostT-=dt;if(P.ghostT<=0){spawnGhost();P.ghostT=P.fly?.04:.06}}}
// opening dive: from the hero's spot in space straight down onto the planet, ending in a superhero landing
const INTRO_TO=new V3(0,1,0);
function heatTrail(p,v,k,sz){for(let i=0;i<1+k*3;i++)sparkV(p.clone().add(rndDir().multiplyScalar(sz*rnd(.4,1))),v.clone().multiplyScalar(-rnd(.1,.3)).add(rndDir().multiplyScalar(4)),pick([0xff7a2e,0xffd166,0xff5a1f]),rnd(.3,.6));if(Math.random()<k*.6)dust(p.clone().addScaledVector(v.clone().normalize(),-sz*1.5),sz*.6,1,0x5a4a48)}
function meteorStrike(p,k,big,noCrater){const up=p.clone().normalize(),r=(big?12:9)*(.6+.6*k);if(!noCrater)crater(p,r,r*.45);carveAll(p,r*.8,.8,null,2);carvePieces(p,r*.9,10);knockProps(p,r*2.2,34);
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(p)<r*1.8)explodeCar(c);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&capDist(o,p)<r*1.6){if(o.type==='rival'){o.hp-=Math.round(180*k);o.flash=.2;if(o.hp<=0)bossDie(o);else if(o.st==='dazed')ragdollEnemy(o,o.pos.clone().sub(p).normalize(),o.pos.clone(),true);else rivalKnock(o,o.pos.clone().sub(p).normalize(),o.pos.clone(),1.4,true)}else{ragdollEnemy(o,o.pos.clone().sub(p).normalize().addScaledVector(up,.3),o.pos.clone(),true);if(o.rg)o.rg.shock=1}}
 const c=p.clone().addScaledVector(up,1.5);impactFrame(c,1);gs.hitstop=.2;gs.shake=1.4;fxRing(p.clone().addScaledVector(up,.4),up,r*3.4,0xffb36b,.8,.7);fxRing(p.clone().addScaledVector(up,.6),up,r*2,0xff7a2e,.6,.6);fxRing(c,up,r*4.5,0xffd166,1,.3);
 fireBlast(c,1.4+k);for(let i=0;i<5;i++)fireBlast(p.clone().add(rndDir().multiplyScalar(r*.7)).setLength(GR(p)+2),.5+.3*k);
 sparks(c,200,40,[0xffd166,0xff7a2e,0xffe0a0]);burst(p.clone().addScaledVector(up,.3),0x6a5a50,50,1,20);dust(p,r*1.2,12,0x5a4a48);
 for(let i=0;i<60;i++)chunk(p.clone().addScaledVector(up,.8),rndDir().multiplyScalar(rnd(8,20)).addScaledVector(up,rnd(10,26)),rnd(.4,1.2),pick([0x6f5f58,0x5a4a68,0x8a7a6a,0x3a3236]));
 sfx('heavy',p);sfx('boom',p);sfx('rumble',p,1)}
function updIntro(dt){const I=P.intro;I.t+=dt;const up=P.pos.clone().normalize(),tgt=INTRO_TO.clone().multiplyScalar(GR(INTRO_TO.clone().multiplyScalar(R)));
 const to=tgt.clone().sub(P.pos),dist=to.length();to.divideScalar(dist||1);I.to=to.clone();
 const turn=Math.min(1,I.t/.45),spd=I.t<.45?4:Math.min(230,30+(I.t-.45)*190);
 P.vel.copy(to).multiplyScalar(spd);P.pos.addScaledVector(P.vel,dt);P.fly=true;
 const tan=to.clone().addScaledVector(up,-to.dot(up));if(tan.lengthSq()>1e-4)P.fwd.lerp(tan.normalize(),1-Math.exp(-6*dt)).normalize();
 const below=Math.atan2(-to.dot(up),Math.max(.001,Math.sqrt(Math.max(0,1-to.dot(up)**2))));I.hx=-(Math.PI/2+below)*turn;
 gs.pitch=damp(gs.pitch,-1.05,3,dt);
 if(I.t>.45){P.ghostT=(P.ghostT||0)-dt;if(P.ghostT<=0){spawnGhost();P.ghostT=.035}if(Math.random()<.5)sparkV(P.pos.clone().add(rndDir().multiplyScalar(2)),P.vel.clone().multiplyScalar(-.25),pick([0xffffff,0x9ff7ff,0xffd9a8]),.3);
  const alt=P.pos.length()-R;if(alt<120&&!I.fire){I.fire=1;fxRing(P.pos.clone(),to,6,0xffffff,.4,.6);sfx('whoosh')}if(alt<120)gs.shake=Math.max(gs.shake,.15)}
 if(I.t<.05&&!I.snd){I.snd=1;sfx('charged',null,.6);fxRing(P.pos.clone(),to,4,0xffffff,.35,.6)}
 if(P.pos.length()<=GR(P.pos)+.2||dist<spd*dt){ // superhero landing
  P.pos.copy(tgt);const u=tgt.clone().normalize();P.intro=null;P.fly=false;P.vel.set(0,0,0);P.land=.25;P.grounded=true;gs.pitch=-.35;
  crater(tgt,6,2);carveAll(tgt,5,.6,null,1.4);knockProps(tgt,16,24);for(const k of gs.cars)if(!k.dead&&!k.fly&&k.pos.distanceTo(tgt)<14)launchCar(k,k.pos.clone().sub(tgt).normalize());
  impactFrame(tgt.clone().addScaledVector(u,1),1);gs.hitstop=.12;gs.shake=1;starFlash(tgt.clone().addScaledVector(u,1),14,0xffffff,.25);fxRing(tgt.clone().addScaledVector(u,.3),u,16,0xffffff,.5,.6);fxRing(tgt.clone().addScaledVector(u,.3),u,9,0x9ff7ff,.35,.7);
  burst(tgt.clone().addScaledVector(u,.3),0x8a7a6a,24,.8,14);dust(tgt,6,6);sparks(tgt.clone().addScaledVector(u,.5),60,24);sfx('heavy',tgt);sfx('boom',tgt);
  for(let i=0;i<26;i++)chunk(tgt.clone().addScaledVector(u,.6),rndDir().multiplyScalar(rnd(6,14)).addScaledVector(u,rnd(8,18)),rnd(.3,.9),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
  if(P.introBoss){P.introBoss=false;setTimeout(()=>{if(!gs.boss&&!gs.bossDone)spawnBoss()},600)}}}
// Space: jump from the ground, fly from the air. Just after stepping off an edge it still counts as the ground
function pressSpace(){if(gs.grab||P.rag||P.intro)return;P.spaceT=0;if(P.fly)return;const up=P.pos.clone().normalize();
 if(P.grounded||P.airT<.12){P.vel.addScaledVector(up,TUNE.move.jump-P.vel.dot(up));P.grounded=false;P.airT=9}else startFly(up)}
function startFly(up){P.fly=true;P.flyT=0;P.vel.addScaledVector(up,5-.6*P.vel.dot(up));fxRing(P.pos.clone(),up,3.5,0xffffff,.35,.5);dust(P.pos.clone(),2,2);sfx('whoosh')}
function land(up){P.fly=false;fxRing(P.pos.clone().addScaledVector(up,.1),up,2.5,0xffffff,.3,.3)}
function startDash(){if(gs.state!=='play'||P.rag||P.intro)return;if(P.charges<1){P.dashNo++;P.dashBuf=0;sfx('whiff',null,.8);return}if(P.dashT>0){P.dashBuf=.35;return}P.charges--;P.dashBuf=0; // pressed during a dash: the next one follows on
 const d=P.fly?(P.wish3.lengthSq()?P.wish3.clone():camDir()):(P.wish.lengthSq()?P.wish.clone():P.fwd.clone());
 P.dashDir.copy(d).normalize();P.dashId=(P.dashId||0)+1;P.dashT=TUNE.dash.time;P.dashTot=0;P.lunge=P.fly?1:0;P.ghostT=0;if(P.fly)flyBoost(P.dashDir);
 {const u=P.pos.clone().normalize(),f=P.dashDir.clone().addScaledVector(u,-P.dashDir.dot(u));if(f.lengthSq()>.1)P.face.copy(f.normalize())}
 // kick-off: shock rings left behind, a flash, and a jet of sparks out of the back
 const c=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2*SZ),k=P.fly?1:.6;
 fxRing(c.clone(),P.dashDir,7*k,0x9ff7ff,.4,.85);fxRing(c.clone().addScaledVector(P.dashDir,2.5*k),P.dashDir,4.5*k,0xffffff,.3,.8);starFlash(c.clone().addScaledVector(P.dashDir,-1),7*k,0x9ff7ff,.2);
 for(let i=0;i<26*k;i++)sparkV(c.clone().add(rndDir().multiplyScalar(.7)),P.dashDir.clone().multiplyScalar(-rnd(8,34)).add(rndDir().multiplyScalar(7)),pick([0x9ff7ff,0xffffff,0x7ff5e9]),rnd(.2,.45));
 gs.shake=Math.max(gs.shake,.28*k);sfx('dash')}
// which way his body faces: where he is going, or where you aim while he is fighting, grabbing or using a power
function updFace(dt){const up=P.pos.clone().normalize(),tan=v=>v.addScaledVector(up,-v.dot(up));
 const busy=gs.state!=='play'||P.intro||P.rag||gs.lmb||P.punchT<.45||P.finT>0||P.throwT<.3||gs.grab||P.ab||LZ||gs.PB||P.abT<.35||(gs.HOLD&&gs.HOLD.kind==='rival');
 P.aimT=busy?.45:P.aimT-dt;tan(P.face);if(P.face.lengthSq()<1e-4)P.face.copy(P.fwd);P.face.normalize();
 if(gs.state!=='play'||P.intro||P.rag){P.face.copy(P.fwd);return}
 const aim=P.aimT>0,d=aim?P.fwd.clone():P.dashT>0?tan(P.dashDir.clone()):P.fly?tan(P.vel.clone()).multiplyScalar(.3):P.wish.clone();
 if(P.bncT>0||d.lengthSq()<(aim?0:.2))return; // standing still or going straight up: keep facing the same way
 d.normalize();const a=Math.atan2(_nA.crossVectors(P.face,d).dot(up),P.face.dot(d)),r=aim?28:11;P.face.applyAxisAngle(up,a*(1-Math.exp(-r*dt))).normalize()}
// dashing on the ground carves a tunnel through anything in the way and keeps you going until you are out
function dashSmash(up){
 const r=2.3,c=P.pos.clone().addScaledVector(up,1.2*SZ).addScaledVector(P.dashDir,.9);
 const n=carveAll(c,r,.6,P.dashDir,1.5)+carvePieces(c,r+.4,3);knockProps(c,r+3,20,P.dashDir);
 for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&e.dashId!==P.dashId&&capDist(e,c)<r){e.dashId=P.dashId;const u2=e.pos.clone().normalize();e.flash=.15;sparks(c.clone(),10,10,null,P.dashDir);
  if(e.type==='rival'){if(!rivalArmored(e)){e.vel.addScaledVector(P.dashDir,14);if(e.st==='hover'){e.st='recover';e.t=0}}}else{const hv=e.type==='tank'||e.type==='armor';e.vel.addScaledVector(P.dashDir,hv?5:13).addScaledVector(u2,hv?1:5);e.stag=hv?.4:.8;e.cd=Math.max(e.cd,.9);if(e.type==='sniper'&&e.charge>0)e.charge=-1}}
 for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.pos.distanceTo(c)<r+1.5)launchCar(k,P.dashDir);
 if(n&&bigHeld()){heldBlast(c.clone().addScaledVector(P.dashDir,1.5),false);return}
 if(n){if(P.dashT<.09&&P.dashTot<3)P.dashT=.09;
  if(P.impCd<=0){P.impCd=.14;impactFrame(c,0);starFlash(c,r*2.2,0xffffff,.14);sparks(c,26,18,null,P.dashDir);dust(c,2.5,2);gs.shake=Math.max(gs.shake,.3);gs.hitstop=Math.max(gs.hitstop,.03);sfx('hit',null,.8)}}}

// ---------- taking damage and dying
function hurt(d){if(gs.state!=='play')return;P.hp-=d;sfx('hurt',null,.6);gs.shake=Math.max(gs.shake,.2);$('hurt').style.opacity=.7;setTimeout(()=>$('hurt').style.opacity=0,110);
 if(P.hp<=0){P.hp=0;gs.state='dying';dieT=0;dieAt=performance.now();gs.HOLD&&gs.HOLD.kind!=='rival'&&dropHeld();if(gs.grab)cancelGrab();abCancel();
  if(!P.rag){const pu=P.pos.clone().normalize();let d=P.vel.clone().addScaledVector(pu,-P.vel.dot(pu));if(d.lengthSq()<1)d=P.fwd.clone().negate();d.normalize();ragdoll(d.multiplyScalar(26).addScaledVector(pu,12))}
  $('death').classList.add('on');sfx('heavy',null,1);return}}
let dieT=0,dieAt=0;
function showDeath(){gs.state='dead';if(document.exitPointerLock)document.exitPointerLock();{
  overlay('Run over',`You razed ${gs.destroyed} buildings and picked up ${Object.values(items).reduce((a,b)=>a+b,0)} items.`,'Try again',false)}}
export {_nA,dieAt,heatTrail,hurt,land,meteorStrike,pressSpace,showDeath,startDash,updFace,updPlayer};
