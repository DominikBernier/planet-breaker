import {sfx} from '../audio/sound.js';
import {CELLG,COREM,FAC,FLOOR,GOAL,R,S,SINK} from '../core/constants.js';
import {dirty,gs} from '../core/state.js';
import {Q4,V3,ZERO,_c,_m,_o,_v,basis,clamp,pick,rnd,rndDir} from '../core/util.js';
import {spawnBoss} from '../enemies/spawn.js';
import {chunk} from '../fx/debris.js';
import {THREE} from '../lib/three.js';
import {spawnOrb} from '../powers/items.js';
import {toast,updateObj} from '../ui/hud.js';
import {facade} from '../views/facades.js';
import {addDanger} from './cars.js';
import {cmap} from './mapping.js';
import {dress,dropAnchor,ensureInterior,killNear} from './decor.js';
import {makePiece} from './pieces.js';
// ---------- buildings: hollow grids of small cells (walls + floor slabs) you can carve
const idx=(b,i,j,k)=>i+b.nx*(k+b.nz*j);
function lcell(b,c,o){const i=c%b.nx,k=Math.floor(c/b.nx)%b.nz,j=Math.floor(c/(b.nx*b.nz));return o.set((i-(b.nx-1)/2)*S,j*S+S/2,(k-(b.nz-1)/2)*S)}
const toLocal=(b,p,o)=>o.copy(p).sub(b.O).applyQuaternion(b.qi),toWorld=(b,l,o)=>o.copy(l).applyQuaternion(b.q).add(b.O);
const cellCount=(nx,ny,nz)=>ny*(2*nx+2*nz-4)+Math.ceil(ny/FLOOR)*(nx-2)*(nz-2);
// a building from a spec (see archetypes.js): hm is the height, in storeys, of every column of the footprint
function makeShaped(S0,u,v,yaw,ctx){
 const{nx,nz,hm}=S0,house=!!S0.house;let Hm=0;for(const x of hm)if(x>Hm)Hm=x;
 const roofRows=house?2:0,ny=Hm*FLOOR+1+roofRows,n=nx*ny*nz;
 const up=cmap(u,v,0).normalize(),fw=cmap(u,v+1,0).sub(cmap(u,v,0)).normalize().applyAxisAngle(up,yaw||0);
 const b={nx,ny,nz,n,occ:new Uint8Array(n),occ0:null,core:new Uint8Array(n),dmg:new Uint8Array(n),iid:new Int32Array(n),col:new Uint32Array(n),slab:new Uint8Array(ny),band0:[],
  O:up.clone().multiplyScalar(R-SINK),q:new Q4(),qi:new Q4(),up,alive:0,total:0,dead:false,sniper:null,g:new THREE.Group(),hm,H:Hm,house,tint:S0.tint,arch:S0.name,stilts:false,colTop:new Int16Array(nx*nz).fill(-1)};
 basis(up,fw,b.q);b.qi.copy(b.q).invert();b.g.position.copy(b.O);b.g.quaternion.copy(b.q);
 for(let j=0;j<ny;j++)b.slab[j]=j%FLOOR===0||j===ny-1||j>Hm*FLOOR?1:0;
 const Hc=(i,k)=>i<0||k<0||i>=nx||k>=nz?0:hm[i+nx*k];
 for(let j=0;j<ny;j++){const bi=Math.floor(j/FLOOR);if(b.band0[bi]===undefined)b.band0[bi]=0;
  for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const h=Hc(i,k);if(!h)continue;const top=h*FLOOR;let on=false,edge=false;
   if(j<=top){edge=Hc(i-1,k)*FLOOR<j||Hc(i+1,k)*FLOOR<j||Hc(i,k-1)*FLOOR<j||Hc(i,k+1)*FLOOR<j;on=j%FLOOR===0||edge}
   else if(house){const ins=j-top;on=ins<=2&&i>=ins&&k>=ins&&i<=nx-1-ins&&k<=nz-1-ins;edge=true}
   if(!on)continue;const c=idx(b,i,j,k);b.occ[c]=1;b.alive++;b.core[c]=edge?0:1;if(!b.slab[j])b.band0[bi]++;if(j>b.colTop[i+nx*k])b.colTop[i+nx*k]=j}}
 b.total=b.alive;b.occ0=b.occ.slice();
 const fc=new THREE.Color(S0.tint),rc=new THREE.Color(S0.rc||0xb0507a);let ns=0,nc=0;
 for(let c=0;c<n;c++){if(!b.occ[c])continue;const j=Math.floor(c/(nx*nz)),col=c%(nx*nz),isRoof=j===b.colTop[col],i=c%nx,k=Math.floor(c/nx)%nz;b.iid[c]=b.core[c]?nc++:ns++;
  if(house&&j>Hm*FLOOR)_c.copy(rc);else _c.copy(fc).multiplyScalar(b.core[c]?(isRoof?.62:.5):j===0?.8:isRoof?.84:1);
  if(!b.core[c]&&((i*7+k*3+j)%11===0))_c.multiplyScalar(.97);b.col[c]=_c.getHex()}
 b.shell=new THREE.InstancedMesh(CELLG,facade(S0.up,S0.gr),Math.max(ns,1));b.coreM=new THREE.InstancedMesh(CELLG,COREM,Math.max(nc,1));
 for(const m of[b.shell,b.coreM]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 for(let c=0;c<n;c++){if(!b.occ[c])continue;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_v);_m.makeScale(S,S,S).setPosition(_v);m.setMatrixAt(b.iid[c],_m);m.setColorAt(b.iid[c],_c.set(b.col[c]))}
 b.g.add(b.shell,b.coreM);gs.world.add(b.g);b.g.updateMatrixWorld(true);
 b.mid=toWorld(b,new V3(0,ny*S/2,0),new V3());b.br=.5*S*Math.hypot(nx,ny,nz)+.6;
 gs.buildings.push(b);if(ctx)dress(b,S0.sp,ctx);return b}
