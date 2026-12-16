import {sfx} from '../audio/sound.js';
import {ITEMS,SZ} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {$,TOUCH,V3,basis,clamp,damp,perp,pick,rnd,rndDir} from '../core/util.js';
import {capDist,damageArea,damageEnemy} from './enemies.js';
import {ragdollEnemy} from './enemy-ragdolls.js';
import {burst,chunk,dust,shockPuff} from '../fx/debris.js';
import {BALLC,BEAMC,atmoTarget,converge,fxBeam,fxRing,fxSphere} from '../fx/effects.js';
import {_nA,hurt} from '../hero/player.js';
import {ragdoll} from '../hero/ragdoll.js';
import {grant} from '../powers/items.js';
import {impactFrame,postU,sparks,starFlash} from '../render/look.js';
import {toast,updateObj} from '../ui/hud.js';
import {RIVALBEAM,beamFadeView,beamView,makeBeamFx,makeFistFlame,makeNova,makeRivalBall,makeRivalOrb,novaView,placeFx,poseEnemy,relaunch,removeBeamFx,removeModel,socketWorld,spinRing} from '../views/fx-models.js';
import {sparkV} from '../views/hero.js';
import {carveAll,collide} from '../world/buildings.js';
import {explodeCar,launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater} from '../world/water.js';
// ---------- the Rival: a superpowered being like you. Rams through the city, hurls energy balls, can be grabbed and smashed through buildings
const RIVAL_HP=2600;
function rivalWindup(e,up){e.st='windup';e.t=0;e.ramDir=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2*SZ).addScaledVector(P.vel,.25).sub(e.pos).normalize();sfx('charged',e.pos)}
function updRival(e,dt){
 const m=e.m,s=e.d.s,up=e.pos.clone().normalize(),pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.2*SZ),to=chest.clone().sub(e.pos),dist=to.length();
 e.t+=dt;if(e.dz===undefined)e.dz=0;{const th=[.75,.5,.25];let hit=false;while(e.dz<3&&e.hp/e.max<th[e.dz]){e.dz++;hit=true}if(hit&&e.st!=='dazed')startDaze(e)}
 e.flash-=dt;if(e.st!=='pcharge'&&e.st!=='pdash')m.glow(e.flash>0?.7:e.st==='windup'?.5+.4*Math.sin(gs.T*40):0,e.flash>0?.7:0,e.flash>0?.7:e.st==='windup'?.1:0);
 let face=to.clone().addScaledVector(up,-to.dot(up));
 if(e.st==='hover'){e.orb+=dt*.5;const side=perp(pu).applyAxisAngle(pu,e.orb),target=P.pos.clone().addScaledVector(side,17).addScaledVector(pu,5);target.setLength(Math.max(target.length(),GR(target)+3));
  e.vel.lerp(target.sub(e.pos).multiplyScalar(1.6).clampLength(0,22),1-Math.exp(-3*dt));e.pos.addScaledVector(e.vel,dt);
  e.ramT-=dt;e.ballT-=dt;e.beamT-=dt;e.punchT=(e.punchT===undefined?6:e.punchT)-dt;
  if(e.punchT<=0&&dist<34){e.st='pcharge';e.t=0;e.punchT=rnd(8,11);e.ramT=Math.max(e.ramT,2.5);sfx('charged',e.pos,.7)}
  else if(e.ramT<=0&&dist<60){rivalWindup(e,up);e.ramT=rnd(4,6)}
  else if(e.beamT<=0&&dist<100){e.st='beamcharge';e.t=0;e.beamT=rnd(11,15);e.ballT=Math.max(e.ballT,4);e.orbB=makeRivalOrb();sfx('charged',e.pos)}
  else if(e.ballT<=0&&dist<80){e.st='charge';e.t=0;e.ballT=rnd(6.5,8.5);
   e.ball=makeRivalBall();sfx('charged',e.pos)}}
 else if(e.st==='windup'){e.vel.multiplyScalar(Math.exp(-6*dt));e.pos.addScaledVector(e.vel,dt);face=e.ramDir.clone().addScaledVector(up,-e.ramDir.dot(up));
  if(Math.random()<.6)sparkV(e.pos.clone().addScaledVector(up,1.2*s).add(rndDir().multiplyScalar(1.6)),rndDir().multiplyScalar(-3),0xff3355,.25);
  if(e.t>.75){e.st='ram';e.t=0;fxRing(e.pos.clone().addScaledVector(up,1.2*s),e.ramDir,4.5,0xff3355,.3,.7);sfx('whoosh',e.pos)}}
 else if(e.st==='ram'){e.vel.copy(e.ramDir).multiplyScalar(60);e.pos.addScaledVector(e.vel,dt);face=e.ramDir.clone().addScaledVector(up,-e.ramDir.dot(up));
  const c=e.pos.clone().addScaledVector(up,1.2*s);const n=carveAll(c,3.6,.6,e.ramDir,1.5);knockProps(c,5,20,e.ramDir);
  if(n&&e.icd<=0){e.icd=.15;sparks(c,20,16,null,e.ramDir);dust(c,2.5,2);gs.shake=Math.max(gs.shake,clamp(1-dist/60,0,1)*.3);sfx('hit',c,.7)}e.icd-=dt;
  for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.pos.distanceTo(c)<4)launchCar(k,e.ramDir);
  if(c.distanceTo(chest)<3.4&&!e.hitP){e.hitP=1;hurt(22);knockPlayer(e.ramDir.clone().multiplyScalar(52).addScaledVector(pu,12),.75);impactFrame(chest,1);gs.hitstop=.1;starFlash(chest,5,0xff3355,.2)}
  if(e.t>1.1){e.st='recover';e.t=0;e.hitP=0}}
 else if(e.st==='recover'){e.vel.multiplyScalar(Math.exp(-3*dt));e.pos.addScaledVector(e.vel,dt);if(e.t>.7){e.st='hover';e.t=0}}
 else if(e.st==='charge'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);const CT=2.4,q=Math.min(1,e.t/CT),sz=.5+4*q;
  {const fd0=face.clone().normalize();e.ballPos=(e.ballPos||new V3()).copy(e.pos).addScaledVector(up,1.55*s).addScaledVector(fd0,.75*s+sz*.95)}placeFx(e.ball,e.ballPos,sz*(1+.08*Math.sin(gs.T*30)));spinRing(e.ball,dt*(2+6*q));
  gs.atmo=Math.max(gs.atmo,q);rumble(.05+.18*q);
  // energy pulled in from far around him, crackling lightning on the ball
  const bp=e.ballPos;atmoTarget.setRGB(.85,.1,.45);converge(bp,3+Math.round(q*8),12,34,BALLC,.12+q*.075);for(let i=0;i<3+q*6;i++){const src=bp.clone().add(rndDir().multiplyScalar(rnd(10,22)));sparkV(src,bp.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(BALLC),.45)}
  if(Math.random()<.35+q*.5)fxBeam(bp,bp.clone().add(rndDir().multiplyScalar(sz*rnd(1.2,2.2))),pick([0xffffff,0xff9be8]),.08+.06*q,.07,.95);
  if(Math.random()<.08)dust(bp.clone().add(rndDir().multiplyScalar(sz*2.5)),2,1,0xd8a8e8);
  if(e.t>CT){e.st='hover';e.t=0;const lead=chest.clone().addScaledVector(P.vel,.3),v=lead.sub(bp).normalize().multiplyScalar(64);
   const g=e.ball;relaunch(g,bp);gs.projs.push({pos:bp,m:g,v,life:6,kind:'e',dmg:TUNE.enemyDmg.rivalBall,t:0});e.ball=null;e.ballPos=null;sfx('whoosh',bp);sfx('heavy',bp,.5);fxRing(bp,v.clone().normalize(),sz*2.2,0xff9be8,.3,.8)}}
 else if(e.st==='knock'){e.vel.addScaledVector(up,-36*dt).multiplyScalar(Math.exp(-1.1*dt));e.pos.addScaledVector(e.vel,dt);e.icd-=dt;const kd=e.vel.clone().normalize(),c=e.pos.clone().addScaledVector(up,1.2*s);
  const n=carveAll(c,3.2,.7,kd,1.5)+carvePieces(c,3.4,2);knockProps(c,6,20,kd);
  if(n&&e.icd<=0){e.icd=.25;e.hp-=55;e.flash=.15;e.vel.multiplyScalar(.85);impactFrame(c,0);starFlash(c,6,0xffffff,.14);sparks(c,28,16,null,kd);dust(c,3,2);gs.shake=Math.max(gs.shake,.4);gs.hitstop=Math.max(gs.hitstop,.05);sfx('hit',c)}
  if(!e.kg&&e.pos.length()<GR(e.pos)+.4&&e.vel.dot(up)<-2){e.kg=1;e.hp-=45;e.flash=.15;const gp=e.pos.clone().setLength(GR(e.pos));crater(gp,3.6,1.5);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.07);gs.shake=Math.max(gs.shake,.5);burst(gp.clone().addScaledVector(up,.3),0x6f6888,12,.6,9);dust(gp,3,3);fxRing(gp.clone().addScaledVector(up,.2),up,8,0xffffff,.35,.5);sfx('heavy',gp,.7);e.vel.multiplyScalar(.5)}
  if(e.hp<=0){bossDie(e);return}
  if(e.t>.8*Math.max(1,e.vel.length()/70)||e.vel.length()<5){e.st='recover';e.t=.35}}
 else if(e.st==='dazed'){e.vel.multiplyScalar(Math.exp(-5*dt));e.pos.addScaledVector(e.vel,dt).addScaledVector(up,Math.sin(gs.T*2)*.35*dt);
  const hd=e.pos.clone().addScaledVector(up,2.95*s),sd=perp(up);for(let i=0;i<2;i++){const a=gs.T*5+i*Math.PI;const q=hd.clone().addScaledVector(sd.clone().applyAxisAngle(up,a),.9);sparkV(q,sd.clone().applyAxisAngle(up,a+1.57).multiplyScalar(4),pick([0xffe066,0xffffff,0x9ff7ff]),.25)}
  if(Math.random()<.04)starFlash(hd.clone().add(rndDir().multiplyScalar(.8)),1.4,0xffe066,.2);
  if(e.t>6.5){e.st='hover';e.t=0;e.ramT=Math.max(e.ramT,1.5);fxRing(e.pos.clone().addScaledVector(up,1.5*s),up,5,0xff3355,.3,.6);toast('He shook it off','')}}
 else if(e.st==='pcharge'){e.vel.multiplyScalar(Math.exp(-5*dt));e.pos.addScaledVector(e.vel,dt);const PT=1.15,q=Math.min(1,e.t/PT);
  if(!e.pfx)e.pfx=makeFistFlame();
  const fp=socketWorld(m,m.sockets.fistR);placeFx(e.pfx,fp,(.35+.7*q)*(1+.15*Math.sin(gs.T*40)));
  m.glow(.22+.3*q*(Math.sin(gs.T*30)*.5+.5),.1+.12*q,0);if(Math.random()<.5+q*.4)sparkV(fp.clone().add(rndDir().multiplyScalar(rnd(3,7))),rndDir().multiplyScalar(-6),pick([0xffb020,0xffe08a,0xff7a2e]),.3);
  if(Math.random()<.35)converge(fp,1,5,12,[0xffb020,0xffe08a,0xff7a2e],.1+.05*q);if(e.t>PT){e.st='pdash';e.t=0;e.pdir=to.clone().normalize();e.hitP=0;sfx('whoosh',e.pos);fxRing(e.pos.clone().addScaledVector(up,1.5*s),e.pdir,5,0xffb020,.3,.7)}}
 else if(e.st==='pdash'){const want=to.clone().normalize();e.pdir.lerp(want,1-Math.exp(-2.2*dt)).normalize();e.vel.copy(e.pdir).multiplyScalar(56);e.pos.addScaledVector(e.vel,dt);face=e.pdir.clone().addScaledVector(up,-e.pdir.dot(up));
  const fp=socketWorld(m,m.sockets.fistR);if(e.pfx)placeFx(e.pfx,fp);m.glow(.5,.24,0);
  const c=e.pos.clone().addScaledVector(up,1.4*s);const n=carveAll(c,3,.6,e.pdir,1.4);knockProps(c,5,18,e.pdir);if(n&&e.icd<=0){e.icd=.15;sparks(c,16,14,[0xffb020,0xffffff],e.pdir);dust(c,2,2)}e.icd-=dt;
  if(Math.random()<.8)sparkV(fp.clone(),e.pdir.clone().multiplyScalar(-14).add(rndDir().multiplyScalar(4)),pick([0xffb020,0xffe08a]),.3);
  if(!e.hitP&&(fp.distanceTo(chest)<3.2||c.distanceTo(chest)<3.4)){e.hitP=1;hurt(30);if(gs.state==='play'&&!P.rag){const kd=e.pdir.clone().addScaledVector(pu,-e.pdir.dot(pu)).normalize();ragdoll(kd.multiplyScalar(85).addScaledVector(pu,18))}
   impactFrame(chest,1);gs.hitstop=Math.max(gs.hitstop,.15);gs.shake=Math.max(gs.shake,.9);starFlash(chest,10,0xffb020,.25);sparks(chest,60,24,[0xffb020,0xffe08a,0xffffff]);sfx('heavy',chest);e.t=Math.max(e.t,1.25)}
  if(e.t>1.45){e.st='recover';e.t=0;pfxOff(e)}}
 else if(e.st==='stun'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);if(e.t>1.6){e.st='hover';e.t=0}}
 else if(e.st==='beamcharge'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);const CT=2.2,q=Math.min(1,e.t/CT),fd=face.clone().normalize(),rt=new V3().crossVectors(fd,up).normalize();
  const hp=e.pos.clone().addScaledVector(up,1.15*s).addScaledVector(rt,1.05*s).addScaledVector(fd,-.35*s);placeFx(e.orbB,hp,(.3+1.6*q)*(1+.1*Math.sin(gs.T*40)));
  atmoTarget.setRGB(.15,.5,1);gs.atmo=Math.max(gs.atmo,q);rumble(.05+.2*q);converge(hp,3+Math.round(q*9),12,34,BEAMC,.12+q*.075);for(let i=0;i<3+q*6;i++){const src=hp.clone().add(rndDir().multiplyScalar(rnd(8,20)));sparkV(src,hp.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(BEAMC),.45)}
  if(Math.random()<.3+q*.5)fxBeam(hp,hp.clone().add(rndDir().multiplyScalar(rnd(1.5,3.5))),pick([0xffffff,0x9ff4ff]),.07+.05*q,.07,.95);
  if(e.t>CT)beamFire(e,up,s)}
 else if(e.st==='beam'){e.vel.multiplyScalar(Math.exp(-6*dt));e.pos.addScaledVector(e.vel,dt);if(e.beam)face=e.beam.dir.clone().addScaledVector(up,-e.beam.dir.dot(up));if(e.t>3){e.st='hover';e.t=0}}
 else if(e.st==='repulse'){e.vel.multiplyScalar(Math.exp(-8*dt));e.pos.addScaledVector(e.vel,dt);m.glow(.4+.4*Math.sin(gs.T*50));
  if(Math.random()<.8)sparkV(e.pos.clone().addScaledVector(up,1.2*s).add(rndDir().multiplyScalar(4)),rndDir().multiplyScalar(-6),0xffffff,.2);
  if(e.t>.4){e.st='hover';e.t=0;const c=e.pos.clone().addScaledVector(up,1.2*s);fxRing(c,pu,16,0xffffff,.45,.8);fxSphere(c,10,0xffd6f4,.3,.5);sparks(c,60,24,[0xffffff,0xff9be8]);knockProps(c,16,26);sfx('heavy',c);gs.shake=Math.max(gs.shake,.5);
   if(chest.distanceTo(c)<13){hurt(10);const away=chest.clone().sub(c).normalize();knockPlayer(away.multiplyScalar(64).addScaledVector(pu,18),1);impactFrame(chest,0)}}}
 if(e.beam)updBeam(e,dt);
 if(dist<8&&(e.st==='hover'||e.st==='recover'||e.st==='charge'))e.close+=dt;else e.close=Math.max(0,e.close-dt*.5);
 if(e.close>1.5&&e.st!=='repulse'){e.close=0;if(e.ball){removeModel(e.ball);e.ball=null}e.st='repulse';e.t=0;sfx('charged',e.pos)}
 const g=GR(e.pos)+.2;if(e.pos.length()<g)e.pos.setLength(g);
 if(e.st!=='ram'&&e.st!=='knock')for(const h of[.6*s,1.7*s]){const c=e.pos.clone().addScaledVector(up,h),c0=c.clone();_nA.set(0,0,0);if(collide(c,.55*s,_nA)){e.pos.add(c.sub(c0));_nA.normalize();const vn=e.vel.dot(_nA);if(vn<0)e.vel.addScaledVector(_nA,-vn)}}
 if(face.lengthSq()<1e-4)face=perp(up);basis(up,face.normalize(),e.modelQ);e.modelPos.copy(e.pos);poseEnemy(e);
 m.update(e,dt); // pose, energy core and cape (src/views/rival.js)
 $('bossb').style.width=Math.max(0,e.hp/e.max*100)+'%'}
