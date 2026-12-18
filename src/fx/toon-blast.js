import {camera,scene} from '../core/renderer.js';
import {gs} from '../core/state.js';
import {V3,ZERO,_c,_o,rnd,rndDir} from '../core/util.js';
import {THREE} from '../lib/three.js';
// ---------- cartoon explosions: clusters of puffy balls, bright yellow in the middle, orange towards the edge,
// with a hard red outline, that pop up fast, hang for a moment, cool down to dark smoke and shrink away.
// Used by phase 4 flight: every building he blasts through, and the ground crash and its fire wave (hero/flight-impact.js).
// Also a red screen flash for the biggest hits. Runs on the game's dt, but keeps going at half speed through a hit-stop
// (main.js), so the fireball blooms during the freeze-frame.

const N=1400,GEO=new THREE.IcosahedronGeometry(1,2);
const heat=new THREE.InstancedBufferAttribute(new Float32Array(N),1);GEO.setAttribute('aHeat',heat);
// lumpy, not perfect balls: each puff wobbles its surface by a seed taken from where it is
const LUMP=`vec3 lump(vec3 p){vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float s=dot(o,vec3(1.7,9.2,3.1));
  return p*(1.+.16*sin(p.x*3.1+s)*sin(p.y*2.7+s*1.3)+.1*sin(p.z*4.3+s*.7)*sin(p.x*2.2-s));}`;
// toon bands from light coming from above (the planet's up) and a little from the camera: bright yellow blobs on top,
// orange below, a darker edge. Hot puffs are yellow/orange, cold ones smoke
const fill=new THREE.ShaderMaterial({
 uniforms:{cCore:{value:new THREE.Color(0xfff6b0)},cMid:{value:new THREE.Color(0xffc23a)},cRim:{value:new THREE.Color(0xff6a1a)},
  cWarm:{value:new THREE.Color(0xd83a12)},cSmoke:{value:new THREE.Color(0x5a1c14)},cSmokeRim:{value:new THREE.Color(0x2e0e0c)}},
 vertexShader:`attribute float aHeat;varying float vHeat;varying vec3 vN;varying vec3 vV;varying vec3 vUp;${LUMP}
  void main(){vec4 wp=modelMatrix*instanceMatrix*vec4(lump(position),1.);vUp=normalize(wp.xyz);vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);vV=normalize(cameraPosition-wp.xyz);vHeat=aHeat;gl_Position=projectionMatrix*viewMatrix*wp;}`,
 fragmentShader:`uniform vec3 cCore,cMid,cRim,cWarm,cSmoke,cSmokeRim;varying float vHeat;varying vec3 vN;varying vec3 vV;varying vec3 vUp;
  void main(){vec3 n=normalize(vN),v=normalize(vV);float f=1.-max(dot(n,v),0.),l=dot(n,normalize(vUp*.85+v*.55));
   vec3 hot=f>.8?cWarm:(l>.5?cCore:(l>.05?cMid:cRim));vec3 warm=f>.75?cWarm:(l>.3?cRim:cWarm);vec3 smoke=l>.35?cSmoke:cSmokeRim;
   vec3 col=vHeat>.62?hot:(vHeat>.34?warm:smoke);gl_FragColor=vec4(col,1.);}`});
// the outline: the same puff a little bigger, back faces only, in a flat colour per puff (red, going dark as it cools)
const ink=new THREE.ShaderMaterial({side:THREE.BackSide,
 vertexShader:`varying vec3 vCol;${LUMP}void main(){vec4 wp=modelMatrix*instanceMatrix*vec4(lump(position),1.);
  #ifdef USE_INSTANCING_COLOR
  vCol=instanceColor;
  #else
  vCol=vec3(.75,.08,.04);
  #endif
  gl_Position=projectionMatrix*viewMatrix*wp;}`,
 fragmentShader:`varying vec3 vCol;void main(){gl_FragColor=vec4(vCol,1.);}`});
const fills=new THREE.InstancedMesh(GEO,fill,N),lines=new THREE.InstancedMesh(GEO,ink,N);
fills.frustumCulled=lines.frustumCulled=false;fills.renderOrder=lines.renderOrder=2;scene.add(fills,lines);
const P=[];let next=0,live=0;
for(let i=0;i<N;i++){P.push({p:new V3(),v:new V3(),r:1,t:0,life:1,h0:1,on:false});fills.setMatrixAt(i,ZERO);lines.setMatrixAt(i,ZERO);lines.setColorAt(i,_c.set(0xc0140a))}
const OUT_HOT=new THREE.Color(0xc0140a),OUT_COLD=new THREE.Color(0x1e0606);

