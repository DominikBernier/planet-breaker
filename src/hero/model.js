import {sfx} from '../audio/sound.js';
import {DISC,RINGG,SPH,fxMat,mat} from '../core/constants.js';
import {GRAD,TOON,scene} from '../core/renderer.js';
import {P,gs,items} from '../core/state.js';
import {V3,ZAX,_c,_v,_v2,_w,clamp,damp,orient,perp,pick,rnd,rndDir} from '../core/util.js';
import {capDist} from '../enemies/enemies.js';
import {fxBeam,fxRing} from '../fx/effects.js';
import {flySpeed} from './player.js';
import {THREE} from '../lib/three.js';
import {SPK,SPN,spMesh,sparks,starFlash} from '../render/look.js';
import {MENU} from '../ui/title.js';
import {carve} from '../world/buildings.js';
import {GR} from '../world/terrain.js';
// ---------- hero model
// ---------- character models: low-poly faceted armour, toon shaded, ink outlined (front faces -Z)
const facet=g=>{g=g.index?g.toNonIndexed():g.clone();g.computeVertexNormals();return g};
const FICO=facet(new THREE.IcosahedronGeometry(1,0)),FOCT=facet(new THREE.OctahedronGeometry(1,0)),FDOD=facet(new THREE.DodecahedronGeometry(1,0)),
 FCYL6=facet(new THREE.CylinderGeometry(.5,.5,1,6)),FCYLT=facet(new THREE.CylinderGeometry(.56,.42,1,6)),FCONE=facet(new THREE.ConeGeometry(.5,1,5)),FBOX=facet(new THREE.BoxGeometry(1,1,1)),
 FWEDGE=facet(new THREE.CylinderGeometry(.5,.32,1,4,1)),FCAP=facet(new THREE.SphereGeometry(1,7,4,0,Math.PI*2,0,Math.PI/2));
const HEART=(()=>{const s=new THREE.Shape();s.moveTo(0,-.55);s.lineTo(-.62,.08);s.lineTo(-.5,.42);s.lineTo(-.22,.5);s.lineTo(0,.28);s.lineTo(.22,.5);s.lineTo(.5,.42);s.lineTo(.62,.08);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:.25,bevelEnabled:true,bevelThickness:.12,bevelSize:.08,bevelSegments:1});g.translate(0,0,-.12);return facet(g)})();
function rigPart(root){return(geo,m,sx,sy,sz,x,y,z,par,rx,ry,rz,noInk)=>{const me=new THREE.Mesh(geo,m);me.scale.set(sx,sy,sz);me.position.set(x,y,z);if(rx||ry||rz)me.rotation.set(rx||0,ry||0,rz||0);if(noInk)me.userData.noInk=1;par.add(me);return me}}
function inkHulls(root,col,k){const inkM=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide});const ms=[];root.traverse(o=>{if(o.isMesh&&!o.userData.noInk)ms.push(o)});
 for(const m of ms){const h=new THREE.Mesh(m.geometry,inkM);h.scale.setScalar(k);h.userData.noInk=1;m.add(h)}}
