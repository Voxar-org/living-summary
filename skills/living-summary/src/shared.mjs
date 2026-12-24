// One summary that many sessions write to, such as a coordinator and its sessions in a project on claude.ai (summary.shared: the project's name).
// It is kept as entries in the database of its artifact, and the page there puts them together (entries.mjs, shell.js). Each session works on a copy, as on a summary of its own, and sends what it changed as new entries. It never writes in another's, so none waits for another.
// entries.json: { list, versions }: the entries that this copy was made from, and the version of each document. to-send.json: { list, again, drop }: what is being written. assets.json: { <picture>: { asset, sum } }, those that were uploaded.
import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { readJson, session, writeJson } from './store.mjs'
import { changesOf, entriesOf, fold, goodEntry } from './entries.mjs'
import { read as chosen, save, valid } from './issues.mjs'
import { pictures } from './pictures.mjs'
const stop = m => { throw new Error(m) }

// ---- Whose is what. by, on a turn: the session that made it, as a hash, since what is published names no session.
export const me = () => { const id = session(); return id && createHash('sha256').update(id).digest('hex').slice(0, 12) }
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
export function writable(s, t, was) {
  if (!s.shared) return
  const nth = id => s.turns.findIndex(x => x.id === id), made = was && (was.made || was.turns.at(-1)); if (made && nth(made) > nth(t.id) && !mine(s, made)) stop(`Another session changed ${was.id} later than "${t.name}". Begin a new turn: turn "<name>"`)
}
// What two sessions had differently at the same time is settled when one of them, or another, says again how it is.
export const settle = (x, given) => { if (x.clash) { x.clash = x.clash.filter(c => c.field !== 'gone' && given[c.field] === undefined); if (!x.clash.length) delete x.clash } }
// That a turn has said what is left. In a shared summary each turn says it for itself.
export const tell = (s, t) => { if (t !== latest(s)) return; if (s.shared) t.told = true; else s.told = t.id }
export const hasTold = s => { const t = latest(s); return !t || (s.shared ? !!t.told : s.told === t.id) }
// Two sessions may give the same name at the same time, so what is new in a shared summary gets an id that no other has.
export const unique = (s, id) => s.shared ? `${id}-${randomBytes(3).toString('hex')}` : id

// ---- The entries that this copy was made from
// The document that the very first entries are written with, in one go. A second session that thinks it is first is refused, since the database takes no document that is there already.
export const FIRST = 'first'
const file = dir => path.join(dir, 'entries.json'), box = dir => path.join(dir, 'to-send.json'), assets = dir => path.join(dir, 'assets.json'), sum = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const store = dir => readJson(file(dir), { list: [], versions: {} }), going = dir => readJson(box(dir)), empty = { title: '', details: {}, turns: [], parts: [], issues: [], answers: {} }
// What is being written counts as there: it was made from this copy, and is never made again.
const known = dir => { const o = going(dir), l = new Map([...store(dir).list, ...(o?.list || []), ...(o?.again || [])].map(e => [e.key, e])); return [...l.values()] }
export const hasEntries = dir => fs.existsSync(file(dir))
export const begin = dir => writeJson(file(dir), { list: [], versions: {} })
// Before the entries there was one file with all of it, state.json (0.6.0). base.json was what this computer had in common with it.
const baseOf = dir => hasEntries(dir) ? fold(known(dir)) : { summary: { ...empty, ...(readJson(path.join(dir, 'base.json')) || readJson(path.join(dir, 'state.json')))?.summary }, choices: {}, clock: {}, heads: {}, pictures: {} }
const plain = x => JSON.parse(JSON.stringify(x))
// What this session changed and has not sent.
export function unsent(s, dir, base = baseOf(dir)) {
  const said = Object.entries(chosen(dir)).filter(([k, c]) => c.said && !(base.choices[k]?.at >= c.at)).map(([id, { choice, at, said, fix }]) => ({ on: 'choice', id, set: { choice, at, said, ...(fix && { fix }) }, ...(base.choices[id]?.fix && !fix && { unset: ['fix'] }) }))
  return [...changesOf({ ...empty, ...base.summary }, plain(s)), ...said]
}
// Takes in entries: [{ data, version }], as the database gave them, and gives { s, fresh, clashes, missing, bad }. What this session has not sent stays, on top of what others did.
// What was being written is in these or was refused, and then it is made anew from what is there now, by the next send. Taken from a file that was read too early, it is refused once more, and in the next one.
export function takeEntries(s, dir, docs) {
  // Another session was the first to move it here, so what this one was going to send was not written.
  const good = docs.filter(d => goodEntry(d.data)), waits = going(dir); if (waits?.first && good.length && !good.some(d => waits.list.some(e => e.key === d.data.key))) for (const f of [box, file]) fs.rmSync(f(dir), { force: true })
  // Its own entries were made here, so what they say is no news.
  const first = !hasEntries(dir), { list, versions } = store(dir), all = new Map(list.map(e => [e.key, e])), base = first ? baseOf(dir) : fold([...new Map([...good.filter(d => d.data.session === me()).map(d => d.data), ...list].map(e => [e.key, e])).values()]), mine = s ? unsent(s, dir, base) : [], had = new Set([...all.keys(), ...good.filter(d => d.data.session === me()).map(d => d.data.key)]), bad = docs.filter(d => !goodEntry(d.data) && d.id !== FIRST).length
  for (const { data: e, version } of good) if (!(versions[e.key] > version)) { all.set(e.key, e); if (version) versions[e.key] = version }
  const both = [...all.values()], o = { list: both, versions }, now = fold(both)
  // One that has what was removed for good, and was not read just now, may have been written over by the session that removed it.
  const read = new Set(good.map(d => d.data.key)); for (const e of now.again) if (!read.has(e.key)) delete versions[e.key]
  // A copy from before the entries knew what was moved, and nothing after it.
  const start = [...both].sort((a, b) => a.at < b.at ? -1 : 1).filter((e, i, l) => e.at === l[0].at && e.session === l[0].session), heads = first ? Object.fromEntries(start.map(e => [e.session, start.length])) : base.heads
  const f = mine.length ? fold([...both, ...entriesOf({ session: me() || 'here', clock: now.clock, heads, changes: mine })]) : now
  if (!f.summary.turns.length) stop('There is nothing in these entries that can be shown'); const { turns, parts, removed, issues, answers, details, ...own } = s || {}
  const keep = () => { writeJson(file(dir), o); fs.rmSync(box(dir), { force: true }); const said = Object.entries(now.choices).filter(([k, c]) => valid(k, c)); if (said.length) save(dir, said) }
  return { s: { ...own, ...f.summary, ...(s && { id: s.id }), there: Object.keys(now.pictures) }, keep, pictures: now.pictures, fresh: both.filter(e => !had.has(e.key)), clashes: [...f.summary.parts, ...f.summary.issues].filter(x => x.clash), missing: now.missing, again: now.again.length, bad: bad + now.bad.length }
}

