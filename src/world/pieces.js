import {sfx} from '../audio/sound.js';
import {CELLG,COREM,G,S} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,YAX,ZERO,_c,_m,_q,_v,clamp,rnd,rndDir} from '../core/util.js';
import {damageArea} from '../enemies/enemies.js';
import {jetCrash} from '../enemies/jets.js';
import {chunk,dust} from '../fx/debris.js';
import {fxRing} from '../fx/effects.js';
import {fireAt,heatTrail} from '../hero/player.js';
import {THREE} from '../lib/three.js';
import {sparks} from '../render/look.js';
import {carve,lcell,removeCell,solidAt,toWorld} from './buildings.js';
import {PLAINM} from './landmarks.js';
import {knockProps} from './props.js';
import {GR} from './terrain.js';
import {waterR} from './water.js';
// ---------- falling pieces: rigid chunks of building that crumble where they hit
function makePiece(b,list,lean){
 const n=list.length,cL=new V3(),pts=list.map(c=>{const p=lcell(b,c,new V3());cL.add(p);return p});cL.divideScalar(n);
 const ns=list.filter(c=>!b.core[c]).length,ms=new THREE.InstancedMesh(CELLG,b.shell.material,Math.max(ns,1)),mc=new THREE.InstancedMesh(CELLG,COREM,Math.max(n-ns,1));
 const pm=[],pid=[];let a=0,z=0;
 for(const m of[ms,mc]){m.frustumCulled=false;m.position.copy(cL).negate();m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 list.forEach((c,i)=>{const m=b.core[c]?mc:ms,id=b.core[c]?z++:a++;pm.push(m);pid.push(id);_m.makeScale(S,S,S).setPosition(pts[i]);m.setMatrixAt(id,_m);m.setColorAt(id,_c.set(b.dmg[c]?_c.set(b.col[c]).multiplyScalar(.7):b.col[c]))});
 pts.forEach(p=>p.sub(cL));
 list.forEach(c=>removeCell(b,c,0));
 const g=new THREE.Group();g.add(ms,mc);toWorld(b,cL,g.position);g.quaternion.copy(b.q);gs.world.add(g);
 const pc={g,ms,mc,pm,pid,off:pts,al:new Uint8Array(n).fill(1),cols:list.map(c=>b.col[c]),left:n,vel:new V3(),av:new V3(),axis:null,w:0,wa:0,cd:0,life:14,samples:[]};
 if(lean){const d=lean.clone();if(d.lengthSq()<.01)d.set(rnd(-1,1),0,rnd(-1,1));d.y=0;d.normalize();
  let ext=0,ymin=1e9;for(const p of pts){ext=Math.max(ext,p.x*d.x+p.z*d.z);ymin=Math.min(ymin,p.y)}
  pc.pivot=toWorld(b,new V3(cL.x+d.x*ext,cL.y+ymin-S/2,cL.z+d.z*ext),new V3());
  pc.axis=new V3().crossVectors(YAX,d).applyQuaternion(b.q).normalize();pc.w=.25;pc.wa=rnd(.8,1.1);pc.ang=0;pc.maxAng=rnd(1.05,1.45);pc.vel.set(0,0,0)}
 pc.o0=pts[0].clone();pc.map=new Map();pc.rad=0;pts.forEach((o,i)=>{pc.map.set(pkey(pc,o),i);pc.rad=Math.max(pc.rad,o.length())});pc.pcd=0;
 samplePiece(pc);gs.pieces.push(pc);sfx('crumble',g.position,1.2)}
const pkey=(pc,o)=>Math.round((o.x-pc.o0.x)/S)*1048576+Math.round((o.y-pc.o0.y)/S)*1024+Math.round((o.z-pc.o0.z)/S);
function samplePiece(pc){const s=new Set();
 const dirs=[[0,-1,0]];for(const a of[-1,1])for(const bb of[-1,1])for(const c of[-1,1])dirs.push([a,bb,c]);
 for(const[a,bb,c]of dirs){let best=-1,bv=-1e9;
  for(let i=0;i<pc.off.length;i++){if(!pc.al[i])continue;const o=pc.off[i],d=a*o.x+bb*o.y*1.5+c*o.z-(a===0?(Math.abs(o.x)+Math.abs(o.z))*.5:0);if(d>bv){bv=d;best=i}}
  if(best>=0)s.add(best)}
 const al=[];for(let i=0;i<pc.off.length;i++)if(pc.al[i])al.push(i);const st=Math.max(1,Math.floor(al.length/22));for(let i=0;i<al.length;i+=st)s.add(al[i]);
 pc.samples=[...s]}
function updPieces(dt){
 for(const pc of gs.pieces){
  const up=_v.copy(pc.g.position).normalize();pc.vel.addScaledVector(up,-G*1.35*dt);pc.g.position.addScaledVector(pc.vel,dt);
  if(pc.axis){if(pc.ang<pc.maxAng)pc.w=Math.min(2.6,pc.w+pc.wa*dt*2.2*(1+pc.ang));else pc.w*=Math.exp(-7*dt);
   const da=pc.w*dt;pc.ang+=da;_q.setFromAxisAngle(pc.axis,da);pc.g.quaternion.premultiply(_q);
   pc.pivot.addScaledVector(pc.vel,dt);pc.g.position.sub(pc.pivot).applyQuaternion(_q).add(pc.pivot)}
  else{const w=pc.av.length();if(w>1e-4){_q.setFromAxisAngle(_pav.copy(pc.av).divideScalar(w),w*dt);pc.g.quaternion.premultiply(_q);pc.av.multiplyScalar(Math.exp(-.35*dt))}}
  pc.cd-=dt;pc.life-=dt;
  if(pc.cd<=0)for(const si of pc.samples){const wp=pc.off[si].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);
   let hit=null;if(wp.length()<Math.max(GR(wp),pc.jet?waterR(wp):0)+.2)hit='g';else hit=solidAt(wp);
   if(hit==='g'&&pc.jet){jetCrash(pc,wp);break}
   if(hit){pieceImpact(pc,wp,hit);pc.cd=.05;break}}
  if(pc.jet&&!pc.gone){if(pc.fire)fireAt(pc.fire,pc.g.position,pc.vel.lengthSq()>1?pc.vel:_v.copy(pc.g.position).normalize(),pc.fk);pc.ft-=dt;if(pc.ft<=0){pc.ft=.045;heatTrail(pc.g.position,pc.vel,.8,1.2);if(Math.random()<.25)dust(pc.g.position.clone(),.8,1,0x3a3436)}if(pc.life<.4)jetCrash(pc,pc.g.position.clone())}
  if(pc.gone)continue;
  if(pc.left<4||pc.life<=0||!pc.samples.length){pieceShatter(pc);pc.gone=true}}
 // falling pieces crashing into each other break apart where they touch
 for(let a=0;a<gs.pieces.length;a++)for(let b=a+1;b<gs.pieces.length;b++){const A=gs.pieces[a],B=gs.pieces[b];if(A.gone||B.gone||A.pcd>0||B.pcd>0)continue;
  if(A.g.position.distanceTo(B.g.position)>A.rad+B.rad+1)continue;
  const hit=pieceTouch(A,B)||pieceTouch(B,A);if(hit){pieceClash(A,B,hit);A.pcd=B.pcd=.035}}
 for(const pc of gs.pieces)pc.pcd-=dt;
 gs.pieces=gs.pieces.filter(p=>!p.gone)}
