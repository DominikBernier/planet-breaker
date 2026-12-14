import {sfx} from '../audio/sound.js';
import {CELLG,CRK,G,R,S,cmat} from '../core/constants.js';
import {scene} from '../core/renderer.js';
import {P,dirty,gs} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {Q4,V3,_c,_m,_o,_q,_v,basis,clamp,damp,perp,pick,rnd,rndDir} from '../core/util.js';
import {capDist,damageArea,damageEnemy} from '../enemies/enemies.js';
import {ragShock} from '../enemies/enemy-ragdolls.js';
import {gore,unflash} from '../enemies/gore.js';
import {fireBlast} from '../enemies/jets.js';
import {bossDie,knockPlayer,pfxOff} from '../enemies/rival.js';
import {burst,chunk,dust} from '../fx/debris.js';
import {fxRing,fxSphere} from '../fx/effects.js';
import {FIRE,fireAt,heatTrail,land,meteorStrike} from './player.js';
import {THREE} from '../lib/three.js';
import {spawnOrb} from '../powers/items.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {toast} from '../ui/hud.js';
import {camDir} from '../views/hero.js';
import {moveModel,syncHeldView} from '../views/movers.js';
import {_L,carveAll,cellRange,idx,lcell,removeCell,solidAt,toLocal,toWorld} from '../world/buildings.js';
import {explodeCar,launchCar} from '../world/cars.js';
import {carvePieces,pieceAt,shatterHeld} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR} from '../world/terrain.js';
import {crater,splash,waterDepth} from '../world/water.js';
// ---------- grab and throw
gs.HOLD=null;gs.grab=null;gs.thrown=[];function grabProbe(){const up=P.pos.clone().normalize(),dir=camDir(),chest=P.pos.clone().addScaledVector(up,1.35),pp=chest.clone().addScaledVector(dir,2.6);
 let best=null,bd=2.8;for(const e of gs.enemies){if(e.ko||e.held||e.thrown||e.type==='boss'||(e.type==='rival'&&e.st!=='dazed'))continue;const er=e.type==='rival'?4.2:e.type==='jet'?5.5:2.8;if(capDist(e,pp)>er)continue;const d=capDist(e,pp);if(d<bd||e.type==='rival'){bd=d;best=e}}
 if(best)return{k:'enemy',e:best};
 for(const c of gs.cars)if(!c.dead&&!c.fly&&!c.held&&c.pos.distanceTo(pp)<3.4)return{k:'car',c};
 for(let t=1.2;t<=8;t+=.4){const q=chest.clone().addScaledVector(dir,t);if(solidAt(q))return{k:'bld',p:q};const gq=GR(q);if(q.length()<gq+.15)return{k:'ground',p:q.setLength(gq)}}
 return null}
// cracks that spread from the grab point while you strain
const CRACKT=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.strokeStyle='rgba(28,6,40,.95)';x.lineCap='round';x.lineJoin='round';
 const br=(X,Y,a,len,w,d)=>{x.lineWidth=w;x.beginPath();x.moveTo(X,Y);const n=Math.floor(len/7);
  for(let i=0;i<n;i++){a+=rnd(-.55,.55);X+=Math.cos(a)*7;Y+=Math.sin(a)*7;x.lineTo(X,Y);
   if(d<3&&Math.random()<.13){x.stroke();br(X,Y,a+rnd(-1.3,1.3),len*.45,w*.6,d+1);x.lineWidth=w;x.beginPath();x.moveTo(X,Y)}}x.stroke()};
 for(let i=0;i<10;i++)br(128,128,i/10*6.28+rnd(-.3,.3),rnd(70,122),rnd(3,6),0);
 x.fillStyle='rgba(28,6,40,.9)';x.beginPath();x.arc(128,128,12,0,6.3);x.fill();return new THREE.CanvasTexture(c)});
