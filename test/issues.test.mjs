import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { page } from '../src/page.mjs'
import { openBrowser } from './open.mjs'
import { task } from './fixture.mjs'

const wait = (ms = 80) => new Promise(r => setTimeout(r, ms))
const becomes = async (read, want) => { const end = Date.now() + 3000; let is; do { is = await read(); try { return assert.deepEqual(is, want) } catch { await wait(50) } } while (Date.now() < end); assert.deepEqual(is, want) }
const early = '2026-01-01T10:00:00.000Z', late = '2026-01-02T10:00:00.000Z'
const folder = (t, { issues = task.issues, choices } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const data = { summaries: [{ ...task, issues }] }
  fs.writeFileSync(path.join(dir, 'data.mjs'), 'export default ' + JSON.stringify(data)); fs.writeFileSync(path.join(dir, 'index.html'), page({ ...data, choices }))
  if (choices) fs.writeFileSync(path.join(dir, 'choices.json'), JSON.stringify(choices))
  return dir
}
const saved = dir => fs.existsSync(path.join(dir, 'choices.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'choices.json'), 'utf8')) : {}
const ready = (dir, ...more) => new Promise(r => execFile('node', [new URL('../src/ready.mjs', import.meta.url).pathname, dir, ...more], (e, out, err) => r({ code: e?.code ?? 0, out, err })))
const both = (a, b) => ({ ...(a && { 'bikes.old-locks': { choice: a, at: early } }), ...(b && { 'bikes.large-photo': { choice: b, at: early } }) })

// ---- The check before a pull request
test('a pull request waits for an issue without a choice, and for one to fix next, by name', async t => {
  const a = await ready(folder(t)); assert.equal(a.code, 1); assert.match(a.out, /To decide[\s\S]*Two old locks never answer[\s\S]*A large photo takes a minute/); assert.doesNotMatch(a.out, /billed twice/)
  const b = await ready(folder(t, { choices: both('next', 'no') })); assert.equal(b.code, 1); assert.match(b.out, /To fix first[\s\S]*Two old locks/); assert.doesNotMatch(b.out, /To decide|large photo/)
})
test('a pull request may be opened when all issues are fixed, left or for later, and what is for later is a reminder', async t => {
  const r = await ready(folder(t, { choices: both('later', 'no') })); assert.equal(r.code, 0, r.err); assert.match(r.out, /Remind[\s\S]*Two old locks/); assert.doesNotMatch(r.out, /large photo/)
  assert.equal((await ready(folder(t, { issues: [] }))).code, 0)
})
test('a pull request waits when the summary says nothing about issues, or the choices cannot be read', async t => {
  const none = await ready(folder(t, { issues: null })); assert.equal(none.code, 1); assert.match(none.out + none.err, /says nothing about issues/)
  const dir = folder(t, { choices: both('later', 'no') }); fs.writeFileSync(path.join(dir, 'choices.json'), '{"bikes'); assert.notEqual((await ready(dir)).code, 0)
  const odd = await ready(folder(t, { choices: both('later', 'no') }), 'cars'); assert.equal(odd.code, 1); assert.match(odd.out + odd.err, /no summary "cars"/)
})
test('choices made in an artifact are taken in, and the latest choice counts', async t => {
  const dir = folder(t, { choices: both('later', 'no') }), file = path.join(dir, 'from.txt')
  fs.writeFileSync(file, [{ id: 'bikes.old-locks', data: { choice: 'next', at: late } }, { id: 'bikes.large-photo', data: { choice: 'next', at: '2025-01-01T10:00:00.000Z' } }].map(x => JSON.stringify(x)).join('\n') + '\n')
  const r = await ready(dir, '--from', file); assert.equal(r.code, 1); assert.match(r.out, /To fix first[\s\S]*Two old locks/)
  assert.deepEqual(saved(dir), { 'bikes.old-locks': { choice: 'next', at: late }, 'bikes.large-photo': { choice: 'no', at: early } })
})

// ---- The page
const rows = html => [...html.matchAll(/<li class="issue"[\s\S]*?<\/li>/g)].map(m => m[0])
test('an issue has no choice until somebody makes one, and a fixed one has none to make', () => {
  const r = rows(page({ summaries: [task] })); assert.equal(r.length, 3)
  for (const x of r.slice(0, 2)) { assert.match(x, /data-choice=""/); for (const w of ['Fix next turn', 'Fix later', 'Don’t fix']) assert.ok(x.includes(w), w); assert.doesNotMatch(x, /aria-pressed="true"/) }
  assert.match(r[2], />Fixed</); assert.doesNotMatch(r[2], /<button/)
  assert.match(rows(page({ summaries: [task], choices: both('later') }))[0], /data-choice="later"[\s\S]*aria-pressed="true"[^>]*>Fix later/)
})
test('a mistake in an issue is an error that names it, and what is not done is an issue, not a part', () => {
  const bad = (i, re) => assert.throws(() => page({ summaries: [{ ...task, issues: [i, { id: 'same', title: 'Y', turns: ['photo'] }] }] }), re)
  bad({ id: 'same', title: 'X', turns: ['photo'] }, /two issues "same"/); bad({ id: 'A b', title: 'X', turns: ['photo'] }, /"X".*id/); bad({ id: 'x', title: 'X', turns: ['nope'] }, /"X".*no turn "nope"/); bad({ id: 'x', title: 'X', turns: ['photo'], fixed: 'nope' }, /"X".*no turn "nope"/)
  assert.throws(() => page({ summaries: [{ ...task, parts: [{ kind: 'left', title: 'X', turns: ['photo'] }] }] }), /"X".*kind "left"/)
  assert.equal(rows(page({ summaries: [{ ...task, issues: [] }] })).length, 0)
})

test('playing the turns shows an issue first in the turn that found it, and counts only those', async t => {
  const dir = folder(t), { url } = await listen(t, dir); fs.writeFileSync(path.join(dir, 'index.html'), page({ summaries: [task], replay: true }))
  const p = await open(url); await usable(p)
  const look = () => p.evaluate(() => [...document.querySelectorAll('.issue')].filter(e => e.checkVisibility()).length + ', ' + document.querySelector('.tally b').textContent)
  await p.click('[data-replay]'); await becomes(look, '1, All issues handled'); await wait(500); await p.click('[data-replay]'); await becomes(look, '3, 2 issues to decide')
})

// ---- The server saves
const listen = async (t, dir) => { const { serve } = await import('../src/serve.mjs'), s = serve(dir); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close() }); return { port: s.address().port, url: `http://127.0.0.1:${s.address().port}/` } }
const put = (port, body, headers = {}) => new Promise((r, no) => { const q = http.request({ port, host: '127.0.0.1', path: '/choices.json', method: 'PUT', headers: { 'content-type': 'application/json', ...headers } }, a => { a.resume(); a.on('end', () => r(a.statusCode)) }); q.on('error', no); q.end(typeof body === 'string' ? body : JSON.stringify(body)) })
test('the server saves a choice, an older one never replaces a newer, and nothing else is written', async t => {
  const dir = folder(t), { port, url } = await listen(t, dir), one = { id: 'bikes.old-locks', choice: 'later', at: late }
  assert.deepEqual(await (await fetch(url + 'choices.json')).json(), {})
  assert.equal(await put(port, one), 200); assert.deepEqual(saved(dir), { 'bikes.old-locks': { choice: 'later', at: late } })
  assert.equal(await put(port, { ...one, choice: 'no', at: early }), 200); assert.equal(saved(dir)['bikes.old-locks'].choice, 'later')
  for (const b of [{ ...one, choice: 'maybe' }, { ...one, id: '__proto__' }, { ...one, id: '../x' }, { ...one, at: 'soon' }, 'no', 'x'.repeat(5000)]) assert.equal(await put(port, b), 400)
  assert.deepEqual(saved(dir), { 'bikes.old-locks': { choice: 'later', at: late } })
})
test('another website cannot make a choice', async t => {
  const dir = folder(t), { port } = await listen(t, dir), one = { id: 'bikes.old-locks', choice: 'no', at: late }
  for (const h of [{ origin: 'https://example.com' }, { host: 'example.com' }, { 'content-type': 'text/plain' }]) assert.equal(await put(port, one, h), 403, JSON.stringify(h))
  assert.ok(!fs.existsSync(path.join(dir, 'choices.json')))
})

