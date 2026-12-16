import {sfx} from '../audio/sound.js';
import {R,SZ} from '../core/constants.js';
import {P,gs,items,stats} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {Q4,V3,clamp,damp,pick,rnd} from '../core/util.js';
import {capDist,damageArea,damageEnemy} from '../enemies/enemies.js';
import {fireBlast,jetShatter} from '../enemies/jets.js';
import {rivalArmored,rivalKnock} from '../enemies/rival.js';
import {chunk,dust} from '../fx/debris.js';
import {fxRing} from '../fx/effects.js';
import {bigHeld,groundBlast,heldBlast} from './grab.js';
import {land,meteorStrike} from './player.js';
import {impactFrame,sparks,starFlash} from '../render/look.js';
import {carveAll,collide} from '../world/buildings.js';
import {explodeCar,launchCar} from '../world/cars.js';
import {carvePieces} from '../world/pieces.js';
import {knockProps} from '../world/props.js';
import {GR,furrowAt} from '../world/terrain.js';
import {crater,trench,waterDepth} from '../world/water.js';
// ---------- flight by momentum: speed builds up while you steer, carries on when you let go, and is the weapon.
// P.spdK is speed against the full stage 4 speed (0..1) and P.stage the speed stage (0..4) that everything else reads: how much a
// building or an enemy suffers (here), the wind and fire around the hero (views/flight-aura.js), camera and sound.
// Speed is also what he pays with: every hit costs a share of it (spend), so a new run gets one good hit per charge.
// Numbers: TUNE.flight, TUNE.dash, TUNE.impact, TUNE.cost. Run upgrades multiply them through `stats` (core/state.js).

// how thick the air is: 1 up to 80 m above the surface, 0 from 170 m. No air means no wind, no fire and no wind noise
const airAt=p=>{const k=clamp((170-(p.length()-R))/90,0,1);return k*k*(3-2*k)};
const dashMax=()=>TUNE.dash.charges+stats.dashes;
const spend=k=>{P.vel.multiplyScalar(1-clamp(TUNE.cost[k]*stats.flyCost,0,.95))};
const maxSpeed=()=>TUNE.flight.maxSpeed*stats.flyMax*(1+.05*items.boots);
// thin air: higher top speed and acceleration with altitude, so space is within reach
const altMul=()=>1+clamp((P.pos.length()-R-40)/90,0,2.5);

const _q=new Q4(),_ax=new V3();
// velocity for one tick. w: where the player steers (length 0..1). back: he is backing away, no top speed in reverse
// Up to cruise speed he goes where he is told right away, in any direction. Above it momentum takes over (grip 1 -> 0).
function flyVelocity(dt,w,back){
 const F=TUNE.flight,am=altMul(),cap=maxSpeed()*am,mag=w.length(),cr=F.cruise*am;let sp=P.vel.length();
 const g=clamp((sp/cr-1)/.6,0,1),grip=1-g*g*(3-2*g);
 P.boostT=Math.max(0,P.boostT-dt);P.turn=0;
 if(gs.grab||P.ab){P.vel.multiplyScalar(Math.exp(-(gs.grab?8:2.5)*dt));return}
 if(mag<.05){ // nothing pressed: glide, slowly losing speed
  P.vel.setLength(Math.max(0,sp*Math.exp(-(F.coast+(F.handling-F.coast)*grip*(1-P.lunge))*dt)-4*dt));return}
 const d=w.clone().divideScalar(mag);
 const top=cap*mag*(back?.3:1),push=F.accel*stats.flyAccel*am*(P.boostT>0?TUNE.dash.boostAccel:1),e=1-Math.exp(-F.handling*dt),al=P.vel.dot(d);
 // cruise handling: sideways speed fades, speed along d is pulled up to cruise and then keeps building
 const near=P.vel.clone().addScaledVector(d,-al).multiplyScalar(1-e).addScaledVector(d,al<top?Math.min(Math.max(top,al),al+Math.max((cr*mag-al)*e,push*dt*clamp(al/cr,0,1))):al);
 if(grip>=1||sp<.01){P.vel.copy(near);return}
 const v=P.vel.clone().divideScalar(sp),dot=clamp(v.dot(d),-1,1),k=clamp(sp/cap,0,1);
 if(dot<-.35){P.vel.addScaledVector(v,-Math.min(sp,F.brake*dt)).addScaledVector(d,F.accel*dt).lerp(near,grip);return} // pulling back: brake
 const ang=Math.acos(dot),turn=Math.min(ang,(F.turn+(F.turnMax-F.turn)*Math.sqrt(k))*dt);
 if(ang>1e-4){_ax.crossVectors(v,d);if(_ax.lengthSq()>1e-8){v.applyAxisAngle(_ax.normalize(),turn);P.turn=_ax.dot(P.pos.clone().normalize())*Math.min(1,ang*1.6)*k}}
 const want=top,acc=push*(1-.6*k*k)*Math.max(0,dot);
 sp=sp<want?Math.min(want,sp+acc*dt):want+(sp-want)*Math.exp(-1.2*dt);
 sp*=Math.exp(-F.turnLoss*Math.sin(ang)*dt); // hard turns cost some speed
 P.vel.copy(v.multiplyScalar(sp)).lerp(near,grip)}
