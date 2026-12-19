const $=id=>document.getElementById(id);
const slot=(el,view)=>({el,cv:el.querySelector('canvas'),img:el.querySelector('img'),badge:el.querySelector('.viewBadge'),view,...views[view],zoom:1,pan:[0,0],target:[0,0,0],size:1});
const panes=[slot($('pane0'),'front'),slot($('pane1'),'right')];
let models=[primitive('quad')],active=0,mode='v',selection=new Set(),activePane=0,tool='select',refs={},
 saved=[],future=[],geometryGesture=null,drag=null,queue=0,xray=false,two=false;
let dirty=true,cache=null;
function current(){return models[active]??null;}
function axes(p){
 const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),sp=Math.sin(p.pitch),cp=Math.cos(p.pitch);
 return [[cy,0,-sy],[-sy*sp,cp,-cy*sp],[sy*cp,sp,cy*cp]];
}
function camera(p){
 const w=p.cv.clientWidth,h=p.cv.clientHeight,sc=Math.min(w,h)*.33*p.zoom/Math.max(p.size,1e-8),[r,u,d]=axes(p),cx=w/2+p.pan[0],cy=h/2+p.pan[1];
 function project(world){const a=sub(world,p.target);return [cx+dot(a,r)*sc,cy-dot(a,u)*sc,dot(a,d)];}
 function unproject(x,y,plane){return add(add(mul(r,dot(p.target,r)+(x-cx)/sc),mul(u,dot(p.target,u)-(y-cy)/sc)),mul(d,plane));}
 return {w,h,sc,r,u,d,cx,cy,project,unproject};
}
function pointIn(x,y,q,id){
 let yes=false;for(let i=0,j=id.length-1;i<id.length;j=i++){const a=q[id[i]],b=q[id[j]];
 if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;
}
function depthAt(x,y,pts,id){
 // Fit the supporting plane in orthographic screen coordinates.
 const a=pts[id[0]];
 for(let i=1;i<id.length-1;i++){const b=pts[id[i]],c=pts[id[i+1]],dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
 if(Math.abs(det)<EPS)continue;
 const tx=x-a[0],ty=y-a[1];
 return a[2]+((tx*ey-ty*ex)*(b[2]-a[2])+(dx*ty-dy*tx)*(c[2]-a[2]))/det;}
 return -Infinity;
}
function reloadTopo(){if(dirty){cache=models.map(topo);dirty=false;}return cache;}
function invalidate(){dirty=true;schedule();}
function schedule(){if(!queue)queue=requestAnimationFrame(draw);}
function colorFor(n,cam,i,on,selected){
 if(selected)return 'rgba(255,176,77,.66)';
 const l=norm(add(add(mul(cam.r,-.34),mul(cam.u,.57)),mul(cam.d,.74)));
 const k=.48+.51*Math.max(0,dot(n,l));const b=on?[130,156,182]:[97,111,135];
 return 'rgb('+b.map(x=>Math.floor(x*k)).join(',')+')';
}
function grid(ctx,cam){
 const {w,h,sc,cx,cy}=cam; const raw=45/sc, step=10**Math.floor(Math.log10(Math.max(raw,1e-9)));
 let d=step*sc;while(d<28)d*=2; if(!Number.isFinite(d)||d<20)return;
 ctx.lineWidth=1;ctx.beginPath();
 for(let x=((cx%d)+d)%d;x<w;x+=d){ctx.moveTo(x,0);ctx.lineTo(x,h);}
 for(let y=((cy%d)+d)%d;y<h;y+=d){ctx.moveTo(0,y);ctx.lineTo(w,y);}
 ctx.strokeStyle='#8291ae20';ctx.stroke();
 const o=cam.project([0,0,0]);
 if(o[0]>0&&o[0]<w){ctx.beginPath();ctx.moveTo(o[0],0);ctx.lineTo(o[0],h);ctx.strokeStyle='#65b99540';ctx.stroke();}
 if(o[1]>0&&o[1]<h){ctx.beginPath();ctx.moveTo(0,o[1]);ctx.lineTo(w,o[1]);ctx.strokeStyle='#dc746e4b';ctx.stroke();}
}
function draw(){
 queue=0;const arrays=reloadTopo();
 for(const [i,p] of panes.entries()){
 if(p.el.hidden)continue;const cam=camera(p),{w,h}=cam;if(!w||!h)continue;
 const dpr=Math.min(1.7,devicePixelRatio||1);const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
 if(p.cv.width!==cw||p.cv.height!==ch){p.cv.width=cw;p.cv.height=ch;}
 const ctx=p.cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);grid(ctx,cam);
 const sets=models.map(m=>m.vertices.map(cam.project)), faces=[];
 models.forEach((m,oi)=>m.faces.forEach((f,fi)=>{
  const pts=sets[oi];let z=0,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const a of f){const v=pts[a];z+=v[2];left=Math.min(left,v[0]);right=Math.max(right,v[0]);top=Math.min(top,v[1]);bottom=Math.max(bottom,v[1]);}
  if(left>w||right<0||top>h||bottom<0)return;
  faces.push({z:z/f.length,f,fi,oi,box:[left,right,top,bottom]});
 }));
 faces.sort((a,b)=>a.z-b.z);
 let dense=faces.length>28000;
 for(const {f,fi,oi} of faces){
  const ps=sets[oi],chosen=oi===active&&mode==='f'&&selection.has(fi);ctx.beginPath();ctx.moveTo(ps[f[0]][0],ps[f[0]][1]);
  for(let j=1;j<f.length;j++)ctx.lineTo(ps[f[j]][0],ps[f[j]][1]);ctx.closePath();
  const same=oi===active;
  if(!xray||chosen){ctx.fillStyle=colorFor(faceNormal(models[oi],f),cam,oi,same,chosen);ctx.fill();}
  if(!dense&&!xray){ctx.strokeStyle=chosen?'#ffd18d':'#2b3542';ctx.lineWidth=chosen?1.7:.75;ctx.stroke();}
 }
 models.forEach((m,i)=>{
  const ps=sets[i],same=i===active;
  for(const e of arrays[i].values()){
   const chosen=same&&mode==='e'&&selection.has(e.k),loose=e.faces.length===0;
   if(dense&&!chosen&&!loose)continue;
   if(!loose&&!chosen&&!xray)continue;
   const a=ps[e.a],b=ps[e.b];ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
   ctx.strokeStyle=chosen?'#ffbf68':loose?'#aab8ca':'#94afd166';ctx.lineWidth=chosen?3:1;ctx.stroke();
  }
  if(mode==='v'&&same&&(ps.length<18000||selection.size))for(const [id,p] of ps.entries()){
   const chosen=selection.has(id);if((dense&&!chosen)||p[0]<0||p[0]>w||p[1]<0||p[1]>h)continue;
   if(!xray&&!chosen&&ps.length<1800&&p[2]<occluding(p[0],p[1],faces,sets)-Math.max(.0001,paneScaleEpsilon(cam)))continue;
   ctx.fillStyle=chosen?'#ffd088':'#141c27';ctx.strokeStyle=chosen?'#482f16':'#a0b2ca';ctx.lineWidth=1;
   ctx.beginPath();ctx.arc(p[0],p[1],chosen?4:2.4,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
 });
 if(drag?.kind==='box'&&drag.i===i){const {origin,last}=drag;ctx.fillStyle='#ffcb7131';ctx.strokeStyle='#ffcf73';ctx.lineWidth=1;ctx.setLineDash([6,3]);
 ctx.fillRect(origin[0],origin[1],last[0]-origin[0],last[1]-origin[1]);ctx.strokeRect(origin[0],origin[1],last[0]-origin[0],last[1]-origin[1]);ctx.setLineDash([]);}
 paintSymGuide(ctx,cam,i);
 p.drawable={cam,sets,faces};showRef(p,cam);
 }
}
function paneScaleEpsilon(c){return 1.4/c.sc;}
function occluding(x,y,faces,sets){
 let z=-Infinity;
 for(const a of faces){const b=a.box;if(x<b[0]-.2||x>b[1]+.2||y<b[2]-.2||y>b[3]+.2)continue;
 if(pointIn(x,y,sets[a.oi],a.f))z=Math.max(z,depthAt(x,y,sets[a.oi],a.f));}
 return z;
}
function distanceTo(a,b,x,y){
 const dx=b[0]-a[0],dy=b[1]-a[1],w=dx*dx+dy*dy,t=w?clamp(((x-a[0])*dx+(y-a[1])*dy)/w,0,1):0;
 return [Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy),a[2]+t*(b[2]-a[2])];
}
function pick(p,x,y){
 const f=p.drawable;if(!f||!current())return null;
 const {cam,faces,sets}=f,pts=sets[active]??[];let best=null,z=-Infinity,dist=Infinity;
 if(mode==='f'){for(const a of faces){const b=a.box;if(a.oi!==active||x<b[0]||x>b[1]||y<b[2]||y>b[3]||!pointIn(x,y,pts,a.f))continue;
  const h=depthAt(x,y,pts,a.f);if(h>=z){z=h;best=a.fi;}}
  if(!xray&&z<occluding(x,y,faces,sets)-EPS)return null;
  return best;
 }
 const visibility=xray?-Infinity:occluding(x,y,faces,sets)-paneScaleEpsilon(cam);
 function compare(id,dd,zz){if(zz>=visibility&&dd<=10&&(dd<dist-.7||Math.abs(dd-dist)<=.7&&zz>z)){dist=dd;z=zz;best=id;}}
 if(mode==='v')pts.forEach((a,i)=>compare(i,Math.hypot(x-a[0],y-a[1]),a[2]));
 else for(const e of reloadTopo()[active].values()){const a=pts[e.a],b=pts[e.b],d=distanceTo(a,b,x,y);compare(e.k,d[0],d[1]);}
 return best;
}
function fit(){
 let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const m of models)for(const p of m.vertices)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);}
 const empty=!Number.isFinite(lo[0]);
 for(const p of panes){p.target=empty?[0,0,0]:mul(add(lo,hi),.5);p.size=empty?1:Math.max(.25,...sub(hi,lo).map(a=>a/2));p.pan=[0,0];p.zoom=1;}
 schedule();
}
function updatePanes(){
 panes[1].el.hidden=!two;
 panes.forEach((p,i)=>{p.el.classList.toggle('active',i===activePane);p.badge.textContent=views[p.view].label+' · Ortografik';});
 $('view').value=panes[activePane].view;$('dual').classList.toggle('on',two);$('dual').setAttribute('aria-pressed',String(two));
 $('wire').classList.toggle('on',xray);$('wire').setAttribute('aria-pressed',String(xray));schedule();
}
function chooseView(which,view){if(!Object.hasOwn(views,view))return;Object.assign(panes[which],views[view],{view});activePane=which;updatePanes();if(view!=='free'){$('refview').value=view;refControls();}}
function viewportPoint(p,e){let b=p.cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];}
function pickBox(p,o,e,useShift){
 const f=p.drawable;if(!f||!current())return;const pts=f.sets[active],edges=reloadTopo()[active];
 const inBox=a=>a[0]>=Math.min(o[0],e[0])&&a[0]<=Math.max(o[0],e[0])&&a[1]>=Math.min(o[1],e[1])&&a[1]<=Math.max(o[1],e[1])&&(xray||a[2]>=occluding(a[0],a[1],f.faces,f.sets)-paneScaleEpsilon(f.cam));
 if(!useShift)selection.clear();
 if(mode==='v')pts.forEach((p,i)=>{if(inBox(p))selection.add(i);});
 if(mode==='e')for(const e of edges.values())if(inBox(center([pts[e.a],pts[e.b]])))selection.add(e.k);
 if(mode==='f')current().faces.forEach((a,i)=>{if(inBox(center(a.map(j=>pts[j]))))selection.add(i);});
 refresh();
}
for(const [i,p] of panes.entries()){
 p.cv.addEventListener('contextmenu',e=>e.preventDefault());
 p.cv.addEventListener('wheel',e=>{if(geometryGesture)return;e.preventDefault();p.zoom=clamp(p.zoom*Math.exp(-e.deltaY*.0012),.045,45);schedule();},{passive:false});
 p.cv.addEventListener('pointerdown',e=>{
  if(drag||e.button>2)return;e.preventDefault();p.cv.focus({preventScroll:true});const a=viewportPoint(p,e);activePane=i;updatePanes();
  if(tool==='symcut'){
   if(e.button===2){setTool('select');status('Kesim iptal edildi.');return;}
   if(e.button===0&&symDraft?.i===i){moveSymDraft(p,a[0]);chooseCutSide();}return;
  }
  if(geometryGesture){if(e.button===2){finishTransform(false);return;}finishTransform(true);return;}
  if(e.button===2||e.altKey||e.button===1){drag={i,id:e.pointerId,kind:e.button===1||e.shiftKey?'pan':'orbit',origin:a,pan:[...p.pan],yaw:p.yaw,pitch:p.pitch};p.cv.setPointerCapture(e.pointerId);return;}
  if(tool==='point'){placePoint(p,...a);return;}
  if(tool==='box'){drag={i,id:e.pointerId,kind:'box',origin:a,last:a,shift:e.shiftKey};p.cv.setPointerCapture(e.pointerId);return;}
  let id=pick(p,...a);
  if(!e.shiftKey)selection.clear();
  if(id!==null){if(selection.has(id))selection.delete(id);else selection.add(id);}
  refresh();
 });
 p.cv.addEventListener('pointermove',e=>{
  const a=viewportPoint(p,e);
  if(tool==='symcut'){moveSymDraft(p,a[0]);return;}
  if(!drag&&geometryGesture?.i===i){stepTransform(a);return;}
  if(!drag||drag.id!==e.pointerId||drag.i!==i)return;
  const [dx,dy]=sub(a,drag.origin);
  if(drag.kind==='box'){drag.last=a;schedule();}
  else if(drag.kind==='pan'){p.pan=[drag.pan[0]+dx,drag.pan[1]+dy];schedule();}
  else{p.view='free';p.yaw=drag.yaw-dx*.012;p.pitch=clamp(drag.pitch+dy*.012,-Math.PI/2,Math.PI/2);updatePanes();}
 });
 const end=e=>{if(drag?.id!==e.pointerId||drag.i!==i)return;const d=drag;drag=null;if(d.kind==='box'){pickBox(p,d.origin,d.last,d.shift);setTool('select');}schedule();};
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])p.cv.addEventListener(ev,end);
 new ResizeObserver(schedule).observe(p.el);
}