const crack=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:CRACKT[0],transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));
crack.visible=false;crack.renderOrder=3;scene.add(crack);
const GT={bld:1.1,ground:1.1,tank:.9,car:.45};
const grabRad=()=>1.6+P.gcharge*3.2;
const hash=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
function jitterCells(b,p,rad,prob){toLocal(b,p,_L);const hx=(b.nx-1)/2,hz=(b.nz-1)/2,[a0,a1,c0,c1,d0,d1]=cellRange(b,_L,rad);
 for(let j=c0;j<=c1;j++)for(let k=d0;k<=d1;k++)for(let i=a0;i<=a1;i++){const c=idx(b,i,j,k);if(!b.occ[c])continue;
  const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z;if(dx*dx+dy*dy+dz*dz>rad*rad||Math.random()>prob)continue;
  b.dmg[c]=1;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_o.position);_o.position.x+=rnd(-.15,.15);_o.position.y+=rnd(-.15,.08);_o.position.z+=rnd(-.15,.15);
  _o.rotation.set(rnd(-.3,.3),rnd(-.3,.3),rnd(-.3,.3));_o.scale.set(S*rnd(.75,.97),S*rnd(.75,.97),S*rnd(.75,.97));_o.updateMatrix();m.setMatrixAt(b.iid[c],_o.matrix);
  m.setColorAt(b.iid[c],_c.set(b.col[c]).multiplyScalar(rnd(.6,.8)));m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}
function startGrab(){if(gs.state!=='play'||gs.grab||P.rag||P.intro)return;if(gs.HOLD){dropHeld();return}
 const g=grabProbe();if(!g){sfx('whiff');return}
 if(g.k==='enemy'&&g.e.type==='rival'){grabRival(g.e);return}
 if(g.k==='enemy'&&g.e.type!=='tank'&&g.e.type!=='armor'){pickUp(g);P.throwT=.12;return}  // soldiers and snipers: snatched instantly
 const dir=camDir();gs.grab={k:g.k,t:0,stage:0,pt:0,dt:0,cs:.01,ct:0,p:g.p?g.p.clone():null,e:g.e,c:g.c};
 if(g.k==='enemy'){gs.grab.k='tank';g.e.grabbed=true}
 if(g.k==='car')g.c.grabbed=true;
 if(g.k==='bld'){const b=solidAt(g.p);gs.grab.b=b;const ld=dir.clone().applyQuaternion(b.qi),ax=Math.abs(ld.x),az=Math.abs(ld.z),ay=Math.abs(ld.y);
  const n=ax>=az&&ax>=ay?new V3(-Math.sign(ld.x),0,0):az>=ay?new V3(0,0,-Math.sign(ld.z)):new V3(0,-Math.sign(ld.y),0);gs.grab.n=n.applyQuaternion(b.q);
  gs.grab.surf=g.p.clone().addScaledVector(dir,-.3)}
 if(g.k==='ground'){gs.grab.n=g.p.clone().normalize();gs.grab.surf=g.p.clone().setLength(GR(g.p)+.07)}
 if(gs.grab.surf){CRK.cC.value.copy(gs.grab.p);CRK.cR.value=.01;CRK.cSeed.value=rnd(0,50);CRK.cK.value=gs.grab.k==='bld'?1:2;
  if(gs.grab.b){const b=gs.grab.b;CRK.cInv.value.compose(b.O,b.q,new V3(1,1,1)).invert();const e=.35;CRK.cMin.value.set(-b.nx*S/2-e,-e,-b.nz*S/2-e);CRK.cMax.value.set(b.nx*S/2+e,b.ny*S+e,b.nz*S/2+e)}}
 sfx('crumble',null,.5)}
function _unused(){}
function cancelGrab(){if(!gs.grab)return;if(gs.grab.e)gs.grab.e.grabbed=false;if(gs.grab.c)gs.grab.c.grabbed=false;gs.grab=null;P.gcharge=0;CRK.cR.value=0}
function releaseGrab(){if(!gs.grab)return;const g=gs.grab;
 if(g.k==='tank'||g.k==='car'){cancelGrab();return}  // let go before getting a grip
 const r=grabRad();gs.grab=null;P.gcharge=0;CRK.cR.value=0;
 if(g.k==='bld')ripChunk(g.p,r,g.b);else ripGround(g.p,.8+r*.55)}
