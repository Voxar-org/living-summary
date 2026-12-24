// Made-up work, to measure with: n entries from many sessions, ten each. Each has a turn, a new part with a table or a drawing, a change to an earlier part, and at times an issue. No imports: it runs in a browser too.
export function made(n, from = Date.parse('2026-01-05T10:00:00Z')) {
  let last; const words = 'The bill shows the photo that the rider took when the bike was left outside a station and the price is the same as before'.split(' '), say = (i, k) => Array.from({ length: k }, (_, j) => words[(i * 7 + j * 3) % words.length]).join(' '), out = []
  for (let i = 0; i < n; i++) {
    const session = 's' + String(Math.floor(i / 10)).padStart(5, '0'), k = i % 10 + 1, turn = `t-${i}`, old = `p-${Math.max(0, i - 1 - i * 13 % Math.min(i || 1, 60))}`, after = k === 1 && last ? { [last.session]: last.n } : {}
    const attachments = [i % 3 ? { type: 'table', cols: ['Web', 'Phone'], rows: Array.from({ length: 5 }, (_, j) => ({ name: say(i + j, 3), cells: ['yes', { v: 'yes', text: say(j, 4) }] })) } : { type: 'quote', who: 'Rider', text: say(i, 60) }]
    out.push({ v: 1, key: `${session}-${String(k).padStart(6, '0')}`, session, name: `Session ${Math.floor(i / 10)}`, n: k, at: new Date(from + i * 60000).toISOString(), after, changes: [
      ...(i ? [] : [{ on: 'summary', id: 'summary', set: { title: 'Made-up work' } }]), { on: 'turn', id: turn, set: { name: `Turn ${i}`, at: new Date(from + i * 60000).toISOString() } },
      { on: 'part', id: `p-${i}`, turn, add: [turn], set: { kind: 'changed', title: `${say(i, 6)} ${i}`, text: say(i, 25), attachments } }, ...(i ? [{ on: 'part', id: old, turn, add: [turn], set: { text: say(i + 5, 25) } }] : []), ...(i % 10 ? [] : [{ on: 'issue', id: `i-${i}`, turn, add: [turn], set: { title: say(i, 6), text: say(i, 20) } }])] })
    last = { session, n: k }
  }
  return out
}
