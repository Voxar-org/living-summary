// What the page remembers in the reader's own browser: where they were, what they had picked, and what they had written or chosen and that is not saved yet.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { hidden, serve } from '../skills/living-summary/src/serve.mjs'
import { replace } from '../skills/living-summary/src/store.mjs'
import { temp } from './desk.mjs'
import { glided, openBrowser } from './open.mjs'
import { task } from './fixture.mjs'

let browser
before(async () => { browser = await openBrowser() }); after(() => browser?.close())
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms)), json = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
const becomes = async (read, want, ms = 5000) => { const end = Date.now() + ms; let is; do { is = await read(); try { return assert.deepEqual(is, want) } catch { await wait(50) } } while (Date.now() < end); assert.deepEqual(is, want) }
// The made-up task as the server keeps it. The reader has seen it to "Photo", so "On a phone" is new.
const begin = async (t, { width = 1280, height = 800, seen = 'photo', first } = {}) => {
  const home = temp(t, 'ls-state-'), dir = path.join(home, 'bikes'), write = s => fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(s)); fs.mkdirSync(dir); write({ ...task, parts: task.parts.map((p, i) => ({ id: 'part-' + i, ...p })) }); if (seen) fs.writeFileSync(path.join(dir, 'seen.json'), JSON.stringify({ bikes: { turn: seen, before: null } }))
  const h = serve(home); await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { h.closeAllConnections(); h.close() }); const c = await browser.createBrowserContext(); t.after(() => c.close())
  const url = `http://127.0.0.1:${h.address().port}/bikes/`, show = async () => { const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.setViewport({ width, height }); if (first) await p.evaluateOnNewDocument(first); await p.goto(url); await usable(p); return p }
  const again = async p => { await p.reload(); await usable(p) }, turn = () => { const s = json(path.join(dir, 'summary.json')); s.turns.push({ id: 'pay', name: 'Pay' }); s.parts[0].turns.push('pay'); write(s) }
  return { dir, show, again, turn, p: await show() }
}
test('no other name that Windows has for a file gets to what is not served', () => {
  for (const at of ['/rides/live/x/index.html', '/past/a/1.png', '/rides\\live\\x\\index.html', '/past\\a', '/data/a.json', '/removed/rides/', '/removed\\rides', '/past./a', '/past /a', '/past::$INDEX_ALLOCATION/a']) assert.ok(hidden(at), at)
  for (const at of ['/', '/rides/', '/rides/img/0123abcd.jpg', '/rides/comments.json', '/attachments/']) assert.ok(!hidden(at), at)
})
test('a file that somebody has open for a moment is replaced when they are done, and what goes wrong otherwise is told at once', () => {
  const fails = (times, code) => { let n = 0; return { f: () => { if (n++ < times) throw Object.assign(new Error(code), { code }) }, n: () => n } }, short = fails(2, 'EPERM'), other = fails(9, 'ENOSPC')
  replace('ls-none', 'x', short.f); assert.equal(short.n(), 3); assert.throws(() => replace('ls-none', 'x', other.f), /ENOSPC/); assert.equal(other.n(), 1)
})
const usable = p => p.waitForSelector('.talk [data-mark]:not([disabled])')
const picked = p => p.$$eval('[data-turn][aria-pressed=true]', l => l.map(b => b.dataset.turn).sort()), press = (p, turn) => p.$eval(`[data-turn="${turn}"]`, b => b.click())
// All turns, and not only what is new.
const whole = async p => { await p.$eval('[data-range=all]', b => b.click()); await glided(p) }
const row = '.issue[data-about="old-locks"]', chosen = p => p.$eval(row, e => e.dataset.choice), choose = (p, c) => p.$eval(`${row} [data-choose=${c}]`, b => b.click())
const own = row + ' .own textarea', note = p => p.$eval('.issues [role=status]', e => e.textContent)
const hang = () => { const f = fetch; window.fetch = (u, o) => o?.method === 'PUT' && !window.free ? new Promise(() => {}) : f(u, o) }

