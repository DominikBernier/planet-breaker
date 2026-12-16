import {BEAM,BOXG,CELLG,CRK,ORBG,S,SPH,TRACER,cmat,fxMat,mat,SZ} from '../core/constants.js';
import {TOON,camera,scene} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {V3,YAX,ZAX,_c,_m,_o,pick,rnd,seededRnd} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {FCYL6,FICO} from './parts.js';
import {lcell} from '../world/buildings.js';
import {GR} from '../world/terrain.js';
import {waterR} from '../world/water.js';
// ---------- models for effects and small gameplay objects. Gameplay keeps the handle a make* function returns and
// passes it back to these functions (or to removeModel); it never reaches inside. Moved out of enemies/, hero/, powers/.
function addModel(...o){gs.world.add(...o)}
function removeModel(...o){gs.world.remove(...o)}
// enemy shots
function makeTracer(p,dir){const m=new THREE.Mesh(TRACER,new THREE.MeshBasicMaterial({color:0xffe08a}));m.position.copy(p);m.quaternion.setFromUnitVectors(ZAX,dir);gs.world.add(m);return m}
function makeGrenade(p){const m=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xff7a3c}));m.scale.setScalar(.38);m.position.copy(p);gs.world.add(m);return m}
function makeShell(p){const m=new THREE.Group(),sh=new THREE.Mesh(FICO,mat(0x2c2a26)),gl=new THREE.Mesh(SPH,fxMat(0xffa040,.6));sh.scale.set(.3,.3,.6);gl.scale.setScalar(.55);m.add(sh,gl);m.position.copy(p);gs.world.add(m);return m}
function makeMissile(p){const g=new THREE.Group(),b=new THREE.Mesh(FCYL6,mat(0xe8e4f0));b.scale.set(.22,1.3,.22);b.rotation.x=Math.PI/2;const fl=new THREE.Mesh(SPH,fxMat(0xffa040,.8));fl.scale.setScalar(.35);fl.position.z=-.8;g.add(b,fl);g.position.copy(p);gs.world.add(g);return g}
// sniper laser sight
function makeSight(){const m=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xff1030,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));gs.world.add(m);return m}
function hideSight(m){m.visible=false}
function showSight(m,from,end,d,w,l,op){m.visible=true;m.position.copy(from).add(end).multiplyScalar(.5);m.quaternion.setFromUnitVectors(YAX,d);m.scale.set(w,l,w);m.material.opacity=op}
// jet contrails (purely visual: they follow each jet's data)
// contrails: a tapering ribbon behind each jet so you can read its path and predict where it is heading
const TRAILS=[],TRN=60;
function makeTrail(e){const g=new THREE.BufferGeometry(),pos=new Float32Array(TRN*2*3),idx=[];for(let i=0;i<TRN-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
 g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setIndex(idx);const mt=new THREE.MeshBasicMaterial({color:0xdfe7f2,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(g,mt);mesh.frustumCulled=false;gs.world.add(mesh);const t={e,mesh,pts:[],acc:0,fade:1};for(let i=0;i<TRN;i++)t.pts.push(e.pos.clone());TRAILS.push(t);return t}
function updTrails(dt){for(let i=TRAILS.length-1;i>=0;i--){const t=TRAILS[i],e=t.e,live=!e.dead&&!e.held&&!e.thrown&&gs.enemies.includes(e);
  t.acc+=dt;if(t.acc>.05){t.acc=0;t.pts.pop();t.pts.unshift(live?e.pos.clone().addScaledVector(e.dir,-6.5):t.pts[0].clone())}
  if(live)t.pts[0].copy(e.pos).addScaledVector(e.dir,-6.5);else{t.fade-=dt*.6;if(t.fade<=0){gs.world.remove(t.mesh);t.mesh.geometry.dispose();TRAILS.splice(i,1);continue}}
  const a=t.mesh.geometry.attributes.position.array,cam=camera.position;
  for(let j=0;j<TRN;j++){const p=t.pts[j],nx=t.pts[Math.min(j+1,TRN-1)],pv=t.pts[Math.max(j-1,0)],d=nx.clone().sub(pv);const vw=p.clone().sub(cam);let sd=new V3().crossVectors(d,vw);if(sd.lengthSq()<1e-6)sd.copy(p).normalize();sd.normalize();
   const w=.75*Math.pow(1-j/TRN,1.3)*t.fade;a[j*6]=p.x+sd.x*w;a[j*6+1]=p.y+sd.y*w;a[j*6+2]=p.z+sd.z*w;a[j*6+3]=p.x-sd.x*w;a[j*6+4]=p.y-sd.y*w;a[j*6+5]=p.z-sd.z*w}
  t.mesh.geometry.attributes.position.needsUpdate=true}}
// blood splats on the ground (decals, capped at 160)
const SPLATS=[];
const SR=seededRnd(11),SPLG=[0,1,2,3].map(()=>{const sh=new THREE.Shape(),n=11;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=i===n?null:SR(.55,1.15);if(i===0){sh.moveTo(r,0);sh.f=r}else sh.lineTo(Math.cos(a)*(r||sh.f),Math.sin(a)*(r||sh.f))}return new THREE.ShapeGeometry(sh)});
const SPLM=[0x6e0a16,0x8a0f1c,0x5a0812].map(c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
function splat(p,sz){if(waterR(p))return;const g=p.clone().setLength(GR(p));const up=g.clone().normalize();
 const m=new THREE.Mesh(pick(SPLG),pick(SPLM));m.position.copy(g).addScaledVector(up,.05);m.quaternion.setFromUnitVectors(ZAX,up);m.rotateZ(rnd(0,6.3));m.scale.setScalar(sz*rnd(.8,1.2));m.renderOrder=1;gs.world.add(m);
 SPLATS.push(m);if(SPLATS.length>160)gs.world.remove(SPLATS.shift())}
// fire cone: re-entry heat on the hero (FIRE), and copies on burning thrown things and falling jet wreckage
const FIRE=new THREE.Group();{const c=new THREE.Mesh(new THREE.ConeGeometry(1,1,18,1,true),fxMat(0xff7a2e,.55));c.material.side=THREE.DoubleSide;c.rotation.x=-Math.PI/2;c.position.z=1.2;c.scale.set(1.6,3.2,1.6);
 const c2=new THREE.Mesh(new THREE.ConeGeometry(1,1,18,1,true),fxMat(0xffd166,.6));c2.material.side=THREE.DoubleSide;c2.rotation.x=-Math.PI/2;c2.position.z=.8;c2.scale.set(1,2.2,1);const g=new THREE.Mesh(SPH,fxMat(0xff9a3c,.45));g.scale.setScalar(1.7);FIRE.add(c,c2,g);FIRE.visible=false;scene.add(FIRE)}
// mul: an extra size factor (a burning thrown object scales the cone to its own size)
function fireAt(o,p,v,k,mul){o.visible=k>.02;if(!o.visible){if(mul)o.scale.multiplyScalar(mul);return}o.position.copy(p);o.lookAt(p.clone().sub(v));o.scale.setScalar(.4+1.1*k);if(mul)o.scale.multiplyScalar(mul);o.children.forEach((m,i)=>{m.material.opacity=(i===2?.4:.55)*k*(.8+.2*Math.sin(gs.T*40+i))})}
function cloneFire(ownMats){const f=FIRE.clone(true);if(ownMats)f.children.forEach(m=>m.material=m.material.clone());else f.visible=true;gs.world.add(f);return f}
// pickups
function makeOrbModel(col,p){const m=new THREE.Mesh(ORBG,TOON({color:col,emissive:col,emissiveIntensity:.7,flatShading:true}));m.position.copy(p);gs.world.add(m);return m}
function makeHealModel(p){const g=new THREE.Group(),m=TOON({color:0xff4d6d,emissive:0xff2050,emissiveIntensity:.8});for(const[sx,sy]of[[.9,.3],[.3,.9]]){const b=new THREE.Mesh(BOXG,m);b.scale.set(sx,sy,.3);g.add(b)}
 const gl=new THREE.Mesh(SPH,fxMat(0xff6a88,.35));gl.scale.setScalar(.8);g.add(gl);g.position.copy(p);gs.world.add(g);return g}
// glowing charge effects: placeFx moves one (and sets its size), spinRing turns its ring if it has one
function placeFx(h,pos,s){h.position.copy(pos);if(s!==undefined)h.scale.setScalar(s)}
function scaleFx(h,s){h.scale.setScalar(s)}
function spinRing(h,a){if(h.userData.tr)h.userData.tr.rotation.z+=a}
// the Rival: beam orb, energy ball (fired as a projectile by relaunch), fist flame, and the nova explosion
function makeRivalOrb(){const g=new THREE.Group(),oc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xeafcff})),og=new THREE.Mesh(SPH,fxMat(0x3fd8ff,.6));og.scale.setScalar(1.7);g.add(og,oc);gs.world.add(g);return g}
function makeRivalBall(){const b=new THREE.Group();const tr=new THREE.Mesh(new THREE.TorusGeometry(1.35,.06,6,40),fxMat(0xffffff,.7));const o=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xd62fae,transparent:true,opacity:.9})),c=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xffe6fb})),gl=new THREE.Mesh(SPH,fxMat(0xff6fe0,.35));c.scale.setScalar(.55);gl.scale.setScalar(1.45);o.add(gl);b.add(tr,o,c);b.userData.tr=tr;gs.world.add(b);return b}
function relaunch(h,pos){gs.world.remove(h);h.position.copy(pos);gs.world.add(h)}
function makeFistFlame(){const f=new THREE.Group();const c=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xfff0b0})),g=new THREE.Mesh(SPH,fxMat(0xffa020,.6));g.scale.setScalar(1.8);f.add(g,c);gs.world.add(f);return f}
function makeNova(p,C1,C2,C3){const g=new THREE.Group(),core=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:C1,transparent:true,opacity:1})),mid=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:C2,transparent:true,opacity:.75,depthWrite:false})),glow=new THREE.Mesh(SPH,fxMat(C3,.45));
 core.scale.setScalar(.72);glow.scale.setScalar(1.35);g.add(glow,mid,core);g.position.copy(p);gs.world.add(g);g.userData.parts=[core,mid,glow];return g}
