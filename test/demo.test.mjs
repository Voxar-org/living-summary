// The made-up bike app, the summary about it, and the command that photographs a place on the page in two versions of the tool.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { serve } from '../skills/living-summary/src/serve.mjs'
import { sizeOf } from '../skills/living-summary/src/pictures.mjs'
import { compare } from '../skills/living-summary/src/compare.mjs'
import { command } from '../demo/command.mjs'
import { temp } from './desk.mjs'
import { glided, openBrowser, website } from './open.mjs'

const demo = fileURLToPath(new URL('../demo/', import.meta.url)), run = (...a) => new Promise(r => execFile(process.execPath, a, (e, out, err) => r({ code: e?.code ?? 0, out, err })))
let browser, home, made; before(async () => { browser = await openBrowser(); home = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'ls-demo-')); made = await run(demo + 'make.mjs', home) }); after(async () => { await browser?.close(); fs.rmSync(home, { recursive: true, force: true }) })
const open = async (t, folder) => { const h = serve(folder); await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { h.closeAllConnections(); h.close() }); const p = await browser.newPage(); t.after(() => p.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); return { p, url: `http://127.0.0.1:${h.address().port}/` } }
const says = p => p.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ')), press = async (p, name) => { await p.evaluate(n => { const b = [...document.querySelectorAll('button,a')].find(b => b.checkVisibility() && b.textContent.trim() === n); if (!b) throw new Error(`No "${n}" in ${document.querySelector('main').innerText}`); b.click() }, name) }