function makeHeroModel(c){
 const root=new THREE.Group(),M={suit:mat(c.suit),armor:mat(c.armor),dark:mat(c.dark),gold:mat(c.gold,0x221100),skin:mat(c.skin),hair:mat(c.hair),
  glow:new THREE.MeshBasicMaterial({color:0xfff2a8,toneMapped:false}),ink:new THREE.MeshBasicMaterial({color:0x1a0f22})};
 const part=rigPart(root);
 const hips=new THREE.Group();hips.position.y=.95;root.add(hips);
 part(FCYLT,M.suit,.46,.26,.32,0,-.02,0,hips);
 const legs=[-1,1].map(s=>{const th=new THREE.Group();th.position.set(s*.16,-.06,0);hips.add(th);
  part(FCYLT,M.suit,.27,.5,.27,0,-.25,0,th);part(FICO,M.armor,.12,.11,.08,0,-.5,-.1,th);
  const kn=new THREE.Group();kn.position.y=-.5;th.add(kn);
  part(FCYL6,M.gold,.26,.12,.26,0,-.06,0,kn);part(FCYLT,M.gold,.23,.36,.23,0,-.24,0,kn);part(FWEDGE,M.gold,.22,.13,.34,0,-.45,-.07,kn,Math.PI/2,0,0);return{th,kn}});
 const torso=new THREE.Group();hips.add(torso);
 part(FCYLT,M.suit,.5,.42,.34,0,.3,0,torso);
 part(FCYL6,M.gold,.54,.11,.36,0,.07,0,torso);part(FOCT,M.gold,.09,.09,.04,0,.07,-.19,torso,0,0,0,1);
 part(FCYLT,M.suit,.74,.46,.44,0,.76,0,torso);
 part(FDOD,M.armor,.36,.24,.16,0,.8,-.13,torso);
 const em=part(HEART,M.glow,.2,.2,.2,0,.79,-.27,torso,0,0,0,1);
 part(FCYL6,M.skin,.17,.14,.17,0,1.07,0,torso);
 const head=new THREE.Group();head.position.y=1.3;torso.add(head);
 part(FICO,M.skin,.24,.29,.26,0,0,-.01,head);part(FBOX,M.skin,.2,.12,.18,0,-.14,-.05,head);
 part(FCAP,M.hair,.27,.24,.28,0,.04,.03,head);
 for(const[x,y,z,rx,rz,l]of[[0,.24,-.08,-.9,0,.32],[-.12,.2,-.06,-.75,.45,.26],[.12,.2,-.06,-.75,-.45,.26],[-.06,.27,.08,.4,.25,.28],[.07,.27,.08,.45,-.2,.28],[0,.18,.2,1.25,0,.26],[-.18,.08,.1,.7,1.05,.2],[.18,.08,.1,.7,-1.05,.2]])
  part(FCONE,M.hair,.2,l*1.25,.2,x,y,z,head,rx,0,rz);
 for(const s of[-1,1]){part(FBOX,M.ink,.06,.035,.02,s*.085,.0,-.255,head,0,0,0,1);part(FBOX,M.ink,.09,.022,.02,s*.09,.065,-.255,head,0,0,s*-.32,1)}
 const arms=[-1,1].map(s=>{const sh=new THREE.Group();sh.rotation.order='YXZ';sh.position.set(s*.52,.93,0);torso.add(sh);
  part(FDOD,M.armor,.22,.17,.2,s*.05,.04,0,sh,0,0,s*-.3);
  const tw=new THREE.Group();sh.add(tw);part(FCYLT,M.suit,.19,.44,.19,0,-.22,0,tw);const el=new THREE.Group();el.position.y=-.45;tw.add(el);
  part(FCYLT,M.armor,.21,.36,.21,0,-.18,0,el);part(FCYL6,M.armor,.25,.07,.25,0,-.34,0,el);
  const fist=part(FICO,M.skin,.2,.2,.2,0,-.43,0,el);return{sh,tw,el,fist}});
 inkHulls(root,0x1a0826,1.12);
 return{root,hips,torso,head,legs,arms,M,em}}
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

const FISTG=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xffb36b,transparent:true,opacity:.3,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));FISTG.scale.setScalar(1.45);
const hero=makeHeroModel({suit:0x2f5ec8,armor:0x5f95ea,dark:0x1d3a8a,gold:0xf2c037,skin:0xf3c9a0,hair:0x1e1a26});scene.add(hero.root);hero.arms[1].fist.add(FISTG);
const A={};const J=(n,t,k,dt)=>(A[n]=damp(A[n]===undefined?t:A[n],t,k,dt));
// two-bone IK for the hero's arms (used for the crossed-arms pose on the title screen); targets are in torso space
const _ik={S:new V3(),E:new V3(),d:new V3(),pp:new V3(),u:new V3(),f:new V3(),X:new V3(),Y:new V3(),Z:new V3(),m:new THREE.Matrix4()};
function armIK(arm,T,pole){const k=_ik,a=.45,b=.45,S=k.S.copy(arm.sh.position);k.d.copy(T).sub(S);let d=k.d.length();d=Math.min(d,a+b-.02);k.d.normalize();
 const al=Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));k.pp.copy(pole).addScaledVector(k.d,-pole.dot(k.d)).normalize();
 k.E.copy(S).addScaledVector(k.d,a*Math.cos(al)).addScaledVector(k.pp,a*Math.sin(al));k.u.copy(k.E).sub(S).normalize();k.f.copy(T).sub(k.E).normalize();
 const th=Math.acos(clamp(k.u.dot(k.f),-1,1));k.Y.copy(k.u).negate();k.Z.copy(k.f).addScaledVector(k.Y,-k.f.dot(k.Y));if(k.Z.lengthSq()<1e-6)k.Z.set(0,0,-1);k.Z.normalize().negate();k.X.crossVectors(k.Y,k.Z);
 k.m.makeBasis(k.X,k.Y,k.Z);arm.sh.quaternion.setFromRotationMatrix(k.m);arm.tw.rotation.y=0;arm.el.rotation.x=th}
