import {sfx} from '../audio/sound.js';
import {BEAM,BOXG,G,R,S,SPH,TRACER,cmat,fxMat,mat} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {$,V3,YAX,ZAX,_v,clamp,damp,orient,perp,pick,rnd,rndDir} from '../core/util.js';
import {gib,gore,splat,unflash} from './gore.js';
import {makeJetModel,missileBlast,updJet} from './jets.js';
import {bossDie,novaStart,updRival} from './rival.js';
import {burst,dust} from '../fx/debris.js';
import {fxBeam,fxRing,fxSphere} from '../fx/effects.js';
import {FBOX,FCYL6,FICO,FWEDGE,inkHulls,makeRivalModel,rigPart,sparkV} from '../hero/model.js';
import {_nA,hurt} from '../hero/player.js';
import {ragdoll} from '../hero/ragdoll.js';
import {THREE} from '../lib/three.js';
import {maybeHeal,spawnOrb} from '../powers/items.js';
import {PBALL} from '../powers/specials.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {_L,carveAll,collide,idx,solidAt,toLocal} from '../world/buildings.js';
import {explodeCar} from '../world/cars.js';
import {carvePieces,pieceAt} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater} from '../world/water.js';
// ---------- enemies
const EN={
 soldier:{s:1.15,hp:20,spd:5.5,r:.5,h:2.25,body:0x2c3140,armor:0xff7a2e,visor:0x9dffcf,wide:1,gun:.8},
 tank:{s:1.5,hp:260,spd:2.6,r:.65,h:2.3,body:0x34343e,armor:0x8a6f4f,visor:0xff9a44,wide:1.4,gun:0},
 sniper:{s:1.15,hp:20,spd:0,r:.5,h:2.25,body:0x24242f,armor:0xd8344f,visor:0xff3355,wide:.9,gun:1.5},
 armor:{s:1,hp:420,spd:3.2,r:1.9,h:2.0,body:0x2c2a26,armor:0x8a7a4a,visor:0xff3355,wide:1,gun:0},
 jet:{s:1,hp:120,spd:0,r:4.4,h:.8,body:0x4a5568,armor:0x8a94a6,visor:0x9ff7ff,wide:1,gun:0},
 boss:{s:3.4,hp:1800,spd:3,r:.75,h:2.3,body:0x241c2c,armor:0x564861,visor:0xff3355,wide:1.45,gun:0},
 rival:{s:1.8,hp:2600,spd:0,r:.6,h:2.3,body:0x2a1238,armor:0x8a1a3a,visor:0xff3355,wide:1,gun:0}};
