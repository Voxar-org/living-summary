// Marks what a turn changed inside a drawing that was there before, so that the turn's line goes to the detail and not to all of it.
// Only these can be pointed at: each drawing writes by() on them.
const lists = ['rows', 'cells', 'calls', 'items', 'steps', 'places', 'tracks', 'types', 'fields']
// What is made from the rest gets a new name each time, so it is no change: a pair's difference, and the photographs of a copied app.
const plain = v => JSON.stringify(v, (k, x) => k === 'turns' || k === 'diff' || k === 'checked' ? undefined : x?.copy ? { copy: x.copy, path: x.path } : x), own = o => plain(Object.fromEntries(Object.entries(o).filter(([k]) => !lists.includes(k))))
const nameOf = (o, i, list) => { const n = o?.id ?? o?.name ?? o?.what ?? o?.cap ?? o?.text ?? o?.do; if (n == null) return '#' + i; return n + '#' + list.slice(0, i).filter(x => (x?.id ?? x?.name ?? x?.what ?? x?.cap ?? x?.text ?? x?.do) === n).length }
function inside(was, now, turn, later) {
  const out = { ...now }
  for (const l of lists) if (Array.isArray(now[l])) {
    const old = new Map((was[l] || []).map((o, i, a) => [l === 'cells' ? i : nameOf(o, i, a), o]))
    out[l] = now[l].map((n, i, a) => one(old.get(l === 'cells' ? i : nameOf(n, i, a)), n, turn, later, l === 'cells'))
  }
  return out
}
function one(was, now, turn, later, cell) {
  // A turn that is put in before others takes nothing from what they changed.
  const turns = [turn, ...(was?.turns || []).filter(t => later.includes(t))]
  // Turns the agent wrote itself stand. Those it only gave back, with the detail as it was, do not.
  if (now?.turns && JSON.stringify(now.turns) !== JSON.stringify(was?.turns)) return now
  if (was !== undefined && plain(typeof was === 'object' ? was : { v: was }) === plain(typeof now === 'object' ? now : { v: now })) return was.turns ? { ...(typeof now === 'object' ? now : { v: now }), turns: was.turns } : now
  if (typeof now !== 'object') return cell ? { v: now, turns } : now
  if (was === undefined || typeof was !== 'object' || own(was) !== own(now)) return { ...now, turns }
  return { ...inside(was, now, turn, later), ...(was.turns && { turns: was.turns }) }
}
// later: the turns that happened after this one.
export const stamp = (was, now, turn, later = []) => now.map((d, i) => { const old = was.filter(w => w.type === d.type)[now.slice(0, i).filter(w => w.type === d.type).length]; return one(old, d, turn, later) })