const HIP={x:-.1,z:.66,y:-1.5,e:1.5};
function animHero(dt){
 const up=_v.copy(P.pos).normalize(),vr=P.vel.dot(up),sp=Math.sqrt(Math.max(0,P.vel.lengthSq()-vr*vr)),s=clamp(sp/runSpeed(),0,1.3);
 P.idleT=(s<=.05&&P.grounded&&P.punchT>.4&&!P.charge&&!gs.grab&&!gs.HOLD&&P.throwT>.3)?(P.idleT||0)+dt:0;
 gs.heroPh+=dt*(5+7*s)*(s>.05?1:0);
 const t={thL:0,knL:-.1,thR:0,knR:-.1,shLx:0,shLz:-.12,elL:.25,shRx:0,shRz:.12,elR:.25,tx:Math.sin(gs.T*2)*.03,ty:0,hy:.95};
 if(P.rag){const f=gs.T*14;if(P.ragSkid)Object.assign(t,{thL:.3,knL:-.3,thR:.15,knR:-.5,shLx:2.6,shRx:2.8,shLz:-.4,shRz:.4,elL:.3,elR:.3,tx:0,hy:.95});
  else Object.assign(t,{thL:.9+Math.sin(f)*.6,knL:-1+Math.sin(f*1.3)*.5,thR:-.4+Math.cos(f)*.6,knR:-.6,shLx:2.2+Math.sin(f*1.1)*.8,shRx:-.6+Math.cos(f*.9)*1.2,shLz:-1.2,shRz:1.3,elL:.8,elR:.5,tx:.4})}
 else if(P.fly){const fs=clamp(P.vel.length()/flySpeed(),0,1.2);
  const hsF=sp/flySpeed();
  if(P.dashT>0){const u0=P.pos.clone().normalize(),cu=P.dashDir.dot(u0),cf=P.dashDir.dot(P.fwd);
   if(cu>.55)Object.assign(t,{thL:.05,knL:-.15,thR:-.12,knR:-.3,shRx:3.05,shRz:-.08,elR:0,shLx:.15,shLz:-.28,elL:.35,tx:.04,hx:-.12,hy:.95}); // rocketing up: fist to the sky, legs together
   else if(cu<-.55)Object.assign(t,{thL:1.35,knL:-1.95,thR:-.08,knR:-.12,shLx:-.35,shRx:-.35,shLz:-1.75,shRz:1.75,elL:1.25,elR:1.25,tx:.22,hx:.12,hy:.95}); // dropping feet-first into a stomp
   else if(cf<-.4)Object.assign(t,{thL:1.0,knL:-1.25,thR:.45,knR:-.6,shLx:1.3,shRx:1.45,shLz:-.3,shRz:.3,elL:1.35,elR:1.1,tx:.28,hx:.5,hy:.95}); // shooting backwards: leaning back, guard up
   else Object.assign(t,{thL:.2,knL:-.95,thR:-.05,knR:-.12,shLx:.55,shLz:-.15,elL:1.75,shLy:.5,shRx:3.0,shRz:-.05,elR:0,tx:0,hx:clamp(-1.45+gs.pitch*.6,-1.6,-.5)})}
  else if(vr>3&&vr>sp*.7)Object.assign(t,{thL:.05,knL:-.15,thR:-.05,knR:-.1,shLz:-.18,shRz:.18,shLx:-.15,shRx:-.15,elL:.1,elR:.1,tx:.04,hx:.06,hy:.95});
  else if(vr<-3&&-vr>sp*.7)Object.assign(t,{thL:.28,knL:-.6,thR:-.06,knR:-.35,shLz:-.85,shRz:.85,shLx:.22,shRx:.22,elL:.45,elR:.45,tx:-.06,hx:-.1,hy:.95+Math.sin(gs.T*3)*.05});
  else Object.assign(t,{thL:.25,knL:-.55,thR:-.1,knR:-.3,shLz:-.6,shRz:.6,shLx:.2,shRx:.2,elL:.4,elR:.4,tx:-.05,hx:-.12-.5*clamp(hsF,0,1.2),hy:.95+Math.sin(gs.T*3)*.07*(1-clamp(hsF,0,1))})}
 else if(P.dashT>0&&P.dashDir.dot(P.fwd)<-.4)Object.assign(t,{tx:.35,hy:.86,thL:.85,knL:-.95,thR:-.35,knR:-.45,shLx:1.2,shRx:1.35,shLz:-.3,shRz:.3,elL:1.4,elR:1.2}); // back-dash: skidding backwards
 else if(P.dashT>0){const a=Math.sin(gs.T*26);Object.assign(t,{tx:-.75,hy:.88,thL:.9*a-.1,knL:-.4-Math.max(0,-a)*1.3,thR:-.9*a-.1,knR:-.4-Math.max(0,a)*1.3,shLx:-1.1*a,shRx:1.1*a,shLz:-.2,shRz:.2,elL:1.5,elR:1.5})}
 else if(!P.grounded){if(vr>1.5)Object.assign(t,{thL:1.2,knL:-1.7,thR:-.35,knR:-.5,shLx:.9,shRx:-.6,shLz:-.4,shRz:.5,tx:-.1});
  else Object.assign(t,{thL:.45,knL:-.7,thR:.15,knR:-.3,shLz:-1.15,shRz:1.15,shLx:.2,shRx:.2,tx:.05})}
 else if(s<=.05&&P.grounded&&P.dashT<=0&&(P.idleT||0)>.5){const br=Math.sin(gs.T*2.1);Object.assign(t,{shLx:HIP.x,shRx:HIP.x,shLz:-HIP.z,shRz:HIP.z,twL:HIP.y,twR:-HIP.y,elL:HIP.e,elR:HIP.e,thL:.05,thR:.05,knL:-.08,knR:-.08,tx:-.05+br*.02,hy:.95+br*.008,legW:.12})}
 else if(s>.05){const a=Math.sin(gs.heroPh),b=Math.cos(gs.heroPh);
  Object.assign(t,{thL:a*.85*s,thR:-a*.85*s,knL:-(.15+1.2*Math.max(0,b))*s,knR:-(.15+1.2*Math.max(0,-b))*s,shLx:-a*.75*s,shRx:a*.75*s,elL:.35+.7*s,elR:.35+.7*s,tx:-.22*s,ty:a*.15*s,hy:.95+Math.abs(b)*.08*s-.04*s})}
 if(P.swim&&!P.rag&&P.dashT<=0){const a=Math.sin(gs.T*(s>.05?6:3)),b=Math.cos(gs.T*(s>.05?6:3));Object.assign(t,s>.05?{tx:-.9,hy:.92,shLx:1.6+a*.9,shRx:1.6-a*.9,shLz:-.5,shRz:.5,elL:.4,elR:.4,thL:.25+a*.5,knL:-.3,thR:.25-a*.5,knR:-.3}:{tx:-.1,hy:.95,shLx:.35,shRx:.35,shLz:-1.1-a*.25,shRz:1.1+a*.25,elL:.5,elR:.5,thL:.35+a*.3,knL:-.6,thR:.1-a*.3,knR:-.5})}
 if(P.intro)Object.assign(t,P.intro.t<.45?{shLx:.4,shRx:.4,elL:1.6,elR:1.6,shLz:.2,shRz:-.2,hx:P.intro.hx}:{thL:0,knL:-.05,thR:0,knR:-.05,shLx:3.05,shRx:3.05,shLz:.12,shRz:-.12,elL:0,elR:0,tx:0,hx:P.intro.hx});
 if(P.ab&&P.ab.kind==='ball'){const q=Math.min(1,P.ab.t/1.7);Object.assign(t,{shLx:1.2+gs.pitch*.6,shRx:1.2+gs.pitch*.6,shLz:.4,shRz:-.4,elL:.75-q*.3,elR:.75-q*.3,tx:-.15,hy:.9,thL:.35,knL:-.6,thR:.35,knR:-.6,legW:.14})}
 if(P.ab&&P.ab.kind==='beam')Object.assign(t,{shRx:-.6,elR:1.7,shRz:.3,shLx:1.0,elL:1.3,shLz:.1,ty:-.6,tx:-.1,thL:.45,knL:-.6,thR:-.3,knR:-.3});
 if(gs.PB&&gs.PB.fade<0)Object.assign(t,{shRx:Math.PI/2+gs.pitch*.9,elR:0,shRz:0,shLx:-.3,elL:1.4,ty:.3,tx:-.1,thL:.45,knL:-.6,thR:-.35,knR:-.3});
 else if((P.abT=(P.abT===undefined?9:P.abT+dt))<.35&&!P.ab)Object.assign(t,{shLx:1.55+gs.pitch,shRx:1.55+gs.pitch,elL:0,elR:0,shLz:.15,shRz:-.15,tx:-.25});
 const cb=P.combo===undefined?-1:P.combo,pt=P.punchT,punching=pt<(cb===3?.45:.3),arm=P.side?'R':'L',oth=P.side?'L':'R';
 if(punching){const aim=Math.PI/2+gs.pitch*.95-(A.tx||0),sg=P.side?1:-1;
  if(cb===1){ // cross: big hip turn, rear foot pivots
   if(pt<.03){t['sh'+arm+'x']=-.5;t['el'+arm]=1.9}else if(pt<.2){t['sh'+arm+'x']=aim;t['el'+arm]=0;t['sh'+arm+'z']=0}
   t['sh'+oth+'x']=-.6;t['el'+oth]=1.6;t.ty=sg*.75;t.tx=-.18;t.thL=-.25;t.knL=-.35;t.thR=.35;t.knR=-.3}
  else if(cb===2){ // uppercut: dip low, then drive the fist up through the target
   if(pt<.05){t['sh'+arm+'x']=-.1;t['el'+arm]=2.1;t.hy=.84;t.tx=.12;t.ty=sg*-.35;t.thL=.6;t.knL=-1;t.thR=.5;t.knR=-.9}
   else{t['sh'+arm+'x']=aim+.75;t['el'+arm]=1.15;t['sh'+arm+'z']=sg*-.1;t.hy=1.0;t.tx=-.28;t.ty=sg*.35;t.thL=.1;t.knL=-.2;t.thR=-.15;t.knR=-.1}
   t['sh'+oth+'x']=-.4;t['el'+oth]=1.6}
  else if(cb===3){ // finisher: coil back, then lunge into a full-body haymaker
   if(pt<.1){t['sh'+arm+'x']=-.95;t['el'+arm]=1.95;t['sh'+arm+'z']=.35;t.ty=-.85;t.tx=.12;t.hy=.9;t.thL=.35;t.knL=-.7;t.thR=-.2;t.knR=-.6;t['sh'+oth+'x']=.9;t['el'+oth]=.6}
   else{t['sh'+arm+'x']=aim+.05;t['el'+arm]=0;t['sh'+arm+'z']=0;t.ty=.95;t.tx=-.5;t.hy=.86;t.thL=.85;t.knL=-.9;t.thR=-.55;t.knR=-.15;t['sh'+oth+'x']=-.7;t['el'+oth]=1.5;t.legW=.12}}
  else{ // jab (and the charged smash)
   if(pt<.03){t['sh'+arm+'x']=-.6;t['el'+arm]=1.8}else if(pt<.18){t['sh'+arm+'x']=aim;t['el'+arm]=0;t['sh'+arm+'z']=0}
   t['sh'+oth+'x']=-.5;t['el'+oth]=1.4;t.ty=sg*.45}}
 if(gs.HOLD&&gs.HOLD.kind==='rival')Object.assign(t,{shLx:1.45+gs.pitch,shRx:1.45+gs.pitch,elL:.25,elR:.25,shLz:.15,shRz:-.15,tx:-.15});
 else if(gs.HOLD)Object.assign(t,{shLx:3.1,shRx:3.1,elL:.12,elR:.12,shLz:-.2,shRz:.2,tx:.02});
 const strain=Math.sin(gs.T*58)*.035*(.3+P.gcharge)+(P.jolt||0)*.9,pull=gs.HOLD&&gs.HOLD.anim!==undefined&&gs.HOLD.anim<.3?gs.HOLD.from||'push':null;
 const gk=gs.grab?(gs.grab.k==='ground'?'ground':'push'):pull==='ground'?'ground':pull?'push':null;
 if(gk==='ground')Object.assign(t,{tx:-1.05+strain+(pull?.35:0),hy:.62,thL:1.0,knL:-1.5,thR:.8,knR:-1.3,shLx:1.25,shRx:1.25,elL:.25,elR:.25,shLz:-.3,shRz:.3,ty:0});
 if(gk==='push')Object.assign(t,{tx:-.35+strain+(pull?.45:0),hy:.88,thL:-.45,knL:-.25,thR:.55,knR:-.75,shLx:1.5+gs.pitch-(pull?.4:0),shRx:1.5+gs.pitch-(pull?.4:0),elL:.15,elR:.15,shLz:.18,shRz:-.18,ty:0});
 if(P.throwT<.25)Object.assign(t,{shLx:1.6,shRx:1.6,elL:0,elR:0,tx:-.35});
 if(P.charge>0&&!(punching&&pt<.18)){const c=Math.min(1,P.charge*1.6);t.shRx=-.7-.5*c;t.elR=1.2+.6*c;t.shRz=.25;t.ty=-.5;t.tx=-.35*c;t.hy=.95-.3*c;t.thL=.3+.95*c;t.knL=-.3-1.45*c;t.thR=-.1+.5*c;t.knR=-.2-1.2*c;t.shLx=.7;t.elL=1.5;t.legW=.18*c}
 const k=16,H=hero,fast=n=>punching&&n===arm||P.throwT<.25?45:k;
 H.legs[0].th.rotation.x=J('thL',t.thL,k,dt);H.legs[0].kn.rotation.x=J('knL',t.knL,k,dt);
 H.legs[1].th.rotation.x=J('thR',t.thR,k,dt);H.legs[1].kn.rotation.x=J('knR',t.knR,k,dt);const lw=J('lw',t.legW||0,10,dt);H.legs[0].th.rotation.z=-lw;H.legs[1].th.rotation.z=lw;
 H.arms[0].sh.rotation.x=J('shLx',t.shLx,fast('L'),dt);H.arms[0].sh.rotation.z=J('shLz',t.shLz,fast('L'),dt);H.arms[0].el.rotation.x=J('elL',t.elL,fast('L'),dt);
 H.arms[1].sh.rotation.x=J('shRx',t.shRx,fast('R'),dt);H.arms[1].sh.rotation.z=J('shRz',t.shRz,fast('R'),dt);H.arms[1].el.rotation.x=J('elR',t.elR,fast('R'),dt);
 H.arms[0].tw.rotation.y=J('twL',t.twL||0,14,dt);H.arms[1].tw.rotation.y=J('twR',t.twR||0,14,dt);
 H.arms[0].sh.rotation.y=J('shLy',t.shLy!==undefined?t.shLy:punching&&arm==='L'?-t.ty:0,30,dt);H.arms[1].sh.rotation.y=J('shRy',t.shRy!==undefined?t.shRy:punching&&arm==='R'?-t.ty:0,30,dt);
 H.hips.position.x=gs.grab?Math.sin(gs.T*70)*.025*(.4+P.gcharge):0;
 H.torso.rotation.x=J('tx',t.tx,gs.grab?20:10,dt);H.torso.rotation.y=J('ty',t.ty,punching?(cb===3?22:30):10,dt);H.hips.position.y=J('hy',t.hy,14,dt);
 const hxv=J('hx',t.hx||0,P.dashT>0?14:6,dt);H.hips.rotation.x=!P.fly&&P.flipT<.42?-Math.PI*2*(P.flipT/.42):hxv;
 H.arms.forEach((a,i)=>a.fist.scale.setScalar(i===1&&P.charge>0?.22+.16*P.charge:i===P.side&&pt>.03&&pt<(cb===3?.32:.18)?(P.heavyT<.3&&P.heavyT>=0?.42:cb===3?.36:.3):.2));
 P.land=Math.max(0,P.land-dt);const sq=P.land>0?Math.sin(P.land/.2*Math.PI)*.18:0;H.root.scale.set(1+sq*.5,1-sq,1+sq*.5)}