// ---- In a browser
let browser
before(async () => { browser = await openBrowser() }); after(() => browser?.close())
const open = async (url, width = 1280, first) => {
  const p = await (await browser.createBrowserContext()).newPage(), touch = width < 500; p.errors = []; p.on('pageerror', e => p.errors.push(e.message))
  await p.setViewport({ width, height: 800, hasTouch: touch, isMobile: touch }); if (first) await p.evaluateOnNewDocument(first); await p.goto(url, { waitUntil: 'load' }); return p
}
const row = '.issue[data-issue="bikes.old-locks"]', pick = c => `${row} [data-choose="${c}"]`
const press = (p, c) => p.$eval(pick(c), b => { b.scrollIntoView({ block: 'center' }) }).then(() => p.click(pick(c)))
const usable = p => becomes(() => p.$$eval('[data-choose]', x => x.some(b => b.disabled)), false)
const state = p => p.evaluate(r => ({ row: document.querySelector(r).dataset.choice, pressed: [...document.querySelectorAll(r + ' [aria-pressed=true]')].map(b => b.dataset.choose), tally: document.querySelector('.tally').textContent.trim() }), row)
const note = p => p.$eval('.issues [role=status]', e => e.textContent)
test('one click saves a choice, it is there next time, and the same click again takes it away', async t => {
  const dir = folder(t), { url } = await listen(t, dir), p = await open(url); await usable(p)
  assert.deepEqual(await state(p), { row: '', pressed: [], tally: '2 issues to decide' })
  await press(p, 'later'); await becomes(() => state(p), { row: 'later', pressed: ['later'], tally: '1 issue to decide' }); await becomes(() => saved(dir)['bikes.old-locks']?.choice, 'later')
  await p.reload(); await usable(p); await becomes(() => state(p), { row: 'later', pressed: ['later'], tally: '1 issue to decide' })
  await press(p, 'later'); await becomes(() => state(p), { row: '', pressed: [], tally: '2 issues to decide' }); await becomes(() => saved(dir)['bikes.old-locks'].choice, null)
  await p.evaluate(() => document.querySelectorAll('[data-choose="next"]').forEach(b => b.click())); await becomes(async () => (await state(p)).tally, '2 issues to fix')
  await p.evaluate(() => document.querySelectorAll('[data-choose="no"]').forEach(b => b.click())); await becomes(async () => (await state(p)).tally, 'All issues handled')
  assert.deepEqual(p.errors, [])
})
test('quick clicks end at the last one, on the page and in the file', async t => {
  const dir = folder(t), { url } = await listen(t, dir), p = await open(url); await usable(p)
  await p.evaluate(r => { for (const c of ['next', 'later', 'no', 'next', 'later']) document.querySelector(`${r} [data-choose="${c}"]`).click() }, row)
  await becomes(async () => [(await state(p)).row, saved(dir)['bikes.old-locks']?.choice], ['later', 'later'])
})
test('a choice that could not be saved goes back and says so', async t => {
  const dir = folder(t, { choices: both('later') }), { url } = await listen(t, dir), p = await open(url); await usable(p)
  await p.evaluate(() => { const f = fetch; window.fetch = (u, o) => o?.method === 'PUT' ? Promise.resolve(new Response('', { status: 500 })) : f(u, o) })
  await press(p, 'no'); await becomes(async () => [(await state(p)).row, /Not saved/.test(await note(p))], ['later', true])
})
test('where nothing can be saved, nothing can be chosen, and the page says so', async t => {
  const p = await open(pathToFileURL(path.join(folder(t, { choices: both('later') }), 'index.html')).href)
  await becomes(async () => /cannot be saved here/.test(await note(p)), true); assert.ok(await p.$$eval('[data-choose]', x => x.every(b => b.disabled))); assert.equal((await state(p)).row, 'later')
})
test('in an artifact a choice is saved in its database, and one made elsewhere shows at once', async t => {
  const p = await open(pathToFileURL(path.join(folder(t), 'index.html')).href, 1280, () => {
    const docs = {}, hear = new Set(), tell = () => hear.forEach(f => f({ docs: Object.entries(docs).map(([id, d]) => ({ id, data: () => d })), metadata: { fromCache: false } }))
    window.saved = docs; window.elsewhere = (id, d) => { docs[id] = d; tell() }
    window.claude = { use: async n => n === 'db' ? { collection: c => ({ onSnapshot: f => { hear.add(f); setTimeout(tell, 20) }, doc: id => ({ set: async d => { if (c !== 'choices') throw new Error(c); docs[id] = d; tell() } }) }) } : null }
  })
  await usable(p); await press(p, 'no'); await becomes(() => p.evaluate(() => window.saved['bikes.old-locks']?.choice), 'no')
  await p.evaluate(() => window.elsewhere('bikes.old-locks', { choice: 'next', at: '2099-01-01T00:00:00.000Z' })); assert.equal((await state(p)).row, 'next')
  await p.evaluate(() => window.elsewhere('bikes.old-locks', { choice: '<b>', at: '2099-01-02T00:00:00.000Z' })); assert.equal((await state(p)).row, 'next'); assert.deepEqual(p.errors, [])
})
for (const w of [1280, 765, 390]) test('choosing moves nothing, and all of it fits, at ' + w, async t => {
  const { url } = await listen(t, folder(t)), p = await open(url, w); await usable(p)
  const places = () => p.$$eval('.part,.issue,.issue *,.tally,.issues [role=status]', x => x.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round).join() }))
  await p.evaluate(() => scrollTo(0, 1e6)); await wait(200); const was = await places()
  for (const [c, is] of [['next', 'next'], ['later', 'later'], ['no', 'no'], ['no', '']]) { await p.click(pick(c)); await wait(250); assert.equal((await state(p)).row, is); assert.deepEqual(await places(), was, c) }
  const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('.issues *,.tally')].filter(e => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.className + e.textContent), low: [...document.querySelectorAll('[data-choose]')].filter(b => b.offsetHeight < 40).length }))
  assert.deepEqual(r, { over: 0, cut: [], low: 0 })
})
for (const w of [1280, 390]) test('what is left to decide is always in sight, beside nothing it covers, and leads to it, at ' + w, async t => {
  const { url } = await listen(t, folder(t)), p = await open(url, w); await usable(p)
  const at = () => p.evaluate(r => { const t = document.querySelector('.tally').getBoundingClientRect(), n = document.querySelector('.rail').getBoundingClientRect(), i = document.querySelector(r).getBoundingClientRect(); return { seen: t.top > 0 && t.bottom <= innerHeight, clear: t.left >= n.right || t.bottom <= n.top, row: i.top > 0 && i.bottom <= t.top + 1 } }, row)
  assert.deepEqual(await at(), { seen: true, clear: true, row: false })
  await p.click('.tally'); await becomes(at, { seen: true, clear: true, row: true })
})
