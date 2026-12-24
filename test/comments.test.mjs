// What the reader marks on the page and writes, and how the agent reads and answers it.
import test, { after, afterEach, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { page } from '../skills/living-summary/src/page.mjs'
import { attachments } from '../skills/living-summary/src/attachments/index.mjs'
import { desk, start, temp } from './desk.mjs'
import { task } from './fixture.mjs'
import { glided, openBrowser, website } from './open.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'

const early = '2026-01-01T10:00:00.000Z', late = '2026-01-02T10:00:00.000Z'
// A page that is left open goes on moving, and slows down every test after it.
let opened = []; afterEach(async () => { const l = opened; opened = []; await Promise.all(l.map(c => c.close())) })
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms))
// The time is long, since a busy computer takes seconds to start the command.
const becomes = async (read, want, ms = 15000) => { const end = Date.now() + ms; let is; do { is = await read(); try { return assert.deepEqual(is, want) } catch { await wait(50) } } while (Date.now() < end); assert.deepEqual(is, want) }
const json = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
// A summary with a pair of real pictures, made by the command.
const bill = async t => {
  const d = desk(t), pic = (n, ...a) => magick(['-size', '360x640', 'xc:#f1f3f6', '-fill', '#112233', ...a, path.join(d.cwd, n)])
  pic('a.png', '-draw', 'rectangle 20,20 200,60'); pic('b.png', '-draw', 'rectangle 20,20 200,60', '-draw', 'rectangle 20,300 200,340')
  await d.ok(['start', 'Rides end anywhere', '--turn', 'Return']); await d.ok(['no-issues'])
  await d.ok(['add'], [{ id: 'bill', kind: 'changed', title: 'Station replaced by a photo', text: 'As it was asked.', attachments: [{ type: 'pair', what: 'Station replaced', page: 'on the bill', before: 'a.png', now: 'b.png' }] }, { id: 'where', kind: 'tested', title: 'Where it was seen to work', attachments: [{ type: 'table', cols: ['Web', 'Phone'], rows: [{ name: 'Pay', cells: ['yes', { v: '-', why: 'skipped' }] }, { name: 'Lock', cells: ['no', 'yes'] }] }] }])
  const file = path.join(d.dir(), 'comments.json'), img = d.saved().parts[0].attachments[0].now
  // As the page saves it.
  const said = (id, text, on = {}, at = early) => fs.writeFileSync(file, JSON.stringify({ ...json(file), ['rides-end-anywhere.' + id]: { text, on, at } }))
  return { ...d, img, said, file }
}
const photo = (img, box = [5, 46, 52, 8]) => ({ part: 'bill', draw: 0, picture: 'Now', img, box })

// ---- The command
test('an agent gets each open comment with its id, its words, where it is, and a picture with the mark', async t => {
  const d = await bill(t); assert.match(await d.ok(['comments']), /no comment/i)
  d.said('k3f9', 'Make the photo larger', photo(d.img)); d.said('p2x8', 'Why not?\nIt works for me', { part: 'where', draw: 0, detail: 'Lock, Web' }); d.said('took', null, {}); d.said('q7q7', 'Say more', { part: 'lost', detail: 'X' })
  const out = await d.ok(['comments']), png = out.match(/(\/|[A-Z]:\\)\S+\.png/)[0]
  assert.match(out, /k3f9\s+Make the photo larger/); assert.match(out, /Station replaced by a photo: Now, on the bill/); assert.match(out, /p2x8\s+Why not\?\s+It works for me/); assert.match(out, /Where it was seen to work: “Lock, Web”/); assert.doesNotMatch(out, /\btook\b/); assert.match(out, /q7q7/); assert.match(out, /answer <id>/); assert.ok(out.length < 700, out)
  const [w, h] = String(magick(['identify', '-format', '%w %h', png])).split(' ').map(Number); assert.ok(w === 360 && h < 500 && h > 100, `${w} x ${h}`)
  // The mark is drawn where the comment is: just outside the photo, which is at 20,300 of 360 x 640.
  const mark = String(magick([png, '-alpha', 'off', '-fuzz', '12%', '-fill', 'white', '+opaque', '#d06f00', '-fill', 'black', '-opaque', '#d06f00', '-trim', '-format', '%w %h', 'info:'])).split(' ').map(Number); assert.ok(Math.abs(mark[0] - .52 * 360) < 14 && Math.abs(mark[1] - .08 * 640) < 14, mark.join())
  assert.match(await d.ok(['comments', 'p2x8']), /^p2x8/m); assert.doesNotMatch(await d.ok(['comments', 'p2x8']), /k3f9/); await d.no(/no comment "x"/i, ['comments', 'x'])
})
test('a spot, a missing picture and a comment without a place are read as well', async t => {
  const d = await bill(t); d.said('aaaa', 'Here', photo(d.img, [50, 50, 0, 0])); d.said('bbbb', 'There', photo('gone.jpg')); d.said('cccc', 'All of it', { ...photo(d.img), box: undefined }); const out = await d.ok(['comments'])
  assert.equal(out.match(/\.png/g).length, 2, out); for (const w of ['aaaa', 'bbbb', 'cccc']) assert.match(out, new RegExp(w)); assert.match(out, /its picture is gone/i)
})
test('a turn begins with the comments, before the issues, and the outline counts them', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); d.said('k3f9', 'Larger, please', { part: 'bill' }); assert.match(await d.ok(['show']), /1 comment waits/)
  const out = await d.ok(['turn', 'Larger']); assert.ok(out.indexOf('Larger, please') > 0 && out.indexOf('Larger, please') < out.indexOf('Slow photo'), out)
})
test('an answer closes a comment in this turn, until the reader writes again, and a pull request waits until then', async t => {
  const d = await bill(t); await d.ok(['check']); d.said('k3f9', 'Larger, please', { part: 'bill' }); await d.no(/comment[\s\S]*Larger, please \(k3f9\)/i, ['check'])
  await d.ok(['turn', 'Larger']); await d.ok(['no-issues']); await d.no(/no comment "x".*k3f9/i, ['answer', 'x', 'Done']); await d.no(/what was done/, ['answer', 'k3f9']); await d.ok(['answer', 'k3f9', 'It fills the page now.'])
  assert.deepEqual(d.saved().answers, { 'rides-end-anywhere.k3f9': { text: 'It fills the page now.', turn: 'larger', at: early } }); await d.ok(['check']); assert.match(await d.ok(['comments']), /no comment/i); assert.match(await d.ok(['comments', 'k3f9']), /It fills the page now/)
  // The reader changed it while the agent answered what it said before.
  d.said('k3f9', 'Larger, but not so much', { part: 'bill' }, late); await d.no(/not so much/, ['check']); await d.ok(['answer', 'k3f9', 'Half as large.']); await d.ok(['check'])
})
test('comments from an artifact are taken in as choices are, and what is neither is refused', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); const id = 'rides-end-anywhere.', got = l => fs.writeFileSync(path.join(d.cwd, 'got.txt'), l.map(x => JSON.stringify(x)).join('\n'))
  got([{ id: id + 'slow-photo', data: { choice: 'no', at: early } }, { id: id + 'k3f9', data: { text: 'Larger', on: { part: 'bill' }, at: late } }]); assert.match(await d.ok(['take', 'got.txt']), /1 choice.*1 comment/i); assert.match(await d.ok(['comments']), /Larger/); assert.match(await d.ok(['show']), /Don’t fix/)
  got([{ id: id + 'k3f9', data: { text: 'Older', on: {}, at: early } }]); await d.ok(['take', 'got.txt']); assert.match(await d.ok(['comments']), /Larger/)
  got([{ id: id + 'k3f9', data: { turn: 'x', at: late } }]); await d.no(/neither a choice nor a comment/, ['take', 'got.txt']); got([{ id: id + 'z', data: { text: 'x'.repeat(9000), on: {}, at: late } }]); await d.no(/not a comment/, ['take', 'got.txt'])
})

