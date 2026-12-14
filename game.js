import {AC,AU,ac,sfx} from './src/audio/sound.js';
import {BEAM,BOXG,G,GOAL,ITEMS,ORBG,R,S,SPH,TRACER,fxMat,mat} from './src/core/constants.js';
import {TOON,camera,renderer,sun} from './src/core/renderer.js';
import {P,dirty,gs,items,keys} from './src/core/state.js';
import {$,Q4,TOUCH,V3,YAX,ZAX,_v,clamp,damp,orient,perp,pick,rnd,rndDir} from './src/core/util.js';
import {capDist,damageEnemy,spawnEnemy} from './src/enemies/enemies.js';
import {dieAt,hurt,punch,ragdollEnemy,showDeath,strike,updRags} from './src/enemies/enemy-ragdolls.js';
import {GIBS,SPLATS,gib,gore,placeSniper,spawnBoss,spawnPoint,spawnSquad,splat,updGibs} from './src/enemies/gore.js';
import {TRAILS,jetShatter,missileBlast,spawnJet,updJet,updJetAudio,updTrails} from './src/enemies/jets.js';
import {novaStart,rumble,updNovas,updRival} from './src/enemies/rival.js';
import {burst,dust,updChunks,updDust} from './src/fx/debris.js';
import {atmoTarget,converge,fxBeam,fxRing,fxSphere,updConverge,updFx} from './src/fx/effects.js';
import {crack,grabProbe,grabRad,releaseGrab,ripGround,rivalSlam,startGrab,throwHeld,updHold,updThrown} from './src/hero/grab.js';
import {FICO,HIP,animHero,camDir,co,cp,curRad,hero,inRange,punchPoint,ret,retDisc,sparkV,updAuras,updCape,updGhosts} from './src/hero/model.js';
import {_nA,startDash,updPlayer} from './src/hero/player.js';
import {ragdoll} from './src/hero/ragdoll.js';
import {THREE} from './src/lib/three.js';
import {impP,impactFrame,postU,renderFrame,sparks,starFlash,updMotes,updSparks,updStars} from './src/render/look.js';
import {LMGOAL,_L,carveAll,collide,idx,solidAt,structural,toLocal} from './src/world/buildings.js';
import {DANGER,explodeCar,launchCar,updCars} from './src/world/cars.js';
import {LMDEFS,cityName,makeStruct} from './src/world/landmarks.js';
import {cinv,cmap} from './src/world/mapping.js';
import {carvePieces,pieceAt,updPieces} from './src/world/pieces.js';
import {knockProps,updProps} from './src/world/props.js';
import {GR,hAt} from './src/world/terrain.js';
import {WAT,crater,splash,updDrops,updWater,walist,waterDepth,waterR} from './src/world/water.js';
import {buildWorld,cities,rivers} from './src/world/world.js';
// ---------- camera: over the right shoulder, pulled in when a wall is behind
function updCamera(dt){
 const up=P.pos.clone().normalize(),r=new V3().crossVectors(P.fwd,up).normalize(),dir=P.fwd.clone().applyAxisAngle(r,gs.pitch);
 const head=P.pos.clone().addScaledVector(up,2.5),sh=head.clone().addScaledVector(r,1.7);
 if(!P.rag&&solidAt(sh))sh.copy(head);
 const maxD=(P.fly?(P.dashT>0?13:12):10.5)+(P.ab?6*Math.min(1,P.ab.t/1.2):0)+(gs.PB&&gs.PB.fade<0?5:0);let want=maxD;for(let t=.5;t<=maxD;t+=.5){_v.copy(sh).addScaledVector(dir,-t);if(_v.length()<Math.max(GR(_v),waterR(_v))+.5||(!P.rag&&solidAt(_v))){want=Math.max(P.rag?3:.9,t-.7);break}}
 gs.camDist=gs.snapCam?want:damp(gs.camDist,want,want<gs.camDist?(P.rag?6:30):(P.ab||gs.PB?2.5:5),dt);
 const cpos=sh.clone().addScaledVector(dir,-gs.camDist);
 if(gs.snapCam){camera.position.copy(cpos);gs.snapCam=false}else camera.position.lerp(cpos,1-Math.exp(-Math.max(P.dashT>0?7:22,P.vel.length()/4)*dt));
 const fovT=70+(P.fly?5:0)+(P.dashT>0?(P.fly?28:13):0);camera.fov=damp(camera.fov,fovT,P.dashT>0?14:4,dt);camera.near=.45+3.5*spaceAlt();postU.near.value=camera.near;camera.updateProjectionMatrix();
 if(gs.shake>0){camera.position.add(rndDir().multiplyScalar(gs.shake*.5));gs.shake=Math.max(0,gs.shake-dt)}
 camera.up.copy(up);camera.lookAt(sh.addScaledVector(dir,16));
 sun.position.copy(P.pos).addScaledVector(up,120).addScaledVector(r,70).addScaledVector(P.fwd,-30);sun.target.position.copy(P.pos);sun.target.updateMatrixWorld();
 if(P.intro&&P.intro.to){const I=P.intro,to=I.to,u=P.pos.clone().normalize(),sd=new V3().crossVectors(to,u).normalize(),k=clamp((I.t-.2)/.6,0,1);
  const cp2=P.pos.clone().addScaledVector(to,-(2+1*k)).addScaledVector(u,.5+.3*k).addScaledVector(sd,3.2);camera.position.copy(cp2);const tf=to.clone().addScaledVector(u,-to.dot(u));camera.up.copy(tf.lengthSq()>.01?tf.normalize().lerp(u,.25):P.fwd).normalize();camera.lookAt(P.pos.clone().addScaledVector(to,3+9*k));
  camera.fov=66+10*k;camera.updateProjectionMatrix();gs.snapCam=true}
 if(gs.menuK>0){if(gs.state!=='start')gs.snapCam=true;menuCam(P.intro?camera.fov:fovT)}
 if(gs.spec){camera.position.copy(gs.spec.p);camera.up.copy(gs.spec.u||gs.spec.p).normalize();camera.lookAt(gs.spec.t)}}

const spaceAlt=()=>{const a=clamp((camera.position.length()-R-70)/170,0,1);return a*a*(3-2*a)};
// ---------- title screen: the hero hovers in space, gazing at the planet
gs.menuK=1;const ORIG=new V3(),_mo=new THREE.PerspectiveCamera(),MENU={dist:560,off:128,yaw:0,hx:3.1,hy:-2.1,hz:9,cu:new V3(0,1,0),hf:new V3(),rt:new V3(),ax:.38,az:-.35,tw:1.62,ae:1.75,lx:.16,ly:.64,lz:-.4,turn:1.9};
function menuView(){const D=new V3(.42,.6,.68).normalize().applyAxisAngle(YAX,MENU.yaw+gs.T*.012),toP=D.clone().negate(),right=new V3().crossVectors(toP,YAX).normalize(),cu=new V3().crossVectors(right,toP).normalize();
 const cam=D.clone().multiplyScalar(MENU.dist),look=right.clone().multiplyScalar(-MENU.off),hp=cam.clone().addScaledVector(toP,MENU.hz).addScaledVector(right,MENU.hx).addScaledVector(cu,MENU.hy+Math.sin(gs.T*1.3)*.18);
 const hf=ORIG.clone().sub(hp);hf.addScaledVector(cu,-hf.dot(cu)).normalize().applyAxisAngle(cu,MENU.turn);return{cam,look,cu,right,toP,hp,hf,D}}
function menuPose(){const v=menuView();MENU.cu.copy(v.cu);const dv=v.hp.clone().sub(hero.root.position);if(gs.capeReady&&dv.length()<5)for(let i=0;i<cp.length;i++){cp[i].add(dv);co[i].add(dv)}hero.root.position.copy(v.hp);MENU.hf.copy(v.hf);MENU.rt.copy(v.right);orient(hero.root,v.cu,v.hf);hero.root.rotateY(Math.sin(gs.T*.33)*.14);hero.root.rotateX(-.1+Math.sin(gs.T*.5)*.06);hero.root.rotateZ(Math.sin(gs.T*.7)*.06);
 sun.position.copy(v.D).addScaledVector(v.right,-1.1).addScaledVector(v.cu,.5).normalize().multiplyScalar(900);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld()}
