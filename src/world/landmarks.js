import {BOXG,CELLG,COREM,FLOOR,R,S,SHELL,SINK} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,YAX,ZERO,_c,_m,_q,_v,basis,clamp,perp,rnd,rndDir} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {idx,lcell,solidAt,toWorld} from './buildings.js';
import {PT} from './props.js';
import {GDX,GDY,GDZ,GR,HMAP,HMASK,stamp} from './terrain.js';
import {angTo,cities,rivers} from './world.js';
// ---------- landmarks: ten high-value structure types; five random ones are placed on each new planet
const PLAINM=TOON({color:0xffffff});
const hyp=Math.hypot,LMDEFS=[
 {name:'Command Center',nx:34,ny:30,nz:34,mat:'plain',f(x,y,z){const ax=Math.abs(x),az=Math.abs(z),m=Math.max(ax,az),r=hyp(x,z);
   if(y<6&&m<=16-Math.max(0,y-3))return y>=4&&y<5?0xd8344f:0x5d6b52;
   if(y<14&&m<=9)return y>=12?0x4c5844:0x6f7d62;
   if(y<24&&m<=3)return y>=19&&y<22?0x9ff7ff:0x7d8a70;
   if(y>=24&&y<28){const t=(y-24)*1.5;if(r<=2.2+t&&r>=t-.2)return 0xd9d9e0}
   if(ax>=2.5&&ax<3.5&&az>=2.5&&az<3.5&&y<30)return 0xd8344f;return 0}},
 {name:'Airbase',nx:52,ny:16,nz:30,mat:'plain',runway:true,f(x,y,z){
   for(const cx of[-17,0,17]){const dx=x-cx,r=hyp(dx,y);if(z>=-14&&z<=2&&Math.abs(dx)<=7.5){if(z<-13&&r<7)return 0x9aa0b0;if(r<=7.2&&r>=6)return (Math.round(z)%3===0)?0x7f8798:0xb8bcc8}}
   if(Math.abs(x-20)<=2&&Math.abs(z-9)<=2&&y<12)return 0xe8e2d0;if(Math.abs(x-20)<=3&&Math.abs(z-9)<=3&&y>=12&&y<15)return y>=14?0xd8344f:0x9ff7ff;return 0}},
 {name:'Iron Spire',nx:30,ny:80,nz:30,mat:'plain',hollow:false,f(x,y,z){const w=13.5*Math.pow(Math.max(0,1-y/80),1.7)+1.2,ax=Math.abs(x),az=Math.abs(z);
   if(y>72)return ax<=1&&az<=1?0xffd166:0;if(ax>w+.5||az>w+.5)return 0;
   if(ax>=w-2.2&&az>=w-2.2)return 0xa0703f;
   if((y>=16&&y<17.6)||(y>=40&&y<41)||(y>=60&&y<60.8))return Math.max(ax,az)>=w-3?0x7a4f2c:0;
   const fy=Math.floor(y);if(ax>=w-1){const o=Math.floor(az);if((fy+o)%6===0||(fy-o+60)%6===0)return 0x8a5c30}
   if(az>=w-1){const o=Math.floor(ax);if((fy+o)%6===0||(fy-o+60)%6===0)return 0x8a5c30}return 0}},
 {name:'Colossus',nx:26,ny:66,nz:22,mat:'plain',f(x,y,z){const ax=Math.abs(x),az=Math.abs(z),G=0x5fb39a;
   if(y<2&&ax<=12&&az<=10)return 0xb8ae98;if(y<10&&ax<=11&&az<=9)return y>=8?0xa89e88:0xcfc6b0;
   const cap=(a,b,r)=>{const abx=b[0]-a[0],aby=b[1]-a[1],abz=b[2]-a[2],t=clamp(((x-a[0])*abx+(y-a[1])*aby+(z-a[2])*abz)/(abx*abx+aby*aby+abz*abz),0,1);return hyp(x-a[0]-abx*t,y-a[1]-aby*t,z-a[2]-abz*t)<=r};
   if(y<30&&(Math.abs(x-3)<=2||Math.abs(x+3)<=2)&&az<=2.5)return G;
   if(((x/7.2)**2+((y-38)/10.5)**2+(z/4.6)**2)<=1)return G;
   if(hyp(x,y-52,z)<=3.7)return 0x6cc2a8;if(y>=54&&y<57&&hyp(x,z)<=4.4&&hyp(x,z)>=2.6&&(Math.floor(Math.atan2(z,x)*3)%2===0))return G;
   if(cap([-6,45,0],[-8,32,1],1.9))return G;if(cap([6,46,0],[8,59,0],1.9))return G;
   if(y>=59&&y<62&&hyp(x-8,z)<=1.6)return 0xc8a050;if(((x-8)/1.9)**2+((y-64.5)/2.6)**2+(z/1.9)**2<=1)return 0xffc040;return 0}},
 {name:'Sky Needle',nx:16,ny:84,nz:16,mat:'win',hollow:false,f(x,y,z){const ax=Math.abs(x),az=Math.abs(z),ins=y>72?4:y>56?2:0,h=7.5-ins;
   if(y>=80)return ax<=.5&&az<=.5?0xffd166:0;if(ax>h||az>h)return 0;const edge=ax>h-1||az>h-1,sl=Math.floor(y)%10===0||Math.floor(y)===79;
   if(!edge&&!sl)return 0;if((y>=56&&y<57)||(y>=72&&y<73)||y>=79)return 0xffd166;return 0x8fb8ff}},
 {name:'Grand Pyramid',nx:37,ny:19,nz:37,mat:'plain',f(x,y,z){const m=Math.max(Math.abs(x),Math.abs(z)),fy=Math.floor(y);if(m>18-fy)return 0;if(fy>=17)return 0xffd166;return fy%2?0xf0d9a8:0xe2c48a}},
 {name:'Observatory',nx:26,ny:24,nz:26,mat:'plain',f(x,y,z){const r=hyp(x,z);
   const ln=(()=>{const a=[0,12,0],b=[0,21,9],abx=0,aby=9,abz=9,t=clamp(((y-12)*aby+z*abz)/(aby*aby+abz*abz),0,1);return hyp(x,y-12-aby*t,z-abz*t)})();if(ln<=1.3)return 0x3a3f4a;
   if(y<10&&r<=12)return y>=8?0x6f5aa8:0xe8e4f0;if(y>=10&&hyp(x,y-10,z)<=11.5){if(Math.abs(x)<=1.3&&z>0)return 0;return 0xf4f6fb}return 0}},
 {name:'Power Plant',nx:44,ny:40,nz:26,mat:'plain',f(x,y,z){
   for(const cx of[-11,11]){const r=hyp(x-cx,z),rr=6+3.4*((y-25)/25)**2;if(y<34&&r<=rr&&r>=rr-1.3)return y>=30&&y<31.5?0xd8344f:0xc9c4bc}
   if(hyp(x,z-10)<=1.7&&y<40)return Math.floor(y/4)%2?0xffffff:0xd8344f;if(Math.abs(x)<=6&&z>=4&&z<=12&&y<8)return y>=7?0x6f6c78:0x8c8a94;return 0}},
 {name:'Grand Palace',nx:40,ny:32,nz:30,mat:'plain',f(x,y,z){const ax=Math.abs(x),az=Math.abs(z);
   for(const[cx,cz]of[[-16,-12],[16,-12],[-16,12],[16,12]]){const r=hyp(x-cx,z-cz);if(y<22&&r<=2.6)return y>=20?0xc9a46a:0xf3e6c8;if(hyp(x-cx,y-24.5,z-cz)<=3.3)return 0x3fb6a8;if(y>=27&&y<30&&r<=.7)return 0xffd166}
   if(y<14&&ax<=14&&az<=10){if(az>9&&y>=3&&y<9&&Math.round(x)%4===0)return 0x6a5a8a;return y>=12?0xc9a46a:0xf3e6c8}
   if(y>=14&&hyp(x,y-14,z)<=9)return 0x3fb6a8;if(y>=23&&y<29&&ax<=.7&&az<=.7)return 0xffd166;return 0}},
 {name:'Crystal Spire',nx:22,ny:64,nz:22,mat:'plain',f(x,y,z){const a=y*.06,u=x*Math.cos(a)-z*Math.sin(a),v=x*Math.sin(a)+z*Math.cos(a),s=7*(1-y/64)+1;
   if(Math.max(Math.abs(u),Math.abs(v))<=s){const t=y/64;return new THREE.Color(0x6fe8ff).lerp(new THREE.Color(0xc79bff),t).getHex()}
   if(y<6){for(const[cx,cz]of[[-8,-8],[8,-8],[-8,8],[8,8]])if(hyp(x-cx,z-cz)<=2.2-y*.33)return 0x9ff7ff}return 0}},
 {name:'Grand Stadium',nx:48,ny:18,nz:36,mat:'plain',hollow:false,f(x,y,z){const t=Math.sqrt((x/22.5)**2+(z/16.5)**2),fy=Math.floor(y);
   for(const[cx,cz]of[[-20,-14],[20,-14],[-20,14],[20,14]])if(Math.abs(x-cx)<=.6&&Math.abs(z-cz)<=.6)return y>=16?0xfff6c0:0x8c8a94;
   if(fy>=11||t>1)return 0;if(t>=.94)return 0xe8e4f0;const tin=.5+fy*.042;if(t>=tin&&t<=tin+.12)return [0xd8344f,0x3f8f8a,0xffd166,0x6f5aa8][fy%4];if(fy===0&&t<tin)return 0x4fae6a;return 0}}];
