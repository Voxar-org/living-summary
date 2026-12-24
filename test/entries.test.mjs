import test from 'node:test'
import assert from 'node:assert/strict'
import { changesOf, entriesOf, fold, goodEntry, inOrder, MOST } from '../skills/living-summary/src/entries.mjs'
import { forget, grown, takeOut } from '../skills/living-summary/src/history.mjs'
import { putIn } from '../skills/living-summary/src/turns.mjs'
const copy = structuredClone
// A session as the tool has it: a whole summary of its own, that it changes with the tool's own functions, and the entries that it has taken in.
let clock = Date.parse('2026-01-05T10:00:00Z')
function session(id) {
  const s = { id, entries: [], now: fold([]).summary }
  s.take = list => { s.entries = [...new Map([...s.entries, ...list].map(e => [e.key, e])).values()]; s.now = copy(fold(s.entries).summary) }
  s.turn = (id, name = id) => s.now.turns.push({ id, name, at: new Date(clock).toISOString() })
  s.last = () => s.now.turns.at(-1).id
  s.part = (id, what, turn = s.mine || s.last()) => { const i = s.now.parts.findIndex(p => p.id === id), was = s.now.parts[i], next = grown(s.now, was, { ...was, id, ...what, turns: [...new Set([...(was?.turns || []), turn])] }, turn); i < 0 ? s.now.parts.push(next) : s.now.parts[i] = next }
  s.away = (id, turn = s.last()) => takeOut(s.now, s.now.parts.findIndex(p => p.id === id), turn)
  s.issue = (id, what) => { const i = s.now.issues.find(i => i.id === id); i ? Object.assign(i, what) : s.now.issues.push({ id, title: id, turns: [s.last()], ...what }) }
  // What is sent is made from what was there and what is there now. at: this session's own clock.
  s.send = (off = 0) => { clock += 60000; const { summary, clock: seen, heads } = fold(s.entries), l = entriesOf({ session: id, clock: seen, heads, changes: changesOf(summary, s.now), at: new Date(clock + off).toISOString() }); s.take(l); return l }
  return s
}
const parts = f => Object.fromEntries(f.summary.parts.map(p => [p.id, p]))
const p = (title, more) => ({ kind: 'changed', title, text: 'x', ...more })
const settle = s => JSON.parse(JSON.stringify(s, (k, v) => ['by', 'clash', 'added'].includes(k) ? undefined : v))

