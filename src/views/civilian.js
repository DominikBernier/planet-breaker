import {BOXG,cmat} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {damp,pick,rnd} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {inkHulls} from './parts.js';
// ---------- civilian view: a bystander in everyday clothes. Same limbs and verbs as the soldier (see views/index.js), but the
// arms hang down while walking and fly up when panicking.
const SKIN=[0xf2c9a0,0xe0a97a,0xc68a5e,0x9a6440,0x6f4528,0xfad8b8],HAIR=[0x2a1a12,0x5a3a20,0xc8a050,0x1a1a22,0xb04a2a,0xd8d0c8,0x7a4a8a],
 SHIRT=[0xe05468,0x3fae95,0xf0c34a,0x5a8ad0,0xf4f0ff,0xff8a3c,0x9a6ad0,0xff7ab8,0x78b85e,0x2a8aa8],PANTS=[0x2a3050,0x4a4a5e,0x6a5a3a,0x3a5a7a,0x2a2a32,0x7a6a8a];
function makeCivilian(d){
 const root=new THREE.Group(),skin=pick(SKIN),shirtM=TOON({color:pick(SHIRT),flatShading:true,roughness:.7}),pantM=cmat(pick(PANTS)),skinM=cmat(skin),hairM=cmat(pick(HAIR));
 const add=(m,sx,sy,sz,x,y,z,par)=>{const me=new THREE.Mesh(BOXG,m);me.scale.set(sx,sy,sz);me.position.set(x,y,z);par.add(me);return me};
 const dress=Math.random()<.3,hips=new THREE.Group();hips.position.y=.9;root.add(hips);
 const legs=[-1,1].map(s=>{const th=new THREE.Group();th.position.x=s*.16;hips.add(th);add(dress?skinM:pantM,.22,.48,.24,0,-.24,0,th);
  const kn=new THREE.Group();kn.position.y=-.48;th.add(kn);add(dress?skinM:pantM,.22,.44,.24,0,-.22,0,kn);add(cmat(pick([0x1a1a1a,0xf4f0ff,0xc04a4a,0x3a3a6a])),.25,.12,.36,0,-.42,-.05,kn);return{th,kn}});
 if(dress)add(shirtM,.62,.34,.4,0,-.1,0,hips);
 const torso=new THREE.Group();hips.add(torso);add(shirtM,.56,.72,.36,0,.42,0,torso);add(pantM,.5,.2,.32,0,.02,0,torso);
 const head=new THREE.Group();head.position.y=1.0;torso.add(head);add(skinM,.32,.34,.32,0,0,0,head);add(hairM,.35,.12,.35,0,.19,.02,head);
 if(Math.random()<.4)add(hairM,.35,.3,.12,0,.0,.17,head); // hair at the back
 else if(Math.random()<.35){add(cmat(pick(SHIRT)),.4,.08,.4,0,.2,0,head);add(cmat(pick(SHIRT)),.5,.03,.5,0,.18,-.05,head)} // a cap
 add(cmat(0x1a1a22),.06,.06,.03,-.08,.02,-.17,head);add(cmat(0x1a1a22),.06,.06,.03,.08,.02,-.17,head);
 const arms=[];for(const s of[-1,1]){const sh=new THREE.Group();sh.position.set(s*.36,.74,0);torso.add(sh);arms.push(sh);add(shirtM,.17,.4,.17,0,-.2,0,sh);
  const el=new THREE.Group();el.position.y=-.4;sh.add(el);add(skinM,.15,.36,.16,0,-.18,0,el);sh.rotation.z=s*.08}
 if(Math.random()<.25)add(cmat(pick(SHIRT)),.4,.5,.2,0,.5,.28,torso); // backpack
 inkHulls(root,0x120a18,1.14);root.scale.setScalar(d.s);
 return Object.assign({root,hips,torso,head,arms,legs,muzzles:[],armorM:shirtM,ph:rnd(0,6),humanoid:true,sockets:{head,chest:torso,muzzles:[]},
  limbs:{head,armL:arms[0],armR:arms[1],legL:legs[0].th,legR:legs[1].th,torso}},CIVILIAN)}
const CIVILIAN={
 update(e,dt,sp){const m=this,panic=e.civ&&e.civ.mode==='flee';m.ph+=dt*(3.5+(panic?10:6)*sp);const a=Math.sin(m.ph),b=Math.cos(m.ph);
  m.legs[0].th.rotation.x=a*.7*sp;m.legs[1].th.rotation.x=-a*.7*sp;m.legs[0].kn.rotation.x=-Math.max(0,b)*sp;m.legs[1].kn.rotation.x=-Math.max(0,-b)*sp;
  if(panic){m.arms[0].rotation.x=damp(m.arms[0].rotation.x,-2.7+Math.sin(m.ph*1.3)*.5,14,dt);m.arms[1].rotation.x=damp(m.arms[1].rotation.x,-2.7+Math.cos(m.ph*1.3)*.5,14,dt)}
  else{m.arms[0].rotation.x=-a*.5*sp;m.arms[1].rotation.x=a*.5*sp}
  m.armorM.emissive.setScalar(e.flash>0?.6:0);m.torso.rotation.x=damp(m.torso.rotation.x,e.flash>0||e.stag>0?.4:panic?.18:0,12,dt)},
 kick(T){const m=this;m.legs[0].th.rotation.x=Math.sin(T*16)*.8;m.legs[1].th.rotation.x=-Math.sin(T*16)*.8;m.arms[0].rotation.x=-2.6;m.arms[1].rotation.x=-2.6},
 glow(r,g=r,b=g){this.armorM.emissive.setRGB(r,g,b)},
 part(name){return this.limbs[name]},
 detach(name,world){const p=this.limbs[name];if(!p||!p.parent||p.userData.off)return null;p.userData.off=1;world.attach(p);return p}};
export {makeCivilian};
