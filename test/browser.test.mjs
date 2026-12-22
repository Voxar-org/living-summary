import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { page as html } from '../src/page.mjs'
import { openBrowser } from './open.mjs'
import { task } from './fixture.mjs'

let browser, url, dir
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-'))
  fs.writeFileSync(path.join(dir, 'index.html'), html({ summaries: [task], drawings: true, replay: true }))
  url = pathToFileURL(path.join(dir, 'index.html')).href
  browser = await openBrowser()
})
after(async () => { await browser?.close(); fs.rmSync(dir, { recursive: true, force: true }) })

const open = async (width = 1280, touch = false) => {
  const p = await (await browser.createBrowserContext()).newPage()
  await p.setViewport({ width, height: 860, hasTouch: touch, isMobile: touch })
  p.errors = []; p.on('pageerror', e => p.errors.push(e.message))
  await p.goto(url, { waitUntil: 'load' })
  return p
}
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms))
const lines = p => p.$$eval('#lines path', x => x.length)
const ringed = p => p.$$eval('[data-on]', x => x.length)
const zoom = p => p.$eval('#full img', i => new DOMMatrix(getComputedStyle(i).transform).a)
const at = p => p.$eval('#full img', i => { const m = new DOMMatrix(getComputedStyle(i).transform); return [m.e, m.f] })
const wheel = (p, o) => p.evaluate(o => { const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 640, clientY: 430, ...o }); if (o.notch) Object.defineProperty(e, 'wheelDeltaY', { value: o.notch }); document.querySelector('#full .pan').dispatchEvent(e) }, o)
const full = async (w, t) => { const p = await open(w, t); await p.evaluate(() => document.querySelector('.pair').scrollIntoView({ block: 'center' })); await wait(200); await p.click('.pair .shot[data-cap="Now"]'); await wait(); return p }

