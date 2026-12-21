'use strict';
function reportProductName(product){return libUI.reportProductName(product)}
function mountLibraryReports(){return libUI.mountLibraryReports()}
function resetLibraryReports(){libUI.resetLibraryReports()}

// All library edits go through change(). The v2 workspace is read only here.
function createLibrary(){
 const T=L,icon=I,text=E,tr=x=>Array.isArray(x)?x[EN?1:0]:x;
 const B=(a,txt='',n='',cl='btn',tip='')=>!actionAllowed('lib:'+a)?'':`<button type="button" data-a="lib:${E(a)}" class="${cl}" ${tip?'aria-label="'+E(tip)+'" title="'+E(tip)+'"':''}>${n?icon(n,16):''}${txt}</button>`;
 const ib=(a,n,title,cl='ico')=>B(a,'',n,cl,title);
 const demoKey=()=>actor+'.demo.library.1';
 const blankLibrary=()=>({format:'orbit-tools-1',tools:[],deliveries:[],activity:[]});
 let data=blankLibrary(),counter=-1,ready=false,snapshotOK=true,demoRaw=null;
 let tools=[],deliveries=[],activity=[],current='',section='overview',mode='grid',filter='all',search='',scope='all';
 const tool=id=>tools.find(t=>t.id===id),getTool=()=>tool(current);
 const origin=t=>t.repo,pathFor=t=>t.path;
 const projectName=id=>pBy(id)?.name||T('原任务暂不可用','Task unavailable');
 const verified=t=>t.releases.filter(r=>r.state===1);
 const latest=t=>t.releases.find(r=>r.state===0);
 const favs=()=>tools.filter(t=>t.fav);

 const listOfProjects=()=>db.projects.filter(p=>!p.team).map(p=>[p.id,p.name]);
 function acceptLibrary(doc,revision,backedUp){
  if(doc.format!=='orbit-tools-1'||![doc.tools,doc.activity,doc.deliveries].every(Array.isArray))throw Error(errText(422));
  data=doc;counter=revision;snapshotOK=backedUp;
  ({tools,deliveries,activity}=doc);
  productIndex=null;
 }
 async function load(serial){
  resetLibraryReports();
  ready=false;current='';filter=scope='all';search='';section='overview';
  acceptLibrary(blankLibrary(),-1,true);
  try{
   if(mine()){
    if(!canUse(4))return;
    const s=await api('library');
    if(serial!==viewSerial)return;
    acceptLibrary(s.workspace,s.revision,s.backedUp);
   }else{
    demoRaw=get(demoKey());
    acceptLibrary(demoRaw?JSON.parse(demoRaw):blankLibrary(),0,true);
   }
   ready=true;
  }catch{ready=false}
 }
 async function refresh(force=false){
  const serial=viewSerial,base=counter,owner=actor;
  if(!mine()||!canUse(4)||loading||pendingSave||(!force&&dialog.open))return false;
  const result=await api('library'+(ready?'?since='+base:''));
  if(result.same||base!==counter||serial!==viewSerial||!mine()||actor!==owner||
     !canUse(4)||pendingSave||loading||(!force&&dialog.open))return false;
  acceptLibrary(result.workspace,result.revision,result.backedUp);
  if(current&&!tool(current))current='';
  ready=true;
  return true;
 }
 async function change(apply,message,after){
  if(!ready||pendingSave||storageError||loading)throw Error(T('请重新加载后重试','Reload before saving.'));
  const draft=structuredClone(data);
  apply(draft,draft.tools.find(x=>x.id===current));
  const value=JSON.stringify(draft);
  if(new Blob([value]).size>16*1024*1024)throw Error(errText(413));
  pendingSave=true;
  try{
   if(mine()){
    const s=await api('library','PUT',value,counter);
    acceptLibrary(s.workspace,s.revision,s.backedUp);
   }else{
    if(get(demoKey())!==demoRaw)throw Error(errText(409));
    put(demoKey(),value);demoRaw=value;acceptLibrary(draft,counter+1,true);
   }
   dialog.close();
   if(after)after();else render();
   tell(snapshotOK?message:T('已保存，请检查工具库备份目录。','Saved. Check your library backup directory.'));
  }finally{pendingSave=false}
 }
 function eventItem(doc,id,body,pr='',weekly=false,v='',key='note'){
  doc.activity.unshift({id,body,pr,weekly,d:today(),v,key});
 }
 function currentLinks(id){
  const ds=deliveries.filter(d=>d.id===id&&d.status<2);
  const ids=new Set([...tool(id).links,...ds.map(d=>d.pr)]);
  return [...ids].map(pr=>ds.find(d=>d.pr===pr&&d.status===1)||ds.find(d=>d.pr===pr)||{id,pr,status:-1,who:pBy(pr)?.owner||'',d:'',v:''});
 }
 function openTool(id='',next='overview'){
  current=id;section=next;dialog.close();go(4);
 }
 function show(title,body,submit,fn,drawer=false){
  modal(title,'<div class="lib stack">'+body+'</div>',submit?submitBtn(submit):'',drawer,fn);
 }
 function view(){
  if(!ready)return empty(T('工具库暂不可用，原有任务仍可使用。','Library unavailable. Tasks are still available.')+B('reload',T('重新连接','Reconnect'),'RefreshCw'));
  return '<div class="lib">'+(getTool()?detail():library())+'</div>';
 }
 function sidebar(){
  if(!ready||!favs().length)return '';
  return '<div class="cap apart">'+T('星标工具','Starred tools')+icon('Star',13)+'</div>'+favs().map(t=>`<button class="nav shortcut" style="--c:${cols[t.kind]}" data-a="lib:open:${E(t.id)}">${icon(symbols[t.kind],16)}<span class="clip">${E(t.name)}</span></button>`).join('');
 }
 function hits(q){
  return tools.filter(t=>matchText(t,q)||t.next.toLowerCase().includes(q)).map(t=>B('open:'+t.id,stamp(t)+'<span class="clip grow">'+E(t.name)+'</span>'+grey(T('工具','Tool')),'','pick')).join('');
 }
 function matchText(t,q){
  return [t.name,t.desc,t.slug,t.stack,t.repo,t.path,t.io,t.doc,tr(types[t.type]),...t.releases.map(r=>r.v)].join(' ').toLowerCase().includes(q);
 }
 function appendReport(rows,start,end){
  const groups=new Map();
  for(const a of activity){
   if(!a.weekly||a.d<start||a.d>end||tasks.isPublishedActivity(a,start,end))continue;
   if(!groups.has(a.pr))groups.set(a.pr,[]);
   groups.get(a.pr).push(short(a.d)+'　'+tool(a.id).name+(a.v?' v'+a.v:'')+'　'+a.body);
  }
  for(const [id,lines] of groups)rows.push([id?projectName(id)+T(' · 工具成果',' · Tool updates'):T('独立工具维护','Tool maintenance'),lines]);
 }
 function forProject(id){
  const linked=tools.flatMap(t=>currentLinks(t.id).filter(d=>d.pr===id));
  const events=activity.filter(a=>a.pr===id);
  if(!events.length&&!linked.length)return '';
  return '<hr><div class="section apart"><h3>'+T('关联工具','Linked tools')+'</h3>'+B('lib',T('工具库','Tool library'),'Boxes','quiet')+'</div><div class="lib">'+
   linked.map(d=>B('open:'+d.id,stamp(tool(d.id))+'<b class="grow">'+E(tool(d.id).name)+'</b>'+(d.v?'<span class="tag">'+ver(d.v)+'</span>':'')+state(d),'','entry')).join('')+
   (events.length?'<div class="section"><h3>'+T('工具动态','Tool updates')+'</h3></div>'+events.map(a=>`<div class="history"><small>${a.d}　${E(tool(a.id).name)}　${a.v?ver(a.v):''}</small><p class="pre">${E(a.body)}</p></div>`).join(''):'')+'</div>';
 }
 function storage(){
  if(!ready)return T('工具库暂不可用','Library unavailable');
  return T('工具库','Library')+(mine()?' · v'+counter:'')+(snapshotOK?'':T(' · 检查备份',' · Check backups'));
 }

// Product names come from the library. Never derive an identifier from a fuzzy title match.
let productIndex=null,reportTotals=null,reportRequest=null,reportExpiry=0,reportFailed=false;
const selectedProducts=new Map();
const canSeeReports=()=>ready&&mine()&&admin();
const onLibraryPage=()=>canSeeReports()&&tab===4&&!reviewing&&!loginMode;
const reportSelector='.lib [data-library-report]';
function resetLibraryReports(){
 selectedProducts.clear();
 productIndex=reportTotals=reportRequest=null;
 reportExpiry=0;reportFailed=false;
}
function productOwners(){
 if(productIndex)return productIndex;
 const owners=new Map(),names=new Map();
 for(const t of tools){
  owners.set(t.id,t);
  names.set(t.name,names.has(t.name)?null:t);
 }
 for(const t of tools)if(t.slug&&!owners.has(t.slug))owners.set(t.slug,t);
 for(const [name,t] of names)if(t&&!owners.has(name))owners.set(name,t);
 return productIndex=owners;
}
function reportProductName(product){
 return canSeeReports()?productOwners().get(product)?.name||product:product;
}
function productAliases(t){
 const owners=productOwners();
 return [...new Set([t.slug,t.id,t.name])].filter(p=>owners.get(p)===t&&reportTotals?.has(p));
}
function productFor(t,aliases=productAliases(t)){
 if(aliases.length)return aliases.includes(selectedProducts.get(t.id))?selectedProducts.get(t.id):aliases[0];
 // New integrations need a stable product that the upload API accepts.
 return productOwners().get(t.slug)===t&&t.slug.length<=64&&/^[\p{L}\p{M}\p{N} ._#+():-]+$/u.test(t.slug)&&t.slug===t.slug.trim()?t.slug:t.id;
}
const reportDate=new Intl.DateTimeFormat(EN?'en-GB':'zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
function reportContent(t){
 if(reportFailed)return '<div class="lr-summary">'+T('问题统计暂不可用','Reports unavailable')+
  B('retryReports',T('重试','Retry'),'RefreshCw','action')+'</div>';
 if(!reportTotals)return '<div class="lr-summary">'+T('正在加载问题统计…','Loading reports…')+'</div>';
 const aliases=productAliases(t),product=productFor(t,aliases),stats=reportTotals.get(product);
 const picker=aliases.length>1?`<label class="lr-picker" data-a="lib:chooseProduct">${T('上报标识','Product')}<select data-report-tool="${E(t.id)}">${selectOpts(aliases.map(p=>[p,p]),product)}</select></label>`:'';
 const meta=stats?'<span>'+T('最近 ','Last ')+E(reportDate.format(stats.lastAt))+'</span>':
  B('product:'+t.id,'<span class="clip">product · '+E(product)+'</span>','Copy','lr-product',T('复制上报标识 ','Copy product ')+product);
 return picker+`<div class="lr-summary"><span><b>${stats?.groups||0}</b> ${T('个问题','issues')} · <b>${stats?.count||0}</b> ${T('次上报','reports')}</span>${meta}</div>
 <div class="lr-buttons">${B('summary:'+t.id,T('问题汇总','Issues'),'List')}${B('events:'+t.id,T('上报记录','Reports'),'ReportClock')}</div>`;
}
function reportSlot(t){
 return canSeeReports()?`<div class="lr-reports" data-library-report="${E(t.id)}">${reportContent(t)}</div>`:'';
}
async function mountLibraryReports(){
 if(!onLibraryPage()||reportRequest||Date.now()<reportExpiry||!document.querySelector(reportSelector))return;
 const request=reportRequest={serial:viewSerial,actor};
 const active=()=>request===reportRequest&&request.serial===viewSerial&&request.actor===actor&&canSeeReports();
 try{
  const {items}=await api('reports?view=products');
  if(!active())return;
  reportTotals=new Map(items.map(({product,...totals})=>[product,totals]));
  reportFailed=false;reportExpiry=Date.now()+30000;
 }catch{
  if(!active())return;
  reportFailed=true;reportExpiry=Date.now()+10000;
 }finally{
  if(reportRequest===request)reportRequest=null;
 }
 if(!onLibraryPage())return;
 const byId=new Map(tools.map(t=>[t.id,t]));
 for(const el of document.querySelectorAll(reportSelector)){
  const t=byId.get(el.dataset.libraryReport);
  if(t)el.innerHTML=reportContent(t);
 }
}

icons.ReportClock='<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';

Object.assign(icons,{"FileSpreadsheet":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M8 13h2\"/><path d=\"M14 13h2\"/><path d=\"M8 17h2\"/><path d=\"M14 17h2\"/>","ReceiptText":"<path d=\"M13 16H8\"/><path d=\"M14 8H8\"/><path d=\"M16 12H8\"/><path d=\"M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z\"/>","Cuboid":"<path d=\"M10 22v-8\"/><path d=\"M2.336 8.89 10 14l11.715-7.029\"/><path d=\"M22 14a2 2 0 0 1-.971 1.715l-10 6a2 2 0 0 1-2.138-.05l-6-4A2 2 0 0 1 2 16v-6a2 2 0 0 1 .971-1.715l10-6a2 2 0 0 1 2.138.05l6 4A2 2 0 0 1 22 8z\"/>","AudioLines":"<path d=\"M2 10v3\"/><path d=\"M6 6v11\"/><path d=\"M10 3v18\"/><path d=\"M14 8v7\"/><path d=\"M18 5v13\"/><path d=\"M22 10v3\"/>","SquareTerminal":"<path d=\"m7 11 2-2-2-2\"/><path d=\"M11 13h4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\"/>","Library":"<path d=\"m16 6 4 14\"/><path d=\"M12 6v14\"/><path d=\"M8 8v12\"/><path d=\"M4 4v16\"/>","Verified":"<path d=\"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z\"/><path d=\"m9 12 2 2 4-4\"/>","FolderOpen":"<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>","Tag":"<path d=\"M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>","ArrowLeft":"<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>","FileJson":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1\"/><path d=\"M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1\"/>","ChevronDown":"<path d=\"m6 9 6 6 6-6\"/>","LayoutGrid":"<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>","RefreshCw":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>","Star":"<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>","FlaskConical":"<path d=\"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2\"/><path d=\"M6.453 15h11.094\"/><path d=\"M8.5 2h7\"/>","Edit":"<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z\"/>","PackageCheck":"<path d=\"M12 22V12\"/><path d=\"m16 17 2 2 4-4\"/><path d=\"M21 11.127V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.32-.753\"/><path d=\"M3.29 7 12 12l8.71-5\"/><path d=\"m7.5 4.27 8.997 5.148\"/>","GitBranch":"<path d=\"M15 6a9 9 0 0 0-9 9V3\"/><circle cx=\"18\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/>","GitCommitHorizontal":"<circle cx=\"12\" cy=\"12\" r=\"3\"/><line x1=\"3\" x2=\"9\" y1=\"12\" y2=\"12\"/><line x1=\"15\" x2=\"21\" y1=\"12\" y2=\"12\"/>","ShieldCheck":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>","Link2":"<path d=\"M9 17H7A5 5 0 0 1 7 7h2\"/><path d=\"M15 7h2a5 5 0 1 1 0 10h-2\"/><line x1=\"8\" x2=\"16\" y1=\"12\" y2=\"12\"/>","Pin":"<path d=\"M12 17v5\"/><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/>","Type":"<path d=\"M12 4v16\"/><path d=\"M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2\"/><path d=\"M9 20h6\"/>","Monitor":"<rect width=\"20\" height=\"14\" x=\"2\" y=\"3\" rx=\"2\"/><line x1=\"8\" x2=\"16\" y1=\"21\" y2=\"21\"/><line x1=\"12\" x2=\"12\" y1=\"17\" y2=\"21\"/>","CircleCheck":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m9 12 2 2 4-4\"/>","PackagePlus":"<path d=\"M12 22V12\"/><path d=\"M16 17h6\"/><path d=\"M19 14v6\"/><path d=\"M21 10.535V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.675-.955\"/><path d=\"M3.29 7 12 12l8.71-5\"/><path d=\"m7.5 4.27 8.997 5.148\"/>","FilePlus":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M9 15h6\"/><path d=\"M12 18v-6\"/>","Archive":"<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/><path d=\"M10 12h4\"/>","Trash2":"<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>","CheckCheck":"<path d=\"M18 6 7 17l-5-5\"/><path d=\"m22 10-7.5 7.5L13 16\"/>"});
// Views
const cols=['#7454dd','#2880e9','#099c91','#e77830','#a447dd','#4562cd'], symbols=['FileSpreadsheet','ReceiptText','Cuboid','ScanLine','AudioLines','SquareTerminal'];
const types=[['桌面应用','Desktop'],['脚本','Script'],['Web 应用','Web app'],['智能体','Agent'],['组件库','Library']];
function ver(v){return v?'v'+E(v):'—'}
const statusNames=[['待验证','Pending'],['已验证','Verified']];
const deliveryNames=[['待验收','In review'],['已验收','Accepted'],['已替换','Replaced'],['已退回','Returned']];
const badge=(n,c)=>`<span class="pill ${c}"><i></i>${n}</span>`;
const stage=r=>badge(tr(statusNames[r.state]),['amber','green','grey'][r.state]);
const state=d=>d.status===-1?badge(T('已关联','Linked'),'grey'):badge(tr(deliveryNames[d.status]),['blue','green','grey','amber'][d.status]);
const stamp=(t,s='')=>`<span class="stamp ${s}" style="--c:${cols[t.kind]}">${icon(symbols[t.kind],s?23:17)}</span>`;
const header=(title,buttons='')=>`<div class="heading split"><div class="row"><h1>${title}</h1>${!current?'<span class="number">'+tools.length+'</span>':''}</div><div class="libBar">${buttons}</div></div>`;
const empty=s=>`<div class="empty">${icon('FolderOpen',32)}${s}</div>`;
const versionMark=t=>t.version?`<span class="pill green">${icon('Tag',12)}${ver(t.version)}</span>`:latest(t)?badge(T('待验证','Unverified'),'amber'):badge(T('未登记','Unversioned'),'grey');
const selectOpts=(list,val)=>list.map(([id,name])=>`<option value="${E(id)}" ${String(id)===String(val)?'selected':''}>${E(name)}</option>`).join('');
const sect=(n,b='')=>`<div class="sectionHead"><h2>${n}</h2>${b}</div>`;
const fact=(n,v)=>`<div class="fact"><span>${n}</span><span>${v||'—'}</span></div>`;
const greyText=s=>'<p class="note">'+s+'</p>';
const back=()=>B('lib',T('返回工具库','Back to library'),'ArrowLeft','back');
const tablehead=a=>'<div class="tr">'+a.map(v=>'<span>'+v+'</span>').join('')+'</div>';
function library(){
 if(!tools.length)return header(T('工具库','Tool library'))+firstLibraryUse();
 return header(T('工具库','Tool library'),B('import',T('从工具台导入','Import manifest'),'FileJson','btn')+B('add',T('登记工具','Add tool'),'Plus','btn primary'))+
 `<div class="split filterbar"><div class="chips">${[['all',T('全部工具','All tools'),tools.length],['stars',T('星标','Starred'),favs().length],['todo',T('待验证','Pending'),tools.filter(latest).length]].map(([v,n,num])=>B('filter:'+v,n+' <span class="tiny">'+num+'</span>','','chip '+(filter===v?'selected':''))).join('')}</div>
 <div class="libBar controls"><div class="search">${icon('Search',16)}<input id="find" value="${E(search)}" placeholder="${T('搜索名称、用途、技术栈…','Search tools or stack…')}" aria-label="Search"><button type="button" data-a="lib:clearSearch" class="ico" aria-label="${T('清空搜索','Clear search')}" ${search?'':'hidden'}>${icon('X',14)}</button></div>
 <div class="select"><select aria-label="Type" id="scope">${selectOpts([['all',T('全部类型','All types')],...types.map((a,i)=>[i,tr(a)])],scope)}</select>${icon('ChevronDown',14)}</div>
 <div class="switch">${ib('mode:grid','LayoutGrid',T('卡片','Cards'),'viewbtn '+(mode==='grid'?'selected':''))+ib('mode:list','List',T('列表','List'),'viewbtn '+(mode==='list'?'selected':''))}</div></div></div><div id="results">${results()}</div>`;
}
function matches(){
 const q=search.trim().toLowerCase();
 return tools.filter(t=>(filter==='all'||filter==='stars'&&t.fav||filter==='todo'&&latest(t))&&(scope==='all'||t.type===+scope)&&matchText(t,q));
}
function cardTasks(t){
 const links=currentLinks(t.id);
 const p=canUse(1)&&links.length===1&&pBy(links[0].pr);
 const label=p?B('project:'+p.id,'<span class="clip">'+E(p.name)+'</span>','Layers','lr-task',T('关联任务 · ','Linked task · ')+p.name):
  icon('Layers',14)+links.length+' '+T('个任务','tasks');
 return '<div class="row lr-linked">'+label+'</div>';
}
function results(){
 const list=matches();
 if(!list.length)return empty(T('找不到匹配的工具','No matching tools')+B('clear',T('清除筛选','Reset filters'),'RefreshCw'));
 if(mode==='list')return `<div class="table">${tablehead([T('工具名称','Tool'),T('技术栈','Stack'),T('推荐版本','Recommended'),T('候选版本','Candidate'),T('关联任务','Tasks'),''])}
 ${list.map(t=>`<button class="tr" data-a="lib:open:${t.id}"><span class="row">${stamp(t)}<span><b>${text(t.name)}</b><small>${E(tr(types[t.type]))}</small></span></span><span>${E(t.stack.join(' · ')||'—')}</span><span>${versionMark(t)}</span><span>${latest(t)?ver(latest(t).v):'—'}</span><span>${currentLinks(t.id).length}</span>${icon('ChevronRight',16)}</button>${reportSlot(t)}`).join('')}</div>`;
 return `<div class="gallery">${list.map(t=>`<article class="card" data-a="lib:open:${t.id}">
 <div class="cover">${cover(t.kind,'card'+t.id)}</div>
 ${ib('star:'+t.id,'Star',t.fav?T('取消星标','Unstar'):T('加入星标','Star tool'),'fave '+(t.fav?'yes':''))}
 <div class="content"><div class="split"><button class="cardtitle clip" data-a="lib:open:${t.id}" title="${text(t.name)}">${text(t.name)}</button>${versionMark(t)}</div>
 <p class="desc">${text(t.desc)}</p>
 <div class="row tags"><span class="tag">${E(tr(types[t.type]))}</span>${t.stack.slice(0,2).map(k=>'<span class="tag clip">'+E(k)+'</span>').join('')}</div>
 <div class="foot split">${cardTasks(t)}
 <div class="row">${latest(t)&&t.version?'<span style="color:var(--orange)" class="row">'+icon('FlaskConical',14)+ver(latest(t).v)+' '+T('待验证','pending')+'</span>':'<span>'+T('更新于 ','Updated ')+short(t.day)+'</span>'}</div></div></div>
 ${reportSlot(t)}</article>`).join('')}</div>`;
}
function ref(n,code,key,cls=''){
 return `<div class="ref split ${cls}"><div class="grow"><div class="muted">${n}</div><code>${E(code||'—')}</code></div>${code?ib('copy:'+key,'Copy',T('复制','Copy')):''}</div>`
}
function detail(){
 const t=getTool();
 return back()+`<div class="split toolhead"><div class="row grow" style="gap:16px"><span class="appmark" style="--c:${cols[t.kind]}">${icon(symbols[t.kind],31)}</span>
 <div class="grow"><div class="row"><h1 class="detailname">${text(t.name)}</h1>${ib('star:'+t.id,'Star',T('星标','Favorite'),'ico '+(t.fav?'yes':''))}</div><p class="note">${text(t.desc)}</p></div></div>
 <div class="libBar">${B('edit',T('编辑','Edit'),'Pencil','subtle')+B('release',T('登记版本','Add version'),'Tag')+B('note',T('记动态','Log update'),'Plus','btn primary')}</div></div>
 <div class="paneTabs tabs">${[['overview',T('工具概览','Overview')],['releases',T('版本与交付','Releases & handoffs')],['history',T('开发记录','Activity')],['assets',T('源码与资料','Code & files')]].map(([v,n])=>B('tab:'+v,n,'','tab '+(section===v?'selected':''))).join('')}</div>
 ${section==='overview'?overview(t):section==='releases'?releaseView(t):section==='history'?`<div class="panel">${sect(T('开发记录','Activity'),B('note',T('记动态','Log update'),'Plus','action'))+logs(t)}</div>`:assets(t)}`;
}
function vbox(t,r,recommended){
 const label=recommended?T('推荐使用','Recommended'):T('最新候选','Latest candidate');
 if(!r)return `<div class="vbox"><b>${label}</b><div style="margin-block:13px" class="note">${recommended?T('暂时没有推荐版本。','No recommended release.'):T('目前没有待验证版本。','No pending build.')}</div>${recommended&&t.releases.length?B('tab:releases',T('查看版本','View versions'),'Tag','action'):B('release',T('登记版本','Add version'),'Plus','action')}</div>`;
 return `<div class="vbox ${recommended?'rec':''}"><div class="split"><b class="tech row">${icon(recommended?'PackageCheck':'GitBranch',15)}${label}</b>${stage(r)}</div><div class="ver">${ver(r.v)}</div><p class="note copytext">${text(r.why)}</p><div class="meta split"><span class="row">${icon('GitCommitHorizontal',15)}<code>${E(r.hash||'—')}</code></span><span>${r.date}</span></div></div>`;
}
function overview(t){
 const best=t.releases.find(r=>r.v===t.version),cand=latest(t),links=currentLinks(t.id);
 return `<div class="cols"><div class="stack"><section class="panel">${sect(T('版本概况','Release status'),B('tab:releases',T('查看全部','View all')+icon('ChevronRight',13),'','action'))}
 <div class="vboxes">${vbox(t,best,true)+vbox(t,cand,false)}</div>
 ${best?'<div class="row note" style="margin-top:16px;align-items:flex-start"><span style="margin-top:3px;color:var(--green)">'+icon('ShieldCheck',16)+'</span><span>'+T('推荐版验证　','Verification · ')+text(best.proof)+'</span></div>':''}</section>
 ${reportSlot(t)}
 <section class="panel">${sect(T('关联任务','Linked tasks')+' <span class="muted">'+links.length+'</span>',B('link',T('关联任务','Link tasks'),'Link2','action'))}
 <div class="rows">${links.map(d=>`<button class="entry" data-a="lib:project:${d.pr}" ${pBy(d.pr)?"":"disabled"}><span class="stamp" style="--c:${palette[pBy(d.pr)?.c??6]}">${icon('Layers',16)}</span><div class="grow"><b>${E(projectName(d.pr))}</b><div class="muted">${text(d.who)}${d.d?" · "+d.d:""}</div></div><span class="tag">${ver(d.v)}</span>${state(d)}${icon('ChevronRight',14)}</button>`).join('')||'<p class="note">'+T('可以直接关联任务，无需先登记版本。','Link tasks with or without a version.')+'</p>'}</div></section>
 <section class="panel">${sect(T('最近动态','Latest activity'),B('tab:history',T('全部记录','All updates')+icon('ChevronRight',13),'','action'))+logs(t,2)}</section></div>
 <div class="stack"><section class="panel">${sect(T('源码与运行','Code & run'),B('tab:assets',T('全部资料','All files')+icon('ChevronRight',13),'','action'))}
 ${ref(T('本机目录','Local folder'),pathFor(t),'folder')+ref(T('代码仓库','Repository'),origin(t),'repo')+ref(T('开发启动命令 · 仅供复制','Run locally · copy only'),t.cmd,'cmd','cmd')}</section>
 <section class="panel memo">${sect('<span class="row">'+icon('Pin',16)+T('下次继续','Pick up here')+'</span>',B('memo',T('编辑','Edit'),'Pencil','action'))}<p class="note copytext">${text(t.next)||T('写下下次从哪里开始。','Leave your next step here.')}</p><small>${T('个人备忘 · 不进周报','Personal note · Excluded from reports')}</small></section>
 <section class="panel">${sect(T('使用说明','Usage'))+fact(T('工具类型','Type'),E(tr(types[t.type])))+fact(T('技术栈','Stack'),E(t.stack.join(' · ')))+fact(T('输入','Input'),text(t.io[0]))+fact(T('输出','Output'),text(t.io[1]))+fact(T('登记来源','Source'),t.slug?'ZZN Tool Hub':T('手工登记','Manual'))}
 <div class="line"></div><p class="note">${T('在工具台管理运行入口，Orbit 记录版本、验证和交付。','Launch from Tool Hub. Track versions, checks and handoffs in Orbit.')}</p></section></div></div>`;
}
function logs(t,limit=Infinity){
 const entries=activity.filter(x=>x.id===t.id).slice(0,limit);
 return entries.map(a=>`<div class="history"><div class="row wrap muted"><span>${a.d}</span>${a.v?'<code>'+ver(a.v)+'</code>':''}<span>${a.pr?E(projectName(a.pr)):T('工具维护','Maintenance')}</span>${a.weekly?'<span class="accent">'+T('已纳入周报','In report')+'</span>':''}</div><p class="copytext">${text(a.body)}</p>${limit===Infinity?B('week:'+activity.indexOf(a),a.weekly?T('移出周报','Remove from report'):T('纳入周报','Include in report'),'ChartNoAxesCombined','action'):''}</div>`).join('')||greyText(T('尚无动态。','No updates yet.'));
}
function releaseView(t){
 const ds=deliveries.filter(d=>d.id===t.id);
 return `<div class="split largepad"><div class="row"><h2>${T('版本记录','Release history')}</h2><span class="number">${t.releases.length}</span></div><small>${T('只有验证通过的版本可以登记交付','Only verified versions can be handed off')}</small></div>
 <div class="table rel">${tablehead([T('版本 / 提交','Version / commit'),T('验证状态','Status'),T('改动与验证依据','Changes and evidence'),T('登记日期','Recorded'),T('操作','Actions')])}
 ${t.releases.map((r,i)=>`<div class="tr"><span><b>${ver(r.v)}</b>${t.version===r.v?' <small class="accent">'+T('推荐使用','Recommended')+'</small>':''}<small class="mono">${E(r.hash||'—')}</small></span>${stage(r)}<div class="copytext">${text(r.why)}<small>${text(r.proof||T('暂无验证记录','Not yet checked'))}</small></div><span class="sub">${r.date}</span>${B('check:'+i,r.state===0?T('去验证','Verify'):T('详情','Details'),'','action')}</div>`).join('')||empty(T('暂无版本记录','No releases recorded'))}</div>
 <div class="split under" style="margin-bottom:15px"><div class="row"><h2>${T('交付台账','Handoffs')}</h2><span class="number">${ds.length}</span></div>${B('ship',T('登记交付','Record handoff'),'Plus','btn primary')}</div>
 <div class="table ships">${tablehead([T('工作任务','Task'),T('交付版本','Version'),T('接收方','Recipient'),T('交付日期','Date'),T('验收状态','Acceptance'),T('操作','Actions')])}
 ${ds.map(d=>`<div class="tr"><span><b>${E(projectName(d.pr))}</b>${t.version&&t.version!==d.v&&d.status<2?'<small>'+T('与推荐版本不同','Different from recommended')+'</small>':''}</span><span class="mono">${ver(d.v)}</span><span>${text(d.who)}</span><span class="sub">${d.d}</span>${state(d)}${d.status===0?B('accept:'+deliveries.indexOf(d),T('处理验收','Review'),'','action'):B('receipt:'+deliveries.indexOf(d),T('详情','Details'),'','action')}</div>`).join('')||empty(T('尚未登记交付','No handoffs recorded'))}</div>`;
}
function assets(t){
 return `<div class="cols"><section class="panel">${sect(T('源码位置与启动方式','Locations & startup'),B('edit',T('编辑','Edit'),'Pencil','action'))+ref(T('源代码目录','Source directory'),pathFor(t),'folder')+ref(T('仓库地址','Repository'),origin(t),'repo')+ref(T('开发启动命令 · 仅供复制','Run command · copy only'),t.cmd,'cmd','cmd')+ref(T('说明文档','Documentation'),t.doc??(pathFor(t)?pathFor(t)+'\\README.md':''),'doc')}</section>
 <div class="stack"><section class="panel">${sect(T('交付包索引','Build artifacts'))}${verified(t).map(x=>ref(ver(x.v),x.pack,'package'+t.releases.indexOf(x))).join('')||greyText(T('暂无验证版本','No verified release'))}</section><div class="hint">${T('只登记引用，原文件仍放在原处。路径和命令仅供复制。','References only. Paths and commands are copy only.')}</div></div></div>`;
}
const input=(k,title,value='',placeholder='',req=false)=>`<label>${title}<input name="${k}" placeholder="${E(placeholder)}" value="${E(value)}" ${req?'required':''} maxlength="260"></label>`;
const area=(k,title,value='',placeholder='',req=false)=>`<label>${title}<textarea name="${k}" placeholder="${E(placeholder)}" ${req?'required':''} maxlength="1500">${E(value)}</textarea></label>`;
const select=(k,title,opts,v)=>`<label>${title}<select name="${k}">${selectOpts(opts,v)}</select></label>`;
const check=(k,title,yes=false)=>`<label class="check"><input type="checkbox" name="${k}" ${yes?'checked':''}>${title}</label>`;
const pair=(x,y)=>'<div class="two">'+x+y+'</div>';
const intro=t=>'<div class="row">'+stamp(t)+'<b class="clip">'+text(t.name)+'</b></div>';
const need=(ok,why)=>{if(!ok)throw Error(why)};
const versionNo=s=>{const v=s.replace(/^v(?=\d)/i,'');need(/^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,42}$/.test(v),T('请填写有效版本号','Invalid version'));return v};


function firstLibraryUse(){
 return `<section class="panel startLib"><div class="stack">${cover(5,'welcome')}<h2>${T('登记你的第一个工具','Add your first tool')}</h2>
 <p class="note">${T('先记下名字和用途。源码目录、版本、任务关联都可以稍后补充。个人脚本也能独立保存。','Start with a name and purpose. Add source folders, versions and tasks whenever you need them.')}</p>
 <div class="row">${B('add',T('登记工具','Add tool'),'Plus','btn primary')+B('import',T('从工具台导入','Import manifest'),'FileJson')}</div></div></section>`;
}
function toolForm(edit=false,from=null){
 const t=edit?getTool():{name:from?.name||'',desc:from?.summary||'',type:from?.type??0,kind:5,stack:[],path:'',repo:'',io:[from?.inputs||'',from?.outputs||''],cmd:'',doc:''};
 const covers=cols.map((_,i)=>`<label><input name="kind" type="radio" value="${i}" aria-label="${T('封面','Cover')} ${i+1}" ${i===t.kind?'checked':''}><div class="cover">${cover(i,'pick'+i)}</div></label>`).join('');
 show(edit?T('编辑工具','Edit tool'):T('登记工具','Add tool'),
 (from?greyText(T('已从声明预填，版本初始为待验证。','Prefilled from the manifest. Versions start unverified.')):'')+
 input('name',T('工具名称 *','Tool name *'),t.name,T('例如，报价校验工具','e.g. Quote validator'),true)+
 input('desc',T('一句话用途 *','Purpose *'),t.desc,T('解决什么问题？','What does it do?'),true)+
 input('path',T('本机源码目录','Local source folder'),t.path,'D:\\Lab\\quote')+input('repo',T('仓库地址','Repository'),t.repo,'https://git.intra.example/tools/quote')+
 pair(select('type',T('工具类型','Type'),types.map((x,i)=>[i,tr(x)]),t.type),input('stack',T('技术栈','Stack'),t.stack.join(', '),'Python, Excel'))+
 (edit?'':input('v',T('当前版本（可选）','Current version (optional)'),from?.version||'','1.0.0'))+
 '<div class="muted">'+T('选择封面','Cover')+'</div><div class="coverPick">'+covers+'</div>'+
 '<details><summary class="note" style="cursor:pointer">'+T('输入输出、启动命令和文档','Inputs, outputs, command and docs')+'</summary><div class="stack" style="margin-top:12px">'+
 input('input',T('输入','Input'),t.io[0])+input('output',T('输出','Output'),t.io[1])+input('cmd',T('开发启动命令（仅复制）','Command (copy only)'),t.cmd)+input('doc',T('说明文档路径','Documentation'),t.doc)+'</div></details>'+
 greyText(T('只记录引用，请勿填写令牌、密码或其他凭据。','References only. Omit passwords and tokens.')),
 edit?T('保存修改','Save changes'):T('登记到工具库','Add to library'),f=>{
  need(f.name&&f.desc,T('请填写工具名称和用途。','Enter a name and purpose.'));
  need(!/https?:\/\/[^/\s]*@/i.test(f.repo),T('请移除仓库地址中的登录信息。','Remove credentials from the repository address.'));
  const v=f.v?versionNo(f.v):'';
  const fields={name:f.name,desc:f.desc,kind:+f.kind,type:+f.type,path:f.path,repo:f.repo,stack:f.stack.split(/[,，]/).map(x=>x.trim()).filter(Boolean),io:[f.input,f.output],cmd:f.cmd,doc:f.doc,day:today()};
  if(edit)return change((d,x)=>Object.assign(x,fields),T('资料已更新','Details updated'));
  const id=key();
  return change(d=>d.tools.unshift({...fields,id,slug:from?.projectId||'',version:'',fav:false,next:'',links:[],releases:v?[{v,state:0,date:today(),why:T('首次登记','Initial registration'),proof:'',pack:'',hash:''}]:[]}),
   T('已登记工具','Tool added'),()=>{search='';filter=scope='all';openTool(id)});
 },true);
}
function importer(){
 show(T('从工具台导入','Import manifest'),greyText(T('选择工具目录中的 zzn-project.json。只提取标识、名称、用途、输入输出和版本。不会执行任何动作。','Select zzn-project.json. Only identity, purpose, input, output and version are read. Commands are ignored.'))+
 '<input type="file" id="manifest" accept=".json,application/json"><div id="preview"></div>');
 const upload=$('manifest');
 upload.onchange=async()=>{
  const file=upload.files[0];$('preview').innerHTML='';$('error').textContent='';
  if(!file)return;
  try{
   if(file.size>524288)throw Error();
   const m=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
   if(!['projectId','name','summary','inputs','outputs'].every(k=>m[k]==null||typeof m[k]==='string')||m.schemaVersion!==1||!m.name?.trim()||!m.projectId?.trim()||(m.version!=null&&!['string','number'].includes(typeof m.version)))throw Error();
   if(upload!==$('manifest')||upload.files[0]!==file)return;
   const chosen={name:m.name,projectId:m.projectId.trim(),summary:m.summary,inputs:m.inputs,outputs:m.outputs,version:String(m.version??'')};
   const match=tools.find(t=>t.slug===chosen.projectId);
   $('preview').innerHTML='<div class="hint">'+fact(T('名称','Name'),E(chosen.name))+fact(T('用途','Purpose'),E(chosen.summary))+fact(T('声明版本','Version'),E(chosen.version))+'</div><br>'+
    (match?B('open:'+match.id,T('已登记，查看已有工具','Already listed · View tool'),'ArrowRight','btn primary'):'<button id="prefill" type="button" class="btn primary">'+T('预填工具资料','Use details')+'</button>');
   if(!match)$('prefill').onclick=()=>toolForm(false,chosen);
  }catch{if(upload===$('manifest'))$('error').textContent=T('请使用 512 KiB 以内的有效工具声明。','Invalid manifest or larger than 512 KiB.')}
 };
}
function addRelease(t){
 show(T('登记新版本','Add version'),intro(t)+pair(input('v',T('版本号 *','Version *'),'','1.5.0',true),input('hash',T('提交号或标签','Commit or tag'),'','83de19b'))+
 area('why',T('这版改了什么？','What changed?'),'','',true)+input('pack',T('交付包路径','Artifact path'),'','dist/…')+
 greyText(T('新版本先进入待验证，已交付版本保持不变。','New versions start unverified. Existing handoffs stay unchanged.')),
 T('保存为待验证','Save as pending'),f=>{
  const v=versionNo(f.v);
  need(!t.releases.some(r=>r.v===v),T('版本已存在。','Version already exists.'));
  need(f.why,T('请填写改动。','Describe changes.'));
  return change((d,x)=>{
   x.releases.unshift({v,why:f.why,date:today(),hash:f.hash,pack:f.pack,state:0,proof:''});x.day=today();
   eventItem(d,x.id,f.why,'',false,v,'release');
  },T('已登记候选版本','Candidate recorded'),()=>openTool(t.id,'releases'));
 });
}
function verify(t,i){
 const r=t.releases[i],checked=r.state===1;
 show(T('版本详情','Release details')+' · v'+r.v,intro(t)+greyText(E(r.why))+fact(T('提交','Commit'),E(r.hash))+
 (checked?fact(T('验证依据','Evidence'),E(r.proof))+fact(T('交付包','Artifact'),E(r.pack)):area('proof',T('验证范围与结果 *','Verification evidence *'),'','',true)+input('pack',T('交付包路径','Artifact'),r.pack))+
 (r.v!==t.version?check('rec',T('设为推荐版本，已交付版本保持不变','Recommend without changing handoffs'),!t.version):''),
 checked?(r.v===t.version?'':T('保存','Save')):T('记录验证通过','Mark verified'),f=>{
  if(checked&&!f.rec){dialog.close();return}
  if(!checked)need(f.proof,T('请提供验证依据。','Enter evidence.'));
  return change((d,x)=>{
   if(!checked){
    Object.assign(x.releases[i],{state:1,proof:f.proof,pack:f.pack});
    eventItem(d,t.id,f.proof,'',false,r.v,'verify');
   }
   if(f.rec)x.version=r.v;x.day=today();
  },T('已更新版本记录','Release updated'));
 });
}
function linkProjects(t){
 const linked=currentLinks(t.id);
 if(!db.projects.filter(p=>!p.team).length)return show(T('关联任务','Link tasks'),greyText(T('暂时没有任务。请先到「我的任务」中新建任务。','Create a task in My tasks first.')));
 show(T('关联任务','Link tasks'),intro(t)+greyText(T('开发中就可以关联任务。已有交付的任务自动保留。','Link during development. Delivered tasks stay linked.'))+
 db.projects.filter(p=>!p.team).map(p=>{
  const rel=linked.find(d=>d.pr===p.id);
  return rel&&rel.status!==-1?'<div class="split"><span>'+E(p.name)+'</span>'+state(rel)+'</div>':check('project'+p.id,E(p.name),!!rel)
 }).join(''),T('保存关联','Save links'),f=>change((d,x)=>{
  x.links=[...new Set([...x.links.filter(id=>!pBy(id)),...db.projects.filter(p=>!p.team).filter(p=>f['project'+p.id]||deliveries.some(a=>a.id===x.id&&a.pr===p.id)).map(p=>p.id)])];
 },T('任务关联已更新','Linked tasks updated')));
}

function handoff(t){
 const choices=verified(t);
 if(!choices.length||!db.projects.filter(p=>!p.team).length)return show(T('登记交付','Record handoff'),greyText(!choices.length?T('请先登记版本并记录验证依据。','Record and verify a release first.'):T('请先到「我的任务」中新建任务。','Create a task in My tasks first.')));
 const initial=currentLinks(t.id).find(d=>d.v!==t.version&&pBy(d.pr)&&d.status!==0)?.pr||db.projects.filter(p=>!p.team)[0].id;
 show(T('登记交付','Record handoff'),intro(t)+select('pr',T('工作任务','Task'),listOfProjects(),initial)+select('v',T('本次交付版本','Version delivered'),choices.map(r=>[r.v,'v'+r.v+(r.v===t.version?T('  ·  推荐','  ·  Recommended'):'')]),t.version)+
 input('who',T('接收部门或人员 *','Recipient *'),'','',true)+'<div id="previous" class="hint"></div>'+
 area('result',T('本次交付说明 *','Handoff note *'),'',T('例如，已交给方案组试用，等待复核。','e.g. The proposal team will review the build.'),true)+check('weekly',T('将这条说明用于本周汇报','Include this note in the weekly report'))+
 greyText(T('只写交付记录，不发送文件。验收通过后再切换任务使用的版本。','No files are sent. Acceptance updates the version in use.')),
 T('保存交付记录','Save handoff'),f=>{
  need(f.who&&f.result,T('请补全接收方与交付说明。','Recipient and note required.'));
  need(!deliveries.some(d=>d.id===t.id&&d.pr===f.pr&&d.status===0),T('该任务有待验收版本，请先处理。','Resolve the open handoff first.'));
  return change((doc,x)=>{
   doc.deliveries.unshift({id:t.id,pr:f.pr,who:f.who,v:f.v,d:today(),status:0,result:f.result,proof:''});
   if(!x.links.includes(f.pr))x.links.push(f.pr);
   eventItem(doc,t.id,f.result,f.pr,!!f.weekly,f.v,'delivery');x.day=today();
  },T('已登记，等待验收','Waiting for acceptance'));
 },true);
 const {pr,who}=$('f').elements;
 const update=()=>{
  const d=deliveries.find(d=>d.pr===pr.value&&d.id===t.id&&d.status===1);
  who.value=pBy(pr.value)?.owner||'';
  $('previous').textContent=T('当前已验收版本　','Current accepted version  ')+(d?'v'+d.v:T('暂无','None'));
 };
 pr.onchange=update;update();
}
function acceptance(i){
 const old=deliveries[i],review=old.status===0;
 show(T('交付详情','Handoff details'),intro(tool(old.id))+greyText(E(projectName(old.pr))+' · '+ver(old.v))+
 fact(T('接收方','Recipient'),E(old.who))+fact(T('交付说明','Handoff'),E(old.result))+
 (review?select('outcome',T('验收结论','Outcome'),[[1,T('通过验收','Accept')],[3,T('退回修改','Return for changes')]],1)+area('proof',T('验收反馈 *','Review notes *'),'','',true)+check('weekly',T('用于本周汇报','Include in report')):fact(T('验收反馈','Review notes'),E(old.proof))),
 review?T('保存验收结果','Save review'):'',f=>{
  need(f.proof,T('请填写验收反馈。','Enter a result.'));
  return change((doc,x)=>{
   if(f.outcome==='1')doc.deliveries.filter(a=>a.id===old.id&&a.pr===old.pr&&a.status===1).forEach(a=>a.status=2);
   Object.assign(doc.deliveries[i],{status:+f.outcome,proof:f.proof});
   eventItem(doc,old.id,f.proof,old.pr,!!f.weekly,old.v,f.outcome==='1'?'accept':'return');x.day=today();
  },T('验收结果已记录','Review saved'));
 });
}
function logUpdate(t){
 show(T('记录工具动态','Log update'),intro(t)+select('pr',T('关联任务','Task'),[['',T('独立工具维护','Maintenance')],...listOfProjects()],'')+
 select('ver',T('关联版本','Version'),[['',T('不关联版本','No version')],...t.releases.map(r=>[r.v,'v'+r.v+' · '+tr(statusNames[r.state])])],'')+
 area('body',T('做了什么，结果如何？','What changed?'),'',T('写一句可以直接放进周报的结果。','Write a concise, report-ready outcome.'),true)+check('weekly',T('纳入本周工作周报','Include in weekly report'))+
 '<div id="preview" class="hint tint"></div>'+greyText(T('同一条动态在工具和任务中展示，周报只计一次。不会自动附加路径、备忘和提交号。','One event appears in both places. Paths, memos and commits are omitted.')),
 T('保存动态','Save update'),f=>{
  need(f.body,T('请填写进展。','Enter an update.'));
  return change((doc,x)=>{
   eventItem(doc,t.id,f.body,f.pr,!!f.weekly,f.ver);x.day=today();
   if(f.pr&&!x.links.includes(f.pr))x.links.push(f.pr);
  },T('已更新工具动态','Update added'),()=>openTool(t.id,'history'));
 },true);
 const form=$('f');
 form.oninput=()=>{
  const f=Object.fromEntries(new FormData(form));
  $('preview').innerHTML=f.weekly?'<b>'+T('周报预览 · ','Preview · ')+(f.pr?E(projectName(f.pr)):T('独立工具维护','Tool maintenance'))+'</b>'+E(t.name)+' '+(f.ver?ver(f.ver):'')+'　'+E(f.body||T('等待填写…','Awaiting input…')):T('不纳入本周汇报','Excluded from report');
 };form.oninput();
}
function downloadLibrary(){
 if(!ready)return tell(T('工具库未加载，无法导出。','Library unavailable. Cannot export.'));
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 a.download='Orbit-library-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function backupPanel(){
 return ready?'<hr><h3>'+T('工具库','Tool library')+'</h3>'+greyText(tools.length+T(' 个工具 · 单独备份和恢复，不更改任务记录。',' tools · Separate backup and restore. Tasks stay unchanged.'))+
 B('download',T('导出工具库 JSON','Export library JSON'),'Download')+
 (mine()?B('backups',T('工具库快照与导入','Library snapshots and import'),'Database'):''):'';
}
async function backups(){
 if(!mine())return;
 const files=await api('library/backups');
 show(T('工具库快照与导入','Library snapshots and import'),
 greyText(T('恢复快照只替换工具库，原工具库将自动备份。导入 JSON 时仅添加新编号，现有工具和历史保持不变。','Restores replace the library only. A snapshot is made first. Imports only add new tools.'))+
 '<input type="file" id="libUpload" accept=".json,application/json"><div id="preview"></div><h3>'+T('工具库自动备份','Library snapshots')+'</h3>'+
 (files.map(({file})=>B('restore:'+file,E(file.replace(/^orbit-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-\d+-r(\d+)\.json$/,'$1-$2-$3  $4:$5:$6  · v$7')),'Database','pick')).join('')||greyText(T('尚无备份','No snapshots yet'))),'',null,true);
 const upload=$('libUpload');
 upload.onchange=async()=>{
  const file=upload.files[0];$('error').textContent='';$('preview').innerHTML='';
  if(!file)return;
  try{
   if(file.size>16*1024*1024)throw Error();
   const obj=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
   if(upload!==$('libUpload')||upload.files[0]!==file)return;
   if(obj.format!=='orbit-tools-1'||![obj.tools,obj.activity,obj.deliveries].every(Array.isArray))throw Error();
   const incoming=obj.tools.filter(t=>!tool(t.id)&&!(t.slug&&tools.some(x=>x.slug===t.slug))),ids=new Set(incoming.map(t=>t.id));
   $('preview').innerHTML=greyText(T('可新增 ','New tools ')+incoming.length+T(' 个',''))+
    (incoming.length?'<button type="button" id="mergeLib" class="btn primary">'+T('合并新工具','Merge new tools')+'</button>':'');
   if(incoming.length)$('mergeLib').onclick=async()=>{
    try{
     await change(doc=>{
      doc.tools=doc.tools.concat(incoming);
      for(const k of ['activity','deliveries'])doc[k]=doc[k].concat(obj[k].filter(x=>ids.has(x.id))).sort((a,b)=>String(b.d).localeCompare(String(a.d)));
     },T('已导入工具','Library imported'));
    }catch(e){$('error').textContent=e.message}
   };
  }catch{if(upload===$('libUpload'))$('error').textContent=T('请选择有效的工具库 JSON。','Choose a valid library JSON file.')}
 };
}
async function restoreLibrary(file){
 if(!mine()||!confirm(T('确认只恢复工具库？现有工具记录会自动另存，任务数据保持不变。','Restore the library only? Current tool records will be backed up.')))return;
 pendingSave=true;
 try{
  const s=await api('library/restore?file='+encodeURIComponent(file),'POST',null,counter);
  acceptLibrary(s.workspace,s.revision,s.backedUp);reset();openTool();
  tell(snapshotOK?T('已恢复工具库','Library restored'):T('已恢复，请检查备份目录。','Restored. Check backups.'));
 }finally{pendingSave=false}
}

function reset(){current='';section='overview';filter='all';scope='all';search=''}
function act(value){
 const [cmd,v]=value.split(':'),t=getTool();
 switch(cmd){
 case 'retryReports':
  if(!onLibraryPage()||!reportFailed)return;
  reportExpiry=0;return mountLibraryReports();
 case 'summary':case 'events':case 'product':{
  const item=tool(v);
  if(!onLibraryPage()||!item||!reportTotals||reportFailed)return;
  const product=productFor(item);
  if(cmd==='product')return copy(product);
  return openReportCenter(product,cmd==='events'?'events':'groups');
 }
 case 'reload':return retryLibrary();
 case 'lib':return openTool();
 case 'open':return openTool(v);
 case 'tab':return openTool(current,v);
 case 'project':if(pBy(v))return handle('detail:'+v);return;
 case 'mode':mode=v;put('library.mode',v);break;
 case 'filter':filter=v;break;
 case 'clear':reset();break;
 case 'clearSearch':search='';render();$('find').focus();return;
 case 'star':return change(doc=>{const x=doc.tools.find(x=>x.id===v);x.fav=!x.fav},tool(v).fav?T('已取消星标','Unstarred'):T('已加入星标','Starred'));
 case 'add':return toolForm();
 case 'edit':return toolForm(true);
 case 'import':return importer();
 case 'link':return linkProjects(t);
 case 'memo':return show(T('下次继续','Pick up here'),intro(t)+area('next',T('下次从哪里开始？','What’s next?'),t.next)+greyText(T('个人备忘仅在工具概览展示，不纳入任务和周报。','Shown here only. Excluded from tasks and weekly reports.')),T('保存备忘','Save note'),f=>change((doc,x)=>{x.next=f.next;x.day=today()},T('备忘已更新','Memo updated')));
 case 'note':return logUpdate(t);
 case 'week':return change(doc=>{doc.activity[+v].weekly=!doc.activity[+v].weekly},activity[+v].weekly?T('已移出周报','Removed from report'):T('已纳入对应周报','Included in report'));
 case 'release':return addRelease(t);
 case 'check':return verify(t,+v);
 case 'ship':return handoff(t);
 case 'accept':case 'receipt':return acceptance(+v);
 case 'copy':return copy(v.startsWith('package')?t.releases[+v.slice(7)].pack:({folder:t.path,repo:t.repo,cmd:t.cmd,doc:t.doc})[v]);
 case 'download':return downloadLibrary();
 case 'backups':return backups();
 case 'restore':return restoreLibrary(v);
 default:return;
 }
 render();
}
document.addEventListener('input',ev=>{
 if(ev.target.id!=='find')return;
 search=ev.target.value;
 $('results').innerHTML=results();
 mountLibraryReports();
 document.querySelector('.lib .search .ico').hidden=!search;
});
document.addEventListener('change',ev=>{
 const el=ev.target;
 if(el.id==='scope'){scope=el.value;render();return}
 if(!el.dataset?.reportTool||!onLibraryPage())return;
 const t=tool(el.dataset.reportTool);
 if(!t||!productAliases(t).includes(el.value))return;
 selectedProducts.set(t.id,el.value);
 const slot=el.closest('[data-library-report]');
 slot.innerHTML=reportContent(t);
 slot.querySelector('select')?.focus();
});
document.addEventListener('keydown',ev=>{
 if(tab!==4||dialog.open||reviewing||loading||pendingSave||ev.key!=='Escape')return;
 if(current)openTool();else if($('find'))act('clearSearch');
});
mode=get('library.mode')==='list'?'list':'grid';
return {load,refresh,isReady:()=>ready,view,act,sidebar,hits,appendReport,forProject,backupPanel,storage,
 reportProductName,mountLibraryReports,resetLibraryReports,
 taskTools:()=>ready?tools.map(({id,name,next,links})=>({id,name,next,links})):[],
 home:()=>openTool(),state:()=>({current,section,filter,scope,search}),
 restoreState(s){
  if(!s||!ready)return;
  if(tool(s.current)){current=s.current;section=s.section}
  filter=s.filter;scope=s.scope;search=s.search;
 }};
}