function makeBuilding(u,v,nx,ny,nz,yaw,house){ // the plain box, kept for anything that just needs a building
 const st=Math.max(1,Math.round((ny-1)/FLOOR));return makeShaped({name:'box',nx,nz,hm:new Uint8Array(nx*nz).fill(st),house,up:'glassGrid',gr:'plain',tint:pick(FAC),sp:{}},u,v,yaw,null)}
function removeCell(b,c,deb,dir,spd){
 if(!b.occ[c])return;if(b.int===undefined&&b.sp)ensureInterior(b);if(b.dec||b.int)dropAnchor(b,c);b.occ[c]=0;b.alive--;const m=b.core[c]?b.coreM:b.shell;m.setMatrixAt(b.iid[c],ZERO);m.instanceMatrix.needsUpdate=true;
 if(deb){const p=toWorld(b,lcell(b,c,new V3()),new V3()),up=p.clone().normalize();spd=spd||1;
  for(let t=0;t<deb;t++){const vel=rndDir().multiplyScalar(rnd(2,7)).addScaledVector(up,rnd(2,7));if(dir)vel.addScaledVector(dir,rnd(6,16)*spd);chunk(p,vel,rnd(.25,.75),b.col[c])}}}
const _L=new V3();
function cellRange(b,L,rad){const hx=(b.nx-1)/2,hz=(b.nz-1)/2;return[Math.max(0,Math.round((L.x-rad)/S+hx)),Math.min(b.nx-1,Math.round((L.x+rad)/S+hx)),
 Math.max(0,Math.floor((L.y-rad)/S)),Math.min(b.ny-1,Math.floor((L.y+rad)/S)),Math.max(0,Math.round((L.z-rad)/S+hz)),Math.min(b.nz-1,Math.round((L.z+rad)/S+hz))]}
function carve(b,P0,rad,deb,dir,test,spd){
 toLocal(b,P0,_L);const r2=rad*rad,hx=(b.nx-1)/2,hz=(b.nz-1)/2;let n=0;
 if(!test&&(b.dec||b.int))killNear(b,_L,rad,dir);
 const[i0,i1,j0,j1,k0,k1]=cellRange(b,_L,rad);
 for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){const c=idx(b,i,j,k);if(!b.occ[c])continue;
  const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z;
  if(dx*dx+dy*dy+dz*dz<r2){if(test)return 1;removeCell(b,c,deb&&(Math.random()<deb?1:0),dir,spd);n++}}
 if(!n)return 0;
 // ragged edges: cells around the hole get knocked loose, tilted and darkened
 const e=rad+1.4,e2=e*e,[a0,a1,c0,c1,d0,d1]=cellRange(b,_L,e);let touched=false;
 for(let j=c0;j<=c1;j++)for(let k=d0;k<=d1;k++)for(let i=a0;i<=a1;i++){const c=idx(b,i,j,k);if(!b.occ[c]||b.dmg[c])continue;
  const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z;if(dx*dx+dy*dy+dz*dz>e2||Math.random()>.7)continue;
  b.dmg[c]=1;touched=true;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_o.position);_o.position.x+=rnd(-.12,.12);_o.position.y+=rnd(-.15,.05);_o.position.z+=rnd(-.12,.12);
  _o.rotation.set(rnd(-.3,.3),rnd(-.3,.3),rnd(-.3,.3));_o.scale.set(S*rnd(.72,.95),S*rnd(.72,.95),S*rnd(.72,.95));_o.updateMatrix();m.setMatrixAt(b.iid[c],_o.matrix);
  m.setColorAt(b.iid[c],_c.set(b.col[c]).multiplyScalar(rnd(.62,.8)));m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
 dirty.add(b);return n}
