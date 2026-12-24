// A summary, or a project, as an artifact: the files to publish, and the way back from them when this computer is another one than last time.
// state.json lies beside the page and has what the page is made from. For a session: { state, summary, choices, comments, pictures: { <file>: <its SHA-256> } }. For a project: { state, project: { name, artifact }, sources: [{ summary, choices }], pictures }. What is where on this computer is left out.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { choices, comments, dirOf, projectName, readJson, writeJson } from './store.mjs'
import { lost, pictures } from './pictures.mjs'
import { keepBase, keepWritten, nextLog } from './shared.mjs'
import { goodCopy } from './attachments/live.mjs'
import { about, folderOf, fromOf, gatherPictures, projectOf, sessions, share } from './project.mjs'
// A shared summary is 2: an older version of the tool, which would publish over what others wrote, does not take it.
const VERSION = 1, SHARED = 2, sum = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex'), stateIn = dir => path.join(dir, 'state.json')
const PICTURE = /^\w+\.jpg$/ // The only names that a picture gets here.
const fail = m => { throw new Error(m) }
// The most files that one publish takes.
export const MOST = 256

// What a new artifact is called: a session's after the session, the project's after the project. The tool cannot know what the session is called, so it says the task's title, and the agent puts the session's name there when it knows it.
export const titled = name => `Living Summary: ${name}`

// What a search among artifacts finds a summary by, beside its title. Tried on claude.ai, 23 Dec 2026: it finds the label of the version that is live, and neither the page's words nor its hidden description. What is searched for must stand there word for word. A label of 184 characters was found by its first 59, and not by its first 63, so it is cut at 59.
const LABEL = 59, cut = t => [...t].slice(0, LABEL).join('').trim()
export const label = (repo, branch) => cut(`Living summary of ${projectName(repo)}${branch ? ` · ${branch}` : ''}`)

// A shared one is found by the name of the project that shares it.
export const labelOf = (s, branch) => s.shared ? cut(`Living summary of ${s.shared} · shared`) : label(s.repo, branch)

// That of the project's own artifact begins as those of its sessions do, so that one search finds all.
export const projectLabel = name => cut(`Living summary of ${name} · all sessions`)

// Writes state.json, and says what to publish: { files: [{ as, path }], remove }. The name of a picture is made from what is in it, so one that is there already is never sent again. all: as if nothing were there. to: a folder to copy them to.
function packIn(dir, s, there = [], state, { all = false, to } = {}) {
  const was = all ? [] : there, named = pictures(s), gone = lost(s, dir), missing = gone.filter(i => !was.includes(i))
  if (missing.length) fail(`Missing pictures in ${path.join(dir, 'img')}: ${missing.join(', ')}`)
  const old = readJson(stateIn(dir), {}).pictures || {}, sums = Object.fromEntries(named.map(i => [i, gone.includes(i) ? old[i] : sum(path.join(dir, 'img', i))]))
  writeJson(stateIn(dir), { state: VERSION, ...state, pictures: sums })
  const files = ['index.html', 'state.json', ...named.filter(i => !was.includes(i)).map(i => 'img/' + i)].map(as => ({ as, path: path.join(to || dir, as) })); if (to) for (const f of files) { fs.mkdirSync(path.dirname(f.path), { recursive: true }); fs.copyFileSync(path.join(dir, f.as), f.path) }
  return { files, remove: was.filter(i => !named.includes(i)).map(i => 'img/' + i) }
}
// A summary without what is only true on this computer, and with what only this computer knows: its project and its repository, by name.
const abroad = s => { const { repo, session, there, live, ...summary } = s; return { ...summary, project: projectOf(s), from: fromOf(s) } }
export const pack = (s, o) => { const dir = dirOf(s), out = packIn(dir, s, s.there, { ...(s.shared && { state: SHARED, log: nextLog(dir) }), summary: abroad(s), choices: readJson(choices(dir), {}), comments: readJson(comments(dir), {}) }, o); if (s.shared) keepWritten(dir, readJson(stateIn(dir))); return out }
export function packProject(p, name, o) { const { there, ...project } = about(name); gatherPictures(p, name); return packIn(folderOf(name), p, there, { project, sources: sessions(name).map(x => share(x, name)).map(({ s, chosen }) => ({ summary: s.repo ? abroad(s) : s, choices: chosen })) }, o) }
// The pictures that were in what was packed last, in this folder.
export const packed = dir => Object.keys((readJson(stateIn(dir)) || fail('Nothing was written to publish yet. First: page')).pictures)

