import {FLOOR} from '../core/constants.js';
import {V3,pick,rnd,rndDir} from '../core/util.js';
import {chunk} from '../fx/debris.js';
import {KITS,MB,wipe} from '../views/city-kit.js';
// ---------- the details on a building: balconies, awnings, signs and rooftop gear outside, furniture inside.
// Everything is one merged mesh per building (hidden with the building). Each item is tied to a wall or floor cell and
// disappears when that cell does, or when a blast or a body passes through it.
const DX=[1,-1,0,0],DZ=[0,0,1,-1],YAW=[Math.PI/2,-Math.PI/2,0,Math.PI];
const Hc=(b,i,k)=>i<0||k<0||i>=b.nx||k>=b.nz?0:b.hm[i+b.nx*k];
const exposed=(b,i,k,d,s)=>Hc(b,i,k)>s&&Hc(b,i+DX[d],k+DZ[d])<=s;
const cidx=(b,i,j,k)=>i+b.nx*(k+b.nz*j);
// runs of neighbouring cells along one face: key(i,k) gives a number (same number = same run) or -1 for none
function runs(b,d,key){const out=[],al=d<2?b.nz:b.nx,ot=d<2?b.nx:b.nz;
 for(let o=0;o<ot;o++){let run=null;for(let t=0;t<=al;t++){const i=d<2?o:t,k=d<2?t:o,kv=t<al?key(i,k):-1;
   if(run&&kv===run.key){run.len++;continue}if(run)out.push(run);run=kv>=0?{d,i0:i,k0:k,len:1,key:kv}:null}}
 return out}
function frame(b){return{hx:(b.nx-1)/2,hz:(b.nz-1)/2}}
// where the kit goes: lateral position t along a run, out = extra distance away from the wall plane
function spot(b,r,t,out){const{hx,hz}=frame(b),d=r.d;
 return d<2?[(r.i0-hx)+DX[d]*(.5+(out||0)),(r.k0-hz)+t]:[(r.i0-hx)+t,(r.k0-hz)+DZ[d]*(.5+(out||0))]}
// window slots sit half way between whole numbers of the building's own grid
function slots(b,r,margin){const{hx,hz}=frame(b),a0=r.d<2?r.k0-hz:r.i0-hx,off=(((.5-a0)%1)+1)%1,out=[];for(let t=off;t<=r.len;t+=1)if(t>=margin&&t<=r.len-margin)out.push(t);return out}
function addItem(b,D,kit,x,y,z,yaw,o,anchor){const it=D.mb.item(KITS[kit],x,y,z,yaw,o,anchor);it.kit=kit;if(anchor>=0){let l=D.att.get(anchor);if(!l)D.att.set(anchor,l=[]);l.push(it)}return it}
function putRun(b,D,kit,r,t,y,o,aj,out){const[x,z]=spot(b,r,t,out),cellT=Math.min(r.len-1,Math.max(0,Math.floor(t)));
 const i=r.d<2?r.i0:r.i0+cellT,k=r.d<2?r.k0+cellT:r.k0;return addItem(b,D,kit,x,y,z,YAW[r.d],o,cidx(b,i,aj,k))}
