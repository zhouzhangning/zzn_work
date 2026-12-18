const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url='http://127.0.0.1:'+Number(process.env.ORBIT_TEST_PORT||17863)+'/', base=path.resolve(__dirname,'..','verify-local');
const headers={'X-Orbit':'personal-v1'};
const api=(name,method='GET',doc,rev)=>fetch(url+'api/'+name,{method,body:doc&&JSON.stringify(doc),headers:{...headers,...(rev===undefined?{}:{'X-Revision':String(rev),'Content-Type':'application/json'})}});
const state=async()=>{let r=await api('workspace');assert.equal(r.status,200);return r.json()};
async function test(){
 const info=await (await api('health')).json();
 assert.equal(info.app,'orbit-personal'); assert.equal(info.home.toLowerCase(),base.toLowerCase(),'Tests require an isolated installation');
 assert.equal((await fetch(url+'api/workspace')).status,403);
 assert.equal((await fetch(url+'api/workspace',{headers:{...headers,Origin:'http://outside.invalid'}})).status,403);
 const exe=path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-win64/chrome-headless-shell.exe');
 const browser=await chromium.launch(fs.existsSync(exe)?{executablePath:exe}:{});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:950}});
 const errors=[],network=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))network.push(r.url())});
 p.setDefaultTimeout(15000);
 p.setDefaultNavigationTimeout(45000);
 p.on('requestfailed',r=>console.error(r.url(),r.failure()));
 const click=act=>p.locator('[data-a="'+act+'"]:visible').first().click(),fill=(name,v)=>p.locator('[name="'+name+'"]').fill(v),sel=(name,v)=>p.selectOption('[name="'+name+'"]',String(v)),save=()=>p.click('#f [type=submit]'),txt=()=>p.locator('body').innerText(),closed=()=>p.waitForSelector('dialog[open]',{state:'hidden'}),revision=()=>p.evaluate(()=>revision);
 await p.goto(url);
 await p.waitForSelector('.metric');
 if(process.argv[2]==='restart'){
   const now=await state();assert(now.revision>0);assert.equal(now.workspace.projects[0].logs.at(-1).t,'恢复前校验');
   assert.match(await txt(),/APAC/);
   await click('data');await click('snapshots');
   p.once('dialog',popup=>popup.accept());
   await p.locator('[data-a^="snapshot:"]').nth(1).click();await closed();
   const restored=await state();
   assert.equal(restored.revision,now.revision+1);assert.equal(restored.workspace.projects[0].logs.at(-1).t,'Reviewed 18 contracts');
   assert.equal(restored.backedUp,true);
   const before=(await (await api('backups')).json()).find(f=>f.file.endsWith('-r'+now.revision+'.json'));
   assert.deepEqual(JSON.parse(fs.readFileSync(path.join(base,'backups',before.file),'utf8')),now.workspace);
   console.log('PASS: restart, persisted records, restore, pre-restore snapshot');
 }else{
   const initial=await state();assert.equal(initial.revision,0);assert.equal(initial.workspace.projects.length,0);
   await click('demo');await p.waitForSelector('.pname');await click('mine');await p.waitForSelector('.welcome');
   assert.equal((await state()).revision,0);
   const other=await browser.newPage();await other.goto(url);await other.waitForSelector('.welcome');
   await click('ask');await fill('name','APAC · 合同审核');await fill('source','法务');await save();await closed();
   await other.click('.welcome [data-a="ask"]');await other.fill('input[name=name]','旧窗口');await other.click('#f [type=submit]');await other.waitForSelector('#error:not(:empty)');
   assert.match(await other.textContent('#error'),/另一窗口/);await other.close();
   await p.click('[data-a^="convert:"]');await fill('owner','Lynn Chen');await fill('next','业务验证');await fill('node','联调');
   await fill('due',await p.evaluate(()=>ago(4)));await p.click('details summary');await fill('links','D:/Private/Specs.md');await save();
   await p.waitForSelector('.drawer[open]');assert.match(await txt(),/Lynn Chen/);
   await p.click('dialog [data-a^="log:"]');await sel('s',1);await fill('t','Reviewed 17 contracts');await fill('next','确认条款');await fill('proof','private-proof');await save();await closed();
   await p.locator('.tableitem[data-a^="detail:"]').first().click();await p.click('[data-a^="correct:"]');await fill('t','Reviewed 18 contracts');await save();await p.waitForSelector('.drawer[open]');await click('close');
   await click('page:3');assert.match(await txt(),/18 contracts/);assert.doesNotMatch(await txt(),/private-proof/);
   await click('review');await save();await p.waitForSelector('.meetrow');assert.doesNotMatch(await txt(),/private-proof|Private/);assert.match(await txt(),/确认条款/);
   await click('exit');await click('lang');await p.waitForSelector('html[lang=en]');await p.waitForSelector('.reportbox');assert.match(await txt(),/18 contracts/);
   const saved=await state();assert.equal(saved.workspace.requests.length,1);assert.equal(saved.workspace.projects.length,1);
   assert.equal((await api('workspace','PUT',{version:2},saved.revision)).status,422);
   assert.equal((await api('workspace','PUT',initial.workspace,0)).status,409);
   assert.deepEqual(await state(),saved);
   await click('data');
   const download=p.waitForEvent('download');await click('download');const file=await download;
   assert.deepEqual(JSON.parse(fs.readFileSync(await file.path(),'utf8')),saved.workspace);
   const upload=async data=>p.setInputFiles('#upload',{name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await upload(saved.workspace);await click('restore');await closed();assert.deepEqual(await state(),saved);
   await click('data');await upload({format:'local-board-1',items:[{id:1,title:'Legacy test',notes:'example',logs:[{date:'2026-01-01',state:1,next:'prepare materials',result:'Created draft',proof:'',due:''}]}]});await click('restore');await closed();
   assert.equal((await state()).workspace.projects.length,2);
   await click('page:0');await p.locator('.pname').first().click();await p.click('dialog [data-a^="log:"]');await fill('t','恢复前校验');await save();await closed();
   assert.equal(await revision(),(await state()).revision);
   console.log('PASS: personal/demo, same-origin gate, intake, conversion, conflict, project, log edit, weekly report, review, language, JSON export, v1 and v2 import');
 }
 assert.equal(errors.length,0);assert.equal(network.length,0)
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