function carveAll(p,rad,deb,dir,spd){let n=0;for(const b of gs.buildings)if(b.mid.distanceToSquared(p)<(b.br+rad)**2)n+=carve(b,p,rad,deb,dir,false,spd);if(n>3&&typeof addDanger==='function')addDanger(p,22+rad*2+Math.min(20,n/20));return n}
function solidAt(p){for(const b of gs.buildings){if(b.mid.distanceToSquared(p)>b.br*b.br)continue;toLocal(b,p,_L);
  const i=Math.round(_L.x/S+(b.nx-1)/2),j=Math.floor(_L.y/S),k=Math.round(_L.z/S+(b.nz-1)/2);
  if(i>=0&&j>=0&&k>=0&&i<b.nx&&j<b.ny&&k<b.nz&&b.occ[idx(b,i,j,k)])return b}return null}
const _cp=new V3(),_n=new V3();
function collide(center,rad,nAcc){let any=false;
 for(const b of gs.buildings){if(b.mid.distanceToSquared(center)>(b.br+rad)**2)continue;
  toLocal(b,center,_L);const hx=(b.nx-1)/2,hz=(b.nz-1)/2;let moved=false;
  const[i0,i1,j0,j1,k0,k1]=cellRange(b,_L,rad);
  for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){if(!b.occ[idx(b,i,j,k)])continue;
   const cx=(i-hx)*S,cy=j*S+S/2,cz=(k-hz)*S;
   _cp.set(clamp(_L.x,cx-S/2,cx+S/2),clamp(_L.y,cy-S/2,cy+S/2),clamp(_L.z,cz-S/2,cz+S/2));
   _n.subVectors(_L,_cp);let d=_n.length();if(d>=rad)continue;
   if(d<1e-5){_n.set(0,1,0);d=0}else _n.divideScalar(d);
   _L.addScaledVector(_n,rad-d);if(nAcc)nAcc.add(_n.applyQuaternion(b.q));moved=any=true}
  if(moved)toWorld(b,_L,center)}
 return any}
function structural(b){
 const{nx,ny,nz,occ,n}=b,NZ=nx*nz,mk=new Uint8Array(n),st=[];
 for(let c=0;c<NZ;c++)if(occ[c]){mk[c]=1;st.push(c)}
 const nb=(c,f)=>{const i=c%nx,k=Math.floor(c/nx)%nz,j=Math.floor(c/NZ);if(i>0)f(c-1);if(i<nx-1)f(c+1);if(k>0)f(c-nx);if(k<nz-1)f(c+nx);if(j>0)f(c-NZ);if(j<ny-1)f(c+NZ)};
 while(st.length){const c=st.pop();nb(c,d=>{if(occ[d]&&!mk[d]){mk[d]=1;st.push(d)}})}
 for(let c=0;c<n;c++)if(occ[c]&&!mk[c]){const cl=[c];mk[c]=1;
  for(let q=0;q<cl.length;q++)nb(cl[q],d=>{if(occ[d]&&!mk[d]){mk[d]=1;cl.push(d)}});
  if(cl.length<=4)cl.forEach(d=>removeCell(b,d,2));else makePiece(b,cl,null)}
 if(b.dead)return;
 if(b.lm){if(b.alive<b.total*.3)razed(b);return}
 // a storey whose walls are mostly gone gives way, and everything above it comes down
 const cur=b.band0.map(()=>0);for(let c=0;c<n;c++){if(!occ[c])continue;const j=Math.floor(c/NZ);if(!b.slab[j])cur[Math.floor(j/FLOOR)]++}
 for(let k=0;k<cur.length;k++){if(b.band0[k]<8||cur[k]>=b.band0[k]*.5)continue;
  const j0=k*FLOOR+1,cl=[];for(let c=j0*NZ;c<n;c++)if(occ[c])cl.push(c);
  if(cl.length){const d=new V3();for(let c=j0*NZ;c<Math.min(n,(j0+FLOOR-1)*NZ);c++)if(b.occ0[c]&&!occ[c]){lcell(b,c,_v);d.x+=_v.x;d.z+=_v.z}makePiece(b,cl,d)}
  if(k<=1)razed(b);break}
 if(!b.dead&&b.alive<b.total*.45)razed(b)}
function razed(b){if(b.dead)return;b.dead=true;
 if(b.lm){gs.lmDown++;toast('Landmark destroyed!',`${b.lm.name}  (${gs.lmDown}/${LMGOAL})`);for(let i=0;i<3;i++)spawnOrb(toWorld(b,new V3(rnd(-4,4),1.3,b.nz*S/2+3+i*2),new V3()));sfx('heavy',b.mid,1);gs.shake=Math.max(gs.shake,.5)}
 else{gs.destroyed++;spawnOrb(toWorld(b,new V3(0,1.3,b.nz*S/2+2.5),new V3()))}updateObj();
 if(gs.destroyed>=GOAL&&gs.lmDown>=Math.min(LMGOAL,gs.LMS.length)&&!gs.boss&&!gs.bossDone)spawnBoss()}
const LMGOAL=5;
export {LMGOAL,_L,carve,carveAll,cellCount,cellRange,collide,idx,lcell,makeBuilding,makeShaped,removeCell,solidAt,structural,toLocal,toWorld};
