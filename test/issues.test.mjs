import test, { after, afterEach, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { page } from '../skills/living-summary/src/page.mjs'
import { glided, openBrowser, website } from './open.mjs'
import { task } from './fixture.mjs'

// A page that is left open goes on moving, and slows down every test after it.
let opened = []; afterEach(async () => { const l = opened; opened = []; await Promise.all(l.map(c => c.close())) })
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
const both = (a, b) => ({ ...(a && { 'bikes.old-locks': { choice: a, at: early } }), ...(b && { 'bikes.large-photo': { choice: b, at: early } }) })

// ---- The page
const rows = html => [...html.matchAll(/<li class="issue"[\s\S]*?<\/li>/g)].map(m => m[0])
test('an issue has no choice until somebody makes one, and a fixed one has none to make', () => {
  const r = rows(page({ summaries: [task] })); assert.equal(r.length, 3)
  for (const x of r.slice(0, 2)) { assert.match(x, /data-choice=""/); assert.deepEqual([...x.matchAll(/data-choose=[^>]*>([^<]*)</g)].map(m => m[1]), ['Fix', 'Fix later', 'Don’t fix', 'Explain more'], 'none says when, since that depends on whether an agent listens'); assert.doesNotMatch(x, /aria-pressed="true"/) }
  assert.match(r[2], />Fixed</); assert.doesNotMatch(r[2], /data-choose/)
  assert.match(rows(page({ summaries: [task], choices: both('later') }))[0], /data-choice="later"[\s\S]*aria-pressed="true"[^>]*>Fix later/)
})
test('an issue that was asked about has no choice again when it is explained, until it is asked about once more', () => {
  const of = at => rows(page({ summaries: [{ ...task, issues: [{ ...task.issues[0], explained: '2026-01-01T12:00:00.000Z' }] }], choices: { 'bikes.old-locks': { choice: 'explain', at } } }))[0]
  assert.match(of(early), /data-choice=""/); assert.doesNotMatch(of(early), /aria-pressed="true"/); assert.match(of(late), /data-choice="explain"[\s\S]*aria-pressed="true"[^>]*>Explain more/)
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
  await p.click('[data-replay]'); await becomes(look, '1, All issues handled'); await glided(p); await p.click('[data-replay]'); await becomes(look, '3, 2 issues to decide')
})

test('the picture for the chat names a question that waits, or says how many, before the issues', () => {
  const q = n => ({ id: 'q' + n, title: `Is ${n} right?`, asks: true, turns: ['phone'] }), rest = issues => page({ summaries: [{ ...task, issues }], picture: true }).match(/<li class="more" hidden><\/li>([\s\S]*?)<\/ul>/)[1].replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<\/li><li>/g, ' | ').replace(/<[^>]+>/g, '')
  assert.equal(rest([task.issues[0], q(1)]), 'To answer: Is 1 right? | To decide: Two old locks never answer'); assert.equal(rest([q(1), q(2)]), '2 questions to answer'); assert.equal(rest([]), '')
})

