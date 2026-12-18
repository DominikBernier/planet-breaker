import {P,gs} from '../core/state.js';
import {clamp,ri,rnd} from '../core/util.js';
// ---------- sound: a small synth. Single-cycle wavetables + noise colours through resonant filters, a soft compressor and a short reverb
let AC=null;gs.muted=false;let AU=null;const SFXT={};
function ac(){if(AC===null){try{AC=new(window.AudioContext||window.webkitAudioContext)();const a=AC,n=a.sampleRate;
 const mk=(len,fn)=>{const b=a.createBuffer(1,len,n),d=b.getChannelData(0);fn(d);return b};
 const white=mk(n*2,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
 const brown=mk(n*2,d=>{let l=0;for(let i=0;i<d.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5}});
 const pink=mk(n*2,d=>{let b0=0,b1=0,b2=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b0=.99765*b0+w*.099;b1=.963*b1+w*.2965;b2=.57*b2+w*1.0526;d[i]=(b0+b1+b2+w*.1848)*.2}});
 const ir=mk(Math.floor(n*2.2),d=>{for(let i=0;i<d.length;i++){const k=i/d.length;d[i]=(Math.random()*2-1)*Math.pow(1-k,3.2)*(k<.01?k*100:1)}});
 // single-cycle waves (harmonic recipes)
 const wave=h=>{const re=new Float32Array(h.length+1),im=new Float32Array(h.length+1);h.forEach((v,i)=>im[i+1]=v);return a.createPeriodicWave(re,im)};
 const W={grit:wave([1,.55,.42,.3,.26,.2,.17,.14,.12,.1,.08,.07]),hollow:wave([1,0,.35,0,.2,0,.12,0,.08]),glass:wave([1,.1,.5,.05,.3,.02,.18]),growl:wave([1,.8,.2,.6,.1,.45,.05,.3])};
 const comp=a.createDynamicsCompressor();comp.threshold.value=-20;comp.knee.value=18;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.25;
 const master=a.createGain();master.gain.value=.55;master.connect(comp);comp.connect(a.destination);
 const rv=a.createConvolver();rv.buffer=ir;const rvg=a.createGain();rvg.gain.value=.35;rv.connect(rvg);rvg.connect(master);
 AU={white,brown,pink,W,master,rv}}catch(e){AC=false}}return AC}
