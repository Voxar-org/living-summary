// The command an agent runs. Each answer is a few lines: what an agent reads costs.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { all, dirOf, here, holders, home, keep, kept, moveAway, newTo, place, renamed, seenTo, slug } from './store.mjs'
import { putIn, timeOf } from './turns.mjs'
import { choiceOf, choices, choicesOf, read, save, sorted } from './issues.mjs'
import * as comments from './comments.mjs'
import { waits } from './check.mjs'
import { page } from './page.mjs'
import { attachments } from './attachments/index.mjs'
import { fill, known, remember } from './data.mjs'
import { stamp } from './stamp.mjs'
import { folders, takeIn } from './pictures.mjs'
import { photograph } from './browser.mjs'
import { keepServing } from './renew.mjs'
import { copiesIn, publish, silent, takeLive, tidy } from './live.mjs'
import * as sessions from './past.mjs'

const cwd = process.env.LIVING_SUMMARY_CWD || process.cwd(), say = (...l) => console.log(l.filter(Boolean).join('\n')), stop = m => { throw new Error(m) }
const at = place(cwd), PORT = +(process.env.LIVING_SUMMARY_PORT || 8198), bullets = l => l.map(x => '- ' + x)
let on
const current = () => { const s = on ? all().find(s => s.id === on) : here(at)[0]; return s || stop(on ? `There is no summary "${on}". See: find` : `There is no summary for ${at.branch ? `the branch "${at.branch}"` : 'this folder'}. Begin with: start "<title>" --turn "<name>"`) }
const now = s => s.turns.at(-1), only = (s, picture) => page({ summaries: [{ ...s, seen: seenTo(s) }], choices: read(dirOf(s)), comments: comments.read(dirOf(s)), picture })
// Draws it all before it is saved, so that a mistake in the data is never kept.
const commit = s => { only(s); return keep(s) }
const when = o => o.at === undefined ? new Date().toISOString() : timeOf(o.at)
const input = file => { const t = fs.readFileSync(file ? path.resolve(cwd, file) : 0, 'utf8'); try { return JSON.parse(t) } catch (e) { return stop(`That is not JSON: ${e.message}`) } }
const named = (s, name) => { if (!/\p{L}/u.test(name || '') || /^(turn|step|part)?\s*#?\d+$/i.test(name.trim())) stop('A turn has a name that says what it did, never a number: "Photo", "All screens"'); if (s.turns.some(t => t.name.toLowerCase() === name.trim().toLowerCase())) stop(`There is already a turn "${name}"`); return { id: slug(name, s.turns.map(t => t.id)), name: name.trim() } }
// The turn that is named, by its id or its name. Without a name, the latest.
const turnOf = (s, name) => name === undefined ? now(s) : s.turns.find(t => t.id === name || t.name.toLowerCase() === name.toLowerCase()) || stop(`There is no turn "${name}". There are: ${s.turns.map(t => t.id).join(', ')}`)
// Only the latest turn has to say what is left.
const told = (s, t) => { if (t === now(s)) s.told = t.id }
const issue = (s, id) => (s.issues || []).find(i => i.id === id) || stop(`There is no issue or question "${id}". There are: ${(s.issues || []).map(i => i.id).join(', ') || 'none'}`)
const comment = (s, id) => { const all = comments.read(dirOf(s)), key = `${s.id}.${id}`; return Object.hasOwn(all, key) && all[key].text !== null ? { key, id, ...all[key] } : stop(`There is no comment "${id}". Open: ${comments.open(s, dirOf(s)).map(c => c.id).join(', ') || 'none'}`) }
const local = port => `http://127.0.0.1:${port}/`, running = port => fetch(local(port) + 'living-summary', { signal: AbortSignal.timeout(1000) }).then(r => r.text(), () => '').then(t => t === home())
// Forgetting to listen is easy, and then the reader writes to nobody.
const deaf = async s => { if (!await running(PORT)) return ''; const { listening } = await fetch(`${local(PORT)}${s.id}/comments.json`, { signal: AbortSignal.timeout(1000) }).then(r => r.json()).catch(() => ({ listening: true })); return listening ? '' : `Nobody listens for the reader's comments. Run this in the background now, and again each time it ends: living-summary listen --on ${s.id}` }
const waiting = s => s.issues ? sorted(s, read(dirOf(s))) : { answer: [], decide: [], next: [], explain: [], later: [] }, names = l => bullets(l.map(i => `${i.title} (${i.id})`))

// Those that are not there come last, so that the page can name them as wrong.
const inOrder = (s, ids) => { const all = s.turns.map(t => t.id); return [...all.filter(t => ids.includes(t)), ...new Set(ids.filter(t => !all.includes(t)))] }
// What is attached, with its pictures taken in and what the turn changed in it marked.
function attach(s, was, list, turn) {
  for (const d of list) attachments[d.type]?.given?.(d)
  const later = s.turns.slice(s.turns.findIndex(t => t.id === turn) + 1).map(t => t.id), l = list.map(d => takeIn(d.type === 'relations' ? fill(d, s.repo) : d, dirOf(s), cwd)); return was ? stamp(was, l, turn, later) : l
}
const drawn = (s, l) => (l || []).filter(d => d.type === 'relations').flatMap(d => remember(d, s.repo))
function put(s, p, turn) {
  const i = s.parts.findIndex(x => x.id === p.id), was = s.parts[i]
  if (!was && !p.title) stop('A part needs a title that says what happened')
  const attachments = p.attachments && attach(s, was && (was.attachments || []), p.attachments, turn)
  const part = { ...was, ...p, id: p.id || slug(p.title, s.parts.map(x => x.id)), ...(attachments && { attachments }), turns: inOrder(s, [...(was?.turns || p.turns || []), turn]) }
  was ? s.parts.splice(i, 1, part) : s.parts.push(part)
  // Its old picture is what another part shows as now.
  const old = s.parts.filter(x => x !== part && x.attachments?.some(a => a.type === 'pair' && attachments?.some(b => b.type === 'pair' && b.before === a.now && b.now !== a.now))).map(x => x.id)
  return { part, old, after: () => drawn(s, attachments) }
}
const text = p => [p.title, p.text, ...JSON.stringify(p.attachments || []).matchAll(/"(?:text|name|cap|what|page|id|rule|home|if|then|was|now|question)":"((?:[^"\\]|\\.)*)"/g)].map(x => Array.isArray(x) ? x[1] : x).filter(Boolean).join(' · ')

const kindsOf = p => (p.attachments || []).map(d => d.type).join(', ')
// What --attach names: a picture, or JSON with one attachment or a list of them.
const attached = file => /\.(png|jpe?g|webp)$/i.test(file) ? [{ type: 'picture', img: file }] : [input(file)].flat()

// Something found and left, or a question to the reader (asks), or more on one.
async function found(title, o, asks) {
  const was = current(); if (o.change && !issue(was, o.change).asks === asks) stop(`${o.change} is ${asks ? 'an issue. Change it with: issue' : 'a question. Change it with: question'}`); try {
  const given = o.attach && (await takeLive([{ attachments: attached(o.attach) }], holders(was), dirOf(was), cwd))[0].attachments, s = current(), t = turnOf(s, o.turn), more = (i, turn) => { if (given) i.attachments = attach(s, i.attachments, given, turn) }
  if (o.change) { const i = issue(s, o.change); Object.assign(i, { title }, o.text && { text: o.text }, o.turn !== undefined && { turns: [t.id] }); more(i, t.id)
    // Explained: it is the reader's to choose for again, and this turn changed it.
    const told = (o.text || given) && choiceOf(s, i, read(dirOf(s))) === 'explain'; if (told) { i.explained = new Date().toISOString(); i.turns = inOrder(s, [...i.turns, t.id]) }
    commit(s); drawn(s, given && i.attachments); return say(`Changed: ${o.change}${told ? (asks ? '. The reader answers it again' : '. The reader chooses for it again') : ''}`, asks && await deaf(s)) }
  const twin = (s.issues || []).find(x => !x.fixed && x.title.toLowerCase() === title.toLowerCase()); if (twin) stop(`There is already such ${twin.asks ? 'a question' : 'an issue'}: ${twin.id}. To change it: ${twin.asks ? 'question' : 'issue'} "<title>" --change ${twin.id}`)
  const i = { id: slug(title, (s.issues || []).map(x => x.id)), title, ...(asks && { asks }), ...(o.text && { text: o.text }), turns: [t.id] }; more(i, t.id); s.issues = [...(s.issues || []), i]; if (!asks) told(s, t); commit(s); drawn(s, i.attachments)
  say(`Saved: ${i.id}`, asks && !given && `Nothing is attached. Show what it is about, so that the reader can answer from this alone: question "<question>" --change ${i.id} --attach <file>`, asks && 'Name it in the chat too, and say that it stands on the page. Go on with what does not depend on it.', asks && await deaf(s)) } finally { tidy(current(), dirOf(was)) }
}
export const commandsOf = {
  start: { use: '"<title>" --turn "<name>" [--asked "<what was asked>"] [--another] [--at <time>]', run: ([title], o) => {
    const was = here(at)[0]; if (was && !o.another) stop(`This branch already has "${was.title}" (${was.id}). Go on with: turn "<name>", or start one more with --another`)
    if (!title || !o.turn) stop('start needs a title and --turn "<name>"')
    const others = all(), s = { id: slug(title, [...kept, ...others.map(x => x.id)]), title, repo: at.repo, branches: [at.branch], details: o.asked ? { Asked: o.asked } : {}, turns: [], parts: [] }
    putIn(s.turns, { ...named(s, o.turn), at: when(o) }); commit(s); const later = others.filter(x => x.repo === at.repo).flatMap(x => waiting(x).later)
    say(`Started ${s.id}, turn "${now(s).name}".`, later.length && ['Left for later in this project. Ask the reader if it is time:', ...names(later)].join('\n'))
  } },
  turn: { use: '"<name>" [--at <time>]   with a time: one that happened then, or a new time for one that is there', run: async ([name], o) => {
    const s = current(); if (at.branch && !on && !s.branches.includes(at.branch)) s.branches.push(at.branch)
    if (o.at !== undefined) {
      const was = s.turns.find(t => t.name.toLowerCase() === name?.trim().toLowerCase()), t = was || named(s, name); t.at = when(o); putIn(s.turns, t); commit(s); const none = s.turns.filter(x => !x.at).map(x => x.name)
      return say(`Turn "${t.name}" is number ${s.turns.indexOf(t) + 1} of ${s.turns.length}. Add to it with: add --turn ${t.id}`, none.length && `${none.join(', ')} ${none.length === 1 ? 'has' : 'have'} no time, so the order may be wrong. Give one with: turn "<its name>" --at <time>`)
    }
    putIn(s.turns, { ...named(s, name), at: when(o) }); commit(s); const w = waiting(s)
    say(`Turn "${now(s).name}" of ${s.id}. What is added goes to it.`, comments.give(s, dirOf(s)), ...comments.explained(w.explain), w.next.length && ['Fix first, as the reader chose:', ...names(w.next)].join('\n'), w.answer.length && ['Not answered by the reader:', ...names(w.answer)].join('\n'), w.decide.length && ['Not decided by the reader:', ...names(w.decide)].join('\n'), s.artifact && `Its artifact is ${s.artifact}. Read all comments on it, and take in its collections choices and comments with: take <file>`, await deaf(s))
  } },
  add: { use: '[file] [--turn <turn>]   a part, or a list of them, as JSON (or on stdin). With the id of one: changes it', run: async ([file], o) => {
    const was = current(); turnOf(was, o.turn); let s, t, list
    try { const parts = await takeLive([input(file)].flat().map(renamed), holders(was), dirOf(was), cwd); s = current(); t = turnOf(s, o.turn); list = parts.map(p => put(s, p, t.id)); commit(s) } finally { tidy(current(), dirOf(was)) }
    const near = [...new Set(list.flatMap(l => l.after()))]
    say(`Saved: ${list.map(l => l.part.id).join(', ')}`, o.turn !== undefined && !newTo(s).includes(t.id) && `The reader has seen "${t.name}", so this is not marked as new. Tell them.`, near.length && `Tied to that data, and not drawn: ${near.join(', ')}. Name them in types to show them.`, ...list.filter(l => l.old.length).map(l => `${l.old.join(', ')} now shows an old screen. One screen has one pair, from before the task to now: give ${l.old[0]} the new picture and a title that covers both, and remove ${l.part.id}.`))
  } },
  remove: { use: '<part>   or an issue that was written by mistake in this turn, or --summary <id> for a whole one', run: ([id], o) => {
    if (o.summary !== undefined) {
      if (id) stop('remove takes a part or a summary, not both'); const s = all().find(x => x.id === o.summary) || stop(`There is no summary "${o.summary}". See: find`), dir = dirOf(s), left = waiting(s).decide
      // What the reader did there is theirs. What they took back is not.
      if (Object.values(read(dir)).some(c => c.choice)) stop(`The reader has chosen in "${s.title}". It stays`); if (Object.values(comments.read(dir)).some(c => c.text !== null)) stop(`The reader has written comments in "${s.title}". It stays`)
      const n = (l, w) => `${l.length} ${w}${l.length === 1 ? '' : 's'}`; return say(`Removed "${s.title}": ${n(s.turns, 'turn')}, ${n(s.parts, 'part')} and ${n(s.issues || [], 'issue')}. Tell the reader. It is kept in ${moveAway(s)}, and is back when that folder is moved to ${dir}`, left.length && ['Nobody has decided these, and nothing asks for them any more:', ...names(left)].join('\n'))
    }
    const s = current(), wrong = (s.issues || []).find(x => x.id === id), l = wrong ? s.issues : s.parts, i = l.findIndex(p => p.id === id); if (i < 0) stop(`There is no part or issue "${id}"`)
    // An issue holds a pull request, so what the reader may have seen is not taken away behind their back.
    if (wrong && read(dirOf(s))[`${s.id}.${id}`]?.choice) stop('The reader has chosen for this issue. It stays'); if (wrong && wrong.turns[0] !== now(s).id) stop('This issue is from an earlier turn. When it is no longer true: fixed <issue>')
    l.splice(i, 1); commit(s); tidy(s, dirOf(s)); say(`Removed ${id}`) } },
  describe: { use: '[file]   { title, details, artifact } as JSON (or on stdin)', run: ([file]) => { const s = current(), { title, details, artifact } = input(file); Object.assign(s, title && { title }, artifact && { artifact }, details && { details: { ...s.details, ...details } }); commit(s); say('Saved') } },
  issue: { use: '"<title>" [--text "<more>"] [--attach <picture or JSON file>] [--change <issue>] [--turn <turn>]   something found and left, or more on one', run: ([title], o) => { if (!title) stop('An issue needs a title'); return found(title, o, false) } },
  question: { use: '"<question>" --text "<context>" [--attach <picture or JSON file>] [--change <question>]   for the reader, who answers or skips it on the page', run: async ([title], o) => {
    if (!title?.trim().endsWith('?')) stop('A question ends with "?"')
    if (!o.text && !o.change) stop('A question needs its context. The reader sees it alone, long after: what it is about, why you ask, what each answer changes, and what you would do. Give it with --text "<context>"')
    return found(title.trim(), o, true)
  } },
  'no-issues': { use: '   nothing more was found and left in this turn. Those from before stay', run: async () => { const s = current(), n = (s.issues || []).filter(i => !i.asks && i.turns[0] === now(s).id && !i.fixed); if (n.length) stop(`This turn has ${n.map(i => `"${i.title}"`).join(', ')}, so no-issues is not true`); s.issues ||= []; s.told = now(s).id; commit(s); say('Saved', await deaf(s)) } },
  fixed: { use: '<issue> [--turn <turn>]', run: ([id], o) => { const s = current(), t = turnOf(s, o.turn), i = issue(s, id); if (i.asks) stop(`"${i.title}" is a question. When the reader answered it in the chat: answered ${id} --said "<their words>"`); if (s.turns.findIndex(x => x.id === i.turns[0]) > s.turns.indexOf(t)) stop(`"${i.title}" was found after "${t.name}", so it was not fixed then`); i.fixed = t.id; told(s, t); commit(s); say(`Fixed: ${id}`) } },
  answered: { use: '<question> --said "<the reader\'s words>"   when they answered it in the chat', run: ([id], o) => { const s = current(), i = issue(s, id); if (!i.asks) stop(`"${i.title}" is an issue, not a question`); if (!o.said) stop('Give the reader\'s words with --said'); Object.assign(i, { fixed: now(s).id, said: o.said }); commit(s); say(`Answered: ${id}`) } },
  choose: { use: `<issue or question> ${Object.keys(choices).join('|')}|none --said "<the reader's words>"`, run: ([id, c], o) => { const s = current(), can = choicesOf(issue(s, id)).sort((a, b) => (b === 'skip') - (a === 'skip')); if (c !== 'none' && !can.includes(c)) stop(`A choice is one of: ${can.join(', ')}, none`); if (!o.said) stop('The reader chooses. Give their words with --said'); save(dirOf(s), [[`${s.id}.${id}`, { choice: c === 'none' ? null : c, at: new Date().toISOString(), said: o.said }]]); say(`${id}: ${choices[c]?.name || 'no choice'}`) } },
  comments: { use: '[id]   what the reader wrote on the page and is not answered, each with a picture of the place', run: ([id]) => {
    const s = current(), dir = dirOf(s); if (!id) return say(comments.give(s, dir) || 'No comment waits')
    const c = comment(s, id), a = s.answers?.[c.key]; say(comments.line(c, s, dir), a && `      Answered${comments.answered(c, a) ? '' : ', before it was changed'}: ${a.text}`)
  } },
  answer: { use: '<comment> "<what was done, or why not>" [--open]   on a question it closes it, or not, with --open, when the reader only asked back', run: async ([id, text], o) => { const s = current(), c = comment(s, id); if (!text?.trim()) stop('answer needs what was done, or why not'); s.answers = { ...s.answers, [c.key]: { text: text.trim(), turn: now(s).id, at: c.at } }; const q = s.issues?.find(i => i.asks && !i.fixed && i.id === c.on.issue); if (q && !o.open) Object.assign(q, { fixed: now(s).id, said: c.text.trim() }); commit(s); comments.forget(id, dirOf(s)); const n = comments.open(s, dirOf(s)).length; say(`Answered ${id}. ${n ? comments.waiting(n) : 'No comment waits'}`, await deaf(s)) } },
  listen: { use: `[--port ${PORT}]   waits until the reader has written comments on the page, or wants an issue explained, then prints them and ends. Run it in the background, and again each time it ends`, run: async (_, o) => {
    const s = current(), port = +(o.port ?? PORT); if (!await running(port)) stop('Listening needs the local server. Start it first, in the background: serve')
    // The server holds the connection until the reader has been still for a while, or sends, so nothing is asked again and again, and the page knows that somebody listens.
    const ask = () => new Promise((r, no) => { http.get(`${local(port)}${s.id}/listen`, { headers: { 'content-type': 'application/json' } }, a => { let t = ''; a.setEncoding('utf8'); a.on('data', d => { t += d }); a.on('end', () => r(t)); a.on('error', () => r('')) }).on('error', no) })
    // It goes away for a moment when the tool was changed.
    let got = await ask(); while (got !== 'sent') { const end = Date.now() + 5000; let back = false; while (!back && Date.now() < end) { await new Promise(r => setTimeout(r, 200)); back = await running(port) } if (!back) break; got = await ask().catch(() => '') }
    if (got !== 'sent') stop('The local server stopped. Start it again with serve, then listen'); say(comments.give(current(), dirOf(s), true) || 'No comment waits', `This was the reader, on the page. Listen again now, before you begin: living-summary listen --on ${s.id}`)
  } },
  take: { use: '<file>   choices and comments from an artifact\'s database, one JSON object { id, data } on each line', run: ([file]) => {
    const s = current(), l = fs.readFileSync(path.resolve(cwd, file || stop('take needs a file')), 'utf8').split('\n').filter(x => x.trim()).map(x => JSON.parse(x)), of = k => l.filter(d => d.data && k in d.data).map(d => [d.id, d.data]), chosen = of('choice'), said = of('text')
    const odd = l.find(d => !d.data || ('choice' in d.data) === ('text' in d.data)); if (odd) stop(`"${odd.id}" is neither a choice nor a comment`)
    if (chosen.length) save(dirOf(s), chosen); if (said.length) comments.save(dirOf(s), said); say(`Took in ${chosen.length} ${chosen.length === 1 ? 'choice' : 'choices'} and ${said.length} ${said.length === 1 ? 'comment' : 'comments'}`)
  } },
  show: { use: '[part]   the outline, or one part in full', run: ([id]) => {
    const s = current(); if (id) return say(JSON.stringify(s.parts.find(p => p.id === id) || (s.issues || []).find(i => i.id === id) || stop(`There is no part "${id}"`)))
    const c = read(dirOf(s)), n = comments.open(s, dirOf(s)).length; say(`${s.id}: ${s.title}`, n && `${comments.waiting(n)}. See: comments`, `Turns: ${s.turns.map(t => t.name).join(', ')}${seenTo(s) ? `. New to the reader: ${s.turns.filter(t => newTo(s).includes(t.id)).map(t => t.name).join(', ')}` : ''}`, ...s.parts.map(p => `${p.id}  [${p.kind}${kindsOf(p) && ': ' + kindsOf(p)}] ${p.title}`), ...(s.issues || []).map(i => `${i.asks ? 'question' : 'issue'} ${i.id}  [${i.fixed ? (i.asks ? 'answered' : 'fixed') : choices[choiceOf(s, i, c)]?.name || (i.asks ? 'not answered' : 'not decided')}${kindsOf(i) && ': ' + kindsOf(i)}] ${i.title}`))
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
  check: { use: '   may a pull request be opened? Ends with 1 when not', run: async () => { const s = current(), { wait, later } = waits(s); if (wait.length) { process.exitCode = 1; return say('Do not open a pull request yet.', ...wait) } say('No comment and no issue stops a pull request.', later.length && ['Remind the reader, after it, of:', ...later].join('\n'), !s.parts.some(p => p.kind === 'tested') && 'Nothing says where it was tested.', ...(await silent(s)).map(a => `${a} does not answer, so its live view shows only the picture.`)) } },
  page: { use: '   the page as files, for an artifact', run: () => { const s = current(), f = path.join(dirOf(s), 'index.html'); fs.writeFileSync(f, only(s)); say(f, 'Its pictures are in img/ beside it.') } },
  site: { use: '<new folder> [--comments]   a copy for any website, with the apps in it. Read it through before others can see it', run: ([to], o) => {
    if (!to) stop('site needs a new folder'); const s = current(), from = dirOf(s), out = path.resolve(cwd, to); if (fs.existsSync(out)) stop(`${out} is there already. Give a new folder`)
    const html = page({ summaries: [{ ...s, seen: seenTo(s) }], choices: read(from), comments: o.comments ? comments.read(from) : {}, site: true }), pictures = [...new Set(html.match(/img\/[0-9a-f]+\.\w+/g))], apps = copiesIn(s)
    fs.mkdirSync(path.join(out, 'img'), { recursive: true }); for (const f of pictures) fs.copyFileSync(path.join(from, f), path.join(out, f)); for (const id of apps) publish(id, from, path.join(out, 'live', id))
    // GitHub Pages leaves out names that begin with "_" without it.
    fs.writeFileSync(path.join(out, '.nojekyll'), ''); fs.writeFileSync(path.join(out, 'index.html'), html); say(out, `The page, ${pictures.length} pictures and ${apps.length} apps. Nothing on it can be saved.`) } },
  serve: { use: `[--port ${PORT}]   shows the pages to this computer only, until it is stopped`, run: async (_, o) => {
    const port = +(o.port ?? PORT), s = here(at)[0], url = p => `${local(p)}${s ? s.id + '/' : ''}`
    if (port && await running(port)) return say(url(port), 'It is already running.', pane)
    say(url(await keepServing(port)), pane)
  } },
}
// An address in the chat opens in the reader's own browser, away from the chat.
const pane = 'Open it yourself in the browser pane beside the chat, in a tab of its own, or in the tab that has it already, and show the pane. Open everything else in other tabs. Do not write the address in the chat. Then run listen in the background, so that what the reader writes on the page reaches you.'
const flags = ['another', 'comments', 'dark', 'open'], options = { start: ['turn', 'asked', 'another', 'at'], turn: ['at'], add: ['turn'], remove: ['summary'], issue: ['text', 'attach', 'change', 'turn'], fixed: ['turn'], choose: ['said'], question: ['text', 'attach', 'change', 'turn'], answered: ['said'], answer: ['open'], compare: ['skip'], photograph: ['width', 'dark'], picture: ['dark'], site: ['comments'], serve: ['port'], listen: ['port'], sessions: ['from'], past: ['from'] }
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