// ---- The server saves
const listen = async (t, dir) => { const { serve } = await import('../skills/living-summary/src/serve.mjs'), s = serve(dir); await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close() }); return { port: s.address().port, url: `http://127.0.0.1:${s.address().port}/` } }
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
  const c = await browser.createBrowserContext(), p = await c.newPage(); opened.push(c); const touch = width < 500; p.errors = []; p.on('pageerror', e => p.errors.push(e.message))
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
  await press(p, 'explain'); await becomes(() => state(p), { row: 'explain', pressed: ['explain'], tally: '1 issue to explain' }); await becomes(() => p.evaluate(r => document.activeElement.closest(r) && document.activeElement.localName, row), 'textarea')
  assert.deepEqual(p.errors, [])
})
test('the words on the choices have space beside them at every width', async t => {
  const issues = [...task.issues, { id: 'which-colour', title: 'Which colour?', asks: true, turns: task.issues[0].turns }], p = await open(pathToFileURL(path.join(folder(t, { issues }), 'index.html')).href)
  const tight = []
  for (const width of [390, 640, 641, 746, 900, 1000, 1001, 1100, 1400]) {
    await p.setViewport({ width, height: 900 })
    tight.push(...await p.$$eval('[data-choose]', (l, width) => l.map(e => { const r = document.createRange(); r.selectNodeContents(e); const w = r.getBoundingClientRect(), o = e.getBoundingClientRect(); return [width, e.textContent, Math.round(Math.min(w.left - o.left, o.right - w.right)), Math.round(o.width)] }).filter(x => !(x[2] >= 8)), width))
  }
  assert.deepEqual(tight, [], 'width of the page, words, space beside them, width of the button')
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
const line = p => p.$eval('.issues [role=status]', e => { const like = c => { const x = document.body.appendChild(document.createElement('i')); x.style.color = `var(${c})`; const is = getComputedStyle(x).color; x.remove(); return is }, is = getComputedStyle(e).color; return [e.textContent, is === like('--mute') ? 'grey' : is === like('--gone') ? 'red' : is] })
const places = { 'a file': async (t, dir) => [pathToFileURL(path.join(dir, 'index.html')).href], 'a plain website': async (t, dir) => [await website(t, dir, 404)], 'an artifact without a database': async (t, dir) => [pathToFileURL(path.join(dir, 'index.html')).href, 1280, () => { window.claude = { use: async () => null } }] }
for (const [name, at] of Object.entries(places)) test(`in a copy to look at (${name}) the buttons can be tried, and a calm line says then that nothing is saved`, async t => {
  const p = await open(...await at(t, folder(t, { choices: both('later') }))); await usable(p); assert.equal(await note(p), ''); const size = () => p.$eval('.issues', e => e.offsetHeight), was = await size()
  await press(p, 'no'); await becomes(() => line(p), ['This is a copy. Nothing is saved here.', 'grey']); assert.deepEqual(await state(p), { row: 'no', pressed: ['no'], tally: '1 issue to decide' }); assert.equal(await size(), was)
  await p.reload(); await usable(p); assert.equal((await state(p)).row, 'later'); assert.equal(await note(p), ''); assert.deepEqual(p.errors, [])
})
test('where saving should work and does not, nothing can be chosen or written, and a red line says so', async t => {
  const p = await open(await website(t, folder(t, { choices: both('later') }), 500))
  await becomes(() => line(p), ['Your choices cannot be saved here.', 'red']); assert.ok(await p.$$eval('[data-choose]', x => x.every(b => b.disabled))); assert.equal((await state(p)).row, 'later')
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
test('in an artifact, what the reader has seen is remembered in its database, and what is newer is listed as new', async t => {
  const p = await open(pathToFileURL(path.join(folder(t), 'index.html')).href, 1280, () => {
    window.seen = { bikes: { turn: 'photo', before: null } }
    window.claude = { use: async () => ({ collection: c => ({ onSnapshot: f => setTimeout(() => f({ docs: [], metadata: { fromCache: false } }), 20), doc: id => ({ get: async () => ({ exists: c === 'seen' && id in window.seen, data: () => window.seen[id] }), set: async d => { if (c === 'seen') window.seen[id] = d } }) }) }) }
  })
  const lists = () => p.$$eval('.rail ul', x => x.map(u => [...u.querySelectorAll('[data-turn]')].map(b => b.dataset.turn)))
  await becomes(lists, [['phone'], ['photo', 'return']]); await p.mouse.move(200, 300); await p.mouse.move(220, 320); await wait(5000); const s = await p.evaluate(() => window.seen.bikes); assert.equal(s.turn, 'phone'); assert.equal(s.before, 'photo'); assert.deepEqual(await lists(), [['phone'], ['photo', 'return']]); assert.deepEqual(p.errors, [])
})
for (const w of [1280, 765, 390]) test('choosing moves nothing, and all of it fits, at ' + w, async t => {
  const { url } = await listen(t, folder(t)), p = await open(url, w); await usable(p)
  const places = () => p.$$eval('.part,.issue,.issue *,.tally,.issues [role=status]', x => x.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + (e.matches('.tally') ? 0 : scrollY), r.width, r.height].map(Math.round).join() }))
  await p.$eval(row, e => e.scrollIntoView({ block: 'center' })); await wait(200); const was = await places()
  for (const [c, is] of [['next', 'next'], ['later', 'later'], ['no', 'no'], ['explain', 'explain'], ['explain', '']]) { await p.click(pick(c)); await wait(250); assert.equal((await state(p)).row, is); assert.deepEqual(await places(), was, c) }
  const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('.issues *,.tally')].filter(e => e.checkVisibility() && !e.matches('.gap small') && e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.className + e.textContent), low: [...document.querySelectorAll('[data-choose]')].filter(b => b.offsetHeight < 40).length }))
  assert.deepEqual(r, { over: 0, cut: [], low: 0 })
})
for (const w of [1280, 390]) test('what is left to decide is always in sight, beside nothing it covers, and leads to it, at ' + w, async t => {
  const { url } = await listen(t, folder(t)), p = await open(url, w); await usable(p)
  const at = () => p.evaluate(r => { const t = document.querySelector('.tally').getBoundingClientRect(), n = document.querySelector('.rail').getBoundingClientRect(), i = document.querySelector(r).getBoundingClientRect(); return { seen: t.top > 0 && t.bottom <= innerHeight, clear: t.left >= n.right || t.bottom <= n.top, row: i.top > 0 && i.bottom <= t.top + 1 } }, row)
  assert.deepEqual(await at(), { seen: true, clear: true, row: false })
  await p.click('.tally'); await becomes(at, { seen: true, clear: true, row: true })
})

