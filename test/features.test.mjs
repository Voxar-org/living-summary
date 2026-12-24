// One feature alone, and the page as it was after a turn: what is kept, and what the page shows.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { desk } from './desk.mjs'
import { glided, openBrowser } from './open.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
let browser; before(async () => { browser = await openBrowser() }); after(() => browser?.close())
const wait = ms => new Promise(r => setTimeout(r, ms)), becomes = async (read, want, ms = 4000) => { const end = Date.now() + ms; let is; do { is = await read(); try { return assert.deepEqual(is, want) } catch { await wait(40) } } while (Date.now() < end); assert.deepEqual(is, want) }
const begin = async t => { const d = desk(t); await d.ok(['start', 'Bikes', '--turn', 'Photo']); return d }
const show = async (t, d, { width = 1280, ...more } = {}) => { await d.ok(['page']); const c = await browser.createBrowserContext(), p = await c.newPage(); t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.setViewport({ width, height: 800, ...more }); await p.goto(pathToFileURL(path.join(d.dir(), 'index.html')).href); await wait(300); return p }
const titles = p => p.$$eval('main .part:not(.issues)', l => l.filter(e => e.checkVisibility()).map(e => e.querySelector('h2').firstChild.textContent)), issues = p => p.$$eval('.issue', l => l.filter(e => e.checkVisibility()).map(e => e.querySelector('b').textContent)), turnsOf = p => p.$$eval('.rail [data-turn]', l => l.filter(e => e.checkVisibility()).map(e => e.dataset.turn).sort())

// The last turn of the range is this one, or with none all of them are shown. The handles stand between the turns.
const range = (p, first, end) => p.evaluate((first, end) => { for (const [which, v] of [['from', first], ['to', end]]) { const h = document.querySelector(`[data-handle=${which}]`); if (v === undefined) continue; h.value = v; h.dispatchEvent(new Event('input')); h.dispatchEvent(new Event('change')) } }, first, end)
const until = async (p, turn) => { await glided(p); return p.evaluate(t => { if (!t) return document.querySelector('[data-range=all]').click(); const b = document.querySelector(`[data-turn="${t}"]`), h = document.querySelector('[data-handle=to]'); h.value = +b.dataset.nth + 1; h.dispatchEvent(new Event('input')); h.dispatchEvent(new Event('change')) }, turn) }

