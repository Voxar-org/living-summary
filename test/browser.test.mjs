import test, { before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { page as html } from '../skills/living-summary/src/page.mjs'
import { glided, openBrowser } from './open.mjs'
import { task } from './fixture.mjs'

let browser, url, dir
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-'))
  fs.writeFileSync(path.join(dir, 'index.html'), html({ summaries: [task], gallery: true, replay: true }))
  url = pathToFileURL(path.join(dir, 'index.html')).href
  browser = await openBrowser()
})
after(async () => { await browser?.close(); fs.rmSync(dir, { recursive: true, force: true }) })

// A page that is left open goes on moving, and slows down every test after it.
let opened = []; afterEach(async () => { const l = opened; opened = []; await Promise.all(l.map(c => c.close())) })
const open = async (width = 1280, touch = false) => {
  const c = await browser.createBrowserContext(), p = await c.newPage(); opened.push(c)
  await p.setViewport({ width, height: 860, hasTouch: touch, isMobile: touch })
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message))
  await p.goto(url, { waitUntil: 'load' })
  return p
}
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms))
// What is read must become this, soon: a busy computer takes longer.
const becomes = async (read, want) => { const end = Date.now() + 3000; let is; do { is = await read(); try { return assert.deepEqual(is, want) } catch { await wait(50) } } while (Date.now() < end); assert.deepEqual(is, want) }
const lines = p => p.$$eval('#lines path', x => x.length)
const ringed = p => p.$$eval('[data-on]', x => x.length)
const zoom = p => p.$eval('#full img', i => new DOMMatrix(getComputedStyle(i).transform).a)
const at = p => p.$eval('#full img', i => { const m = new DOMMatrix(getComputedStyle(i).transform); return [m.e, m.f] })
const wheel = (p, o) => p.evaluate(o => { const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 640, clientY: 430, ...o }); if (o.notch) Object.defineProperty(e, 'wheelDeltaY', { value: o.notch }); document.querySelector('#full .pan').dispatchEvent(e) }, o)
const full = async (w, t) => { const p = await open(w, t); await p.evaluate(() => document.querySelector('.pair').scrollIntoView({ block: 'center' })); await wait(200); await p.click('.pair .shot[data-cap="Now"]'); await wait(400); return p }
// Until everything has glided and faded to its place, however long the computer takes for it. What goes on for ever is no transition.
const settled = async p => { await wait(); await p.waitForFunction(() => !document.getAnimations().some(a => a instanceof CSSTransition)) }
const choose = async (p, v) => { await p.select('.view:not([hidden]) .compare', v); await settled(p) }
const places = p => p.$$eval('.view:not([hidden]) :is(.part,.part h2,.draw,.task,.rail :is([data-turn],.group))', x => x.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + (e.closest('.task,.rail') ? 0 : scrollY), r.width, r.height].map(Math.round).join() }))

