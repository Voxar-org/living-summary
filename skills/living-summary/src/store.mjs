// Where summaries are kept: a folder for each task, outside every repository, so that nothing of them is committed by mistake.
// <home>/<id>/summary.json, img/, choices.json (what the reader chose), comments.json (what the reader wrote), seen.json (what the reader has seen), and sent.json and read.json (when comments were sent, and when an agent read them), and entries.json, to-send.json and assets.json (shared.mjs). <home>/data/ has what is known of each project's data, <home>/past/ the pictures from sessions, and <home>/removed/ the summaries that were made by mistake.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { asAdded, since } from './turns.mjs'
export const home = () => path.resolve(process.env.LIVING_SUMMARY_HOME || path.join(os.homedir(), '.living-summary'))
// A path as git writes it, also on Windows, so that two can be compared as text.
export const slashed = (f, sep = path.sep) => sep === '\\' ? f.replaceAll('\\', '/') : f
export const dirOf = s => path.join(home(), s.id)
export const ask = (cwd, args, input) => { try { return execFileSync('git', args, { cwd, input, encoding: 'utf8', maxBuffer: 1 << 28, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'ignore'] }).trim() } catch { return null /* Not a repository, or no branch: said by who asks. */ } }, git = (cwd, ...args) => ask(cwd, args)
// The repository is the same one in all its worktrees. Outside a repository the folder counts (folder: true).
export const place = cwd => { const repo = git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir'); return { repo: repo || slashed(cwd), branch: git(cwd, 'symbolic-ref', '--short', '-q', 'HEAD') || null, folder: !repo } }
// What the project is called: as where it was cloned from, which is the same on every computer, else as its folder.
const cloned = new Map(), nameNow = repo => (git(repo, 'remote', 'get-url', 'origin') || (path.basename(repo) === '.git' ? path.dirname(repo) : repo)).replace(/[/\\]+$/, '').split(/[/\\:]/).at(-1).replace(/\.git$/, '')
// It is asked for each summary there is, and git takes a moment each time, so it is kept for some seconds.
export const projectName = repo => { const was = cloned.get(repo); if (was && Date.now() - was.at < 5000) return was.name; const name = nameNow(repo); cloned.set(repo, { name, at: Date.now() }); return name }
// Whether the agent runs in a container of claude.ai, which the reader's browser does not reach and which is gone one day.
export const away = () => process.env.CLAUDE_CODE_REMOTE === 'true'
// Whether this is a session of a project on claude.ai, where many sessions work together. Seen there on 24 December 2026, and not in Anthropic's documentation, so nothing but a reminder depends on it.
export const teamed = () => process.env.CLAUDE_CODE_PROJECTS_SESSION === '1'
// The chat, by the name that stays the same in it.
export const session = () => process.env.CLAUDE_CODE_REMOTE_SESSION_ID || process.env.CLAUDE_CODE_SESSION_ID || process.env.CLAUDE_SESSION_ID || undefined

export const readJson = (file, none) => { if (!fs.existsSync(file)) return none; try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { throw new Error(`${file} cannot be read: ${e.message}`) } }
// Windows does not replace a file while somebody has it open, such as whoever reads it or a virus scanner. That is over in a moment, so it is tried again, for a second at most.
export function replace(from, to, rename = fs.renameSync) {
  for (let n = 0; ; n++) try { return rename(from, to) } catch (e) { if (n === 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) { fs.rmSync(from, { recursive: true, force: true }); throw e } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50) }
}
// Written beside and moved, so that a reader never gets half a file.
export function writeJson(file, data) { fs.mkdirSync(path.dirname(file), { recursive: true }); const part = `${file}.${process.pid}`; fs.writeFileSync(part, JSON.stringify(data, null, 1) + '\n'); replace(part, file) }
// A summary as it was saved. What is attached had another name before.
const renamed = x => { if (!x.draw) return x; const { draw, ...rest } = x; return { ...rest, attachments: rest.attachments || draw } }
export const load = file => { const s = readJson(file); return s && { ...s, ...(s.repo && { repo: slashed(s.repo) }), parts: s.parts.map(renamed) } }
export { renamed }
// What takes attachments: the parts and the issues.
export const holders = s => [...s.parts, ...(s.issues || [])]
// A time as the page writes it, so that two can be compared as text.
export const timed = at => typeof at === 'string' && !isNaN(Date.parse(at)) && new Date(at).toISOString() === at
// Saves a list of [key, { at, ... }] beside what is there. The latest of each key counts.
export function saveLatest(file, list) { const all = readJson(file, {}); for (const [k, v] of list) if (!all[k] || all[k].at < v.at) all[k] = v; writeJson(file, all); return all }

export const all = () => (fs.existsSync(home()) ? fs.readdirSync(home()) : []).map(d => path.join(home(), d, 'summary.json')).filter(f => fs.existsSync(f)).map(load).sort((a, b) => a.at < b.at ? 1 : -1)
// Where the reader's choices and comments of a summary are.
export const choices = dir => path.join(dir, 'choices.json'), comments = dir => path.join(dir, 'comments.json')
// The folders beside the summaries. No summary has one of these names.
export const kept = ['data', 'past', 'projects', 'removed']
// Moves a summary away, where nothing looks for it. Moved back, it is there again as it was.
export function moveAway(s) { const to = path.join(home(), 'removed'); fs.mkdirSync(to, { recursive: true }); const dir = path.join(to, slug(s.id, fs.readdirSync(to))); fs.renameSync(dirOf(s), dir); return dir }
// The summaries of a branch, the latest first. A pull request takes the whole branch, so it waits for all of them.
// One that is shared is that of every branch.
export const here = ({ repo, branch }) => all().filter(s => s.repo === repo && (s.shared || s.branches.includes(branch)))
// The same, and outside every repository the one that this chat worked on last: an agent's folder changes under it, and then says nothing. A shared one is about all of the chat's repositories.
export const near = at => { const l = here(at), id = session(); return l.length || !id ? l : all().filter(s => s.session === id && (at.folder || s.shared)).slice(0, 1) }
export const keep = s => { s.at = new Date().toISOString(); writeJson(path.join(dirOf(s), 'summary.json'), s); return s }

export const slug = (text, taken = []) => { const base = text.normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').split('-').filter(Boolean).slice(0, 8).join('-') || 'part'; let id = base; for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`; return id }

// seen: { turn, before } for each summary: the turn that had come to the page last when the reader looked, whenever it happened. What was new stays marked as new until something newer comes, also when the page is opened again.
// dir: where the summary is, when that is not among the reader's own.
const seenIn = dir => path.join(dir, 'seen.json')
export const seenTo = (s, dir = dirOf(s)) => { const o = readJson(seenIn(dir), {})[s.id]; return o && (o.turn === asAdded(s.turns).at(-1)?.id ? o.before : o.turn) || undefined }
export function see(s, turn, dir = dirOf(s)) { const all = readJson(seenIn(dir), {}); if (!s.turns.some(t => t.id === turn)) throw new Error(`There is no turn "${turn}"`); if (all[s.id]?.turn !== turn) writeJson(seenIn(dir), { ...all, [s.id]: { turn, before: all[s.id]?.turn ?? null } }) }
// The ids of the turns that are new to the reader.
export const newTo = s => since(s.turns, seenTo(s)).map(t => t.id)

export const dataFile = repo => path.join(home(), 'data', createHash('sha256').update(repo).digest('hex').slice(0, 16) + '.json')
