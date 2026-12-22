import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { drawings, draw } from '../src/drawings/index.mjs'
import { page } from '../src/page.mjs'
import { task } from './fixture.mjs'

const words = html => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const count = (s, re) => (s.match(re) || []).length

test('every file in the drawings folder is a drawing with cases, an example that draws, and no list to add it to', () => {
  const files = fs.readdirSync(new URL('../src/drawings/', import.meta.url)).filter(f => f !== 'index.mjs').map(f => f.slice(0, -4)).sort()
  assert.deepEqual(Object.keys(drawings).sort(), files)
  for (const [name, d] of Object.entries(drawings)) {
    assert.ok(d.title && d.when.length, name)
    assert.equal(d.example.type, name)
    assert.ok(draw(d.example).length > 100, name)
  }
})
test('text from the data is never markup', () => {
  const html = draw({ type: 'table', cols: ['<b>'], rows: [{ name: '<img src=x>', cells: ['<i>'] }] })
  assert.ok(!/<b>|<img|<i>/.test(html))
})
test('a pair is headed Before, what changed, Now, with the difference between the two', () => {
  const html = draw(drawings.pair.example)
  const cap = words(html.match(/<figcaption>.*?<\/figcaption>/s)[0]).trim()
  assert.equal(cap, `Before ${drawings.pair.example.what} ${drawings.pair.example.page} Now`)
  const at = c => html.indexOf(`data-cap="${c}"`)
  assert.ok(at('Before') < at('Difference') && at('Difference') < at('Now'))
})
test('a pair says what changed, and on which page', () => {
  const { page: name, ...lost } = drawings.pair.example
  assert.ok(name); assert.throws(() => draw(lost), /pair "Station replaced by photo" does not name its page/)
})
test('what is gone is circled before, what is new now, unless it is most of the picture', () => {
  const p = drawings.pair.example
  const box = [3, 40, 94, 8], n = c => draw({ ...p, circles: c }).split('data-cap="Now"').map(s => count(s, /class="circle"/g))
  assert.deepEqual(n({ before: [box, box], now: [] }), [2, 0]); assert.deepEqual(n({ before: [], now: [box] }), [0, 1])
  assert.equal(count(draw({ ...p, share: 0.6 }), /class="circle"/g), 0)
  assert.equal(count(draw({ ...p, circles: { before: [[0, 0, 98, 70]], now: [] } }), /class="circle"/g), 0)
})
test('a call has the same row before and now, also when it is only in one of them', () => {
  const html = draw(drawings.lanes.example), n = drawings.lanes.example.calls.length
  assert.equal(count(html, /class="call was/g), n)
  assert.equal(count(html, /class="call is/g), n)
})
test('a change says New or Removed in words', () => {
  const t = words(draw(drawings.lanes.example))
  assert.match(t, /New/); assert.match(t, /Removed/)
})
test('a cost says whether it was counted, measured or estimated', () => {
  assert.match(words(draw(drawings.cost.example)), /Counted|Measured|Estimated/)
  assert.throws(() => draw({ type: 'cost', items: [{ what: 'Calls', unit: 'calls', before: 2, now: 1 }] }), /counted, measured or estimated/)
})
test('a decision shows before and now as two drawings, a rule that moved as one', () => {
  const d = words(draw(drawings.decision.example)); assert.ok(d.indexOf('Before') < d.indexOf('Now'))
  const m = words(draw(drawings.moved.example)); assert.ok(!m.includes('Before')); assert.match(m, /Receipt Own sum Uses it/)
})
test('one of something is not written as many', () => {
  const cost = (before, now) => words(draw({ type: 'cost', items: [{ what: 'X', unit: ['call', 'calls'], before, now, how: 'counted' }] }))
  assert.match(cost(4, 3), /1 call fewer/); assert.match(cost(4, 6), /2 calls more/)
})
test('every field in a relation drawing has its type', () => {
  const { types } = drawings.relations.example
  assert.throws(() => draw({ type: 'relations', types: [{ id: 'A', at: [1, 1], fields: [{ name: 'x' }] }] }), /A\.x has no type/)
  assert.equal(count(draw(drawings.relations.example), /class="type"/g), types.flatMap(t => t.fields).reduce((n, f) => n + (f.was ? 2 : 1), 0))
})
test('yes, no, partly and not tried are icons that say what they are, and a word only where it says more', () => {
  const html = draw({ type: 'table', cols: ['A', 'B', 'C', 'D'], rows: [{ name: 'X', cells: ['yes', { v: 'no', text: 'Refused' }, { v: 'partly', text: 'To the review' }, '-'] }] })
  const cells = [...html.matchAll(/<td class="(\w+)".*?<\/td>/g)].map(m => [m[1], (m[0].match(/<svg[^>]*aria-label="([^"]*)"/) || [])[1], words(m[0].replace(/<svg[\s\S]*?<\/svg>/g, '')).trim()])
  assert.deepEqual(cells, [['yes', 'Yes', ''], ['no', 'No', 'Refused'], ['partly', 'Partly', 'To the review'], ['nil', 'Not tried', '']])
  assert.match(words(html.slice(html.indexOf('</table>'))), /Not tried/)
  assert.ok(!draw({ type: 'table', cols: ['A'], rows: [{ name: 'X', cells: ['yes'] }] }).split('</table>')[1].includes('Not tried'))
})
test('a cell that changed shows both icons, the old one first', () => {
  const html = draw({ type: 'table', cols: ['A'], rows: [{ name: 'X', cells: [{ v: 'yes', was: 'no' }] }] })
  assert.deepEqual([...html.matchAll(/aria-label="([^"]*)"/g)].map(m => m[1]), ['Before: No', 'Yes'])
})
test('a field whose type changed is one row gone and one row new', () => {
  const html = draw({ type: 'relations', types: [{ id: 'A', at: [1, 1], fields: [{ name: 'place', was: 'String', type: 'B', to: 'B' }, { name: 'id', type: 'ID' }] }, { id: 'B', at: [2, 1], fields: [{ name: 'id', type: 'ID' }] }] })
  assert.deepEqual([...html.matchAll(/<li class="(\w*)"[\s\S]*?<\/li>/g)].map(m => [m[1], words(m[0]).trim()]), [['gone', '− place String'], ['new', '+ place B'], ['', 'id ID'], ['', 'id ID']])
})
test('a relation to a new type is a new line', () => {
  const html = draw({ type: 'relations', types: [{ id: 'A', at: [1, 1], fields: [{ name: 'place', was: 'String', type: 'B', to: 'B' }] }, { id: 'B', at: [2, 1], fields: [{ name: 'id', type: 'ID' }] }] })
  assert.match(html, /&quot;to&quot;:&quot;B&quot;,&quot;change&quot;:&quot;new&quot;/)
})
test('what changed is marked for a circle, and what did not is not', () => {
  const n = d => count(draw(d), / data-change/g), ex = k => n(drawings[k].example)
  assert.equal(n({ type: 'table', cols: ['A', 'B', 'C'], rows: [{ name: 'X', cells: ['yes', { v: 'yes', was: 'no' }, { v: 'yes', change: 'new' }] }] }), 2)
  assert.deepEqual(['lanes', 'relations', 'timeline', 'moved', 'decision'].map(ex), [3, 5, 1, 3, 3])
})
test('turns are named, not numbered, and split by what the reader has seen', () => {
  const html = page({ summaries: [task] }), rail = words(html.match(/<nav class="rail"[\s\S]*?<\/nav>/)[0])
  assert.match(rail, /New since you looked On a phone 2 changes.*Earlier Photo 2 changes Return 3 changes/)
  assert.ok(!/Return \d(?! change)/.test(rail))
  for (const h of html.match(/<h2[\s\S]*?<\/h2>/g)) assert.ok(!/\d/.test(words(h)), h)
})
test('a part says in words what kind it is', () => {
  const t = words(page({ summaries: [task] }))
  for (const k of ['New feature', 'Changed', 'How it works now']) assert.ok(t.includes(k), k)
})
test('a mistake in the data is an error that names it', () => {
  assert.throws(() => draw({ type: 'pie' }), /No drawing "pie"/)
  const bad = { ...task, parts: [{ kind: 'new', title: 'X', turns: ['nope'] }] }
  assert.throws(() => page({ summaries: [bad] }), /"X".*no turn "nope"/)
  assert.throws(() => page({ summaries: [{ ...task, parts: [{ kind: 'odd', title: 'X', turns: ['photo'] }] }] }), /"X".*kind "odd"/)
})
