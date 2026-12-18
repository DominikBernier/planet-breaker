import {sfx} from '../audio/sound.js';
import {G,R} from '../core/constants.js';
import {TOON,scene} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {V3,ZERO,_c,_o,_v,clamp,pick,rnd,rndDir} from '../core/util.js';
import {dust} from '../fx/debris.js';
import {fxRing} from '../fx/effects.js';
import {THREE} from '../lib/three.js';
import {splat} from '../views/fx-models.js';
import {groundEditBegin,groundEditEnd} from '../views/ground.js';
import {addDanger,launchCar} from './cars.js';
import {FUR,GDX,GDY,GDZ,GR,HH,HMAP,HMASK,HW,_hn,hAt,stamp} from './terrain.js';
// ---------- water: a depth field on the height-map grid. it flows downhill cell to cell, rivers refill to their level,
// so craters near water flood, blasts throw it out and it rushes back in
const WL=-.85,WAT=new Float32Array(HW*HH),WSRC=new Uint8Array(HW*HH),WACT=new Uint8Array(HW*HH);let walist=[],wAcc=0,WT=[];const WTS=24,WNX=HW/WTS,WNY=Math.ceil(HH/WTS);
function wAt(p){const n=_hn.copy(p).normalize(),fx=(Math.atan2(n.z,n.x)+Math.PI)/(2*Math.PI)*HW,fy=(Math.asin(clamp(n.y,-1,1))+Math.PI/2)/Math.PI*(HH-1);
 const x0=Math.floor(fx),y0=Math.min(HH-2,Math.floor(fy)),tx=fx-x0,ty=fy-y0,xa=((x0%HW)+HW)%HW,xb=(xa+1)%HW;
 return(WAT[y0*HW+xa]*(1-tx)+WAT[y0*HW+xb]*tx)*(1-ty)+(WAT[(y0+1)*HW+xa]*(1-tx)+WAT[(y0+1)*HW+xb]*tx)*ty}
function waterDepth(p){const w=wAt(p);return w>.06?w:0}
function waterR(p){const w=wAt(p);return w>.06?R+hAt(p)+w:0} // radius of the water surface here, 0 if dry
function wWake(i){if(!WACT[i]){WACT[i]=1;walist.push(i)}}
function wDirty(i){const x=i%HW,y=(i/HW)|0,tx=(x/WTS)|0,ty=(y/WTS)|0;wTile(tx,ty);if(x%WTS===0)wTile((tx-1+WNX)%WNX,ty);if(y%WTS===0&&ty>0)wTile(tx,ty-1)}
function wTile(tx,ty){const k=ty*WNX+tx;if(!WT[k])WT[k]={mesh:null,dirty:true};else WT[k].dirty=true}
function initWater(){WAT.fill(0);WSRC.fill(0);WACT.fill(0);walist=[];WT=[];
 for(let i=0;i<HW*HH;i++)if(HMASK[i]===1&&HMAP[i]<WL-.05){WAT[i]=WL-HMAP[i];WSRC[i]=1;wDirty(i)}
 for(let k=0;k<WT.length;k++)if(WT[k])wBuild(k)}
function wStep(){const list=walist;walist=[];for(const i of list)WACT[i]=0;
 for(const i of list){let w=WAT[i];const h=HMAP[i];let moved=0;
  if(WSRC[i]&&h+w<WL){const a=Math.min(WL-h-w,.06);WAT[i]+=a;w+=a;moved+=a}
  if(w>.002){const x=i%HW,y=(i/HW)|0,s0=h+w,nb=[y*HW+(x+1)%HW,y*HW+(x+HW-1)%HW,y<HH-1?i+HW:-1,y>0?i-HW:-1],fl=[0,0,0,0];let tot=0;
   for(let k=0;k<4;k++){const j=nb[k];if(j<0)continue;const dh=s0-HMAP[j]-WAT[j];if(dh>.002){fl[k]=dh*.22;tot+=fl[k]}}
   if(tot>0){const sc=Math.min(1,w*.9/tot);for(let k=0;k<4;k++)if(fl[k]>0){const j=nb[k],a=fl[k]*sc;WAT[j]+=a;WAT[i]-=a;moved+=a;wWake(j);wDirty(j)}}}
  if(!WSRC[i]&&WAT[i]>0&&WAT[i]<.03){WAT[i]*=.92;if(WAT[i]<.002)WAT[i]=0;moved+=.001} // thin films soak away
  if(moved>3e-4){wWake(i);wDirty(i)}}}