// ---- The local server
// quiet: how long the reader has to be still, in ms, before the agent gets what they wrote.
const served = async (t, d, quiet = 60000) => {
  const p = start(t, ['serve', '--port', '0'], { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home, LIVING_SUMMARY_QUIET: quiet } })
  const url = await new Promise(r => { let o = ''; p.stdout.on('data', x => { o += x; const m = o.match(/http:\S+/); if (m) r(m[0]) }) }), { port } = new URL(url)
  const put = (file, body, headers = {}) => new Promise((r, no) => { const q = http.request({ port, host: '127.0.0.1', path: '/rides-end-anywhere/' + file, method: 'PUT', headers: { 'content-type': 'application/json', ...headers } }, a => { a.resume(); a.on('end', () => r(a.statusCode)) }); q.on('error', no); q.end(typeof body === 'string' ? body : JSON.stringify(body)) })
  return { url, port, put, stop: () => p.kill(), state: async () => (await fetch(url + 'comments.json')).json() }
}
// "listen", in the background as an agent runs it.
const listens = (t, d, port) => { let out = ''; const p = start(t, ['listen', '--port', port], { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home } }), over = new Promise(r => p.once('close', code => r({ code, out }))); for (const s of [p.stdout, p.stderr]) s.on('data', x => { out += x }); return { p, over } }
test('the server saves a comment, the latest counts, and refuses what is not one', async t => {
  const d = await bill(t), s = await served(t, d), id = 'rides-end-anywhere.k3f9', one = { id, text: 'Larger', on: { ...photo(d.img), live: { width: 390 } }, at: late }, saved = () => json(d.file)
  assert.equal(await s.put('comments.json', one), 200); assert.deepEqual(saved(), { [id]: { text: 'Larger', on: one.on, at: late } }); assert.equal(await s.put('comments.json', { ...one, text: 'Older', at: early }), 200); assert.equal(saved()[id].text, 'Larger')
  const on = o => ({ ...one, on: o }), bad = [{ ...one, id: '../x' }, { ...one, id: '__proto__' }, { ...one, text: 7 }, { ...one, text: ' ' }, { ...one, text: 'x'.repeat(2001) }, { ...one, at: 'soon' }, on(null), on([]), on('x'), on({ part: 7 }), on({ draw: -1 }), on({ box: [1, 2, 3] }), on({ box: [1, 2, 3, 400] }), on({ box: ['1', 2, 3, 4] }), on({ img: '../../x.jpg' }), on({ img: 'msl:x.jpg' }), on({ live: 'x'.repeat(5000) }), 'no', 'x'.repeat(20000)]
  for (const b of bad) assert.equal(await s.put('comments.json', b), 400, JSON.stringify(b).slice(0, 120))
  for (const h of [{ origin: 'https://example.com' }, { host: 'example.com' }, { 'content-type': 'text/plain' }]) for (const f of ['comments.json', 'sent.json']) assert.equal(await s.put(f, one, h), 403)
  assert.equal(saved()[id].text, 'Larger'); assert.equal(await s.put('comments.json', { ...one, text: null, on: {}, at: '2026-01-03T10:00:00.000Z' }), 200); assert.match(await d.ok(['comments']), /no comment/i)
})
test('listening ends when the reader sends, and the page knows whether somebody listens now', async t => {
  const d = await bill(t), s = await served(t, d); assert.equal((await s.state()).listening, false)
  // One that was killed does not listen any more.
  const dead = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); dead.p.kill('SIGKILL'); await becomes(async () => (await s.state()).listening, false)
  const l = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); d.said('k3f9', 'Larger, please', { part: 'bill' }); assert.equal(await s.put('sent.json', {}), 200); const { code, out } = await l.over; assert.equal(code, 0, out); assert.match(out, /k3f9\s+Larger, please/)
  const after = await s.state(); assert.equal(after.listening, false); assert.ok(after.read >= after.sent && after.sent > early)
  // Taken back after it was sent: nothing is left to read, so the next one waits.
  d.said('k3f9', 'Smaller', { part: 'bill' }, late); await s.put('sent.json', {}); d.said('k3f9', null, {}, '2026-01-02T11:00:00.000Z'); assert.match((await listens(t, d, s.port).over).out, /no comment/i); const idle = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); idle.p.kill(); await becomes(async () => (await s.state()).listening, false); d.said('k3f9', 'Larger, please', { part: 'bill' }, '2026-01-03T10:00:00.000Z')
  // Sent while nobody listened: the next one ends at once.
  await s.put('sent.json', {}); assert.match((await listens(t, d, s.port).over).out, /Larger, please/); const again = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); s.stop(); const end = await again.over; assert.equal(end.code, 1); assert.match(end.out, /stopped.*serve/i)
})
const newest = () => new Date().toISOString(), note = (id, text, on = { part: 'bill' }) => ({ id: 'rides-end-anywhere.' + id, text, on, at: newest() }), going = l => Promise.race([l.over.then(() => false), wait(500).then(() => true)])
test('what the reader writes reaches the agent by itself when they have been still for a while, all of it at once, and is not given twice', async t => {
  const d = await bill(t), s = await served(t, d, 900), hears = async l => becomes(async () => (await s.state()).listening, true); const l = listens(t, d, s.port); await hears(l)
  await s.put('comments.json', note('k3f9', 'Larger, please')); assert.equal(await going(l), true, 'not while they may write more'); await s.put('comments.json', note('p2x8', 'And darker')); assert.equal(await going(l), true)
  const { code, out } = await l.over; assert.equal(code, 0); assert.match(out, /Larger, please[\s\S]*And darker/); assert.match(out, /listen/)
  // It listens again at once, while it works on those two. They are not new, and are named when something is.
  const again = listens(t, d, s.port); await hears(); await wait(1300); assert.equal(await going(again), true); await s.put('comments.json', note('q7q7', 'Say more')); const next = (await again.over).out; assert.match(next, /q7q7\s+Say more/); assert.doesNotMatch(next, /Larger, please/); assert.match(next, /Not answered yet: k3f9, p2x8/)
  // One that is changed is new again. One that was written while nobody listened waits for whoever does.
  await s.put('comments.json', note('k3f9', 'Half as large')); await wait(1000); assert.match((await listens(t, d, s.port).over).out, /Half as large/); const idle = listens(t, d, s.port); await hears(); await s.put('comments.json', { ...note('q7q7', 'x'), text: null }); await wait(1300); assert.equal(await going(idle), true, 'taking one back is nothing to wake somebody for')
})
// Two issues, a server that soon sends, and what the page saves when the reader chooses.
const chooses = async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); await d.ok(['issue', 'Old lock']); const s = await served(t, d, 300)
  return { d, s, choose: (i, choice) => s.put('choices.json', { id: 'rides-end-anywhere.' + i, choice, at: newest() }), listen: async () => { const l = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); return l } }
}
for (const [choice, says] of [['next', /To fix first/], ['explain', /To explain first/]]) test(`"${choice}" for an issue wakes the agent as a comment does, once, and to leave one does not`, async t => {
  const { choose, listen } = await chooses(t), l = await listen(); await choose('old-lock', 'later'); await wait(600); await choose('old-lock', 'no'); await wait(600); assert.equal(await going(l), true, 'nothing to do now')
  await choose('slow-photo', choice); const { code, out } = await atOnce(l); assert.equal(code, 0, out); assert.match(out, says); assert.match(out, /- Slow photo \(slow-photo\)/); assert.doesNotMatch(out, /Old lock/)
  const again = await listen(); await wait(900); assert.equal(await going(again), true, 'it knows of that one'); again.p.kill()
})
test('what the reader takes back after the agent got it reaches the agent too, once, and what is done or was never given does not', async t => {
  const { d, choose, listen } = await chooses(t); let l = await listen(); await choose('slow-photo', 'next'); await atOnce(l)
  l = await listen(); await choose('slow-photo', 'later'); const { out } = await atOnce(l); assert.match(out, /took these back[\s\S]*- Slow photo \(slow-photo\): Fix later/); assert.doesNotMatch(out, /To fix first/)
  l = await listen(); await choose('slow-photo', null); await choose('old-lock', 'no'); await wait(900); assert.equal(await going(l), true, 'it has left that one already')
  await choose('old-lock', 'next'); assert.match((await atOnce(l)).out, /To fix first[\s\S]*Old lock/); await d.ok(['fixed', 'old-lock']); l = await listen(); await choose('old-lock', 'later'); await wait(900); assert.equal(await going(l), true, 'it is fixed'); l.p.kill()
})
test('what the reader chose in the chat is no news to the agent, and what they take back on the page then is', async t => {
  const { d, choose, listen } = await chooses(t); await d.ok(['choose', 'slow-photo', 'next', '--said', 'fix that']); await d.ok(['choose', 'old-lock', 'later', '--said', 'not now']); const l = await listen(); await choose('old-lock', 'no'); await wait(900); assert.equal(await going(l), true)
  await choose('slow-photo', null); const { out } = await atOnce(l); assert.match(out, /took these back[\s\S]*Slow photo \(slow-photo\): not decided/); assert.doesNotMatch(out, /Old lock/)
})
test('a file with the choices that is gone keeps nothing else from the agent', async t => {
  const { d, s, choose, listen } = await chooses(t); let l = await listen(); await choose('slow-photo', 'next'); await atOnce(l); fs.rmSync(path.join(d.dir(), 'choices.json')); l = await listen(); await s.put('comments.json', note('k3f9', 'Larger, please')); const { out } = await atOnce(l); assert.match(out, /Larger, please/); assert.doesNotMatch(out, /took these back/)
})
test('what is to be fixed or explained is given in full with the comments, also when nobody listened', async t => {
  const { d, choose } = await chooses(t); await choose('slow-photo', 'next'); await choose('old-lock', 'explain'); const both = /To explain first[\s\S]*Old lock[\s\S]*To fix first[\s\S]*Slow photo/
  assert.match(await d.ok(['comments']), both); const out = await d.ok(['turn', 'Next']); assert.match(out, both); assert.equal(out.split('Slow photo').length, 2, 'said once'); assert.equal(out.split('Old lock').length, 2, 'said once')
})
test('while the server runs and nobody listens, the agent is told to, and not otherwise', async t => {
  const d = await bill(t), s = await served(t, d), run = async (...a) => d.ok(a), tell = /Nobody listens.*living-summary listen/; assert.doesNotMatch(await run('turn', 'One'), tell); process.env.LIVING_SUMMARY_PORT = s.port; t.after(() => { delete process.env.LIVING_SUMMARY_PORT })
  assert.match(await run('turn', 'Two'), tell); assert.match(await run('no-issues'), tell); const l = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); assert.doesNotMatch(await run('turn', 'Three'), tell); l.p.kill()
})
test('listening needs the local server, and says so in one line', async t => {
  const d = await bill(t), r = await d.run(['listen', '--port', '1']); assert.equal(r.code, 1); assert.match(r.err, /serve/); assert.equal(r.err.trim().split('\n').length, 1)
})

// ---- On the page
let browser
before(async () => { browser = await openBrowser() }); after(() => browser?.close())
const show = async (url, width = 1280, first, ...told) => {
  const c = await browser.createBrowserContext(), p = await c.newPage(); opened.push(c); const touch = width < 500; p.errors = []; p.on('pageerror', e => p.errors.push(e.message))
  await p.setViewport({ width, height: 800, hasTouch: touch, isMobile: touch }); if (first) await p.evaluateOnNewDocument(first, ...told); await p.goto(url, { waitUntil: 'load' }); return p
}
const usable = p => becomes(() => p.$eval('.talk [data-mark]', b => b.disabled), false)
const begin = async (t, width) => { const d = await bill(t), s = await served(t, d), p = await show(s.url, width); await usable(p); return { d, s, p, all: () => Object.values(json(d.file)), last: () => Object.values(json(d.file)).at(-1) } }
// On a phone the bar fades in again when a box is left, and takes no press until then.
const marking = async p => { await becomes(() => p.$eval('.talk [data-mark]', e => e.checkVisibility({ visibilityProperty: true })), true); await p.click('.talk [data-mark]'); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('marking')), true) }
// The middle of something, or a place in it in %, after it has come into view.
const at = async (p, sel, x = 50, y = 50) => { await p.$eval(sel, e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(120); return p.$eval(sel, (e, x, y) => { const r = e.getBoundingClientRect(); return [r.left + r.width * x / 100, r.top + r.height * y / 100] }, x, y) }
const rect = (p, sel) => p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } })
const drag = async (p, a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 3 }); await p.mouse.move(...b, { steps: 3 }); await p.mouse.up() }
const near = (a, b, by = 1.5) => assert.ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= by), `${a} is not near ${b}`)
const enter = async (p, held) => { if (held) await p.keyboard.down(held); await p.keyboard.press('Enter'); if (held) await p.keyboard.up(held) }
const write = async (p, text, held) => { await becomes(() => p.evaluate(() => document.activeElement.matches('.write textarea')), true); await p.keyboard.type(text); await enter(p, held); await becomes(() => p.$('.write:not([hidden])'), null) }
const pins = p => p.$$eval('.pin', l => l.filter(e => e.checkVisibility() && !e.closest('dialog')).map(e => ({ done: e.matches('.done'), says: e.getAttribute('aria-label') })))
const now = '.shot[data-cap="Now"]', cell = '[data-part="where"] tbody tr:nth-child(2) td:nth-child(2)'