// straining: the hold builds in stages, each one a crack pop, and you can't move while doing it
function updGrab(dt){if(!gs.grab){P.gcharge=0;return}const g=gs.grab,up=P.pos.clone().normalize();
 g.t+=dt;P.gcharge=clamp(g.t/GT[g.k],0,1);
 if(g.k==='tank'||g.k==='car'){const o=g.k==='tank'?g.e:g.c;
  if((g.k==='tank'&&(o.dead||o.ko))||(g.k==='car'&&o.dead)){cancelGrab();return}
  g.p=(g.k==='tank'?o.pos.clone().addScaledVector(o.pos.clone().normalize(),1.6):o.pos.clone().addScaledVector(up,.7));
  const jit=rndDir().multiplyScalar(.06+.1*P.gcharge);if(g.k==='tank'){g.jp=o.pos.clone().add(jit);moveModel(o.m.root,g.jp)}else{o.pos.add(jit);o.view.sync(o)}
  const st=Math.floor(P.gcharge*3);if(st>g.stage){g.stage=st;sparks(g.p,10,8);dust(g.p.clone().setLength(R+.3),1.5,1);gs.shake=Math.max(gs.shake,.12);P.jolt=.12;sfx('hit',null,.4)}
  if(P.gcharge>=1){const k=g.k;gs.grab=null;P.gcharge=0;o.grabbed=false;pickUp(k==='tank'?{k:'enemy',e:o}:{k:'car',c:o});gs.HOLD.anim=0;gs.HOLD.start=(k==='tank'?g.jp:o.pos).clone();gs.HOLD.s0=1;impactFrame(g.p,0)}
  return}
 if(P.gcharge>=1){g.full=(g.full||0)+dt;if(g.full>.12){releaseGrab();return}}
 const st=Math.floor(P.gcharge*4),rad=grabRad();
 if(st>g.stage){g.stage=st;g.ct=1.6+3.2*Math.min(1,st/4);
  if(g.k==='bld'&&g.b){jitterCells(g.b,g.p,g.ct*1.1,.45);for(let i=0;i<8;i++){const a=rndDir();a.addScaledVector(g.n,-a.dot(g.n)).normalize();chunk(g.surf.clone().addScaledVector(a,g.ct*rnd(.6,1)),g.n.clone().multiplyScalar(rnd(2,5)).add(rndDir().multiplyScalar(2)),rnd(.2,.5),g.b.col[0])}}
  else{burst(g.p,0x3f9c8c,8,.4,6)}
  dust(g.surf,1.4+g.ct*.35,2);gs.shake=Math.max(gs.shake,.12+.04*st);P.jolt=.14;sfx('crumble',null,.9)}
 g.cs=damp(g.cs,Math.max(g.ct,.9)*1.15,18,dt);CRK.cR.value=g.cs;
 g.pt-=dt;if(g.pt<=0){g.pt=.1;const a=rndDir();a.addScaledVector(g.n,-a.dot(g.n)).normalize();
  chunk(g.surf.clone().addScaledVector(a,rad*rnd(.4,1)),g.n.clone().multiplyScalar(rnd(.5,2)),rnd(.12,.3),g.k==='bld'&&g.b?g.b.col[0]:0x3f9c8c,rnd(1,2))}
 g.dt-=dt;if(g.dt<=0){g.dt=.3;if(g.k==='ground')dust(P.pos.clone().addScaledVector(perp(up).applyAxisAngle(up,rnd(0,6.28)),rnd(.8,2)).setLength(R+.4),1.1,1);
  else dust(g.surf.clone().addScaledVector(rndDir().addScaledVector(g.n,0).normalize(),rad*.8),1,1)}}
function pickUp(g){const up=P.pos.clone().normalize();P.throwT=9;
 if(g.k==='enemy'){const e=g.e;e.held=true;e.vel.set(0,0,0);if(e.laser){gs.world.remove(e.laser);e.laser=null}if(e.b){e.b.sniper=null;e.b=null}
  if(e.type!=='rival')unflash(e);const tank=e.type==='tank'||e.type==='armor'||e.type==='jet';gs.HOLD={kind:'enemy',e,obj:e.m.root,pos:e.m.root.position.clone(),q:e.m.root.quaternion.clone(),sc:new V3(1,1,1),lift:e.type==='jet'?4.6:tank?3.6:2.9,impactR:e.type==='jet'?6:tank?5:2.4,dmg:tank?160:50,col:e.d.armor}}
 else{const c=g.c;c.held=true;gs.HOLD={kind:'car',c,obj:c.view.root,pos:c.pos,q:c.q,sc:new V3(1,1,1),lift:3.1,impactR:4,dmg:90,col:c.col}}
 sparks(gs.HOLD.pos.clone(),10,8);sfx('pickup')}
