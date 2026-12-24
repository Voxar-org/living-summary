// Turns that happened earlier are put in at their time, and what is new to the reader is what came to the page after they looked.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { desk } from './desk.mjs'
import { openBrowser } from './open.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
import { stamp } from '../skills/living-summary/src/stamp.mjs'
import { newTo, see } from '../skills/living-summary/src/store.mjs'
const names = d => d.saved().turns.map(t => t.name), iso = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/
const table = (...rows) => ({ id: 'where', kind: 'tested', title: 'Where it was seen to work', attachments: [{ type: 'table', cols: ['Web'], rows: rows.map(([name, v]) => ({ name, cells: [v] })) }] })
const edit = (d, f) => { const s = d.saved(); f(s); fs.writeFileSync(d.file(), JSON.stringify(s)) }

test('a turn has the time it began, or the time it is given, and stands in order among the others', async t => {
  const d = desk(t); await d.ok(['start', 'Rides end anywhere', '--turn', 'Return', '--at', '2026-01-05 10:00']); assert.equal(d.saved().turns[0].at, new Date('2026-01-05 10:00').toISOString())
  const before = new Date().toISOString(); await d.ok(['turn', 'Newest']); const { at } = d.saved().turns[1]; assert.match(at, iso); assert.ok(at >= before)
  const out = await d.ok(['turn', 'Photo', '--at', '2026-01-07 09:30']); assert.match(out, /--turn photo/); assert.ok(out.length < 300, out)
  await d.ok(['turn', 'Bill', '--at', '2026-01-06T08:00:00.000Z']); await d.ok(['turn', 'First of all', '--at', '2026-01-02']); assert.deepEqual(names(d), ['First of all', 'Return', 'Bill', 'Photo', 'Newest'])
  await d.ok(['turn', 'Same minute', '--at', '2026-01-07 09:30']); assert.deepEqual(names(d).slice(3, 5), ['Photo', 'Same minute'])
  for (const bad of ['yesterday', '2099-01-01', '']) await d.no(/time/, ['turn', 'X', '--at', bad]); await d.no(/time/, ['start', 'Y', '--turn', 'Z', '--another', '--at', 'soon']); assert.equal(names(d).length, 6)
})
test('a turn that has another time, or none, is given its own by its name', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'Return']); await d.ok(['turn', 'Photo']); await d.no(/already.*Photo/, ['turn', 'Photo'])
  await d.ok(['turn', 'photo', '--at', '2026-01-05 10:00']); assert.deepEqual(names(d), ['Photo', 'Return']); assert.equal(d.saved().turns[0].id, 'photo')
  edit(d, s => { s.turns = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }] }); await d.ok(['show'])
  await d.ok(['turn', 'A', '--at', '2026-01-05 10:00']); assert.deepEqual(names(d), ['A', 'B', 'C'], 'one whose place is right already stays there')
  assert.match(await d.ok(['turn', 'Early', '--at', '2026-01-01']), /B, C have no time/); await d.ok(['turn', 'B', '--at', '2026-01-06']); await d.ok(['turn', 'C', '--at', '2026-01-03']); assert.deepEqual(names(d), ['Early', 'C', 'A', 'B'])
})
test('a part, an issue and what was fixed go to the turn they are given, and to the latest without one', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'Return', '--at', '2026-01-05']); await d.ok(['turn', 'Photo', '--at', '2026-01-07']); await d.ok(['no-issues']); await d.ok(['turn', 'Bill', '--at', '2026-01-06'])
  await d.ok(['add', '--turn', 'return'], { kind: 'new', title: 'A ride ends anywhere' }); await d.ok(['add', '--turn', 'Bill'], { kind: 'new', title: 'Bill shorter' }); await d.ok(['add'], { kind: 'new', title: 'Photo asked for' })
  assert.deepEqual(d.saved().parts.map(p => p.turns), [['return'], ['bill'], ['photo']])
  await d.ok(['add', '--turn', 'return'], { id: 'photo-asked-for', text: 'With a flash.' }); assert.deepEqual(d.saved().parts[2].turns, ['return', 'photo'], 'in the order of the turns')
  await d.ok(['check']); await d.ok(['issue', 'Slow photo', '--turn', 'return']); assert.deepEqual(d.saved().issues[0].turns, ['return']); assert.equal(d.saved().told, 'photo')
  await d.ok(['fixed', 'slow-photo', '--turn', 'bill']); assert.equal(d.saved().issues[0].fixed, 'bill'); await d.ok(['check'])
  await d.ok(['issue', 'Odd font']); await d.no(/"Odd font".*after "Bill"/, ['fixed', 'odd-font', '--turn', 'bill'])
  await d.ok(['issue', 'Odd font', '--change', 'odd-font', '--turn', 'bill']); assert.deepEqual(d.saved().issues[1].turns, ['bill'])
  for (const a of [['add', '--turn', 'nope'], ['issue', 'X', '--turn', 'nope'], ['fixed', 'odd-font', '--turn', 'nope']]) await d.no(/no turn "nope".*return, bill, photo/, a, { kind: 'new', title: 'X' })
  await d.ok(['turn', 'Last']); await d.no(/"Last" says nothing/, ['check']); await d.ok(['issue', 'Old thing', '--turn', 'return']); await d.no(/"Last" says nothing/, ['check'])
})
test('what an earlier turn is said to have changed keeps the marks of the later ones', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'One', '--at', '2026-01-05']); await d.ok(['turn', 'Three', '--at', '2026-01-07']); await d.ok(['add', '--turn', 'one'], table(['End a ride', 'no'], ['Pay', 'no']))
  await d.ok(['add'], table(['End a ride', 'partly'], ['Pay', 'no'])); await d.ok(['turn', 'Two', '--at', '2026-01-06']); await d.ok(['add', '--turn', 'two'], table(['End a ride', 'yes'], ['Pay', 'yes']))
  const [p] = d.saved().parts, [ride, pay] = p.attachments[0].rows; assert.deepEqual(p.turns, ['one', 'two', 'three']); assert.deepEqual(ride.cells[0], { v: 'yes', turns: ['two', 'three'] }); assert.deepEqual(pay.cells[0], { v: 'yes', turns: ['two'] })
  const row = (v, turns) => [{ type: 'table', rows: [{ name: 'A', x: v, ...(turns && { turns }) }] }]; assert.deepEqual(stamp(row(1, ['old', 'late']), row(2), 'mid', ['late'])[0].rows[0].turns, ['mid', 'late']); assert.deepEqual(stamp(row(1, ['old']), row(2), 'now')[0].rows[0].turns, ['now'])
})
test('new to the reader is what came to the page after they looked, whenever it happened', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'Return', '--at', '2026-01-05']); await d.ok(['turn', 'Photo', '--at', '2026-01-07']); const was = process.env.LIVING_SUMMARY_HOME; process.env.LIVING_SUMMARY_HOME = d.home; t.after(() => { if (was === undefined) delete process.env.LIVING_SUMMARY_HOME; else process.env.LIVING_SUMMARY_HOME = was })
  const fresh = () => newTo(d.saved()); assert.deepEqual(fresh(), ['return', 'photo']); see(d.saved(), 'photo'); assert.deepEqual(fresh(), ['return', 'photo'], 'stays new until something newer comes')
  await d.ok(['turn', 'Bill', '--at', '2026-01-06']); assert.deepEqual(names(d), ['Return', 'Bill', 'Photo']); assert.deepEqual(fresh(), ['bill']); assert.match(await d.ok(['show']), /New to the reader: Bill$/m)
  await d.ok(['turn', 'Later', '--at', '2026-01-08']); assert.deepEqual(fresh(), ['bill', 'later']); see(d.saved(), 'later'); await d.ok(['turn', 'Early', '--at', '2026-01-01']); assert.deepEqual(fresh(), ['early'])
  assert.match(await d.ok(['add', '--turn', 'return'], { kind: 'new', title: 'A ride ends anywhere' }), /seen "Return".*not marked as new/); assert.doesNotMatch(await d.ok(['add', '--turn', 'early'], { kind: 'new', title: 'Lock' }), /seen/)
  await d.ok(['turn', 'Photo', '--at', '2026-01-02']); assert.deepEqual(fresh(), ['early'], 'a new time makes nothing new')
})
test('turns without a time, as they were saved before, are in order and new as before', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'A']); edit(d, s => { s.turns = ['a', 'b', 'c'].map(id => ({ id, name: id.toUpperCase() })); s.parts = [{ id: 'p', kind: 'new', title: 'P', turns: ['c'] }] })
  fs.writeFileSync(path.join(d.dir(), 'seen.json'), JSON.stringify({ rides: { turn: 'b', before: null } })); assert.match(await d.ok(['show']), /New to the reader: C$/m); await d.ok(['turn', 'Next']); assert.deepEqual(names(d), ['A', 'B', 'C', 'Next']); assert.match(await d.ok(['show']), /New to the reader: C, Next$/m)
})
test('the page shows a turn’s date when it is pointed at, keeps the order, and says that the one that came last was seen', async t => {
  const turns = [{ id: 'early', name: 'Early', at: '2026-01-02T10:00:00.000Z', added: 2 }, { id: 'a', name: 'A', at: '2026-01-05T10:00:00.000Z', added: 0 }, { id: 'b', name: 'B', added: 1 }], s = { id: 's', title: 'S', turns, parts: [], issues: [] }
  const b = await openBrowser(); t.after(() => b.close()); const p = await b.newPage(); await p.setViewport({ width: 1400, height: 900 })
  const lists = () => p.evaluate(() => ['new', 'old'].map(l => [...document.querySelectorAll(`[data-list=${l}] [data-turn]`)].map(b => b.dataset.turn)))
  await p.setContent(page({ summaries: [{ ...s, seen: 'b' }] })); assert.deepEqual(await lists(), [['early'], ['b', 'a']])
  const titles = await p.evaluate(() => [...document.querySelectorAll('[data-turn]')].map(b => b.title)); assert.match(titles[0], /2 Jan 2026/); assert.equal(titles[1], '')
  // In an artifact the page itself finds out what is new.
  await p.evaluateOnNewDocument(() => { window.got = { s: { turn: 'b', before: null } }; window.claude = { use: async () => ({ collection: c => ({ onSnapshot: f => setTimeout(() => f({ docs: [], metadata: { fromCache: false } }), 20), doc: id => ({ get: async () => ({ exists: c === 'seen', data: () => window.got[id] }), set: async v => { if (c === 'seen') window.got[id] = v } }) }) }) } })
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ls-page-')), 'p.html'); t.after(() => fs.rmSync(path.dirname(file), { recursive: true, force: true })); fs.writeFileSync(file, page({ summaries: [s] })); await p.goto('file://' + file)
  const until = async f => { const end = Date.now() + 15000; while (!await f() && Date.now() < end) await new Promise(r => setTimeout(r, 100)); return f() }
  assert.ok(await until(async () => JSON.stringify(await lists()) === '[["early"],["b","a"]]'), JSON.stringify(await lists())); await p.mouse.move(200, 300); await p.mouse.move(220, 320); assert.ok(await until(() => p.evaluate(() => window.got.s.turn === 'early'))); assert.equal(await p.evaluate(() => window.got.s.before), 'b')
})
test('a summary made by mistake is moved away, not deleted, and never one the reader has written in', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'Return']); await d.ok(['add'], { kind: 'new', title: 'A ride ends anywhere' }); await d.ok(['issue', 'Slow photo']); const dir = d.dir()
  await d.no(/no summary "nope"/, ['remove', '--summary', 'nope']); await d.no(/not both|only/i, ['remove', 'slow-photo', '--summary', 'rides'])
  await d.ok(['choose', 'slow-photo', 'no', '--said', 'leave it']); await d.no(/reader.*chosen/, ['remove', '--summary', 'rides']); await d.ok(['choose', 'slow-photo', 'none', '--said', 'wait'])
  const said = text => fs.writeFileSync(path.join(dir, 'comments.json'), JSON.stringify({ 'rides.k3f9': { text, on: {}, at: '2026-01-01T10:00:00.000Z' } })); said('Larger, please'); await d.no(/reader.*written/, ['remove', '--summary', 'rides']); said(null)
  const out = await d.ok(['remove', '--summary', 'rides']); for (const w of [/"Rides"/, /1 turn/, /1 part/, /Slow photo/, /Tell the reader/, /removed[\\/]rides/]) assert.match(out, w)
  assert.ok(!fs.existsSync(dir)); assert.equal(JSON.parse(fs.readFileSync(path.join(d.home, 'removed', 'rides', 'summary.json'), 'utf8')).title, 'Rides'); await d.no(/no summary/i, ['show']); assert.match(await d.ok(['find']), /Nothing yet/)
  await d.ok(['start', 'Rides', '--turn', 'Return']); assert.match(await d.ok(['remove', '--summary', 'rides']), /removed[\\/]rides-2/); await d.ok(['start', 'Removed', '--turn', 'Return']); assert.equal(d.saved().id, 'removed-2', 'the folders that are not summaries keep their names')
})
test('a step that a turn puts in between others is the only one marked', () => {
  const how = (...l) => [{ type: 'howto', steps: l.map(x => ({ by: 'click', do: x })) }], marked = l => l[0].steps.filter(s => s.turns).map(s => s.do); assert.deepEqual(marked(stamp(how('One', 'Two'), how('One', 'New', 'Two'), 'b')), ['New'])
})
test('a pair or an app that is given again as it was is not a change, though what is made from it has a new name', () => {
  const pair = (now, diff) => [{ type: 'pair', before: 'a.jpg', now, diff }], live = (copy, img) => [{ type: 'live', now: { copy, path: '/', img, dark: img } }], at = (img) => [{ type: 'live', now: { address: 'http://localhost:1/', img } }], turns = (a, b) => stamp(a, b, 'two')[0].turns
  assert.equal(turns(pair('b.jpg', '1.jpg'), pair('b.jpg', '2.jpg')), undefined); assert.equal(turns(live('x', '1.jpg'), live('x', '2.jpg')), undefined)
  assert.deepEqual(turns(pair('b.jpg', '1.jpg'), pair('c.jpg', '2.jpg')), ['two']); assert.deepEqual(turns(live('x', '1.jpg'), live('y', '2.jpg')), ['two']); assert.deepEqual(turns(at('1.jpg'), at('2.jpg')), ['two'], 'of an app at an address only its picture says that it changed')
})
