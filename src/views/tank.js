import {SPH,mat} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {THREE} from '../lib/three.js';
import {FBOX,FCYL6,FWEDGE,inkHulls,rigPart} from './parts.js';
// ---------- tank view: model, barrel aim, warning beacon, glow
function makeTankModel(){const root=new THREE.Group(),hull=TOON({color:0x8f7f4c}),dark=mat(0x2c2a26),tur=mat(0x9f8e58),red=mat(0xd8344f),part=rigPart(root);
 const body=new THREE.Group();root.add(body);
 part(FBOX,hull,3.0,.9,4.4,0,1.0,0,body);part(FWEDGE,hull,2.9,.6,.9,0,1.05,-2.45,body,Math.PI/2,0,0);part(FBOX,red,3.06,.18,4.46,0,1.15,0,body,0,0,0,1);
 for(const x of[-1.55,1.55]){part(FBOX,dark,.8,.95,4.7,x,.55,0,body);for(let z=-1.8;z<=1.8;z+=.9)part(FCYL6,mat(0x45413a),.62,.86,.62,x,.5,z,body,0,0,Math.PI/2,1)}
 const turret=new THREE.Group();turret.position.set(0,1.5,.3);body.add(turret);part(FCYL6,tur,2.0,.7,2.2,0,.35,0,turret);part(FBOX,tur,1.4,.55,1.2,0,.4,.9,turret);
 const barrel=new THREE.Group();barrel.position.set(0,.4,-1);turret.add(barrel);part(FCYL6,dark,.26,3.2,.26,0,0,-1.6,barrel,Math.PI/2,0,0);part(FCYL6,dark,.4,.5,.4,0,0,-3.1,barrel,Math.PI/2,0,0);
 const mz=new THREE.Object3D();mz.position.z=-3.4;barrel.add(mz);
 const beacon=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xff2020,toneMapped:false}));beacon.scale.setScalar(.22);beacon.position.set(.6,.85,.6);turret.add(beacon);beacon.visible=false;
 inkHulls(root,0x120a18,1.06);
 return Object.assign({root,armorM:hull,turret,barrel,beacon,humanoid:false,sockets:{muzzles:[mz]}},TANK)}
// what gameplay may call on a tank view (see src/views/index.js for the contract)
const TANK={
 update(e){this.armorM.emissive.setScalar(e.flash>0?.6:0)}, // every frame: hit-flash glow
 kick(){}, // held: a tank has nothing to kick
 glow(r,g=r,b=g){this.armorM.emissive.setRGB(r,g,b)},
 aimBarrel(pitch){this.barrel.rotation.x=pitch},
 setBeacon(on){this.beacon.visible=on}}; // blinks while an artillery shot is incoming
export {makeTankModel};
