// What the reader marks on the page and writes, and how the agent reads and answers it.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { bin, desk } from './desk.mjs'

const early = '2026-01-01T10:00:00.000Z', late = '2026-01-02T10:00:00.000Z'
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms))
const becomes = async (read, want, ms = 5000) => { const end = Date.now() + ms; let is; do { is = await read(); try { return assert.deepEqual(is, want) } catch { await wait(50) } } while (Date.now() < end); assert.deepEqual(is, want) }
const json = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
// A summary with a pair of real pictures, made by the command.
const bill = async t => {
  const d = desk(t), pic = (n, ...a) => execFileSync('magick', ['-size', '360x640', 'xc:#f1f3f6', '-fill', '#112233', ...a, path.join(d.cwd, n)])
  pic('a.png', '-draw', 'rectangle 20,20 200,60'); pic('b.png', '-draw', 'rectangle 20,20 200,60', '-draw', 'rectangle 20,300 200,340')
  await d.ok(['start', 'Rides end anywhere', '--turn', 'Return']); await d.ok(['no-issues'])
  await d.ok(['add'], [{ id: 'bill', kind: 'changed', title: 'Station replaced by a photo', text: 'As it was asked.', draw: [{ type: 'pair', what: 'Station replaced', page: 'on the bill', before: 'a.png', now: 'b.png' }] }, { id: 'where', kind: 'tested', title: 'Where it was seen to work', draw: [{ type: 'table', cols: ['Web', 'Phone'], rows: [{ name: 'Pay', cells: ['yes', '-'] }, { name: 'Lock', cells: ['no', 'yes'] }] }] }])
  const file = path.join(d.dir(), 'comments.json'), img = d.saved().parts[0].draw[0].now
  // As the page saves it.
  const said = (id, text, on = {}, at = early) => fs.writeFileSync(file, JSON.stringify({ ...json(file), ['rides-end-anywhere.' + id]: { text, on, at } }))
  return { ...d, img, said, file }
}
const photo = (img, box = [5, 46, 52, 8]) => ({ part: 'bill', draw: 0, picture: 'Now', img, box })

