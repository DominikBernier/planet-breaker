import {R} from './core/constants.js';
import {camera,scene} from './core/renderer.js';
import {P,dirty,gs,items,keys,setBuild} from './core/state.js';
import {flightStats} from './hero/flight-stats.js';
import {flightPhase} from './hero/flight-phase.js';
import {TUNE} from './core/tuning.js';
import {$,perp} from './core/util.js';
import {updCivilians} from './enemies/civilians.js';
import {damageEnemy,spawnEnemy,updEnemies,updProjs} from './enemies/enemies.js';
import {ragdollEnemy,updRags} from './enemies/enemy-ragdolls.js';
import {GIBS,gore,updGibs} from './enemies/gore.js';
import {jetShatter,spawnJet,updJetAudio} from './enemies/jets.js';
import {novaStart,updNovas} from './enemies/rival.js';
import {placeSniper,spawnBoss,spawnPoint,spawnSquad,updSpawns} from './enemies/spawn.js';
import {dust,updChunks,updDust} from './fx/debris.js';
import {updConverge,updFx} from './fx/effects.js';
import {toonBlast,updToonBlasts} from './fx/toon-blast.js';
import {impactEvents,updShockwaves} from './hero/flight-impact.js';
import {punch,strike} from './hero/combat.js';
import {grabProbe,releaseGrab,ripGround,rivalSlam,startGrab,throwHeld,updHold,updThrown} from './hero/grab.js';
import {dieAt,hurt,showDeath,startDash,updFace,updPlayer} from './hero/player.js';
import {ragdoll} from './hero/ragdoll.js';
import {THREE} from './lib/three.js';
import {updOrbs} from './powers/items.js';
import {ABCD,LZ,abRelease,abStart,laserStart,updAb} from './powers/specials.js';
import {impP,renderFrame,updMotes,updSparks,updStars} from './render/look.js';
import {updWind} from './audio/wind.js';
import {updFlightAura} from './views/flight-aura.js';
import {updSpaceRush} from './views/space-rush.js';
import {updCamera} from './ui/camera.js';
import {hud,overlay,renderItems} from './ui/hud.js';
import {MENU,menuPose} from './ui/title.js';
import {autoCamStep} from './ui/touch.js';
import {SPLATS,TRAILS,updTrails} from './views/fx-models.js';
import {HIP,animHero,cp,hero,placeHero,ret,updAuras,updCape,updGhosts} from './views/hero.js';
import {carveAll,solidAt,structural} from './world/buildings.js';
import {DANGER,updCars} from './world/cars.js';
import {LMDEFS,cityName,makeStruct} from './world/landmarks.js';
import {cinv,cmap} from './world/mapping.js';
import {carvePieces,pieceAt,updPieces} from './world/pieces.js';
import {updProps} from './world/props.js';
import {GR,hAt} from './world/terrain.js';
import {WAT,crater,splash,updDrops,updWater,walist,waterDepth,waterR} from './world/water.js';
import {buildWorld,cities,rivers} from './world/world.js';
import './ui/hud.js';
import './ui/input.js';
import './ui/touch.js';
if(import.meta.env.DEV)import('./ui/tune-panel.js'); // dev-only tuning sliders, toggled with `
if(import.meta.env.DEV)import('./ui/flight-debug.js'); // dev-only flight panel, overlay and velocity arrow, toggled with F2
// the bare imports above load modules for their side effects: hud (menu buttons), input (mouse and keyboard
// listeners), touch (touch controls, only active on touch devices)

function step(dt){
 gs.T+=dt;autoCamStep(dt);gs.yaw+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*2.2*dt;
 updPlayer(dt);updFace(dt);placeHero(dt);updAb(dt);updHold(dt);updThrown(dt);updEnemies(dt);updTrails(dt);updWater(dt);updRags(dt);updGibs(dt);updProjs(dt);updPieces(dt);updShockwaves(dt);
 for(const b of dirty)structural(b);dirty.clear();
 updCars(dt);updCivilians(dt);updProps(dt);updNovas(dt);updConverge(dt);updOrbs(dt);updSpawns(dt);
 if(gs.clearT>0){gs.clearT-=dt;if(gs.clearT<=0){gs.state='clear';if(document.exitPointerLock)document.exitPointerLock();
  overlay('City razed','The Warden is down and stage one is cleared. Keep smashing what is left, or start a fresh run with a new city.','Keep smashing',true)}}
 if(Math.floor(gs.T*2)!==Math.floor((gs.T-dt)*2))$('lv').textContent='Planet 1 · '+cityName();
 if(gs.toastT>0){gs.toastT-=dt;if(gs.toastT<=0)$('toast').classList.remove('on')}}

