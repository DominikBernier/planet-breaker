import {THREE} from '../lib/three.js';

// ---------- character models: low-poly faceted armour, toon shaded, ink outlined (front faces -Z)
const facet=g=>{g=g.index?g.toNonIndexed():g.clone();g.computeVertexNormals();return g};
const FICO=facet(new THREE.IcosahedronGeometry(1,0)),FOCT=facet(new THREE.OctahedronGeometry(1,0)),FDOD=facet(new THREE.DodecahedronGeometry(1,0)),
 FCYL6=facet(new THREE.CylinderGeometry(.5,.5,1,6)),FCYLT=facet(new THREE.CylinderGeometry(.56,.42,1,6)),FCONE=facet(new THREE.ConeGeometry(.5,1,5)),FBOX=facet(new THREE.BoxGeometry(1,1,1)),
 FWEDGE=facet(new THREE.CylinderGeometry(.5,.32,1,4,1)),FCAP=facet(new THREE.SphereGeometry(1,7,4,0,Math.PI*2,0,Math.PI/2));
const HEART=(()=>{const s=new THREE.Shape();s.moveTo(0,-.55);s.lineTo(-.62,.08);s.lineTo(-.5,.42);s.lineTo(-.22,.5);s.lineTo(0,.28);s.lineTo(.22,.5);s.lineTo(.5,.42);s.lineTo(.62,.08);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:.25,bevelEnabled:true,bevelThickness:.12,bevelSize:.08,bevelSegments:1});g.translate(0,0,-.12);return facet(g)})();
function rigPart(root){return(geo,m,sx,sy,sz,x,y,z,par,rx,ry,rz,noInk)=>{const me=new THREE.Mesh(geo,m);me.scale.set(sx,sy,sz);me.position.set(x,y,z);if(rx||ry||rz)me.rotation.set(rx||0,ry||0,rz||0);if(noInk)me.userData.noInk=1;par.add(me);return me}}
function inkHulls(root,col,k){const inkM=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide});const ms=[];root.traverse(o=>{if(o.isMesh&&!o.userData.noInk)ms.push(o)});
 for(const m of ms){const h=new THREE.Mesh(m.geometry,inkM);h.scale.setScalar(k);h.userData.noInk=1;m.add(h)}}
export {FBOX,FCAP,FCONE,FCYL6,FCYLT,FDOD,FICO,FOCT,FWEDGE,HEART,inkHulls,rigPart};