function menuCam(gameFov){const v=menuView(),e=gs.menuK*gs.menuK*(3-2*gs.menuK);
 _mo.position.copy(v.cam);_mo.up.copy(v.cu);_mo.lookAt(v.look);
 if(e>=.999){camera.position.copy(v.cam);camera.quaternion.copy(_mo.quaternion);camera.fov=48}
 else{const gp=camera.position.clone(),gl=gp.clone().add(camera.getWorldDirection(_v).multiplyScalar(16)),gu=camera.up.clone(),pp=P.pos.clone();
  const dir=gp.clone().normalize(),qq=new Q4().setFromUnitVectors(dir,v.D),qa=new Q4().slerp(qq,e),r=gp.length()+(v.cam.length()-gp.length())*Math.pow(e,1.4);
  camera.position.copy(dir.applyQuaternion(qa).multiplyScalar(r));
  const look=e>.5?pp.lerp(v.look,(e-.5)*2):gl.lerp(pp,e*2);camera.up.copy(gu.lerp(v.cu,e).normalize());camera.lookAt(look);camera.fov=gameFov+(48-gameFov)*e}
 camera.near=Math.max(camera.near,.45+3.55*e);postU.near.value=camera.near;camera.updateProjectionMatrix()}

// ---------- the hero's own energy attacks: Q charges a golden energy ball, E an emerald beam
const PBALL={c1:0xfffbe8,c2:0xffb52e,c3:0xffd86b,ring:0xffe6a8,sp:[0xffd166,0xffffff,0xff9b3c,0xfff1a8],at:[1,.62,.12]},PBEAM={c1:0xf0fff4,c2:0x2fe88a,c3:0x8affc0,ring:0xc8ffe0,sp:[0x5affa0,0xffffff,0xb6ff6a,0x2fe88a],at:[.15,.95,.45]};
gs.PB=null;
const ABCD={ball:0,beam:0,laser:0};
function abStart(kind){if(gs.state!=='play'||P.ab||gs.PB||LZ||P.rag||P.intro||gs.grab||gs.HOLD)return;if(ABCD[kind]>0){sfx('whiff');toast(kind==='ball'?'Energy ball recharging':'Beam recharging',ABCD[kind].toFixed(1)+'s');return}
 const o=new THREE.Group(),pal=kind==='ball'?PBALL:PBEAM,cm=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:pal.c1})),mm=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:pal.c2,transparent:true,opacity:.8})),gm=new THREE.Mesh(SPH,fxMat(pal.c3,.45));
 cm.scale.setScalar(.55);gm.scale.setScalar(1.5);o.add(gm,mm,cm);if(kind==='ball'){const tr=new THREE.Mesh(new THREE.TorusGeometry(1.35,.06,6,40),fxMat(0xffffff,.7));o.add(tr);o.userData.tr=tr}
 gs.world.add(o);P.ab={kind,t:0,o,pal};sfx('charged',null,.6)}
function abPoint(kind){const up=P.pos.clone().normalize(),f=camDir(),r=new V3().crossVectors(P.fwd,up).normalize(),q=Math.min(1,P.ab?P.ab.t/1.7:1);
 if(kind==='ball')return P.pos.clone().addScaledVector(up,1.5).addScaledVector(f,1.2+(.25+1.5*q)*.9);
 return P.pos.clone().addScaledVector(up,1.15).addScaledVector(r,.75).addScaledVector(P.fwd,-.35)}
function updAb(dt){ABCD.ball=Math.max(0,ABCD.ball-dt);ABCD.beam=Math.max(0,ABCD.beam-dt);ABCD.laser=Math.max(0,ABCD.laser-dt);updLaser(dt);const A=P.ab;if(A){A.t+=dt;const q=Math.min(1,A.t/1.7),p=abPoint(A.kind);A.o.position.copy(p);
  const sz=A.kind==='ball'?(.25+1.5*q):(.2+.9*q);A.o.scale.setScalar(sz*(1+.08*Math.sin(gs.T*34)));if(A.o.userData.tr)A.o.userData.tr.rotation.z+=dt*(2+6*q);
  if(Math.random()<.55)converge(p,1+Math.round(q*2),7,20,A.pal.sp,.08+q*.05);for(let i=0;i<(Math.random()<.5?1:0)+q*1.5;i++){const src=p.clone().add(rndDir().multiplyScalar(rnd(5,12)));sparkV(src,p.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(A.pal.sp),.4)}
  if(Math.random()<.12+q*.2)fxBeam(p,p.clone().add(rndDir().multiplyScalar(sz*rnd(1.2,2.2))),pick([0xffffff,A.pal.c3]),.05+.04*q,.07,.95);
  atmoTarget.setRGB(A.pal.at[0],A.pal.at[1],A.pal.at[2]);gs.atmo=Math.max(gs.atmo,q*.6);rumble(.03+.08*q);if(q>=1&&!A.full){A.full=1;starFlash(p,4,0xffffff,.2);sfx('charged',p,.4)}}
 if(gs.PB)updPBeam(dt)}
// R: eye lasers. a thin cutting beam for 3s that follows where you look; it slices through buildings, falling pieces,
// the ground, cars and enemies, with no explosion: just molten sparks and a glowing cut
let LZ=null,LZA=null;
function laserStart(){if(gs.state!=='play'||LZ||P.ab||gs.PB||P.rag||P.intro||gs.grab||gs.HOLD)return;if(ABCD.laser>0){sfx('whiff');toast('Laser recharging',ABCD.laser.toFixed(1)+'s');return}
 ABCD.laser=12;const mk=()=>{const o=new THREE.Mesh(BEAM,fxMat(0xff3b5c,.6)),c=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xfff0f2,transparent:true,opacity:.95}));gs.world.add(o,c);return[o,c]};
 const spot=new THREE.Group(),sg=new THREE.Mesh(SPH,fxMat(0xff6a3c,.6)),sc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xfff4d8}));sc.scale.setScalar(.45);spot.add(sg,sc);gs.world.add(spot);
 LZ={t:0,bm:[mk(),mk()],spot,gT:0,sT:0,last:null};sfx('charged',null,.5);starFlash(P.pos.clone().addScaledVector(P.pos.clone().normalize(),2),3,0xff8a9a,.15)}
function laserEnd(){if(!LZ)return;for(const[o,c]of LZ.bm)gs.world.remove(o,c);gs.world.remove(LZ.spot);LZ=null;if(LZA&&AC)LZA.g.gain.setTargetAtTime(0,AC.currentTime,.05)}
function laserHum(v,cut){const a=AC;if(!a||!AU)return;try{if(!LZA){const g=a.createGain();g.gain.value=0;const o1=a.createOscillator(),o2=a.createOscillator();o1.type='sawtooth';o2.type='sawtooth';o1.frequency.value=196;o2.frequency.value=199.5;
  const bp=a.createBiquadFilter();bp.type='bandpass';bp.Q.value=6;bp.frequency.value=1200;const nz=a.createBufferSource();nz.buffer=AU.white;nz.loop=true;const hp=a.createBiquadFilter();hp.type='highpass';hp.frequency.value=3500;const ng=a.createGain();ng.gain.value=0;
  o1.connect(bp);o2.connect(bp);bp.connect(g);nz.connect(hp);hp.connect(ng);ng.connect(g);g.connect(AU.master);o1.start();o2.start();nz.start();LZA={g,bp,ng}}
 const t=a.currentTime;LZA.g.gain.setTargetAtTime(gs.muted?0:v*.22,t,.04);LZA.bp.frequency.setTargetAtTime(1100+400*Math.sin(gs.T*9),t,.03);LZA.ng.gain.setTargetAtTime(cut?.5:.08,t,.03)}catch(err){}}