function sfx(kind,pos,amt){const a=ac();if(!a||gs.muted||!AU)return;try{if(a.state==='suspended')a.resume();
 let vol=amt||1;if(pos){vol*=clamp(1-pos.distanceTo(P.pos)/110,0,1);if(vol<.03)return}
 const t=a.currentTime,gap={shot:.05,crumble:.08,hit:.03,whiff:.05,rumble:.25,laser:.06,boom:.06,charged:.1,splash:.08}[kind]||0;if(gap&&t-(SFXT[kind]||-9)<gap)return;SFXT[kind]=t;
 const out=(node,wet)=>{node.connect(AU.master);if(wet){const s=a.createGain();s.gain.value=wet;node.connect(s);s.connect(AU.rv)}};
 const env=(g,v,at,dur,t0)=>{t0=t0||t;g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(v*vol,t0+at);g.gain.exponentialRampToValueAtTime(.0001,t0+dur)};
 // noise through a (swept) filter
 const nz=(buf,type,f0,f1,q,v,dur,o)=>{o=o||{};const t0=t+(o.d||0),s=a.createBufferSource();s.buffer=AU[buf];const fl=a.createBiquadFilter();fl.type=type;fl.Q.value=q;
  fl.frequency.setValueAtTime(f0,t0);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+(o.sw||dur));const g=a.createGain();env(g,v,o.at||.004,dur,t0);s.connect(fl);fl.connect(g);out(g,o.wet);s.start(t0,Math.random()*1.4);s.stop(t0+dur+.05)};
 // single-cycle oscillator through a resonant filter sweep
 const osc=(w,p0,p1,type,f0,f1,q,v,dur,o)=>{o=o||{};const t0=t+(o.d||0),s=a.createOscillator();if(AU.W[w])s.setPeriodicWave(AU.W[w]);else s.type=w;s.frequency.setValueAtTime(p0,t0);s.frequency.exponentialRampToValueAtTime(Math.max(10,p1),t0+(o.ps||dur));
  if(o.det)s.detune.value=o.det;const fl=a.createBiquadFilter();fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f0,t0);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+(o.sw||dur));
  const g=a.createGain();env(g,v,o.at||.005,dur,t0);s.connect(fl);fl.connect(g);out(g,o.wet);s.start(t0);s.stop(t0+dur+.05)};
 // rock crumble: a cloud of tiny filtered noise grains, thinning out and dropping in pitch
 const grains=(n,len,fLo,fHi,v,wet)=>{for(let i=0;i<n;i++){const k=i/n,d=len*Math.pow(k,1.4)+Math.random()*.03,f=rnd(fLo,fHi)*(1-.5*k);nz('white','bandpass',f,f*.7,rnd(2,6),v*(1-.6*k)*rnd(.5,1),rnd(.015,.05),{d,wet})}};
 switch(kind){
  case'whiff':nz('pink','bandpass',500,2600,3,.5,.16,{at:.03,sw:.12});break;
  case'hit':osc('sine',150,48,'lowpass',900,300,.7,.5,.22);nz('brown','lowpass',1400,220,1.2,.45,.22);grains(5,.12,700,2200,.18);break;
  case'heavy':osc('sine',90,28,'lowpass',500,120,.7,.7,.75,{wet:.3});osc('growl',70,32,'lowpass',1100,140,6,.22,.6);nz('brown','lowpass',1500,110,1.4,.8,.95,{wet:.35});grains(12,.5,400,1800,.22,.2);break;
  case'crumble':nz('brown','lowpass',600,160,1,.35,rnd(.6,.9));grains(ri(14,20),rnd(.5,.8),300,2600,.26,.15);break;
  case'rip':osc('grit',58,36,'lowpass',1000,180,9,.28,.7);nz('brown','lowpass',900,140,1,.55,.75);grains(22,.6,250,2200,.3,.2);break;
  case'boom':osc('sine',60,24,'lowpass',400,90,.7,.75,1.3,{wet:.4});nz('brown','lowpass',2400,70,1.1,.95,1.6,{wet:.5,sw:1.3});nz('white','lowpass',5000,300,.7,.18,.35);grains(16,1,300,2000,.2,.35);break;
  case'shot':nz('white','bandpass',2400,900,1.4,.2,.07);osc('triangle',900,260,'lowpass',2500,600,1,.05,.05);break;
  case'laser':osc('sawtooth',260,140,'lowpass',4200,260,16,.14,.45,{wet:.35,sw:.35});osc('sine',1900,520,'lowpass',8000,8000,.5,.06,.25,{wet:.2});break;
  case'charged':osc('glass',190,560,'bandpass',420,3200,8,.55,.55,{at:.06,wet:.3});osc('glass',190,560,'bandpass',420,3200,8,.35,.55,{at:.06,det:14});break;
  case'rumble':nz('brown','lowpass',150,90,.8,.7,1.4,{at:.2});osc('sine',42,34,'lowpass',200,200,.5,.25,1.3,{at:.2});break;
  case'splash':nz('white','bandpass',2400,700,1.1,.42,.55,{wet:.3,sw:.45});grains(14,.55,900,3200,.12,.25);nz('brown','lowpass',700,140,1,.3,.45,{wet:.2});break;
  // an asteroid strike: a crack, a ground-shaking sub boom and thunder that keeps rolling out
  case'asteroid':nz('white','lowpass',9000,500,.7,1,.3);osc('sine',58,15,'lowpass',320,55,.7,1,3.2,{wet:.5,ps:2.6});osc('growl',46,18,'lowpass',700,70,4,.4,2.4,{wet:.45});
   nz('brown','lowpass',3200,45,1,1,4.5,{wet:.7,sw:3.8});for(let i=0;i<6;i++)nz('brown','lowpass',520-50*i,60,1,.65-.08*i,2,{d:.45+i*.5,at:.18,wet:.65});grains(46,2.8,180,2200,.26,.45);break;
  case'whoosh':nz('pink','bandpass',280,1500,4.5,.32,.5,{at:.12,sw:.3,wet:.15});break;
  case'dash':osc('sine',170,42,'lowpass',900,200,.7,.6,.26);nz('pink','bandpass',600,4200,2.2,.75,.3,{at:.008,sw:.12});nz('white','highpass',5200,1400,.8,.2,.4,{at:.02,wet:.3});break;
  case'pickup':[660,880,1320].forEach((f,i)=>osc('hollow',f,f,'lowpass',3000,3000,.7,.12,.18,{d:i*.06,wet:.25}));break;
  case'hurt':osc('hollow',300,120,'lowpass',1200,300,4,.22,.2);nz('brown','lowpass',800,200,1,.25,.18);break}
 }catch(e){}}
export {AC,AU,ac,sfx};