function makeStruct(def,up,fw){const{nx,ny,nz}=def,n=nx*ny*nz;
 const b={nx,ny,nz,n,occ:new Uint8Array(n),occ0:null,core:new Uint8Array(n),dmg:new Uint8Array(n),iid:new Int32Array(n),col:new Uint32Array(n),slab:new Uint8Array(ny),band0:[],
  O:up.clone().multiplyScalar(R-SINK-.6),q:new Q4(),qi:new Q4(),up,alive:0,total:0,dead:false,sniper:null,g:new THREE.Group(),lm:{name:def.name}};
 basis(up,fw,b.q);b.qi.copy(b.q).invert();b.g.position.copy(b.O);b.g.quaternion.copy(b.q);for(let i=0;i<Math.ceil(ny/FLOOR);i++)b.band0[i]=0;
 const ca=new Uint32Array(n),hx=(nx-1)/2,hz=(nz-1)/2;
 for(let j=0;j<ny;j++)for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const c=def.f(i-hx,j+.5,k-hz);if(c)ca[idx(b,i,j,k)]=c}
 const em=(i,j,k)=>i<0||k<0||i>=nx||k>=nz||j>=ny||(j>=0&&!ca[idx(b,i,j,k)]);let ns=0,nc=0;const em2=(i,j,k)=>em(i-2,j,k)||em(i+2,j,k)||em(i,j,k-2)||em(i,j,k+2)||em(i,j+2,k)||(j>1&&em(i,j-2,k));
 for(let j=0;j<ny;j++)for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const c=idx(b,i,j,k);if(!ca[c])continue;
  const surf=em(i-1,j,k)||em(i+1,j,k)||em(i,j,k-1)||em(i,j,k+1)||em(i,j+1,k)||(j>0&&em(i,j-1,k));if(!surf&&def.hollow!==false&&!em2(i,j,k))continue;
  b.occ[c]=1;b.alive++;b.core[c]=surf?0:1;b.band0[Math.floor(j/FLOOR)]++;_c.set(ca[c]);if(!surf)_c.multiplyScalar(.5);b.col[c]=_c.getHex();b.iid[c]=surf?ns++:nc++}
 b.total=b.alive;b.occ0=b.occ.slice();
 b.shell=new THREE.InstancedMesh(CELLG,def.mat==='win'?SHELL[2]:PLAINM,Math.max(ns,1));b.coreM=new THREE.InstancedMesh(CELLG,COREM,Math.max(nc,1));
 for(const m of[b.shell,b.coreM]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 for(let c=0;c<n;c++){if(!b.occ[c])continue;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_v);_m.makeScale(S,S,S).setPosition(_v);m.setMatrixAt(b.iid[c],_m);m.setColorAt(b.iid[c],_c.set(b.col[c]))}
 b.g.add(b.shell,b.coreM);gs.world.add(b.g);b.mid=toWorld(b,new V3(0,ny*S/2,0),new V3());b.br=.5*S*Math.hypot(nx,ny,nz)+.6;gs.buildings.push(b);
 if(def.runway){const rw=new THREE.Group();rw.position.copy(b.O);rw.quaternion.copy(b.q);const a=new THREE.Mesh(BOXG,TOON({color:0x3a3646}));a.scale.set(66,.2,9);a.position.set(0,.45,21);b.rx=34;b.rz=26;rw.add(a);
  for(let x=-30;x<=30;x+=6){const d=new THREE.Mesh(BOXG,new THREE.MeshBasicMaterial({color:0xf4f0e0}));d.scale.set(3,.22,.5);d.position.set(x,.48,21);rw.add(d)}gs.world.add(rw)}
 return b}
