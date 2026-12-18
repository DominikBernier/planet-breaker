import {BOXG,CONE,CYL,G,ICO} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,YAX,_m,_q,_v,_v2,basis,perp,rnd,rndDir} from '../core/util.js';
import {capDist,damageEnemy} from '../enemies/enemies.js';
import {THREE} from '../lib/three.js';
import {solidAt} from './buildings.js';
import {cmap} from './mapping.js';
import {GR} from './terrain.js';
// ---------- props: everyday city clutter in one instanced mesh per type; anything nearby gets knocked flying
const PM=(x,y,z,sx,sy,sz,rx,ry,rz)=>new THREE.Matrix4().compose(new V3(x,y,z),new Q4().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new V3(sx,sy,sz));
function mergeParts(parts){const pos=[],col=[];for(const[geo,color,mtx]of parts){const g=(geo.index?geo.toNonIndexed():geo.clone()).applyMatrix4(mtx),p=g.attributes.position.array,c=new THREE.Color(color);
 for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);col.push(c.r,c.g,c.b)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g}
const DK=0x3a3450,PT={
 treeA:{h:4.4,r:.7,m:1,p:[[CYL,0x2f6f7a,PM(0,1.6,0,.32,3.2,.32)],[ICO,0xff7ab8,PM(0,3.6,0,1.3,1,1.3)],[ICO,0xff9ccf,PM(.6,3,.4,.7,.6,.7)]]},
 treeB:{h:4.4,r:.7,m:1,p:[[CYL,0x2f6f7a,PM(0,1.6,0,.32,3.2,.32)],[ICO,0x7ff0e0,PM(0,3.5,0,1.2,1.1,1.2)],[ICO,0xc59bff,PM(-.5,3.1,-.3,.7,.6,.7)]]},
 lamp:{h:4.4,r:.3,m:.6,p:[[CYL,DK,PM(0,2.1,0,.16,4.2,.16)],[BOXG,DK,PM(0,4.15,.5,.1,.1,1.1)],[BOXG,0xfff1a8,PM(0,4.02,1,.45,.18,.6)]]},
 bench:{h:1.1,r:.9,m:.8,p:[[BOXG,0xd98a5a,PM(0,.5,0,1.8,.14,.6)],[BOXG,0xd98a5a,PM(0,.85,.27,1.8,.45,.1)],[BOXG,DK,PM(-.8,.25,0,.1,.5,.5)],[BOXG,DK,PM(.8,.25,0,.1,.5,.5)]]},
 kiosk:{h:2.6,r:1.4,m:2.2,p:[[BOXG,0xf7e4c6,PM(0,.55,0,2.4,1.1,1.6)],[BOXG,0xffffff,PM(0,1.16,0,2.6,.12,1.8)],[CYL,DK,PM(-1.1,1.8,.7,.08,1.3,.08)],[CYL,DK,PM(1.1,1.8,.7,.08,1.3,.08)],
  [BOXG,0xff5c8a,PM(0,2.45,.1,2.8,.14,2.2,.14)],[BOXG,0xffffff,PM(-.75,2.46,.1,.45,.16,2.2,.14)],[BOXG,0xffffff,PM(.75,2.46,.1,.45,.16,2.2,.14)]]},
 dumpster:{h:1.4,r:1.1,m:1.8,p:[[BOXG,0x3f9c8c,PM(0,.62,0,2,1.2,1.2)],[BOXG,0x2f6f7a,PM(0,1.28,0,2.05,.12,1.25)]]},
 crates:{h:2,r:.7,m:.7,p:[[BOXG,0xc89a5a,PM(0,.45,0,.9,.9,.9)],[BOXG,0xd8aa6a,PM(.15,1.3,.05,.8,.8,.8,0,.5)]]},
 cone:{h:.8,r:.35,m:.2,p:[[CONE,0xff8a3c,PM(0,.42,0,.35,.33,.35)],[BOXG,0xff8a3c,PM(0,.03,0,.6,.06,.6)]]},
 hydrant:{h:.95,r:.3,m:.5,p:[[CYL,0xff4f6a,PM(0,.4,0,.35,.8,.35)],[ICO,0xff4f6a,PM(0,.85,0,.2,.15,.2)],[BOXG,0xff4f6a,PM(0,.5,0,.6,.12,.12)]]},
 planter:{h:1.3,r:.8,m:1.2,p:[[BOXG,0x8c84a6,PM(0,.3,0,1.4,.6,1.4)],[ICO,0x3fae95,PM(0,.85,0,.7,.5,.7)]]},
 busstop:{h:2.7,r:1.6,m:1.6,p:[[BOXG,0x7ff5e9,PM(0,2.6,0,3.1,.12,1.4)],[BOXG,0xaee4ff,PM(0,1.5,-.6,3,1.8,.08)],[CYL,DK,PM(-1.45,1.3,-.6,.1,2.6,.1)],[CYL,DK,PM(1.45,1.3,-.6,.1,2.6,.1)],[BOXG,0xd98a5a,PM(0,.5,-.3,2.4,.12,.5)]]},
 fountain:{h:2.6,r:2.6,m:5,p:[[CYL,0xb9b4cc,PM(0,.3,0,5,.6,5)],[CYL,0x7ff0e0,PM(0,.56,0,4.4,.1,4.4)],[CYL,0xcfcae0,PM(0,1,0,.9,1.4,.9)],[CYL,0xb9b4cc,PM(0,1.75,0,2.2,.25,2.2)],[CYL,0x7ff0e0,PM(0,1.9,0,1.9,.08,1.9)],[CONE,0xaaf6ff,PM(0,2.5,0,.5,.9,.5)]]},
 statue:{h:3.6,r:.9,m:4,p:[[BOXG,0xb9b4cc,PM(0,.6,0,1.5,1.2,1.5)],[BOXG,0x9a95b0,PM(0,1.3,0,1.8,.2,1.8)],[CYL,0xb08a5a,PM(0,2.2,0,.6,1.6,.5)],[ICO,0xb08a5a,PM(0,3.2,0,.5,.5,.5)],[BOXG,0xb08a5a,PM(.45,2.6,0,.2,1,.2,0,0,-.6)]]},
 newsstand:{h:2.4,r:1.1,m:1.6,p:[[BOXG,0x3f7ad9,PM(0,.7,0,1.7,1.4,1.1)],[BOXG,0xffe08a,PM(0,1.1,.58,1.4,.5,.05)],[BOXG,0xff5c8a,PM(0,1.6,.1,2.1,.12,1.6)],[BOXG,0xf6f4fb,PM(0,1.72,.1,2.1,.08,.4)]]},
 trashcan:{h:1,r:.35,m:.4,p:[[CYL,0x6c6788,PM(0,.45,0,.55,.9,.55)],[CYL,0x4a4668,PM(0,.95,0,.6,.1,.6)]]},
 flowerbed:{h:.8,r:1,m:.5,p:[[BOXG,0xb9b4cc,PM(0,.2,0,2,.4,1.2)],[ICO,0xff7ab8,PM(-.6,.5,0,.5,.35,.5)],[ICO,0xffd24a,PM(0,.55,.1,.5,.35,.5)],[ICO,0xc59bff,PM(.6,.5,-.1,.5,.35,.5)],[ICO,0x3fae95,PM(0,.45,-.3,.9,.3,.4)]]},
 phonebox:{h:2.5,r:.6,m:.9,p:[[BOXG,0xe05468,PM(0,1.2,0,1,2.4,1)],[BOXG,0xaee4ff,PM(0,1.35,.51,.7,1.5,.03)],[BOXG,0xb83a4c,PM(0,2.42,0,1.1,.1,1.1)]]},
 tlight:{h:4.6,r:.3,m:.6,p:[[CYL,DK,PM(0,2.2,0,.14,4.4,.14)],[BOXG,DK,PM(0,3.9,.25,.34,1,.3)],[ICO,0xff4f6a,PM(0,4.2,.42,.2,.2,.1)],[ICO,0xffd24a,PM(0,3.9,.42,.2,.2,.1)],[ICO,0x6fe08a,PM(0,3.6,.42,.2,.2,.1)]]},
 mailbox:{h:1.3,r:.3,m:.4,p:[[CYL,DK,PM(0,.45,0,.1,.9,.1)],[BOXG,0x3d7bd9,PM(0,1.05,0,.5,.5,.4)]]}};
