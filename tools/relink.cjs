// Recompute every module's import/export lines from scope analysis, optionally moving
// top-level statements between files first. Use it to move code around src/ safely.
// usage: node tools/relink.cjs . src/main.js [moves.json] [--dry]
//   moves.json: [ { "from": "src/a.js", "to": "src/b.js", "names": ["f","g"], "header": "// optional comment" }, ... ]
//   Each listed name's whole top-level statement moves (with its leading comments) to the end of `to`.
//   A statement that also declares names NOT listed is an error. A file left empty is deleted.
// Kept as-is: `export const x=...` inline exports, bare side-effect imports (`import './x.js'`), and imports from packages (`import * as T from 'three'`).
const fs=require('fs'),path=require('path'),acorn=require('acorn'),es=require('eslint-scope');
const args=process.argv.slice(2);const DRY=args.includes('--dry');const [ROOT,ENTRY,MOVES]=args.filter(a=>a!=='--dry');
const root=path.resolve(ROOT);const rel=p=>path.relative(root,p).replace(/\\/g,'/');
const parse=s=>acorn.parse(s,{ecmaVersion:2022,sourceType:'module',locations:true,ranges:true});
const files=[path.resolve(root,ENTRY)];(function w(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())w(p);else if(p.endsWith('.js')&&path.resolve(p)!==files[0])files.push(path.resolve(p))}})(path.join(root,'src'));
// 1. strip generated import/export lines; keep code, inline exports, bare imports
const mods=new Map();// relPath -> {code, bare:[relTarget]}
for(const f of files){const t=fs.readFileSync(f,'utf8');const a=parse(t);let code=t;const bare=[];const cut=[];
 for(const n of a.body){
  if(n.type==='ImportDeclaration'){if(!/^[./]/.test(n.source.value))continue; // a package import (e.g. 'three') stays where it is
   if(!n.specifiers.length)bare.push(rel(path.resolve(path.dirname(f),n.source.value)));cut.push(n)}
  else if(n.type==='ExportNamedDeclaration'&&!n.declaration)cut.push(n)}
 for(const n of cut.sort((x,y)=>y.range[0]-x.range[0])){let e=n.range[1];if(code[e]==='\r')e++;if(code[e]==='\n')e++;code=code.slice(0,n.range[0])+code.slice(e)}
 mods.set(rel(f),{code:code.replace(/^\n+/,''),bare})}
// 2. moves
const spansOf=code=>{const a=parse(code);const out=[];let prev=0;for(const st of a.body){let s=prev;const nl=code.indexOf('\n',prev);if(nl!==-1&&nl<st.range[0])s=nl+1;if(out.length)out[out.length-1].end=s;out.push({st,start:s,end:st.range[1]});prev=st.range[1]}
 if(out.length){const nl=code.indexOf('\n',prev);out[out.length-1].end=nl===-1?code.length:nl+1}return out};
const declNames=st=>{const n=[];const d=st.type==='ExportNamedDeclaration'?st.declaration:st;if(!d)return n;
 if(d.type==='FunctionDeclaration'||d.type==='ClassDeclaration')n.push(d.id.name);
 else if(d.type==='VariableDeclaration')for(const x of d.declarations){(function ids(p){if(!p)return;if(p.type==='Identifier')n.push(p.name);else if(p.type==='ObjectPattern')p.properties.forEach(q=>ids(q.value||q.argument));else if(p.type==='ArrayPattern')p.elements.forEach(ids);else if(p.type==='AssignmentPattern')ids(p.left);else if(p.type==='RestElement')ids(p.argument)})(x.id)}
 return n};
if(MOVES)for(const mv of JSON.parse(fs.readFileSync(MOVES,'utf8'))){const from=mods.get(mv.from);if(!from)throw new Error('no file '+mv.from);
 if(!mods.has(mv.to))mods.set(mv.to,{code:'',bare:[]});const to=mods.get(mv.to);
 const sp=spansOf(from.code);const take=[];const want=new Set(mv.names);
 for(const s of sp){const ns=declNames(s.st);if(ns.some(n=>want.has(n))){const extra=ns.filter(n=>!want.has(n));if(extra.length)throw new Error(mv.from+': statement also declares '+extra.join(','));take.push(s);ns.forEach(n=>want.delete(n))}}
 if(want.size)throw new Error(mv.from+': not found '+[...want].join(','));
 let moved='';for(const s of take)moved+=from.code.slice(s.start,s.end);
 for(const s of take.sort((a,b)=>b.start-a.start))from.code=from.code.slice(0,s.start)+from.code.slice(s.end);
 to.code=to.code.replace(/\s*$/,'\n')+(mv.header?'\n'+mv.header+'\n':'')+moved.replace(/^\n+/,'').replace(/\s*$/,'\n')}
// 3. declarations per file
const home=new Map();const analyzed=new Map();
for(const [f,m] of mods){const a=parse(m.code);const sm=es.analyze(a,{ecmaVersion:2022,sourceType:'module'});const ms=sm.scopes.find(s=>s.type==='module');
 analyzed.set(f,{a,ms});for(const v of ms.variables){if(home.has(v.name))throw new Error('duplicate top-level name '+v.name+' in '+f+' and '+home.get(v.name));home.set(v.name,f)}}
// inline exports (already exported)
const inlineExp=new Set();for(const [f,{a}] of analyzed)for(const n of a.body)if(n.type==='ExportNamedDeclaration'&&n.declaration)declNames(n).forEach(x=>inlineExp.add(f+'#'+x));
// 4. imports: unresolved references in a file that another file declares
const imports=new Map();// f -> Map(from -> Set(names))
for(const [f,{ms}] of analyzed){const by=new Map();for(const r of ms.through){const n=r.identifier.name;const h=home.get(n);if(!h||h===f)continue;if(!by.has(h))by.set(h,new Set());by.get(h).add(n)}imports.set(f,by)}
const exportsOf=f=>{const s=new Set();for(const [g,by] of imports)if(g!==f&&by.has(f))for(const n of by.get(f))if(!inlineExp.has(f+'#'+n))s.add(n);return [...s].sort()};
const relImport=(f,t)=>{let r=path.relative(path.dirname(path.resolve(root,f)),path.resolve(root,t)).replace(/\\/g,'/');return r.startsWith('.')?r:'./'+r};
// 5. write
let report=[];
for(const [f,m] of mods){const by=imports.get(f);const lines=[...by].sort((a,b)=>a[0]<b[0]?-1:1).map(([from,ns])=>`import {${[...ns].sort().join(',')}} from '${relImport(f,from)}';`);
 for(const b of m.bare)lines.push(`import '${relImport(f,b)}';`);
 const e=exportsOf(f);let out=(lines.length?lines.join('\n')+'\n':'')+m.code.replace(/\s*$/,'\n');if(e.length)out+=`export {${e.join(',')}};\n`;
 report.push(f+': '+lines.length+' imports, '+e.length+' exports');
 if(!DRY){const abs=path.resolve(root,f);fs.mkdirSync(path.dirname(abs),{recursive:true});if(!m.code.trim()&&!e.length){if(fs.existsSync(abs))fs.unlinkSync(abs);report.push('  (empty, removed)');continue}fs.writeFileSync(abs,out)}}
console.log(report.join('\n'));