function updLaser(dt){if(!LZ)return;if(P.rag||gs.state!=='play'){laserEnd();return}LZ.t+=dt;if(LZ.t>=2){laserEnd();return}
 const a=Math.min(1,LZ.t/.12)*Math.min(1,(2-LZ.t)/.25),up=P.pos.clone().normalize(),f=camDir(),o=camera.position.clone();
 // find what the crosshair is on
 let s0=Math.max(0,P.pos.clone().sub(o).dot(f))+1.2,hit=null,kind=null,he=null;
 for(let s=s0;s<260;s+=.7){const q=o.clone().addScaledVector(f,s);
  if(q.length()<GR(q)+.05){hit=q;kind='g';break}const wr=waterR(q);if(wr&&q.length()<wr){hit=q;kind='w';break}
  if(solidAt(q)){hit=q;kind='b';break}if(pieceAt(q)){hit=q;kind='p';break}
  for(const e of gs.enemies)if(!e.ko&&!e.dead&&!e.held&&!e.thrown&&capDist(e,q)<.4){hit=q;kind='e';he=e;break}if(he)break;
  for(const c of gs.cars)if(!c.dead&&!c.held&&!c.thrown&&c.g.position.distanceToSquared(q)<3){hit=q;kind='c';he=c;break}if(he)break}
 if(!hit)hit=o.clone().addScaledVector(f,260);
 // the beams: one from each eye
 const hw=new V3();hero.head.getWorldPosition(hw);const rt=new V3().crossVectors(P.fwd,up).normalize(),fl=1+.25*Math.sin(gs.T*70);
 LZ.bm.forEach(([ob,cb],i)=>{const e0=hw.clone().addScaledVector(P.fwd,.3).addScaledVector(rt,i?.11:-.11).addScaledVector(up,.04),d=hit.clone().sub(e0),l=d.length();d.divideScalar(l||1);
  for(const m of[ob,cb]){m.position.copy(e0).addScaledVector(d,l/2);m.quaternion.setFromUnitVectors(YAX,d)}ob.scale.set(.36*a*fl,l,.36*a*fl);cb.scale.set(.13*a,l,.13*a);ob.material.opacity=.6*a});
 LZ.spot.position.copy(hit);LZ.spot.scale.setScalar((kind?1.4:.01)*a*(1+.25*Math.sin(gs.T*60)));
 // small glowing motes crackling along the beams
 {const e0=hw.clone().addScaledVector(P.fwd,.3),dl=hit.distanceTo(e0);for(let i=0;i<4;i++){const q=e0.clone().lerp(hit,Math.random()*Math.min(1,60/(dl||1)));sparkV(q.add(rndDir().multiplyScalar(rnd(.1,.45))),rndDir().multiplyScalar(rnd(1,3)).addScaledVector(f,rnd(2,6)),pick([0xff3b5c,0xff8a9a,0xffd0d8,0xffb36b]),rnd(.15,.3))}}
 let cut=false;
 if(a>.4&&kind){
  if(kind==='b'||kind==='p'){const n=carveAll(hit,1.05,.06,f,.4)+carvePieces(hit,1.15,1);if(n)cut=true}
  else if(kind==='g'){LZ.gT-=dt;if(LZ.gT<=0&&(!LZ.last||LZ.last.distanceTo(hit)>.9)){LZ.gT=.07;LZ.last=hit.clone();crater(hit.clone().setLength(GR(hit)),1.15,.6);cut=true}}
  else if(kind==='e'){cut=true;if(he.type==='jet'){he.lastHit=hit.clone();jetShatter(he,f.clone(),hit)}else damageEnemy(he,(he.type==='rival'||he.type==='boss'?70:he.type==='armor'?110:200)*dt,null,hit.clone())}
  else if(kind==='c'){explodeCar(he);cut=true}
  knockProps(hit,1.6,6,f);
  if(kind!=='w')for(let i=0;i<(cut?3:1);i++)sparkV(hit.clone(),rndDir().addScaledVector(hit.clone().normalize(),.8).normalize().multiplyScalar(rnd(6,16)),pick([0xffd166,0xff7a2e,0xfff1c0,0xff3b5c]),rnd(.3,.6));
  LZ.sT-=dt;if(LZ.sT<=0){LZ.sT=.09;dust(hit.clone(),kind==='w'?1.4:.7,1,kind==='w'?0xe6f2f6:0x4a4246);if(cut||kind==='w')sfx('laser',hit,.25)}}
 laserHum(a,cut);rumble(.02);atmoTarget.setRGB(.9,.25,.35);gs.atmo=Math.max(gs.atmo,.18*a)}
function abCancel(){const A=P.ab;if(!A)return;P.ab=null;const p=A.o.position.clone();gs.world.remove(A.o);sparks(p,18,9,A.pal.sp);fxSphere(p,1.5,A.pal.c3,.25,.5);sfx('whiff')}
function abRelease(kind,dirO){const A=P.ab;if(!A||A.kind!==kind)return;P.ab=null;const q=Math.min(1,A.t/1.7),p=A.o.position.clone();gs.world.remove(A.o);
 if(q<.18){sparks(p,10,6,A.pal.sp);return}
 const f=dirO?dirO.clone():camDir(),ks=.3+.7*q;P.abT=0;ABCD[kind]=12;
 if(kind==='ball'){const g=new THREE.Group();for(const c of A.o.children)g.add(c);g.scale.copy(A.o.scale);g.position.copy(p);gs.world.add(g);
  gs.projs.push({m:g,v:f.clone().multiplyScalar(62),life:4,kind:'pe',ks,sz:A.o.scale.x,t:0});sfx('whoosh',p);sfx('heavy',p,.4);fxRing(p,f,2.2*A.o.scale.x,0xffe6a8,.3,.8);gs.shake=Math.max(gs.shake,.3)}
 else{const outer=new THREE.Mesh(BEAM,fxMat(0x3fe89a,.55)),core=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xeafff2,transparent:true,opacity:.95})),head=new THREE.Group(),
   hc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xf2fff6})),hg=new THREE.Mesh(SPH,fxMat(0x5affa0,.6)),tail=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),fxMat(0x9affc8,.5));
  hg.scale.setScalar(1.6);tail.rotation.x=Math.PI/2;tail.position.z=-1.6;tail.scale.set(1.5,3.4,1.5);tail.material.side=THREE.DoubleSide;head.add(hg,hc,tail);gs.world.add(outer,core,head);
  const up=P.pos.clone().normalize(),hand=P.pos.clone().addScaledVector(up,1.55).addScaledVector(new V3().crossVectors(P.fwd,up).normalize(),.45).addScaledVector(f,1.2);
  gs.PB={orig:hand,dir:f.clone(),len:0,outer,core,head,fade:-1,icd:0,ks,w:ks};sfx('heavy',hand);sfx('whoosh',hand);fxRing(hand,f,4*ks,0xb6ffd8,.35,.8);starFlash(hand,6,0xb6ffd8,.25);gs.shake=Math.max(gs.shake,.4)}}
function updPBeam(dt){const b=gs.PB;
 if(b.fade>=0){b.fade+=dt;const o=Math.max(0,1-b.fade/.4);b.outer.material.opacity=.55*o;b.core.material.opacity=.95*o;b.head.visible=false;if(b.fade>.4){gs.world.remove(b.outer,b.core,b.head);gs.PB=null}return}
 const step=110*dt;let hit=null;
 for(let k=0;k<4&&!hit;k++){b.len+=step/4;const tip=b.orig.clone().addScaledVector(b.dir,b.len);
  if(tip.length()<GR(tip)+1)hit=tip;else if(b.len>220)hit=tip;else{for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,tip)<2.4*b.w+.6){hit=tip;break}
   if(!hit){const n=carveAll(tip,2.6*b.w+.6,.5,b.dir,1.6)+carvePieces(tip,2.8*b.w+.6,4);if(n&&b.icd<=0){b.icd=.08;sparks(tip,14,16,PBEAM.sp,b.dir);dust(tip,2,1,0x9fe8c0);sfx('hit',tip,.5)}knockProps(tip,5,20,b.dir);
    for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(tip)<3)launchCar(c,b.dir)}}}
 b.icd-=dt;const tip=b.orig.clone().addScaledVector(b.dir,b.len),mid=b.orig.clone().addScaledVector(b.dir,b.len/2),w=1+.12*Math.sin(gs.T*50);
 for(const[m,r]of[[b.outer,3.2*b.w*w],[b.core,1.4*b.w]]){m.position.copy(mid);m.quaternion.setFromUnitVectors(YAX,b.dir);m.scale.set(r,b.len,r)}
 b.head.position.copy(tip);b.head.quaternion.setFromUnitVectors(ZAX,b.dir);b.head.scale.setScalar(2.2*b.w*w);
 if(Math.random()<.9)sparkV(tip.clone().add(rndDir().multiplyScalar(2)),b.dir.clone().multiplyScalar(-rnd(10,25)).add(rndDir().multiplyScalar(6)),pick(PBEAM.sp),.35);
 atmoTarget.setRGB(.15,.95,.45);gs.atmo=Math.max(gs.atmo,.6);rumble(.12);
 if(hit){novaStart(hit,PBEAM,{s:b.ks});b.fade=0}}
