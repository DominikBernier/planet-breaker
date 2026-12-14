import {maybeHeal} from '../../game.js';
import {AC,AU,sfx} from '../audio/sound.js';
import {R,SPH,fxMat,mat} from '../core/constants.js';
import {TOON,camera} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,_m,clamp,damp,perp,pick,rnd,rndDir} from '../core/util.js';
import {spawnEnemy} from './enemies.js';
import {hurt} from './enemy-ragdolls.js';
import {damageArea} from './gore.js';
import {chunk,dust} from '../fx/debris.js';
import {fxRing,fxSphere} from '../fx/effects.js';
import {FBOX,FCONE,FCYL6,FICO,FWEDGE,inkHulls,rigPart,sparkV} from '../hero/model.js';
import {FIRE} from '../hero/player.js';
import {THREE} from '../lib/three.js';
import {impactFrame,sparks} from '../render/look.js';
import {carveAll} from '../world/buildings.js';
import {carvePieces,makeFragPiece,pieceShatter} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater} from '../world/water.js';
function makeJetModel(){const root=new THREE.Group(),body=TOON({color:0x56607a}),dark=mat(0x2a3040),red=mat(0xff5a3c),part=rigPart(root),gl=new THREE.MeshBasicMaterial({color:0x9ff7ff});
 const f=new THREE.Group();root.add(f);
 part(FCYL6,body,.9,4.4,.9,0,0,0,f,Math.PI/2,0,0);part(FCONE,body,.9,1.8,.9,0,0,-3.1,f,-Math.PI/2,0,0);part(FCYL6,dark,.75,.5,.75,0,0,2.4,f,Math.PI/2,0,0);
 part(FICO,gl,.38,.3,.9,0,.42,-1.3,f);
 for(const sx of[-1,1]){part(FWEDGE,body,3.2,.12,2.2,sx*1.9,0,.5,f,0,0,0).rotation.set(0,sx*.35,0);part(FBOX,red,.6,.13,1.4,sx*3.2,0,.9,f,0,sx*.35,0,1);part(FBOX,body,1.4,.1,.9,sx*.9,0,2.1,f)}
 part(FBOX,body,.12,1.3,1.1,0,.7,2,f,-.35,0,0);part(FBOX,red,.14,.4,.5,0,1.1,2.2,f,-.35,0,0,1);
 const flame=new THREE.Mesh(new THREE.ConeGeometry(.35,1.6,8),fxMat(0xffa040,.8));flame.rotation.x=Math.PI/2;flame.position.z=3.4;f.add(flame);
 for(const sx of[-1,1]){const nl=new THREE.Mesh(SPH,fxMat(sx<0?0xff4a4a:0x5aff8a,.95));nl.scale.setScalar(.32);nl.position.set(sx*3.75,0,1.1);f.add(nl)}
 inkHulls(root,0x120a18,1.08);root.scale.setScalar(1.8);const dum=()=>new THREE.Object3D(),hips=new THREE.Group(),torso=new THREE.Group();root.add(hips);hips.add(torso);
 return{root,hips,torso,legs:[{th:dum(),kn:dum()},{th:dum(),kn:dum()}],muzzles:[dum()],armorM:body,flame}}
function spawnJet(){const pu=P.pos.clone().normalize(),ax=perp(pu).applyAxisAngle(pu,rnd(0,6.28)),u=pu.clone().applyAxisAngle(ax,rnd(1.6,2.4)),p=u.multiplyScalar(R+rnd(70,90));
 const e=spawnEnemy('jet',p);e.dir=perp(p.clone().normalize());e.js='return';e.jt=rnd(4,7);e.spd=62;e.bank=0;e.mis=0;return e}