// the planet is round but building bases are flat: raise the ground under and around each footprint so no edge hangs over empty space
function footRelief(){const ax=new V3(),az=new V3(),rel=new V3();
 for(const b of gs.buildings){ax.set(1,0,0).applyQuaternion(b.q);az.set(0,0,1).applyQuaternion(b.q);const hx=b.rx||b.nx*S/2+.5,hz=b.rz||b.nz*S/2+.5,base=b.O.length();
  stamp(b.up,(Math.hypot(hx,hz)+(b.lm?7:2.5))/R,(i)=>{rel.set(GDX[i]*R,GDY[i]*R,GDZ[i]*R).sub(b.O);const lx=rel.dot(ax),lz=rel.dot(az),e=Math.hypot(Math.max(0,Math.abs(lx)-hx),Math.max(0,Math.abs(lz)-hz));const fo=b.lm?6:1.8;if(e>fo)return;
   const du=GDX[i]*b.up.x+GDY[i]*b.up.y+GDZ[i]*b.up.z,need=base/du-R+.3,k=1-e/fo,w=e<=0?1:k*k*(3-2*k);if(need>HMAP[i])HMAP[i]=Math.max(HMAP[i],HMAP[i]+(need-HMAP[i])*Math.min(1,w))})}}
function lmRadius(d){return .5*Math.hypot(d.nx,d.nz)+(d.runway?18:3)}
function lmSites(inCity,nearHw){gs.LMS=[];const pool=LMDEFS.slice().sort(()=>Math.random()-.5);
 for(const d of pool){if(gs.LMS.length>=5)break;const r=lmRadius(d);let q=null;
  for(let t=0;t<1600&&!q;t++){const relax=t>1200?.6:t>800?.75:t>400?.88:1,c=rndDir().multiplyScalar(R);
   if(inCity(c,(r+8)*relax)||nearHw(c,(r+10)*relax)||c.distanceTo(new V3(0,R,0))<(r+50)*relax)continue;
   if(rivers.some(rv=>rv.wp.some(w=>w.distanceToSquared(c)<((r+10)*relax)**2)))continue;
   if(gs.LMS.some(s=>s.q.distanceTo(c)<(s.r+r+80)*(t>1200?.55:t>800?.7:t>400?.85:1)))continue;q=c}
  if(q){gs.LMS.push({q,r,def:d});stamp(q,(r+14)/R,(i,dd)=>{const f=clamp((dd-r)/14,0,1);HMAP[i]*=f*f;if(dd<r+4)HMASK[i]=0})}}}
function lmBuild(){for(const s of gs.LMS){const up=s.q.clone().normalize(),fw=perp(up).applyAxisAngle(up,rnd(0,6.28));s.b=makeStruct(s.def,up,fw)}}

function addPropW(type,q){const t=PT[type],up=q.clone().normalize(),p=up.clone().multiplyScalar(GR(q)+t.h/2);if(solidAt(up.clone().multiplyScalar(GR(q)+1)))return;
 const qq=new Q4();basis(up,perp(up),qq);qq.multiply(_q.setFromAxisAngle(YAX,rnd(0,6.28)));gs.props.push({type,t,p,q:qq,vel:new V3(),w:new V3(),ws:0,st:0,id:-1,hit:0})}
function cityName(){let best=null,bd=-2;const n=P.pos.clone().normalize();for(const k of cities){const d=n.dot(k.C);if(d>bd){bd=d;best=k}}return best&&angTo(P.pos,best.C)<best.rad+20?best.name:'Wilds'}
export {LMDEFS,PLAINM,addPropW,cityName,footRelief,lmBuild,lmSites,makeStruct};
