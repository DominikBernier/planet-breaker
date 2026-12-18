import {sfx} from '../audio/sound.js';
import {CARC,G} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,basis,clamp,pick,rnd} from '../core/util.js';
import {damageArea} from '../enemies/enemies.js';
import {burst,dust} from '../fx/debris.js';
import {fxSphere} from '../fx/effects.js';
import {THREE} from '../lib/three.js';
import {sparks,starFlash} from '../render/look.js';
import {makeCarView} from '../views/car.js';
import {solidAt} from './buildings.js';
import {pieceAt} from './pieces.js';
import {knockProps} from './props.js';
import {GR,hAt} from './terrain.js';
// ---------- cars: placed once at load, they drive the road graph and turn at junctions
// a car is data: pos, q (orientation) and rot (the same orientation as angles, which a flying car spins);
// its mesh is c.view (views/car.js), synced after it moves
const CARKINDS=[['sedan',30],['hatch',20],['suv',18],['pickup',8],['van',8],['taxi',8],['sports',5]],CARCOL=[...CARC,0x9aa0b4,0x7a1f2a,0x1f3a6a,0xb8b4a8,0x20404a];
function makeCar(forced){let r=Math.random()*99,kind=forced||'sedan';if(!forced)for(const[k,w]of CARKINDS){r-=w;if(r<=0){kind=k;break}}const col=kind==='taxi'?0xf5c518:pick(CARCOL),view=makeCarView(col,kind);const pool=kind==='bus'?gs.edges.filter(x=>x.kind==='grid'&&x.len>25):gs.edges;if(!pool.length)return;const e=pick(pool),c={kind,view,pos:new V3(),q:new Q4(),rot:new THREE.Euler(),col,dead:false,fly:false,held:false,thrown:false,vel:new V3(),spin:new V3(),t:0,e,fwd:Math.random()<.5,s:rnd(0,e.len),spd:kind==='bus'?rnd(5.5,7.5):rnd(7,11),occ:view.occ||0,wait:0,cool:0};gs.cars.push(c);placeCar(c);view.sync(c)}
function edgeAt(e,s,fwd){s=clamp(s,0,e.len);if(!fwd)s=e.len-s;let i=1;while(i<e.cum.length-1&&e.cum[i]<s)i++;
 const a=e.wp[i-1],b=e.wp[i],l=e.cum[i]-e.cum[i-1]||1,t=(s-e.cum[i-1])/l,tg=b.clone().sub(a).normalize();if(!fwd)tg.negate();return[a.clone().lerp(b,t),tg]}
const _cq=new Q4();
function placeCar(c,dt){const[p,tg]=edgeAt(c.e,c.s,c.fwd),up=p.clone().normalize(),pos=p.clone().addScaledVector(tg.clone().cross(up).normalize(),1.8);pos.setLength(GR(pos));
 basis(up,tg,_cq);
 if(!dt){c.pos.copy(pos);c.q.copy(_cq)}else{c.pos.lerp(pos,1-Math.exp(-9*dt));c.q.slerp(_cq,1-Math.exp(-7*dt))} // corners are eased so lane changes at junctions don't pop
 c.rot.setFromQuaternion(c.q)}
// cars: flee from fresh destruction and from the hero, turn around before wrecked road, and pick routes that are still intact
const DANGER=[];
function addDanger(p,r){for(const d of DANGER)if(d.p.distanceToSquared(p)<64){d.t=7;d.r=Math.max(d.r,r);return}DANGER.push({p:p.clone(),r,t:7});if(DANGER.length>40)DANGER.shift()}
function roadBad(e,s,fwd){s=clamp(s,0,e.len);const[p]=edgeAt(e,s,fwd);if(hAt(p)<-.7)return true;const q=p.clone().setLength(GR(p)+1);return solidAt(q)||pieceAt(q)}
function carUturn(c){c.fwd=!c.fwd;c.s=Math.max(0,c.e.len-c.s);c.ut=1.2}
function updCars(dt){for(let i=DANGER.length-1;i>=0;i--){DANGER[i].t-=dt;if(DANGER[i].t<=0)DANGER.splice(i,1)}
 for(const c of gs.cars){if(c.held||c.thrown||c.grabbed||c.dead)continue;updCar(c,dt);c.view.sync(c)}}