// following the curve of the planet: level flight stays level
function carryRound(up0){_q.setFromUnitVectors(up0,_ax.copy(P.pos).normalize());P.vel.applyQuaternion(_q)}

// a dash charge in the air: a kick of speed toward d, then faster acceleration for a moment
function flyBoost(d){const D=TUNE.dash,sp=P.vel.length(),keep=sp>1?sp*Math.max(0,(1+P.vel.dot(d)/sp)/2):0;
 P.vel.copy(d).multiplyScalar(Math.max(sp*.2,Math.min(Math.max(sp,maxSpeed()*TUNE.flight.over*altMul()),keep+D.boost)));P.boostT=Math.min(D.boostTime*2.5,P.boostT+D.boostTime)}
// dash charges refill one at a time
function updCharges(dt){const n=dashMax();if(P.charges>=n){P.charges=n;P.chargeT=0;return}
 P.chargeT+=dt*stats.dashRate/TUNE.dash.recharge;if(P.chargeT>=1){P.chargeT=0;P.charges++;sfx('pickup',null,.18)}}

// speed stage, with a little hysteresis so it does not flicker at a threshold
function updStage(on){const F=TUNE.flight,sp=on?P.vel.length():0,v=sp/altMul();P.spdK=clamp(v/(F.at4*1.07),0,1); // thin air carries him faster without making him stronger
 const at=[0,F.at1,F.at2,F.at3,F.at4];let s=P.stage;while(s<4&&v>=at[s+1])s++;while(s>0&&v<at[s]*.92)s--;P.stage=s;
 if(on&&sp>6)P.dashDir.copy(P.vel).divideScalar(sp)}

