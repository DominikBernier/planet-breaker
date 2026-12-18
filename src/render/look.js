import {BOXG,G,R,S} from '../core/constants.js';
import {flightPhase} from '../hero/flight-phase.js';
import {TOON,camera,renderer,scene,sun} from '../core/renderer.js';
import {P,gs} from '../core/state.js';
import {Q4,TOUCH,V3,ZAX,ZERO,_c,_o,_v,clamp,pick,rnd,rndDir} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {spaceAlt} from '../ui/camera.js';
import {ORIG} from '../ui/title.js';
// ---------- look: soft cel-shading, ink outlines, alien dusk atmosphere, anime impact frames
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const PR=TOUCH?Math.min(devicePixelRatio,1.15):Math.min(Math.max(devicePixelRatio,1.25),2);
const rt=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});rt.depthTexture=new THREE.DepthTexture();rt.depthTexture.type=THREE.UnsignedIntType;
const postU={tC:{value:rt.texture},tD:{value:rt.depthTexture},res:{value:new THREE.Vector2(1,1)},near:{value:camera.near},far:{value:camera.far},
 invProj:{value:new THREE.Matrix4()},camW:{value:new THREE.Matrix4()},up:{value:new V3(0,1,0)},sunD:{value:new V3(1,0,0)},
 ink:{value:0},lines:{value:0},atmo:{value:0},atmoC:{value:new THREE.Color(.85,.1,.45)},space:{value:1},camP:{value:new V3()},iC:{value:new THREE.Vector2(.5,.5)},seed:{value:0},focus:{value:0}};
