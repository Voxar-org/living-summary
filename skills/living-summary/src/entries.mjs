// A shared summary as a list of entries. Each session only adds its own, and nobody writes the whole. The page and the command both put them together with fold(), so this file runs in a browser too.
// An entry: { v, key, session, n, at, after, changes }. session is a hash (shared.mjs), so what is published names no chat.
//   key: "<session>-<n>", the document's id. n: 1, 2, 3 ... within the session. at: when it was sent, ISO time by the session's own clock.
//   after: { <session>: <the last n of it that this one had taken in> }. It says what the writer knew, so two entries where neither knew the other were made at once. A session is left out when another entry that is named knew it already: else every entry would name every session there ever was.
// A change: { on: one of FIELDS, id, set: { field: value }, unset: [field], add: [turn], turn }, or { on: 'part', id, gone: true, turn }, or { on: 'part', id, forget: 'all'|'earlier' }.
import { asAdded } from './turns.mjs'
export const VERSION = 1
// What each thing may have. Anything else in an entry is not taken in: an entry may come from somebody else's session.
export const FIELDS = {
  summary: ['id', 'title', 'short', 'shared', 'artifact'],
  // One line of what stands at the top, by its name.
  detail: ['value'],
  // by: whose turn it is, 'none' for one from before it was kept. past: put in for an earlier time.
  turn: ['name', 'at', 'href', 'by', 'told', 'past'],
  // looked: somebody saw that its steps still hold (manual.mjs). It changes nothing of the part.
  part: ['kind', 'title', 'text', 'attachments', 'tags', 'replaces', 'project', 'looked'],
  issue: ['title', 'text', 'attachments', 'tags', 'asks', 'fixed', 'said', 'explained', 'suggestions', 'replaces', 'project'],
  answer: ['text', 'turn', 'at', 'short', 'explained'],
  // Only what the reader chose in the chat. What they press on the page is in the collection choices.
  choice: ['choice', 'at', 'said', 'fix'],
  // asset: its upload, and sum: the SHA-256 of the file. Or filed: it lies in img/ in the artifact's own files.
  picture: ['asset', 'sum', 'filed'],
}
// What the page shows as it was in earlier turns. The other fields have no history.
const SHOWN = ['kind', 'title', 'text', 'attachments']
// Bytes of one document at most. The database takes 256 KiB.
export const MOST = 250 * 1024
const same = (a, b) => a === b || canon(a) === canon(b)
// The database gives an object back with its keys in another order, so two are compared with their keys sorted.
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x)
const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x), text = (x, most) => typeof x === 'string' && x.length <= most
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:~[a-z0-9]+)*$/, SESSION = /^[a-z0-9]{4,32}$/, NAMES = { summary: /^summary$/, turn: ID, part: ID, issue: ID, detail: /^[^\n]{1,100}$/, answer: /^[a-z0-9-]+\.[a-z0-9-]+$/, choice: /^[a-z0-9-]+\.[a-z0-9-]+$/, picture: /^\w+\.jpg$/ }
// A time that somebody gave may be without its milliseconds.
const timed = at => typeof at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(at) && !isNaN(Date.parse(at))
const turnsIn = l => Array.isArray(l) && l.every(t => text(t, 200) && ID.test(t))
// Values that the page writes into an address, a class or an attribute, or that the tool compares: each has one form.
const FORMS = { value: v => [v].flat().every(x => text(x, 20000)), shared: v => text(v, 60), artifact: v => text(v, 300) && v.startsWith('https://claude.ai/'), by: v => v === 'none' || (text(v, 32) && SESSION.test(v)), told: v => v === true, past: v => v === true, filed: v => v === true, sum: v => /^[0-9a-f]{64}$/.test(v), said: v => text(v, 20000), choice: v => [null, 'next', 'later', 'no', 'explain', 'skip'].includes(v), fix: v => text(v, 200) && ID.test(v), asset: v => typeof v === 'string' && /^[\w-]{8,80}$/.test(v), href: v => text(v, 500) && v.startsWith('https://'), id: v => text(v, 200) && ID.test(v), fixed: v => text(v, 200) && ID.test(v), title: v => text(v, 2000), name: v => text(v, 500), short: v => text(v, 2000), text: v => text(v, 60000), at: timed, attachments: Array.isArray, looked: v => isObject(v) && text(v.of, 64) && Array.isArray(v.saw) && v.saw.every(h => text(h, 64)), tags: v => Array.isArray(v) && v.every(t => text(t, 100)), kind: v => ['new', 'changed', 'removed', 'now', 'tested'].includes(v), asks: v => typeof v === 'boolean', explained: timed,
  suggestions: v => Array.isArray(v) && v.every(f => isObject(f) && text(f.id, 200) && ID.test(f.id) && text(f.title, 2000) && text(f.text ?? '', 60000)) }