// ---- Fixes that the agent suggests
const fixes = [{ id: 'ask-again', title: 'Ask the lock again', text: 'Three times. It takes ten seconds more.' }, { id: 'by-phone', title: 'Open it over the phone network', text: 'Always works, and costs a cent each time.' }, { id: 'old-idea', title: 'Old idea', text: 'No longer.', withdrawn: true }]
const withFixes = [{ ...task.issues[0], suggestions: fixes }, ...task.issues.slice(1)], accept = f => `${row} [data-accept="${f}"]`
const suggested = p => p.$eval(row, r => ({ choice: r.dataset.choice, fix: r.dataset.fix || '', says: r.querySelector('.fixes small').textContent, on: [...r.querySelectorAll('.fixes [aria-pressed=true]')].map(b => b.dataset.accept + ' ' + b.textContent) }))
test('an issue says how many fixes are suggested, only where there are any, and shows a withdrawn one only when it was accepted', () => {
  const of = (choices, issues = withFixes) => rows(page({ summaries: [{ ...task, issues }], choices })), [one, none] = of(); assert.match(one, /<summary>.*<b>2 suggested fixes<\/b>/); assert.doesNotMatch(one, /Old idea|<details[^>]* open/); assert.doesNotMatch(none, /class="fixes"/)
  assert.match(of({}, [{ ...withFixes[0], suggestions: fixes.slice(0, 1) }])[0], /1 suggested fix</)
  const on = fix => ({ 'bikes.old-locks': { choice: 'next', fix, at: early } }); assert.match(of(on('ask-again'))[0], /data-fix="ask-again"[\s\S]*Accepted: Ask the lock again/); assert.match(of(on('old-idea'))[0], /3 suggested fixes[\s\S]*Accepted: Old idea/)
  assert.doesNotMatch(of({}, [{ ...withFixes[0], fixed: 'phone' }])[0], /class="fixes"/); assert.doesNotMatch(of({}, [{ ...withFixes[0], suggestions: [{ id: 'x', title: '<img src=x>', text: '<b>"' }] }])[0], /<img|<b>"/)
  for (const [bad, re] of [[[{ id: 'A"b', title: 'X', text: 'x' }], /needs an id/], [[fixes[0], fixes[0]], /two suggested fixes "ask-again"/], [[{ id: 'x', title: 'X' }], /a text/]]) assert.throws(() => of({}, [{ ...withFixes[0], suggestions: bad }]), re)
})
test('the server saves which suggested fix was accepted, and refuses one that is not an id or goes with another choice', async t => {
  const dir = folder(t), { port } = await listen(t, dir), one = { id: 'bikes.old-locks', choice: 'next', fix: 'ask-again', at: late }
  for (const b of [{ ...one, fix: '<b>' }, { ...one, fix: 7 }, { ...one, choice: 'no' }, { ...one, choice: null }]) assert.equal(await put(port, b), 400)
  assert.equal(await put(port, one), 200); assert.deepEqual(saved(dir), { 'bikes.old-locks': { choice: 'next', at: late, fix: 'ask-again' } })
})
test('a suggested fix is opened and accepted with a click, is there next time, and another choice takes its place', async t => {
  const dir = folder(t, { issues: withFixes }), { url } = await listen(t, dir), choices = () => { const f = path.join(dir, 'choices.json'), c = saved(dir)['bikes.old-locks']; if (c) fs.writeFileSync(path.join(dir, 'index.html'), page({ summaries: [{ ...task, issues: withFixes }], choices: JSON.parse(fs.readFileSync(f)) })); return c && [c.choice, c.fix] }
  const p = await open(url); await usable(p); assert.equal(await p.$eval(accept('by-phone'), b => b.checkVisibility()), false); await p.$eval(row, e => e.scrollIntoView({ block: 'center' })); await p.click(row + ' .fixes summary'); await p.click(accept('by-phone'))
  const second = { choice: 'next', fix: 'by-phone', says: 'Accepted: Open it over the phone network', on: ['by-phone Accepted'] }; await becomes(() => suggested(p), second); await becomes(choices, ['next', 'by-phone']); assert.equal((await state(p)).tally, '1 issue to decide'); await p.reload(); await usable(p); await becomes(() => suggested(p), second)
  const press = s => p.$eval(s, b => b.click()), none = { choice: '', fix: '', says: '', on: [] }; await press(accept('ask-again')); await becomes(choices, ['next', 'ask-again']); await press(accept('ask-again')); await becomes(() => suggested(p), none); await becomes(choices, [null, undefined])
  await press(accept('ask-again')); await press(pick('later')); await becomes(() => suggested(p), { ...none, choice: 'later' }); await becomes(choices, ['later', undefined]); await press(pick('next')); await becomes(choices, ['next', undefined]); assert.deepEqual(p.errors, [])
})
test('where choices cannot be saved, no suggested fix can be accepted', async t => {
  const p = await open(await website(t, folder(t, { issues: withFixes }), 500)); await becomes(() => line(p), ['Your choices cannot be saved here.', 'red']); assert.ok(await p.$$eval('[data-accept]', x => x.length === 2 && x.every(b => b.disabled)))
})
for (const w of [1280, 765, 390]) test('suggested fixes fit, open or not, and to accept one moves nothing, at ' + w, async t => {
  const long = [{ ...fixes[0], title: 'Ask the lock again, and tell the rider meanwhile that it can take some more seconds than it usually does' }, fixes[1]], { url } = await listen(t, folder(t, { issues: [{ ...withFixes[0], suggestions: long }, ...task.issues.slice(1)] })), p = await open(url, w); await usable(p)
  const over = () => p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.fixes *')].filter(e => e.checkVisibility() && !e.matches('small') && e.clientWidth && e.scrollWidth > e.clientWidth + 1).map(e => e.outerHTML.slice(0, 80))])
  const places = () => p.$$eval('.issue,.issue *', x => x.filter(e => e.checkVisibility() && !e.matches('summary>*')).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(Math.round).join() }))
  assert.deepEqual(await over(), [0]); await p.$eval(row, e => e.scrollIntoView({ block: 'center' })); await p.click(row + ' .fixes summary'); await wait(250); assert.deepEqual(await over(), [0]); const was = await places()
  await p.$eval(accept('ask-again'), b => b.click()); await wait(250); assert.deepEqual(await places(), was); assert.deepEqual(await over(), [0]); assert.ok(await p.$$eval('.fixes button,.fixes summary', l => l.every(e => e.offsetHeight >= 40)))
})
