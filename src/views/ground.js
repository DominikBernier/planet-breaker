import {R} from '../core/constants.js';
import {V3,_v,clamp} from '../core/util.js';
import {hAt,terrCand,terrainMeshes} from '../world/terrain.js';
// ---------- ground view: the ground mesh follows the height map (world/terrain.js). crater() changes the map;
// groundEditBegin measures the affected vertices before the change, groundEditEnd moves them to match after it
// (keeping each vertex's own offset from the old height), darkens the crater and recomputes the normals.
function groundEditBegin(n,rad){const chord=2*R*Math.sin(Math.min(1.5,(rad+6)/R)/2),c2=chord*chord,touched=[];
 const aR=(rad+6)/R*1.15;for(const m of terrainMeshes){const pa=m.geometry.attributes.position,arr=pa.array,idx=[];for(const i of terrCand(m,n,aR)){const dx=arr[i*3]-n.x*R,dy=arr[i*3+1]-n.y*R,dz=arr[i*3+2]-n.z*R;if(dx*dx+dy*dy+dz*dz<c2*1.1)idx.push(i)}
  const off=idx.map(i=>{_v.fromBufferAttribute(pa,i);return _v.length()-R-hAt(_v)});touched.push({m,idx,off})}
 return touched}
function groundEditEnd(touched,n,rad){
 for(const{m,idx,off}of touched){const pa=m.geometry.attributes.position,col=m.geometry.attributes.color,isGround=m.userData.ground;
  idx.forEach((i,j)=>{_v.fromBufferAttribute(pa,i);const l=R+hAt(_v)+off[j];_v.setLength(l);pa.setXYZ(i,_v.x,_v.y,_v.z);
   if(isGround&&col){const d=_v.clone().normalize().angleTo(n)*R;if(d<rad+2){const s=clamp(1-d/(rad+2),0,1)*.75;col.setXYZ(i,col.getX(i)*(1-s)+.18*s,col.getY(i)*(1-s)+.1*s,col.getZ(i)*(1-s)+.2*s)}}});
  pa.needsUpdate=true;if(col)col.needsUpdate=true;
  const nr=m.geometry.attributes.normal,tris=new Set(idx.map(i=>Math.floor(i/3)));const A=new V3(),B=new V3(),Cc=new V3();
  for(const t of tris){A.fromBufferAttribute(pa,t*3);B.fromBufferAttribute(pa,t*3+1);Cc.fromBufferAttribute(pa,t*3+2);const nn=B.sub(A).cross(Cc.sub(A)).normalize();for(let q=0;q<3;q++)nr.setXYZ(t*3+q,nn.x,nn.y,nn.z)}
  nr.needsUpdate=true}
}
export {groundEditBegin,groundEditEnd};
