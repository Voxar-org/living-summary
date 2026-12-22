// The command, as an agent runs it: in throwaway repositories, with a home of its own.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { openBrowser } from './open.mjs'
import { bin, desk, git, temp } from './desk.mjs'
const begin = async (d, title = 'Rides end anywhere') => d.ok(['start', title, '--turn', 'Return', '--asked', 'End a ride anywhere.'])
const table = (...rows) => ({ id: 'where', kind: 'tested', title: 'Where it was seen to work', draw: [{ type: 'table', cols: ['Web', 'Phone'], rows }] })
const png = (file, ...args) => execFileSync('magick', ['-size', '360x640', 'xc:#f1f3f6', '-fill', '#112233', ...args, file])

test('a summary belongs to its repository and branch, also from another worktree', async t => {
  const d = desk(t); await d.no(/no summary.*start/i, ['show']); await begin(d)
  const s = d.saved(); assert.equal(s.title, 'Rides end anywhere'); assert.equal(s.details.Asked, 'End a ride anywhere.'); assert.deepEqual(s.turns, [{ id: 'return', name: 'Return' }]); assert.deepEqual(s.branches, ['ride'])
  await d.no(/already.*Rides end anywhere/, ['start', 'Again', '--turn', 'X'])
  const other = path.join(temp(t, 'ls-tree-'), 'w'); git(d.cwd, 'worktree', 'add', '-q', '-b', 'pay', other)
  assert.notEqual((await d.run(['show'], null, other)).code, 0); await d.ok(['start', 'Paying', '--turn', 'Pay'], null, other)
  assert.match(await d.ok(['show']), /Rides end anywhere/); assert.match(await d.ok(['show'], null, other), /Paying/)
})
test('a turn has a name, not a number, and tells what the reader chose', async t => {
  const d = desk(t); await begin(d); for (const n of ['2', 'Turn 2', '#3', '']) await d.no(/name/, ['turn', n])
  await d.no(/already.*Return/, ['turn', 'Return'])
  await d.ok(['issue', 'Old locks never answer']); await d.ok(['issue', 'Slow photo']); await d.ok(['issue', 'Odd font'])
  await d.ok(['choose', 'old-locks-never-answer', 'next', '--said', 'fix that']); await d.ok(['choose', 'slow-photo', 'later', '--said', 'later'])
  const out = await d.ok(['turn', 'Photo']); assert.match(out, /Fix first[\s\S]*old-locks-never-answer/); assert.match(out, /decide[\s\S]*odd-font/i); assert.equal(d.saved().turns.length, 2)
})
test('a part is drawn by its data, gets the turn, and a later change marks only what differs', async t => {
  const d = desk(t); await begin(d); const out = await d.ok(['add'], table({ name: 'End a ride', cells: ['yes', '-'] }, { name: 'Pay', cells: ['yes', 'no'] })); assert.match(out, /where/); assert.ok(out.length < 400, out)
  assert.deepEqual(d.saved().parts[0].turns, ['return']); await d.ok(['turn', 'Phone'])
  await d.ok(['add'], table({ name: 'End a ride', cells: ['yes', 'yes'] }, { name: 'Pay', cells: ['yes', 'no'] }, { name: 'Lock', cells: ['no', 'yes'] }))
  const [p] = d.saved().parts, r = p.draw[0].rows; assert.deepEqual(p.turns, ['return', 'phone'])
  assert.deepEqual(r[0].cells, ['yes', { v: 'yes', turns: ['phone'] }]); assert.deepEqual(r[1], { name: 'Pay', cells: ['yes', 'no'] }); assert.deepEqual(r[2].turns, ['phone'])
  await d.ok(['add'], { id: 'where', title: 'Tried in two places' }); assert.equal(d.saved().parts.length, 1); assert.equal(d.saved().parts[0].title, 'Tried in two places'); assert.equal(d.saved().parts[0].draw[0].rows.length, 3)
  await d.ok(['remove', 'where']); assert.equal(d.saved().parts.length, 0); await d.no(/no part "where"/, ['remove', 'where'])
})
test('a mistake is one line that names it, and nothing is saved', async t => {
  const d = desk(t); await begin(d); const was = JSON.stringify(d.saved())
  await d.no(/kind "odd"/, ['add'], { kind: 'odd', title: 'X' }); await d.no(/No drawing "pie"/, ['add'], { kind: 'new', title: 'X', draw: [{ type: 'pie' }] }); await d.no(/title/, ['add'], { kind: 'new' }); await d.no(/JSON/, ['add'], '{"kind"')
  await d.no(/unknown command "ad"/i, ['ad']); await d.no(/unknown.*"--txt"/i, ['issue', 'X', '--txt', 'y']); await d.no(/table.*rows|rows/i, ['add'], { kind: 'new', title: 'X', draw: [{ type: 'table', cols: ['a'] }] })
  assert.equal(JSON.stringify(d.saved()), was)
})
test('pictures are given by path: a pair is compared, circled and measured, and the rest of a flow is copied', async t => {
  const d = desk(t); await begin(d); const f = n => path.join(d.cwd, n); png(f('a.png'), '-draw', 'rectangle 20,20 200,60'); png(f('b.png'), '-draw', 'rectangle 20,20 200,60', '-draw', 'rectangle 20,300 200,340')
  await d.ok(['add'], { kind: 'changed', title: 'Photo added to the bill', draw: [{ type: 'pair', what: 'Photo added', page: 'to the bill', before: 'a.png', now: 'b.png' }, { type: 'flow', steps: [{ img: 'a.png', cap: 'Bill' }, { img: 'b.png', cap: 'Photo' }] }] })
  const [pair, flow] = d.saved().parts[0].draw; assert.deepEqual(pair.size, [360, 640]); assert.ok(pair.share > 0 && pair.share < .2); assert.equal(pair.circles.now.length, 1); assert.equal(pair.circles.before.length, 0); assert.deepEqual(flow.size, [360, 640])
  for (const i of [pair.before, pair.now, pair.diff, ...flow.steps.map(s => s.img)]) assert.ok(fs.existsSync(path.join(d.dir(), 'img', i)), i)
  assert.equal(pair.now, flow.steps[1].img); await d.no(/nope\.png/, ['add'], { kind: 'new', title: 'X', draw: [{ type: 'flow', steps: [{ img: 'nope.png', cap: 'X' }] }] })
  const part = JSON.parse(await d.ok(['show', 'photo-added-to-the-bill'])); part.text = 'As it was asked.'; await d.ok(['add'], part); assert.deepEqual(d.saved().parts[0].draw[0], pair)
})
test('data that was drawn once is known: by name, with the rest of its fields, and what was removed is forgotten', async t => {
  const d = desk(t); await begin(d); const draw = types => ({ kind: 'changed', title: 'Data ' + JSON.stringify(types).length, draw: [{ type: 'relations', types }] })
  const out = await d.ok(['add'], draw([{ id: 'Ride', fields: [{ name: 'id', type: 'ID' }, { name: 'station', type: 'Station', to: 'Station', change: 'gone' }, { name: 'rider', type: 'User', to: 'User' }, { name: 'price', was: 'Int', type: 'Float' }] }, { id: 'User', fields: [{ name: 'email', type: 'String' }] }])); assert.ok(out)
  const first = d.saved().parts[0].draw[0].types; assert.ok(first.every(x => x.at?.length === 2)); assert.notDeepEqual(first[0].at, first[1].at)
  await d.ok(['add'], draw(['User', { id: 'Ride', rest: true, fields: [{ name: 'photo', type: 'Url', change: 'new' }] }]))
  const [user, ride] = d.saved().parts[1].draw[0].types; assert.equal(user.context, true); assert.deepEqual(user.fields, [{ name: 'email', type: 'String' }])
  assert.deepEqual(ride.fields.map(f => f.name), ['id', 'rider', 'price', 'photo']); assert.deepEqual(ride.fields[2], { name: 'price', type: 'Float' })
  assert.match(await d.ok(['add'], draw([{ id: 'User', fields: [{ name: 'email', type: 'String' }, { name: 'phone', type: 'String', change: 'new' }] }])), /Ride/); await d.no(/"Bike".*Ride, User/, ['add'], draw(['Bike']))
  assert.match(await d.ok(['data']), /Ride: id, rider → User, price, photo/); assert.match(await d.ok(['data', 'Ride']), /Float/)
})
test('finding and showing cost little: a line for each hit, an outline, and one part in full', async t => {
  const d = desk(t); await begin(d); await d.ok(['add'], [{ kind: 'new', title: 'A ride ends anywhere', text: 'With a photo.' }, table({ name: 'Lock over Bluetooth', cells: ['no', 'yes'] })]); await d.ok(['issue', 'Slow photo'])
  const hits = (await d.ok(['find', 'photo'])).trim().split('\n'); assert.equal(hits.length, 2); assert.ok(hits.every(h => h.startsWith('rides-end-anywhere/'))); assert.match(await d.ok(['find', 'bluetooth']), /where/); assert.match(await d.ok(['find', 'zebra']), /Nothing/); assert.match(await d.ok(['find']), /rides-end-anywhere/)
  const all = await d.ok(['show']); for (const w of ['a-ride-ends-anywhere', 'where', 'slow-photo', 'Return']) assert.match(all, new RegExp(w)); assert.ok(all.length < 700)
})
test('a drawing says when to use it, and one shows its data without the pictures', async t => {
  const d = desk(t), all = await d.ok(['drawings']); for (const n of ['pair', 'cost', 'lanes']) assert.match(all, new RegExp('^' + n + ':', 'm')); assert.match(all, /cost:.*Always/)
  const one = await d.ok(['drawings', 'flow']); assert.ok(one.length < 1500, one.length); assert.match(one, /"steps"/); assert.doesNotMatch(one, /data:image/)
})
test('a pull request waits until the last turn says what is left, and each issue is handled', async t => {
  const d = desk(t); await begin(d); await d.no(/"Return" says nothing about issues/, ['check']); await d.ok(['no-issues']); assert.match(await d.ok(['check']), /tested/i)
  await d.ok(['issue', 'Slow photo', '--text', 'It takes a minute.']); await d.no(/To decide[\s\S]*Slow photo/, ['check']); await d.no(/no-issues/, ['no-issues'])
  await d.no(/said/, ['choose', 'slow-photo', 'later']); await d.no(/next, later, no/, ['choose', 'slow-photo', 'maybe', '--said', 'x']); await d.ok(['choose', 'slow-photo', 'next', '--said', 'fix it']); await d.no(/To fix first[\s\S]*Slow photo/, ['check'])
  await d.ok(['turn', 'Faster']); await d.no(/"Faster" says nothing/, ['check']); await d.ok(['fixed', 'slow-photo']); assert.equal(d.saved().issues[0].fixed, 'faster'); await d.ok(['check']); await d.no(/no issue "slow"/, ['fixed', 'slow'])
})
test('what is for later comes back when the next task starts in the same project', async t => {
  const d = desk(t); await begin(d); await d.ok(['issue', 'Slow photo']); await d.ok(['choose', 'slow-photo', 'later', '--said', 'later']); assert.match(await d.ok(['check']), /Remind[\s\S]*Slow photo/)
  git(d.cwd, 'checkout', '-q', '-b', 'next'); assert.match(await d.ok(['start', 'Next', '--turn', 'One thing']), /later[\s\S]*Slow photo/i)
})
test('choices that cannot be read stop a pull request', async t => {
  const d = desk(t); await begin(d); await d.ok(['no-issues']); fs.writeFileSync(path.join(d.dir(), 'choices.json'), '{"rides'); await d.no(/choices\.json cannot be read/, ['check'])
})
test('choices from an artifact are taken in, the latest counts, and a turn reminds to read its comments', async t => {
  const d = desk(t); await begin(d); await d.ok(['issue', 'Slow photo']); await d.ok(['describe'], { artifact: 'https://example.com/a/1', details: { Done: 'Rides end.' } }); assert.equal(d.saved().details.Asked, 'End a ride anywhere.')
  const f = path.join(d.cwd, 'got.txt'); fs.writeFileSync(f, JSON.stringify({ id: 'rides-end-anywhere.slow-photo', data: { choice: 'no', at: '2099-01-01T00:00:00.000Z' } }) + '\n')
  await d.ok(['take', 'got.txt']); await d.ok(['check']); fs.writeFileSync(f, JSON.stringify({ id: 'rides-end-anywhere.slow-photo', data: { choice: 'next', at: '2098-01-01T00:00:00.000Z' } })); await d.ok(['take', 'got.txt']); await d.ok(['check']); assert.match(await d.ok(['turn', 'More']), /example\.com\/a\/1[\s\S]*comments/)
})
test('two folders of photographs are compared: the ones that differ first, and what is missing', async t => {
  const d = desk(t); for (const n of ['old', 'now']) fs.mkdirSync(path.join(d.cwd, n)); const f = (n, i) => path.join(d.cwd, n, i)
  for (const n of ['old', 'now']) png(f(n, 'same.png'), '-draw', 'rectangle 20,20 90,60'); png(f('old', 'bill.png')); png(f('now', 'bill.png'), '-draw', 'rectangle 20,20 90,60'); png(f('old', 'gone.png'))
  const out = await d.ok(['compare', 'old', 'now']); assert.match(out, /1 of 2 differ/); assert.match(out, /[\d.]+%\s+bill/); assert.match(out, /only in old: gone/i); assert.doesNotMatch(out, /% +same/)
})
test('photographs are named after the end of their address, and never two the same', async t => {
  const d = desk(t), deep = path.join(d.cwd, 'a', 'very', 'long', 'way', 'down', 'to', 'the', 'pages'); fs.mkdirSync(deep, { recursive: true }); for (const n of ['bill', 'map']) fs.writeFileSync(path.join(deep, n + '.html'), '<title>x</title>x')
  await d.ok(['photograph', 'shots', ...['bill', 'map'].map(n => 'file://' + path.join(deep, n + '.html'))]); assert.deepEqual(fs.readdirSync(path.join(d.cwd, 'shots')).sort(), ['pages-bill.png', 'pages-map.png'])
})
test('a pair that goes on from another one says that the other shows an old screen', async t => {
  const d = desk(t); await begin(d); const pic = (n, c) => execFileSync('magick', ['-size', '40x80', 'xc:' + c, path.join(d.cwd, n + '.png')]); pic('a', 'red'); pic('b', 'green'); pic('c', 'blue')
  const pair = (id, before, now) => ({ id, kind: 'changed', title: id, draw: [{ type: 'pair', what: id, page: 'on the bill', before: before + '.png', now: now + '.png' }] })
  assert.doesNotMatch(await d.ok(['add'], pair('first', 'a', 'b')), /old screen/); await d.ok(['turn', 'Later']); assert.match(await d.ok(['add'], pair('second', 'b', 'c')), /first.*old screen/s)
  await d.ok(['remove', 'second']); assert.doesNotMatch(await d.ok(['add'], pair('first', 'a', 'c')), /old screen/)
})
test('the page for the chat is a picture of what is new, and a page can be photographed', async t => {
  const d = desk(t); await begin(d); await d.ok(['add'], { kind: 'new', title: 'A ride ends anywhere', text: 'With a photo.' }); const file = (await d.ok(['picture'])).trim().split('\n').at(-1)
  const size = f => String(execFileSync('magick', ['identify', '-format', '%w %h', f])).split(' ').map(Number), [w, h] = size(file); assert.equal(w, 1520); assert.ok(h > 200 && h < 1400, h)
  await d.ok(['turn', 'Photo']); await d.ok(['add'], table({ name: 'Pay', cells: ['yes', 'no'] })); await d.ok(['photograph', 'shots', 'data:text/html,<title>Hi</title><body style="margin:0;height:1200px">Hi', '--width', '400']); const [one] = fs.readdirSync(path.join(d.cwd, 'shots')); assert.deepEqual(size(path.join(d.cwd, 'shots', one)), [800, 2400])
})
test('the page is served from the data, saves what is chosen, and remembers what was new until something newer comes', async t => {
  const d = desk(t); await begin(d); await d.ok(['add'], { kind: 'new', title: 'A ride ends anywhere' }); await d.ok(['issue', 'Slow photo'])
  const p = spawn(bin, ['serve', '--port', '0'], { cwd: d.cwd, env: { ...process.env, LIVING_SUMMARY_HOME: d.home } }); t.after(() => p.kill())
  const url = await new Promise(r => { let o = ''; p.stdout.on('data', x => { o += x; const m = o.match(/http:\S+/); if (m) r(m[0]) }) }); assert.match(url, /\/rides-end-anywhere\/$/)
  const get = async u => (await fetch(new URL(u, url))).text(), put = (u, b) => fetch(new URL(u, url), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.status), fresh = async () => (await get('')).match(/data-list="new">(.*?)<\/ul>/s)[1].match(/data-turn="[^"]+/g)?.map(x => x.slice(11)) ?? []
  assert.match(await get(''), /A ride ends anywhere/); assert.equal(await put('choices.json', { id: 'rides-end-anywhere.slow-photo', choice: 'later', at: '2026-01-01T10:00:00.000Z' }), 200); assert.match(await get(''), /data-choice="later"/); await d.ok(['check'])
  const see = turn => put('seen.json', { id: 'rides-end-anywhere', turn }); assert.deepEqual(await fresh(), ['return']); assert.equal(await see('return'), 200); assert.deepEqual(await fresh(), ['return'])
  await d.ok(['turn', 'Photo']); assert.deepEqual(await fresh(), ['photo']); await see('photo'); await see('photo'); assert.deepEqual(await fresh(), ['photo']); await d.ok(['turn', 'More']); await d.ok(['turn', 'Even more']); assert.deepEqual(await fresh(), ['even-more', 'more'])
  const b = await openBrowser(); t.after(() => b.close()); const v = await b.newPage(); await v.goto(url); await new Promise(r => setTimeout(r, 5500)); assert.equal(JSON.parse(fs.readFileSync(path.join(d.dir(), 'seen.json'), 'utf8'))['rides-end-anywhere'].turn, 'photo', 'a page that is only opened, as an agent does, is not seen'); await v.mouse.move(200, 300); await v.mouse.move(220, 320); const look = () => JSON.parse(fs.readFileSync(path.join(d.dir(), 'seen.json'), 'utf8'))['rides-end-anywhere'].turn, end = Date.now() + 9000; assert.equal(look(), 'photo'); while (look() !== 'even-more' && Date.now() < end) await new Promise(r => setTimeout(r, 200)); assert.equal(look(), 'even-more'); assert.deepEqual(await fresh(), ['even-more', 'more'])
  assert.equal(await see('nope'), 400); assert.equal((await fetch(new URL('/%2e%2e/%2e%2e/etc/passwd', url))).status, 404); assert.equal((await fetch(new URL('/%', url))).status, 400); assert.match(await get('/'), /Rides end anywhere/); assert.match(await get('/drawings/'), /Which drawing to use when/)
})
