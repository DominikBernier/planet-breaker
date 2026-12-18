import {RW} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {V3,pick,rnd} from '../core/util.js';
import {DANGER,edgeAt} from '../world/cars.js';
import {solidAt} from '../world/buildings.js';
import {peekSpot} from '../world/decor.js';
import {GR} from '../world/terrain.js';
import {spawnEnemy} from './enemies.js';
// ---------- civilians: they stroll along the pavements of the city streets, and run from anything that looks like trouble
// (the hero close by, fresh destruction, a fight, a wrecked car). They never attack. They appear near the hero and vanish far away.
const MAX=56,MAXIN=30,CITYKINDS=['grid','side','ring','conn'],SIDE=RW/2+1.1;
let spawnT=0;
function updCivilians(dt){
 if(gs.state!=='play'||P.intro||!gs.edges.length)return;
 let n=0,ni=0;for(const e of gs.enemies)if(e.type==='civilian'&&!e.dead){if(e.civ&&e.civ.indoor)ni++;else n++}
 spawnT-=dt;if(spawnT>0)return;spawnT=n+ni<24?.03:.25;
 if(ni<MAXIN&&(n>=MAX||Math.random()<.4)&&spawnIndoor())return;
 if(n>=MAX)return;
 if(gs.busStops&&gs.busStops.length&&Math.random()<.3&&spawnAtStop())return;
 for(let t=0;t<12;t++){const ed=pick(gs.edges);if(!CITYKINDS.includes(ed.kind))continue;const s=rnd(0,ed.len),fwd=Math.random()<.5,[p,tg]=edgeAt(ed,s,fwd);
  const d=p.distanceTo(P.pos);if(d<20||d>95||Math.random()>1.15-d/80)continue;
  const up=p.clone().normalize(),side=Math.random()<.5?1:-1,pos=p.clone().addScaledVector(new V3().crossVectors(tg,up).normalize(),side*SIDE);pos.setLength(GR(pos));
  if(solidAt(pos.clone().setLength(pos.length()+1)))continue;
  const e=spawnEnemy('civilian',pos);e.civ={mode:'walk',edge:ed,s,fwd,side,calm:0,from:null,pause:0};return}}
// people waiting at a bus stop
function spawnAtStop(){const st=pick(gs.busStops),d=st.distanceTo(P.pos);if(d<20||d>95||Math.random()>1.15-d/80)return false;
 const up=st.clone().normalize(),t=new V3(rnd(-1,1),rnd(-1,1),rnd(-1,1));t.addScaledVector(up,-t.dot(up)).normalize();const pos=st.clone().addScaledVector(t,rnd(.4,1.3));pos.setLength(GR(pos));
 for(const o of gs.enemies)if(o.type==='civilian'&&!o.dead&&o.pos.distanceToSquared(pos)<2)return false;
 const e=spawnEnemy('civilian',pos);e.civ={mode:'idle',indoor:false,pause:rnd(0,4),home:pos.clone(),tgt:null,calm:0,from:null,edge:null,s:0,fwd:true,side:1};return true}
// people inside the buildings: at a spot of a room plan (living room, desk, teller window ...)
function spawnIndoor(){for(let t=0;t<16;t++){const b=gs.buildings[Math.floor(Math.random()*gs.buildings.length)];if(!b||b.dead||!b.sp||b.alive<b.total*.75)continue;
  const d=b.O.distanceTo(P.pos);if(d<22||d>100||Math.random()>1.2-d/85)continue;const lp=peekSpot(b);if(!lp)continue;
  const pos=lp.applyQuaternion(b.q).add(b.O);let near=false;for(const o of gs.enemies)if(o.type==='civilian'&&!o.dead&&o.pos.distanceToSquared(pos)<2.5){near=true;break}if(near)continue;
  const e=spawnEnemy('civilian',pos);e.civ={mode:'idle',indoor:true,pause:rnd(0,3),home:pos.clone(),tgt:null,calm:0,from:null,edge:null,s:0,fwd:true,side:1};return true}return false}
