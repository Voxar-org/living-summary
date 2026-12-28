// An attachment is any extra data that shows something: a screenshot, a pair, a live view, a drawing. A part takes them, and so does an issue.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { page } from '../skills/living-summary/src/page.mjs'
import { serve } from '../skills/living-summary/src/serve.mjs'
import { where } from '../skills/living-summary/src/comments.mjs'
import { desk, temp } from './desk.mjs'
import { openBrowser } from './open.mjs'
import { task } from './fixture.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
import { attachments, draw } from '../skills/living-summary/src/attachments/index.mjs'
import { takeIn, pictures } from '../skills/living-summary/src/pictures.mjs'

const png = (file, ...a) => magick(['-size', '360x640', 'xc:#f1f3f6', '-fill', '#112233', ...a, file])
const begin = async t => { const d = desk(t); await d.ok(['start', 'Rides end anywhere', '--turn', 'Return']); png(path.join(d.cwd, 'a.png'), '-draw', 'rectangle 20,20 200,60'); png(path.join(d.cwd, 'b.png'), '-draw', 'rectangle 20,300 200,340'); return d }
const file = (d, name, data) => { fs.writeFileSync(path.join(d.cwd, name), JSON.stringify(data)); return name }
const table = (...rows) => ({ type: 'table', cols: ['Web', 'Phone'], rows }), pair = { type: 'pair', what: 'Price is cut off', page: 'on the bill', before: 'a.png', now: 'b.png' }

test('a part that was given or saved with the former name for attachments keeps them', async t => {
  const d = await begin(t); await d.ok(['add'], { id: 'where', kind: 'tested', title: 'Where it was tried', draw: [table({ name: 'Pay', cells: ['yes', { v: '-', why: 'skipped' }] })] })
  const s = d.saved(); assert.equal(s.parts[0].attachments[0].type, 'table'); assert.ok(!('draw' in s.parts[0]))
  s.parts[0].draw = s.parts[0].attachments; delete s.parts[0].attachments; fs.writeFileSync(d.file(), JSON.stringify(s))
  assert.match(await d.ok(['show']), /\[tested: table\]/); assert.match(await d.ok(['find', 'pay']), /where/)
  await d.ok(['add'], { id: 'where', title: 'Where it was seen to work' }); assert.equal(d.saved().parts[0].attachments[0].rows[0].name, 'Pay')
})
test('the kinds are listed as attachments, and the former command still does it', async t => {
  const d = desk(t), all = await d.ok(['attachments']); assert.match(all, /^picture: /m); assert.match(all, /^pair: /m); assert.equal(await d.ok(['drawings']), all); assert.match(await d.ok(['attachments', 'picture']), /"mark"/)
  await d.no(/No attachment "pie"/, ['attachments', 'pie']); assert.doesNotMatch(await d.ok(['help']), /drawings/)
})
test('an issue takes a picture as it is, or attachments of any kind', async t => {
  const d = await begin(t); await d.ok(['issue', 'Price is cut off', '--attach', 'a.png']); let [i] = d.saved().issues
  assert.equal(i.attachments.length, 1); assert.equal(i.attachments[0].type, 'picture'); assert.deepEqual(i.attachments[0].size, [360, 640]); assert.match(i.attachments[0].img, /^\w+\.jpg$/); assert.ok(fs.existsSync(path.join(d.dir(), 'img', i.attachments[0].img)))
  await d.ok(['issue', 'Slow photo', '--attach', file(d, 'one.json', [{ type: 'picture', what: 'Waits here', img: 'b.png', mark: [5, 46, 52, 8] }, pair, table({ name: 'Upload', cells: ['yes', 'no'] })])]); i = d.saved().issues[1]
  assert.deepEqual(i.attachments.map(a => a.type), ['picture', 'pair', 'table']); assert.ok(i.attachments[1].share > 0)
  assert.match(await d.ok(['find', 'upload']), /slow-photo/); assert.match(await d.ok(['show']), /slow-photo.*picture, pair, table/); assert.deepEqual(JSON.parse(await d.ok(['show', 'slow-photo'])).attachments, i.attachments)
  // One is not a list, new words leave them, and what is given takes their place.
  await d.ok(['issue', 'Photo is slow', '--change', 'slow-photo']); assert.deepEqual(d.saved().issues[1].attachments, i.attachments)
  await d.ok(['issue', 'Photo is slow', '--change', 'slow-photo', '--attach', file(d, 'two.json', pair)]); assert.deepEqual(d.saved().issues[1].attachments.map(a => a.type), ['pair'])
  fs.rmSync(path.join(d.dir(), 'img', d.saved().issues[0].attachments[0].img)); assert.match((await d.run(['check'])).out, /Missing pictures/)
})
test('what is wrong with an attachment is said, and nothing of the issue is saved', async t => {
  const d = await begin(t); for (const [re, f] of [[/no picture .*nope\.png/i, 'nope.png'], [/No attachment "pie"/, file(d, 'p.json', { type: 'pie' })], [/not JSON/, (fs.writeFileSync(path.join(d.cwd, 'x.json'), '{'), 'x.json')], [/mark/, file(d, 'm.json', { type: 'picture', img: 'a.png', mark: [5, 46, 152, 8] })]]) await d.no(re, ['issue', 'Price is cut off', '--attach', f])
  assert.ok(!d.saved().issues)
})
test('a comment on an attachment of an issue says where it is', () => {
  const s = { parts: [], issues: [{ id: 'slow', title: 'Slow photo', attachments: [{ type: 'pair', page: 'on the bill' }] }] }
  assert.equal(where({ issue: 'slow', draw: 0, picture: 'Now' }, s), 'The issue “Slow photo”: Now, on the bill')
})