test('a click marks what was pointed at, Enter saves, and the comment is there next time and shows its words', async t => {
  const { p, last } = await begin(t); await marking(p); const [x, y] = await at(p, cell); await p.mouse.move(x, y); await wait(200)
  const a = await rect(p, '.aim'), c = await rect(p, cell); near(Object.values(a), Object.values(c), 6)
  await p.mouse.click(x, y); await write(p, 'Why no phone?'); assert.deepEqual([last().text, last().on], ['Why no phone?', { part: 'where', draw: 0, detail: 'Lock, Web' }])
  await p.keyboard.press('Escape'); const where = await rect(p, '.pin'); assert.deepEqual(await pins(p), [{ done: false, says: 'Comment: Why no phone?' }]); near([where.l, where.b], [c.r, c.t], 24)
  await p.reload(); await usable(p); await at(p, cell); near(Object.values(await rect(p, '.pin')), Object.values(where), 1); assert.equal(await p.$('.said:not([hidden])'), null)
  await p.hover('.pin'); await becomes(() => p.$eval('.said', e => e.checkVisibility() && e.querySelector('.text').textContent), 'Why no phone?'); await p.mouse.move(5, 400); await becomes(() => p.$('.said:not([hidden])'), null); assert.deepEqual(p.errors, [])
})
test('on a picture a click marks all of it, as the outline says, and a drag a box, in % of it, and its file is named', async t => {
  const { d, p, last } = await begin(t); await marking(p); const outlined = async () => Object.values(await rect(p, '.aim')), [cx, cy] = await at(p, now, 40, 30); await p.mouse.move(cx, cy); await wait(200); const shows = await outlined(); near(shows, Object.values(await rect(p, now + ' img')), 6); await p.mouse.click(cx, cy); await becomes(() => p.evaluate(() => document.activeElement.matches('.write textarea')), true); near(await outlined(), shows, 1); await write(p, 'All of it'); assert.deepEqual([last().on.img, last().on.picture, last().on.box], [d.img, 'Now', undefined])
  // Drawn from the lower right, and beyond the picture's edge.
  await drag(p, await at(p, now, 80, 60), await at(p, now, 20, 50)); await write(p, 'This row'); near(last().on.box, [20, 50, 60, 10])
  await drag(p, await at(p, now, 70, 70), await at(p, now, 120, 80)); await write(p, 'The edge'); near(last().on.box, [70, 70, 30, 10])
  assert.equal(await p.$eval('#full', e => e.open), false); assert.equal((await pins(p)).length, 3); const m = await rect(p, '.pin'), s = await at(p, now, 100, 0); near([m.l, m.b], s, 24); assert.deepEqual(p.errors, [])
})
test('in the open picture a comment lands on the same place, also when it is zoomed in and moved', async t => {
  const { d, p, last } = await begin(t); await p.mouse.click(...await at(p, now)); await wait(400); await p.click('#full [data-mark]'); const pic = '.pan img', place = async (x, y) => { const r = await rect(p, pic); return [r.l + (r.r - r.l) * x / 100, r.t + (r.b - r.t) * y / 100] }
  await p.mouse.click(...await place(40, 30)); await write(p, 'Here'); assert.equal(last().on.box, undefined); assert.equal(last().on.img, d.img)
  await p.keyboard.press('Escape'); assert.equal(await p.$eval('#full', e => e.open), true, 'Escape ends the marking first'); const [zx, zy] = await place(50, 50); await p.mouse.move(zx, zy); await p.keyboard.down('Control'); await p.mouse.wheel({ deltaY: -40 }); await p.mouse.wheel({ deltaY: -40 }); await p.mouse.wheel({ deltaY: -40 }); await p.keyboard.up('Control'); await wait(200)
  const big = await rect(p, pic); assert.ok(big.r - big.l > 1000, 'zoomed'); await p.click('#full [data-mark]'); const was = await rect(p, pic); await drag(p, await place(45, 45), await place(60, 55)); assert.deepEqual(await rect(p, pic), was, 'a drag marks, and does not move the picture'); await write(p, 'This part'); near(last().on.box, [45, 45, 15, 10], .5)
  const pin = await p.$$eval('#full .pin', l => l.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.bottom] })), want = await place(60, 45); assert.equal(pin.length, 2); near(pin[1], want, 6); await p.mouse.wheel({ deltaX: 60, deltaY: 40 }); await wait(150); near((await p.$$eval('#full .pin', l => l.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.bottom] })))[1], await place(60, 45), 6)
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await becomes(() => p.$eval('#full', e => e.open), false); assert.equal((await pins(p)).length, 2); assert.deepEqual(p.errors, [])
})
test('everything in every drawing can be marked, and is found again', async t => {
  const parts = Object.entries(attachments).map(([id, d]) => ({ id, kind: 'now', title: `About ${id}`, text: 'More.', turns: ['return'], attachments: [d.example] })), dir = temp(t, 'ls-page-'), s = { ...task, parts }, home = path.join(dir, 'bikes'), file = path.join(home, 'comments.json')
  fs.mkdirSync(home); fs.writeFileSync(path.join(home, 'index.html'), page({ summaries: [s] })); const { serve } = await import('../skills/living-summary/src/serve.mjs'), h = serve(home); await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { h.closeAllConnections(); h.close() })
  const url = `http://127.0.0.1:${h.address().port}/`, p = await show(url); await usable(p); await marking(p); const part = n => `[data-part="${n}"] `
  const list = [['cost', '.cost>div:nth-child(2)', { detail: 'Storage for photos in a month' }], ['decision', 'figure:nth-child(2) li:nth-child(2) b', { detail: 'Inside the city · A photo, then the ride ends', side: 'Now' }], ['decision', 'figure:nth-child(1) .node', { detail: 'Where was the bike left?', side: 'Before' }], ['lanes', '.call.is.new .txt', { detail: 'Send photo and place', side: 'Now' }], ['moved', 'li:nth-child(2) b', { detail: 'Map · Own sum, without the fee · Uses it' }], ['relations', '[data-id="Ride.riders"] span', { detail: 'Ride.riders' }], ['relations', '[data-id="Ride.price"]>span', { detail: 'Ride.price', nth: 1 }], ['relations', 'section:nth-of-type(1) h4 span', { detail: 'Ride' }], ['states', '[data-id=pause]', { detail: 'Paused' }], ['states', '.links text.new', { detail: 'Photo sent' }], ['table', 'tbody tr:nth-child(3) th', { detail: 'Lock over Bluetooth' }], ['table', 'tbody tr:nth-child(3) td:last-child', { detail: 'Lock over Bluetooth, Android' }], ['timeline', '.track:nth-child(3)>span', { detail: 'Photo' }], ['flow', 'li:nth-child(3) p', { detail: 'Wrong photo, so back' }], ['flow', 'li:nth-child(5) .shot', { picture: 'Done' }], ['pair', 'figcaption>span', {}], ['howto', 'li:nth-child(1) b', { detail: 'Shift · Hold it over the picture · The other one shows through' }], ['quote', 'blockquote p', { detail: 'I can never see what you did. Show me, so that I get it at once.' }]]
  const saved = () => Object.values(json(file)); for (const [n, sel, want] of list) { await p.mouse.click(...await at(p, part(n) + sel)); await write(p, 'x'); assert.deepEqual(saved().at(-1).on, { part: n, draw: 0, ...want }) }
  await p.mouse.click(...await at(p, part('cost') + 'h2', 5)); await write(p, 'x'); assert.deepEqual(saved().at(-1).on, { part: 'cost' }); await p.mouse.click(...await at(p, part('cost') + '>p', 2)); await write(p, 'x'); assert.deepEqual(saved().at(-1).on, { part: 'cost', detail: 'More.' })
  await p.mouse.click(...await at(p, '[data-about="old-locks"] b')); await write(p, 'x'); assert.deepEqual(saved().at(-1).on, { issue: 'old-locks', marked: true }); await p.keyboard.press('Escape')
  const places = () => p.$$eval('.pin', l => l.map(e => { const r = e.getBoundingClientRect(); return [e.dataset.key, Math.round(r.left), Math.round(r.top + scrollY)].join() }).sort()); await p.evaluate(() => scrollTo(0, 0)); await wait(200); const was = await places(); assert.equal(was.length, list.length + 3)
  await p.reload(); await usable(p); await wait(500); assert.deepEqual(await places(), was); assert.deepEqual(p.errors, [])
})
for (const w of [1280, 765, 390]) test('marking, writing and reading a comment moves nothing, and all of it fits, at ' + w, async t => {
  const { d, p } = await begin(t, w), places = () => p.$$eval('main *:not(.talk *),.task,.rail', x => x.filter(e => !e.closest('svg')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName, ...[r.left, r.top + scrollY, r.width, r.height].map(Math.round)].join() }).concat(document.documentElement.scrollHeight, document.documentElement.scrollWidth))
  await p.$eval(cell, e => e.scrollIntoView({ block: 'center' })); await wait(300); const was = await places(), same = async why => { await wait(250); assert.deepEqual(await places(), was, why); assert.deepEqual(await p.$$eval('.said,.write,.pin,.aim,.talk button', l => l.filter(e => e.checkVisibility()).map(e => [e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < 0 || r.right > innerWidth)).map(([c]) => c)), [], why) }
  const press = async (sel, ...a) => { const at_ = await p.$eval(sel, (e, x, y) => { const r = e.getBoundingClientRect(); return [r.left + r.width * x / 100, r.top + r.height * y / 100] }, ...(a.length ? a : [50, 50])); w < 500 ? await p.touchscreen.tap(...at_) : await p.mouse.click(...at_) }
  await press('.talk [data-mark]'); await same('marking'); await press(cell); await becomes(() => p.evaluate(() => document.activeElement.matches('.write textarea')), true); await same('writing'); await p.keyboard.type('One\n'.trim()); await p.keyboard.down('Shift'); await p.keyboard.press('Enter'); await p.keyboard.up('Shift'); await p.keyboard.type('two'); await same('two lines'); await p.keyboard.press('Enter'); await becomes(() => Object.values(json(d.file))[0]?.text, 'One\ntwo'); await same('saved')
  await press('.talk [data-mark]'); await press('.pin'); await becomes(() => p.$eval('.said', e => e.checkVisibility()), true); await same('read')
  const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), b = q('.talk [data-mark]'), w = q('.talk .wait'), low = [...document.querySelectorAll('.talk button,.said button,.pin')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect().height); return { seen: b.top > 0 && b.bottom <= innerHeight, wait: w.bottom <= b.top, cut: [...document.querySelectorAll('.talk *,.said *')].filter(e => e.checkVisibility() && e.clientWidth && e.scrollWidth > e.clientWidth + 1).length } }); assert.deepEqual(r, { seen: true, wait: true, cut: 0 })
})
test('the button lies beside what is left to decide, and covers nothing of it', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); d.said('k3f9', 'Larger', { part: 'bill' }); const s = await served(t, d)
  for (const w of [1280, 641, 390, 360]) for (const y of [0, 1e6]) { const p = await show(s.url, w); await usable(p); await p.evaluate(y => scrollTo(0, y), y); await wait(200); const [b, i, c] = [await rect(p, '.talk [data-mark]'), await rect(p, '.tally'), await rect(p, '.talk .wait')]; assert.ok(b.r <= i.l && b.l >= 0 && Math.abs(b.t - i.t) < 1 && c.b <= i.t && c.l >= 0 && c.r <= w, JSON.stringify([w, y, b, i, c])); if (y) { const r = await rect(p, '.issue'); assert.ok(r.b <= c.t, `at the end nothing of the last issue is covered, at ${w}`) } await p.close() }
})
test('while marking, a click on the page does nothing else, and Escape or the button ends it', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); const s = await served(t, d), p = await show(s.url); await usable(p); await becomes(() => p.$eval('[data-choose=no]', b => b.disabled), false); await marking(p); const on = () => p.evaluate(() => document.documentElement.classList.contains('marking')); assert.match(await p.$eval('.hint', e => e.checkVisibility() && e.textContent), /draw a box/)
  await p.mouse.click(...await at(p, '[data-choose=no]')); await p.keyboard.press('Escape'); assert.equal(await p.$('.write:not([hidden])'), null); assert.equal(await p.$eval('.issue', e => e.dataset.choice), ''); await p.mouse.click(...await at(p, now)); await p.keyboard.press('Escape'); assert.equal(await p.$eval('#full', e => e.open), false); assert.equal(await on(), true)
  await p.keyboard.press('Escape'); assert.equal(await on(), false); await p.mouse.click(...await at(p, '[data-choose=no]')); await becomes(() => p.$eval('.issue', e => e.dataset.choice), 'no'); await marking(p); await p.click('.talk [data-mark]'); assert.equal(await on(), false); await p.mouse.click(...await at(p, now)); await becomes(() => p.$eval('#full', e => e.open), true); assert.deepEqual(json(d.file), {})
})
test('with the keyboard the arrows go from one thing to the next, and Enter marks it', async t => {
  const { p, last } = await begin(t); await p.focus('.talk [data-mark]'); await p.keyboard.press('Enter'); const says = () => p.$eval('.notes [role=status]', e => e.textContent)
  await p.keyboard.press('ArrowDown'); assert.match(await says(), /Station replaced by a photo/); await p.keyboard.press('ArrowDown'); assert.match(await says(), /As it was asked/); await p.keyboard.press('ArrowUp'); assert.match(await says(), /Station replaced/); for (let n = 0; n < 40 && !/Lock, Web/.test(await says()); n++) await p.keyboard.press('ArrowDown')
  assert.match(await says(), /Lock, Web/); await wait(600); const a = await rect(p, '.aim'); assert.ok(a.t > 60 && a.b < 800, 'it comes into view'); await p.keyboard.press('Enter'); await write(p, 'By keyboard'); assert.equal(last().on.detail, 'Lock, Web'); await p.keyboard.press('Escape')
  await p.focus('.pin'); await becomes(() => p.$eval('.said', e => e.checkVisibility()), true); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Change'); await p.keyboard.press('Escape'); assert.equal(await p.$('.said:not([hidden])'), null)
})
test('with a finger, a drag on a picture draws a box and scrolls nothing, and a drag beside it scrolls and marks nothing', async t => {
  const { p, last, all } = await begin(t, 390); await p.touchscreen.tap(...await at(p, '.talk [data-mark]')); const c = await p.createCDPSession(), swipe = async (a, b) => { const send = (type, q) => c.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] }); await send('touchStart', a); for (let k = 1; k <= 8; k++) { await send('touchMove', [a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8]); await wait(16) } await send('touchEnd') }
  await p.$eval(now, e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 200)); await wait(200); const y = () => p.evaluate(() => scrollY), was = await y(), r = await rect(p, now), q = (x, y) => [r.l + (r.r - r.l) * x / 100, r.t + (r.b - r.t) * y / 100]
  await swipe(q(20, 60), q(80, 30)); await write(p, 'This'); near(last().on.box, [20, 30, 60, 30], 3); assert.equal(await y(), was); await swipe([195, 640], [195, 340]); await wait(300); assert.notEqual(await y(), was); assert.equal(all().length, 1); assert.equal(await p.$('.write:not([hidden])'), null)
})
test('a comment is changed and taken back by the reader until it is answered', async t => {
  const { d, p, s } = await begin(t); d.said('k3f9', 'Larger', { part: 'bill' }); d.said('done', 'Why?', { part: 'where' }); await d.ok(['answer', 'done', 'Because of <b>this</b>.']); await p.reload(); await usable(p); assert.deepEqual(await pins(p), [{ done: false, says: 'Comment: Larger' }, { done: true, says: 'Comment: Why? Answer: Because of <b>this</b>.' }])
  const look = async sel => { await p.$eval(sel, e => e.scrollIntoView({ block: 'center' })); await wait(200); await p.click(sel); await becomes(() => p.$eval('.said', e => e.checkVisibility()), true); return p.$eval('.said', e => e.innerText) }
  const said = await look('.pin.done'); assert.match(said, /Why\?[\s\S]*Return[\s\S]*Because of <b>this<\/b>\./); assert.equal(await p.$$eval('.said button', b => b.filter(e => e.checkVisibility()).length), 0); await p.keyboard.press('Escape')
  await look('.pin:not(.done)'); await p.click('.said [data-change]'); await becomes(() => p.$eval('.write textarea', e => e.value), 'Larger'); await p.keyboard.press('End'); await write(p, ', please'); assert.equal(json(d.file)['rides-end-anywhere.k3f9'].text, 'Larger, please'); assert.deepEqual(json(d.file)['rides-end-anywhere.k3f9'].on, { part: 'bill' })
  await look('.pin:not(.done)'); await p.click('.said [data-undo]'); await becomes(async () => (await pins(p)).length, 1); assert.equal(json(d.file)['rides-end-anywhere.k3f9'].text, null)
  // An answer that comes while the page is open shows without loading it again.
  d.said('p2x8', 'And this?', { part: 'bill' }); await becomes(async () => (await pins(p)).filter(x => !x.done).length, 1); await d.ok(['answer', 'p2x8', 'Done.']); await becomes(async () => (await pins(p)).filter(x => x.done).length, 2); void s
})
test('on a picture that was replaced, or when what was marked is gone, the comment is on its part, else at the top, and says so', async t => {
  const d = await bill(t); d.said('aaaa', 'On the old one', photo('0123456789ab.jpg')); d.said('bbbb', 'A row that is gone', { part: 'where', draw: 0, detail: 'Station, Web' }); d.said('cccc', 'A part that is gone', { part: 'lost', draw: 0 }); d.said('dddd', 'A live one', { part: 'bill', live: { width: 390 } }); const { url } = await served(t, d), p = await show(url); await usable(p)
  const key = k => `.pin[data-key="rides-end-anywhere.${k}"]`, close = async (k, sel) => { const a = await rect(p, key(k)), b = await rect(p, sel); assert.ok(a.b > b.t - 30 && a.t < b.b + 10, k) }; await close('aaaa', '[data-part=bill] h2'); await close('dddd', '[data-part=bill] h2'); await close('bbbb', '[data-part=where] h2'); const top = await rect(p, key('cccc')); assert.ok(top.t < 130 && top.t > 60)
  const boxes = await p.$$eval('.pin', l => l.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top] })); for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 18, 'none lies on another')
  await p.hover(key('aaaa')); await becomes(() => p.$eval('.said', e => e.checkVisibility() && e.innerText.split(/\s*\n\s*/)), ['On the old one', 'Made on an earlier picture: Now', 'Change', 'Take back']); assert.equal(await p.evaluate(() => document.querySelector('.aim').checkVisibility()), false)
})
test('a comment on a picture that is out of sight is on its drawing, and goes back when the picture is there', async t => {
  const { d, p } = await begin(t); d.said('k3f9', 'Before', { ...photo(d.saved().parts[0].attachments[0].before), picture: 'Before' }); await becomes(async () => (await pins(p)).length, 1); await at(p, now); const was = await rect(p, '.pin'); await p.select('.compare', 'peek'); await wait(700); const other = await rect(p, '.pin'); assert.ok(Math.hypot(other.l - was.l, other.t - was.t) > 40)
  await p.select('.compare', 'side'); await wait(700); near(Object.values(await rect(p, '.pin')), Object.values(was), 1)
})
test('how many wait is always in sight and leads to them, and what is said about the agent is true', async t => {
  const { d, s, p } = await begin(t); const pill = () => p.$eval('.talk .wait', e => e.checkVisibility() ? e.innerText.replace(/\s*\n\s*/g, ' | ') : ''); assert.equal(await pill(), ''); d.said('k3f9', 'Larger', photo(d.img), newest()); d.said('p2x8', 'Why?', { part: 'where', draw: 0, detail: 'Lock, Web' }, newest())
  await becomes(pill, '2 comments wait | Saved. Read in the next turn.'); const seen = () => p.$eval('.said', e => e.checkVisibility() && e.querySelector('.text').textContent); await p.click('.wait .count'); await becomes(seen, 'Larger'); await p.click('.wait .count'); await becomes(seen, 'Why?'); const r = await rect(p, cell); assert.ok(r.t > 60 && r.b < 700); await p.keyboard.press('Escape')
  const l = listens(t, d, s.port); await becomes(pill, '2 comments wait | The agent gets them soon | Send now'); await p.click('[data-send]'); assert.match((await l.over).out, /Larger[\s\S]*Why\?/); const busy = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); await becomes(pill, '2 comments wait | The agent has read them'); await wait(2300); assert.equal(await pill(), '2 comments wait | The agent has read them', 'also when it listens again'); busy.p.kill(); await d.ok(['answer', 'k3f9', 'Done.']); await d.ok(['answer', 'p2x8', 'Done.']); await becomes(pill, '2 comments answered | See the answers'); assert.deepEqual(p.errors, [])
})
// What it gets long before the reader has been still for long enough.
const atOnce = l => Promise.race([l.over, wait(15000).then(() => assert.fail('It was not sent at once'))])
const heard = s => becomes(async () => (await s.state()).listening, true)
for (const held of ['Meta', 'Control']) test('Enter saves a comment on a marked place, and with ' + held + ' the agent has it at once', async t => {
  const { d, s, p, last } = await begin(t), l = listens(t, d, s.port); await heard(s); await marking(p); await p.mouse.click(...await at(p, cell)); await write(p, 'Why this one?'); assert.equal(last().text, 'Why this one?'); assert.equal(await going(l), true, 'Enter alone waits')
  await p.mouse.click(...await at(p, now)); await write(p, 'Larger', held); const { code, out } = await atOnce(l); assert.equal(code, 0); assert.match(out, /Why this one\?[\s\S]*Larger/); await becomes(() => p.$eval('.wait small', e => e.textContent), 'The agent has read them'); assert.deepEqual(p.errors, [])
})
test('"Fix" on the page reaches the agent that listens without a word in the chat', async t => {
  const { d, s, listen } = await chooses(t), p = await show(s.url); await usable(p); const l = await listen(), fix = '[data-about="slow-photo"] [data-choose=next]'; await becomes(() => p.$eval(fix, b => b.disabled), false)
  assert.equal(await p.$eval(fix, b => b.textContent), 'Fix'); await p.$eval(fix, b => b.scrollIntoView({ block: 'center' })); await p.click(fix); const { code, out } = await atOnce(l); assert.equal(code, 0, out); assert.match(out, /To fix first[\s\S]*Slow photo/); assert.match(await d.ok(['show']), /slow-photo {2}\[Fix\]/); assert.deepEqual(p.errors, [])
})
test('a suggested fix that is accepted on the page reaches the agent that listens, in its own words, and so does another one after it', async t => {
  const { d, s, listen } = await chooses(t); for (const f of ['Send it smaller', 'Send it afterwards']) await d.ok(['suggest', 'slow-photo', f, '--text', 'It takes a second.']); const p = await show(s.url), press = f => p.$eval(`[data-accept="${f}"]`, b => b.click()); await usable(p); await becomes(() => p.$eval('[data-accept]', b => b.disabled), false)
  let l = await listen(); await press('send-it-smaller'); assert.match((await atOnce(l)).out, /To fix first[\s\S]*Slow photo[\s\S]*do it in this way: Send it smaller \(send-it-smaller\)\. It takes a second/)
  l = await listen(); await press('send-it-afterwards'); const { out } = await atOnce(l); assert.match(out, /Send it afterwards/); assert.doesNotMatch(out, /smaller/); assert.deepEqual(p.errors, [])
})
test('in an artifact, a suggested fix that is accepted is saved in its database and named to the agent, and so is another one after it', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); for (const f of ['Send it smaller', 'Send it afterwards']) await d.ok(['suggest', 'slow-photo', f, '--text', 'It takes a second.']); await d.ok(['page'])
  const { shown, says } = byHand(d), p = await shown('available'), press = f => p.$eval(`[data-accept="${f}"]`, b => b.click()), send = async n => { await becomes(() => p.$eval('[data-send]', b => b.checkVisibility()), true); await p.click('[data-send]'); await becomes(() => p.evaluate(() => window.calls.length), n); return p.evaluate(() => window.calls.at(-1).text) }
  await usable(p); await becomes(() => p.$eval('[data-accept]', b => b.disabled), false); await press('send-it-smaller'); await becomes(() => p.evaluate(() => window.saved.choices?.['rides-end-anywhere.slow-photo']?.fix), 'send-it-smaller'); assert.match(await send(1), /To fix: slow-photo \(as suggested: send-it-smaller\)\.$/)
  await press('send-it-afterwards'); assert.match(await send(2), /as suggested: send-it-afterwards/); await becomes(() => says(p), '1 choice waits | Sent to the agent'); const got = await p.evaluate(() => window.saved), q = await shown('available'); await usable(q)
  // In a later visit the page knows what was sent.
  await q.evaluate(got => { for (const c of ['choices', 'sent']) for (const [id, x] of Object.entries(got[c])) window.elsewhere(c, id, x) }, got); await becomes(() => says(q), '1 choice waits | Sent to the agent'); assert.equal(await q.$eval('.fixes small', e => e.textContent), 'Accepted: Send it afterwards'); assert.deepEqual([...p.errors, ...q.errors], [])
})
test('Cmd+Enter in the box of an issue or a question sends what it says then, and what was saved in it before', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); await d.ok(['question', 'Is it large enough?', '--text', 'The photo.']); const s = await served(t, d), p = await show(s.url); await usable(p); let l = listens(t, d, s.port); await heard(s); const box = id => `[data-about="${id}"] .own textarea`
  // Saved a moment ago, and more was written since: both in one go.
  await p.focus(box('slow-photo')); await p.keyboard.type('Make it'); await enter(p); await p.keyboard.type(' fast'); await enter(p, 'Meta'); assert.match((await atOnce(l)).out, /Make it fast/); assert.equal(await p.$eval(box('slow-photo'), e => e.value), 'Make it fast')
  // Nothing was changed since it was saved.
  l = listens(t, d, s.port); await heard(s); await p.focus(box('is-it-large-enough')); await p.keyboard.type('Yes'); await enter(p); await becomes(async () => Object.keys((await s.state()).comments).length, 2); assert.equal(await going(l), true); await enter(p, 'Meta'); const { out } = await atOnce(l); assert.match(out, /Yes/); assert.doesNotMatch(out, /Make it fast/); assert.deepEqual(p.errors, [])
})
test('Cmd+Enter wakes nobody when there is nothing new, or when it could not be saved', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); const s = await served(t, d), p = await show(s.url); await usable(p); const l = listens(t, d, s.port), box = '[data-about="slow-photo"] .own textarea'; await heard(s)
  await p.focus(box); await enter(p, 'Meta'); assert.equal(await going(l), true, 'empty')
  await p.evaluate(() => { const f = fetch; window.asked = []; window.fetch = (u, o) => { if (o?.method === 'PUT') window.asked.push(String(u)); return /comments/.test(u) && o?.method === 'PUT' ? Promise.resolve(new Response('', { status: 500 })) : f(u, o) } }); await p.keyboard.type('Keep me'); await enter(p, 'Meta'); await becomes(() => p.$eval('[data-about="slow-photo"] .own', e => e.classList.contains('failed')), true); assert.equal(await going(l), true, 'not saved'); assert.equal((await p.evaluate(() => window.asked)).filter(u => /sent/.test(u)).length, 0); assert.equal(await p.$eval(box, e => e.value), 'Keep me'); l.p.kill()
})
test('what could not be saved keeps its words and says so, and where nothing can be saved nothing can be marked', async t => {
  const { d, p } = await begin(t); await marking(p); await p.mouse.click(...await at(p, cell)); await p.evaluate(() => { const f = fetch; window.fetch = (u, o) => o?.method === 'PUT' ? Promise.resolve(new Response('', { status: 500 })) : f(u, o) }); await p.keyboard.type('Keep me'); await p.keyboard.press('Enter'); await becomes(() => p.$eval('.write [role=alert]', e => e.textContent), 'Not saved. Try again.'); assert.equal(await p.$eval('.write textarea', e => e.value), 'Keep me'); assert.deepEqual(json(d.file), {})
  // A click beside it loses nothing that was written.
  await p.mouse.click(...await at(p, now)); assert.equal(await p.$eval('.write textarea', e => e.value), 'Keep me'); await p.keyboard.press('Escape'); assert.equal(await p.$('.write:not([hidden])'), null)
  d.said('k3f9', 'Larger', { part: 'bill' }); await d.ok(['page']); const f = await show(await website(t, d.dir(), 500)); await wait(400); assert.equal(await f.$eval('.talk [data-mark]', b => b.disabled), true); assert.equal((await pins(f)).length, 1); await f.hover('.pin'); await becomes(() => f.$eval('.said', e => e.checkVisibility()), true); assert.equal(await f.$$eval('.said button', b => b.filter(e => e.checkVisibility()).length), 0)
})
test('in an artifact a comment is saved in its database, and what else is there is left alone', async t => {
  const d = await bill(t); d.said('done', 'Why?', { part: 'where' }); await d.ok(['answer', 'done', 'So.']); await d.ok(['page']); const p = await show(pathToFileURL(path.join(d.dir(), 'index.html')).href, 1280, () => {
    const all = {}, hear = {}, tell = c => (hear[c] || []).forEach(f => f({ docs: Object.entries(all[c] || {}).map(([id, x]) => ({ id, data: () => x })), metadata: { fromCache: false } })); window.saved = all; window.elsewhere = (c, id, x) => { (all[c] ||= {})[id] = x; tell(c) }
    window.claude = { use: async n => n === 'db' ? { collection: c => ({ onSnapshot: f => { (hear[c] ||= []).push(f); setTimeout(tell, 20, c) }, doc: id => ({ get: async () => ({ exists: false }), set: async x => window.elsewhere(c, id, x) }) }) } : null }
  }); await usable(p); await marking(p); await p.mouse.click(...await at(p, cell)); await write(p, 'From afar', 'Control'); const [id, x] = await p.evaluate(() => Object.entries(window.saved.comments)[0]); assert.match(id, /^rides-end-anywhere\.[a-z0-9]{4}$/); assert.equal(x.text, 'From afar'); assert.deepEqual(Object.keys(x).sort(), ['at', 'on', 'text']); assert.equal((await pins(p)).length, 2)
  await p.evaluate(() => { window.elsewhere('comments', 'rides-end-anywhere.zzzz', { text: 'Another reader', on: { part: 'bill' }, at: '2026-01-01T10:00:00.000Z' }); window.elsewhere('comments', 'rides-end-anywhere.yyyy', { text: 7, on: null, at: 'x' }); window.elsewhere('comments', 'rides-end-anywhere.xxxx', { text: 'No box', on: { part: 'bill', picture: 'Now', box: 'x' }, at: '2026-01-01T10:00:00.000Z' }) }); assert.equal((await pins(p)).length, 3); assert.equal(await p.$eval('.wait', e => e.innerText.replace(/\s*\n\s*/g, ' | ')), '2 comments wait | Saved. Read in the next turn.')
  const f = path.join(d.cwd, 'got.txt'); fs.writeFileSync(f, JSON.stringify({ id, data: x })); await d.ok(['take', 'got.txt']); assert.match(await d.ok(['comments']), /From afar/); assert.deepEqual(p.errors, [])
})
// The page of a summary as an artifact, on a platform that can bring the agent back to the chat, or not (can).
const byHand = d => {
  const shown = can => show(pathToFileURL(path.join(d.dir(), 'index.html')).href, 1280, can => {
    const all = {}, hear = {}, tell = c => (hear[c] || []).forEach(f => f({ docs: Object.entries(all[c] || {}).map(([id, x]) => ({ id, data: () => x })), metadata: { fromCache: false } })); window.saved = all; window.can = can; window.calls = []; window.elsewhere = (c, id, x) => { (all[c] ||= {})[id] = x; tell(c) }
    const db = { collection: c => ({ onSnapshot: f => { (hear[c] ||= []).push(f); setTimeout(tell, 20, c) }, doc: id => ({ get: async () => ({ exists: false }), set: async x => window.elsewhere(c, id, x) }) }) }
    const comments = { canSendToClaude: async () => window.can, anchorFor: async e => ({ path: e.className, x: 0, y: 0 }), sendToClaude: async o => { if (window.refuse) throw { code: window.refuse }; window.calls.push(o); return { threadId: 't1' } } }
    window.claude = { use: async n => n === 'db' ? db : n === 'comments' ? comments : null }
  }, can), says = p => p.$eval('.wait', e => e.innerText.replace(/\s*\n\s*/g, ' | ')), note = async (p, text) => { await marking(p); await p.mouse.click(...await at(p, cell)); await write(p, text); await p.keyboard.press('Escape') }
  return { shown, says, note }
}
test('in an artifact the reader can send what waits, one thread for each visit, and is told when it did not go', async t => {
  const d = await bill(t); await d.ok(['page']); const { shown, says, note } = byHand(d), p = await shown('available'); await usable(p); await note(p, 'Larger'); await becomes(() => says(p), '1 comment waits | Saved. Read in the next turn. | Send now'); assert.deepEqual(await p.evaluate(() => window.calls), [])
  await p.click('[data-send]'); await becomes(() => says(p), '1 comment waits | Sent to the agent'); const [one] = await p.evaluate(() => window.calls), id = await p.evaluate(() => Object.keys(window.saved.comments)[0].split('.')[1]); assert.match(one.text, new RegExp(`1 comment waits.*rides-end-anywhere.*${id}`)); assert.doesNotMatch(one.text, /Larger/); assert.equal(one.anchor.path, 'talk')
  assert.match(await p.evaluate(() => window.saved.sent['rides-end-anywhere'].at), /^\d{4}-/)
  // One more: there is something to send again, in the same thread.
  await p.evaluate(() => { window.refuse = 'consent_required' }); await note(p, 'And bold'); await becomes(() => p.$eval('[data-send]', b => b.checkVisibility()), true); await p.click('[data-send]'); await becomes(() => says(p), '2 comments wait | Not allowed. Read in the next turn. | Send now')
  await p.evaluate(() => { window.refuse = null }); await p.click('[data-send]'); await becomes(() => says(p), '2 comments wait | Sent to the agent'); await note(p, 'Third'); await becomes(() => p.$eval('[data-send]', b => b.checkVisibility()), true); await p.click('[data-send]'); await becomes(() => p.evaluate(() => window.calls.length), 3); assert.equal((await p.evaluate(() => window.calls[2])).threadId, 't1'); assert.deepEqual(p.errors, [])
  // Where it cannot be sent, nothing says that it can.
  for (const can of ['no_session', 'writers_only', 'off']) { const q = await shown(can); await usable(q); await note(q, 'Larger'); await becomes(() => says(q), '1 comment waits | Saved. Read in the next turn.') }
})
test('in an artifact, what waits leads to a choice that is not shown, and shows it', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo', '--tag', 'Photos']); await d.ok(['issue', 'Paid twice', '--tag', 'Paying']); await d.ok(['page']); const { shown, says } = byHand(d), p = await shown('available'), seen = () => p.$$eval('.issue', l => l.filter(e => e.checkVisibility()).map(e => e.dataset.about))
  await usable(p); await becomes(() => p.$eval('[data-choose]', b => b.disabled), false); await p.$eval('[data-about="slow-photo"] [data-choose=next]', b => b.click()); await p.select('.only', 'Paying'); await becomes(seen, ['paid-twice']); await glided(p); await becomes(() => says(p), '1 choice waits | Saved. Read in the next turn. | Send now')
  await p.click('.count'); await becomes(seen, ['slow-photo', 'paid-twice']); await becomes(async () => { const r = await rect(p, '[data-about="slow-photo"]'); return r.t >= 0 && r.b <= 800 }, true); assert.deepEqual(p.errors, [])
})
test('in an artifact the reader can send what they chose that the agent has to know, also without a comment', async t => {
  const d = await bill(t); for (const i of ['Slow photo', 'Old lock', 'Paid twice']) await d.ok(['issue', i]); await d.ok(['question', 'Which colour?', '--text', 'The lock is grey or green.']); await d.ok(['choose', 'old-lock', 'next', '--said', 'Fix it']); await d.ok(['page'])
  const { shown, says, note } = byHand(d), p = await shown('available'), choose = (p, id, c) => p.$eval(`[data-about="${id}"] [data-choose="${c}"]`, b => b.click()), texts = () => p.evaluate(() => window.calls.map(c => c.text)), quiet = p => p.$eval('.wait', e => e.hidden)
  // What the agent knew when it made the page, and what it need not know, is not sent.
  await usable(p); await becomes(() => p.$eval('[data-choose]', b => b.disabled), false); assert.equal(await quiet(p), true); await choose(p, 'paid-twice', 'later'); await wait(200); assert.equal(await quiet(p), true)
  await choose(p, 'slow-photo', 'next'); await becomes(() => says(p), '1 choice waits | Saved. Read in the next turn. | Send now'); await p.click('.count'); await wait(700); const r = await rect(p, '[data-about="slow-photo"]'); assert.ok(r.t >= 0 && r.b <= 800, JSON.stringify(r))
  await choose(p, 'old-lock', 'next'); await choose(p, 'which-colour', 'skip'); await becomes(() => says(p), '3 choices wait | Saved. Read in the next turn. | Send now'); assert.deepEqual(await texts(), [])
  await p.click('[data-send]'); await becomes(() => says(p), '3 choices wait | Sent to the agent'); const [one] = await texts(); assert.match(one, /^3 choices wait in the living summary “rides-end-anywhere”/); assert.match(one, /To fix: slow-photo\. Skipped: which-colour\. Taken back: old-lock\.$/); assert.doesNotMatch(one, /paid-twice|omment waits/)
  // Chosen again as it was is nothing new. Sent once, it is not sent again with a comment.
  await choose(p, 'slow-photo', 'next'); await becomes(() => p.$eval('[data-send]', b => b.checkVisibility()), true); await choose(p, 'slow-photo', 'next'); await becomes(() => says(p), '3 choices wait | Sent to the agent')
  await note(p, 'Larger'); await becomes(() => says(p), '1 comment, 3 choices | Saved. Read in the next turn. | Send now'); 
  // There is room for the words, on a narrow phone too.
  for (const width of [360, 1280]) { await p.setViewport({ width, height: 800 }); await wait(200); const c = await rect(p, '[data-send]'); assert.ok(c.r <= width, JSON.stringify([width, c])); for (const says of [null, '12 comments, 10 choices']) assert.deepEqual(await p.$eval('.wait', (w, says) => { const b = w.querySelector('b'), was = b.textContent; if (says) b.textContent = says; const r = document.createRange(); r.selectNodeContents(b); const over = r.getBoundingClientRect().right > w.querySelector('[data-send]').getBoundingClientRect().left; b.textContent = was; return over }, says), false, says) }
  await p.click('[data-send]'); await becomes(() => says(p), '1 comment, 3 choices | Sent to the agent'); const two = (await texts())[1]; assert.match(two, /^1 comment waits in .*Comments: [a-z0-9]{4}\.$/)
  await choose(p, 'slow-photo', 'explain'); await becomes(() => p.$eval('[data-send]', b => b.checkVisibility()), true); await p.click('[data-send]'); await becomes(async () => (await texts()).length, 3); assert.match((await texts())[2], /To explain: slow-photo\.$/); assert.deepEqual(p.errors, [])
  // In a later visit the page knows what was sent.
  const got = await p.evaluate(() => window.saved), q = await shown('available'); await usable(q); await q.evaluate(got => { for (const c of ['choices', 'sent']) for (const [id, x] of Object.entries(got[c])) window.elsewhere(c, id, x) }, got); await becomes(() => says(q), '3 choices wait | Sent to the agent')
  const off = await shown('off'); await usable(off); await choose(off, 'slow-photo', 'next'); await wait(300); assert.equal(await quiet(off), true)
})
test('a mark at the edge of a phone stays on the page, does not widen it, and covers no word beside a title', async t => {
  const d = await bill(t); d.said('aaaa', 'At the edge', photo(d.img, [90, 10, 10, 10])); d.said('bbbb', 'All of it', { part: 'where', draw: 0 }); d.said('cccc', 'The title', { part: 'where' }); const { url } = await served(t, d), p = await show(url, 390); await usable(p); await wait(300)
  const r = await p.evaluate(() => ({ wide: [innerWidth, document.documentElement.scrollWidth], out: [...document.querySelectorAll('.pin')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > 390 }).length })); assert.deepEqual(r, { wide: [390, 390], out: 0 })
  const k = await rect(p, '[data-part=where] .kind'), b = await rect(p, '.pin[data-key$=cccc]'); assert.ok(b.l >= k.r - 1 || b.t >= k.b || b.b <= k.t, JSON.stringify([k, b]))
})
for (const w of [1280, 390, 360]) test('what a mark says lies beside what was marked, and the way to send has room for its words, at ' + w, async t => {
  const { d, s, p } = await begin(t, w); for (const n of 'abcdefghijkl') d.said(n.repeat(4), 'One of many', { part: 'where', draw: 0, detail: 'Lock, Web' }, newest()); const l = listens(t, d, s.port); await becomes(() => p.$eval('[data-send]', b => b.checkVisibility()), true); assert.equal(await p.$eval('.wait b', e => e.textContent), '12 comments wait')
  assert.deepEqual(await p.$$eval('.wait,.wait *', x => x.filter(e => !e.closest('svg') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.outerHTML.slice(0, 80))), []); const [b, c] = [await rect(p, '.wait b'), await rect(p, '[data-send]')]; assert.ok(b.r <= c.l, JSON.stringify([b, c])); l.p.kill()
  await at(p, cell); await p.$eval('.pin', e => e.click()); await wait(200); const m = await rect(p, cell), q = await rect(p, '.said'); assert.ok(q.l >= m.r || q.r <= m.l || q.t >= m.b || q.b <= m.t, JSON.stringify([m, q]))
})