function fire(e,mi,target,kind){e.m.root.updateMatrixWorld(true);const mp=e.m.muzzles[mi].getWorldPosition(new V3());
 const dir=target.clone().sub(mp).normalize(),up=mp.clone().normalize();
 if(kind==='b'){dir.add(rndDir().multiplyScalar(.045)).normalize();const m=new THREE.Mesh(TRACER,new THREE.MeshBasicMaterial({color:0xffe08a}));
  m.position.copy(mp);m.quaternion.setFromUnitVectors(ZAX,dir);gs.world.add(m);gs.projs.push({m,v:dir.multiplyScalar(34),life:2.5,kind,dmg:2.5});fxSphere(mp,.35,0xffe08a,.06,.8)}
 else{const spd=19,t=target.distanceTo(mp)/spd,m=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xff7a3c}));m.scale.setScalar(.38);m.position.copy(mp);gs.world.add(m);
  gs.projs.push({m,v:dir.multiplyScalar(spd).addScaledVector(up,.5*G*.3*t),life:5,kind,dmg:e.type==='boss'?20:16});fxSphere(mp,1,0xff7a3c,.12,.7)}}
function explode(p,rad,dmg){knockProps(p,rad*1.6,15);sparks(p,20,14,[0xffb36b,0xfff1a8,0xff6a3c]);starFlash(p,rad*1.6,0xffa060,.18);burst(p,0xff8a3c,8,.5,8);burst(p,0x55504a,6,.5,6);fxSphere(p,rad,0xff8a3c,.3,.6);dust(p,3,2,0x6a625a);sfx('boom',p,.7);carveAll(p,2.6,.7,null);
 const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1),d=hd.distanceTo(p);if(d<rad)hurt(Math.round(dmg*(1-d/rad*.5)));
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<rad)explodeCar(c);
 gs.shake=Math.max(gs.shake,clamp(1-d/40,0,1)*.35)}
function updProjs(dt){const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1);
 for(const pr of gs.projs){pr.life-=dt;const p=pr.m.position,up=_v.copy(p).normalize();if(pr.kind==='s')pr.v.addScaledVector(up,-G*.3*dt);p.addScaledVector(pr.v,dt);
  const dHit=hd.distanceTo(p);
  if(pr.kind==='e'){pr.t+=dt;if(pr.t<.5)pr.v.lerp(hd.clone().sub(p).normalize().multiplyScalar(64),1-Math.exp(-.8*dt));pr.m.rotation.y+=dt*6;gs.atmo=Math.max(gs.atmo,.8);
   if(Math.random()<.8)sparkV(p.clone().add(rndDir().multiplyScalar(4)),pr.v.clone().multiplyScalar(-.3),pick([0xff4fd0,0xffffff]),.3);
   if(dHit<4||p.length()<GR(p)+1.5||solidAt(p)||pr.life<=0){novaStart(p.clone());pr.life=0}}
  else if(pr.kind==='missile'){pr.t+=dt;const want=hd.clone().sub(p).normalize(),cur=pr.v.clone().normalize(),a2=Math.acos(clamp(cur.dot(want),-1,1));
   if(pr.t>.25&&a2>1e-4){const ax=new V3().crossVectors(cur,want).normalize();cur.applyAxisAngle(ax,Math.min(a2,2.1*dt))}pr.v.copy(cur).multiplyScalar(Math.min(58,52+pr.t*4));pr.m.lookAt(p.clone().add(pr.v));gs.MISW=1;
   if(Math.random()<.9)dust(p.clone().addScaledVector(cur,-.8),.5,1,0xe0dcd4);if(dHit<2.2||p.length()<GR(p)+.3||solidAt(p)||pieceAt(p)||pr.life<=0){missileBlast(p.clone());pr.life=0}}
  else if(pr.kind==='shell'){pr.v.addScaledVector(up,-pr.g*dt);if(Math.random()<.6)sparkV(p.clone(),pr.v.clone().multiplyScalar(-.15).add(rndDir().multiplyScalar(2)),pick([0xffa040,0xffd166]),.3);if(Math.random()<.25)dust(p.clone(),.7,1,0x9a9080);
   if(dHit<2.2||p.length()<GR(p)+.3||solidAt(p)||pieceAt(p)||pr.life<=0){shellBlast(p.clone());pr.life=0}}
  else if(pr.kind==='pe'){pr.t+=dt;pr.m.rotation.y+=dt*6;gs.atmo=Math.max(gs.atmo,.5);if(Math.random()<.8)sparkV(p.clone().add(rndDir().multiplyScalar(2*pr.sz)),pr.v.clone().multiplyScalar(-.3),pick(PBALL.sp),.3);
   let hitE=false;for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,p)<pr.sz+1){hitE=true;break}
   if(hitE||p.length()<GR(p)+.6*pr.sz||solidAt(p)||pr.life<=0){novaStart(p.clone(),PBALL,{s:pr.ks});pr.life=0}}
  else if(pr.kind==='b'){if(dHit<.75){hurt(pr.dmg);pr.life=0}else if(p.length()<GR(p)||solidAt(p)){pr.life=0;burst(p,0xffe08a,1,.12,3)}}
  else if(dHit<1.3||p.length()<GR(p)+.2||solidAt(p)||pr.life<=0){explode(p,3.8,pr.dmg);pr.life=0}}
 gs.projs=gs.projs.filter(pr=>{if(pr.life>0)return true;gs.world.remove(pr.m);return false})}
let SNIPED=0;
function solidAtEx(p,skip){for(const b of gs.buildings){if(b===skip||b.mid.distanceToSquared(p)>b.br*b.br)continue;toLocal(b,p,_L);const i=Math.round(_L.x/S+(b.nx-1)/2),j=Math.floor(_L.y/S),k=Math.round(_L.z/S+(b.nz-1)/2);if(i>=0&&j>=0&&k>=0&&i<b.nx&&j<b.ny&&k<b.nz&&b.occ[idx(b,i,j,k)])return b}return null}
function sightLine(a,b,skip){const d=b.clone().sub(a),l=d.length();d.divideScalar(l);const q=new V3();for(let t=1.6;t<l-1.2;t+=1.2){q.copy(a).addScaledVector(d,t);if(q.length()<GR(q)+.2||solidAtEx(q,skip))return false}return true}
let SHW=[];gs.armorT=45;gs.lmDown=0;gs.LMS=[];
function fireShell(e,mp,chest,up){const d=chest.distanceTo(mp),Tf=clamp(d/34,1.4,3.4),tgt=chest.clone().addScaledVector(P.vel,Tf*.6),g=G*.8,mu=mp.clone().add(tgt).normalize();
 const v=tgt.clone().sub(mp).divideScalar(Tf).addScaledVector(mu,.5*g*Tf),m=new THREE.Group(),sh=new THREE.Mesh(FICO,mat(0x2c2a26)),gl=new THREE.Mesh(SPH,fxMat(0xffa040,.6));sh.scale.set(.3,.3,.6);gl.scale.setScalar(.55);m.add(sh,gl);m.position.copy(mp);gs.world.add(m);
 gs.projs.push({m,v,life:Tf+2.5,kind:'shell',g,dmg:40});fxSphere(mp,1.6,0xffd08a,.25,.7);sparks(mp,20,14,[0xffd166,0xff8a3c]);dust(mp,2.5,3,0x8a8070);sfx('boom',mp,.7)}
function shellBlast(p){const up=p.clone().normalize(),gr=GR(p);carveAll(p,4.5,.7,null,1.6);carvePieces(p,4.8,4);if(p.length()<gr+2)crater(p.clone().setLength(gr),3.6,1.5);knockProps(p,10,24);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,p)<6)damageEnemy(o,120,o.pos.clone().sub(p).normalize());for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<7)explodeCar(c);
 const ch=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1),d=ch.distanceTo(p);if(d<9){hurt(Math.round(40*(1-d/9))+8);const aw=ch.clone().sub(p);const pu=P.pos.clone().normalize();aw.addScaledVector(pu,-aw.dot(pu));if(aw.lengthSq()<.01)aw.copy(P.fwd);aw.normalize();if(d<6&&!P.rag)ragdoll(aw.multiplyScalar(32).addScaledVector(pu,14));else P.vel.addScaledVector(aw,12).addScaledVector(pu,6)}
 fxSphere(p,6,0xff8a3c,.45,.5);fxSphere(p,3,0xffffff,.3,.7);fxRing(p.clone().addScaledVector(up,.3),up,11,0xffd9b8,.5,.6);sparks(p,70,22,[0xffd166,0xff8a3c,0xffffff]);burst(p,0x3a3530,14,.7,10);dust(p,5,5,0x6a6058);
 impactFrame(p,p.distanceTo(P.pos)<45?1:0);gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/80,0,1)*.8);sfx('heavy',p);sfx('boom',p)}
