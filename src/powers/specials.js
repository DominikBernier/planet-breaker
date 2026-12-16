import {SZ} from '../core/constants.js';
import {AC,AU,sfx} from '../audio/sound.js';
import {camera} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {V3,pick,rnd,rndDir} from '../core/util.js';
import {capDist,damageEnemy} from '../enemies/enemies.js';
import {jetShatter} from '../enemies/jets.js';
import {novaStart,rumble} from '../enemies/rival.js';
import {dust} from '../fx/debris.js';
import {atmoTarget,converge,fxBeam,fxRing,fxSphere} from '../fx/effects.js';
import {sparks,starFlash} from '../render/look.js';
import {toast} from '../ui/hud.js';
import {HEROBEAM,beamFadeView,beamView,laserView,launchChargeOrb,makeBeamFx,makeChargeOrb,makeLaserFx,placeFx,removeBeamFx,removeLaserFx,removeModel,scaleFx,spinRing,worldPos} from '../views/fx-models.js';
import {camDir,hero,sparkV} from '../views/hero.js';
import {carveAll,solidAt} from '../world/buildings.js';
import {explodeCar,launchCar} from '../world/cars.js';
import {carvePieces,pieceAt} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater,waterR} from '../world/water.js';
// ---------- the hero's own energy attacks: Q charges a golden energy ball, E an emerald beam
const PBALL={c1:0xfffbe8,c2:0xffb52e,c3:0xffd86b,ring:0xffe6a8,sp:[0xffd166,0xffffff,0xff9b3c,0xfff1a8],at:[1,.62,.12]},PBEAM={c1:0xf0fff4,c2:0x2fe88a,c3:0x8affc0,ring:0xc8ffe0,sp:[0x5affa0,0xffffff,0xb6ff6a,0x2fe88a],at:[.15,.95,.45]};
gs.PB=null;
const ABCD={ball:0,beam:0,laser:0};
function abStart(kind){if(gs.state!=='play'||P.ab||gs.PB||LZ||P.rag||P.intro||gs.grab||gs.HOLD)return;if(ABCD[kind]>0){sfx('whiff');toast(kind==='ball'?'Energy ball recharging':'Beam recharging',ABCD[kind].toFixed(1)+'s');return}
 const pal=kind==='ball'?PBALL:PBEAM,o=makeChargeOrb(pal,kind);
 P.ab={kind,t:0,o,pal,pos:new V3(),sz:1};sfx('charged',null,.6)}
function abPoint(kind){const up=P.pos.clone().normalize(),f=camDir(),r=new V3().crossVectors(P.fwd,up).normalize(),q=Math.min(1,P.ab?P.ab.t/TUNE.specials.chargeTime:1);
 if(kind==='ball')return P.pos.clone().addScaledVector(up,1.5*SZ).addScaledVector(f,1.2*SZ+(.25+1.5*q)*.9);
 return P.pos.clone().addScaledVector(up,1.15*SZ).addScaledVector(r,.75*SZ).addScaledVector(P.fwd,-.35*SZ)}
function updAb(dt){ABCD.ball=Math.max(0,ABCD.ball-dt);ABCD.beam=Math.max(0,ABCD.beam-dt);ABCD.laser=Math.max(0,ABCD.laser-dt);updLaser(dt);const A=P.ab;if(A){A.t+=dt;const q=Math.min(1,A.t/TUNE.specials.chargeTime),p=abPoint(A.kind);A.pos.copy(p);placeFx(A.o,A.pos);
  const sz=A.kind==='ball'?(.25+1.5*q):(.2+.9*q);A.sz=sz*(1+.08*Math.sin(gs.T*34));scaleFx(A.o,A.sz);spinRing(A.o,dt*(2+6*q));
  if(Math.random()<.55)converge(p,1+Math.round(q*2),7,20,A.pal.sp,.08+q*.05);for(let i=0;i<(Math.random()<.5?1:0)+q*1.5;i++){const src=p.clone().add(rndDir().multiplyScalar(rnd(5,12)));sparkV(src,p.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(A.pal.sp),.4)}
  if(Math.random()<.12+q*.2)fxBeam(p,p.clone().add(rndDir().multiplyScalar(sz*rnd(1.2,2.2))),pick([0xffffff,A.pal.c3]),.05+.04*q,.07,.95);
  atmoTarget.setRGB(A.pal.at[0],A.pal.at[1],A.pal.at[2]);gs.atmo=Math.max(gs.atmo,q*.6);rumble(.03+.08*q);if(q>=1&&!A.full){A.full=1;starFlash(p,4,0xffffff,.2);sfx('charged',p,.4)}}
 if(gs.PB)updPBeam(dt)}