function novaView(g,r,dt,fade,t){g.scale.setScalar(Math.max(.1,r));g.rotation.y+=dt*2;const[core,mid,glow]=g.userData.parts;
 core.material.opacity=fade;mid.material.opacity=.75*fade;glow.material.opacity=.45*fade*(1+.2*Math.sin(t*40))}
// the hero's specials: charge orb (fired as a projectile by launchChargeOrb), eye lasers, green beam
function makeChargeOrb(pal,kind){const o=new THREE.Group(),cm=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:pal.c1})),mm=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:pal.c2,transparent:true,opacity:.8})),gm=new THREE.Mesh(SPH,fxMat(pal.c3,.45));
 cm.scale.setScalar(.55);gm.scale.setScalar(1.5);o.add(gm,mm,cm);if(kind==='ball'){const tr=new THREE.Mesh(new THREE.TorusGeometry(1.35,.06,6,40),fxMat(0xffffff,.7));o.add(tr);o.userData.tr=tr}
 gs.world.add(o);return o}
// (moving children while iterating skips every other one: kept as it was, it's how the thrown ball has always looked)
function launchChargeOrb(o,p){const g=new THREE.Group();for(const c of o.children)g.add(c);g.scale.copy(o.scale);g.position.copy(p);gs.world.add(g);return g}
function makeLaserFx(){const mk=()=>{const o=new THREE.Mesh(BEAM,fxMat(0xff3b5c,.6)),c=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xfff0f2,transparent:true,opacity:.95}));gs.world.add(o,c);return[o,c]};
 const spot=new THREE.Group(),sg=new THREE.Mesh(SPH,fxMat(0xff6a3c,.6)),sc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xfff4d8}));sc.scale.setScalar(.45);spot.add(sg,sc);gs.world.add(spot);
 return {bm:[mk(),mk()],spot}}
