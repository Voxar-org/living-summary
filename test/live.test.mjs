// A live view: the app itself, in a frame on the page, from a copied folder or from an address on this computer.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { openBrowser } from './open.mjs'
import { desk, git, temp } from './desk.mjs'
import { serve } from '../skills/living-summary/src/serve.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
import { attachments } from '../skills/living-summary/src/attachments/index.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
import { slashed } from '../skills/living-summary/src/store.mjs'

// A made-up app with one start page, whose addresses begin with "/". It draws late, and asks for the focus and scrolls as it starts.
const script = (name, hue) => `const pages = { '/': 'Rides', '/bill': 'Bill' }
const draw = () => { document.body.innerHTML = '<main><h1>' + (pages[location.pathname] || 'Nothing') + ' ${name}</h1><nav><a href="/bill" data-testid="to-bill">Bill</a></nav><label>Name <input id="who" value="' + (localStorage.getItem('who') || '') + '"></label><input id="find" placeholder="Find a ride"><button aria-label="Add a photo"><i>+</i></button><ul>' + Array.from({ length: 60 }, (_, i) => '<li>Ride ' + i + '</li>').join('') + '</ul></main>'
  document.querySelector('a').onclick = e => { e.preventDefault(); history.pushState(null, '', '/bill?find=typed'); draw() }; document.querySelector('#who').oninput = e => localStorage.setItem('who', e.target.value) }
setTimeout(() => { draw(); document.querySelector('#who').focus(); document.querySelector('li:last-child').scrollIntoView(); setTimeout(() => { document.scrollingElement.scrollTop = 0 }, 60) }, 300)
document.documentElement.style.background = 'hsl(${hue} 60% 80%)'`
const app = (dir, name = 'now', hue = 200) => {
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true }); const put = (f, text) => fs.writeFileSync(path.join(dir, f), text)
  put('index.html', '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rides</title><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/assets/app.css"></head><body><script type="module" src="/assets/app.js"></script></body></html>')
  put('assets/app.js', script(name, hue)); put('assets/app.css', 'body{margin:0;font:18px sans-serif}main{padding:20px}li{padding:10px}'); put('about.html', '<h1>About</h1>'); return dir
}
const part = (draw, more) => ({ id: 'bill', kind: 'changed', title: 'Photo added to the bill', attachments: [{ type: 'live', what: 'Photo row added', page: 'on the bill', shows: 'app', ...draw }], ...more })
const listen = async (t, answer) => { const s = http.createServer(answer); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections() }); return s.address().port }
const ask = (port, host, at, o = {}) => new Promise((r, no) => { const q = http.request({ host: '127.0.0.1', port, path: at, method: o.method, headers: { host, ...o.headers } }, a => { let body = ''; a.setEncoding('utf8'); a.on('data', d => { body += d }); a.on('end', () => r({ code: a.statusCode, type: a.headers['content-type'], headers: a.headers, body })) }); q.on('error', no); q.end(o.body) })
const drawn = d => d.saved().parts[0].attachments[0], copies = d => { const l = path.join(d.dir(), 'live'); return fs.existsSync(l) ? fs.readdirSync(l) : [] }

