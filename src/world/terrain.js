import {CYL,ICO,ORBG,R,RW,cmat} from '../core/constants.js';
import {gs} from '../core/state.js';
import {V3,_v2,_w,clamp,orient,perp,pick,ri,rnd} from '../core/util.js';
import {THREE} from '../lib/three.js';
// ---------- scenery
function makeTree(d){const g=new THREE.Group(),h=rnd(2.5,6),st=new THREE.Mesh(CYL,cmat(0x2f6f7a));st.scale.set(.32,h,.32);st.position.y=h/2;g.add(st);
 const col=pick([0xff7ab8,0x7ff0e0,0xc59bff,0xffb36b]);for(let i=0;i<ri(1,3);i++){const b=new THREE.Mesh(ICO,cmat(col));b.scale.set(rnd(.9,1.7),rnd(.7,1.2),rnd(.9,1.7));b.position.set(rnd(-.5,.5),h+rnd(-.6,.4),rnd(-.5,.5));g.add(b)}
 g.scale.setScalar(rnd(.8,1.4));g.position.copy(d).multiplyScalar(R);orient(g,d,perp(d));g.rotateY(rnd(0,6));gs.world.add(g)}
function makeRock(d){const m=new THREE.Mesh(ORBG,cmat(pick([0x6fd6e8,0xb28cff,0xff9ccf])));m.scale.set(rnd(.8,1.8),rnd(1.5,4),rnd(.8,1.8));m.position.copy(d).multiplyScalar(GR(d)+.4);orient(m,d,perp(d));m.rotateX(rnd(-.4,.4));m.rotateZ(rnd(-.4,.4));gs.world.add(m)}

// ---------- terrain: a height map over the whole planet (mountains, riverbeds, gentle hills), flattened under cities and roads
const HW=720,HH=360,HMAP=new Float32Array(HW*HH),HMASK=new Uint8Array(HW*HH),GDX=new Float32Array(HW*HH),GDY=new Float32Array(HW*HH),GDZ=new Float32Array(HW*HH);
for(let y=0;y<HH;y++){const lat=y/(HH-1)*Math.PI-Math.PI/2;for(let x=0;x<HW;x++){const lon=x/HW*2*Math.PI-Math.PI,i=y*HW+x;GDX[i]=Math.cos(lat)*Math.cos(lon);GDY[i]=Math.sin(lat);GDZ[i]=Math.cos(lat)*Math.sin(lon)}}
function stamp(c,ang,fn){const n=c.clone().normalize(),lat0=Math.asin(clamp(n.y,-1,1)),lon0=Math.atan2(n.z,n.x),ca=Math.cos(ang);
 const y0=Math.max(0,Math.floor((lat0-ang+Math.PI/2)/Math.PI*(HH-1))),y1=Math.min(HH-1,Math.ceil((lat0+ang+Math.PI/2)/Math.PI*(HH-1)));
 for(let y=y0;y<=y1;y++){const lat=y/(HH-1)*Math.PI-Math.PI/2,cl=Math.cos(lat),dl=cl<.02?Math.PI:Math.min(Math.PI,ang/cl+.01);
  const x0=Math.floor((lon0-dl+Math.PI)/(2*Math.PI)*HW),x1=Math.ceil((lon0+dl+Math.PI)/(2*Math.PI)*HW);
  for(let xx=x0;xx<=x1;xx++){const x=((xx%HW)+HW)%HW,i=y*HW+x,d=GDX[i]*n.x+GDY[i]*n.y+GDZ[i]*n.z;if(d<ca)continue;fn(i,Math.acos(Math.min(1,d))*R)}}}
// ground moved by low, fast flight (trench() in water.js): how far each cell is from where it was, so flying over
// the same spot again does not dig deeper and deeper
const FUR=new Float32Array(HW*HH);
const _hn=new V3();
function hAt(p){const n=_hn.copy(p).normalize(),fx=(Math.atan2(n.z,n.x)+Math.PI)/(2*Math.PI)*HW,fy=(Math.asin(clamp(n.y,-1,1))+Math.PI/2)/Math.PI*(HH-1);
 const x0=Math.floor(fx),y0=Math.min(HH-2,Math.floor(fy)),tx=fx-x0,ty=fy-y0,xa=((x0%HW)+HW)%HW,xb=(xa+1)%HW;
 return(HMAP[y0*HW+xa]*(1-tx)+HMAP[y0*HW+xb]*tx)*(1-ty)+(HMAP[(y0+1)*HW+xa]*(1-tx)+HMAP[(y0+1)*HW+xb]*tx)*ty}
const cellAt=p=>{const n=_hn.copy(p).normalize();return Math.round((Math.asin(clamp(n.y,-1,1))+Math.PI/2)/Math.PI*(HH-1))*HW+((Math.round((Math.atan2(n.z,n.x)+Math.PI)/(2*Math.PI)*HW)%HW)+HW)%HW};
const maskAt=p=>HMASK[cellAt(p)],furrowAt=p=>FUR[cellAt(p)];
gs.bridges=[];const _gA=new V3(),_gB=new V3();
function GR(p){let g=R+hAt(p);if(gs.bridges.length){for(const b of gs.bridges){if(b.c.distanceToSquared(p)>b.r2)continue;
 for(let i=1;i<b.wp.length;i++){const a=b.wp[i-1],c=b.wp[i],ab=_v2.subVectors(c,a),t=clamp(_w.subVectors(p,a).dot(ab)/ab.lengthSq(),0,1);
  if(_gB.copy(a).addScaledVector(ab,t).distanceTo(p)<RW/2+1&&p.length()>R-.6){g=Math.max(g,R+.08);break}}}}return g}

// terrain meshes, and lookup buckets so craters only touch nearby vertices
const terrainMeshes=[];
// direction buckets over terrain vertices so craters only touch nearby vertices
const BK=.03,NLO=Math.ceil(2*Math.PI/BK);
function terrCand(m,n,a){const pa=m.geometry.attributes.position,arr=pa.array;let bk=m.userData.bk;
 if(!bk){bk=m.userData.bk=new Map();for(let i=0;i<pa.count;i++){const x=arr[i*3],y=arr[i*3+1],z=arr[i*3+2],l=Math.hypot(x,y,z),k=Math.floor((Math.asin(y/l)+1.5708)/BK)*NLO+Math.floor((Math.atan2(z,x)+Math.PI)/BK);let L=bk.get(k);if(!L)bk.set(k,L=[]);L.push(i)}}
 const lat=Math.asin(clamp(n.y,-1,1)),polar=Math.abs(lat)+a>1.4;
 const lon=Math.atan2(n.z,n.x),da=polar?0:a/Math.cos(Math.abs(lat)+a),la0=Math.floor((lat-a+1.5708)/BK),la1=Math.floor((lat+a+1.5708)/BK),lo0=polar?0:Math.floor((lon-da+Math.PI)/BK),lo1=polar?NLO-1:Math.floor((lon+da+Math.PI)/BK),out=[];
 for(let la=la0;la<=la1;la++)for(let lo=lo0;lo<=lo1;lo++){const L=bk.get(la*NLO+((lo%NLO)+NLO)%NLO);if(L)for(const i of L)out.push(i)}return out}
const craters=[];
export {FUR,GDX,GDY,GDZ,GR,HH,HMAP,HMASK,HW,_hn,craters,furrowAt,hAt,makeRock,maskAt,stamp,terrCand,terrainMeshes};
