import {sfx} from '../audio/sound.js';
import {ITEMS,SPH,fxMat} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {$,TOUCH,V3,clamp,damp,orient,perp,pick,rnd,rndDir} from '../core/util.js';
import {capDist,damageArea,damageEnemy} from './enemies.js';
import {ragdollEnemy} from './enemy-ragdolls.js';
import {DUST,burst,chunk,dust,seedPuff} from '../fx/debris.js';
import {BALLC,BEAMC,atmoTarget,beamFire,converge,fxBeam,fxRing,fxSphere,updBeam} from '../fx/effects.js';
import {sparkV} from '../hero/model.js';
import {_nA,hurt} from '../hero/player.js';
import {ragdoll} from '../hero/ragdoll.js';
import {THREE} from '../lib/three.js';
import {grant} from '../powers/items.js';
import {impactFrame,postU,sparks,starFlash} from '../render/look.js';
import {toast,updateObj} from '../ui/hud.js';
import {carveAll,collide} from '../world/buildings.js';
import {explodeCar,launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater} from '../world/water.js';
// ---------- the Rival: a superpowered being like you. Rams through the city, hurls energy balls, can be grabbed and smashed through buildings
const RIVAL_HP=2600;
function rivalWindup(e,up){e.st='windup';e.t=0;e.ramDir=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2).addScaledVector(P.vel,.25).sub(e.pos).normalize();sfx('charged',e.pos)}
function updRival(e,dt){
 const m=e.m,s=e.d.s,up=e.pos.clone().normalize(),pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.2),to=chest.clone().sub(e.pos),dist=to.length();
 e.t+=dt;if(e.dz===undefined)e.dz=0;{const th=[.75,.5,.25];let hit=false;while(e.dz<3&&e.hp/e.max<th[e.dz]){e.dz++;hit=true}if(hit&&e.st!=='dazed')startDaze(e)}
 e.flash-=dt;if(e.st!=='pcharge'&&e.st!=='pdash')m.armorM.emissive.setRGB(e.flash>0?.7:e.st==='windup'?.5+.4*Math.sin(gs.T*40):0,e.flash>0?.7:0,e.flash>0?.7:e.st==='windup'?.1:0);
 let face=to.clone().addScaledVector(up,-to.dot(up));
 if(e.st==='hover'){e.orb+=dt*.5;const side=perp(pu).applyAxisAngle(pu,e.orb),target=P.pos.clone().addScaledVector(side,17).addScaledVector(pu,5);target.setLength(Math.max(target.length(),GR(target)+3));
  e.vel.lerp(target.sub(e.pos).multiplyScalar(1.6).clampLength(0,22),1-Math.exp(-3*dt));e.pos.addScaledVector(e.vel,dt);
  e.ramT-=dt;e.ballT-=dt;e.beamT-=dt;e.punchT=(e.punchT===undefined?6:e.punchT)-dt;
  if(e.punchT<=0&&dist<34){e.st='pcharge';e.t=0;e.punchT=rnd(8,11);e.ramT=Math.max(e.ramT,2.5);sfx('charged',e.pos,.7)}
  else if(e.ramT<=0&&dist<60){rivalWindup(e,up);e.ramT=rnd(4,6)}
  else if(e.beamT<=0&&dist<100){e.st='beamcharge';e.t=0;e.beamT=rnd(11,15);e.ballT=Math.max(e.ballT,4);e.orbB=new THREE.Group();const oc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xeafcff})),og=new THREE.Mesh(SPH,fxMat(0x3fd8ff,.6));og.scale.setScalar(1.7);e.orbB.add(og,oc);gs.world.add(e.orbB);sfx('charged',e.pos)}
  else if(e.ballT<=0&&dist<80){e.st='charge';e.t=0;e.ballT=rnd(6.5,8.5);
   e.ball=new THREE.Group();const tr=new THREE.Mesh(new THREE.TorusGeometry(1.35,.06,6,40),fxMat(0xffffff,.7));const o=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xd62fae,transparent:true,opacity:.9})),c=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xffe6fb})),gl=new THREE.Mesh(SPH,fxMat(0xff6fe0,.35));c.scale.setScalar(.55);gl.scale.setScalar(1.45);o.add(gl);e.ball.add(tr,o,c);gs.world.add(e.ball);sfx('charged',e.pos)}}
 else if(e.st==='windup'){e.vel.multiplyScalar(Math.exp(-6*dt));e.pos.addScaledVector(e.vel,dt);face=e.ramDir.clone().addScaledVector(up,-e.ramDir.dot(up));
  if(Math.random()<.6)sparkV(e.pos.clone().addScaledVector(up,1.2*s).add(rndDir().multiplyScalar(1.6)),rndDir().multiplyScalar(-3),0xff3355,.25);
  if(e.t>.75){e.st='ram';e.t=0;fxRing(e.pos.clone().addScaledVector(up,1.2*s),e.ramDir,4.5,0xff3355,.3,.7);sfx('whoosh',e.pos)}}
 else if(e.st==='ram'){e.vel.copy(e.ramDir).multiplyScalar(60);e.pos.addScaledVector(e.vel,dt);face=e.ramDir.clone().addScaledVector(up,-e.ramDir.dot(up));
  const c=e.pos.clone().addScaledVector(up,1.2*s);const n=carveAll(c,3.6,.6,e.ramDir,1.5);knockProps(c,5,20,e.ramDir);
  if(n&&e.icd<=0){e.icd=.15;sparks(c,20,16,null,e.ramDir);dust(c,2.5,2);gs.shake=Math.max(gs.shake,clamp(1-dist/60,0,1)*.3);sfx('hit',c,.7)}e.icd-=dt;
  for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.g.position.distanceTo(c)<4)launchCar(k,e.ramDir);
  if(c.distanceTo(chest)<3.4&&!e.hitP){e.hitP=1;hurt(22);knockPlayer(e.ramDir.clone().multiplyScalar(52).addScaledVector(pu,12),.75);impactFrame(chest,1);gs.hitstop=.1;starFlash(chest,5,0xff3355,.2)}
  if(e.t>1.1){e.st='recover';e.t=0;e.hitP=0}}
 else if(e.st==='recover'){e.vel.multiplyScalar(Math.exp(-3*dt));e.pos.addScaledVector(e.vel,dt);if(e.t>.7){e.st='hover';e.t=0}}
 else if(e.st==='charge'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);const CT=2.4,q=Math.min(1,e.t/CT),sz=.5+4*q;
  {const fd0=face.clone().normalize();e.ball.position.copy(e.pos).addScaledVector(up,1.55*s).addScaledVector(fd0,.75*s+sz*.95)}e.ball.scale.setScalar(sz*(1+.08*Math.sin(gs.T*30)));e.ball.children[0].rotation.z+=dt*(2+6*q);
  gs.atmo=Math.max(gs.atmo,q);rumble(.05+.18*q);
  // energy pulled in from far around him, crackling lightning on the ball
  const bp=e.ball.position;atmoTarget.setRGB(.85,.1,.45);converge(bp,3+Math.round(q*8),12,34,BALLC,.12+q*.075);for(let i=0;i<3+q*6;i++){const src=bp.clone().add(rndDir().multiplyScalar(rnd(10,22)));sparkV(src,bp.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(BALLC),.45)}
  if(Math.random()<.35+q*.5)fxBeam(bp,bp.clone().add(rndDir().multiplyScalar(sz*rnd(1.2,2.2))),pick([0xffffff,0xff9be8]),.08+.06*q,.07,.95);
  if(Math.random()<.08)dust(bp.clone().add(rndDir().multiplyScalar(sz*2.5)),2,1,0xd8a8e8);
  if(e.t>CT){e.st='hover';e.t=0;const lead=chest.clone().addScaledVector(P.vel,.3),v=lead.sub(bp).normalize().multiplyScalar(64);gs.world.remove(e.ball);
   const g=e.ball;g.position.copy(bp);gs.world.add(g);gs.projs.push({m:g,v,life:6,kind:'e',dmg:30,t:0});e.ball=null;sfx('whoosh',bp);sfx('heavy',bp,.5);fxRing(bp,v.clone().normalize(),sz*2.2,0xff9be8,.3,.8)}}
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
  if(!e.pfx){e.pfx=new THREE.Group();const c=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xfff0b0})),g=new THREE.Mesh(SPH,fxMat(0xffa020,.6));g.scale.setScalar(1.8);e.pfx.add(g,c);gs.world.add(e.pfx)}
  e.m.root.updateMatrixWorld(true);const fp=m.arms[1].fist.getWorldPosition(new V3());e.pfx.position.copy(fp);e.pfx.scale.setScalar((.35+.7*q)*(1+.15*Math.sin(gs.T*40)));
  m.armorM.emissive.setRGB(.22+.3*q*(Math.sin(gs.T*30)*.5+.5),.1+.12*q,0);if(Math.random()<.5+q*.4)sparkV(fp.clone().add(rndDir().multiplyScalar(rnd(3,7))),rndDir().multiplyScalar(-6),pick([0xffb020,0xffe08a,0xff7a2e]),.3);
  if(Math.random()<.35)converge(fp,1,5,12,[0xffb020,0xffe08a,0xff7a2e],.1+.05*q);if(e.t>PT){e.st='pdash';e.t=0;e.pdir=to.clone().normalize();e.hitP=0;sfx('whoosh',e.pos);fxRing(e.pos.clone().addScaledVector(up,1.5*s),e.pdir,5,0xffb020,.3,.7)}}
 else if(e.st==='pdash'){const want=to.clone().normalize();e.pdir.lerp(want,1-Math.exp(-2.2*dt)).normalize();e.vel.copy(e.pdir).multiplyScalar(56);e.pos.addScaledVector(e.vel,dt);face=e.pdir.clone().addScaledVector(up,-e.pdir.dot(up));
  e.m.root.updateMatrixWorld(true);const fp=m.arms[1].fist.getWorldPosition(new V3());if(e.pfx)e.pfx.position.copy(fp);m.armorM.emissive.setRGB(.5,.24,0);
  const c=e.pos.clone().addScaledVector(up,1.4*s);const n=carveAll(c,3,.6,e.pdir,1.4);knockProps(c,5,18,e.pdir);if(n&&e.icd<=0){e.icd=.15;sparks(c,16,14,[0xffb020,0xffffff],e.pdir);dust(c,2,2)}e.icd-=dt;
  if(Math.random()<.8)sparkV(fp.clone(),e.pdir.clone().multiplyScalar(-14).add(rndDir().multiplyScalar(4)),pick([0xffb020,0xffe08a]),.3);
  if(!e.hitP&&(fp.distanceTo(chest)<3.2||c.distanceTo(chest)<3.4)){e.hitP=1;hurt(30);if(gs.state==='play'&&!P.rag){const kd=e.pdir.clone().addScaledVector(pu,-e.pdir.dot(pu)).normalize();ragdoll(kd.multiplyScalar(85).addScaledVector(pu,18))}
   impactFrame(chest,1);gs.hitstop=Math.max(gs.hitstop,.15);gs.shake=Math.max(gs.shake,.9);starFlash(chest,10,0xffb020,.25);sparks(chest,60,24,[0xffb020,0xffe08a,0xffffff]);sfx('heavy',chest);e.t=Math.max(e.t,1.25)}
  if(e.t>1.45){e.st='recover';e.t=0;pfxOff(e)}}
 else if(e.st==='stun'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);if(e.t>1.6){e.st='hover';e.t=0}}
 else if(e.st==='beamcharge'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);const CT=2.2,q=Math.min(1,e.t/CT),fd=face.clone().normalize(),rt=new V3().crossVectors(fd,up).normalize();
  const hp=e.pos.clone().addScaledVector(up,1.15*s).addScaledVector(rt,1.05*s).addScaledVector(fd,-.35*s);e.orbB.position.copy(hp);e.orbB.scale.setScalar((.3+1.6*q)*(1+.1*Math.sin(gs.T*40)));
  atmoTarget.setRGB(.15,.5,1);gs.atmo=Math.max(gs.atmo,q);rumble(.05+.2*q);converge(hp,3+Math.round(q*9),12,34,BEAMC,.12+q*.075);for(let i=0;i<3+q*6;i++){const src=hp.clone().add(rndDir().multiplyScalar(rnd(8,20)));sparkV(src,hp.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(BEAMC),.45)}
  if(Math.random()<.3+q*.5)fxBeam(hp,hp.clone().add(rndDir().multiplyScalar(rnd(1.5,3.5))),pick([0xffffff,0x9ff4ff]),.07+.05*q,.07,.95);
  if(e.t>CT)beamFire(e,up,s)}
 else if(e.st==='beam'){e.vel.multiplyScalar(Math.exp(-6*dt));e.pos.addScaledVector(e.vel,dt);if(e.beam)face=e.beam.dir.clone().addScaledVector(up,-e.beam.dir.dot(up));if(e.t>3){e.st='hover';e.t=0}}
 else if(e.st==='repulse'){e.vel.multiplyScalar(Math.exp(-8*dt));e.pos.addScaledVector(e.vel,dt);m.armorM.emissive.setScalar(.4+.4*Math.sin(gs.T*50));
  if(Math.random()<.8)sparkV(e.pos.clone().addScaledVector(up,1.2*s).add(rndDir().multiplyScalar(4)),rndDir().multiplyScalar(-6),0xffffff,.2);
  if(e.t>.4){e.st='hover';e.t=0;const c=e.pos.clone().addScaledVector(up,1.2*s);fxRing(c,pu,16,0xffffff,.45,.8);fxSphere(c,10,0xffd6f4,.3,.5);sparks(c,60,24,[0xffffff,0xff9be8]);knockProps(c,16,26);sfx('heavy',c);gs.shake=Math.max(gs.shake,.5);
   if(chest.distanceTo(c)<13){hurt(10);const away=chest.clone().sub(c).normalize();knockPlayer(away.multiplyScalar(64).addScaledVector(pu,18),1);impactFrame(chest,0)}}}
 if(e.beam)updBeam(e,dt);
 if(dist<8&&(e.st==='hover'||e.st==='recover'||e.st==='charge'))e.close+=dt;else e.close=Math.max(0,e.close-dt*.5);
 if(e.close>1.5&&e.st!=='repulse'){e.close=0;if(e.ball){gs.world.remove(e.ball);e.ball=null}e.st='repulse';e.t=0;sfx('charged',e.pos)}
 const g=GR(e.pos)+.2;if(e.pos.length()<g)e.pos.setLength(g);
 if(e.st!=='ram'&&e.st!=='knock')for(const h of[.6*s,1.7*s]){const c=e.pos.clone().addScaledVector(up,h),c0=c.clone();_nA.set(0,0,0);if(collide(c,.55*s,_nA)){e.pos.add(c.sub(c0));_nA.normalize();const vn=e.vel.dot(_nA);if(vn<0)e.vel.addScaledVector(_nA,-vn)}}
 if(face.lengthSq()<1e-4)face=perp(up);orient(m.root,up,face.normalize());m.root.position.copy(e.pos);
 // pose
 const sp=e.vel.length(),A=e.A,k=12,J2=(n,v,kk)=>(A[n]=damp(A[n]===undefined?v:A[n],v,kk||k,dt));
 const br=Math.sin(gs.T*2.2),q2=Math.min(1,e.t/2.3);
 let t={hx:-.06,ty:0,shL:.12+br*.03,shR:.12+br*.03,szL:-.38,szR:.38,elL:.55,elR:.55,thL:.12,knL:-.28,thR:-.06,knR:-.22,tx:br*.03,hd:0};
 if(e.st==='ram')t={hx:-1.05,ty:.45,shL:1.0,shR:-.9,szL:-.15,szR:.3,elL:1.5,elR:1.1,thL:1.05,knL:-1.3,thR:-.55,knR:-.7,tx:-.25,hd:.5};
 else if(e.st==='windup')t={hx:-.45,ty:-.45,shL:-.8,shR:-1.05,szL:-.45,szR:.35,elL:1.7,elR:1.8,thL:.95,knL:-1.5,thR:-.45,knR:-.9,tx:-.2,hd:.3};
 else if(e.st==='charge')t={hx:.04,ty:0,shL:1.15+q2*.25,shR:1.15+q2*.25,szL:.5,szR:-.5,elL:.75-q2*.25,elR:.75-q2*.25,thL:.75,knL:-1.15,thR:.75,knR:-1.15,tx:-.12,hd:-.1,wide:.32};
 else if(e.st==='beamcharge')t={hx:-.08,ty:-.65,shL:1.05,shR:-.55,szL:.3,szR:.25,elL:1.35,elR:1.75,thL:.6,knL:-.85,thR:-.45,knR:-.45,tx:-.08,hd:.2,wide:.15};
 else if(e.st==='beam')t={hx:-.12,ty:.35,shL:-.35,shR:1.6,szL:-.35,szR:.05,elL:1.5,elR:0,thL:.65,knL:-.9,thR:-.55,knR:-.35,tx:-.15,hd:0,wide:.15};
 else if(e.st==='repulse'){const k=Math.min(1,e.t/.4);t={hx:.15+.75*k,ty:.15,shL:-.6,shR:.55-.9*k,szL:-.9,szR:.15,elL:.9,elR:.2,thL:1.0+.4*k,knL:-1.4-.5*k,thR:-.25,knR:-1.1,tx:.25*k,hd:-.2,wide:.3}}
 else if(e.st==='pcharge')t={hx:-.3,ty:-.75,shL:.95,shR:-.95,szL:.2,szR:.35,elL:1.2,elR:1.95,thL:.85,knL:-1.25,thR:-.5,knR:-.6,tx:-.15,hd:.15,wide:.2};
 else if(e.st==='pdash')t={hx:-.85,ty:.55,shL:-.55,shR:1.6,szL:-.3,szR:.05,elL:1.4,elR:0,thL:.9,knL:-1.1,thR:-.6,knR:-.5,tx:-.2,hd:.35};
 else if(e.st==='knock')t={hx:.4,ty:Math.sin(gs.T*9)*.2,shL:2.1,shR:1.8,szL:-.9,szR:.9,elL:.35,elR:.4,thL:.7,knL:-1,thR:-.25,knR:-.6,tx:.2,hd:-.45};
 else if(e.st==='dazed'){const sw=Math.sin(gs.T*1.6);t={hx:.45,ty:sw*.15,shL:-.05,shR:.1,szL:-.25,szR:.3,elL:.35,elR:.5,thL:.55,knL:-1.2,thR:.15,knR:-.7,tx:.2+sw*.05,hd:.55+Math.sin(gs.T*2.3)*.12}}
 else if(e.st==='stun')t={hx:-.3,ty:Math.sin(gs.T*7)*.3,shL:Math.sin(gs.T*9),shR:-Math.sin(gs.T*9),szL:-1,szR:1,elL:.6,elR:.6,thL:Math.sin(gs.T*8),knL:-.8,thR:-Math.sin(gs.T*8),knR:-.8,tx:0,hd:.3};
 else if(e.held)t={hx:-.2,ty:Math.sin(gs.T*11)*.25,shL:2.2+Math.sin(gs.T*13)*.6,shR:2.0-Math.sin(gs.T*12)*.6,szL:-.6,szR:.6,elL:.8,elR:.8,thL:.6+Math.sin(gs.T*10)*.4,knL:-.9,thR:-.2-Math.sin(gs.T*10)*.4,knR:-.7,tx:0,hd:0};
 else if(sp>9)t={hx:-1.25,ty:0,shL:.7,shR:3.0,szL:-.2,szR:-.05,elL:1.5,elR:0,thL:.15,knL:-.85,thR:-.05,knR:-.15,tx:0,hd:.4};
 const w=t.wide||0;m.hips.rotation.x=J2('hx',t.hx,e.st==='ram'?16:8);m.torso.rotation.y=J2('ty',t.ty);m.torso.rotation.x=J2('tx',t.tx);m.head.rotation.x=J2('hd',t.hd);
 m.arms[0].sh.rotation.x=J2('shL',t.shL);m.arms[1].sh.rotation.x=J2('shR',t.shR);m.arms[0].sh.rotation.z=J2('szL',t.szL);m.arms[1].sh.rotation.z=J2('szR',t.szR);
 m.arms[0].el.rotation.x=J2('elL',t.elL);m.arms[1].el.rotation.x=J2('elR',t.elR);m.legs[0].th.rotation.x=J2('thL',t.thL);m.legs[0].kn.rotation.x=J2('knL',t.knL);m.legs[1].th.rotation.x=J2('thR',t.thR);m.legs[1].kn.rotation.x=J2('knR',t.knR);
 m.legs[0].th.rotation.z=J2('wl',-w);m.legs[1].th.rotation.z=J2('wr',w);m.hips.position.y=J2('hy',t.hy!==undefined?t.hy:.95-w*.45-(e.st==='repulse'?.25:0));
 const cg=1+.25*Math.sin(gs.T*(e.st==='charge'||e.st==='beamcharge'?14:3));m.core.scale.set(.13*cg,.17*cg,.09);m.coreG.scale.setScalar(.15*cg);
 const cl=Math.min(1.25,sp/38);m.cape.rotation.x=J2('cp',.12+cl+Math.sin(gs.T*2.6)*.06+(e.st==='ram'?.3:0),6);m.capeLow.rotation.x=J2('cl',.15+cl*.6+Math.sin(gs.T*3.1+1)*.12,5);
 $('bossb').style.width=Math.max(0,e.hp/e.max*100)+'%'}