// ---- The comment box that each issue has
const own = id => `[data-about="${id}"] .own textarea`, value = (p, id) => p.$eval(own(id), e => e.value)
const listed = async (t, width) => { const d = await bill(t); await d.ok(['issue', 'Slow photo', '--text', 'It takes a minute.']); await d.ok(['issue', 'Old lock']); await d.ok(['issue', 'Paid twice']); await d.ok(['fixed', 'paid-twice']); const s = await served(t, d), p = await show(s.url, width); await usable(p); return { d, s, p, all: () => Object.entries(json(d.file)).map(([k, c]) => ({ key: k, text: c.text, on: c.on })) } }
test('each issue has a comment box in its row, and what is written there is a comment on it, that can be changed and taken back there', async t => {
  const { d, p, all } = await listed(t); assert.equal(await p.$$eval('.issue .own textarea', l => l.filter(e => e.checkVisibility() && !e.disabled).length), 3)
  await p.click(own('slow-photo')); await p.keyboard.type('Is it the phone?'); await p.keyboard.press('Enter'); await becomes(() => all().length, 1); const [one] = all(); assert.deepEqual([one.text, one.on], ['Is it the phone?', { issue: 'slow-photo' }])
  // It says its words in the box, so nothing lies over the row.
  assert.deepEqual(await pins(p), []); await becomes(() => p.$eval('.talk .wait', e => /1 comment waits/.test(e.innerText)), true); assert.match(await d.ok(['comments']), /Is it the phone\?[\s\S]*The issue “Slow photo”/)
  await p.reload(); await usable(p); assert.equal(await value(p, 'slow-photo'), 'Is it the phone?'); assert.equal(await value(p, 'old-lock'), '')
  // Going somewhere else saves as well. Escape puts back what was there.
  await p.click(own('slow-photo')); await p.keyboard.press('End'); await p.keyboard.type(' Or the net?'); await p.click(own('old-lock')); await becomes(() => all(), [{ ...one, text: 'Is it the phone? Or the net?' }]); await p.keyboard.type('Never mind'); await p.keyboard.press('Escape'); assert.equal(await value(p, 'old-lock'), ''); await wait(200); assert.equal(all().length, 1)
  await p.click('.talk .count'); await becomes(() => p.evaluate(s => document.activeElement === document.querySelector(s), own('slow-photo')), true)
  await p.$eval(own('slow-photo'), e => e.select()); await p.keyboard.press('Backspace'); await p.keyboard.press('Enter'); await becomes(() => all(), [{ ...one, text: null }]); assert.deepEqual(p.errors, [])
})
test('what is changed in the box while it is being saved is saved after it, also when Enter was pressed meanwhile', async t => {
  const { p, all } = await listed(t); await p.evaluate(() => { const f = fetch; window.fetch = async (u, o) => { const r = await f(u, o); if (o?.method === 'PUT') await new Promise(r => setTimeout(r, 600)); return r } })
  await p.click(own('slow-photo')); await p.keyboard.type('Is it'); await p.keyboard.press('Enter'); await becomes(() => all().length, 1); await p.keyboard.type(' the phone?'); await p.keyboard.press('Enter'); await becomes(() => all().map(c => c.text), ['Is it the phone?']); assert.deepEqual(p.errors, [])
})
test('an answer empties the box of an issue, and stands over it with the comment', async t => {
  const { d, p, all } = await listed(t); await p.click(own('paid-twice')); await p.keyboard.type('Really?'); await p.keyboard.press('Enter'); await becomes(() => all().length, 1); await d.ok(['answer', all()[0].key.split('.')[1], 'Yes, tried five times.'])
  await becomes(() => value(p, 'paid-twice'), ''); assert.deepEqual(await pins(p), []); await p.$eval(own('paid-twice'), e => e.blur()); assert.deepEqual(await talk(p, 'paid-twice'), { line: 'Fixed Yes, tried five times.', says: [], box: false }, 'it is fixed, so it is one line'); await p.click(foldOf('paid-twice')); assert.deepEqual((await talk(p, 'paid-twice')).says, ['Really?', 'Yes, tried five times.']); await p.click(own('paid-twice')); await p.keyboard.type('And on a phone?'); await p.keyboard.press('Enter'); await becomes(() => all().length, 2); assert.equal(await value(p, 'paid-twice'), 'And on a phone?'); assert.deepEqual(await pins(p), []); assert.deepEqual(p.errors, [])
})

