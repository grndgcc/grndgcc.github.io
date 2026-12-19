const assert=require('node:assert/strict');
const fs=require('node:fs');
const {test}=require('node:test');
const {cutMirror,primitive,topo,faceNormal}=new Function(
 ['mesh.js','symmetry.js'].map(x=>fs.readFileSync(__dirname+'/'+x,'utf8')).join('\n')+
 '\nreturn {cutMirror,primitive,topo,faceNormal};')();
function noInteriorSeam(m,x){
 const seam=m.vertices.filter(a=>a[0]===x);
 assert.equal(new Set(seam.map(v=>v.slice(1).join(','))).size,seam.length);
 for(const e of topo(m).values()){assert.equal(e.faces.length,2,JSON.stringify(e));assert.equal(e.faces[0].a,e.faces[1].b);}
}
test('crossing quad surfaces are cut, mirrored, welded and correctly wound',()=>{
 const m=primitive('cube'),old=JSON.stringify(m);
 const result=cutMirror(m,0,-1);
 assert.equal(result.vertices.length,12);assert.equal(result.faces.length,10);
 assert.ok(result.faces.every(f=>f.length===4));
 noInteriorSeam(result,0);assert.equal(JSON.stringify(m),old);
});
test('right half of a non-symmetric body is retained about a nonzero cut plane',()=>{
 const m=primitive('cube');
 m.vertices.forEach(p=>{p[0]*=p[0]<0?2:1;p[1]+=p[0]*.15;});
 const x=.2,result=cutMirror(m,x,1);
 assert.equal(Math.max(...result.vertices.map(p=>p[0])),.75);
 assert.equal(Math.min(...result.vertices.map(p=>p[0])),2*x-.75);
 for(const a of result.vertices)assert(result.vertices.some(b=>Math.abs(b[0]-(2*x-a[0]))<1e-10&&a[1]===b[1]&&a[2]===b[2]));
 noInteriorSeam(result,x);
});
test('coincident cutting face does not become an internal cap',()=>{
 const m=primitive('cube'),x=-.75,r=cutMirror(m,x,1);
 assert.equal(r.faces.length,10);assert.ok(r.faces.every(f=>f.some(i=>r.vertices[i][0]!==x)));
 noInteriorSeam(r,x);
});
test('concave cut keeps separate lobes instead of inventing a connecting face',()=>{
 const f=[[-2,-2],[2,-2],[2,-1],[-1,-1],[-1,1],[2,1],[2,2],[-2,2]];
 const m={name:'U',vertices:f.map(p=>[...p,0]),faces:[f.map((_,i)=>i)],loose:[]},r=cutMirror(m,0,1);
 assert.ok(r.faces.length>=4);
 for(const ids of r.faces){
  const ps=ids.map(i=>r.vertices[i]);assert(ps.every(p=>p[1]<=-1)||ps.every(p=>p[1]>=1));
  assert.ok(faceNormal(r,ids)[2]>0);
 }
});
test('loose line shares the new central vertex',()=>{
 const m={name:'Edge',vertices:[[-2,0,0],[1,1,1]],faces:[],loose:[[0,1]]};
 const r=cutMirror(m,0,1);assert.equal(r.vertices.length,3);assert.equal(r.loose.length,2);
 const x=r.vertices.findIndex(v=>v[0]===0);assert.ok(r.loose[0].includes(x)&&r.loose[1].includes(x));
});
test('an empty kept side is rejected without changing the source',()=>{
 const m=primitive('cube');const old=JSON.stringify(m);assert.throws(()=>cutMirror(m,2,1));assert.equal(JSON.stringify(m),old);
});