test('what is new is picked when the page opens, and the reader’s own pick stays until something newer comes', async t => {
  const { p, again, turn, show } = await begin(t); assert.deepEqual(await picked(p), ['phone']); assert.equal(await p.evaluate(() => scrollY), 0, 'nothing scrolls by itself')
  await press(p, 'phone'); await press(p, 'return'); await again(p); assert.deepEqual(await picked(p), ['return']); await press(p, 'return'); await again(p); assert.deepEqual(await picked(p), [])
  // Also in another tab. When a turn has come, that one is what they get.
  await press(p, 'photo'); assert.deepEqual(await picked(await show()), ['photo']); turn(); await again(p); assert.ok((await picked(p)).includes('pay')); assert.ok(!(await picked(p)).includes('return')); assert.deepEqual(p.errors, [])
})
test('what is picked by itself is outlined and dims nothing; what the reader points at or picks dims the rest', async t => {
  const { p, again } = await begin(t); await whole(p); const dim = () => p.$$eval('.part', l => l.filter(e => +getComputedStyle(e).opacity < 1).length), some = async () => await dim() > 0; await wait(400); assert.equal(await dim(), 0); assert.ok(await p.$('[data-on]'))
  await p.hover('[data-turn="return"]'); await becomes(some, true); await p.mouse.move(900, 500); await becomes(some, false); await press(p, 'photo'); await becomes(some, true); await again(p); await becomes(some, true)
})
test('a page with one turn picks nothing, since there is nothing else to tell it from', async t => {
  const { dir, p, again } = await begin(t, { seen: null }), f = path.join(dir, 'summary.json'), s = json(f); s.turns = [s.turns[0]]; s.parts = [{ ...s.parts[0], turns: ['return'] }]; s.issues = []; fs.writeFileSync(f, JSON.stringify(s)); await again(p); assert.deepEqual(await picked(p), [])
})
test('the line of a turn goes on to the edge of the screen where it has more out of sight, and only there', async t => {
  const { p } = await begin(t); await whole(p); await press(p, 'phone'); await press(p, 'return')
  // How many lines end at each edge, and how many picked turns say that they have more there.
  const ends = () => p.evaluate(() => { const top = document.querySelector('.task').getBoundingClientRect().bottom, l = [...document.querySelectorAll('#lines .on')].map(e => e.getPointAtLength(e.getTotalLength()).y), more = [...document.querySelectorAll('[data-turn][aria-pressed=true] small')].map(e => e.textContent); return { up: l.filter(y => y <= top).length, down: l.filter(y => y >= innerHeight).length, says: { up: more.filter(m => m.includes('above')).length, down: more.filter(m => m.includes('below')).length } } })
  // go: where the page is scrolled to. Each time anew, since the page may still grow under it.
  const agree = async (want, go) => { let is; await becomes(async () => { if (go) await p.evaluate(go); is = await ends(); return is.up === is.says.up && is.down === is.says.down && !!want(is) || JSON.stringify(is) }, true) }
  await agree(e => !e.up && e.down === 1); const end = () => scrollTo({ top: 1e6, behavior: 'instant' }); await agree(e => e.up === 1 && !e.down, end); await press(p, 'phone'); await agree(e => e.up === 2 && !e.down, end)
  await agree(e => e.up && e.down, () => scrollTo({ top: document.documentElement.scrollHeight / 2 - 400, behavior: 'instant' })); await press(p, 'phone'); await press(p, 'return'); await agree(e => !e.up && !e.down)
  await press(p, 'return'); await p.setViewport({ width: 1280, height: 6000 }); await p.evaluate(() => scrollTo(0, 0)); await agree(e => !e.up && !e.down)
})
test('the page opens where it was left, also when what is above has another height, and at its top when a turn has come', async t => {
  const { dir, p, again, turn } = await begin(t), at = () => p.$eval('[data-part="part-3"]', e => Math.round(e.getBoundingClientRect().top)); await p.$eval('[data-part="part-3"]', e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 150)); await wait(400); const was = await at(); await again(p); await wait(200); assert.ok(Math.abs(await at() - was) <= 2, `${await at()} was ${was}`)
  const f = path.join(dir, 'summary.json'), s = json(f); s.parts[0].text = 'More. '.repeat(120); fs.writeFileSync(f, JSON.stringify(s)); await again(p); await wait(200); assert.ok(Math.abs(await at() - was) <= 2, `${await at()} was ${was}`); turn(); await again(p); await wait(200); assert.equal(await p.evaluate(() => scrollY), 0)
  // Among the issues, at the end of the page, with nothing else in sight.
  await p.setViewport({ width: 1280, height: 330 }); await wait(200)
  const issue = () => p.$eval(row, e => Math.round(e.getBoundingClientRect().top)); await p.$eval(row, e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 70)); await wait(400); const low = await issue(); await again(p); await wait(200); assert.ok(Math.abs(await issue() - low) <= 2, `${await issue()} was ${low}`)
})
test('how to compare is remembered for each summary', async t => { const { p, again } = await begin(t); await p.select('.compare', 'slider'); await again(p); assert.equal(await p.evaluate(() => document.documentElement.dataset.compare), 'slider') })
test('a choice that was not saved before the page was left is there next time, and is saved then', async t => {
  const { dir, p, again } = await begin(t); await p.evaluate(hang); await choose(p, 'later'); await wait(100); assert.deepEqual(json(path.join(dir, 'choices.json')), {}); await again(p)
  await becomes(() => json(path.join(dir, 'choices.json'))['bikes.old-locks']?.choice, 'later'); assert.equal(await chosen(p), 'later')
  // Saved once, it is not sent again: a later choice from elsewhere stands.
  fs.writeFileSync(path.join(dir, 'choices.json'), JSON.stringify({ 'bikes.old-locks': { choice: 'no', at: new Date().toISOString() } })); await again(p); await wait(300); assert.equal(await chosen(p), 'no'); assert.deepEqual(p.errors, [])
})
test('while the server is away a choice stays as it was made, says so, and is saved when the server is back', async t => {
  const { dir, p } = await begin(t); await p.evaluate(() => { const f = fetch; window.fetch = (u, o) => o?.method === 'PUT' && !window.free ? Promise.reject(new TypeError('Failed to fetch')) : f(u, o) }); await choose(p, 'next'); await becomes(async () => /Not saved yet/.test(await note(p)), true); assert.equal(await chosen(p), 'next')
  await p.evaluate(() => { window.free = true }); await becomes(() => json(path.join(dir, 'choices.json'))['bikes.old-locks']?.choice, 'next', 9000); await becomes(() => note(p), '')
})
test('what was being written is there next time: in the box of an issue, and where something was marked', async t => {
  const { dir, p, again } = await begin(t); await p.evaluate(hang); await p.focus(own); await p.keyboard.type('Which loc'); await again(p); assert.equal(await p.$eval(own, e => e.value), 'Which loc'); assert.equal(await p.$eval(row + ' .own', e => e.matches('.dirty')), true); assert.deepEqual(json(path.join(dir, 'comments.json')), {})
  await p.focus(own); await p.keyboard.press('End'); await p.keyboard.type('ks?'); await p.keyboard.press('Enter'); await becomes(() => Object.values(json(path.join(dir, 'comments.json')))[0]?.text, 'Which locks?'); await again(p); assert.equal(await p.$eval(own, e => e.value), 'Which locks?'); assert.equal(await p.$eval(row + ' .own', e => e.matches('.dirty')), false)
  const cell = '[data-part="part-3"] tbody tr:nth-child(2) td'; await p.$eval(cell, e => e.scrollIntoView({ block: 'center' })); await wait(300); await p.click('.talk [data-mark]'); await p.click(cell); await p.waitForSelector('.write:not([hidden])'); await p.keyboard.type('Why no'); await again(p); await p.waitForSelector('.write:not([hidden])'); assert.equal(await p.$eval('.write textarea', e => e.value), 'Why no')
  await p.focus('.write textarea'); await p.keyboard.press('End'); await p.keyboard.type('t?'); await p.keyboard.press('Enter'); await becomes(() => { const c = Object.values(json(path.join(dir, 'comments.json'))).at(-1); return [c.text, c.on] }, ['Why not?', { part: 'part-3', draw: 0, detail: 'Pay, Web' }]); await again(p); await wait(200); assert.equal(await p.$('.write:not([hidden])'), null); assert.deepEqual(p.errors, [])
})
test('where the browser keeps nothing, the page works as before', async t => {
  const { dir, p } = await begin(t, { first: () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError') } }) }); await press(p, 'return'); await choose(p, 'no'); await becomes(() => json(path.join(dir, 'choices.json'))['bikes.old-locks']?.choice, 'no'); await p.focus(own); await p.keyboard.type('x'); await p.evaluate(() => scrollTo(0, 300)); await wait(300); assert.deepEqual(p.errors, [])
})
test('when the file with the choices is gone, the reader’s own are given back to it', async t => {
  const { dir, p, again } = await begin(t), f = path.join(dir, 'choices.json'); await choose(p, 'next'); await becomes(() => json(f)['bikes.old-locks']?.choice, 'next'); const { at } = json(f)['bikes.old-locks']; fs.rmSync(f); await again(p); assert.equal(await chosen(p), 'next'); await becomes(() => json(f)['bikes.old-locks'], { choice: 'next', at })
  // One that was taken back stays so.
  await choose(p, 'next'); await becomes(() => json(f)['bikes.old-locks']?.choice, null); await again(p); assert.equal(await chosen(p), ''); assert.deepEqual(p.errors, [])
})