function goodChange(c) {
  if (!isObject(c) || !Object.hasOwn(FIELDS, c.on) || !text(c.id, 300) || !NAMES[c.on].test(c.id)) return false
  if (c.turn !== undefined && !(text(c.turn, 200) && ID.test(c.turn))) return false
  if (c.set !== undefined && !(isObject(c.set) && Object.entries(c.set).every(([k, v]) => FIELDS[c.on].includes(k) && (!FORMS[k] || FORMS[k](v))))) return false
  return (c.unset === undefined || (Array.isArray(c.unset) && c.unset.every(k => FIELDS[c.on].includes(k)))) && (c.add === undefined || turnsIn(c.add)) && (c.forget === undefined || c.forget === 'all' || c.forget === 'earlier')
}
export const goodEntry = e => isObject(e) && e.v === VERSION && text(e.session, 32) && SESSION.test(e.session) && Number.isInteger(e.n) && e.n > 0 && e.key === keyOf(e.session, e.n) && timed(e.at) && isObject(e.after) && Object.entries(e.after).every(([s, n]) => SESSION.test(s) && Number.isInteger(n) && n > 0) && Array.isArray(e.changes)
export const keyOf = (session, n) => `${session}-${String(n).padStart(6, '0')}`

// Whether an entry was made by somebody who knew the other one.
const knew = (e, o) => e.session === o.session ? o.n < e.n : (e.knows[o.session] || 0) >= o.n
const merge = (to, from) => { for (const s in from) if (!(to[s] >= from[s])) to[s] = from[s]; return to }
// The order that everybody puts them in: never before one that it knew, and else by time, then by key. So a session whose clock is wrong cannot put its answer before what it answers.
export function inOrder(entries) {
  const by = new Map(entries.map(e => [e.key, e])), last = {}, place = new Map(); for (const e of entries) (last[e.session] ||= []).push(e); for (const l of Object.values(last)) l.sort((a, b) => a.n - b.n)
  // The last one of a session up to n that is here.
  const upTo = (s, n) => { const l = last[s] || []; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; l[m].n <= n ? a = m + 1 : b = m } return l[a - 1] }
  const needs = e => [upTo(e.session, e.n - 1), ...Object.entries(e.after).filter(([s]) => s !== e.session).map(([s, n]) => upTo(s, n))].filter(Boolean)
  for (const first of entries) for (const stack = [[first, null]]; stack.length;) {
    const top = stack.at(-1), [e] = top; if (place.get(e.key)?.time) { stack.pop(); continue }
    if (!top[1]) { top[1] = needs(e); place.set(e.key, {}); const open = top[1].filter(o => !place.has(o.key)); if (open.length) { stack.push(...open.map(o => [o, null])); continue } }
    // One that is still open here is in a ring, which only a made-up entry can be. It counts for nothing.
    const done = top[1].map(o => place.get(o.key)).filter(p => p?.time), knows = Object.assign(Object.create(null), e.after); for (const o of top[1]) if (place.get(o.key)?.time) { merge(knows, place.get(o.key).knows); merge(knows, { [o.session]: o.n }) } let time = Date.parse(e.at), depth = 0
    for (const p of done) time = Math.max(time, p.time); for (const p of done) if (p.time === time) depth = Math.max(depth, p.depth + 1)
    place.set(e.key, { time, depth, knows }); stack.pop()
  }
  return [...by.values()].map(e => ({ ...e, knows: place.get(e.key).knows })).sort((a, b) => { const p = place.get(a.key), q = place.get(b.key); return p.time - q.time || p.depth - q.depth || (a.key < b.key ? -1 : 1) })
}