function ripChunk(p,r,pref){
 let bb=null,bl=null;for(const b of gs.buildings){if(b.mid.distanceToSquared(p)>(b.br+r)**2)continue;toLocal(b,p,_L);const l=[],hx=(b.nx-1)/2,hz=(b.nz-1)/2,[i0,i1,j0,j1,k0,k1]=cellRange(b,_L,r);
  for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){const c=idx(b,i,j,k);if(!b.occ[c])continue;const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z,re=r*(.7+.55*hash(c+Math.floor(dx*3)));if(dx*dx+dy*dy+dz*dz<re*re)l.push(c)}
  if(!bl||l.length>bl.length){bb=b;bl=l}}
 if(!bl||bl.length<2){sfx('whiff');return}
 const b=bb,n=bl.length,cL=new V3(),pts=bl.map(c=>{const q=lcell(b,c,new V3());cL.add(q);return q});cL.divideScalar(n);
 const mesh=new THREE.InstancedMesh(CELLG,b.shell.material,n);mesh.frustumCulled=false;mesh.position.copy(cL).negate();
 bl.forEach((c,i)=>{_m.makeScale(S,S,S).setPosition(pts[i]);mesh.setMatrixAt(i,_m);mesh.setColorAt(i,_c.set(b.col[c]))});
 const cols=bl.map(c=>b.col[c]);bl.forEach(c=>removeCell(b,c,0));dirty.add(b);
 const g=new THREE.Group();g.add(mesh);toWorld(b,cL,g.position);g.quaternion.copy(b.q);gs.world.add(g);
 const wp=g.position.clone(),dir=camDir();for(let i=0;i<Math.min(24,n);i++)chunk(wp.clone().add(rndDir().multiplyScalar(r*.6)),rndDir().multiplyScalar(5).addScaledVector(dir,-6),rnd(.3,.7),cols[i%n]);
 dust(wp,r,3);sparks(wp,16,10);gs.shake=Math.max(gs.shake,.25+r*.05);impactFrame(wp,0);sfx('rip');
 jitterCells(b,wp,r*1.35,.55);
 const rad=Math.cbrt(n)*.62;gs.HOLD={kind:'bld',obj:g,pos:g.position.clone(),q:g.quaternion.clone(),sc:new V3(1,1,1),pts:pts.map(q=>q.clone().sub(cL)),lift:3+rad*1.6,impactR:1.4+Math.cbrt(n)*.95,dmg:30+n*1.3,cols,n,anim:0,start:wp.clone(),s0:rad,from:'bld'}}
function ripGround(p,s){knockProps(p,s*2.2,8);const up=p.clone().normalize(),rcol=pick([0x3f9c8c,0x6f6888,0x2f6f7a]),m=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),cmat(rcol));
 m.scale.set(s*rnd(.85,1.15),s*rnd(.75,1),s*rnd(.85,1.15));m.position.copy(p).addScaledVector(up,-s*.45);gs.world.add(m);
 crater(p.clone().setLength(GR(p)),s*1.3+.5,s*.9);burst(p,0x3f9c8c,14,.6,9);dust(p,s*1.2,3,0x9a8fb0);sparks(p,14,10);gs.shake=Math.max(gs.shake,.3);impactFrame(p,0);sfx('rip');
 gs.HOLD={kind:'rock',obj:m,pos:m.position.clone(),q:m.quaternion.clone(),sc:m.scale.clone(),rcol,lift:3+s*1.5,impactR:1.6+s*1.35,dmg:40+s*45,col:0x3f9c8c,s,anim:0,start:m.position.clone(),s0:s,from:'ground'}}
function dropHeld(){const h=gs.HOLD;gs.HOLD=null;h.vel=P.vel.clone();h.spin=rndDir();h.t=0;markThrown(h);gs.thrown.push(h)}
function throwHeld(){if(!gs.HOLD)return;const h=gs.HOLD;gs.HOLD=null;h.fromSpace=P.pos.length()-R>180;const up=P.pos.clone().normalize(),dir=camDir();h.vel=dir.multiplyScalar(TUNE.throw.speed).addScaledVector(up,4).add(P.vel.clone().multiplyScalar(.5));
 h.spin=rndDir();h.t=0;markThrown(h);gs.thrown.push(h);P.throwT=0;sfx('whoosh');fxRing(h.pos.clone(),h.vel.clone().normalize(),2.5,0xffffff,.25,.5)}
