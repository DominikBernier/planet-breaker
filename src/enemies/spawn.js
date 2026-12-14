import {R,S} from '../core/constants.js';
import {P,gs} from '../core/state.js';
import {$,V3,clamp,perp,pick,ri,rnd} from '../core/util.js';
import {spawnEnemy} from './enemies.js';
import {spawnJet} from './jets.js';
import {THREE} from '../lib/three.js';
import {toast,updateObj} from '../ui/hud.js';
import {idx,solidAt,toWorld} from '../world/buildings.js';
import {GR,terrCand,terrainMeshes} from '../world/terrain.js';


// ---------- spawning: soldier squads, rooftop snipers, the Rival
function spawnPoint(dmin,dmax){const up=P.pos.clone().normalize();
 for(let t=0;t<30;t++){const ax=perp(up).applyAxisAngle(up,rnd(0,6.28)),d=up.clone().applyAxisAngle(ax,rnd(dmin,dmax)/R);
  const g=GR(d);if(!solidAt(d.clone().multiplyScalar(g+1))&&!solidAt(d.clone().multiplyScalar(g+2.5)))return d.multiplyScalar(g)}return null}
function spawnSquad(){const lms=gs.LMS.filter(L=>L.b&&!L.b.dead);let anchor=null,base=null;
 if(lms.length&&Math.random()<.5){anchor=pick(lms);const ax=perp(anchor.q.clone().normalize()).applyAxisAngle(anchor.q.clone().normalize(),rnd(0,6.28)),u=anchor.q.clone().normalize();base=u.applyAxisAngle(ax,(anchor.r+6)/R).multiplyScalar(R)}else base=spawnPoint(38,58);if(!base)return;const up=base.clone().normalize(),n=ri(4,6),pu=P.pos.clone().normalize(),rel=base.clone().sub(P.pos);rel.addScaledVector(pu,-rel.dot(pu));
 const ref=perp(pu),a0=Math.atan2(rel.dot(new V3().crossVectors(pu,ref)),rel.dot(ref)),sq={ang:a0,r:rnd(24,34),w:rnd(.05,.12)*(Math.random()<.5?1:-1),t:-1,anchor,ar:anchor?anchor.r+rnd(3,9):0,aa:rnd(0,6.28)};
 for(let i=0;i<n;i++){const ax=perp(up).applyAxisAngle(up,rnd(0,6.28)),p=up.clone().applyAxisAngle(ax,rnd(0,3.5)/R);p.multiplyScalar(GR(p));if(!solidAt(p.clone().setLength(R+1))){const e=spawnEnemy('soldier',p);e.sq=sq;e.off=new THREE.Vector2(rnd(-3.2,3.2),rnd(-3.2,3.2));e.cd=1+i*.45}}}
function placeSniper(){const cand=gs.buildings.filter(b=>!b.dead&&!b.sniper&&b.ny>=18&&b.mid.distanceTo(P.pos)<100&&b.mid.distanceTo(P.pos)>22);if(!cand.length)return;
 const b=pick(cand),n=ri(2,3),spots=[[.5,.5],[.2,.2],[.8,.8],[.2,.8],[.8,.2]].sort(()=>Math.random()-.5).slice(0,n);let k0=0;
 for(const[fx,fz]of spots){const i=clamp(Math.round(fx*(b.nx-1)),1,b.nx-2),k=clamp(Math.round(fz*(b.nz-1)),1,b.nz-2);let j=b.ny-1;while(j>=0&&!b.occ[idx(b,i,j,k)])j--;if(j<4)continue;
  const e=spawnEnemy('sniper',toWorld(b,new V3((i-(b.nx-1)/2)*S,(j+1)*S,(k-(b.nz-1)/2)*S),new V3()));e.b=b;e.ci=idx(b,i,j,k);b.sniper=e;e.charge=-rnd(.5,1)-k0*1.1;k0++}}
function spawnBoss(){for(const m of terrainMeshes)terrCand(m,P.pos,.01);const p=(spawnPoint(38,50)||P.pos.clone().applyAxisAngle(perp(P.pos.clone().normalize()),.4)).clone();p.setLength(p.length()+8);gs.boss=spawnEnemy('rival',p);
 Object.assign(gs.boss,{st:'hover',t:0,orb:rnd(0,6),ramT:3,ballT:7,beamT:12,punchT:5,close:0,icd:0,A:{},hitP:0});
 $('bossname').textContent='The Rival';$('bossbar').style.display='block';toast('The Rival has arrived','Wear his health down to daze him, then grab him');updateObj()}

// spawn timers: squads, tanks, snipers and jets keep coming
function updSpawns(dt){
 if(gs.clearT>0||gs.bossDone)return;
 const cnt=t=>gs.enemies.filter(e=>e.type===t&&!e.ko).length;
 gs.squadT-=dt;gs.tankT-=dt;gs.sniperT-=dt;gs.armorT-=dt;
 gs.jetT-=dt;if(gs.jetT<=0){if(cnt('jet')<2)spawnJet();gs.jetT=rnd(40,60)}
 if(gs.armorT<=0){if(cnt('armor')<2){const p=spawnPoint(70,100);if(p)spawnEnemy('armor',p)}gs.armorT=rnd(35,50)}
 if(gs.squadT<=0){if(cnt('soldier')<32){spawnSquad();if(Math.random()<.35)setTimeout(()=>{if(gs.state==='play')spawnSquad()},2500)}gs.squadT=rnd(7,11)}
 if(gs.tankT<=0){if(cnt('tank')<2){const p=spawnPoint(30,45);if(p)spawnEnemy('tank',p)}gs.tankT=rnd(22,32)}
 if(gs.sniperT<=0){if(cnt('sniper')<6)placeSniper();gs.sniperT=rnd(12,18)}}
export {placeSniper,spawnBoss,spawnPoint,spawnSquad,updSpawns};
