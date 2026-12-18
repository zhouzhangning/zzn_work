const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url='http://127.0.0.1:'+Number(process.env.ORBIT_TEST_PORT||17964)+'/';
const home=path.resolve(__dirname,'..','verify-local'),headers={'X-Orbit':'personal-v1'};
const fetchApi=(k,method='GET',payload,revision)=>fetch(url+'api/'+k,{method,body:payload&&JSON.stringify(payload),headers:{...headers,'Content-Type':'application/json','X-Revision':String(revision??-1)}});
const read=async k=>{const r=await fetchApi(k);assert.equal(r.status,200);return r.json()};
const library=()=>read('library');
const checkOriginal=async(before,backups)=>{
 assert.deepEqual(await read('workspace'),before);
 assert.deepEqual(await read('backups'),backups);
};
async function test(){
 const info=await read('health');
 assert.equal(info.app,'orbit-personal');assert.equal(info.home.toLowerCase(),home.toLowerCase(),'Use only a verify-local instance');
 const before=await read('workspace'),backups=await read('backups'),base=await library();
 assert.equal((await fetch(url+'api/library')).status,403);
 if(process.argv[2]==='restart'){
  const saved=base.workspace.tools.find(x=>x.slug==='manifest-demo');
  assert(saved);assert.equal(saved.cmd,'');
  assert(base.workspace.tools.some(x=>x.next==='private-memo'&&x.version==='2.0'));
  assert(base.workspace.deliveries.some(x=>x.status===1&&x.v==='2.0'));
  assert(base.backedUp);
  console.log('PASS library restart and persisted delivery history');return;
 }
 const pr=before.workspace.projects[0].id;
 const exe=path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-win64/chrome-headless-shell.exe');
 const browser=await chromium.launch(fs.existsSync(exe)?{executablePath:exe}:{});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:950}});
 p.setDefaultTimeout(5500);
 const errors=[],external=[],legacyWrites=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('request',r=>{
  if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))external.push(r.url());
  if(r.method()!=='GET'&&!r.url().startsWith(url+'api/library'))legacyWrites.push(r.url());
 });
 const click=a=>p.locator('[data-a="'+a+'"]:visible').first().click(),act=a=>click('lib:'+a);
 const fill=(name,v)=>p.locator('#f [name="'+name+'"]').fill(v),sel=(name,v)=>p.selectOption('#f [name="'+name+'"]',v);
 const closed=()=>p.waitForSelector('dialog[open]',{state:'hidden'}),save=async()=>{
  await p.click('#f [type=submit]');
  await p.waitForSelector('dialog:not([open]),#error:not(:empty)',{state:'attached'});
  if(await p.isVisible('#error:not(:empty)'))throw Error(await p.textContent('#error'));
  await closed();
 };
 const text=()=>p.locator('body').innerText();
 const upload=async(selector,obj)=>p.setInputFiles(selector,{name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
 await p.goto(url);await click('page:4');
 const title='Audit '+Date.now();
 await act('add');await fill('name',title);await fill('desc','金额查重');await fill('path','D:/private/code');await fill('v','1.0');await fill('stack','Python，Excel');
 await p.check('[name=kind][value="0"]');await save();
 const inserted=await library(),id=inserted.workspace.tools[0].id;
 assert.equal(inserted.revision,base.revision+1);
 assert.equal((await fetchApi('library','PUT',base.workspace,base.revision)).status,409);
 for(const bad of [{},before.workspace,{...inserted.workspace,tools:[{...inserted.workspace.tools[0],version:'1.0'}]}, {...inserted.workspace,tools:inserted.workspace.tools.concat(inserted.workspace.tools[0])}]){
  assert.equal((await fetchApi('library','PUT',bad,inserted.revision)).status,422);
 }
 assert.deepEqual(await library(),inserted);
 await act('memo');await fill('next','private-memo');await save();
 await act('edit');await fill('repo','https://git.intra.example/check');await save();
 await act('link');await p.check('[name=project'+pr+']');await save();
 await act('tab:releases');await act('ship');assert.match(await text(),/请先登记版本/);await click('close');
 const verify=async()=>{
  await act('check:0');await fill('proof','sample test');await p.check('[name=rec]');await save();
 };
 const ship=async v=>{
  await act('ship');await sel('pr',pr);await sel('v',v);await fill('who','Team');await fill('result','delivered '+v);await save();
 };
 const review=async result=>{
  await act('accept:0');await sel('outcome',result);await fill('proof','team response');await save();
 };
 await verify();await ship('1.0');await review('1');
 await act('release');await fill('v','v2.0');await fill('why','rounding');await fill('hash','ab82ccc');await save();
 await act('ship');assert.doesNotMatch(await p.innerText('[name=v]'),/2\.0/);await click('close');
 await verify();await ship('2.0');await act('tab:overview');assert.match(await p.innerText('.lib .rows'),/v1\.0/);
 await act('tab:releases');await review('3');await ship('2.0');await review('1');
 const history=(await library()).workspace.deliveries.filter(x=>x.id===id);
 assert.deepEqual(history.map(x=>x.status),[1,3,2]);
 await act('receipt:0');assert.match(await p.innerText('dialog'),/team response/);await click('close');
 await act('tab:assets');assert.match(await text(),/git\.intra/);
 const message='通过核对 '+id;
 await act('note');await sel('pr',pr);await sel('ver','2.0');await fill('body',message);await p.check('[name=weekly]');
 assert.match(await p.innerText('#preview'),/通过核对/);await save();
 await act('tab:overview');await act('project:'+pr);
 assert((await p.innerText('dialog')).includes(message));await p.click('dialog [data-a="lib:open:'+id+'"]');
 await click('page:3');const report=await p.innerText('.reportbox');assert.equal(report.split(message).length,2);
 assert.doesNotMatch(report,/private-memo|private\/code|ab82ccc|git\.intra/);
 await click('search');await p.fill('#query',title);await act('open:'+id);
 await act('tab:history');await act('week:0');await p.waitForFunction(()=>!pendingSave);
 await click('page:3');assert(!(await p.innerText('.reportbox')).includes(message));
 await click('page:4');await p.fill('#find',title);await act('mode:list');assert.equal(await p.locator('button.tr').count(),1);
 await act('mode:grid');await act('star:'+id);await p.waitForFunction(()=>!pendingSave);await act('filter:stars');assert.equal(await p.locator('.card').count(),1);
 await act('clearSearch');await act('filter:all');
 await act('import');await upload('#manifest',{schemaVersion:3});await p.waitForSelector('#error:not(:empty)');
 const m={name:'Check <q>',summary:'Tool description',schemaVersion:1,inputs:'source',outputs:'artifact',projectId:'manifest-demo',version:'3.0',actions:[{executable:'DO-NOT-LOAD'}]};
 await upload('#manifest',m);await p.waitForSelector('#prefill, #preview [data-a]');
 if(await p.isVisible('#prefill')){await p.click('#prefill');await save()}else await p.click('#preview [data-a]');
 const saved=await library(),manifest=saved.workspace.tools.find(t=>t.slug===m.projectId);
 assert.equal(manifest.cmd,'');assert.equal(manifest.releases[0].state,0);assert.equal(manifest.name,m.name);
 assert(!JSON.stringify(saved).includes('DO-NOT-LOAD'));
 await click('data');
 const download=p.waitForEvent('download');await act('download');const file=await download;
 assert.deepEqual(JSON.parse(fs.readFileSync(await file.path(),'utf8')),saved.workspace);
 await act('backups');
 p.once('dialog',pop=>pop.accept());
 const shot=(await read('library/backups')).find(x=>x.file.endsWith('-r'+inserted.revision+'.json'));
 assert(shot);await act('restore:'+shot.file);await closed();
 assert.deepEqual((await library()).workspace,inserted.workspace);
 await click('data');await act('backups');await upload('#libUpload',saved.workspace);
 if(await p.isVisible('#mergeLib')){await p.click('#mergeLib');await closed();assert((await library()).workspace.tools.some(t=>t.slug===m.projectId));await click('data');await act('backups')}
 const current=(await read('library/backups')).find(x=>x.file.endsWith('-r'+saved.revision+'.json'));
 assert(current);p.once('dialog',pop=>pop.accept());await act('restore:'+current.file);await closed();
 assert.deepEqual((await library()).workspace,saved.workspace);
 await click('lang');await p.waitForSelector('html[lang=en]');await p.waitForSelector('.lib .card');await click('theme');
 for(const w of [320,390,768,1024,1366]){
  await p.setViewportSize({width:w,height:830});
  for(const a of ['lib','mode:list','mode:grid','open:'+id,'tab:releases','tab:assets']){
   await p.evaluate(x=>libUI.act(x),a);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w,a+' at '+w);
  }
 }
 await p.setViewportSize({width:1350,height:840});await click('spaces');await click('demo');await click('page:4');
 assert(!(await text()).includes(title));
 await act('add');await fill('name','demo only');await fill('desc','local');await save();
 await click('mine');await click('page:4');assert(!(await text()).includes('demo only'));assert((await text()).includes(title));
 await checkOriginal(before,backups);
 assert.deepEqual((await library()).workspace,saved.workspace);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(legacyWrites,[]);
 console.log('PASS library UI, validation, stale writes, verification, handoff, return, history, weekly, project links, manifest, backup restore, language, mobile, demo, unchanged v2');
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