// ---- The command
test('a folder is copied once for the same content, photographed, and forgotten when nothing shows it', async t => {
  const d = desk(t), dist = app(path.join(d.cwd, 'dist')); await d.ok(['start', 'Rides', '--turn', 'Photo'])
  await d.ok(['add'], part({ now: { folder: 'dist', path: '/bill' } })); const { now, size } = drawn(d), [copy] = copies(d)
  assert.deepEqual(size, [390, 844]); assert.equal(now.copy, copy); assert.equal(now.path, '/bill'); assert.match(copy, /^[0-9a-f]{16}$/); assert.equal(now.folder, undefined)
  assert.ok(fs.existsSync(path.join(d.dir(), 'live', copy, 'assets', 'app.js'))); assert.equal(String(magick(['identify', '-format', '%w %h', path.join(d.dir(), 'img', now.img)])), '780 1688')
  // What "show" gives can be given back.
  await d.ok(['add'], JSON.parse(await d.ok(['show', 'bill']))); assert.deepEqual(drawn(d).now, now)
  await d.ok(['add'], part({ before: { folder: 'dist' }, now })); assert.equal(copies(d).length, 1); assert.equal(drawn(d).before.copy, copy)
  app(dist, 'later', 20); await d.ok(['add'], part({ now: { folder: 'dist', path: '/bill' } })); assert.equal(copies(d).length, 1); assert.notEqual(copies(d)[0], copy)
  await d.ok(['remove', 'bill']); assert.deepEqual(copies(d), [])
})
test('a folder that cannot be shown is one line that says why, and nothing is kept of it', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'Photo']); const no = (re, draw) => d.no(re, ['add'], part(draw)), make = (n, f) => { const dir = path.join(d.cwd, n); app(dir); f(dir); return { now: { folder: n } } }
  await no(/no folder .*nope/i, { now: { folder: 'nope' } }); await no(/has no "now"/, {}); await no(/"folder" or an "address"/, { now: {} }); await no(/app, page, component or design/, { shows: 'thing', now: { folder: 'nope' } })
  await no(/path "bill".*begins with "\/"/, { ...make('p', () => {}), now: { folder: 'p', path: 'bill' } })
  await no(/no index\.html/, make('a', x => fs.rmSync(path.join(x, 'index.html')))); await no(/\.env/, make('b', x => fs.writeFileSync(path.join(x, '.env'), 'KEY=1')))
  await no(/101 MB.*100 MB/, make('c', x => { const f = fs.openSync(path.join(x, 'big.bin'), 'w'); fs.ftruncateSync(f, 101e6); fs.closeSync(f) })); await no(/link.*outside/, make('e', x => fs.symlinkSync(temp(t, 'ls-out-'), path.join(x, 'out'), 'junction')))
  await no(/draws nothing.*no such thing/s, make('f', x => fs.writeFileSync(path.join(x, 'index.html'), '<!DOCTYPE html><script>throw new Error("no such thing")</script>')))
  assert.deepEqual(copies(d), []); assert.deepEqual(d.saved().parts, [])
})
test('an address is one on this computer that answers and may be in a frame', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'Photo']); let headers = {}, code = 200
  const port = await listen(t, (q, r) => { if (q.url === '/away') { r.writeHead(302, { location: 'https://example.com/' }); return r.end() } r.writeHead(code, { 'content-type': 'text/html', ...headers }); r.end('<!DOCTYPE html><h1>Bill</h1>') })
  const no = (re, address) => d.no(re, ['add'], part({ now: { address } })), at = `http://localhost:${port}/bill`
  await no(/only.*this computer/, 'https://example.com/'); await no(/only.*this computer/, 'http://192.168.1.4:80/'); await no(/not an address/, 'localhost'); await no(/does not answer/, 'http://localhost:1/'); await no(/example\.com/, `http://localhost:${port}/away`)
  headers = { 'x-frame-options': 'SAMEORIGIN' }; await no(/frame.*x-frame-options: SAMEORIGIN/i, at); headers = { 'content-security-policy': "default-src *; frame-ancestors 'self'" }; await no(/frame.*frame-ancestors 'self'/, at)
  headers = {}; code = 404; await no(/404/, at); code = 200; headers = { 'x-frame-options': 'DENY', 'content-security-policy': 'frame-ancestors http://127.0.0.1:*' }
  await d.ok(['add'], part({ now: { address: at } })); assert.equal(drawn(d).now.address, at); assert.ok(drawn(d).now.img); assert.ok(drawn(d).now.wait >= 0); assert.deepEqual(copies(d), [])
  await d.ok(['no-issues']); assert.doesNotMatch(await d.ok(['check']), /does not answer/)
})
test('the chat gets the picture, and the files for an artifact are the page and its pictures', async t => {
  const d = desk(t); app(path.join(d.cwd, 'dist')); await d.ok(['start', 'Rides', '--turn', 'Photo']); await d.ok(['add'], part({ now: { folder: 'dist' } }))
  const file = (await d.ok(['picture'])).trim(), blue = +magick([file, '-fuzz', '4%', '-fill', 'red', '-opaque', 'hsl(200,60%,80%)', '-format', '%[fx:mean.r-mean.b]', 'info:']); assert.ok(blue > .05, 'the app is in the picture: ' + blue)
  // Nobody can press anything on a picture, so it shows both, and says where the app can be used.
  const c = await browser.createBrowserContext(), p = await c.newPage(); t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); const f = path.join(d.cwd, 'p.html'); fs.writeFileSync(f, page({ summaries: [{ id: 's', title: 'S', turns: [{ id: 'a', name: 'A' }], issues: [], parts: [{ id: 'p', kind: 'new', title: 'P', turns: ['a'], attachments: [{ ...attachments.live.example, size: [1280, 800] }] }] }], picture: true })); await p.goto(pathToFileURL(f).href)
  await soon(() => p.$$eval('.live-is', x => x.map(e => e.textContent).join()), 'Can be used on the page,Can be used on the page'); assert.deepEqual(await p.$$eval('.live-side,.live-switch,.live-acts', x => x.filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => e.dataset.side)), ['before', 'now']); assert.deepEqual(p.errors, [])
  const out = await d.ok(['page']); assert.doesNotMatch(out, /live/); const html = fs.readFileSync(path.join(d.dir(), 'index.html'), 'utf8'); assert.doesNotMatch(html.replace(/<script>[\s\S]*?<\/script>/g, ''), /<iframe/); assert.match(html, new RegExp(drawn(d).now.img))
  const all = await d.ok(['attachments', 'live']); assert.ok(all.length < 1800, all.length); assert.match(all, /whole app[\s\S]*page[\s\S]*component[\s\S]*design system/i); assert.match(all, /"folder"/); assert.match(all, /"address"/); assert.doesNotMatch(all, /data:image|"img"/)
})

// ---- The server, and the page in a browser. One summary for all of them.
let d, port, server, browser, gone, addressed; const ends = [], t0 = { after: f => ends.unshift(f) }
const origin = () => `${drawn(d).now.copy}.localhost:${port}`
before(async () => {
  // The server runs in this process, and what the reader has seen is saved in its home.
  d = desk(t0); process.env.LIVING_SUMMARY_HOME = d.home; app(path.join(d.cwd, 'dist')); app(path.join(d.cwd, 'old'), 'before', 20); await d.ok(['start', 'Rides', '--turn', 'Photo'])
  gone = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!DOCTYPE html><title>Dev</title><h1>Dev server</h1><input id="i"><p style="margin-top:1500px" id="far">Far</p><script>setTimeout(() => { i.focus(); far.scrollIntoView() }, 20); setTimeout(() => { i.blur(); i.focus() }, 900)</script><script>document.write(parent === window ? "own tab" : "in a frame")</script>') }); await new Promise(r => gone.listen(0, '127.0.0.1', r)); t0.after(() => { gone.close(); gone.closeAllConnections() }); addressed = `http://localhost:${gone.address().port}/`
  const tall = { kind: 'now', title: 'More of it', text: 'x', attachments: [{ type: 'table', cols: ['A'], rows: Array.from({ length: 30 }, (_, i) => ({ name: 'Row ' + i, cells: ['yes'] })) }] }
  await d.ok(['add'], [part({ before: { folder: 'old' }, now: { folder: 'dist' } }), { ...tall, id: 'more' }, part({ now: { folder: 'dist', path: '/bill' }, what: 'Only now' }, { id: 'single', title: 'The bill' }), { ...tall, id: 'even-more' }, part({ now: { address: addressed }, what: 'From an address', shows: 'component' }, { id: 'dev', title: 'A component' }), { ...tall, id: 'most' }])
  server = serve(d.home); await new Promise(r => server.listen(0, '127.0.0.1', r)); port = server.address().port; t0.after(() => { server.close(); server.closeAllConnections() })
  browser = await openBrowser(); t0.after(() => browser.close())
})
after(async () => { for (const f of ends) await f() })