function grabRival(e){pfxOff(e);e.held=true;e.vel.set(0,0,0);e.close=0;if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam){e.beam.fade=0}e.st='stun';e.t=0;
 gs.HOLD={kind:'rival',e,obj:e.m.root,pos:e.m.root.position.clone(),q:e.m.root.quaternion.clone(),sc:new V3(1,1,1),impactR:5.5,dmg:180,col:0x8a1a3a,t:0,cd:0};sparks(e.pos.clone(),16,10);impactFrame(e.pos.clone(),0);sfx('hit');toast('Got him!','Smash him through buildings or slam him into the ground (dash for a bigger slam)');}
function groundBlast(p,big,ex,eDmg){const up=p.clone().normalize(),k=big?1:0;
 crater(p,big?11:6.5,big?3.8:2.3);carveAll(p,big?8.5:5,.7,null,1.7);carvePieces(p,big?9:5.5,8);knockProps(p,big?26:15,big?32:22);
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.pos.distanceTo(p)<(big?22:12))launchCar(c,c.pos.clone().sub(p).normalize());
 for(const o of gs.enemies)if(o!==ex&&!o.ko&&!o.thrown&&!o.held&&capDist(o,p)<(big?14:9)){if(o.type==='rival'){o.hp-=60;o.flash=.15;if(o.hp<=0)bossDie(o)}else damageEnemy(o,eDmg||TUNE.throw.blastDmg,o.pos.clone().sub(p).normalize())}
 const c=p.clone().addScaledVector(up,1.2);impactFrame(c,1);gs.hitstop=big?.18:.11;gs.shake=big?1.2:.75;starFlash(c,big?22:11,0xffffff,.28);
 fxRing(p.clone().addScaledVector(up,.3),up,big?30:16,0xffffff,big?.7:.5,.7);fxRing(p.clone().addScaledVector(up,.5),up,big?18:9,big?0xff9b5a:0xffd9b8,big?.55:.4,.6);
 fxSphere(c,big?13:6,0xffb36b,big?.5:.35,.55);if(big){fxSphere(c,7,0xffffff,.25,.8);fxRing(c,up,40,0xffd166,.9,.35)}
 sparks(c,big?170:80,big?36:22);burst(p.clone().addScaledVector(up,.3),0x8a7a6a,big?40:22,.9,big?18:12);dust(p,big?10:5.5,big?10:5);
 for(let i=0;i<(big?50:24);i++)chunk(p.clone().addScaledVector(up,.6),rndDir().multiplyScalar(rnd(6,16)*(1+k*.6)).addScaledVector(up,rnd(8,20)*(1+k*.5)),rnd(.3,1.1),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
 sfx('heavy',p);sfx('boom',p);if(big)sfx('rumble',p,1)}
function rivalSlam(e,p,big){gs.HOLD=null;e.held=false;const up=p.clone().normalize();
 e.hp-=big?320:150;e.flash=.25;e.pos.copy(p);e.vel.set(0,0,0);e.st='stun';e.t=0;groundBlast(p,big,e);P.vel.copy(up).multiplyScalar(9);P.dashT=0;
 if(e.hp<=0)bossDie(e)}
// ram a held soldier or tank into the ground with a dash: shockwave and area damage
function heldBlast(p,ground){const h=gs.HOLD;gs.HOLD=null;const up=p.clone().normalize(),big=h.impactR>=4.5;
 gs.world.remove(h.obj);h.vel=P.dashDir.clone().multiplyScalar(30);shatterHeld(h,p.clone().addScaledVector(P.dashDir,-2));const cols=h.cols||[h.col];for(let i=0;i<Math.min(16,(h.n||30));i++)chunk(h.pos.clone().add(rndDir().multiplyScalar(h.impactR*.4)),rndDir().multiplyScalar(rnd(6,16)).addScaledVector(up,rnd(5,14)),rnd(.4,1.1),cols[i%cols.length]);
 if(ground)groundBlast(p,big,null,big?TUNE.throw.bigBlastDmg:TUNE.throw.blastDmg);
 else{carveAll(p,big?9:6,.8,P.dashDir,1.8);carvePieces(p,big?9.5:6.5,8);const c=p.clone();impactFrame(c,1);gs.hitstop=big?.18:.11;gs.shake=big?1.2:.75;starFlash(c,big?22:12,0xffffff,.28);fxSphere(c,big?13:7,0xffb36b,big?.5:.35,.55);fxRing(c,P.dashDir,big?24:14,0xffffff,.6,.6);
  sparks(c,big?170:80,big?36:22);dust(c,big?9:5,big?8:4);knockProps(c,big?24:14,30);for(const e of gs.enemies)if(!e.ko&&!e.thrown&&!e.held&&capDist(e,c)<(big?13:8)){if(e.type==='rival'){e.hp-=80;e.flash=.15;if(e.hp<=0)bossDie(e)}else damageEnemy(e,big?TUNE.throw.bigBlastDmg:TUNE.throw.blastDmg,e.pos.clone().sub(c).normalize())}
  sfx('heavy',c);sfx('boom',c)}
 P.dashT=Math.min(P.dashT,.05);P.dashHeld=false}