test('in the bike app a ride ends at a station before, and anywhere with a photo now', async t => {
  const { p, url } = await open(t, demo + 'bikes'); await p.setViewport({ width: 390, height: 844 })
  await p.goto(url + '?before'); for (const n of ['Unlock bike 4417', 'End ride', 'Central station', 'Pay']) await press(p, n); assert.match(await says(p), /Thank you/)
  await p.goto(url); await press(p, 'Unlock bike 4417'); await press(p, 'End ride'); await press(p, 'Take a photo'); await press(p, 'Send'); assert.match(await says(p), /Your ride.*Photo/); await p.goBack(); assert.match(await says(p), /photo/i); assert.deepEqual(p.errors, [])
})
test('every page of the bike app can be opened by its address, in both versions, and fits a phone and a wide window', async t => {
  const { p, url } = await open(t, demo + 'bikes')
  for (const width of [360, 1200]) for (const v of ['', '&before']) for (const page of ['home', 'ride', 'end', 'bill', 'thanks']) { await p.setViewport({ width, height: 800 }); await p.goto(`${url}?page=${page}${v}`); assert.ok((await says(p)).length > 20, page); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${page} at ${width}`) }
  assert.deepEqual(p.errors, [])
})
test('the demo is a whole summary: screens, the app itself, drawings, tests, an issue and a question, and nothing in it is missing', async t => {
  assert.equal(made.code, 0, made.err); const s = JSON.parse(fs.readFileSync(path.join(home, 'bikes-without-a-station', 'summary.json'), 'utf8')), kinds = new Set([...s.parts, ...s.issues].flatMap(p => (p.attachments || []).map(a => a.type)))
  for (const k of ['pair', 'flow', 'live', 'lanes', 'decision', 'relations', 'table', 'cost', 'picture']) assert.ok(kinds.has(k), k); assert.ok(s.turns.length >= 3); assert.ok(s.issues.some(i => i.asks)); assert.ok(s.issues.some(i => !i.asks))
  assert.doesNotMatch(JSON.stringify({ ...s, repo: '' }), /[\\/](Users|home)[\\/]/); const { p, url } = await open(t, home); await p.setViewport({ width: 1280, height: 900 }); await p.goto(url + s.id + '/'); assert.deepEqual(await p.evaluate(async () => { const all = [...document.images].filter(i => i.getAttribute('src')); all.forEach(i => { i.loading = 'eager' }); await Promise.all(all.map(i => i.decode().catch(() => {}))); return all.filter(i => !i.naturalWidth).map(i => i.src) }), []); assert.deepEqual(p.errors, [])
  const again = await run(demo + 'make.mjs', home); assert.equal(again.code, 1); assert.match(again.err, /already/); assert.doesNotMatch(again.err, /\n\s+at /)
})
test('the demo page is a story whose later turns go back into earlier sections, and what it says to do works on a plain website', async t => {
  const m = temp(t, 'ls-manual-'), id = 'the-agents-wall-of-text-became-one-page', r = await run(demo + 'manual.mjs', m); assert.equal(r.code, 0, r.err); const s = JSON.parse(fs.readFileSync(path.join(m, id, 'summary.json'), 'utf8')), of = i => s.parts.find(p => p.id === i)
  assert.equal(s.parts[0].attachments[0].type, 'quote'); for (const p of s.parts.slice(1)) assert.ok(p.attachments.some(a => a.type === 'howto') || ['drawings', 'tested', 'stays'].includes(p.id), p.id); for (const p of s.parts) for (const a of p.attachments.filter(a => ['relations', 'decision', 'lanes', 'timeline', 'flow', 'cost'].includes(a.type))) assert.ok(a.what, `${p.id}: ${a.type} says what it shows`); for (const i of ['keys', 'live', 'earlier', 'questions', 'share', 'margin', 'stays', 'features', 'history']) assert.ok(of(i), i); assert.doesNotMatch(JSON.stringify({ ...s, repo: '' }), /[\\/](Users|home)[\\/]/); assert.doesNotMatch(JSON.stringify(s.parts), /bike/i)
  const order = s.parts.map(p => p.id); assert.deepEqual(order.slice(order.indexOf('margin'), order.indexOf('margin') + 3), ['margin', 'features', 'history'])
  // The order of the turns is not that of the sections: the last two are in earlier sections, and they alone are new.
  assert.deepEqual(s.turns.slice(-2).map(x => x.id), ['answers-on-issues', 'play-and-stop']); assert.ok(of('drawings').turns.includes('suggested-fixes') && of('comments').turns.includes('answers-on-issues')); assert.ok(!of('install').turns.includes('answers-on-issues')); assert.equal(of('screens').attachments.find(a => a.type === 'pair').turns, undefined)
  const out = path.join(m, 'site'), [file, words, how] = command(['site', out, '--comments', '--on', id], { env: { LIVING_SUMMARY_HOME: m } }); await new Promise((ok, no) => execFile(file, words, how, e => e ? no(e) : ok()))
  const c = await browser.createBrowserContext(); t.after(() => c.close()); const url = await website(t, out, 404), p = await c.newPage(), wait = ms => new Promise(r => setTimeout(r, ms)), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.setViewport({ width: 1400, height: 900 }); await p.goto(url); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto' }); await wait(700)
  const middle = async q => { await p.$eval(q, e => e.scrollIntoView({ block: 'center' })); await wait(400); return p.$eval(q, e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }) }, soon = async (f, why) => { for (let n = 0; n < 80; n++) { if (await f()) return; await wait(50) } assert.fail(why) }, seen = q => p.$$eval(q, l => l.some(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })))
  const is = '[data-part=screens] .views [data-cap=Now]', pressed = q => p.$eval(q, e => e.getAttribute('aria-pressed')), rail = '[data-turn=answers-on-issues]'; assert.equal(await pressed(rail), 'true'); assert.equal(await p.$$eval('.rail [data-turn][aria-pressed=true]', l => l.length), 2); await p.mouse.move(...await middle(is)); await soon(() => seen(is + ' .circle'), 'pointed at: a circle')
  await middle('[data-part=keys] .views'); await p.mouse.move(...await middle('[data-part=keys] .views [data-cap=Now]'));
  for (const k of ['Shift', 'Alt', 'Control']) { await p.keyboard.down(k); await soon(() => seen('.lens'), k); await p.keyboard.up(k); await soon(async () => !await seen('.lens'), k + ' let go') }
  await p.mouse.click(...await middle(is)); await soon(() => p.$eval('#full', e => e.open), 'it opens'); await wait(400); await p.keyboard.press('Escape'); await soon(async () => !await p.$eval('#full', e => e.open), 'it closes'); await p.mouse.move(5, 700)
  const live = '[data-part=live] .live-side'; await middle(live); await soon(() => p.$eval(live, e => e.dataset.state === 'live'), 'the small page runs'); await p.mouse.click(...await middle('[data-part=live] [data-play=Stop]')); await soon(() => p.$eval(live, e => e.dataset.state === 'stop'), 'it stops'); await p.mouse.click(...await middle('[data-part=live] [data-play=Play]')); await soon(() => p.$eval(live, e => e.dataset.state === 'live'), 'and plays again')
  const on = () => p.$$eval('[data-on]', l => new Set(l.map(e => e.closest('[data-part]')?.dataset.part)).size); await p.click(rail); await soon(async () => await pressed(rail) === 'false', 'the same turn again'); await p.click(rail); await soon(async () => await on() >= 2, 'boxes in two sections')
  await p.mouse.move(...await middle('[data-turn=comments] i')); await soon(() => p.$eval('.rail', e => e.classList.contains('open')), 'the list unfolds'); await soon(() => p.$eval('[data-part=comments]', e => !!e.querySelector('[data-on]') || e.hasAttribute('data-on')), 'a turn that is pointed at lights up'); await p.mouse.move(5, 700)
  await p.$eval('[data-marker=last]', b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))); await soon(async () => !await seen('[data-part=comments]'), 'as it was'); await glided(p); await p.$eval('[data-range=all]', b => b.click()); await soon(() => seen('[data-part=comments]'), 'as it is'); await p.select('select.only', 'Comments'); await soon(async () => !await seen('[data-part=why]'), 'one feature'); await p.select('select.only', ''); await soon(() => seen('[data-part=why]'), 'all')
  await glided(p); await p.click('.task summary'); await soon(() => seen('.task dl'), 'the title opens'); await p.click('.task summary')
  const issue = '[data-about="one-picture-cannot-be-compared-by-itself-on"] '; await p.mouse.click(...await middle(issue + '.fixes summary')); await p.mouse.click(...await middle(issue + '[data-accept]')); await soon(async () => await pressed(issue + '[data-choose=next]') === 'true', 'a suggested fix is accepted'); await soon(() => p.$eval(issue + '.thread .fold', e => /at the top/.test(e.innerText)), 'what was said is one line')
  const pin = '.pin'; await p.mouse.move(...await middle(pin)); await soon(async () => await seen('.said') && /two minutes/.test(await p.$eval('.said', e => e.innerText)), 'the answer'); await p.mouse.move(5, 700)
  const n = (await p.$$(pin)).length, shot = '[data-part=comments] .shot'; await middle(shot); await p.keyboard.press('c'); await p.mouse.click(...await middle(shot)); await soon(() => p.evaluate(() => document.activeElement.matches('.write textarea')), 'C, and a click'); await p.keyboard.type('Nice'); await p.keyboard.down('Control'); await p.keyboard.press('Enter'); await p.keyboard.up('Control'); await soon(async () => (await p.$$(pin)).length === n + 1, 'the comment stays'); assert.deepEqual(errors, [])
})
test('a place on the page is photographed in an earlier version and in this one, in two folders that can be compared', async t => {
  const out = temp(t, 'ls-shots-'), shot = path.join(out, 'title.mjs'); fs.writeFileSync(shot, "export const size = [700, 300]\nexport default async ({ p }) => { await p.waitForSelector('h1') }\n")
  const r = await run(demo + 'shoot.mjs', shot, out, '--home', home, '--before', 'HEAD'); assert.equal(r.code, 0, r.err); const [a, b] = ['before', 'now'].map(d => path.join(out, d, 'title.png')); assert.deepEqual(sizeOf(a), [1400, 600]); assert.deepEqual(sizeOf(b), [1400, 600]); assert.equal(typeof compare(a, b, path.join(out, 'd.png')).share, 'number')
  const wrong = await run(demo + 'shoot.mjs', shot, out, '--home', home, '--before', 'no-such-version'); assert.equal(wrong.code, 1); assert.match(wrong.err, /no-such-version/); assert.doesNotMatch(wrong.err, /\n\s+at /)
})