test('what a session sends, put together again, is what it had', () => {
  const a = session('aaaa'); a.turn('one'); a.now.title = 'T'; a.now.details = { Asked: 'x' }; a.part('bill', p('Bill')); a.part('map', p('Map')); a.issue('lock', { text: 'Old' }); a.send()
  a.turn('two'); a.part('bill', { title: 'Bill again', text: undefined }); a.part('bill', { attachments: [{ type: 'quote', who: 'x', text: 'y' }] }); a.away('map'); a.issue('lock', { fixed: 'two' }); a.now.answers['s.c1'] = { text: 'Done', at: '2026-01-05T10:00:00.000Z', turn: 'two' }
  const had = settle(a.now); a.send(); assert.deepEqual(settle(a.now), had); assert.equal(a.now.removed[0].id, 'map'); assert.equal(a.now.parts[0].was[0].title, 'Bill')
})
test('an update sends what changed and not the rest', () => {
  const a = session('aaaa'); a.turn('one'); for (let i = 0; i < 300; i++) a.part('p' + i, p('Part ' + i, { text: 'word '.repeat(80) })); a.send()
  a.turn('two'); a.part('p7', { title: 'New' }); const l = a.send(); assert.equal(l.length, 1); assert.ok(JSON.stringify(l).length < 600, JSON.stringify(l).length + ''); assert.deepEqual(a.send(), [])
})
test('two sessions that write at once lose nothing', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('bill', p('Bill')); const first = a.send(); b.take(first)
  a.turn('ann'); a.part('bill', { title: 'Ann title' }); a.part('a-own', p('A')); b.turn('bo'); b.part('bill', { text: 'Bo text' }); b.part('b-own', p('B'))
  const all = [...first, ...a.send(), ...b.send()], got = parts(fold(all)); assert.equal(got.bill.title, 'Ann title'); assert.equal(got.bill.text, 'Bo text'); assert.equal(got.bill.clash, undefined); assert.ok(got['a-own'] && got['b-own'])
})
test('the same field, changed at once: the later stands, the other is kept, and whoever saw both settles it', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('bill', p('Bill')); const first = a.send(); b.take(first)
  a.turn('ann'); a.part('bill', { title: 'Ann title' }); b.turn('bo'); b.part('bill', { title: 'Bo title' }); const l = [...a.send(), ...b.send()], f = parts(fold([...first, ...l])).bill
  assert.equal(f.title, 'Bo title'); assert.deepEqual(f.clash.map(c => [c.field, c.value, c.in]), [['title', 'Ann title', 'ann']])
  a.take(l); assert.equal(a.now.parts[0].title, 'Bo title'); a.turn('both'); a.part('bill', { title: 'Settled' }); a.send(); assert.equal(a.now.parts[0].clash, undefined)
})
test('what stood may be what is to stand, and that settles it too', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('bill', p('Bill')); a.issue('lock'); const l = a.send(); b.take(l); a.turn('a'); a.part('bill', { title: 'A' }); b.turn('b'); b.part('bill', { title: 'B' }); l.push(...a.send(), ...b.send())
  a.take(l); assert.equal(a.now.parts[0].title, 'B'); a.now.parts[0].clash = []; l.push(...a.send()); const x = parts(fold(l)).bill; assert.equal(x.title, 'B'); assert.equal(x.clash, undefined)
})
test('two that suggest a fix at once have both on the page, and details stand line by line', () => {
  const a = session('aaaa'), b = session('bbbb'), fix = id => ({ id, title: id, text: 'x' }); a.turn('one'); a.issue('lock'); a.now.details = { Asked: 'x' }; const l = a.send(); b.take(l); a.issue('lock', { suggestions: [fix('a')] }); a.now.details.Done = ['a']; b.issue('lock', { suggestions: [fix('b')] }); b.now.details.Asked = 'y'; l.push(...a.send(), ...b.send())
  const { summary: s } = fold(l); assert.deepEqual(s.issues[0].suggestions.map(f => f.id), ['a', 'b']); assert.equal(s.issues[0].clash, undefined); assert.deepEqual(s.details, { Asked: 'y', Done: ['a'] })
})
test('a turn that was put in for an earlier time stands there, for all, and is still the newest to come', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.turn('two'); const l = a.send(); b.take(l); putIn(b.now.turns, { id: 'long-ago', name: 'Long ago', at: '2026-01-01T10:00:00.000Z' }); l.push(...b.send()); a.take(l)
  assert.deepEqual(a.now.turns.map(t => [t.id, t.added]), [['long-ago', 2], ['one', 0], ['two', 1]])
})
test('any order, and twice, gives the same', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('x', p('X')); let all = a.send(); b.take(all)
  for (let i = 0; i < 8; i++) { a.turn('a' + i); a.part('x', { title: 'a' + i }); b.turn('b' + i); b.part('x', { text: 'b' + i }); b.part('b' + i, p('B')); all = [...all, ...a.send(), ...b.send()]; if (i % 3 === 0) { a.take(all); b.take(all) } }
  const want = JSON.stringify(fold(all)); for (let i = 0; i < 20; i++) assert.equal(JSON.stringify(fold([...all, all[i % all.length]].sort(() => Math.random() - .5))), want)
})
test('a clock that is wrong does not put an answer before what it answers', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('x', p('First')); const l = a.send(); b.take(l); b.turn('two'); b.part('x', { title: 'After' }); const m = b.send(-86400000 * 3)
  assert.equal(parts(fold([...m, ...l])).x.title, 'After')
})
test('the same name made by two that did not know each other is two things', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('fix'); a.part('bill', p('Ann')); b.turn('fix'); b.part('bill', p('Bo')); const all = [...a.send(), ...b.send()]
  // Bo goes on, not having seen Ann's.
  b.now = copy(fold(b.entries).summary); b.part('bill', { title: 'Bo again' }); all.push(...b.send()); const f = fold(all)
  assert.deepEqual(f.summary.parts.map(p => p.title).sort(), ['Ann', 'Bo again']); assert.equal(f.summary.turns.length, 2)
  // And when he has seen it, he can change either.
  b.take(all); b.part('bill', { title: 'Ann, by Bo' }, b.last()); all.push(...b.send()); assert.deepEqual(fold(all).summary.parts.map(p => p.title).sort(), ['Ann, by Bo', 'Bo again'])
})
test('a turn begun early and sent late does not hide what others did', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('zero'); a.part('x', p('0')); let all = a.send(); b.take(all)
  a.turn('early'); a.mine = 'early'; a.part('y', p('Y')); all.push(...a.send()); b.take(all); b.turn('late'); b.part('x', { title: 'b' }); all.push(...b.send())
  a.take(all); a.now.parts.find(p => p.id === 'x').title = 'a'; { const x = a.now.parts.find(p => p.id === 'x'), was = fold(all).summary.parts.find(p => p.id === 'x'); Object.assign(x, { made: 'early', turns: [...x.turns, 'early'], was: [...was.was, { made: was.made, turns: was.turns, kind: was.kind, title: was.title, text: was.text }] }) }
  all.push(...a.send()); const s = fold(all).summary, x = s.parts.find(p => p.id === 'x'), order = s.turns.map(t => t.id)
  assert.equal(x.title, 'a'); assert.deepEqual(x.was.map(w => w.title), ['0', 'b']); const at = [...x.was, x].map(v => order.indexOf(v.made)); assert.deepEqual(at, [...at].sort((a, b) => a - b)); assert.equal(new Set(at).size, at.length)
})
test('one that is removed while another changes it stays, and that is said', () => {
  for (const early of [true, false]) { const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('x', p('X')); const all = a.send(); b.take(all); a.turn('gone'); a.away('x'); b.turn('two'); b.part('x', { title: 'Better' }); all.push(...(early ? [...a.send(), ...b.send()] : [...b.send(), ...a.send()])); const x = parts(fold(all)).x; assert.equal(x?.title, 'Better'); assert.equal(x.clash[0].field, 'gone'); assert.equal(x.clash[0].in, 'gone') }
})
test('what is removed for good does not come back from an old copy, and can be taken out of the entries', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('x', p('Secret')); a.part('y', p('Y')); const all = a.send(); b.take(all); a.turn('two'); a.part('x', { title: 'Changed Secret' }); all.push(...a.send()); forget(a.now, 'x', true); all.push(...a.send()); b.turn('b'); b.part('x', { text: 'more' }); all.push(...b.send())
  const f = fold(all); assert.deepEqual(f.summary.parts.map(p => p.id), ['y']); assert.equal(f.summary.removed, undefined); assert.match(JSON.stringify(all), /Secret/)
  const { again } = f, clean = all.map(e => again.find(o => o.key === e.key) || e); assert.doesNotMatch(JSON.stringify(clean), /Secret/); assert.deepEqual(fold(clean).summary.parts.map(p => p.id), ['y']); assert.ok(again.length < all.length); assert.deepEqual(fold(clean).again, [])
})
test('what a part was before leaves the entries too, and what another session makes of it later does not', () => {
  const a = session('aaaa'), b = session('bbbb'); a.turn('one'); a.part('x', p('Private')); const all = a.send(); b.take(all); a.turn('two'); a.part('x', { title: 'Fine' }); forget(a.now, 'x'); all.push(...a.send()); b.turn('b'); b.part('x', { text: 'More' }); all.push(...b.send())
  const { again } = fold(all), clean = all.map(e => again.find(o => o.key === e.key) || e); assert.deepEqual(again.map(e => e.key), [all[0].key]); assert.doesNotMatch(JSON.stringify(clean), /Private/); const f = fold(clean), x = parts(f).x; assert.equal(x.title, 'Fine'); assert.equal(x.text, 'More'); assert.deepEqual(f.again, [])
})
test('entries that are not right are left out, and the rest stands', () => {
  const a = session('aaaa'); a.turn('one'); a.part('x', p('X')); const all = a.send(), bad = [null, 3, {}, { ...all[0], key: 'zzzz-000001' }, { ...all[0], session: '__proto__', key: '__proto__-000001' }, { ...all[0], session: 'cccc', key: 'cccc-000001', after: { dddd: -1 } }, { ...all[0], session: 'eeee', key: 'eeee-000001', changes: [{ on: 'part', id: 'x', set: { kind: 'evil"' } }, { on: 'part', id: '"><b>', set: {} }, { on: 'picture', id: 'a.jpg', set: { asset: '../../x' } }, { on: 'constructor', id: 'x' }] },
    // Two that each say they knew the other.
    { v: 1, session: 'ffff', n: 1, key: 'ffff-000001', at: all[0].at, after: { gggg: 1 }, changes: [] }, { v: 1, session: 'gggg', n: 1, key: 'gggg-000001', at: all[0].at, after: { ffff: 1 }, changes: [] }]
  const f = fold([...bad, ...all]); assert.equal(f.summary.parts.length, 1); assert.equal(f.summary.parts[0].kind, 'changed'); assert.ok(f.bad.length >= 5); assert.equal(({}).evil, undefined)
})
test('what others would not take in is not sent, so nothing goes missing without a word', () => {
  const a = session('aaaa'); a.turn('one'); a.now.turns[0].at = '2026-01-05T10:00:00Z'; a.part('x', p('X')); a.send(); assert.equal(a.now.turns[0].at, '2026-01-05T10:00:00Z'); a.part('y', p('Y', { kind: 'odd' })); assert.throws(() => a.send(), /part "y".*kind "odd"/)
})
test('an entry is never larger than the database takes, and one thing that is, is refused', () => {
  const a = session('aaaa'); a.turn('one'); for (let i = 0; i < 20; i++) a.part('p' + i, p('P', { text: 'å'.repeat(20000) })); const l = a.send(); assert.ok(l.length > 1); for (const e of l) { assert.ok(goodEntry(e)); assert.ok(Buffer.byteLength(JSON.stringify(e)) <= MOST) }
  a.part('big', p('B', { attachments: [{ type: 'quote', text: 'x'.repeat(MOST) }] })); assert.throws(() => a.send(), /Split it/)
})
test('made-up work by five sessions: nobody loses a word, and all see the same', () => {
  let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n
  for (let round = 0; round < 60; round++) {
    const l = ['aaaa', 'bbbb', 'cccc', 'dddd', 'eeee'].map(x => session(x)); let all = [], n = 0; l[0].turn('start'); l[0].part('shared', p('S')); all.push(...l[0].send()); const said = new Set()
    for (let i = 0; i < 40; i++) {
      const s = l[rnd(5)]; if (rnd(3) === 0 || !s.entries.length) s.take(all); if (rnd(2)) s.turn(`${s.id}-t${n++}`); s.mine = s.now.turns.findLast(t => t.id.startsWith(s.id))?.id; if (!s.mine) { s.mine = `${s.id}-t${n++}`; s.turn(s.mine) }
      const ids = s.now.parts.map(p => p.id), id = rnd(3) ? ids[rnd(ids.length)] : `${s.id}-p${n++}`, word = `w${n++}`; s.part(id, { ...(ids.includes(id) ? {} : p('new')), [rnd(2) ? 'title' : 'text']: word }, s.mine.replace(/~.*/, '')); const out = s.send(rnd(600000) - 300000); all.push(...out); if (JSON.stringify(out).includes(word)) said.add(word)
    }
    const f = fold(all), whole = JSON.stringify(f.summary); assert.equal(f.bad.length, 0); assert.equal(f.missing.length, 0)
    const turns = f.summary.turns.map(t => t.id); for (const x of f.summary.parts) { const at = [...(x.was || []), x].map(v => turns.indexOf(v.made)); assert.ok(at.every((v, i) => v >= 0 && (!i || v > at[i - 1])), `${x.id} ${at}`) }
    for (const s of l) { s.take(all); assert.equal(JSON.stringify(fold(s.entries)), JSON.stringify(f)) }
    // A word is gone only where the same session changed the same field again in the same turn.
    const gone = [...said].filter(w => !whole.includes(`"${w}"`)); globalThis.lostWords = (globalThis.lostWords || 0) + gone.length; for (const w of gone) { const e = all.find(e => JSON.stringify(e).includes(`"${w}"`)), c = e.changes.find(c => JSON.stringify(c).includes(`"${w}"`)), k = Object.keys(c.set).find(k => c.set[k] === w), next = all.filter(o => ((inOrder(all).find(x => x.key === o.key).knows[e.session] || 0) >= e.n || (o.session === e.session && o.n > e.n)) && o.changes.some(d => d.id.split('~')[0] === c.id.split('~')[0] && d.set?.[k] !== undefined)); assert.ok(next.length, `${w} in ${c.id}.${k} is lost`) }
  }
})
test('an entry does not grow with the number of sessions there have been', () => {
  let all = []; for (let i = 0; i < 200; i++) { const s = session('s' + String(i).padStart(4, '0')); s.take(all); s.turn('t' + i); s.part('p' + i, p('P')); all.push(...s.send()) }
  assert.deepEqual(all.at(-1).after, { s0198: 1 }); assert.equal(fold(all).summary.parts.length, 200); const late = session('late'); late.take(all); late.turn('x'); late.part('p0', { title: 'Q' }); all.push(...late.send()); assert.equal(fold(all).summary.parts[0].clash, undefined)
})