for(const k in PT){const t=PT[k];t.geo=mergeParts(t.p);t.mat=TOON({vertexColors:true});t.TY=new THREE.Matrix4().makeTranslation(0,-t.h/2,0)}
gs.props=[];
function addProp(type,u,v,yaw){const t=PT[type],up=cmap(u,v,0).normalize(),g=GR(up),p=up.clone().multiplyScalar(g+t.h/2);
 if(solidAt(up.clone().multiplyScalar(g+1))||solidAt(up.clone().multiplyScalar(g+.3)))return;
 const q=new Q4();basis(up,perp(up),q);q.multiply(_q.setFromAxisAngle(YAX,yaw===undefined?rnd(0,6.28):yaw));
 gs.props.push({type,t,p,q,vel:new V3(),w:new V3(),ws:0,st:0,id:-1,hit:0})}
function initProps(){const by={};for(const pr of gs.props){(by[pr.type]=by[pr.type]||[]).push(pr)}
 for(const k in by){const t=PT[k],m=new THREE.InstancedMesh(t.geo,t.mat,by[k].length);m.frustumCulled=false;t.mesh=m;
  by[k].forEach((pr,i)=>{pr.id=i;setPropM(pr)});gs.world.add(m)}}
function setPropM(pr){_m.compose(pr.p,pr.q,_v2.set(1,1,1)).multiply(pr.t.TY);pr.t.mesh.setMatrixAt(pr.id,_m);pr.t.mesh.instanceMatrix.needsUpdate=true}
// anything within rad gets thrown outward from p (plus along dir), harder the closer it is
function knockProps(p,rad,power,dir){const r2=rad*rad;
 for(const pr of gs.props){const d2=pr.p.distanceToSquared(p);if(d2>r2)continue;const d=Math.sqrt(d2),f=(1-d/rad)*power/Math.sqrt(pr.t.m)+3,up=_v.copy(pr.p).normalize();
  const away=pr.p.clone().sub(p);away.addScaledVector(up,-away.dot(up));if(away.lengthSq()<1e-4)away.copy(perp(up));away.normalize();
  pr.vel.copy(away).multiplyScalar(f).addScaledVector(up,f*.6+2);if(dir)pr.vel.addScaledVector(dir,f*.45);pr.w.copy(rndDir());pr.ws=rnd(4,11)/Math.sqrt(pr.t.m);pr.st=1;pr.hit=0}}
