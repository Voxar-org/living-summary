// The command an agent runs. Each answer is a few lines: what an agent reads costs.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { all, away, dirOf, here, holders, home, keep, kept, moveAway, near, newTo, place, renamed, see, seenTo, session, slug, teamed, writeJson } from './store.mjs'
import { putIn, timeOf } from './turns.mjs'
import { acceptedOf, choiceOf, choices, choicesOf, read, save, sorted } from './issues.mjs'
import * as comments from './comments.mjs'
import { waits } from './check.mjs'
import { page } from './page.mjs'
import { attachments } from './attachments/index.mjs'
import { fill, known, remember } from './data.mjs'
import { stamp } from './stamp.mjs'
import { folders, lost, pictures, takeIn } from './pictures.mjs'
import * as artifact from './artifact.mjs'
import { features, named, says, tagsOf, tie } from './features.mjs'
import * as project from './project.mjs'
import { forget, grown, madeOf, takeOut } from './history.mjs'
import * as shared from './shared.mjs'
import { sharedPage } from './shell.mjs'
import { photograph } from './browser.mjs'
import * as manual from './manual.mjs'
import { keepServing } from './renew.mjs'
import { copiesIn, publish, silent, takeLive, tidy, withApps } from './live.mjs'
import * as sessions from './past.mjs'
import * as versions from './version.mjs'