for (const w of [1280, 765, 390]) test(`nothing is cut off or too small at ${w}`, async () => {
  const p = await open(w, w < 500)
  for (const view of ['bikes', 'attachments']) {
    await p.evaluate(v => document.querySelector(`[data-go="${v}"]`).click(), view); await wait()
    const r = await p.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll('body *')].filter(x => x.checkVisibility() && [...x.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(x).fontSize) < 13).map(x => x.textContent.slice(0, 30)),
      cut: [...document.querySelectorAll('.draw *')].filter(x => x.checkVisibility() && !x.closest('.says,.steps') && [...x.childNodes].some(n => n.nodeType === 3 && n.data.trim())).filter(x => {
        const r = document.createRange(); r.selectNodeContents(x); const t = r.getBoundingClientRect(), b = x.closest('.card,.draw').getBoundingClientRect()
        return t.left < b.left - 1 || t.right > b.right + 1 || t.bottom > b.bottom + 1
      }).map(x => x.textContent.trim().slice(0, 30)),
    }))
    assert.deepEqual(r, { over: 0, small: [], cut: [] }, view)
  }
  assert.deepEqual(p.errors, [])
})
test('a turn outlines what it changed and draws a line to each; pressing it again clears', async () => {
  const p = await open()
  assert.equal(await lines(p), 0)
  await p.click('.rail [data-turn="phone"]'); await wait()
  assert.equal(await ringed(p), 2)
  assert.ok(await lines(p) >= 1)
  const same = await p.evaluate(() => document.querySelector('#lines path').getAttribute('stroke') === document.querySelector('[data-turn="phone"]').style.getPropertyValue('--c'))
  assert.ok(same)
  await p.click('.rail [data-turn="phone"]'); await p.mouse.move(900, 850); await wait()
  assert.equal(await ringed(p), 0); assert.equal(await lines(p), 0)
})
test('a line goes only to what is on the screen; the rest is counted on the turn', async () => {
  const p = await open(); await p.click('.rail [data-turn="phone"]'); await wait()
  const more = () => p.$eval('[data-turn="phone"] small', s => s.textContent)
  // One to what is there, and one to the edge that there is more beyond.
  assert.equal(await lines(p), 2); assert.equal(await more(), '1 below')
  await p.evaluate(() => document.querySelector('.draw[data-on] td[data-t~=phone]').scrollIntoView({ block: 'center' }))
  await becomes(more, '1 above'); await becomes(() => lines(p), 2)
})
test('on a phone the turns do not overlap, and the full size buttons are in one row', async () => {
  const p = await full(390, true)
  assert.equal(await p.$$eval('#full .tools button', x => new Set(x.filter(b => b.checkVisibility()).map(b => { const r = b.getBoundingClientRect(); return Math.round(r.top + r.height / 2) })).size), 1)
  await p.keyboard.press('Escape')
  assert.ok(await p.$$eval('.view:not([hidden]) .rail [data-turn]', x => x.filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect()).every((r, i, a) => !i || r.left >= a[i - 1].right - 1)))
})
test('a drawing gets one box, however many details in it the turn changed, and one line, which stops at the border', async () => {
  const p = await open(); await p.click('.rail [data-turn="phone"]'); await wait()
  const boxes = () => p.$$eval('.view:not([hidden]) .draw:has([data-t~=phone])', l => l.map(d => [d.matches('[data-on]') && d.style.boxShadow !== '', d.querySelectorAll('[data-on]').length, (d.style.boxShadow.match(/0 0 0 /g) || []).length]))
  const one = await boxes(); assert.ok(one.length); for (const b of one) assert.deepEqual(b, [true, 0, 2])
  await p.evaluate(() => { document.querySelectorAll('.view:not([hidden]) .table tbody :is(th,td)').forEach(e => { e.dataset.t = 'phone' }) }); for (let i = 0; i < 2; i++) await p.click('.rail [data-turn="phone"]'); await wait(); for (const b of await boxes()) assert.deepEqual(b, [true, 0, 2])
  // Two turns: their boxes lie around each other, and both lines stop at the outer one.
  await p.evaluate(() => { document.querySelectorAll('.view:not([hidden]) .table tbody :is(th,td)').forEach(e => { e.dataset.t = 'phone photo' }) }); await p.click('.rail [data-turn="photo"]'); await p.$eval('.view:not([hidden]) .draw:has(>.table)', e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.mouse.move(900, 2); await wait()
  const r = await p.$eval('.view:not([hidden]) .draw:has(>.table)', e => { const r = e.getBoundingClientRect(), out = Math.max(...[...e.style.boxShadow.matchAll(/0px 0px 0px (\d+)px|0 0 0 (\d+)px/g)].map(m => +(m[1] || m[2]))); return { edge: r.left - out, dots: [...document.querySelectorAll('#lines circle')].filter(c => +c.getAttribute('cy') > r.top && +c.getAttribute('cy') < r.bottom).map(c => +c.getAttribute('cx')) } }); assert.deepEqual(r.dots, [r.edge, r.edge])
})
test('pointing at a turn shows it, and pointing at a part shows its turns', async () => {
  const p = await open()
  await p.hover('.rail [data-turn="photo"]'); await wait(); assert.ok(await ringed(p) > 0)
  await p.mouse.move(900, 850); await wait(); assert.equal(await ringed(p), 0)
  await p.hover('.part h2'); await wait()
  assert.deepEqual(await p.$$eval('.rail .lit', x => x.map(b => b.dataset.turn)), ['return'])
})
test('screens of a flow stay in the same row until the phone layout, where they are swiped', async () => {
  const p = await open(), rows = () => p.$$eval('.steps li', x => new Set(x.slice(0, 5).map(l => Math.round(l.getBoundingClientRect().top))).size)
  for (const w of [1280, 1000, 765, 660, 390]) { await p.setViewport({ width: w, height: 860 }); await wait(40); assert.equal(await rows(), 1, String(w)) }
})
test('the circles come when a pair is pointed at, and are always there on touch', async () => {
  const p = await open(), seen = q => q.$eval('.circle', c => getComputedStyle(c).opacity)
  assert.equal(await seen(p), '0'); await p.hover('.pair .shot'); await wait(400); assert.equal(await seen(p), '1')
  assert.equal(await seen(await open(390, true)), '1')
})
for (const w of [1280, 765, 390]) test('no control moves the layout at ' + w, async () => {
  const p = await open(w, w < 500), was = await places(p)
  for (const v of ['diff', 'peek', 'slider', 'side']) { await choose(p, v); assert.deepEqual(await places(p), was, v) }
  if (w > 500) { await p.hover('.task h1'); await wait(500); assert.ok(await p.$eval('.task details', d => d.open)); assert.deepEqual(await places(p), was, 'details'); await p.mouse.move(2, 850); await wait(700) } else { await p.tap('.task summary'); await wait(400); assert.deepEqual(await places(p), was, 'details'); await p.tap('.task summary'); await wait(400) }
  await p.evaluate(() => document.querySelector('[data-turn="return"]').click()); await wait(700); assert.deepEqual(await places(p), was, 'turn')
  if (w > 500) for (const e of ['.rail [data-turn="photo"] i', '.pair .shot', '.relations .card']) { await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), e); await p.mouse.move(2, 2); await wait(250); const rest = await places(p); await p.hover(e); await wait(250); assert.deepEqual(await places(p), rest, e) }
})
const rings = (p, name) => p.$eval('.view:not([hidden]) ' + name, d => {
  const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }, circles = [...d.querySelectorAll('.circle')].filter(c => getComputedStyle(c).opacity === '1').map(box)
  const seen = [...d.querySelectorAll('.call,td:not(:first-child),.graph li,.track:not(.axis),.tree li,.links text')].filter(e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.textContent.trim() + e.innerHTML)
  const mid = e => { const t = e.matches('.call') ? e.querySelector('.txt') : e.matches('.tree li') ? e.querySelector('span') : e; if (!t || getComputedStyle(t).opacity === '0') return; const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); return b.width && [b.left + b.width / 2, b.top + b.height / 2] }
  const inside = e => { const m = mid(e); return m && circles.some(c => m[0] > c[0] && m[0] < c[2] && m[1] > c[1] && m[1] < c[3]) }
  // A ring's line may lie on no word, and on no other ring.
  const texts = []; for (const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); w.nextNode();) { const e = w.currentNode.parentElement; if (!w.currentNode.data.trim() || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('.says,title,option')) continue; const r = document.createRange(); r.selectNodeContents(w.currentNode); const b = r.getBoundingClientRect(); if (b.width) texts.push([e.textContent, b.left, b.top + 3, b.right, b.bottom - 3]) }
  for (const e of d.querySelectorAll('.tag')) if (e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) texts.push(['label ' + e.textContent, ...box(e)])
  const cut = circles.flatMap(c => texts.filter(([, l, t, r, b]) => l < c[2] && r > c[0] && t < c[3] && b > c[1] && !(l >= c[0] + 3 && r <= c[2] - 3 && t >= c[1] + 3 && b <= c[3] - 3)).map(t => t[0]))
  const crossed = circles.filter((a, i) => circles.some((b, j) => j > i && a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1)).length
  const empty = circles.filter(c => !texts.some(([, l, t, r, b]) => l > c[0] && r < c[2] && t > c[1] && b < c[3]) && ![...d.querySelectorAll('.mark')].some(m => { const b = box(m); return b[0] > c[0] && b[2] < c[2] && b[1] > c[1] && b[3] < c[3] })).length
  const kind = c => ['new', 'gone', 'changed'].find(k => c.classList.contains(k)), odd = [...d.querySelectorAll('[data-change]')].filter(e => { const m = e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.parentElement.closest('[data-change]') && mid(e); return m && ![...d.querySelectorAll('.circle')].some(c => { const b = box(c); return kind(c) === e.dataset.change && m[0] > b[0] && m[0] < b[2] && m[1] > b[1] && m[1] < b[3] }) }).map(e => e.dataset.change + ' ' + e.textContent)
  return { odd, cut, crossed, empty, circles: circles.length, missed: seen.filter(e => mid(e) && e.closest('[data-change]') && !inside(e)).map(e => e.textContent), wrong: seen.filter(e => mid(e) && !e.closest('[data-change]') && inside(e)).map(e => e.textContent) }
})
const kinds = { table: '.draw:has(>.table)', lanes: '.lanes', relations: '.relations', states: '.draw:has(>.states)', timeline: '.time', moved: '.moved', decision: '.draw.two' }
test('pointing at any drawing circles what changed in it, and only that', async () => {
  const p = await open(); await p.evaluate(() => document.querySelector('[data-go="attachments"]').click()); await wait()
  for (const [kind, where] of Object.entries(kinds)) {
    await p.evaluate(s => document.querySelector('.view:not([hidden]) ' + s).scrollIntoView({ block: 'center' }), where); await p.mouse.move(2, 2); await wait(300); assert.equal((await rings(p, where)).circles, 0, kind)
    const was = await places(p); await p.hover('.view:not([hidden]) ' + where); await wait(350); const r = await rings(p, where)
    assert.ok(r.circles > 0, kind); assert.deepEqual([r.missed, r.wrong, r.odd, r.cut, r.crossed, r.empty], [[], [], [], [], 0, 0], kind); assert.deepEqual(await places(p), was, kind)
  }
  assert.deepEqual(p.errors, [])
})
test('on touch the circles of a drawing are always there, also after the way to compare changed', async () => {
  const p = await open(390, true); await p.evaluate(() => document.querySelector('[data-go="attachments"]').click()); await wait(400)
  for (const how of ['side', 'diff']) { await choose(p, how); await wait(300); for (const [kind, where] of Object.entries(kinds)) { const r = await rings(p, where); assert.ok(r.circles > 0, how + kind); assert.deepEqual([r.missed, r.wrong, r.odd, r.cut, r.crossed, r.empty], [[], [], [], [], 0, 0], how + kind) } }
})
test('with the difference chosen, the calls are circled in the one drawing there is', async () => {
  const p = await open(); await choose(p, 'diff'); await p.evaluate(() => document.querySelector('.lanes').scrollIntoView({ block: 'center' })); await p.hover('.lanes .card.is'); await wait(350)
  const r = await rings(p, '.lanes'); assert.equal(r.circles, 2); assert.deepEqual([r.missed, r.wrong], [[], []])
})
test('the task opens when its title is pointed at, stays while its text is read, and closes after', async () => {
  const p = await open(), is = () => p.$eval('.task details', d => d.open)
  await p.hover('.task h1'); await wait(400); assert.ok(await is()); await p.click('.task h1'); await wait(200); assert.ok(await is(), 'a click does not close it')
  await p.hover('.task dl dd'); await wait(500); assert.ok(await is(), 'reading'); await p.mouse.move(640, 840); await wait(700); assert.ok(!await is())
  await p.hover('.compare'); await wait(400); assert.ok(!await is(), 'the setting beside it does not open it')
  await p.focus('.task summary'); await p.keyboard.press('Enter'); await wait(300); assert.ok(await is(), 'keyboard')
})
test('how to compare is one setting for every pair, remembered, and the pictures glide there', async () => {
  const p = await open(), left = () => p.$$eval('.pair .shot[data-cap="Now"]', x => x.filter(e => e.checkVisibility()).map(e => Math.round(e.getBoundingClientRect().left)))
  assert.equal(await p.$$eval('.part :is(select,[data-mode],[data-flag])', x => x.length), 0)
  // Each frame says where the picture is, so that a computer that is slow to ask still sees the way there.
  const a = await left(); await p.evaluate(() => { const e = [...document.querySelectorAll('.pair .shot[data-cap="Now"]')].find(e => e.checkVisibility()); window.went = []; (function step() { went.push(Math.round(e.getBoundingClientRect().left)); requestAnimationFrame(step) })() })
  await p.select('.compare', 'slider'); await becomes(() => p.evaluate(() => document.getAnimations().filter(a => a instanceof CSSTransition).length + (went.at(-1) === went[0] ? 1 : 0)), 0); const c = await left(), went = await p.evaluate(() => went)
  assert.ok(a[0] > c[0] && went.some(x => x < a[0] && x > c[0]), [a, went, c].join(' '))
  await p.reload(); await wait(); assert.equal(await p.$eval('.compare', e => e.value), 'slider'); assert.deepEqual(await left(), c)
})
for (const w of [1280, 692, 390]) test('a screen keeps its size however it is compared, with nothing empty under it, at ' + w, async () => {
  const p = await open(w, w < 500), look = () => p.$eval('.pair', e => { const v = e.querySelector('.views').getBoundingClientRect(); return [...e.querySelectorAll('.shot')].filter(s => s.checkVisibility({ visibilityProperty: true })).map(s => { const r = s.getBoundingClientRect(); return [Math.round(r.width), Math.round(v.bottom - r.bottom), r.left >= v.left - 1 && r.right <= v.right + 1] }) })
  const [first] = await look()
  for (const how of ['side', 'diff', 'peek', 'slider']) { await choose(p, how); for (const s of await look()) assert.deepEqual(s, [first[0], 0, true], how) }
})
test('a long page is shown whole, and still fits on the screen', async () => {
  const p = await open(), high = await p.$eval('.pair', e => { const i = e.cloneNode(true); i.style.setProperty('--long', 3.2); i.querySelector('.views').style.setProperty('--r', '780/2496'); e.after(i); const h = i.querySelector('.views').getBoundingClientRect().height, w = i.querySelector('.shot').getBoundingClientRect().width; i.remove(); return [h, h / w] })
  assert.ok(high[0] <= 640 && Math.abs(high[1] - 3.2) < .02, high.join())
})
test('on a phone the difference takes the place of the old picture, and says so', async () => {
  const p = await open(390, true); await choose(p, 'diff')
  assert.deepEqual(await p.$eval('.pair', e => [...e.querySelectorAll('.shot')].filter(s => s.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map(s => s.dataset.cap)), ['Difference', 'Now'])
  assert.equal(await p.$eval('.pair .how', e => getComputedStyle(e).visibility + getComputedStyle(e, '::before').content), 'visible"Difference"')
})
test('every icon can be seen, and has the same size in its column', async () => {
  const p = await open(); await p.evaluate(() => document.querySelector('[data-go="attachments"]').click()); await wait()
  const r = await p.$$eval('.view:not([hidden]) .table td .mark:last-child', x => x.map(e => { const b = e.getBoundingClientRect(), t = e.closest('td').getBoundingClientRect(); return [b.width, b.height, Math.abs(b.left + b.width / 2 - t.left - t.width / 2) < 1 && b.top >= t.top && b.bottom <= t.bottom, e.closest('td').matches('.part,.draw,.view')].join() }))
  assert.equal(r.length, 9); assert.deepEqual([...new Set(r)], ['28,28,true,false'])
})
for (const w of [1280, 765, 692]) test('the data drawing has one line for each field, even gaps, and lines that cross no words, at ' + w, async () => {
  const p = await open(w), r = await p.$eval('.graph', g => {
    const box = e => e.getBoundingClientRect(), words = [...g.querySelectorAll('li>span,li>code,h4>span')].filter(e => e.checkVisibility() && box(e).width > 1)
    const cards = [...g.querySelectorAll('.col')].map(c => [...c.children].map(box)), o = box(g)
    return {
      high: [...new Set([...g.querySelectorAll('li')].map(e => Math.round(box(e).height)))].length, cut: words.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent),
      gaps: [...new Set(cards.flatMap(c => c.slice(1).map((r, i) => Math.round(r.top - c[i].bottom))))].length,
      crossed: [...g.querySelectorAll('.links>path')].flatMap(l => Array.from({ length: 41 }, (_, i) => l.getPointAtLength(l.getTotalLength() * i / 40)).flatMap(q => words.filter(e => { const b = box(e), x = q.x + o.left, y = q.y + o.top; return x > b.left && x < b.right && y > b.top && y < b.bottom }).map(e => e.textContent))),
    }
  })
  assert.deepEqual(r, { high: 1, cut: [], gaps: 1, crossed: [] })
})
test('a relation says its type on a phone, where it has no line, and leaves it to the line elsewhere', async () => {
  const says = async p => p.$eval('[data-id="Ride.endPlace"] .to', e => e.checkVisibility()); assert.equal(await says(await open()), false); assert.equal(await says(await open(390, true)), true)
})
test('Difference puts the changes between the two, and lanes in one drawing', async () => {
  const p = await open(), x = c => p.$eval('.pair [data-cap="' + c + '"]', e => e.getBoundingClientRect().left), seen = () => p.$eval('.lanes .call.was', e => e.checkVisibility({ visibilityProperty: true }))
  assert.ok(await seen()); await choose(p, 'diff'); assert.ok(await x('Before') < await x('Difference') && await x('Difference') < await x('Now')); assert.ok(!await seen())
})
test('the slider uncovers one picture over the other, and a press without a drag opens it', async () => {
  const p = await open(); await choose(p, 'slider'); const cut = () => p.$eval('.pair [data-cap="Before"]', i => getComputedStyle(i).clipPath), a = await cut()
  await p.focus('.pair input[type=range]'); for (let i = 0; i < 9; i++) await p.keyboard.press('ArrowRight'); await wait(); assert.notEqual(await cut(), a)
  await p.click('.pair input[type=range]'); await wait(400); assert.ok(await p.$eval('#full', d => d.open))
})
test('no card lies in another card, and a card stands out from the page', async () => {
  const p = await open(); await p.click('[data-go="attachments"]'); await wait()
  assert.equal(await p.$$eval('.card .card, .card .shot', x => x.length), 0)
  assert.ok(await p.$$eval('.card', x => x.every(c => getComputedStyle(c).backgroundColor !== getComputedStyle(document.body).backgroundColor)))
  assert.equal(await p.$$eval('.draw', x => x.filter(d => !d.matches('.card') && getComputedStyle(d).backgroundColor !== 'rgba(0, 0, 0, 0)').length), 0)
})
test('relations are drawn as lines, also the ones that did not change', async () => {
  const p = await open(); await p.evaluate(() => document.querySelector('.relations').scrollIntoView()); await wait()
  assert.equal(await p.$$eval('.relations .links>path', x => x.length), 3)
})
test('a picture opens at its own size, grows out of the page, and leaves room to press outside', async () => {
  const p = await open(1600); await p.setViewport({ width: 1600, height: 1700 }); await p.evaluate(() => document.querySelector('.pair').scrollIntoView({ block: 'center' })); await wait(200)
  const small = await p.$eval('.pair .shot[data-cap="Now"]', e => e.getBoundingClientRect().width), size = () => p.$eval('#full img', i => i.getBoundingClientRect().width)
  await p.evaluate(() => { window.sizes = []; const see = () => { const w = document.querySelector('#full img').getBoundingClientRect().width; if (w) sizes.push(w); if (sizes.length < 400) requestAnimationFrame(see) }; see() })
  await p.click('.pair .shot[data-cap="Now"]'); await wait(600); assert.equal(await size(), 720); const mid = (await p.evaluate(() => sizes)).filter(w => w > small + 1 && w < 719); assert.ok(mid.length > 1 && mid.every((w, i) => !i || w >= mid[i - 1]), mid.join())
  await p.mouse.click(60, 500); await wait(400); assert.ok(!await p.$eval('#full', d => d.open))
  for (const [w, h] of [[1280, 860], [765, 842], [390, 800]]) { const q = await open(w, w < 500); await q.setViewport({ width: w, height: h, hasTouch: w < 500, isMobile: w < 500 }); for (const shot of ['.pair .shot', '.steps .shot']) { await q.evaluate(s => document.querySelector(s).click(), shot); await wait(400); const r = await q.$eval('#full img', i => { const r = i.getBoundingClientRect(); return [r.width / innerWidth, r.height / innerHeight] }); assert.ok(r[0] <= .93 && r[1] <= .82, w + shot + r); await q.keyboard.press('Escape'); await wait(400) } }
})
test('Escape closes the picture', async () => {
  const p = await full(); assert.ok(await p.$eval('#full', d => d.open)); await p.keyboard.press('Escape'); await wait(400); assert.ok(!await p.$eval('#full', d => d.open))
})
test('trackpad: pinch zooms, two fingers move', async () => {
  const p = await full(); await wheel(p, { deltaY: -40, ctrlKey: true }); const z = await zoom(p); assert.ok(z > 1.2)
  for (let n = 0; n < 4; n++) await wheel(p, { deltaY: -40, ctrlKey: true }); const z2 = await zoom(p), a2 = await at(p); await wheel(p, { deltaY: 12, deltaX: 5, notch: -36 }); const b = await at(p)
  assert.equal(await zoom(p), z2); assert.ok(b[1] < a2[1] && b[0] < a2[0])
})
test('mouse with a wheel: a notch zooms, dragging moves', async () => {
  const p = await full(); await wheel(p, { deltaY: -100, notch: 120 }); const z = await zoom(p); assert.ok(z > 1.1)
  for (let n = 0; n < 9; n++) await wheel(p, { deltaY: -100, notch: 120 }); const a = await at(p)
  await p.mouse.move(640, 430); await p.mouse.down(); await p.mouse.move(600, 400, { steps: 4 }); await p.mouse.up(); await wait()
  const b = await at(p); assert.ok(b[0] < a[0] && b[1] < a[1])
})
test('Magic Mouse: a click zooms in where it is pressed, a second click fits it again', async () => {
  const p = await full(); await p.mouse.click(600, 430); await wait(350); assert.ok(await zoom(p) > 1.5)
  await p.mouse.click(600, 430); await wait(350); assert.equal(await zoom(p), 1)
})
test('touch: two fingers zoom', async () => {
  const p = await full(390, true), c = await p.createCDPSession(), t = (type, ...x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x.map((v, id) => ({ x: v, y: 430, id })) })
  await t('touchStart', 170, 220); await t('touchMove', 120, 270); await t('touchMove', 80, 310); await t('touchEnd'); await wait()
  assert.ok(await zoom(p) > 1.5)
})
test('going from Now to Before at full size keeps the place and the zoom', async () => {
  const p = await full(); await wheel(p, { deltaY: -40, ctrlKey: true }); const a = [await zoom(p), await at(p)]
  await p.click('#full [data-to="0"]'); await wait(); assert.deepEqual([await zoom(p), await at(p)], a)
})
test('every call lies on its card, at the same height before and now', async () => {
  for (const w of [1280, 765, 390]) {
    const p = await open(w), r = await p.evaluate(() => { const b = (e) => e.getBoundingClientRect(), l = document.querySelector('.lanes'), on = c => [...l.querySelectorAll('.call.' + c)].filter(e => e.checkVisibility()).every(e => b(e).bottom <= b(l.querySelector('.card.' + c)).bottom + 1 && b(e).top >= b(l.querySelector('.card.' + c)).top); const tops = c => [...l.querySelectorAll('.call.' + c)].map(e => Math.round(b(e).top)); return [on('is'), on('was'), innerWidth < 641 || String(tops('is')) === String(tops('was'))] })
    assert.deepEqual(r, [true, true, true], String(w))
  }
})
test('the task stays at the top, and opens to its details', async () => {
  const p = await open(); await p.evaluate(() => scrollTo(0, 1500)); await wait()
  assert.equal(await p.$eval('.view:not([hidden]) .task', h => Math.round(h.getBoundingClientRect().top)), 0)
  await p.hover('.view:not([hidden]) .task h1'); await wait(400)
  assert.ok(await p.$eval('.task dl', d => d.checkVisibility()))
})
test('a new turn comes in at the top of the list and brings its parts', async () => {
  const p = await open(), turns = () => p.$$eval('.rail [data-turn]', x => x.filter(b => b.checkVisibility()).map(b => b.dataset.turn)), parts = () => p.$$eval('.part', x => x.filter(b => b.checkVisibility()).length)
  await p.click('[data-replay]'); await glided(p); assert.deepEqual(await turns(), ['return']); const a = await parts()
  await p.click('[data-replay]'); await glided(p); assert.deepEqual(await turns(), ['photo', 'return']); assert.ok(await parts() > a)
  const used = await p.evaluate(() => { let n = 0; const o = document.startViewTransition.bind(document); document.startViewTransition = f => { n++; return o(f) }; document.querySelector('[data-replay]').click(); return n }); assert.equal(used, 1)
})
test('the words on the lines between states never meet each other, a line or the edge of the card, and every line has its arrowhead', async () => {
  for (const w of [1280, 765, 390]) {
    const p = await open(w); await p.click('[data-go="attachments"]'); await wait(200)
    assert.deepEqual(await p.$eval('.view:not([hidden]) .states', s => {
      const words = [...s.querySelectorAll('text')], box = e => e.getBoundingClientRect(), card = box(s.closest('.card')), bad = []
      const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
      words.forEach((t, i) => { const r = box(t); if (r.left < card.left + 4 || r.right > card.right - 4) bad.push('outside: ' + t.textContent); words.slice(i + 1).forEach(u => meet(r, box(u)) && bad.push(t.textContent + ' meets ' + u.textContent)) })
      for (const l of s.querySelectorAll('.links>path')) {
        const o = box(s), n = l.getTotalLength(), id = l.getAttribute('marker-end').slice(5, -1), tips = document.querySelectorAll('#' + id)
        for (let i = 0; i <= n; i += 2) { const q = l.getPointAtLength(i), x = q.x + o.left, y = q.y + o.top, t = words.find(t => { const r = box(t); return x > r.left && x < r.right && y > r.top && y < r.bottom }); if (t) { bad.push('a line through: ' + t.textContent); break } }
        if (tips.length !== 1 || !tips[0].closest('svg').checkVisibility()) bad.push('no arrowhead')
      }
      return bad
    }), [], String(w))
  }
})
test('long words on the lines between states go on more lines, so that no box and no edge of the card hides them', async t => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-')); t.after(() => fs.rmSync(own, { recursive: true, force: true }))
  const states = [{ id: 'none', name: 'No copy here', at: [1, 2] }, { id: 'newest', name: 'Newest copy', at: [1, 1] }, { id: 'older', name: 'Older copy', at: [3, 1] }, { id: 'gone', name: 'Copy lost', at: [3, 2] }]
  const moves = [{ from: 'none', to: 'newest', text: 'Restore' }, { from: 'newest', to: 'older', text: 'Work goes on elsewhere' }, { from: 'older', to: 'newest', text: 'Restore: not possible yet', change: 'new' }, { from: 'older', to: 'gone', text: 'Disk is wiped', change: 'gone' }]
  const d = { type: 'states', states, moves }, [one, ...rest] = task.issues
  fs.writeFileSync(path.join(own, 'index.html'), html({ summaries: [{ ...task, parts: [{ id: 'copies', kind: 'changed', title: 'Copies', turns: [task.turns[0].id], attachments: [d] }], issues: [{ ...one, attachments: [d] }, ...rest] }] }))
  for (const w of [1280, 765, 390, 360]) {
    const p = await open(w); await p.goto(pathToFileURL(path.join(own, 'index.html')).href); await p.waitForSelector('.issue .states text')
    assert.deepEqual(await p.$$eval('.states', l => l.flatMap(s => {
      const box = e => e.getBoundingClientRect(), card = box(s.closest('.card')), of = s.closest('.issue') ? 'issue: ' : 'part: ', words = [...s.querySelectorAll('text')], bad = []
      const meet = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
      if (words.length !== 4) bad.push(of + words.length + ' words')
      words.forEach((t, i) => { const lines = [...t.children].map(box), say = of + t.textContent
        if (lines.some(r => r.left < card.left || r.right > card.right || r.top < card.top)) bad.push(say + ' is outside')
        for (const b of s.querySelectorAll('.node')) if (lines.some(r => meet(r, box(b)))) bad.push(say + ' is behind ' + b.textContent)
        for (const u of words.slice(i + 1)) if ([...u.children].some(r => lines.some(q => meet(q, box(r))))) bad.push(say + ' meets ' + u.textContent) })
      for (const l of s.querySelectorAll('.links>path')) { const o = box(s), n = l.getTotalLength(); for (let i = 0; i <= n; i += 2) { const q = l.getPointAtLength(i), x = q.x + o.left, y = q.y + o.top, t = words.find(t => [...t.children].map(box).some(r => x > r.left && x < r.right && y > r.top + 2 && y < r.bottom - 2)); if (t) { bad.push(of + 'a line through ' + t.textContent); break } } }
      return bad
    })), [], String(w)); assert.deepEqual(p.errors, [])
    // What a comment on them is saved with is the same however many lines they are on.
    assert.deepEqual(await p.$$eval('.issue .states text', l => l.map(t => t.dataset.says)), moves.map(m => m.text))
  }
})
test('with the difference chosen, the calls say Difference, and the pictures stay right under their words', async () => {
  const p = await open(), gap = () => p.$eval('.pair', x => Math.round(x.querySelector('[data-cap=Now]').getBoundingClientRect().top - x.querySelector('figcaption').getBoundingClientRect().bottom))
  const said = () => p.$$eval('.lanes figcaption span', x => x.filter(s => s.checkVisibility({ visibilityProperty: true })).map(s => s.textContent))
  const was = await gap(); assert.deepEqual(await said(), ['Before', 'Now'])
  await p.select('.view:not([hidden]) .compare', 'diff'); await wait(600)
  assert.equal(await gap(), was); assert.deepEqual(await said(), ['Difference'])
})
// What the reader sees at a point of the first pair, measured from the middle of the new picture.
const seen = (p, dx = 0, dy = 0) => p.evaluate((dx, dy) => {
  const v = document.querySelector('.pair .views'), n = v.querySelector('[data-cap="Now"]').getBoundingClientRect(), h = v.querySelector('.hole').getBoundingClientRect(), old = v.querySelector('[data-cap="Before"]')
  const o = old.getBoundingClientRect(), sides = getComputedStyle(old).clipPath.match(/calc\([^)]*\)|-?[\d.]+(px|%)/g).slice(0, 4)
  const cut = sides.map((s, i) => [...s.matchAll(/([-+] ?)?([\d.]+)(px|%)/g)].reduce((n, [, sign, v, u]) => n + (sign?.startsWith('-') ? -1 : 1) * (u === '%' ? v / 100 * (i % 2 ? o.width : o.height) : +v), 0)), x = n.left + n.width / 2 + dx, y = n.top + n.height / 2 + dy
  const box = { l: o.left + cut[3], r: o.right - cut[1], t: o.top + cut[0], b: o.bottom - cut[2] }, size = box.r - box.l
  return { before: size > 1 && Math.hypot(x - (box.l + box.r) / 2, y - (box.t + box.b) / 2) < size / 2, ring: Math.round(h.width), rim: size > 1 && Math.abs(h.left - box.l) < 5 }
}, dx, dy)
const middle = async p => { await p.evaluate(() => document.querySelector('.pair .views').scrollIntoView({ block: 'center' })); await wait(200); return p.$eval('.pair [data-cap="Now"]', e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }) }
test('looking through: the new picture shows, and a hole at the pointer shows the old one', async () => {
  const p = await open(); await choose(p, 'peek'); await p.mouse.move(2, 2); const [x, y] = await middle(p)
  assert.equal((await seen(p)).before, false)
  await p.mouse.move(x, y); await becomes(async () => { const a = await seen(p); return (a.before && a.rim && a.ring > 80) || JSON.stringify(a) }, true); assert.equal((await seen(p, 110)).before, false)
  await p.mouse.move(x + 110, y); await becomes(async () => (await seen(p, 110)).before, true); assert.equal((await seen(p)).before, false)
  await p.mouse.move(2, 2); await becomes(async () => (await seen(p, 110)).before, false)
  await p.mouse.click(x, y); await wait(400); assert.equal(await p.$eval('#full img', i => i.alt), 'Now')
})
test('looking through with a finger: holding shows the old picture above the finger and follows it, without opening the picture; a tap opens it', async () => {
  const p = await open(390, true); await choose(p, 'peek'); const [x, y] = await middle(p), c = await p.createCDPSession()
  const t = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] }), top = await p.evaluate(() => scrollY)
  await t('touchStart', x, y); await wait(450); const h = await p.$eval('.pair .hole', e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 }); assert.ok(h < y - 30, [h, y].join(' '))
  await t('touchMove', x, y + 20); await t('touchMove', x, y + 50); await wait(60)
  const l = await p.$eval('.pair .hole', e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 }); assert.ok(Math.abs(l - h - 50) < 3, [h, l].join(' ')); assert.equal(await p.evaluate(() => scrollY), top)
  await t('touchEnd'); await wait(400); assert.equal(await p.$eval('#full', d => d.open), false); await becomes(async () => (await seen(p)).ring < 2, true)
  await p.touchscreen.tap(x, y); await wait(400); assert.equal(await p.$eval('#full', d => d.open), true)
})
test('the words above a picture say how to see the old one: point with a mouse, hold with a finger', async () => {
  for (const [w, touch, says] of [[1280, false, 'Point to see before'], [390, true, 'Hold to see before']]) { const p = await open(w, touch); await choose(p, 'peek'); assert.equal(await p.$eval('.pair figcaption b', b => [...b.children].filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => e.innerText || getComputedStyle(e, '::before').content.slice(1, -1)).join()), says) }
})
test('looking through with the keyboard: the old picture shows while it has the focus', async () => {
  const p = await open(); await choose(p, 'peek'); await p.keyboard.press('Tab'); await p.evaluate(() => document.querySelector('.pair [data-cap="Before"]').focus({ focusVisible: true })); await settled(p)
  assert.equal(await p.$eval('.pair [data-cap="Before"]', e => /^inset\(0(px|%)?\)$/.test(getComputedStyle(e).clipPath)), true)
})
// The turn list: how wide it is, whether all its names can be read, and the room the page has.
const list = p => p.evaluate(() => { const b = e => e.getBoundingClientRect(), r = b(document.querySelector('.rail')), m = b(document.querySelector('main')); return { width: Math.round(r.width), right: Math.round(r.right), names: [...document.querySelectorAll('.rail [data-turn] span')].every(s => b(s).left + 30 < r.right && s.checkVisibility({ opacityProperty: true })), main: Math.round(m.width), left: Math.round(m.left), centre: Math.round(m.left + m.width / 2 - innerWidth / 2) } })
for (const w of [692, 765, 1100]) test('the turn list floats and leaves the page its width at ' + w, async () => {
  const p = await open(w), a = await list(p), was = await places(p)
  assert.ok(a.width <= 44 && !a.names && a.main >= Math.min(860, w - 100), JSON.stringify(a))
  await p.hover('.rail [data-turn="photo"] i'); await becomes(async () => (await list(p)).names, true); await settled(p); const b = await list(p); assert.ok(b.names && b.right > b.left, JSON.stringify(b)); assert.equal(b.main, a.main); assert.deepEqual(await places(p), was)
  assert.equal(await p.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(); return !!document.elementFromPoint(r.right - 20, r.top + 60).closest('.rail') }), true)
  await p.mouse.move(w - 5, 500); await becomes(async () => (await list(p)).width, a.width)
})
test('with room beside the page, the names stand there, and the page is in the middle', async () => {
  for (const w of [1240, 1280, 1600]) { const a = await list(await open(w)); assert.ok(a.names && a.right <= a.left - 14 && a.main === 860 && Math.abs(a.centre) <= 1, w + JSON.stringify(a)) }
})
test('a line starts at the list, and the names lie over it', async () => {
  const p = await open(765); await p.click('.rail [data-turn="phone"] i'); await p.mouse.move(760, 500); await wait(400); const a = await list(p)
  const from = () => p.$$eval('#lines path', x => x.map(l => Math.round(l.getPointAtLength(0).x))); const f = await from(); assert.ok(f.length && f.every(x => Math.abs(x - a.right) < 3), f + ' ' + a.right)
  await p.hover('.rail [data-turn="phone"] i'); await wait(350); assert.deepEqual(await from(), f); assert.ok(await p.evaluate(() => +getComputedStyle(document.querySelector('.rail')).zIndex > +getComputedStyle(document.querySelector('#lines')).zIndex))
})
test('with a finger: a tap opens the list, a name marks its turn and closes it, and a tap beside it closes it', async () => {
  const p = await open(820, true), dot = async (dx = 0) => { const r = await p.$eval('.rail [data-turn="photo"] i', i => { const r = i.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }); await p.touchscreen.tap(r[0] + dx, r[1]); await wait(400) }
  await dot(); assert.ok((await list(p)).names); assert.equal(await ringed(p), 0)
  await dot(60); assert.equal((await list(p)).names, false); assert.ok(await ringed(p) > 0)
  await dot(); assert.ok((await list(p)).names); await p.touchscreen.tap(700, 700); await wait(400); assert.equal((await list(p)).names, false)
})
test('the dot of a turn is where its line leaves the list, and picking the turn moves nothing', async () => {
  for (const width of [765, 1280]) {
    const p = await open(width); await p.evaluate(() => { document.querySelector('.view:not([hidden]) .rail [data-turn="photo"] span').firstChild.textContent = 'A name so long that it takes more than one line in the list' }); await wait()
    const dots = () => p.$$eval('.view:not([hidden]) .rail i', l => l.map(i => { const r = i.getBoundingClientRect(), list = i.closest('.rail').getBoundingClientRect(); return [r.left - list.left, r.top - list.top].map(Math.round) })), before = await dots()
    await p.evaluate(() => document.querySelector('.view:not([hidden]) .rail [data-turn="photo"]').click()); await wait(); assert.deepEqual(await dots(), before)
    const far = await p.evaluate(() => { const r = document.querySelector('.view:not([hidden]) .rail [data-turn="photo"] i').getBoundingClientRect(); return [...document.querySelectorAll('#lines path')].map(l => Math.abs(l.getPointAtLength(0).y - (r.top + r.height / 2))) }); assert.ok(far.length); assert.ok(far.every(x => x < 1), `${width}: ${far}`)
  }
})
test('the dot on what a turn changed stays level with the turn’s own dot while that is beside it, so the line is there as long as it can be seen', async () => {
  const p = await open(); await p.evaluate(() => { const v = document.querySelector('.view:not([hidden])'), d = v.querySelector('.draw.pair'); d.style.minHeight = '1500px'; document.querySelectorAll('.rail [data-turn][aria-pressed=true]').forEach(b => b.click()) })
  const turn = await p.evaluate(() => document.querySelector('.view:not([hidden]) .draw.pair').closest('.part').dataset.t.split(' ')[0]); await p.click(`.view:not([hidden]) .rail [data-turn="${turn}"]`); await wait(500)
  // Where the pair begins and ends on the screen, and the dots that are on its edge.
  const look = top => p.evaluate(async top => { const v = document.querySelector('.view:not([hidden])'), d = v.querySelector('.draw.pair'); scrollBy({ top: d.getBoundingClientRect().top - top, behavior: 'instant' }); await new Promise(r => setTimeout(r, 120)); const r = d.getBoundingClientRect(), m = v.querySelector('.rail [data-turn][aria-pressed=true] i').getBoundingClientRect(); return { mother: m.top + m.height / 2, top: r.top, bottom: r.bottom, dots: [...document.querySelectorAll('#lines circle')].map(c => +c.getAttribute('cy')).filter(y => y > r.top && y < r.bottom) } }, top)
  const same = (is, want, why) => assert.ok(is.length === 1 && Math.abs(is[0] - want) < 1, `${why}: ${is} is not ${want}`)
  let s = await look(400); assert.ok(s.mother < 400); same(s.dots, s.top + 34, 'below its mother it is near the top of the pair')
  s = await look(-300); same(s.dots, s.mother, 'beside its mother'); s = await look(-900); same(s.dots, s.mother, 'still beside its mother')
  s = await look(-1400); assert.ok(s.bottom < s.mother); same(s.dots, s.bottom - 34, 'it leaves with the end of the pair')
})
test('with the keyboard, the list is open while it has the focus', async () => {
  const p = await open(765); await p.keyboard.press('Tab'); await p.evaluate(() => document.querySelector('.rail [data-turn="photo"]').focus({ focusVisible: true })); const names = async want => { for (const end = Date.now() + 4000; (await list(p)).names !== want && Date.now() < end;) await wait(50); assert.equal((await list(p)).names, want) }; await names(true)
  await p.evaluate(() => document.querySelector('.compare').focus()); await names(false)
})
test('the colours: a ground without a tint, words and marks that stand out, light and dark', async () => {
  for (const scheme of ['light', 'dark']) {
    const p = await open(1280); await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]); await wait()
    assert.deepEqual(await p.evaluate(() => {
      const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), probe = document.body.appendChild(document.createElement('i')), bad = []
      const rgb = v => { probe.style.color = v; c.fillStyle = getComputedStyle(probe).color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      const lum = v => rgb(v).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0)
      const need = (a, b, least) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m), r = (x + .05) / (y + .05); if (r < least) bad.push(a + ' on ' + b + ' ' + r.toFixed(2)) }
      for (const v of ['--bg', '--card', '--line', '--mute', '--ink']) { const q = rgb('var(' + v + ')'); if (Math.max(...q) - Math.min(...q) > 6) bad.push(v + ' has a tint') }
      for (const a of ['--ink', '--mute', '--new', '--gone', '--changed']) for (const b of ['--bg', '--card']) need('var(' + a + ')', 'var(' + b + ')', 4.5)
      { const q = rgb('var(--changed)'), far = (a, b) => Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i])); need('var(--bg)', 'var(--changed)', 4.5); if (!(q[0] >= q[1] && q[1] > q[0] * .75 && q[2] < q[1] * .4)) bad.push('changed is not yellow: ' + q); if (far('var(--part)', 'var(--changed)') < 50) bad.push('orange looks like yellow') }
      for (const [v, i] of [['--new', 1], ['--gone', 0]]) { need('var(--bg)', 'var(' + v + ')', 4.5); const q = rgb('var(' + v + ')'); if (q.some((x, j) => j !== i && x >= q[i])) bad.push(v + ' has the wrong colour') }
      const b = document.querySelector('.rail [data-turn]'); b.click()
      for (const t of document.querySelectorAll('[data-turn]')) { const v = t.style.getPropertyValue('--c'); need(v, 'var(--bg)', 3); need(getComputedStyle(b).color, v, 4.5); for (const k of ['--new', '--gone', '--changed']) { const d = Math.hypot(...rgb(v).map((x, i) => x - rgb('var(' + k + ')')[i])); if (d < 60) bad.push('a turn ' + v + ' looks like ' + k + ' ' + Math.round(d)) } }
      return bad
    }), [], scheme)
  }
})
test('green is new, red is gone and yellow is changed, wherever a change is marked', async () => {
  const p = await open(); await p.click('[data-go="attachments"]'); await wait(400)
  // One of every kind of mark that the examples do not have.
  await p.evaluate(() => { const v = document.querySelector('.view:not([hidden])'); v.insertAdjacentHTML('beforeend', ['new', 'gone', 'changed'].map(k => '<em class="tag ' + k + '">x</em><p class="node ' + k + '">x</p><ol class="steps"><li class="hot ' + k + '"><button class="shot"></button><p>x</p></li></ol>').join('') + '<em class="kind new">x</em><em class="kind removed">x</em><em class="kind changed">x</em>') })
  const r = await p.evaluate(() => {
    const v = document.querySelector('.view:not([hidden])'), probe = v.appendChild(document.createElement('i')), is = c => { probe.style.color = c; return getComputedStyle(probe).color }, said = {}, bad = []
    const look = (name, where, prop, pick = x => x) => { for (const k of ['new', 'gone', 'changed']) for (const e of v.querySelectorAll(where.replaceAll('KIND', k))) { const [style, pseudo] = prop.split('::'); const got = pick(getComputedStyle(e, pseudo && '::' + pseudo)[style]); said[name + ' ' + k] = 1; if (got !== is(k === 'changed' && prop === 'backgroundColor' ? 'var(--yellow)' : 'var(--' + k + ')')) bad.push(name + ' ' + k + ' ' + got) } }
    look('label', '.tag.KIND', 'backgroundColor'); look('box', '.node.KIND', 'borderTopColor'); look('step', '.hot.KIND .shot', 'boxShadow', s => s.match(/^(rgb\([^)]*\))/)?.[1]); look('step words', '.hot.KIND p', 'color')
    look('call', '.call.is.KIND>i', 'borderTopColor'); look('call words', '.call.is.KIND .txt', 'color'); look('field', '.graph li.KIND>span', 'color'); look('line', '.links path.KIND', 'stroke'); look('line words', '.links text.KIND', 'fill'); look('time', '.track.KIND>div>i', 'backgroundColor')
    for (const [k, c] of [['new', 'new'], ['removed', 'gone'], ['changed', 'changed']]) if (getComputedStyle(v.querySelector('.kind.' + k)).color !== is('var(--' + c + ')') && getComputedStyle(v.querySelector('.kind.' + k)).backgroundColor !== is('var(--' + c + ')')) bad.push('part ' + k)
    return { bad: [...new Set(bad)], said: Object.keys(said).length }
  })
  assert.deepEqual(r.bad, []); assert.ok(r.said >= 20, String(r.said))
  // On pictures the three keep one colour in light and dark, and are told apart as well.
  const c = await p.evaluate(() => ['new', 'gone', 'changed'].map(k => { const i = document.querySelector('.shot').appendChild(Object.assign(document.createElement('i'), { className: 'circle ' + k })); return getComputedStyle(i).borderTopColor.match(/\d+/g).map(Number) }))
  assert.ok(c[0][1] > c[0][0] && c[0][1] > c[0][2] && c[1][0] > c[1][1] + 80 && c[1][0] > c[1][2] + 80 && c[2][0] > c[2][2] + 120 && c[2][1] > c[2][2] + 120 && c[2][0] >= c[2][1], JSON.stringify(c))
})
test('with the difference chosen, every call still has its words', async () => {
  const p = await open(); await choose(p, 'diff')
  const said = await p.$$eval('.view:not([hidden]) .lanes .call.is .txt', x => x.map(e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }))); assert.ok(said.length > 2 && said.every(Boolean), said.join())
})
test('every call that is shown has its arrow, before and now', async () => {
  const p = await open(), seen = () => p.$$eval('.view:not([hidden]) .lanes .call:has(.txt)', l => l.filter(c => c.querySelector('.txt').checkVisibility({ visibilityProperty: true, opacityProperty: true })).map(c => c.querySelector('i').checkVisibility({ visibilityProperty: true, opacityProperty: true })))
  assert.ok((await seen()).length > 4); assert.ok((await seen()).every(Boolean), (await seen()).join())
})
test('a cost that grows has a bar in the colour of its words', async () => {
  const p = await open(); await p.click('[data-go="attachments"]'); await wait()
  assert.deepEqual(await p.$$eval('.view:not([hidden]) .cost>div', x => x.map(d => getComputedStyle(d.querySelector('u.n')).backgroundColor === getComputedStyle(d.querySelector('strong')).color)), [true, true])
})