function makeHumanoid(d,type){
 const root=new THREE.Group(),armorM=TOON({color:d.armor,flatShading:true,roughness:.6}),bodyM=cmat(d.body),visM=new THREE.MeshBasicMaterial({color:d.visor});
 const add=(m,sx,sy,sz,x,y,z,par)=>{const me=new THREE.Mesh(BOXG,m);me.scale.set(sx,sy,sz);me.position.set(x,y,z);par.add(me);return me};
 const hips=new THREE.Group();hips.position.y=.9;root.add(hips);
 const legs=[-1,1].map(s=>{const th=new THREE.Group();th.position.x=s*.2*d.wide;hips.add(th);add(bodyM,.26,.48,.28,0,-.24,0,th);
  const kn=new THREE.Group();kn.position.y=-.48;th.add(kn);add(armorM,.28,.44,.32,0,-.22,0,kn);add(cmat(0x1a1a1a),.3,.12,.42,0,-.42,-.05,kn);return{th,kn}});
 const torso=new THREE.Group();hips.add(torso);
 add(armorM,.72*d.wide,.75,.44,0,.45,0,torso);add(bodyM,.5*d.wide,.22,.36,0,.02,0,torso);
 const head=new THREE.Group();head.position.y=1.03;torso.add(head);add(armorM,.36,.36,.38,0,0,0,head);add(visM,.3,.1,.05,0,.02,-.2,head);
 if(type==='tank'||type==='boss')for(const s of[-1,1])add(armorM,.42,.26,.52,s*.5*d.wide,.82,0,torso);
 const arms=[];for(const s of[-1,1]){const sh=new THREE.Group();sh.position.set(s*.45*d.wide,.74,0);torso.add(sh);arms.push(sh);add(bodyM,.2,.42,.2,0,-.2,0,sh);
  const el=new THREE.Group();el.position.y=-.42;sh.add(el);add(armorM,.2,.38,.22,0,-.18,0,el);
  sh.rotation.x=type==='boss'?.4:1.3;sh.rotation.y=type==='boss'?0:-s*.45;el.rotation.x=.25}
 const muzzles=[],gm=cmat(0x1e1e24);
 const gun=(x,y,len,w)=>{const g=new THREE.Group();g.position.set(x,y,-.3);torso.add(g);add(gm,w,w*1.2,len,0,0,-len/2,g);const mz=new THREE.Object3D();mz.position.z=-len;g.add(mz);muzzles.push(mz)};
 if(type==='soldier'||type==='sniper')gun(.12,.62,d.gun,.1);
 if(type==='tank')gun(.5*d.wide,1.0,1.2,.28);
 if(type==='boss'){gun(-.55*d.wide,1.05,1.1,.3);gun(.55*d.wide,1.05,1.1,.3)}
 inkHulls(root,0x120a18,1.14);root.scale.setScalar(d.s);return{root,hips,torso,head,arms,legs,muzzles,armorM}}
function makeTankModel(){const root=new THREE.Group(),hull=TOON({color:0x8f7f4c}),dark=mat(0x2c2a26),tur=mat(0x9f8e58),red=mat(0xd8344f),part=rigPart(root);
 const body=new THREE.Group();root.add(body);
 part(FBOX,hull,3.0,.9,4.4,0,1.0,0,body);part(FWEDGE,hull,2.9,.6,.9,0,1.05,-2.45,body,Math.PI/2,0,0);part(FBOX,red,3.06,.18,4.46,0,1.15,0,body,0,0,0,1);
 for(const x of[-1.55,1.55]){part(FBOX,dark,.8,.95,4.7,x,.55,0,body);for(let z=-1.8;z<=1.8;z+=.9)part(FCYL6,mat(0x45413a),.62,.86,.62,x,.5,z,body,0,0,Math.PI/2,1)}
 const turret=new THREE.Group();turret.position.set(0,1.5,.3);body.add(turret);part(FCYL6,tur,2.0,.7,2.2,0,.35,0,turret);part(FBOX,tur,1.4,.55,1.2,0,.4,.9,turret);
 const barrel=new THREE.Group();barrel.position.set(0,.4,-1);turret.add(barrel);part(FCYL6,dark,.26,3.2,.26,0,0,-1.6,barrel,Math.PI/2,0,0);part(FCYL6,dark,.4,.5,.4,0,0,-3.1,barrel,Math.PI/2,0,0);
 const mz=new THREE.Object3D();mz.position.z=-3.4;barrel.add(mz);
 const beacon=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xff2020,toneMapped:false}));beacon.scale.setScalar(.22);beacon.position.set(.6,.85,.6);turret.add(beacon);beacon.visible=false;
 inkHulls(root,0x120a18,1.06);const dum=()=>new THREE.Object3D(),hips=new THREE.Group(),torso=new THREE.Group();root.add(hips);hips.add(torso);
 return{root,hips,torso,legs:[{th:dum(),kn:dum()},{th:dum(),kn:dum()}],muzzles:[mz],armorM:hull,turret,barrel,beacon}}