const _pq=new Q4(),_pav=new V3();
// rigid-body style response: pieces bounce, spin and get redirected when they hit each other, buildings or the ground
function freeBody(pc){if(pc.axis){const wv=pc.axis.clone().multiplyScalar(pc.w);pc.vel.add(new V3().crossVectors(wv,pc.g.position.clone().sub(pc.pivot)).clampLength(0,10));pc.av.copy(wv);pc.axis=null}}
const pVel=(pc,wp)=>pc.vel.clone().add(new V3().crossVectors(pc.av,wp.clone().sub(pc.g.position)));
function pieceImpulse(A,B,wp,n,e){freeBody(A);if(B)freeBody(B);
 const vr=pVel(A,wp);if(B)vr.sub(pVel(B,wp));const vn=vr.dot(n);if(vn>=0)return 0;
 const mA=Math.max(8,A.left),IA=mA*Math.max(1,.3*A.rad*A.rad),rA=wp.clone().sub(A.g.position);let den=1/mA+new V3().crossVectors(rA,n).lengthSq()/IA;
 let mB=0,IB=0,rB=null;if(B){mB=Math.max(8,B.left);IB=mB*Math.max(1,.3*B.rad*B.rad);rB=wp.clone().sub(B.g.position);den+=1/mB+new V3().crossVectors(rB,n).lengthSq()/IB}
 const j=-(1+e)*vn/den,J=n.clone().multiplyScalar(j),vt=vr.clone().addScaledVector(n,-vn),fr=Math.min(1,.35*j/((vt.length()+1e-3)*(1/mA+(B?1/mB:0))*1.5));
 A.vel.addScaledVector(J,1/mA).addScaledVector(vt,-fr*(B?mB/(mA+mB):1));A.av.add(new V3().crossVectors(rA,J).divideScalar(IA).multiplyScalar(.35));
 if(B){B.vel.addScaledVector(J,-1/mB).addScaledVector(vt,fr*mA/(mA+mB));B.av.sub(new V3().crossVectors(rB,J).divideScalar(IB).multiplyScalar(.35))}
 for(const pc of B?[A,B]:[A])if(pc.av.length()>1.2)pc.av.setLength(1.2);return j}