const rivalArmored=e=>e.st==='charge'||e.st==='beamcharge'||e.st==='windup'||e.st==='pcharge'||e.st==='pdash';
function rivalKnock(e,dir,at,mul,force){mul=mul||1;if(!force&&rivalArmored(e)){e.flash=.2;const c0=(at||e.pos).clone();impactFrame(c0,0);sparks(c0,30,16,[0xffd166,0xffffff]);fxRing(c0,dir,4,0xffd166,.3,.6);sfx('hit',c0);return}if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;pfxOff(e);const up=e.pos.clone().normalize();
 dir=dir.clone().addScaledVector(up,-dir.dot(up)).normalize();e.st='knock';e.t=0;e.kg=0;e.icd=0;e.close=0;e.vel.copy(dir).multiplyScalar(58*mul).addScaledVector(up,9*mul);
 const c=(at||e.pos).clone();impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.13);gs.shake=Math.max(gs.shake,.7);starFlash(c,10,0xffffff,.22);fxRing(c,dir,6,0xffffff,.35,.6);sfx('heavy',c)}
function pfxOff(e){if(e.pfx){gs.world.remove(e.pfx);e.pfx=null}}
function startDaze(e){pfxOff(e);if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;
 e.st='dazed';e.t=0;e.vel.set(0,0,0);e.close=0;const c=e.pos.clone().addScaledVector(e.pos.clone().normalize(),2.4*e.d.s);starFlash(c,8,0xffe066,.25);sparks(c,40,14,[0xffe066,0xffffff]);sfx('charged',c,.6);
 toast('The Rival is dazed!',TOUCH?'Tap Grab to grab him, or dash + charged punch to launch him':'Right click to grab him, or Shift + charged punch to launch him')}
