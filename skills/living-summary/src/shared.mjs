// One summary that many sessions write to, such as a coordinator and its sessions in a project on claude.ai (summary.shared: the project's name).
// No two of them have a disk in common, so the artifact is the only place that all see. Each session works on a copy, and takes in what the others published before it publishes. The platform refuses a publish over a version that is not the live one, so what is put together here is never put over something that it does not have.
// base.json: { log, summary }, the summary as this computer last had it in common with the artifact. log: an id for each time it was published, so that an old copy is known from a new one.
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { readJson, session, writeJson } from './store.mjs'
import { grown } from './history.mjs'
import { putIn } from './turns.mjs'
const stop = m => { throw new Error(m) }

// ---- Whose is what. by, on a turn: the session that made it, as a hash, since what is published names no session.
const me = () => { const id = session(); return id && createHash('sha256').update(id).digest('hex').slice(0, 12) }
export const signed = (s, turn) => s.shared ? { ...turn, by: me() } : turn
export const mine = (s, id) => { const t = s.turns.find(t => t.id === id); return !!t && t.by === me() }
// The turn that is worked on: the latest, and in a shared summary the latest of this session.
export const latest = s => s.shared ? s.turns.findLast(t => t.by === me()) : s.turns.at(-1)
// Whether an issue, a question or a comment is this session's to act on. An issue is whose turn found it, and a comment on a part whose turn last changed that part.
export function ours(s, x) {
  if (!s.shared) return true
  const issue = x.on ? s.issues?.find(i => i.id === x.on.issue) : x; if (issue) return mine(s, issue.turns[0])
  const p = s.parts.find(p => p.id === x.on.part); return !!p && mine(s, p.made || p.turns.at(-1))
}
// Whether a part may be changed in this turn. The page as it was goes by the order of the turns, so a version of another session would vanish from it when it was replaced in a turn that stands before that session's.
export function writable(s, t, dir, was) {
  if (!s.shared) return
  if (baseOf(dir)?.summary.turns.some(x => x.id === t.id)) stop(`The turn "${t.name}" is published, and others may have gone on from there. Begin a new one with: turn "<name>"`)
  const nth = id => s.turns.findIndex(x => x.id === id), made = was && (was.made || was.turns.at(-1)); if (made && nth(made) > nth(t.id) && !mine(s, made)) stop(`Another session changed ${was.id} later than "${t.name}". Change it in your latest turn, without --turn`)
}
// That a turn has said what is left. In a shared summary each turn says it for itself.
export const tell = (s, t) => { if (t !== latest(s)) return; if (s.shared) t.told = true; else s.told = t.id }
export const hasTold = s => { const t = latest(s); return !t || (s.shared ? !!t.told : s.told === t.id) }
// Two sessions may give the same name at the same time, so what is new in a shared summary gets an id that no other has.
export const unique = (s, id) => s.shared ? `${id}-${randomBytes(3).toString('hex')}` : id

// ---- What was last in common with the artifact
const file = dir => path.join(dir, 'base.json'), pages = dir => path.join(dir, 'written.json')
export const baseOf = dir => readJson(file(dir))
export const keepBase = (dir, { log = [], summary }) => writeJson(file(dir), { log, summary })
// Every page that was written since the last time that others' work was taken in: any of them may be the one that was published. written.json: [{ log, summary }].
export const keepWritten = (dir, { log, summary }) => writeJson(pages(dir), [...readJson(pages(dir), []), { log, summary }])
export const forgetWritten = dir => writeJson(pages(dir), [])
export const nextLog = dir => [...(baseOf(dir)?.log || []), randomBytes(4).toString('hex')]
// Which base goes with what was downloaded. A page that was written here and is in there was published, also if nobody said so.
export function commonBase(dir, got) {
  const has = o => !!o?.log?.length && (got.log || []).includes(o.log.at(-1)), base = baseOf(dir)
  const published = readJson(pages(dir), []).findLast(has); if (published) return published.summary
  if (!base) stop('This summary was not published from here, or restored here, yet. First: page, publish, published')
  if (base.log.length && !has(base)) stop('That is an older copy than the one this computer has worked from. Download state.json again, from the version that is live')
  return base.summary
}