function updJet(e,dt){const up=e.pos.clone().normalize(),m=e.m,alt=e.pos.length()-R,pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.1),to=chest.clone().sub(e.pos),dist=to.length();
 const pAir=P.pos.length()-GR(P.pos)>10&&gs.state==='play';e.jt-=dt;let want,maxR;if(!e.hd)e.hd=e.dir.clone().addScaledVector(up,-e.dir.dot(up)).normalize();const flat=v=>{const w=v.clone().addScaledVector(up,-v.dot(up));return w.lengthSq()<1e-6?e.hd.clone():w.normalize()};
 if(e.js==='attack'){if(!pAir&&e.jt>1)e.jt=1;
  const lead=to.clone().addScaledVector(P.vel,clamp(dist/110,0,1.2));want=lead.normalize();if(dist>150){const tg=to.clone().addScaledVector(up,-to.dot(up));want=tg.normalize()}
  maxR=.55;const face=e.hd.dot(flat(want));if(dist<150&&face>.7)gs.JETW=Math.max(gs.JETW,1);
  if(pAir&&dist<120&&face>.95&&e.mis<2&&(e.mt=(e.mt||0)-dt)<=0){fireMissile(e);e.mis++;e.mt=.45}
  // overshoot: once it has passed the player (or run out of time) it extends straight, then pulls a wide climbing turn
  if(dist<30||(e.mis>=2&&dist<70)||e.jt<0||(face<-.2&&dist<90)){e.js='extend';e.jt=rnd(1.2,1.8)}}
 else if(e.js==='extend'){want=e.hd.clone();maxR=.12;
  if(e.jt<0){e.js='break';e.jt=rnd(3.5,4.5);e.bs=Math.random()<.5?1:-1}}
 else if(e.js==='break'){want=e.hd.clone().applyAxisAngle(up,e.bs*.9);maxR=.5;
  if(e.jt<0){e.js='return';e.jt=rnd(6,9);e.mis=0;e.rt=pu.clone().negate().applyAxisAngle(perp(pu),rnd(-.6,.6)).multiplyScalar(R+80)}}
 else{ // cruise the long way round the planet to "reload", then line up another run
  const goal=e.rt||pu.clone().negate().multiplyScalar(R+80);const tg=goal.clone().sub(e.pos);want=tg.addScaledVector(up,-tg.dot(up)).normalize();if(want.lengthSq()<.5)want=e.dir.clone();maxR=.4;
  if(e.jt<0&&pAir){e.js='attack';e.jt=rnd(9,12);e.mis=0;e.rt=null;sfx('whoosh',e.pos,.8)}}
 const ta=e.js==='attack'?(dist>150?Math.max(50,P.pos.length()-R+25):Math.max(P.pos.length()-R+6,22)):e.js==='return'?80:e.js==='extend'?Math.min(alt+12,55):65;const wt=flat(want),ang=Math.acos(clamp(e.hd.dot(wt),-1,1)),sg=Math.sign(new V3().crossVectors(e.hd,wt).dot(up))||1;
 const tgtR=sg*Math.min(maxR,ang*1.1);e.tr=e.tr||0;e.tr+=clamp(tgtR-e.tr,-.7*dt,.7*dt); // turn rate eases in and out
 e.hd.applyAxisAngle(up,e.tr*dt).normalize();e.pitch=damp(e.pitch||0,clamp((ta-alt)*.012,-.3,.3),1.2,dt);
 e.dir.copy(e.hd).multiplyScalar(Math.cos(e.pitch)).addScaledVector(up,Math.sin(e.pitch)).normalize();e.bank=damp(e.bank,clamp(-e.tr*2.4,-1.25,1.25),2,dt);
 const spd=e.js==='attack'?40:e.js==='extend'||e.js==='break'?44:42;e.pos.addScaledVector(e.dir,spd*dt);if(e.pos.length()<GR(e.pos)+14)e.pos.setLength(GR(e.pos)+14);
 const nu=e.pos.clone().normalize();{const qq=new Q4().setFromUnitVectors(up,nu);e.hd.applyQuaternion(qq);e.hd.addScaledVector(nu,-e.hd.dot(nu)).normalize();e.dir.applyQuaternion(qq).normalize()} // follow the curve of the planet
 const fw=e.dir.clone();const yz=nu.clone().addScaledVector(fw,-nu.dot(fw)).normalize();_m.lookAt(new V3(),fw,yz);m.root.quaternion.setFromRotationMatrix(_m);m.root.rotateZ(e.bank);m.root.position.copy(e.pos);
 m.flame.scale.set(1,1+.3*Math.sin(gs.T*40)+(spd>42?.6:0),1);
 if(!e.trail)e.trail=makeTrail(e);
 e.flash-=dt;m.armorM.emissive.setScalar(e.flash>0?.6:0);
 e.cs=spd;if(e.hp<=0)jetShatter(e,e.dir.clone(),e.lastHit||null)}
