import {sfx} from '../audio/sound.js';
import {PHASE_CONFIG} from '../hero/flight-config.js';
import {G,R,S,SZ} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {$,Q4,V3,_v,basis,clamp,perp,pick,rnd,rndDir} from '../core/util.js';
import {gib,gore,unflash} from './gore.js';
import {missileBlast,updJet} from './jets.js';
import {bossDie,novaStart,updRival} from './rival.js';
import {burst,dust} from '../fx/debris.js';
import {fxBeam,fxRing,fxSphere} from '../fx/effects.js';
import {_nA,hurt} from '../hero/player.js';
import {ragdoll} from '../hero/ragdoll.js';
import {maybeHeal,spawnOrb} from '../powers/items.js';
import {PBALL} from '../powers/specials.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {addModel,hideSight,makeGrenade,makeShell,makeSight,makeTracer,poseEnemy,removeModel,showSight,socketWorld,splat} from '../views/fx-models.js';
import {sparkV} from '../views/hero.js';
import {createView} from '../views/index.js';
import {dropView,syncProjView} from '../views/movers.js';
import {_L,carveAll,collide,idx,solidAt,toLocal} from '../world/buildings.js';
import {addDanger,explodeCar} from '../world/cars.js';
import {civAI} from './civilians.js';
import {carvePieces,pieceAt} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater} from '../world/water.js';
import {flightPhase} from '../hero/flight-phase.js';
// ---------- enemies
const EN={
 soldier:{s:1.15*SZ,r:.5,h:2.25,body:0x2c3140,armor:0xff7a2e,visor:0x9dffcf,wide:1,gun:.8},
 tank:{s:1.5*SZ,r:.65,h:2.3,body:0x34343e,armor:0x8a6f4f,visor:0xff9a44,wide:1.4,gun:0},
 sniper:{s:1.15*SZ,r:.5,h:2.25,body:0x24242f,armor:0xd8344f,visor:0xff3355,wide:.9,gun:1.5},
 armor:{s:1,r:1.9,h:2.0,body:0x2c2a26,armor:0x8a7a4a,visor:0xff3355,wide:1,gun:0},
 jet:{s:1,r:4.4,h:.8,body:0x4a5568,armor:0x8a94a6,visor:0x9ff7ff,wide:1,gun:0},
 boss:{s:3.4*SZ,r:.75,h:2.3,body:0x241c2c,armor:0x564861,visor:0xff3355,wide:1.45,gun:0},
 rival:{s:1.8*SZ,r:.6,h:2.3,body:0x2a1238,armor:0x8a1a3a,visor:0xff3355,wide:1,gun:0},
 civilian:{s:1.05*SZ,r:.4,h:2.0,body:0x3a4a6a,armor:0xe0a35a,visor:0x1a1a22,wide:1,gun:0}};
function spawnEnemy(type,pos){const d=EN[type],m=createView(type,d);addModel(m.root);
 const e={type,d,m,pos:pos.clone(),vel:new V3(),hp:TUNE.enemy[type].hp,max:TUNE.enemy[type].hp,cd:rnd(1.5,3),bn:0,bt:0,flash:0,strafe:Math.random()<.5?1:-1,stT:rnd(1,3),st:4,crush:0,ko:null,dead:false,charge:-rnd(0,1.5),aim:new V3(),laser:null,modelPos:pos.clone(),modelQ:new Q4()};
 basis(pos.clone().normalize(),perp(pos.clone().normalize()),e.modelQ);poseEnemy(e);gs.enemies.push(e);return e}
function capDist(e,p){const up=_v.copy(e.pos).normalize(),s=e.d.s,a=e.pos.clone().addScaledVector(up,.35*s),b=e.pos.clone().addScaledVector(up,(e.d.h-.3)*s);
 const ab=b.sub(a),t=clamp(p.clone().sub(a).dot(ab)/ab.lengthSq(),0,1);return a.addScaledVector(ab,t).distanceTo(p)-e.d.r*s}
