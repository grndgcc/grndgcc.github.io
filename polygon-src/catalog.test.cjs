const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium', args:['--no-sandbox','--disable-webgl']});
 try{
 const p=await b.newPage({viewport:{width:1370,height:910},acceptDownloads:true});p.setDefaultTimeout(7500);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('https://polygon.test/freepolyforai.html',r=>r.fulfill({path:__dirname+'/freepolyforai.html',contentType:'text/html; charset=utf-8'}));
 await p.goto('https://polygon.test/freepolyforai.html');
 await p.locator('#baseOpen').click();
 assert.equal(await p.locator('.baseCard').count(),2);
 const fixture={format:'DesignerEliteBases',version:1,id:'fixture-one',entries:[{id:'sample-base',name:'Örnek özel baz',summary:'İki nesne',models:[
  {name:'Alt baz',vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],faces:[[0,1,2,3]],loose:[]},
  {name:'Üst baz',vertices:[[0,1,0],[1,1,0],[.5,2,0]],faces:[[0,1,2]],loose:[]}
 ]}]};
 const importPack=async data=>p.locator('#baseFile').setInputFiles({name:'fixture.desbases',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await importPack(fixture);await p.waitForFunction(()=>document.getElementById('baseState').textContent.includes('saklandı'));
 assert.equal(await p.locator('.baseCard').count(),3);
 await p.locator('#baseAdd').click();assert.equal(await p.locator('#objects button').count(),3);
 await p.locator('#undo').click();assert.equal(await p.locator('#objects button').count(),1);
 await p.reload();await p.locator('#baseOpen').click();await p.locator('.baseCard').filter({hasText:'Örnek özel baz'}).waitFor();
 await p.locator('.baseCard').filter({hasText:'Örnek özel baz'}).click();await p.locator('#baseStart').click();
 assert.deepEqual(await p.locator('#objects button').allTextContents(),['Alt baz','Üst baz']);
 await p.locator('#baseOpen').click();
 await importPack({...fixture,id:'bad',entries:[{...fixture.entries[0],models:[{...fixture.entries[0].models[0],faces:[[0,1,99]]}]}]});
 await p.waitForFunction(()=>document.getElementById('baseState').textContent.includes('Geçersiz yüz'));
 assert.equal(await p.locator('.baseCard').count(),3);
 await p.locator('#baseClear').click();await p.waitForFunction(()=>document.getElementById('baseState').textContent.includes('unutuldu'));
 assert.equal(await p.locator('.baseCard').count(),2);assert.equal(await p.locator('#objects button').count(),2);
 if(process.env.PRIVATE_BUILD){
  await p.goto(pathToFileURL(process.env.PRIVATE_BUILD).href);
  await p.locator('#baseOpen').click();assert.equal(await p.locator('.baseCard').count(),7);
  for(const [name,count] of [['Girl Base',3],['Body 1',1],['GIO Baz 1',1],['GIO Baz 2',1],['Anime Girl Kawaii',12]]){
   const card=p.locator('.baseCard').filter({hasText:name});await card.locator('img').waitFor();
   await card.click();await p.locator('#baseStart').click();await p.waitForFunction(n=>document.getElementById('objects').children.length===n,count);
   await p.locator('#baseOpen').click();
  }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS catalogue: imports, separate objects, add/new scene, undo, persistent pack, malformed data, forget, each private model and thumbnail.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
