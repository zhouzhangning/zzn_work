// Same JSON contracts as Workspace.java and ToolLibrary.java. Reject malformed
// imports before replacing either of the two independent personal documents.
export const empty = {
  workspace: { version: 2, projects: [], requests: [] },
  library: { format: 'orbit-tools-1', tools: [], deliveries: [], activity: [] }
};

function check(ok) {
  if (!ok) throw new TypeError('Invalid Orbit document');
}
function text(value) {
  check(typeof value === 'string');
  return value;
}
function required(value) { check(text(value).trim().length > 0); }
function id(value) { check(/^[a-z0-9]{1,60}$/.test(text(value))); }
function date(value) {
  check(/^\d{4}-\d\d-\d\d$/.test(text(value)));
  check(new Date(value).toISOString().startsWith(value));
}
function index(n, max) { check(Number.isInteger(n) && n >= 0 && n <= max); }
function array(value) { check(Array.isArray(value)); return value; }
function unique(set, value) { check(!set.has(value)); set.add(value); }

export function validateWorkspace(doc) {
  check(doc.version === 2);
  const ids = new Set();
  function identify(item) {
    id(item.id);
    unique(ids, item.id);
    required(item.name);
  }
  for (const p of array(doc.projects)) {
    identify(p);
    index(p.c, 6);
    text(p.goal);
    text(p.links);
    if ('archived' in p) check(typeof p.archived === 'boolean');
    if ('owner' in p) text(p.owner);
    check(array(p.logs).length > 0);
    let previous = '';
    for (const entry of p.logs) {
      date(entry.d);
      check(entry.d >= previous);
      previous = entry.d;
      index(entry.s, 3);
      for (const field of ['t', 'next', 'node', 'proof']) text(entry[field]);
      for (const field of ['start', 'due']) if (entry[field] !== '') date(entry[field]);
    }
  }
  const projects = new Set(ids);
  for (const r of array(doc.requests)) {
    identify(r);
    text(r.source);
    text(r.notes);
    date(r.d);
    check(r.project === '' || projects.has(r.project));
    index(r.priority, 2);
    index(r.state, 2);
    check(r.state !== 1 || r.project !== '');
  }
}

export function validateLibrary(doc) {
  check(doc.format === 'orbit-tools-1');
  const versions = new Map(), sources = new Set(), uses = new Set();
  for (const t of array(doc.tools)) {
    id(t.id);
    check(!versions.has(t.id));
    const releases = new Map();
    versions.set(t.id, releases);
    required(t.name);
    required(t.desc);
    index(t.type, 4);
    index(t.kind, 5);
    check(typeof t.fav === 'boolean');
    date(t.day);
    for (const field of ['cmd', 'doc', 'next', 'path', 'repo']) text(t[field]);
    if (t.slug !== '') {
      required(t.slug);
      unique(sources, t.slug);
    }
    check(array(t.io).length === 2);
    t.io.forEach(text);
    array(t.stack).forEach(text);
    array(t.links).forEach(id);
    check(new Set(t.links).size === t.links.length);
    for (const r of array(t.releases)) {
      check(/^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,42}$/.test(text(r.v)) && !releases.has(r.v));
      index(r.state, 1);
      releases.set(r.v, r.state);
      date(r.date);
      required(r.why);
      text(r.hash);
      text(r.pack);
      text(r.proof);
      if (r.state) required(r.proof);
    }
    check(t.version === '' || releases.get(t.version) === 1);
  }
  for (const d of array(doc.deliveries)) {
    id(d.pr);
    check(versions.get(d.id)?.get(d.v) === 1);
    date(d.d);
    required(d.who);
    required(d.result);
    index(d.status, 3);
    text(d.proof);
    if (d.status) required(d.proof);
    if (d.status < 2) unique(uses, [d.id, d.pr, d.status].join('/'));
  }
  for (const a of array(doc.activity)) {
    if (a.pr !== '') id(a.pr);
    check(versions.has(a.id) && (a.v === '' || versions.get(a.id).has(a.v)));
    check(typeof a.weekly === 'boolean');
    date(a.d);
    required(a.body);
    check(['note','release','verify','delivery','accept','return'].includes(a.key));
  }
}