function knockPlayer(v,t){P.vel.copy(v);P.knockT=t;P.dashT=0}
// the player, thrown by a hit, punches a tunnel through whatever is in the way
function knockSmash(up){const d=P.vel.clone().normalize(),c=P.pos.clone().addScaledVector(up,1.2).addScaledVector(d,.8),n=carveAll(c,2.2,.6,d,1.3)+carvePieces(c,2.4,2);knockProps(c,4.5,16,d);
 if(n&&P.impCd<=0){P.impCd=.14;hurt(6);starFlash(c,4,0xffffff,.14);sparks(c,20,14,null,d);dust(c,2.5,2);gs.shake=Math.max(gs.shake,.3);gs.hitstop=Math.max(gs.hitstop,.03);sfx('hit',null,.8)}}

// ---------- the Rival's energy ball: menacing charge, then an anime-style swelling explosion that leaves a crater
gs.atmo=0;gs.atmoT=0;gs.novas=[];function rumble(k){gs.shake=Math.max(gs.shake,k);if(Math.random()<.06)sfx('rumble',null,.4+k)}
function novaStart(p,cy,own){const pal=cy&&cy.c1?cy:null;if(pal)cy=false;const ks=own?own.s:1,up=p.clone().normalize(),C1=pal?pal.c1:cy?0xf0feff:0xfff0fb,C2=pal?pal.c2:cy?0x2fc8ff:0xff4fd0,C3=pal?pal.c3:cy?0x7fe8ff:0xff7fe6;
 const g=new THREE.Group(),core=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:C1,transparent:true,opacity:1})),mid=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:C2,transparent:true,opacity:.75,depthWrite:false})),glow=new THREE.Mesh(SPH,fxMat(C3,.45));
 core.scale.setScalar(.72);glow.scale.setScalar(1.35);g.add(glow,mid,core);g.position.copy(p);gs.world.add(g);
 const nv={p:p.clone(),g,core,mid,glow,t:0,maxR:20*ks,hitP:false,lastR:0,cd:0,hitE:new Set(),own:!!own,ks,sp:pal?pal.sp:null};gs.novas.push(nv);
 // shockwave: two rings of big smoke puffs racing outward, plus a ground ring
 const a=perp(up),b=new V3().crossVectors(up,a);for(let i=0;i<28;i++){const ang=i/28*6.283,dir=a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b,Math.sin(ang));
  for(const lift of[.5,3]){const d=DUST[gs.duI];gs.duI=(gs.duI+1)%DUST.length;d.m.position.copy(p).addScaledVector(dir,3).addScaledVector(up,lift);d.v.copy(dir).multiplyScalar(rnd(30,40)).addScaledVector(up,lift*1.5);
   d.t=0;d.dur=rnd(1.6,2.2);d.s0=2.5;d.s1=rnd(4,5.5);d.o=1;d.m.material.color.set(lift>1?0x9c97a2:0x7d7884);d.m.visible=true;seedPuff(d)}}
 fxRing(p,up,45*ks,pal?pal.ring:cy?0xc8f6ff:0xffd0f4,.9,.8);fxRing(p.clone().addScaledVector(up,.5),up,30*ks,0xffffff,.5,.9);
 sparks(p,Math.round(180*ks),34*Math.sqrt(ks),pal?pal.sp:cy?BEAMC:[0xff4fd0,0xffffff,0xc59bff,0xffd166]);for(let i=0;i<40;i++)chunk(p.clone().add(rndDir().multiplyScalar(3)),rndDir().multiplyScalar(rnd(10,26)).addScaledVector(up,rnd(8,22)),rnd(.4,1.2),pick([0x5a4a68,0x3f9c8c,0x8a6aa0]));
 crater(p,15*ks,7*ks);impactFrame(p,1);gs.hitstop=.16*Math.max(.5,ks);gs.shake=Math.max(gs.shake,.9*Math.max(.45,ks));gs.atmoT=1.4*ks;if(pal)atmoTarget.setRGB(pal.at[0],pal.at[1],pal.at[2]);sfx('heavy',p);sfx('boom',p);sfx('rumble',p,1)}