function updEnemies(dt){SNIPED=0;SHW=[];gs.JETW=0;gs.MISW=0;
 const pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.2);
 for(const e of gs.enemies){
  const up=e.pos.clone().normalize(),s=e.d.s,m=e.m;
  if(e.held||e.thrown)continue;
  if(e.type==='rival'){updRival(e,dt);continue}
  if(e.type==='jet'){updJet(e,dt);continue}
  if(e.grabbed){m.armorM.emissive.setScalar(.15+.15*Math.sin(gs.T*30));continue}
  if(e.ko){e.ko.t+=dt;e.vel.addScaledVector(up,-G*dt);e.pos.addScaledVector(e.vel,dt);m.root.position.copy(e.pos);m.root.rotateOnAxis(e.ko.axis,e.ko.w*dt);
   if(e.gibbed){e.dead=true;continue}if(e.ko.t>.25&&(e.pos.length()<GR(e.pos)+.3||solidAt(e.pos))||e.ko.t>4){e.dead=true;if(e.type!=='armor'&&e.m.head){gib(m.root,e.vel.clone().multiplyScalar(.3),0);splat(e.pos,rnd(1.2,1.8))}else gs.world.remove(m.root);burst(e.pos.clone().setLength(Math.max(R+.5,e.pos.length())),e.d.armor,e.type==='tank'?14:6,e.type==='tank'?.6:.35,6)}continue}
  const to=chest.clone().sub(e.pos),dist=to.length(),tan=to.clone().addScaledVector(up,-to.dot(up));if(tan.lengthSq()>1e-6)tan.normalize();else tan.copy(perp(up));
  let sp=0;
  if(e.type==='sniper'){
   if(!e.b.occ[e.ci]){e.ko={t:0,axis:rndDir(),w:3};e.vel.copy(up).multiplyScalar(2);if(e.laser){gs.world.remove(e.laser);e.laser=null}e.b.sniper=null;continue}
  }else{
   const want=new V3(),spd=e.d.spd;
   if(e.type==='soldier'&&e.sq){const q=e.sq;if(q.anchor&&(!q.anchor.b||q.anchor.b.dead))q.anchor=null;let tgt;
    if(q.anchor){const cu=q.anchor.q.clone().normalize(),rel=P.pos.clone().normalize().sub(cu);const pd=P.pos.clone().setLength(R).distanceTo(q.anchor.q);
     if(q.t!==gs.T){q.t=gs.T;if(pd<70){const ref=perp(cu),b=Math.atan2(rel.dot(new V3().crossVectors(cu,ref)),rel.dot(ref));let d=b-q.aa;d=Math.atan2(Math.sin(d),Math.cos(d));q.aa+=clamp(d,-.6*dt,.6*dt)}else q.aa+=q.w*dt*.5}
     const ref=perp(cu),sd=ref.clone().applyAxisAngle(cu,q.aa+e.off.x*.06),ax=new V3().crossVectors(cu,sd).normalize();tgt=cu.clone().applyAxisAngle(ax,-(q.ar+e.off.y)/R).multiplyScalar(R)}
    else{if(q.t!==gs.T){q.t=gs.T;q.ang+=q.w*dt;const alt=P.pos.length()-GR(P.pos);if(alt>14){if(!q.hold){let c=new V3(),n=0;for(const o of gs.enemies)if(o.sq===q&&!o.dead){c.add(o.pos);n++}q.hold=n?c.divideScalar(n).setLength(R):e.pos.clone()}}else q.hold=null}
     if(q.hold){const hu=q.hold.clone().normalize(),r2=perp(hu);tgt=q.hold.clone().addScaledVector(r2,e.off.x*1.4).addScaledVector(new V3().crossVectors(hu,r2),e.off.y*1.4)}
     else{const ref=perp(pu),sd=ref.clone().applyAxisAngle(pu,q.ang),sd2=new V3().crossVectors(pu,sd);tgt=P.pos.clone().setLength(R).addScaledVector(sd,q.r+e.off.x).addScaledVector(sd2,e.off.y)}}
    const dv=tgt.sub(e.pos);dv.addScaledVector(up,-dv.dot(up));const dl=dv.length();
    if(dl>1.2)want.copy(dv).multiplyScalar(Math.min(spd,dl*1.2)/dl);e.stT-=dt;if(e.stT<0){e.strafe*=-1;e.stT=rnd(1.5,3.5)}if(dl<3)want.addScaledVector(new V3().crossVectors(tan,up),e.strafe*1.2)}
   else if(e.type==='soldier'){e.stT-=dt;if(e.stT<0){e.strafe*=-1;e.stT=rnd(1.5,3.5)}
    if(dist>24)want.copy(tan).multiplyScalar(spd);else if(dist<10)want.copy(tan).multiplyScalar(-spd*.8);else want.crossVectors(tan,up).multiplyScalar(e.strafe*spd*.6)}
   else if(e.type==='armor'){if(dist>85)want.copy(tan).multiplyScalar(spd);else if(dist<50)want.copy(tan).multiplyScalar(-spd)}
   else if(dist>(e.type==='boss'?13:8))want.copy(tan).multiplyScalar(spd);
   for(const o of gs.enemies)if(o!==e&&!o.ko&&o.type!=='sniper'){const d=e.pos.distanceTo(o.pos),min=(e.d.r*e.d.s+o.d.r*o.d.s)*1.6;if(d<min&&d>1e-4)want.addScaledVector(e.pos.clone().sub(o.pos).normalize(),(min-d)*3)}
   const vr=e.vel.dot(up),tv=e.vel.clone().addScaledVector(up,-vr);e.stag=(e.stag||0)-dt;if(e.stag>0)tv.multiplyScalar(Math.exp(-2*dt));else tv.lerp(want,1-Math.exp(-6*dt));
   e.vel.copy(tv).addScaledVector(up,vr-G*dt);e.pos.addScaledVector(e.vel,dt);
   const ge=GR(e.pos);if(e.pos.length()<ge){e.pos.setLength(ge);const v=e.vel.dot(up);if(v<0)e.vel.addScaledVector(up,-v)}
   if(e.type==='boss'){e.crush-=dt;if(e.crush<=0){e.crush=.25;for(const h of[2,5,8])carveAll(e.pos.clone().addScaledVector(up,h).addScaledVector(tan,1.5),3.2,1,tan)}}
   else{const c=e.pos.clone().addScaledVector(up,e.d.r*s+.1),c0=c.clone();_nA.set(0,0,0);if(collide(c,e.d.r*s,_nA)){e.pos.add(c.sub(c0));_nA.normalize();const vn=e.vel.dot(_nA);if(vn<0)e.vel.addScaledVector(_nA,-vn)}}
   sp=clamp(tv.length()/Math.max(spd,1),0,1.2)}
  orient(m.root,up,tan);m.root.position.copy(e.pos);
  e.ph+=dt*(4+6*sp);const a=Math.sin(e.ph),b=Math.cos(e.ph);
  m.legs[0].th.rotation.x=a*.7*sp;m.legs[1].th.rotation.x=-a*.7*sp;m.legs[0].kn.rotation.x=-Math.max(0,b)*sp;m.legs[1].kn.rotation.x=-Math.max(0,-b)*sp;
  e.flash-=dt;m.armorM.emissive.setScalar(e.flash>0?.6:0);m.torso.rotation.x=damp(m.torso.rotation.x,e.flash>0||e.stag>0?.4:0,12,dt);
  e.cd-=dt;
  if(e.type==='soldier'){if(e.cd<=0&&dist<48){e.bn=3;e.cd=rnd(2.2,2.8)}if(e.bn>0){e.bt-=dt;if(e.bt<=0){fire(e,0,chest,'b');sfx('shot',e.pos);e.bn--;e.bt=.12}}}
  else if(e.type==='armor'){const tl=chest.clone().sub(e.pos),fwdL=tan.clone(),hgt=tl.dot(up),hz=Math.sqrt(Math.max(1,tl.lengthSq()-hgt*hgt));m.barrel.rotation.x=clamp(Math.atan2(hgt,hz)+.12,-.15,.6);
   e.m.root.updateMatrixWorld(true);const mp=m.muzzles[0].getWorldPosition(new V3());
   if(!e.sh){m.beacon.visible=false;if(e.cd<=0&&dist<140){{{const j=perp(up).applyAxisAngle(up,rnd(0,6.28)).multiplyScalar(rnd(12,26));e.sh={t:0,fake:e.pos.clone().add(j)};sfx('charged',e.pos,.5)}}}}
   else{e.sh.t+=dt;SHW.push(e.sh.fake);m.beacon.visible=Math.sin(gs.T*(e.sh.t>2?40:14))>0;if(Math.random()<.3)dust(mp.clone(),.8,1,0x9a9080);
    if(e.sh.t>2.8){fireShell(e,mp,chest,up);e.sh=null;e.cd=rnd(6,9)}}}
  else if(e.type==='tank'){if(e.cd<=0&&dist<55){fire(e,0,chest,'s');e.cd=rnd(3,4)}
   e.st-=dt;if(e.st<=0&&dist<3.6){e.st=2;hurt(20);P.vel.addScaledVector(tan,14).addScaledVector(pu,8);fxRing(e.pos.clone().addScaledVector(up,.2),up,4,0xffffff,.3,.4)}}
  else if(e.type==='boss'){if(e.cd<=0&&dist<70){for(let i=0;i<4;i++)fire(e,i%2,chest.clone().add(rndDir().multiplyScalar(i?3.5:0)),'s');e.cd=3}
   e.st-=dt;if(e.st<=0&&dist<16){e.st=rnd(5,7);const fp=e.pos.clone().addScaledVector(up,.3);fxRing(fp,up,13,0xff3355,.5,.6);carveAll(fp,5,1,null);knockProps(fp,14,16);gs.shake=.5;
    if(P.grounded&&P.pos.distanceTo(e.pos)<13){hurt(22);P.vel.addScaledVector(tan,14).addScaledVector(pu,10)}}
   $('bossb').style.width=Math.max(0,e.hp/e.max*100)+'%'}
  else if(e.type==='sniper'){
   if(!e.laser){e.laser=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xff1030,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));gs.world.add(e.laser)}
   e.m.root.updateMatrixWorld(true);const mp=m.muzzles[0].getWorldPosition(new V3());
   if(dist>120){e.charge=Math.min(e.charge,0);e.laser.visible=false;continue}
   e.charge+=dt;
   if(e.charge<0){e.laser.visible=false;e.aim.copy(chest);continue}
   if(P.dashT>0||P.intro){e.charge=-rnd(1.4,2.4);e.laser.visible=false;if(P.dashT>0)sparks(mp,6,5,[0xff3355]);continue}
   e.losT=(e.losT||0)-dt;if(e.losT<=0){e.losT=.12;e.los=sightLine(mp,chest,e.b)}
   if(!e.los){if(e.charge>0)e.charge=-rnd(.3,.8);e.laser.visible=false;e.beep=0;continue}
   SNIPED=Math.max(SNIPED,Math.min(1,e.charge/2.3));if(e.charge<2.3)e.aim.lerp(chest,1-Math.exp(-9*dt));
   const d=e.aim.clone().sub(mp).normalize(),end=mp.clone().addScaledVector(d,mp.distanceTo(e.aim)+6),l=mp.distanceTo(end);
   e.laser.visible=true;e.laser.position.copy(mp).add(end).multiplyScalar(.5);e.laser.quaternion.setFromUnitVectors(YAX,d);
   const lock=e.charge>=1.8,w=lock?.1:.05;e.laser.scale.set(w,l,w);e.laser.material.opacity=lock?(Math.sin(gs.T*40)>0?.95:.45):.25+.4*e.charge/1.8;if(lock&&!e.beep){e.beep=1;sfx('charged',mp,.35)}
   if(e.charge>=2.45){e.beep=0;const ap=chest.clone().sub(mp),tt=Math.max(0,ap.dot(d));if(mp.clone().addScaledVector(d,tt).distanceTo(chest)<1.8){hurt(14);if(!P.rag&&gs.state==='play'){const pu2=P.pos.clone().normalize(),kd=d.clone().addScaledVector(pu2,-d.dot(pu2)).normalize();ragdoll(kd.multiplyScalar(42).addScaledVector(pu2,14))}}
    fxBeam(mp,end,0xff6a80,.3,.2,.9);sfx('laser',mp);e.charge=-rnd(2.5,4)}}}
 gs.enemies=gs.enemies.filter(e=>{if(!e.dead)return true;if(e.laser)gs.world.remove(e.laser);return false})}