// ---- The command
test('an agent gets each open comment with its id, its words, where it is, and a picture with the mark', async t => {
  const d = await bill(t); assert.match(await d.ok(['comments']), /no comment/i)
  d.said('k3f9', 'Make the photo larger', photo(d.img)); d.said('p2x8', 'Why not?\nIt works for me', { part: 'where', draw: 0, detail: 'Lock, Web' }); d.said('took', null, {}); d.said('q7q7', 'Say more', { part: 'lost', detail: 'X' })
  const out = await d.ok(['comments']), png = out.match(/\/\S+\.png/)[0]
  assert.match(out, /k3f9\s+Make the photo larger/); assert.match(out, /Station replaced by a photo: Now, on the bill/); assert.match(out, /p2x8\s+Why not\?\s+It works for me/); assert.match(out, /Where it was seen to work: “Lock, Web”/); assert.doesNotMatch(out, /\btook\b/); assert.match(out, /q7q7/); assert.match(out, /answer <id>/); assert.ok(out.length < 700, out)
  const [w, h] = String(execFileSync('magick', ['identify', '-format', '%w %h', png])).split(' ').map(Number); assert.ok(w === 360 && h < 500 && h > 100, `${w} x ${h}`)
  // The mark is drawn where the comment is: just outside the photo, which is at 20,300 of 360 x 640.
  const mark = String(execFileSync('magick', [png, '-alpha', 'off', '-fuzz', '12%', '-fill', 'white', '+opaque', '#e07b00', '-fill', 'black', '-opaque', '#e07b00', '-trim', '-format', '%w %h', 'info:'])).split(' ').map(Number); assert.ok(Math.abs(mark[0] - .52 * 360) < 14 && Math.abs(mark[1] - .08 * 640) < 14, mark.join())
  assert.match(await d.ok(['comments', 'p2x8']), /^p2x8/m); assert.doesNotMatch(await d.ok(['comments', 'p2x8']), /k3f9/); await d.no(/no comment "x"/i, ['comments', 'x'])
})
test('a spot, a missing picture and a comment without a place are read as well', async t => {
  const d = await bill(t); d.said('aaaa', 'Here', photo(d.img, [50, 50, 0, 0])); d.said('bbbb', 'There', photo('gone.jpg')); d.said('cccc', 'All of it', { ...photo(d.img), box: undefined }); const out = await d.ok(['comments'])
  assert.equal(out.match(/\.png/g).length, 2, out); for (const w of ['aaaa', 'bbbb', 'cccc']) assert.match(out, new RegExp(w)); assert.match(out, /its picture is gone/i)
})
test('a turn begins with the comments, before the issues, and the outline counts them', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); d.said('k3f9', 'Larger, please', { part: 'bill' }); assert.match(await d.ok(['show']), /1 comment waits/)
  const out = await d.ok(['turn', 'Larger']); assert.ok(out.indexOf('Larger, please') > 0 && out.indexOf('Larger, please') < out.indexOf('Slow photo'), out)
})
test('an answer closes a comment in this turn, until the reader writes again, and a pull request waits until then', async t => {
  const d = await bill(t); await d.ok(['check']); d.said('k3f9', 'Larger, please', { part: 'bill' }); await d.no(/comment[\s\S]*Larger, please \(k3f9\)/i, ['check'])
  await d.ok(['turn', 'Larger']); await d.ok(['no-issues']); await d.no(/no comment "x".*k3f9/i, ['answer', 'x', 'Done']); await d.no(/what was done/, ['answer', 'k3f9']); await d.ok(['answer', 'k3f9', 'It fills the page now.'])
  assert.deepEqual(d.saved().answers, { 'rides-end-anywhere.k3f9': { text: 'It fills the page now.', turn: 'larger', at: early } }); await d.ok(['check']); assert.match(await d.ok(['comments']), /no comment/i); assert.match(await d.ok(['comments', 'k3f9']), /It fills the page now/)
  // The reader changed it while the agent answered what it said before.
  d.said('k3f9', 'Larger, but not so much', { part: 'bill' }, late); await d.no(/not so much/, ['check']); await d.ok(['answer', 'k3f9', 'Half as large.']); await d.ok(['check'])
})
test('comments from an artifact are taken in as choices are, and what is neither is refused', async t => {
  const d = await bill(t); await d.ok(['issue', 'Slow photo']); const id = 'rides-end-anywhere.', got = l => fs.writeFileSync(path.join(d.cwd, 'got.txt'), l.map(x => JSON.stringify(x)).join('\n'))
  got([{ id: id + 'slow-photo', data: { choice: 'no', at: early } }, { id: id + 'k3f9', data: { text: 'Larger', on: { part: 'bill' }, at: late } }]); assert.match(await d.ok(['take', 'got.txt']), /1 choice.*1 comment/i); assert.match(await d.ok(['comments']), /Larger/); assert.match(await d.ok(['show']), /Don’t fix/)
  got([{ id: id + 'k3f9', data: { text: 'Older', on: {}, at: early } }]); await d.ok(['take', 'got.txt']); assert.match(await d.ok(['comments']), /Larger/)
  got([{ id: id + 'k3f9', data: { turn: 'x', at: late } }]); await d.no(/neither a choice nor a comment/, ['take', 'got.txt']); got([{ id: id + 'z', data: { text: 'x'.repeat(9000), on: {}, at: late } }]); await d.no(/not a comment/, ['take', 'got.txt'])
})