// ---------- cape: verlet cloth pinned to the shoulders
const CW=5,CHn=8,CN=CW*CHn,cp=[],co=[],crest=[];
for(let r=0;r<CHn;r++)for(let c=0;c<CW;c++){crest.push(new V3((-.38+.76*c/(CW-1))*(1+r*.08),1.02-r*.2,.27));cp.push(new V3());co.push(new V3())}
const capeGeo=new THREE.BufferGeometry(),capePos=new Float32Array(CN*3);capeGeo.setAttribute('position',new THREE.BufferAttribute(capePos,3));
{const ix=[];for(let r=0;r<CHn-1;r++)for(let c=0;c<CW-1;c++){const a=r*CW+c;ix.push(a,a+CW,a+1,a+1,a+CW,a+CW+1)}capeGeo.setIndex(ix)}
const cape=new THREE.Mesh(capeGeo,TOON({color:0xe8457a,side:THREE.DoubleSide,roughness:.7}));cape.frustumCulled=false;scene.add(cape);
gs.capeReady=false;const _inv=new THREE.Matrix4();
function sat(a,b,rest,pinA){const p1=cp[a],p2=cp[b];_w.subVectors(p2,p1);const d=_w.length()||1e-6,f=(d-rest)/d;
 if(pinA)p2.addScaledVector(_w,-f);else{p1.addScaledVector(_w,f*.5);p2.addScaledVector(_w,-f*.5)}}