// What was packed last is in the artifact now, so both have it in common.
export const settle = dir => keepBase(dir, readJson(stateIn(dir)))

// What was downloaded has names of its own, so each file is known by what is in it.
const filesIn = dir => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name))
// An address becomes a link on the page, so it may be nothing but one of a website.
const goodLink = x => { if (x?.artifact !== undefined && !(typeof x.artifact === 'string' && x.artifact.startsWith('https://'))) fail(`${JSON.stringify(x.artifact)} is not the address of an artifact`) }
const goodId = s => { if (s?.shared !== undefined && !(typeof s.shared === 'string' && /^[^\n]{1,60}$/.test(s.shared))) fail(`${JSON.stringify(s.shared)} is not the name of a project`); if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s?.id)) fail(`"${s?.id}" is not the id of a summary`) }
// Wherever a live view is: in a part, in an issue, or in an earlier turn of one.
const goodLives = x => { if (!x || typeof x !== 'object') return; if (x.type === 'live') for (const k of ['before', 'now']) if (x[k]?.copy !== undefined) goodCopy(x[k]); for (const v of Object.values(x)) goodLives(v) }
// places: files, and folders with them in. Every state among them, and the pictures of any of them: [name, file].
export function unpack(places) {
  const files = [...new Set(places.flatMap(p => fs.statSync(p, { throwIfNoEntry: false })?.isDirectory() ? filesIn(p) : fs.existsSync(p) ? [p] : fail(`There is no file or folder ${p}`)))]
  const states = files.map(f => { try { const o = fs.statSync(f).size < 5e7 && JSON.parse(fs.readFileSync(f, 'utf8')); return o && o.state && (o.summary || o.sources) ? o : null } catch { return null /* A picture, or another file. */ } }).filter(Boolean)
  if (!states.length) fail(`There is no state.json of a summary in ${places.join(', ')}`)
  for (const o of states) { if (o.state !== VERSION && o.state !== SHARED) fail(`This summary was written by another version of the tool (${o.state}, and this one reads ${VERSION} and ${SHARED})`); goodLink(o.project); for (const s of o.sources ? o.sources.map(x => x.summary) : [o.summary]) { goodId(s); goodLink(s); goodLives(s) } }
  const names = new Map(states.flatMap(o => Object.entries(o.pictures || {})).filter(([n]) => PICTURE.test(n)).map(([n, h]) => [h, n])), found = files.map(f => [names.get(sum(f)), f]).filter(([n]) => n); return { states, found }
}
// The one summary that is among them, for restore.
export function unpackOne(places) {
  const { states, found } = unpack(places); if (states.length > 1) fail(`There is more than one state.json in ${places.join(', ')}. Name the files, not the folder`); if (states[0].sources) fail('This is a project, and not the summary of a session. Take it in with: gather <files>'); return { ...states[0], found }
}
// Puts the pictures that were found in the img of a folder.
export function putBack(found, dir) { const img = path.join(dir, 'img'); fs.mkdirSync(img, { recursive: true }); for (const [n, f] of found) fs.copyFileSync(f, path.join(img, n)) }
// The state itself, so that the names of the pictures that are not here are still known when the page is written again.
export const keepState = ({ found, ...state }, dir) => writeJson(stateIn(dir), state)
// The pictures that a project's artifact has, by the states of it that were downloaded. Where there are several, only what all of them name: what is wrongly thought to be there would never be sent.
export const thereIn = states => { const l = states.filter(o => o.sources).map(o => Object.keys(o.pictures || {}).filter(n => PICTURE.test(n))); return l.length ? l[0].filter(n => l.every(x => x.includes(n))) : undefined }
