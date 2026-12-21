import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { randomUUID } from 'node:crypto';

const src = ['continuity','workspace-tools'].map(file =>
  readFileSync(new URL('../cloud/ui/'+file+'.js',import.meta.url),'utf8')).join('\n');
const ui = (context = {}) => runInNewContext(src +
  '\n({createFormRecovery,mergePersonalChanges,taskMatches,needsLibrary})',context);

test('reconcile independent edits with fresh rows, never silently replace a concurrent edit or deletion', () => {
  const {mergePersonalChanges: merge} = ui();
  const doc = (a,b) => ({version:2,projects:[{id:'a',name:a},{id:'b',name:b}],requests:[]});
  const base = doc('A','B'), local = doc('C','B'), remote = doc('A','D');
  remote.requests.push({id:'r',name:'request'});
  const result = merge(base,local,remote);
  assert.deepEqual(structuredClone(result.projects),doc('C','D').projects);
  assert.deepEqual(structuredClone(result.requests),remote.requests);
  assert.equal(merge(base,local,doc('E','B')),null);
  assert.equal(merge(base,local,{...remote,projects:[]}),null);
  assert.equal(merge(base,{...local,projects:[]},remote),null);
  local.projects.unshift({id:'new'});
  assert.equal(merge(base,local,local).projects.length,3);
  assert.equal(merge(base,local,remote).projects.length,3);
  assert.equal(remote.projects[0].name,'A');
});

function formFixture() {
  const stored = new Map(), listeners = {};
  const form = {data:{t:''},addEventListener:(event,fn)=>listeners[event]=fn};
  const context = {
    actor:'u1', crypto:{randomUUID}, window:{addEventListener(){}}, dialog:{open:true},
    $:name=>name==='f'?form:null, mine:()=>true, FormData:class {
      constructor(f) { return Object.entries(f.data); }
    },
    sessionStorage:{setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k),getItem:k=>stored.get(k)},
    setTimeout(){}, clearTimeout(){}, confirm:()=>false, L:t=>t, loading:false, storageError:false,
    reviewing:false,
  };
  const recovery=ui(context).createFormRecovery();
  recovery.watch('log','tp1');
  form.data.t = 'user input';
  listeners.input();
  return {recovery,stored,form,context};
}

test('one operation ID per append intent, including a retry after a revision advance', () => {
  const {recovery:r,form} = formFixture();
  const body = {kind:'log',pid:'tp1',rev:1,log:{t:'user input'}};
  const pending = r.requestId(body);
  assert.equal(r.requestId({...body,rev:2}),pending);
  assert.notEqual(r.requestId({...body,log:{t:'edited'}}),pending);
  const created = r.newId(true);
  assert.equal(r.newId(true),created);
  r.clear();
  form.data.t='';
  r.watch('log','tp1');
  form.data.t='user input';
  assert.notEqual(r.requestId(body),pending);
  assert.notEqual(r.newId(true),created);
});

test('protect unsaved input, retain for reauthentication, clear on account change or sign-out', () => {
  const {recovery:r,stored,context} = formFixture();
  assert.equal(r.dismiss(),false);
  r.prepareExit(true);
  assert.equal(JSON.parse(stored.get('orbit.form.v1')).fields.t,'user input');
  context.dialog.open=false;
  context.actor='u2';
  r.resume();
  assert.equal(stored.size,0);
  const fresh = formFixture();
  fresh.recovery.prepareExit(false);
  assert.equal(fresh.stored.size,0);
});

test('due filters exclude archived and finished tasks, include the whole calendar week', () => {
  const {taskMatches} = ui({
    last:p=>p, active:p=>p.s<2, today:()=> '2026-12-23', mon:()=> '2026-12-21',
    add:(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10),
  });
  const row = {due:'2026-12-23',s:0};
  assert.ok(taskMatches(row,'today'));
  assert.ok(taskMatches({...row,due:'2026-12-22'},'overdue'));
  assert.ok(taskMatches({...row,due:'2026-12-21'},'week'));
  assert.ok(taskMatches({...row,due:'2026-12-27'},'week'));
  assert.equal(taskMatches({...row,due:'2026-12-28'},'week'),false);
  assert.ok(taskMatches({...row,due:'2026-12-28'},'due'));
  assert.equal(taskMatches({...row,s:2},'today'),false);
  assert.equal(taskMatches({...row,archived:true},'today'),false);
  assert.equal(taskMatches({...row,due:''},'overdue'),false);
  assert.ok(taskMatches({...row,archived:true},'archived'));
});

test('warn for unreadable library, distinguish an empty library, omit personal contributions for team scope', () => {
  const ctx = {mine:()=>true,scope:1,canUse:()=>true,libUI:{isReady:()=>false}};
  const {needsLibrary} = ui(ctx);
  assert.equal(needsLibrary(),true);
  ctx.scope=2;
  assert.equal(needsLibrary(),false);
  ctx.scope=0;
  ctx.libUI.isReady=()=>true;
  assert.equal(needsLibrary(),false);
  ctx.libUI.isReady=ctx.canUse=()=>false;
  assert.equal(needsLibrary(),false);
});
