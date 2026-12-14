import {BOXG,cmat} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {damp,rnd} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {inkHulls} from './parts.js';
// ---------- soldier view (soldier, sniper, heavy soldier, the Warden): model, walk cycle, flinch, held kicking, dismemberable parts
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
 inkHulls(root,0x120a18,1.14);root.scale.setScalar(d.s);
 return Object.assign({root,hips,torso,head,arms,legs,muzzles,armorM,ph:rnd(0,6),humanoid:true,
  sockets:{head,chest:torso,muzzles},
  limbs:{head,armL:arms[0],armR:arms[1],legL:legs[0].th,legR:legs[1].th,torso}},SOLDIER)}
// what gameplay may call on a soldier view (see src/views/index.js for the contract)
const SOLDIER={
 // every frame: walk cycle from movement speed sp (0..1.2), hit-flash glow, flinch while hit or staggered
 update(e,dt,sp){const m=this;m.ph+=dt*(4+6*sp);const a=Math.sin(m.ph),b=Math.cos(m.ph);
  m.legs[0].th.rotation.x=a*.7*sp;m.legs[1].th.rotation.x=-a*.7*sp;m.legs[0].kn.rotation.x=-Math.max(0,b)*sp;m.legs[1].kn.rotation.x=-Math.max(0,-b)*sp;
  m.armorM.emissive.setScalar(e.flash>0?.6:0);m.torso.rotation.x=damp(m.torso.rotation.x,e.flash>0||e.stag>0?.4:0,12,dt)},
 // dangling from the hero's hand: legs kick
 kick(T){const m=this;m.legs[0].th.rotation.x=Math.sin(T*16)*.8;m.legs[1].th.rotation.x=-Math.sin(T*16)*.8},
 glow(r,g=r,b=g){this.armorM.emissive.setRGB(r,g,b)},
 // gore: 'head' 'armL' 'armR' 'legL' 'legR' 'torso'
 part(name){return this.limbs[name]},
 // takes a part off the body into the world, keeping where it is; null if it is already off
 detach(name,world){const p=this.limbs[name];if(!p||!p.parent||p.userData.off)return null;p.userData.off=1;world.attach(p);return p}};
export {makeHumanoid};