function pieceTouch(A,B){_pq.copy(B.g.quaternion).invert();const st=Math.max(1,Math.floor(A.left/140)),bc=B.g.position,br2=(B.rad+1)**2;for(let si=0;si<A.off.length;si+=st){if(!A.al[si])continue;const wp=A.off[si].clone().applyQuaternion(A.g.quaternion).add(A.g.position);if(wp.distanceToSquared(bc)>br2)continue;
  const lp=wp.clone().sub(B.g.position).applyQuaternion(_pq),i=B.map.get(pkey(B,lp));if(i!==undefined&&B.al[i])return wp}return null}
function pieceAt(p){for(const pc of gs.pieces){if(pc.gone||pc.g.position.distanceToSquared(p)>(pc.rad+1)**2)continue;const lp=p.clone().sub(pc.g.position).applyQuaternion(_q.copy(pc.g.quaternion).invert()),i=pc.map.get(pkey(pc,lp));if(i!==undefined&&pc.al[i])return pc}return null}
function carvePieces(p,rad,push){let t=0;for(const pc of gs.pieces.slice()){if(pc.gone||(pc.frag&&pc.life>8.7)||pc.g.position.distanceTo(p)>rad+pc.rad)continue;const n=pieceCut(pc,p,rad);if(n){t+=n;samplePiece(pc);if(push){// a big blast breaks a falling building into flying chunks instead of lifting it as one light block
   if(push>=8&&!pc.frag&&pc.left>40){fragmentPiece(pc,p);continue}
   const d=pc.g.position.clone().sub(p);const l=d.length()||1;pc.vel.addScaledVector(d,push/l*Math.min(1,rad/l)*Math.min(1,250/pc.left))}}}return t}
