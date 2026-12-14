import {R,RW} from '../core/constants.js';
import {gs} from '../core/state.js';
import {V3,clamp,perp,rnd} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {cmap} from './mapping.js';
// ---------- road network: one graph for the whole planet (city streets + highways), stored as 3D polylines
gs.nodes=[];gs.edges=[];gs.segs=[];gs.RING=82;gs.OUTR=128;
function addNode(u,v,p3){gs.nodes.push({u,v,p:p3||cmap(u,v,0),e:[]});return gs.nodes.length-1}
function linkEdge(e){const cum=[0];for(let i=1;i<e.wp.length;i++)cum.push(cum[i-1]+e.wp[i].distanceTo(e.wp[i-1]));e.cum=cum;e.len=cum[cum.length-1];gs.edges.push(e);gs.nodes[e.a].e.push(e);gs.nodes[e.b].e.push(e);return e}
function addEdge(a,b,pts,kind){for(let i=1;i<pts.length;i++)gs.segs.push([pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]]);
 return linkEdge({a,b,pts,wp:subdiv(pts,2.5).map(q=>cmap(q[0],q[1],0)),kind})}
const line=(a,b,step)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(step||4))),o=[];for(let i=0;i<=n;i++)o.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);return o};
const quad=(a,m,b,n)=>{const o=[];for(let i=0;i<=n;i++){const t=i/n,s=1-t;o.push([s*s*a[0]+2*s*t*m[0]+t*t*b[0],s*s*a[1]+2*s*t*m[1]+t*t*b[1]])}return o};
gs.ringPh=[0,0];const ringR=t=>gs.RING*(1+.05*Math.sin(3*t+gs.ringPh[0])+.03*Math.sin(5*t+gs.ringPh[1])),ringPt=t=>[ringR(t)*Math.cos(t),ringR(t)*Math.sin(t)];
function roadDist(u,v){let best=1e9;for(const[a,b,c,d]of gs.segs){const dx=c-a,dy=d-b,l2=dx*dx+dy*dy||1,t=clamp(((u-a)*dx+(v-b)*dy)/l2,0,1),x=a+dx*t-u,y=b+dy*t-v,q=x*x+y*y;if(q<best)best=q}return Math.sqrt(best)}
function nearestSeg(u,v){let best=1e9,bs=null;for(const s of gs.segs){const[a,b,c,d]=s,dx=c-a,dy=d-b,l2=dx*dx+dy*dy||1,t=clamp(((u-a)*dx+(v-b)*dy)/l2,0,1),x=a+dx*t-u,y=b+dy*t-v,q=x*x+y*y;if(q<best){best=q;bs=s}}return bs}
// one city's streets: a downtown grid, connectors out to a winding ring road, and smooth side streets ending in cul-de-sacs
function cityRoads(k){
 const L=[];for(let i=0;i<=gs.NB;i++)L.push(-gs.HC+i*gs.BP);const gid=L.map(x=>L.map(y=>addNode(x,y))),N=gs.NB;
 for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){if(i<N)addEdge(gid[i][j],gid[i+1][j],line([L[i],L[j]],[L[i+1],L[j]]),'grid');if(j<N)addEdge(gid[i][j],gid[i][j+1],line([L[i],L[j]],[L[i],L[j+1]]),'grid')}
 const TAU=6.283185,nt=t=>((t%TAU)+TAU)%TAU,rn=[],angOk=(t,lst,m)=>lst.every(r=>Math.abs(Math.atan2(Math.sin(t-r.t),Math.cos(t-r.t)))>m);
 for(let q=1;q<N;q++)for(const[ni,nj,ou,ov]of[[0,q,-1,0],[N,q,1,0],[q,0,0,-1],[q,N,0,1]]){const n=gs.nodes[gid[ni][nj]],t=nt(Math.atan2(n.v+ov*20,n.u+ou*20)+rnd(-.08,.08)),rp=ringPt(t);
  const id=addNode(rp[0],rp[1]);rn.push({t,id});addEdge(gid[ni][nj],id,quad([n.u,n.v],[n.u+ou*(gs.RING-gs.HC)*.5,n.v+ov*(gs.RING-gs.HC)*.5],rp,12),'conn')}
 // reserved highway exits: a ring node plus a straight run out past the suburbs
 for(const ex of k.exits){ex.t=nt(ex.t);while(!angOk(ex.t,rn,.22))ex.t=nt(ex.t+.12);const rp=ringPt(ex.t);ex.node=addNode(rp[0],rp[1]);rn.push({t:ex.t,id:ex.node});
  ex.out=line(rp,[(gs.OUTR+22)*Math.cos(ex.t),(gs.OUTR+22)*Math.sin(ex.t)],2.5);for(let i=1;i<ex.out.length;i++)gs.segs.push([ex.out[i-1][0],ex.out[i-1][1],ex.out[i][0],ex.out[i][1]])}
 const culs=[],sideList=[];
 for(let s=0;s<k.side;s++){for(let tr=0;tr<40;tr++){const t=rnd(0,6.283);if(!angOk(t,rn,.32)||!angOk(t,k.exits,.55))continue;
   const rp=ringPt(t);let a=t,curv=rnd(-.01,.01),p=rp,ok=true;const pts=[rp],len=rnd(.5,.75)*(gs.OUTR-gs.RING+26);
   for(let d=0;d<len;d+=3){curv=clamp(curv+rnd(-.005,.005),-.02,.02);a+=curv*3;const r=Math.hypot(p[0],p[1])+3;p=[r*Math.cos(a),r*Math.sin(a)];pts.push(p);
    if(pts.length>4&&roadDist(p[0],p[1])<RW+5){ok=false;break}}
   if(!ok||pts.length<6)continue;const id=addNode(rp[0],rp[1]);rn.push({t,id});addEdge(id,addNode(p[0],p[1]),pts,'side');culs.push(p);break}}
 rn.sort((x,y)=>x.t-y.t);
 for(let q=0;q<rn.length;q++){const a=rn[q],b=rn[(q+1)%rn.length];let tb=b.t;if(q===rn.length-1)tb+=TAU;const pts=[ringPt(a.t)];
  for(let t=a.t+.03;t<tb-.01;t+=.03)pts.push(ringPt(t));pts.push(ringPt(tb));addEdge(a.id,b.id,pts,'ring')}
 return{culs}}
