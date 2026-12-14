import {sfx} from '../audio/sound.js';
import {G} from '../core/constants.js';
import {gs} from '../core/state.js';
import {V3,ZAX,_v,pick,rnd,rndDir,seededRnd} from '../core/util.js';
import {dust} from '../fx/debris.js';
import {THREE} from '../lib/three.js';
import {solidAt} from '../world/buildings.js';
import {GR} from '../world/terrain.js';
import {drop,waterR} from '../world/water.js';
// ---------- gore: enemies come apart at the joints (head, arms, legs), bleed, and leave splatter on the ground
const GIBS=[],BLEED=[],SPLATS=[],BLOODC=[0x8a0f1c,0xb3122a,0x6a0a14,0xc41e32];
const SR=seededRnd(11),SPLG=[0,1,2,3].map(()=>{const sh=new THREE.Shape(),n=11;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=i===n?null:SR(.55,1.15);if(i===0){sh.moveTo(r,0);sh.f=r}else sh.lineTo(Math.cos(a)*(r||sh.f),Math.sin(a)*(r||sh.f))}return new THREE.ShapeGeometry(sh)});
const SPLM=[0x6e0a16,0x8a0f1c,0x5a0812].map(c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
function splat(p,sz){if(waterR(p))return;const g=p.clone().setLength(GR(p));const up=g.clone().normalize();
 const m=new THREE.Mesh(pick(SPLG),pick(SPLM));m.position.copy(g).addScaledVector(up,.05);m.quaternion.setFromUnitVectors(ZAX,up);m.rotateZ(rnd(0,6.3));m.scale.setScalar(sz*rnd(.8,1.2));m.renderOrder=1;gs.world.add(m);
 SPLATS.push(m);if(SPLATS.length>160)gs.world.remove(SPLATS.shift())}
function bloodSpray(p,dir,n,k){for(let i=0;i<n;i++){const v=rndDir().multiplyScalar(rnd(2,7)*k);if(dir)v.addScaledVector(dir,rnd(3,9)*k);v.addScaledVector(p.clone().normalize(),rnd(1,5));drop(p.clone(),v,rnd(.06,.16),pick(BLOODC)).blood=1}}
function gib(o,vel,bleed){const up=o.getWorldPosition(new V3()).normalize();GIBS.push({o,vel,av:rndDir().multiplyScalar(rnd(6,14)),life:8,bleed:bleed||0,rest:false});if(GIBS.length>90){const g=GIBS.shift();gs.world.remove(g.o)}}
function unflash(e){e.flash=0;if(e.m&&e.m.glow&&e.type!=='rival')e.m.glow(0)}
function gore(e,at,dir,power){unflash(e);if(!e.m||!e.m.humanoid||e.type==='rival'||e.type==='boss')return;const m=e.m,s=e.d.s,up=e.pos.clone().normalize(),c=e.pos.clone().addScaledVector(up,1.2*s);
 at=at||c;dir=(dir||rndDir()).clone().normalize();const hgt=at.clone().sub(e.pos).dot(up)/s,side=at.clone().sub(c).dot(new V3(1,0,0).applyQuaternion(m.root.quaternion));
 // which limbs come off: everything on a big hit, otherwise the one nearest the hit (plus sometimes a random one)
 const LIMBS=['head','armL','armR','legL','legR'],parts=[];
 if(power>=2){parts.push(...LIMBS)}
 else{if(hgt>1.75)parts.push('head');else if(hgt>.95)parts.push(side>0?'armR':'armL');else parts.push(Math.random()<.5?'legL':'legR');
  if(Math.random()<.45)parts.push(pick(LIMBS))}
 const base=(e.ko?e.vel:e.rg?e.rg.vel:new V3()).clone().multiplyScalar(.6);let n=0;
 for(const name of new Set(parts)){const pt=m.detach(name,gs.world);if(!pt)continue;const wp=pt.getWorldPosition(new V3());n++;
  const out=wp.clone().sub(c);if(out.lengthSq()<.01)out.copy(rndDir());out.normalize();
  gib(pt,base.clone().addScaledVector(dir,rnd(6,13)*(power>=2?1.4:1)).addScaledVector(out,rnd(4,9)).addScaledVector(up,rnd(5,10)),1.4);bloodSpray(wp,out,14,1)}
 if(!n)return;bloodSpray(c,dir,power>=2?50:24,power>=2?1.4:1);dust(c,power>=2?1.2:.7,power>=2?2:1,0x7a0f1c);splat(e.pos,power>=2?1.8:1.1);
 BLEED.push({o:m.part('torso'),t:1.3});
 if(power>=2){const tor=m.detach('torso',gs.world);if(tor)gib(tor,base.clone().addScaledVector(dir,rnd(5,9)).addScaledVector(up,rnd(4,8)),1.6);gs.world.remove(m.root);e.gibbed=1}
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
export {BLEED,GIBS,SPLATS,gib,gore,splat,unflash,updGibs};
