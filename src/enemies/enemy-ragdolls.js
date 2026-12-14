import {sfx} from '../audio/sound.js';
import {G,R} from '../core/constants.js';
import {gs} from '../core/state.js';
import {V3,basis,perp,pick,rnd} from '../core/util.js';
import {capDist,damageEnemy} from './enemies.js';
import {gore,unflash} from './gore.js';
import {bossDie} from './rival.js';
import {burst,chunk,dust} from '../fx/debris.js';
import {fxRing,fxSphere} from '../fx/effects.js';
import {_qr,_rgY} from '../hero/ragdoll.js';
import {maybeHeal} from '../powers/items.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {toast} from '../ui/hud.js';
import {poseEnemy,removeModel} from '../views/fx-models.js';
import {carveAll} from '../world/buildings.js';
import {launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater} from '../world/water.js';
// ---------- enemy ragdolls: launched by a dashing charged punch, they tumble through buildings and plough the ground
gs.rags=[];
function ragdollEnemy(e,dir,at,quiet){const up=e.pos.clone().normalize(),rv=e.type==='rival',tk=e.type==='tank';
 if(e.laser){removeModel(e.laser);e.laser=null}if(e.b)e.b.sniper=null;if(rv){if(e.ball){removeModel(e.ball);e.ball=null}if(e.orbB){removeModel(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;e.st='rag';e.hp-=140;e.flash=.25}
 e.thrown=true;e.grabbed=false;if(!rv)unflash(e);const sp=rv?85:tk?62:78;dir=dir.clone().addScaledVector(up,-dir.dot(up)).normalize();
 e.rg={vel:dir.clone().multiplyScalar(sp).addScaledVector(up,rv?18:tk?12:16),ax:new V3(rnd(-1,1),rnd(-.3,.3),rnd(-1,1)).normalize(),ang:0,t:0,free:9,skid:false,d:0,hd:dir.clone()};gs.rags.push(e);if(!rv&&Math.random()<.55)gore(e,at||null,dir,1);
 const c=(at||e.pos).clone();if(!quiet||rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.18:quiet?.06:.12);gs.shake=Math.max(gs.shake,rv?1:.6);starFlash(c,rv?14:8,0xffffff,.24);sparks(c,rv?90:40,24,null,dir);fxRing(c,dir,rv?9:5,0xffffff,.4,.6);sfx('heavy',c);
 if(rv)toast('Launched!','')}
function ragShock(p,big){const up=p.clone().normalize();fxRing(p.clone().addScaledVector(up,.3),up,big?10:7,0xffffff,.45,.6);fxSphere(p,big?4:2.6,0xffb36b,.3,.5);sparks(p,big?40:24,16);dust(p,big?4:2.6,3);knockProps(p,big?9:6,20);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,p)<(big?7:5))damageEnemy(o,150,o.pos.clone().sub(p).normalize());
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(p)<(big?8:5))launchCar(c,c.pos.clone().sub(p).normalize());sfx('boom',p,.7)}
const _rgX=new V3(1,0,0);
function updRags(dt){for(const e of gs.rags){const g=e.rg,m=e.m,s=e.d.s,rv=e.type==='rival',tk=e.type==='tank';g.t+=dt;g.free+=dt;let up=e.pos.clone().normalize();
  g.vel.addScaledVector(up,-(G+62)*dt);if(!g.skid)g.ang+=dt*(7+g.vel.length()*.08);
  e.pos.addScaledVector(g.vel,dt);up=e.pos.clone().normalize();const sp=g.vel.length(),d=g.vel.clone().divideScalar(sp||1),c=e.pos.clone().addScaledVector(up,s*.9);
  const n=carveAll(c,rv?3.4:tk?2.6:1.5,.7,d,1.5)+carvePieces(c,rv?3.6:tk?2.8:1.8,2);knockProps(c,rv?6:3.5,20,d);
  for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.pos.distanceTo(c)<(rv?4:2.5))launchCar(k,d);
  for(const o of gs.enemies)if(o!==e&&!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,c)<(rv?3:1.6))damageEnemy(o,200,d);
  if(n){g.vel.multiplyScalar(Math.exp(-1.6*dt));if(g.free>.18){g.vel.multiplyScalar(.8);if(rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.07:.04);starFlash(c,rv?7:4,0xffffff,.15);sparks(c,rv?34:16,18,null,d);dust(c,rv?3:2,2);if(rv)gs.shake=Math.max(gs.shake,.5);sfx('hit',c,.9);if(rv){e.hp-=100;e.flash=.15}if(g.shock)ragShock(c,tk)}g.free=0}
  const gr=GR(e.pos);if(e.pos.length()<=gr){e.pos.setLength(gr);const vr=g.vel.dot(up);if(vr<0)g.vel.addScaledVector(up,-vr);
   if(!g.skid){g.skid=true;g.d=0;crater(e.pos.clone(),rv?5.5:tk?3.6:2.4,rv?2.4:tk?1.6:1.1);if(rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.09:.05);gs.shake=Math.max(gs.shake,rv?.8:.04);
    burst(e.pos.clone().addScaledVector(up,.3),0x6f6888,rv?18:9,.6,10);dust(e.pos.clone(),rv?4:2.5,rv?4:2);fxRing(e.pos.clone().addScaledVector(up,.2),up,rv?9:5,0xffffff,.35,.5);sfx('heavy',e.pos,.8);if(rv){e.hp-=120;e.flash=.15}if(g.shock)ragShock(e.pos.clone(),tk)}
   const tv=g.vel.clone().addScaledVector(up,-g.vel.dot(up)),ts=tv.length(),ns=Math.max(0,ts-dt*(24+ts*.4));if(ts>.01)g.vel.copy(tv).multiplyScalar(ns/ts);
   g.d+=ts*dt;if(Math.random()<.7)dust(e.pos.clone().addScaledVector(up,.2),1+ts*.03,1);if(Math.random()<.4)chunk(e.pos.clone().addScaledVector(up,.4),d.clone().multiplyScalar(-rnd(2,5)).addScaledVector(up,rnd(4,9)),rnd(.2,.5),pick([0x6f5f58,0x5a4a68]));
   if((rv||tk)&&g.d>4&&ts>8){g.d=0;crater(e.pos.clone(),rv?3:2.2,rv?1.4:1)}}
  // pose: tumbling in the air, flat on the back while dragged
  e.modelPos.copy(e.pos);const hd=g.hd.clone().addScaledVector(up,-g.hd.dot(up)).normalize();basis(up,hd.lengthSq()>.5?hd:perp(up),e.modelQ);
  if(g.skid){e.modelQ.multiply(_qr.setFromAxisAngle(_rgX,1.45));e.modelPos.addScaledVector(up,.35*s)}
  else{e.modelQ.multiply(_qr.setFromAxisAngle(g.ax,g.ang));const cc=_rgY.set(0,1,0).applyQuaternion(e.modelQ);e.modelPos.addScaledVector(up,s).addScaledVector(cc,-s)}
  poseEnemy(e);
  if(rv&&e.hp<=0){g.done=1;bossDie(e);continue}
  if((g.skid&&sp<6)||g.t>6){g.done=1;e.rg=null;e.thrown=false;
   if(rv){e.st='stun';e.t=0;e.vel.set(0,0,0)}
   else{e.dead=true;if(m.humanoid&&!e.gibbed)gore(e,e.pos.clone(),g.hd,2);removeModel(m.root);maybeHeal(e.pos.clone());burst(e.pos.clone().setLength(Math.max(R+.5,e.pos.length())),e.d.armor,tk?16:7,tk?.6:.35,7);if(tk){burst(e.pos.clone(),0xff8a3c,10,.6,10);sfx('boom',e.pos)}}}}
 gs.rags=gs.rags.filter(e=>!e.rg||!e.rg.done);gs.rags=gs.rags.filter(e=>e.rg)}
export {ragShock,ragdollEnemy,updRags};
