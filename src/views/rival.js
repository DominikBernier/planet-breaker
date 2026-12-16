import {SPH,fxMat,mat,SZ} from '../core/constants.js';
import {GRAD} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {damp} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {FBOX,FCONE,FCYL6,FCYLT,FDOD,FICO,FOCT,FWEDGE,inkHulls,rigPart} from './parts.js';
// ---------- the Rival's view: model, pose animation driven by its state machine, glow, sockets
function makeRivalModel(){const root=new THREE.Group(),M={armor:mat(0x4b4160),plate:mat(0x342c44),gold:mat(0xd9a43a,0x2a1400),cape:mat(0x9b2335),
  core:new THREE.MeshBasicMaterial({color:0xffb27a,toneMapped:false}),eye:new THREE.MeshBasicMaterial({color:0xffe066,toneMapped:false}),ink:new THREE.MeshBasicMaterial({color:0x140818})};
 const part=rigPart(root);
 const hips=new THREE.Group();hips.position.y=.95;root.add(hips);
 part(FCYLT,M.plate,.56,.3,.4,0,-.02,0,hips);part(FWEDGE,M.armor,.3,.32,.1,0,-.2,-.2,hips,Math.PI,0,0);
 const legs=[-1,1].map(s=>{const th=new THREE.Group();th.position.set(s*.22,-.08,0);hips.add(th);
  part(FCYLT,M.armor,.34,.5,.34,0,-.25,0,th);part(FDOD,M.armor,.17,.15,.13,0,-.5,-.12,th);part(FCYL6,M.gold,.22,.05,.08,0,-.42,-.17,th,0,0,0,1);
  const kn=new THREE.Group();kn.position.y=-.5;th.add(kn);
  part(FCYLT,M.armor,.36,.4,.38,0,-.22,0,kn);part(FCYL6,M.gold,.39,.07,.41,0,-.05,0,kn);part(FBOX,M.plate,.36,.18,.52,0,-.44,-.08,kn);part(FCYL6,M.gold,.38,.05,.5,0,-.36,-.06,kn);return{th,kn}});
 const torso=new THREE.Group();hips.add(torso);
 part(FCYLT,M.plate,.6,.4,.42,0,.28,0,torso);
 part(FCYL6,M.gold,.66,.15,.46,0,.07,0,torso);part(FWEDGE,M.gold,.22,.16,.08,0,.06,-.24,torso,Math.PI,0,0,1);
 part(FCYLT,M.armor,1.0,.58,.6,0,.78,0,torso);part(FDOD,M.armor,.5,.3,.22,0,.78,-.17,torso);
 for(const s of[-1,1])part(FBOX,M.gold,.05,.42,.05,s*.13,.8,-.33,torso,0,0,s*.62,1);
 const core=part(FOCT,M.core,.13,.17,.09,0,.82,-.36,torso,0,0,0,1);const coreG=part(SPH,fxMat(0xff6a3a,.5),.15,.15,.17,0,.82,-.36,torso,0,0,0,1);
 part(FCYL6,M.plate,.26,.14,.26,0,1.1,0,torso);
 const head=new THREE.Group();head.position.y=1.32;head.scale.setScalar(1.18);torso.add(head);
 part(FICO,M.armor,.28,.32,.3,0,.02,0,head);part(FBOX,M.armor,.07,.12,.36,0,.3,.02,head);
 part(FDOD,M.gold,.22,.27,.09,0,-.03,-.25,head);part(FWEDGE,M.gold,.12,.14,.06,0,-.2,-.27,head,Math.PI,0,0,1);part(FBOX,M.ink,.26,.06,.03,0,.06,-.31,head,0,0,0,1);
 for(const s of[-1,1]){part(FBOX,M.eye,.07,.035,.02,s*.07,.05,-.33,head,0,0,s*-.25,1);part(FCYL6,M.plate,.1,.06,.1,s*.29,.02,0,head,0,0,Math.PI/2)}
 const arms=[-1,1].map(s=>{const sh=new THREE.Group();sh.rotation.order='YXZ';sh.position.set(s*.72,.95,0);torso.add(sh);
  part(FDOD,M.armor,.36,.28,.34,s*.08,.08,0,sh,0,0,s*-.25);part(FCYL6,M.gold,.36,.06,.38,s*.1,-.08,0,sh,0,0,s*-.25);
  for(const[a,b,l]of[[0,.0,.46],[-.5,.6,.34],[.5,.6,.34]])part(FCONE,M.gold,.16,l,.16,s*(.14+.1*Math.abs(a)),.36,b?(a<0?-.14:.14):0,sh,a*.6,0,s*-.45);
  part(FCYLT,M.plate,.27,.44,.27,0,-.24,0,sh);const el=new THREE.Group();el.position.y=-.47;sh.add(el);
  part(FCYLT,M.armor,.36,.4,.36,0,-.2,0,el);part(FCYL6,M.gold,.39,.07,.39,0,-.05,0,el);part(FCYL6,M.gold,.38,.06,.38,0,-.34,0,el);
  const fist=part(FDOD,M.plate,.24,.24,.24,0,-.48,0,el);return{sh,el,fist}});
 const pivot=new THREE.Group();pivot.position.set(0,1.02,.3);torso.add(pivot);const capeM=new THREE.MeshToonMaterial({color:0x9b2335,gradientMap:GRAD,side:THREE.DoubleSide});
 part(FBOX,capeM,1.0,.9,.05,0,-.42,0,pivot);const low=new THREE.Group();low.position.y=-.86;pivot.add(low);part(FBOX,capeM,1.12,.9,.05,0,-.43,0,low);part(FWEDGE,capeM,.5,.3,.05,0,-.98,0,low,Math.PI,0,0);
 part(FCYL6,M.plate,.5,.12,.2,0,.0,-.05,pivot,0,0,Math.PI/2);pivot.visible=false;
 inkHulls(root,0x140818,1.1);
 root.scale.setScalar(1.95*SZ);return Object.assign({root,hips,torso,head,legs,arms,cape:pivot,capeLow:low,core,coreG,M,armorM:M.armor,A:{},humanoid:true,
  sockets:{head,chest:torso,fistR:arms[1].fist,muzzles:[]}},RIVAL)}