// smooth strip along a 3D polyline: each point gets its own side vector from neighbouring points, so corners never spike
function ribbon3(arr,cols,wp,w,h,color,pairs){const c=new THREE.Color(color),n=wp.length,L=[],Rr=[],t=new V3(),s=new V3();
 for(let i=0;i<n;i++){t.subVectors(wp[Math.min(i+1,n-1)],wp[Math.max(i-1,0)]);if(pairs)t.subVectors(wp[i%2?i:i+1]||wp[i],wp[i%2?i-1:i]);
  const up=wp[i].clone().normalize();s.crossVectors(t,up).normalize().multiplyScalar(w/2);L.push(wp[i].clone().sub(s).setLength(R+h));Rr.push(wp[i].clone().add(s).setLength(R+h))}
 for(let i=1;i<n;i++){if(pairs&&i%2===0)continue;for(const p of[L[i-1],L[i],Rr[i],L[i-1],Rr[i],Rr[i-1]]){arr.push(p.x,p.y,p.z);cols.push(c.r,c.g,c.b)}}}
function disc3(arr,cols,p,r,h,color){const c=new THREE.Color(color),up=p.clone().normalize(),a=perp(up),b=new V3().crossVectors(up,a),m=up.clone().multiplyScalar(R+h);
 for(let i=0;i<16;i++){const q1=p.clone().addScaledVector(a,Math.cos(i/16*6.283)*r).addScaledVector(b,Math.sin(i/16*6.283)*r).setLength(R+h),q2=p.clone().addScaledVector(a,Math.cos((i+1)/16*6.283)*r).addScaledVector(b,Math.sin((i+1)/16*6.283)*r).setLength(R+h);
  for(const q of[m,q2,q1]){arr.push(q.x,q.y,q.z);cols.push(c.r,c.g,c.b)}}}
const along=(pts,step)=>{const o=[];let acc=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
 for(let d=step-acc;d<l;d+=step){const t=d/l;o.push({u:a[0]+(b[0]-a[0])*t,v:a[1]+(b[1]-a[1])*t,tu:(b[0]-a[0])/l,tv:(b[1]-a[1])/l})}acc=(acc+l)%step}return o};
const along3=(wp,step)=>{const o=[];let acc=0;for(let i=1;i<wp.length;i++){const l=wp[i].distanceTo(wp[i-1]);for(let d=step-acc;d<l;d+=step)o.push(wp[i-1].clone().lerp(wp[i],d/l));acc=(acc+l)%step}return o};
const subdiv=(pts,step)=>{const o=[pts[0]];for(let i=1;i<pts.length;i++){const s=line(pts[i-1],pts[i],step);for(let k=1;k<s.length;k++)o.push(s[k])}return o};
export {along,along3,cityRoads,disc3,line,linkEdge,nearestSeg,ribbon3,ringR,roadDist,subdiv};