function makeFragPiece(offs,cols,gpos,quat,vel){const n=offs.length,ms=new THREE.InstancedMesh(CELLG,PLAINM,n),mc=new THREE.InstancedMesh(CELLG,COREM,1);
 for(const m of[ms,mc]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}const pm=[],pid=[];
 offs.forEach((o,i)=>{pm.push(ms);pid.push(i);_m.makeScale(S,S,S).setPosition(o);ms.setMatrixAt(i,_m);ms.setColorAt(i,_c.set(cols[i]))});
 const g=new THREE.Group();g.add(ms,mc);g.position.copy(gpos);g.quaternion.copy(quat);gs.world.add(g);
 const f={g,ms,mc,pm,pid,off:offs,al:new Uint8Array(n).fill(1),cols,left:n,vel,av:rndDir().multiplyScalar(rnd(.6,1.6)),axis:null,w:0,wa:0,cd:.12,life:9,samples:[],frag:1,o0:offs[0].clone(),map:new Map(),rad:0,pcd:.15};
 offs.forEach((o,i)=>{f.map.set(pkey(f,o),i);f.rad=Math.max(f.rad,o.length())});samplePiece(f);gs.pieces.push(f);return f}
function fragFromPts(pts,cols,pos,quat,vel,c,kmin){const n=pts.length;if(n<4)return;const k=clamp(Math.max(kmin||2,Math.round(n/24)),2,9),seeds=[];for(let j=0;j<k;j++)seeds.push(pts[Math.floor(Math.random()*n)]);
 const gr=seeds.map(()=>[]);pts.forEach((q,i)=>{let b=0,bd=1e9;for(let j=0;j<k;j++){const d=q.distanceToSquared(seeds[j]);if(d<bd){bd=d;b=j}}gr[b].push(i)});
 for(const g of gr){if(g.length<3){for(const i of g)chunk(pts[i].clone().applyQuaternion(quat).add(pos),rndDir().multiplyScalar(8),rnd(.3,.7),cols[i]);continue}
  const cL=new V3();g.forEach(i=>cL.add(pts[i]));cL.divideScalar(g.length);const gp=cL.clone().applyQuaternion(quat).add(pos),up=gp.clone().normalize();gp.addScaledVector(up,1);const out=gp.clone().sub(c);out.addScaledVector(up,-out.dot(up)*.4);if(out.lengthSq()<1e-3)out.copy(rndDir());out.normalize();
  makeFragPiece(g.map(i=>pts[i].clone().sub(cL)),g.map(i=>cols[i]),gp,quat,vel.clone().multiplyScalar(.35).addScaledVector(out,rnd(8,17)).addScaledVector(up,rnd(4,10)))}}
function rockPts(o){const sx=o.scale.x,sy=o.scale.y,sz=o.scale.z,r=Math.ceil(Math.max(sx,sy,sz)),pts=[];for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(let z=-r;z<=r;z++)if((x/sx)**2+(y/sy)**2+(z/sz)**2<=.95)pts.push(new V3(x,y,z));return pts}
function shatterHeld(t,c){const o=t.obj,vel=(t.vel||new V3()).clone();
 if(t.kind==='bld'&&t.pts&&t.cols){fragFromPts(t.pts.map(q=>q.clone()),t.cols,o.position.clone(),o.quaternion.clone(),vel,c);return true}
 if(t.kind==='rock'){const pts=rockPts(o),base=new THREE.Color(o.material.color.getHex()),cols=pts.map(()=>base.clone().multiplyScalar(rnd(.75,1.1)).getHex());const q=new Q4();fragFromPts(pts,cols,o.position.clone(),q,vel,c);return true}return false}
function fragmentPiece(pc,c,kf){kf=kf||1;const al=[];for(let i=0;i<pc.off.length;i++)if(pc.al[i])al.push(i);if(al.length<40)return;
 const k=clamp(Math.round(al.length/170),3,10),seeds=[];for(let j=0;j<k;j++)seeds.push(pc.off[al[Math.floor(Math.random()*al.length)]]);
 const groups=seeds.map(()=>[]);for(const i of al){let b=0,bd=1e9;for(let j=0;j<k;j++){const d=pc.off[i].distanceToSquared(seeds[j]);if(d<bd){bd=d;b=j}}groups[b].push(i)}
 gs.world.remove(pc.g);pc.gone=true;pc.samples=[];
 for(const g of groups)if(g.length>=4)spawnFrag(pc,g,c,kf);
 dust(pc.g.position.clone(),5,4);sparks(pc.g.position.clone(),30,14);sfx('crumble',pc.g.position,1.3)}
