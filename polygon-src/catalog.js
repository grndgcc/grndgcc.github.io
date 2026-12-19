/*
 * Models stay in this document's storage. Public builds have no embedded
 * private entries; owner copies can ship without any separate loading step.
 */
const baseCatalog=new Map(),sessionPacks=new Map();
let activeBase=null,baseDB=undefined,baseLoaded=false,baseKind='public';
const baseSeed=[
 {id:'builtin:quad',name:'Dörtgen',summary:'Tek dörtgenlik boş başlangıç',models:[primitive('quad')],private:false},
 {id:'builtin:cube',name:'Küp',summary:'Kapalı dörtgen ağ',models:[primitive('cube')],private:false}
];
for(const e of baseSeed)baseCatalog.set(e.id,e);
function baseStatus(text){$('baseState').textContent=text;}
function safeCatalogThumb(d){
 return typeof d==='string'&&d.length<700000&&/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(d)?d:null;
}
function decodeBases(t){
 const p=typeof t==='string'?JSON.parse(t):t;
 if(p?.format!=='DesignerEliteBases'||p.version!==1||typeof p.id!=='string'||!/^[a-zA-Z0-9_-]{1,70}$/.test(p.id)||!Array.isArray(p.entries)||!p.entries.length||p.entries.length>24)throw Error('Bu dosya geçerli bir Designer Elite baz modeli paketi değil.');
 const seen=new Set(),entries=[];
 for(const a of p.entries){
  if(!a||typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,70}$/.test(a.id)||typeof a.name!=='string'||!a.name.trim()||seen.has(a.id))throw Error('Pakette geçersiz veya yinelenen bir baz model var.');
  const ms=validateModels(a.models);
  if(!ms.some(m=>m.vertices.length&&m.faces.length))throw Error('Baz modelde düzenlenebilir yüz yok.');
  seen.add(a.id);entries.push({id:a.id,name:a.name.trim().slice(0,80),summary:typeof a.summary==='string'?a.summary.slice(0,140):'',thumb:safeCatalogThumb(a.thumb),models:ms});
 }
 return {format:'DesignerEliteBases',version:1,id:p.id,entries};
}
function registerBases(pack,origin){
 const key='pack:'+pack.id+'/';
 for(const id of baseCatalog.keys())if(id.startsWith(key))baseCatalog.delete(id);
 for(const a of pack.entries)baseCatalog.set(key+a.id,{...a,id:key+a.id,private:true,origin});
 if(origin==='local')sessionPacks.set(pack.id,pack);
 if(!activeBase||!baseCatalog.has(activeBase)||activeBase.startsWith('builtin:'))activeBase=key+pack.entries[0].id;
}
function catalogRender(){
 const container=$('baseCards');container.replaceChildren();
 const entries=[...baseCatalog.values()].sort((a,b)=>Number(b.private)-Number(a.private));
 for(const a of entries){
  const button=document.createElement('button');button.type='button';button.className='baseCard';button.dataset.baseId=a.id;
  button.classList.toggle('on',activeBase===a.id);button.setAttribute('aria-pressed',String(activeBase===a.id));
  const title=document.createElement('strong');title.textContent=a.name;
  const detail=document.createElement('small');const count=a.models.reduce((s,m)=>s+m.faces.length,0);
  detail.textContent=(a.summary?a.summary+' · ':'')+count.toLocaleString('tr')+' yüz';
  let art;if(a.thumb){art=document.createElement('img');art.src=a.thumb;art.alt='';}else{art=document.createElement('div');art.className='baseArt';art.textContent=a.id.endsWith('cube')?'◇':'□';art.setAttribute('aria-hidden','true');}
  button.append(art,title,detail);
  button.onclick=()=>{activeBase=a.id;catalogRender();container.querySelector('[aria-pressed="true"]')?.focus();};container.append(button);
 }
 $('baseAdd').disabled=$('baseStart').disabled=!baseCatalog.has(activeBase);$('baseClear').hidden=!sessionPacks.size;
}
function openBaseDB(){
 if(baseDB!==undefined)return baseDB;
 baseDB=new Promise(resolve=>{
  try{
   const request=indexedDB.open('DesignerElitePolygonBasesV1',1);
   request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('packs'))request.result.createObjectStore('packs',{keyPath:'id'});};
   request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();baseDB=undefined;};resolve(db);};
   request.onerror=request.onblocked=()=>resolve(null);
  }catch{resolve(null);}
 });
 return baseDB;
}
async function baseStore(mode,action){
 const db=await openBaseDB();if(!db)return null;
 return new Promise(resolve=>{
  try{
   const tx=db.transaction('packs',mode),req=action(tx.objectStore('packs'));
   tx.oncomplete=()=>resolve({result:req.result});tx.onerror=tx.onabort=()=>resolve(null);
  }catch{resolve(null);}
 });
}
async function loadStoredBases(){
 if(baseLoaded)return;baseLoaded=true;
 const q=await baseStore('readonly',store=>store.getAll());
 if(q?.result)for(const obj of q.result){try{registerBases(decodeBases(obj),'local');}catch{/* obsolete/invalid pack is not exposed */}}
 if(!activeBase)activeBase=baseCatalog.keys().next().value;
 if($('baseDialog').open)catalogRender();
 baseStatus(sessionPacks.size?'Kayıtlı özel paket hazır.':baseKind==='private'?'Özel bazlar bu kopyaya dahil.':'Bu siteye özel model yüklenmez; paket tarayıcıda kalır.');
}
function addSelectedBase(replace){
 const a=baseCatalog.get(activeBase);if(!a)return;
 $('baseDialog').close();
 edit(a.name+(replace?' ile yeni sahne açıldı.':' sahneye eklendi.'),()=>{
  const copied=structuredClone(a.models);
  if(replace){models=copied;active=0;}
  else{active=models.length;models.push(...copied);}
  return {mode:'v',select:[]};
 });
 fit();
}
try{
 const embedded=JSON.parse($('embeddedBases').textContent);
 if(embedded){registerBases(decodeBases(embedded),'embedded');baseKind='private';}
}catch{/* malformed private bundle falls back to empty public catalogue */}
$('baseOpen').onclick=()=>{
 if(geometryGesture||drag||$('baseDialog').open)return;
 if(!activeBase)activeBase=baseCatalog.keys().next().value;catalogRender();$('baseDialog').showModal();void loadStoredBases();
};
$('baseClose').onclick=()=>$('baseDialog').close();
$('baseImport').onclick=()=>$('baseFile').click();
$('baseStart').onclick=()=>addSelectedBase(true);$('baseAdd').onclick=()=>addSelectedBase(false);
$('baseFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 if(f.size>20*1024*1024){baseStatus('Baz paketi 20 MB sınırını aşıyor.');return;}
 try{
  const pack=decodeBases(await f.text());registerBases(pack,'local');catalogRender();
  const savedPack=await baseStore('readwrite',store=>store.put(pack));
  baseStatus(pack.entries.length+' baz eklendi. '+(savedPack?'Bu tarayıcıda saklandı.':'Yalnız bu sekmede kullanılabilir.'));
 }catch(error){baseStatus(error?.message||'Paket açılamadı.');}
};
$('baseClear').onclick=async()=>{
 const savedPack=await baseStore('readwrite',store=>store.clear());
 if(!savedPack&&sessionPacks.size){baseStatus('Tarayıcının yerel depolaması temizlenemedi.');return;}
 for(const [id,a] of baseCatalog)if(a.origin==='local')baseCatalog.delete(id);
 sessionPacks.clear();
 // Restore bundled entries if they had been temporarily shadowed by a local import.
 try{const b=JSON.parse($('embeddedBases').textContent);if(b)registerBases(decodeBases(b),'embedded');}catch{}
 activeBase=[...baseCatalog.values()].find(x=>x.private)?.id??baseCatalog.keys().next().value;
 catalogRender();baseStatus('Yerel özel paketler unutuldu. Sahneye eklenmiş modeller değişmedi.');
};
