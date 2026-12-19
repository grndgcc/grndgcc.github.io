const assert=require('node:assert/strict');
const {test}=require('node:test');
const {topo,makeTopology,extrude,inset,divide,merge,removeParts,faceNormal,primitive}=require('./mesh');
test('manual four ordered points create and retain one quad',()=>{
 const m=primitive('empty');m.vertices=[[0,0,0],[1,0,0],[1,1,0],[0,1,0]];
 assert.equal(makeTopology(m,'v',new Set([0,1,2,3]),[0,0,1]).mode,'f');
 assert.deepEqual(m.faces,[[0,1,2,3]]);assert.equal(topo(m).size,4);
});
test('extruding one cube face produces a closed oriented manifold',()=>{
 const m=primitive('cube');const o=extrude(m,'f',new Set([1]),null,1);
 assert.equal(m.vertices.length,12);assert.equal(m.faces.length,10);
 for(const e of topo(m).values()){assert.equal(e.faces.length,2);assert.equal(e.faces[0].a,e.faces[1].b);}
 assert.deepEqual(faceNormal(m,m.faces[o.select[0]]),[0,0,1]);
});
test('extruding open loose edge generates a new quad',()=>{
 const m=primitive('empty');m.vertices=[[0,0,0],[1,0,0]];m.loose=[[0,1]];
 const o=extrude(m,'e',new Set(['0:1']),[0,1,0],1);
 assert.deepEqual(o.select,['2:3']);assert.equal(m.faces[0].length,4);assert.equal(m.loose.length,0);
});
test('inset plus divide preserves shared adjacency',()=>{
 const m=primitive('cube');inset(m,new Set([1]),.25);assert.equal(m.faces.length,10);
 divide(m,new Set([1]));for(const e of topo(m).values())assert.equal(e.faces.length,2);
});
test('merge collapses zero-length edges without invalid indices',()=>{
 const m=primitive('quad');merge(m,'v',new Set([0,1]));
 assert.equal(m.vertices.length,3);assert.deepEqual(m.faces[0],[0,1,2]);
 removeParts(m,'v',new Set([0]));assert.equal(m.faces.length,0);
});
test('self-crossing vertex order is refused',()=>{
 const m=primitive('quad');assert.throws(()=>makeTopology(m,'v',new Set([0,2,1,3]),[0,0,1]));
});
