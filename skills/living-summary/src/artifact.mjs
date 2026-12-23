// The summary as an artifact: the files to publish, and the way back from them when this computer is another one than last time.
// state.json lies beside the page and has what the page is made from: { state, summary, choices, comments, pictures: { <file>: <its SHA-256> } }. What is where on this computer is left out.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { choices, comments, dirOf, projectName, readJson, writeJson } from './store.mjs'
import { lost, pictures } from './pictures.mjs'
const VERSION = 1, sum = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex'), stateOf = s => path.join(dirOf(s), 'state.json')
// The most files that one publish takes.
export const MOST = 256

// What a search among artifacts finds a summary by, beside its title. Tried on claude.ai, 23 Dec 2026: it finds the label of the version that is live, and neither the page's words nor its hidden description. What is searched for must stand there word for word. A label of 184 characters was found by its first 59, and not by its first 63, so it is cut at 59.
const LABEL = 59, cut = t => [...t].slice(0, LABEL).join('').trim()
export const label = (repo, branch) => cut(`Living summary of ${projectName(repo)}${branch ? ` · ${branch}` : ''}`)

// Writes state.json, and says what to publish: { files: [{ as, path }], remove }. The name of a picture is made from what is in it, so one that is there already is never sent again. all: as if nothing were there. to: a folder to copy them to.
export function pack(s, { all = false, to } = {}) {
  const dir = dirOf(s), { repo, session, there = [], ...summary } = s, was = all ? [] : there, named = pictures(s), gone = lost(s, dir), missing = gone.filter(i => !was.includes(i))
  if (missing.length) throw new Error(`Missing pictures in ${path.join(dir, 'img')}: ${missing.join(', ')}`)
  const old = readJson(stateOf(s), {}).pictures || {}, sums = Object.fromEntries(named.map(i => [i, gone.includes(i) ? old[i] : sum(path.join(dir, 'img', i))]))
  writeJson(stateOf(s), { state: VERSION, summary, choices: readJson(choices(dir), {}), comments: readJson(comments(dir), {}), pictures: sums })
  const files = ['index.html', 'state.json', ...named.filter(i => !was.includes(i)).map(i => 'img/' + i)].map(as => ({ as, path: path.join(to || dir, as) })); if (to) for (const f of files) { fs.mkdirSync(path.dirname(f.path), { recursive: true }); fs.copyFileSync(path.join(dir, f.as), f.path) }
  return { files, remove: was.filter(i => !named.includes(i)).map(i => 'img/' + i) }
}
// The pictures that were in what was packed last.
export const packed = s => Object.keys((readJson(stateOf(s)) || fail('Nothing was written to publish yet. First: page')).pictures)
const fail = m => { throw new Error(m) }

// What was downloaded has names of its own, so each file is known by what is in it.
const filesIn = dir => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name))
// places: files, and folders with them in.
export function unpack(places) {
  const place = places.join(', '), files = [...new Set(places.flatMap(p => fs.statSync(p, { throwIfNoEntry: false })?.isDirectory() ? filesIn(p) : fs.existsSync(p) ? [p] : fail(`There is no file or folder ${p}`)))]
  const states = files.map(f => { try { const o = fs.statSync(f).size < 5e7 && JSON.parse(fs.readFileSync(f, 'utf8')); return o && o.state && o.summary ? o : null } catch { return null /* A picture, or another file. */ } }).filter(Boolean)
  if (states.length !== 1) fail(states.length ? `There is more than one state.json in ${place}. Name the files, not the folder` : `There is no state.json of a summary in ${place}`); const [state] = states
  if (state.state !== VERSION) fail(`This summary was written by another version of the tool (${state.state}, and this one reads ${VERSION})`)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(state.summary.id)) fail(`"${state.summary.id}" is not the id of a summary`)
  const names = new Map(Object.entries(state.pictures || {}).filter(([n]) => /^\w+\.jpg$/.test(n)).map(([n, h]) => [h, n])), found = files.map(f => [names.get(sum(f)), f]).filter(([n]) => n); return { ...state, found }
}
// Puts the pictures that were found where the summary has them.
export function putBack({ found }, s) { const img = path.join(dirOf(s), 'img'); fs.mkdirSync(img, { recursive: true }); for (const [n, f] of found) fs.copyFileSync(f, path.join(img, n)) }
// The state itself, so that the names of the pictures that are not here are still known when the page is written again.
export const keepState = ({ found, ...state }, s) => writeJson(stateOf(s), state)
