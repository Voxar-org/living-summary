// The manual: made of the steps in a summary, and honest about those that may be out of date.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { desk } from './desk.mjs'
import { openBrowser } from './open.mjs'
import { changesOf, entriesOf, fold } from '../skills/living-summary/src/entries.mjs'
const how = (what, ...l) => ({ type: 'howto', what, steps: l.map(x => ({ by: 'click', do: x, then: 'It is done' })) }), OLD = /written before the feature changed/
const begin = async (t, ...more) => { const d = desk(t); await d.ok(['start', 'Bikes', '--turn', 'Return', ...more]); return d }
const ride = { id: 'ride', kind: 'new', title: 'A ride ends anywhere', text: 'It needed a station before.', tags: ['Rides'], attachments: [how('End a ride', 'End ride')] }
const html = async d => { const out = await d.ok(['manual']); return fs.readFileSync(out.split('\n')[0], 'utf8') }

test('the manual has the steps as they are now, by feature, and nothing of the history, the issues and the tests', async t => {
  const d = await begin(t); await d.no(/how something is used/, ['manual'])
  await d.ok(['add'], [ride, { id: 'pay', kind: 'new', title: 'Pay <by> card', tags: ['@App', 'Paying'], attachments: [how(undefined, 'Card')] }])
  await d.ok(['issue', 'Slow photo', '--tag', 'Rides']); await d.ok(['turn', 'Photo']); await d.ok(['add'], { id: 'ride', attachments: [how('End a ride', 'Finish')] })
  const h = await html(d); for (const w of ['Rides', 'Paying', 'End a ride', 'Finish', 'Pay &lt;by&gt; card']) assert.ok(h.includes(w), w); for (const w of ['End ride', 'Slow photo', 'station before', 'A ride ends anywhere', 'data-t=', 'Pay <by>', '@App', 'out of date']) assert.ok(!h.includes(w), w)
  assert.ok(h.indexOf('<h2>Rides') < h.indexOf('<h2>Paying')); const out = await d.ok(['manual', 'book']); assert.match(out, /steps of 2 parts/); assert.ok(fs.existsSync(path.join(d.cwd, 'book/index.html')))
})
test('steps are doubtful when their feature changed in a later turn, until they are changed or somebody looked', async t => {
  const d = await begin(t); await d.ok(['add'], ride); assert.doesNotMatch(await d.ok(['add'], { id: 'same', kind: 'new', title: 'In the same turn', tags: ['Rides'] }), OLD)
  await d.ok(['turn', 'Map']); assert.doesNotMatch(await d.ok(['add'], [{ id: 'map', kind: 'new', title: 'Map', tags: ['Map'] }, { id: 'seen', kind: 'tested', title: 'Seen', tags: ['Rides'] }, { id: 'works', kind: 'now', title: 'How a ride works', tags: ['Rides'] }]), OLD)
  const out = await d.ok(['add'], { id: 'lock', kind: 'changed', title: 'The lock closes by itself', tags: ['Rides'] }); assert.match(out, OLD); assert.match(out, /- ride, since lock\n/); assert.match(await d.ok(['manual']), /- ride, since lock/); assert.match(await html(d), /may be out of date.*“The lock closes by itself”/)
  await d.ok(['no-issues']); assert.match(await d.ok(['check']), OLD, 'it is said, and holds nothing')
  // Given again as they were, together with something else, nobody has looked at them.
  await d.ok(['add'], { id: 'ride', attachments: ride.attachments }); assert.match(await d.ok(['manual']), OLD)
  await d.ok(['manual', '--checked', 'ride']); assert.doesNotMatch(await d.ok(['manual']), OLD); assert.doesNotMatch(await html(d), /out of date/); assert.equal(d.saved().parts[0].was, undefined, 'to look is no change'); assert.deepEqual(d.saved().parts[0].turns, ['return', 'map'])
  await d.ok(['turn', 'Tip']); await d.ok(['add'], { id: 'ride', text: 'With a tip.' }); assert.match(await d.ok(['manual']), /- ride, since ride/); await d.ok(['add'], { id: 'ride', attachments: [how('End a ride', 'Tip')] }); assert.doesNotMatch(await d.ok(['manual']), OLD)
  await d.ok(['turn', 'Less']); await d.ok(['remove', 'lock']); assert.match(await html(d), /“The lock closes by itself” was removed/)
  await d.no(/no part "nope"/, ['manual', '--checked', 'nope']); await d.no(/has no steps/, ['manual', '--checked', 'map'])
})
test('one of several steps in a part that is old makes it doubtful, and a summary without features is one', async t => {
  const d = await begin(t), { tags, ...own } = ride; await d.ok(['add'], { ...own, attachments: [how('A', 'One'), how('B', 'Two')] }); await d.ok(['turn', 'Photo']); await d.ok(['add'], { id: 'ride', attachments: [how('A', 'One'), how('B', 'Three')] }); assert.match(await d.ok(['manual']), /ride, since ride/)
  await d.ok(['manual', '--checked', 'ride']); await d.ok(['turn', 'Pay']); assert.match(await d.ok(['add'], { id: 'pay', kind: 'new', title: 'Pay' }), /ride, since pay/)
})
test('all steps are there on every device, and what is the same with a finger is told once', async t => {
  const d = await begin(t), step = (by, on, what) => ({ by, on, do: what, then: 'It opens' }); await d.ok(['add'], { ...ride, attachments: [{ type: 'howto', steps: [step('click', 'mouse', 'Bill'), step('tap', 'touch', 'Bill'), step('scroll', 'mouse', 'Wheel'), step('tap', 'touch', 'Hold')] }] })
  const h = await html(d); assert.deepEqual([...h.matchAll(/<li( class="\w+")?><span class="with">.*?<b>(.*?)<\/b>/g)].map(m => [m[1], m[2]]), [[undefined, 'Bill'], [undefined, 'Wheel'], [undefined, 'Hold']])
})
test('features that nobody can read about are named', async t => {
  const d = await begin(t); await d.ok(['add'], ride); assert.match(await d.ok(['add'], { id: 'map', kind: 'new', title: 'Map', tags: ['Map', '@App'] }), /how to use Map yet/); assert.match(await d.ok(['manual']), /Without steps.*: Map\./)
})
test('what is not in the project yet is left out, and when it lands its own steps are sure and the others are not', async t => {
  const d = await begin(t, '--shared', 'City bikes'); await d.ok(['add'], { ...ride, id: undefined }); const [{ id }] = d.saved().parts
  await d.ok(['turn', 'Photo']); assert.doesNotMatch(await d.ok(['add'], { kind: 'new', title: 'Photo', text: 'Not in the project yet. It is reviewed.', tags: ['Rides', 'Photos'], attachments: [how('Take a photo', 'Camera')] }), /written before the feature changed|how to use/)
  const photo = d.saved().parts[1].id; let h = await html(d); assert.ok(!h.includes('Camera')); assert.match(await d.ok(['manual']), new RegExp(`not in the project yet: ${photo}`)); assert.ok(h.includes('City bikes: how to use it'))
  await d.ok(['turn', 'Landed']); const out = await d.ok(['add'], { id: photo, text: '' }); assert.match(out, new RegExp(`- ${id}, since ${photo}`)); assert.doesNotMatch(out, new RegExp(`- ${photo},`)); h = await html(d); assert.ok(h.includes('Camera'))
})
test('that somebody looked reaches the other sessions, and is no version of its own in their history', () => {
  const at = '2026-01-05T10:00:00.000Z', turn = id => ({ id, name: id, at, by: 'aaaa' }), base = { ...fold([]).summary, title: 'T', turns: [turn('one'), turn('two')], parts: [{ id: 'ride', kind: 'new', title: 'Ride', turns: ['one'], made: 'one', attachments: [how('End', 'x')] }] }
  const first = entriesOf({ session: 'aaaa', clock: {}, changes: changesOf(fold([]).summary, base), at }), got = structuredClone(fold(first).summary); got.parts[0].attachments[0].checked = 'two'
  const more = entriesOf({ session: 'bbbb', clock: fold(first).clock, changes: changesOf(fold(first).summary, got), at: '2026-01-05T11:00:00.000Z' }), [p] = fold([...first, ...more]).summary.parts; assert.equal(p.attachments[0].checked, 'two'); assert.equal(p.was, undefined); assert.equal(p.made, 'one')
})
test('the manual fits a phone and a computer, and its list leads to each feature', async t => {
  const d = await begin(t); await d.ok(['add'], [ride, { id: 'pay', kind: 'new', title: 'Pay', tags: ['Paying'], attachments: [{ type: 'howto', what: 'Pay from a terminal', steps: [{ run: 'bikes pay --with-a-very-long-option-that-goes-on-and-on 4417', do: 'Pay' }, { keys: ['Ctrl', 'Enter'], do: 'Send' }] }] }]); await d.ok(['manual', 'book'])
  const b = await openBrowser(); t.after(() => b.close()); const p = await b.newPage(); for (const width of [360, 1280]) { await p.setViewport({ width, height: 700 }); await p.goto(pathToFileURL(path.join(d.cwd, 'book/index.html')).href); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)) }
  assert.deepEqual(await p.$$eval('nav a', l => l.map(a => [a.textContent, document.querySelector(a.getAttribute('href')).querySelector('h2').textContent])), [['Rides', 'Rides'], ['Paying', 'Paying']])
})
