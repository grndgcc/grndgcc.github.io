const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium', args:['--no-sandbox','--disable-webgl']});
 try{
 const p=await b.newPage({viewport:{width:1370,height:910},acceptDownloads:true});p.setDefaultTimeout(5000);
 const errors=[],remote=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
 await p.goto(pathToFileURL(__dirname+'/freepolyforai.html').href);
 const awaitMsg=async s=>p.waitForFunction(t=>document.getElementById('status').textContent.includes(t),s);
 const counts=async(re)=>assert.match(await p.locator('#stats').innerText(),re);
 const load=async(name,data)=>p.locator('#file').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(data)});
 async function download(id){const [f]=await Promise.all([p.waitForEvent('download'),p.locator(id).click()]);return fs.readFile(await f.path(),'utf8');}
 await counts(/4 nokta · 4 kenar · 1 yüz/);
 await p.locator('#removeObject').click();
 await p.locator('#shape').selectOption('empty');await p.locator('#addObject').click();
 await p.locator('#frame').click();await p.locator('#cursorMode').click();
 const c=await p.locator('#pane0 canvas').boundingBox();
 const x=c.x+c.width/2,y=c.y+c.height/2;
 for(const [a,b] of [[-90,90],[90,90],[90,-90],[-90,-90]])await p.mouse.click(x+a,y+b);
 await counts(/4 nokta · 0 kenar · 0 yüz · 4 seçili/);
 await p.keyboard.press('f');await awaitMsg('Ağ elemanı eklendi');await counts(/4 nokta · 4 kenar · 1 yüz/);
 await p.keyboard.press('e');await p.keyboard.press('z');await p.keyboard.type('.35');await p.keyboard.press('Enter');await awaitMsg('Dönüşüm uygulandı');await counts(/8 nokta · 12 kenar · 6 yüz/);
 await p.keyboard.press('Control+z');await counts(/4 nokta · 4 kenar · 1 yüz/);
 await p.keyboard.press('Control+Shift+z');await counts(/8 nokta · 12 kenar · 6 yüz/);
 await p.locator('#axis').selectOption('x');await p.locator('#amount').fill('.15');await p.locator('#exactMove').click();await awaitMsg('Seçim taşındı');
 await p.locator('#dual').click();assert.ok(await p.locator('#pane1 canvas').isVisible());
 await p.locator('#wire').click();assert.equal(await p.locator('#wire').getAttribute('aria-pressed'),'true');
 const img=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAIAAAAUMWhjAAAAJElEQVR4nGNY5RJKU8QwasGoBaMWjFowasGoBaMWjFowNCwAAPZRyS6vLkmmAAAAAElFTkSuQmCC','base64');await p.locator('#refFile').setInputFiles({name:'ref.png',mimeType:'image/png',buffer:img});await awaitMsg('pafta eklendi');
 await p.locator('#pane0 img').waitFor({state:'visible'});
 const des=await download('#save');const project=JSON.parse(des);assert.equal(project.models[0].faces.length,6);assert.ok(project.models[0].faces.every(f=>f.length===4));assert.ok(project.refs.front.src);
 const obj=await download('#obj');assert.equal((obj.match(/^f /gm)||[]).length,6);assert.match(obj,/^f \d+ \d+ \d+ \d+$/m);
 await load('save.despoly',des);await awaitMsg('Poligon projesi açıldı');await counts(/8 nokta · 12 kenar · 6 yüz/);
 await load('example.obj',obj);await awaitMsg('OBJ içe aktarıldı');await counts(/8 nokta · 12 kenar · 6 yüz/);
 await load('bad.obj','v 1 1 1\nf 1 2 3');await awaitMsg('indeksi menzil dışında');await counts(/8 nokta · 12 kenar · 6 yüz/);
 const n=await p.locator('#pane0 canvas').boundingBox();await p.mouse.move(n.x+n.width/2,n.y+n.height/2);await p.mouse.down({button:'right'});await p.mouse.move(n.x+n.width/2+74,n.y+n.height/2+54,{steps:10});await p.mouse.up({button:'right'});assert.match(await p.locator('#pane0 .viewBadge').innerText(),/Serbest/);
 await p.screenshot({path:__dirname+'/verified.png'});
 assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 console.log('PASS Chromium: create points by clicking, build quad, modal extrude, undo/redo, transform, split view, reference image, project and OBJ round trips, reject bad OBJ, orbit; no WebGL or remote requests.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
