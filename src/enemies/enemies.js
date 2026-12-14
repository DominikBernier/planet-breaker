import {maybeHeal,spawnOrb} from '../../game.js';
import {sfx} from '../audio/sound.js';
import {BOXG,SPH,cmat,mat} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {V3,_v,clamp,orient,perp,rnd,rndDir} from '../core/util.js';
import {bossDie,gore,unflash} from './gore.js';
import {makeJetModel} from './jets.js';
import {burst} from '../fx/debris.js';
import {fxSphere} from '../fx/effects.js';
import {FBOX,FCYL6,FWEDGE,inkHulls,makeRivalModel,rigPart} from '../hero/model.js';
import {THREE} from '../lib/three.js';
import {impactFrame,sparks} from '../render/look.js';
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
export {capDist,damageEnemy,spawnEnemy};