// ---- Going on about an issue, until it is decided
const foldOf = id => `[data-about="${id}"] .fold`
// line: what the fold says, when there is one. says: the messages that show. box: whether it can be written in.
const talk = (p, id) => p.$eval(`[data-about="${id}"]`, r => { const seen = e => e.checkVisibility(), f = r.querySelector('.fold'); return { line: seen(f) ? [...f.querySelectorAll('b,span')].map(e => e.textContent).join(' ').trim() : '', says: [...r.querySelectorAll('.thread li')].filter(seen).map(l => [...l.querySelectorAll('b,p')].map(e => e.textContent).join(' ')), box: seen(r.querySelector('.own')) } })
const reply = async (p, all, id, text) => { const n = all().length; await p.$eval(own(id), e => e.scrollIntoView({ block: 'center' })); await p.focus(own(id)); await p.keyboard.type(text); await p.keyboard.press('Enter'); await becomes(() => all().length, n + 1); await p.$eval(own(id), e => e.blur()); return all().at(-1).key.split('.')[1] }
const press = (p, id, c) => p.$eval(`[data-about="${id}"] [data-choose="${c}"]`, b => b.click())
for (const w of [1280, 765, 390]) test('the reader replies on an issue, chooses with the buttons in sight, and then it is one line, at ' + w, async t => {
  const { d, p, all } = await listed(t, w), id = 'slow-photo'; await d.ok(['answer', await reply(p, all, id, 'Is it the phone?'), 'No, the net.']); await becomes(() => talk(p, id), { line: '', says: ['Is it the phone?', 'No, the net.'], box: true }); assert.equal(await p.$eval(own(id), e => e.placeholder), 'Reply')
  const second = await reply(p, all, id, 'Can it be sent later?'); const out = await d.ok(['comments']); assert.match(out, /Can it be sent later\?[\s\S]*Reader: Is it the phone\?\s+You: No, the net\./)
  await d.no(/one line/, ['answer', second, 'Yes.', '--short', 'x'.repeat(121)]); await d.ok(['answer', second, 'Yes, when the phone is on wifi.', '--short', 'It can wait for wifi.'])
  const last = ['Can it be sent later?', 'It can wait for wifi. Yes, when the phone is on wifi.']; await becomes(() => talk(p, id), { line: '2 earlier messages', says: last, box: true }); await p.$eval(own(id), e => e.scrollIntoView({ block: 'end' }))
  const top = await p.$eval(`[data-about="${id}"]`, r => r.querySelector('.own').getBoundingClientRect().top - r.querySelector('.choose').getBoundingClientRect().top); assert.ok(top > 0 && top < 420, `the buttons are ${top} px over the box`)
  await p.$eval(foldOf(id), e => e.click()); assert.equal((await talk(p, id)).says.length, 4); const at = () => p.$eval(`[data-about="${id}"] .choose`, e => Math.round(e.getBoundingClientRect().top + scrollY)), was = await at(), one = { line: 'Fix later It can wait for wifi.', says: [], box: false }
  await press(p, id, 'later'); await becomes(() => talk(p, id), one); assert.equal(await at(), was, 'what was pressed stays where it is'); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w)
  await becomes(() => json(path.join(d.dir(), 'choices.json'))[`rides-end-anywhere.${id}`]?.choice, 'later'); await p.reload(); await usable(p); assert.deepEqual(await talk(p, id), one); await p.$eval(foldOf(id), e => e.click()); const open = await talk(p, id); assert.deepEqual([open.says.length, open.box], [4, true])
  await press(p, id, 'later'); await becomes(() => talk(p, id), { line: '2 earlier messages', says: last, box: true }); assert.deepEqual(p.errors, [])
})
test('what is written and not answered stays in sight when the issue is decided, and "See the answers" leads to what was said', async t => {
  const { d, p, all } = await listed(t), id = 'slow-photo'; await d.ok(['answer', await reply(p, all, id, 'Why?'), 'The net <b>is</b> slow.']); await becomes(async () => (await talk(p, id)).says, ['Why?', 'The net <b>is</b> slow.']); const more = await reply(p, all, id, 'Leave it then'); await press(p, id, 'no')
  await becomes(() => talk(p, id), { line: 'Don’t fix The net <b>is</b> slow.', says: [], box: true }); assert.equal(await value(p, id), 'Leave it then'); await d.ok(['answer', more, 'It stays.']); await becomes(async () => (await talk(p, id)).box, false)
  await p.evaluate(() => scrollTo(0, 0)); await p.click('.talk .count'); await becomes(async () => (await talk(p, id)).says.length, 4); await becomes(() => p.$eval(`[data-about="${id}"] .thread li`, e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight }), true); assert.deepEqual(p.errors, [])
})
test('an answer explains what the reader asked to have explained, but only when the agent knew that they had', async t => {
  const { d, p, all } = await listed(t), id = 'slow-photo', chosen = () => p.$eval(`[data-about="${id}"]`, r => r.dataset.choice), first = await reply(p, all, id, 'Of what?'); await d.ok(['comments']); await press(p, id, 'explain'); const saved = () => json(path.join(d.dir(), 'choices.json'))[`rides-end-anywhere.${id}`]?.choice; await becomes(saved, 'explain')
  await d.ok(['answer', first, 'Of the photo.']); assert.match((await d.run(['check'])).out, /To explain first/); await becomes(async () => (await talk(p, id)).says.length, 2); const next = await reply(p, all, id, 'Say how'); assert.match(await d.ok(['comments']), /Say how[\s\S]*Of the photo[\s\S]*To explain first/)
  await d.ok(['answer', next, 'It is sent twice.']); assert.doesNotMatch((await d.run(['check'])).out, /To explain first/); await becomes(chosen, ''); await p.reload(); await usable(p); assert.equal(await chosen(), ''); assert.deepEqual(p.errors, [])
})
test('an issue to fix is given with what was said about it, once, and what was answered before the reader changed it is not lost to the agent', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); d.said('aaaa', 'Why?', { issue: 'slow-photo' }); await d.ok(['answer', 'aaaa', 'The net.']); await d.ok(['choose', 'slow-photo', 'next', '--said', 'fix it']); assert.match(await d.ok(['comments']), /To fix first[\s\S]*Slow photo[\s\S]*Reader: Why\?\s+You: The net\./)
  d.said('bbbb', 'And then?', { issue: 'slow-photo' }, late); assert.equal((await d.ok(['comments'])).match(/You: The net\./g).length, 1); await d.ok(['answer', 'bbbb', 'It is sent.']); d.said('bbbb', 'And if not?', { issue: 'slow-photo' }, '2026-01-03T10:00:00.000Z'); assert.match(await d.ok(['comments']), /And if not\?[\s\S]*before the reader changed it: It is sent\./)
})
test('a reload puts the reader back where they were, also under a long talk', async t => {
  const { d, p, all } = await listed(t, 390); await d.ok(['answer', await reply(p, all, 'slow-photo', 'Why?'), 'Because. '.repeat(120)]); await becomes(async () => (await talk(p, 'slow-photo')).says.length, 2); const at = () => p.$eval('[data-about="old-lock"]', e => Math.round(e.getBoundingClientRect().top)); await p.$eval('[data-about="old-lock"]', e => scrollBy(0, e.getBoundingClientRect().top - 110)); await wait(500); const was = await at(); await p.reload(); await usable(p); assert.ok(Math.abs(await at() - was) < 3, `${await at()} and ${was}`)
})
test('what could not be saved from the box stays in it, and it says so', async t => {
  const { p, all } = await listed(t); await p.evaluate(() => { const f = fetch; window.fetch = (u, o) => o?.method === 'PUT' ? Promise.resolve(new Response('', { status: 500 })) : f(u, o) }); await p.click(own('old-lock')); await p.keyboard.type('Why?'); await p.keyboard.press('Enter')
  await becomes(() => p.$eval('[data-about="old-lock"] .own', e => /Not saved/.test(e.innerText)), true); assert.equal(await value(p, 'old-lock'), 'Why?'); await wait(2300); assert.equal(await value(p, 'old-lock'), 'Why?'); assert.equal(all().length, 0)
})
test('where comments cannot be saved, the box of an issue cannot be written in, and says so', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); await d.ok(['page']); const p = await show(await website(t, d.dir(), 500)); await wait(300); assert.deepEqual(await p.$eval(own('slow-photo'), e => [e.disabled, e.placeholder]), [true, 'Comments cannot be saved here'])
})
for (const w of [1280, 390]) test('in a copy to look at, comments can be tried, and each place says then that nothing is saved, at ' + w, async t => {
  const copy = 'This is a copy. Nothing is saved here.', d = await bill(t); await d.ok(['issue', 'Slow photo']); await d.ok(['page']); const p = await show(await website(t, d.dir(), 404), w); await usable(p); const line = () => p.$eval('.issues [role=status]', e => e.textContent), size = () => p.$eval('.issues', e => e.offsetHeight), was = await size(); assert.equal(await line(), '')
  await p.click(own('slow-photo')); await p.keyboard.type('Is it the phone?'); await enter(p); await becomes(line, copy); assert.equal(await size(), was); assert.equal(await value(p, 'slow-photo'), 'Is it the phone?'); assert.equal(await p.$eval('[data-about="slow-photo"] .own small', e => e.textContent), '')
  // On a phone the bar is away while a box has the keyboard, so the reader leaves the box first.
  await p.$eval(own('slow-photo'), e => e.blur()); await marking(p); await p.mouse.click(...await at(p, cell)); await write(p, 'Larger'); assert.equal((await pins(p)).length, 1); assert.equal(await p.$eval('.wait b', e => e.textContent), '2 comments wait'); assert.equal(await p.$eval('.wait small', e => e.textContent), copy)
  const r = await rect(p, '.wait'); assert.ok(r.l >= 0 && r.r <= w, JSON.stringify(r)); assert.deepEqual(await p.$$eval('.wait,.wait *', x => x.filter(e => !e.closest('svg') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.outerHTML.slice(0, 80))), [])
  await p.reload(); await usable(p); assert.equal(await value(p, 'slow-photo'), ''); assert.deepEqual(await pins(p), []); assert.equal(await line(), ''); assert.deepEqual(p.errors, [])
})
for (const w of [1280, 765, 390]) test('writing in the box of an issue moves nothing, and all that is written shows, at ' + w, async t => {
  const { p } = await listed(t, w), places = () => p.$$eval('main *:not(.talk *,.own *)', x => x.filter(e => !e.closest('svg')).map(e => { const r = e.getBoundingClientRect(); return [e.tagName, ...[r.left, r.top + scrollY, r.width, r.height].map(Math.round)].join() }).concat(document.documentElement.scrollHeight, document.documentElement.scrollWidth))
  await p.$eval('[data-about="old-lock"]', e => e.scrollIntoView({ block: 'center' })); await wait(300); const was = await places(); await p.click(own('slow-photo')); await p.keyboard.type('One long line that goes on and on, about what is slow, and where, and for whom, so that it needs more than one line on every screen there is.'); await wait(200); assert.deepEqual(await places(), was)
  assert.ok(await p.$eval(own('slow-photo'), e => e.scrollHeight <= e.clientHeight + 1 && e.getBoundingClientRect().right <= innerWidth)); await p.keyboard.press('Enter'); await wait(300); assert.deepEqual(await places(), was); assert.ok(await p.$eval(own('slow-photo'), e => e.closest('.own').offsetHeight >= 40))
})
test('C turns commenting on and off, also with a button in focus and in the open picture, and is a letter where somebody writes', async t => {
  const { p } = await listed(t), on = () => p.evaluate(() => document.documentElement.classList.contains('marking')); await p.keyboard.press('c'); assert.equal(await on(), true); await p.keyboard.press('c'); assert.equal(await on(), false)
  await p.focus('.talk [data-mark]'); await p.keyboard.press('c'); assert.equal(await on(), true); await p.keyboard.press('c'); await p.click(own('slow-photo')); await p.keyboard.type('cc'); assert.equal(await value(p, 'slow-photo'), 'cc'); assert.equal(await on(), false); await p.keyboard.press('Escape')
  await p.focus('.compare'); await p.keyboard.press('c'); assert.equal(await on(), false); await p.$eval('.compare', e => e.blur()); await p.keyboard.down('Meta'); await p.keyboard.press('c'); await p.keyboard.up('Meta'); assert.equal(await on(), false)
  await p.mouse.click(...await at(p, now)); await wait(400); await p.keyboard.press('c'); assert.equal(await on(), true); assert.equal(await p.$eval('#full', e => e.open), true); await p.keyboard.press('c'); assert.equal(await on(), false); assert.deepEqual(p.errors, [])
})
test('on a phone nothing floats over the box of an issue while somebody writes in it', async t => {
  const { p } = await listed(t, 390), over = () => p.$$eval('.talk,.tally', l => l.map(e => +getComputedStyle(e).opacity)); await wait(300); assert.deepEqual(await over(), [1, 1]); await p.$eval(own('slow-photo'), e => e.focus()); await becomes(over, [0, 0]); await p.$eval(own('slow-photo'), e => e.blur()); await becomes(over, [1, 1])
})

