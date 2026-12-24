// How the page was after each turn. A part that changes keeps what it was before (was), and one that is removed stays in the summary's removed. Only what was there at the end of a turn is kept, not every step in it.
// made: the turn that a part got what it says and shows now. was: [{ made, turns, kind, title, text, attachments }], the first one first. gone: the turn that removed it.
const shows = ['kind', 'title', 'text', 'attachments'], plain = p => JSON.stringify(shows.map(k => p[k]), (k, v) => k === 'turns' || k === 'checked' ? undefined : v)
const at = (s, t) => s.turns.findIndex(x => x.id === t)
export const madeOf = (s, p) => p.made && at(s, p.made) >= 0 ? p.made : s.turns.findLast(t => p.turns.includes(t.id))?.id
// The part as it is now, with what it was before this turn.
export function grown(s, was, part, turn) {
  if (!was) return { ...part, made: turn }
  const made = madeOf(s, was); if (plain(was) === plain(part)) return { ...part, made }
  // One that is put in an earlier turn, long after, is not a step of its own.
  if (at(s, turn) <= at(s, made)) return { ...part, made }
  return { ...part, made: turn, was: [...(was.was || []), { made, turns: was.turns, ...Object.fromEntries(shows.filter(k => was[k] !== undefined).map(k => [k, was[k]])) }] }
}
// Takes a part away. It stays where the page is shown as it was, unless this turn made it.
export function takeOut(s, i, turn) { const [p] = s.parts.splice(i, 1); const kept = at(s, p.turns.find(t => at(s, t) >= 0)) < at(s, turn); if (kept) (s.removed ||= []).push({ ...p, gone: turn }); return kept }
// Forgets what a part was, wherever it stands: all of it (whole), also when it was removed already, or only its earlier versions. Whether there was anything to forget.
export function forget(s, id, whole) {
  if (whole) { const n = s.parts.length + (s.removed || []).length, rest = l => l.filter(p => p.id !== id); s.parts = rest(s.parts); if (s.removed) s.removed = rest(s.removed); return s.parts.length + (s.removed || []).length < n }
  // From when it says what it does now stays known, so that the page says that what was before is not.
  // One that was removed before a new one got the same id is an earlier one too.
  const here = s.parts.some(p => p.id === id), n = (s.removed || []).length; if (here && n) s.removed = s.removed.filter(p => p.id !== id)
  const old = [...s.parts, ...(s.removed || [])].filter(p => p.id === id && p.was); for (const p of old) delete p.was; return old.length > 0 || (s.removed || []).length < n
}
// Every version of a part with the turns that it stands in, by their numbers: [from, until). known: from which on it is sure that it was so, since what was before was not kept by an older version of the tool.
export function versions(s, p) {
  const l = [...(p.was || []).map(v => ({ ...v, id: p.id, tags: p.tags, old: true })), { ...p, made: madeOf(s, p), old: !!p.gone }].map(v => ({ v, known: Math.max(0, at(s, v.made)) })).sort((a, b) => a.known - b.known)
  return l.map(({ v, known }, i) => ({ v, known, from: i ? known : Math.min(known, ...v.turns.map(t => at(s, t)).filter(n => n >= 0)), until: l[i + 1]?.known ?? (p.gone ? at(s, p.gone) : undefined) })).filter(x => x.until === undefined || x.until > x.from)
}
// Everything that has attachments, also what is only seen in an earlier turn.
export const everything = s => [...s.parts, ...(s.removed || [])].flatMap(p => [p, ...(p.was || [])]).concat(s.issues || [])