// flying into things: the faster, the bigger the hole, the harder the hit and the less it slows you down
function flightSmash(up){const st=Math.max(1,P.stage),I=TUNE.impact['s'+st],pw=stats.impact,d=P.dashDir.clone(),r=I.radius*Math.sqrt(pw),dmg=I.dmg*pw;
 const c=P.pos.clone().addScaledVector(up,1.2*SZ).addScaledVector(d,.9);
 const N=new V3();if(st===1)collide(c.clone(),r,N); // which way the wall faces, before it breaks
 const nb=carveAll(c,r,.5,d,1+.3*st),n=nb+carvePieces(c,r+.4,2+st);knockProps(c,r+2+st,12+6*st,d);
 for(const e of gs.enemies)if(!e.ko&&!e.dead&&!e.held&&!e.thrown&&!(gs.T-e.ramAt<.5)&&capDist(e,c)<r){e.ramAt=gs.T;hitEnemy(e,d,c,st,dmg,up)}
 for(const k of gs.cars)if(!k.dead&&!k.held&&!k.thrown&&k.pos.distanceTo(c)<r+1.5){if(st>=3){explodeCar(k);spend('car')}else if(!k.fly){launchCar(k,d);spend('car')}}
 if(!n)return;
 if(bigHeld()){heldBlast(c.clone().addScaledVector(d,1.5),false);P.vel.multiplyScalar(.6);return}
 // too slow to get through: he leaves a dent and is thrown back. Someone who came in faster keeps going, and so does a graze
 if(st>1)P.thruAt=gs.T;else if(nb&&gs.T-P.thruAt<.8)P.thruAt=gs.T;else if(nb&&N.normalize().dot(d)<-.4){wallBounce(c,d,N);return}
 if(P.impCd>0)return;
 const fresh=gs.T-(P.smashAt===undefined?-9:P.smashAt)>.8;P.impCd=.14;P.smashAt=gs.T;{const v=P.vel.length();spend('wall');const lo=Math.min(v,TUNE.flight.at1*1.1);if(P.vel.length()<lo)P.vel.setLength(lo)} // never so slow that he gets stuck inside
 sparks(c,14+6*st,14+5*st,null,d);dust(c,2+.5*st,2);gs.shake=Math.max(gs.shake,.18+.1*st);
 if(st<4){impactFrame(c,0);starFlash(c,r*2.2,0xffffff,.14);sfx(st>=3?'heavy':'hit',null,.8);if(fresh)gs.hitstop=Math.max(gs.hitstop,.02+.015*st);return}
 // top speed: the hero is the bomb
 const b=TUNE.impact.blastRadius*Math.sqrt(pw);carveAll(c,b,.35,d,2);carvePieces(c,b+.5,8);damageArea(c,b+2,TUNE.impact.blastDmg*pw);knockProps(c,b*2,30);
 fireBlast(c,.85,true);dust(c,4,3,0x3a3236);fxRing(c,d,b*2,0xffb36b,.4,.7);starFlash(c,12,0xffc48a,.2);impactFrame(c,fresh?1:0);if(fresh)gs.hitstop=Math.max(gs.hitstop,.07)}
function wallBounce(c,d,N){const B=TUNE.impact.bounce,h=c.clone().addScaledVector(d,.8);
 carveAll(h,B.radius,.7,d,1.8);carvePieces(h,B.radius+.4,5);knockProps(c,B.radius+4,20,d);
 P.vel.copy(N).addScaledVector(d,-1).setLength(B.speed);P.dashDir.copy(P.vel).normalize();P.bncT=B.time;P.dashT=0;P.dashBuf=0;P.lunge=0;P.boostT=0;P.impCd=.14;P.smashAt=gs.T;
 sparks(c,30,20,null,d);dust(h,3.5,4);fxRing(c.clone(),d,6,0xffffff,.3,.7);starFlash(c,6,0xffffff,.16);impactFrame(c,0);gs.shake=Math.max(gs.shake,.45);gs.hitstop=Math.max(gs.hitstop,.06);sfx('heavy',null,.7);sfx('crumble',null,.8)}
function hitEnemy(e,d,c,st,dmg,up){const big=e.type==='rival'||e.type==='boss',heavy=big||e.type==='tank'||e.type==='armor';
 sparks(c,12+5*st,14+4*st,null,d);sfx(st>=3||heavy?'heavy':'hit',null,.8);gs.shake=Math.max(gs.shake,.15+.08*st);impactFrame(c,0);
 const v0=P.vel.length();spend(big?'boss':TUNE.cost[e.type]?e.type:'soldier');
 if(e.type==='jet'){e.lastHit=c.clone();if(e.hp<=dmg)jetShatter(e,d.clone(),c);else damageEnemy(e,dmg,d,c);return}
 if(e.type==='rival'&&rivalArmored(e)){rivalKnock(e,d,c);P.vel.multiplyScalar(.6);return} // wound up for an attack: you bounce off
 if(!big&&st<TUNE.impact.killStage){ // not fast enough to kill: send them flying back, hurt but alive
  damageEnemy(e,Math.min(dmg*.2,Math.max(0,e.hp-1)),null,c);const v=v0*TUNE.impact.shove*(heavy?.45:1);
  e.vel.copy(d).addScaledVector(up,-d.dot(up)).multiplyScalar(8+v).addScaledVector(up,heavy?3:7);e.stag=heavy?.7:1.3;e.cd=Math.max(e.cd,1.2);if(e.type==='sniper'&&e.charge>0)e.charge=-1;return}
 damageEnemy(e,big?dmg*TUNE.impact.bossMul:dmg,d,c);if(e.dead||e.ko)return;
 if(e.type==='rival'){if(st>=3)rivalKnock(e,d,c,.5+.15*st);else{e.vel.addScaledVector(d,14);if(e.st==='hover'){e.st='recover';e.t=0}}return}
 e.vel.addScaledVector(d,heavy?5:13).addScaledVector(up,heavy?1:5);e.stag=heavy?.4:.8;e.cd=Math.max(e.cd,.9);if(e.type==='sniper'&&e.charge>0)e.charge=-1}