// ---- Parts of what is attached
test('a comment that is being written holds the ones that are saved, so that the agent gets all of it', async t => {
  const d = await bill(t), s = await served(t, d, 3000), p = await show(s.url); await usable(p); const l = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); await marking(p); await p.mouse.click(...await at(p, cell)); await write(p, 'First'); await p.mouse.click(...await at(p, now, 40, 30)); await becomes(() => p.evaluate(() => document.activeElement.matches('.write textarea')), true); await p.keyboard.type('Sec')
  await wait(5500); assert.equal(await going(l), true, 'still writing'); await p.keyboard.type('ond'); await p.keyboard.press('Enter'); assert.match((await l.over).out, /First[\s\S]*Second/)
})
const grid = '[data-part="where"] tbody '
test('a box around several things in a drawing marks them all, is found again, and the agent reads their names', async t => {
  const { d, p, last } = await begin(t); await marking(p); const a = await at(p, grid + 'tr:nth-child(1) td:nth-child(2)', 8, 10), b = await rect(p, grid + 'tr:nth-child(2) td:nth-child(3)'); await drag(p, a, [b.r - 4, b.b - 4]); await wait(100)
  const all = await rect(p, grid + 'tr:nth-child(1) td:nth-child(2)'); near(Object.values(await rect(p, '.aim')), [all.l, all.t, b.r, b.b], 8); await write(p, 'These four'); assert.deepEqual(last().on, { part: 'where', draw: 0, items: [{ detail: 'Pay, Web' }, { detail: 'Pay, Phone' }, { detail: 'Lock, Web' }, { detail: 'Lock, Phone' }] })
  assert.match(await d.ok(['comments']), /These four\n\s+Where it was seen to work: “Pay, Web”, “Pay, Phone”, “Lock, Web”, “Lock, Phone”/); await p.keyboard.press('Escape'); await wait(100); const pin = await rect(p, '.pin'); near([pin.l, pin.b], [b.r, all.t], 24); await p.reload(); await usable(p); await at(p, grid + 'tr:nth-child(1) td:nth-child(2)', 8, 10); near(Object.values(await rect(p, '.pin')), Object.values(pin), 1)
  // One thing in the box is that thing. Less than one thing is the thing that it is in.
  await p.keyboard.press('c'); const one = await rect(p, grid + 'tr:nth-child(1) td:nth-child(3)'); await drag(p, [one.l + 5, one.t + 5], [one.r - 5, one.b - 5]); await write(p, 'x'); assert.deepEqual(last().on, { part: 'where', draw: 0, detail: 'Pay, Phone' }); await drag(p, [one.l + 6, one.t + 6], [one.l + 22, one.t + 14]); await write(p, 'x'); assert.deepEqual(last().on, { part: 'where', draw: 0, detail: 'Pay, Phone' }); assert.deepEqual(p.errors, [])
})
test('a comment that is made on an issue with the comment tool is one of its own, beside what is written in its box', async t => {
  const { d, p, all } = await listed(t), b = '[data-about="slow-photo"] b'; await p.click(own('slow-photo')); await p.keyboard.type('In the box'); await p.keyboard.press('Enter'); await becomes(() => all().length, 1)
  await marking(p); await p.mouse.click(...await at(p, b)); await write(p, 'With the tool'); await p.keyboard.press('Escape'); assert.deepEqual(all().map(c => [c.text, c.on]), [['In the box', { issue: 'slow-photo' }], ['With the tool', { issue: 'slow-photo', marked: true }]])
  assert.equal(await value(p, 'slow-photo'), 'In the box'); assert.equal((await pins(p)).length, 1); await p.reload(); await usable(p); await becomes(() => value(p, 'slow-photo'), 'In the box'); assert.equal((await pins(p)).length, 1)
  // Also where the box is empty.
  await marking(p); await p.mouse.click(...await at(p, '[data-about="old-lock"] b')); await write(p, 'Which one?'); assert.equal(await value(p, 'old-lock'), ''); assert.match(await d.ok(['comments']), /With the tool\n\s+The issue “Slow photo”/); assert.deepEqual(p.errors, [])
})
test('Cmd+Enter in the box of an issue leaves the box, and Enter alone does not', async t => {
  const { p, all } = await listed(t), inIt = () => p.evaluate(q => document.activeElement === document.querySelector(q), own('slow-photo')); await p.click(own('slow-photo')); await p.keyboard.type('One'); await p.keyboard.press('Enter'); await becomes(() => all().length, 1); assert.equal(await inIt(), true)
  await p.keyboard.type(' more'); await enter(p, 'Control'); await becomes(inIt, false); assert.equal(all()[0].text, 'One more'); assert.equal(await value(p, 'slow-photo'), 'One more'); assert.deepEqual(p.errors, [])
})
test('a space that is written while the words before it are saved stays', async t => {
  const { p, all } = await listed(t); await p.evaluate(() => { const f = fetch; window.fetch = async (u, o) => { if (o?.method === 'PUT') await new Promise(r => { window.go = r }); return f(u, o) } }); await p.click(own('slow-photo')); await p.keyboard.type('Make it'); await p.keyboard.press('Enter'); await becomes(() => p.evaluate(() => !!window.go), true); await p.keyboard.type(' ')
  await p.evaluate(() => window.go()); await becomes(() => all().length, 1); await wait(200); await p.keyboard.type('fast'); assert.equal(await value(p, 'slow-photo'), 'Make it fast'); assert.deepEqual(p.errors, [])
})
test('a box can be drawn from anywhere on the page, and marks what it is on', async t => {
  const { p, last } = await begin(t); await marking(p); const r = await rect(p, '[data-part=bill] h2'), aims = () => p.$eval('.aim', e => !e.hidden && e.classList.contains('drawn'))
  await p.mouse.move(r.l + 6, r.t + 4); await p.mouse.down(); await p.mouse.move(r.l + 90, r.b - 4, { steps: 4 }); assert.equal(await aims(), true, 'the box shows while it is drawn'); await p.mouse.up(); await write(p, 'x'); assert.deepEqual(last().on, { part: 'bill' })
  // From the title down over a picture: the picture.
  const q = await rect(p, now); await drag(p, [q.l + 20, r.t + 4], [q.r - 20, q.t + (q.b - q.t) * .6]); await write(p, 'y'); const { box, ...on } = last().on; assert.equal(on.picture, 'Now'); near([box[1], box[3]], [0, 60], 1.5); assert.deepEqual(p.errors, [])
})
test('a box that begins beside a picture marks the picture it is on', async t => {
  const { d, p, last } = await begin(t); await marking(p); const [x, y] = await at(p, '[data-part=bill] figcaption', 97, 50), r = await rect(p, now); await drag(p, [Math.min(x, r.r - 10), y], [r.l + (r.r - r.l) * .5, r.t + (r.b - r.t) * .2]); await write(p, 'The top'); const { box, ...on } = last().on; assert.deepEqual(on, { part: 'bill', draw: 0, picture: 'Now', img: d.img }); assert.equal(box[1], 0); near([box[0], box[3]], [50, 20], 1.5); assert.deepEqual(p.errors, [])
})
test('every kind of attachment takes a box, and it is there again after a reload', async t => {
  const parts = Object.entries(attachments).map(([id, d]) => ({ id, kind: 'now', title: `About ${id}`, turns: ['return'], attachments: [d.example] })), home = path.join(temp(t, 'ls-page-'), 'bikes'), file = path.join(home, 'comments.json'); fs.mkdirSync(home); fs.writeFileSync(path.join(home, 'index.html'), page({ summaries: [{ ...task, parts, issues: undefined }] }))
  const { serve } = await import('../skills/living-summary/src/serve.mjs'), h = serve(home); await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { h.closeAllConnections(); h.close() }); const p = await show(`http://127.0.0.1:${h.address().port}/`); await usable(p); await marking(p)
  for (const { id } of parts) { const e = `[data-part="${id}"] .draw`; await drag(p, await at(p, e, 12, 14), await at(p, e, 88, 86)); await write(p, 'x'); const { on } = Object.values(json(file)).at(-1); assert.equal(on.part, id); assert.ok(on.items?.length > 1 || on.box?.[2] > 0, `${id}: ${JSON.stringify(on)}`) }
  await p.keyboard.press('Escape'); const places = () => p.$$eval('.pin', l => l.filter(e => !e.hidden).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.key, Math.round(r.left), Math.round(r.top + scrollY)].join() }).sort()); await p.evaluate(() => scrollTo(0, 0)); await wait(200); const was = await places(); assert.equal(was.length, parts.length); await p.reload(); await usable(p); await wait(500); assert.deepEqual(await places(), was); assert.deepEqual(p.errors, [])
})
test('from the comment box of an issue the reader points at a part of what is attached to it, and the comment has both', async t => {
  const d = await bill(t); fs.writeFileSync(path.join(d.cwd, 'one.json'), JSON.stringify({ type: 'table', cols: ['Web', 'Phone'], rows: [{ name: 'Send', cells: ['yes', 'no'] }] })); await d.ok(['issue', 'Slow photo', '--attach', 'one.json']); await d.ok(['issue', 'Old lock']); const s = await served(t, d), p = await show(s.url); await usable(p)
  const point = id => `[data-about="${id}"] .own [data-point]`, last = () => Object.values(json(d.file)).at(-1), places = () => p.$$eval('.issue *', l => l.filter(e => !e.closest('svg')).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round).join() })), cell = '[data-about="slow-photo"] tbody td:nth-child(3)'
  assert.equal(await p.$(point('old-lock')), null, 'nothing is attached there'); await p.click(own('slow-photo')); await p.keyboard.type('Why this one?'); const was = await places(); await p.click(point('slow-photo')); await wait(200); assert.deepEqual(await places(), was); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('marking')), true)
  // Only what is attached to that issue can be pointed at.
  await p.mouse.click(...await at(p, '[data-about="old-lock"] b')); await wait(150); assert.equal(await p.$('.write:not([hidden])'), null); await p.mouse.click(...await at(p, cell)); await becomes(() => p.evaluate(s => document.activeElement === document.querySelector(s), own('slow-photo')), true); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('marking')), false); assert.equal(await value(p, 'slow-photo'), 'Why this one?'); assert.equal(await p.$eval(point('slow-photo'), e => e.getAttribute('aria-pressed')), 'true')
  await p.keyboard.press('Enter'); await becomes(() => last()?.on, { issue: 'slow-photo', draw: 0, detail: 'Send, Phone', own: true }); assert.match(await d.ok(['comments']), /Why this one\?\n\s+The issue “Slow photo”: “Send, Phone”/); assert.equal((await pins(p)).length, 1)
  await p.reload(); await usable(p); assert.equal(await value(p, 'slow-photo'), 'Why this one?'); assert.equal(await p.$eval(point('slow-photo'), e => e.getAttribute('aria-pressed')), 'true'); await p.click(point('slow-photo')); await p.click(own('old-lock')); await becomes(() => last().on, { issue: 'slow-photo' }); assert.equal(last().text, 'Why this one?'); assert.deepEqual(p.errors, [])
})

