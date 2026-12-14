import {SPH,fxMat,mat} from '../core/constants.js';
import {GRAD} from '../core/renderer.js';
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
 root.scale.setScalar(1.95);return{root,hips,torso,head,legs,arms,cape:pivot,capeLow:low,core,coreG,M,armorM:M.armor,muzzles:[]}}
export {makeRivalModel};