test('a copied folder has an origin of its own, with absolute addresses, pages without .html, and one start page', async () => {
  const get = (at, o) => ask(port, origin(), at, o), start = /src="\/assets\/app\.js"/
  for (const at of ['/', '/bill', '/a/deep/way?x=1', '/index.html']) { const a = await get(at); assert.equal(a.code, 200, at); assert.match(a.type, /text\/html/); assert.match(a.body, start); assert.match(a.body, /livingSummary/) }
  assert.match((await get('/about')).body, /About/); assert.match((await get('/about.html')).body, /livingSummary[\s\S]*About/)
  const js = await get('/assets/app.js'); assert.match(js.type, /javascript/); assert.doesNotMatch(js.body, /livingSummary/); assert.match((await get('/assets/app.css')).type, /text\/css/)
  // A build with relative addresses asks for its files beside the page it is on.
  assert.equal((await get('/a/deep/assets/app.js')).code, 200); assert.equal((await get('/assets/nope.js')).code, 404)
  for (const at of ['/..%2f..%2fsummary.json', '/%2e%2e/%2e%2e/summary.json', '/../../summary.json', '/%00', '/%']) assert.ok((await get(at)).code >= 400 || !(await get(at)).body.includes('"turns"'), at)
  assert.equal((await ask(port, `0123456789abcdef.localhost:${port}`, '/')).code, 404); assert.equal((await ask(port, `127.0.0.1:${port}`, `/rides/live/${drawn(d).now.copy}/index.html`)).code, 404, 'not at the origin of the summary')
  // A page without a document around it was made for a host that writes one.
  const bare = path.join(d.dir(), 'live', 'e'.repeat(16)); fs.mkdirSync(bare); fs.writeFileSync(path.join(bare, 'index.html'), '<title>Bare</title><p>$& Bare</p>'); const b = (await ask(port, 'e'.repeat(16) + '.localhost', '/')).body; fs.rmSync(bare, { recursive: true }); assert.match(b, /^<!DOCTYPE html>[\s\S]*name="viewport"[\s\S]*livingSummary[\s\S]*<body><title>Bare<\/title><p>\$& Bare/)
  assert.match((await get('/')).headers['content-security-policy'], /frame-ancestors http:\/\/127\.0\.0\.1:\* http:\/\/localhost:\*/)
})
test('a project that is its own web page is shown as git knows it: with new files, without hidden and ignored ones', async t => {
  const d = desk(t), put = (f, x) => { fs.mkdirSync(path.dirname(path.join(d.cwd, f)), { recursive: true }); fs.writeFileSync(path.join(d.cwd, f), x) }, live = { type: 'live', what: 'Photo row added', page: 'on the bill', shows: 'app', now: { folder: '.' } }, add = () => ({ id: 'bill', kind: 'changed', title: 'Photo', attachments: [live] })
  await d.ok(['start', 'Rides', '--turn', 'Photo']); put('index.html', '<title>Rides</title><link rel="stylesheet" href="css/a.css"><h1>Rides</h1>'); put('css/a.css', 'h1{color:red}'); put('é new.html', '<h1>New</h1>'); put('.gitignore', 'private\n'); put('private/notes.txt', 'x'); put('.env', 'KEY=1'); put('.config/key', 'x'); git(d.cwd, 'add', 'css')
  await d.ok(['add'], add()); const [c] = copies(d), all = path.join(d.dir(), 'live', c); assert.deepEqual(fs.readdirSync(all, { recursive: true }).map(f => slashed(f).normalize()).sort(), ['css', 'css/a.css', 'index.html', 'é new.html'].sort())
  fs.rmSync(path.join(d.cwd, 'css/a.css')); await d.ok(['add'], add()); assert.ok(!fs.existsSync(path.join(d.dir(), 'live', copies(d)[0], 'css/a.css')))
  put('package.json', JSON.stringify({ scripts: { build: 'make' } })); await d.no(/folder that the build makes/, ['add'], add())
})
test('the types that a web build needs are known', async t => {
  const dir = path.join(d.dir(), 'live', 'f'.repeat(16)); fs.mkdirSync(dir); t.after(() => fs.rmSync(dir, { recursive: true }))
  for (const [ext, type] of Object.entries({ wasm: 'application/wasm', mjs: 'text/javascript', js: 'text/javascript', css: 'text/css', map: 'application/json', ttf: 'font/ttf', woff2: 'font/woff2', svg: 'image/svg+xml', ico: 'image/x-icon', webp: 'image/webp', webmanifest: 'application/manifest+json' })) { fs.writeFileSync(path.join(dir, 'a.' + ext), 'x'); const a = await ask(port, `${'f'.repeat(16)}.localhost:${port}`, '/a.' + ext); assert.ok(a.type.startsWith(type), `${ext}: ${a.type}`) }
})
test('the app cannot choose for the reader, nor read the summary', async () => {
  const body = JSON.stringify({ id: 'rides.x', choice: 'no', at: new Date().toISOString() }), put = (host, from) => ask(port, host, '/rides/choices.json', { method: 'PUT', body, headers: { 'content-type': 'application/json', origin: 'http://' + from } })
  assert.equal((await put(`127.0.0.1:${port}`, origin())).code, 403); assert.ok((await put(origin(), origin())).code >= 400); assert.equal((await put(`127.0.0.1:${port}`, `127.0.0.1:${port}`)).code, 200)
  const p = await browser.newPage(); await p.goto(`http://${origin()}/`); const tried = await p.evaluate(async (u, body) => { const go = o => fetch(u, o).then(r => r.type + r.status, () => 'refused'); return [await go(), await go({ method: 'PUT', body, headers: { 'content-type': 'application/json' } }), await go({ method: 'PUT', body })] }, `http://127.0.0.1:${port}/rides/choices.json`, body); assert.deepEqual(tried, ['refused', 'refused', 'refused']); await p.close()
})

const wait = ms => new Promise(r => setTimeout(r, ms))
const soon = async (read, want, ms = 12000) => { const end = Date.now() + ms; let is; do { is = await read(); if (typeof want === 'function' ? want(is) : is === want) return is; await wait(50) } while (Date.now() < end); assert.fail(`${JSON.stringify(is)}, not ${want}`) }
const open = async (t, { width = 1280, height = 860, touch = false, host = '127.0.0.1', before: first } = {}) => {
  const c = await browser.createBrowserContext(), p = await c.newPage(); t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.asked = []; p.on('request', r => p.asked.push(r.url()))
  await p.setViewport({ width, height, hasTouch: touch, isMobile: touch }); if (first) await p.evaluateOnNewDocument(first); await p.goto(`http://${host}:${port}/rides/`); return p
}
const at = (n, side = 'now') => `.part:nth-of-type(${n}) .live-side[data-side="${side}"]`, B = 1, S = 3, D = 5
const state = (p, s) => p.$eval(s, e => e.dataset.state), live = (p, s) => soon(() => state(p, s), 'live')
const near = (p, s) => p.$eval(s, e => e.querySelector('.live-window').scrollIntoView({ block: 'center', behavior: 'instant' }))
const inside = async (p, s) => (await p.$(s + ' iframe')).contentFrame()
// Where everything stands, without what is in the app's own frame, which comes and goes.
const places = p => p.$$eval(':is(.part,.part h2,.draw,.live-side,.live-side p,.live-window,.live-side img:not(.live-in img),.live-side button)', x => x.filter(e => e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(n => Math.round(n * 10) / 10).join() }))
// Where something in the app is on the page, which shows the app smaller.
const on = async (p, s, f, q) => { const i = await f.$eval(q, e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }); return p.$eval(s + ' iframe', (e, [x, y]) => { const r = e.getBoundingClientRect(), k = r.width / e.offsetWidth; return [r.left + x * k, r.top + y * k] }, i) }
const middle = (p, s) => p.$eval(s + ' .live-window', e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })

test('the app starts when it comes near, and nothing moves, scrolls or loses the focus', async t => {
  const p = await open(t); await live(p, at(B)); await live(p, at(B, 'before')); const far = drawn(d); assert.ok(far)
  assert.equal(await p.$(at(S) + ' iframe'), null); assert.ok(!p.asked.some(u => u.startsWith(addressed)), 'an address far away is not asked')
  await p.evaluate(() => { const b = document.createElement('button'); b.id = 'mine'; b.style.cssText = 'position:fixed;left:0;top:300px'; document.body.append(b); b.focus() })
  const was = await places(p); await p.evaluate(s => { const w = document.querySelector(s); scrollTo(0, w.getBoundingClientRect().top + scrollY - innerHeight - 300) }, at(S)); const y = await p.evaluate(() => scrollY)
  await soon(() => state(p, at(S)), s => s !== undefined); assert.deepEqual(await places(p), was); await live(p, at(S)); await wait(500)
  assert.deepEqual(await places(p), was); assert.equal(await p.evaluate(() => scrollY), y); assert.equal(await p.evaluate(() => document.activeElement.id), 'mine'); assert.deepEqual(p.errors, [])
  const f = await inside(p, at(S)); assert.equal(await f.$eval('h1', e => e.textContent), 'Bill now')
})
test('the picture stands in the place of the app, at the same size, until the app has drawn', async t => {
  const p = await open(t, { before: () => { const seen = window.seen = []; new MutationObserver(() => { for (const f of document.querySelectorAll('.live-side iframe')) if (!f.watched) { f.watched = true; const s = f.closest('.live-side'); const look = () => { const i = s.querySelector('img'); seen.push([s.dataset.state, getComputedStyle(f).opacity, i.checkVisibility() && i.complete && i.naturalWidth > 0]); if (s.dataset.state === 'load') setTimeout(look, 20) }; look() } }).observe(document, { childList: true, subtree: true }) } })
  await live(p, at(B)); const seen = await p.evaluate(() => window.seen); assert.ok(seen.length > 5); assert.ok(seen.filter(s => s[0] === 'load').every(s => s[1] === '0' && s[2]), JSON.stringify(seen))
  await soon(() => p.$eval(at(B) + ' iframe', f => getComputedStyle(f).opacity), '1'); const box = s => p.$eval(at(B) + ' ' + s, e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(n => Math.round(n)) }); assert.deepEqual(await box('iframe'), await box('img'))
})
test('the app is used where it stands, and the page is scrolled past it', async t => {
  const p = await open(t); const s = at(B); await live(p, s); await near(p, s); await wait(400); const f = await inside(p, s), [x, y] = await middle(p, s), scrolled = () => Promise.all([p.evaluate(() => Math.round(scrollY)), f.evaluate(() => Math.round(document.scrollingElement.scrollTop))])
  // Whoever scrolls down the page, with the pointer still, goes past the app.
  await p.mouse.move(x, 20); await wait(50); const [a] = await scrolled(); await p.evaluate(() => scrollBy(0, -200)); await wait(300); await p.mouse.move(x, y); await p.mouse.wheel({ deltaY: 100 }); await soon(scrolled, ([n, inner]) => n > a - 200 && inner === 0)
  // Whoever points in it uses it.
  await near(p, s); await wait(400); await p.mouse.move(x + 20, y + 10); await p.mouse.move(x + 40, y + 30); await wait(100); const [b] = await scrolled(); await p.mouse.wheel({ deltaY: 100 }); await soon(scrolled, ([n, inner]) => n === b && inner > 0)
  await f.evaluate(() => { document.scrollingElement.scrollTop = 0 }); await p.mouse.click(...await on(p, s, f, 'a')); await soon(() => f.$eval('h1', e => e.textContent), 'Bill now')
  await soon(() => p.$eval(s, e => e.dataset.route), '/bill'); await p.mouse.move(5, 500); await wait(50); await p.mouse.wheel({ deltaY: 120 }); await soon(scrolled, ([n]) => n > b)
  // And it can be opened in a tab of its own, or begun again.
  assert.equal(await p.$eval(s + ' a', e => [e.href, e.target, e.rel].join()), `http://${origin()}/,_blank,noopener`)
  await f.evaluate(() => localStorage.setItem('who', 'Kim')); const was = await places(p); await p.click(s + ' [data-again]'); assert.equal(await state(p, s), 'load'); await live(p, s); assert.deepEqual(await places(p), was); const g = await inside(p, s); assert.equal(await g.$eval('h1', e => e.textContent), 'Rides now'); assert.equal(await g.evaluate(() => localStorage.getItem('who')), null)
})
test('a finger scrolls past the app until the app is tapped', async t => {
  const p = await open(t, { width: 390, height: 780, touch: true }), s = at(B); await live(p, s); await near(p, s); await wait(300); const over = () => p.$eval(s + ' iframe', f => getComputedStyle(f).pointerEvents); assert.equal(await over(), 'none')
  assert.ok(await p.$eval(s + ' .live-tap', e => e.checkVisibility({ opacityProperty: true }))); const [x, y] = await middle(p, s); assert.ok(await p.$eval(s + ' .live-tap', e => e.getBoundingClientRect().bottom <= document.querySelector('.rail').getBoundingClientRect().top), 'the word for it is in sight'); await p.touchscreen.tap(x, y); await soon(over, 'auto'); assert.ok(!await p.$eval('#full', e => e.open)); await p.touchscreen.tap(4, 400); await soon(over, 'none')
})
test('before and now are beside each other, or one at a time where there is no room, and nothing moves', async t => {
  const wide = await open(t); assert.ok(await wide.evaluate((a, b) => { const [p, q] = [a, b].map(s => document.querySelector(s).getBoundingClientRect()); return p.right <= q.left && Math.abs(p.top - q.top) < 1 && Math.abs(p.width - q.width) < 1 }, at(B, 'before'), at(B))); assert.ok(!await wide.$eval('.live-switch', e => e.checkVisibility()))
  const p = await open(t, { width: 390 }), shown = side => p.$eval(at(B, side), e => e.checkVisibility({ visibilityProperty: true })); await live(p, at(B)); assert.equal(await shown('before'), false); assert.notEqual(await state(p, at(B, 'before')), 'live', 'what is not seen is not loaded')
  const still = () => p.$$eval('.part,.live-switch button,.live-side,.live-window', x => x.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].join() })), was = await still(); await p.click('.live-switch [data-show="before"]'); await live(p, at(B, 'before')); await soon(() => shown('now'), false); assert.deepEqual(await still(), was); assert.equal(await p.$eval('.live-switch [data-show="before"]', e => e.getAttribute('aria-pressed')), 'true')
  await p.click('.live-switch [data-show="now"]'); assert.equal(await state(p, at(B)), 'live', 'it goes on where it was'); assert.deepEqual(p.errors, [])
})
for (const [width, height] of [[1280, 860], [1280, 600], [765, 900], [390, 780]]) test(`all of the app is seen at ${width} × ${height}`, async t => {
  const p = await open(t, { width, height, touch: width < 500 }); await live(p, at(B)); await near(p, at(B)); await wait(200)
  const r = await p.evaluate(s => { const w = document.querySelector(s + ' .live-window').getBoundingClientRect(), f = document.querySelector(s + ' iframe'); return { w: w.width, h: w.height, fw: f.offsetWidth, fh: f.offsetHeight, k: f.getBoundingClientRect().width, top: w.top - document.querySelector('.task').getBoundingClientRect().bottom, bottom: (width => innerWidth > 640 ? innerHeight : document.querySelector('.rail').getBoundingClientRect().top)() - w.bottom, over: document.documentElement.scrollWidth - innerWidth } }, at(B))
  assert.equal(r.fw, 390); assert.equal(r.fh, 844); assert.ok(Math.abs(r.w - r.k) < 1); assert.ok(Math.abs(r.h / r.w - 844 / 390) < .01); assert.ok(r.top + r.bottom >= 0, JSON.stringify(r)); assert.ok(r.over <= 0, 'over the edge: ' + r.over); assert.ok(r.w > 180, 'wide: ' + r.w)
})
test('an address that does not answer any longer leaves the picture, and says so', async t => {
  const p = await open(t), s = at(D); await near(p, s); await live(p, s); assert.match(await (await inside(p, s)).$eval('body', e => e.textContent), /in a frame/); assert.match(await p.$eval(s, e => e.textContent), /Live component/);
  const q = await open(t); await q.setRequestInterception(true); q.on('request', r => r.url().startsWith(addressed) ? r.abort('connectionrefused') : r.continue()); const was = await places(q); await near(q, s); await soon(() => state(q, s), 'picture'); assert.deepEqual(await places(q), was)
  assert.match(await q.$eval(s, e => e.textContent), /Picture[\s\S]*not running/); assert.doesNotMatch(await q.$eval(s + ' .live-is', e => e.textContent), /Live/); assert.ok(await q.$eval(s + ' img', i => i.checkVisibility() && i.naturalWidth > 0)); assert.ok(!await q.$eval(s + ' a', e => e.checkVisibility({ visibilityProperty: true })))
  await q.click(s + ' .shot'); await wait(300); assert.ok(await q.$eval('#full', e => e.open), 'a picture opens, as every other')
})
test('an app that never draws leaves the picture', async t => {
  // A browser that does not know the app's name gets nothing at all, not even an error.
  const p = await open(t, { before: () => { const own = window.setTimeout; window.setTimeout = (f, ms, ...a) => own(f, ms >= 20000 ? 300 : ms, ...a) } }), s = at(S); await p.setRequestInterception(true); p.on('request', r => r.url().includes('.localhost:') ? r.respond({ status: 200, contentType: 'text/html', body: '' }) : r.continue())
  await near(p, s); await soon(() => state(p, s), 'picture'); assert.match(await p.$eval(s + ' .live-is', e => e.textContent), /Picture: the app did not start/); assert.match(await p.$eval(s + ' [data-again]', e => e.textContent), /Try again/)
  // It may still come, so it goes on loading until it is stopped.
  assert.ok(await p.$(s + ' iframe')); const play = s + ' [data-play]'; assert.ok(await p.$eval(play, e => e.checkVisibility({ visibilityProperty: true }))); assert.match(await p.$eval(play, e => e.getAttribute('aria-label')), /^Stop: /); await p.click(play); assert.equal(await state(p, s), 'stop'); assert.equal(await p.$(s + ' iframe'), null); await wait(500); assert.equal(await state(p, s), 'stop'); assert.match(await p.$eval(play, e => e.getAttribute('aria-label')), /^Play: /)
})
// The page as it is with the first app marked as heavy, and as it was afterwards.
const heavy = async (t, o) => { const f = path.join(d.dir(), 'summary.json'), was = fs.readFileSync(f, 'utf8'); await d.ok(['add'], { id: 'bill', attachments: [{ ...drawn(d), heavy: true }] }); t.after(() => fs.writeFileSync(f, was)); assert.equal(drawn(d).heavy, true); return open(t, o) }
test('a heavy app waits for Play, and the light ones start by themselves', async t => {
  await d.no(/"heavy" is true or false/, ['add'], part({ heavy: 'yes', now: { folder: 'dist' } }, { id: 'odd' }))
  const p = await heavy(t), s = at(B), play = s + ' [data-play]'; await soon(() => state(p, s), 'stop'); await near(p, at(S)); await live(p, at(S)); await near(p, s); await wait(300)
  assert.equal(await state(p, s), 'stop'); assert.equal(await p.$(s + ' iframe'), null); assert.ok(!p.asked.some(u => u.startsWith(`http://${d.saved().parts[0].attachments[0].before.copy}`)), 'nothing of it is loaded')
  assert.equal(await p.$eval(s + ' .live-is', e => e.textContent), 'Heavy: press Play'); assert.match(await p.$eval(play, e => e.getAttribute('aria-label')), /^Play: Now: Photo row added/); assert.ok(await p.$eval(s + ' img', i => i.checkVisibility() && i.naturalWidth > 0)); assert.ok(!await p.$eval(s + ' [data-again]', e => e.checkVisibility({ visibilityProperty: true })))
  const was = await places(p); await p.click(play); await live(p, s); assert.deepEqual(await places(p), was, 'nothing moves'); assert.equal(await state(p, at(B, 'before')), 'stop', 'the other one still waits'); assert.deepEqual(p.errors, [])
})
test('Stop takes the app away, also while it loads, and Play brings it back with what it kept', async t => {
  const p = await open(t), s = at(B), play = s + ' [data-play]'; await live(p, s); assert.match(await p.$eval(play, e => e.getAttribute('aria-label')), /^Stop: /); await (await inside(p, s)).evaluate(() => localStorage.setItem('who', 'Kim'))
  await near(p, s); await p.click(play); assert.equal(await state(p, s), 'stop'); assert.equal(await p.$(s + ' iframe'), null); assert.equal(await p.$eval(s + ' .live-is', e => e.textContent), 'Stopped')
  // It stays stopped when the reader goes away and comes back.
  await near(p, at(D)); await wait(200); await near(p, s); await wait(500); assert.equal(await state(p, s), 'stop')
  await p.$eval(play, b => { b.click(); b.click() }); await wait(900); assert.equal(await state(p, s), 'stop', 'stopped while it was loading'); assert.equal(await p.$(s + ' iframe'), null)
  await p.click(play); await live(p, s); assert.equal(await (await inside(p, s)).evaluate(() => localStorage.getItem('who')), 'Kim'); assert.deepEqual(p.errors, [])
})
test('on a phone a heavy app waits also when the switch shows it, and its buttons have room', async t => {
  const p = await heavy(t, { width: 320, height: 640, touch: true }), s = at(B, 'before'); await p.$eval('.live-switch', e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(300); await p.click('.live-switch [data-show="before"]'); await soon(() => state(p, s), 'stop'); await wait(300); assert.equal(await p.$(s + ' iframe'), null)
  await p.$eval(s + ' [data-play]', e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(300); await p.click(s + ' [data-play]'); await live(p, s); assert.deepEqual(await p.$eval(s + ' .live-acts', e => { const b = [...e.children].map(x => x.getBoundingClientRect()), r = e.getBoundingClientRect(); return [b.length, b.every((x, i) => x.height >= 40 && (!i || x.left >= b[i - 1].right + 4)), b.at(-1).right <= r.right + 1, document.documentElement.scrollWidth <= innerWidth] }), [3, true, true, true])
})
test('the app tells what is at a place, and never what was typed', async t => {
  const p = await open(t), s = at(B); await live(p, s); const f = await inside(p, s); await f.type('#who', 'secret'); await f.type('#find', 'secret'); await f.evaluate(() => { document.scrollingElement.scrollTop = 0 })
  const spot = q => f.$eval(q, e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }), told = async q => { const [x, y] = await spot(q); return p.evaluate((s, x, y) => new Promise(r => { const w = document.querySelector(s + ' iframe').contentWindow; addEventListener('message', function h(e) { if (e.source === w && e.data.id === 'mine') { removeEventListener('message', h); r(e.data) } }); w.postMessage({ livingSummary: 'at', id: 'mine', x, y }, '*') }), s, x, y) }
  const add = await told('button i'); assert.deepEqual([add.livingSummary, add.label, add.route], ['here', 'Add a photo', '/']); assert.equal(add.box.length, 4); assert.ok(add.box.every(n => n >= 0 && n <= 100))
  const box = await f.$eval('button', e => { const r = e.getBoundingClientRect(); return [r.left / innerWidth, r.top / innerHeight, r.width / innerWidth, r.height / innerHeight].map(n => n * 100) }); add.box.forEach((n, i) => assert.ok(Math.abs(n - box[i]) < .2, `${add.box} ${box}`))
  assert.equal((await told('#who')).label, 'Name'); assert.equal((await told('#find')).label, 'Find a ride'); assert.equal((await told('a')).label, 'Bill'); assert.equal((await told('h1')).label, 'Rides now'); assert.equal((await told('li')).label, 'Ride 0'); assert.equal((await told('main')).label.includes('Rides now Bill'), false, 'not all the text of what holds the rest')
  await f.$eval('a', a => a.click()); await soon(() => p.$eval(s, e => e.dataset.route), '/bill'); assert.ok(!JSON.stringify([await told('#who'), await told('#find'), await told('h1'), await told('main')]).includes('secret')); assert.equal((await told('h1')).route, '/bill')
  // It answers only the page that shows it.
  const other = await f.evaluate(() => new Promise(r => { let n = 0; addEventListener('message', e => { if (e.data?.livingSummary === 'here') n++ }); window.postMessage({ livingSummary: 'at', id: 1, x: 5, y: 5 }, '*'); setTimeout(() => r(n), 200) })); assert.equal(other, 0)
})
test('liveAt gives the page what is at a place, and nothing where nobody answers', async t => {
  const p = await open(t); await live(p, at(B)); await near(p, at(D)); await live(p, at(D)); const go = (s, x, y) => p.evaluate(async (s, x, y) => { const f = document.querySelector(s + ' iframe'), t = performance.now(), got = await window.livingSummary.liveAt(f, x, y); return { got, ms: performance.now() - t } }, s, x, y)
  const f = await inside(p, at(B)); await f.evaluate(() => { document.scrollingElement.scrollTop = 0 }); const [x, y] = await f.$eval('h1', e => { const r = e.getBoundingClientRect(); return [r.left + 5, r.top + 5] }), one = await go(at(B), x, y); assert.equal(one.got.label, 'Rides now'); assert.equal(one.got.route, '/'); assert.equal(one.got.box.length, 4)
  const none = await go(at(D), 5, 5); assert.equal(none.got, null); assert.ok(none.ms < 1500)
})
test('an app at an address that takes the focus and scrolls gives both back', async t => {
  const p = await open(t); await p.evaluate(s => { const b = document.createElement('input'); b.id = 'mine'; b.style.cssText = 'position:fixed;left:0;top:300px'; document.body.append(b); const w = document.querySelector(s); scrollTo(0, w.getBoundingClientRect().top + scrollY - innerHeight - 300); b.focus() }, at(D)); const y = await p.evaluate(() => scrollY)
  await live(p, at(D)); await wait(1200); assert.equal(await p.evaluate(() => scrollY), y); await soon(() => p.evaluate(() => document.activeElement.id), 'mine')
  // By hand it goes in, and stays.
  await near(p, at(D)); await wait(300); const [x, z] = await middle(p, at(D)); await p.mouse.move(x, z); await p.mouse.move(x + 20, z + 20); await wait(150); await p.mouse.click(x + 20, z + 20); await wait(200); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'IFRAME')
})
test('a sign-in in the app’s own tab is seen in the frame only when the summary has the same host name', async t => {
  for (const [host, sees] of [['127.0.0.1', null], ['localhost', 'signed in']]) { const p = await open(t, { host }), own = await p.browserContext().newPage(); await own.goto(addressed); await own.evaluate(() => localStorage.setItem('who', 'signed in')); await own.close(); await near(p, at(D)); await live(p, at(D)); assert.equal(await (await inside(p, at(D))).evaluate(() => localStorage.getItem('who')), sees, host) }
})

