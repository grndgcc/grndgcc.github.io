function status(t){$('status').textContent=t;}
function refresh(){
 const all=$('objects');all.replaceChildren();models.forEach((m,i)=>{
  const b=document.createElement('button');b.type='button';b.textContent=m.name;b.classList.toggle('on',i===active);b.setAttribute('aria-pressed',String(i===active));
  b.onclick=()=>{if(geometryGesture)return;active=i;selection.clear();refresh();};all.append(b);
 });
 document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('on',mode===b.dataset.mode);b.setAttribute('aria-pressed',String(mode===b.dataset.mode));});
 $('undo').disabled=!saved.length;$('redo').disabled=!future.length;
 $('stats').textContent=current()?current().vertices.length.toLocaleString('tr')+' nokta · '+reloadTopo()[active].size.toLocaleString('tr')+' kenar · '+current().faces.length.toLocaleString('tr')+' yüz · '+selection.size+' seçili':'Sahne boş';
 $('rename').disabled=$('removeObject').disabled=!current();$('obj').disabled=!models.length;
 $('symCut').disabled=!current()?.vertices.length;
 schedule();
}
const stateCopy=()=>({models:structuredClone(models),active,mode,select:[...selection]});
function restore(s){({models,active,mode}=s);selection=new Set(s.select);invalidate();refresh();}
function remember(s){
 saved.push(s);const v=s.models.reduce((a,m)=>a+m.vertices.length+m.faces.length,0);
 const max=v>180000?3:v>50000?8:40;if(saved.length>max)saved.splice(0,saved.length-max);
 future=[];refresh();
}
function edit(description,fn){
 if(geometryGesture||drag)return;
 const s=stateCopy();
 try{
  const result=fn();limits(models);
  if(result){if(result.mode)mode=result.mode;if(result.select)selection=new Set(result.select);}
  invalidate();remember(s);status(description);
 }catch(e){restore(s);status(e.message);}
}
function undo(redo=false){
 if(geometryGesture){finishTransform(false);return;}
 const from=redo?future:saved,to=redo?saved:future;if(!from.length)return;
 to.push(stateCopy());restore(from.pop());status(redo?'İşlem yinelendi.':'İşlem geri alındı.');
}
function selected(modeName=mode){
 const m=current();if(!m)throw Error('Önce bir nesne ekle.');
 if(modeName!==mode)throw Error(modeName==='f'?'Önce yüz seçim moduna geç.':'Yanlış seçim modu.');
 if(!selection.size)throw Error('Önce düzenlenecek öğeyi seç.');
 return m;
}
function changeMode(newMode){
 if(geometryGesture||newMode===mode)return;
 const m=current();if(!m){mode=newMode;return refresh();}
 const ids=new Set(selectedVertices(m,mode,selection));mode=newMode;
 if(mode==='v')selection=ids;
 else if(mode==='f')selection=new Set(m.faces.flatMap((f,i)=>f.every(j=>ids.has(j))?[i]:[]));
 else selection=new Set([...reloadTopo()[active].values()].filter(e=>ids.has(e.a)&&ids.has(e.b)).map(e=>e.k));
 refresh();
}
function selectAll(){
 const m=current();if(!m||geometryGesture)return;
 selection=new Set(mode==='v'?m.vertices.map((_,i)=>i):mode==='e'?[...reloadTopo()[active].keys()]:m.faces.map((_,i)=>i));refresh();
}
function amount(){
 const t=Number($('amount').value);if(!Number.isFinite(t)||Math.abs(t)>1e5||$('amount').value==='')throw Error('Miktar geçersiz.');return t;
}
function vectorForExtrude(){
 const a=$('axis').value;if(a!=='auto')return axisVector[a];
 if(mode==='f')return null;
 const cam=camera(panes[activePane]);return cam.u;
}
function exactExtrude(){edit('Seçim dışa uzatıldı.',()=>extrude(selected(),mode,selection,vectorForExtrude(),amount()));}
function exactMove(){edit('Seçim taşındı.',()=>{const m=selected();const ids=selectedVertices(m,mode,selection),a=axisVector[$('axis').value]??camera(panes[activePane]).r;const d=mul(a,amount());for(const i of ids)m.vertices[i]=add(m.vertices[i],d);});}
function setTool(t){
 if(t!=='symcut')symDraft=null;
 tool=t;$('symCut').classList.toggle('on',t==='symcut');$('symCut').setAttribute('aria-pressed',String(t==='symcut'));$('cursorMode').classList.toggle('on',tool==='point');$('boxMode').classList.toggle('on',tool==='box');
 for(const p of panes)p.cv.style.cursor=tool==='select'?'default':'crosshair';
 if(tool==='point')status('Nokta yerleştirme: tuvale tıkla, ardından F ile kenar/yüz kur. Esc: çık.');
 if(tool==='box')status('Kutu seçim: tuvalde bir dikdörtgen sürükle.');
 schedule();
}
function placePoint(p,x,y){edit('Nokta çizim düzlemine eklendi.',()=>{
 const m=current();if(!m)throw Error('Önce boş ağ veya başka bir nesne ekle.');
 if(p.view==='free')throw Error('Paftada nokta yerleştirmek için ortografik yön düğmelerini kullan.');
 const depth=Number($('plane').value);
 if(!Number.isFinite(depth)||Math.abs(depth)>1e5)throw Error('Çizim derinliği geçersiz.');
 let v=camera(p).unproject(x,y,depth);if($('snap').checked)v=v.map(a=>Math.round(a*10)/10);
 const ids=mode==='v'?[...selection]:[];ids.push(m.vertices.length);m.vertices.push(v);return {mode:'v',select:ids};
 });}