// ---- What is kept
test('a feature has one name however it is written, is tied and taken away by a command, and is found by its words', async t => {
  const d = await begin(t); await d.ok(['add'], [{ kind: 'new', title: 'Bill has a photo', tags: ['The bill'] }, { kind: 'new', title: 'Map is faster' }]); await d.ok(['issue', 'Slow photo', '--tag', 'the  BILL'])
  assert.deepEqual([d.saved().parts[0].tags, d.saved().issues[0].tags, d.saved().parts[1].tags], [['The bill'], ['The bill'], undefined]); assert.match(await d.ok(['tag']), /The bill: bill-has-a-photo, slow-photo\n.*none: map-is-faster/)
  assert.match(await d.ok(['add'], { kind: 'new', title: 'Bill is shorter' }), /no feature: bill-is-shorter.*The bill.*tag "<feature>" bill-is-shorter/); await d.ok(['tag', 'Map', 'map-is-faster', 'bill-is-shorter']); await d.ok(['tag', 'the bill', 'bill-is-shorter']); assert.deepEqual(d.saved().parts[2].tags, ['Map', 'The bill']); await d.ok(['tag', 'map', 'bill-is-shorter', '--off']); assert.deepEqual(d.saved().parts[2].tags, ['The bill'])
  assert.equal((await d.ok(['find', 'the bill'])).trim().split('\n').length, 3); await d.no(/no part or issue "nope"/, ['tag', 'Map', 'nope']); await d.no(/name of at most/, ['tag', '12', 'slow-photo']); await d.no(/list of names/, ['add'], { kind: 'new', title: 'X', tags: 'Map' })
  // A new text leaves what it belongs to, and an empty list takes it away.
  await d.ok(['add'], { id: 'map-is-faster', text: 'Twice.' }); assert.deepEqual(d.saved().parts[1].tags, ['Map']); await d.ok(['add'], { id: 'map-is-faster', tags: [] }); assert.equal(d.saved().parts[1].tags, undefined)
})
test('nobody is asked for features in a summary that has none', async t => { const d = await begin(t); assert.doesNotMatch(await d.ok(['add'], { kind: 'new', title: 'Bill' }), /feature/) })
test('a part keeps what it was at the end of each turn, and nothing more', async t => {
  const d = await begin(t), was = () => (d.saved().parts[0].was || []).map(v => [v.made, v.text]); await d.ok(['add'], { id: 'bill', kind: 'new', title: 'Bill', text: 'One' }); await d.ok(['add'], { id: 'bill', text: 'Two' }); assert.deepEqual(was(), [], 'steps in a turn')
  await d.ok(['turn', 'Phone']); await d.ok(['tag', 'Bills', 'bill']); await d.ok(['add'], { id: 'bill', text: 'Two' }); assert.deepEqual(was(), [], 'nothing changed'); await d.ok(['add'], { id: 'bill', text: 'Three' }); await d.ok(['add'], { id: 'bill', text: 'Four' }); assert.deepEqual(was(), [['photo', 'Two']])
  await d.ok(['turn', 'Pay']); await d.ok(['add'], { id: 'bill', title: 'The bill' }); assert.deepEqual(was(), [['photo', 'Two'], ['phone', 'Four']]); const one = await d.ok(['show', 'bill']); assert.doesNotMatch(one, /Two/); await d.ok(['add'], one); assert.deepEqual(was(), [['photo', 'Two'], ['phone', 'Four']])
  // Put in an earlier turn long after, it is no step of its own.
  await d.ok(['add', '--turn', 'photo'], { id: 'bill', text: 'Five' }); assert.equal(was().length, 2)
})
test('the pictures of an earlier version stay, are published once, and come back with the summary', async t => {
  const d = await begin(t), pic = c => { const f = path.join(d.cwd, c + '.png'); magick(['-size', '40x60', 'xc:' + c, f]); return [{ type: 'picture', what: 'Bill', img: f }] }, files = out => JSON.parse(out.split('\n').find(l => l.startsWith('[{'))), link = 'https://claude.ai/artifact/x'
  await d.ok(['add'], { id: 'bill', kind: 'new', title: 'Bill', attachments: pic('red') }); await d.ok(['add'], { id: 'map', kind: 'new', title: 'Map', attachments: pic('blue') }); await d.ok(['page']); await d.ok(['published', link]); await d.ok(['turn', 'Phone']); await d.ok(['add'], { id: 'bill', attachments: pic('green') }); assert.match(await d.ok(['remove', 'map']), /still there when the page is shown as it was/)
  const out = await d.ok(['page']); assert.equal(files(out).length, 3); assert.doesNotMatch(out, /Remove/); const e = desk(t); await e.ok(['restore', ...files(await d.ok(['page', '--all'])).map(f => f.path)]); assert.deepEqual(e.saved().parts, d.saved().parts); assert.deepEqual(e.saved().removed, d.saved().removed)
  // What was made by mistake in this turn is gone for good.
  await d.ok(['add'], { id: 'oops', kind: 'new', title: 'Oops' }); assert.doesNotMatch(await d.ok(['remove', 'oops']), /as it was/); assert.equal(d.saved().removed.length, 1)
})