function updProps(dt){const pu=_v2.copy(P.pos).normalize(),ps=P.vel.length();
 for(const pr of gs.props){
  if(pr.st!==1){if(ps>5&&!P.fly&&pr.p.distanceToSquared(P.pos)<(pr.t.r+.6)**2)knockProps(pr.p.clone().addScaledVector(P.vel,-.1/ps),pr.t.r+1,ps*.8,P.vel.clone().normalize());continue}
  const up=_v.copy(pr.p).normalize();pr.vel.addScaledVector(up,-G*dt);const prev=pr.p.clone();pr.p.addScaledVector(pr.vel,dt);
  pr.q.premultiply(_q.setFromAxisAngle(pr.w,pr.ws*dt));
  if(solidAt(pr.p)){pr.p.copy(prev);pr.vel.multiplyScalar(-.3)}
  const fl=GR(pr.p)+pr.t.r*.45,r=pr.p.length();
  if(r<fl){pr.p.multiplyScalar(fl/r);const vr=pr.vel.dot(up);if(vr<0)pr.vel.addScaledVector(up,-vr*1.35);pr.vel.multiplyScalar(.7);pr.ws*=.6;
   if(pr.vel.lengthSq()<.8){pr.st=2;pr.vel.set(0,0,0)}}
  if(!pr.hit)for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,pr.p)<pr.t.r){damageEnemy(e,25*pr.t.m,pr.vel.clone().normalize());pr.hit=1;break}
  setPropM(pr)}}
export {PT,addProp,initProps,knockProps,updProps};