const bigHeld=()=>gs.HOLD&&(gs.HOLD.kind==='bld'||gs.HOLD.kind==='rock')&&gs.HOLD.impactR>=3.2&&(gs.HOLD.anim===undefined||gs.HOLD.anim>=.62);
function enemySlam(p){const h=gs.HOLD;gs.HOLD=null;const e=h.e,up=p.clone().normalize(),tk=e.type==='tank';e.held=false;e.dead=true;gs.world.remove(e.m.root);
 burst(p.clone().addScaledVector(up,.5),e.d.armor,tk?18:10,.6,12);if(tk)burst(p.clone(),0xff8a3c,12,.7,12);
 groundBlast(p,tk,e,tk?400:300);P.vel.copy(up).multiplyScalar(8);P.dashT=0;P.dashHeld=false;if(P.fly)land(up)}
function markThrown(h){if(h.kind==='rival'){h.e.held=false;h.e.thrown=true}if(h.kind==='enemy'){h.e.held=false;h.e.thrown=true}if(h.kind==='car'){h.c.held=false;h.c.thrown=true}}
const HANDS=2.85,_qi=new Q4(),_qa=new Q4(),_qh=new Q4(),XAX=new V3(1,0,0);
// where the held thing rests: sitting on the hero's raised hands, locked to his facing
// the hero faces P.fwd (placeHero in views/hero.js uses the same basis); a knockdown drops what he holds, so no ragdoll pose here
function holdRest(h){const up=P.pos.clone().normalize(),top=P.pos.clone().addScaledVector(up,HANDS),heroQ=basis(up,P.fwd,_qh);
 if(h.kind==='enemy'){const s=h.e.d.s;basis(up,P.fwd,h.q);h.q.multiply(_qa.setFromAxisAngle(XAX,-Math.PI/2));return top.addScaledVector(up,.3*s).addScaledVector(P.fwd,-1.15*s)}
 if(h.kind==='car'){basis(up,P.fwd,h.q);return top}
 if(!h.qRel){h.qRel=_qi.copy(heroQ).invert().multiply(h.q).clone();
  let hh=0;if(h.pts){const q=_q.copy(h.q);for(const p of h.pts)hh=Math.max(hh,-_v.copy(p).applyQuaternion(q).dot(up));h.half=hh+.5*S}
  else h.half=Math.max(h.sc.x,h.sc.y,h.sc.z)*.85}
 h.q.copy(heroQ).multiply(h.qRel);return top.addScaledVector(up,h.half)}
