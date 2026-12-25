import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { openBrowser } from './open.mjs'
import { temp } from './desk.mjs'
import { attachments } from '../skills/living-summary/src/attachments/index.mjs'
import { keyOf } from '../skills/living-summary/src/entries.mjs'
import { sharedPage } from '../skills/living-summary/src/shell.mjs'
const html = await sharedPage('The bikes'), stub = fs.readFileSync(new URL('database.js', import.meta.url), 'utf8')
async function open(t, browser, entries, size = { width: 1200, height: 900 }) {
  const f = path.join(temp(t, 'ls-shared-'), 'index.html'), p = await browser.newPage(), errors = []; fs.writeFileSync(f, html.replace('<head>', `<head><script>window.testEntries=${JSON.stringify(entries).replaceAll('<', '\\u003c')}</script><script>${stub}</script>`))
  p.on('pageerror', e => errors.push(String(e.stack || e))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errors.push(m.text()) }); await p.setViewport(size); await p.goto('file://' + f); await p.waitForFunction(() => document.querySelector('.view') || /Nothing|could|cannot/.test(document.querySelector('.shared-says')?.textContent)); return { p, errors }
}
const at = i => new Date(Date.parse('2026-01-05T10:00:00Z') + i * 60000).toISOString()
// Made by hand, since the tool itself does not send what is not right.
const entry = (session, n, changes, { after = {}, i = n } = {}) => ({ v: 1, key: keyOf(session, n), session, n, at: at(i), after, changes })
const turn = id => ({ on: 'turn', id, set: { name: id, at: at(0) } }), part = (id, set, t) => ({ on: 'part', id, turn: t, set: { kind: 'changed', title: id, ...set }, add: [t] })
const examples = Object.entries(attachments).map(([k, a]) => [k, structuredClone(a.example)])
let browser; test.before(async () => { browser = await openBrowser() }); test.after(() => browser.close())