test('what must not be seen is taken out for good, with its pictures, also of a part that was removed already or that stays', async t => {
  const d = await begin(t), pic = c => { const f = path.join(d.cwd, c + '.png'); magick(['-size', '40x60', 'xc:' + c, f]); return [{ type: 'picture', what: 'Bill', img: f }] }, files = out => JSON.parse(out.split('\n').find(l => l.startsWith('[{'))), all = () => ['index.html', 'state.json', 'summary.json'].map(f => fs.readFileSync(path.join(d.dir(), f), 'utf8')).join('\n')
  await d.ok(['add'], [{ id: 'bill', kind: 'new', title: 'Bill', text: 'Secretone', attachments: pic('red') }, { id: 'map', kind: 'new', title: 'Map', text: 'Secrettwo', attachments: pic('blue') }, { id: 'both', kind: 'new', title: 'Both', attachments: pic('red') }]); const pics = files(await d.ok(['page'])).length; assert.equal(pics, 4); await d.ok(['published', 'https://claude.ai/artifact/x']); const red = d.saved().parts[0].attachments[0].img, blue = d.saved().parts[1].attachments[0].img
  await d.ok(['turn', 'Phone']); await d.ok(['add'], { id: 'bill', text: 'Fine', attachments: pic('green') }); assert.match(await d.ok(['remove', 'map']), /remove map --for-good/); await d.ok(['page']); assert.match(all(), /Secretone/); assert.match(all(), /Secrettwo/)
  // What another part shows stays.
  const out = await d.ok(['remove', 'bill', '--earlier']); assert.match(out, /artifact\/x still has it/); assert.ok(!out.includes(red)); assert.match(await d.ok(['remove', 'map', '--for-good']), new RegExp(`remove there what it names: img/${blue}`)); assert.match(await d.ok(['page']), new RegExp(`Remove: \\["img/${blue}"\\]`))
  assert.doesNotMatch(all(), /Secretone|Secrettwo/); for (const f of ['index.html', 'state.json']) assert.ok(!fs.readFileSync(path.join(d.dir(), f), 'utf8').includes(blue), f); assert.equal(d.saved().parts[0].text, 'Fine'); await d.no(/no part "map"/, ['remove', 'map', '--for-good']); await d.no(/Nothing is kept/, ['remove', 'bill', '--earlier']); await d.no(/Give one/, ['remove', 'bill', '--earlier', '--for-good'])
  await d.ok(['remove', 'bill', '--for-good']); await d.ok(['remove', 'both', '--for-good']); assert.match(await d.ok(['page']), new RegExp(red)); assert.deepEqual(d.saved().removed, [])
})