function updSpawns(dt){
 if(gs.clearT>0||gs.bossDone)return;
 const cnt=t=>gs.enemies.filter(e=>e.type===t&&!e.ko).length;
 gs.squadT-=dt;gs.tankT-=dt;gs.sniperT-=dt;gs.armorT-=dt;
 gs.jetT-=dt;if(gs.jetT<=0){if(cnt('jet')<2)spawnJet();gs.jetT=rnd(40,60)}
 if(gs.armorT<=0){if(cnt('armor')<2){const p=spawnPoint(70,100);if(p)spawnEnemy('armor',p)}gs.armorT=rnd(35,50)}
 if(gs.squadT<=0){if(cnt('soldier')<32){spawnSquad();if(Math.random()<.35)setTimeout(()=>{if(gs.state==='play')spawnSquad()},2500)}gs.squadT=rnd(7,11)}
 if(gs.tankT<=0){if(cnt('tank')<2){const p=spawnPoint(30,45);if(p)spawnEnemy('tank',p)}gs.tankT=rnd(22,32)}
 if(gs.sniperT<=0){if(cnt('sniper')<6)placeSniper();gs.sniperT=rnd(12,18)}}

// ---------- items
function spawnOrb(pos){const it=pick(ITEMS),m=new THREE.Mesh(ORBG,TOON({color:it.col,emissive:it.col,emissiveIntensity:.7,flatShading:true}));
 m.position.copy(pos);gs.world.add(m);gs.orbs.push({m,it,base:pos.clone(),up:pos.clone().normalize()})}
function spawnHeal(pos){const g=new THREE.Group(),m=TOON({color:0xff4d6d,emissive:0xff2050,emissiveIntensity:.8});for(const[sx,sy]of[[.9,.3],[.3,.9]]){const b=new THREE.Mesh(BOXG,m);b.scale.set(sx,sy,.3);g.add(b)}
 const gl=new THREE.Mesh(SPH,fxMat(0xff6a88,.35));gl.scale.setScalar(.8);g.add(gl);g.position.copy(pos);gs.world.add(g);gs.orbs.push({m:g,heal:true,base:pos.clone(),up:pos.clone().normalize()})}
function maybeHeal(pos){if(Math.random()<.05)spawnHeal(pos.clone().setLength(Math.max(GR(pos)+1.2,pos.length())))}
function grant(it){items[it.k]++;sfx('pickup');if(it.k==='hide'){P.max+=25;P.hp+=25}renderItems();toast(it.name,it.desc)}
function updOrbs(dt){const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1);
 for(const o of gs.orbs){o.m.position.copy(o.base).addScaledVector(o.up,Math.sin(gs.T*3)*.3);o.m.rotation.y+=dt*2;if(o.m.position.distanceTo(hd)<2.4){o.got=true;gs.world.remove(o.m);if(o.heal){P.hp=Math.min(P.max,P.hp+25);sfx('pickup');toast('+25 health','')}else grant(o.it)}}
 gs.orbs=gs.orbs.filter(o=>!o.got)}

// ---------- HUD and flow
function updateObj(){$('lv').textContent='Planet 1 · '+(cities.length?cityName():'Metro');$('obj').textContent=gs.bossDone?'City razed. Free play':gs.boss?'Defeat the Rival':`Buildings ${Math.min(gs.destroyed,GOAL)} / ${GOAL}  ·  Landmarks ${gs.lmDown} / ${Math.min(LMGOAL,gs.LMS.length)}`}
function renderItems(){$('items').innerHTML=ITEMS.filter(i=>items[i.k]).map(i=>`<span class="chip" style="--c:#${i.col.toString(16).padStart(6,'0')}"><b></b>${i.name}<em>×${items[i.k]}</em></span>`).join('')}
function toast(t,d){const el=$('toast');el.innerHTML='';const s=document.createElement('strong');s.textContent=t;el.append(s,d);el.classList.add('on');gs.toastT=2.4}
const OVP0=document.getElementById('ovP').textContent;
function overlay(t,p,b,alt){$('ovB4').hidden=t!=='Paused'&&t!=='Run over'&&t!=='City razed';document.body.classList.remove('playing');gs.lmb=false;joy.x=joy.y=0;$('ovT').textContent=t;$('ovP').textContent=p;$('ovB').textContent=b;$('ovB2').hidden=!alt;$('ovB3').hidden=t!=='Planet breaker'&&t!=='Run over'&&t!=='City razed';$('keys').hidden=$('note').hidden=t!=='Planet breaker';$('ov').style.display='flex'}
function lock(){if(gs.noLock)return;try{const r=renderer.domElement.requestPointerLock();if(r&&r.catch)r.catch(()=>{gs.noLock=true})}catch(e){gs.noLock=true}}
function resetRun(){for(const k in items)items[k]=0;P.max=150;P.hp=150;renderItems();buildWorld()}
function toMenu(){$('death').classList.remove('on');if(document.exitPointerLock)document.exitPointerLock();resetRun();gs.rags=[];P.rag=0;P.intro=null;P.knockT=0;P.dashT=0;P.vel.set(0,0,0);gs.capeReady=false;gs.menuK=1;gs.state='start';
 overlay('Planet breaker',OVP0,'Play',false);$('ov').classList.add('menu')}