function updHold(dt){if(!gs.HOLD)return;const H=gs.HOLD,o=H.pos;
 if(gs.HOLD.kind==='rival'){const e=gs.HOLD.e,up=P.pos.clone().normalize(),d=camDir(),hp=P.pos.clone().addScaledVector(up,1.3).addScaledVector(d,3.4);
  e.pos.copy(hp).addScaledVector(up,-1.9);basis(up,d.clone().negate().addScaledVector(up,d.dot(up)).normalize(),H.q);o.copy(e.pos);syncHeldView(H);
  e.m.struggle(gs.T);
  gs.HOLD.t+=dt;gs.HOLD.cd-=dt;
  // smashing him through buildings: every wall he goes through hurts him a lot
  const n=carveAll(hp,3,.7,P.vel.lengthSq()>1?P.vel.clone().normalize():d,1.5)+carvePieces(hp,3.3,3);
  if(n&&gs.HOLD.cd<=0){gs.HOLD.cd=.22;const dmg=Math.round(70+n*1.4);e.hp-=dmg;e.flash=.15;impactFrame(hp,n>25?1:0);starFlash(hp,5,0xff3355,.18);sparks(hp,30,16);dust(hp,3,2);gs.shake=Math.max(gs.shake,.4);gs.hitstop=Math.max(gs.hitstop,.06);sfx('heavy',hp);
   if(e.hp<=0){gs.HOLD=null;e.held=false;bossDie(e);return}}
  {const gh=GR(hp);if(gs.HOLD.t>.2&&hp.length()<gh+1.6&&(P.dashT>0||P.vel.dot(up)<-4||(P.fly&&P.vel.length()>9))){rivalSlam(e,hp.clone().setLength(gh),P.dashT>0);return}}
  if(gs.HOLD.t>3){gs.HOLD=null;e.held=false;e.st='hover';e.t=0;e.ramT=1.5;knockPlayer(d.clone().multiplyScalar(-26).addScaledVector(up,8),.35);fxRing(hp,d,4,0xff3355,.3,.7);sparks(hp,20,12,[0xff3355,0xffffff]);sfx('whoosh');toast('He broke free','')}
  return}
 if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62){gs.HOLD.anim+=dt;const a=gs.HOLD.anim,u0=gs.HOLD.start.clone().normalize();
  if(a<.3){o.copy(gs.HOLD.start).addScaledVector(u0,a*1.6*Math.min(1.5,gs.HOLD.s0||1)).add(rndDir().multiplyScalar(.1+.15*a/.3));if(Math.random()<.3)chunk(o.clone().addScaledVector(rndDir(),gs.HOLD.s0||1),rndDir().multiplyScalar(2),rnd(.15,.35),gs.HOLD.cols?gs.HOLD.cols[0]:0x3f9c8c,1.5)}
  else{if(!gs.HOLD.popped){gs.HOLD.popped=1;gs.HOLD.mid=o.clone();gs.shake=Math.max(gs.shake,.3);dust(gs.HOLD.start,2+(gs.HOLD.s0||1),3);sparks(gs.HOLD.start,16,10);sfx('rip');gs.hitstop=Math.max(gs.hitstop,.05)}
   const k=Math.min(1,(a-.3)/.32)-1,e=1+2.7*k*k*k+1.7*k*k,hp=holdRest(H);o.lerpVectors(gs.HOLD.mid,hp,e)}}
 else{const hp=holdRest(H);if(gs.HOLD.settle===undefined)gs.HOLD.settle=0;gs.HOLD.settle+=dt;if(gs.HOLD.settle<.12)o.lerp(hp,1-Math.exp(-30*dt));else o.copy(hp)}
 syncHeldView(H);
 if(gs.HOLD.kind==='enemy')gs.HOLD.e.m.kick(gs.T)}
function updThrown(dt){
 for(const t of gs.thrown){t.t+=dt;const o=t.pos;let hit=null;
  if(t.fromSpace){const alt=o.length()-R,dn=-t.vel.dot(o.clone().normalize());if(alt<230&&dn>0){t.heat=Math.min(1,(t.heat||0)+dt*.6);t.vel.addScaledVector(o.clone().normalize(),-G*.6*dt)}
   if(t.heat>.05){if(!t.fire){t.fire=FIRE.clone(true);t.fire.children.forEach(m=>m.material=m.material.clone());gs.world.add(t.fire)}const sz=Math.max(1.2,t.impactR*.5);fireAt(t.fire,o,t.vel,t.heat);t.fire.scale.multiplyScalar(sz*.9);heatTrail(o.clone(),t.vel,t.heat,sz)}}
  for(let s=0;s<3&&!hit;s++){const up=_v.copy(o).normalize();t.vel.addScaledVector(up,-G*.35*dt/3);o.addScaledVector(t.vel,dt/3);const p=o;
   const gp=GR(p);if(p.length()<gp+.3)hit=p.clone().setLength(gp+.3);else if(solidAt(p)||pieceAt(p))hit=p.clone();
   else for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,p)<t.impactR*.35+.4){hit=p.clone();break}
   if(!hit)for(const sp of thrownPts(t)){if(sp.length()<GR(sp)+.1||solidAt(sp)||pieceAt(sp)){hit=sp;break}let he=false;for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,sp)<.4){he=true;break}if(he){hit=sp;break}}}
  t.q.multiply(_qa.setFromAxisAngle(t.spin,dt*7));syncHeldView(t);
  if(hit||t.t>6){throwImpact(t,hit||o.clone());t.gone=true}}
 gs.thrown=gs.thrown.filter(t=>!t.gone)}