const rivalArmored=e=>e.st==='charge'||e.st==='beamcharge'||e.st==='windup'||e.st==='pcharge'||e.st==='pdash';
function rivalKnock(e,dir,at,mul,force){mul=mul||1;if(!force&&rivalArmored(e)){e.flash=.2;const c0=(at||e.pos).clone();impactFrame(c0,0);sparks(c0,30,16,[0xffd166,0xffffff]);fxRing(c0,dir,4,0xffd166,.3,.6);sfx('hit',c0);return}if(e.ball){removeModel(e.ball);e.ball=null}if(e.orbB){removeModel(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;pfxOff(e);const up=e.pos.clone().normalize();
 dir=dir.clone().addScaledVector(up,-dir.dot(up)).normalize();e.st='knock';e.t=0;e.kg=0;e.icd=0;e.close=0;e.vel.copy(dir).multiplyScalar(58*mul).addScaledVector(up,9*mul);
 const c=(at||e.pos).clone();impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.13);gs.shake=Math.max(gs.shake,.7);starFlash(c,10,0xffffff,.22);fxRing(c,dir,6,0xffffff,.35,.6);sfx('heavy',c)}
function pfxOff(e){if(e.pfx){removeModel(e.pfx);e.pfx=null}}
function startDaze(e){pfxOff(e);if(e.ball){removeModel(e.ball);e.ball=null}if(e.orbB){removeModel(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;
 e.st='dazed';e.t=0;e.vel.set(0,0,0);e.close=0;const c=e.pos.clone().addScaledVector(e.pos.clone().normalize(),2.4*e.d.s);starFlash(c,8,0xffe066,.25);sparks(c,40,14,[0xffe066,0xffffff]);sfx('charged',c,.6);
 toast('The Rival is dazed!',TOUCH?'Tap Grab to grab him, or dash + charged punch to launch him':'Right click to grab him, or Shift + charged punch to launch him')}
function knockPlayer(v,t){P.vel.copy(v);P.knockT=t;P.dashT=0}
// the player, thrown by a hit, punches a tunnel through whatever is in the way
function knockSmash(up){const d=P.vel.clone().normalize(),c=P.pos.clone().addScaledVector(up,1.2).addScaledVector(d,.8),n=carveAll(c,2.2,.6,d,1.3)+carvePieces(c,2.4,2);knockProps(c,4.5,16,d);
 if(n&&P.impCd<=0){P.impCd=.14;hurt(6);starFlash(c,4,0xffffff,.14);sparks(c,20,14,null,d);dust(c,2.5,2);gs.shake=Math.max(gs.shake,.3);gs.hitstop=Math.max(gs.hitstop,.03);sfx('hit',null,.8)}}

// ---------- the Rival's energy ball: menacing charge, then an anime-style swelling explosion that leaves a crater
gs.atmo=0;gs.atmoT=0;gs.novas=[];function rumble(k){gs.shake=Math.max(gs.shake,k);if(Math.random()<.06)sfx('rumble',null,.4+k)}
function novaStart(p,cy,own){const pal=cy&&cy.c1?cy:null;if(pal)cy=false;const ks=own?own.s:1,up=p.clone().normalize(),C1=pal?pal.c1:cy?0xf0feff:0xfff0fb,C2=pal?pal.c2:cy?0x2fc8ff:0xff4fd0,C3=pal?pal.c3:cy?0x7fe8ff:0xff7fe6;
 const g=makeNova(p,C1,C2,C3);
 const nv={p:p.clone(),g,t:0,maxR:20*ks,hitP:false,lastR:0,cd:0,hitE:new Set(),own:!!own,ks,sp:pal?pal.sp:null};gs.novas.push(nv);
 // shockwave: two rings of big smoke puffs racing outward, plus a ground ring
 const a=perp(up),b=new V3().crossVectors(up,a);for(let i=0;i<28;i++){const ang=i/28*6.283,dir=a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b,Math.sin(ang));
  for(const lift of[.5,3]){shockPuff(p.clone().addScaledVector(dir,3).addScaledVector(up,lift),dir.clone().multiplyScalar(rnd(30,40)).addScaledVector(up,lift*1.5),rnd(1.6,2.2),rnd(4,5.5),lift>1?0x9c97a2:0x7d7884)}}
 fxRing(p,up,45*ks,pal?pal.ring:cy?0xc8f6ff:0xffd0f4,.9,.8);fxRing(p.clone().addScaledVector(up,.5),up,30*ks,0xffffff,.5,.9);
 sparks(p,Math.round(180*ks),34*Math.sqrt(ks),pal?pal.sp:cy?BEAMC:[0xff4fd0,0xffffff,0xc59bff,0xffd166]);for(let i=0;i<40;i++)chunk(p.clone().add(rndDir().multiplyScalar(3)),rndDir().multiplyScalar(rnd(10,26)).addScaledVector(up,rnd(8,22)),rnd(.4,1.2),pick([0x5a4a68,0x3f9c8c,0x8a6aa0]));
 crater(p,15*ks,7*ks);impactFrame(p,1);gs.hitstop=.16*Math.max(.5,ks);gs.shake=Math.max(gs.shake,.9*Math.max(.45,ks));gs.atmoT=1.4*ks;if(pal)atmoTarget.setRGB(pal.at[0],pal.at[1],pal.at[2]);sfx('heavy',p);sfx('boom',p);sfx('rumble',p,1)}
function updNovas(dt){
 for(const nv of gs.novas){nv.t+=dt;const k=Math.min(1,nv.t/1.25),r=nv.maxR*(1-(1-k)**3),up=nv.p.clone().normalize();
  const fade=nv.t>1.25?Math.max(0,1-(nv.t-1.25)/.55):1;
  novaView(nv.g,r,dt,fade,nv.t);
  nv.cd-=dt;if(nv.cd<=0&&r>nv.lastR+.8&&nv.t<1.3){nv.cd=.05;carveAll(nv.p,r*.8,.25,null,1.8);carvePieces(nv.p,r*.8,10);knockProps(nv.p,r*1.15,26);nv.lastR=r;
   for(const e of gs.enemies)if(!nv.hitE.has(e)&&!e.ko&&!e.held&&!e.thrown&&(e.type!=='rival'||nv.own)&&capDist(e,nv.p)<r){nv.hitE.add(e);const ad=e.pos.clone().sub(nv.p);if(ad.lengthSq()<.01)ad.copy(rndDir());ad.normalize();if(nv.own){if(e.type==='rival'){e.hp-=Math.round(260*nv.ks);e.flash=.2;if(e.hp<=0)bossDie(e);else if(e.st==='dazed')ragdollEnemy(e,ad,e.pos.clone());else rivalKnock(e,ad,e.pos.clone(),1.5,true)}else{ragdollEnemy(e,ad,e.pos.clone(),true);if(e.rg)e.rg.shock=1}}else damageEnemy(e,e.type==='rival'?Math.round(260*nv.ks):200,ad)}
   for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(nv.p)<r)explodeCar(c);
   const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2*SZ);if(!nv.own&&!nv.hitP&&hd.distanceTo(nv.p)<r+1){nv.hitP=true;hurt(Math.round(18+20*(1-k)));const pu=P.pos.clone().normalize(),aw=hd.clone().sub(nv.p);aw.addScaledVector(pu,-aw.dot(pu));if(aw.lengthSq()<.01)aw.copy(P.fwd);ragdoll(aw.normalize().multiplyScalar(88).addScaledVector(pu,26))}
   if(Math.random()<.7)sparks(nv.p.clone().add(rndDir().multiplyScalar(r)),6,14,nv.sp||[0xff4fd0,0xffffff])}
  if(nv.t<1.25)rumble((.35*(1-k)+.15)*Math.min(1,nv.ks*1.3));
  if(nv.t>1.8){removeModel(nv.g);nv.gone=true}}
 gs.novas=gs.novas.filter(n=>!n.gone);
 gs.atmoT-=dt;postU.atmoC.value.lerp(atmoTarget,1-Math.exp(-3*dt));postU.atmo.value=damp(postU.atmo.value,Math.max(gs.atmo,gs.atmoT>0?Math.min(1,gs.atmoT):0),4,dt);gs.atmo=0}