let symDraft=null;
function beginSymCut(){
 if(geometryGesture||drag)return;
 if(tool==='symcut'){setTool('select');status('Kesim iptal edildi.');return;}
 const m=current();if(!m?.vertices.length)return status('Kesmek için dolu bir nesne seç.');
 const range=m.vertices.reduce(([a,b],p)=>[Math.min(a,p[0]),Math.max(b,p[0])],[Infinity,-Infinity]);
 if(range[1]-range[0]<1e-10)return status('Seçili nesnenin X yönünde genişliği yok.');
 chooseView(activePane,'front');
 symDraft={i:activePane,object:active,range,x:range[0]<0&&range[1]>0?0:(range[0]+range[1])/2,side:0};
 setTool('symcut');status('Dikey kesim çizgisini fareyle yerleştir ve tıkla. X=0 için 0 tuşuna bas. Esc: iptal.');
}
function moveSymDraft(p,x){
 if(!symDraft||panes[symDraft.i]!==p||$('symDialog').open||$('baseDialog').open)return;
 const v=camera(p).unproject(x,0,0)[0];symDraft.x=$('snap').checked?Math.round(v*10)/10:v;schedule();
}
function updateSymDialog(){
 if(!symDraft)return;
 const input=$('symX'),x=Number(input.value);
 const ok=input.value!==''&&Number.isFinite(x)&&Math.abs(x)<=maxCoord;
 $('symLeft').disabled=!ok||x<=symDraft.range[0]+1e-9;
 $('symRight').disabled=!ok||x>=symDraft.range[1]-1e-9;
 if(ok){symDraft.x=x;schedule();}
}
function chooseCutSide(){
 if(!symDraft||$('symDialog').open||$('baseDialog').open)return;
 $('symDialog').returnValue='cancel';
 $('symObject').textContent=current()?.name??'Seçili nesne';
 $('symX').value=+symDraft.x.toPrecision(10);updateSymDialog();
 $('symDialog').showModal();
}
function paintSymGuide(ctx,cam,i){
 if(!symDraft||symDraft.i!==i)return;
 const x=cam.project([symDraft.x,0,0])[0],w=cam.w,h=cam.h;
 ctx.save();
 const k=clamp(x,0,w);
 ctx.fillStyle=symDraft.side<0?'#62b9ff40':'#62b9ff16';ctx.fillRect(0,0,k,h);
 ctx.fillStyle=symDraft.side>0?'#f9b25042':'#f9b25015';ctx.fillRect(k,0,w-k,h);
 ctx.beginPath();ctx.setLineDash([8,5]);ctx.moveTo(k,0);ctx.lineTo(k,h);ctx.strokeStyle='#ffda91';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);
 ctx.font='600 12px system-ui';ctx.textBaseline='top';
 ctx.fillStyle='#b9defa';ctx.fillText('SOL · −X',Math.max(9,k/2-26),36);
 ctx.fillStyle='#ffdb9a';ctx.fillText('SAĞ · +X',Math.min(w-67,k+(w-k)/2-22),36);
 ctx.fillStyle='#ffedcd';ctx.fillText('X = '+symDraft.x.toLocaleString('tr',{maximumFractionDigits:4}),Math.min(w-115,Math.max(8,k+8)),h-27);
 ctx.restore();
}
$('symCut').onclick=beginSymCut;
$('symX').oninput=updateSymDialog;
$('symZero').onclick=()=>{$('symX').value=0;updateSymDialog();};
for(const [id,side] of [['symLeft',-1],['symRight',1]]){
 const signal=s=>{if(symDraft){symDraft.side=s;schedule();}};
 $(id).onpointerenter=$(id).onfocus=()=>signal(side);
 $(id).onpointerleave=$(id).onblur=()=>signal(0);
}
$('symDialog').onclose=()=>{
 const side=$('symDialog').returnValue,d=symDraft;
 setTool('select');
 if(!d||!['left','right'].includes(side)){status('Kesim iptal edildi; nesne değişmedi.');return;}
 if(d.object!==active){status('Seçili nesne değişti. Kesimi yeniden başlat.');return;}
 edit(side==='left'?'Sol yarı korundu; sağ yarı aynalanıp dikişte birleştirildi.':'Sağ yarı korundu; sol yarı aynalanıp dikişte birleştirildi.',()=>{
  if($('symX').value==='')throw Error('Kesim X konumunu gir.');
  models[active]=cutMirror(current(),Number($('symX').value),side==='left'?-1:1);return {mode,select:[]};
 });
};
let pointers=[[0,0],[0,0]];
panes.forEach((p,i)=>{p.cv.addEventListener('pointermove',e=>{pointers[i]=viewportPoint(p,e);});});
function beginTransform(which){
 if(geometryGesture||drag)return;
 let m;try{m=selected();}catch(e){return status(e.message);}
 setTool('select');
 const p=panes[activePane], ids=selectedVertices(m,mode,selection),pivot=center(ids.map(i=>m.vertices[i])),cam=camera(p);
 const lastPointer=pointers[activePane],origin=lastPointer.some(x=>x)?lastPointer:[cam.cx,cam.cy];
 geometryGesture={i:activePane,which,ids,pivot,src:ids.map(i=>[...m.vertices[i]]),start:origin,last:origin,axis:$('axis').value,before:stateCopy()};
 for(const p of panes)p.cv.style.cursor='move';
 status(({g:'Taşı',r:'Döndür',s:'Ölçekle'})[which]+' · Fare hareketi, X/Y/Z ekseni, Enter onay, Esc iptal.');
}
function beginExtrude(){
 if(geometryGesture||drag)return;
 try{selected();}catch(e){return status(e.message);}
 const p=panes[activePane],a=pointers[activePane],cam=camera(p);
 geometryGesture={i:activePane,which:'e',start:a.some(x=>x)?a:[cam.cx,cam.cy],last:a,axis:$('axis').value,before:stateCopy(),amount:0,generated:false};
 for(const p of panes)p.cv.style.cursor='move';
 status('Dışa uzat · Fareyle mesafeyi ayarla, X/Y/Z ekseni, Enter onay, Esc iptal.');
}
function stepExtrude(g,cam,delta){
 const snapshot=g.before;
 models=structuredClone(snapshot.models);mode=snapshot.mode;selection=new Set(snapshot.select);
 const explicit=axisVector[g.axis],project=explicit?[dot(explicit,cam.r),-dot(explicit,cam.u)]:[0,0],l=Math.hypot(...project);
 const dist=g.typed&&Number.isFinite(Number(g.typed))?Number(g.typed):((l>.22?(project[0]*delta[0]+project[1]*delta[1])/l:delta[0]-delta[1])/cam.sc);
 g.amount=$('snap').checked?Math.round(dist*10)/10:dist;g.generated=false;
 try{
  if(Math.abs(g.amount)>EPS){
   const out=extrude(current(),mode,selection,explicit??(mode==='f'?null:cam.u),g.amount);limits(models);mode=out.mode;selection=new Set(out.select);g.generated=true;
  }
 }catch(e){models=structuredClone(snapshot.models);mode=snapshot.mode;selection=new Set(snapshot.select);status(e.message);}
 invalidate();refresh();
}
function stepTransform(point){
 const g=geometryGesture;if(!g||!current())return;g.last=point;const cam=camera(panes[g.i]),delta=sub(point,g.start),a=axisVector[g.axis],m=current();
 if(g.which==='e'){stepExtrude(g,cam,delta);return;}
 let d=add(mul(cam.r,delta[0]/cam.sc),mul(cam.u,-delta[1]/cam.sc)),rotAxis=a??cam.d,angle=delta[0]*.012,scale=Math.exp(clamp(delta[0]*.009,-4,4));
 if(a){let project=[dot(a,cam.r),-dot(a,cam.u)],l=Math.hypot(...project);d=mul(a,l>.1?(project[0]*delta[0]+project[1]*delta[1])/(l*cam.sc):delta[0]/cam.sc);}
 if($('snap').checked){d=d.map(x=>Math.round(x*10)/10);angle=Math.round(angle/(Math.PI/12))*Math.PI/12;scale=Math.max(.1,Math.round(scale*10)/10);}
 g.ids.forEach((j,i)=>{
  const src=g.src[i],q=sub(src,g.pivot);
  if(g.which==='g')m.vertices[j]=add(src,d);
  if(g.which==='s')m.vertices[j]=add(g.pivot,a?add(q,mul(a,dot(a,q)*(scale-1))):mul(q,scale));
  if(g.which==='r')m.vertices[j]=add(g.pivot,add(add(mul(q,Math.cos(angle)),mul(cross(rotAxis,q),Math.sin(angle))),mul(rotAxis,dot(rotAxis,q)*(1-Math.cos(angle)))));
 });schedule();
}
function finishTransform(ok){
 const g=geometryGesture;if(!g)return;geometryGesture=null;setTool('select');
 if(g.which==='e'&&!g.generated)ok=false;
 if(ok){remember(g.before);status('Dönüşüm uygulandı.');}
 else {restore(g.before);status('Dönüşüm iptal edildi.');}
}
function switchDual(){
 two=!two;if(!two)activePane=0;updatePanes();
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>changeMode(b.dataset.mode));
document.querySelectorAll('[data-transform]').forEach(b=>b.onclick=()=>beginTransform(b.dataset.transform));
$('cursorMode').onclick=()=>setTool(tool==='point'?'select':'point');$('boxMode').onclick=()=>setTool(tool==='box'?'select':'box');
$('exactExtrude').onclick=exactExtrude;$('exactMove').onclick=exactMove;$('extrude').onclick=beginExtrude;
$('makeFace').onclick=()=>{edit('Ağ elemanı eklendi.',()=>makeTopology(selected(),mode,selection,camera(panes[activePane]).d));setTool('select');};
$('inset').onclick=()=>edit('İç yüz oluşturuldu.',()=>inset(selected('f'),selection,amount()));
$('divide').onclick=()=>edit('Yüzler bölündü; komşu kenarlar eşleştirildi.',()=>divide(selected('f'),selection));
$('merge').onclick=()=>edit('Noktalar ortada birleştirildi.',()=>merge(selected(),mode,selection));
$('flip').onclick=()=>edit('Seçili yüzlerin normalleri ters çevrildi.',()=>{const m=selected('f');for(const i of selection)m.faces[i].reverse();});
$('remove').onclick=()=>edit('Seçili ağ öğeleri kaldırıldı.',()=>removeParts(selected(),mode,selection));
$('redo').onclick=()=>undo(true);$('undo').onclick=()=>undo();
$('view').onchange=()=>chooseView(activePane,$('view').value);
$('dual').onclick=switchDual;$('wire').onclick=()=>{xray=!xray;updatePanes();};$('frame').onclick=fit;
$('addObject').onclick=()=>edit('Nesne eklendi.',()=>{models.push(primitive($('shape').value));active=models.length-1;return {mode:'v',select:[]};});
$('removeObject').onclick=()=>edit('Nesne kaldırıldı. Geri alabilirsin.',()=>{if(!current())return;models.splice(active,1);active=Math.max(0,Math.min(active,models.length-1));return {mode:'v',select:[]};});
$('rename').onclick=()=>{if(!current())return;$('newName').value=current().name;$('renameDialog').returnValue='cancel';$('renameDialog').showModal();$('newName').select();};
$('renameDialog').onclose=()=>{if($('renameDialog').returnValue==='ok')edit('Nesne adı değiştirildi.',()=>{const n=$('newName').value.trim();if(n)current().name=n;});};
document.addEventListener('keydown',e=>{
 if(e.target.matches('input,textarea,select')||$('renameDialog').open||$('symDialog').open||$('baseDialog').open)return;
 const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
 if(geometryGesture){
  if(k==='escape'||k==='enter'){e.preventDefault();finishTransform(k==='enter');}
  else if(['x','y','z'].includes(k)){e.preventDefault();geometryGesture.axis=geometryGesture.axis===k?'auto':k;stepTransform(geometryGesture.last);status('Eksen: '+geometryGesture.axis.toUpperCase()+' · Enter onay, Esc iptal.');}
  else if(geometryGesture.which==='e'&&(/^[0-9.\-]$/.test(k)||k==='backspace')){e.preventDefault();const g=geometryGesture;
   g.typed=k==='backspace'?(g.typed??'').slice(0,-1):(g.typed??'')+k;stepTransform(g.last);status('Extrude: '+(g.typed||g.amount.toFixed(3))+' · Enter onay, Esc iptal.');}
  return;
 }
 if(e.altKey&&k==='x'){e.preventDefault();beginSymCut();return;}
 if(tool==='symcut'&&(k==='0'||k==='escape')){e.preventDefault();if(k==='0'){symDraft.x=0;chooseCutSide();}else{setTool('select');status('Kesim iptal edildi.');}return;}
 if(mod&&k==='z'){e.preventDefault();undo(e.shiftKey);return;}
 if(mod&&k==='y'){e.preventDefault();undo(true);return;}if(mod||e.altKey||e.repeat)return;
 const viewKey={Numpad1:'front',Numpad3:'right',Numpad7:'top'}[e.code];
 if(viewKey){e.preventDefault();chooseView(activePane,viewKey);return;}
 const action={a:selectAll,b:()=>$('boxMode').click(),e:beginExtrude,f:()=>$('makeFace').click(),i:()=>$('inset').click(),m:()=>$('merge').click(),v:()=>$('cursorMode').click(),x:()=>$('remove').click(),delete:()=>$('remove').click(),
  '1':()=>changeMode('v'),'2':()=>changeMode('e'),'3':()=>changeMode('f'),home:fit,escape:()=>setTool('select'),
  g:()=>beginTransform('g'),r:()=>beginTransform('r'),s:()=>beginTransform('s')}[k];
 if(action){e.preventDefault();action();}
});
