// The turns of a summary stand in the order they happened, also those that were put in long after. at: when one began. added: the how-manyth it was put in. Data from before either was kept has neither, and there the two orders are the same.
export const asAdded = turns => turns.map((t, i) => [t.added ?? i, t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t)
// The turns that came to the page after the one the reader saw last. An early turn that was put in after they looked is new to them.
export const since = (turns, seen) => { const l = asAdded(turns), n = l.findIndex(t => t.id === seen) + 1; return turns.filter(t => l.indexOf(t) >= n) }
// A time as somebody writes it, in their own time zone unless it names one.
export function timeOf(text) {
  const at = /^\d{4}-\d\d-\d\d/.test(text) ? new Date(/^\S{10}$/.test(text) ? text + 'T00:00' : text) : NaN
  if (isNaN(at)) throw new Error(`"${text}" is not a time. Write it as 2026-01-31 14:05`)
  if (at > Date.now()) throw new Error(`"${text}" is a time that has not been`)
  return at.toISOString()
}
// Puts a turn in at its time, or moves one there. One that has the right place already stays.
export function putIn(turns, turn) {
  turns.forEach((t, i) => { t.added ??= i }); const i = turns.indexOf(turn); turn.added ??= turns.length
  if (i >= 0) { if (turns.every((t, k) => !t.at || (k < i ? t.at <= turn.at : t.at >= turn.at))) return; turns.splice(i, 1) }
  const next = turns.findIndex(t => t.at > turn.at); turns.splice(next < 0 ? turns.length : next, 0, turn)
}