function damageEnemy(e,dmg,dir,at){if(e.held||e.thrown)return;
 if(e.ko||e.dead)return;e.hp-=dmg;e.flash=.12;addDanger(e.pos,e.hp>0?14:26); // a punch or a kill makes everyone nearby run
 if(e.hp>0){if(dir&&e.type!=='boss')e.vel.addScaledVector(dir,e.type==='tank'?2:8);return}
 if(e.type==='boss'||e.type==='rival'){bossDie(e);return}
 const up=e.pos.clone().normalize();e.ko={t:0,axis:rndDir(),w:rnd(6,12)};unflash(e);
 e.vel.copy(dir||rndDir()).multiplyScalar(e.type==='tank'?8:18).addScaledVector(up,e.type==='tank'?6:9);
 if(e.laser){removeModel(e.laser);e.laser=null}if(e.b)e.b.sniper=null;
 if(e.type!=='armor')gore(e,at,dir,dmg>=120?2:1);
 sparks(e.pos.clone().addScaledVector(up,1.2*e.d.s),12,12,[0x9ff7ff,0xffffff,0xff7ab8],dir);
 maybeHeal(e.pos.clone().addScaledVector(up,1.2));
 if(e.type==='tank'||e.type==='armor'){if(gs.impT>.3)impactFrame(e.pos.clone().addScaledVector(up,2),1);if(e.type==='armor'){fxSphere(e.pos.clone().addScaledVector(up,2),7,0xff8a3c,.45,.6);sparks(e.pos.clone().addScaledVector(up,2),60,22);sfx('boom',e.pos)}burst(e.pos.clone().addScaledVector(up,2),0xff8a3c,10,.6,9);fxSphere(e.pos.clone().addScaledVector(up,2),4,0xff8a3c,.35,.6);if(Math.random()<.4)spawnOrb(e.pos.clone().addScaledVector(up,1.2))}
 else if(Math.random()<.04)spawnOrb(e.pos.clone().addScaledVector(up,1.2))}
function damageArea(p,rad,dmg,o){o=o||{}; // o.player: damage to the hero; from stage 3 he shrugs off the debris and wrecks he flies through
 for(const e of gs.enemies)if(!e.ko&&capDist(e,p)<rad)damageEnemy(e,e.type==='boss'||e.type==='rival'?dmg*.3:dmg,e.pos.clone().sub(p).normalize());
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(p)<rad+1)explodeCar(c);
 if(o.player&&!PHASE_CONFIG[flightPhase.current].destruction.debrisImmune&&!(P.blastSafe>gs.T)&&P.pos.clone().addScaledVector(P.pos.clone().normalize(),SZ).distanceTo(p)<rad*.8)hurt(o.player)}

// ---------- enemy weapons and behaviour: rifle and sniper fire, tank shells, the per-frame enemy update
const _qe=new Q4();
const flyer=()=>P.fly&&P.vel.length()>TUNE.aa.from;
// where to shoot to hit the hero if he keeps flying straight (he dodges by turning or dashing). spd: shot speed
function leadAim(mp,target,spd){const v=P.vel,to=target.clone().sub(mp),a=v.lengthSq()-spd*spd,b=2*to.dot(v),c=to.lengthSq(),q=b*b-4*a*c;
 let t=q<0||Math.abs(a)<1e-3?to.length()/spd:(-b-Math.sqrt(q))/(2*a);if(!(t>0))t=to.length()/spd;return target.clone().addScaledVector(v,Math.min(t,2)*TUNE.aa.lead)}
function fire(e,mi,target,kind){const mp=socketWorld(e.m,e.m.sockets.muzzles[mi]);
 const air=flyer(),vb=kind==='b'?TUNE.aa.bullet+(air?TUNE.aa.chase*P.vel.length():0):19+(air?TUNE.aa.chase*P.vel.length():0);if(air)target=leadAim(mp,target,vb);
 const dir=target.clone().sub(mp).normalize(),up=mp.clone().normalize();
 if(kind==='b'){dir.add(rndDir().multiplyScalar(.045)).normalize();const m=makeTracer(mp,dir);
  gs.projs.push({pos:mp.clone(),m,v:dir.multiplyScalar(vb),life:2.5,kind,dmg:air?TUNE.aa.rifle:TUNE.enemyDmg.rifle});fxSphere(mp,.35,0xffe08a,.06,.8)}
 else{const spd=vb,t=target.distanceTo(mp)/spd,m=makeGrenade(mp);
  gs.projs.push({pos:mp.clone(),m,v:dir.multiplyScalar(spd).addScaledVector(up,.5*G*.3*t),life:5,kind,dmg:e.type==='boss'?TUNE.enemyDmg.grenadeBoss:TUNE.enemyDmg.grenade});fxSphere(mp,1,0xff7a3c,.12,.7)}}