function play(){ac();$('death').classList.remove('on');if(gs.state==='start'){const v=menuView();P.pos.copy(v.hp);P.fly=true;P.vel.set(0,0,0);P.fwd.copy(v.hf);P.intro={t:0,hx:0};gs.pitch=-.4}gs.state='play';$('ov').classList.remove('menu');$('ov').style.display='none';document.body.classList.add('playing');lock()}
$('ovB').onclick=()=>{if(gs.state==='dead')resetRun();play()};
$('ovB2').onclick=()=>{resetRun();play()};
$('ovB4').onclick=()=>toMenu();
$('ovB3').onclick=()=>{const fromMenu=gs.state==='start';if(!fromMenu)resetRun();play();if(fromMenu)P.introBoss=true;else setTimeout(()=>{if(!gs.boss&&!gs.bossDone)spawnBoss()},50)};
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

function step(dt){
 gs.T+=dt;autoCamStep(dt);gs.yaw+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*2.2*dt;
 updPlayer(dt);updAb(dt);updHold(dt);updThrown(dt);updEnemies(dt);updTrails(dt);updWater(dt);updRags(dt);updGibs(dt);updProjs(dt);updPieces(dt);
 for(const b of dirty)structural(b);dirty.clear();
 updCars(dt);updProps(dt);updNovas(dt);updConverge(dt);updOrbs(dt);updSpawns(dt);
 if(gs.clearT>0){gs.clearT-=dt;if(gs.clearT<=0){gs.state='clear';if(document.exitPointerLock)document.exitPointerLock();
  overlay('City razed','The Warden is down and stage one is cleared. Keep smashing what is left, or start a fresh run with a new city.','Keep smashing',true)}}
 if(Math.floor(gs.T*2)!==Math.floor((gs.T-dt)*2))$('lv').textContent='Planet 1 · '+cityName();
 if(gs.toastT>0){gs.toastT-=dt;if(gs.toastT<=0)$('toast').classList.remove('on')}}
