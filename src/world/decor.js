import {FLOOR} from '../core/constants.js';
import {V3,pick,rnd,rndDir} from '../core/util.js';
import {chunk} from '../fx/debris.js';
import {KITS,MB,wipe} from '../views/city-kit.js';
import {planFloor} from './rooms.js';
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
// ---------- inside (made the first time a building is hurt): every storey is cut into rooms by rooms.js, then furnished
const UPPER={shopsRow:'home',restaurant:'home',bank:'office',theater:'office',cinema:'office',fire:'office',cityhall:'office',police:'police',church:'church'};
function bestRect(ok,nx,nz){// largest rectangle of free cells (histogram method)
 const h=new Int16Array(nx);let best=null,ba=0;
 for(let k=0;k<nz;k++){for(let i=0;i<nx;i++)h[i]=ok(i,k)?h[i]+1:0;
  const st=[];for(let i=0;i<=nx;i++){const cur=i===nx?0:h[i];let start=i;while(st.length&&st[st.length-1][1]>=cur){const[si,sh]=st.pop();const ar=sh*(i-si);if(ar>ba){ba=ar;best={i0:si,i1:i-1,k0:k-sh+1,k1:k}}start=si}st.push([start,cur])}}
 return best}
// the plan of one storey (cached): which rectangle of floor is free, the rooms in it, and where people can stand
function floorPlan(b,s){const pl=b.plans||(b.plans=[]);if(pl[s]!==undefined)return pl[s];pl[s]=null;
 const ok=(i,k)=>i>0&&k>0&&i<b.nx-1&&k<b.nz-1&&Hc(b,i,k)>s&&Hc(b,i-1,k)>s&&Hc(b,i+1,k)>s&&Hc(b,i,k-1)>s&&Hc(b,i,k+1)>s&&b.occ[cidx(b,i,s*FLOOR,k)]&&!b.occ[cidx(b,i,s*FLOOR+1,k)];
 const rc=bestRect(ok,b.nx,b.nz);if(!rc||(rc.i1-rc.i0<2)||(rc.k1-rc.k0<2))return null;
 const kind=s>0&&UPPER[b.arch]?UPPER[b.arch]:s===0&&b.sp.intG?b.sp.intG:b.sp.int||'home';
 const E=planFloor(kind,{x0:rc.i0-.5,x1:rc.i1+.5,z0:rc.k0-.5,z1:rc.k1+.5},s,b.arch==='house'?'house':'x');
 const{hx,hz}=frame(b),inR=(x,z)=>{const i=Math.round(x),k=Math.round(z);return i>=rc.i0&&i<=rc.i1&&k>=rc.k0&&k<=rc.k1?[i,k]:null};
 const spots=[];for(const sp of E.spots)if(inR(sp[0],sp[1]))spots.push({x:sp[0]-hx,y:s*FLOOR+1.05,z:sp[1]-hz});
 return pl[s]={E,rc,inR,spots}}
const storeys=b=>{if(b.stor)return b.stor;let n=1;for(let c=0;c<b.hm.length;c++)if(b.hm[c]>n)n=b.hm[c];return b.stor=n};
// a place where a person can stand inside the building, in the building's own space (or null)
function peekSpot(b){if(!b.sp)return null;for(let t=0;t<4;t++){const pl=floorPlan(b,Math.floor(Math.random()*storeys(b)));if(pl&&pl.spots.length){const p=pick(pl.spots);return new V3(p.x,p.y,p.z)}}return null}
function ensureInterior(b){if(b.int!==undefined||!b.sp)return;b.int=null;
 const mb=new MB(),att=new Map(),D={mb,att,mesh:null},{hx,hz}=frame(b),stor=storeys(b),cap=700;let placed=0;
 for(let s=0;s<stor&&placed<cap;s++){const pl=floorPlan(b,s);if(!pl)continue;const{E,rc,inR}=pl,y=s*FLOOR+1;
  for(const w of E.walls){const ax=w.ax,c=w.c,segs=[];
   const pushSolid=(p0,p1)=>{const n=Math.max(1,Math.ceil((p1-p0)/3));for(let q=0;q<n;q++)segs.push([p0+(p1-p0)*q/n,p0+(p1-p0)*(q+1)/n,0])};
   if(w.door>=0){pushSolid(w.a0,w.door-.55);segs.push([w.door-.55,w.door+.55,1]);pushSolid(w.door+.55,w.a1)}else pushSolid(w.a0,w.a1);
   for(const[p0,p1,lin]of segs){const m=(p0+p1)/2,x=ax==='x'?m:c,z=ax==='x'?c:m,cell=inR(x,z);if(!cell)continue;
    addItem(b,D,'pwall',x-hx,y,z-hz,ax==='x'?0:Math.PI/2,{len:p1-p0,lintel:!!lin,rr:Math.max(1.1,(p1-p0)*.55)},cidx(b,cell[0],s*FLOOR,cell[1]));placed++}}
  for(const it of E.items){const cell=inR(it.x,it.z);if(!cell)continue;
   addItem(b,D,it.kit,it.x-hx,y,it.z-hz,it.yaw+rnd(-.04,.04),it.o,cidx(b,cell[0],s*FLOOR,cell[1]));placed++}}
 const m=mb.mesh();if(!m)return;D.mesh=m;D.items=mb.items;b.g.add(m);b.int=D}
// ---------- breaking things
const _w=new V3(),_w2=new V3();
function killItem(b,D,it,from,power){if(it.dead)return;it.dead=true;wipe(D.mesh,it);
 if(b.g.matrixWorld){_w.set(it.cx,it.cy,it.cz).applyMatrix4(b.g.matrixWorld);const up=b.up,n=Math.max(3,Math.min(9,Math.round(it.r*4))),sz=Math.max(.14,Math.min(.55,it.r*.32)),pw=power||1;
  for(let t=0;t<n;t++){const v=rndDir().multiplyScalar(rnd(1.5,5)).addScaledVector(up,rnd(1,4.5));if(from)v.addScaledVector(from,rnd(3,11)*pw);
   _w2.copy(_w).addScaledVector(rndDir(),it.r*.4);chunk(_w2,v,rnd(sz*.6,sz*1.2),t%3===2?0x6a4a30:it.col,rnd(3,6))}}}
function dropAnchor(b,c){for(const D of[b.dec,b.int]){if(!D)continue;const l=D.att.get(c);if(l){for(const it of l)killItem(b,D,it);D.att.delete(c)}}}
function killNear(b,L,rad,dir){for(const D of[b.dec,b.int]){if(!D)continue;for(const it of D.items){if(it.dead)continue;const dx=it.cx-L.x,dy=it.cy-L.y,dz=it.cz-L.z,rr=rad+it.r*.45;if(dx*dx+dy*dy+dz*dz<rr*rr)killItem(b,D,it,dir,1)}}}
export {dress,dropAnchor,ensureInterior,killNear,peekSpot};
