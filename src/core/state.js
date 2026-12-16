import {V3} from './util.js';
// shared mutable game state: every variable that several parts of the game reassign
const gs={};

// ---------- state
gs.spec=null;gs.frozen=false;gs.state='start';gs.world=null;gs.buildings=[];gs.pieces=[];gs.enemies=[];gs.cars=[];gs.orbs=[];gs.projs=[];gs.fx=[];let dirty=new Set(),C=new V3(),E1=new V3(),E2=new V3();gs.destroyed=0;gs.boss=null;gs.bossDone=false;gs.T=0;gs.yaw=0;gs.pitch=-.2;gs.shake=0;gs.camDist=10;gs.noLock=false;gs.rmb=false;gs.snapCam=true;gs.toastT=0;gs.clearT=0;gs.squadT=6;gs.tankT=40;gs.sniperT=15;gs.heroPh=0;gs.hitstop=0;gs.lmb=false;
const items={knuckles:0,boots:0,core:0,leech:0,hide:0};
const P={pos:new V3(),vel:new V3(),fwd:new V3(0,0,1),face:new V3(0,0,1),aimT:0,dashBuf:0,dashNo:0,lunge:0,hp:150,max:150,grounded:false,jumps:0,cd:0,dashT:0,punchT:9,side:0,flipT:9,land:0,ghostT:0,wish:new V3(),
 hold:0,charge:0,heavyT:9,knockT:0,rag:0,ragA:0,ragAx:new V3(1,0,0),ragDir:new V3(0,0,1),ragSkid:false,ragD:0,ragT:0,ragFree:9,charges:3,chargeT:0,boostT:0,stage:0,spdK:0,mom:false,turn:0,bank:0,fly:false,flyT:0,spaceT:9,throwT:9,impCd:0,gcharge:0,dashTot:0,wish3:new V3(),dashDir:new V3(0,0,1)};
const keys={};
// run upgrades multiply the hero's base numbers (TUNE) through these; resetRun puts them back to 1
const STATS0={flyMax:1,flyAccel:1,impact:1,flyCost:1,dashes:0,dashRate:1},stats={...STATS0};
// flyMax, flyAccel, impact, dashRate multiply; flyCost multiplies the speed each hit costs; dashes adds charges.
// Whole builds to test balance with, until real upgrades exist: a new run, and one that stacked flight upgrades.
// The dev tuning panel switches between them; the choice holds for later runs too (resetRun applies it).
const BUILDS={start:{},endgame:{flyMax:1.7,flyAccel:1.5,impact:1.2,flyCost:.15,dashes:2,dashRate:1.5}};gs.build='start';
function setBuild(k){gs.build=k;Object.assign(stats,STATS0,BUILDS[k])}
export {C,E1,E2,P,dirty,gs,items,keys,setBuild,stats};
