import {CELLG,S} from '../core/constants.js';
import {gs} from '../core/state.js';
import {ZERO,_c,_m} from '../core/util.js';
import {THREE} from '../lib/three.js';
// ---------- falling building pieces: two instanced meshes (shell cells and core cells) in a group that follows the
// piece's data (pc.pos, pc.q). Cell i of a piece is instance pc.pid[i] of the core mesh if pc.core[i], else of the shell mesh.
// offs: cell positions in the piece; center: subtracted from them on the meshes (null when offs are already centred)
function makePieceCells(shellMat,coreMat,core,pid,offs,colOf,center){let nc=0;for(const k of core)nc+=k;
 const ms=new THREE.InstancedMesh(CELLG,shellMat,Math.max(core.length-nc,1)),mc=new THREE.InstancedMesh(CELLG,coreMat,Math.max(nc,1));
 for(const m of[ms,mc]){m.frustumCulled=false;if(center)m.position.copy(center).negate();m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 offs.forEach((o,i)=>{const m=core[i]?mc:ms;_m.makeScale(S,S,S).setPosition(o);m.setMatrixAt(pid[i],_m);m.setColorAt(pid[i],_c.set(colOf(i)))});
 return {ms,mc}}
function mountPiece(cells,pos,q){const g=new THREE.Group();g.add(cells.ms,cells.mc);g.position.copy(pos);g.quaternion.copy(q);gs.world.add(g);cells.g=g;return cells}
const pieceMaterials=v=>[v.ms.material,v.mc.material];
function hidePieceCell(v,core,id){(core?v.mc:v.ms).setMatrixAt(id,ZERO)}
function pieceCellsChanged(v){v.ms.instanceMatrix.needsUpdate=v.mc.instanceMatrix.needsUpdate=true}
function syncPieceView(pc){pc.view.g.position.copy(pc.pos);pc.view.g.quaternion.copy(pc.q)}
function removePieceModel(v){gs.world.remove(v.g)}
const shellMaterial=b=>b.shell.material;
export {hidePieceCell,makePieceCells,mountPiece,pieceCellsChanged,pieceMaterials,removePieceModel,shellMaterial,syncPieceView};
