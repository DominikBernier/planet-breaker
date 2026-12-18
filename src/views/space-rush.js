import {R,SZ} from '../core/constants.js';
import {flightPhase} from '../hero/flight-phase.js';
import {scene} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {V3,clamp,damp} from '../core/util.js';
import {airAt} from '../hero/flight.js';
import {THREE} from '../lib/three.js';
// ---------- speed in space: no air up there, so no wind or fire (views/flight-aura.js fades out with airAt). Instead,
// specks of star dust that hang still in space and smear into lines as the hero races past, and a ribbon of light behind him.
const BOX=110,N=260,IG=new THREE.InstancedBufferGeometry();
{const g=new THREE.PlaneGeometry(1,1),sd=new Float32Array(N*4);IG.index=g.index;IG.setAttribute('position',g.attributes.position);for(let i=0;i<N*4;i++)sd[i]=Math.random();IG.setAttribute('seed',new THREE.InstancedBufferAttribute(sd,4));IG.instanceCount=N}
const U={c:{value:new V3()},dir:{value:new V3(0,0,1)},len:{value:1},op:{value:0}};
const dustM=new THREE.Mesh(IG,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:`attribute vec4 seed;uniform vec3 c,dir;uniform float len;varying float vA,vY,vT;varying vec3 vC;
void main(){vec3 o=mod(seed.xyz*${BOX}.-c,${BOX}.)-${BOX/2}.;float ed=length(o);vec3 side=o-dir*dot(o,dir);
 vA=smoothstep(${BOX/2}.,${BOX/2-18}.,ed)*smoothstep(4.,9.,length(side))*(.45+.55*seed.w); // keeps the hero's own path clear
 vec4 a=viewMatrix*vec4(c+o+dir*position.x*len,1.);vec3 s=cross((viewMatrix*vec4(dir,0.)).xyz,normalize(a.xyz));s=length(s)>1e-3?normalize(s):vec3(1,0,0);
 a.xyz+=s*position.y*(.09+.13*seed.w);vY=position.y*2.;vT=position.x+.5;vC=seed.w>.8?vec3(1.,.86,.62):seed.w>.5?vec3(.72,.86,1.):vec3(1.);gl_Position=projectionMatrix*a;}`,
 fragmentShader:`uniform float op;varying float vA,vY,vT;varying vec3 vC;void main(){float a=op*vA*(1.-abs(vY))*smoothstep(0.,.5,vT)*smoothstep(1.,.92,vT);if(a<.01)discard;gl_FragColor=vec4(vC,a);}`}));
dustM.frustumCulled=false;dustM.visible=false;scene.add(dustM);
// light ribbon: recent positions of the hero, drawn facing the camera
const TN=48,pts=Array.from({length:TN},()=>new V3()),TG=new THREE.BufferGeometry(),TU={op:{value:0},wid:{value:.3},hot:{value:0}};
const tp=new Float32Array(TN*6),tn=new Float32Array(TN*6),tu=new Float32Array(TN*4);
{const ix=[];for(let i=0;i<TN;i++){tu.set([i/(TN-1),-1,i/(TN-1),1],i*4);if(i<TN-1){const a=i*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}}TG.setIndex(ix);
 TG.setAttribute('position',new THREE.BufferAttribute(tp,3));TG.setAttribute('tan',new THREE.BufferAttribute(tn,3));TG.setAttribute('ku',new THREE.BufferAttribute(tu,2))}
const trailM=new THREE.Mesh(TG,new THREE.ShaderMaterial({uniforms:TU,transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:`attribute vec3 tan;attribute vec2 ku;uniform float wid;varying vec2 vK;varying float vZ;void main(){vK=ku;vec4 p=viewMatrix*vec4(position,1.);vec3 s=cross((viewMatrix*vec4(tan,0.)).xyz,normalize(p.xyz));s=length(s)>1e-3?normalize(s):vec3(1,0,0);p.xyz+=s*ku.y*wid*(1.-ku.x*.85);vZ=-p.z;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`uniform float op,hot;varying vec2 vK;varying float vZ;void main(){float e=1.-abs(vK.y),a=op*smoothstep(0.,.7,e)*pow(1.-vK.x,1.4)*smoothstep(4.,7.5,vZ);if(a<.01)discard;
 gl_FragColor=vec4(mix(mix(vec3(.3,.62,1.),vec3(.66,.5,1.),hot),vec3(1.),smoothstep(.45,.85,e)*(1.-vK.x)),a);}`}));
trailM.frustumCulled=false;trailM.visible=false;scene.add(trailM);
let op=0,live=false,acc=0;const _h=new V3(),_t=new V3();
function updSpaceRush(dt){const on=gs.state==='play'&&!P.intro&&P.pos.length()>R+60,sp=P.vel.length(),want=on?(1-airAt(P.pos))*clamp((flightPhase.intensity-.12)/.5,0,1):0;op=damp(op,want,want>op?4:3,dt);
 dustM.visible=trailM.visible=op>.01;if(!dustM.visible){live=false;return}
 U.c.value.copy(P.pos);if(sp>1)U.dir.value.copy(P.vel).divideScalar(sp);U.len.value=clamp(sp*.07,.4,20);U.op.value=op;
 _h.copy(P.pos).addScaledVector(_t.copy(P.pos).normalize(),SZ);if(!live){live=true;acc=0;for(const p of pts)p.copy(_h)}
 acc+=dt;if(acc>.02){acc%=.02;pts.unshift(pts.pop().copy(_h))}else pts[0].copy(_h);
 for(let i=0;i<TN;i++){const p=pts[i];_t.copy(pts[Math.max(0,i-1)]).sub(pts[Math.min(TN-1,i+1)]);if(_t.lengthSq()<1e-6)_t.copy(U.dir.value);_t.normalize();for(let k=0;k<2;k++){p.toArray(tp,(i*2+k)*3);_t.toArray(tn,(i*2+k)*3)}}
 TG.attributes.position.needsUpdate=true;TG.attributes.tan.needsUpdate=true;
 TU.op.value=op*.85;TU.wid.value=(.14+.07*flightPhase.current)*SZ;TU.hot.value=damp(TU.hot.value,flightPhase.current>=4?1:0,3,dt)}
export {updSpaceRush};