function updCape(dt){
 hero.root.updateMatrixWorld(true);const M=hero.torso.matrixWorld;
 if(!gs.capeReady||cp[0].distanceTo(_v.copy(crest[0]).applyMatrix4(M))>4){for(let i=0;i<CN;i++){cp[i].copy(crest[i]).applyMatrix4(M);co[i].copy(cp[i])}gs.capeReady=true}
 const up=gs.state==='start'?_v2.copy(MENU.cu):_v2.copy(P.pos).normalize(),g=-16*dt*dt*(gs.state==='start'?.3:1),fl=Math.min(1,P.vel.length()/12)*.006;
 const wind=gs.state==='start'?new V3().addScaledVector(MENU.hf,-(2.2+Math.sin(gs.T*.8)*1.3)).addScaledVector(MENU.rt,Math.sin(gs.T*.55)*2.6+Math.sin(gs.T*1.7)*.8).addScaledVector(MENU.cu,Math.sin(gs.T*.9)*1.2).multiplyScalar(dt*dt):null;
 for(let i=CW;i<CN;i++){const p=cp[i],o=co[i],vx=(p.x-o.x)*.975,vy=(p.y-o.y)*.975,vz=(p.z-o.z)*.975;o.copy(p);
  p.x+=vx+up.x*g+rnd(-fl,fl);p.y+=vy+up.y*g+rnd(-fl,fl);p.z+=vz+up.z*g+rnd(-fl,fl);if(wind){const k=(i/CW|0)/(CN/CW)*(1+.4*Math.sin(gs.T*2.1+i*.7));p.addScaledVector(wind,k)}}
 for(let c=0;c<CW;c++){cp[c].copy(crest[c]).applyMatrix4(M);co[c].copy(cp[c])}
 _inv.copy(M).invert();
 for(let it=0;it<4;it++){
  for(let r=0;r<CHn;r++)for(let c=0;c<CW;c++){const a=r*CW+c;if(c<CW-1&&r>0)sat(a,a+1,.68/(CW-1)*(1+r*.07),false);if(r<CHn-1)sat(a,a+CW,.2,r===0)}
  for(let i=CW;i<CN;i++){_v.copy(cp[i]).applyMatrix4(_inv);if(_v.z<.28&&_v.y>-1.1&&_v.y<1.2&&Math.abs(_v.x)<.7){_v.z=.28;cp[i].copy(_v.applyMatrix4(M))}}}
 for(let i=0;i<CN;i++){const gq=GR(cp[i])+.04;if(cp[i].length()<gq)cp[i].setLength(gq);capePos[i*3]=cp[i].x;capePos[i*3+1]=cp[i].y;capePos[i*3+2]=cp[i].z}
 capeGeo.attributes.position.needsUpdate=true;capeGeo.computeVertexNormals()}