// Puts the entries together: { summary, choices, pictures: { name: { asset, sum } or { filed } }, clock: { session: n }, heads: the same for only those that the next entry has to name, again, bad: [key], missing: [key] }. again: the entries that still have what was removed for good, without it, to be written over: hiding it on the page is not enough for what must not be seen at all. Entries in any order, also twice, give the same.
export function fold(list) {
  const bad = [], seen = new Map(); for (const e of list) goodEntry(e) ? seen.set(e.key, e) : bad.push(String(e?.key).slice(0, 80))
  const entries = inOrder([...seen.values()]), clock = {}, missing = []
  for (const e of entries) clock[e.session] = Math.max(clock[e.session] || 0, e.n)
  // What the next entry has to name: the last of each session that no other last one knew.
  const ends = entries.filter(e => e.n === clock[e.session]), heads = Object.fromEntries(ends.filter(e => !ends.some(o => o !== e && knew(o, e))).map(e => [e.session, e.n]))
  for (const [s, n] of Object.entries(clock)) for (let i = 1; i < n; i++) if (!seen.has(keyOf(s, i))) missing.push(keyOf(s, i))
  const all = Object.fromEntries(Object.keys(FIELDS).map(k => [k, new Map()])), turns = []
  // Two sessions may make a thing with the same id without knowing of each other. The later one gets another id, for all who did not know of the first.
  const find = (e, on, id) => {
    let x = all[on].get(id); if (!x || ['summary', 'detail', 'answer', 'choice', 'picture'].includes(on)) return { x, id }
    if (x.by.session !== e.session && !knew(e, x.by)) { const other = `${id}~${e.session}`; return { x: all[on].get(other), id: other, twin: true } }
    // A session's own, which got another id, as long as it writes the old one without having seen the other.
    return { x, id }
  }
  // A turn that goes on after others have come. Where a part was changed by a later turn meanwhile, it goes on as a turn of its own, at the end, so that the page as it was after each turn stays right.
  const latest = new Map(), place = id => turns.indexOf(id), turnOf = (e, id) => { if (id === undefined) return undefined; const f = find(e, 'turn', id), real = f.x ? f.id : null; return real && (latest.get(real.replace(/~more\w+$/, '')) || real) }
  const goesOn = (e, id) => { const root = id.replace(/~more\w+$/, ''), x = all.turn.get(root); let k = 2; while (all.turn.has(`${root}~more${k}`)) k++; const more = `${root}~more${k}`; all.turn.set(more, { ...x, by: e, added: all.turn.size, more: true, set: { ...x.set, at: e.at } }); turns.push(more); latest.set(root, more); return more }
  // In the order that they were sent, except one that was put in for an earlier time, which stands at that time.
  const putTurn = (id, x) => { const i = place(id), at = k => all.turn.get(k).set.at, mine = x.set.at; if (i >= 0) { if (turns.every((t, k) => !at(t) || (k < i ? at(t) <= mine : at(t) >= mine))) return; turns.splice(i, 1) } const next = x.set.past || i >= 0 ? turns.findIndex(t => at(t) > mine) : -1; turns.splice(next < 0 ? turns.length : next, 0, id) }
  // Suggested by two at once: all of them stand.
  const allOf = (a, b) => [...new Map([...a, ...b].map(f => [f.id, f])).values()].map(f => a.some(o => o.id === f.id && o.withdrawn) ? { ...f, withdrawn: true } : f)
  const shownOf = x => Object.fromEntries(SHOWN.filter(k => x.set[k] !== undefined).map(k => [k, x.set[k]]))
  for (const e of entries) {
    for (const c of e.changes) {
      if (!goodChange(c)) { bad.push(e.key); continue }
      const f = find(e, c.on, c.id); let { x } = f; const { id } = f
      if (c.on === 'turn') { if (!x) { if (!c.set) continue; x = { by: e, set: {}, added: all.turn.size }; all.turn.set(id, x); Object.assign(x.set, c.set); putTurn(id, x); continue } const was = x.set.at; Object.assign(x.set, c.set); if (x.set.at !== was) putTurn(id, x); for (const [k, more] of all.turn) if (more.more && k.startsWith(id + '~more')) for (const f of ['name', 'told']) if (c.set?.[f]) more.set[f] = c.set[f]; continue }
      if (c.forget) { if (!x && c.forget === 'all') all[c.on].set(id, { by: e, set: {}, last: {}, in: {}, turns: [], was: [], clash: [], has: [], forgotten: true }); if (x) { x.was = []; x.clash = []; if (c.forget === 'all') { x.forgotten = true; x.set = {}; x.gone = null } else x.early = { by: e, has: x.has.length, now: { ...x.set } } } continue }
      if (!x) { if (c.gone || !c.set) continue; x = { by: e, set: {}, last: {}, in: {}, turns: [], was: [], clash: [], has: [], made: null, gone: null, at: null }; all[c.on].set(id, x) }
      if (c.set || c.unset) x.has.push([e.key, c])
      // What was removed for good never comes back from a session that has an old copy.
      if (x.forgotten) continue
      // A look is no change: it never brings back what was removed, is no reason to keep it, and two of them do not clash.
      if (c.on === 'part' && !c.gone && !c.add && [...Object.keys(c.set || {}), ...(c.unset || [])].every(k => k === 'looked')) { if (!x.gone && c.set) x.set.looked = c.set.looked; continue }
      let turn = turnOf(e, c.turn)
      if (c.gone) {
        // Somebody changed it meanwhile, so it stays, and the page says that it was to go.
        const later = Object.values(x.last).find(o => o.session !== e.session && !knew(e, o)); if (later) { x.clash.push({ field: 'gone', by: e, in: turn, over: later }); continue }
        x.gone = { turn, by: e }; continue
      }
      if (x.gone) { if (!knew(e, x.gone.by) && x.gone.by.session !== e.session) x.clash.push({ field: 'gone', by: x.gone.by, in: x.gone.turn, over: e }); x.gone = null }
      const next = { ...x.set, ...c.set }; if (c.on === 'issue' && c.set?.fixed) next.fixed = turnOf(e, c.set.fixed) || c.set.fixed; for (const k of c.unset || []) delete next[k]
      const touched = [...Object.keys(c.set || {}), ...(c.unset || [])], steps = c.on === 'part' && SHOWN.some(k => !same(next[k], x.set[k]))
      if (steps && turn) {
        if (x.made && place(turn) < place(x.made)) turn = x.by === e || x.lastBy === e ? x.made : goesOn(e, turn)
        if (x.made && turn !== x.made) x.was.push({ made: x.made, turns: [...x.turns], ...shownOf(x) }); x.made = turn; x.lastBy = e
      }
      for (const k of touched) {
        const o = x.last[k]
        // Two at once changed the same field to different things: the later one stands, and the other is kept to be shown.
        if (o && o.session !== e.session && !knew(e, o) && !same(x.set[k], next[k])) { if (k === 'suggestions' && x.set[k] && next[k]) next[k] = allOf(x.set[k], next[k]); else x.clash.push({ field: k, value: x.set[k], by: o, in: x.in[k], over: e }) }
        // Whoever knew both and wrote it again has settled it.
        x.clash = x.clash.filter(d => (d.field !== k && d.field !== 'gone') || d.over === e || !(knew(e, d.by) && knew(e, d.over)))
        x.last[k] = e; x.in[k] = turn
      }
      x.set = next
      // What was sent together with forgetting what was before is how it is now, also when it took several entries.
      if (x.early && x.early.by.session === e.session && x.early.by.at === e.at) x.early.now = { ...next }
      for (const t of [...(c.add || []).map(t => turnOf(e, t)), turn]) if (t && !x.turns.includes(t)) x.turns.push(t)
    }
  }
  // By what each change was taken for, since two parts can have the same id in the entries. A change that has nothing left to take out stays as it is, so this comes to an end.
  const instead = new Map(), put = (key, c, to) => { if (!same(c, to)) instead.set(key, (instead.get(key) || new Map()).set(c, to)) }
  for (const on of ['part', 'issue']) for (const x of all[on].values()) if (x.forgotten) for (const [key, c] of x.has) put(key, c, { on, id: c.id, forget: 'all' }); else if (x.early) for (const [key, c] of x.has.slice(0, x.early.has)) { const { now } = x.early; put(key, c, { ...c, ...(c.set && { set: Object.fromEntries(Object.keys(c.set).filter(k => now[k] !== undefined).map(k => [k, now[k]])) }) }) }
  const again = [...instead].map(([key, by]) => { const e = seen.get(key); return { ...e, changes: e.changes.map(c => by.get(c) || c) } })
  const clashes = x => x.clash.length ? { clash: x.clash.map(d => ({ field: d.field, ...(d.value !== undefined && { value: d.value }), in: all.turn.get(d.in)?.set.name || '', at: d.by.at })) } : {}
  const inTurns = l => [...l].sort((a, b) => place(a) - place(b)), listed = on => [...all[on]].filter(([, x]) => !x.forgotten)
  const part = ([id, x]) => ({ ...x.set, id, turns: inTurns(x.turns), ...(x.made && { made: x.made }), ...(x.was.length && { was: x.was }), ...(x.gone?.turn && { gone: x.gone.turn }), ...clashes(x) })
  const top = all.summary.get('summary')?.set || {}, details = Object.fromEntries(listed('detail').filter(([, x]) => x.set.value !== undefined).map(([k, x]) => [k, x.set.value])), removed = listed('part').filter(([, x]) => x.gone?.turn).map(part)
  return { summary: { id: 'shared', title: '', ...top, details, turns: turns.map(id => { const { set: { by, ...set }, added } = all.turn.get(id); return { id, ...set, ...(by && by !== 'none' && { by }), added } }), parts: listed('part').filter(([, x]) => !x.gone).map(part), ...(removed.length && { removed }), issues: listed('issue').map(([id, x]) => ({ ...x.set, id, turns: inTurns(x.turns), ...clashes(x) })), answers: Object.fromEntries(listed('answer').map(([id, x]) => [id, x.set])) }, choices: Object.fromEntries(listed('choice').map(([id, x]) => [id, x.set])), pictures: Object.fromEntries(listed('picture').map(([id, x]) => [id, x.set])), clock, heads, again, bad: [...new Set(bad)], missing }
}