function removeLaserFx(fx){for(const[o,c]of fx.bm)gs.world.remove(o,c);gs.world.remove(fx.spot)}
function laserView(fx,hw,hit,fwd,rt,up,a,fl,on){
 fx.bm.forEach(([ob,cb],i)=>{const e0=hw.clone().addScaledVector(fwd,.3*SZ).addScaledVector(rt,(i?.11:-.11)*SZ).addScaledVector(up,.04*SZ),d=hit.clone().sub(e0),l=d.length();d.divideScalar(l||1);
  for(const m of[ob,cb]){m.position.copy(e0).addScaledVector(d,l/2);m.quaternion.setFromUnitVectors(YAX,d)}ob.scale.set(.36*a*fl,l,.36*a*fl);cb.scale.set(.13*a,l,.13*a);ob.material.opacity=.6*a});
 fx.spot.position.copy(hit);fx.spot.scale.setScalar((on?1.4:.01)*a*(1+.25*Math.sin(gs.T*60)))}
// beams: the hero's green beam and the Rival's blue one (c: colours, hs: starting head size)
const HEROBEAM={outer:0x3fe89a,core:0xeafff2,hc:0xf2fff6,hg:0x5affa0,tail:0x9affc8},RIVALBEAM={outer:0x3fd8ff,core:0xe8fdff,hc:0xf2feff,hg:0x5fe8ff,tail:0x8fe8ff,hs:2.8};
function makeBeamFx(c){const outer=new THREE.Mesh(BEAM,fxMat(c.outer,.55)),core=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:c.core,transparent:true,opacity:.95})),head=new THREE.Group(),
   hc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:c.hc})),hg=new THREE.Mesh(SPH,fxMat(c.hg,.6)),tail=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),fxMat(c.tail,.5));
 hg.scale.setScalar(1.6);tail.rotation.x=Math.PI/2;tail.position.z=-1.6;tail.scale.set(1.5,3.4,1.5);tail.material.side=THREE.DoubleSide;head.add(hg,hc,tail);if(c.hs)head.scale.setScalar(c.hs);gs.world.add(outer,core,head);return {outer,core,head}}