// what gameplay may call on the Rival view (see src/views/index.js for the contract)
const RIVAL={
 // every frame: blend the joints toward the pose for its current state (e.st, e.t), breathe, pulse the core, swing the cape
 update(e,dt){
 const m=this,sp=e.vel.length(),A=m.A,k=12,J2=(n,v,kk)=>(A[n]=damp(A[n]===undefined?v:A[n],v,kk||k,dt));
 const br=Math.sin(gs.T*2.2),q2=Math.min(1,e.t/2.3);
 let t={hx:-.06,ty:0,shL:.12+br*.03,shR:.12+br*.03,szL:-.38,szR:.38,elL:.55,elR:.55,thL:.12,knL:-.28,thR:-.06,knR:-.22,tx:br*.03,hd:0};
 if(e.st==='ram')t={hx:-1.05,ty:.45,shL:1.0,shR:-.9,szL:-.15,szR:.3,elL:1.5,elR:1.1,thL:1.05,knL:-1.3,thR:-.55,knR:-.7,tx:-.25,hd:.5};
 else if(e.st==='windup')t={hx:-.45,ty:-.45,shL:-.8,shR:-1.05,szL:-.45,szR:.35,elL:1.7,elR:1.8,thL:.95,knL:-1.5,thR:-.45,knR:-.9,tx:-.2,hd:.3};
 else if(e.st==='charge')t={hx:.04,ty:0,shL:1.15+q2*.25,shR:1.15+q2*.25,szL:.5,szR:-.5,elL:.75-q2*.25,elR:.75-q2*.25,thL:.75,knL:-1.15,thR:.75,knR:-1.15,tx:-.12,hd:-.1,wide:.32};
 else if(e.st==='beamcharge')t={hx:-.08,ty:-.65,shL:1.05,shR:-.55,szL:.3,szR:.25,elL:1.35,elR:1.75,thL:.6,knL:-.85,thR:-.45,knR:-.45,tx:-.08,hd:.2,wide:.15};
 else if(e.st==='beam')t={hx:-.12,ty:.35,shL:-.35,shR:1.6,szL:-.35,szR:.05,elL:1.5,elR:0,thL:.65,knL:-.9,thR:-.55,knR:-.35,tx:-.15,hd:0,wide:.15};
 else if(e.st==='repulse'){const k=Math.min(1,e.t/.4);t={hx:.15+.75*k,ty:.15,shL:-.6,shR:.55-.9*k,szL:-.9,szR:.15,elL:.9,elR:.2,thL:1.0+.4*k,knL:-1.4-.5*k,thR:-.25,knR:-1.1,tx:.25*k,hd:-.2,wide:.3}}
 else if(e.st==='pcharge')t={hx:-.3,ty:-.75,shL:.95,shR:-.95,szL:.2,szR:.35,elL:1.2,elR:1.95,thL:.85,knL:-1.25,thR:-.5,knR:-.6,tx:-.15,hd:.15,wide:.2};
 else if(e.st==='pdash')t={hx:-.85,ty:.55,shL:-.55,shR:1.6,szL:-.3,szR:.05,elL:1.4,elR:0,thL:.9,knL:-1.1,thR:-.6,knR:-.5,tx:-.2,hd:.35};
 else if(e.st==='knock')t={hx:.4,ty:Math.sin(gs.T*9)*.2,shL:2.1,shR:1.8,szL:-.9,szR:.9,elL:.35,elR:.4,thL:.7,knL:-1,thR:-.25,knR:-.6,tx:.2,hd:-.45};
 else if(e.st==='dazed'){const sw=Math.sin(gs.T*1.6);t={hx:.45,ty:sw*.15,shL:-.05,shR:.1,szL:-.25,szR:.3,elL:.35,elR:.5,thL:.55,knL:-1.2,thR:.15,knR:-.7,tx:.2+sw*.05,hd:.55+Math.sin(gs.T*2.3)*.12}}
 else if(e.st==='stun')t={hx:-.3,ty:Math.sin(gs.T*7)*.3,shL:Math.sin(gs.T*9),shR:-Math.sin(gs.T*9),szL:-1,szR:1,elL:.6,elR:.6,thL:Math.sin(gs.T*8),knL:-.8,thR:-Math.sin(gs.T*8),knR:-.8,tx:0,hd:.3};
 else if(e.held)t={hx:-.2,ty:Math.sin(gs.T*11)*.25,shL:2.2+Math.sin(gs.T*13)*.6,shR:2.0-Math.sin(gs.T*12)*.6,szL:-.6,szR:.6,elL:.8,elR:.8,thL:.6+Math.sin(gs.T*10)*.4,knL:-.9,thR:-.2-Math.sin(gs.T*10)*.4,knR:-.7,tx:0,hd:0};
 else if(sp>9)t={hx:-1.25,ty:0,shL:.7,shR:3.0,szL:-.2,szR:-.05,elL:1.5,elR:0,thL:.15,knL:-.85,thR:-.05,knR:-.15,tx:0,hd:.4};
 const w=t.wide||0;m.hips.rotation.x=J2('hx',t.hx,e.st==='ram'?16:8);m.torso.rotation.y=J2('ty',t.ty);m.torso.rotation.x=J2('tx',t.tx);m.head.rotation.x=J2('hd',t.hd);
 m.arms[0].sh.rotation.x=J2('shL',t.shL);m.arms[1].sh.rotation.x=J2('shR',t.shR);m.arms[0].sh.rotation.z=J2('szL',t.szL);m.arms[1].sh.rotation.z=J2('szR',t.szR);
 m.arms[0].el.rotation.x=J2('elL',t.elL);m.arms[1].el.rotation.x=J2('elR',t.elR);m.legs[0].th.rotation.x=J2('thL',t.thL);m.legs[0].kn.rotation.x=J2('knL',t.knL);m.legs[1].th.rotation.x=J2('thR',t.thR);m.legs[1].kn.rotation.x=J2('knR',t.knR);
 m.legs[0].th.rotation.z=J2('wl',-w);m.legs[1].th.rotation.z=J2('wr',w);m.hips.position.y=J2('hy',t.hy!==undefined?t.hy:.95-w*.45-(e.st==='repulse'?.25:0));
 const cg=1+.25*Math.sin(gs.T*(e.st==='charge'||e.st==='beamcharge'?14:3));m.core.scale.set(.13*cg,.17*cg,.09);m.coreG.scale.setScalar(.15*cg);
 const cl=Math.min(1.25,sp/38);m.cape.rotation.x=J2('cp',.12+cl+Math.sin(gs.T*2.6)*.06+(e.st==='ram'?.3:0),6);m.capeLow.rotation.x=J2('cl',.15+cl*.6+Math.sin(gs.T*3.1+1)*.12,5);},
 // held in the hero's hand: arms and legs thrash
 struggle(T){const m=this;m.arms[0].sh.rotation.x=Math.sin(T*14)*1.2;m.arms[1].sh.rotation.x=-Math.sin(T*14)*1.2;m.legs[0].th.rotation.x=Math.sin(T*12)*.9;m.legs[1].th.rotation.x=-Math.sin(T*12)*.9},
 glow(r,g=r,b=g){this.armorM.emissive.setRGB(r,g,b)}};
export {makeRivalModel};
