import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { attachments, draw } from '../skills/living-summary/src/attachments/index.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
import { task } from './fixture.mjs'

const words = html => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const count = (s, re) => (s.match(re) || []).length

test('every file in the attachments folder is a kind of attachment with cases, an example that draws, and no list to add it to', () => {
  const files = fs.readdirSync(new URL('../skills/living-summary/src/attachments/', import.meta.url)).filter(f => f !== 'index.mjs').map(f => f.slice(0, -4)).sort()
  assert.deepEqual(Object.keys(attachments).sort(), files)
  for (const [name, d] of Object.entries(attachments)) {
    assert.ok(d.title && d.when.length, name)
    assert.equal(d.example.type, name)
    assert.ok(draw(d.example).length > 100, name)
  }
})
test('text from the data is never markup', () => {
  const html = draw({ type: 'table', cols: ['<b>'], rows: [{ name: '<img src=x>', cells: ['<i>'] }] })
  assert.ok(!/<b>|<img|<i>/.test(html))
})
test('nothing in the data of any kind is markup, also not where a number is expected', () => {
  const odd = '1"><b class="odd">', leaves = (o, at = []) => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' ? leaves(v, [...at, k]) : [[...at, k]])
  for (const [name, { example }] of Object.entries(attachments)) for (const at of leaves(example)) {
    const d = structuredClone(example); at.slice(0, -1).reduce((o, k) => o[k], d)[at.at(-1)] = odd
    // Many are refused, which is as good.
    let html = ''; try { html = draw(d) } catch { continue }
    assert.ok(!html.includes('<b class="odd">'), `${name}: ${at.join('.')}`)
  }
})
test('a pair is headed Before, what changed, Now, with the difference between the two', () => {
  const html = draw(attachments.pair.example)
  const cap = words(html.match(/<figcaption>.*?<\/figcaption>/s)[0]).trim()
  assert.equal(cap, `Before ${attachments.pair.example.what} ${attachments.pair.example.page} Now`)
  const at = c => html.indexOf(`data-cap="${c}"`)
  assert.ok(at('Before') < at('Difference') && at('Difference') < at('Now'))
})
test('a pair says what changed, and on which page', () => {
  const { page: name, ...lost } = attachments.pair.example
  assert.ok(name); assert.throws(() => draw(lost), /pair "Station replaced by photo" does not name its page/)
})
test('what is gone is circled before, what is new now, unless it is most of the picture', () => {
  const p = attachments.pair.example
  const box = [3, 40, 94, 8], n = c => draw({ ...p, circles: c }).split('data-cap="Now"').map(s => [...s.matchAll(/class="circle (\w+)/g)].map(m => m[1]))
  assert.deepEqual(n({ before: [box, box], now: [] }), [['gone', 'gone'], []]); assert.deepEqual(n({ before: [], now: [box] }), [[], ['new']])
  assert.deepEqual(n({ before: [[...box, 'changed']], now: [[...box, 'changed'], box] }), [['changed'], ['changed', 'new']])
  assert.equal(count(draw({ ...p, share: 0.6 }), /class="circle/g), 0)
  assert.equal(count(draw({ ...p, circles: { before: [[0, 0, 98, 70]], now: [] } }), /class="circle/g), 0)
})
test('a call has the same row before and now, also when it is only in one of them', () => {
  const html = draw(attachments.lanes.example), n = attachments.lanes.example.calls.length
  assert.equal(count(html, /class="call was/g), n)
  assert.equal(count(html, /class="call is/g), n)
})
test('a change says New, Removed or Changed in words, and nothing else is a change', () => {
  const t = words(draw(attachments.lanes.example)), step = change => words(draw({ ...attachments.flow.example, steps: [{ ...attachments.flow.example.steps[0], change }] }))
  assert.match(t, /New/); assert.match(t, /Removed/); assert.match(step('changed'), /Changed/); assert.match(step('gone'), /Removed/); assert.match(step('new'), /New/)
  assert.throws(() => step('modified'), /"modified" is not new, gone or changed/)
})
test('words are shown exactly as they were, with who said them', () => {
  const html = draw({ type: 'quote', who: 'What was asked', text: 'I can\'t see <b>what</b> you did.\n\nShow me.' }); assert.match(words(html), /What was asked/); assert.equal(count(html, /<p>/g), 2); assert.match(html, /I can't see &lt;b&gt;what&lt;\/b&gt; you did\./)
  assert.throws(() => draw({ type: 'quote', text: 'Show me.' }), /quote.*"who"/)
})
test('a step says with what, what to do, and what happens then', () => {
  const step = x => draw({ type: 'howto', steps: [x] }), html = step({ keys: ['Ctrl', 'Enter'], do: 'In a comment', then: 'It is sent' }); assert.deepEqual([...html.matchAll(/<kbd>(.*?)<\/kbd>/g)].map(m => m[1]), ['Ctrl', 'Enter']); assert.match(words(html), /In a comment.*It is sent/)
  for (const by of ['point', 'click', 'draw', 'scroll', 'tap', 'write']) assert.match(step({ by, do: 'The picture', then: 'It opens' }), /<svg[^>]*role="img"[^>]*aria-label="\w/, by); assert.match(step({ run: 'a <b>', do: 'Get it' }), /<code>a &lt;b&gt;<\/code>/)
  assert.throws(() => step({ by: 'wave', do: 'x' }), /"wave" is not one of point, click/); assert.throws(() => step({ do: 'x' }), /"by", "keys" or "run"/); assert.throws(() => step({ by: 'tap' }), /"do"/); assert.throws(() => step({ by: 'tap', do: 'x', on: 'tv' }), /"mouse" or "touch"/)
})
test('a cost says whether it was counted, measured or estimated', () => {
  assert.match(words(draw(attachments.cost.example)), /Counted|Measured|Estimated/)
  assert.throws(() => draw({ type: 'cost', items: [{ what: 'Calls', unit: 'calls', before: 2, now: 1 }] }), /counted, measured or estimated/)
})
test('where it was tested comes after what changed, in the page and in the picture', () => {
  const s = { id: 's', title: 'S', turns: [{ id: 'a', name: 'A' }], issues: [], parts: [{ id: 't', kind: 'tested', title: 'Seen on the web', turns: ['a'] }, { id: 'c', kind: 'changed', title: 'Close renamed', turns: ['a'] }, { id: 'n', kind: 'new', title: 'Fee added', turns: ['a'] }] }
  for (const picture of [false, true]) { const h = page({ summaries: [s], picture }), at = ['Close renamed<', 'Fee added<', 'Seen on the web<'].map(x => h.indexOf(x)); assert.ok(at[0] > 0 && at[0] < at[1] && at[1] < at[2], at.join()) }
})
test('a decision shows before and now as two drawings, a rule that moved as one', () => {
  const d = words(draw(attachments.decision.example)); assert.ok(d.indexOf('Before') < d.indexOf('Now'))
  const m = words(draw(attachments.moved.example)); assert.ok(!m.includes('Before')); assert.match(m, /Receipt Own sum Uses it/)
})
test('one of something is not written as many', () => {
  const cost = (before, now) => words(draw({ type: 'cost', items: [{ what: 'X', unit: ['call', 'calls'], before, now, how: 'counted' }] }))
  assert.match(cost(4, 3), /1 call fewer/); assert.match(cost(4, 6), /2 calls more/)
})
test('every field in a relation drawing has its type', () => {
  const { types } = attachments.relations.example
  assert.throws(() => draw({ type: 'relations', types: [{ id: 'A', at: [1, 1], fields: [{ name: 'x' }] }] }), /A\.x has no type/)
  assert.equal(count(draw(attachments.relations.example), /class="type"/g), types.flatMap(t => t.fields).reduce((n, f) => n + (f.was ? 2 : 1), 0))
})
test('yes, no, partly and not tried are icons that say what they are, and a word only where it says more', () => {
  const html = draw({ type: 'table', cols: ['A', 'B', 'C', 'D'], rows: [{ name: 'X', cells: ['yes', { v: 'no', text: 'Refused' }, { v: 'partly', text: 'To the review' }, '-'] }] })
  const cells = [...html.matchAll(/<td class="(\w+)".*?<\/td>/g)].map(m => [m[1], (m[0].match(/<svg[^>]*aria-label="([^"]*)"/) || [])[1], words(m[0].replace(/<svg[\s\S]*?<\/svg>/g, '')).trim()])
  assert.deepEqual(cells, [['yes', 'Yes', ''], ['no', 'No', 'Refused'], ['partly', 'Partly', 'To the review'], ['nil', 'Not tried', '']])
  assert.match(words(html.slice(html.indexOf('</table>'))), /Not tried/)
  assert.ok(!draw({ type: 'table', cols: ['A'], rows: [{ name: 'X', cells: ['yes'] }] }).split('</table>')[1].includes('Not tried'))
})
test('what was not tried says why: an icon for the kind of reason, and the reason in words under it', () => {
  const html = draw({ type: 'table', cols: ['A', 'B', 'C', 'D', 'E'], rows: [{ name: 'X', cells: [{ v: '-', why: 'skipped', text: 'Same code as A' }, { v: '-', why: 'blocked' }, { v: '-', why: 'tests' }, { v: '-', why: 'unknown' }, 'na'] }] })
  const cells = [...html.matchAll(/<td class="([^"]+)".*?<\/td>/g)].map(m => [m[1], (m[0].match(/<svg[^>]*aria-label="([^"]*)"/) || [])[1], words(m[0].replace(/<svg[\s\S]*?<\/svg>/g, '')).trim()])
  assert.deepEqual(cells, [['nil', 'Skipped', 'Same code as A'], ['nil', 'Could not be tried', 'Could not be tried'], ['nil', 'Only automatic tests', 'Only automatic tests'], ['nil', 'No record', 'No record'], ['na', 'Does not apply', '']])
  assert.equal(new Set([...html.matchAll(/<svg class="mark [^>]*>.*?<\/svg>/g)].slice(0, 5).map(m => m[0].replace(/<title>.*?<\/title>|aria-label="[^"]*"/g, ''))).size, 5, 'each has an icon of its own')
  assert.match(draw({ type: 'table', cols: ['A'], rows: [{ name: 'X', cells: ['unknown'] }] }), /<td class="text"/, 'a word is a word')
  // Only the icon whose name does not stand in its cell is explained.
  assert.equal(words(html.split('</table>')[1].replace(/<svg.*?<\/svg>/g, '')).trim(), 'Skipped'); assert.throws(() => draw({ type: 'table', cols: ['A'], rows: [{ name: 'X', cells: [{ v: '-', why: 'lazy' }] }] }), /lazy.*skipped, blocked, tests, unknown/)
})
test('a cell that changed shows both icons, the old one first', () => {
  const html = draw({ type: 'table', cols: ['A'], rows: [{ name: 'X', cells: [{ v: 'yes', was: 'no' }] }] })
  assert.deepEqual([...html.matchAll(/aria-label="([^"]*)"/g)].map(m => m[1]), ['Before: No', 'Yes'])
})
test('a field whose type changed is one row with the old type and one with the new', () => {
  const html = draw({ type: 'relations', types: [{ id: 'A', at: [1, 1], fields: [{ name: 'place', was: 'String', type: 'B', to: 'B' }, { name: 'id', type: 'ID' }] }, { id: 'B', at: [2, 1], fields: [{ name: 'id', type: 'ID' }] }] })
  assert.deepEqual([...html.matchAll(/<li class="(\w*)"[\s\S]*?<\/li>/g)].map(m => [m[1], words(m[0]).trim()]), [['was', 'place String'], ['changed', '› place B'], ['', 'id ID'], ['', 'id ID']])
})
test('a relation that got another type is a changed line', () => {
  const html = draw({ type: 'relations', types: [{ id: 'A', at: [1, 1], fields: [{ name: 'place', was: 'String', type: 'B', to: 'B' }] }, { id: 'B', at: [2, 1], fields: [{ name: 'id', type: 'ID' }] }] })
  assert.match(html, /&quot;to&quot;:&quot;B&quot;,&quot;change&quot;:&quot;changed&quot;/)
})
test('what changed is marked for a circle, and what did not is not', () => {
  const n = d => [...draw(d).matchAll(/ data-change="(\w+)"/g)].map(m => m[1]), ex = k => n(attachments[k].example)
  assert.deepEqual(n({ type: 'table', cols: ['A', 'B', 'C'], rows: [{ name: 'X', cells: ['yes', { v: 'yes', was: 'no' }, { v: 'yes', change: 'new' }] }] }), ['changed', 'new'])
  assert.deepEqual(ex('lanes'), ['gone', 'gone', 'new']); assert.deepEqual(ex('relations'), ['new', 'gone', 'changed', 'changed', 'new']); assert.deepEqual(ex('timeline'), ['new']); assert.deepEqual(ex('moved'), ['new', 'changed', 'changed'])
  assert.deepEqual(n({ type: 'timeline', unit: 's', max: 2, tracks: [{ name: 'A', when: 'before', marks: [{ at: 0 }] }, { name: 'B', when: 'now', marks: [{ at: 1 }] }] }), ['gone', 'new'])
  assert.deepEqual(n({ type: 'moved', rule: 'R', home: 'H', places: [{ name: 'A', now: 'Uses it' }, { name: 'B', was: 'Used it' }] }), ['new', 'gone'])
  const ask = (question, ...a) => ({ question, answers: a.map(([x, then]) => ({ if: x, then })) }), decide = (before, now) => n({ type: 'decision', before, now })
  assert.deepEqual(decide(ask('Q', ['Anywhere', '10']), ask('Q', ['At a station', '10'], ['Outside', '15'])), ['changed', 'changed', 'new'])
  assert.deepEqual(ex('decision'), ['gone', 'new', 'new']); assert.deepEqual(decide(ask('Q', ['a', '1'], ['b', '2']), ask('Q', ['a', '1'], ['b', '3'])), ['changed', 'changed'])
  assert.deepEqual(decide({ steps: ['Fails'] }, ask('Q', ['a', '1'])), ['new', 'new']); assert.deepEqual(decide(ask('Q', ['a', '1']), ask('P', ['a', '1'])), ['changed', 'changed'])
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
  assert.throws(() => draw({ type: 'pie' }), /No attachment "pie"/)
  const bad = { ...task, parts: [{ kind: 'new', title: 'X', turns: ['nope'] }] }
  assert.throws(() => page({ summaries: [bad] }), /"X".*no turn "nope"/)
  assert.throws(() => page({ summaries: [{ ...task, parts: [{ kind: 'odd', title: 'X', turns: ['photo'] }] }] }), /"X".*kind "odd"/)
})
test('a cell that an earlier version saved letter by letter is drawn as what it was', () => {
  const html = draw({ type: 'table', cols: ['A', 'B'], rows: [{ name: 'X', cells: [{ 0: '-', turns: ['one'] }, { 0: 'n', 1: 'o', turns: ['one'] }] }] }); assert.deepEqual([...html.matchAll(/<td class="([^"]+)"/g)].map(m => m[1]), ['nil', 'no'])
})
