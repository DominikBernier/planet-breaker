import {G,SHARD} from '../core/constants.js';
import {TOON,scene} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {V3,ZERO,_c,_o,_v,pick,rnd,rndDir} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {GR} from '../world/terrain.js';
// ---------- debris: irregular shards in one instanced mesh, plus dust puffs
const CHN=3000,chunkMesh=new THREE.InstancedMesh(SHARD,TOON({roughness:.85,flatShading:true}),CHN);
chunkMesh.frustumCulled=false;scene.add(chunkMesh);
const CH=[];let chI=0;
for(let i=0;i<CHN;i++){CH.push({p:new V3(),v:new V3(),r:new THREE.Euler(),w:new V3(),k:new V3(1,1,1),s:0,life:0});chunkMesh.setMatrixAt(i,ZERO);chunkMesh.setColorAt(i,_c.set(0xffffff))}
function chunk(pos,vel,size,color,life){const i=chI,c=CH[i];chI=(chI+1)%CHN;c.p.copy(pos);c.v.copy(vel);c.r.set(rnd(0,6),rnd(0,6),rnd(0,6));
 c.w.set(rnd(-9,9),rnd(-9,9),rnd(-9,9));c.k.set(rnd(.5,1.3),rnd(.35,1),rnd(.5,1.3));c.s=size;c.life=life||rnd(3,5.5);
 chunkMesh.setColorAt(i,_c.set(color).offsetHSL(0,0,rnd(-.06,.04)));chunkMesh.instanceColor.needsUpdate=true}
function burst(pos,color,n,size,speed){const up=pos.clone().normalize(),p=new V3();
 for(let i=0;i<n;i++){p.copy(pos).add(rndDir().multiplyScalar(size*.6));chunk(p,rndDir().multiplyScalar(speed*rnd(.3,1)).addScaledVector(up,speed*.5),size*rnd(.4,1),color)}}
function updChunks(dt){
 for(let i=0;i<CHN;i++){const c=CH[i];
  if(c.life<=0){if(c.s){c.s=0;chunkMesh.setMatrixAt(i,ZERO)}continue}
  c.life-=dt;const up=_v.copy(c.p).normalize();c.v.addScaledVector(up,-G*dt);c.p.addScaledVector(c.v,dt);
  const fl=GR(c.p)+c.s*.3,r=c.p.length();
  if(r<fl){c.p.multiplyScalar(fl/r);const vr=c.v.dot(up);if(vr<0)c.v.addScaledVector(up,-vr*1.3);c.v.multiplyScalar(.75);c.w.multiplyScalar(.7)}
  c.r.x+=c.w.x*dt;c.r.y+=c.w.y*dt;c.r.z+=c.w.z*dt;const s=Math.max(.0001,c.life<.6?c.s*c.life/.6:c.s);
  _o.position.copy(c.p);_o.rotation.copy(c.r);_o.scale.set(s*c.k.x,s*c.k.y,s*c.k.z);_o.updateMatrix();chunkMesh.setMatrixAt(i,_o.matrix)}
 chunkMesh.instanceMatrix.needsUpdate=true}
// smoke: chunky cel-shaded puffs (a core ball plus lumps) that burst out, billow up, then pinch away instead of
// fading like fog. they write depth so the ink pass outlines them, which gives the anime look
const PUFFG=new THREE.IcosahedronGeometry(1,3),SMOKE=[0x8f8a96,0x7d7884,0x9c97a2,0x6f6a76];
const DUST=[...Array(90)].map(()=>{const mt=TOON({color:0x8f8a96,transparent:true,opacity:.5,depthWrite:false}),m=new THREE.Mesh(PUFFG,mt);
 const bumps=[0,1,2,3,4].map(i=>{const b=new THREE.Mesh(PUFFG,mt);m.add(b);return b});m.visible=false;scene.add(m);return{m,bumps,t:9,dur:1,v:new V3(),s0:1,s1:3,o:.5,w:new V3(),ph:0,an:new V3(1,1,1)}});
gs.duI=0;
// a big smoke puff from the shared pool (nova shockwaves)
function shockPuff(p,v,dur,s1,col){const d=DUST[gs.duI];gs.duI=(gs.duI+1)%DUST.length;d.m.position.copy(p);d.v.copy(v);d.t=0;d.dur=dur;d.s0=2.5;d.s1=s1;d.o=1;d.m.material.color.set(col);d.m.visible=true;seedPuff(d)}
function seedPuff(d){d.ph=rnd(0,6.3);d.w.set(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(rnd(.4,1.4));d.m.rotation.set(rnd(0,6),rnd(0,6),rnd(0,6));
 const tr=rndDir();d.an.set(rnd(1.1,1.6),rnd(.55,.8),rnd(.8,1.1));d.bumps.forEach((b,i)=>{const o=tr.clone().multiplyScalar((i+1)*rnd(.45,.6)).add(rndDir().multiplyScalar(rnd(.15,.45)));b.position.copy(o);b.userData.o=o.clone();b.userData.s=Math.max(.25,.8-i*.11)*rnd(.85,1.15);b.userData.ph=rnd(0,6.3)})}
function dust(p,size,n,col){for(let i=0;i<n;i++){const d=DUST[gs.duI];gs.duI=(gs.duI+1)%DUST.length;const up=p.clone().normalize();d.m.position.copy(p).add(rndDir().multiplyScalar(size*.45));
 d.v.copy(rndDir()).multiplyScalar(size*rnd(1.4,2.4)).addScaledVector(up,size*rnd(.5,1));d.t=0;d.dur=rnd(1.1,1.9);d.s0=size*.25;d.s1=size*rnd(.75,1.15);d.o=1;
 d.m.material.color.set(col===undefined||col===0xe0dcd4?pick(SMOKE):col);d.m.visible=true;seedPuff(d)}}
function updDust(dt){for(const d of DUST){if(!d.m.visible)continue;d.t+=dt;const k=d.t/d.dur;if(k>=1){d.m.visible=false;continue}
 const up=_v.copy(d.m.position).normalize();d.m.position.addScaledVector(d.v,dt);d.v.multiplyScalar(Math.exp(-3.2*dt)).addScaledVector(up,2.2*dt*(d.s1>3?1.4:1));
 d.m.rotation.x+=d.w.x*dt*.5;d.m.rotation.y+=d.w.y*dt*.5;d.m.rotation.z+=d.w.z*dt*.5;
 const grow=1-Math.pow(1-Math.min(1,k/.22),3),pinch=k>.55?1-Math.pow((k-.55)/.45,1.6):1;const sc=Math.max(.001,(d.s0+(d.s1-d.s0)*grow)*pinch);d.m.scale.set(sc*d.an.x*(1+.08*Math.sin(gs.T*2.3+d.ph)),sc*d.an.y*(1+.08*Math.cos(gs.T*1.9+d.ph)),sc*d.an.z);
 for(const b of d.bumps){const u=b.userData;b.position.copy(u.o).multiplyScalar(1+k*.9);b.scale.setScalar(Math.max(.05,u.s*(1+.25*Math.sin(gs.T*2.6+u.ph))*(k>.5?1-(k-.5)/.5*.7:1)))}
 d.m.material.opacity=d.o*.55*(k<.08?k/.08:1)*(k>.55?1-(k-.55)/.45:1)}}
export {CH,DUST,burst,chunk,dust,shockPuff,updChunks,updDust};
