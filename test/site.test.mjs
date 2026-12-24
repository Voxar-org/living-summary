// A copy of a summary for a plain website: files alone, on any server, where nothing can be saved and the app still runs.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import http from 'node:http'
import path from 'node:path'
import { openBrowser } from './open.mjs'
import { desk, temp } from './desk.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
import { publish } from '../skills/living-summary/src/live.mjs'
import { slashed } from '../skills/living-summary/src/store.mjs'
import { typeOf } from '../skills/living-summary/src/types.mjs'
import { attachments } from '../skills/living-summary/src/attachments/index.mjs'

const bikes = fileURLToPath(new URL('../demo/bikes', import.meta.url)), wait = ms => new Promise(r => setTimeout(r, ms)), ends = [], t0 = { after: f => ends.unshift(f) }
const soon = async (read, want, ms = 12000) => { const end = Date.now() + ms; let is; do { is = await read(); if (is === want) return is; await wait(50) } while (Date.now() < end); assert.fail(`${JSON.stringify(is)}, not ${want}`) }
const live = { type: 'live', what: 'Station replaced by a photo', page: 'in the whole app', shows: 'app', size: [390, 844], now: { folder: bikes, path: '/?page=ride' } }
// Files and nothing else, and not at the top of the website.
const website = async (t, root) => { const asked = [], s = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname.replace(/^\/copy/, ''), f = path.join(root, u.endsWith('/') ? u + 'index.html' : u), ok = q.url.startsWith('/copy/') && q.method === 'GET' && fs.existsSync(f); if (!ok) asked.push(q.method + ' ' + q.url); r.writeHead(ok ? 200 : q.method === 'GET' ? 404 : 405, { 'content-type': typeOf(f) }); r.end(ok ? fs.readFileSync(f) : '') }); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close() }); return { url: `http://127.0.0.1:${s.address().port}/copy/`, asked } }
let browser, d, out, web
before(async () => {
  browser = await openBrowser(); t0.after(() => browser.close()); d = desk(t0); out = path.join(temp(t0, 'ls-site-'), 'copy'); const img = attachments.picture.example.img, png = path.join(d.cwd, 'a.png'), other = path.join(d.cwd, 'b.png'); assert.ok(img)
  magick(['-size', '300x500', 'xc:teal', png]); magick(['-size', '300x500', 'xc:orange', other])
  await d.ok(['start', 'Bikes', '--turn', 'Photo', '--asked', 'End a ride anywhere.']); await d.ok(['add'], [{ id: 'app', kind: 'new', title: 'A ride ends anywhere', attachments: [live] }, { id: 'pic', kind: 'new', title: 'Picture', attachments: [{ type: 'picture', what: 'A bike', img: png }] }, { id: 'lost', kind: 'new', title: 'Taken away', attachments: [{ type: 'picture', what: 'B', img: other }] }]); await d.ok(['remove', 'lost']); await d.ok(['issue', 'The price is cut off', '--text', 'When it is long.'])
  fs.writeFileSync(path.join(d.dir(), 'comments.json'), JSON.stringify({ [d.saved().id + '.abcd']: { text: 'Only for the agent', at: new Date().toISOString(), on: { part: 'pic' } } })); await d.ok(['site', out]); web = await website(t0, out)
})
after(async () => { for (const f of ends) await f() })
const open = async (t, { width = 1280, touch = false, at = '', url = web.url } = {}) => { const c = await browser.createBrowserContext(), p = await c.newPage(); t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.setViewport({ width, height: 860, hasTouch: touch, isMobile: touch }); await p.goto(url + at, { waitUntil: 'load' }); return p }
const S = '.live-side', near = p => p.$eval(S, e => e.querySelector('.live-window').scrollIntoView({ block: 'center', behavior: 'instant' })), runs = async p => { await near(p); await soon(() => p.$eval(S, e => e.dataset.state), 'live'); return (await p.$(S + ' iframe')).contentFrame() }