// the AI step: fills `want` (the velocity it would like) and returns true if it should be removed
const _d=new V3(),_t=new V3();
function civAI(e,dt,want,up,hp,spd){
 const c=e.civ||(e.civ={mode:'walk',edge:pick(gs.edges),s:0,fwd:true,side:1,calm:0,from:null,pause:0});
 if(e.pos.distanceTo(hp)>150)return true;
 let dz=null,dd=1e9;for(const d of DANGER){const q=d.p.distanceTo(e.pos);if(q<d.r&&q<dd){dd=q;dz=d.p}}
 if(gs.state==='play'&&!P.intro){const q=hp.distanceTo(e.pos);if(q<11&&q<dd){dd=q;dz=hp}}
 if(dz){if(c.mode!=='flee'){c.mode='flee';c.turn=rnd(-.5,.5)}c.calm=0;c.from=dz.clone()}
 if(c.mode==='flee'){c.calm+=dt;
  if(c.from){_d.copy(e.pos).sub(c.from);_d.addScaledVector(up,-_d.dot(up));if(_d.lengthSq()<1e-4)_d.set(rnd(-1,1),0,rnd(-1,1));_d.normalize();_t.crossVectors(_d,up);_d.addScaledVector(_t,c.turn)}
  want.copy(_d).multiplyScalar(spd*2.2);
  if(c.calm>3.5){ // calmed down: walk to the nearest pavement and carry on
   let best=null,bd=1e9;for(const ed of gs.edges){if(!CITYKINDS.includes(ed.kind))continue;for(let i=0;i<ed.wp.length;i++){const q=ed.wp[i].distanceToSquared(e.pos);if(q<bd){bd=q;best=[ed,i]}}}
   if(best&&bd<60*60){c.edge=best[0];c.s=best[0].cum[best[1]];c.fwd=Math.random()<.5;if(!c.fwd)c.s=best[0].len-c.s;c.mode='walk';c.indoor=false;c.pause=0}else c.calm=0}
  return false}
 if(c.mode==='idle'){if(c.pause>0){c.pause-=dt;want.set(0,0,0);return false}
  if(!c.tgt||e.pos.distanceTo(c.tgt)<.4){_d.set(rnd(-1,1),rnd(-1,1),rnd(-1,1));_d.addScaledVector(up,-_d.dot(up)).normalize();c.tgt=c.home.clone().addScaledVector(_d,rnd(.3,1.8));c.pause=rnd(1.5,6)}
  _d.copy(c.tgt).sub(e.pos);_d.addScaledVector(up,-_d.dot(up));const dl=_d.length();if(dl>.25)want.copy(_d).multiplyScalar(Math.min(spd*.45,dl)/dl);return false}
 // walking: follow the pavement beside the edge
 if(c.pause>0){c.pause-=dt;want.set(0,0,0);return false}
 const[p,tg]=edgeAt(c.edge,c.s,c.fwd),side=_t.crossVectors(tg,p.clone().normalize()).normalize();
 const tgt=p.clone().addScaledVector(side,c.side*SIDE);_d.copy(tgt).sub(e.pos);_d.addScaledVector(up,-_d.dot(up));const dl=_d.length();
 if(dl<2.6)c.s+=spd*.95*dt;else if(dl>14){c.s=Math.max(0,c.s)}
 if(dl>.3)want.copy(_d).multiplyScalar(spd/dl);
 if(c.s>=c.edge.len){const nd=gs.nodes[c.fwd?c.edge.b:c.edge.a],ni=gs.nodes.indexOf(nd),opts=nd.e.filter(x=>x!==c.edge&&CITYKINDS.includes(x.kind)).map(x=>({x,f:x.a===ni}));
  c.s-=c.edge.len;if(opts.length){const o=pick(opts);c.edge=o.x;c.fwd=o.f}else{c.fwd=!c.fwd;c.s=0}if(Math.random()<.2)c.pause=rnd(1,3.5)}
 return false}
export {civAI,updCivilians};
