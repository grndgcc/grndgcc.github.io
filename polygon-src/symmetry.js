/*
 * Symmetrize uses an X-normal world plane (vertical in front view).
 * Split intersections are shared by source edge ID. Reflections reuse
 * the split-plane vertex IDs, so the two halves have a welded seam.
 */
function facePiecesForCut(m,f){
 const n=faceNormal(m,f),a=n.reduce((best,x,i)=>Math.abs(x)>Math.abs(n[best])?i:best,0);
 const d=[0,1,2].filter(i=>i!==a),p=f.map(i=>d.map(j=>m.vertices[i][j]));
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const area=p.reduce((s,u,i)=>{const v=p[(i+1)%p.length];return s+u[0]*v[1]-v[0]*u[1];},0);
 const span=p.reduce((s,v)=>Math.max(s,Math.abs(v[0]-p[0][0]),Math.abs(v[1]-p[0][1])),0);
 const tol=Math.max(1e-22,span*span*1e-11),s=Math.sign(area);
 if(Math.abs(area)<=tol)throw Error('Kesim düzleminde sıfır alanlı bir yüz var.');
 if(p.every((v,i)=>turn(p[(i+p.length-1)%p.length],v,p[(i+1)%p.length])*s>=-tol))return [f];
 // Splitting a concave loop directly may connect disconnected islands.
 // Ear-clip only crossing concave faces; untouched faces and convex n-gons stay intact.
 const loop=p.map((_,i)=>i),out=[];
 const inside=(q,a,b,c)=>turn(a,b,q)*s>=-tol&&turn(b,c,q)*s>=-tol&&turn(c,a,q)*s>=-tol;
 while(loop.length>3){
  let found=false;
  for(let i=0;i<loop.length;i++){
   const j=loop[(i+loop.length-1)%loop.length],k=loop[i],l=loop[(i+1)%loop.length];
   if(turn(p[j],p[k],p[l])*s<=tol||loop.some(x=>x!==j&&x!==k&&x!==l&&inside(p[x],p[j],p[k],p[l])))continue;
   out.push([f[j],f[k],f[l]]);loop.splice(i,1);found=true;break;
  }
  if(!found)throw Error('Kesişen veya bozuk bir içbükey yüz kesilemiyor. Önce yüzü böl.');
 }
 out.push(loop.map(i=>f[i]));return out;
}
function cutMirror(m,x,keep){
 if(!Number.isFinite(x)||Math.abs(x)>maxCoord||![-1,1].includes(keep))throw Error('Geçerli bir kesim konumu ve taraf seç.');
 if(!m.vertices.length)throw Error('Nesnede kesilecek geometri yok.');
 const scale=m.vertices.reduce((s,p)=>Math.max(s,Math.abs(p[0]-x)),0);
 const tol=clamp(scale*1e-8,1e-9,1e-5),left=m.vertices.map(p=>keep*(p[0]-x));
 if(!left.some(d=>d>tol))throw Error('Seçtiğin tarafta tutulacak geometri yok.');
 const out=emptyMesh(m.name),source=new Map(),intersect=new Map(),onPlane=new Set(),coplanar=[],seamBoundaries=new Set();
 const emit=p=>{const i=out.vertices.length;out.vertices.push(p);return i;};
 function original(i){
  if(source.has(i))return source.get(i);
  const p=[...m.vertices[i]],seam=Math.abs(p[0]-x)<=tol;if(seam)p[0]=x;
  const id=emit(p);if(seam)onPlane.add(id);source.set(i,id);return id;
 }
 function between(a,b){
  if(Math.abs(left[a])<=tol)return original(a);if(Math.abs(left[b])<=tol)return original(b);
  const k=key(a,b);if(intersect.has(k))return intersect.get(k);
  const t=left[a]/(left[a]-left[b]),p=add(m.vertices[a],mul(sub(m.vertices[b],m.vertices[a]),t));p[0]=x;
  const i=emit(p);onPlane.add(i);intersect.set(k,i);return i;
 }
 function addClipped(f){
  const indices=[];
  for(let i=0;i<f.length;i++){
   const a=f[(i+f.length-1)%f.length],b=f[i],ai=left[a]>=-tol,bi=left[b]>=-tol;
   if(ai!==bi)indices.push(between(a,b));if(bi)indices.push(original(b));
  }
  const r=indices.filter((a,j)=>a!==indices[(j+indices.length-1)%indices.length]);
  if(r.length<3||new Set(r).size!==r.length||!faceNormal(out,r).some(Boolean))return;
  for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];if(onPlane.has(a)&&onPlane.has(b))seamBoundaries.add(key(a,b));}
  out.faces.push(r);
 }
 for(let i=0;i<m.vertices.length;i++)if(left[i]>=-tol)original(i);
 for(const face of m.faces){
  const min=face.some(i=>left[i]<-tol),positive=face.some(i=>left[i]>tol);
  if(!positive){if(!min)coplanar.push(face.map(original));continue;}
  if(min)for(const f of facePiecesForCut(m,face))addClipped(f);else addClipped(face);
 }
 for(const [a,b] of m.loose){
  const ai=left[a]>=-tol,bi=left[b]>=-tol;if(!ai&&!bi)continue;
  const u=ai?original(a):between(a,b),v=bi?original(b):between(a,b);
  if(u!==v)out.loose.push([u,v]);
 }
 const remap=out.vertices.map((p,id)=>onPlane.has(id)?id:emit([2*x-p[0],p[1],p[2]]));
 for(const f of out.faces.slice())out.faces.push(f.map(i=>remap[i]).reverse());
 for(const e of out.loose.slice())if(e.some(i=>!onPlane.has(i)))out.loose.push(e.map(i=>remap[i]));
 // A face on the cut plane attached to retained faces would become an
 // interior wall after reflection (e.g. cut exactly on a cube side).
 for(const f of coplanar)if(!f.some((a,i)=>seamBoundaries.has(key(a,f[(i+1)%f.length]))))out.faces.push(f);
 limits([out]);return out;
}
if(typeof module!=='undefined')module.exports={cutMirror,facePiecesForCut};