// low and fast: the hero ploughs a trench along his path and throws the dirt out to both sides
function digTrench(up){const D=TUNE.dig,k=clamp((P.spdK-D.from)/Math.max(.05,.95-D.from),0,1);
 const h=P.pos.length()-GR(P.pos)+furrowAt(P.pos),reach=D.reach*(.45+.55*k),lo=clamp(1.3*(1-h/reach),0,1); // height over the ground as it was before digging
 if(k<=0||lo<=0||waterDepth(P.pos)>.3){P.dig=null;return}
 const d=P.vel.clone().addScaledVector(up,-P.vel.dot(up));if(d.lengthSq()<1)return;d.normalize();
 if(!P.dig)P.dig=P.pos.clone().addScaledVector(d,-1);else if(P.dig.distanceToSquared(P.pos)<5)return;
 const w=(2.3+(D.width-2.3)*k)*(.75+.25*lo)*Math.sqrt(stats.impact),dep=(.6+(D.depth-.6)*k)*lo,side=new V3().crossVectors(d,up);
 trench(P.dig,P.pos.clone().addScaledVector(d,w*.9),w,dep);P.dig.copy(P.pos); // a little ahead too, so he flies in the trench and not into its end
 const g=P.pos.clone().setLength(GR(P.pos)+dep*.6);knockProps(g,w*2,10+10*k,d);
 for(const s of[-1,1]){for(let i=0;i<2+5*k;i++)chunk(g.clone().addScaledVector(side,s*w*rnd(.5,1)).addScaledVector(d,rnd(-1,2)),side.clone().multiplyScalar(s*rnd(4,9)*(.6+k)).addScaledVector(up,rnd(5,12)*(.6+.6*k)).addScaledVector(d,rnd(4,12)),rnd(.25,.6)*(.7+.8*k),pick(DIRT));
  if(Math.random()<.5)dust(g.clone().addScaledVector(side,s*w),1.2+2*k,1,0x6f5f58)}
 gs.shake=Math.max(gs.shake,.06+.14*k*lo);sfx('crumble',null,.25+.5*k*lo)}
const DIRT=[0x6f5f58,0x5a4a48,0x8a7a6a,0x4a3a3c];
// meeting the ground at speed. vIn: velocity along up before contact. Steep and fast is a slam (true = landed);
// shallow just skims along
function flightGround(up,vIn){const st=P.stage,sp=P.dashDir.dot(up);if(st<2||vIn>-12||sp>-.5){
  if(st>=2&&P.impCd<=0){P.impCd=.1;dust(P.pos.clone(),1.2+.4*st,1);sparks(P.pos.clone().addScaledVector(up,.2),6,8,null,up)}return false}
 const p=P.pos.clone().setLength(GR(P.pos));
 if(st===4)meteorStrike(p,.45,false);else if(st===3)groundBlast(p,false);
 else{crater(p,3.6,1.3);carveAll(p,3.5,.6,null,1.4);knockProps(p,9,18);damageArea(p,5,60);dust(p,3,4);sparks(p,30,16);fxRing(p.clone().addScaledVector(up,.3),up,9,0xffffff,.4,.6);impactFrame(p,0);gs.hitstop=Math.max(gs.hitstop,.05);gs.shake=Math.max(gs.shake,.5);sfx('heavy',p)}
 P.vel.copy(up).multiplyScalar(7);P.boostT=0;P.dashT=0;land(up);updStage(false);return true}
// lean into turns
function updBank(dt){P.bank=damp(P.bank,P.fly&&!P.rag?clamp(P.turn*1.5,-.9,.9):0,5,dt);if(!P.fly)P.turn=0}
export {airAt,carryRound,dashMax,digTrench,flightGround,flightSmash,flyBoost,flyVelocity,maxSpeed,updBank,updCharges,updStage};