test('the copy has the page, the pictures and the apps that it uses, and nothing else', async () => {
  const files = fs.readdirSync(out, { recursive: true }).map(f => slashed(f)), html = fs.readFileSync(path.join(out, 'index.html'), 'utf8'), pics = files.filter(f => /^img\/./.test(f)); assert.ok(files.includes('.nojekyll'))
  for (const f of pics) assert.ok(html.includes(f), f); for (const [f] of html.matchAll(/img\/[0-9a-f]+\.\w+/g)) assert.ok(files.includes(f), f); assert.ok(fs.readdirSync(path.join(d.dir(), 'img')).length > pics.length, 'an old picture is left out')
  assert.deepEqual(files.filter(f => /json$/.test(f)), []); assert.equal(files.filter(f => /^live\/[0-9a-f]{16}\/index\.html$/.test(f)).length, 1); assert.doesNotMatch(html, /Only for the agent/); assert.ok(!html.includes(d.home) && !html.includes(slashed(d.home)))
})
test('it is written to a new folder only, and the comments go along only when they are asked for', async t => {
  await d.no(/there already/, ['site', out]); await d.no(/needs a new folder/, ['site']); const to = path.join(temp(t, 'ls-site-'), 'with'); await d.ok(['site', to, '--comments']); assert.match(fs.readFileSync(path.join(to, 'index.html'), 'utf8'), /Only for the agent/)
})
test('an app is only taken from the folder of the summary, by a name that the tool gives', async t => {
  const e = temp(t, 'ls-out-'), secret = path.join(e, 'secret'), to = path.join(e, 'site'); fs.mkdirSync(secret); fs.writeFileSync(path.join(secret, 'index.html'), 'x'); assert.throws(() => publish('../../secret', path.join(e, 'a', 'b'), to), /not the name of a copied app/); assert.ok(!fs.existsSync(to))
  // Also when it is in the summary already.
  const f = d.file(), was = fs.readFileSync(f, 'utf8'); t.after(() => fs.writeFileSync(f, was)); fs.writeFileSync(f, was.replace(/"copy":\s*"[0-9a-f]{16}"/g, '"copy":"../../secret"')); await d.no(/not the name of a copied app/, ['site', to]); assert.ok(!fs.existsSync(to))
})
test('what is not on this computer is said before anything is written, and an app that is not here is its picture', async t => {
  const files = JSON.parse((await d.ok(['page', '--all'])).split('\n').find(l => l.startsWith('[{'))).map(f => f.path), e = desk(t), to = path.join(temp(t, 'ls-site-'), 'copy'); await e.ok(['restore', files.find(f => f.endsWith('state.json'))])
  await e.no(/Not on this computer: img\/\w+\.jpg, /, ['site', to]); assert.ok(!fs.existsSync(to))
  await e.ok(['restore', ...files]); assert.match(await e.ok(['site', to]), /and 0 apps[\s\S]*Not on this computer: 1 apps/); assert.ok(!fs.existsSync(path.join(to, 'live')))
  const w = await website(t, to), p = await open(t, { url: w.url }); await near(p); await soon(() => p.$eval(S, e => e.dataset.state), 'picture'); assert.equal(await p.$(S + ' iframe'), null); assert.ok(await p.$eval(S + ' img', i => i.decode().then(() => i.naturalWidth))); assert.deepEqual(p.errors, [])
})
test('a copy that fails halfway leaves no folder', async t => {
  const live = path.join(d.dir(), 'live'), id = fs.readdirSync(live)[0], app = path.join(live, id), kept = path.join(d.home, 'kept'); fs.renameSync(app, kept); fs.writeFileSync(app, ''); t.after(() => { fs.rmSync(app, { recursive: true, force: true }); fs.renameSync(kept, app) })
  const to = path.join(temp(t, 'ls-site-'), 'copy'), r = await d.run(['site', to]); assert.equal(r.code, 1, r.out); assert.ok(!fs.existsSync(to))
})
test('the app runs on a plain website, its back button works, and it can start over and be opened alone', async t => {
  const p = await open(t), f = await runs(p), says = f => f.$eval('main', e => e.innerText); assert.match(await says(f), /End ride/); await f.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'End ride').click()); assert.match(await says(f), /photo/i); await f.evaluate(() => history.back()); await soon(async () => /End ride/.test(await says(f)), true)
  await f.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'End ride').click()); await p.click(S + ' [data-again]'); assert.match(await says(await runs(p)), /End ride/)
  const alone = await p.$eval(S + ' [data-tab]', e => e.href); assert.ok(alone.startsWith(web.url + 'live/'), alone); const q = await browser.newPage(); t.after(() => q.close()); await q.goto(alone); assert.match(await says(q), /End ride/); assert.deepEqual(p.errors, [])
})
test('what is in the app is named when it is pointed at, and a comment on it can be tried', async t => {
  const p = await open(t), f = await runs(p); await soon(() => p.$eval('.talk [data-mark]', b => b.disabled), false); await p.click('.talk [data-mark]'); const [x, y] = await f.evaluate(() => { const r = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'End ride').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }), r = await p.$eval(S + ' iframe', e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width / e.offsetWidth] })
  await p.mouse.click(r[0] + x * r[2], r[1] + y * r[2]); await soon(() => p.evaluate(() => document.activeElement.matches('.write textarea')), true); assert.match(await p.$eval('.aim', e => { const r = e.getBoundingClientRect(); return `${r.height < 120}` }), /true/); await p.keyboard.type('Larger'); await p.keyboard.press('Enter'); await soon(() => p.$$eval('.pin', l => l.length), 1); assert.deepEqual(p.errors, [])
})
test('a heavy app waits for Play on a plain website too, and does not run until then', async t => {
  const f = path.join(out, 'heavy.html'); fs.writeFileSync(f, fs.readFileSync(path.join(out, 'index.html'), 'utf8').replace(/(<section class="live-side"[^>]*data-state="wait")/, '$1 data-heavy')); t.after(() => fs.rmSync(f))
  const p = await open(t); await p.goto(web.url + 'heavy.html'); await near(p); await soon(() => p.$eval(S, e => e.dataset.state), 'stop'); assert.match(await p.$eval(S + ' .live-is', e => e.textContent), /press Play/); assert.equal(await p.$(S + ' iframe'), null)
  await p.click(S + ' [data-play=Play]'); await soon(() => p.$eval(S, e => e.dataset.state), 'live')
})
test('on a phone the app runs as well, and nothing the page asks for is missing', async t => {
  const p = await open(t, { width: 390, touch: true }); assert.match(await (await runs(p)).$eval('main', e => e.innerText), /End ride/); assert.deepEqual(web.asked.filter(a => /^GET .*\.(png|jpg|html|js|css)$/.test(a)), []); assert.deepEqual(p.errors, [])
})