// ---- Putting two together
const same = (a, b) => isDeepStrictEqual(a, b), byId = l => new Map((l || []).map(x => [x.id, x])), plain = x => JSON.parse(JSON.stringify(x))
// What is true on one computer only, or is worked out again each time.
const local = ['id', 'at', 'repo', 'session', 'there', 'live', 'project', 'from', 'artifact']
// Field by field: what only one side changed is taken from that side. What both changed differently goes to clash, and is as this session has it.
function fields(b, m, t, clash) {
  const out = { ...t }; for (const k of new Set([...Object.keys(b), ...Object.keys(m)])) { if (same(m[k], b[k]) || same(m[k], t[k])) continue; if (!same(t[k], b[k])) clash(k); if (m[k] === undefined) delete out[k]; else out[k] = m[k] } return out
}
// A list of things with ids, in the order of the others, with what is new here last. both: puts two versions of one together. lost: when one side took away what the other changed: what is kept of it.
function lists(b, m, t, both, lost) {
  const [B, M, T] = [b, m, t].map(byId), out = []
  for (const id of new Set([...T.keys(), ...M.keys()])) {
    const [o, x, y] = [B.get(id), M.get(id), T.get(id)], got = same(x, y) || same(x, o) ? y : same(y, o) ? x : x && y ? both(o || {}, x, y) : lost(x, y); if (got) out.push(got)
  }
  return out
}
// base: as it was when both had the same. here: as this session has it. there: as it was downloaded. Gives { s, notes: [{ id, text, theirs }] }: all of both, and what the agent has to look at.
export function together(base, here, there) {
  const [b, m, t] = [base, here, there].map(plain), notes = [], note = (id, text, theirs) => notes.push({ id, text, theirs })
  const clash = (id, theirs) => { const l = []; return { add: k => l.push(k), say: () => { if (l.length) note(id, `Another session also changed ${id} (${l.join(', ')}). Yours stands. Put in what is missing from theirs`, theirs) } } }
  const joined = (id, o, x, y, more = {}) => { const c = clash(id, y), out = fields({ ...o, ...more.skip }, { ...x, ...more.skip }, { ...y, ...more.skip }, c.add); c.say(); return out }
  // Turns first, since all else names them. Those that are new here come after all that is there, also when they were begun before: what is done in them replaces what is there. Only one that was put in for an earlier time (past) stands at that time.
  t.turns.forEach((x, i) => { x.added ??= i }); const had = byId(b.turns), there_ = byId(t.turns), turns = [...t.turns]
  for (const x of m.turns) {
    if (!there_.has(x.id)) { if (had.has(x.id)) continue; const { added, ...turn } = x, last = turns.at(-1); if (!turn.past && last?.at && !(turn.at > last.at)) turn.at = new Date(Date.parse(last.at) + 1).toISOString(); putIn(turns, turn); continue }
    const old = there_.get(x.id), now = joined(x.id, had.get(x.id) || {}, x, old, { skip: { added: old.added } }); turns[turns.indexOf(old)] = now; if (now.at && now.at !== old.at) putIn(turns, now)
  }
  const order = l => turns.map(t => t.id).filter(id => l.includes(id)), s = { turns }
  // What one side took out for good is out, whatever the other did with it: it may be something that nobody should see.
  const every = o => new Set([...o.parts, ...(o.removed || [])].map(p => p.id)), [inB, inM, inT] = [b, m, t].map(every), purged = id => inB.has(id) && (!inM.has(id) || !inT.has(id)), without = o => ({ parts: o.parts.filter(p => !purged(p.id)), removed: (o.removed || []).filter(p => !purged(p.id)) })
  for (const id of inB) if (purged(id)) { const [x, y, o] = [m, t, b].map(l => l.parts.find(p => p.id === id)); if (inM.has(id) && x && !same(x, o)) note(id, `Another session removed ${id} for good, so what you changed in it is gone. Add it anew only if it may be seen`); if (inT.has(id) && y && !same(y, o)) note(id, `You removed ${id} for good, and another session had changed it. It is gone, with their change`) }
  const [pb, pm, pt] = [b, m, t].map(without), back = new Set()
  s.parts = lists(pb.parts, pm.parts, pt.parts, (o, x, y) => {
    // How it was before is not a clash: their version becomes the one before this one, as if it had been changed here after them.
    const skip = { was: undefined, made: undefined, turns: undefined }, out = { ...joined(x.id, o, x, y, { skip }), made: y.made, was: y.was, turns: order([...x.turns, ...y.turns]) }, forgot = (x.was?.length || 0) < (o.was?.length || 0)
    // A turn that stands before theirs cannot show theirs as the one before, but it is kept all the same.
    const nth = id => turns.findIndex(t => t.id === id), shown = p => Object.fromEntries(['kind', 'title', 'text', 'attachments'].filter(k => p[k] !== undefined).map(k => [k, p[k]])), later = nth(x.made) > nth(y.made), now = later ? grown({ turns }, y, out, x.made) : out; if (!later && !same(shown(out), shown(y))) now.was = [...(y.was || []), { made: y.made, turns: y.turns, ...shown(y) }]
    if (forgot) delete now.was; return plain(now)
  }, (x, y) => {
    if (x) return void note(x.id, `Another session removed ${x.id}, which you changed. It is gone. Add it anew if it still holds`)
    back.add(y.id); note(y.id, `You removed ${y.id}, and another session changed it meanwhile. It is back. Remove it again if it is still not true`, y); return y
  })
  const nth = l => { const n = {}; return l.map(p => ({ id: `${p.id} ${n[p.id] = (n[p.id] || 0) + 1}`, p })) }, unwrap = l => l.map(x => x.p)
  s.removed = unwrap(lists(...[pb, pm, pt].map(o => nth(o.removed)), (o, x, y) => (x.p.was?.length || 0) < (y.p.was?.length || 0) ? x : y, () => undefined)).filter(p => !back.has(p.id)); if (!s.removed.length) delete s.removed
  if (b.issues || m.issues || t.issues) s.issues = lists(b.issues, m.issues, t.issues, (o, x, y) => {
    const fixes = lists(o.suggestions, x.suggestions, y.suggestions, (p, q, r) => joined(q.id, p, q, r), (q, r) => q || r), skip = { suggestions: undefined, turns: undefined }
    const { suggestions, ...out } = joined(x.id, o, x, y, { skip }); return plain({ ...out, turns: order([...x.turns, ...y.turns]), ...(fixes.length && { suggestions: fixes }) })
  }, (x, y) => x ? void note(x.id, `Another session removed the issue ${x.id}, which you changed. It is gone`) : y)
  const rest = o => { const { turns, parts, removed, issues, answers, details, branches, ...r } = o; for (const k of local) delete r[k]; return r }
  const answers = joined('the answers', b.answers || {}, m.answers || {}, t.answers || {}), details = joined('the details', b.details || {}, m.details || {}, t.details || {})
  return { s: { ...joined('the summary', rest(b), rest(m), rest(t)), ...Object.fromEntries(local.filter(k => m[k] !== undefined).map(k => [k, m[k]])), branches: [...new Set([...(t.branches || []), ...(m.branches || [])])], ...s, ...(Object.keys(answers).length && { answers }), details }, notes }
}