function spawnFrag(pc,idx,c,k){k=k||1;const n=idx.length,cL=new V3();idx.forEach(i=>cL.add(pc.off[i]));cL.divideScalar(n);
 const isC=i=>pc.pm[i]===pc.mc,ns=idx.filter(i=>!isC(i)).length,ms=new THREE.InstancedMesh(CELLG,pc.ms.material,Math.max(ns,1)),mc=new THREE.InstancedMesh(CELLG,pc.mc.material,Math.max(n-ns,1));
 for(const m of[ms,mc]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 const pm=[],pid=[],offs=[],cols=[];let a=0,z=0;
 idx.forEach(i=>{const m=isC(i)?mc:ms,id=isC(i)?z++:a++,o=pc.off[i].clone().sub(cL);pm.push(m);pid.push(id);offs.push(o);cols.push(pc.cols[i]);_m.makeScale(S,S,S).setPosition(o);m.setMatrixAt(id,_m);m.setColorAt(id,_c.set(pc.cols[i]))});
 const g=new THREE.Group();g.add(ms,mc);g.position.copy(cL).applyQuaternion(pc.g.quaternion).add(pc.g.position);g.quaternion.copy(pc.g.quaternion);gs.world.add(g);
 const up=g.position.clone().normalize(),out=g.position.clone().sub(c);out.addScaledVector(up,-out.dot(up)*.5);out.normalize();
 const f={g,ms,mc,pm,pid,off:offs,al:new Uint8Array(n).fill(1),cols,left:n,vel:pc.vel.clone().multiplyScalar(k<1?.8:.6).addScaledVector(out,rnd(10,22)*k).addScaledVector(up,rnd(4,10)*k),
  av:rndDir().multiplyScalar(rnd(.5,1.4)),axis:null,w:0,wa:0,cd:.1,life:10,samples:[],frag:1,o0:offs[0].clone(),map:new Map(),rad:0,pcd:.15};
 offs.forEach((o,i)=>{f.map.set(pkey(f,o),i);f.rad=Math.max(f.rad,o.length())});samplePiece(f);gs.pieces.push(f)}
function pieceCut(pc,wp,rad){const lp=wp.clone().sub(pc.g.position).applyQuaternion(_q.copy(pc.g.quaternion).invert()),up=wp.clone().normalize();let n=0;
 for(let i=0;i<pc.off.length;i++){if(!pc.al[i]||pc.off[i].distanceTo(lp)>rad)continue;pc.al[i]=0;pc.left--;pc.pm[i].setMatrixAt(pc.pid[i],ZERO);
  if(n++<24){const p=pc.off[i].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);chunk(p,pc.vel.clone().multiplyScalar(.3).add(rndDir().multiplyScalar(8)).addScaledVector(up,rnd(3,9)),rnd(.3,.9),pc.cols[i])}}
 pc.ms.instanceMatrix.needsUpdate=pc.mc.instanceMatrix.needsUpdate=true;return n}
function pieceClash(A,B,wp){const nA=A.g.position.clone().sub(wp).normalize(),nB=B.g.position.clone().sub(wp).normalize(),nn=nA.sub(nB);if(nn.lengthSq()<1e-4)nn.copy(rndDir());nn.normalize();
 pieceImpulse(A,B,wp,nn,0);A.g.position.addScaledVector(nn,.05);B.g.position.addScaledVector(nn,-.05);
 {const mA=Math.max(8,A.left),mB=Math.max(8,B.left),vc=A.vel.clone().multiplyScalar(mA).addScaledVector(B.vel,mB).divideScalar(mA+mB).multiplyScalar(.96);A.vel.lerp(vc,.55);B.vel.lerp(vc,.55)}A.av.multiplyScalar(.75);B.av.multiplyScalar(.75);
 const n=pieceCut(A,wp,3.3)+pieceCut(B,wp,3.3);window.__clash=(window.__clash||0)+1;
 dust(wp,3.5,2);sparks(wp,14,10);if(Math.random()<.4)fxRing(wp,wp.clone().normalize(),5,0xd9cbb0,.4,.3);knockProps(wp,6,14);damageArea(wp,5,80,{player:10,src:'crush'});sfx('crumble',wp);
 gs.shake=Math.max(gs.shake,clamp(1-wp.distanceTo(P.pos)/70,0,1)*.35);samplePiece(A);samplePiece(B)}