function updNovas(dt){
 for(const nv of gs.novas){nv.t+=dt;const k=Math.min(1,nv.t/1.25),r=nv.maxR*(1-(1-k)**3),up=nv.p.clone().normalize();
  nv.g.scale.setScalar(Math.max(.1,r));nv.g.rotation.y+=dt*2;const fade=nv.t>1.25?Math.max(0,1-(nv.t-1.25)/.55):1;
  nv.core.material.opacity=fade;nv.mid.material.opacity=.75*fade;nv.glow.material.opacity=.45*fade*(1+.2*Math.sin(nv.t*40));
  nv.cd-=dt;if(nv.cd<=0&&r>nv.lastR+.8&&nv.t<1.3){nv.cd=.05;carveAll(nv.p,r*.8,.25,null,1.8);carvePieces(nv.p,r*.8,10);knockProps(nv.p,r*1.15,26);nv.lastR=r;
   for(const e of gs.enemies)if(!nv.hitE.has(e)&&!e.ko&&!e.held&&!e.thrown&&(e.type!=='rival'||nv.own)&&capDist(e,nv.p)<r){nv.hitE.add(e);const ad=e.pos.clone().sub(nv.p);if(ad.lengthSq()<.01)ad.copy(rndDir());ad.normalize();if(nv.own){if(e.type==='rival'){e.hp-=Math.round(260*nv.ks);e.flash=.2;if(e.hp<=0)bossDie(e);else if(e.st==='dazed')ragdollEnemy(e,ad,e.pos.clone());else rivalKnock(e,ad,e.pos.clone(),1.5,true)}else{ragdollEnemy(e,ad,e.pos.clone(),true);if(e.rg)e.rg.shock=1}}else damageEnemy(e,e.type==='rival'?Math.round(260*nv.ks):200,ad)}
   for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(nv.p)<r)explodeCar(c);
   const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2);if(!nv.own&&!nv.hitP&&hd.distanceTo(nv.p)<r+1){nv.hitP=true;hurt(Math.round(18+20*(1-k)));const pu=P.pos.clone().normalize(),aw=hd.clone().sub(nv.p);aw.addScaledVector(pu,-aw.dot(pu));if(aw.lengthSq()<.01)aw.copy(P.fwd);ragdoll(aw.normalize().multiplyScalar(88).addScaledVector(pu,26))}
   if(Math.random()<.7)sparks(nv.p.clone().add(rndDir().multiplyScalar(r)),6,14,nv.sp||[0xff4fd0,0xffffff])}
  if(nv.t<1.25)rumble((.35*(1-k)+.15)*Math.min(1,nv.ks*1.3));
  if(nv.t>1.8){gs.world.remove(nv.g);nv.gone=true}}
 gs.novas=gs.novas.filter(n=>!n.gone);
 gs.atmoT-=dt;postU.atmoC.value.lerp(atmoTarget,1-Math.exp(-3*dt));postU.atmo.value=damp(postU.atmo.value,Math.max(gs.atmo,gs.atmoT>0?Math.min(1,gs.atmoT):0),4,dt);gs.atmo=0}