function explode(p,rad,dmg){knockProps(p,rad*1.6,15);sparks(p,20,14,[0xffb36b,0xfff1a8,0xff6a3c]);starFlash(p,rad*1.6,0xffa060,.18);burst(p,0xff8a3c,8,.5,8);burst(p,0x55504a,6,.5,6);fxSphere(p,rad,0xff8a3c,.3,.6);dust(p,3,2,0x6a625a);sfx('boom',p,.7);carveAll(p,2.6,.7,null);
 const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),SZ),d=hd.distanceTo(p);if(d<rad)hurt(Math.round(dmg*(1-d/rad*.5)));
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(p)<rad)explodeCar(c);
 gs.shake=Math.max(gs.shake,clamp(1-d/40,0,1)*.35)}
function updProjs(dt){const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1*SZ);
 for(const pr of gs.projs){pr.life-=dt;const p=pr.pos,up=_v.copy(p).normalize();if(pr.kind==='s')pr.v.addScaledVector(up,-G*.3*dt);p.addScaledVector(pr.v,dt);
  // closest the two came during this step: both can move more than a hit radius in one frame
  const rel=p.clone().sub(hd),mv=pr.v.clone().sub(P.vel).multiplyScalar(dt),dHit=rel.addScaledVector(mv,-clamp(rel.dot(mv)/(mv.lengthSq()||1),0,1)).length();
  if(pr.kind==='e'){pr.t+=dt;if(pr.t<.5)pr.v.lerp(hd.clone().sub(p).normalize().multiplyScalar(64),1-Math.exp(-.8*dt));gs.atmo=Math.max(gs.atmo,.8);
   if(Math.random()<.8)sparkV(p.clone().add(rndDir().multiplyScalar(4)),pr.v.clone().multiplyScalar(-.3),pick([0xff4fd0,0xffffff]),.3);
   if(dHit<4||p.length()<GR(p)+1.5||solidAt(p)||pr.life<=0){novaStart(p.clone());pr.life=0}}
  else if(pr.kind==='missile'){pr.t+=dt;const want=hd.clone().sub(p).normalize(),cur=pr.v.clone().normalize(),a2=Math.acos(clamp(cur.dot(want),-1,1));
   if(pr.t>.25&&a2>1e-4){const ax=new V3().crossVectors(cur,want).normalize();cur.applyAxisAngle(ax,Math.min(a2,2.1*dt))}pr.v.copy(cur).multiplyScalar(Math.max(Math.min(58,52+pr.t*4),Math.min(110,P.vel.length()*TUNE.aa.missile)));gs.MISW=1;
   if(Math.random()<.9)dust(p.clone().addScaledVector(cur,-.8),.5,1,0xe0dcd4);if(dHit<2.2||p.length()<GR(p)+.3||solidAt(p)||pieceAt(p)||pr.life<=0){missileBlast(p.clone());pr.life=0}}
  else if(pr.kind==='shell'){pr.v.addScaledVector(up,-pr.g*dt);if(Math.random()<.6)sparkV(p.clone(),pr.v.clone().multiplyScalar(-.15).add(rndDir().multiplyScalar(2)),pick([0xffa040,0xffd166]),.3);if(Math.random()<.25)dust(p.clone(),.7,1,0x9a9080);
   if(dHit<2.2||p.length()<GR(p)+.3||solidAt(p)||pieceAt(p)||pr.life<=0){shellBlast(p.clone());pr.life=0}}
  else if(pr.kind==='pe'){pr.t+=dt;gs.atmo=Math.max(gs.atmo,.5);if(Math.random()<.8)sparkV(p.clone().add(rndDir().multiplyScalar(2*pr.sz)),pr.v.clone().multiplyScalar(-.3),pick(PBALL.sp),.3);
   let hitE=false;for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,p)<pr.sz+1){hitE=true;break}
   if(hitE||p.length()<GR(p)+.6*pr.sz||solidAt(p)||pr.life<=0){novaStart(p.clone(),PBALL,{s:pr.ks});pr.life=0}}
  else if(pr.kind==='b'){if(dHit<.75){hurt(pr.dmg);pr.life=0}else if(p.length()<GR(p)||solidAt(p)){pr.life=0;burst(p,0xffe08a,1,.12,3)}}
  else if(dHit<1.3||p.length()<GR(p)+.2||solidAt(p)||pr.life<=0){explode(p,3.8,pr.dmg);pr.life=0}}
 for(const pr of gs.projs)syncProjView(pr,dt);
 gs.projs=gs.projs.filter(pr=>{if(pr.life>0)return true;dropView(pr);return false})}