// R: eye lasers. a thin cutting beam for 3s that follows where you look; it slices through buildings, falling pieces,
// the ground, cars and enemies, with no explosion: just molten sparks and a glowing cut
let LZ=null,LZA=null;
function laserStart(){if(gs.state!=='play'||LZ||P.ab||gs.PB||P.rag||P.intro||gs.grab||gs.HOLD)return;if(ABCD.laser>0){sfx('whiff');toast('Laser recharging',ABCD.laser.toFixed(1)+'s');return}
 ABCD.laser=TUNE.specials.laserCooldown;
 LZ={t:0,fx:makeLaserFx(),gT:0,sT:0,last:null};sfx('charged',null,.5);starFlash(P.pos.clone().addScaledVector(P.pos.clone().normalize(),2*SZ),3,0xff8a9a,.15)}
function laserEnd(){if(!LZ)return;removeLaserFx(LZ.fx);LZ=null;if(LZA&&AC)LZA.g.gain.setTargetAtTime(0,AC.currentTime,.05)}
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
  for(const c of gs.cars)if(!c.dead&&!c.held&&!c.thrown&&c.pos.distanceToSquared(q)<3){hit=q;kind='c';he=c;break}if(he)break}
 if(!hit)hit=o.clone().addScaledVector(f,260);
 // the beams: one from each eye
 const hw=worldPos(hero.sockets.head);const rt=new V3().crossVectors(P.fwd,up).normalize(),fl=1+.25*Math.sin(gs.T*70);
 laserView(LZ.fx,hw,hit,P.fwd,rt,up,a,fl,!!kind);
 // small glowing motes crackling along the beams
 {const e0=hw.clone().addScaledVector(P.fwd,.3),dl=hit.distanceTo(e0);for(let i=0;i<4;i++){const q=e0.clone().lerp(hit,Math.random()*Math.min(1,60/(dl||1)));sparkV(q.add(rndDir().multiplyScalar(rnd(.1,.45))),rndDir().multiplyScalar(rnd(1,3)).addScaledVector(f,rnd(2,6)),pick([0xff3b5c,0xff8a9a,0xffd0d8,0xffb36b]),rnd(.15,.3))}}
 let cut=false;
 if(a>.4&&kind){
  if(kind==='b'||kind==='p'){const n=carveAll(hit,1.05,.06,f,.4)+carvePieces(hit,1.15,1);if(n)cut=true}
  else if(kind==='g'){LZ.gT-=dt;if(LZ.gT<=0&&(!LZ.last||LZ.last.distanceTo(hit)>.9)){LZ.gT=.07;LZ.last=hit.clone();crater(hit.clone().setLength(GR(hit)),1.15,.6);cut=true}}
  else if(kind==='e'){cut=true;if(he.type==='jet'){he.lastHit=hit.clone();jetShatter(he,f.clone(),hit)}else damageEnemy(he,(he.type==='rival'||he.type==='boss'?TUNE.specials.laserDpsBoss:he.type==='armor'?TUNE.specials.laserDpsTank:TUNE.specials.laserDps)*dt,null,hit.clone())}
  else if(kind==='c'){explodeCar(he);cut=true}
  knockProps(hit,1.6,6,f);
  if(kind!=='w')for(let i=0;i<(cut?3:1);i++)sparkV(hit.clone(),rndDir().addScaledVector(hit.clone().normalize(),.8).normalize().multiplyScalar(rnd(6,16)),pick([0xffd166,0xff7a2e,0xfff1c0,0xff3b5c]),rnd(.3,.6));
  LZ.sT-=dt;if(LZ.sT<=0){LZ.sT=.09;dust(hit.clone(),kind==='w'?1.4:.7,1,kind==='w'?0xe6f2f6:0x4a4246);if(cut||kind==='w')sfx('laser',hit,.25)}}
 laserHum(a,cut);rumble(.02);atmoTarget.setRGB(.9,.25,.35);gs.atmo=Math.max(gs.atmo,.18*a)}