function updCar(c,dt){
 if(c.fly){c.t+=dt;const up=c.pos.clone().normalize();c.vel.addScaledVector(up,-G*dt);c.pos.addScaledVector(c.vel,dt);
  c.rot.x+=c.spin.x*dt;c.rot.z+=c.spin.z*dt;c.q.setFromEuler(c.rot);if(c.t>.2&&(c.pos.length()<GR(c.pos)+.4||solidAt(c.pos))||c.t>5)explodeCar(c);return}
 const cp=c.pos;c.ut=(c.ut||0)-dt;c.pan=Math.max(0,(c.pan||0)-dt);
 let dz=null,dd=1e9;for(const d of DANGER){const q=d.p.distanceTo(cp);if(q<d.r&&q<dd){dd=q;dz=d.p}}
 if(gs.state==='play'&&!P.intro){const q=P.pos.distanceTo(cp);if(q<16&&q<dd){dd=q;dz=P.pos}}
 if(dz){c.pan=3.5;c.park=false;const[,tg]=edgeAt(c.e,c.s,c.fwd);if(c.ut<=0&&tg.dot(dz.clone().sub(cp))>0)carUturn(c)}
 if((c.chk=(c.chk||0)-dt)<=0){c.chk=c.park?.6:.15; // look down the road
  const ahead=roadBad(c.e,c.s+5,c.fwd)||roadBad(c.e,c.s+10,c.fwd),here=roadBad(c.e,c.s,c.fwd);
  if(here&&hAt(cp)<-1.2){c.park=true} // stuck in a crater: abandoned
  else if(ahead){if(c.ut<=0&&!(roadBad(c.e,c.e.len-c.s+5,!c.fwd)||roadBad(c.e,c.e.len-c.s+10,!c.fwd))){carUturn(c);c.park=false}else c.park=true}
  else if(c.park&&!here)c.park=false}
 // buses pull up at the bus stops they pass and wait a few seconds
 if(c.kind==='bus'&&gs.busStops){c.cool-=dt;if(c.wait>0)c.wait-=dt;else if(c.cool<=0&&c.pan<=0){for(const st of gs.busStops)if(st.distanceToSquared(cp)<4.6*4.6){c.wait=rnd(3,5);c.cool=14;break}}}
 const spd=c.park||c.wait>0?0:c.spd*(c.pan>0?2.3:1);c.s+=spd*dt;
 if(c.s>=c.e.len){const nd=gs.nodes[c.fwd?c.e.b:c.e.a],ni=gs.nodes.indexOf(nd);
  let opts=nd.e.filter(x=>x!==c.e).map(x=>({x,f:x.a===ni})).filter(o=>!(roadBad(o.x,1,o.f)||roadBad(o.x,5,o.f)||roadBad(o.x,10,o.f)));
  if(dz&&opts.length>1){opts.sort((A,B)=>{const ta=edgeAt(A.x,6,A.f)[0].distanceTo(dz),tb=edgeAt(B.x,6,B.f)[0].distanceTo(dz);return tb-ta});opts=[opts[0]]}
  c.s-=c.e.len;if(opts.length){const o=pick(opts);c.e=o.x;c.fwd=o.f}else{c.fwd=!c.fwd;c.s=0}}
 placeCar(c,dt)}
// cars being grabbed, held or thrown: grab.js moves their meshes for now, so copy that back into the data
function launchCar(c,dir){if(c.fly||c.dead)return;c.fly=true;c.t=0;const up=c.pos.clone().normalize();c.vel.copy(dir).multiplyScalar(20).addScaledVector(up,12);c.spin.set(rnd(-6,6),0,rnd(-6,6))}
function explodeCar(c){if(c.dead)return;c.dead=true;addDanger(c.pos,32);c.view.hide();const p=c.pos.clone();sparks(p,30,18,[0xffb36b,0xfff1a8,0xff6a3c]);starFlash(p,7,0xffa060,.2);knockProps(p,8,18);
 burst(p,c.col,10,.6,9);if(c.occ)burst(p,0xc0334a,Math.min(14,c.occ*2+2),.28,10);burst(p,0xff8a3c,6,.5,8);dust(p,3,3,0x4a4440);sfx('boom',p);fxSphere(p,4,0xff8a3c,.35,.6);damageArea(p,c.kind==='bus'?8:5,60,{player:12});gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/40,0,1)*.4)}
export {DANGER,addDanger,edgeAt,explodeCar,launchCar,makeCar,updCars};