const AWN=[[0xe05468,0xffffff],[0x3fae95,0xffffff],[0xf0c34a,0xffffff],[0x5a8ad0,0xffffff],[0xc9362f,0xf6e8d0]];
// ---------- outside
function dress(b,sp,ctx){const D={mb:new MB(),att:new Map(),mesh:null};b.dec=D;b.sp=sp;const hasStilts=b.stilts;
 const tint=b.tint,street=r=>{const[x,z]=spot(b,r,r.len/2,3);return ctx.sd(b,x,2,z)};
 // ground floor: doors, signs, awnings along the street sides
 const faces=[];for(let d=0;d<4;d++)for(const r of runs(b,d,(i,k)=>exposed(b,i,k,d,0)?1:-1)){r.sd=street(r);faces.push(r)}
 let front=null;for(const r of faces)if(r.len>=3&&(!front||r.sd<front.sd-.01||(Math.abs(r.sd-front.sd)<1&&r.len>front.len)))front=r;
 b.front=front&&front.d;
 if(sp.canopy&&front){let sx=0,sz=0,n=0;const{hx,hz}=frame(b);for(let k=0;k<b.nz;k++)for(let i=0;i<b.nx;i++)if(Hc(b,i,k)){sx+=i-hx;sz+=k-hz;n++}
  const d=front.d;addItem(b,D,'gasCanopy',sx/n+DX[d]*6.6,.3,sz/n+DZ[d]*6.6,YAW[d],{w:9,d:4},-1)}
 for(const r of faces){const isStreet=r.sd<(ctx.near||14);r.street=isStreet;
  if(!isStreet||hasStilts||r.len<3)continue;const mid=r.len/2,main=r===front||(r.sd<front.sd+3&&r.len>=6);
  const sl=slots(b,r,.95),dt=main&&(sp.portico?3.8:sp.marquee?3.2:1.4);
  if(main&&sp.portico)putRun(b,D,'portico',r,mid,1,{w:Math.min(r.len-1.2,sp.porticoW||7),col:sp.pcol,label:sp.label},2);
  else if(main&&sp.marquee)putRun(b,D,'marquee',r,mid,1,{w:Math.min(r.len-1,5.6),col:sp.mcol,label:sp.label},2);
  else if(main&&sp.door!==false){putRun(b,D,'door',r,mid,1,{w:sp.doorW||1.4,col:sp.door&&sp.door.col},2);
   if(sp.label&&sp.sign!==false)putRun(b,D,'sign',r,mid,4.6,{w:Math.min(r.len-.6,sp.signW||4.2),h:.82,label:sp.label},2)}
  if(sp.awning&&!sp.portico){const c=pick(AWN);for(const t of sl){if(Math.abs(t-mid)<(dt||1.6)+.9)continue;if(Math.random()<.85)putRun(b,D,'awning',r,t,1,{w:1.8,h:3.65,c1:sp.awning[0]||c[0],c2:sp.awning[1]||c[1]},2)}}
  if(sp.blade&&main&&r.len>=4)putRun(b,D,'blade',r,Math.max(.5,r.len-.7),3.8,{label:sp.label},2);
  if(sp.lanterns)for(const t of sl)if(Math.random()<.5&&Math.abs(t-mid)>1.2)putRun(b,D,'lantern',r,t,4.2,{},2)}
 // upper floors
 const stor=Math.max(1,...Array.from(b.hm));
 for(let s=1;s<stor;s++)for(let d=0;d<4;d++)for(const r of runs(b,d,(i,k)=>exposed(b,i,k,d,s)?1:-1)){
  const y=s*FLOOR,sl=slots(b,r,.95),back=!(faces.find(f=>f.d===d&&f.street)||false);
  for(let q=0;q<sl.length;q++){const t=sl[q];
   if(sp.balcony&&q%2===0&&Math.random()<sp.balcony)putRun(b,D,'balcony',r,t,y+.8,{w:1.7,plant:Math.random()<.6,chair:Math.random()<.2},y+2);
   else if(sp.flower&&Math.random()<sp.flower)putRun(b,D,'flowerBox',r,t,y+1.18,{f:pick([0xff7ab8,0xffd24a,0xff6a4a])},y+2);
   else if(sp.ac&&Math.random()<sp.ac*(back?1.4:1))putRun(b,D,'acWall',r,t,y+1.1,{},y+2)}}
 // fire escape and pipes on a side nobody sees from the street
 const sides=faces.filter(r=>!r.street&&r.len>=4);
 if(sp.fire&&stor>=3){const r=sides.sort((p,q)=>q.len-p.len)[0];if(r){const cT=Math.floor(r.len/2),ci=r.d<2?r.i0:r.i0+cT,ck=r.d<2?r.k0+cT:r.k0;
  for(let s=1;s<stor;s++)if(exposed(b,ci,ck,r.d,s))putRun(b,D,'fireEscape',r,cT+.5,s*FLOOR+.95,{},s*FLOOR+2)}}
 if(sp.pipes)for(const r of faces){if(r.street||r.len<2)continue;putRun(b,D,'pipe',r,.3,1.3,{h:Math.max(3,(Hc(b,r.i0,r.k0)-.2)*FLOOR-1.2)},2)}
 // roof edge
 if(sp.parapet!==false&&!b.house)for(let d=0;d<4;d++)for(const r of runs(b,d,(i,k)=>{const h=Hc(b,i,k);return h>0&&exposed(b,i,k,d,h-1)?h:-1})){
  for(let t=0;t<r.len;t+=4){const L=Math.min(4,r.len-t),h=r.key;putRun(b,D,'coping',r,t+L/2,h*FLOOR+1,{w:L+.04,t:tint},h*FLOOR,0)}}
 // roof
 roofKit(b,D,sp);
 finish(b,D)}