function thrownPts(t){if(!t.so){t.so=[];if(t.pts){const st=Math.max(1,Math.floor(t.pts.length/20));for(let i=0;i<t.pts.length;i+=st)t.so.push(t.pts[i].clone())}
  else if(t.kind==='rock')t.so=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[.62,.62,.62],[-.62,.62,-.62],[.62,-.62,-.62],[-.62,-.62,.62],[.62,.62,-.62],[-.62,-.62,-.62]].map(a=>new V3(a[0],a[1],a[2]).multiplyScalar(.92))}
 return t.so.map(v=>(t.pts?v.clone():v.clone().multiply(t.sc)).applyQuaternion(t.q).add(t.pos))}
function throwImpact(t,p){if(waterDepth(p)>.4&&!(t.heat>.3))splash(p.clone(),clamp(t.impactR/3,.6,2));if(t.fire){gs.world.remove(t.fire);t.fire=null}if(t.heat>.3&&p.length()<GR(p)+3){meteorStrike(p.clone().setLength(GR(p)),t.heat*(.6+Math.min(1,t.impactR/6)),true)}
 const up=p.clone().normalize(),r=t.impactR,dir=t.vel.clone().normalize(),big=r>=4.5;
 if(t.kind==='rival'){const e=t.e;if(p.length()<GR(p)+.6)crater(p.clone().setLength(GR(p)),5,2);e.thrown=false;e.pos.copy(p);e.hp-=t.dmg;e.flash=.2;e.st='stun';e.t=0;e.vel.set(0,0,0);if(e.hp<=0)bossDie(e)}
 else if(t.kind==='enemy'){const e=t.e;e.dead=true;if(e.m.humanoid&&e.type!=='jet')gore(e,p.clone(),t.vel?t.vel.clone():null,2);gs.world.remove(e.m.root);if(e.type==='jet'){fireBlast(p,1.3);ragShock(p,true);crater(p.clone().setLength(GR(p)),6.5,3.2);knockProps(p,13,22)}burst(p,e.d.armor,e.type==='tank'?16:8,.5,9);if(e.type==='tank'){burst(p,0xff8a3c,10,.6,10);if(Math.random()<.4)spawnOrb(p.clone().setLength(R+1.2))}}
 else if(t.kind==='car'){t.c.thrown=false;t.c.pos.copy(p);explodeCar(t.c)}
 else{gs.world.remove(t.obj);const shat=shatterHeld(t,p.clone().addScaledVector(dir,-1.5));const cols=t.cols||[t.col];for(let i=0;i<Math.min(shat?14:70,(t.n||20));i++)chunk(p.clone().add(rndDir().multiplyScalar(r*.4)),rndDir().multiplyScalar(rnd(4,12)).addScaledVector(up,rnd(4,10)).addScaledVector(dir,6),rnd(.3,.9),cols[i%cols.length])}
 const chunkK=t.kind==='rock'||t.kind==='bld';carveAll(p,r*(chunkK?1.15:.85),.6,dir,chunkK?2:1.6);carvePieces(p,r*(chunkK?1.25:.95),r>=4.5?6:3);
 if(chunkK&&p.length()<GR(p)+1.2){crater(p.clone().setLength(GR(p)),r*.95,r*.5);if(big){fxRing(p.clone().addScaledVector(up,.3),up,r*4,0xffffff,.55,.6);dust(p,r*1.6,6)}}if(t.kind!=='rival')damageArea(p,r*1.25,t.dmg);knockProps(p,r*2,10+r*3,dir);
 sparks(p,20+r*10,12+r*2.5);starFlash(p,r*2.6,0xffc48a,.22);dust(p,r*1.1,2+Math.floor(r/2));fxRing(p,up,r*2.2,0xffd9b8,.45,.5);fxSphere(p,r*1.2,0xffb36b,.25,.45);
 const d=p.distanceTo(P.pos);impactFrame(p,big&&d<120?1:0);gs.hitstop=Math.max(gs.hitstop,big?.1:.04);gs.shake=Math.max(gs.shake,clamp(1-d/90,0,1)*(.25+r*.07)*(t.kind==='enemy'?.3:1));sfx(big?'heavy':'boom',p)}
export {bigHeld,cancelGrab,crack,dropHeld,enemySlam,grabProbe,grabRad,heldBlast,releaseGrab,ripGround,rivalSlam,startGrab,throwHeld,updGrab,updHold,updThrown};