// ---- What the page shows
const story = async t => {
  const d = await begin(t); await d.ok(['add'], [{ id: 'bill', kind: 'new', title: 'Bill in kronor', tags: ['The bill'] }, { id: 'map', kind: 'new', title: 'Map of bikes', tags: ['Map'] }]); await d.ok(['issue', 'Slow photo', '--tag', 'The bill'])
  await d.ok(['turn', 'Phone']); await d.ok(['add'], { id: 'bill', title: 'Bill with a photo' }); await d.ok(['remove', 'map']); await d.ok(['issue', 'Old lock']); await d.ok(['fixed', 'slow-photo']); await d.ok(['turn', 'Pay']); await d.ok(['add'], [{ id: 'pay', kind: 'new', title: 'Pay by card', tags: ['Paying'] }, { id: 'bill', title: 'Bill with a tip' }]); return d
}
test('one feature is shown alone: its sections, issues and turns, also after a reload, and what waits elsewhere is still counted', async t => {
  const d = await story(t), p = await show(t, d); assert.deepEqual(await titles(p), ['Bill with a tip', 'Pay by card']); assert.deepEqual(await p.$$eval('.only option', l => l.map(o => o.textContent)), ['All features', 'The bill', 'Paying'])
  await p.select('.only', 'Paying'); await becomes(() => titles(p), ['Pay by card']); await glided(p); assert.deepEqual(await issues(p), []); assert.deepEqual(await turnsOf(p), ['pay']); assert.match(await p.$eval('.tally', e => e.textContent), /1 issue to decide/); assert.ok(await p.$eval('.only', e => e.matches('.on')))
  await p.reload(); await wait(300); assert.deepEqual(await titles(p), ['Pay by card']); assert.equal(await p.$eval('.only', e => e.value), 'Paying')
  // Whoever goes to what waits, gets there.
  await p.click('.tally'); await becomes(() => issues(p), ['Slow photo', 'Old lock']); assert.equal(await p.$eval('.only', e => e.value), ''); await p.select('.only', 'The bill'); await becomes(() => issues(p), ['Slow photo']); assert.deepEqual(await turnsOf(p), ['pay', 'phone', 'photo']); assert.deepEqual(p.errors, [])
})
test('the page is shown as it was after a turn: older versions, what was removed since, and issues that were open', async t => {
  const d = await story(t), p = await show(t, d), open = () => p.$$eval('.issue', l => l.filter(e => e.checkVisibility()).map(e => [e.querySelector('b').textContent, !!e.querySelector('.fixed')?.checkVisibility({ visibilityProperty: true })]))
  assert.equal(await p.$eval('.history', e => e.textContent), 'All turns'); await until(p, 'photo'); await becomes(() => titles(p), ['Bill in kronor', 'Map of bikes']); assert.deepEqual(await open(), [['Slow photo', false]]); assert.deepEqual(await turnsOf(p), ['photo'])
  // Nothing can be written there: it is not how it is.
  assert.equal(await p.$$eval('.talk,.own,.choose,.thread', l => l.filter(e => e.checkVisibility()).length), 0); await p.keyboard.press('c'); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('marking')), false)
  await until(p, 'phone'); await becomes(() => titles(p), ['Bill with a photo']); assert.deepEqual(await open(), [['Slow photo', true], ['Old lock', false]]); await p.select('.only', 'The bill'); await becomes(() => issues(p), ['Slow photo']); await until(p, ''); await becomes(() => titles(p), ['Bill with a tip']); assert.deepEqual(p.errors, [])
})
test('no suggested fix can be accepted in an earlier turn', async t => {
  const d = await story(t); await d.ok(['suggest', 'old-lock', 'A new lock', '--text', 'It costs an hour.']); const p = await show(t, d), fixes = () => p.$$eval('.fixes', l => l.filter(e => e.checkVisibility()).length)
  assert.equal(await fixes(), 1); await until(p, 'phone'); await becomes(() => issues(p), ['Slow photo', 'Old lock']); await becomes(fixes, 0); await until(p, ''); await becomes(fixes, 1); assert.deepEqual(p.errors, [])
})
test('an earlier turn stays chosen after a reload, and not when a turn has come since', async t => {
  const d = await story(t), p = await show(t, d); await until(p, 'photo'); await becomes(() => titles(p), ['Bill in kronor', 'Map of bikes']); await p.reload(); await wait(300); assert.deepEqual(await titles(p), ['Bill in kronor', 'Map of bikes'])
  await d.ok(['turn', 'Tip']); await d.ok(['add'], { id: 'tip', kind: 'new', title: 'Tips' }); await d.ok(['page']); await p.reload(); await wait(300); assert.equal(await p.$eval('.history', e => e.textContent), 'All turns'); assert.ok((await titles(p)).includes('Tips'))
})
test('what the reader looks at stays where it is when an earlier turn is chosen', async t => {
  const d = await begin(t), long = 'Words that take some room on the page. '.repeat(30); await d.ok(['add'], [1, 2, 3, 4, 5].map(n => ({ id: 'part-' + n, kind: 'new', title: 'Part ' + n, text: long }))); await d.ok(['turn', 'Phone']); await d.ok(['add'], [{ id: 'part-1', text: long + long }, { id: 'part-4', title: 'Fourth' }])
  const p = await show(t, d, { height: 400 }), top = q => p.evaluate(q => { const e = [...document.querySelectorAll(q)].find(e => e.checkVisibility()); return Math.round(e.getBoundingClientRect().top) }, q); await p.$eval('[data-part=part-4]', e => scrollBy({ top: e.getBoundingClientRect().top - 90, behavior: 'instant' })); await wait(200); const was = await top('[data-part=part-4]')
  await until(p, 'photo'); await becomes(async () => (await titles(p))[3], 'Part 4'); await wait(400); assert.ok(Math.abs(await top('[data-was=part-4]') - was) <= 2, `${await top('[data-was=part-4]')} ${was}`)
})
test('a part whose earlier version was not kept says so', async t => {
  const d = await begin(t); await d.ok(['add'], { id: 'bill', kind: 'new', title: 'Bill' }); await d.ok(['turn', 'Phone']); await d.ok(['add'], { id: 'bill', title: 'Bill with a photo' }); const s = d.saved(); delete s.parts[0].was; delete s.parts[0].made; fs.writeFileSync(d.file(), JSON.stringify(s)); const p = await show(t, d), said = () => p.$$eval('.unknown', l => l.filter(e => e.checkVisibility()).length)
  assert.equal(await said(), 0); await until(p, 'photo'); await becomes(said, 1); assert.deepEqual(await titles(p), ['Bill with a photo'])
})
test('a comment on what is not shown has no mark, and the way to it shows it', async t => {
  const d = await story(t); fs.writeFileSync(path.join(d.dir(), 'comments.json'), JSON.stringify({ 'bikes.k3f9': { text: 'Larger', on: { part: 'bill' }, at: '2026-01-01T10:00:00.000Z' } })); const p = await show(t, d), pins = () => p.$$eval('.pin', l => l.filter(e => e.checkVisibility()).length); await becomes(pins, 1)
  await p.select('.only', 'Paying'); await becomes(pins, 0); await glided(p); await p.click('.talk .count'); await becomes(pins, 1); assert.ok((await titles(p)).includes('Bill with a tip')); await until(p, 'photo'); await becomes(pins, 0); assert.deepEqual(p.errors, [])
})
for (const width of [1280, 1000, 765, 390, 360]) test('the choices at the top have room beside a long title and cover nothing, at ' + width, async t => {
  const d = desk(t); await d.ok(['start', 'Riders can end a ride anywhere in the city and not only at a station', '--turn', 'Photo']); await d.ok(['add'], { kind: 'new', title: 'Bill', tags: ['A feature with a rather long name'] }); await d.ok(['turn', 'Phone']); const p = await show(t, d, { width, hasTouch: width < 500, isMobile: width < 500 })
  const r = await p.evaluate(() => { const box = e => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom } }, w = document.createRange(); w.selectNodeContents(document.querySelector('.task h1')); return { wide: [innerWidth, document.documentElement.scrollWidth], head: box(document.querySelector('.task')), title: box(w), all: [...document.querySelectorAll('.look :is(select,.history)')].map(box) } })
  assert.deepEqual(r.wide, [width, width]); assert.equal(r.all.length, 3); for (const [i, s] of r.all.entries()) { assert.ok(s.left >= 0 && s.right <= width && s.top >= r.head.top && s.bottom <= r.head.bottom, JSON.stringify([s, r.head])); assert.ok(s.right - s.left >= 90 && s.bottom - s.top >= 40); assert.ok(s.left >= r.title.right || s.top >= r.title.bottom, 'over the title'); if (i) assert.ok(s.left >= r.all[i - 1].right) }
})
test('a summary with one turn and no features has only the way to compare', () => { const html = page({ summaries: [{ id: 's', title: 'S', turns: [{ id: 'a', name: 'A' }], parts: [] }] }); assert.equal((html.match(/<select/g) || []).length, 1) })