// ---- As an artifact. Only tried with a made-up host.
const asArtifact = async (t, fake, artifact = 'https://claude.ai/artifact/x', more) => {
  const { live: l } = attachments, dir = temp(t, 'ls-art-'), f = path.join(dir, 'index.html'); fs.writeFileSync(f, page({ summaries: [{ id: 's', title: 'S', turns: [{ id: 'a', name: 'A' }], issues: [], parts: [{ id: 'p', kind: 'new', title: 'P', turns: ['a'], attachments: [{ ...l.example, artifact, ...more }] }] }] }))
  const c = await browser.createBrowserContext(), p = await c.newPage(); t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.evaluateOnNewDocument(fake); await p.goto(pathToFileURL(f).href); return p
}
const db = 'const db = { collection: () => ({ onSnapshot() {}, doc: () => ({ get: async () => ({ exists: false }), set: async () => {} }) }) };'
test('in an artifact the app is the other artifact, and the picture where that does not run', async t => {
  const ok = await asArtifact(t, `${db} window.claude = { use: async n => n === 'db' ? db : { render: async (e, call) => { window.call = call; window.was = [e.children.length, e.querySelector('a')?.href, getComputedStyle(e).padding, getComputedStyle(e).borderWidth, e.offsetHeight]; e.replaceChildren(document.createElement('section')); return { status: 'loading', onStatus: f => setTimeout(f, 50, { status: 'live' }) } } } }`), s = '.live-side[data-side="now"]'
  await live(ok, s); assert.deepEqual(await ok.evaluate(() => window.call), { server: 'Artifacts', tool: 'render_artifact', input: { slug: 'https://claude.ai/artifact/x' } }); assert.deepEqual(await ok.evaluate(() => window.was), [1, 'https://claude.ai/artifact/x', '0px', '0px', 844]); assert.equal(await ok.$('iframe'), null); assert.equal(await state(ok, '.live-side[data-side="before"]'), 'picture'); assert.equal(await ok.$eval(s + ' a[data-tab]', e => e.href), 'https://claude.ai/artifact/x')
  for (const use of ['null', '{}', `{ render: async () => { throw new Error('no') } }`, `{ render: async () => ({ status: 'fallback', onStatus() {} }) }`, `{ render: async () => ({ status: 'loading', onStatus: f => setTimeout(f, 50, { status: 'blocked' }) }) }`]) { const p = await asArtifact(t, `${db} window.claude = { use: async n => n === 'db' ? db : ${use} }`), was = await places(p); await soon(() => state(p, s), 'picture'); assert.ok(await p.$eval(s + ' img', i => i.checkVisibility() && i.naturalWidth > 0), use); assert.deepEqual(await places(p), was); assert.deepEqual(p.errors, []) }
  const big = await asArtifact(t, `${db} window.claude = { use: async n => { if (n !== 'embed') return db; window.asked = true; return { render: async () => ({ status: 'live', onStatus() {} }) } } }`, undefined, { heavy: true }); await soon(() => state(big, s), 'stop'); assert.equal(await big.evaluate(() => window.asked), undefined); assert.equal(await state(big, '.live-side[data-side="before"]'), 'picture', 'no Play where nothing can run'); await big.click(s + ' [data-play]'); await live(big, s); await big.click(s + ' [data-play]'); assert.equal(await state(big, s), 'stop'); assert.equal(await big.$(s + ' .live-in'), null); assert.deepEqual(big.errors, [])
  const none = await asArtifact(t, `${db} window.claude = { use: async n => { if (n === 'embed') window.asked = true; return db } }`, null); await soon(() => state(none, s), 'picture'); assert.equal(await none.evaluate(() => window.asked), undefined)
})