function puff(p,r,life,v,h0,delay){const q=P[next];next=(next+1)%N;if(!q.on)live++;q.on=true;q.p.copy(p);q.v.copy(v);q.r=r;q.life=life;q.t=-(delay||0);q.h0=h0}
// a cluster of puffs filling a ball of `radius` around c, popping outward from the middle.
// opt: spread (seconds from the middle to the edge), delay, life (multiplier), up (which way smoke drifts)
function toonBlast(c,radius,n,opt){opt=opt||{};const up=opt.up||c.clone().normalize(),spread=opt.spread===undefined?.14:opt.spread;
 for(let i=0;i<n;i++){const d=rndDir(),k=Math.cbrt(Math.random())*.8,o=d.clone().multiplyScalar(radius*k).addScaledVector(up,radius*.12);
  const r=radius*(Math.random()<.25?rnd(.38,.55):rnd(.14,.34))*(1.15-.45*k); // a few big ones and many small
  puff(c.clone().add(o),r,rnd(.75,1.15)*(opt.life||1),d.multiplyScalar(rnd(1.5,4)*radius*.3).addScaledVector(up,rnd(1,3)),1,(opt.delay||0)+k*spread+rnd(0,.05))}}

// never in the way: a puff shrinks away when it is right at the camera
const clearance=(p,r)=>Math.min(1,Math.max(0,(p.distanceTo(camera.position)-r-1)/3));
const ease=k=>{const c=1.9;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2)}; // ease out with a little overshoot: the pop
function updToonBlasts(dt){if(!live)return;let used=false;
 for(let i=0;i<N;i++){const q=P[i];if(!q.on)continue;used=true;q.t+=dt;
  if(q.t<0){fills.setMatrixAt(i,ZERO);lines.setMatrixAt(i,ZERO);continue}
  const k=q.t/q.life;if(k>=1){q.on=false;live--;fills.setMatrixAt(i,ZERO);lines.setMatrixAt(i,ZERO);continue}
  q.p.addScaledVector(q.v,dt);q.v.multiplyScalar(Math.exp(-2.2*dt));
  const grow=k<.14?ease(k/.14):1,shrink=k>.5?1-Math.pow((k-.5)/.5,2):1,s=q.r*grow*shrink*(1+.3*k)*clearance(q.p,q.r),h=q.h0*Math.pow(1-k,.7);
  heat.setX(i,h);_o.position.copy(q.p);_o.quaternion.identity();_o.scale.setScalar(Math.max(1e-4,s));_o.updateMatrix();fills.setMatrixAt(i,_o.matrix);
  _o.scale.setScalar(Math.max(1e-4,s*1.13+.06));_o.updateMatrix();lines.setMatrixAt(i,_o.matrix);lines.setColorAt(i,_c.copy(OUT_HOT).lerp(OUT_COLD,h>.5?0:1-h*2))}
 if(used){fills.instanceMatrix.needsUpdate=lines.instanceMatrix.needsUpdate=heat.needsUpdate=true;lines.instanceColor.needsUpdate=true}}
function clearToonBlasts(){for(let i=0;i<N;i++){P[i].on=false;fills.setMatrixAt(i,ZERO);lines.setMatrixAt(i,ZERO)}live=0;fills.instanceMatrix.needsUpdate=lines.instanceMatrix.needsUpdate=true}

// the whole screen flashes a colour and fades (multiplied over the picture: the world turns red for a moment)
const flash=document.createElement('div');
flash.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:5;mix-blend-mode:multiply;opacity:0';
document.body.appendChild(flash);
function screenFlash(col,peak,dur){if(gs.state!=='play')return;flash.style.transition='none';flash.style.background=col;flash.style.opacity=String(peak);
 void flash.offsetWidth;flash.style.transition=`opacity ${dur}s cubic-bezier(.2,.6,.4,1)`;flash.style.opacity='0'}
export {clearToonBlasts,screenFlash,toonBlast,updToonBlasts};