const cwd = process.env.LIVING_SUMMARY_CWD || process.cwd(), say = (...l) => console.log(l.filter(Boolean).join('\n')), stop = m => { throw new Error(m) }
const at = place(cwd), PORT = +(process.env.LIVING_SUMMARY_PORT || 8198), bullets = l => l.map(x => '- ' + x)
// Said in a project on claude.ai, where a summary of a session's own is not wanted.
const SHARED = 'A project on claude.ai has one summary, which the coordinator and all its sessions write to. See shared.md in the skill\'s folder. Its address is in the project\'s memory, or search the reader\'s artifacts for "· shared", and restore it.'
let on
const current = () => { const s = on ? all().find(s => s.id === on) : near(at)[0]; return s || stop(on ? `There is no summary "${on}". See: find` : `${teamed() ? `${SHARED} ` : ''}There is no summary for ${at.branch ? `the branch "${at.branch}"` : 'this folder'}. ${away() && !at.folder ? `If the work was begun in another chat, its summary is an artifact. Search the reader's artifacts for ${searches().map(x => `"${x}"`).join(', then ')}, and restore it. Else begin` : 'Begin'} with: start "<title>" --turn "<name>"`) }
// First the one of this branch, then all of the project.
const searches = () => [...new Set([artifact.label(at.repo, at.branch), artifact.label(at.repo)])]
const now = s => shared.latest(s) || stop('This session has no turn in the shared summary yet. Begin one with: turn "<name>"'), only = (s, picture) => page({ summaries: [{ ...s, ...(picture && s.shared && { fresh: newTo(s).filter(t => shared.mine(s, t)), issues: (s.issues || []).filter(i => shared.ours(s, i)) }), seen: seenTo(s), within: { name: project.projectOf(s), href: project.about(project.projectOf(s)).artifact } }], choices: read(dirOf(s)), comments: comments.read(dirOf(s)), picture })
// Draws it all before it is saved, so that a mistake in the data is never kept.
const commit = s => { only(s); s.session = session(); return keep(s) }
const when = o => o.at === undefined ? new Date().toISOString() : timeOf(o.at)
const input = file => { const t = fs.readFileSync(file ? path.resolve(cwd, file) : 0, 'utf8'); try { return JSON.parse(t) } catch (e) { return stop(`That is not JSON: ${e.message}`) } }
const newTurn = (s, name) => { if (!/\p{L}/u.test(name || '') || /^(turn|step|part)?\s*#?\d+$/i.test(name.trim())) stop('A turn has a name that says what it did, never a number: "Photo", "All screens"'); if (s.turns.some(t => t.name.toLowerCase() === name.trim().toLowerCase())) stop(`There is already a turn "${name}"`); return shared.signed(s, { id: shared.unique(s, slug(name, s.turns.map(t => t.id))), name: name.trim() }) }
// The turn that is named, by its id or its name. Without a name, the latest.
const turnOf = (s, name) => name === undefined ? now(s) : s.turns.find(t => t.id === name || t.name.toLowerCase() === name.toLowerCase()) || stop(`There is no turn "${name}". There are: ${s.turns.map(t => t.id).join(', ')}`)
// A branch has one summary, unless another is asked for.
const free = o => { const was = here(at)[0]; if (was && !o.another) stop(`This branch already has "${was.title}" (${was.id}). Go on with: turn "<name>", or start one more with --another`) }
// Only the latest turn has to say what is left.
const told = shared.tell
const issue = (s, id) => (s.issues || []).find(i => i.id === id) || stop(`There is no issue or question "${id}". There are: ${(s.issues || []).map(i => i.id).join(', ') || 'none'}`)
const comment = (s, id) => { const all = comments.read(dirOf(s)), key = `${s.id}.${id}`; return Object.hasOwn(all, key) && all[key].text !== null ? { key, id, ...all[key] } : stop(`There is no comment "${id}". Open: ${comments.open(s, dirOf(s)).map(c => c.id).join(', ') || 'none'}`) }
const local = port => `http://127.0.0.1:${port}/`, running = port => fetch(local(port) + 'living-summary', { signal: AbortSignal.timeout(1000) }).then(r => r.text(), () => '').then(t => t === home())
// Forgetting to listen is easy, and then the reader writes to nobody.
const deaf = async s => { if (away() || !await running(PORT)) return ''; const { listening } = await fetch(`${local(PORT)}${s.id}/comments.json`, { signal: AbortSignal.timeout(1000) }).then(r => r.json()).catch(() => ({ listening: true })); return listening ? '' : `Nobody listens for the reader's comments. Run this in the background now, and again each time it ends: living-summary listen --on ${s.id}` }
const waiting = s => s.issues ? sorted(s, read(dirOf(s))) : { answer: [], decide: [], next: [], explain: [], later: [] }, names = l => bullets(l.map(i => `${i.title} (${i.id})`))

// Those that are not there come last, so that the page can name them as wrong.
// Work outside every repository belongs to the project of the summary that this chat works on.
const projectHere = () => { const s = at.folder && (on ? all().find(s => s.id === on) : near(at)[0]); return s ? project.projectOf(s) : project.projectAt(at) }
// The turns in the order that they happened.
const inOrder = (s, ids) => { const all = s.turns.map(t => t.id); return [...all.filter(t => ids.includes(t)), ...new Set(ids.filter(t => !all.includes(t)))] }
// What is attached, with its pictures taken in and what the turn changed in it marked.
function attach(s, was, list, turn) {
  for (const d of list) attachments[d.type]?.given?.(d)
  const later = s.turns.slice(s.turns.findIndex(t => t.id === turn) + 1).map(t => t.id), l = list.map(d => takeIn(d.type === 'relations' ? fill(d, s.repo) : d, dirOf(s), cwd)); return was ? stamp(was, l, turn, later) : l
}
// Steps that something in the list made doubtful (all: everything), and how to settle it.
const doubts = (s, ok = () => true) => { const l = manual.doubtful(s).map(x => ({ ...x, since: x.since.filter(ok) })).filter(x => x.since.length); return l.length && ['These steps were written before the feature changed. Look at each: give the steps as they are now with add, or, when they still hold: manual --checked <part>', ...bullets(l.map(({ part, since }) => `${part.id}, since ${since.map(q => q.id).join(', ')}`))].join('\n') }
const drawn = (s, l) => (l || []).filter(d => d.type === 'relations').flatMap(d => remember(d, s.repo))
function put(s, p, turn) {
  const i = s.parts.findIndex(x => x.id === p.id), was = s.parts[i]
  if (!was && p.id && s.shared) stop(`There is no part "${p.id}" here. Another session may have removed it. For a new part leave out the id, since each session's are made different in a shared summary`)
  if (!was && !p.title) stop('A part needs a title that says what happened')
  const attachments = p.attachments && attach(s, was && (was.attachments || []), p.attachments, turn)
  // What it was before is the tool's to keep, whatever is given.
  const { was: _, made, gone, looked, ...given } = p, tags = p.tags && tagged(s, p.tags)
  if (p.replaces) { if (!Array.isArray(p.replaces) || !p.replaces.every(r => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(r))) stop('replaces is a list of what other sessions have said: ["<session>/<part or issue>"]'); const c = project.collect(p.project || project.projectOf(s)), known = new Set([...c.parts.map(x => x.id.replace('.', '/')), ...c.left.map(i => i.ref), ...(was?.replaces || [])]), odd = p.replaces.find(r => !known.has(r)); if (odd) stop(`The project has no "${odd}". See: project`) }
  const part = grown(s, was, { ...was, ...given, id: p.id || shared.unique(s, slug(p.title, s.parts.map(x => x.id))), ...(attachments && { attachments }), ...(tags && { tags: tags.length ? tags : undefined }), turns: inOrder(s, [...(was?.turns || p.turns || []), turn]) }, turn)
  shared.settle(part, given); was ? s.parts.splice(i, 1, part) : s.parts.push(part)
  // Its old picture is what another part shows as now.
  const old = s.parts.filter(x => x !== part && x.attachments?.some(a => a.type === 'pair' && attachments?.some(b => b.type === 'pair' && b.before === a.now && b.now !== a.now))).map(x => x.id)
  // Work that waited in a part of its own, in a shared summary, counts as new when it has landed.
  return { part, old, fresh: manual.landed(part) && (!was || !manual.landed(was)), after: () => drawn(s, attachments) }
}
// Said each time, since what the skill says is far back in a long session, and each bugfix then gets a part of its own. It only asks: the tool cannot tell a fix from another change.
// Those of the same feature are named, or all when it is tied to none.
function ownParts(s, l) {
  const kin = p => s.parts.filter(q => q !== p && q.kind !== 'tested' && manual.landed(q) && (!features({ parts: [p] }).length || features({ parts: [p] }).some(([t]) => q.tags?.includes(t))))
  const found = l.filter(p => p.kind === 'changed').map(p => [p, kin(p)]).filter(([, k]) => k.length)
  return found.length && ['Is it a bugfix? Then it is no part of its own. Put it into the part of the feature that it fixes, with add and the id of that one, and remove this:', ...bullets(found.map(([p, k]) => `${p.id}: into ${k.slice(-8).map(q => q.id).join(', ')}${k.length > 8 ? `, or one of ${k.length - 8} more. See: show` : ''}`))].join('\n')
}
// Names that are in use in the project, also in other sessions, are used again.
const tagged = (s, tags) => named(s, tags, project.tagsIn(project.projectOf(s)))
const text = p => [p.title, p.text, ...(p.tags || []), ...JSON.stringify(p.attachments || []).matchAll(/"(?:text|name|cap|what|page|id|rule|home|if|then|was|now|question)":"((?:[^"\\]|\\.)*)"/g)].map(x => Array.isArray(x) ? x[1] : x).filter(Boolean).join(' · ')

const kindsOf = p => (p.attachments || []).map(d => d.type).join(', ')
// What --attach names: a picture, or JSON with one attachment or a list of them.
const attached = file => /\.(png|jpe?g|webp)$/i.test(file) ? [{ type: 'picture', img: file }] : [input(file)].flat()

// ---- A shared summary, whose entries are in the database of its artifact
// Every document in the files, a line of JSON for each, or a list: [{ id, data, version }]. What is not JSON is a picture, or the words around the answer of a tool.
const docsIn = files => files.flatMap(f => { const t = fs.readFileSync(path.resolve(cwd, f), 'utf8'), one = x => { try { return JSON.parse(x) } catch { return null } }, all = one(t); return (Array.isArray(all) ? all : all?.documents || all?.docs || t.split('\n').map(one)).filter(d => d && typeof d.id === 'string' && d.data && typeof d.data === 'object') }), isEntry = d => Array.isArray(d.data.changes) || d.id === shared.FIRST
const lines = t => t.length > 300 ? t.slice(0, 300) + '…' : t
// What to read to know what others did since.
const others = s => { const after = shared.from(dirOf(s)); return `Read the collection entries of ${s.artifact || 'its artifact'} into a file${after ? `, where at > "${after}"` : ''}, then: take <file>` }
function takenIn(s, dir, docs) {
  const got = shared.takeEntries(s, dir, docs), all = got.s; artifact.goodId(all); artifact.goodLives(all); only(all); return { ...got, says: () => [`New from other sessions: ${got.fresh.length ? [...new Set(got.fresh.flatMap(e => e.changes.filter(c => c.on === 'turn' && c.set?.name).map(c => c.set.name)))].join(', ') || `${got.fresh.length} updates` : 'nothing'}`, got.missing.length && `Not all is here yet, so read all of the collection entries again. Missing: ${got.missing.slice(0, 5).join(', ')}`, got.again && `${got.again === 1 ? 'One entry' : `${got.again} entries`} may still have something that was removed for good. Take it out: read all of the collection entries, take them, and send`, got.bad && `${got.bad === 1 ? 'One entry is' : `${got.bad} entries are`} not right, or something in ${got.bad === 1 ? 'it' : 'them'}, and that was left out`,
    ...got.clashes.map(x => [`Two sessions changed ${x.id} at once. Settle it: give what should stand again, also when it stands now, with: ${all.parts.includes(x) ? 'add' : `${x.asks ? 'question' : 'issue'} "<title>" --change ${x.id}`}`, ...x.clash.map(c => c.field === 'gone' ? `- "${c.in}" removed it, and it was kept` : `- ${c.field} is now ${lines(JSON.stringify(x[c.field]) || 'empty')}\n  In "${c.in}" it was ${lines(JSON.stringify(c.value) || 'empty')}`)].join('\n'))] }
}
// Files for the artifact's tools, where they may be read.
const lay = (s, name, files) => { const to = path.join(away() ? path.join(beside(), '.living-summary', s.id) : dirOf(s), name); fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); return files.map(([n, put]) => { const f = path.join(to, n); put(f); return f }) }
// As many documents as one call of db_write_files takes: 50, and 960 KiB.
const calls = l => { const out = [[]]; let n = 0; for (const [op, bytes] of l) { if (out.at(-1).length === 50 || n + bytes > 900 * 1024) { out.push([]); n = 0 } out.at(-1).push(op); n += bytes } return out }

// The suggested fixes of an issue, for the outline.
const fixesOf = (s, i, chosen) => { const l = (i.suggestions || []).filter(f => !f.withdrawn), is = acceptedOf(s, i, chosen); return i.fixed ? '' : is ? `, accepted: ${is.id}` : l.length ? `, suggested: ${l.map(f => f.id).join(', ')}` : '' }

// Something found and left, or a question to the reader (asks), or more on one.
async function found(title, o, asks) {
  const was = current(); if (o.change && !issue(was, o.change).asks === asks) stop(`${o.change} is ${asks ? 'an issue. Change it with: issue' : 'a question. Change it with: question'}`); try {
  const given = o.attach && (await takeLive([{ attachments: attached(o.attach) }], holders(was), dirOf(was), cwd))[0].attachments, s = current(), t = turnOf(s, o.turn), more = (i, turn) => { if (given) i.attachments = attach(s, i.attachments, given, turn) }
  if (o.change) { const i = issue(s, o.change); shared.settle(i, { title, ...(o.text && { text: 1 }), ...(given && { attachments: 1 }), ...(o.tag && { tags: 1 }) }); Object.assign(i, { title }, o.text && { text: o.text }, o.tag && { tags: tagged(s, [...(i.tags || []), o.tag]) }, o.turn !== undefined && { turns: [t.id] }); more(i, t.id)
    // Explained: it is the reader's to choose for again, and this turn changed it.
    const told = (o.text || given) && choiceOf(s, i, read(dirOf(s))) === 'explain'; if (told) { i.explained = new Date().toISOString(); i.turns = inOrder(s, [...i.turns, t.id]) }
    commit(s); drawn(s, given && i.attachments); return say(`Changed: ${o.change}${told ? (asks ? '. The reader answers it again' : '. The reader chooses for it again') : ''}`, asks && await deaf(s)) }
  const twin = (s.issues || []).find(x => !x.fixed && x.title.toLowerCase() === title.toLowerCase()); if (twin) stop(`There is already such ${twin.asks ? 'a question' : 'an issue'}: ${twin.id}. To change it: ${twin.asks ? 'question' : 'issue'} "<title>" --change ${twin.id}`)
  const i = { id: shared.unique(s, slug(title, (s.issues || []).map(x => x.id))), title, ...(asks && { asks }), ...(o.text && { text: o.text }), ...(o.tag && { tags: tagged(s, [o.tag]) }), turns: [t.id] }; more(i, t.id); s.issues = [...(s.issues || []), i]; if (!asks) told(s, t); commit(s); drawn(s, i.attachments)
  // Said each time, since what the skill says is far back in a long session, and the list then fills with notes.
  say(`Saved: ${i.id}`, !asks && `The reader now has to decide about this. ${i.turns[0] === now(s).id ? `If it is a note, a todo of your own, or something that was not tried, it is no issue. Take it back: remove ${i.id}` : 'Notes, todos of your own and what was not tried are no issues'}`, asks && !given && `Nothing is attached. Show what it is about, so that the reader can answer from this alone: question "<question>" --change ${i.id} --attach <file>`, asks && 'Name it in the chat too, and say that it stands on the page. Go on with what does not depend on it.', asks && await deaf(s)) } finally { tidy(current(), dirOf(was)) }
}
const again = 'Publish the project again before anything is gathered from there: page --project'
export const commandsOf = {
  start: { use: '"<title>" --turn "<name>" [--asked "<what was asked>"] [--another] [--at <time>] [--shared "<project>"]   --shared: one for a whole project on claude.ai, which all its sessions write to', run: async ([title], o) => {
    free(o); if (teamed() && !o.shared?.trim() && !o.another) stop(`${SHARED} If there is none yet: start "<title>" --shared "<project>" --turn "<name>". Only if the reader wants one for this session alone: --another`)
    if (o.shared !== undefined && !/^[^\n]{1,60}$/.test(o.shared.trim())) stop('--shared needs the name of the project, in at most 60 characters'); if (!title || !o.turn) stop('start needs a title and --turn "<name>"')
    const others = all(), s = { id: slug(title, [...kept, ...others.map(x => x.id)]), title, ...(o.shared?.trim() && { shared: o.shared.trim() }), repo: at.repo, branches: [at.branch], details: o.asked ? { Asked: o.asked } : {}, turns: [], parts: [] }
    putIn(s.turns, { ...newTurn(s, o.turn), at: when(o) }); commit(s); if (s.shared) shared.begin(dirOf(s)); const later = others.filter(x => x.repo === at.repo).flatMap(x => waiting(x).later)
    say(`Started ${s.id}, turn "${now(s).name}".`, later.length && ['Left for later in this project. Ask the reader if it is time:', ...names(later)].join('\n'), await versions.told())
  } },
  turn: { use: '"<name>" [--at <time>]   with a time: one that happened then, or a new time for one that is there', run: async ([name], o) => {
    const s = current(); if (at.branch && !on && !s.branches.includes(at.branch)) s.branches.push(at.branch)
    if (o.at !== undefined) {
      const was = s.turns.find(t => t.name.toLowerCase() === name?.trim().toLowerCase()), t = was || newTurn(s, name); t.at = when(o); if (s.shared) t.past = true; putIn(s.turns, t); commit(s); const none = s.turns.filter(x => !x.at).map(x => x.name)
      return say(`Turn "${t.name}" is number ${s.turns.indexOf(t) + 1} of ${s.turns.length}. Add to it with: add --turn ${t.id}`, none.length && `${none.join(', ')} ${none.length === 1 ? 'has' : 'have'} no time, so the order may be wrong. Give one with: turn "<its name>" --at <time>`)
    }
    putIn(s.turns, { ...newTurn(s, name), at: when(o) }); commit(s); const every = waiting(s), w = { answer: every.answer.filter(i => shared.ours(s, i)), decide: every.decide.filter(i => shared.ours(s, i)) }, rest = every.answer.length + every.decide.length - w.answer.length - w.decide.length
    say(`Turn "${now(s).name}" of ${s.id}. What is added goes to it.`, comments.give(s, dirOf(s)), w.answer.length && ['Not answered by the reader:', ...names(w.answer)].join('\n'), w.decide.length && ['Not decided by the reader. When one no longer holds: fixed <issue>', ...names(w.decide)].join('\n'), rest && `The reader has not answered or decided ${rest} from other sessions. Leave ${rest === 1 ? 'it' : 'them'} to the coordinator, if you are not the one`, s.artifact && `Its artifact is ${s.artifact}. Read the comments that claude.ai itself keeps on it (read_all_comments), and take in its database's collections choices, comments and seen, where the page keeps its own, with: take <file>`, s.shared && others(s), await deaf(s), await versions.told())
  } },
  add: { use: '[file] [--turn <turn>]   a part, or a list of them, as JSON (or on stdin). With the id of one: changes it', run: async ([file], o) => {
    const was = current(); turnOf(was, o.turn); let s, t, list
    try { const parts = await takeLive([input(file)].flat().map(renamed), holders(was), dirOf(was), cwd); s = current(); t = turnOf(s, o.turn); for (const p of parts) shared.writable(s, t, s.parts.find(x => x.id === p.id)); list = parts.map(p => put(s, p, t.id)); commit(s) } finally { tidy(current(), dirOf(was)) }
    const near = [...new Set(list.flatMap(l => l.after()))]
    const others = [...new Set(list.map(l => l.part).filter(p => p.tags && !p.replaces && p.turns.length === 1).flatMap(p => project.elsewhere(s, p)))]
    const loose = features(s).length ? list.map(l => l.part).filter(p => !p.tags) : []
    const untold = manual.untaught(s).filter(n => list.some(l => l.part.kind === 'new' && l.part.tags?.includes(n) && !l.part.attachments?.some(a => a.type === 'howto')))
    const alone = ownParts(s, list.filter(l => l.fresh).map(l => l.part))
    say(`Saved: ${list.map(l => l.part.id).join(', ')}`, alone, loose.length && `Tied to no feature: ${loose.map(p => p.id).join(', ')}. There are: ${features(s).map(([n]) => n).join(', ')}. Tie it with: tag "<feature>" ${loose.map(p => p.id).join(' ')}`, others.length && [`Other sessions have said this about the same. What is not so any more, name in "replaces": ["<session>/<id>"] of the part that tells how it is now:`, ...bullets(others.slice(0, 8)), others.length > 8 && `and ${others.length - 8} more. See: project`].filter(Boolean).join('\n'), o.turn !== undefined && !newTo(s).includes(t.id) && `The reader has seen "${t.name}", so this is not marked as new. Tell them.`, doubts(s, q => list.some(l => l.part.id === q.id)), untold.length && `Nothing says how to use ${untold.join(', ')} yet. If somebody uses it, give its steps: attachments howto`, near.length && `Tied to that data, and not drawn: ${near.join(', ')}. Name them in types to show them.`, ...list.filter(l => l.old.length).map(l => `${l.old.join(', ')} now shows an old screen. One screen has one pair, from before the task to now: give ${l.old[0]} the new picture and a title that covers both, and remove ${l.part.id}.`))
  } },
  remove: { use: '<part> [--for-good | --earlier]   or an issue that was written by mistake in this turn, or --summary <id> for a whole one. A part from an earlier turn stays where the page is shown as it was, and in what is published. --for-good: it is gone from there too, also when it was removed before. --earlier: the part stays, and only what it was before is gone', run: ([id], o) => {
    if (o.summary !== undefined) {
      if (id) stop('remove takes a part or a summary, not both'); const s = all().find(x => x.id === o.summary), dropped = !s && project.dropSource(o.summary); if (dropped?.length) return say(`Removed "${o.summary}" from ${dropped.join(', ')}. ${again}`); if (!s) stop(`There is no summary "${o.summary}". See: find`); const dir = dirOf(s), left = waiting(s).decide, of = project.projectOf(s)
      // What the reader did there is theirs. What they took back is not.
      if (Object.values(read(dir)).some(c => c.choice)) stop(`The reader has chosen in "${s.title}". It stays`); if (Object.values(comments.read(dir)).some(c => c.text !== null)) stop(`The reader has written comments in "${s.title}". It stays`)
      const n = (l, w) => `${l.length} ${w}${l.length === 1 ? '' : 's'}`; project.dropSource(s.id); return say(`Removed "${s.title}": ${n(s.turns, 'turn')}, ${n(s.parts, 'part')} and ${n(s.issues || [], 'issue')}. Tell the reader. It is kept in ${moveAway(s)}, and is back when that folder is moved to ${dir}`, project.about(of).artifact && `The project's artifact ${project.about(of).artifact} still has it. ${again}`, left.length && ['Nobody has decided these, and nothing asks for them any more:', ...names(left)].join('\n'))
    }
    if (o['for-good'] || o.earlier) {
      if (o['for-good'] && o.earlier) stop('--for-good takes away all of a part, and --earlier only what it was before. Give one of them')
      const s = current(), was = pictures(s); if (!forget(s, id, o['for-good'])) stop([...s.parts, ...(s.removed || [])].some(p => p.id === id) ? `Nothing is kept of what "${id}" was before` : `There is no part "${id}", also not among those that were removed. An issue is changed with: issue "<title>" --change <issue>`)
      commit(s); tidy(s, dirOf(s)); const now = pictures(s), gone = was.filter(i => !now.includes(i) && s.there?.includes(i))
      return say(o.earlier ? `Forgot what ${id} was before` : `Removed ${id} for good`, s.shared ? 'It is in the artifact\'s database until this is sent, and that also writes over the entries that have it. For that, read all of the collection entries into a file first, and: take <file>. Then: send' : s.artifact ? `The artifact ${s.artifact} still has it. Run page, publish, and remove there what it names${gone.length ? `: ${gone.map(i => 'img/' + i).join(', ')}` : ''}. An earlier version of the artifact may keep it: whoever must not see it, must not be able to open those.` : 'If the page was published or copied, publish it again: page', project.about(project.projectOf(s)).artifact && `The project's artifact ${project.about(project.projectOf(s)).artifact} still has it too. ${again}`)
    }
    const s = current(), wrong = (s.issues || []).find(x => x.id === id), l = wrong ? s.issues : s.parts, i = l.findIndex(p => p.id === id); if (i < 0) stop(`There is no part or issue "${id}"`)
    // An issue holds a pull request, so what the reader may have seen is not taken away behind their back.
    if (wrong && read(dirOf(s))[`${s.id}.${id}`]?.choice) stop('The reader has chosen for this issue. It stays'); if (wrong && wrong.turns[0] !== now(s).id) stop('This issue is from an earlier turn. When it is no longer true: fixed <issue>')
    if (!wrong) shared.writable(s, now(s), l[i]); const kept = wrong ? void l.splice(i, 1) : takeOut(s, i, now(s).id); commit(s); tidy(s, dirOf(s)); say(`Removed ${id}${kept ? `. It is still there when the page is shown as it was. If nobody should see it: remove ${id} --for-good` : ''}`) } },
  tag: { use: '"<feature>"|"@<place>" <part or issue>... [--off]   ties them to a feature, or to a place such as an app, so that the page can show all that was done on it. Without any: what is tied to which', run: ([name, ...ids], o) => {
    const s = current(), every = holders(s); if (!name) { const loose = every.filter(x => !x.tags).map(x => x.id); return say(...tagsOf(s).map(([n, l]) => `${n}: ${l.map(x => x.id).join(', ')}`), loose.length ? `Tied to none: ${loose.join(', ')}` : !every.length && 'Nothing yet') }
    if (!ids.length) stop('tag needs the ids of parts or issues. See: show'); const list = ids.map(id => every.find(x => x.id === id) || stop(`There is no part or issue "${id}"`)), n = tie(s, name, list, o.off, project.tagsIn(project.projectOf(s))); commit(s); say(`${n}: ${tagsOf(s).find(([x]) => x === n)?.[1].map(x => x.id).join(', ') || 'nothing any more'}`)
  } },
  describe: { use: '[file]   { title, details, artifact, shared } as JSON (or on stdin). shared: the name of the project on claude.ai whose sessions all write to it from now on', run: ([file]) => { const s = current(), { title, details, artifact, shared: by } = input(file); if (by !== undefined && !/^[^\n]{1,60}$/.test(typeof by === 'string' ? by.trim() : '')) stop('shared is the name of the project, in at most 60 characters'); Object.assign(s, title && { title }, by && { shared: by.trim() }, artifact && { artifact }, details && { details: { ...s.details, ...details } }); commit(s); say('Saved', by && !shared.hasEntries(dirOf(s)) && 'It has to move to the database of its artifact, once: page says how') } },
  issue: { use: '"<title>" [--text "<more>"] [--attach <picture or JSON file>] [--change <issue>] [--tag "<feature>"] [--turn <turn>]   a fault or a gap that is left and that the reader has to decide about, or more on one. Not for notes or todos', run: ([title], o) => { if (!title) stop('An issue needs a title'); return found(title, o, false) } },
  suggest: { use: '<issue> "<what to do>" --text "<how, and what it costs or risks>"   a fix that you know can be done, which the reader can accept on the page. Again for another one. Or --withdraw <fix>', run: async ([id, title], o) => {
    const s = current(), i = issue(s, id), chosen = read(dirOf(s)), l = i.suggestions || []; if (i.asks) stop(`"${i.title}" is a question. Say what you would do in its text`); if (i.fixed) stop(`"${i.title}" is fixed`)
    if (o.withdraw !== undefined) {
      const f = l.find(f => f.id === o.withdraw && !f.withdrawn) || stop(`There is no suggested fix "${o.withdraw}". There are: ${l.filter(f => !f.withdrawn).map(f => f.id).join(', ') || 'none'}`)
      // Its id is kept, so that one that is accepted meanwhile is never taken for another.
      if (acceptedOf(s, i, chosen)?.id === f.id) stop('The reader has accepted this. It stays'); f.withdrawn = true; commit(s); return say(`Withdrawn: ${f.id}`)
    }
    if (choiceOf(s, i, chosen) === 'no') stop('The reader wants this left as it is'); if (!title?.trim()) stop('suggest needs an issue and what to do')
    if (!o.text?.trim()) stop('The reader has to know what they accept: how it is done, what gets better, and what it costs or risks. Give it with --text "<more>"')
    if (l.some(f => !f.withdrawn && f.title.toLowerCase() === title.trim().toLowerCase())) stop(`That is suggested already. To say it in another way, withdraw it first`)
    const f = { id: slug(title, l.map(f => f.id)), title: title.trim(), text: o.text.trim() }; i.suggestions = [...l, f]; i.turns = inOrder(s, [...i.turns, now(s).id]); commit(s); say(`Suggested: ${f.id}`, await deaf(s))
  } },
  question: { use: '"<question>" --text "<context>" [--attach <picture or JSON file>] [--change <question>] [--tag "<feature>"]   for the reader, who answers or skips it on the page', run: async ([title], o) => {
    if (!title?.trim().endsWith('?')) stop('A question ends with "?"')
    if (!o.text && !o.change) stop('A question needs its context. The reader sees it alone, long after: what it is about, why you ask, what each answer changes, and what you would do. Give it with --text "<context>"')
    return found(title.trim(), o, true)
  } },
  'no-issues': { use: '   this turn leaves nothing more for the reader to decide. Those from before stay', run: async () => { const s = current(), n = (s.issues || []).filter(i => !i.asks && i.turns[0] === now(s).id && !i.fixed); if (n.length) stop(`This turn has ${n.map(i => `"${i.title}"`).join(', ')}, so no-issues is not true`); s.issues ||= []; told(s, now(s)); commit(s); say('Saved', await deaf(s)) } },
  fixed: { use: '<issue> [--turn <turn>]', run: ([id], o) => { const s = current(), t = turnOf(s, o.turn), i = issue(s, id); if (i.asks) stop(`"${i.title}" is a question. When the reader answered it in the chat: answered ${id} --said "<their words>"`); if (s.turns.findIndex(x => x.id === i.turns[0]) > s.turns.indexOf(t)) stop(`"${i.title}" was found after "${t.name}", so it was not fixed then`); i.fixed = t.id; told(s, t); commit(s); say(`Fixed: ${id}`, 'Show the fix in the part of the feature that it belongs to, not in a new one') } },
  answered: { use: '<question> --said "<the reader\'s words>"   when they answered it in the chat', run: ([id], o) => { const s = current(), i = issue(s, id); if (!i.asks) stop(`"${i.title}" is an issue, not a question`); if (!o.said) stop('Give the reader\'s words with --said'); Object.assign(i, { fixed: now(s).id, said: o.said }); commit(s); say(`Answered: ${id}`) } },
  choose: { use: `<issue or question> ${Object.keys(choices).join('|')}|none --said "<the reader's words>" [--fix <suggested fix>]`, run: ([id, c], o) => { const s = current(), can = choicesOf(issue(s, id)).sort((a, b) => (b === 'skip') - (a === 'skip')); if (c !== 'none' && !can.includes(c)) stop(`A choice is one of: ${can.join(', ')}, none`); if (!o.said) stop('The reader chooses. Give their words with --said'); const fixes = (issue(s, id).suggestions || []).filter(f => !f.withdrawn).map(f => f.id); if (o.fix !== undefined && (c !== 'next' || !fixes.includes(o.fix))) stop(c !== 'next' ? '--fix goes with next' : `There is no suggested fix "${o.fix}". There are: ${fixes.join(', ') || 'none'}`)
    save(dirOf(s), [[`${s.id}.${id}`, { choice: c === 'none' ? null : c, at: new Date().toISOString(), said: o.said, fix: o.fix }]]); comments.heard(s, id, dirOf(s)); say(`${id}: ${choices[c]?.name || 'no choice'}`) } },
  comments: { use: '[id] [--all]   what the reader wrote on the page and is not answered, each with a picture of the place, and what they want fixed or explained. --all: in a shared summary, also on what other sessions did', run: ([id], o) => {
    const s = current(), dir = dirOf(s); if (!id) return say(comments.give(s, dir, false, o.all) || 'No comment waits')
    const c = comment(s, id), a = s.answers?.[c.key]; say(comments.line(c, s, dir) + (a ? '' : comments.before(s, dir, c.on.issue)), a && `      Answered${comments.answered(c, a) ? '' : ', before it was changed'}: ${a.text}`)
  } },
  answer: { use: '<comment> "<what was done, or why not>" [--short "<where it stands>"] [--open]   --short: on an issue, one line that says why, which the page shows when the reader has chosen. On a question it closes it, or not, with --open, when the reader only asked back', run: async ([id, text], o) => { const s = current(), c = comment(s, id); if (!text?.trim()) stop('answer needs what was done, or why not'); const short = o.short?.trim(); if (o.short !== undefined && (!short || short.length > 120 || short.includes('\n'))) stop('--short is one line of at most 120 characters')
    // What the reader asked to have explained is explained by the answer to what they wrote on it, and they choose again.
    const i = s.issues?.find(i => !i.fixed && i.id === c.on.issue), told = i && comments.askedFor(s, i, dirOf(s)) && new Date().toISOString(); if (told) { i.explained = told; i.turns = inOrder(s, [...i.turns, now(s).id]) }
    s.answers = { ...s.answers, [c.key]: { text: text.trim(), turn: now(s).id, at: c.at, ...(short && { short }), ...(told && { explained: told }) } }; const q = s.issues?.find(i => i.asks && !i.fixed && i.id === c.on.issue); if (q && !o.open) Object.assign(q, { fixed: now(s).id, said: c.text.trim() }); commit(s); comments.forget(id, dirOf(s)); const n = comments.open(s, dirOf(s)).length; say(`Answered ${id}. ${n ? comments.waiting(n) : 'No comment waits'}`, await deaf(s)) } },
  listen: { use: `[--port ${PORT}]   waits until the reader has written comments on the page, or wants an issue fixed or explained, then prints them and ends. Run it in the background, and again each time it ends`, run: async (_, o) => {
    const s = current(), port = +(o.port ?? PORT); if (!await running(port)) stop('Listening needs the local server. Start it first, in the background: serve')
    // The server holds the connection until the reader has been still for a while, or sends, so nothing is asked again and again, and the page knows that somebody listens.
    const ask = () => new Promise((r, no) => { http.get(`${local(port)}${s.id}/listen`, { headers: { 'content-type': 'application/json' } }, a => { let t = ''; a.setEncoding('utf8'); a.on('data', d => { t += d }); a.on('end', () => r(t)); a.on('error', () => r('')) }).on('error', e => e.code === 'ECONNRESET' ? r('') : no(e)) })
    // It goes away for a moment when the tool was changed. On Windows the connection is reset then, and not closed.
    let got = await ask(); while (got !== 'sent') { const end = Date.now() + 5000; let back = false; while (!back && Date.now() < end) { await new Promise(r => setTimeout(r, 200)); back = await running(port) } if (!back) break; got = await ask().catch(() => '') }
    if (got !== 'sent') stop('The local server stopped. Start it again with serve, then listen'); say(comments.give(current(), dirOf(s), true) || 'No comment waits', `This was the reader, on the page. Listen again now, before you begin: living-summary listen --on ${s.id}`)
  } },
  take: { use: '<file>...   what is in the database of an artifact: choices, comments and what the reader has seen, and in a shared summary the entries of all sessions. One JSON object { id, data } on each line', run: files => {
    if (!files.length) stop('take needs a file'); let s = current(); const dir = dirOf(s), docs = docsIn(files), entries = docs.filter(isEntry), l = docs.filter(d => !isEntry(d)), of = k => l.filter(d => k in d.data).map(d => [d.id, d.data]), chosen = of('choice'), said = of('text'), looked = of('turn').filter(([id]) => id === s.id)
    if (!docs.length) stop('There is no document in that. Each is { id, data } on a line of its own'); if (entries.length && !s.shared) stop('Those are entries of a shared summary, and this one is not shared. In an empty folder: restore <file>')
    const odd = l.find(d => d.id === s.id && 'turn' in d.data ? 0 : ('choice' in d.data) === ('text' in d.data)); if (odd) stop(`"${odd.id}" is neither a choice nor a comment`)
    let got; if (entries.length) { got = takenIn(s, dir, entries); s = commit(got.s); got.keep() }
    if (chosen.length) save(dir, chosen); if (said.length) comments.save(dir, said); for (const [, x] of looked) see(s, x.turn); if (got) tidy(s, dir)
    say(...(got?.says() || []), (l.length || !got) && `Took in ${chosen.length} ${chosen.length === 1 ? 'choice' : 'choices'} and ${said.length} ${said.length === 1 ? 'comment' : 'comments'}${looked.length ? ', and what the reader has seen' : ''}`)
  } },
  send: { use: '[--first]   in a shared summary: writes what this session changed as entries for the database of its artifact, and says how to put them there. --first: there are none yet, and this session moves the summary there', run: (_, o) => {
    const s = current(), dir = dirOf(s); if (!s.shared) stop('Only this session writes to this summary: page. For one that several write to: describe with { "shared": "<project>" }'); const got = shared.send(s, dir, o.first), to = s.artifact || 'its artifact'
    if (got.upload) { const l = lay(s, 'pictures', got.upload.map(n => [n, f => fs.copyFileSync(path.join(dir, 'img', n), f)])), all = got.upload.map((name, i) => ({ name, path: l[i] })); return say(`First upload ${all.length === 1 ? 'this picture' : `these ${all.length} pictures`} to ${to} with upload_asset, at most 25 in a call:`, ...Array.from({ length: Math.ceil(all.length / 25) }, (_, i) => JSON.stringify(all.slice(i * 25, i * 25 + 25))), 'It gives an opaque_id for each. Then: uploaded <name>=<opaque_id>..., and send again') }
    if (!got.list.length && !got.again.length) return say('Nothing is new to send')
    const write = d => f => fs.writeFileSync(f, JSON.stringify(d)), docs = [...(got.first ? [[shared.FIRST, { first: true }]] : []), ...[...got.list, ...got.again].map(e => [e.key, e])], files = lay(s, 'entries', docs.map(([k, d]) => [k + '.json', write(d)])), l = docs.map(([k, d], i) => [{ op: 'set', path: `entries/${k}`, file_path: files[i], ...(got.versions?.[k] && { ifVersion: got.versions[k] }) }, Buffer.byteLength(JSON.stringify(d))]), every = calls(l)
    say(`${got.fresh ? '' : 'These were made before, and nobody said that they are written. '}Write ${l.length === 1 ? 'this' : `these ${l.length}`} (${Math.ceil(l.reduce((n, [, b]) => n + b, 0) / 1024)} KB) to the database of ${to} with db_write_files${every.length > 1 ? `, in ${every.length} calls, one after the other` : ''}:`, ...every.map(c => JSON.stringify(c)), 'When they are written: sent', got.first ? `If entries/${shared.FIRST} is refused because it is there, another session was first. Then do not say sent. ${others(s)}` : 'If they are refused, do not say sent. Read all of the collection entries, and: take <file>. Then send again: it makes what is not there yet anew', got.drop.length && `Only what was removed for good used these. Delete them from the artifact: ${got.drop.map(p => p.asset ? `the upload ${p.asset}` : `the file img/${p.name}`).join(', ')}`)
  } },
  sent: { use: '   the entries that send named last are in the database now', run: () => { const s = current(), n = shared.sent(dirOf(s)), got = shared.takeEntries(s, dirOf(s), []), now = commit(got.s); got.keep(); say(`Saved. ${n} ${n === 1 ? 'entry is' : 'entries are'} there.`, shared.unsent(now, dirOf(now)).length && 'More was changed since. Send that too: send') } },
  uploaded: { use: '<picture>=<opaque_id>...   the uploads that send asked for', run: l => { if (!l.length || !l.every(x => /^[^=]+=[^=]+$/.test(x))) stop('uploaded needs <picture>=<opaque_id> for each'); const s = current(); shared.uploaded(dirOf(s), l.map(x => x.split('='))); say('Saved. Now: send') } },
  show: { use: '[part]   the outline, or one part in full', run: ([id]) => {
    const s = current(); // What it was before is long, and nobody gives it back.
    if (id) { const { was, ...x } = holders(s).find(p => p.id === id) || stop(`There is no part "${id}"`); return say(JSON.stringify(x)) }
    const c = read(dirOf(s)), n = comments.open(s, dirOf(s)).length; say(`${s.id}: ${s.title}`, n && `${comments.waiting(n)}. See: comments`, `Turns: ${s.turns.map(t => t.name).join(', ')}${seenTo(s) ? `. New to the reader: ${s.turns.filter(t => newTo(s).includes(t.id)).map(t => t.name).join(', ')}` : ''}`, ...s.parts.map(p => `${p.id}  [${p.kind}${kindsOf(p) && ': ' + kindsOf(p)}] ${p.title}`), ...(s.issues || []).map(i => `${i.asks ? 'question' : 'issue'} ${i.id}  [${i.fixed ? (i.asks ? 'answered' : 'fixed') : choices[choiceOf(s, i, c)]?.name || (i.asks ? 'not answered' : 'not decided')}${fixesOf(s, i, c)}${kindsOf(i) && ': ' + kindsOf(i)}] ${i.title}`))
  } },
  find: { use: '[words]   in every summary', run: words => {
    const q = words.join(' ').toLowerCase().split(/\s+/).filter(Boolean), l = all(); if (!q.length) return say(...l.map(s => `${s.id}  ${s.title}  (${s.at.slice(0, 10)}, ${path.basename(path.dirname(s.repo))})`), !l.length && 'Nothing yet')
    const hits = l.flatMap(s => [...s.parts.map(p => [p, text(p)]), ...(s.issues || []).map(i => [i, text(i)])].filter(([, t]) => q.every(w => t.toLowerCase().includes(w))).map(([p, t]) => { const k = t.toLowerCase().indexOf(q[0]), near = k < p.title.length ? '' : `  …${t.slice(Math.max(0, k - 25), k + 45)}…`; return `${s.id}/${p.id}  ${p.title}${near}` }))
    say(...(hits.length ? hits : ['Nothing found']))
  } },
  sessions: { use: '[words] [--from <n>]   this project\'s sessions with an agent, the latest first', run: async (words, o) => say(...await sessions.list(at, cwd, words, o)) },
  past: { use: '<session>|this [<turn>|<from>-<to>] [<path>] [--from <turn>]   what happened in a session, by turn, one turn in full with its pictures, or the diff of one file in it', run: async (words, o) => say(...await sessions.past(words, o, { cwd, at })) },
  data: { use: '[type]   what is known of this project\'s data', run: ([id]) => { const k = known(at.repo); if (id) return say(JSON.stringify({ id, fields: k[id] || stop(`The type "${id}" is not known`) })); const l = Object.entries(k).map(([n, f]) => `${n}: ${f.map(x => x.name + (x.to ? ` → ${x.to}` : '')).join(', ')}`); say(...(l.length ? l : ['Nothing yet'])) } },
  attachments: { use: '[name]   the kinds there are and when to use which, or one\'s data', run: ([name]) => { if (!name) return say(...Object.entries(attachments).map(([n, d]) => `${n}: ${d.title}. ${d.when.join('. ')}.`)); const d = attachments[name] || stop(`No attachment "${name}". There are: ${Object.keys(attachments).join(', ')}`), pic = (k, v) => k === 'img' && name === 'live' ? undefined : typeof v === 'string' && v.startsWith('data:') ? '/path/to/picture.png' : ['diff', 'size', 'share', 'circles'].includes(k) && ['pair', 'flow'].includes(name) ? undefined : v; say(JSON.stringify(d.example, pic), d.note) } },
  compare: { use: '<folder before> <folder now> [--skip <rows>]   photographs, paired by their file names', run: ([a, b], o) => { if (!a || !b) stop('compare needs two folders'); const r = folders(a, b, cwd, +(o.skip || 0)); say(`${r.list.length} of ${r.both.length} differ`, ...r.list.map(f => `${(f.share * 100).toFixed(1).padStart(5)}%  ${f.name}`), ...r.only.map(([d, l]) => `Only in ${d}: ${l.join(', ')}`)) } },
  photograph: { use: '<folder> <address>... [--width 390] [--dark]   whole pages, that need no sign-in', run: async ([dir, ...urls], o) => { if (!urls.length) stop('photograph needs a folder and addresses');
    // Files are named from the folder they share, so that the same pages in another folder get the same names.
    const [first = [], ...others] = urls.map(u => new URL(u)).filter(u => u.protocol === 'file:').map(u => u.pathname.split('/').slice(0, -1)), shared = others.reduce((a, b) => a.slice(0, a.findIndex((x, i) => x !== b[i]) >>> 0), first)
    const taken = [], shots = urls.map(url => { const u = new URL(url), n = slug(u.protocol === 'data:' ? 'page' : u.pathname.replace(/\.\w+$/, '').split('/').slice(u.protocol === 'file:' ? shared.length : -2).join('/') + u.search + u.hash, taken); taken.push(n); return { url, file: path.resolve(cwd, dir, (n === 'part' ? 'home' : n) + '.png'), width: +(o.width || 390), scheme: o.dark ? 'dark' : 'light' } }); await photograph(shots); say(...shots.map(s => s.file)) } },
  picture: { use: '[--dark]   what is new, as a picture for the chat', run: async (_, o) => { const s = current(), html = path.join(dirOf(s), 'picture.html'), file = path.join(dirOf(s), 'new.png'); fs.writeFileSync(html, only(s, true)); try { await photograph([{ url: pathToFileURL(html).href, file, width: 760, scheme: o.dark ? 'dark' : 'light' }]) } finally { fs.rmSync(html, { force: true }) } say(file, await deaf(s)) } },
  check: { use: '   may a pull request be opened? Ends with 1 when not', run: async () => { const s = current(), { wait, open, later } = waits(s); if (wait.length) { process.exitCode = 1; return say('Do not open a pull request yet.', ...wait) } say('No comment and no issue stops a pull request.', open.length && ['Still open, from this session. It does not hold the pull request:', ...open].join('\n'), later.length && ['Remind the reader, after it, of:', ...later].join('\n'), !s.parts.some(p => p.kind === 'tested') && 'Nothing says where it was tested.', doubts(s, q => !s.shared || shared.mine(s, q.gone || madeOf(s, q))), ...(await silent(s)).map(a => `${a} does not answer, so its live view shows only the picture.`)) } },
  project: { use: '[--name "<name>" [--place "<place>"]]   what all sessions have done on this project, by feature: the outline. With a name: puts this repository in the project of that name, as the place that you call it, or else by its own name', run: (_, o) => {
    if (o.name !== undefined) { const name = o.name.trim(); if (!/[a-z0-9]/i.test(name) || name.length > 60) stop('A project needs a name'); const where = o.place?.trim().replace(/^@/, ''); project.nameIt(at.repo, { project: name, ...(where && { place: where }) }); return say(`This repository is in the project "${name}"${where ? `, as "${where}"` : ''}.`) }
    const name = projectHere(), p = project.collect(name), of = x => x.id.replace('.', '/'), first = x => x.tags.find(t => !t.startsWith('@')) || ''
    say(`${name}: ${p.turns.length} ${p.turns.length === 1 ? 'session' : 'sessions'}`, ...p.turns.map(t => `  ${t.id}  ${t.name}${t.artifact ? `  ${t.artifact}` : ''}`), ...[...new Set(p.parts.map(first))].flatMap(f => [f || 'Tied to no feature', ...p.parts.filter(x => first(x) === f).map(x => `  ${of(x)}  ${x.title}${x.tags.length > 1 ? `  (${x.tags.filter(t => t !== f).map(says).join(', ')})` : ''}`)]), p.left.length && ['Left', ...p.left.map(i => `  ${i.ref}  ${i.title}  (${i.choice})`)].join('\n'))
  } },
  gather: { use: '<file or folder>...   the summaries of other sessions, or a whole project, from the files of their artifacts, into this project. Under any names, and again when they are newer', run: from => {
    if (!from.length) stop('gather needs the files, or the folder they are in'); const name = projectHere(), { states, found } = artifact.unpack(from.map(f => path.resolve(cwd, f))), other = states.find(o => o.sources && slug(o.project?.name || '') !== slug(name)); if (other) stop(`That is the project "${other.project?.name}", and this repository is in "${name}". If they are one: project --name "${other.project?.name}"`)
    const got = states.flatMap(o => o.sources || [{ summary: { ...o.summary, project: name }, choices: o.choices }]), fresh = got.filter(x => { page({ project: { id: 'x', title: name, turns: x.summary.turns, parts: x.summary.parts, left: [] } }); return project.keepSource(name, x) }), address = states.find(o => o.project?.artifact)?.project.artifact
    // What the artifact has already is never sent again, and need not be here.
    const dir = project.folderOf(name), there = artifact.thereIn(states); artifact.putBack(found, dir); if (there) artifact.keepState(states.find(o => o.sources), dir); if (address || there) project.keepAbout({ ...project.about(name), ...(address && { artifact: address }), ...(there && { there }) }); const p = project.collect(name); project.gatherPictures(p, name)
    const has = project.about(name).there || [], away = lost(p, dir), missing = away.filter(i => !has.includes(i))
    say(`${name}: ${p.turns.length} sessions, ${fresh.length} of them new or newer. Pictures: ${found.length}`, away.length > missing.length && `Only in the project's artifact: ${away.length - missing.length}. The page does without them here, so leave them there.`, missing.length && `Neither here nor in the project's artifact: ${missing.map(i => 'img/' + i).join(', ')}. Get them from the artifact of their session, and gather again.`)
  } },
  page: { use: '[folder] [--all] [--project]   the page as files, for an artifact, and which of them to publish: what is not there yet, or all. With a folder they are copied there. --project: the page of the project. Of a shared summary it is only the page that reads the database, and is published once, and again when the tool is a newer one', run: async ([folder], o) => {
    const name = o.project && projectHere(), p = name && project.collect(name), s = p ? { ...p, ...project.about(name) } : current()
    if (!p && s.shared) {
      const f = path.join(folder ? path.resolve(cwd, folder) : path.join(away() ? path.join(beside(), '.living-summary', s.id) : dirOf(s), 'page'), 'index.html'), moves = !shared.hasEntries(dirOf(s)); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, await sharedPage(s.shared)); fs.writeFileSync(path.join(dirOf(s), 'index.html'), only(s))
      return say(`Publish this file${s.artifact || moves ? ` to ${s.artifact || 'the artifact that its state.json came from'}` : ` as a new artifact with the title "${artifact.titled(s.shared)}"`}:`, JSON.stringify([{ as: 'index.html', path: f }]), moves && 'Only over the version that state.json was downloaded from: give it as the base version, and never a newer one. If that is refused, another session was first: begin again from the new state.json', moves && 'Remove: ["state.json"]', `With the label, each time, since a search finds it by that: ${artifact.labelOf(s)}`, `Then declare its capabilities, all at once: ${JSON.stringify(mayShared)}`, `When it is there: published <its address>, then: send${moves ? ' --first' : ''}`)
    }
    const dir = p ? project.folderOf(name) : dirOf(s), f = path.join(dir, 'index.html'); fs.mkdirSync(dir, { recursive: true })
    if (p && !p.turns.length) stop(`No session has done anything in the project "${name}" yet`); fs.writeFileSync(f, p ? page({ project: p }) : only(s)); const to = folder ? path.resolve(cwd, folder) : away() && path.join(beside(), '.living-summary', s.id), { files, remove } = p ? artifact.packProject(p, name, { ...o, to }) : artifact.pack(s, { ...o, to }), old = !o.all && (s.artifact || (p && s.there && 'the artifact that its state.json came from'))
    say(!to && f, `Publish these ${files.length} files${old ? ` to ${old}` : ` as a new artifact with the title "${artifact.titled(p ? name : s.title)}"${p ? '' : `, or "${artifact.titled('<session name>')}" if you know what this session is called`}`}:`, JSON.stringify(files), `With the label, each time, since a search finds it by that: ${p ? artifact.projectLabel(name) : artifact.labelOf(s, s.branches.includes(at.branch) ? at.branch : s.branches.at(-1))}`, files.length > artifact.MOST && `One publish takes ${artifact.MOST} files, so begin with index.html, and send state.json last: it says which pictures are there.`, remove.length && `Remove: ${JSON.stringify(remove)}`, !old && !p && `Then declare its capabilities, all at once: ${JSON.stringify(may)}`, `When it is there: published <its address>${p ? ' --project' : ''}`)
  } },
  published: { use: '<address> [--project]   the files that page named last are in the artifact at this address now', run: ([address], o) => { if (!/^https:\/\//.test(address || '')) stop('published needs the address of the artifact')
    if (o.project) { const name = projectHere(), there = artifact.packed(project.folderOf(name)); project.keepAbout({ ...project.about(name), artifact: address, there }); return say('Saved. The pages of the sessions link to it from now on.') }
    const s = current(); if (s.shared) { s.artifact = address; commit(s); return say(`Saved. Now: send${shared.hasEntries(dirOf(s)) ? '' : ' --first'}`) }
    s.there = artifact.packed(dirOf(s)); s.artifact = address; commit(s); say(`Saved. ${s.there.length} ${s.there.length === 1 ? 'picture is' : 'pictures are'} there.`) } },
  restore: { use: '<file or folder>... [--another]   a summary from its artifact, on a computer that does not have it: from state.json and what there is of img/, under any names, or for a shared one the collection entries of its database. Again with more pictures: adds them', run: (from, o) => {
    if (!from.length) stop('restore needs the files, or the folder they are in')
    const places = from.map(f => path.resolve(cwd, f)), all_ = places.flatMap(f => fs.statSync(f, { throwIfNoEntry: false })?.isDirectory() ? artifact.filesIn(f) : fs.existsSync(f) ? [f] : stop(`There is no file or folder ${f}`)), entries = docsIn(all_.filter(f => !/\.(jpe?g|png|webp)$/i.test(f))).filter(isEntry), mine = here(at).find(x => x.shared && shared.hasEntries(dirOf(x)))
    if (entries.length) {
      const first = takenIn(null, path.join(home(), 'data', 'none'), entries), s = { ...first.s, repo: at.repo, branches: [at.branch] }, was = all().find(x => x.id === s.id); if (was) stop(`${s.id} is here already. Take these in with: take <file>`); if (!s.shared) stop('These entries do not say whose project they are of'); if (kept.includes(s.id)) stop(`A summary cannot be named "${s.id}"`); free(o)
      const got = shared.takeEntries(null, dirOf(s), entries); got.keep(); commit(s); shared.putBack(dirOf(s), got.pictures, all_); const l = lost(s, dirOf(s)); for (const p of holders(s)) drawn(s, p.attachments)
      return say(`Restored ${s.id}: ${s.title}`, ...first.says().slice(1), l.length && `Nothing is wrong with the pictures: ${l.length} of them stay in the artifact, and are not needed here. Only to compare with one, download it and restore it: ${l.slice(0, 5).map(n => `${n} is ${got.pictures[n]?.asset ? `the upload ${got.pictures[n].asset}` : `img/${n}`}`).join(', ')}${l.length > 5 ? ' ...' : ''}`, 'Take in the collections choices, comments and seen with: take <file>. Go on with: turn "<name>"')
    }
    if (mine && all_.every(f => /\.(jpe?g|png|webp)$/i.test(f))) return say(`Pictures added: ${shared.putBack(dirOf(mine), shared.picturesIn(dirOf(mine)), all_)}`)
    const got = artifact.unpackOne(from.map(f => path.resolve(cwd, f))), has = all().find(s => s.id === got.summary.id), more = s => { const l = lost(s, dirOf(s)); return l.length && `Not on this computer: ${l.map(i => 'img/' + i).join(', ')}. The page does without them. To compare with one, or to put it in the picture for the chat, get it from the artifact and restore again.` }
    if (has) { artifact.putBack(got.found, dirOf(has)); return say(`${has.id} is here already, and stays as it is. Pictures added: ${got.found.length}`, more(has)) }
    free(o); if (kept.includes(got.summary.id)) stop(`A summary cannot be named "${got.summary.id}"`)
    // Drawn before it is saved, so that nothing is kept that cannot be shown. It belongs to the branch that is worked on here.
    const s = { ...got.summary, repo: at.repo, branches: [...new Set([...(got.summary.branches || []), at.branch])], there: Object.keys(got.pictures) }; page({ summaries: [s], choices: got.choices, comments: got.comments })
    artifact.putBack(got.found, dirOf(s)); artifact.keepState(got, dirOf(s)); if (s.project && !at.folder && project.projectAt(at) !== s.project) project.nameIt(at.repo, { project: s.project, ...(s.from && { place: s.from }) }); save(dirOf(s), Object.entries(got.choices)); comments.save(dirOf(s), Object.entries(got.comments)); commit(s); for (const p of holders(s)) drawn(s, p.attachments)
    say(`Restored ${s.id}: ${s.title}`, more(s), s.shared && 'This is how a shared summary was kept before version 0.7.0. Now it is in the database of its artifact. If the collection entries there has something already, restore from that instead. Else move it now, before you change anything: page', !s.shared && 'What the reader wrote since is in the artifact\'s database. Go on with: turn "<name>"')
  } },
  site: { use: '<new folder> [--comments]   a copy for any website, with the apps in it. Read it through before others can see it', run: ([to], o) => {
    if (!to) stop('site needs a new folder'); const whole = current(), from = dirOf(whole), { own: s, gone } = withApps(whole, from), out = path.resolve(cwd, to); if (fs.existsSync(out)) stop(`${out} is there already. Give a new folder`)
    const html = page({ summaries: [{ ...s, seen: seenTo(s) }], choices: read(from), comments: o.comments ? comments.read(from) : {}, site: true }), pictures = [...new Set(html.match(/img\/[0-9a-f]+\.\w+/g))], apps = copiesIn(s), missing = pictures.filter(f => !fs.existsSync(path.join(from, f)))
    if (missing.length) stop(`Not on this computer: ${missing.join(', ')}. Get them from the artifact and restore again, then make the copy`)
    // Half a copy is not left behind: the next try needs a new folder.
    try {
      fs.mkdirSync(path.join(out, 'img'), { recursive: true }); for (const f of pictures) fs.copyFileSync(path.join(from, f), path.join(out, f)); for (const id of apps) publish(id, from, path.join(out, 'live', id))
      // GitHub Pages leaves out names that begin with "_" without it.
      fs.writeFileSync(path.join(out, '.nojekyll'), ''); fs.writeFileSync(path.join(out, 'index.html'), html)
    } catch (e) { fs.rmSync(out, { recursive: true, force: true }); throw e }
    say(out, `The page, ${pictures.length} pictures and ${apps.length} apps. Nothing on it can be saved.`, gone.length && `Not on this computer: ${gone.length} apps. The page shows their pictures instead. To have them in it, give their "folder" again.`) } },
  manual: { use: '[folder] [--checked <part>]   how each feature is used now, as a page for whoever uses it: made of the steps (howto) in this summary. Says which steps are older than the last change to their feature. --checked: the steps of this part were looked at, and still hold', run: ([folder], o) => {
    const s = current(); if (o.checked !== undefined) {
      const p = s.parts.find(p => p.id === o.checked) || stop(`There is no part "${o.checked}"`); if (!manual.confirm(s, p)) stop(`"${p.title}" has no steps`); commit(s)
      return say(`Saved: the steps of ${p.id} still hold`, s.shared && 'For the other sessions: send')
    }
    const { length } = s.parts.filter(p => manual.has(p)), none = manual.untaught(s), wait = manual.waiting(s); if (!length) stop(`Nothing in this summary says how something is used${wait.length ? `, but for what is not in the project yet: ${wait.map(p => p.id).join(', ')}` : ''}. Give the steps of each feature: attachments howto`)
    const f = path.join(folder ? path.resolve(cwd, folder) : path.join(away() ? path.join(beside(), '.living-summary', s.id) : dirOf(s), 'manual'), 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, manual.manual(s))
    say(f, `The steps of ${length} ${length === 1 ? 'part' : 'parts'}.`, doubts(s), none.length && `Without steps, so not in it: ${none.join(', ')}. Give them to those that somebody uses`, wait.length && `Left out, since they are not in the project yet: ${wait.map(p => p.id).join(', ')}`, away() && `To show it, publish it as an artifact of its own: ${JSON.stringify([{ as: 'index.html', path: f }])} with the title "Manual: ${manual.nameOf(s)}", or to the one that has that title already`)
  } },
  serve: { use: `[--port ${PORT}]   shows the pages to this computer only, until it is stopped`, run: async (_, o) => {
    const port = +(o.port ?? PORT), s = here(at)[0], url = p => `${local(p)}${s ? s.id + '/' : ''}`
    if (port && await running(port)) return say(url(port), 'It is already running.', pane())
    say(url(await keepServing(port)), pane())
  } },
  version: { use: '[--no]   which version this is, and if a newer one is out, how to update. --no: the reader does not want that one, so it is not brought up again', run: async (_, o) => {
    const v = await versions.newest(), out = versions.newer(v, versions.version); if (!v) return say(versions.version, 'The newest one is not known: there was no answer, or it is turned off')
    if (o.no) { if (!out) stop(`This is ${versions.version}, and there is no newer one to say no to`); versions.skip(v); return say(`Saved: ${v} is not brought up again. The one after it is`) }
    say(versions.version, out ? versions.news(v) : 'There is no newer one')
  } },
}
// An address in the chat opens in the reader's own browser, away from the chat.
const pane = () => away() ? 'Only you reach this address: the reader\'s browser is on another computer. Show them the artifact: page' : 'Open it yourself in the browser pane beside the chat, in a tab of its own, or in the tab that has it already, and show the pane. Open everything else in other tabs. Do not write the address in the chat. Then run listen in the background, so that what the reader writes on the page reaches you.'
// A container's own folders may not be published from, only the one that is worked in. Beside the repository, so that nothing of it is committed.
const beside = () => at.folder ? cwd : path.dirname(path.basename(at.repo) === '.git' ? path.dirname(at.repo) : at.repo)
// What the page needs in an artifact: a place for what the reader writes, where only the owner and editors write, and a way to send it.
const may = { db: { rules: ['choices', 'comments', 'seen', 'sent'].map(path => ({ path, read: 'view', write: 'admin' })) }, comments: {} }
// A shared one also keeps its entries there, and its pictures as uploads.
const mayShared = { ...may, db: { rules: [{ path: 'entries', read: 'view', write: 'admin' }, ...may.db.rules] }, assets: {} }
const flags = ['first', 'all', 'another', 'comments', 'dark', 'earlier', 'for-good', 'off', 'no', 'open', 'project'], options = { start: ['turn', 'asked', 'another', 'at', 'shared'], comments: ['all'], send: ['first'], turn: ['at'], add: ['turn'], remove: ['earlier', 'for-good', 'summary'], issue: ['text', 'attach', 'change', 'tag', 'turn'], tag: ['off'], fixed: ['turn'], suggest: ['text', 'withdraw'], choose: ['said', 'fix'], question: ['text', 'attach', 'change', 'tag', 'turn'], answered: ['said'], answer: ['open', 'short'], compare: ['skip'], photograph: ['width', 'dark'], picture: ['dark'], page: ['all', 'project'], published: ['project'], project: ['name', 'place'], restore: ['another'], site: ['comments'], serve: ['port'], listen: ['port'], manual: ['checked'], sessions: ['from'], past: ['from'], version: ['no'] }
const help = () => ['living-summary <command>, for the summary of this branch (or --on <id>)', ...Object.entries(commandsOf).map(([n, c]) => `  ${n} ${c.use.trim()}`)].join('\n')
try {
  if (+process.versions.node.split('.')[0] < 22) stop(`Node 22 or later is needed, and this is ${process.version}`)
  const [asked, ...rest] = process.argv.slice(2), name = asked === 'drawings' ? 'attachments' : asked, c = Object.hasOwn(commandsOf, name || '') && commandsOf[name]
  if (!name || name === 'help' || name === '--help') console.log(help()); else {
    if (!c) stop(`Unknown command "${name}". There are: ${Object.keys(commandsOf).join(', ')}`)
    const words = [], o = {}
    for (let i = 0; i < rest.length; i++) { const w = rest[i]; if (!w.startsWith('--')) { words.push(w); continue } const k = w.slice(2); if (k !== 'on' && !options[name]?.includes(k)) stop(`Unknown option "${w}". Use: ${name} ${c.use.trim()}`); if (flags.includes(k)) o[k] = true; else { if (rest[i + 1] === undefined) stop(`${w} needs a value`); o[k] = rest[++i] } }
    on = o.on; await c.run(words, o)
  }
} catch (e) { console.error(e.message); process.exitCode = 1 }