// ---- Comments on the app itself
const said = () => Object.values(JSON.parse(fs.readFileSync(path.join(d.dir(), 'comments.json'), 'utf8')))
const rect = (p, q) => p.$eval(q, e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] })
// Where something in the app is on the page.
const over = async (p, s, f, q) => { const i = await f.$eval(q, e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }); return p.$eval(s + ' iframe', (e, [x, y, w, h]) => { const r = e.getBoundingClientRect(), k = r.width / e.offsetWidth; return [r.left + x * k, r.top + y * k, w * k, h * k] }, i) }
const close = (a, b, by) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= by)
const marking = async (t, o) => { fs.rmSync(path.join(d.dir(), 'comments.json'), { force: true }); const p = await open(t, o), s = at(B); await live(p, s); await near(p, s); await wait(300); const f = await inside(p, s); await soon(() => p.$eval('.talk [data-mark]', b => b.disabled), false); await p.click('.talk [data-mark]'); return { p, s, f } }
const write = async (p, text) => { await soon(() => p.evaluate(() => document.activeElement.matches('.write textarea')), true); await p.keyboard.type(text); await p.keyboard.press('Enter'); await soon(() => p.$('.write:not([hidden])'), null) }
// The tip of the speech bubble, which is at the right upper corner of what it is on.
const tipAt = async (p, [x, y, w]) => { const r = await rect(p, '.pin'); return Math.abs(r[0] - x - w) < 8 && Math.abs(r[1] + r[3] - y) < 8 }