function spawnEnemy(type,pos){const d=EN[type],m=type==='rival'?makeRivalModel():type==='armor'?makeTankModel():type==='jet'?makeJetModel():makeHumanoid(d,type);gs.world.add(m.root);
 const e={type,d,m,pos:pos.clone(),vel:new V3(),hp:d.hp,max:d.hp,cd:rnd(1.5,3),bn:0,bt:0,ph:rnd(0,6),flash:0,strafe:Math.random()<.5?1:-1,stT:rnd(1,3),st:4,crush:0,ko:null,dead:false,charge:-rnd(0,1.5),aim:new V3(),laser:null};
 m.root.position.copy(pos);orient(m.root,pos.clone().normalize(),perp(pos.clone().normalize()));gs.enemies.push(e);return e}
function capDist(e,p){const up=_v.copy(e.pos).normalize(),s=e.d.s,a=e.pos.clone().addScaledVector(up,.35*s),b=e.pos.clone().addScaledVector(up,(e.d.h-.3)*s);
 const ab=b.sub(a),t=clamp(p.clone().sub(a).dot(ab)/ab.lengthSq(),0,1);return a.addScaledVector(ab,t).distanceTo(p)-e.d.r*s}
function damageEnemy(e,dmg,dir,at){if(e.held||e.thrown)return;
 if(e.ko||e.dead)return;e.hp-=dmg;e.flash=.12;
 if(e.hp>0){if(dir&&e.type!=='boss')e.vel.addScaledVector(dir,e.type==='tank'?2:8);return}
 if(e.type==='boss'||e.type==='rival'){bossDie(e);return}
 const up=e.pos.clone().normalize();e.ko={t:0,axis:rndDir(),w:rnd(6,12)};unflash(e);
 e.vel.copy(dir||rndDir()).multiplyScalar(e.type==='tank'?8:18).addScaledVector(up,e.type==='tank'?6:9);
 if(e.laser){gs.world.remove(e.laser);e.laser=null}if(e.b)e.b.sniper=null;
 if(e.type!=='armor')gore(e,at,dir,dmg>=120?2:1);
 sparks(e.pos.clone().addScaledVector(up,1.2*e.d.s),12,12,[0x9ff7ff,0xffffff,0xff7ab8],dir);
 maybeHeal(e.pos.clone().addScaledVector(up,1.2));
 if(e.type==='tank'||e.type==='armor'){if(gs.impT>.3)impactFrame(e.pos.clone().addScaledVector(up,2),1);if(e.type==='armor'){fxSphere(e.pos.clone().addScaledVector(up,2),7,0xff8a3c,.45,.6);sparks(e.pos.clone().addScaledVector(up,2),60,22);sfx('boom',e.pos)}burst(e.pos.clone().addScaledVector(up,2),0xff8a3c,10,.6,9);fxSphere(e.pos.clone().addScaledVector(up,2),4,0xff8a3c,.35,.6);if(Math.random()<.4)spawnOrb(e.pos.clone().addScaledVector(up,1.2))}
 else if(Math.random()<.04)spawnOrb(e.pos.clone().addScaledVector(up,1.2))}
function damageArea(p,rad,dmg,o){o=o||{};
 for(const e of gs.enemies)if(!e.ko&&capDist(e,p)<rad)damageEnemy(e,e.type==='boss'||e.type==='rival'?dmg*.3:dmg,e.pos.clone().sub(p).normalize());
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<rad+1)explodeCar(c);
 if(o.player&&P.pos.clone().addScaledVector(P.pos.clone().normalize(),1).distanceTo(p)<rad*.8)hurt(o.player)}

// ---------- enemy weapons and behaviour: rifle and sniper fire, tank shells, the per-frame enemy update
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
let SHW=[];function fireShell(e,mp,chest,up){const d=chest.distanceTo(mp),Tf=clamp(d/34,1.4,3.4),tgt=chest.clone().addScaledVector(P.vel,Tf*.6),g=G*.8,mu=mp.clone().add(tgt).normalize();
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
export {SHW,SNIPED,capDist,damageArea,damageEnemy,sightLine,spawnEnemy,updEnemies,updProjs};