function hud(){{const jw=$('jetw');const show=(gs.JETW||gs.MISW)&&gs.state==='play';jw.style.display=show?'block':'none';if(show){jw.textContent=gs.MISW?'INCOMING MISSILE · DASH':'JET LOCKING ON';jw.style.opacity=.6+.4*Math.sin(gs.T*(gs.MISW?30:10))}}{const lr=P.hp/P.max,lo=$('lowhp');lo.style.opacity=(gs.state==='play'||gs.state==='dying')&&lr<.3?(.35+.65*(1-lr/.3))*(.65+.35*Math.sin(gs.T*(lr<.15?9:5))):0}{const box=$('lms');if(box){while(box.children.length<gs.LMS.length){const d=document.createElement('div');d.className='lm';box.appendChild(d)}
  gs.LMS.forEach((L,i)=>{const el=box.children[i];if(!L.b||L.b.dead||gs.state!=='play'||gs.boss||gs.bossDone){el.style.display='none';return}const tp=L.b.mid.clone().addScaledVector(L.b.up,L.b.ny*.5+3),v=tp.clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}
   if(!L.seen){el.style.display='none';L.chk=(L.chk||0)-1;if(L.chk<=0){L.chk=12;if(!beh&&Math.abs(v.x)<.95&&Math.abs(v.y)<.95&&camera.position.distanceTo(L.b.mid)<300&&(sightLine(camera.position,L.b.mid,L.b)||sightLine(camera.position,tp,L.b))){L.seen=true;toast('Landmark discovered',L.def.name)}}if(!L.seen)return}
   const off=beh||Math.abs(x)>.94||Math.abs(y)>.9;if(off){x=clamp(x/Math.max(.2,Math.abs(y)+Math.abs(x))*1.4,-.9,.9);y=.8-i*.07}el.style.display='block';el.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px)`;
   const t=`◆ ${L.def.name} · ${Math.round(tp.distanceTo(P.pos))}m`;if(el._t!==t){el._t=t;el.textContent=t}el.classList.toggle('edge',off)})}}{const sm=$('shellmark'),sw=$('shellw');if(SHW.length&&gs.state==='play'){const v=SHW[0].clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}const off=beh||Math.abs(x)>.9||Math.abs(y)>.85;if(off){const m=Math.max(Math.abs(x)/.9,Math.abs(y)/.83);x/=m;y/=m}
  sm.style.display='block';sm.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px) scale(${1+.15*Math.sin(gs.T*14)})`;sw.style.display='block'}else{sm.style.display='none';sw.style.display='none'}}if(TOUCH)for(const k of['ball','beam','laser']){const b=document.querySelector('#touch [data-a='+k+']');if(!b)continue;const c=ABCD[k]||0,f=c/12;b.style.setProperty('--cd',f.toFixed(3));b.classList.toggle('cd',c>0);const tx=c>0?Math.ceil(c)+'s':{ball:'Ball',beam:'Beam',laser:'Laser'}[k];if(b.textContent!==tx)b.textContent=tx}
 {const ac=$('abcd');if(ac){const f=(k,n,l)=>`<span class="ab${ABCD[k]>0?' cd':''}"><b>${n}</b>${ABCD[k]>0?ABCD[k].toFixed(1)+'s':l}</span>`;const h=f('ball','Q','Ball')+f('beam','E','Beam')+f('laser','R','Laser')+`<span class="ab${P.ccd>0?' cd':''}"><b>Hold LMB</b>${P.ccd>0?P.ccd.toFixed(1)+'s':'Smash'}</span>`;if(ac._h!==h){ac._h=h;ac.innerHTML=h}}}{const tg=$('target');tg.style.display=SNIPED>0&&gs.state==='play'?'block':'none';if(SNIPED>0)tg.style.opacity=.55+.45*Math.sin(gs.T*(SNIPED>.78?40:12))}{const pe=$('prompt');const show=gs.boss&&!gs.boss.dead&&gs.boss.st==='dazed'&&!gs.HOLD&&gs.state==='play';pe.style.display=show?'block':'none';if(show)pe.textContent=TOUCH?'Rival dazed! Tap GRAB to grab him · Dash + charged punch to launch him':'Rival dazed! RIGHT CLICK to grab him · SHIFT + charged punch to launch him'}
 $('hpb').style.width=P.hp/P.max*100+'%';$('stb').style.width=P.stam*100+'%';$('stw').classList.toggle('low',P.stam<.12);$('hpt').textContent=`${Math.ceil(P.hp)} / ${P.max}`;
 let rad=curRad(),pp=punchPoint(rad),hot=false,ch=P.charge>0,cy=false;
 if(gs.grab&&gs.grab.p){rad=gs.grab.k==="tank"||gs.grab.k==="car"?2.2:grabRad();pp=gs.grab.p.clone();cy=true}else if(gs.HOLD){rad=.9;pp=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.35).addScaledVector(camDir(),8);cy=true}else hot=gs.state==='play'&&inRange(pp,rad);
 ret.position.copy(pp);retDisc.position.copy(pp);ret.quaternion.copy(camera.quaternion);retDisc.quaternion.copy(camera.quaternion);
 ret.scale.setScalar(rad);retDisc.scale.setScalar(rad);ret.material.color.set(cy?0x7ff5e9:ch?0xff5c3a:hot?0xffb36b:0xffffff);ret.material.opacity=cy||ch?.9:hot?.8:.28;retDisc.material.opacity=cy?.08+.15*P.gcharge:ch?.1+.15*P.charge:hot?.16:.05;retDisc.material.color.set(cy?0x7ff5e9:0xffb36b);
 ret.visible=retDisc.visible=false;
 {const bm=$('bossmark');if(gs.boss&&gs.state==='play'){const bp=gs.boss.pos.clone().addScaledVector(gs.boss.pos.clone().normalize(),2.2*gs.boss.d.s),v=bp.clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}
  const off=beh||Math.abs(x)>.92||Math.abs(y)>.88;if(off){const m=Math.max(Math.abs(x)/.92,Math.abs(y)/.86);x/=m;y/=m}
  bm.style.display='block';bm.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px) rotate(${off?Math.atan2(-y,x)*180/Math.PI+90:0}deg)`;bm.classList.toggle('edge',off)}else bm.style.display='none'}
 const s=pp.project(camera);$('cross').style.transform=`translate(${(s.x+1)/2*innerWidth}px,${(1-s.y)/2*innerHeight}px)`}

// ---------- touch controls (phones and tablets): joystick to move, drag to look, buttons for everything else
const joy={x:0,y:0};let autoCam=true,lastLook=-9;
// auto camera (touch): steering sideways swings the view round to follow, and the view levels out when you stop dragging
function autoCamStep(dt){if(!TOUCH||!autoCam||gs.state!=='play'||gs.grab)return;const idle=gs.T-lastLook;if(idle<.7)return;
 const k=Math.min(1,(idle-.7)*2);gs.yaw+=joy.x*Math.min(1,Math.abs(joy.x)*1.4)*1.7*dt*k;if(!P.fly&&!gs.lmb)gs.pitch=damp(gs.pitch,-.2,1.6*k,dt)}
function spaceDown(){if(gs.grab||P.rag||P.intro)return;P.spaceT=0;if(!P.fly&&(P.grounded||P.jumps<2)){const up=P.pos.clone().normalize();P.vel.addScaledVector(up,14-P.vel.dot(up));if(!P.grounded)P.flipT=0;P.jumps=P.grounded?1:P.jumps+1;P.grounded=false}}
function spaceUp(){if(P.fly&&P.spaceT<.2&&P.flyT>.35&&gs.state==='play')P.fly=false}
function punchDown(){if(gs.state!=='play'||gs.grab||P.rag||P.intro)return;if(gs.HOLD){if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62)return;throwHeld();return}gs.lmb=true;P.hold=0;punch(0)}
function punchUp(){if(gs.lmb&&P.charge>.05){punch(P.charge)}gs.lmb=false;P.hold=0;P.charge=0}
if(TOUCH){document.body.classList.add('touch');gs.noLock=true;
 $('keys').innerHTML='<kbd>Left stick</kbd><span>Move (or fly where you look)</span><kbd>Drag right side</kbd><span>Look around</span><kbd>Punch</kbd><span>Tap to punch, hold to charge a smash. Throws what you are holding</span><kbd>Grab</kbd><span>Tap a soldier, hold on tanks, cars, walls or the ground to rip them up. Tap again to drop</span><kbd>Ball / Beam</kbd><span>Hold to charge a special, release to fire it (12s cooldown)</span><kbd>Laser</kbd><span>Tap for 2 seconds of cutting eye lasers where you look (12s cooldown)</span><kbd>Jump</kbd><span>Tap twice to double jump, hold after jumping to fly</span><kbd>Dash</kbd><span>Smash straight through buildings</span><kbd>Down</kbd><span>Sink while flying</span>';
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
 pad.addEventListener('pointermove',e=>{if(e.pointerId!==lid||gs.state!=='play')return;lastLook=gs.T;gs.yaw+=(e.clientX-lx)*.0058;gs.pitch=clamp(gs.pitch-(e.clientY-ly)*.0048,-1.1,.75);lx=e.clientX;ly=e.clientY});
 const lend=e=>{if(e.pointerId===lid)lid=null};pad.addEventListener('pointerup',lend);pad.addEventListener('pointercancel',lend);
 const acts={punch:[punchDown,punchUp],grab:[()=>startGrab(),()=>releaseGrab()],jump:[()=>{keys.Space=true;spaceDown()},()=>{keys.Space=false;spaceUp()}],
  dash:[()=>{if(!gs.grab)startDash()},()=>{P.dashHeld=false}],cam:[()=>{autoCam=!autoCam;document.querySelector('[data-a=cam]').textContent=autoCam?'Auto':'Free';toast(autoCam?'Auto camera':'Free camera',autoCam?'The view follows where you steer':'Drag to look around')},()=>{}],down:[()=>{keys.KeyC=true},()=>{keys.KeyC=false}],ball:[()=>abStart('ball'),()=>abRelease('ball')],beam:[()=>abStart('beam'),()=>abRelease('beam')],laser:[()=>laserStart(),()=>{}],pause:[()=>{if(gs.state==='play'){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}},()=>{}]};
 document.querySelectorAll('#touch [data-a]').forEach(b=>{const[d,u]=acts[b.dataset.a];
  b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){};b.classList.add('on');d()});
  const up=e=>{b.classList.remove('on');u()};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)});
 document.addEventListener('contextmenu',e=>e.preventDefault())}

buildWorld();renderItems();
let last=performance.now();
function loop(now){requestAnimationFrame(loop);const rdt=Math.min(.033,(now-last)/1000);last=now;let dt=rdt;if(gs.hitstop>0){gs.hitstop-=rdt;dt=rdt*.06}
 if(gs.frozen){}else if(gs.state==='play'||gs.state==='dying'){step(dt);if(gs.state==='dying'&&performance.now()-dieAt>2600)showDeath()}else if(gs.state==='start'){gs.T+=dt;P.fly=true;P.vel.set(0,0,0);menuPose()}
 if(gs.state!=='start'&&gs.menuK>0)gs.menuK=Math.max(0,gs.menuK-rdt/1.8);
 if(!gs.frozen&&(gs.state==='play'||gs.state==='start'||gs.state==='dying')){animHero(dt);updCape(dt);updAuras(dt);updGhosts(dt);updFx(dt);updChunks(dt);updDust(dt);updSparks(dt);updDrops(dt);updJetAudio();updStars(dt);updMotes(dt)}
 updCamera(rdt);hud();renderFrame(rdt)}
requestAnimationFrame(loop);
window.__pb={gs,P,get buildings(){return gs.buildings},get enemies(){return gs.enemies},get pieces(){return gs.pieces},spawnEnemy,spawnPoint,carveAll,items,get state(){return gs.state},get destroyed(){return gs.destroyed},
 setPitch:v=>{gs.pitch=v},spawnJet,abStart,abRelease,get TRAILS(){return TRAILS},laserStart,get LZ(){return LZ},dust,ABCD,gore,GIBS,SPLATS,damageEnemy,jetShatter,WAT,waterR,waterDepth,animHero,get cars(){return gs.cars},DANGER,get edges(){return gs.edges},get walist(){return walist},splash,strike,updDrops,crater,hAt,ripGround,hurt,throwHeld,get LMS(){return gs.LMS},LMDEFS,makeStruct,carvePieces,novaStart,pieceAt,get PB(){return gs.PB},HIP,setHold:h=>{gs.HOLD=h},ragdollEnemy,rivalSlam,punch,get rags(){return gs.rags},camDbg:()=>[camera.up.toArray().map(x=>x.toFixed(2)).join(","),P.intro&&P.intro.to?1:0,camera.position.distanceTo(P.pos).toFixed(1),hero.root.position.distanceTo(P.pos).toFixed(1),camera.fov.toFixed(0)],MENU,get menuK(){return gs.menuK},setMenuK:v=>{gs.menuK=v},ragdoll,get HOLD(){return gs.HOLD},updDust,updAuras,updSparks,get cities(){return cities},get rivers(){return rivers},get bridges(){return gs.bridges},GR,get props(){return gs.props},perp,hero,ret,crack,get grab(){return gs.grab},grabProbe,get thrown(){return gs.thrown},startGrab,releaseGrab,startDash,spectate:(p,t,u)=>{gs.spec=p?{p,t,u}:null},setImp:(t,h,p)=>{gs.impT=t;gs.impHeavy=h;if(p)impP.copy(p)},freeze:v=>{gs.frozen=v},cape:()=>({cp,M:hero.torso.matrixWorld}),updGhosts,updFx,cmap,cinv,solidAt,spawnBoss,placeSniper,spawnSquad,step,hud,updChunks,updCape};
export {MENU,ORIG,abCancel,abRelease,grant,joy,maybeHeal,overlay,spaceAlt,spawnOrb,toast,updateObj};
