import { Organization } from './organization.mjs';
import { Reports } from './reports.mjs';
import { DurableObject } from 'cloudflare:workers';
import { empty, validateLibrary, validateWorkspace } from './validate.mjs';
import { TaskStore } from './tasks.mjs';
import { DevRules } from './dev-rules.mjs';

const maxSize = 16 * 1024 * 1024;
const partSize = 1024 * 1024;
const snapshotName = /^orbit-\d{8}-\d{6}-\d{3}-r\d+\.json$/;

function stamp(revision) {
  // Snapshots and daily retention both use Beijing time.
  const local = new Date(Date.now() + 8 * 3600000).toISOString();
  return 'orbit-' + local.slice(0, 23).replace(/[-:]/g, '').replace(/[T.]/g, '-') +
    '-r' + revision + '.json';
}

function state(revision, bytes) {
  const prefix = '{"revision":' + revision + ',"backedUp":true,"workspace":';
  return new Response(new Blob([prefix, bytes, '}']), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

const fail = status => Response.json({ status }, { status });

async function readDocument(request, limit = maxSize) {
  if (Number(request.headers.get('Content-Length')) > limit) return null;
  const chunks = [];
  let size = 0;
  for await (const part of request.body || []) {
    size += part.byteLength;
    if (size > limit) return null;
    chunks.push(part);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

// Workspace and intake share a snapshot and revision. Never round-trip an invisible section.
function projection(doc, mask) {
  const projects=mask[1]!=='0', intake=mask[2]!=='0';
  return {version:2, projects:projects?doc.projects:[],
    requests:!intake?[]:projects?doc.requests:doc.requests.map(r=>({...r,project:''}))};
}
function merge(old, incoming, mask) {
  const visible=projection(old,mask);
  const next={...old};
  for (const [key,slot] of [['projects',1],['requests',2]]) {
    if(mask[slot]==='2') next[key]=incoming[key];
    else if(JSON.stringify(incoming[key])!==JSON.stringify(visible[key])) return null;
  }
  if(mask[1]==='0' && mask[2]==='2') {
    const links=new Map(old.requests.map(r=>[r.id,r.project]));
    if (incoming.requests.some(r=>r.project)) return null;
    next.requests=incoming.requests.map(r=>({...r,project:links.get(r.id)||''}));
  }
  return next;
}
// A verified/recommended version or a delivery is a separate action from editing a tool.
function releases(doc) {
  return JSON.stringify([
    doc.tools.filter(t=>t.version || t.releases.length).map(t=>[t.id,t.version,t.releases]),
    doc.deliveries,doc.activity.filter(a=>a.key!=='note').map(({weekly,...item})=>item)
  ]);
}

// One instance per document. The highest revision is the current document.
// Each successful save and the associated pruning commit in one transaction.
export class OrbitSpace extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS versions (revision INTEGER PRIMARY KEY, file TEXT UNIQUE, size INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS parts (revision INTEGER, part INTEGER, data BLOB NOT NULL, PRIMARY KEY(revision, part))');
  }

  organization(op, args) {
    this.org ??= new Organization(this.ctx, this.env);
    return this.org.execute(op, args);
  }

  reports(op, args) {
    this.inbox ??= new Reports(this.ctx);
    return this.inbox.execute(op, args);
  }

  alarm() {
    this.org ??= new Organization(this.ctx, this.env);
    return this.org.alarm();
  }

  list() {
    return this.sql.exec('SELECT revision, file, size FROM versions ORDER BY revision DESC').toArray();
  }

  read(row) {
    const bytes = new Uint8Array(row.size);
    let offset = 0;
    for (const { data } of this.sql.exec('SELECT data FROM parts WHERE revision = ? ORDER BY part', row.revision)) {
      bytes.set(new Uint8Array(data), offset);
      offset += data.byteLength;
    }
    if (offset !== row.size) throw new Error('Incomplete snapshot');
    return bytes;
  }

  write(revision, bytes) {
    this.sql.exec('INSERT INTO versions VALUES (?, ?, ?)', revision, stamp(revision), bytes.length);
    for (let start = 0; start < bytes.length; start += partSize) {
      this.sql.exec('INSERT INTO parts VALUES (?, ?, ?)', revision, start / partSize,
        bytes.slice(start, start + partSize).buffer);
    }
    const days = new Set();
    for (const [i, row] of this.list().entries()) {
      const day = row.file.slice(6, 14);
      const keepDay = !days.has(day) && days.size < 30;
      days.add(day);
      if (i < 30 || keepDay) continue;
      this.sql.exec('DELETE FROM parts WHERE revision = ?', row.revision);
      this.sql.exec('DELETE FROM versions WHERE revision = ?', row.revision);
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/api/dev-rules') {
      this.rules ??= new DevRules(this);
      return this.rules.fetch(request, readDocument);
    }
    // Cards share the account's project store so publishing a confirmed summary
    // and recording its source can commit together. Their histories stay separate.
    if (url.pathname === '/api/tasks') {
      this.tasks ??= new TaskStore(this, maxSize);
      return this.tasks.fetch(request, url.searchParams, readDocument);
    }
    const library = url.pathname.startsWith('/api/library');
    const kind = library ? 'library' : 'workspace';
    const mask=request.headers.get('X-Orbit-Rights') || '';
    if (!/^[012]{9}[01]{3}$/.test(mask)) return fail(403);
    const partial=!library && (mask[1]!=='2'||mask[2]!=='2');
    const unpack=row=>row?JSON.parse(new TextDecoder().decode(this.read(row))):empty[kind];
    if (request.method === 'GET') {
      if (url.pathname.endsWith('/backups')) {
        return Response.json(this.list().map(({ file, size }) => ({ file, size })));
      }
      const latest = this.list()[0];
      if(partial) return Response.json({revision:latest?.revision||0,backedUp:true,workspace:projection(unpack(latest),mask)});
      return latest ? state(latest.revision, this.read(latest))
        : Response.json({ revision: 0, workspace: empty[kind], backedUp: true });
    }

    const value = request.headers.get('X-Revision');
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) return fail(400);
    let bytes;
    if (request.method === 'PUT') {
      if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') return fail(415);
      bytes = await readDocument(request);
      if (!bytes) return fail(413);
    } else {
      const file = url.searchParams.get('file');
      const row = snapshotName.test(file) && this.list().find(item => item.file === file);
      if (!row) return fail(404);
      bytes = this.read(row);
    }
    let doc;
    try { doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
    catch { return fail(400); }
    // A converted request still has state=1 while its private project id is masked.
    // Validate the complete document only after reattaching that stored id.
    if(partial && mask[1]==='0' && mask[2]==='2') {
      if (doc?.version!==2 || !Array.isArray(doc.projects) || !Array.isArray(doc.requests)
          || doc.requests.some(r=>!r || r.project!=='')) return fail(422);
    } else {
      try { (library ? validateLibrary : validateWorkspace)(doc); }
      catch { return fail(422); }
    }

    // Compare after the last await so concurrent requests cannot both succeed.
    const revision = Number(value);
    const saved = this.ctx.storage.transactionSync(() => {
      const current=this.list()[0];
      if ((current?.revision ?? 0) !== revision) return 409;
      if(library && mask[11]!=='1' && releases(unpack(current))!==releases(doc)) return 403;
      if(partial) {
        doc=merge(unpack(current),doc,mask);
        if (!doc) return 403;
        try { validateWorkspace(doc); } catch { return 422; }
        bytes=new TextEncoder().encode(JSON.stringify(doc));
        if(bytes.length>maxSize) return 413;
      }
      this.write(revision + 1, bytes);
      return 200;
    });
    if(saved!==200) return fail(saved);
    const result = partial
      ? Response.json({revision:revision+1,backedUp:true,workspace:projection(doc,mask)})
      : state(revision + 1, bytes);
    result.headers.set('X-Orbit-Saved', String(revision + 1));
    return result;
  }
}
