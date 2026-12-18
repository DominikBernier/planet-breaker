import {R,SZ} from '../core/constants.js';
import {camera,sun} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,YAX,_v,orient} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {postU} from '../render/look.js';
import {co,cp,hero} from '../views/hero.js';
// ---------- title screen: the hero hovers in space, gazing at the planet
gs.menuK=1;const ORIG=new V3(),_mo=new THREE.PerspectiveCamera(),MENU={dist:Math.round(560*R/150),off:Math.round(128*R/150),yaw:0,hx:3.1*SZ,hy:-2.1*SZ,hz:9*SZ,cu:new V3(0,1,0),hf:new V3(),rt:new V3(),ax:.38,az:-.35,tw:1.62,ae:1.75,lx:.16,ly:.64,lz:-.4,turn:1.9};
function menuView(){const D=new V3(.42,.6,.68).normalize().applyAxisAngle(YAX,MENU.yaw+gs.T*.012),toP=D.clone().negate(),right=new V3().crossVectors(toP,YAX).normalize(),cu=new V3().crossVectors(right,toP).normalize();
 const cam=D.clone().multiplyScalar(MENU.dist),look=right.clone().multiplyScalar(-MENU.off),hp=cam.clone().addScaledVector(toP,MENU.hz).addScaledVector(right,MENU.hx).addScaledVector(cu,MENU.hy+Math.sin(gs.T*1.3)*.18*SZ);
 const hf=ORIG.clone().sub(hp);hf.addScaledVector(cu,-hf.dot(cu)).normalize().applyAxisAngle(cu,MENU.turn);return{cam,look,cu,right,toP,hp,hf,D}}
function menuPose(){const v=menuView();MENU.cu.copy(v.cu);const dv=v.hp.clone().sub(hero.root.position);if(gs.capeReady&&dv.length()<5)for(let i=0;i<cp.length;i++){cp[i].add(dv);co[i].add(dv)}hero.root.position.copy(v.hp);MENU.hf.copy(v.hf);MENU.rt.copy(v.right);orient(hero.root,v.cu,v.hf);hero.root.rotateY(Math.sin(gs.T*.33)*.14);hero.root.rotateX(-.1+Math.sin(gs.T*.5)*.06);hero.root.rotateZ(Math.sin(gs.T*.7)*.06);
 sun.position.copy(v.D).addScaledVector(v.right,-1.1).addScaledVector(v.cu,.5).normalize().multiplyScalar(900);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld()}
function menuCam(gameFov){const v=menuView(),e=gs.menuK*gs.menuK*(3-2*gs.menuK);
 _mo.position.copy(v.cam);_mo.up.copy(v.cu);_mo.lookAt(v.look);
 if(e>=.999){camera.position.copy(v.cam);camera.quaternion.copy(_mo.quaternion);camera.fov=48}
 else{const gp=camera.position.clone(),gl=gp.clone().add(camera.getWorldDirection(_v).multiplyScalar(16)),gu=camera.up.clone(),pp=P.pos.clone();
  const dir=gp.clone().normalize(),qq=new Q4().setFromUnitVectors(dir,v.D),qa=new Q4().slerp(qq,e),r=gp.length()+(v.cam.length()-gp.length())*Math.pow(e,1.4);
  camera.position.copy(dir.applyQuaternion(qa).multiplyScalar(r));
  const look=e>.5?pp.lerp(v.look,(e-.5)*2):gl.lerp(pp,e*2);camera.up.copy(gu.lerp(v.cu,e).normalize());camera.lookAt(look);camera.fov=gameFov+(48-gameFov)*e}
 camera.near=Math.max(camera.near,.45+3.55*e);postU.near.value=camera.near;camera.updateProjectionMatrix()}
export {MENU,ORIG,menuCam,menuPose,menuView};