let SNIPED=0;
function solidAtEx(p,skip){for(const b of gs.buildings){if(b===skip||b.mid.distanceToSquared(p)>b.br*b.br)continue;toLocal(b,p,_L);const i=Math.round(_L.x/S+(b.nx-1)/2),j=Math.floor(_L.y/S),k=Math.round(_L.z/S+(b.nz-1)/2);if(i>=0&&j>=0&&k>=0&&i<b.nx&&j<b.ny&&k<b.nz&&b.occ[idx(b,i,j,k)])return b}return null}
function sightLine(a,b,skip){const d=b.clone().sub(a),l=d.length();d.divideScalar(l);const q=new V3();for(let t=1.6;t<l-1.2;t+=1.2){q.copy(a).addScaledVector(d,t);if(q.length()<GR(q)+.2||solidAtEx(q,skip))return false}return true}
let SHW=[];function fireShell(e,mp,chest,up){const d=chest.distanceTo(mp),Tf=clamp(d/34,1.4,3.4),tgt=chest.clone().addScaledVector(P.vel,Tf*.6),g=G*.8,mu=mp.clone().add(tgt).normalize();
 const v=tgt.clone().sub(mp).divideScalar(Tf).addScaledVector(mu,.5*g*Tf),m=makeShell(mp);
 gs.projs.push({pos:mp.clone(),m,v,life:Tf+2.5,kind:'shell',g,dmg:TUNE.enemyDmg.artillery});fxSphere(mp,1.6,0xffd08a,.25,.7);sparks(mp,20,14,[0xffd166,0xff8a3c]);dust(mp,2.5,3,0x8a8070);sfx('boom',mp,.7)}
function shellBlast(p){const up=p.clone().normalize(),gr=GR(p);carveAll(p,4.5,.7,null,1.6);carvePieces(p,4.8,4);if(p.length()<gr+2)crater(p.clone().setLength(gr),3.6,1.5);knockProps(p,10,24);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,p)<6)damageEnemy(o,120,o.pos.clone().sub(p).normalize());for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(p)<7)explodeCar(c);
 const ch=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1*SZ),d=ch.distanceTo(p);if(d<9){hurt(Math.round(TUNE.enemyDmg.artillery*(1-d/9))+8);const aw=ch.clone().sub(p);const pu=P.pos.clone().normalize();aw.addScaledVector(pu,-aw.dot(pu));if(aw.lengthSq()<.01)aw.copy(P.fwd);aw.normalize();if(d<6&&!P.rag)ragdoll(aw.multiplyScalar(32).addScaledVector(pu,14));else P.vel.addScaledVector(aw,12).addScaledVector(pu,6)}
 fxSphere(p,6,0xff8a3c,.45,.5);fxSphere(p,3,0xffffff,.3,.7);fxRing(p.clone().addScaledVector(up,.3),up,11,0xffd9b8,.5,.6);sparks(p,70,22,[0xffd166,0xff8a3c,0xffffff]);burst(p,0x3a3530,14,.7,10);dust(p,5,5,0x6a6058);
 impactFrame(p,p.distanceTo(P.pos)<45?1:0);gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/80,0,1)*.8);sfx('heavy',p);sfx('boom',p)}