// ---- Shift and Alt: another way to compare for as long as the key is held
const views = '.pair .views', lens = p => p.$eval(views, v => { const l = v.querySelector('.lens'); if (!l || !l.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null; const r = l.getBoundingClientRect(); return { how: l.dataset.how, on: l.dataset.on, shows: [...l.querySelectorAll('img')].filter(i => i.checkVisibility()).map(i => [...v.querySelectorAll('.shot')].find(s => s.querySelector('img').src === i.src).dataset.cap), at: [r.left, r.top, r.width, r.height].map(Math.round) } })
// In whole pixels, as a mouse is: the browser rounds them when it tells of the mouse again, and that is then another place.
const placeOf = (p, cap, x = 50, y = 50) => p.$eval(`${views} [data-cap="${cap}"]`, (e, x, y) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return { at: [r.left + r.width * x / 100, r.top + r.height * y / 100].map(Math.round), box: [r.left, r.top, r.width, r.height].map(Math.round) } }, x, y)
test('while Shift is held, the picture that is pointed at is looked through to the other one', async () => {
  const p = await open(); let { at, box } = await placeOf(p, 'Now'); const was = await places(p); await p.mouse.move(...at); assert.equal(await lens(p), null)
  await p.keyboard.down('Shift'); await becomes(() => lens(p), { how: 'glass', on: 'Now', shows: ['Before'], at: box }); assert.deepEqual(await places(p), was)
  // The hole is where the pointer is, and goes with it.
  const hole = () => p.$eval(views + ' .lens', l => { const r = l.querySelector('.rim').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2), r.width > 60] }); await becomes(hole, [...at.map(Math.round), true]); await p.mouse.move(at[0] + 30, at[1] + 40); await becomes(hole, [Math.round(at[0] + 30), Math.round(at[1] + 40), true])
  ;({ at, box } = await placeOf(p, 'Before')); await p.mouse.move(...at); await becomes(() => lens(p), { how: 'glass', on: 'Before', shows: ['Now'], at: box })
  await p.mouse.move(2, 2); await becomes(() => lens(p), null); await p.mouse.move(...at); await becomes(async () => !!await lens(p), true); await p.keyboard.up('Shift'); await becomes(() => lens(p), null); assert.deepEqual(await places(p), was)
})
test('while Alt is held, the picture that is pointed at is divided there: before to the left, now to the right', async () => {
  const p = await open(); await placeOf(p, 'Now'); const was = await places(p), cut = () => p.$$eval(views + ' .lens img', l => l.filter(i => i.checkVisibility()).map(i => getComputedStyle(i).clipPath.match(/[\d.]+/g).map(n => Math.round(+n))))
  for (const cap of ['Now', 'Before']) {
    const { at, box } = await placeOf(p, cap, 30, 40); await p.mouse.move(...at); /* A busy browser may tell of the mouse once more, from before the key. */ await wait(); await p.keyboard.down('Alt'); await becomes(() => lens(p), { how: 'divide', on: cap, shows: ['Before', 'Now'], at: box }); let both; await becomes(async () => (both = await cut()).length, 2); const [b, n] = both, x = at[0] - box[0]
    assert.ok(Math.abs(b[1] - (box[2] - x)) <= 1 && Math.abs(n[3] - x) <= 1, JSON.stringify([b, n, box]))
    // The browser tells of the mouse again when something under it moved. That says nothing of the keys.
    await p.mouse.move(...at.map(Math.round)); await wait(); await p.$eval(views, (v, x, y) => v.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y })), ...at.map(Math.round)); await wait(); assert.ok(await lens(p)); await p.keyboard.up('Alt'); await becomes(() => lens(p), null)
  }
  assert.deepEqual(await places(p), was)
})
test('Shift and Alt work in every way to compare, and leave that way and the slider as they were', async () => {
  const p = await open(), state = () => p.evaluate(() => [document.documentElement.dataset.compare, document.querySelector('.views input').value])
  await choose(p, 'diff'); for (const [cap, how, shows] of [['Difference', 'Shift', ['Before']], ['Now', 'Shift', ['Before']], ['Difference', 'Alt', ['Before', 'Difference']]]) { const { at } = await placeOf(p, cap); await p.mouse.move(...at); await p.keyboard.down(how); await becomes(async () => (await lens(p))?.shows, shows); await p.keyboard.up(how); await becomes(() => lens(p), null) }
  // With the slider, each side of the line is one of the pictures.
  await choose(p, 'slider'); for (const [x, shows] of [[20, 'Now'], [80, 'Before']]) { const { at } = await placeOf(p, 'Now', x); await p.mouse.move(...at); await p.keyboard.down('Shift'); await becomes(async () => (await lens(p))?.shows, [shows]); await p.keyboard.up('Shift'); await becomes(() => lens(p), null) }
  const { at } = await placeOf(p, 'Now', 20); await p.mouse.move(...at); await p.keyboard.down('Alt'); await becomes(async () => (await lens(p))?.how, 'divide'); await p.keyboard.up('Alt'); await becomes(() => lens(p), null); assert.deepEqual(await state(), ['slider', '50'])
  // It looks through already, so Shift changes nothing there. Alt divides.
  await choose(p, 'peek'); await p.mouse.move(at[0] + 3, at[1]); await p.keyboard.down('Shift'); await wait(120); assert.equal(await lens(p), null); await p.keyboard.up('Shift'); await p.keyboard.down('Alt'); await becomes(async () => (await lens(p))?.how, 'divide'); await p.keyboard.up('Alt'); assert.deepEqual(p.errors ?? [], [])
})
test('Shift and Alt work in the open picture too, also when it is zoomed in, and a press goes on as before', async () => {
  const p = await open(), { at } = await placeOf(p, 'Now'); await p.mouse.click(...at); await wait(600); const full = () => p.evaluate(() => { const l = document.querySelector('#full .lens'); if (!l || !l.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null; const r = l.getBoundingClientRect(), i = document.querySelector('#full .pan>img').getBoundingClientRect(); return [l.dataset.how, l.dataset.on, Math.abs(r.left - i.left) + Math.abs(r.top - i.top) + Math.abs(r.width - i.width) < 2] })
  await p.mouse.move(640, 400); await p.keyboard.down('Shift'); await becomes(full, ['glass', 'Now', true]); await p.keyboard.up('Shift'); await becomes(full, null); await p.mouse.click(640, 400); await wait(600); await p.mouse.move(650, 410); await p.keyboard.down('Alt'); await becomes(full, ['divide', 'Now', true]); await p.keyboard.up('Alt'); await becomes(full, null)
})
test('while Ctrl is held, the picture that is pointed at shows the difference, in every way to compare and in the open picture', async () => {
  const p = await open(); for (const [how, cap] of [['side', 'Now'], ['side', 'Before'], ['peek', 'Now'], ['slider', 'Now']]) {
    await choose(p, how); const { at, box } = await placeOf(p, cap, 80); const was = await places(p); await p.mouse.move(...at); await p.keyboard.down('Control'); await becomes(() => lens(p), { how: 'diff', on: cap, shows: ['Difference'], at: box }); assert.deepEqual(await places(p), was); assert.equal(await p.$eval(views + ' .rim', e => e.checkVisibility({ opacityProperty: true })), false); await p.keyboard.up('Control'); await becomes(() => lens(p), null)
  }
  // It is the difference already.
  await choose(p, 'diff'); const { at } = await placeOf(p, 'Difference'); await p.mouse.move(...at); await p.keyboard.down('Control'); await wait(120); assert.equal(await lens(p), null); await p.keyboard.up('Control'); await choose(p, 'side')
  const on = await placeOf(p, 'Now'); await p.mouse.click(...on.at); await wait(600); const full = () => p.evaluate(() => document.querySelector('#full .lens')?.dataset.how ?? null); await p.mouse.move(640, 400); await p.keyboard.down('Control'); await becomes(full, 'diff')
  // Ctrl and the wheel is to zoom, and then the picture is what one looks at.
  await p.mouse.wheel({ deltaY: -40 }); await becomes(full, null); await p.mouse.move(650, 405); await wait(120); assert.equal(await full(), null); await p.keyboard.up('Control'); await p.keyboard.down('Control'); await becomes(full, 'diff'); await p.keyboard.up('Control'); await becomes(full, null); assert.deepEqual(p.errors ?? [], [])
})
// Two pictures of different heights, in stripes that each have a colour of their own: the old one's are red, the new one's blue, and the green in both says which stripe it is.
const stripes = (h, one) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="${h}">${Array.from({ length: h / 50 }, (_, n) => `<rect y="${n * 50}" width="400" height="50" fill="${one(n * 20)}"/>`).join('')}</svg>`)
const colourAt = async (p, x, y) => p.evaluate(async (b, x, y) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'), d = c.getContext('2d'); c.width = i.width; c.height = i.height; d.drawImage(i, 0, 0); return [...d.getImageData(x, y, 1, 1).data].slice(0, 3) }, await p.screenshot({ encoding: 'base64' }), Math.round(x), Math.round(y))
for (const w of [1280, 765, 390]) for (const [name, was, is] of [['the old', 300, 500], ['the new', 500, 300]]) test(`where ${name} picture is shorter, both lie in line in every way to compare, and where it ends it is empty, at ${w}`, async t => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-')); t.after(() => fs.rmSync(own, { recursive: true, force: true })); const long = Math.max(was, is), old = stripes(was, g => `rgb(220,${g},0)`), now = stripes(is, g => `rgb(0,${g},220)`)
  const pair = { type: 'pair', what: 'More', page: 'on the list', size: [400, long], share: .1, circles: {}, before: old, now, diff: stripes(long, g => `rgb(120,${g},120)`) }
  fs.writeFileSync(path.join(own, 'index.html'), html({ summaries: [{ ...task, issues: [], parts: [{ id: 'list', kind: 'changed', title: 'The list', turns: [task.turns[0].id], attachments: [pair] }] }] }))
  const p = await open(w); await p.goto(pathToFileURL(path.join(own, 'index.html')).href, { waitUntil: 'load' }); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('.views').scrollIntoView({ block: 'center' }) }); await p.waitForFunction(() => [...document.querySelectorAll('.views img')].every(i => i.complete && i.naturalWidth)); await wait(300)
  const card = await p.evaluate(() => { const e = document.body.appendChild(document.createElement('i')); e.style.color = 'var(--card)'; const is = getComputedStyle(e).color.match(/\d+/g).map(Number); e.remove(); return is })
  const which = async (cap, x, y) => { const r = await p.$eval(`.shot[data-cap="${cap}"]`, e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width] }), c = await colourAt(p, r[0] + r[2] * x, r[1] + r[2] * y / 400); return c.every((v, i) => Math.abs(v - card[i]) < 4) ? 'empty' : `${c[0] > 200 ? 'old' : c[2] > 200 ? 'new' : c[0] > 100 && c[2] > 100 ? 'difference' : c} ${Math.round(c[1] / 20)}` }
  const stripe = (one, h, y) => y < h ? `${one} ${Math.floor(y / 50)}` : 'empty', at = async (cap, x, y) => { const r = await p.$eval(`.shot[data-cap="${cap}"]`, e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width] }); return [r[0] + r[2] * x, r[1] + r[2] * y / 400] }
  // One near the top, one near the end of the shorter, and one below it.
  const ys = [75, 275, 425], away = () => p.mouse.move(w - 4, 640)
  await away(); await choose(p, 'slider'); for (const y of ys) assert.deepEqual([await which('Now', .25, y), await which('Now', .75, y)], [stripe('old', was, y), stripe('new', is, y)], 'slider ' + y)
  await choose(p, 'peek'); for (const y of ys) { assert.equal(await which('Now', .5, y), stripe('new', is, y), 'peek, beside it ' + y); await p.mouse.move(...await at('Now', .5, y)); await wait(230); assert.equal(await which('Now', .5, y), stripe('old', was, y), 'peek ' + y); await away(); await wait(260) }
  await choose(p, 'side'); for (const [key, cap, x, one, h] of [['Shift', 'Now', .5, 'old', was], ['Shift', 'Before', .5, 'new', is], ['Alt', 'Now', .4, 'old', was], ['Control', 'Now', .5, 'difference', long]]) { await p.keyboard.down(key); for (const y of ys) { await p.mouse.move(...await at(cap, .5, y)); await wait(230); assert.equal(await which(cap, x, y), stripe(one, h, y), `${key} on ${cap} ${y}`) } await p.keyboard.up(key); await wait() }
  // The open picture has no frame, and is looked through in the same way.
  await p.$eval('.shot[data-cap="Now"]', e => e.click()); await wait(600); await p.keyboard.down('Shift'); const [l, o, s] = await p.$eval('#full img', e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width / 400] })
  for (const y of ys.slice(0, 2)) { const [x, v] = [l + 200 * s, o + y * s]; await p.mouse.move(x, v); await wait(230); const c = await colourAt(p, x, v); assert.deepEqual([c[0], Math.round(c[1] / 20)], [220, Math.floor(y / 50)], 'open ' + y) }
  await p.keyboard.up('Shift'); assert.deepEqual(p.errors, [])
})
test('steps for a mouse show with a mouse, and those for a finger on touch', async t => {
  const d = fs.mkdtempSync(path.join(dir, 'how-')), f = path.join(d, 'p.html'), attachments = [{ type: 'howto', steps: [{ keys: ['Shift'], do: 'Hold it', then: 'x', on: 'mouse' }, { by: 'tap', do: 'Tap it', on: 'touch' }, { by: 'write', do: 'Write' }] }]; fs.writeFileSync(f, html({ summaries: [{ id: 's', title: 'S', turns: [{ id: 'a', name: 'A' }], issues: [], parts: [{ id: 'p', kind: 'new', title: 'P', turns: ['a'], attachments }] }] }))
  const p = await browser.newPage(); t.after(() => p.close()); const seen = async (w, touch) => { await p.setViewport({ width: w, height: 800, hasTouch: touch, isMobile: touch }); await p.goto(pathToFileURL(f).href); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits at ' + w); return p.$$eval('.howto li', l => l.filter(e => e.checkVisibility()).map(e => e.querySelector('b').textContent)) }
  assert.deepEqual(await seen(1280, false), ['Hold it', 'Write']); assert.deepEqual(await seen(390, true), ['Tap it', 'Write'])
})
test('Shift and Alt do nothing while words are written, and end when the window loses the keyboard', async () => {
  const p = await open(), { at } = await placeOf(p, 'Now'); await p.evaluate(() => { const t = document.createElement('textarea'); t.id = 'mine'; t.style.cssText = 'position:fixed;left:0;top:200px;width:60px'; document.body.append(t); t.focus() }); await p.mouse.move(...at); await p.keyboard.down('Shift'); await wait(150); assert.equal(await lens(p), null); await p.keyboard.up('Shift')
  await p.evaluate(() => document.getElementById('mine').remove()); await p.keyboard.down('Shift'); await becomes(async () => !!await lens(p), true); await p.evaluate(() => dispatchEvent(new Event('blur'))); await becomes(() => lens(p), null); await p.keyboard.up('Shift')
})