// ---- The local server
const served = async (t, d) => {
  const p = spawn(bin, ['serve', '--port', '0'], { cwd: d.cwd, env: { ...process.env, LIVING_SUMMARY_HOME: d.home } }); t.after(() => p.kill())
  const url = await new Promise(r => { let o = ''; p.stdout.on('data', x => { o += x; const m = o.match(/http:\S+/); if (m) r(m[0]) }) }), { port } = new URL(url)
  const put = (file, body, headers = {}) => new Promise((r, no) => { const q = http.request({ port, host: '127.0.0.1', path: '/rides-end-anywhere/' + file, method: 'PUT', headers: { 'content-type': 'application/json', ...headers } }, a => { a.resume(); a.on('end', () => r(a.statusCode)) }); q.on('error', no); q.end(typeof body === 'string' ? body : JSON.stringify(body)) })
  return { url, port, put, stop: () => p.kill(), state: async () => (await fetch(url + 'comments.json')).json() }
}
// "listen", in the background as an agent runs it.
const listens = (t, d, port) => { let out = ''; const p = spawn(bin, ['listen', '--port', port], { cwd: d.cwd, env: { ...process.env, LIVING_SUMMARY_HOME: d.home } }), over = new Promise(r => p.once('close', code => r({ code, out }))); for (const s of [p.stdout, p.stderr]) s.on('data', x => { out += x }); t.after(() => p.kill()); return { p, over } }
test('the server saves a comment, the latest counts, and refuses what is not one', async t => {
  const d = await bill(t), s = await served(t, d), id = 'rides-end-anywhere.k3f9', one = { id, text: 'Larger', on: { ...photo(d.img), live: { width: 390 } }, at: late }, saved = () => json(d.file)
  assert.equal(await s.put('comments.json', one), 200); assert.deepEqual(saved(), { [id]: { text: 'Larger', on: one.on, at: late } }); assert.equal(await s.put('comments.json', { ...one, text: 'Older', at: early }), 200); assert.equal(saved()[id].text, 'Larger')
  const on = o => ({ ...one, on: o }), bad = [{ ...one, id: '../x' }, { ...one, id: '__proto__' }, { ...one, text: 7 }, { ...one, text: ' ' }, { ...one, text: 'x'.repeat(2001) }, { ...one, at: 'soon' }, on(null), on([]), on('x'), on({ part: 7 }), on({ draw: -1 }), on({ box: [1, 2, 3] }), on({ box: [1, 2, 3, 400] }), on({ box: ['1', 2, 3, 4] }), on({ img: '../../x.jpg' }), on({ img: 'msl:x.jpg' }), on({ live: 'x'.repeat(5000) }), 'no', 'x'.repeat(20000)]
  for (const b of bad) assert.equal(await s.put('comments.json', b), 400, JSON.stringify(b).slice(0, 120))
  for (const h of [{ origin: 'https://example.com' }, { host: 'example.com' }, { 'content-type': 'text/plain' }]) for (const f of ['comments.json', 'sent.json']) assert.equal(await s.put(f, one, h), 403)
  assert.equal(saved()[id].text, 'Larger'); assert.equal(await s.put('comments.json', { ...one, text: null, on: {}, at: '2026-01-03T10:00:00.000Z' }), 200); assert.match(await d.ok(['comments']), /no comment/i)
})
test('listening ends when the reader sends, and the page knows whether somebody listens now', async t => {
  const d = await bill(t), s = await served(t, d); d.said('k3f9', 'Larger, please', { part: 'bill' }); assert.equal((await s.state()).listening, false)
  // One that was killed does not listen any more.
  const dead = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); dead.p.kill('SIGKILL'); await becomes(async () => (await s.state()).listening, false)
  const l = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); assert.equal(await s.put('sent.json', {}), 200); const { code, out } = await l.over; assert.equal(code, 0, out); assert.match(out, /k3f9\s+Larger, please/)
  const after = await s.state(); assert.equal(after.listening, false); assert.ok(after.read >= after.sent && after.sent > early)
  // Sent while nobody listened: the next one ends at once.
  await s.put('sent.json', {}); assert.match((await listens(t, d, s.port).over).out, /Larger, please/); const again = listens(t, d, s.port); await becomes(async () => (await s.state()).listening, true); s.stop(); const end = await again.over; assert.equal(end.code, 1); assert.match(end.out, /stopped.*serve/i)
})
test('listening needs the local server, and says so in one line', async t => {
  const d = await bill(t), r = await d.run(['listen', '--port', '1']); assert.equal(r.code, 1); assert.match(r.err, /serve/); assert.equal(r.err.trim().split('\n').length, 1)
})
