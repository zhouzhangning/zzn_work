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

// The new fields extend v2. A note, a restore, or a published legacy card
// carries the current schedule, never the event that produced it.
export const scheduleFields = ['phase', 'end', 'follow', 'actual', 'reviewer', 'dependency'];
export const eventFields = ['action', 'nodeDone', 'reason'];
const lifecycleFields = [...scheduleFields, ...eventFields];
const milestoneFields = ['node', 'start', 'due'];
const snapshotFields = ['s', ...milestoneFields, ...scheduleFields];
export function hasLifecycle(entry) {
  return lifecycleFields.some((key) => entry[key]);
}

function validateLifecycle(p, l, prior) {
  for (const key of lifecycleFields) {
    if (key in l) check(text(l[key]).length <= 4096);
  }
  for (const key of ['end', 'follow', 'actual', 'nodeDone']) if (l[key]) date(l[key]);
  const { action, phase = '', d, s, start, due, end, follow, actual, nodeDone } = l;
  check(!phase || (phase === 'review' && s === 0) || (phase === 'stopped' && s === 2));
  check(!actual || (s === 2 && actual <= d));
  check(!nodeDone || action === 'review' || action === 'advance');
  if (!action) {
    // Legacy timelines have no actions. After the first managed schedule,
    // plain notes must not erase a deadline or bypass acceptance.
    if (prior && hasLifecycle(prior) && !(p.team && l.restoredFrom)) {
      for (const key of snapshotFields) check((l[key] ?? '') === (prior[key] ?? ''));
    }
    return;
  }
  const first = p.logs[0].start;
  check(!start || !due || due >= start || (prior?.due === due && prior.start === start));
  check(!first || !end || end >= first);
  if (follow && ['create', 'advance', 'delay', 'reopen', 'reject'].includes(action))
    check(follow >= start && follow <= due);
  if (action === 'create') {
    check(!prior && s === 0 && !phase && start && due && end);
    for (const value of [p.owner, p.goal, l.node, l.next]) required(value);
    return;
  }
  check(prior);
  // A plan edit can fill in an old project's missing milestone, but may
  // not replace a commitment without a completion or rescheduling event.
  if (action === 'plan' || action === 'keep') {
    for (const key of milestoneFields) if (prior[key]) check(l[key] === prior[key]);
  }
  if (action === 'plan') {
    check(s === prior.s && s !== 2);
    for (const key of scheduleFields)
      if (key !== 'end') check((l[key] || '') === (prior[key] || ''));
    if (prior.end && end !== prior.end) {
      check(end);
      required(l.reason);
    }
    return;
  }
  required(l.t);
  if (s !== 2) required(l.next);
  if (follow) check(follow >= d);
  if (prior.s === 2) check(action === 'reopen');
  if (prior.phase === 'review') check(['pass', 'reject', 'chase', 'stop'].includes(action));
  if (prior.end && action !== 'reopen') check(end === prior.end);
  if (action === 'pass' || action === 'stop') {
    check(s === 2 && actual && actual >= prior.d);
    check(!start && !due && !l.node && !l.next && !follow && !l.dependency);
    if (action === 'pass') {
      check(prior.phase === 'review' && !phase);
      required(l.reviewer);
    } else check(phase === 'stopped');
    return;
  }
  if (action === 'wait' || action === 'pause' || action === 'chase') {
    check(l.node === prior.node && start === prior.start && due === prior.due && follow >= d);
    if (action === 'chase') {
      check(prior.phase === 'review' && phase === 'review');
      required(l.reviewer);
    } else {
      check(s === (action === 'wait' ? 1 : 3));
      if (action === 'wait') required(l.dependency);
    }
    return;
  }
  check(s === 0 && phase === (action === 'review' ? 'review' : ''));
  if (action === 'keep') {
    required(l.node);
    check(due && (!start || due >= start));
    return;
  }
  check(due >= d);
  if (action === 'delay') {
    check(l.node === prior.node && start === prior.start && prior.due && due > prior.due);
    required(l.reason);
    return;
  }
  check(start === d);
  required(l.node);
  if (action === 'advance' || action === 'review') {
    check(nodeDone && nodeDone <= d && nodeDone >= (prior.start || first || ''));
    if (action === 'review') required(l.reviewer);
  } else if (action === 'reject') check(prior.phase === 'review');
  else check(action === 'reopen' && prior.s === 2 && end >= d);
}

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
    let previous;
    for (const entry of p.logs) {
      date(entry.d);
      check(!previous || entry.d >= previous.d);
      index(entry.s, 3);
      for (const field of ['t', 'next', 'node', 'proof']) text(entry[field]);
      for (const field of ['start', 'due']) if (entry[field] !== '') date(entry[field]);
      validateLifecycle(p, entry, previous);
      previous = entry;
    }
    // Already archived v2 data may predate completion tracking.
    if (p.archived && p.logs.some(hasLifecycle)) check(previous.s === 2);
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