function roofKit(b,D,sp){const list=sp.roof;if(!list||!list.length)return;const{hx,hz}=frame(b),cand=[];
 for(let k=0;k<b.nz;k++)for(let i=0;i<b.nx;i++){const h=Hc(b,i,k);if(!h)continue;let ok=true;
  for(let a=-1;a<=1&&ok;a++)for(let c=-1;c<=1;c++)if(Hc(b,i+a,k+c)!==h){ok=false;break}if(ok)cand.push([i,k,h])}
 if(!cand.length)return;const placed=[],want=sp.roofN||Math.min(8,1+Math.floor(cand.length/38));
 for(let tries=0;tries<80&&placed.length<want;tries++){const[i,k,h]=cand[Math.floor(Math.random()*cand.length)];
  if(placed.some(p=>Math.hypot(p[0]-i,p[1]-k)<3.4))continue;placed.push([i,k]);
  const e=pick(list),kit=typeof e==='string'?e:e[0],o=typeof e==='string'?{}:Object.assign({},e[1]);if(kit==='billboard'||kit==='stairBox')o.t=b.tint;if(kit==='billboard')o.label=sp.billboard||'OPEN';
  const y=(b.colTop[i+b.nx*k]+1);addItem(b,D,kit,i-hx+rnd(-.3,.3),y,k-hz+rnd(-.3,.3),Math.floor(rnd(0,4))*Math.PI/2,o,cidx(b,i,y-1,k))}
 if(sp.crown){// one big feature on the highest plateau: dome, steeple, spire, flagpole, helipad
  let best=null;for(const c of cand)if(!best||c[2]>best[2]||(c[2]===best[2]&&Math.hypot(c[0]-(b.nx-1)/2,c[1]-(b.nz-1)/2)<Math.hypot(best[0]-(b.nx-1)/2,best[1]-(b.nz-1)/2)))best=c;
  if(best){const[i,k]=best,y=b.colTop[i+b.nx*k]+1;for(const e of[].concat(sp.crown)){const kit=typeof e==='string'?e:e[0],o=typeof e==='string'?{}:Object.assign({t:b.tint},e[1]);addItem(b,D,kit,i-hx,y,k-hz,0,o,cidx(b,i,y-1,k))}}}}
function finish(b,D){const m=D.mb.mesh();if(!m){b.dec=null;return}D.mesh=m;b.g.add(m);D.verts=D.mb.pos.length/3;D.items=D.mb.items;D.mb=null}
// ---------- inside (made the first time a building is hurt)
const SETS={
 home:[['bed',3],['sofa',3],['tv',2],['table',3,'chairs'],['fridge',2],['stove',2],['shelf',2],['plant',2],['desk',1],['bath',1],['toilet',1]],
 office:[['desk',6,'chair'],['cubicle',4],['shelf',1],['plant',2],['fridge',1],['table',1,'chairs']],
 retail:[['shelf',6],['counter',2,'reg'],['crate',2],['plant',1],['stool',1]],
 restaurant:[['table',7,'chairs'],['counter',2,'stools'],['fridge',1],['stove',1],['plant',1]],
 theater:[['seats',9],['podium',1],['plant',1],['piano',1]],
 hospital:[['hbed',6],['desk',1,'chair'],['plant',1],['fridge',1],['toilet',1]],
 school:[['desk',7,'chair'],['lockers',2],['podium',1],['shelf',1]],
 warehouse:[['crate',6,'two'],['barrel',4],['machine',3],['shelf',3]],
 bank:[['counter',3,'reg'],['desk',3,'chair'],['safe',1],['plant',2],['shelf',1]],
 hotel:[['bed',4],['tv',2],['desk',1,'chair'],['bath',1],['plant',1],['sofa',1]],
 library:[['shelf',8],['table',3,'chairs'],['desk',1,'chair'],['plant',1]],
 police:[['desk',5,'chair'],['shelf',1],['lockers',2],['table',1,'chairs']],
 museum:[['podium',6],['plant',2],['sofa',1]],
 factory:[['machine',6],['crate',2],['barrel',3],['shelf',1]],
 church:[['seats',10],['podium',1]],
 gas:[['shelf',5],['counter',2,'reg'],['fridge',3],['crate',1]]};