// contrails: a tapering ribbon behind each jet so you can read its path and predict where it is heading
const TRAILS=[],TRN=60;
function makeTrail(e){const g=new THREE.BufferGeometry(),pos=new Float32Array(TRN*2*3),idx=[];for(let i=0;i<TRN-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
 g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setIndex(idx);const mt=new THREE.MeshBasicMaterial({color:0xdfe7f2,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(g,mt);mesh.frustumCulled=false;gs.world.add(mesh);const t={e,mesh,pts:[],acc:0,fade:1};for(let i=0;i<TRN;i++)t.pts.push(e.pos.clone());TRAILS.push(t);return t}
let JA=null;
function updJetAudio(){const a=AC;if(!a||!AU)return;let best=null,bd=1e9;
 for(const e of gs.enemies)if(e.type==='jet'&&!e.dead&&!e.held&&!e.thrown){const d=e.pos.distanceTo(P.pos);if(d<bd){bd=d;best=e}}
 try{if(!JA){const g=a.createGain();g.gain.value=0;const pan=a.createStereoPanner?a.createStereoPanner():null;
   const s1=a.createBufferSource();s1.buffer=AU.pink;s1.loop=true;const bp=a.createBiquadFilter();bp.type='bandpass';bp.Q.value=.9;bp.frequency.value=700;
   const s2=a.createBufferSource();s2.buffer=AU.brown;s2.loop=true;const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=260;lp.Q.value=2;
   const o=a.createOscillator();o.setPeriodicWave(AU.W.grit);o.frequency.value=72;const ol=a.createBiquadFilter();ol.type='lowpass';ol.frequency.value=380;const og=a.createGain();og.gain.value=.25;
   const b2=a.createGain();b2.gain.value=1.4;s1.connect(bp);bp.connect(g);s2.connect(lp);lp.connect(b2);b2.connect(g);o.connect(ol);ol.connect(og);og.connect(g);
   if(pan){g.connect(pan);pan.connect(AU.master)}else g.connect(AU.master);const sw=a.createGain();sw.gain.value=.15;g.connect(sw);sw.connect(AU.rv);
   s1.start();s2.start();o.start();JA={g,pan,bp,lp,o}}
  const t=a.currentTime;let vol=0,f=1,pn=0;
  if(best&&!gs.muted&&gs.state==='play'){vol=Math.pow(clamp(1-bd/170,0,1),2)*.6;const to=P.pos.clone().sub(best.pos).divideScalar(bd||1);f=clamp(1+best.dir.dot(to)*(best.cs||40)/170,.75,1.3);
   pn=clamp(best.pos.clone().sub(P.pos).normalize().dot(new V3(1,0,0).applyQuaternion(camera.quaternion)),-1,1)*.75}
  JA.g.gain.setTargetAtTime(vol,t,.12);JA.bp.frequency.setTargetAtTime(700*f,t,.1);JA.lp.frequency.setTargetAtTime(260*f,t,.1);JA.o.frequency.setTargetAtTime(72*f,t,.1);if(JA.pan)JA.pan.pan.setTargetAtTime(pn,t,.1)}catch(err){}}
function updTrails(dt){for(let i=TRAILS.length-1;i>=0;i--){const t=TRAILS[i],e=t.e,live=!e.dead&&!e.held&&!e.thrown&&gs.enemies.includes(e);
  t.acc+=dt;if(t.acc>.05){t.acc=0;t.pts.pop();t.pts.unshift(live?e.pos.clone().addScaledVector(e.dir,-6.5):t.pts[0].clone())}
  if(live)t.pts[0].copy(e.pos).addScaledVector(e.dir,-6.5);else{t.fade-=dt*.6;if(t.fade<=0){gs.world.remove(t.mesh);t.mesh.geometry.dispose();TRAILS.splice(i,1);continue}}
  const a=t.mesh.geometry.attributes.position.array,cam=camera.position;
  for(let j=0;j<TRN;j++){const p=t.pts[j],nx=t.pts[Math.min(j+1,TRN-1)],pv=t.pts[Math.max(j-1,0)],d=nx.clone().sub(pv);const vw=p.clone().sub(cam);let sd=new V3().crossVectors(d,vw);if(sd.lengthSq()<1e-6)sd.copy(p).normalize();sd.normalize();
   const w=.75*Math.pow(1-j/TRN,1.3)*t.fade;a[j*6]=p.x+sd.x*w;a[j*6+1]=p.y+sd.y*w;a[j*6+2]=p.z+sd.z*w;a[j*6+3]=p.x-sd.x*w;a[j*6+4]=p.y-sd.y*w;a[j*6+5]=p.z-sd.z*w}
  t.mesh.geometry.attributes.position.needsUpdate=true}}
gs.JETW=0;gs.MISW=0;gs.jetT=70;
// fire: layered fireball, embers rising, dark smoke
function fireBlast(p,k,air){const up=p.clone().normalize();fxSphere(p,6*k,0xff7a2e,.55,.6);fxSphere(p,3.5*k,0xffd166,.35,.75);fxSphere(p.clone().addScaledVector(up,1.5*k),4.5*k,0xff5a1f,.7,.45);
 for(let i=0;i<Math.round(26*k);i++)sparkV(p.clone().add(rndDir().multiplyScalar(rnd(0,3*k))),rndDir().multiplyScalar(rnd(4,12)*k).addScaledVector(up,rnd(4,10)),pick([0xff7a2e,0xffd166,0xff5a1f,0xffa040]),rnd(.4,.8));
 if(!air){dust(p,4*k,6,0x3a3236);dust(p.clone().addScaledVector(up,2*k),3*k,4,0x4a4246)}sfx('boom',p)}
const JETPTS=(()=>{const a=[],c=[],B=0x56607a,Rd=0xff5a3c;const add=(x,y,z,col)=>{a.push(new V3(x,y,z));c.push(col)};for(let z=-6;z<=5;z++)for(let y=0;y<=1;y++)add(0,y,z,z<-4?0x6a7490:B);add(0,2,-3,0x9ff7ff);add(0,2,-2,0x9ff7ff);for(let x=1;x<=6;x++)for(let z=-1;z<=3-Math.floor(x/2);z++){add(x,0,z,x===6?Rd:B);add(-x,0,z,x===6?Rd:B)}for(let y=2;y<=4;y++)for(let z=4;z<=5;z++)add(0,y,z,y===4?Rd:B);for(const x of[1,2,-1,-2])add(x,0,5,B);return{a,c}})();
// a destroyed jet: mid-air fireball, the airframe breaks up around where it was hit (small bits near the hit,
// bigger sections further away), and every burning section that reaches the ground explodes and leaves a crater
function jetShatter(e,dir,hitP){if(e.dead)return;e.dead=true;gs.world.remove(e.m.root);const p=e.pos.clone(),q=e.m.root.quaternion.clone(),inv=q.clone().invert(),up=p.clone().normalize();
 const v=e.dir.clone().multiplyScalar((e.cs||40)*.75).addScaledVector(dir,14),pts=JETPTS.a,cols=JETPTS.c,n=pts.length;
 const li=(hitP||p.clone().addScaledVector(dir,-2)).clone().sub(p).applyQuaternion(inv);let ic=pts[0],bd=1e9;for(const x of pts){const d=x.distanceToSquared(li);if(d<bd){bd=d;ic=x}}
 const keep=[],near=[],far=[];pts.forEach((x,i)=>{const d=x.distanceTo(ic);if(d<1.6){chunk(x.clone().applyQuaternion(q).add(p),rndDir().multiplyScalar(rnd(8,16)).add(v),rnd(.25,.55),cols[i])}else{keep.push(i);(d<4?near:far).push(i)}});
 const seeds=[];for(let j=0;j<2&&near.length;j++)seeds.push(pts[pick(near)]);for(let j=0;j<3&&far.length;j++)seeds.push(pts[pick(far)]);if(!seeds.length)seeds.push(ic);
 const gr=seeds.map(()=>[]);for(const i of keep){let b=0,bb=1e9;seeds.forEach((sd,j)=>{const d=pts[i].distanceToSquared(sd);if(d<bb){bb=d;b=j}});gr[b].push(i)}
 const cW=ic.clone().applyQuaternion(q).add(p);
 for(const g of gr){if(g.length<3){for(const i of g)chunk(pts[i].clone().applyQuaternion(q).add(p),rndDir().multiplyScalar(7).add(v),rnd(.3,.6),cols[i]);continue}
  const cL=new V3();g.forEach(i=>cL.add(pts[i]));cL.divideScalar(g.length);const gp=cL.clone().applyQuaternion(q).add(p),out=gp.clone().sub(cW);if(out.lengthSq()<1e-3)out.copy(rndDir());out.normalize();
  const f=makeFragPiece(g.map(i=>pts[i].clone().sub(cL)),g.map(i=>cols[i]),gp,q,v.clone().addScaledVector(out,rnd(5,11)*(g.length<10?1.4:1)).addScaledVector(up,rnd(2,6)));
  f.jet=1;f.ft=0;f.av.multiplyScalar(1.6);f.fire=FIRE.clone(true);f.fire.visible=true;gs.world.add(f.fire);f.fk=g.length>=8?1:.6}
 // the mid-air explosion: a rolling fireball that lingers, a flash, a shock of sparks and a smoke cloud
 fireBlast(cW,1.6,true);fxSphere(cW,10,0xff7a2e,1.2,.5);fxSphere(cW,6,0xffb347,.8,.65);fxSphere(cW.clone().addScaledVector(up,2),8,0xff5a1f,1.5,.35);
 dust(cW.clone().addScaledVector(up,3),3,3,0x4a4244);sparks(cW,50,24,[0xffd166,0xff7a2e,0xffe8b0]);
 impactFrame(cW,1);gs.hitstop=Math.max(gs.hitstop,.12);gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/90,0,1)*.8);fxRing(cW,dir,12,0xffb36b,.45,.5);knockProps(cW,9,20);sfx('boom',cW,1);sfx('rumble',cW,.7);maybeHeal(p.clone().setLength(GR(p)+1.2))}
function jetCrash(pc,wp){if(pc.gone)return;const g=wp.clone().setLength(GR(wp)),sz=pc.left,k=Math.cbrt(sz),r=2+k*1.25;
 crater(g,r,r*.5);fireBlast(g,.5+k*.22);fxSphere(g.clone().addScaledVector(g.clone().normalize(),1.5),r*1.6,0xff7a2e,.9,.5);dust(g,r,4,0x2e2a2c);
 carveAll(g,r*.75,.6,null,1);knockProps(g,r*2,22);damageArea(g,r*1.3,45,{player:10});gs.shake=Math.max(gs.shake,clamp(1-g.distanceTo(P.pos)/70,0,1)*.6);
 if(pc.fire){gs.world.remove(pc.fire);pc.fire=null}pieceShatter(pc);pc.gone=true}
function fireMissile(e){const fw=e.dir.clone(),up=e.pos.clone().normalize(),sd=new V3().crossVectors(fw,up).normalize().multiplyScalar(e.mis%2?1.6:-1.6),p=e.pos.clone().add(sd).addScaledVector(up,-.5);
 const g=new THREE.Group(),b=new THREE.Mesh(FCYL6,mat(0xe8e4f0));b.scale.set(.22,1.3,.22);b.rotation.x=Math.PI/2;const fl=new THREE.Mesh(SPH,fxMat(0xffa040,.8));fl.scale.setScalar(.35);fl.position.z=-.8;g.add(b,fl);g.position.copy(p);gs.world.add(g);
 gs.projs.push({m:g,v:fw.clone().multiplyScalar(52),life:6,kind:'missile',t:0});sfx('whoosh',p,.7)}
function missileBlast(p){const up=p.clone().normalize();carveAll(p,2.4,.6,null,1.4);carvePieces(p,2.6,3);knockProps(p,6,20);const ch=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1),d=ch.distanceTo(p);
 if(d<6){hurt(Math.round(20*(1-d/6))+6);const aw=ch.clone().sub(p).normalize();P.vel.addScaledVector(aw,18);P.knockT=Math.max(P.knockT,.3)}
 fxSphere(p,3.2,0xff8a3c,.35,.55);sparks(p,40,18,[0xffd166,0xff8a3c]);dust(p,3,3,0x6a6058);impactFrame(p,p.distanceTo(P.pos)<25?1:0);gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/60,0,1)*.5);sfx('boom',p,.8)}
export {TRAILS,fireBlast,jetCrash,jetShatter,makeJetModel,missileBlast,spawnJet,updJet,updJetAudio,updTrails};
