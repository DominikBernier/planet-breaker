import {SZ} from '../core/constants.js';
import {sfx} from '../audio/sound.js';
import {camera,scene} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,damp,pick,rnd,rndDir} from '../core/util.js';
import {fxRing} from '../fx/effects.js';
import {airAt} from '../hero/flight.js';
import {THREE} from '../lib/three.js';
import {starFlash} from '../render/look.js';
import {sparkV} from './hero.js';
import {FLIGHT_CONFIG,PHASE_CONFIG,TOP_PHASE} from '../hero/flight-config.js';
import {flightPhase} from '../hero/flight-phase.js';
// ---------- flight aura: the air the hero pushes through, read from the speed phase and its progress (flight-phase.js) (hero/flight.js)
// stage 1 a few white streaks of wind, 2 many of them, 3 fire licking over it, 4 a huge comet of fire.
// The wind is a bundle of separate ribbons, each with its own path, length and timing, so it never reads as an even
// ring. The fire is teardrop shells, nose forward (+Z) and tail open, drawn mostly at the rim so the hero stays visible.
// All of it thins out with the air: in space there is none, and views/space-rush.js takes over.
// Both trail behind turns: the nose eases toward the flight direction and the tail follows later (uniform bend).
const VERT=`uniform float rad,len,flare,rough,time;uniform vec3 bend;varying vec3 vN,vV;varying float vU;varying vec2 vA;
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 shell(float u,float a){vec2 d=vec2(cos(a),sin(a));float k=min(u/.22,1.),r=rad*sqrt(max(0.,1.-(1.-k)*(1.-k)))*(1.+flare*u);
 r*=1.+rough*u*(n3(vec3(d*1.6,u*4.+time*7.))-.45)*2.;return vec3(d*r,2.3-u*len)+bend*len*u*u;}
void main(){float u=uv.y,a=uv.x*6.2831853;vec3 p=shell(u,a),du=shell(min(u+.01,1.01),a)-p,da=shell(max(u,.012),a+.03)-shell(max(u,.012),a);
 vec3 n=cross(da,du);n=length(n)>1e-7?normalize(n):vec3(0,0,1);vec4 mv=modelViewMatrix*vec4(p,1.);
 vN=normalMatrix*n;vV=-mv.xyz;vU=u;vA=vec2(cos(a),sin(a));gl_Position=projectionMatrix*mv;}`;