function ensureInterior(b){if(b.int!==undefined||!b.sp)return;b.int=null;const set=SETS[b.sp.int||'home']||SETS.home;if(!set)return;
 const mb=new MB(),att=new Map(),D={mb,att,mesh:null},{hx,hz}=frame(b),tot=set.reduce((a,e)=>a+e[1],0),stor=Math.max(1,...Array.from(b.hm)),cap=Math.min(150,30+stor*9);let placed=0;
 const rp=()=>{let r=Math.random()*tot;for(const e of set){r-=e[1];if(r<=0)return e}return set[0]};
 for(let s=0;s<stor&&placed<cap;s++){const g=b.sp.intG&&s===0?SETS[b.sp.intG]:null,use=g||set,cands=[];
  for(let k=1;k<b.nz-1;k++)for(let i=1;i<b.nx-1;i++){if(Hc(b,i,k)<=s||!b.occ[cidx(b,i,s*FLOOR,k)])continue;
   if(Hc(b,i-1,k)<=s||Hc(b,i+1,k)<=s||Hc(b,i,k-1)<=s||Hc(b,i,k+1)<=s)continue;cands.push([i,k])}
  if(!cands.length)continue;const used=new Set(),n=Math.min(Math.ceil(cands.length/9),Math.ceil(cap/stor)+2);
  for(let t=0;t<n*3&&used.size<n;t++){const[i,k]=cands[Math.floor(Math.random()*cands.length)],key=i+k*4096;if(used.has(key))continue;used.add(key);
   const tt=use.reduce((a,e)=>a+e[1],0);let r=Math.random()*tt,e=use[0];for(const q of use){r-=q[1];if(r<=0){e=q;break}}
   const x=i-hx+rnd(-.25,.25),z=k-hz+rnd(-.25,.25),y=s*FLOOR+1,yaw=Math.floor(rnd(0,4))*Math.PI/2+rnd(-.15,.15),anc=cidx(b,i,s*FLOOR,k);
   const o={col:pick([0xd05a80,0x5a8ad0,0xe0b84a,0x5ab090,0x9a6ad0,0xc8884a]),two:e[2]==='two',reg:e[2]==='reg'};
   addItem(b,D,e[0],x,y,z,yaw,o,anc);placed++;
   if(e[2]==='chairs'){const nch=Math.floor(rnd(2,5));for(let c=0;c<nch;c++){const a=c*Math.PI/2*(nch>3?1:2)+yaw,cx=Math.sin(a)*.85,cz=Math.cos(a)*.85;addItem(b,D,'chair',x+cx,y,z+cz,a+Math.PI,{col:o.col},anc);placed++}}
   else if(e[2]==='chair'){addItem(b,D,'chair',x+Math.sin(yaw)*.7,y,z+Math.cos(yaw)*.7,yaw+Math.PI,{col:o.col},anc);placed++}
   else if(e[2]==='stools'){for(let c=-1;c<=1;c++){addItem(b,D,'stool',x+Math.cos(yaw)*c*.7+Math.sin(yaw)*1,y,z-Math.sin(yaw)*c*.7+Math.cos(yaw)*1,0,{},anc);placed++}}}}
 const m=mb.mesh();if(!m)return;D.mesh=m;D.items=mb.items;b.g.add(m);b.int=D}
// ---------- breaking things
const _w=new V3();
function killItem(b,D,it,from,power){if(it.dead)return;it.dead=true;wipe(D.mesh,it);
 if(b.g.matrixWorld){_w.set(it.cx,it.cy,it.cz).applyMatrix4(b.g.matrixWorld);const up=b.up,n=it.r>1.5?3:2;
  for(let t=0;t<n;t++){const v=rndDir().multiplyScalar(rnd(1,4)).addScaledVector(up,rnd(1,4));if(from)v.addScaledVector(from,rnd(2,8)*(power||1));chunk(_w,v,rnd(.18,.4),it.col,rnd(1.5,3))}}}
function dropAnchor(b,c){for(const D of[b.dec,b.int]){if(!D)continue;const l=D.att.get(c);if(l){for(const it of l)killItem(b,D,it);D.att.delete(c)}}}
function killNear(b,L,rad,dir){for(const D of[b.dec,b.int]){if(!D)continue;for(const it of D.items){if(it.dead)continue;const dx=it.cx-L.x,dy=it.cy-L.y,dz=it.cz-L.z,rr=rad+it.r*.45;if(dx*dx+dy*dy+dz*dz<rr*rr)killItem(b,D,it,dir,1)}}}
export {dress,dropAnchor,ensureInterior,killNear};
