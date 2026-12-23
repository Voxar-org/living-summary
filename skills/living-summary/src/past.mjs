// What an agent is told of sessions that were: the outline of one, one turn of it, one file's changes. It is as short as it can be, says what is not known instead of guessing it, and goes nowhere but to whoever ran the command.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { all, ask, away, home, place, slashed } from './store.mjs'
import { bytesOf, copied, fromFile, hunksOf, inFolder, mainOf, ofProject, read, rootOf, sessions } from './transcript.mjs'
import { magick } from './magick.mjs'

const PAGE = 40, SESSIONS = 20
const two = n => String(n).padStart(2, '0'), minute = at => { const d = new Date(at); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}` }, clock = at => minute(at).slice(11)
const some = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`, cut = (t, n) => t.length > n ? t.slice(0, n).trimEnd() + '…' : t
// What a program put around the words, such as an element that was pointed at, stands in a tag of its own.
const bare = t => t.replace(/<\/?[a-z][\w-]*(\s[^<>]*)?>/gi, ' ').replace(/\s+/g, ' ').trim(), words = (t, n) => cut(bare(t.replace(/<([a-z]+(?:-[a-z]+)+)\b[\s\S]*?<\/\1[^>]*>/g, ' ')) || bare(t) || 'a picture', n), asked = (t, n) => t.said.length ? `"${words(t.said[0].text, n)}"` : `begun without a person${t.told ? `: "${words(t.told, n)}"` : ''}`
const long = (t, n) => t.length > n ? `${t.slice(0, n).trimEnd()}… (cut, ${t.length - n} more signs)` : t
const shortId = id => id.slice(0, 8), and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`
// 1, 2, 3, 7 as "1–3, 7".
function spans(l) { const out = []; for (const n of new Set(l)) { const s = out.at(-1); s && s[1] === n - 1 ? s[1] = n : out.push([n, n]) } return cut(out.map(([a, b]) => a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(', '), 120) }
const turnsAre = l => `turn${new Set(l).size === 1 ? '' : 's'} ${spans(l)}`

// Its own project's files are named from its root, others' with the project before them.
const nameOf = (f, main) => f.main === main ? f.rel : f.main ? `${path.basename(f.main)}/${f.rel}` : f.rel.startsWith(slashed(os.homedir()) + '/') ? '~' + f.rel.slice(os.homedir().length) : f.rel
const lines = f => f.binary ? 'binary' : [f.added && `+${f.added}`, f.removed && `−${f.removed}`].filter(Boolean).join(' '), about = (f, main) => [nameOf(f, main), lines(f), f.deleted ? '(gone)' : f.created && '(new)'].filter(Boolean).join(' ')
// The files that say most of what was done come first: tests, and what a tool wrote, after the others.
const aside = f => /(^|\/)(__tests__|tests?|spec|generated|snapshots?|meta)\/|\.(test|spec)\.|(^|[-.])lock\b/i.test(f.rel), biggest = t => [...t.files.values()].sort((a, b) => aside(a) - aside(b) || b.added + b.removed - a.added - a.removed)
const of = (t, kind) => t.events.filter(e => e.kind === kind), before = t => t.pictures.filter(p => p.at < t.first).length
const commitOf = (c, n = 90) => `${c.short || c.sha.slice(0, 7)} ${cut(c.subject || '', n)}`.trim() + (c.perhaps ? ' ?' : ''), links = t => [...new Set(of(t, 'pr').map(p => p.url || 'opened, its address was not told'))]

function did(t, main) {
  const f = biggest(t), runs = of(t, 'test'), pr = links(t), n = t.pictures.length, b = before(t)
  return [f.length && f.slice(0, 5).map(x => about(x, main)).join(', ') + (f.length > 5 ? `, +${f.length - 5} more files` : ''), t.commits.length && `Commits: ${t.commits.slice(0, 4).map(c => commitOf(c, 50)).join(', ')}${t.commits.length > 4 ? `, +${t.commits.length - 4} more` : ''}`,
    n && `Pictures: ${n}${b ? `, ${b} before the change` : ''}`, runs.length && `Tests: ${some(runs.length, 'run')}${runs.length > 1 ? ', the last' : ''}: ${runs.at(-1).result}`, pr.length && `Pull request: ${pr.join(', ')}`].filter(Boolean).join('. ')
}

// ---- What a summary has of it
// Which turn of a session each turn of a summary is: the last one that had begun by then. On another branch it may be another session's, so there it has to have the very time, which one that was made from here has. That is without its seconds.
function covered(s, turns, same) { const out = new Map(), end = turns.reduce((m, t) => t.end > m ? t.end : m, ''); for (const x of s.turns) if (x.at) { const m = minute(x.at), t = turns.findLast(t => minute(t.at) <= m); if (t && m <= minute(end) && (same || minute(t.at) === m)) out.set(t.n, x.name) } return out }
// The summaries of the repositories a session worked in, each with the turns it has.
function had(session, summaries) {
  const seen = new Map(), add = (repo, branch) => seen.set(repo, [...(seen.get(repo) || []), branch]); for (const [cwd, branch] of session.places) add(rootOf(path.join(cwd, 'x'))?.common || slashed(cwd), branch)
  // Of another project only the branch it has now is known.
  const others = new Map(session.turns.flatMap(t => of(t, 'change').map(e => rootOf(e.path))).filter(r => r && !seen.has(r.common)).map(r => [r.root, r.common])); for (const [root, repo] of others) add(repo, place(root).branch)
  return summaries.filter(s => seen.has(s.repo)).map(s => ({ s, turns: covered(s, session.turns, s.branches.some(b => seen.get(s.repo).includes(b))) })).filter(x => x.turns.size)
}

// ---- What nobody can tell from here
function missing({ turns, notes }) {
  const changed = turns.filter(t => t.changed), shots = turns.flatMap(t => of(t, 'picture')), between = (a, b) => shots.some(p => p.at >= a && p.at < b), n = l => l.map(t => t.n)
  // A picture shows how it was before this change when nothing was changed between the two.
  const none = changed.filter((t, i) => !between(changed[i - 1]?.last || changed[i - 1]?.first || '', t.first)), after = changed.filter(t => !between(t.first, t.next || '9')), perhaps = changed.filter(t => t.commits.some(c => c.perhaps)), gone = changed.flatMap(t => t.commits.filter(c => c.gone).map(c => `${c.sha.slice(0, 7)} (turn ${t.n})`))
  return [none.length && [`No picture before the change: ${turnsAre(n(none))}`, none], after.length && [`No picture after the change: ${turnsAre(n(after))}`, after], perhaps.length && [`Commits with ? are known by their time alone, since the folder they were made in is gone (${turnsAre(n(perhaps))})`, perhaps], gone.length && [`Commits that are not in git any more: ${cut(gone.join(', '), 200)}`], notes.unfound.length && [`Commits that were made and are not found: ${turnsAre(notes.unfound)}`],
    notes.lost.length && [`${some(notes.lost.length, 'subagent')} with no transcript here, so what they changed is known only if it was committed (${turnsAre(notes.lost)})`], notes.blind && [`What ${some(notes.blind, 'shell command')} changed was not kept, so it is known only if it was committed`], notes.bad && [`${some(notes.bad, 'line')} could not be read`]].filter(Boolean)
}

// ---- Finding one
const wants = 'past needs a session: an id from "sessions", a file, or "this"'
function find(id, cwd) {
  const none = name => new Error(`There is no transcript of ${name}. See: sessions`)
  if (!id) throw new Error(wants)
  if (id === 'this') {
    const own = process.env.CLAUDE_CODE_SESSION_ID || process.env.CLAUDE_SESSION_ID, s = own ? sessions().find(s => s.id === own) : inFolder(cwd)[0]; if (!s && away()) throw new Error('A chat on claude.ai keeps no transcript where the agent can read it. Make the earlier turns from what you know of this chat, and check them against git and the code'); if (!s) throw none(own ? `this session, ${own}` : 'a session in this folder')
    return [s, own ? 'this session' : 'the latest one in this folder, since the environment names none']
  }
  const file = path.resolve(cwd, id); if (id.endsWith('.jsonl') && fs.existsSync(file)) { const s = fromFile(file); return [sessions().find(x => x.files.includes(file)) || s] }
  const l = sessions().filter(s => s.id.startsWith(id)), s = l.find(s => s.id === id) || l[0]; if (!s) throw none(`"${id}"`); if (l.length > 1 && s.id !== id) throw new Error(`"${id}" begins more than one: ${cut(l.map(s => s.id).join(', '), 300)}`)
  return [s]
}
const startOf = o => { if (o.from === undefined) return 1; if (!/^[1-9]\d*$/.test(o.from)) throw new Error('--from needs a number'); return +o.from }

// ---- The answers
export async function list(at, cwd, search, o) {
  // Each of the project's folders: where the repository is, and its worktrees, also those that lie elsewhere.
  const dirs = [...new Set([mainOf(at.repo), ...(ask(cwd, ['worktree', 'list', '--porcelain']) || '').split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice(9))])], known = await ofProject(dirs), mine = all().filter(s => s.repo === at.repo)
  if (!known.length) return ['No session of this project has a transcript here']
  const q = search.join(' ').toLowerCase().split(/\s+/).filter(Boolean), from = startOf(o), out = []; let n = 0, left = known.length
  for (const k of known) {
    if (out.length === SESSIONS) break; left--
    if (!q.length && ++n < from) continue
    const s = await read(k, { git: false }); if (!s.turns.length || !q.every(w => s.turns.some(t => t.said.some(x => x.text.toLowerCase().includes(w))))) continue
    if (q.length && ++n < from) continue
    const fork = await copied(s, known), own = s.turns.filter(t => !fork?.turns.includes(t.n)), changed = own.filter(t => t.changed), best = had(s, mine).map(x => [x.s, changed.filter(t => x.turns.has(t.n)).length]).sort((a, b) => b[1] - a[1])[0]
    // One that is only a copy, with nothing asked in it, is not one more.
    if (!own.length) continue
    out.push(`${shortId(s.id)}  ${minute((own[0] || s.turns[0]).at).slice(0, 10)}  ${changed.length} of ${some(own.length, 'turn')} changed something  ${asked(own[0] || s.turns[0], 80)}  ${best?.[1] ? `summary ${best[0].id}: ${best[1]} of ${changed.length}` : 'no summary'}${fork ? `, goes on from ${shortId(fork.from)}` : ''}`)
  }
  return [...(out.length ? out : ['No session has that']), left > 0 && `${left} older. See: sessions ${search.join(' ')}${q.length ? ' ' : ''}--from ${n + 1}`]
}

export async function past([id, which, file], o, { cwd, at }) {
  const [found, how] = find(id, cwd), s = await read(found), main = mainOf(at.repo)
  if (which !== undefined) {
    const [, a, b = a] = which.match(/^(\d+)(?:-(\d+))?$/) || [], l = s.turns.filter(t => t.n >= +a && t.n <= +b); if (!l.length) throw new Error(`There is no turn ${/^\d+$/.test(which) ? which : `"${which}"`}. It has ${some(s.turns.length, 'turn')}`)
    return file === undefined ? one(s, l, which, main) : diff(l, file, main)
  }
  const from = startOf(o), shown = s.turns.slice(from - 1, from - 1 + PAGE), short = shortId(s.id), summaries = had(s, all()), fork = await copied(s, sessions()), out = []
  out.push(`${short}${how ? ` (${how})` : ''}: ${some(s.turns.length, 'turn')}, ${s.turns.filter(t => t.changed).length} changed something${s.turns.length ? `, ${minute(s.turns[0].at)} to ${minute(s.turns.at(-1).end)}. One in full: past ${short} <turn>, or <from>-<to> for some as one` : ''}`)
  if (fork) out.push(`${fork.turns.length === 1 ? `Turn ${fork.turns[0]} is` : `Turns ${fork.turns.length === 2 ? and(fork.turns) : spans(fork.turns)} are`} copied from ${shortId(fork.from)}, which this goes on from`)
  let still = []; const quiet = () => { if (!still.length) return; const n = still.reduce((n, t) => n + t.pictures.length, 0); out.push(`${spans(still.map(t => t.n))}  nothing changed: ${still.slice(0, 5).map(t => asked(t, 50)).join(', ')}${still.length > 5 ? ', …' : ''}${n ? ` (${some(n, 'picture')})` : ''}`); still = [] }
  for (const t of shown) {
    if (!t.changed) { still.push(t); continue } quiet()
    const names = summaries.filter(x => x.turns.has(t.n)).map(x => ` = "${x.turns.get(t.n)}" in ${x.s.id}`).join('')
    out.push(`${t.n}  ${minute(t.at)}  ${asked(t, 90)}${t.said[0]?.queued && t.n > 1 ? ` (while it worked on ${t.n - 1})` : ''}${names}`, `   ${did(t, main)}`)
  }
  quiet(); if (from - 1 + PAGE < s.turns.length) out.push(`${s.turns.length - from + 1 - PAGE} more: past ${short} --from ${from + PAGE}`)
  const gaps = missing(s); return [...out, gaps.length ? 'Missing:' : s.turns.length && 'Nothing is missing that can be told from a transcript', ...gaps.map(([l]) => '- ' + l)]
}

function one(s, l, which, main) {
  const t = l.length === 1 ? l[0] : joined(l), said = l.flatMap(t => t.said), f = biggest(t), runs = of(t, 'test'), text = of(t, 'text').findLast(e => !e.side), gaps = missing(s).filter(([, turns]) => turns?.some(x => l.includes(x))).map(([line]) => line.split(':')[0].toLowerCase())
  const known = f => [!f.tools.length && f.from.some(e => e.kind === 'commit') ? 'by a command, seen in the commit' : [...f.tools, ...f.from].some(e => e.shell) && 'by a command', [...f.tools, ...f.from].some(e => e.side) && 'by a subagent'].filter(Boolean)
  const pictures = shots(s, t, which)
  return [`${l.length === 1 ? 'Turn' : 'Turns'} ${which} of ${s.turns.length}, ${minute(t.at)} to ${minute(t.end)}. In a summary: turn "<name>" --at "${minute(t.at)}"`,
    said.length ? `Asked: ${long(said[0].text || '(a picture)', 2500)}` : `No person asked for this${t.told ? `. It was told: ${long(t.told, 2500)}` : ''}`, ...said.slice(1, 11).map(x => `Then, ${clock(x.at)}: ${long(x.text || '(a picture)', 400)}`), said.length > 11 && `And ${said.length - 11} more messages`,
    f.length ? `Changed. One's diff: past ${shortId(s.id)} ${which} <path>` : 'Nothing was changed', ...f.slice(0, 30).map(x => `  ${[about(x, main), ...known(x)].join(', ')}`), f.length > 30 && `  ${f.length - 30} more`, t.aside > 0 && `  and notes or trials outside the project, not counted`,
    t.commits.length && 'Commits:', ...t.commits.slice(0, 20).map(c => `  ${commitOf(c)}${c.merge ? ' (a merge)' : ''}${c.gone ? ' (not in git any more)' : ''}`), t.commits.length > 20 && `  ${t.commits.length - 20} more`,
    runs.length && 'Tests:', runs.length > 10 && `  ${runs.length - 10} earlier runs`, ...runs.slice(-10).map(r => `  ${clock(r.at)}  ${cut(r.what, 120)}: ${r.result}`), links(t).length && `Pull request: ${links(t).join(', ')}`,
    ...pictures, text && `The agent's last words, which are not proof: ${long(text.text, 1500)}`, gaps.length && `Missing: ${gaps.join(', ')}`]
}
// Several turns as one, for what was asked in more than one message.
function joined(l) {
  const files = new Map(), shots = new Map(), firsts = l.map(t => t.first).filter(Boolean)
  for (const t of l) { for (const [k, f] of t.files) { const w = files.get(k); files.set(k, w ? { ...w, added: w.added + f.added, removed: w.removed + f.removed, created: w.created || f.created, deleted: f.deleted, from: [...w.from, ...f.from], tools: [...w.tools, ...f.tools] } : f) } for (const p of t.pictures) { const w = shots.get(p.hash); shots.set(p.hash, w ? { ...w, also: [...w.also, p.at, ...p.also] } : p) } }
  return { ...l[0], end: l.at(-1).end, events: l.flatMap(t => t.events), commits: l.flatMap(t => t.commits), aside: l.reduce((n, t) => n + t.aside, 0), files, pictures: [...shots.values()], first: firsts[0] }
}