function abCancel(){const A=P.ab;if(!A)return;P.ab=null;const p=A.pos.clone();removeModel(A.o);sparks(p,18,9,A.pal.sp);fxSphere(p,1.5,A.pal.c3,.25,.5);sfx('whiff')}
function abRelease(kind,dirO){const A=P.ab;if(!A||A.kind!==kind)return;P.ab=null;const q=Math.min(1,A.t/TUNE.specials.chargeTime),p=A.pos.clone();removeModel(A.o);
 if(q<.18){sparks(p,10,6,A.pal.sp);return}
 const f=dirO?dirO.clone():camDir(),ks=.3+.7*q;P.abT=0;ABCD[kind]=TUNE.specials.cooldown;
 if(kind==='ball'){const g=launchChargeOrb(A.o,p);
  gs.projs.push({pos:p.clone(),m:g,v:f.clone().multiplyScalar(TUNE.specials.ballSpeed),life:4,kind:'pe',ks,sz:A.sz,t:0});sfx('whoosh',p);sfx('heavy',p,.4);fxRing(p,f,2.2*A.sz,0xffe6a8,.3,.8);gs.shake=Math.max(gs.shake,.3)}
 else{const fx=makeBeamFx(HEROBEAM);
  const up=P.pos.clone().normalize(),hand=P.pos.clone().addScaledVector(up,1.55*SZ).addScaledVector(new V3().crossVectors(P.fwd,up).normalize(),.45*SZ).addScaledVector(f,1.2*SZ);
  gs.PB={orig:hand,dir:f.clone(),len:0,fx,fade:-1,icd:0,ks,w:ks};sfx('heavy',hand);sfx('whoosh',hand);fxRing(hand,f,4*ks,0xb6ffd8,.35,.8);starFlash(hand,6,0xb6ffd8,.25);gs.shake=Math.max(gs.shake,.4)}}
function updPBeam(dt){const b=gs.PB;
 if(b.fade>=0){b.fade+=dt;const o=Math.max(0,1-b.fade/.4);beamFadeView(b.fx,o);if(b.fade>.4){removeBeamFx(b.fx);gs.PB=null}return}
 const step=110*dt;let hit=null;
 for(let k=0;k<4&&!hit;k++){b.len+=step/4;const tip=b.orig.clone().addScaledVector(b.dir,b.len);
  if(tip.length()<GR(tip)+1)hit=tip;else if(b.len>220)hit=tip;else{for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,tip)<2.4*b.w+.6){hit=tip;break}
   if(!hit){const n=carveAll(tip,2.6*b.w+.6,.5,b.dir,1.6)+carvePieces(tip,2.8*b.w+.6,4);if(n&&b.icd<=0){b.icd=.08;sparks(tip,14,16,PBEAM.sp,b.dir);dust(tip,2,1,0x9fe8c0);sfx('hit',tip,.5)}knockProps(tip,5,20,b.dir);
    for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(tip)<3)launchCar(c,b.dir)}}}
 b.icd-=dt;const tip=b.orig.clone().addScaledVector(b.dir,b.len),mid=b.orig.clone().addScaledVector(b.dir,b.len/2),w=1+.12*Math.sin(gs.T*50);
 beamView(b.fx,mid,tip,b.dir,b.len,3.2*b.w*w,1.4*b.w,2.2*b.w*w);
 if(Math.random()<.9)sparkV(tip.clone().add(rndDir().multiplyScalar(2)),b.dir.clone().multiplyScalar(-rnd(10,25)).add(rndDir().multiplyScalar(6)),pick(PBEAM.sp),.35);
 atmoTarget.setRGB(.15,.95,.45);gs.atmo=Math.max(gs.atmo,.6);rumble(.12);
 if(hit){novaStart(hit,PBEAM,{s:b.ks});b.fade=0}}
gs.armorT=45;gs.lmDown=0;gs.LMS=[];
export {ABCD,LZ,PBALL,abCancel,abRelease,abStart,laserStart,updAb};