function pieceImpact(pc,wp,hit){
 if(hit==='g'&&!pc.frag&&pc.left>50&&!(pc.axis&&pc.ang<.35)){const up0=wp.clone().normalize(),vi=-pc.vel.dot(up0)+(pc.axis?pc.w*pc.rad*.5:0);if(vi>4){fragmentPiece(pc,wp,.45);dust(wp,5,4);fxRing(wp.clone().addScaledVector(up0,.3),up0,pc.rad*1.2,0xd9cbb0,.5,.4);gs.shake=Math.max(gs.shake,clamp(1-wp.distanceTo(P.pos)/70,0,1)*.4);return}}
 const lp=wp.clone().sub(pc.g.position).applyQuaternion(_q.copy(pc.g.quaternion).invert()),up=wp.clone().normalize();let n=0;
 const early=pc.axis&&pc.ang<.35,cutR=pc.frag?(pc.life>8.6?0:1.4):early?3.3:hit==='g'?3:2.6;
 for(let i=0;i<pc.off.length;i++){if(!pc.al[i]||pc.off[i].distanceTo(lp)>cutR)continue;pc.al[i]=0;pc.left--;pc.pm[i].setMatrixAt(pc.pid[i],ZERO);
  if(n++<34){const p=pc.off[i].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);
   chunk(p,pc.vel.clone().multiplyScalar(.35).add(rndDir().multiplyScalar(7)).addScaledVector(up,rnd(3,9)),rnd(.3,.9),pc.cols[i])}}
 pc.ms.instanceMatrix.needsUpdate=pc.mc.instanceMatrix.needsUpdate=true;
 if(hit!=='g'){carve(hit,wp,2.8+Math.min(3,pc.vel.length()*.07),.6,pc.vel.lengthSq()>1?pc.vel.clone().normalize():null);if(Math.random()<.5)sparks(wp,8,8)}
 if(early){const vr=pc.vel.dot(up);if(vr<0)pc.vel.addScaledVector(up,-vr*.62);pc.vel.multiplyScalar(.9)}
 else{const n=hit==='g'?up.clone():pc.g.position.clone().sub(wp).normalize();pieceImpulse(pc,null,wp,n,0);
  if(hit==='g'){const vr=pc.vel.dot(up);if(vr>0)pc.vel.addScaledVector(up,-vr);pc.vel.addScaledVector(pc.vel.clone().addScaledVector(up,-pc.vel.dot(up)),-.45);pc.av.multiplyScalar(.5)}else{pc.vel.multiplyScalar(.85);pc.av.multiplyScalar(.8)}}
 if(Math.random()<.5)dust(wp,3.5,2);if(Math.random()<.3)fxRing(wp,up,5,0xd9cbb0,.45,.3);
 damageArea(wp,5,80,{player:10,src:'crush'});knockProps(wp,6.5,14);sfx('crumble',wp);
 gs.shake=Math.max(gs.shake,clamp(1-wp.distanceTo(P.pos)/70,0,1)*.35);
 samplePiece(pc)}
function pieceShatter(pc){let k=0;for(let i=0;i<pc.off.length;i++){if(!pc.al[i])continue;if(k<80&&Math.random()<.35){k++;const p=pc.off[i].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);chunk(p,rndDir().multiplyScalar(5),rnd(.3,.8),pc.cols[i])}}gs.world.remove(pc.g)}
export {carvePieces,makeFragPiece,makePiece,pieceAt,pieceShatter,shatterHeld,updPieces};