// dash afterimages
const heroNodes=[];hero.root.traverse(o=>heroNodes.push(o));
const ghosts=[...Array(5)].map(()=>{const m=new THREE.MeshBasicMaterial({color:0xff6f9f,transparent:true,opacity:0,depthWrite:false}),g=hero.root.clone(),nodes=[];g.traverse(o=>{nodes.push(o);if(o.isMesh)o.material=m});g.visible=false;scene.add(g);return{g,m,t:9,nodes}});
let ghI=0;
function spawnGhost(){const gh=ghosts[ghI];ghI=(ghI+1)%ghosts.length;heroNodes.forEach((h,i)=>{const n=gh.nodes[i];n.position.copy(h.position);n.quaternion.copy(h.quaternion);n.scale.copy(h.scale)});gh.t=0;gh.g.visible=true}
function updGhosts(dt){for(const gh of ghosts){gh.t+=dt;gh.m.opacity=Math.max(0,.3*(1-gh.t/.22));gh.g.visible=gh.t<.22}}

// ---------- punch range indicator
const ret=new THREE.Mesh(RINGG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.3,depthTest:false,depthWrite:false}));
const retDisc=new THREE.Mesh(DISC,new THREE.MeshBasicMaterial({color:0xffb36b,transparent:true,opacity:.06,depthTest:false,depthWrite:false}));
ret.renderOrder=retDisc.renderOrder=10;scene.add(ret,retDisc);
const runSpeed=()=>9*(1+.15*items.boots),punchRad=()=>2.3*(1+.15*items.knuckles)+1.3*items.core,punchDmg=()=>20*(1+.25*items.knuckles);
const curRad=()=>punchRad()*(1+.9*P.charge);
function camDir(){const up=P.pos.clone().normalize(),r=new V3().crossVectors(P.fwd,up).normalize();return P.fwd.clone().applyAxisAngle(r,gs.pitch)}
const punchPoint=rad=>P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.35).addScaledVector(camDir(),1.3+rad*.6);
function inRange(pp,rad){for(const b of gs.buildings)if(b.mid.distanceToSquared(pp)<(b.br+rad)**2&&carve(b,pp,rad,0,null,true))return true;
 for(const e of gs.enemies)if(!e.ko&&capDist(e,pp)<rad)return true;
 for(const c of gs.cars)if(!c.dead&&c.g.position.distanceTo(pp)<rad+1.4)return true;return false}