function bossDie(e){e.dead=true;removeModel(e.m.root);pfxOff(e);if(e.ball)removeModel(e.ball);if(e.orbB)removeModel(e.orbB);if(e.beam)removeBeamFx(e.beam.fx);const up=e.pos.clone().normalize(),c=e.pos.clone().addScaledVector(up,4);
 burst(c,0x564861,40,1.1,16);sparks(c,80,30);starFlash(c,24,0xffc48a,.4);impactFrame(c,1);dust(c,8,6,0x4a4440);sfx('boom');burst(c,0xff8a3c,20,.8,14);fxSphere(c,10,0xff8a3c,.6,.7);gs.shake=.8;gs.boss=null;gs.bossDone=true;
 $('bossbar').style.display='none';grant(pick(ITEMS));gs.clearT=2.5;updateObj()}
function eballExplode(p){const up=p.clone().normalize(),hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2*SZ),d=hd.distanceTo(p);
 carveAll(p,7,.5,null,1.4);knockProps(p,14,22);damageArea(p,8,120);
 sparks(p,90,22,[0xff4fd0,0xffffff,0xc59bff]);starFlash(p,16,0xff9be8,.3);fxSphere(p,9,0xff4fd0,.45,.6);fxRing(p,up,14,0xff9be8,.5,.6);dust(p,6,6,0x8a6aa0);
 impactFrame(p,d<60?1:0);gs.shake=Math.max(gs.shake,clamp(1-d/90,0,1)*.7);sfx('heavy',p);sfx('boom',p);
 if(d<11){hurt(Math.round(30*(1-d/11))+8);knockPlayer(hd.clone().sub(p).normalize().multiplyScalar(44).addScaledVector(P.pos.clone().normalize(),16),.6)}}
