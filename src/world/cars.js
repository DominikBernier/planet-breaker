import {sfx} from '../audio/sound.js';
import {BOXG,CARC,G,WHEEL,cmat} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,basis,clamp,pick,rnd} from '../core/util.js';
import {damageArea} from '../enemies/enemies.js';
import {burst,dust} from '../fx/debris.js';
import {fxSphere} from '../fx/effects.js';
import {THREE} from '../lib/three.js';
import {sparks,starFlash} from '../render/look.js';
import {solidAt} from './buildings.js';
import {pieceAt} from './pieces.js';
import {knockProps} from './props.js';
import {GR,hAt} from './terrain.js';
// ---------- cars: placed once at load, they drive the road graph and turn at junctions
function makeCar(){const g=new THREE.Group(),col=pick(CARC),body=new THREE.Mesh(BOXG,cmat(col)),cab=new THREE.Mesh(BOXG,cmat(0x2a3240));
 body.scale.set(1.8,.7,3.8);body.position.y=.65;cab.scale.set(1.6,.6,2);cab.position.set(0,1.25,.25);g.add(body,cab);
 for(const x of[-.85,.85])for(const z of[-1.2,1.2]){const w=new THREE.Mesh(WHEEL,cmat(0x141414));w.rotation.z=Math.PI/2;w.position.set(x,.36,z);g.add(w)}
 gs.world.add(g);const e=pick(gs.edges),c={g,col,dead:false,fly:false,held:false,thrown:false,vel:new V3(),spin:new V3(),t:0,e,fwd:Math.random()<.5,s:rnd(0,e.len),spd:rnd(7,11)};gs.cars.push(c);placeCar(c)}
function edgeAt(e,s,fwd){s=clamp(s,0,e.len);if(!fwd)s=e.len-s;let i=1;while(i<e.cum.length-1&&e.cum[i]<s)i++;
 const a=e.wp[i-1],b=e.wp[i],l=e.cum[i]-e.cum[i-1]||1,t=(s-e.cum[i-1])/l,tg=b.clone().sub(a).normalize();if(!fwd)tg.negate();return[a.clone().lerp(b,t),tg]}
const _cq=new Q4();
function placeCar(c,dt){const[p,tg]=edgeAt(c.e,c.s,c.fwd),up=p.clone().normalize(),pos=p.clone().addScaledVector(tg.clone().cross(up).normalize(),1.8);pos.setLength(GR(pos));
 basis(up,tg,_cq);
 if(!dt){c.g.position.copy(pos);c.g.quaternion.copy(_cq);return}  // corners are eased so lane changes at junctions don't pop
 c.g.position.lerp(pos,1-Math.exp(-9*dt));c.g.quaternion.slerp(_cq,1-Math.exp(-7*dt))}
// cars: flee from fresh destruction and from the hero, turn around before wrecked road, and pick routes that are still intact
const DANGER=[];
function addDanger(p,r){for(const d of DANGER)if(d.p.distanceToSquared(p)<64){d.t=7;d.r=Math.max(d.r,r);return}DANGER.push({p:p.clone(),r,t:7});if(DANGER.length>40)DANGER.shift()}
function roadBad(e,s,fwd){s=clamp(s,0,e.len);const[p]=edgeAt(e,s,fwd);if(hAt(p)<-.7)return true;const q=p.clone().setLength(GR(p)+1);return solidAt(q)||pieceAt(q)}
function carUturn(c){c.fwd=!c.fwd;c.s=Math.max(0,c.e.len-c.s);c.ut=1.2}
function updCars(dt){for(let i=DANGER.length-1;i>=0;i--){DANGER[i].t-=dt;if(DANGER[i].t<=0)DANGER.splice(i,1)}
 for(const c of gs.cars){if(c.held||c.thrown||c.grabbed||c.dead)continue;
 if(c.fly){c.t+=dt;const up=c.g.position.clone().normalize();c.vel.addScaledVector(up,-G*dt);c.g.position.addScaledVector(c.vel,dt);
  c.g.rotation.x+=c.spin.x*dt;c.g.rotation.z+=c.spin.z*dt;if(c.t>.2&&(c.g.position.length()<GR(c.g.position)+.4||solidAt(c.g.position))||c.t>5)explodeCar(c);continue}
 const cp=c.g.position;c.ut=(c.ut||0)-dt;c.pan=Math.max(0,(c.pan||0)-dt);
 let dz=null,dd=1e9;for(const d of DANGER){const q=d.p.distanceTo(cp);if(q<d.r&&q<dd){dd=q;dz=d.p}}
 if(gs.state==='play'&&!P.intro){const q=P.pos.distanceTo(cp);if(q<16&&q<dd){dd=q;dz=P.pos}}
 if(dz){c.pan=3.5;c.park=false;const[,tg]=edgeAt(c.e,c.s,c.fwd);if(c.ut<=0&&tg.dot(dz.clone().sub(cp))>0)carUturn(c)}
 if((c.chk=(c.chk||0)-dt)<=0){c.chk=c.park?.6:.15; // look down the road
  const ahead=roadBad(c.e,c.s+5,c.fwd)||roadBad(c.e,c.s+10,c.fwd),here=roadBad(c.e,c.s,c.fwd);
  if(here&&hAt(cp)<-1.2){c.park=true} // stuck in a crater: abandoned
  else if(ahead){if(c.ut<=0&&!(roadBad(c.e,c.e.len-c.s+5,!c.fwd)||roadBad(c.e,c.e.len-c.s+10,!c.fwd))){carUturn(c);c.park=false}else c.park=true}
  else if(c.park&&!here)c.park=false}
 const spd=c.park?0:c.spd*(c.pan>0?2.3:1);c.s+=spd*dt;
 if(c.s>=c.e.len){const nd=gs.nodes[c.fwd?c.e.b:c.e.a],ni=gs.nodes.indexOf(nd);
  let opts=nd.e.filter(x=>x!==c.e).map(x=>({x,f:x.a===ni})).filter(o=>!(roadBad(o.x,1,o.f)||roadBad(o.x,5,o.f)||roadBad(o.x,10,o.f)));
  if(dz&&opts.length>1){opts.sort((A,B)=>{const ta=edgeAt(A.x,6,A.f)[0].distanceTo(dz),tb=edgeAt(B.x,6,B.f)[0].distanceTo(dz);return tb-ta});opts=[opts[0]]}
  c.s-=c.e.len;if(opts.length){const o=pick(opts);c.e=o.x;c.fwd=o.f}else{c.fwd=!c.fwd;c.s=0}}
 placeCar(c,dt)}}
function launchCar(c,dir){if(c.fly||c.dead)return;c.fly=true;c.t=0;const up=c.g.position.clone().normalize();c.vel.copy(dir).multiplyScalar(20).addScaledVector(up,12);c.spin.set(rnd(-6,6),0,rnd(-6,6))}
function explodeCar(c){if(c.dead)return;c.dead=true;c.g.visible=false;const p=c.g.position.clone();sparks(p,30,18,[0xffb36b,0xfff1a8,0xff6a3c]);starFlash(p,7,0xffa060,.2);knockProps(p,8,18);
 burst(p,c.col,10,.6,9);burst(p,0xff8a3c,6,.5,8);dust(p,3,3,0x4a4440);sfx('boom',p);fxSphere(p,4,0xff8a3c,.35,.6);damageArea(p,5,60,{player:12});gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/40,0,1)*.4)}
export {DANGER,addDanger,explodeCar,launchCar,makeCar,updCars};
