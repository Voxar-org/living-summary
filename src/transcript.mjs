// Reads what Claude Code keeps of a session, and makes turns of it: what a person asked, and what was done until they asked for the next thing. Nothing here judges what it means, and nothing is sent anywhere.
// A transcript has one JSON object a line, and can be hundreds of MB, most of it pictures and copies of requests. So it is read as a stream, lines that say nothing are left before they are parsed, and of what is large only the place in the file is kept.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { ask, home, slashed } from './store.mjs'
import { goTo, opening, steps } from './pr.mjs'

const config = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), projects = () => path.join(config(), 'projects')
const list = dir => { try { return fs.readdirSync(dir) } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return []; throw e } }
const within = (a, b) => { const f = slashed(a), dir = slashed(b); return f === dir || f.startsWith(dir.endsWith('/') ? dir : dir + '/') }

// ---- Lines
async function* lines(file) {
  let rest = [], from = 0
  for await (const d of fs.createReadStream(file, { highWaterMark: 1 << 20 })) {
    let a = 0
    for (let b; (b = d.indexOf(10, a)) >= 0; a = b + 1) { const line = rest.length ? Buffer.concat([...rest, d.subarray(a, b)]) : d.subarray(a, b); rest = []; yield { line, from, whole: true }; from += line.length + 1 }
    if (a < d.length) rest.push(d.subarray(a))
  }
  if (rest.length) yield { line: Buffer.concat(rest), from, whole: false }
}
// Known by its first signs, since a line can be megabytes.
const says = line => { const head = line.toString('latin1', 0, 400), type = head.match(/^\{"type":"([\w-]+)"/)?.[1]; return line.length > 1 && !(type && !/^(user|assistant|attachment|system)$/.test(type)) && !/"attachment":\{"type":"(?!queued_command")/.test(head) }
// The rows of a file that say something, each with its place. bad() is told of a line that cannot be read, but not of the last one of a session that is being written.
async function* rowsOf(file, bad = () => {}) {
  for await (const { line, from, whole } of lines(file)) { if (!says(line)) continue; let row; try { row = JSON.parse(line.toString('utf8')) } catch { if (whole) bad(); continue } yield { row, ref: { file, from, size: line.length } } }
}
function again({ file, from, size }) { const d = Buffer.alloc(size), f = fs.openSync(file, 'r'); try { fs.readSync(f, d, 0, size, from) } finally { fs.closeSync(f) } return JSON.parse(d.toString('utf8')) }

// ---- What a person wrote
const blocks = c => typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [], textOf = c => blocks(c).filter(b => b.type === 'text').map(b => b.text).join('\n')
const imagesOf = c => blocks(c).filter(b => b.type === 'image' && b.source?.type === 'base64')
const notWords = /^(<(local-command|bash-(input|stdout|stderr)|task-notification|ci-monitor-event)|\[Request interrupted|Caveat: The messages below|This session is being continued from a previous)/
// Later versions say who wrote it (origin), and give what the program itself wrote a source but no origin. Before that, only its first words tell.
const plain = t => t.replace(/<system-reminder[^>]*>[\s\S]*?<\/system-reminder[^>]*>/g, '').trim()
function person(row) {
  const a = row.type === 'attachment' ? row.attachment : null, content = a ? a.prompt : row.message?.content, { origin } = a || row
  if (row.isSidechain || row.isMeta || row.isCompactSummary || row.isVisibleInTranscriptOnly || (origin ? origin.kind !== 'human' : a || row.promptSource) || blocks(content).some(b => b.type === 'tool_result')) return null
  let text = plain(textOf(content)); if (notWords.test(text)) return null
  const command = text.match(/<command-name>([^<]*)<\/command-name>/); if (command) text = `${command[1]} ${text.match(/<command-args>([^<]*)/)?.[1] || ''}`.trim()
  return text || imagesOf(content).length ? { text, command: !!command, queued: !!a, shows: imagesOf(content).length } : null
}
// Only words that ask for nothing new. In another language, or with one word more, it is a turn of its own, and whoever reads it decides.
const goesOn = /^(?:(?:yes|yep|yeah|y|ok|okay|sure|go|on|ahead|continue|carry|proceed|please|do|it|that|thanks|thank|you|now|and|good|great|perfect|fine|so|keep|going|resume)[\s.,!?:;)(-]*)+$/i

// ---- What a tool did
const plus = l => l.filter(x => x[0] === '+').length, minus = l => l.filter(x => x[0] === '-').length, linesOf = t => t ? t.replace(/\n$/, '').split('\n') : []
// The hunks of one edit, as { path, hunks, created, deleted }. Versions that keep no hunks still have the texts.
function edits(row, use) {
  const r = row.toolUseResult, i = use.input, file = r?.filePath || i.file_path || i.notebook_path, whole = t => [linesOf(t).map(l => '+' + l)], out = hunks => [{ path: file, hunks: hunks.filter(h => h.length), created: r?.type === 'create' }]
  if (/^(Edit|MultiEdit|Write|NotebookEdit)$/.test(use.name)) {
    if (r?.structuredPatch?.length) return out(r.structuredPatch.map(h => h.lines)); if (use.name === 'Write') return r?.type === 'update' ? [] : out(whole(i.content))
    return out(i.new_source !== undefined ? whole(i.new_source) : (i.edits || [i]).map(e => [...linesOf(e.old_string).map(l => '-' + l), ...linesOf(e.new_string).map(l => '+' + l)]))
  }
  const d = r?.bashEditDiff || row.bashEditDiff; if (!d) return []
  const seen = new Map((d.files || []).map(f => [f.filePath, f])), all = [...new Set([...(d.changedFiles || []), ...seen.keys()])]
  return all.map(p => { const f = seen.get(p), n = d.changedLines?.[d.changedFiles?.indexOf(p)]; return { path: p, hunks: (f?.hunks || []).map(h => h.lines), created: !!f?.created || !!d.createdFiles?.includes(p), deleted: !!f?.deleted || !!d.deletedFiles?.includes(p), ...(n && { count: n }) } })
}
// The hunks of a change, and the bytes of a picture, from their place in the file.
export const hunksOf = e => edits(again(e.ref), e.use)[e.k].hunks
export function bytesOf(p) { const row = again(p.ref), c = row.attachment ? row.attachment.prompt : row.message.content; return Buffer.from(imagesOf(p.tool ? c.find(b => b.tool_use_id === p.tool).content : c)[p.i].source.data, 'base64') }
// The part of git that is asked for, and the folders it is asked in.
function gitOf(args) { const cd = []; let i = 0; for (; args[i]?.startsWith('-'); i++) if (args[i] === '-C') cd.push(args[++i]); else if (args[i] === '-c') i++; return { cd, verb: args[i], rest: args.slice(i + 1) } }
// These bring files from elsewhere in the history: nobody wrote them in this turn. What they commit is found in git.
const moves = /^(merge|pull|checkout|switch|stash|rebase|reset|cherry-pick|revert|worktree|clone|restore)$/, commits = /^(commit|merge|cherry-pick|revert|am)$/
const runners = /^(npx|bunx|yarn|pnpm|exec|run|uv|poetry|bundle|python3?|-m)$/
// Is it a run of tests? By the names of the usual ones. A project's own script for it is not known here.
function tests({ name, args }) {
  const l = [name, ...args], script = l.some(a => /^test(:|$|-without-building$)/.test(a)); if (/^(npm|pnpm|yarn|bun|deno|go|cargo|dotnet|swift|mix|flutter|make|rake|mvn|gradlew?|bazel|xcodebuild)$/.test(name)) { if (script || (/^gradlew?$/.test(name) && args.some(a => /test|check/i.test(a)))) return true }
  if (name === 'node') return args.some(a => a === '--test'); const first = l.find(a => !runners.test(a)) || ''; return /^(jest|vitest|mocha|ava|pytest|rspec|phpunit|ctest|tox|nextest)$/.test(first) || (first === 'playwright' && args.includes('test'))
}
function verdict(text, error) {
  // Swift has two kinds of tests in one run, and each has its own last line.
  const ends = re => [...text.matchAll(re)].at(-1), old = ends(/Executed (\d+) tests?, with (\d+) failures?/g), swift = ends(/Test run with (\d+) tests?\b.*? (passed|failed) after/g)
  const both = [old && +old[1] && (+old[2] ? `${old[2]} failures of ${old[1]}` : `${old[1]} passed`), swift && +swift[1] && (swift[2] === 'passed' ? `${swift[1]} passed` : `failed in a run of ${swift[1]}`)].filter(Boolean).join(', '); if (both) return both
  const last = {}; for (const m of text.slice(-6000).matchAll(/\b(\d+) (pass|fail)(ed|ing|ures?)?\b|\b(pass|fail) (\d+)\b/gi)) last[(m[2] || m[4]).toLowerCase()] = m[1] ? m[0] : `${m[5]} ${m[4]}`
  const said = [last.pass, last.fail].filter(Boolean).join(', '); const whole = ends(/\*\* TEST (SUCCEEDED|FAILED) \*\*|^BUILD (SUCCESSFUL|FAILED) in/gm)
  return said || (whole ? (/FAILED/.test(whole[0]) ? 'failed' : 'passed') : error ? 'ended with an error' : 'no result seen')
}
// What a tool is called when it is told where a picture came from.
const called = name => name.replace(/^mcp__/, '').replace(/_+/g, ' ')

// ---- Everything that happened, as one list
// kinds: said, told (what began a session that no person did), text (the agent's words), change, commit, test, pr, picture, agent (a subagent was sent).
async function eventsOf(files) {
  const events = [], seen = new Set(), places = new Map(), notes = { bad: 0, blind: 0 }; let first = null, begun = false
  for (const { file, owner } of files) {
    const uses = new Map(), last = {}, side = owner !== undefined, add = (kind, row, more) => events.push({ kind, at: row.timestamp || '', side: side || !!row.isSidechain, owner, ...more })
    const pictures = (row, ref, content, by, tool) => imagesOf(content).forEach((b, i) => add('picture', row, { hash: createHash('sha256').update(b.source.data).digest('hex'), ref, i, by, tool }))
    for await (const { row, ref } of rowsOf(file, () => { notes.bad++ })) {
      if (row.uuid) { if (seen.has(row.uuid)) continue; seen.add(row.uuid) }
      if (row.cwd) { first ||= row.cwd; places.set(`${row.cwd}\0${row.gitBranch}`, [row.cwd, row.gitBranch]) }
      const content = row.message?.content
      if (row.type === 'assistant') for (const b of blocks(content)) {
        if (b.type === 'text' && b.text.trim()) add('text', row, { text: b.text.trim() })
        if (b.type !== 'tool_use') continue
        uses.set(b.id, { name: b.name, input: b.input || {}, at: row.timestamp, cwd: row.cwd }); const of = last[family(b.name)] ||= {}, went = [b.input, ...(b.input?.actions || []).map(a => a?.input)].filter(i => /^\w+:/.test(i?.url)).at(-1); if (went) of.url = went.url; of.device = b.input?.device || b.input?.udid || of.device
      }
      if (row.type === 'user' || row.type === 'attachment') {
        const p = side ? null : person(row); if (p) { begun = true; add('said', row, { ...p, uuid: row.uuid }); pictures(row, ref, row.attachment ? row.attachment.prompt : content, 'the person') }
        // Another agent, or the program, can begin a session too.
        else if (!side && !begun && (row.origin || row.promptSource) && !blocks(content).some(b => b.type === 'tool_result')) { const text = plain(textOf(content)); if (text && !notWords.test(text)) { begun = true; add('told', row, { text }) } }
        for (const b of blocks(content)) if (b.type === 'tool_result' && uses.has(b.tool_use_id)) { const use = uses.get(b.tool_use_id); uses.delete(b.tool_use_id); result(row, ref, b, use, b.tool_use_id) }
      }
      function result(row, ref, b, use, id) {
        const text = textOf(b.content), error = !!b.is_error, i = use.input, run = typeof i.command === 'string' ? steps(i.command) : [], gits = run.filter(s => s.name === 'git').map(s => ({ ...gitOf(s.args), folders: s.cd }))
        pictures(row, ref, b.content, cameFrom(use, text, last[family(use.name)] || {}), id)
        if ((!error || run.length) && !gits.some(g => moves.test(g.verb))) for (const [k, e] of edits(row, use).entries()) { const n = e.count || { added: 0, removed: 0 }; if (!e.count) for (const h of e.hunks) { n.added += plus(h); n.removed += minus(h) } if (e.created || e.deleted || n.added || n.removed) add('change', row, { path: e.path, ...n, created: e.created, deleted: e.deleted, shell: !!run.length, id, ref, k, use: run.length ? { name: use.name, input: {} } : use }) }
        if (row.toolUseResult?.bashEditDiff?.unavailable) notes.blind++
        const made = gits.filter(g => commits.test(g.verb) && !g.rest.some(a => /^(--dry-run|--abort|--help)$/.test(a))), shas = [...text.matchAll(/^\[[^\]\n]*?([0-9a-f]{7,40})\] (.*)$/gm)].map(m => ({ sha: m[1], subject: m[2] }))
        if (made.length) for (const dir of new Set(made.map(g => goTo(row.cwd || use.cwd, [...g.folders, ...g.cd])))) add('commit', row, { id, dir, cwd: row.cwd || use.cwd, from: use.at, to: row.timestamp, shas, runs: made.length, amend: made.some(g => g.rest.includes('--amend')), none: error || /nothing (added )?to commit|Already up to date|Fast-forward/.test(text) || made.every(g => g.verb !== 'commit') })
        const tried = run.filter(tests); if (tried.length) add('test', row, { what: tried.map(s => [s.name, ...s.args.filter(a => !/^\d?[<>]/.test(a))].join(' ')).join('; '), result: verdict(text, error) })
        if (!error && opening(use.name, i)) add('pr', row, { url: text.match(/https?:\/\/[^\s"]+\/(pull|merge_requests)\/\d+/)?.[0] })
        if (/^(Agent|Task)$/.test(use.name) && !error) add('agent', row, { id, agent: row.toolUseResult?.agentId })
      }
    }
  }
  return { events: events.map((e, i) => [e, i]).sort(([a, i], [b, k]) => a.at < b.at ? -1 : a.at > b.at ? 1 : i - k).map(([e]) => e), places: [...places.values()], cwd: first, notes }
}
const family = name => name.split('__').slice(0, 2).join('__')
// The address a browser tells of itself is that of the tab it was asked for. Else it is the last one that was opened.
function cameFrom({ name, input }, text, last) {
  const tab = text.match(/Executed on tabId: (\S+)/)?.[1], told = tab && text.split('\n').find(l => l.includes(`tabId ${tab}: `))?.match(/\("([^"]+)"\)\s*$/)?.[1]
  return [called(name) + (input.file_path ? ` ${input.file_path}` : ''), input.device || input.udid || last.device, told || input.url || last.url].filter(Boolean).join(', ').slice(0, 200)
}

// ---- Turns
function turnsOf(events) {
  const turns = [], sent = new Map(), own = events.filter(e => !e.owner), of = new Map()
  for (const e of own) {
    // A command that only the program answered, such as one that clears, was no request.
    if (e.kind === 'said' && turns.at(-1)?.said[0]?.command && !turns.at(-1).events.length) turns.pop()
    if (e.kind === 'said' && !(turns.length && goesOn.test(e.text) && !e.shows)) turns.push({ n: turns.length + 1, at: e.at, said: [e], events: [] })
    else if (!turns.length) { if (e.kind === 'text') continue; turns.push({ n: 1, at: e.at, said: [], told: e.text, events: [e] }) } else turns.at(-1)[e.kind === 'said' ? 'said' : 'events'].push(e)
    if (e.kind === 'agent') sent.set(e.id, turns.at(-1))
  }
  if (turns.at(-1)?.said[0]?.command && !turns.at(-1).events.length) turns.pop()
  // A subagent works for the turn that sent it, however long it takes. One may send others.
  for (const e of events) if (e.owner && e.kind === 'agent') of.set(e.id, e.owner)
  const root = id => { for (let i = 0; i < 20 && !sent.has(id); i++) id = of.get(id); return sent.get(id) }
  for (const e of events) if (e.owner) (root(e.owner) || turns.findLast(t => t.at <= e.at) || turns[0])?.events.push(e)
  turns.forEach((t, i) => { t.events.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0); t.next = turns[i + 1]?.at; t.end = [...t.events, ...t.said].reduce((m, e) => !e.owner && e.at > m ? e.at : m, t.at) }); return turns
}

// ---- Whose file it is
const roots = new Map()
// The folder with .git that a file is in, or was, and what its worktrees share. Read from the files, since there can be thousands of paths.
export function rootOf(file) {
  const dir = slashed(path.dirname(file)); if (roots.has(dir)) return roots.get(dir)
  const at = slashed(path.join(dir, '.git')); let r = null; const s = fs.statSync(at, { throwIfNoEntry: false })
  if (s?.isDirectory()) r = { root: dir, common: at }; else if (s) { const g = slashed(path.resolve(dir, fs.readFileSync(at, 'utf8').match(/^gitdir: (.+)$/m)?.[1] || '.')); r = { root: dir, common: g.replace(/\/worktrees\/[^/]+$/, '') } } else if (dir !== path.dirname(dir)) r = rootOf(dir)
  roots.set(dir, r); return r
}
export const mainOf = common => common.endsWith('/.git') ? path.dirname(common) : common
// A file is the same one in every worktree, also in one that is gone. null: a note or a trial beside the work, which changes nothing.
function whose(file, cwd) {
  if (within(file, config()) || within(file, home())) return null
  const r = rootOf(file); if (r) return { main: mainOf(r.common), root: r.root, rel: slashed(path.relative(r.root, file)).replace(/^\.claude\/worktrees\/[^/]+\//, '') }
  return within(file, cwd || '\0') ? { main: slashed(cwd), rel: slashed(path.relative(cwd, file)) } : [os.tmpdir(), '/tmp', '/private/tmp', '/var/folders', '/private/var/folders'].some(d => within(file, d)) ? null : { main: '', rel: slashed(file) }
}
// What git is told to ignore is no part of the project: a trial, or something that was built. Takes [event, whose file it is], and gives the events.
function ignored(list) {
  const byRoot = new Map(), out = new Set(); for (const [e, w] of list) if (w?.root) byRoot.set(w.root, [...(byRoot.get(w.root) || []), [e, w]])
  for (const [root, l] of byRoot) { const skips = new Set((ask(root, ['check-ignore', '-z', '--stdin'], [...new Set(l.map(([, w]) => w.rel))].join('\0')) || '').split('\0')); for (const [e, w] of l) if (skips.has(w.rel)) out.add(e) }
  return out
}
const standing = dir => { while (!fs.existsSync(dir) && dir !== path.dirname(dir)) dir = path.dirname(dir); return dir }

// ---- Commits, from git
const past = new Map()
// What moved the head of a folder's worktree, so that another worktree's commit is never taken for one of these. Of a folder that is gone, everything its repository has.
function movesOf(dir, repo) {
  if (past.has(dir)) return past.get(dir)
  const there = fs.existsSync(dir), out = ask(there ? dir : repo, there ? ['log', '-g', '--date=unix', '--format=%H%x00%gd%x00%gs', 'HEAD'] : ['log', '--all', '--reflog', '--format=%H%x00{%ct}%x00commit']) || ''
  const l = out.split('\n').filter(Boolean).map(x => x.split('\0')).filter(([, , how]) => /^(commit|merge|cherry-pick|revert|am)\b/.test(how) && !/Fast-forward/.test(how)).map(([sha, when, how]) => ({ sha, at: +when.match(/\{(\d+)\}/)[1], amend: how.startsWith('commit (amend)') })); past.set(dir, l); return l
}
// What git says of a list of files: a line for each, its lines that came and went, and its name.
const counted = rows => rows.filter(Boolean).map(r => r.split('\t')).map(([a, r, f]) => ({ rel: f, added: +a || 0, removed: +r || 0, binary: a === '-' })), numbers = ['-c', 'core.quotePath=false'], each = ['--no-renames', '--numstat']
// Finds each commit, and what it changed. A commit that is known only from the transcript keeps its words, and is said to be gone.
function settle(events) {
  const byRepo = new Map()
  for (const e of events) if (e.kind === 'commit') {
    // A worktree beside the project that is gone tells nothing of whose it was, so the project the session was in is asked.
    e.repo = mainOf((rootOf(path.join(standing(e.dir), 'x')) || (!fs.existsSync(e.dir) && rootOf(path.join(standing(e.cwd), 'x'))))?.common || slashed(e.dir)); const from = Math.floor(Date.parse(e.from) / 1000), to = Math.ceil(Date.parse(e.to) / 1000) + 1
    e.made = e.shas.length ? e.shas.map(s => ({ ...s, amend: e.amend, told: `${e.id} ${s.sha}` })) : movesOf(e.dir, e.repo).filter(m => m.at >= from && m.at <= to).reverse()
    // By the time alone it may be somebody else's, so it is only perhaps this one, and of more than were made none is.
    if (!e.shas.length && !fs.existsSync(e.dir)) e.made = e.made.length > e.runs ? [] : e.made.map(m => ({ ...m, perhaps: true })); byRepo.set(e.repo, [...(byRepo.get(e.repo) || []), ...e.made])
  }
  for (const [repo, made] of byRepo) {
    if (!made.length || !fs.existsSync(repo)) continue
    const full = (ask(repo, ['cat-file', '--batch-check'], made.map(m => m.sha + '\n').join('')) || '').split('\n').map(l => l.match(/^([0-9a-f]{40,}) commit /)?.[1]), known = [...new Set(full.filter(Boolean))], about = new Map()
    if (known.length) for (const c of (ask(repo, [...numbers, 'log', '--no-walk=unsorted', ...each, '--format=%x01%H%x00%h%x00%P%x00%s', '--stdin'], known.join('\n') + '\n') || '').split('\x01').filter(Boolean)) { const [head, ...rows] = c.split('\n').filter(Boolean), [sha, short, parents, subject] = head.split('\0'); about.set(sha, { sha, short, subject, parents, merge: parents.includes(' '), files: counted(rows) }) }
    made.forEach((m, i) => Object.assign(m, about.get(full[i]) || { gone: true }))
  }
  // Which of two repositories a command told of is known only where it is found.
  const told = new Set(events.flatMap(e => e.made || []).filter(m => !m.gone && m.told).map(m => m.told)); for (const e of events) if (e.made) e.made = e.made.filter(m => !m.gone || !m.told || (!told.has(m.told) && told.add(m.told)))
}

// What each turn changed: a list of files, each with its lines and how it is known (from). Of a file that was committed in the turn that changed it, the commit tells the lines, since it has what was left in the end, and also what no tool was seen to do. When it was changed in earlier turns too, each turn keeps what its tools did. One that no tool was seen to change was changed by a command.
function changesOf(turns, cwd) {
  // open: what tools did to a file since it was committed last. kept: the turn in which a commit said nothing new of it. last: the latest commit made in a folder.
  const open = new Map(), kept = new Map(), last = new Map(), key = w => `${w.main}\0${w.rel}`, files = new Map(turns.flatMap(t => t.events).filter(e => e.kind === 'change').map(e => [e, whose(e.path, cwd)])), skip = ignored([...files])
  for (const { t, e } of turns.flatMap(t => { t.files = new Map(); t.commits = []; t.aside = 0; return t.events.map(e => ({ t, e })) }).sort((a, b) => a.e.at < b.e.at ? -1 : a.e.at > b.e.at ? 1 : 0)) {
    const count = (w, c, from) => { const f = t.files.get(key(w)) || { ...w, added: 0, removed: 0, from: [], tools: [] }; f.added += c.added; f.removed += c.removed; f.created ||= c.created; f.deleted = c.deleted; f.binary ||= c.binary; f.from.push(from); t.files.set(key(w), f); return f }
    if (e.kind === 'change') { const w = files.get(e); if (!w || skip.has(e)) { t.aside++; continue } const o = open.get(key(w)) || { events: [], turns: new Set() }; o.events.push(e); o.turns.add(t); open.set(key(w), o); count(w, e, e); t.first ??= e.at; t.last = e.at }
    // Without git, one whose name was not told is only known to be there.
    if (e.kind === 'commit') for (const m of e.made || (e.shas.length || e.none ? e.shas : [{}])) {
      const was = m.amend && last.get(e.dir), known = !m.amend || (was?.files && m.files && was.parents === m.parents); last.set(e.dir, m); if (was && t.commits.at(-1)?.sha === was.sha) t.commits.pop()
      t.commits.push({ ...m, repo: e.repo }); t.first ??= e.from; if (m.merge) continue
      // One that was made anew has all of the old one in it, so only what differs from that is new.
      for (const f of m.amend && known ? counted((ask(e.repo, [...numbers, 'diff', ...each, was.sha, m.sha]) || '').split('\n')) : m.files || []) {
        const w = { main: e.repo, rel: f.rel }, k = key(w), o = open.get(k); open.delete(k)
        if (!known || (o ? o.turns.size > 1 || !o.turns.has(t) : kept.get(k) === t)) { kept.set(k, t); continue }
        const x = count(w, { ...f, deleted: o && t.files.get(k).deleted }, { kind: 'commit', at: e.at, sha: m.sha, base: m.amend && was.sha, side: e.side, repo: e.repo })
        if (o) { x.from = x.from.filter(e => !o.events.includes(e)); x.tools.push(...o.events); for (const e of o.events) { x.added -= e.added; x.removed -= e.removed } }
      }
    }
  }
  for (const t of turns) {
    // What was made and taken away again was a trial.
    for (const [k, f] of t.files) if (f.created && f.deleted && f.from.every(e => e.kind === 'change')) { t.files.delete(k); t.aside++ }
    t.changed = t.files.size > 0 || t.commits.length > 0
    // The same picture twice is one, with both its times.
    const shots = new Map(); for (const e of t.events) if (e.kind === 'picture') { const p = shots.get(e.hash); p ? p.also.push(e.at) : shots.set(e.hash, { ...e, also: [] }) } t.pictures = [...shots.values()]
  }
}

// ---- Sessions
// Every transcript, by its session: the same one can lie in several folders, when it went on in another.
export function sessions(folders = list(projects())) {
  const all = new Map()
  for (const d of folders) for (const f of list(path.join(projects(), d))) if (f.endsWith('.jsonl')) { const file = path.join(projects(), d, f), s = fs.statSync(file), id = f.slice(0, -6), was = all.get(id) || { id, files: [], wrote: 0, born: Infinity }; was.files.push({ file, wrote: s.mtimeMs }); was.wrote = Math.max(was.wrote, s.mtimeMs); was.born = Math.min(was.born, s.birthtimeMs || s.mtimeMs); all.set(id, was) }
  return [...all.values()].map(s => ({ ...s, files: s.files.sort((a, b) => a.wrote - b.wrote).map(f => f.file) })).sort((a, b) => b.wrote - a.wrote)
}
const folded = dir => dir.replace(/[^a-zA-Z0-9]/g, '-')
// The first thing in a file that has what is asked for.
async function firstOf(file, f) { for await (const { row } of rowsOf(file)) { const v = f(row); if (v) return v } return null }
// The sessions of a project: those begun in one of its folders. A folder's name only hints at it, since every sign in it became a dash, so the transcript is asked where it was.
export async function ofProject(dirs) {
  const out = []
  for (const d of list(projects())) {
    if (!dirs.some(x => d.startsWith(folded(x).slice(0, 180)))) continue
    const l = sessions([d]); for (const s of l) { const cwd = await firstOf(s.files[0], r => r.cwd); if (cwd && dirs.some(x => within(cwd, x))) { out.push(d); break } }
  }
  return sessions(out)
}
export const inFolder = dir => sessions(list(projects()).filter(d => d === folded(dir)))
export const fromFile = file => { const s = fs.statSync(file); return { id: path.basename(file).replace(/\.jsonl$/, ''), files: [file], wrote: s.mtimeMs, born: s.birthtimeMs || s.mtimeMs } }

// One session, read: { id, turns, places, notes }. git: also look the commits up, which costs a few calls to it.
export async function read(session, { git = true } = {}) {
  const files = session.files.map(file => ({ file })), there = new Set()
  for (const file of session.files) { const dir = path.join(file.replace(/\.jsonl$/, ''), 'subagents'); for (const f of list(dir)) if (/^agent-.*\.jsonl$/.test(f)) { let meta = {}; try { meta = JSON.parse(fs.readFileSync(path.join(dir, f.replace(/jsonl$/, 'meta.json')), 'utf8')) } catch (e) { if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e } there.add(f.slice(6, -6)); files.push({ file: path.join(dir, f), owner: meta.toolUseId || `agent ${f.slice(6, -6)}` }) } }
  const { events, places, cwd, notes } = await eventsOf(files), named = new Map(events.filter(e => e.kind === 'agent' && e.agent).map(e => [`agent ${e.agent}`, e.id])); for (const e of events) if (e.owner) e.owner = named.get(e.owner) || e.owner
  const turns = turnsOf(events); if (git) settle(events); changesOf(turns, cwd)
  return { ...session, turns, places, notes: { ...notes, lost: turns.flatMap(t => t.events.filter(e => e.kind === 'agent' && e.agent && !there.has(e.agent)).map(() => t.n)), unfound: turns.flatMap(t => t.events.filter(e => git && e.kind === 'commit' && !e.made.length && !e.none).map(() => t.n)) } }
}

const begun = new Map(), firstSaid = async s => { if (!begun.has(s.id)) begun.set(s.id, await firstOf(s.files[0], r => person(r) && r.uuid)); return begun.get(s.id) }
const whole = new Map(), saidIn = async s => { if (!whole.has(s.id)) { const l = new Set(); for (const f of s.files) for await (const { row } of rowsOf(f)) if (person(row)) l.add(row.uuid); whole.set(s.id, l) } return whole.get(s.id) }
// The turns that a fork has from the session it was made of: { from, turns }. The one that was there first is the original.
export async function copied(s, all) {
  const first = await firstSaid(s); let most = null; if (!first) return null
  for (const o of all) if (o.id !== s.id && o.born < s.born && await firstSaid(o) === first) { const has = await saidIn(o), turns = s.turns.filter(t => t.said.length && has.has(t.said[0].uuid)).map(t => t.n); if (turns.length > (most?.turns.length || 0)) most = { from: o.id, turns } }
  return most
}
