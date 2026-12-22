// Marks what a turn changed inside a drawing that was there before, so that the turn's line goes to the detail and not to all of it.
// Only these can be pointed at: each drawing writes by() on them.
const lists = ['rows', 'cells', 'calls', 'items', 'steps', 'places', 'tracks', 'types', 'fields']
const plain = v => JSON.stringify(v, (k, x) => k === 'turns' ? undefined : x), own = o => plain(Object.fromEntries(Object.entries(o).filter(([k]) => !lists.includes(k))))
const nameOf = (o, i, list) => { const n = o?.id ?? o?.name ?? o?.what ?? o?.cap ?? o?.text; if (n == null) return '#' + i; return n + '#' + list.slice(0, i).filter(x => (x?.id ?? x?.name ?? x?.what ?? x?.cap ?? x?.text) === n).length }
function inside(was, now, turn) {
  const out = { ...now }
  for (const l of lists) if (Array.isArray(now[l])) {
    const old = new Map((was[l] || []).map((o, i, a) => [l === 'cells' ? i : nameOf(o, i, a), o]))
    out[l] = now[l].map((n, i, a) => one(old.get(l === 'cells' ? i : nameOf(n, i, a)), n, turn, l === 'cells'))
  }
  return out
}
function one(was, now, turn, cell) {
  // Turns the agent wrote itself stand. Those it only gave back, with the detail as it was, do not.
  if (now?.turns && JSON.stringify(now.turns) !== JSON.stringify(was?.turns)) return now
  if (was !== undefined && plain(typeof was === 'object' ? was : { v: was }) === plain(typeof now === 'object' ? now : { v: now })) return was.turns ? { ...now, turns: was.turns } : now
  if (typeof now !== 'object') return cell ? { v: now, turns: [turn] } : now
  if (was === undefined || typeof was !== 'object' || own(was) !== own(now)) return { ...now, turns: [turn] }
  return { ...inside(was, now, turn), ...(was.turns && { turns: was.turns }) }
}
export const stamp = (was, now, turn) => now.map((d, i) => { const old = was.filter(w => w.type === d.type)[now.slice(0, i).filter(w => w.type === d.type).length]; return one(old, d, turn) })
