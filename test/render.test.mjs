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
  assert.equal(cap, `Before ${drawings.pair.example.what} Now`)
  const at = c => html.indexOf(`data-cap="${c}"`)
  assert.ok(at('Before') < at('Difference') && at('Difference') < at('Now'))
})
test('changes are circled on both pictures, unless most of the picture changed', () => {
  const p = drawings.pair.example
  assert.equal(count(draw(p), /class="circle"/g), p.circles.length * 2)
  assert.equal(count(draw({ ...p, share: 0.6 }), /class="circle"/g), 0)
  assert.equal(count(draw({ ...p, circles: [[0, 0, 98, 70]] }), /class="circle"/g), 0)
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
  assert.equal(count(draw(drawings.relations.example), /class="type"/g), types.flatMap(t => t.fields).length)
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