function wWakeArea(n,rad){stamp(n,rad/R,i=>{wWake(i);wDirty(i)})}
let WIDX=null;const WMAT=TOON({vertexColors:true,transparent:true,opacity:.9});
function wBuild(k){const T0=WT[k],tx=k%WNX,ty=(k/WNX)|0,N=WTS+1;
 if(!T0.mesh){let any=false;for(let y=0;y<N&&!any;y++)for(let x=0;x<N;x++){const gy=Math.min(HH-1,ty*WTS+y),gx=(tx*WTS+x)%HW;if(WAT[gy*HW+gx]>.06){any=true;break}}
  if(!any){T0.dirty=false;return}
  if(!WIDX){const ix=[];for(let y=0;y<WTS;y++)for(let x=0;x<WTS;x++){const a=y*N+x;ix.push(a,a+N,a+1,a+1,a+N,a+N+1)}WIDX=new THREE.BufferAttribute(new Uint16Array(ix),1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*N*3),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*N*3),3));g.setIndex(WIDX);
  T0.mesh=new THREE.Mesh(g,WMAT);T0.mesh.frustumCulled=false;gs.world.add(T0.mesh)}
 const pa=T0.mesh.geometry.attributes.position.array,ca=T0.mesh.geometry.attributes.color.array;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const gy=Math.min(HH-1,ty*WTS+y),gx=(tx*WTS+x)%HW,i=gy*HW+gx,w=WAT[i],v=(y*N+x)*3;let r,dp=w;
  if(w>.06)r=R+HMAP[i]+w;else{let ws=-1e9;for(const j of[gy*HW+(gx+1)%HW,gy*HW+(gx+HW-1)%HW,gy<HH-1?i+HW:i,gy>0?i-HW:i])if(WAT[j]>.06)ws=Math.max(ws,HMAP[j]+WAT[j]);
   r=ws>-1e8?R+Math.min(ws,HMAP[i]-.15):R+HMAP[i]-1.4;dp=0}
  pa[v]=GDX[i]*r;pa[v+1]=GDY[i]*r;pa[v+2]=GDZ[i]*r;
  const sh=clamp(dp/1.8,0,1),fo=dp<.35?1-dp/.35:0;ca[v]=.62-.5*sh+.3*fo;ca[v+1]=.86-.36*sh+.1*fo;ca[v+2]=.92-.2*sh+.06*fo}
 T0.mesh.geometry.attributes.position.needsUpdate=true;T0.mesh.geometry.attributes.color.needsUpdate=true;T0.mesh.geometry.computeVertexNormals();T0.dirty=false}
function updWater(dt){wAcc+=dt;let n=0;while(wAcc>1/45&&n<3){wAcc-=1/45;n++;if(walist.length)wStep()}if(wAcc>.2)wAcc=0;
 let b=0;for(let k=0;k<WT.length&&b<10;k++)if(WT[k]&&WT[k].dirty){wBuild(k);b++}}
// water droplets for splashes and spray: little opaque beads with real gravity
const DRN=700,DROPS=[],drMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:0xffffff}),DRN);let drI=0;
for(let i=0;i<DRN;i++){DROPS.push({p:new V3(),v:new V3(),life:0,s:.2});drMesh.setMatrixAt(i,ZERO)}drMesh.frustumCulled=false;drMesh.setColorAt(0,new THREE.Color(0xffffff));scene.add(drMesh);
function drop(p,v,s,col){const d=DROPS[drI];d.blood=0;drMesh.setColorAt(drI,_c.set(col||pick([0xe8f8ff,0xbfeaf5,0x8fd8ec])));drI=(drI+1)%DRN;d.p.copy(p);d.v.copy(v);d.life=rnd(.8,1.5);d.s=s;drMesh.instanceColor.needsUpdate=true;return d}
function updDrops(dt){for(let i=0;i<DRN;i++){const d=DROPS[i];if(d.life<=0){if(d.s){d.s=0;drMesh.setMatrixAt(i,ZERO)}continue}
  d.life-=dt;d.v.addScaledVector(_v.copy(d.p).normalize(),-G*.7*dt).multiplyScalar(1-.6*dt);d.p.addScaledVector(d.v,dt);
  const gr=Math.max(GR(d.p),waterR(d.p));if(d.p.length()<gr&&d.v.dot(_v.copy(d.p).normalize())<0){d.life=0;if(d.blood&&Math.random()<.12)splat(d.p,rnd(.18,.4))}
  const k=d.life<=0?0:d.s*Math.min(1,d.life*3);_o.position.copy(d.p);_o.scale.setScalar(k);_o.updateMatrix();drMesh.setMatrixAt(i,_o.matrix)}drMesh.instanceMatrix.needsUpdate=true}