function beamView(fx,mid,tip,dir,len,rOuter,rCore,headS){for(const[m,r]of[[fx.outer,rOuter],[fx.core,rCore]]){m.position.copy(mid);m.quaternion.setFromUnitVectors(YAX,dir);m.scale.set(r,len,r)}
 fx.head.position.copy(tip);fx.head.quaternion.setFromUnitVectors(ZAX,dir);fx.head.scale.setScalar(headS)}
function beamFadeView(fx,o){fx.outer.material.opacity=.55*o;fx.core.material.opacity=.95*o;fx.head.visible=false}
function removeBeamFx(fx){gs.world.remove(fx.outer,fx.core,fx.head)}
// grabbing: the crack decal drawn by the CRK shader, cells shaking loose, and the chunk or rock torn out
function crackStart(p,seed,k,b){CRK.cC.value.copy(p);CRK.cR.value=.01;CRK.cSeed.value=seed;CRK.cK.value=k;
 if(b){CRK.cInv.value.compose(b.O,b.q,new V3(1,1,1)).invert();const e=.35;CRK.cMin.value.set(-b.nx*S/2-e,-e,-b.nz*S/2-e);CRK.cMax.value.set(b.nx*S/2+e,b.ny*S+e,b.nz*S/2+e)}}
function crackRadius(r){CRK.cR.value=r}
function shakeCell(b,c){const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_o.position);_o.position.x+=rnd(-.15,.15);_o.position.y+=rnd(-.15,.08);_o.position.z+=rnd(-.15,.15);
 _o.rotation.set(rnd(-.3,.3),rnd(-.3,.3),rnd(-.3,.3));_o.scale.set(S*rnd(.75,.97),S*rnd(.75,.97),S*rnd(.75,.97));_o.updateMatrix();m.setMatrixAt(b.iid[c],_o.matrix);
 m.setColorAt(b.iid[c],_c.set(b.col[c]).multiplyScalar(rnd(.6,.8)));m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
function makeChunkCells(b,cells,pts,cL){const mesh=new THREE.InstancedMesh(CELLG,b.shell.material,cells.length);mesh.frustumCulled=false;mesh.position.copy(cL).negate();
 cells.forEach((c,i)=>{_m.makeScale(S,S,S).setPosition(pts[i]);mesh.setMatrixAt(i,_m);mesh.setColorAt(i,_c.set(b.col[c]))});return mesh}
function mountChunk(mesh,p,q){const g=new THREE.Group();g.add(mesh);g.position.copy(p);g.quaternion.copy(q);gs.world.add(g);return g}
function makeHeldRock(col,p,sc){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),cmat(col));m.scale.copy(sc);m.position.copy(p);gs.world.add(m);return m}
// gore: limbs torn off a model (view.detach) fly as data (pos, q, sc in gs GIBS records); these read and follow them
// (brings o's world matrix up to date too: the torso's blood drip reads it)
function modelTransform(o){o.updateWorldMatrix(true,false);return {pos:o.position.clone(),q:o.quaternion.clone(),sc:o.scale.clone()}}
function syncGib(g){g.o.position.copy(g.pos);g.o.quaternion.copy(g.q);g.o.scale.copy(g.sc)}
function worldPos(o){return o.getWorldPosition(new V3())}
function partPoint(o,x,y,z){return o.localToWorld(new V3(x,y,z))}
function partAttached(o){return !!o.parent}
// a socket's world position (muzzles, fists), after bringing the model's matrices up to date
function socketWorld(m,s){m.root.updateMatrixWorld(true);return s.getWorldPosition(new V3())}
// enemies: gameplay computes each model's pose (e.modelPos, e.modelQ: position and rotation, ragdoll tilt included)
function poseEnemy(e){e.m.root.position.copy(e.modelPos);e.m.root.quaternion.copy(e.modelQ)}
// a socket's world position after updating it and its children (the hero's fist)
function socketPoint(s){s.updateMatrixWorld(true);return s.getWorldPosition(new V3())}
export {FIRE,HEROBEAM,RIVALBEAM,SPLATS,TRAILS,addModel,beamFadeView,beamView,cloneFire,crackRadius,crackStart,fireAt,hideSight,laserView,launchChargeOrb,makeBeamFx,makeChargeOrb,makeChunkCells,makeFistFlame,makeGrenade,makeHealModel,makeHeldRock,makeLaserFx,makeMissile,makeNova,makeOrbModel,makeRivalBall,makeRivalOrb,makeShell,makeSight,makeTracer,makeTrail,modelTransform,mountChunk,novaView,partAttached,partPoint,placeFx,poseEnemy,relaunch,removeBeamFx,removeLaserFx,removeModel,scaleFx,shakeCell,showSight,socketPoint,socketWorld,spinRing,splat,syncGib,updTrails,worldPos};