buildWorld();renderItems();
let last=performance.now();
function loop(now){requestAnimationFrame(loop);const rdt=Math.min(.033,(now-last)/1000);last=now;let dt=rdt;if(gs.hitstop>0){gs.hitstop-=rdt;dt=rdt*.06}
 if(gs.frozen){}else if(gs.state==='play'||gs.state==='dying'){step(dt);if(gs.state==='dying'&&performance.now()-dieAt>2600)showDeath()}else if(gs.state==='start'){gs.T+=dt;P.fly=true;P.vel.set(0,0,0);menuPose()}
 if(gs.state!=='start'&&gs.menuK>0)gs.menuK=Math.max(0,gs.menuK-rdt/1.8);
 if(!gs.frozen&&(gs.state==='play'||gs.state==='start'||gs.state==='dying')){animHero(dt);updCape(dt);updAuras(dt);updGhosts(dt);updFlightAura(dt);updSpaceRush(dt);updFx(dt);updToonBlasts(gs.hitstop>0?rdt*.5:dt); // explosions keep blooming (at half speed) through a hit-stop
 updChunks(dt);updDust(dt);updSparks(dt);updDrops(dt);updJetAudio();updStars(dt);updMotes(dt)}
 updWind();updCamera(rdt);hud();renderFrame(rdt)}
requestAnimationFrame(loop);
window.__pb={R,gs,P,get buildings(){return gs.buildings},get enemies(){return gs.enemies},get pieces(){return gs.pieces},spawnEnemy,spawnPoint,carveAll,items,get state(){return gs.state},get destroyed(){return gs.destroyed},
 setPitch:v=>{gs.pitch=v},setBuild,flightStats,flightPhase,toonBlast,impactEvents,spawnJet,abStart,abRelease,get TRAILS(){return TRAILS},laserStart,get LZ(){return LZ},dust,ABCD,gore,GIBS,SPLATS,damageEnemy,jetShatter,WAT,waterR,waterDepth,animHero,get cars(){return gs.cars},DANGER,get edges(){return gs.edges},get walist(){return walist},splash,strike,updDrops,crater,hAt,ripGround,hurt,throwHeld,get LMS(){return gs.LMS},LMDEFS,makeStruct,carvePieces,novaStart,pieceAt,get PB(){return gs.PB},HIP,setHold:h=>{gs.HOLD=h},ragdollEnemy,rivalSlam,punch,get rags(){return gs.rags},camDbg:()=>[camera.up.toArray().map(x=>x.toFixed(2)).join(","),P.intro&&P.intro.to?1:0,camera.position.distanceTo(P.pos).toFixed(1),hero.root.position.distanceTo(P.pos).toFixed(1),camera.fov.toFixed(0)],MENU,get menuK(){return gs.menuK},setMenuK:v=>{gs.menuK=v},ragdoll,get HOLD(){return gs.HOLD},updDust,updAuras,updSparks,get cities(){return cities},get rivers(){return rivers},get bridges(){return gs.bridges},GR,get props(){return gs.props},perp,hero,ret,get grab(){return gs.grab},grabProbe,get thrown(){return gs.thrown},startGrab,releaseGrab,startDash,spectate:(p,t,u)=>{gs.spec=p?{p,t,u}:null},setImp:(t,h,p)=>{gs.impT=t;gs.impHeavy=h;if(p)impP.copy(p)},freeze:v=>{gs.frozen=v},TUNE,THREE,scene,camera,cape:()=>({cp,M:hero.sockets.chest.matrixWorld}),updGhosts,updFx,cmap,cinv,solidAt,spawnBoss,placeSniper,spawnSquad,step,hud,updChunks,updCape};