function splash(p,k){const wr=waterR(p)||p.length(),c=p.clone().setLength(wr),up=c.clone().normalize();
 for(let i=0;i<Math.round(60*k+14);i++){const a=rndDir().addScaledVector(up,-rndDir().dot(up)).normalize(),r=rnd(0,1.6*k);drop(c.clone().addScaledVector(a,r),a.multiplyScalar(rnd(2,7)*k).addScaledVector(up,rnd(6,17)*Math.sqrt(k)),rnd(.07,.17)*(.8+k*.3))}
 fxRing(c.clone().addScaledVector(up,.08),up,2.6*k+1,0xdff6ff,.5,.55);fxRing(c.clone().addScaledVector(up,.06),up,1.6*k+.6,0xbfeaf5,.35,.45);
 dust(c.clone().addScaledVector(up,.6*k),1.5*k,Math.round(2+2*k),0xd8eef6);sfx('splash',c,Math.min(1,.35+k*.4))}
function wake(p,v,k){const wr=waterR(p);if(!wr)return;const c=p.clone().setLength(wr),up=c.clone().normalize(),sd=new V3().crossVectors(v,up).normalize();
 for(let i=0;i<Math.round(3*k);i++){const sg=Math.random()<.5?1:-1;drop(c.clone().addScaledVector(sd,sg*rnd(.3,.9)),sd.clone().multiplyScalar(sg*rnd(2,5)*k).addScaledVector(up,rnd(3,7)*k).addScaledVector(v,-.05),rnd(.06,.13))}
 if(Math.random()<.35)fxRing(c.clone().addScaledVector(up,.06),up,1.2+k,0xdff6ff,.4,.7)}
// a blast that digs into water throws it out; the hole then floods back in from around it
function waterBlast(n,rad){let gone=0;stamp(n,(rad*.9)/R,(i,d)=>{if(WAT[i]>0){gone+=WAT[i];WAT[i]=0}});wWakeArea(n,rad+10);
 if(gone>2)splash(n.clone().setLength(R+hAt(n)),clamp(gone/60,.6,2.6))}

// dig a crater into the terrain and drag the ground, roads and water down with it
function crater(p,rad,depth){const n=p.clone().normalize(),edit=groundEditBegin(n,rad); // the ground mesh follows the height map (views/ground.js)
 if(typeof waterBlast==='function')waterBlast(n,rad);if(typeof addDanger==='function')addDanger(p,rad+30);for(const c of gs.cars)if(!c.dead&&!c.fly&&!c.held&&!c.thrown&&c.pos.distanceTo(p)<rad+2){const o=c.pos.clone().sub(p);o.addScaledVector(n,-o.dot(n));launchCar(c,o.lengthSq()>.01?o.normalize():rndDir())}
 stamp(n,(rad+5)/R,(i,d)=>{const f=d<rad?-depth*Math.cos(d/rad*Math.PI/2)**1.5:0,rim=d>rad*.75&&d<rad+5?1.6*Math.sin((d-rad*.75)/(rad*.25+5)*Math.PI):0;HMAP[i]=Math.min(HMAP[i],0)+f+rim;HMASK[i]=4});
 groundEditEnd(edit,n,rad)}
// plough a furrow from a to b (half-width w): a rounded channel with the dirt pushed up in a bank on each side
function trench(a,b,w,depth){const mid=a.clone().add(b).multiplyScalar(.5),n=mid.normalize(),A=a.clone().setLength(R),ab=b.clone().setLength(R).sub(A),L2=ab.lengthSq()||1,half=Math.sqrt(L2)/2,bank=w*.95,rad=half+w+bank;
 const at=(x,y,z)=>{const t=((x-A.x)*ab.x+(y-A.y)*ab.y+(z-A.z)*ab.z)/L2,k=clamp(t,0,1);return{t,d:Math.hypot(x-A.x-ab.x*k,y-A.y-ab.y*k,z-A.z-ab.z*k)}};
 const edit=groundEditBegin(n,rad);
 stamp(n,rad/R,i=>{const{t,d}=at(GDX[i]*R,GDY[i]*R,GDZ[i]*R),o=FUR[i];let v=o;
  if(d<w)v=Math.min(o,-depth*Math.cos(d/w*Math.PI/2)**.8);else if(d<w+bank&&t>=0&&t<=1&&o>=0)v=Math.max(o,depth*.5*Math.sin((d-w)/bank*Math.PI)*(.7+.6*Math.abs(Math.sin(i*12.9898))));
  if(v!==o){FUR[i]=v;HMAP[i]+=v-o;if(WAT[i]>0)wDirty(i);wWake(i)}});
 groundEditEnd(edit,n,rad,p=>{const d=at(p.x*R,p.y*R,p.z*R).d;return d<w?{s:.5,c:DUG}:d<w+bank?{s:.5*(1-(d-w)/bank),c:BANK}:null})}