const postM=new THREE.ShaderMaterial({uniforms:postU,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D tC,tD;uniform vec2 res,iC;uniform float near,far,ink,lines,seed,focus,atmo,space;uniform vec3 camP;uniform vec3 atmoC;uniform mat4 invProj,camW;uniform vec3 up,sunD;varying vec2 vUv;
float lin(float d){float z=d*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
float iw(vec2 o){return 1./lin(texture2D(tD,vUv+o).x);}
float h1(float n){return fract(sin(n)*43758.5453);}
void main(){
 vec2 px=1./res;float d=texture2D(tD,vUv).x;vec3 col=texture2D(tC,vUv).rgb;
 vec4 v=invProj*vec4(vUv*2.-1.,1.,1.);v/=v.w;vec3 dir=normalize((camW*vec4(v.xyz,0.)).xyz);
 float el=dot(dir,up),sd=max(dot(dir,sunD),0.);
 vec3 sky=mix(vec3(.5,.7,.93),vec3(.3,.53,.88),smoothstep(-.06,.25,el));sky=mix(sky,vec3(.12,.24,.62),smoothstep(.25,.9,el));
 sky=mix(sky,mix(atmoC*.65,atmoC*.15,smoothstep(-.05,.6,el)),atmo*.85);
 sky+=vec3(1.,.93,.8)*(1.-atmo*.7)*(pow(sd,10.)*.25+smoothstep(.9975,.9985,sd)*.9);
 float tca=dot(-camP,dir),hh=length(camP+dir*max(tca,0.));vec3 cpn=normalize(camP+dir*max(tca,0.));float lit=clamp(dot(cpn,sunD)*.6+.55,0.,1.);
 vec3 atmC=mix(vec3(.18,.24,.62),vec3(.5,.8,1.),lit);
 if(space>.001){vec3 g=floor(dir*380.),fr=fract(dir*380.)-.5;float hs=h1(dot(g,vec3(12.9898,78.233,37.719)));
  float st=step(.9955,hs)*smoothstep(.5,.05,length(fr))*(.35+.65*h1(hs*91.7));
  vec3 g2=floor(dir*130.),f2=fract(dir*130.)-.5;float h2=h1(dot(g2,vec3(41.3,17.9,93.1)));st+=step(.9975,h2)*smoothstep(.45,.0,length(f2))*1.4;
  float nb=pow(max(0.,.5+.5*sin(dir.x*2.3+dir.y*3.1+1.)*sin(dir.z*2.7-dir.y*1.3)),3.);
  vec3 spc=vec3(.015,.01,.045)+vec3(.32,.07,.38)*nb*.55+vec3(.05,.2,.35)*pow(max(0.,sin(dir.y*2.1-dir.x*1.7+2.)),4.)*.35;
  float gl=step(0.,tca)*exp(-max(hh-${(R+1).toFixed(1)},0.)/11.)*smoothstep(${(R-20).toFixed(1)},${(R+1).toFixed(1)},hh);
  spc+=st*vec3(1.,.95,.9)*(1.-clamp(gl*2.,0.,1.))+atmC*gl*1.25+vec3(1.,.9,.75)*(pow(sd,60.)*.5+smoothstep(.9992,.9996,sd)*1.5);
  sky=mix(sky,spc,space);}
 if(d>=.99999){vec4 c4=texture2D(tC,vUv);col=c4.rgb+sky*(1.-clamp(c4.a,0.,1.));}else{
  float L=lin(d),w=1./L,t=1.8;
  float e=abs(iw(vec2(px.x*t,0.))+iw(vec2(-px.x*t,0.))-2.*w)+abs(iw(vec2(0.,px.y*t))+iw(vec2(0.,-px.y*t))-2.*w);e/=w;
  float f=clamp((L-25.)/330.,0.,1.);f=f*(2.-f)*.82;f*=1.-smoothstep(650.,950.,L)*.5;
  col=mix(col,vec3(.1,.03,.16),smoothstep(.02,.07,e)*.95*(1.-f));
  f*=1.-space;col=mix(col,mix(vec3(.5,.66,.88),sky,.5),f*.8);
  col=mix(col,atmC*1.1,space*smoothstep(${(R-55).toFixed(1)},${(R+1).toFixed(1)},hh)*.55*(.4+.6*lit));}
 col=mix(col,col*(atmoC*.7+.45)+atmoC*.07,atmo*.55);
 float lum=dot(col,vec3(.299,.587,.114));col=mix(vec3(lum),col,1.32);
 col=mix(col*vec3(.86,.8,1.08),col,smoothstep(.12,.65,lum));
 vec2 q=vUv-.5;col*=1.-dot(q,q)*.5;
 vec2 p=vUv-iC;p.x*=res.x/res.y;float a=atan(p.y,p.x),r=length(p);
 if(ink>.5){float l2=dot(col,vec3(.3,.59,.11));col=ink<1.5?mix(vec3(.93,.74,.52),vec3(.07,.02,.1),step(.4,l2)):mix(vec3(.1,0.,.05),vec3(1.,.2,.34),step(.4,l2));}
 float ln=step(.8,h1(floor(a*46.)+seed))*smoothstep(.08,.55,r);
 col=mix(col,ink>.5&&ink<1.5?vec3(0.):vec3(1.),ln*lines);
 vec2 pc=vUv-.5;pc.x*=res.x/res.y;float lc=step(.87,h1(floor(atan(pc.y,pc.x)*70.)+floor(seed*7.)))*smoothstep(.32,.85,length(pc));
 col=mix(col,vec3(1.,.9,.96),lc*focus*.4);
 gl_FragColor=vec4(col,1.);}`});
const postScene=new THREE.Scene(),postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),pq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),postM);pq.frustumCulled=false;postScene.add(pq);
function sizeRT(){rt.setSize(Math.round(innerWidth*PR),Math.round(innerHeight*PR));postU.res.value.set(Math.round(innerWidth*PR),Math.round(innerHeight*PR))}
sizeRT();addEventListener('resize',sizeRT);
gs.impT=9;gs.impHeavy=0;const impP=new V3();
function impactFrame(p,heavy){if(gs.impT<.05&&gs.impHeavy>heavy)return;gs.impT=0;gs.impHeavy=RM?0:heavy;impP.copy(p);postU.seed.value=Math.random()*100}
function cullHorizon(){const cp=camera.position,cl=cp.length(),hc=Math.acos(Math.min(1,R/cl)),cn=_v.copy(cp).normalize();
 for(const b of gs.buildings){const top=R+b.ny*S+2;b.g.visible=Math.acos(clamp(cn.dot(b.up),-1,1))<hc+Math.acos(R/top)+.03}}
function renderFrame(rdt){cullHorizon();
 gs.impT+=rdt;const s=impP.clone().project(camera);postU.iC.value.set((s.x+1)/2,(s.y+1)/2);
 postU.ink.value=gs.impHeavy&&gs.impT<.035?1:gs.impHeavy&&gs.impT<.08?2:0;
 const dur=gs.impHeavy?.36:.15;postU.lines.value=gs.impT<dur?(1-gs.impT/dur)*(gs.impHeavy?1:.7)*(RM?.4:1):0;
 if(gs.impT<dur&&Math.random()<.5)postU.seed.value=Math.random()*100;
 postU.focus.value=Math.max(P.charge,P.fly?.95*Math.min(1,P.lunge*1.6):P.dashT>0?.55:0,clamp((flightPhase.intensity-.35)*1.3,0,.85),P.gcharge*.5);
 renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);
 postU.invProj.value.copy(camera.projectionMatrixInverse);postU.camW.value.copy(camera.matrixWorld);postU.up.value.copy(P.pos).normalize();postU.sunD.value.copy(sun.position).sub(gs.menuK>.5?ORIG:P.pos).normalize();postU.camP.value.copy(camera.position);postU.space.value=Math.max(gs.menuK*gs.menuK*(3-2*gs.menuK),spaceAlt());
 renderer.render(postScene,postCam)}
// sky bodies
{const gp=new THREE.Group(),pl=new THREE.Mesh(new THREE.SphereGeometry(240,48,32),TOON({color:0x5fd8c9}));gp.add(pl);
 const ring=new THREE.Mesh(new THREE.RingGeometry(310,470,96),TOON({color:0xffd9b8,side:THREE.DoubleSide}));ring.rotation.x=1.25;ring.rotation.y=.3;gp.add(ring);
 gp.position.set(-1100,650,-1500);scene.add(gp);
 for(const[r,c,x,y,z]of[[70,0xffc6a0,1300,380,500],[34,0xd7b8ff,900,-700,1300]]){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,3),TOON({color:c}));m.position.set(x,y,z);scene.add(m)}}
// sparks: additive streaks stretched along their velocity
const SPN=700,spMesh=new THREE.InstancedMesh(BOXG,new THREE.MeshBasicMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),SPN);
spMesh.frustumCulled=false;scene.add(spMesh);const SPK=[];gs.spI=0;
for(let i=0;i<SPN;i++){SPK.push({p:new V3(),v:new V3(),life:0,max:1});spMesh.setMatrixAt(i,ZERO);spMesh.setColorAt(i,_c.set(0xffffff))}
const SPC=[0xffe0a0,0xfff1a8,0xffb36b,0xff7ab8,0x9ff7ff];
function sparks(p,n,speed,cols,dir){for(let i=0;i<n;i++){const s=SPK[gs.spI],id=gs.spI;gs.spI=(gs.spI+1)%SPN;s.p.copy(p);s.v.copy(rndDir()).multiplyScalar(speed*rnd(.35,1));
 if(dir)s.v.addScaledVector(dir,speed*rnd(.3,.9));s.max=s.life=rnd(.18,.45);spMesh.setColorAt(id,_c.set(pick(cols||SPC)))}spMesh.instanceColor.needsUpdate=true}
function updSparks(dt){for(let i=0;i<SPN;i++){const s=SPK[i];if(s.life<=0){if(s.max){s.max=0;spMesh.setMatrixAt(i,ZERO)}continue}
 s.life-=dt;s.p.addScaledVector(s.v,dt);s.v.multiplyScalar(1-3*dt).addScaledVector(_v.copy(s.p).normalize(),-G*.25*dt);
 const k=Math.max(0,s.life/s.max),sp=s.v.length();_o.position.copy(s.p);_o.quaternion.setFromUnitVectors(ZAX,_v.copy(s.v).divideScalar(sp||1));
 _o.scale.set(.13*k+.01,.13*k+.01,(.2+sp*.045)*k+.01);_o.updateMatrix();spMesh.setMatrixAt(i,_o.matrix)}spMesh.instanceMatrix.needsUpdate=true}
// impact star flashes
const starTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);
 const star=(n,ro,ri,col)=>{x.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,r=i%2?ri:ro;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fillStyle=col;x.fill()};
 x.rotate(Math.PI/8);star(4,44,7,'rgba(255,255,255,.55)');x.rotate(-Math.PI/8);star(4,63,9,'#fff');
 const g=x.createRadialGradient(0,0,0,0,0,26);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(-30,-30,60,60);return new THREE.CanvasTexture(c)})();
const STARS=[...Array(10)].map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:starTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false}));
 m.renderOrder=12;m.visible=false;scene.add(m);return{m,t:9,dur:.16,s:1,rot:0}});let stI=0;
function starFlash(p,size,col,dur){size*=.75;if(col===undefined||col===0xffffff)col=0xffc27a;const s=STARS[stI];stI=(stI+1)%STARS.length;s.m.position.copy(p);s.t=0;s.dur=dur||.16;s.s=size;s.rot=rnd(0,1.6);s.m.material.color.set(col||0xffffff);s.m.visible=true}
const _qz=new Q4();
function updStars(dt){for(const s of STARS){if(!s.m.visible)continue;s.t+=dt;const k=s.t/s.dur;if(k>=1){s.m.visible=false;continue}
 s.m.quaternion.copy(camera.quaternion).multiply(_qz.setFromAxisAngle(ZAX,s.rot));s.m.scale.setScalar(s.s*(.5+.9*Math.sqrt(k)));s.m.material.opacity=(1-k*k)*.6}}
// floating motes around the player
const MOTN=360,moteOff=new Float32Array(MOTN*3),moteGeo=new THREE.BufferGeometry(),motePos=new Float32Array(MOTN*3);
for(let i=0;i<MOTN*3;i++)moteOff[i]=rnd(-40,40);moteGeo.setAttribute('position',new THREE.BufferAttribute(motePos,3));
const motes=new THREE.Points(moteGeo,new THREE.PointsMaterial({color:0xffd6f2,size:.28,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}));motes.frustumCulled=false;motes.visible=false;scene.add(motes);
function updMotes(dt){for(let i=0;i<MOTN;i++){let x=moteOff[i*3]+Math.sin(gs.T*.6+i)*dt*.8,y=moteOff[i*3+1]+dt*(.4+(i%5)*.12),z=moteOff[i*3+2]+Math.cos(gs.T*.5+i*1.7)*dt*.8;
 if(y>40)y-=80;moteOff[i*3]=x;moteOff[i*3+1]=y;moteOff[i*3+2]=z;
 let px=P.pos.x+x,py=P.pos.y+y,pz=P.pos.z+z;const l=Math.hypot(px,py,pz);if(l<R+.3){const f=(R+.3)/l;px*=f;py*=f;pz*=f}
 motePos[i*3]=px;motePos[i*3+1]=py;motePos[i*3+2]=pz}moteGeo.attributes.position.needsUpdate=true}
export {SPK,SPN,impP,impactFrame,postU,renderFrame,spMesh,sparks,starFlash,updMotes,updSparks,updStars};
