'use strict';
const CAP={objects:24,vertices:160000,faces:320000,corners:1000000,bytes:48000000};
const EPS=1e-8, maxCoord=1e8;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1)), clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const center=ps=>mul(ps.reduce(add,[0,0,0]),1/Math.max(1,ps.length));
const key=(a,b)=>a<b?a+':'+b:b+':'+a;
const edgeIds=k=>k.split(':').map(Number);
const axisVector={x:[1,0,0],y:[0,1,0],z:[0,0,1]};
const front={yaw:0,pitch:0}, right={yaw:Math.PI/2,pitch:0}, left={yaw:-Math.PI/2,pitch:0};
const views={front:{...front,label:'Ön'},right:{...right,label:'Sağ'},left:{...left,label:'Sol'},back:{yaw:Math.PI,pitch:0,label:'Arka'},top:{yaw:0,pitch:Math.PI/2,label:'Üst'},free:{yaw:.52,pitch:.29,label:'Serbest'}};
function emptyMesh(name='Boş ağ'){return {name,vertices:[],faces:[],loose:[]};}
function primitive(kind){
 if(kind==='cube')return {name:'Küp',vertices:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(p=>mul(p,.75)),faces:[[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],loose:[]};
 if(kind==='quad')return {name:'Dörtgen',vertices:[[-.65,-.65,0],[.65,-.65,0],[.65,.65,0],[-.65,.65,0]],faces:[[0,1,2,3]],loose:[]};
 return emptyMesh();
}
function faceNormal(m,face){
 let a=[0,0,0];for(let j=0;j<face.length;j++){const p=m.vertices[face[j]],q=m.vertices[face[(j+1)%face.length]];
 a[0]+=(p[1]-q[1])*(p[2]+q[2]);a[1]+=(p[2]-q[2])*(p[0]+q[0]);a[2]+=(p[0]-q[0])*(p[1]+q[1]);}
 return norm(a);
}
function topo(m){
 const edges=new Map();
 function e(a,b,i){const k=key(a,b);if(!edges.has(k))edges.set(k,{k,a,b,faces:[]});if(i>=0)edges.get(k).faces.push({i,a,b});}
 for(const [a,b] of m.loose)e(a,b,-1);
 m.faces.forEach((f,i)=>{for(let j=0;j<f.length;j++)e(f[j],f[(j+1)%f.length],i);});
 return edges;
}
function selectedVertices(m,mode,s){
 if(mode==='v')return [...s].filter(i=>m.vertices[i]);
 if(mode==='e')return [...new Set([...s].flatMap(edgeIds))].filter(i=>m.vertices[i]);
 return [...new Set([...s].flatMap(i=>m.faces[i]??[]))];
}
function orderedFace(m,ids,camera){
 if(ids.length<3||ids.length>256)throw Error('Yüz için 3–256 nokta seç.');
 if(ids.length===3)return [...ids];
 // Pick order is topology order: the artist can mark a concave loop deliberately.
 const xyz=ids.map(i=>m.vertices[i]);const normal=faceNormal(m,ids);
 if(Math.hypot(...normal)<EPS)throw Error('Noktaları çevre boyunca sırayla seç.');
 const c=center(xyz),u=norm(sub(xyz[0],c)),v=norm(cross(normal,u));
 if(!u.some(x=>x)||!v.some(x=>x))throw Error('Yüz halkası dejenere.');
 const pp=xyz.map(p=>[dot(sub(p,c),u),dot(sub(p,c),v)]);
 const area=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
 for(let i=0;i<pp.length;i++)for(let j=i+2;j<pp.length;j++){
  if(i===0&&j===pp.length-1)continue;const a=pp[i],b=pp[(i+1)%pp.length],d=pp[j],e=pp[(j+1)%pp.length];
  if(area(a,b,d)*area(a,b,e)<0&&area(d,e,a)*area(d,e,b)<0)throw Error('Kenarlar kesişiyor. Noktaları çevre boyunca sırayla seç.');
 }
 return dot(normal,camera)<0?[...ids].reverse():[...ids];
}
function makeTopology(m,mode,s,dir){
 let ids=selectedVertices(m,mode,s);
 if(mode==='e'){
  const adj=new Map();for(const k of s){const [a,b]=edgeIds(k);if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a);}
  if(adj.size>=3){if([...adj.values()].some(a=>a.length!==2))throw Error('Yüz için kapalı bir kenar halkası seç.');
   const seen=new Set(),a=adj.keys().next().value;let n=a,last;
   while(!seen.has(n)){seen.add(n);const next=adj.get(n).find(x=>x!==last);last=n;n=next;}
   if(n!==a||seen.size!==adj.size)throw Error('Birbirinden ayrı halkalar tek yüz olamaz.');ids=[...seen];
  }
 }
 if(ids.length===2){const [a,b]=ids;if(topo(m).has(key(a,b)))throw Error('Kenar zaten var.');
  m.loose.push([a,b]);return {mode:'e',select:[key(a,b)]};}
 const f=orderedFace(m,ids,dir);
 if(!faceNormal(m,f).some(x=>x!==0))throw Error('Noktalar tek bir doğru üzerinde.');
 const sf=new Set(f);if(m.faces.some(other=>other.length===f.length&&other.every(i=>sf.has(i))))throw Error('Bu yüz zaten var.');
 m.faces.push(f);const ed=new Set(f.map((a,i)=>key(a,f[(i+1)%f.length])));m.loose=m.loose.filter(([a,b])=>!ed.has(key(a,b)));
 return {mode:'f',select:[m.faces.length-1]};
}
function extrude(m,mode,s,direction,amount){
 const ids=selectedVertices(m,mode,s);if(!ids.length)throw Error('Önce nokta, kenar ya da yüz seç.');
 if(!Number.isFinite(amount)||Math.abs(amount)<EPS||Math.abs(amount)>1e5)throw Error('Sıfır olmayan geçerli bir mesafe gir.');
 const map=new Map();
 if(!direction&&mode==='f'){
  const n=[...s].map(i=>faceNormal(m,m.faces[i])).reduce(add,[0,0,0]);direction=norm(n);
  if(!direction.some(x=>x))throw Error('Yüz normalleri birbirini götürüyor. X, Y ya da Z ekseni seç.');
 }
 direction=direction??[0,0,1];const t=mul(direction,amount);
 for(const i of ids){map.set(i,m.vertices.length);m.vertices.push(add(m.vertices[i],t));}
 if(mode==='v'){for(const i of ids)m.loose.push([i,map.get(i)]);return {mode,select:ids.map(i=>map.get(i))};}
 if(mode==='e'){
  const es=topo(m),next=[];for(const k of s){const e=es.get(k);if(!e)continue;if(e.faces.length>=2)throw Error('İki yüz arasındaki iç kenar dışa uzatılamaz. Sınır kenarı seç.');
   const {a,b}=e.faces[0]??e;m.faces.push([b,a,map.get(a),map.get(b)]);next.push(key(map.get(a),map.get(b)));
  }
  m.loose=m.loose.filter(([a,b])=>!s.has(key(a,b)));return {mode,select:next};
 }
 const edges=topo(m),caps=[],walls=[],bases=[];
 for(const i of s){
  const f=m.faces[i];caps.push(f.map(a=>map.get(a)));
  if(f.every((a,k)=>edges.get(key(a,f[(k+1)%f.length])).faces.length===1))bases.push([...f].reverse());
 }
 for(const e of edges.values()){
  const inRegion=e.faces.filter(x=>s.has(x.i));
  if(inRegion.length===1){const {a,b}=inRegion[0];walls.push([a,b,map.get(b),map.get(a)]);}
 }
 if(!walls.length)throw Error('Bölgenin açık sınırı yok. Tüm kapalı kabuk yerine bir yüz bölgesi seç.');
 m.faces=m.faces.filter((_,i)=>!s.has(i)).concat(bases,walls);
 const start=m.faces.length;m.faces.push(...caps);return {mode,select:caps.map((_,i)=>start+i)};
}
function inset(m,s,factor){
 if(!s.size)throw Error('Önce en az bir yüz seç.');
 if(!Number.isFinite(factor)||factor<=0||factor>=1)throw Error('İç yüz için 0 ile 1 arasında bir oran gir.');
 const next=[];for(const i of s){const f=m.faces[i],c=center(f.map(j=>m.vertices[j]));
  const inner=f.map(j=>{const k=m.vertices.length;m.vertices.push(add(m.vertices[j],mul(sub(c,m.vertices[j]),factor)));return k;});
  m.faces[i]=inner;for(let j=0;j<f.length;j++){const n=(j+1)%f.length;m.faces.push([f[j],f[n],inner[n],inner[j]]);}next.push(i);
 }
 return {mode:'f',select:next};
}
function divide(m,s){
 if(!s.size)throw Error('Bölmek için yüz seç.');
 const src=m.faces.slice(),mids=new Map(),rest=[],out=[];
 for(const i of s){
  const f=src[i],c=m.vertices.length;m.vertices.push(center(f.map(j=>m.vertices[j])));
  const mid=f.map((a,j)=>{const b=f[(j+1)%f.length],k=key(a,b);if(mids.has(k))return mids.get(k);
   const id=m.vertices.length;m.vertices.push(mul(add(m.vertices[a],m.vertices[b]),.5));mids.set(k,id);return id;});
  for(let j=0;j<f.length;j++)out.push([f[j],mid[j],c,mid[(j-1+f.length)%f.length]]);
 }
 for(let i=0;i<src.length;i++)if(!s.has(i)){const f=src[i],r=[];
  for(let j=0;j<f.length;j++){const a=f[j],b=f[(j+1)%f.length],mid=mids.get(key(a,b));r.push(a);if(mid!==undefined)r.push(mid);}rest.push(r);}
 m.faces=rest.concat(out);return {mode:'f',select:out.map((_,i)=>i+rest.length)};
}
function compact(m,drop,replacement=new Map()){
 const map=new Map(),newV=[];for(const [i,p] of m.vertices.entries())if(!drop.has(i)){map.set(i,newV.length);newV.push(p);}
 const remap=i=>map.get(replacement.get(i)??i);const newF=[];const uniqueFaces=new Set();
 for(const f of m.faces){const p=f.map(remap);if(p.includes(undefined))continue;
  const r=p.filter((a,j)=>a!==p[(p.length+j-1)%p.length]);
  if(r.length<3||new Set(r).size!==r.length)continue;
  const sig=[...r].sort((a,b)=>a-b).join(',');if(!uniqueFaces.has(sig)){uniqueFaces.add(sig);newF.push(r);}
 }
 const ll=new Map();for(const [a,b] of m.loose){const x=remap(a),y=remap(b);if(x!==undefined&&y!==undefined&&x!==y)ll.set(key(x,y),[x,y]);}
 m.vertices=newV;m.faces=newF;m.loose=[...ll.values()];return map;
}
function merge(m,mode,s){
 const v=selectedVertices(m,mode,s);if(v.length<2)throw Error('En az iki nokta seç.');
 const [a,...rest]=v;m.vertices[a]=center(v.map(i=>m.vertices[i]));
 const mp=compact(m,new Set(rest),new Map(rest.map(i=>[i,a])));return {mode:'v',select:[mp.get(a)]};
}
function removeParts(m,mode,s){
 if(!s.size)throw Error('Silmek için öğe seç.');
 if(mode==='v')compact(m,s);
 if(mode==='e'){const es=topo(m),faces=new Set();for(const k of s)for(const e of es.get(k)?.faces??[])faces.add(e.i);
  m.faces=m.faces.filter((_,i)=>!faces.has(i));m.loose=m.loose.filter(([a,b])=>!s.has(key(a,b)));}
 if(mode==='f')m.faces=m.faces.filter((_,i)=>!s.has(i));
 return {mode,select:[]};
}
function limits(models){let v=0,f=0,c=0;for(const m of models){v+=m.vertices.length;f+=m.faces.length;c+=m.faces.reduce((t,p)=>t+p.length,0)+m.loose.length*2;}
 if(models.length>CAP.objects||v>CAP.vertices||f>CAP.faces||c>CAP.corners)throw Error('Bu sürümün sahne sınırı aşıldı.');
}
if(typeof module!=='undefined')module.exports={topo,makeTopology,extrude,inset,divide,merge,removeParts,faceNormal,primitive,limits};