function bossDie(e){e.dead=true;gs.world.remove(e.m.root);pfxOff(e);if(e.ball)gs.world.remove(e.ball);if(e.orbB)gs.world.remove(e.orbB);if(e.beam)gs.world.remove(e.beam.outer,e.beam.core,e.beam.head);const up=e.pos.clone().normalize(),c=e.pos.clone().addScaledVector(up,4);
 burst(c,0x564861,40,1.1,16);sparks(c,80,30);starFlash(c,24,0xffc48a,.4);impactFrame(c,1);dust(c,8,6,0x4a4440);sfx('boom');burst(c,0xff8a3c,20,.8,14);fxSphere(c,10,0xff8a3c,.6,.7);gs.shake=.8;gs.boss=null;gs.bossDone=true;
 $('bossbar').style.display='none';grant(pick(ITEMS));gs.clearT=2.5;updateObj()}
function eballExplode(p){const up=p.clone().normalize(),hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2),d=hd.distanceTo(p);
 carveAll(p,7,.5,null,1.4);knockProps(p,14,22);damageArea(p,8,120);
 sparks(p,90,22,[0xff4fd0,0xffffff,0xc59bff]);starFlash(p,16,0xff9be8,.3);fxSphere(p,9,0xff4fd0,.45,.6);fxRing(p,up,14,0xff9be8,.5,.6);dust(p,6,6,0x8a6aa0);
 impactFrame(p,d<60?1:0);gs.shake=Math.max(gs.shake,clamp(1-d/90,0,1)*.7);sfx('heavy',p);sfx('boom',p);
 if(d<11){hurt(Math.round(30*(1-d/11))+8);knockPlayer(hd.clone().sub(p).normalize().multiplyScalar(44).addScaledVector(P.pos.clone().normalize(),16),.6)}}
export {bossDie,knockPlayer,knockSmash,novaStart,pfxOff,rivalArmored,rivalKnock,rumble,updNovas,updRival};
