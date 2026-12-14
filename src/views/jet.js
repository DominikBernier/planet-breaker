import {SPH,fxMat,mat} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {V3} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {FBOX,FCONE,FCYL6,FICO,FWEDGE,inkHulls,rigPart} from './parts.js';
// ---------- jet view: model, engine flame, glow; JETPTS = the voxel points the airframe breaks into
function makeJetModel(){const root=new THREE.Group(),body=TOON({color:0x56607a}),dark=mat(0x2a3040),red=mat(0xff5a3c),part=rigPart(root),gl=new THREE.MeshBasicMaterial({color:0x9ff7ff});
 const f=new THREE.Group();root.add(f);
 part(FCYL6,body,.9,4.4,.9,0,0,0,f,Math.PI/2,0,0);part(FCONE,body,.9,1.8,.9,0,0,-3.1,f,-Math.PI/2,0,0);part(FCYL6,dark,.75,.5,.75,0,0,2.4,f,Math.PI/2,0,0);
 part(FICO,gl,.38,.3,.9,0,.42,-1.3,f);
 for(const sx of[-1,1]){part(FWEDGE,body,3.2,.12,2.2,sx*1.9,0,.5,f,0,0,0).rotation.set(0,sx*.35,0);part(FBOX,red,.6,.13,1.4,sx*3.2,0,.9,f,0,sx*.35,0,1);part(FBOX,body,1.4,.1,.9,sx*.9,0,2.1,f)}
 part(FBOX,body,.12,1.3,1.1,0,.7,2,f,-.35,0,0);part(FBOX,red,.14,.4,.5,0,1.1,2.2,f,-.35,0,0,1);
 const flame=new THREE.Mesh(new THREE.ConeGeometry(.35,1.6,8),fxMat(0xffa040,.8));flame.rotation.x=Math.PI/2;flame.position.z=3.4;f.add(flame);
 for(const sx of[-1,1]){const nl=new THREE.Mesh(SPH,fxMat(sx<0?0xff4a4a:0x5aff8a,.95));nl.scale.setScalar(.32);nl.position.set(sx*3.75,0,1.1);f.add(nl)}
 inkHulls(root,0x120a18,1.08);root.scale.setScalar(1.8);
 return Object.assign({root,armorM:body,flame,humanoid:false,sockets:{muzzles:[new THREE.Object3D()]}},JET)}
// what gameplay may call on a jet view (see src/views/index.js for the contract)
const JET={
 update(e){this.armorM.emissive.setScalar(e.flash>0?.6:0)}, // every frame: hit-flash glow
 thrust(spd){this.flame.scale.set(1,1+.3*Math.sin(gs.T*40)+(spd>42?.6:0),1)}, // engine flame flicker, afterburner when fast
 kick(){},
 glow(r,g=r,b=g){this.armorM.emissive.setRGB(r,g,b)}};
const JETPTS=(()=>{const a=[],c=[],B=0x56607a,Rd=0xff5a3c;const add=(x,y,z,col)=>{a.push(new V3(x,y,z));c.push(col)};for(let z=-6;z<=5;z++)for(let y=0;y<=1;y++)add(0,y,z,z<-4?0x6a7490:B);add(0,2,-3,0x9ff7ff);add(0,2,-2,0x9ff7ff);for(let x=1;x<=6;x++)for(let z=-1;z<=3-Math.floor(x/2);z++){add(x,0,z,x===6?Rd:B);add(-x,0,z,x===6?Rd:B)}for(let y=2;y<=4;y++)for(let z=4;z<=5;z++)add(0,y,z,y===4?Rd:B);for(const x of[1,2,-1,-2])add(x,0,5,B);return{a,c}})();
export {JETPTS,makeJetModel};