// the Rival's beam: cupped hands, cyan charge, then a ray with a comet head that bores through buildings and detonates on you or the ground
function beamFire(e,up,s){const fd1=P.pos.clone().sub(e.pos);fd1.addScaledVector(up,-fd1.dot(up)).normalize();const hands=e.pos.clone().addScaledVector(up,1.75*s).addScaledVector(new V3().crossVectors(fd1,up).normalize(),.55*s).addScaledVector(fd1,1.5*s),aim=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2*SZ).addScaledVector(P.vel,.2),dir=aim.sub(hands).normalize();
 const fx=makeBeamFx(RIVALBEAM);e.beam={orig:hands,dir,len:0,fx,fade:-1,icd:0};e.st='beam';e.t=0;if(e.orbB){removeModel(e.orbB);e.orbB=null}
 gs.shake=Math.max(gs.shake,.5);sfx('heavy',hands);sfx('whoosh',hands);fxRing(hands,dir,7,0x9ff4ff,.35,.8);starFlash(hands,10,0x9ff4ff,.25)}
function updBeam(e,dt){const b=e.beam;if(!b)return;
 if(b.fade>=0){b.fade+=dt;const o=Math.max(0,1-b.fade/.4);beamFadeView(b.fx,o);if(b.fade>.4){removeBeamFx(b.fx);e.beam=null}return}
 const chest=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2*SZ);b.dir.lerp(chest.clone().sub(b.orig).normalize(),1-Math.exp(-.7*dt)).normalize();
 const step=95*dt;let hit=null;
 for(let k=0;k<4&&!hit;k++){b.len+=step/4;const tip=b.orig.clone().addScaledVector(b.dir,b.len);
  if(tip.distanceTo(chest)<4)hit=tip;else if(tip.length()<GR(tip)+1.2)hit=tip;else if(b.len>170)hit=tip;
  else{const n=carveAll(tip,3.2,.5,b.dir,1.6)+carvePieces(tip,3.4,4);if(n&&b.icd<=0){b.icd=.08;sparks(tip,18,16,BEAMC,b.dir);dust(tip,2.5,1,0x9fd8e8);sfx('hit',tip,.6)}knockProps(tip,6,20,b.dir)}}
 b.icd-=dt;const tip=b.orig.clone().addScaledVector(b.dir,b.len),mid=b.orig.clone().addScaledVector(b.dir,b.len/2),w=1+.12*Math.sin(gs.T*50);
 beamView(b.fx,mid,tip,b.dir,b.len,4.2*w,1.9,2.8*w);
 if(Math.random()<.9)sparkV(tip.clone().add(rndDir().multiplyScalar(3)),b.dir.clone().multiplyScalar(-rnd(10,25)).add(rndDir().multiplyScalar(6)),pick(BEAMC),.35);
 gs.atmo=Math.max(gs.atmo,.9);rumble(.25);
 if(hit){novaStart(hit,true);b.fade=0;e.st='hover';e.t=0}}
export {bossDie,knockPlayer,knockSmash,novaStart,pfxOff,rivalArmored,rivalKnock,rumble,updNovas,updRival};