// Writes the pictures of a turn beside the summaries, outside every repository, and says what each is.
function shots(s, t, which) {
  if (!t.pictures.length) return []
  const dir = path.join(home(), 'past', s.id); fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const out = t.pictures.map((p, i) => {
    const name = `${which}-${i + 1}-${p.hash.slice(0, 6)}.png`, file = path.join(dir, name); let wrong = ''
    if (!fs.existsSync(file)) {
      const d = bytesOf(p)
      if (d.subarray(1, 4).toString() === 'PNG') fs.writeFileSync(file, d); else { const part = file + '.part'; fs.writeFileSync(part, d); try { magick([part, 'png:' + file]) } catch (e) { wrong = `, could not be written: ${e.message}` } finally { fs.rmSync(part, { force: true }) } }
    }
    return `  ${name}  ${clock(p.at)}, ${t.first ? (p.at < t.first ? 'before the change' : 'after the change began') + ', ' : ''}${p.by === 'the person' ? 'from the person' : p.by}${p.also.length ? `, again ${cut(p.also.map(clock).join(', '), 40)}` : ''}${wrong}`
  })
  return [`Pictures, in ${dir}:`, ...out.slice(0, PAGE), out.length > PAGE && `  ${out.length - PAGE} more there`]
}

function diff(l, given, main) {
  const file = slashed(given)
  const files = new Map(); for (const t of l) for (const [k, f] of t.files) files.set(k, { f, from: [...(files.get(k)?.from || []), ...f.from] })
  const all = [...files.values()].map(x => ({ ...x, name: nameOf(x.f, main) })), hits = all.filter(x => x.name === file || x.name.endsWith('/' + file) || file.endsWith('/' + x.f.rel)), [x] = hits
  if (hits.length !== 1) throw new Error(`${hits.length ? `"${file}" is more than one file` : `"${file}" was not changed there`}. ${hits.length ? 'They are' : 'These were'}: ${cut((hits.length ? hits : all).map(x => x.name).join(', '), 600) || 'none'}`)
  const text = x.from.flatMap(e => {
    if (e.kind === 'commit') { const l = (ask(e.repo, [...(e.base ? ['diff', e.base] : ['show', '--format=']), '--no-renames', e.sha, '--', x.f.rel]) || '').split('\n'), i = l.findIndex(x => x.startsWith('@@')); return i < 0 ? [] : l.slice(i).map(x => x.startsWith('@@') ? '@@' : x) }
    return hunksOf(e).flatMap(h => ['@@', ...h])
  }), kept = []; let size = 0
  for (const l of text) { if (kept.length === 200 || size > 7000) break; kept.push(cut(l, 300)); size += l.length }
  return [`${x.name}: ${lines(x.f) || 'its lines were not kept'}`, ...kept, text.length > kept.length && `${text.length - kept.length} more lines`]
}
