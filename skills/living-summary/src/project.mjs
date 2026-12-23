// The project: what every session has done on it, in one place, by feature. Nobody writes it. It is made from the summaries of the sessions each time it is shown, so it can always be made again, and two sessions can never overwrite each other's work in it.
// A project has a name: that of the repository, unless another one is given, so several repositories can be in one. A part can also name another project ("project") than its session's.
// <home>/projects/names.json: { <repository>: { project, place } }. <home>/projects/<project>/: project.json ({ name, artifact, there }), sources/ (summaries of sessions that are not on this computer, as { summary, choices }), and img/ (the pictures of all).
import fs from 'node:fs'
import path from 'node:path'
import { all, choices as choicesIn, dirOf, home, projectName, readJson, slug, writeJson } from './store.mjs'
import { choiceOf, choices } from './issues.mjs'
import { pictures } from './pictures.mjs'
import { isPlace } from './features.mjs'
const names = () => path.join(home(), 'projects', 'names.json')
const named = repo => readJson(names(), {})[repo] || {}
// What was said here about the repository counts first. A summary from another computer has its project with it, and the name of its place (from): its repository's, unless another was given. One that an older version published has none.
export const fromOf = s => named(s.repo).place || s.from || (s.repo ? projectName(s.repo) : '')
export const projectOf = s => named(s.repo).project || s.project || fromOf(s)
export const projectAt = ({ repo }) => named(repo).project || projectName(repo)
export const nameIt = (repo, given) => writeJson(names(), { ...readJson(names(), {}), [repo]: { ...named(repo), ...given } })
const same = (a, b) => slug(a) === slug(b)
export const folderOf = name => path.join(home(), 'projects', slug(name)), about = name => ({ name, ...readJson(path.join(folderOf(name), 'project.json'), {}) }), keepAbout = p => writeJson(path.join(folderOf(p.name), 'project.json'), p)

