import {grant,toast,updateObj} from '../../game.js';
import {sfx} from '../audio/sound.js';
import {G,ITEMS,R,S} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {$,V3,ZAX,_v,clamp,perp,pick,ri,rnd,rndDir} from '../core/util.js';
import {capDist,damageEnemy,spawnEnemy} from './enemies.js';
import {hurt} from './enemy-ragdolls.js';
import {pfxOff,terrCand,terrainMeshes} from './rival.js';
import {burst,dust} from '../fx/debris.js';
import {fxSphere} from '../fx/effects.js';
import {THREE} from '../lib/three.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {idx,solidAt,toWorld} from '../world/buildings.js';
import {explodeCar} from '../world/cars.js';
import {GR} from '../world/terrain.js';
import {drop,waterR} from '../world/water.js';
// ---------- gore: enemies come apart at the joints (head, arms, legs), bleed, and leave splatter on the ground
const GIBS=[],BLEED=[],SPLATS=[],BLOODC=[0x8a0f1c,0xb3122a,0x6a0a14,0xc41e32];
const SPLG=[0,1,2,3].map(()=>{const sh=new THREE.Shape(),n=11;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=i===n?null:rnd(.55,1.15);if(i===0){sh.moveTo(r,0);sh.f=r}else sh.lineTo(Math.cos(a)*(r||sh.f),Math.sin(a)*(r||sh.f))}return new THREE.ShapeGeometry(sh)});
const SPLM=[0x6e0a16,0x8a0f1c,0x5a0812].map(c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
function splat(p,sz){if(waterR(p))return;const g=p.clone().setLength(GR(p));const up=g.clone().normalize();
 const m=new THREE.Mesh(pick(SPLG),pick(SPLM));m.position.copy(g).addScaledVector(up,.05);m.quaternion.setFromUnitVectors(ZAX,up);m.rotateZ(rnd(0,6.3));m.scale.setScalar(sz*rnd(.8,1.2));m.renderOrder=1;gs.world.add(m);
 SPLATS.push(m);if(SPLATS.length>160)gs.world.remove(SPLATS.shift())}
function bloodSpray(p,dir,n,k){for(let i=0;i<n;i++){const v=rndDir().multiplyScalar(rnd(2,7)*k);if(dir)v.addScaledVector(dir,rnd(3,9)*k);v.addScaledVector(p.clone().normalize(),rnd(1,5));drop(p.clone(),v,rnd(.06,.16),pick(BLOODC)).blood=1}}
function gib(o,vel,bleed){const up=o.getWorldPosition(new V3()).normalize();GIBS.push({o,vel,av:rndDir().multiplyScalar(rnd(6,14)),life:8,bleed:bleed||0,rest:false});if(GIBS.length>90){const g=GIBS.shift();gs.world.remove(g.o)}}
function unflash(e){e.flash=0;if(e.m&&e.m.armorM&&e.type!=='rival')e.m.armorM.emissive.setScalar(0)}
function gore(e,at,dir,power){unflash(e);if(!e.m||!e.m.head||e.type==='rival'||e.type==='boss')return;const m=e.m,s=e.d.s,up=e.pos.clone().normalize(),c=e.pos.clone().addScaledVector(up,1.2*s);
 at=at||c;dir=(dir||rndDir()).clone().normalize();const hgt=at.clone().sub(e.pos).dot(up)/s,side=at.clone().sub(c).dot(new V3(1,0,0).applyQuaternion(m.root.quaternion));
 const parts=[];const live=x=>x&&x.parent&&!x.userData.off;
 if(power>=2){parts.push(m.head,...m.arms,...m.legs.map(l=>l.th))}
 else{if(hgt>1.75)parts.push(m.head);else if(hgt>.95)parts.push(m.arms[side>0?1:0]);else parts.push(m.legs[Math.random()<.5?0:1].th);
  if(Math.random()<.45)parts.push(pick([m.head,...m.arms,...m.legs.map(l=>l.th)]))}
 const base=(e.ko?e.vel:e.rg?e.rg.vel:new V3()).clone().multiplyScalar(.6);let n=0;
 for(const pt of new Set(parts)){if(!live(pt))continue;pt.userData.off=1;const wp=pt.getWorldPosition(new V3());gs.world.attach(pt);n++;
  const out=wp.clone().sub(c);if(out.lengthSq()<.01)out.copy(rndDir());out.normalize();
  gib(pt,base.clone().addScaledVector(dir,rnd(6,13)*(power>=2?1.4:1)).addScaledVector(out,rnd(4,9)).addScaledVector(up,rnd(5,10)),1.4);bloodSpray(wp,out,14,1)}
 if(!n)return;bloodSpray(c,dir,power>=2?50:24,power>=2?1.4:1);dust(c,power>=2?1.2:.7,power>=2?2:1,0x7a0f1c);splat(e.pos,power>=2?1.8:1.1);
 BLEED.push({o:m.torso,t:1.3});
 if(power>=2){const wp=m.torso.getWorldPosition(new V3());gs.world.attach(m.torso);gib(m.torso,base.clone().addScaledVector(dir,rnd(5,9)).addScaledVector(up,rnd(4,8)),1.6);gs.world.remove(m.root);e.gibbed=1}
 sfx('crumble',c,.5)}
function updGibs(dt){for(let i=GIBS.length-1;i>=0;i--){const g=GIBS[i],o=g.o;g.life-=dt;
  if(g.life<=0){gs.world.remove(o);GIBS.splice(i,1);continue}
  if(!g.rest){const up=o.position.clone().normalize();g.vel.addScaledVector(up,-G*dt);o.position.addScaledVector(g.vel,dt);o.rotateOnWorldAxis(_v.copy(g.av).normalize(),g.av.length()*dt);
   const gr=GR(o.position)+.15;if(o.position.length()<gr||solidAt(o.position)){o.position.setLength(Math.max(gr,o.position.length()));const vn=g.vel.dot(up);
    if(vn<-3){splat(o.position,rnd(.7,1.3));bloodSpray(o.position.clone(),null,4,.5)}
    g.vel.addScaledVector(up,-vn*1.3).multiplyScalar(.45);g.av.multiplyScalar(.5);if(g.vel.length()<1.5){g.rest=true}}}
  if(g.bleed>0){g.bleed-=dt;if(Math.random()<.6)drop(o.getWorldPosition(new V3()),g.vel.clone().multiplyScalar(.3).add(rndDir().multiplyScalar(1.5)),rnd(.05,.1),pick(BLOODC)).blood=1}
  if(g.life<1)o.scale.multiplyScalar(1-dt*2.5)}
 for(let i=BLEED.length-1;i>=0;i--){const b=BLEED[i];b.t-=dt;if(b.t<=0||!b.o.parent){BLEED.splice(i,1);continue}if(Math.random()<.7){const wp=b.o.localToWorld(new V3(0,.9,0));drop(wp,rndDir().multiplyScalar(2).addScaledVector(wp.clone().normalize(),rnd(2,5)),rnd(.05,.12),pick(BLOODC)).blood=1}}}

function damageArea(p,rad,dmg,o){o=o||{};
 for(const e of gs.enemies)if(!e.ko&&capDist(e,p)<rad)damageEnemy(e,e.type==='boss'||e.type==='rival'?dmg*.3:dmg,e.pos.clone().sub(p).normalize());
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<rad+1)explodeCar(c);
 if(o.player&&P.pos.clone().addScaledVector(P.pos.clone().normalize(),1).distanceTo(p)<rad*.8)hurt(o.player)}