function updEnemies(dt){SNIPED=0;SHW=[];gs.JETW=0;gs.MISW=0;
 const pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.2*SZ);
 for(const e of gs.enemies){
  const up=e.pos.clone().normalize(),s=e.d.s,m=e.m;
  if(e.held||e.thrown)continue;
  if(e.type==='rival'){updRival(e,dt);continue}
  if(e.type==='jet'){updJet(e,dt);continue}
  if(e.grabbed){m.glow(.15+.15*Math.sin(gs.T*30));continue}
  if(e.ko){e.ko.t+=dt;e.vel.addScaledVector(up,-G*dt);e.pos.addScaledVector(e.vel,dt);e.modelPos.copy(e.pos);e.modelQ.multiply(_qe.setFromAxisAngle(e.ko.axis,e.ko.w*dt));poseEnemy(e);
   if(e.gibbed){e.dead=true;continue}if(e.ko.t>.25&&(e.pos.length()<GR(e.pos)+.3||solidAt(e.pos))||e.ko.t>4){e.dead=true;if(e.type!=='armor'&&e.m.humanoid){gib(m.root,e.vel.clone().multiplyScalar(.3),0);splat(e.pos,rnd(1.2,1.8))}else removeModel(m.root);burst(e.pos.clone().setLength(Math.max(R+.5,e.pos.length())),e.d.armor,e.type==='tank'?14:6,e.type==='tank'?.6:.35,6)}continue}
  const to=chest.clone().sub(e.pos),dist=to.length(),tan=to.clone().addScaledVector(up,-to.dot(up));if(tan.lengthSq()>1e-6)tan.normalize();else tan.copy(perp(up));
  let sp=0;
  if(e.type==='sniper'){
   if(!e.b.occ[e.ci]){e.ko={t:0,axis:rndDir(),w:3};e.vel.copy(up).multiplyScalar(2);if(e.laser){removeModel(e.laser);e.laser=null}e.b.sniper=null;continue}
  }else{
   const want=new V3(),spd=TUNE.enemy[e.type].spd;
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
   else if(e.type==='civilian'){if(civAI(e,dt,want,up,P.pos,spd)){e.dead=true;removeModel(m.root);continue}}
   else if(e.type==='armor'){if(dist>85)want.copy(tan).multiplyScalar(spd);else if(dist<50)want.copy(tan).multiplyScalar(-spd)}
   else if(dist>(e.type==='boss'?13:8))want.copy(tan).multiplyScalar(spd);
   for(const o of gs.enemies)if(o!==e&&!o.ko&&o.type!=='sniper'){const d=e.pos.distanceTo(o.pos),min=(e.d.r*e.d.s+o.d.r*o.d.s)*1.6;if(d<min&&d>1e-4)want.addScaledVector(e.pos.clone().sub(o.pos).normalize(),(min-d)*3)}
   const vr=e.vel.dot(up),tv=e.vel.clone().addScaledVector(up,-vr);e.stag=(e.stag||0)-dt;if(e.stag>0)tv.multiplyScalar(Math.exp(-2*dt));else tv.lerp(want,1-Math.exp(-6*dt));
   e.vel.copy(tv).addScaledVector(up,vr-G*dt);e.pos.addScaledVector(e.vel,dt);
   const ge=GR(e.pos);if(e.pos.length()<ge){e.pos.setLength(ge);const v=e.vel.dot(up);if(v<0)e.vel.addScaledVector(up,-v)}
   if(e.type==='boss'){e.crush-=dt;if(e.crush<=0){e.crush=.25;for(const h of[2,5,8])carveAll(e.pos.clone().addScaledVector(up,h).addScaledVector(tan,1.5),3.2,1,tan)}}
   else{const c=e.pos.clone().addScaledVector(up,e.d.r*s+.1),c0=c.clone();_nA.set(0,0,0);if(collide(c,e.d.r*s,_nA)){e.pos.add(c.sub(c0));_nA.normalize();const vn=e.vel.dot(_nA);if(vn<0)e.vel.addScaledVector(_nA,-vn)}}
   sp=clamp(tv.length()/Math.max(spd,1),0,1.2)}
  basis(up,tan,e.modelQ);e.modelPos.copy(e.pos);poseEnemy(e);
  e.flash-=dt;m.update(e,dt,sp); // walk cycle, hit glow, flinch
  e.cd-=dt;
  if(e.type==='soldier'){if(e.cd<=0&&dist<48){e.bn=3;e.cd=rnd(2.2,2.8)}if(e.bn>0){e.bt-=dt;if(e.bt<=0){fire(e,0,chest,'b');sfx('shot',e.pos);e.bn--;e.bt=.12}}}
  else if(e.type==='armor'){const tl=chest.clone().sub(e.pos),fwdL=tan.clone(),hgt=tl.dot(up),hz=Math.sqrt(Math.max(1,tl.lengthSq()-hgt*hgt));m.aimBarrel(clamp(Math.atan2(hgt,hz)+.12,-.15,.6));
   const mp=socketWorld(m,m.sockets.muzzles[0]);
   if(!e.sh){m.setBeacon(false);if(e.cd<=0&&dist<140){{{const j=perp(up).applyAxisAngle(up,rnd(0,6.28)).multiplyScalar(rnd(12,26));e.sh={t:0,fake:e.pos.clone().add(j)};sfx('charged',e.pos,.5)}}}}
   else{e.sh.t+=dt;SHW.push(e.sh.fake);m.setBeacon(Math.sin(gs.T*(e.sh.t>2?40:14))>0);if(Math.random()<.3)dust(mp.clone(),.8,1,0x9a9080);
    if(e.sh.t>2.8){fireShell(e,mp,chest,up);e.sh=null;e.cd=rnd(6,9)}}}
  else if(e.type==='tank'){if(e.cd<=0&&dist<55){fire(e,0,chest,'s');e.cd=rnd(3,4)}
   e.st-=dt;if(e.st<=0&&dist<3.6){e.st=2;hurt(TUNE.enemyDmg.melee);P.vel.addScaledVector(tan,14).addScaledVector(pu,8);fxRing(e.pos.clone().addScaledVector(up,.2),up,4,0xffffff,.3,.4)}}
  else if(e.type==='boss'){if(e.cd<=0&&dist<70){for(let i=0;i<4;i++)fire(e,i%2,chest.clone().add(rndDir().multiplyScalar(i?3.5:0)),'s');e.cd=3}
   e.st-=dt;if(e.st<=0&&dist<16){e.st=rnd(5,7);const fp=e.pos.clone().addScaledVector(up,.3);fxRing(fp,up,13,0xff3355,.5,.6);carveAll(fp,5,1,null);knockProps(fp,14,16);gs.shake=.5;
    if(P.grounded&&P.pos.distanceTo(e.pos)<13){hurt(TUNE.enemyDmg.stomp);P.vel.addScaledVector(tan,14).addScaledVector(pu,10)}}
   $('bossb').style.width=Math.max(0,e.hp/e.max*100)+'%'}
  else if(e.type==='sniper'){
   if(!e.laser)e.laser=makeSight();
   const mp=socketWorld(m,m.sockets.muzzles[0]);
   if(dist>120){e.charge=Math.min(e.charge,0);hideSight(e.laser);continue}
   const air=flyer();e.charge+=dt*(PHASE_CONFIG[flightPhase.current].gameplay.sniperSlow?TUNE.aa.lock:1);
   if(e.charge<0){hideSight(e.laser);e.aim.copy(chest);continue}
   if(P.dashT>0||P.intro){e.charge=-rnd(1.4,2.4);hideSight(e.laser);if(!P.intro)sparks(mp,6,5,[0xff3355]);continue}
   e.losT=(e.losT||0)-dt;if(e.losT<=0){e.losT=.12;e.los=sightLine(mp,chest,e.b)}
   if(!e.los){if(e.charge>0)e.charge=-rnd(.3,.8);hideSight(e.laser);e.beep=0;continue}
   SNIPED=Math.max(SNIPED,Math.min(1,e.charge/2.3));if(air){if(e.charge<2.1)e.aim.lerp(chest.clone().addScaledVector(P.vel,(2.45-e.charge)/TUNE.aa.lock*TUNE.aa.lead),1-Math.exp(-14*dt))}else if(e.charge<2.3)e.aim.lerp(chest,1-Math.exp(-9*dt)); // a flyer is led; turn once the sight locks and it misses
   const d=e.aim.clone().sub(mp).normalize(),end=mp.clone().addScaledVector(d,mp.distanceTo(e.aim)+6),l=mp.distanceTo(end);
   
   const lock=e.charge>=1.8,w=lock?.1:.05;showSight(e.laser,mp,end,d,w,l,lock?(Math.sin(gs.T*40)>0?.95:.45):.25+.4*e.charge/1.8);if(lock&&!e.beep){e.beep=1;sfx('charged',mp,.35)}
   if(e.charge>=2.45){e.beep=0;const ap=chest.clone().sub(mp),tt=Math.max(0,ap.dot(d));if(mp.clone().addScaledVector(d,tt).distanceTo(chest)<1.8){hurt(TUNE.enemyDmg.sniper);if(!P.rag&&gs.state==='play'){const pu2=P.pos.clone().normalize(),kd=d.clone().addScaledVector(pu2,-d.dot(pu2)).normalize();ragdoll(kd.multiplyScalar(42).addScaledVector(pu2,14))}}
    fxBeam(mp,end,0xff6a80,.3,.2,.9);sfx('laser',mp);e.charge=-rnd(2.5,4)}}}
 gs.enemies=gs.enemies.filter(e=>{if(!e.dead)return true;if(e.laser)removeModel(e.laser);return false})}
export {SHW,SNIPED,capDist,damageArea,damageEnemy,sightLine,spawnEnemy,updEnemies,updProjs};