// ---- A range of turns
const five = async (t, seen, long = '') => {
  const d = await begin(t), add = l => d.ok(['add'], l.map(([id, title]) => ({ id, kind: 'new', title, text: long || undefined }))); await add([['a', 'A'], ['b', 'B'], ['c', 'C'], ['d', 'D']]); await d.ok(['issue', 'Slow photo']); await d.ok(['issue', 'Old lock']); await d.ok(['fixed', 'old-lock'])
  await d.ok(['turn', 'Phone']); await add([['b', 'B two'], ['e', 'E']]); await d.ok(['turn', 'Pay']); await add([['e', 'E two'], ['f', 'F']]); if (seen) fs.writeFileSync(path.join(d.dir(), 'seen.json'), JSON.stringify({ [d.saved().id]: { turn: seen, before: null } })); return d
}
const gaps = p => p.$$eval('.gap button', l => l.map(b => b.firstChild.data)), counts = p => p.$$eval('.hops button', l => l.map(b => b.textContent + (b.disabled ? ' off' : '')))
test('the page opens with what is new to the reader, and what did not change is one line that opens', async t => {
  const d = await five(t, 'phone'), p = await show(t, d); assert.deepEqual(await titles(p), ['E two', 'F']); assert.deepEqual(await gaps(p), ['4 unchanged sections', '1 unchanged issue']); assert.equal(await p.$eval('.history', e => e.textContent), 'New to you')
  // An issue that waits is never folded.
  assert.deepEqual(await issues(p), ['Slow photo']); assert.deepEqual(await turnsOf(p), ['pay']); await p.click('.gap button'); assert.deepEqual(await titles(p), ['A', 'B two', 'C', 'D', 'E two', 'F']); await p.click('.gap button'); assert.deepEqual(await titles(p), ['E two', 'F'])
  await until(p, ''); await becomes(() => gaps(p), []); await glided(p); await p.reload(); await wait(300); assert.equal(await p.$eval('.history', e => e.textContent), 'All turns'); assert.deepEqual(p.errors, [])
})
test('a range shows only what its turns changed, as it was after the last of them', async t => {
  const d = await five(t), p = await show(t, d); assert.deepEqual(await gaps(p), []); await range(p, 1); await becomes(() => titles(p), ['B two', 'E two', 'F']); assert.deepEqual(await gaps(p), ['1 unchanged section', '2 unchanged sections', '1 unchanged issue']); assert.equal(await p.$eval('.history', e => e.textContent), 'Last 2 turns')
  await glided(p); await range(p, undefined, 2); await becomes(() => titles(p), ['B two', 'E']); assert.deepEqual(await turnsOf(p), ['phone']); assert.match(await p.$eval('.range>p', e => e.textContent), /as it was after “Phone”/); await glided(p); await p.reload(); await wait(300); assert.deepEqual(await titles(p), ['B two', 'E'])
  // A handle that is moved past the other takes it along.
  await range(p, 2); await becomes(() => titles(p), ['E two', 'F']); await glided(p); await range(p, undefined, 1); await becomes(() => titles(p), ['A', 'B', 'C', 'D']); assert.deepEqual(p.errors, [])
})
for (const width of [1280, 390]) test('the range is opened, dragged and closed by hand, at ' + width, async t => {
  const d = await five(t), p = await show(t, d, { width, hasTouch: width < 500, isMobile: width < 500 }); await p.click('.history'); const at = await p.$eval('.slide', e => { const r = e.getBoundingClientRect(); return { l: r.left + 14, w: r.width - 28, y: r.top + r.height / 2 } })
  if (width < 500) { const f = await p.touchscreen.touchStart(at.l, at.y); await f.move(at.l + at.w / 2, at.y); await f.move(at.l + at.w * 2 / 3, at.y); await f.end() } else { await p.mouse.move(at.l, at.y); await p.mouse.down(); await p.mouse.move(at.l + at.w * 2 / 3, at.y, { steps: 5 }); await p.mouse.up() }
  await becomes(() => titles(p), ['E two', 'F']); await glided(p); await p.click('[data-end=from] [data-by="-1"]'); await becomes(() => titles(p), ['B two', 'E two', 'F']); await glided(p)
  const r = await p.$eval('.range', e => { const b = e.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }); assert.ok(r); await p.keyboard.press('Escape'); assert.equal(await p.$eval('.range', e => e.checkVisibility()), false); assert.deepEqual(p.errors, [])
})
for (const width of [1280, 900, 700, 390, 360]) test('it is one press to the next section that is new or updated, at ' + width, async t => {
  const d = await five(t, 'photo', 'Words that take some room on the page. '.repeat(60)), p = await show(t, d, { width, hasTouch: width < 500, isMobile: width < 500 }), first = () => p.evaluate(() => { const top = document.querySelector('.task').getBoundingClientRect().bottom; return [...document.querySelectorAll('main .part')].find(e => e.checkVisibility() && e.getBoundingClientRect().bottom > top + 12).querySelector('h2').firstChild.textContent }), go = k => p.click(`[data-hop=${k}]`)
  // E came in the range and changed in it too: to the reader it is new.
  assert.deepEqual(await counts(p), ['Next updated 1', 'Next new 2']); await go('new'); await becomes(first, 'E two'); await becomes(() => counts(p), ['Next updated 1', 'Next new 1 of 2']); await go('new'); await becomes(first, 'F'); await go('new'); await becomes(first, 'E two'); await go('updated'); await becomes(first, 'B two')
  // The keys do the same, and with all turns shown, what changed after it came is updated.
  await p.keyboard.press('n'); await becomes(first, 'E two'); await p.keyboard.down('Shift'); await p.keyboard.press('N'); await p.keyboard.up('Shift'); await becomes(first, 'F'); await until(p, ''); await becomes(() => counts(p), ['Next updated 2', 'Next new 4'])
  const over = await p.evaluate(() => { const box = e => e.getBoundingClientRect(), h = box(document.querySelector('.hops')), hit = e => { const r = box(e); return e.checkVisibility() && r.width && r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top }; return { wide: document.documentElement.scrollWidth - innerWidth, hit: [...document.querySelectorAll('.tally,.talk .float:not([hidden]),.look>*,.rail')].filter(hit).map(e => e.className) } }); assert.deepEqual(over, { wide: 0, hit: [] }); assert.deepEqual(p.errors, [])
})
test('who goes to a comment on a section that is folded, gets there, and the rest stays folded', async t => {
  const d = await five(t, 'phone'); fs.writeFileSync(path.join(d.dir(), 'comments.json'), JSON.stringify({ 'bikes.k3f9': { text: 'Larger', on: { part: 'a' }, at: '2026-01-01T10:00:00.000Z' } })); const p = await show(t, d); await becomes(() => p.$$eval('.talk .count', l => l.length), 1); assert.ok(!(await titles(p)).includes('A')); await p.click('.talk .count'); await becomes(async () => (await titles(p)).includes('A'), true); assert.equal(await p.$eval('.history', e => e.textContent), 'New to you'); assert.deepEqual(p.errors, [])
})