for (const w of [1280, 765, 390]) test(`nothing is cut off or too small at ${w}`, async () => {
  const p = await open(w, w < 500)
  for (const view of ['bikes', 'drawings']) {
    await p.evaluate(v => document.querySelector(`[data-go="${v}"]`).click(), view); await wait()
    const r = await p.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll('body *')].filter(x => x.checkVisibility() && [...x.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(x).fontSize) < 13).map(x => x.textContent.slice(0, 30)),
      cut: [...document.querySelectorAll('.stage *')].filter(x => x.checkVisibility() && !x.closest('.says,.steps') && [...x.childNodes].some(n => n.nodeType === 3 && n.data.trim())).filter(x => {
        const r = document.createRange(); r.selectNodeContents(x); const t = r.getBoundingClientRect(), b = x.closest('.panel,.stage').getBoundingClientRect()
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
  assert.equal(await lines(p), 1); assert.equal(await more(), '1 below')
  await p.evaluate(() => document.querySelector('td[data-on]').scrollIntoView({ block: 'center' })); await wait(150)
  assert.equal(await lines(p), 1); assert.equal(await more(), '1 above')
})
test('a removed call is outlined where it was, and where it is drawn when there is one drawing', async () => {
  const p = await open(), was = () => p.$$eval('.call.gone[data-on]', x => x.map(e => e.classList.contains('was')))
  await p.evaluate(() => document.querySelectorAll('.call.gone').forEach(e => { e.dataset.t = 'photo' }))
  await p.click('.rail [data-turn="photo"]'); await wait(); assert.deepEqual(await was(), [true])
  await p.click('.lanes [data-mode="one"]'); await wait(); assert.deepEqual(await was(), [false])
})
test('on a phone the turns do not overlap, and the full size buttons are in one row', async () => {
  const p = await full(390, true)
  assert.equal(await p.$$eval('#full .tools button', x => new Set(x.filter(b => b.checkVisibility()).map(b => { const r = b.getBoundingClientRect(); return Math.round(r.top + r.height / 2) })).size), 1)
  await p.keyboard.press('Escape')
  assert.ok(await p.$$eval('.view:not([hidden]) .rail button', x => x.filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect()).every((r, i, a) => !i || r.left >= a[i - 1].right - 1)))
})
test('the turn’s line goes to the detail, when the detail names the turn', async () => {
  const p = await open(); await p.click('.rail [data-turn="phone"]'); await wait()
  assert.equal(await p.$$eval('td[data-on]', x => x.length), 1)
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
test('the slider uncovers one picture over the other', async () => {
  const p = await open(); await p.click('.pair [data-mode="slider"]'); await wait()
  const cut = () => p.$eval('.pair .over', i => getComputedStyle(i).clipPath), a = await cut()
  await p.focus('.pair input[type=range]'); for (let i = 0; i < 9; i++) await p.keyboard.press('ArrowRight'); await wait()
  assert.notEqual(await cut(), a)
})
test('the slider’s handle is a thin line, and arrowheads are filled', async () => {
  const p = await open(); await p.click('.pair [data-mode="slider"]'); await wait()
  assert.equal(await p.$eval('.pair .bar', b => b.offsetWidth), 4)
  assert.notEqual(await p.$eval('.relations marker path', m => getComputedStyle(m).fill), 'none')
})
test('a picture opens at full size, and Escape closes it', async () => {
  const p = await full(); assert.ok(await p.$eval('#full', d => d.open)); assert.equal(await zoom(p), 1)
  await p.keyboard.press('Escape'); await wait(); assert.ok(!await p.$eval('#full', d => d.open))
})
test('trackpad: pinch zooms, two fingers move', async () => {
  const p = await full(); await wheel(p, { deltaY: -40, ctrlKey: true }); const z = await zoom(p); assert.ok(z > 1.2)
  const a = await at(p); await wheel(p, { deltaY: 12, deltaX: 5, notch: -36 }); const b = await at(p)
  assert.equal(await zoom(p), z); assert.ok(b[1] < a[1] && b[0] < a[0])
})
test('mouse with a wheel: a notch zooms, dragging moves', async () => {
  const p = await full(); await wheel(p, { deltaY: -100, notch: 120 }); const z = await zoom(p); assert.ok(z > 1.1)
  await wheel(p, { deltaY: -100, notch: 120 }); const a = await at(p)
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
    const p = await open(w), r = await p.evaluate(() => { const b = (e) => e.getBoundingClientRect(), l = document.querySelector('.lanes'), on = c => [...l.querySelectorAll('.call.' + c)].filter(e => e.checkVisibility()).every(e => b(e).bottom <= b(l.querySelector('.panel.' + c)).bottom + 1 && b(e).top >= b(l.querySelector('.panel.' + c)).top); const tops = c => [...l.querySelectorAll('.call.' + c)].map(e => Math.round(b(e).top)); return [on('is'), on('was'), innerWidth < 641 || String(tops('is')) === String(tops('was'))] })
    assert.deepEqual(r, [true, true, true], String(w))
  }
})
test('lanes go from side by side to one drawing', async () => {
  const p = await open(), shown = () => p.$$eval('.lanes .was', x => x.filter(e => e.checkVisibility()).length)
  assert.ok(await shown() > 0); await p.click('.lanes [data-mode="one"]'); await wait(); assert.equal(await shown(), 0)
})
test('relations are drawn as lines, and what did not change can be shown', async () => {
  const p = await open(); await p.evaluate(() => document.querySelector('.relations').scrollIntoView()); await wait()
  const n = () => p.$$eval('.relations .links path', x => x.length), a = await n(); assert.ok(a > 0)
  await p.click('.relations [data-flag="context"]'); await wait(); assert.ok(await n() > a)
})
test('the task stays at the top, and opens to its details', async () => {
  const p = await open(); await p.evaluate(() => scrollTo(0, 1500)); await wait()
  assert.equal(await p.$eval('.view:not([hidden]) .task', h => Math.round(h.getBoundingClientRect().top)), 0)
  await p.click('.view:not([hidden]) .task summary'); await wait()
  assert.ok(await p.$eval('.task dl', d => d.checkVisibility()))
})
test('a new turn comes in at the top of the list and brings its parts', async () => {
  const p = await open(), turns = () => p.$$eval('.rail [data-turn]', x => x.filter(b => b.checkVisibility()).map(b => b.dataset.turn)), parts = () => p.$$eval('.part', x => x.filter(b => b.checkVisibility()).length)
  await p.click('[data-replay]'); await wait(); assert.deepEqual(await turns(), ['return']); const a = await parts()
  await p.click('[data-replay]'); await wait(); assert.deepEqual(await turns(), ['photo', 'return']); assert.ok(await parts() > a)
})