test('in the app, what is pointed at is outlined, and a click marks it without pressing it', async t => {
  const { p, s, f } = await marking(t), link = await over(p, s, f, 'a'); await p.mouse.move(link[0] + 5, link[1] + 5); await p.mouse.move(link[0] + 12, link[1] + 7)
  await soon(async () => close(await rect(p, '.aim'), link, 8), true); await p.mouse.click(link[0] + 12, link[1] + 7); await write(p, 'Call it Receipt'); assert.equal(await f.$eval('h1', e => e.textContent), 'Rides now')
  const [{ text, on }] = said(); assert.equal(text, 'Call it Receipt'); assert.deepEqual([on.part, on.draw, on.live.side, on.live.route, on.live.label, on.img], ['bill', 0, 'Now', '/', 'Bill', drawn(d).now.img]); assert.equal(on.box.length, 4)
  await p.keyboard.press('Escape'); assert.ok(await tipAt(p, link)); assert.deepEqual(p.errors, [])
  // Out of marking it is used as before, beside the speech bubble.
  await p.mouse.move(link[0] + 30, link[1] + 40); await p.mouse.move(link[0] + 4, link[1] + 10, { steps: 5 }); await p.mouse.click(link[0] + 4, link[1] + 10); await soon(() => f.$eval('h1', e => e.textContent), 'Bill now')
})
test('the mark follows what it is on when the app scrolls, and on another page of the app it says where that is', async t => {
  const { p, s, f } = await marking(t), b = await over(p, s, f, 'button'); await p.mouse.click(b[0] + 5, b[1] + 5); await write(p, 'Larger'); await p.keyboard.press('Escape'); assert.ok(await tipAt(p, b))
  await f.evaluate(() => { document.scrollingElement.scrollTop = 60 }); await soon(async () => tipAt(p, await over(p, s, f, 'button')), true); const w = await rect(p, s + ' .live-window')
  // Away from there it waits at the corner of the app.
  const corner = async () => { const r = await rect(p, '.pin'); return Math.abs(r[0] - w[0] - w[2]) < 20 && Math.abs(r[1] + r[3] - w[1]) < 20 }
  await f.evaluate(() => { document.scrollingElement.scrollTop = 1500 }); await soon(corner, true); await f.evaluate(() => { document.scrollingElement.scrollTop = 0 }); await soon(() => tipAt(p, b), true)
  await f.$eval('a', a => a.click()); await soon(corner, true); await p.hover('.pin'); await soon(() => p.$eval('.said', e => e.checkVisibility() && e.querySelector('.lost').textContent), 'On “Add a photo”, at / in the app'); await p.mouse.move(5, 400)
  await p.click(s + ' [data-again]'); await live(p, s); await soon(async () => tipAt(p, await over(p, s, await inside(p, s), 'button')), true)
  // The page opened again finds it as well.
  await p.reload(); await live(p, s); await near(p, s); await soon(async () => tipAt(p, await over(p, s, await inside(p, s), 'button')), true); assert.deepEqual(p.errors, [])
})
test('a box is drawn on the app, and nothing in the app is used while marking', async t => {
  const { p, s, f } = await marking(t), [x, y] = await rect(p, s + ' .live-window'); assert.equal(await p.$eval(s + ' iframe', e => getComputedStyle(e).pointerEvents), 'none')
  await p.mouse.move(x + 20, y + 200); await p.mouse.down(); await p.mouse.move(x + 60, y + 230, { steps: 4 }); await p.mouse.move(x + 120, y + 260, { steps: 4 }); await p.mouse.up(); await write(p, 'Fewer rows'); const [{ on }] = said(), w = await rect(p, s + ' .live-window')
  assert.ok(close(on.box, [20 / w[2] * 100, 200 / w[3] * 100, 100 / w[2] * 100, 60 / w[3] * 100], 1), on.box.join()); assert.equal(on.live.route, '/'); assert.equal(await f.evaluate(() => document.scrollingElement.scrollTop), 0); assert.deepEqual(p.errors, [])
})
test('an app at an address is marked as well, without knowing what is there', async t => {
  fs.rmSync(path.join(d.dir(), 'comments.json'), { force: true }); const p = await open(t), s = at(D); await near(p, s); await live(p, s); await near(p, s); await wait(300); await soon(() => p.$eval('.talk [data-mark]', b => b.disabled), false); await p.click('.talk [data-mark]')
  const [x, y, w, h] = await rect(p, s + ' .live-window'); await p.mouse.click(x + w / 2, y + h / 2); await write(p, 'Here'); const [{ on }] = said(); assert.deepEqual(on.live, { side: 'Now' }); assert.equal(on.box, undefined); await p.keyboard.press('Escape'); assert.equal(await p.$$eval('.pin', l => l.filter(e => e.checkVisibility()).length), 1); assert.deepEqual(p.errors, [])
})
test('with the keyboard the arrows go past the app, and a finger marks in it', async t => {
  const { p } = await marking(t), what = new Set(); await p.evaluate(() => scrollTo(0, 0)); for (let i = 0; i < 9; i++) { await p.keyboard.press('ArrowDown'); await wait(60); what.add(await p.$eval('.says', e => e.textContent)) } assert.ok(what.has('Live app: Now'), [...what].join()); assert.ok(what.size > 5, [...what].join())
  const m = await marking(t, { width: 390, height: 780, touch: true }), a = await over(m.p, m.s, m.f, 'button'); await m.p.touchscreen.tap(a[0] + a[2] / 2, a[1] + a[3] / 2); await write(m.p, 'Larger'); assert.equal(said()[0].on.live.label, 'Add a photo'); assert.deepEqual(m.p.errors, [])
})
test('an agent is told what in the app a comment is on, and sees it where the app began', async t => {
  const e = desk(t); app(path.join(e.cwd, 'dist')); await e.ok(['start', 'Rides', '--turn', 'Photo']); await e.ok(['add'], part({ now: { folder: 'dist' } })); const img = drawn(e).now.img
  const say = (id, on) => { const f = path.join(e.dir(), 'comments.json'), was = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; fs.writeFileSync(f, JSON.stringify({ ...was, [`rides.${id}`]: { text: 'Larger', on: { part: 'bill', draw: 0, ...on }, at: '2026-01-01T10:00:00.000Z' } })) }
  say('aaaa', { box: [10, 12, 20, 6], img, live: { side: 'Now', route: '/', label: 'Add a photo' } }); const one = await e.ok(['comments']); assert.match(one, /Photo added to the bill: “Add a photo”, at \/ in the live app, Now, on the bill/); assert.match(one, /as the app began.*\.png/i)
  say('aaaa', { box: [10, 88.4, 20, 6], live: { side: 'Now', route: '/bill', label: 'Pay' } }); const two = await e.ok(['comments']); assert.match(two, /“Pay”, at \/bill in the live app, Now/); assert.match(two, /20% from the left and 91% from the top/); assert.doesNotMatch(two, /\.png/)
})