const HEAD=`uniform float time,op;varying vec3 vN,vV;varying float vU;varying vec2 vA;
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// wind: tapered ribbons that start ahead of the hero, part around him and stream off behind
const RIBV=`attribute vec4 seed;uniform float rad,len,flare,time,dens,wid;uniform vec3 bend;varying float vS,vE,vK;varying float vY;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
float A0,RR,SW,LL;
vec3 path(float u){float k=smoothstep(0.,.3,u),a=A0+SW*u+.1*sin(u*8.+A0*3.),r=rad*RR*(.22+.78*k+flare*u*u);return vec3(cos(a)*r,sin(a)*r,2.8-u*LL)+bend*LL*u*u;}
void main(){float c=time*(.9+1.1*seed.y)+seed.z*9.,cy=floor(c),ph=c-cy,q=seed.w*37.+cy;
 A0=6.2832*h1(q);RR=mix(.7,1.5,h1(q+3.1));SW=(h1(q+5.7)-.5)*1.5;LL=len*mix(.55,1.25,h1(q+8.3));float L=mix(.18,.55,h1(q+11.9));
 float s=position.x+.5,u=ph*(1.+L)-s*L;vE=smoothstep(0.,.08,u)*smoothstep(1.,.6,u);u=clamp(u,0.,1.);
 vec4 p=modelViewMatrix*vec4(path(u),1.),p2=modelViewMatrix*vec4(path(u+.015),1.);vec3 sd=cross(normalize(p2.xyz-p.xyz),normalize(p.xyz));float l=length(sd);sd=l>1e-4?sd/l:vec3(1,0,0);
 float w=wid*mix(.45,1.7,h1(q+14.2))*pow(max(0.,sin(3.1416*pow(s,.7))),.8)*(.6+.8*u);
 vS=s;vY=position.y*2.;vK=h1(q+17.);p.xyz+=sd*position.y*w*step(seed.x,dens);gl_Position=projectionMatrix*p;}`;
const RIBF=`uniform float op;varying float vS,vE,vK,vY;void main(){float a=op*vE*mix(.55,1.,vK)*smoothstep(1.,.55,abs(vY));if(a<.01)discard;
 gl_FragColor=vec4(mix(vec3(.74,.9,1.),vec3(1.),smoothstep(.75,.3,abs(vY))),a);}`;
// fire: tongues torn off toward the tail, in flat colour bands
const FIRE=HEAD+`uniform float hot;void main(){float rim=1.-abs(dot(normalize(vN),normalize(vV)));
 float f=n3(vec3(vA*2.2,vU*3.2+time*6.))*.62+n3(vec3(vA*5.,vU*7.+time*10.))*.38,h=f+.62-vU*1.05-(1.-hot)*.28;
 float a=smoothstep(.44,.5,h)*mix(.16,1.,smoothstep(.25,.75,rim))*smoothstep(0.,.06,vU)*op;if(a<.01)discard;
 vec3 c=h>.92?vec3(1.,.95,.68):h>.74?vec3(1.,.74,.25):h>.58?vec3(1.,.46,.13):vec3(.86,.2,.1);gl_FragColor=vec4(c,a);}`;
const GEO=new THREE.PlaneGeometry(1,1,40,22);
const num=o=>Object.fromEntries(Object.entries(o).map(([k,value])=>[k,{value}]));
const bend=new V3(); // shared by every layer
const RIBN=46,RIBG=new THREE.InstancedBufferGeometry();
{const g=new THREE.PlaneGeometry(1,1,16,1),sd=new Float32Array(RIBN*4);RIBG.index=g.index;RIBG.setAttribute('position',g.attributes.position);
 for(let i=0;i<RIBN;i++){sd[i*4]=(i+.5)/RIBN;for(let k=1;k<4;k++)sd[i*4+k]=Math.random()}RIBG.setAttribute('seed',new THREE.InstancedBufferAttribute(sd,4));RIBG.instanceCount=RIBN}
const grp=new THREE.Group();grp.scale.setScalar(SZ);grp.visible=false;scene.add(grp);
function layer(frag,order,u,vert,geo){const m=new THREE.Mesh(geo||GEO,new THREE.ShaderMaterial({vertexShader:vert||VERT,fragmentShader:frag,uniforms:num({time:0,op:0,rad:1,len:4,flare:.3,rough:0,bend,...u}),transparent:true,depthWrite:false,side:THREE.DoubleSide}));
 m.frustumCulled=false;m.renderOrder=order;grp.add(m);return m.material.uniforms}
const outer=layer(FIRE,9,{hot:0,flare:.75,rough:.75}),inner=layer(FIRE,10,{hot:0,flare:.35,rough:.5}),wind=layer(RIBF,11,{dens:0,wid:.1,flare:.8},RIBV,RIBG);
// what each phase looks like: PHASE_CONFIG[i].vfx (hero/flight-config.js); everything eases between them
// as progress goes 0..1 the look grows part of the way toward the next phase's (FLIGHT_CONFIG.vfx.progressBlend)
const LOOK=PHASE_CONFIG.map(p=>p.vfx),VX=FLIGHT_CONFIG.vfx,tgt={...LOOK[0]};
const cur={...LOOK[0]},_p=new V3(),_d=new V3(),nose=new V3(),tail=new V3(),_up0=new V3(),_q=new Q4();let t=0,fresh=true,speckAcc=0,emberAcc=0;
const _up=new V3(),ease=(a,b,k,dt)=>{a.lerp(b,1-Math.exp(-k*dt));if(a.lengthSq()<.04)a.copy(b);a.normalize()};
const FLAME=[0xff7a2e,0xffd166,0xff5a1f,0xffa040];
// top speed: a streak of cartoon fire left in the air behind him. A ribbon through where he has been, turned to face
// the camera, in flat toon bands (cream core, yellow, orange, red, a dark red edge) that thin and cool toward its end.
// It fades out where it passes close to the camera, so flying behind him it never covers the screen.
const TN=160,TRV=`attribute float aU,aV,aB;uniform vec3 cam;varying float vU,vV,vB,vF;
 void main(){vec4 wp=modelMatrix*vec4(position,1.);vU=aU;vV=aV;vB=aB;vF=smoothstep(3.,9.,distance(wp.xyz,cam));gl_Position=projectionMatrix*viewMatrix*wp;}`;
const TRF=`uniform float time,op;varying float vU,vV,vB,vF;
 float h1(float n){return fract(sin(n)*43758.5453);}
 float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
 void main(){float n=n1(vB*9.+vV*1.7)*.6+n1(vB*23.-time*4.+vV*3.)*.4,h=1.-abs(vV)*1.05-vU*.85+(n-.5)*.75;
  if(h<.1)discard;vec3 c=h>.72?vec3(1.,.96,.69):h>.5?vec3(1.,.76,.23):h>.32?vec3(1.,.42,.1):h>.17?vec3(.85,.23,.07):vec3(.55,.06,.04);
  float a=op*vF*smoothstep(1.,.85,vU);if(a<.01)discard;gl_FragColor=vec4(c,a);}`;
const trailG=new THREE.BufferGeometry(),tPos=new Float32Array(TN*2*3),tU=new Float32Array(TN*2),tV=new Float32Array(TN*2),tB=new Float32Array(TN*2),tIdx=[];
for(let i=0;i<TN;i++){tV[i*2]=-1;tV[i*2+1]=1;if(i<TN-1){const a=i*2;tIdx.push(a,a+1,a+2,a+1,a+3,a+2)}}
trailG.setAttribute('position',new THREE.BufferAttribute(tPos,3));trailG.setAttribute('aU',new THREE.BufferAttribute(tU,1));trailG.setAttribute('aV',new THREE.BufferAttribute(tV,1));
trailG.setAttribute('aB',new THREE.BufferAttribute(tB,1));trailG.setIndex(tIdx);
const trailU=num({time:0,op:0,cam:new V3()});
const trailM=new THREE.Mesh(trailG,new THREE.ShaderMaterial({vertexShader:TRV,fragmentShader:TRF,uniforms:trailU,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
trailM.frustumCulled=false;trailM.renderOrder=8;trailM.visible=false;scene.add(trailM);
const pts=[];let trailOp=0; // {p, b: when it was laid down}
const _t=new V3(),_s=new V3(),_w=new V3();
function updTrail(dt,on,head,air){const VX=FLIGHT_CONFIG.vfx,life=VX.trailLife,now=gs.T;
 trailOp=damp(trailOp,on?air:0,on?6:3,dt);
 if(on&&(!pts.length||pts[pts.length-1].p.distanceTo(head)>VX.trailSpacing*.5))pts.push({p:head.clone(),b:now});
 while(pts.length&&(now-pts[0].b>life||pts.length>TN-1))pts.shift();
 if(trailOp<.01||pts.length<2){trailM.visible=false;if(trailOp<.01)pts.length=0;return}
 trailM.visible=true;trailU.time.value=t;trailU.op.value=trailOp;trailU.cam.value.copy(camera.position);
 const n=pts.length+1,W=VX.trailSize*SZ; // the newest point is the hero himself, so it never lags behind him
 for(let j=0;j<TN;j++){const i=Math.min(j,n-1),p=i===0?head:pts[pts.length-i].p,
   a=i===0?head:pts[pts.length-i+1]?pts[pts.length-i+1].p:head,bp=i+1<n?pts[pts.length-i-1].p:p;
  _t.copy(a).sub(bp);if(_t.lengthSq()<1e-6)_t.copy(P.vel);_w.copy(camera.position).sub(p);_s.crossVectors(_t,_w);if(_s.lengthSq()<1e-8)_s.set(0,1,0);_s.normalize();
  const age=i===0?0:Math.min(1,(now-pts[pts.length-i].b)/life),u=Math.max(age,i/(n-1)*.15),w=W*(.45+.55*Math.min(1,u*6))*Math.pow(1-u,.55)*(j<n?1:0);
  for(let k=0;k<2;k++){const o=j*2+k,sg=k?1:-1;tPos[o*3]=p.x+_s.x*w*sg;tPos[o*3+1]=p.y+_s.y*w*sg;tPos[o*3+2]=p.z+_s.z*w*sg;tU[o]=u;tB[o]=i===0?now:pts[pts.length-i].b}}
 for(const k of['position','aU','aB'])trailG.getAttribute(k).needsUpdate=true}

// breaking into a new phase: a sonic boom. A cone of white vapour snaps open around him and is left behind, with
// rings of air and (from phase 3) a flash; views it from wherever it formed while he shoots out of it
const coneG=new THREE.ConeGeometry(1,1.8,40,8,true);coneG.rotateX(Math.PI/2);coneG.translate(0,0,-.2);
const CONEF=`uniform float op,time;varying vec3 vN,vV;varying vec2 vUv2;
 float h1(float n){return fract(sin(n)*43758.5453);}
 void main(){float rim=1.-abs(dot(normalize(vN),normalize(vV))),s=h1(floor(vUv2.x*48.))*.5+.5,
  a=op*(smoothstep(.15,.7,rim)*.85+.15)*mix(.55,1.,s)*smoothstep(0.,.25,vUv2.y)*smoothstep(1.,.75,vUv2.y);
  if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.78,.9,1.),vec3(1.),rim),a);}`;
const CONEV=`varying vec3 vN,vV;varying vec2 vUv2;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;vUv2=uv;gl_Position=projectionMatrix*mv;}`;
const booms=[];for(let i=0;i<3;i++){const u=num({op:0,time:0}),m=new THREE.Mesh(coneG,new THREE.ShaderMaterial({vertexShader:CONEV,fragmentShader:CONEF,uniforms:u,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
 m.visible=false;m.frustumCulled=false;m.renderOrder=12;scene.add(m);booms.push({m,u,t:9,dur:.6,s:1})}
let boomI=0;
function sonicBoom(c,dir,st){const b=booms[boomI];boomI=(boomI+1)%booms.length;b.t=0;b.s=(2+.6*st)*SZ;b.dur=.5+.06*st;
 b.m.position.copy(c);b.m.up.copy(c).normalize();if(Math.abs(b.m.up.dot(dir))>.98)b.m.up.copy(P.fwd);b.m.lookAt(_w.copy(c).add(dir));b.m.visible=true}
function updBooms(dt){for(const b of booms){if(!b.m.visible)continue;b.t+=dt;const k=b.t/b.dur;if(k>=1){b.m.visible=false;continue}
 const g=1-Math.pow(1-k,3);b.m.scale.set(b.s*(1+2.2*g),b.s*(1+2.2*g),b.s*(1.2+1.6*g));b.u.op.value=(k<.08?k/.08:1)*Math.pow(1-k,1.6)}}
function updFlightAura(dt){updBooms(dt);const air=airAt(P.pos),on=gs.state==='play'&&!P.intro,st=on?flightPhase.current:0,L=LOOK[st],N=LOOK[Math.min(TOP_PHASE,st+1)],g=on&&st<TOP_PHASE?flightPhase.progress*VX.progressBlend:0;
 for(const k in L){tgt[k]=L[k]+(N[k]-L[k])*g;cur[k]=damp(cur[k],tgt[k],tgt[k]>cur[k]?5:3.5,dt)}
 const sp=P.vel.length();grp.visible=(cur.w+cur.f+cur.o)*air>.02&&sp>1;if(!grp.visible){fresh=true;speckAcc=emberAcc=0;updTrail(dt,false,P.pos,0);return}
 _p.copy(P.pos).normalize();grp.position.copy(P.pos).addScaledVector(_p,1.15*SZ);_p.copy(P.vel).divideScalar(sp);
 const up=_up.copy(P.pos).normalize();if(fresh){fresh=false;nose.copy(_p);tail.copy(_p)}else{_q.setFromUnitVectors(_up0,up);nose.applyQuaternion(_q);tail.applyQuaternion(_q)}_up0.copy(up); // the planet's curve is not a turn
 ease(nose,_p,4.5,dt);ease(tail,nose,3,dt);_p.copy(nose);_d.copy(grp.position).add(_p);grp.up.copy(P.pos).normalize();if(Math.abs(grp.up.dot(_p))>.98)grp.up.copy(P.fwd);grp.lookAt(_d);
 bend.copy(nose).sub(tail).applyQuaternion(_q.copy(grp.quaternion).invert());
 t=(t+dt*(.5+.7*flightPhase.intensity))%1000;for(const u of[wind,inner,outer])u.time.value=t;
 wind.op.value=cur.w*air;wind.dens.value=cur.n;wind.wid.value=cur.ww;wind.rad.value=cur.wr;wind.len.value=cur.wl;
 inner.op.value=cur.f*air;inner.hot.value=cur.h;inner.rad.value=cur.fr;inner.len.value=cur.fl;
 outer.op.value=cur.o*air;outer.hot.value=cur.h*.9;outer.rad.value=2.8;outer.len.value=14;
 // specks of air rushing past, then embers: so many per second, whatever the frame rate
 const c=grp.position;
 speckAcc+=VX.specks*st*air*dt;for(;speckAcc>=1;speckAcc--){const a=rndDir();a.addScaledVector(_p,-a.dot(_p)).normalize();
  sparkV(c.clone().addScaledVector(_p,rnd(4,12)).addScaledVector(a,rnd(2,5)),_p.clone().multiplyScalar(-rnd(15,40)),st>3?pick(FLAME):0xdff2ff,rnd(.15,.3))}
 emberAcc+=st>=3?VX.embers*(st-2)*air*dt:0;if(st<3)emberAcc=0;
 updTrail(dt,L.trail>0&&air>.05,c,air);
 for(;emberAcc>=1;emberAcc--)sparkV(c.clone().add(rndDir().multiplyScalar(rnd(.6,1.4)*(st-2))),P.vel.clone().multiplyScalar(rnd(.1,.45)).add(rndDir().multiplyScalar(5)),pick(FLAME),rnd(.25,.5));
}
// moving up a phase: a sonic boom (vapour cone, rings of air, a whoosh), from phase 3 a bang too
// (fires during the hero update, before this frame's aura, so it works out where the aura is itself)
flightPhase.on('phaseEnter',({phase:st,prev})=>{if(st<=prev||gs.state!=='play'||P.intro||airAt(P.pos)<.05)return;
 const sp=P.vel.length();if(sp<1)return;const c=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.15*SZ),dir=P.vel.clone().divideScalar(sp),hot=st>=3,col=hot?0xffb36b:0xffffff;
 sonicBoom(c,dir,st);fxRing(c.clone(),dir,6+st*3.5,col,.45,.55+.1*st);fxRing(c.clone().addScaledVector(dir,-3),dir,4+st*2.5,0xffffff,.4,.5);fxRing(c.clone().addScaledVector(dir,-7),dir,3+st*1.6,0xffffff,.5,.35);
 starFlash(c.clone(),2+st*2.6,hot?0xffc48a:0xffffff,.18);sfx('whoosh',null,.5+.15*st);gs.shake=Math.max(gs.shake,.12+.12*st);gs.hitstop=Math.max(gs.hitstop,.025+.01*st);
 if(hot)sfx(st>3?'boom':'heavy',null,.45)});
export {updFlightAura};
