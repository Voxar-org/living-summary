// What a part or an issue belongs to, by names in the reader's words, kept as tags: ["Comments", "@App"]. A name is a feature of the project. One that begins with @ is a place: an app, a server, a library.
import { holders } from './store.mjs'
const same = (a, b) => a.toLowerCase() === b.toLowerCase()
export const isPlace = t => t.startsWith('@'), says = t => t.replace(/^@/, '')
// Every tag of a summary, in the order they came, each with what has it: [tag, [part or issue, ...]].
export function tagsOf(s) { const all = new Map(); for (const x of [...holders(s), ...(s.left || [])]) for (const t of x.tags || []) all.set(t, [...(all.get(t) || []), x]); return [...all] }
export const features = s => tagsOf(s).filter(([t]) => !isPlace(t)), places = s => tagsOf(s).filter(([t]) => isPlace(t))
// The names as they are written already, here and in more, so that "comments" and "Comments" are never two.
export function named(s, tags, more = []) {
  if (!Array.isArray(tags)) throw new Error('tags is a list of names: ["Comments"]'); const known = [...tagsOf(s).map(([n]) => n), ...more], out = []
  for (const t of tags) {
    const n = typeof t === 'string' ? t.trim().replace(/\s+/g, ' ').replace(/^@ /, '@') : ''; if (!/^@?[^@]/.test(n) || !/\p{L}/u.test(n) || n.length > 40) throw new Error(`A feature has a name of at most 40 signs, in the reader's words, and not ${JSON.stringify(t)}`)
    const is = [...known, ...out].find(k => same(k, n)) || n; if (!out.includes(is)) out.push(is)
  }
  return out
}
// Ties them to a feature, or with off, takes them from it.
export function tie(s, name, list, off, more) { const [n] = named(s, [name], more); for (const x of list) { const tags = (x.tags || []).filter(t => t !== n); if (!off) tags.push(n); if (tags.length) x.tags = tags; else delete x.tags } return n }