// Files that are pictures of it, by what is in them, under any names. How many there were.
export const picturesIn = dir => baseOf(dir).pictures
export function putBack(dir, pictures, files) { const names = new Map(Object.entries(pictures).filter(([, p]) => p.sum).map(([n, p]) => [p.sum, n])); let n = 0; fs.mkdirSync(path.join(dir, 'img'), { recursive: true }); for (const f of files) { const name = names.get(sum(f)) || (Object.hasOwn(pictures, path.basename(f)) && pictures[path.basename(f)].filed && path.basename(f)); if (name) { fs.copyFileSync(f, path.join(dir, 'img', name)); n++ } } return n }

// ---- Sending
// Where the pictures are that were uploaded: [name, asset].
export function uploaded(dir, list) { const all = readJson(assets(dir), {}); for (const [name, asset] of list) { const f = path.join(dir, 'img', name); if (!/^\w+\.jpg$/.test(name) || !fs.existsSync(f)) stop(`There is no picture ${name}`); if (!/^[\w-]{8,80}$/.test(asset)) stop(`"${asset}" is not the id of an upload`); all[name] = { asset, sum: sum(f) } } writeJson(assets(dir), all) }
// Which pictures have to be uploaded before anything is sent. first: the summary moves from the artifact's files, so those that are there stay there.
const lacks = (s, dir, first) => { const { pictures: has } = baseOf(dir), given = readJson(assets(dir), {}); return pictures(s).filter(n => !Object.hasOwn(has, n)).map(n => [n, given[n] || (first && s.there?.includes(n) && { filed: true })]) }
// Gives { upload: [name] }, or { list, again, drop, fresh }: the entries to write, those to write over because of what was removed for good, by this session or another, with their versions, and the uploads and files that only that used.
export function send(s, dir, first) {
  const o = going(dir); if (o) return { ...o, fresh: false }
  if (!hasEntries(dir) && !first) stop('This copy was not made from the summary\'s database. Read the collection entries of its artifact, and: take <file>. Only when that is empty, so that you are the one that moves the summary there: send --first')
  const none = !known(dir).length; if (first && !none) stop('The database has entries already. Leave out --first'); if (!me()) stop('This chat has no id, so nobody could tell whose entries these are: CLAUDE_CODE_SESSION_ID is empty')
  const need = lacks(s, dir, first), upload = need.filter(([, p]) => !p).map(([n]) => n); if (upload.length) return { upload }
  const base = baseOf(dir), old = known(dir), changes = first ? changesOf(empty, plain(s)).concat(unsent(s, dir).filter(c => c.on === 'choice')) : unsent(s, dir)
  const list = entriesOf({ session: me(), clock: base.clock, heads: base.heads, changes: [...need.map(([id, set]) => ({ on: 'picture', id, set })), ...changes] }), again = fold([...old, ...list]).again.filter(e => old.some(o => o.key === e.key))
  const { versions } = store(dir), blind = again.filter(e => !versions[e.key]); if (blind.length) stop(`What was removed for good may still be in entries whose versions are not known here (${blind.length}). Read all of the collection entries, and: take <file>. Then send again`)
  // The pictures of what goes out of them.
  const left = pictures(s), out = JSON.stringify(again.flatMap(e => { const o = old.find(o => o.key === e.key); return o.changes.filter((c, i) => c !== e.changes[i]) })), drop = Object.entries(base.pictures).filter(([n]) => !left.includes(n) && out.includes(`"${n}"`)).map(([n, p]) => ({ name: n, ...p }))
  const all = { list, ...(none && { first: true }), again, versions: Object.fromEntries(again.map(e => [e.key, versions[e.key]])), drop }
  if (list.length || again.length) { if (!hasEntries(dir)) begin(dir); writeJson(box(dir), all) } return { ...all, fresh: true }
}
// They are written. A document that was written over has the next version.
export function sent(dir) {
  const o = going(dir) || stop('Nothing was being sent. First: send'), { list, versions } = store(dir), all = new Map([...list, ...o.list, ...o.again].map(e => [e.key, e])); for (const e of o.list) versions[e.key] ??= 1; for (const e of o.again) versions[e.key]++
  writeJson(file(dir), { list: [...all.values()], versions }); fs.rmSync(box(dir)); return o.list.length + o.again.length
}
// From when on others' entries are to be read. An entry says when it was made, and may have been written a while after.
const DAY = 86400000
export const from = dir => { const l = store(dir).list; return l.length ? new Date(Math.max(...l.map(e => Date.parse(e.at))) - DAY).toISOString() : null }