// ---- Questions to the reader
const asked = async (t, quiet) => { const d = await bill(t); await d.ok(['question', 'Should a ride end without a photo?', '--text', 'Now the rider is stuck when the camera fails.']); await d.ok(['issue', 'Old lock']); const s = await served(t, d, quiet); return { d, s, p: await show(s.url) } }, theirs = 'should-a-ride-end-without-a-photo', tally = p => p.$eval('.tally', e => e.textContent.trim())
test('a question stands above the issues with its context, and an answer in its box goes to the agent and closes it', async t => {
  const { d, s, p } = await asked(t, 400); await usable(p); assert.deepEqual(await p.$$eval('.issues h2', l => l.map(e => e.textContent)), ['Questions for you', 'Issues found']); assert.equal(await tally(p), '1 question waits'); assert.deepEqual(await p.$$eval(`[data-about="${theirs}"] [data-choose]`, l => l.map(e => e.textContent)), ['Explain more', 'Skip'])
  assert.equal(await p.$eval(own(theirs), e => e.placeholder), 'Your answer'); const l = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); await p.click('.tally'); await p.click(own(theirs)); await p.keyboard.type('Yes, let them go'); await p.keyboard.press('Enter')
  // It is out of the reader's hands as soon as it is written.
  await becomes(() => tally(p), '1 issue to decide'); const { out } = await l.over; assert.match(out, /Yes, let them go\n\s+The question “Should a ride end without a photo\?”/); const id = Object.keys(json(d.file))[0].split('.')[1]
  await d.ok(['answer', id, 'It ends now.']); const q = d.saved().issues[0]; assert.equal(q.said, 'Yes, let them go'); await p.reload(); await usable(p); assert.match(await p.$eval(`[data-about="${theirs}"]`, e => e.innerText), /Yes, let them go[\s\S]*Answered/); assert.equal(await p.$(`[data-about="${theirs}"] [data-choose]`), null); assert.equal(await p.$eval(own(theirs), e => e.placeholder), 'Reply'); assert.deepEqual(p.errors, [])
})
test('what the reader asked back in the box of a question leaves it open when the agent says so', async t => {
  const { d } = await asked(t); d.said('k3f9', 'What does support say?', { issue: theirs }); await d.ok(['answer', 'k3f9', 'They get ten calls a day.', '--open']); assert.equal(d.saved().issues[0].fixed, undefined); assert.match((await d.run(['check'])).out, /To answer, by the reader/)
})
test('Skip tells the agent once to go on without an answer, and the same click again takes it back', async t => {
  const { d, s, p } = await asked(t, 300), l = listens(t, d, s.port), skip = `[data-about="${theirs}"] [data-choose=skip]`; await usable(p); await becomes(async () => (await s.state()).listening, true); await p.$eval(skip, e => e.scrollIntoView({ block: 'center' })); const was = await rect(p, skip); await p.click(skip); await becomes(() => tally(p), '1 issue to decide'); assert.deepEqual(await rect(p, skip), was)
  assert.match((await l.over).out, /skipped[\s\S]*Should a ride end without a photo\?/); assert.doesNotMatch(await d.ok(['turn', 'Next']), /without a photo/); await p.click(skip); await becomes(() => tally(p), '1 question waits'); assert.match(await d.ok(['turn', 'After']), /Not answered[\s\S]*without a photo/); assert.deepEqual(p.errors, [])
})
test('a question that the reader does not understand is theirs again when it is explained', async t => {
  const { d, s, p } = await asked(t, 300), l = listens(t, d, s.port), more = `[data-about="${theirs}"] [data-choose=explain]`; await usable(p); await becomes(async () => (await s.state()).listening, true); await p.$eval(more, e => e.scrollIntoView({ block: 'center' })); await p.click(more); await becomes(() => tally(p), '1 issue to decide'); const { out } = await l.over; assert.match(out, /question "<title>" --change <question>[\s\S]*without a photo/)
  assert.match(await d.ok(['question', 'Should a ride end without a photo?', '--change', theirs, '--text', 'One in fifty cameras fails.']), /answers it again/); await p.reload(); await usable(p); assert.equal(await tally(p), '1 question waits'); assert.match(await p.$eval(`[data-about="${theirs}"]`, e => e.innerText), /One in fifty/); assert.deepEqual(p.errors, [])
})
for (const w of [1280, 390, 360]) test('questions fit the page and its corner button, at ' + w, async t => {
  const d = await bill(t); for (const n of 'abcdefghijkl') await d.ok(['question', `Is ${n} right?`, '--text', 'x']); const s = await served(t, d), p = await show(s.url, w); await usable(p); assert.equal(await tally(p), '12 questions wait'); assert.deepEqual(await p.$$eval('.tally,.tally b,.issue,.choose,.choose button', l => l.filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.outerHTML.slice(0, 80))), []); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w)
})
