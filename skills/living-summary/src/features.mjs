// What a part or an issue belongs to: the features of the project, by their names in the reader's words. They are kept as tags: ["Comments", ...].
import { holders } from './store.mjs'
const same = (a, b) => a.toLowerCase() === b.toLowerCase()
// Every feature of a summary, in the order they came, each with what belongs to it: [name, [part or issue, ...]].
export function features(s) { const all = new Map(); for (const x of holders(s)) for (const t of x.tags || []) all.set(t, [...(all.get(t) || []), x]); return [...all] }
// The names as they are written already, so that "comments" and "Comments" are never two.
export function named(s, tags) {
  if (!Array.isArray(tags)) throw new Error('tags is a list of names: ["Comments"]'); const known = features(s).map(([n]) => n), out = []
  for (const t of tags) {
    const n = typeof t === 'string' ? t.trim().replace(/\s+/g, ' ') : ''; if (!/\p{L}/u.test(n) || n.length > 40) throw new Error(`A feature has a name of at most 40 signs, in the reader's words, and not ${JSON.stringify(t)}`)
    const is = [...known, ...out].find(k => same(k, n)) || n; if (!out.includes(is)) out.push(is)
  }
  return out
}
// Ties them to a feature, or with off, takes them from it.
export function tie(s, name, list, off) { const [n] = named(s, [name]); for (const x of list) { const tags = (x.tags || []).filter(t => t !== n); if (!off) tags.push(n); if (tags.length) x.tags = tags; else delete x.tags } return n }