const DUG=[.27,.17,.2],BANK=[.5,.36,.3];
// the ground split open around an impact: jagged cracks running out from the crater edge (r0) to about r1, forking as
// they go, dug into the height map and coloured (glowing red at the bottom, charred walls, scorched land around).
// Like craters, they stay for good. o: {count, width (half-width at the start, m), depth (m)}
function cracks(p,r0,r1,o){const n=p.clone().normalize(),C=n.clone().multiplyScalar(R),segs=[];
 const walk=(a,dir,len,w,dep,gen)=>{let q=a.clone(),d=dir.clone(),s=0;const step=6;
  while(s<len){const k=s/len,u=q.clone().normalize();d.applyAxisAngle(u,rnd(-.42,.42));d.addScaledVector(u,-d.dot(u)).normalize();
   const b=q.clone().addScaledVector(d,step*rnd(.8,1.2)).setLength(R),f=1-k*.75;segs.push({a:q,b,w:Math.max(1.5,w*f),dep:dep*(.4+.6*f)});q=b;s+=step;
   if(gen<2&&k<.75&&Math.random()<.22){const sd=Math.random()<.5?1:-1,bd=d.clone().applyAxisAngle(u,sd*rnd(.45,.9));walk(q,bd,(len-s)*rnd(.35,.65),w*f*.7,dep*f*.7,gen+1)}}};
 const t0=new V3(1,0,0);if(Math.abs(t0.dot(n))>.9)t0.set(0,0,1);t0.addScaledVector(n,-t0.dot(n)).normalize();const a0=rnd(0,6.28);
 for(let i=0;i<o.count;i++){const d=t0.clone().applyAxisAngle(n,a0+i/o.count*6.2832+rnd(-.25,.25));walk(C.clone().addScaledVector(d,r0).setLength(R),d,(r1-r0)*rnd(.7,1.05),o.width*rnd(.8,1.2),o.depth*rnd(.8,1.2),0)}
 // how deep a point is inside a crack (0..1) and how close it is to one (lip)
 const at=(x,y,z)=>{let in_=0,dep=0,lip=0;for(const g of segs){const ax=g.a.x,ay=g.a.y,az=g.a.z,bx=g.b.x-ax,by=g.b.y-ay,bz=g.b.z-az,L2=bx*bx+by*by+bz*bz||1,
   t=clamp(((x-ax)*bx+(y-ay)*by+(z-az)*bz)/L2,0,1),dx=x-ax-bx*t,dy=y-ay-by*t,dz=z-az-bz*t,dd=Math.sqrt(dx*dx+dy*dy+dz*dz);
   if(dd<g.w){const k=1-dd/g.w;if(k*g.dep>in_*dep||!dep){in_=k;dep=g.dep}}else if(dd<g.w+2.2)lip=Math.max(lip,1-(dd-g.w)/2.2)}return{in_,dep,lip}};
 const rad=r1+8,edit=groundEditBegin(n,rad);
 stamp(n,rad/R,i=>{const{in_,dep,lip}=at(GDX[i]*R,GDY[i]*R,GDZ[i]*R);let v=0;if(in_>0)v=-dep*Math.pow(in_,.45);else if(lip>0)v=.45*Math.sin(lip*Math.PI);
  if(v){HMAP[i]+=v;HMASK[i]=4;if(WAT[i]>0)wDirty(i);wWake(i)}});
 groundEditEnd(edit,n,rad,u=>{const{in_,lip}=at(u.x*R,u.y*R,u.z*R);if(in_>.55)return{s:.95,c:CRACK_HOT};if(in_>0)return{s:.92,c:CRACK_WALL};
  const dc=u.angleTo(n)*R,sc=dc<r1?.45*(1-dc/r1)+.15:0;return lip>0?{s:Math.max(sc,.6*lip),c:SCORCH}:sc>0?{s:sc,c:SCORCH}:null})}
const CRACK_HOT=[.78,.2,.06],CRACK_WALL=[.1,.04,.05],SCORCH=[.2,.11,.1];

export {WAT,cracks,crater,drop,initWater,splash,trench,updDrops,updWater,wake,walist,waterDepth,waterR};