// ---------- charge auras: energy gathering at the fist for a charged punch, around the body while straining to grab
function sparkV(p,v,col,life){const s=SPK[gs.spI],id=gs.spI;gs.spI=(gs.spI+1)%SPN;s.p.copy(p);s.v.copy(v);s.max=s.life=life;spMesh.setColorAt(id,_c.set(col));spMesh.instanceColor.needsUpdate=true}
const fAura=new THREE.Mesh(SPH,fxMat(0xffb36b,0)),fCore=new THREE.Mesh(SPH,fxMat(0xffffff,0));
const gCol=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,28,1,true),fxMat(0x7ff5e9,0)),gRing=new THREE.Mesh(RINGG,fxMat(0x7ff5e9,0));
gCol.material.side=gRing.material.side=THREE.DoubleSide;for(const m of[fAura,fCore,gCol,gRing]){m.visible=false;m.renderOrder=11;scene.add(m)}
let auraT=0,fMax=false,gMax=false;const _fp=new V3();
function updAuras(dt){auraT+=dt;const up=P.pos.clone().normalize(),c=P.charge;
 if(c>0&&gs.state==='play'){const fp=hero.arms[1].fist.getWorldPosition(_fp),pul=c>=1?1+.22*Math.sin(auraT*38):1+.05*Math.sin(auraT*24);
  fAura.visible=fCore.visible=true;fAura.position.copy(fp);fCore.position.copy(fp);fAura.scale.setScalar((.28+.62*c)*pul);fCore.scale.setScalar((.13+.22*c)*pul);
  fAura.material.opacity=(.22+.4*c)*(c>=1?1:.9);fCore.material.opacity=.45+.45*c;fAura.material.color.setHSL(.09-.06*c,1,.55+.2*c+(c>=1?.1*Math.sin(auraT*38):0));
  // energy streaming into the fist, faster and denser as it fills
  for(let i=0;i<1+c*3;i++)if(Math.random()<.6){const q=fp.clone().add(rndDir().multiplyScalar(rnd(.9,1.6)));sparkV(q,fp.clone().sub(q).multiplyScalar(rnd(4,7)),pick([0xfff1a8,0xffb36b,0xffffff]),.18)}
  if(c>.45&&Math.random()<c*.25)fxBeam(fp,fp.clone().add(rndDir().multiplyScalar(rnd(.5,1.3))),0xfff1a8,.05,.06,.9);
  if(c>=1&&!fMax){fMax=true;starFlash(fp,3.2,0xffd6a0,.22);fxRing(fp,camDir(),2.4,0xffb36b,.25,.8);sparks(fp,16,9,[0xffffff,0xfff1a8]);sfx('charged');gs.shake=Math.max(gs.shake,.12)}}
 else{fAura.visible=fCore.visible=false;fMax=false}
 const g=P.gcharge;
 if(gs.grab&&gs.state==='play'){const full=g>=1,pul=full?1+.12*Math.sin(auraT*30):1;
  gCol.visible=gRing.visible=true;gCol.position.copy(P.pos).addScaledVector(up,1.5*(.35+.65*g));orient(gCol,up,P.fwd);gCol.scale.set((1+.45*g)*pul,3*(.35+.65*g),(1+.45*g)*pul);
  gCol.material.opacity=(.06+.2*g)*(full?1.3:1);gRing.position.copy(P.pos).addScaledVector(up,.1);gRing.quaternion.setFromUnitVectors(ZAX,up);gRing.scale.setScalar((1.1+1.9*g)*pul);gRing.material.opacity=.18+.45*g;
  const col=full?0xffd166:0x7ff5e9;gCol.material.color.set(col);gRing.material.color.set(col);
  // motes rising off the ground around him, more as the strain builds
  for(let i=0;i<1+g*3;i++)if(Math.random()<.5){const a=perp(up).applyAxisAngle(up,rnd(0,6.28)),q=P.pos.clone().addScaledVector(a,rnd(.9,1.7)+.6*g).addScaledVector(up,rnd(0,.4));sparkV(q,up.clone().multiplyScalar(rnd(3,6)+3*g).addScaledVector(a,-.6),full?pick([0xffd166,0xffffff]):pick([0x7ff5e9,0xc6fff7]),rnd(.3,.5))}
  if(full&&!gMax){gMax=true;fxRing(P.pos.clone().addScaledVector(up,.2),up,4.5,0xffd166,.35,.8);starFlash(P.pos.clone().addScaledVector(up,1.4),4.5,0xffd166,.22);sfx('charged');gs.shake=Math.max(gs.shake,.15)}}
 else{gCol.visible=gRing.visible=false;gMax=false}}
export {FBOX,FCONE,FCYL6,FICO,FISTG,FWEDGE,HIP,animHero,camDir,co,cp,curRad,hero,inRange,inkHulls,makeRivalModel,punchDmg,punchPoint,punchRad,ret,retDisc,rigPart,runSpeed,sparkV,spawnGhost,updAuras,updCape,updGhosts};
