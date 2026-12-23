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
import { temp } from './desk.mjs'
import { openBrowser } from './open.mjs'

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
test('a place on the page is photographed in an earlier version and in this one, in two folders that can be compared', async t => {
  const out = temp(t, 'ls-shots-'), shot = path.join(out, 'title.mjs'); fs.writeFileSync(shot, "export const size = [700, 300]\nexport default async ({ p }) => { await p.waitForSelector('h1') }\n")
  const r = await run(demo + 'shoot.mjs', shot, out, '--home', home, '--before', 'HEAD'); assert.equal(r.code, 0, r.err); const [a, b] = ['before', 'now'].map(d => path.join(out, d, 'title.png')); assert.deepEqual(sizeOf(a), [1400, 600]); assert.deepEqual(sizeOf(b), [1400, 600]); assert.equal(typeof compare(a, b, path.join(out, 'd.png')).share, 'number')
  const wrong = await run(demo + 'shoot.mjs', shot, out, '--home', home, '--before', 'no-such-version'); assert.equal(wrong.code, 1); assert.match(wrong.err, /no-such-version/); assert.doesNotMatch(wrong.err, /\n\s+at /)
})
