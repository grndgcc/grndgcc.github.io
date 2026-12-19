function plainRef(v=$('refview').value){return refs[v]??(refs[v]={src:'',alpha:.48,above:false,width:4,x:0,y:0});}
function refControls(){
 const r=plainRef();$('refOpacity').value=Math.round(r.alpha*100);$('refOpacityOut').textContent=Math.round(r.alpha*100)+'%';
 $('refTop').checked=r.above;$('refSize').value=r.width;$('refX').value=r.x;$('refY').value=r.y;
}
function showRef(p,cam){
 const ref=refs[p.view];p.img.hidden=!(ref?.src);if(p.img.hidden)return;
 if(p.img.getAttribute('src')!==ref.src)p.img.setAttribute('src',ref.src);
 const [x,y]=cam.project([0,0,0]);
 p.img.classList.toggle('above',ref.above);p.img.style.opacity=ref.alpha;p.img.style.left=(x+ref.x*cam.sc)+'px';p.img.style.top=(y-ref.y*cam.sc)+'px';
 p.img.style.width=clamp(ref.width*cam.sc,.5,20000)+'px';p.img.style.height='auto';
}
$('refview').onchange=()=>{const v=$('refview').value;chooseView(activePane,v);refControls();};
$('refopen').onclick=()=>$('refFile').click();
$('refclear').onclick=()=>{delete refs[$('refview').value];refControls();schedule();status('Pafta kaldırıldı.');};
$('refTop').onchange=()=>{plainRef().above=$('refTop').checked;schedule();};
$('refOpacity').oninput=()=>{plainRef().alpha=+$('refOpacity').value/100;refControls();schedule();};
for(const [id,p] of [['refSize','width'],['refX','x'],['refY','y']])$(id).onchange=()=>{const a=Number($(id).value);if(!Number.isFinite(a)||Math.abs(a)>1000)return refControls();plainRef()[p]=p==='width'?clamp(a,.05,1000):a;refControls();schedule();};
$('refFile').onchange=async e=>{
 const file=e.target.files[0],v=$('refview').value;e.target.value='';if(!file)return;
 if(file.size>15e6||!/^image\/(png|jpeg|webp)$/.test(file.type))return status('En fazla 15 MB PNG, JPEG veya WEBP seç.');
 try{const img=await createImageBitmap(file),size=Math.min(1,1800/Math.max(img.height,img.width)),cn=document.createElement('canvas');
 cn.width=Math.max(1,Math.round(img.width*size));cn.height=Math.max(1,Math.round(img.height*size));cn.getContext('2d').drawImage(img,0,0,cn.width,cn.height);img.close();
 plainRef(v).src=cn.toDataURL('image/webp',.89);chooseView(activePane,v);refControls();schedule();status(views[v].label+' pafta eklendi.');
 }catch{status('Görsel açılamadı.');}
};
function download(name,data,type){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function toOBJ(ms){
 let n=1;const rows=['# Designer Elite Polygon • world up Y'];
 for(const m of ms){
  rows.push('o '+m.name.replace(/[\u0000-\u001f#]/g,' ').slice(0,80));
  for(const p of m.vertices)rows.push('v '+p.join(' '));
  for(const e of m.loose)rows.push('l '+e.map(i=>i+n).join(' '));
  for(const f of m.faces)rows.push('f '+f.map(i=>i+n).join(' '));
  n+=m.vertices.length;
 }
 return rows.join('\n')+'\n';
}
function fromOBJ(t){
 const all=[],groups=[];let current={name:'OBJ',faces:[],lines:[],owns:[]},counts=[0,0];
 for(const raw of t.split(/\r?\n/)){
  const line=raw.split('#',1)[0].trim();if(!line)continue;
  const [tag,...a]=line.split(/\s+/);
  if(tag==='o'){if(current.faces.length||current.lines.length||current.owns.length)groups.push(current);current={name:a.join(' ').slice(0,80)||'OBJ',faces:[],lines:[],owns:[]};}
  if(tag==='v'){
   const v=a.slice(0,3).map(Number);if(v.length!==3||!v.every(x=>Number.isFinite(x)&&Math.abs(x)<=maxCoord)||all.length>=CAP.vertices)throw Error('OBJ nokta verisi geçersiz veya çok büyük.');
   current.owns.push(all.length);all.push(v);
  }
  if(tag==='f'||tag==='l'){
   const f=a.map(part=>{const s=part.split('/',1)[0];if(!/^-?\d+$/.test(s))throw Error('OBJ indeksi geçersiz.');
    const i=+s,id=i<0?all.length+i:i-1;if(!i||id<0||id>=all.length)throw Error('OBJ indeksi menzil dışında.');return id;});
   if((counts[1]+=f.length)>CAP.corners)throw Error('OBJ köşe sınırını aştı.');
   if(tag==='f'){if(f.length<3||f.length>4096||new Set(f).size!==f.length||++counts[0]>CAP.faces)throw Error('OBJ yüzü geçersiz veya çok büyük.');current.faces.push(f);}
   else{for(let i=1;i<f.length;i++)if(f[i-1]!==f[i])current.lines.push([f[i-1],f[i]]);}
  }
 }
 if(current.faces.length||current.lines.length||current.owns.length)groups.push(current);
 if(!groups.length)throw Error('OBJ dosyasında geometri yok.');
 const hasTopology=groups.some(g=>g.faces.length||g.lines.length);let found=0;
 const ms=groups.filter(g=>!hasTopology||g.faces.length||g.lines.length||g.owns.length&&groups.length===1).map(g=>{
  const m=emptyMesh(g.name),map=new Map();const get=i=>{if(map.has(i))return map.get(i);if(++found>CAP.vertices)throw Error('OBJ nokta sınırı aşıldı.');
   const j=m.vertices.length;m.vertices.push(all[i]);map.set(i,j);return j;};
  for(const i of g.owns)get(i);
  m.faces=g.faces.map(f=>f.map(get));m.loose=[...new Map(g.lines.map(l=>{const e=l.map(get);return [key(...e),e];})).values()];return m;
 });
 limits(ms);return ms;
}
function refData(data,old=false){
 const r={};
 for(const [newKey,oldKey] of [['front','front'],['right','side'],['left','left'],['back','back'],['top','top']]){
  const a=data?.[old?oldKey:newKey];if(!a||typeof a.src!=='string'||a.src.length>12000000||!/^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(a.src))continue;
  r[newKey]={src:a.src,alpha:clamp(old?+a.opacity/100:+a.alpha,0,1)||0,above:!!a.above,width:old?3+clamp(+a.zoom||100,30,320)/100:clamp(+a.width||4,.05,1000),x:clamp(old?(+a.x||0)/30:+a.x||0,-1000,1000),y:clamp(old?-(+a.y||0)/30:+a.y||0,-1000,1000)};
 }
 return r;
}
function validateModels(list){
 if(!Array.isArray(list)||list.length>CAP.objects)throw Error('Nesne listesi geçersiz.');
 for(const m of list){
  if(typeof m?.name!=='string'||!Array.isArray(m.vertices)||!Array.isArray(m.faces)||!Array.isArray(m.loose))throw Error('Ağ biçimi geçersiz.');
  m.name=m.name.slice(0,80);
  const ix=j=>Number.isInteger(j)&&j>=0&&j<m.vertices.length;
  for(const p of m.vertices)if(!Array.isArray(p)||p.length!==3||p.some(x=>!Number.isFinite(x)||Math.abs(x)>maxCoord))throw Error('Geçersiz nokta.');
  for(const f of m.faces)if(!Array.isArray(f)||f.length<3||f.length>4096||f.some(x=>!ix(x))||new Set(f).size!==f.length)throw Error('Geçersiz yüz.');
  for(const l of m.loose)if(!Array.isArray(l)||l.length!==2||l.some(x=>!ix(x))||l[0]===l[1])throw Error('Geçersiz kenar.');
 }
 limits(list);return list;
}
function fromProject(t){
 const z=JSON.parse(t);
 if(z?.format==='DesignerElitePolygon'&&z.version===1)return {ms:validateModels(z.models),rs:refData(z.refs),cameras:z.cameras,dual:z.dual,xray:z.xray,active:z.active};
 if(z?.format==='DesignerEliteSculpt'&&z.version===1){
  const ms=z.models.map(m=>{
   if(!Array.isArray(m.p)||!Array.isArray(m.f)||m.p.length%3||m.f.length%3||m.p.length>CAP.vertices*3||m.f.length>CAP.faces*3)throw Error('Sculpt ağı geçersiz.');
   const r=emptyMesh(String(m.name??'Sculpt'));for(let i=0;i<m.p.length;i+=3)r.vertices.push(m.p.slice(i,i+3));for(let i=0;i<m.f.length;i+=3)r.faces.push(m.f.slice(i,i+3));return r;
  });return {ms:validateModels(ms),rs:refData(z.refs,true),active:z.active,legacy:true};
 }
 throw Error('Bu dosya Designer Elite projesi değil.');
}
const projectJSON=()=>JSON.stringify({format:'DesignerElitePolygon',version:1,models,refs,active,dual:two,xray,cameras:panes.map(({view,yaw,pitch,zoom,pan,target,size})=>({view,yaw,pitch,zoom,pan,target,size}))});
function applyCameras(v){
 if(!Array.isArray(v)||v.length!==2)return;
 for(let i=0;i<2;i++){
  const a=v[i],p=panes[i];if(!a||!Object.hasOwn(views,a.view))continue;
  if(!['yaw','pitch','zoom','size'].every(k=>Number.isFinite(a[k])))continue;
  if(!Array.isArray(a.pan)||a.pan.length!==2||a.pan.some(x=>!Number.isFinite(x)||Math.abs(x)>1e8))continue;
  if(!Array.isArray(a.target)||a.target.length!==3||a.target.some(x=>!Number.isFinite(x)||Math.abs(x)>maxCoord))continue;
  Object.assign(p,{view:a.view,yaw:a.yaw,pitch:clamp(a.pitch,-Math.PI/2,Math.PI/2),zoom:clamp(a.zoom,.045,45),size:clamp(a.size,.001,maxCoord),pan:a.pan,target:a.target});
 }
}
$('save').onclick=()=>{if(geometryGesture)return;download('designer-elite.despoly',projectJSON(),'application/json');status('Proje indirildi.');};
$('obj').onclick=()=>{if(!models.length||geometryGesture)return;download('designer-elite.obj',toOBJ(models),'text/plain');status('OBJ indirildi.');};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>CAP.bytes)return status('Dosya 48 MB sınırını aşıyor.');
 try{
  const t=await f.text();if(geometryGesture||drag)throw Error('Önce geçerli işlemi bitir.');
  if(/\.obj$/i.test(f.name)){const ms=fromOBJ(t);edit('OBJ içe aktarıldı. Dörtgenler ve n-gonlar korundu.',()=>{models=ms;active=0;return {mode:'v',select:[]};});fit();}
  else{
   const z=fromProject(t);models=z.ms;active=Number.isInteger(z.active)?clamp(z.active,0,Math.max(0,models.length-1)):0;mode='v';selection.clear();
   refs=z.rs;saved=[];future=[];activePane=0;two=!!z.dual;xray=!!z.xray;fit();applyCameras(z.cameras);
   $('refview').value=panes[0].view==='free'?'front':panes[0].view;refControls();invalidate();refresh();updatePanes();
   status(z.legacy?'Sculpt projesi üçgen ağıyla açıldı; pafta ölçeğini kontrol et.':'Poligon projesi açıldı.');
  }
 }catch(e){status(e.message||'Dosya açılamadı.');}
};
refresh();refControls();updatePanes();fit();