function spawnPoint(dmin,dmax){const up=P.pos.clone().normalize();
 for(let t=0;t<30;t++){const ax=perp(up).applyAxisAngle(up,rnd(0,6.28)),d=up.clone().applyAxisAngle(ax,rnd(dmin,dmax)/R);
  const g=GR(d);if(!solidAt(d.clone().multiplyScalar(g+1))&&!solidAt(d.clone().multiplyScalar(g+2.5)))return d.multiplyScalar(g)}return null}
function spawnSquad(){const lms=gs.LMS.filter(L=>L.b&&!L.b.dead);let anchor=null,base=null;
 if(lms.length&&Math.random()<.5){anchor=pick(lms);const ax=perp(anchor.q.clone().normalize()).applyAxisAngle(anchor.q.clone().normalize(),rnd(0,6.28)),u=anchor.q.clone().normalize();base=u.applyAxisAngle(ax,(anchor.r+6)/R).multiplyScalar(R)}else base=spawnPoint(38,58);if(!base)return;const up=base.clone().normalize(),n=ri(4,6),pu=P.pos.clone().normalize(),rel=base.clone().sub(P.pos);rel.addScaledVector(pu,-rel.dot(pu));
 const ref=perp(pu),a0=Math.atan2(rel.dot(new V3().crossVectors(pu,ref)),rel.dot(ref)),sq={ang:a0,r:rnd(24,34),w:rnd(.05,.12)*(Math.random()<.5?1:-1),t:-1,anchor,ar:anchor?anchor.r+rnd(3,9):0,aa:rnd(0,6.28)};
 for(let i=0;i<n;i++){const ax=perp(up).applyAxisAngle(up,rnd(0,6.28)),p=up.clone().applyAxisAngle(ax,rnd(0,3.5)/R);p.multiplyScalar(GR(p));if(!solidAt(p.clone().setLength(R+1))){const e=spawnEnemy('soldier',p);e.sq=sq;e.off=new THREE.Vector2(rnd(-3.2,3.2),rnd(-3.2,3.2));e.cd=1+i*.45}}}