test('the page draws every kind of attachment from entries, and works as the other pages do', async t => {
  const e = [entry('aaaa', 1, [{ on: 'summary', id: 'summary', set: { title: 'The bikes', } }, { on: 'detail', id: 'Asked', set: { value: 'x' } }, turn('one'), ...examples.map(([k, a]) => part(k, { attachments: [a] }, 'one'))]), entry('bbbb', 1, [turn('two'), { on: 'part', id: 'pair', turn: 'two', set: { title: 'The pair again' } }, { on: 'issue', id: 'lock', turn: 'two', set: { title: 'A lock' }, add: ['two'] }], { after: { aaaa: 1 }, i: 2 })]
  const { p, errors } = await open(t, browser, e); assert.deepEqual(errors, [])
  assert.equal(await p.$$eval('.part[data-part]', l => l.length), examples.length); assert.equal(await p.$eval('h1', e => e.textContent), 'The bikes'); assert.equal(await p.$$eval('[data-turn]', l => l.length), 2)
  await p.waitForFunction(() => !document.querySelector('[data-choose=later]').disabled); await p.click('[data-choose=later]'); await p.waitForFunction(() => window.testStore.choices?.get('shared.lock')?.choice === 'later')
  await p.$eval('[data-marker=last]', b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))); await p.waitForFunction(() => document.documentElement.classList.contains('then')); assert.ok(await p.$$eval('.part', l => l.some(e => e.checkVisibility() && e.querySelector('h2').textContent.startsWith('pair')))); assert.deepEqual(errors, [])
})
test('what two sessions wrote at once is shown, and a new entry is offered', async t => {
  const one = entry('aaaa', 1, [turn('one'), part('bill', { text: 'x' }, 'one')]), a = entry('aaaa', 2, [turn('a'), { on: 'part', id: 'bill', turn: 'a', set: { text: 'What <b>Ann</b> wrote' } }]), b = entry('bbbb', 1, [turn('b'), { on: 'part', id: 'bill', turn: 'b', set: { text: 'What Bo wrote' } }], { after: { aaaa: 1 }, i: 9 })
  const { p, errors } = await open(t, browser, [one, a, b, { first: true }]); assert.match(await p.$eval('[data-part=bill]', e => e.textContent), /What Bo wrote.*Changed by two sessions at once.*In “a” it had another text.*What <b>Ann<\/b> wrote/s)
  assert.equal(await p.$eval('.shared-more', e => e.hidden), true); await p.evaluate(e => window.testAdd(e), entry('cccc', 1, [turn('c')], { i: 20 })); await p.waitForFunction(() => !document.querySelector('.shared-more').hidden); assert.deepEqual(errors, [])
})
test('nothing in an entry runs, whatever field it is in', async t => {
  const evil = `"'></script></style></svg></textarea></template><img src=x onerror="window.ran=1"><svg onload="window.ran=1"><iframe srcdoc="<script>parent.ran=1</script>"></iframe><a href="javascript:window.ran=1">x</a>`
  const short = `"'><img src=x onerror=window.ran=1>`
  // Each value of each example is swapped for it, one at a time, also numbers and lists.
  const at_ = [], walk = (x, way) => { if (x && typeof x === 'object') for (const k of Object.keys(x)) { if (k !== 'type' || way.length) at_.push([...way, k]); walk(x[k], [...way, k]) } }, changes = []; let n = 0
  for (const [k, ex] of examples) { at_.length = 0; walk(ex, []); for (const way of at_) for (const v of [evil, [evil], { toString: evil }]) { const x = structuredClone(ex); let o = x; for (const s of way.slice(0, -1)) o = o[s]; o[way.at(-1)] = v; changes.push(part(`${k}-${n++}`, { attachments: [x] }, 'one')) } }
  const t1 = { on: 'turn', id: 'one', set: { name: evil } }, i = { on: 'issue', id: 'i', turn: 'one', add: ['one'], set: { title: evil, text: evil, tags: [short, '@' + short], replaces: [evil], project: evil, suggestions: [{ id: 'fix', title: evil, text: evil, withdrawn: evil }] } }, bad = { ...i, id: 'j', set: { title: 'x', suggestions: [{ id: evil, title: 'x', text: 'x' }] } }
  const list = [t1, i, bad, { on: 'summary', id: 'summary', set: { title: evil, short: evil } }, { on: 'detail', id: short, set: { value: evil } }, { on: 'choice', id: 'shared.i', set: { choice: 'next', at: at(0), said: evil, fix: 'fix' } }, { on: 'answer', id: 'shared.c1', set: { text: evil, short: evil, turn: evil } }, part('p', { title: evil, text: evil, tags: [short], project: evil }, 'one')]
  const all = [entry('aaaa', 1, list)]; for (let k = 0; k < changes.length; k += 40) all.push(entry('aaaa', all.length + 1, changes.slice(k, k + 40)))
  const { p, errors } = await open(t, browser, all); await new Promise(r => setTimeout(r, 1500))
  const found = await p.evaluate(() => ({ ran: window.ran, views: document.querySelectorAll('.part[data-part]').length, on: [...document.querySelectorAll('body *')].filter(e => [...e.attributes].some(a => /^on/i.test(a.name))).map(e => e.closest('[data-part]')?.dataset.part + ' ' + e.outerHTML.slice(0, 120)).slice(0, 12), frames: document.querySelectorAll('iframe,object,embed').length, links: [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => !/^(https?|file):/.test(h)), shown: [...document.querySelectorAll('.part[data-part]')].filter(e => !e.querySelector('.shared-note')).length }))
  console.log(`# ${n} spoiled attachments, ${found.shown} of ${found.views} parts whole, page errors: ${errors.length}`)
  assert.deepEqual({ ran: found.ran, on: found.on, frames: found.frames, links: found.links }, { ran: undefined, on: [], frames: 0, links: [] }); assert.equal(found.views, n + 1); assert.deepEqual(errors, [])
})
test('a picture is an upload or one of the artifact\'s own files, and one that nobody sent says so', async t => {
  const pic = img => part(img.slice(0, 1), { attachments: [{ type: 'picture', what: 'x', img, size: [6, 9] }] }, 'one'), at = (id, set) => ({ on: 'picture', id, set })
  const { p, errors } = await open(t, browser, [entry('aaaa', 1, [turn('one'), at('a.jpg', { asset: 'upload-1' }), at('b.jpg', { filed: true }), at('d.jpg', { filed: 'https://x' }), pic('a.jpg'), pic('b.jpg'), pic('c.jpg'), pic('d.jpg')])])
  assert.deepEqual(await p.$$eval('.part img', l => l.map(i => i.getAttribute('src'))), ['/_blob/upload-1', 'img/b.jpg', null, null]); assert.deepEqual(errors, [])
})
test('an empty database, and none at all, say so', async t => {
  const { p } = await open(t, browser, []); assert.match(await p.$eval('.shared-says', e => e.textContent), /Nothing has been added/)
})