// ---- The sessions: those on this computer, and those that were gathered from elsewhere. Of one that is both, the one that was changed last.
const sourcesIn = name => path.join(folderOf(name), 'sources'), kept = name => { const d = sourcesIn(name); return fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.json')).map(f => readJson(path.join(d, f))) : [] }
const begun = s => s.turns.map(t => t.at).filter(Boolean).sort()[0] || s.at || ''
export function sessions(name) {
  const here = all().map(s => ({ s, chosen: readJson(choicesIn(dirOf(s)), {}), img: path.join(dirOf(s), 'img') })), away = kept(name).map(({ summary: s, choices: chosen }) => ({ s, chosen }))
  const in_ = x => x.s.parts.some(p => p.project && same(p.project, name)) || same(projectOf(x.s), name), best = new Map(); for (const x of [...here, ...away].filter(in_)) { const o = best.get(x.s.id); if (!o || o.s.at < x.s.at) best.set(x.s.id, { ...x, img: x.img || o?.img }) }
  return [...best.values()].sort((a, b) => begun(a.s) < begun(b.s) ? -1 : 1)
}
export const keepSource = (name, { summary, choices }) => { const f = path.join(sourcesIn(name), summary.id + '.json'), was = readJson(f); if (was && was.summary.at >= summary.at) return false; writeJson(f, { summary, choices }); return true }

// Forgets a session that was gathered, in every project here. The names of the ones that had it.
export function dropSource(id) {
  const root = path.join(home(), 'projects'), out = []; if (!/^[a-z0-9-]+$/.test(id) || !fs.existsSync(root)) return out
  for (const p of fs.readdirSync(root)) { const f = path.join(root, p, 'sources', id + '.json'); if (fs.existsSync(f)) { fs.rmSync(f); out.push(readJson(path.join(root, p, 'project.json'), {}).name || p) } } return out
}

// What a project's artifact holds of a session: nothing that is about another project. Of a session that belongs to another one, only the parts that are about this one, and the turns that these were made in.
export function share({ s, chosen }, name) {
  const ours = p => same(p.project || projectOf(s), name), parts = s.parts.filter(ours), of = l => new Set(l.flatMap(p => [p, ...(p.was || [])]).flatMap(p => [...p.turns, p.made, p.gone, p.fixed]))
  if (same(projectOf(s), name)) {
    // The name of a turn that did nothing but work on another project tells of that one.
    const every = [...s.parts, ...(s.removed || [])], mine = of([...every.filter(ours), ...(s.issues || [])]), theirs = of(every.filter(p => !ours(p)))
    return { s: { ...s, parts, turns: s.turns.filter(t => mine.has(t.id) || !theirs.has(t.id)), ...(s.removed && { removed: s.removed.filter(ours) }) }, chosen }
  }
  const used = of(parts)
  return { s: { ...Object.fromEntries(['id', 'title', 'at', 'repo', 'project', 'from', 'artifact'].filter(k => s[k] !== undefined).map(k => [k, s[k]])), turns: s.turns.filter(t => used.has(t.id)).map(({ id, name, at }) => ({ id, name, at })), parts }, chosen: {} }
}

// ---- All of it as one summary, whose turns are the sessions
const shows = ['kind', 'title', 'text', 'attachments']
// Which turn of its session changed a detail says nothing here.
const plain = x => Array.isArray(x) ? x.map(plain) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'turns').map(([k, v]) => [k, plain(v)])) : x
export function collect(name) {
  const l = sessions(name), repos = new Set(l.map(x => fromOf(x.s).toLowerCase()).filter(Boolean)), parts = new Map(), left = []
  // In a project of several repositories, each is a place of its own.
  const tags = (x, s) => { const t = [...(x.tags || [])], r = '@' + fromOf(s); if (repos.size > 1 && r !== '@' && !t.some(o => o.toLowerCase() === r.toLowerCase())) t.push(r); return t }
  let nth = 0; for (const { s, chosen } of l) {
    const ours = p => same(p.project || projectOf(s), name)
    for (const p of s.parts.filter(ours)) {
      nth++
      const one = { id: `${s.id}.${p.id}`, session: s.id, tags: tags(p, s), turns: [s.id], made: s.id, was: [], ...Object.fromEntries(shows.filter(k => p[k] !== undefined).map(k => [k, plain(p[k])])) }
      // What a later session found to be different takes the place of what an earlier one said, which is still seen in the page as it was.
      // It stands where that one stood, so that the page does not change its order.
      let stands = 0; for (const r of p.replaces || []) { const o = parts.get(r.replace('/', '.')); if (!o || o.id === one.id) continue; parts.delete(o.id); stands ||= o.stands; if (o.session !== s.id) one.was.push(...o.was, { made: o.session, session: o.session, turns: [o.session], ...Object.fromEntries(shows.filter(k => o[k] !== undefined).map(k => [k, o[k]])) }) }
      parts.set(one.id, { ...one, stands: stands || nth })
    }
    if (same(projectOf(s), name)) for (const i of (s.issues || []).filter(i => !i.fixed)) { const c = choiceOf(s, i, chosen); if (c !== 'no' && c !== 'skip') left.push({ ref: `${s.id}/${i.id}`, title: i.title, text: i.text, asks: i.asks, tags: tags(i, s), session: s.id, turns: [s.id], choice: choices[c]?.name || (i.asks ? 'Not answered' : 'Not decided') }) }
  }
  // One that a later session fixed, or that it says is not so any more.
  const over = new Set(l.flatMap(({ s }) => s.parts.flatMap(p => p.replaces || [])))
  return { id: 'project.' + slug(name), title: name, turns: l.map(({ s }) => ({ id: s.id, name: s.title, at: begun(s) || undefined, artifact: s.artifact })), parts: [...parts.values()].sort((a, b) => a.stands - b.stands).map(({ stands, ...p }) => p), left: left.filter(i => !over.has(i.ref)) }
}
// Its pictures beside each other. Their names are made from what is in them, so two are never confused.
export function gatherPictures(p, name) { const to = path.join(folderOf(name), 'img'), from = sessions(name).map(x => x.img).filter(Boolean); fs.mkdirSync(to, { recursive: true }); for (const i of pictures(p)) if (!fs.existsSync(path.join(to, i))) { const f = from.map(d => path.join(d, i)).find(f => fs.existsSync(f)); if (f) fs.copyFileSync(f, path.join(to, i)) } }
// What other sessions of the project have said about the same features: "<session>/<part>  <title>".
export const elsewhere = (s, part) => { const p = collect(part.project || projectOf(s)), mine = (part.tags || []).filter(t => !isPlace(t)), of = x => x.session !== s.id && x.tags.some(t => mine.includes(t)); return [...p.parts.filter(of).map(x => `${x.id.replace('.', '/')}  ${x.title}`), ...p.left.filter(of).map(x => `${x.ref}  ${x.title} (open)`)] }
// The names that are in use in the whole project.
export const tagsIn = name => [...new Set(sessions(name).flatMap(({ s }) => [...s.parts, ...(s.issues || [])].flatMap(x => x.tags || [])))]
