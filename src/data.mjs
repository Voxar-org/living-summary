// What is known of a project's data, from what was drawn before: so a type can be drawn by its name, and a change without its other fields.
import { dataFile, readJson, writeJson } from './store.mjs'
const bare = ({ name, type, to }) => ({ name, type, ...(to && { to }) })
export const known = repo => readJson(dataFile(repo), {})
const tied = (all, id) => Object.keys(all).filter(o => o !== id && (all[o].some(f => f.to === id) || all[id]?.some(f => f.to === o)))

// Fills in one drawing: names become types, rest: true adds the fields that are not named, and each type gets a place beside what it is tied to.
export function fill(draw, repo) {
  const all = known(repo)
  const types = draw.types.map(t => {
    const id = typeof t === 'string' ? t : t.id, was = all[id]
    if (typeof t === 'string') { if (!was) throw new Error(`The type "${id}" is not known here. Known: ${Object.keys(all).sort().join(', ') || 'none'}`); return { id, context: true, fields: was } }
    const { rest, ...own } = t; if (!own.fields) throw new Error(`The type "${id}" has no fields`)
    return rest ? { ...own, fields: [...(was || []).filter(f => !own.fields.some(o => o.name === f.name)), ...own.fields] } : own
  })
  // A column for each step away from the first, three at most: more does not fit beside each other.
  const col = new Map(), ties = (a, b) => a.fields.some(f => f.to === b.id) || b.fields.some(f => f.to === a.id)
  for (const t of types) if (!col.has(t)) { col.set(t, 1); for (const q = [t]; q.length;) { const a = q.shift(); for (const b of types) if (!col.has(b) && ties(a, b)) { col.set(b, Math.min(col.get(a) + 1, 3)); q.push(b) } } }
  const rows = {}
  return { ...draw, types: types.map(t => { const c = col.get(t); rows[c] = (rows[c] || 0) + 1; return t.at ? t : { ...t, at: [c, rows[c]] } }) }
}
// Remembers what a drawing says is there now. Returns what is tied to it and was not drawn, for the agent to consider.
export function remember(draw, repo) {
  const all = known(repo)
  for (const t of draw.types) {
    if (t.change === 'gone') { delete all[t.id]; continue }
    const now = t.fields.filter(f => f.change !== 'gone').map(bare)
    all[t.id] = [...(all[t.id] || []).filter(f => !t.fields.some(o => o.name === f.name)), ...now]
    all[t.id].sort((a, b) => order(t, a) - order(t, b))
  }
  writeJson(dataFile(repo), all)
  const drawn = draw.types.map(t => t.id); return [...new Set(drawn.flatMap(id => tied(all, id)))].filter(id => !drawn.includes(id))
}
const order = (t, f) => { const i = t.fields.findIndex(o => o.name === f.name); return i < 0 ? 1e3 : i }