// ---- On the page
let browser
before(async () => { browser = await openBrowser() }); after(() => browser?.close())
const shot = c => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640"><rect width="360" height="640" fill="${c}"/></svg>`)}`
const more = [{ type: 'picture', what: 'Waits here', size: [360, 640], img: shot('#cde'), mark: [10, 40, 50, 10] }, { type: 'pair', what: 'Price is cut off', page: 'on the bill', size: [360, 640], share: .1, circles: { before: [], now: [[5, 5, 20, 5]] }, before: shot('#cde'), now: shot('#dec') }, table({ name: 'Upload', cells: ['yes', 'no'] })]
const open = async (t, width) => {
  const dir = temp(t, 'ls-page-'), f = path.join(dir, 'index.html'), [one, ...rest] = task.issues; fs.writeFileSync(f, page({ summaries: [{ ...task, issues: [{ ...one, attachments: more }, ...rest] }] }))
  const c = await browser.createBrowserContext(), p = await c.newPage(), touch = width < 500; t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.setViewport({ width, height: 800, hasTouch: touch, isMobile: touch }); await p.goto(pathToFileURL(f).href); return p
}
for (const w of [1280, 765, 390]) test('the attachments of an issue lie under it, in no card of their own, and all of it fits, at ' + w, async t => {
  const p = await open(t, w), r = await p.evaluate(() => {
    const row = document.querySelector('.issue'), of = e => e.getBoundingClientRect(), list = [...row.querySelectorAll(':scope>.draw')], card = getComputedStyle(row.closest('.card')).backgroundColor, m = list[0].querySelector('.circle')
    return { kinds: list.length, inside: list.every(d => of(d).left >= of(row).left && of(d).right <= of(row).right && of(d).bottom <= of(row).bottom), below: list.every((d, i) => of(d).top >= of(i ? list[i - 1] : row.querySelector('b')).bottom), framed: list.filter(d => ![card, 'rgba(0, 0, 0, 0)'].includes(getComputedStyle(d).backgroundColor)).length, over: document.documentElement.scrollWidth - innerWidth, mark: +getComputedStyle(m).opacity, tall: of(list[0].querySelector('.shot')).width <= 245 }
  })
  assert.deepEqual(r, { kinds: 3, inside: true, below: true, framed: 0, over: 0, mark: 1, tall: true }); assert.deepEqual(p.errors, [])
})
test('what is attached to an issue can be opened and commented on, and the comment is found again there', async t => {
  const home = path.join(temp(t, 'ls-page-'), 'bikes'), saved = path.join(home, 'comments.json'), [one, ...rest] = task.issues, wait = ms => new Promise(r => setTimeout(r, ms)); fs.mkdirSync(home); fs.writeFileSync(path.join(home, 'index.html'), page({ summaries: [{ ...task, issues: [{ ...one, attachments: more }, ...rest] }] }))
  const h = serve(home); await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { h.closeAllConnections(); h.close() }); const c = await browser.createBrowserContext(), p = await c.newPage(); t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.setViewport({ width: 1280, height: 900 }); await p.goto(`http://127.0.0.1:${h.address().port}/`)
  await p.waitForSelector('.talk [data-mark]:not([disabled])'); const press = async s => { await p.$eval(s, e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(120); await p.click(s) }
  await press('.issue .shot'); assert.ok(await p.$eval('#full', e => e.open)); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('#full').open); await p.click('.talk [data-mark]'); const on = []
  for (const s of ['.issue .shot img', '.issue td.no', '.issue .picture figcaption', '.issue>div>b']) { await press(s); await p.waitForSelector('.write:not([hidden])'); await p.keyboard.type('x'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelector('.write').hidden); on.push(Object.values(JSON.parse(fs.readFileSync(saved, 'utf8'))).at(-1).on) }
  const [picture, ...others] = on; assert.deepEqual(picture, { issue: 'old-locks', draw: 0, picture: 'Waits here' }); assert.deepEqual(others, [{ issue: 'old-locks', draw: 2, detail: 'Upload, Phone' }, { issue: 'old-locks', draw: 0 }, { issue: 'old-locks', marked: true }])
  const places = () => p.$$eval('.pin', l => l.map(e => { const r = e.getBoundingClientRect(); return [e.dataset.key, Math.round(r.left), Math.round(r.top + scrollY)].join() }).sort()); await p.keyboard.press('Escape'); await p.evaluate(() => scrollTo(0, 0)); await wait(300); const was = await places(); assert.equal(was.length, 4)
  // The one on the issue itself has a mark too, and its box is still empty.
  assert.equal(await p.$eval('.issue .own textarea', e => e.value), '')
  await p.reload(); await p.waitForSelector('.talk [data-mark]:not([disabled])'); await wait(500); assert.deepEqual(await places(), was); assert.deepEqual(p.errors, [])
})
test('any drawing takes a line above it, which says what it shows, and a kind that has one of its own writes it once', () => {
  const table = { ...attachments.table.example, what: 'Where <it> works' }; assert.match(draw(table), /^<p class="what">Where &lt;it&gt; works<\/p><div class="draw/)
  assert.doesNotMatch(draw(attachments.table.example), /class="what"/); assert.doesNotMatch(draw(attachments.pair.example), /class="what"/)
})
test('what matters in a pair can be circled by whoever makes it, also when nearly all of it differs', async t => {
  const pair = { ...attachments.pair.example, share: .9, circles: { before: [], now: [[1, 1, 98, 98]] } }; assert.doesNotMatch(draw(pair), /class="circle/); assert.match(draw({ ...pair, mark: { now: [[10, 40, 80, 20]] }, circles: { now: [[10, 40, 80, 20]] } }), /class="circle new" style="left:10%;top:40%/)
  assert.throws(() => draw({ ...pair, mark: { now: [[10, 40]] } }), /a mark is/)
  const dir = temp(t, 'ls-mark-'), f = n => path.join(dir, n); for (const [n, c] of [['a.png', 'white'], ['b.png', 'black']]) magick(['-size', '60x60', 'xc:' + c, f(n)])
  const d = takeIn({ type: 'pair', what: 'White replaced by black', page: 'on the page', before: 'a.png', now: 'b.png', mark: { now: [[5, 5, 20, 20]] } }, f('s'), dir); assert.deepEqual(d.circles, { before: [], now: [[5, 5, 20, 20]] })
})
// A phone makes the whole page as wide as the widest thing on it, so one address too long leaves a margin beside all the rest.
const address = 'https://example.com/artifact/' + 'E6XdtDyNcVNG1GuAKbLVFN'.repeat(6), longer = x => ({ ...x, title: x.title + ' ' + address, text: address })
const wordy = [{ type: 'quote', who: 'Rider', text: address }, { type: 'decision', before: { question: 'Where?', answers: [{ if: 'Here', then: 'It ends' }] }, now: { question: address, answers: [{ if: address, then: address }] } }, { type: 'picture', what: address, size: [360, 640], img: shot('#cde') }, table({ name: address, cells: ['yes', { v: 'yes', text: address }] }),
  // These keep their labels on one line.
  { type: 'timeline', unit: 's', max: 2, tracks: [{ name: address, marks: [{ at: 0, text: address }] }] }]
for (const w of [1280, 765, 390]) test('a long web address breaks and never makes the page wider than the screen, at ' + w, async t => {
  const f = path.join(temp(t, 'ls-page-'), 'index.html'), c = await browser.createBrowserContext(), p = await c.newPage(), touch = w < 500; t.after(() => c.close())
  fs.writeFileSync(f, page({ summaries: [{ ...task, title: longer(task).title, details: { Asked: address }, parts: [longer({ kind: 'new', title: 'Return', turns: ['return'], attachments: wordy })], issues: task.issues.map(longer) }] }))
  await p.setViewport({ width: w, height: 800, hasTouch: touch, isMobile: touch }); await p.goto(pathToFileURL(f).href)
  const r = await p.evaluate(() => ({ wide: [innerWidth, document.documentElement.scrollWidth], cut: [...document.querySelectorAll('h1,h2,.part>p,.issue p,.issue b,.quote p,.node,figcaption,.table *')].filter(e => e.checkVisibility() && !e.closest('.time')).filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right > document.documentElement.clientWidth }).map(e => e.outerHTML.slice(0, 80)) }))
  assert.deepEqual(r, { wide: [w, w], cut: [] })
})
for (const w of [1280, 390, 360]) test('the names in a drawing of states are not broken, at ' + w, async t => {
  const f = path.join(temp(t, 'ls-page-'), 'index.html'), c = await browser.createBrowserContext(), p = await c.newPage(), touch = w < 500; t.after(() => c.close())
  fs.writeFileSync(f, page({ summaries: [{ ...task, parts: [{ kind: 'now', title: 'A ride', turns: ['return'], attachments: [attachments.states.example] }] }] }))
  await p.setViewport({ width: w, height: 800, hasTouch: touch, isMobile: touch }); await p.goto(pathToFileURL(f).href)
  assert.deepEqual(await p.$$eval('.states>b', l => l.map(e => { const r = document.createRange(); r.selectNodeContents(e); return [e.textContent, r.getClientRects().length] })), attachments.states.example.states.map(s => [s.name, 1]))
})

test('a summary that somebody else made cannot name a picture outside its folder, bring its own styles or link to a script', () => {
  const at = img => ({ ...task, parts: [{ ...task.parts[0], attachments: [{ type: 'picture', what: 'w', img, size: [1, 1] }] }] })
  const own = '0123456789ab.jpg', named = img => pictures(at(img)).includes(img)
  assert.ok(named(own)); for (const bad of ['../../private.jpg', '..\\private.jpg', '/etc/private.jpg', 'C:private.jpg']) assert.equal(named(bad), false, bad)
  const css = '0;background:url(//elsewhere.test)', { example: pair } = attachments.pair, { example: states } = attachments.states
  for (const d of [{ ...pair, size: [css, css], circles: { before: [[css, css, css, css]], now: [] } }, { ...states, states: states.states.map(s => ({ ...s, at: [css, css] })) }]) assert.doesNotMatch(draw(d), /style="[^"]*elsewhere/)
  const live = artifact => draw({ type: 'live', what: 'w', shows: 'app', size: [390, 844], artifact, now: { img: own } })
  assert.match(live('https://claude.ai/artifact/x'), /data-artifact="https:/); assert.doesNotMatch(live('javascript:alert(1)'), /javascript:/)
})