// ---- What a session changed since it last took the entries in: only the fields that differ, as changes.
const differ = (on, was, now) => { const set = {}, unset = []; for (const k of FIELDS[on]) { if (now[k] === undefined) { if (was[k] !== undefined) unset.push(k) } else if (!same(was[k], now[k])) set[k] = now[k] } return { ...(Object.keys(set).length && { set }), ...(unset.length && { unset }) } }
const root = t => t?.replace(/~more\w+$/, ''), some = c => c.set || c.unset || c.add
export function changesOf(base, now) {
  const out = [], by = l => new Map((l || []).map(x => [x.id, x])), push = (c, more) => { if (some(more)) out.push({ ...c, ...more }) }
  push({ on: 'summary', id: 'summary' }, differ('summary', base, now))
  for (const [k, value] of Object.entries(now.details || {})) push({ on: 'detail', id: k }, differ('detail', { value: base.details?.[k] }, { value }))
  // As they were put in. One that does not stand last then was put in for an earlier time.
  const turns = by(base.turns), stands = now.turns.map(t => t.id), sent = base.turns.map(t => t.id)
  for (const t of asAdded(now.turns)) { const o = turns.get(t.id), early = !o && sent.some(x => stands.indexOf(x) > stands.indexOf(t.id)); push({ on: 'turn', id: root(t.id) }, differ('turn', o ? { by: 'none', ...o } : {}, { ...t, by: t.by || 'none', ...(early && t.at && { past: true }) })); if (!o) sent.push(t.id) }
  const parts = by([...base.parts, ...(base.removed || [])]), here = by([...now.parts, ...(now.removed || [])])
  for (const [id, p] of here) {
    const o = parts.get(id), had = o ? [...(o.was || []), o] : []; let steps = [...(p.was || []), p]
    // It was forgotten also when the change that would have made it an earlier one was never sent.
    if (o && !p.was?.length && (o.was?.length || (o.made && p.made && p.made !== o.made))) { out.push({ on: 'part', id, forget: 'earlier' }); had.splice(0, had.length - 1) }
    // How it was at the end of each turn that this session has had since. The one that stood last may have been changed further.
    let prev = had.at(-1) || {}
    steps = had.length ? steps.slice(had.length - 1) : steps
    for (const [i, s] of steps.entries()) { const it = i === steps.length - 1 ? p : { ...p, turns: s.turns, ...Object.fromEntries(SHOWN.map(k => [k, s[k]])) }, d = differ('part', prev, it), add = (s.turns || []).filter(t => !(prev.turns || []).includes(t)); const { looked, ...set } = d.set || {}; push({ on: 'part', id, turn: root(s.made || s.turns?.at(-1)) }, { ...(Object.keys(set).length && { set }), ...(d.unset && { unset: d.unset }), ...(add.length && { add: add.map(root) }) }); if (looked) push({ on: 'part', id }, { set: { looked } }); prev = it }
    if (p.gone && !o?.gone) out.push({ on: 'part', id, gone: true, turn: root(p.gone) })
  }
  // Two sessions had it differently, and this one has said which stands, also when that is what stood.
  for (const [on, l, was] of [['part', here, parts], ['issue', by(now.issues), by(base.issues)]]) for (const [id, x] of l) { const open = new Set((x.clash || []).map(c => c.field)), set = {}; for (const { field } of was.get(id)?.clash || []) if (!open.has(field)) { const k = field === 'gone' ? 'title' : field; if (x[k] !== undefined) set[k] = x[k] } push({ on, id }, Object.keys(set).length ? { set } : {}) }
  for (const id of parts.keys()) if (!here.has(id)) out.push({ on: 'part', id, forget: 'all' })
  const issues = by(base.issues); for (const i of now.issues || []) { const o = issues.get(i.id) || {}, add = (i.turns || []).filter(t => !(o.turns || []).includes(t)); push({ on: 'issue', id: i.id, ...(add.length && { turn: root(add.at(-1)) }) }, { ...differ('issue', o, i), ...(add.length && { add: add.map(root) }) }) }
  const left = by(now.issues); for (const id of issues.keys()) if (!left.has(id)) out.push({ on: 'issue', id, forget: 'all' })
  for (const [id, a] of Object.entries(now.answers || {})) push({ on: 'answer', id }, differ('answer', base.answers?.[id] || {}, a))
  return out
}
// The entries that carry the changes, as few as they fit in.
export function entriesOf({ session, clock, heads = clock, changes, at = new Date().toISOString() }) {
  const size = x => new TextEncoder().encode(JSON.stringify(x)).length, groups = [[]]; let full = 1000
  // What nobody would take in is never sent: it would be missing on the page, and nobody would know.
  const odd = changes.find(c => !goodChange(c)); if (odd) throw new Error(`The ${odd.on} "${odd.id}" has something that a shared summary does not take: ${Object.entries(odd.set || {}).filter(([k, v]) => !goodChange({ on: odd.on, id: odd.id, set: { [k]: v } })).map(([k, v]) => `${k} ${JSON.stringify(v)?.slice(0, 100)}`).join(', ') || 'its name'}`)
  for (const c of changes) { const s = size(c) + 1; if (s + 1000 > MOST) throw new Error(`"${c.id}" takes ${Math.round(s / 1024)} KB, and an entry has room for ${Math.round(MOST / 1024)} KB. Split it into several parts`); if (full + s > MOST) { groups.push([]); full = 1000 } groups.at(-1).push(c); full += s }
  const mine = clock[session] || 0, { [session]: _, ...after } = heads; return groups.filter(g => g.length).map((changes, i) => ({ v: VERSION, key: keyOf(session, mine + 1 + i), session, n: mine + 1 + i, at, after, changes }))
}