function placeSniper(){const cand=gs.buildings.filter(b=>!b.dead&&!b.sniper&&b.ny>=18&&b.mid.distanceTo(P.pos)<100&&b.mid.distanceTo(P.pos)>22);if(!cand.length)return;
 const b=pick(cand),n=ri(2,3),spots=[[.5,.5],[.2,.2],[.8,.8],[.2,.8],[.8,.2]].sort(()=>Math.random()-.5).slice(0,n);let k0=0;
 for(const[fx,fz]of spots){const i=clamp(Math.round(fx*(b.nx-1)),1,b.nx-2),k=clamp(Math.round(fz*(b.nz-1)),1,b.nz-2);let j=b.ny-1;while(j>=0&&!b.occ[idx(b,i,j,k)])j--;if(j<4)continue;
  const e=spawnEnemy('sniper',toWorld(b,new V3((i-(b.nx-1)/2)*S,(j+1)*S,(k-(b.nz-1)/2)*S),new V3()));e.b=b;e.ci=idx(b,i,j,k);b.sniper=e;e.charge=-rnd(.5,1)-k0*1.1;k0++}}
function spawnBoss(){for(const m of terrainMeshes)terrCand(m,P.pos,.01);const p=(spawnPoint(38,50)||P.pos.clone().applyAxisAngle(perp(P.pos.clone().normalize()),.4)).clone();p.setLength(p.length()+8);gs.boss=spawnEnemy('rival',p);
 Object.assign(gs.boss,{st:'hover',t:0,orb:rnd(0,6),ramT:3,ballT:7,beamT:12,punchT:5,close:0,icd:0,A:{},hitP:0});
 $('bossname').textContent='The Rival';$('bossbar').style.display='block';toast('The Rival has arrived','Wear his health down to daze him, then grab him');updateObj()}
function bossDie(e){e.dead=true;gs.world.remove(e.m.root);pfxOff(e);if(e.ball)gs.world.remove(e.ball);if(e.orbB)gs.world.remove(e.orbB);if(e.beam)gs.world.remove(e.beam.outer,e.beam.core,e.beam.head);const up=e.pos.clone().normalize(),c=e.pos.clone().addScaledVector(up,4);
 burst(c,0x564861,40,1.1,16);sparks(c,80,30);starFlash(c,24,0xffc48a,.4);impactFrame(c,1);dust(c,8,6,0x4a4440);sfx('boom');burst(c,0xff8a3c,20,.8,14);fxSphere(c,10,0xff8a3c,.6,.7);gs.shake=.8;gs.boss=null;gs.bossDone=true;
 $('bossbar').style.display='none';grant(pick(ITEMS));gs.clearT=2.5;updateObj()}
export {BLEED,GIBS,SPLATS,bossDie,damageArea,gib,gore,placeSniper,spawnBoss,spawnPoint,spawnSquad,splat,unflash,updGibs};
