import {SZ} from '../core/constants.js';
import {sfx} from '../audio/sound.js';
import {scene} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {Q4,V3,damp,pick,rnd,rndDir} from '../core/util.js';
import {fxRing} from '../fx/effects.js';
import {airAt} from '../hero/flight.js';
import {THREE} from '../lib/three.js';
import {starFlash} from '../render/look.js';
import {sparkV} from './hero.js';
// ---------- flight aura: the air the hero pushes through, read from P.stage / P.spdK (hero/flight.js)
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
// what each stage looks like; everything eases between them
const LOOK=[ // wind: opacity, share of ribbons, width, radius, length | fire: opacity, heat, radius, length | big outer fire
 {w:0,n:.15,ww:.06,wr:1,wl:5, f:0,h:0,fr:1.1,fl:3, o:0},
 {w:.9,n:.6,ww:.19,wr:1.05,wl:7, f:0,h:0,fr:1.1,fl:3.5, o:0},
 {w:1,n:1,ww:.3,wr:1.25,wl:10, f:0,h:.1,fr:1.15,fl:4, o:0},
 {w:.95,n:1,ww:.28,wr:1.7,wl:12, f:.9,h:.6,fr:1.4,fl:6.5, o:0},
 {w:.8,n:1,ww:.24,wr:2.9,wl:15, f:.95,h:1,fr:1.75,fl:9, o:.9}];
const cur={...LOOK[0]},_p=new V3(),_d=new V3(),nose=new V3(),tail=new V3(),_up0=new V3(),_q=new Q4();let last=0,t=0,fresh=true;
const _up=new V3(),ease=(a,b,k,dt)=>{a.lerp(b,1-Math.exp(-k*dt));if(a.lengthSq()<.04)a.copy(b);a.normalize()};
const FLAME=[0xff7a2e,0xffd166,0xff5a1f,0xffa040];
function updFlightAura(dt){const air=airAt(P.pos),st=gs.state==='play'&&!P.intro?P.stage:0,L=LOOK[st];for(const k in L)cur[k]=damp(cur[k],L[k],L[k]>cur[k]?5:3.5,dt);
 const sp=P.vel.length();grp.visible=(cur.w+cur.f+cur.o)*air>.02&&sp>1;if(!grp.visible){last=st;fresh=true;return}
 _p.copy(P.pos).normalize();grp.position.copy(P.pos).addScaledVector(_p,1.15*SZ);_p.copy(P.vel).divideScalar(sp);
 const up=_up.copy(P.pos).normalize();if(fresh){fresh=false;nose.copy(_p);tail.copy(_p)}else{_q.setFromUnitVectors(_up0,up);nose.applyQuaternion(_q);tail.applyQuaternion(_q)}_up0.copy(up); // the planet's curve is not a turn
 ease(nose,_p,4.5,dt);ease(tail,nose,3,dt);_p.copy(nose);_d.copy(grp.position).add(_p);grp.up.copy(P.pos).normalize();if(Math.abs(grp.up.dot(_p))>.98)grp.up.copy(P.fwd);grp.lookAt(_d);
 bend.copy(nose).sub(tail).applyQuaternion(_q.copy(grp.quaternion).invert());
 t=(t+dt*(.5+.7*P.spdK))%1000;for(const u of[wind,inner,outer])u.time.value=t;
 wind.op.value=cur.w*air;wind.dens.value=cur.n;wind.wid.value=cur.ww;wind.rad.value=cur.wr;wind.len.value=cur.wl;
 inner.op.value=cur.f*air;inner.hot.value=cur.h;inner.rad.value=cur.fr;inner.len.value=cur.fl;
 outer.op.value=cur.o*air;outer.hot.value=cur.h*.9;outer.rad.value=2.8;outer.len.value=14;
 // specks of air rushing past, then embers
 const c=grp.position;
 for(let i=0;i<st;i++)if(Math.random()<.5*air){const a=rndDir();a.addScaledVector(_p,-a.dot(_p)).normalize();
  sparkV(c.clone().addScaledVector(_p,rnd(4,12)).addScaledVector(a,rnd(2,5)),_p.clone().multiplyScalar(-rnd(15,40)),st>3?pick(FLAME):0xdff2ff,rnd(.15,.3))}
 if(st>=3&&Math.random()<air)for(let i=0;i<(st-2)*3;i++)sparkV(c.clone().add(rndDir().multiplyScalar(rnd(.6,1.4)*(st-2))),P.vel.clone().multiplyScalar(rnd(.1,.45)).add(rndDir().multiplyScalar(5)),pick(FLAME),rnd(.25,.5));
 if(st>last){const hot=st>=3,col=hot?0xffb36b:0xffffff; // breaking into the next stage: a ring of air bursts open
  fxRing(c.clone(),_p,3+st*2.2,col,.35,.35+.12*st);if(st>=2)fxRing(c.clone().addScaledVector(_p,-2),_p,2+st*1.5,0xffffff,.3,.4);sfx('whoosh',null,.6+.2*st);
  if(hot){starFlash(c.clone(),st*3,0xffc48a,.2);sfx(st>3?'boom':'heavy',null,.5);gs.shake=Math.max(gs.shake,.15*st-.2)}}
 last=st}
export {updFlightAura};
