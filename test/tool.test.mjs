// The command, as an agent runs it: in throwaway repositories, with a home of its own.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openBrowser } from './open.mjs'
import { findBrowser } from '../skills/living-summary/src/browser.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
import { desk, git, start, temp } from './desk.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
const begin = async (d, title = 'Rides end anywhere') => d.ok(['start', title, '--turn', 'Return', '--asked', 'End a ride anywhere.'])
const table = (...rows) => ({ id: 'where', kind: 'tested', title: 'Where it was seen to work', attachments: [{ type: 'table', cols: ['Web', 'Phone'], rows }] })
const png = (file, ...args) => magick(['-size', '360x640', 'xc:#f1f3f6', '-fill', '#112233', ...args, file])

test('a summary belongs to its repository and branch, also from another worktree', async t => {
  const d = desk(t); await d.no(/no summary.*start/i, ['show']); await begin(d)
  const s = d.saved(); assert.equal(s.title, 'Rides end anywhere'); assert.equal(s.details.Asked, 'End a ride anywhere.'); assert.deepEqual(s.turns, [{ id: 'return', name: 'Return', at: s.turns[0].at, added: 0 }]); assert.deepEqual(s.branches, ['ride'])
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
  const out = await d.ok(['turn', 'Photo']); assert.match(out, /To fix first[\s\S]*old-locks-never-answer/); assert.match(out, /decide[\s\S]*odd-font/i); assert.equal(d.saved().turns.length, 2)
})
test('a part is drawn by its data, gets the turn, and a later change marks only what differs', async t => {
  const d = desk(t); await begin(d); const out = await d.ok(['add'], table({ name: 'End a ride', cells: ['yes', { v: '-', why: 'skipped' }] }, { name: 'Pay', cells: ['yes', 'no'] })); assert.match(out, /where/); assert.ok(out.length < 400, out)
  assert.deepEqual(d.saved().parts[0].turns, ['return']); await d.ok(['turn', 'Phone'])
  await d.ok(['add'], table({ name: 'End a ride', cells: ['yes', 'yes'] }, { name: 'Pay', cells: ['yes', 'no'] }, { name: 'Lock', cells: ['no', 'yes'] }))
  const [p] = d.saved().parts, r = p.attachments[0].rows; assert.deepEqual(p.turns, ['return', 'phone'])
  assert.deepEqual(r[0].cells, ['yes', { v: 'yes', turns: ['phone'] }]); assert.deepEqual(r[1], { name: 'Pay', cells: ['yes', 'no'] }); assert.deepEqual(r[2].turns, ['phone'])
  await d.ok(['add'], { id: 'where', title: 'Tried in two places' }); assert.equal(d.saved().parts.length, 1); assert.equal(d.saved().parts[0].title, 'Tried in two places'); assert.equal(d.saved().parts[0].attachments[0].rows.length, 3)
  await d.ok(['remove', 'where']); assert.equal(d.saved().parts.length, 0); await d.no(/no part or issue "where"/, ['remove', 'where'])
})
test('a mistake is one line that names it, and nothing is saved', async t => {
  const d = desk(t); await begin(d); const was = JSON.stringify(d.saved())
  await d.no(/kind "odd"/, ['add'], { kind: 'odd', title: 'X' }); await d.no(/No attachment "pie"/, ['add'], { kind: 'new', title: 'X', attachments: [{ type: 'pie' }] }); await d.no(/title/, ['add'], { kind: 'new' }); await d.no(/JSON/, ['add'], '{"kind"')
  await d.no(/unknown command "ad"/i, ['ad']); await d.no(/unknown.*"--txt"/i, ['issue', 'X', '--txt', 'y']); await d.no(/table.*rows|rows/i, ['add'], { kind: 'new', title: 'X', attachments: [{ type: 'table', cols: ['a'] }] })
  assert.equal(JSON.stringify(d.saved()), was)
})
test('pictures are given by path: a pair is compared, circled and measured, and the rest of a flow is copied', async t => {
  const d = desk(t); await begin(d); const f = n => path.join(d.cwd, n); png(f('a.png'), '-draw', 'rectangle 20,20 200,60'); png(f('b.png'), '-draw', 'rectangle 20,20 200,60', '-draw', 'rectangle 20,300 200,340')
  await d.ok(['add'], { kind: 'changed', title: 'Photo added to the bill', attachments: [{ type: 'pair', what: 'Photo added', page: 'to the bill', before: 'a.png', now: 'b.png' }, { type: 'flow', steps: [{ img: 'a.png', cap: 'Bill' }, { img: 'b.png', cap: 'Photo' }] }] })
  const [pair, flow] = d.saved().parts[0].attachments; assert.deepEqual(pair.size, [360, 640]); assert.ok(pair.share > 0 && pair.share < .2); assert.equal(pair.circles.now.length, 1); assert.equal(pair.circles.before.length, 0); assert.deepEqual(flow.size, [360, 640])
  for (const i of [pair.before, pair.now, pair.diff, ...flow.steps.map(s => s.img)]) assert.ok(fs.existsSync(path.join(d.dir(), 'img', i)), i)
  assert.equal(pair.now, flow.steps[1].img); await d.no(/nope\.png/, ['add'], { kind: 'new', title: 'X', attachments: [{ type: 'flow', steps: [{ img: 'nope.png', cap: 'X' }] }] })
  const part = JSON.parse(await d.ok(['show', 'photo-added-to-the-bill'])); part.text = 'As it was asked.'; await d.ok(['add'], part); assert.deepEqual(d.saved().parts[0].attachments[0], pair)
})
test('data that was drawn once is known: by name, with the rest of its fields, and what was removed is forgotten', async t => {
  const d = desk(t); await begin(d); const draw = types => ({ kind: 'changed', title: 'Data ' + JSON.stringify(types).length, attachments: [{ type: 'relations', types }] })
  const out = await d.ok(['add'], draw([{ id: 'Ride', fields: [{ name: 'id', type: 'ID' }, { name: 'station', type: 'Station', to: 'Station', change: 'gone' }, { name: 'rider', type: 'User', to: 'User' }, { name: 'price', was: 'Int', type: 'Float' }] }, { id: 'User', fields: [{ name: 'email', type: 'String' }] }])); assert.ok(out)
  const first = d.saved().parts[0].attachments[0].types; assert.ok(first.every(x => x.at?.length === 2)); assert.notDeepEqual(first[0].at, first[1].at)
  await d.ok(['add'], draw(['User', { id: 'Ride', rest: true, fields: [{ name: 'photo', type: 'Url', change: 'new' }] }]))
  const [user, ride] = d.saved().parts[1].attachments[0].types; assert.equal(user.context, true); assert.deepEqual(user.fields, [{ name: 'email', type: 'String' }])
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
  const d = desk(t), all = await d.ok(['attachments']); for (const n of ['pair', 'cost', 'lanes']) assert.match(all, new RegExp('^' + n + ':', 'm')); assert.match(all, /cost:.*Always/)
  const one = await d.ok(['attachments', 'flow']); assert.ok(one.length < 1500, one.length); assert.match(one, /"steps"/); assert.doesNotMatch(one, /data:image/)
})
test('a pull request waits until the last turn says what is left, and each issue is handled', async t => {
  const d = desk(t); await begin(d); await d.no(/"Return" says nothing about issues/, ['check']); await d.ok(['no-issues']); assert.match(await d.ok(['check']), /tested/i)
  await d.ok(['issue', 'Slow photo', '--text', 'It takes a minute.']); await d.no(/To decide[\s\S]*Slow photo/, ['check']); await d.no(/no-issues/, ['no-issues'])
  await d.no(/said/, ['choose', 'slow-photo', 'later']); await d.no(/next, later, no/, ['choose', 'slow-photo', 'maybe', '--said', 'x']); await d.ok(['choose', 'slow-photo', 'next', '--said', 'fix it']); await d.no(/To fix first[\s\S]*Slow photo/, ['check'])
  await d.ok(['turn', 'Faster']); await d.no(/"Faster" says nothing/, ['check']); await d.ok(['fixed', 'slow-photo']); assert.equal(d.saved().issues[0].fixed, 'faster'); await d.ok(['check']); await d.no(/no issue or question "slow"/, ['fixed', 'slow'])
})
test('the issue list is no notebook: each time one is added, the tool says what is none, and how to take it back', async t => {
  const d = desk(t); await begin(d); await d.no(/"no-issues"[\s\S]*Never for a note or a todo/, ['check'])
  assert.match(await d.ok(['issue', 'Tidy the tests']), /a todo of your own[\s\S]*remove tidy-the-tests/); await d.ok(['remove', 'tidy-the-tests']); assert.deepEqual(d.saved().issues, []); await d.ok(['no-issues']); await d.ok(['check'])
  await d.ok(['turn', 'Photo']); const old = await d.ok(['issue', 'Slow photo', '--turn', 'return']); assert.match(old, /are no issues/); assert.doesNotMatch(old, /remove/, 'one of an earlier turn cannot be removed')
  assert.doesNotMatch(await d.ok(['question', 'Should a ride end without a photo?', '--text', 'Some phones have no camera.']), /todo/); assert.match(await d.ok(['turn', 'Bill']), /Not decided by the reader[\s\S]*fixed <issue>[\s\S]*Slow photo/)
})
test('a bugfix gets no part of its own: a new changed part beside others of its feature is asked about, and where it goes is named', async t => {
  const d = desk(t), ASKS = /Is it a bugfix\?/, part = (id, kind, tags, more) => ({ id, kind, title: `Part ${id}`, ...(tags && { tags }), ...more }); await begin(d)
  assert.doesNotMatch(await d.ok(['add'], part('first', 'changed', ['Rides'])), ASKS, 'there is no other to put it into'); assert.doesNotMatch(await d.ok(['add'], [part('bill', 'new', ['Paying']), part('seen', 'tested', ['Rides'])]), ASKS)
  await d.ok(['turn', 'Fix']); const out = await d.ok(['add'], part('lock', 'changed', ['@App', 'Rides'])); assert.match(out, ASKS); assert.match(out, /- lock: into first\n/)
  assert.doesNotMatch(await d.ok(['add'], { id: 'lock', text: 'More.' }), ASKS, 'not again for one that is there'); await d.ok(['remove', 'lock']); assert.doesNotMatch(await d.ok(['add'], { id: 'first', text: 'The lock closes again.' }), ASKS); assert.deepEqual(d.saved().parts.find(p => p.id === 'first').turns, ['return', 'fix'])
  assert.match(await d.ok(['add'], part('loose', 'changed')), /- loose: into first, bill\n/, 'tied to no feature, it may belong to any'); assert.doesNotMatch(await d.ok(['add'], part('place', 'new', ['Rides'])), ASKS)
  // What has not landed stands by itself in a shared summary, and is asked about when it has.
  assert.doesNotMatch(await d.ok(['add'], part('waits', 'changed', ['Paying'], { text: 'Not in the project yet. The price is right.' })), ASKS); assert.match(await d.ok(['add'], { id: 'waits', text: 'The price is right.' }), /- waits: into bill\n/)
  await d.ok(['issue', 'Slow photo']); assert.match(await d.ok(['fixed', 'slow-photo']), /not in a new one/)
})
test('fixes are suggested on an issue with what they cost, and the one that is accepted is given to the agent in full', async t => {
  const d = desk(t), give = (choice, fix, at) => { const f = path.join(d.cwd, 'got.txt'); fs.writeFileSync(f, JSON.stringify({ id: 'rides-end-anywhere.slow-photo', data: { choice, at, ...(fix && { fix }) } })); return d.ok(['take', 'got.txt']) }
  await begin(d); await d.ok(['issue', 'Slow photo']); await d.ok(['turn', 'Later']); await d.no(/costs or risks/, ['suggest', 'slow-photo', 'Send it smaller']); await d.no(/what to do/, ['suggest', 'slow-photo']); await d.no(/no issue or question "x"/, ['suggest', 'x', 'Y', '--text', 'z'])
  await d.ok(['suggest', 'slow-photo', 'Send it smaller', '--text', 'A tenth of the time, and less sharp.']); await d.ok(['suggest', 'slow-photo', 'Send it afterwards', '--text', 'The rider waits for nothing.']); await d.no(/suggested already/, ['suggest', 'slow-photo', 'send it smaller', '--text', 'x'])
  assert.deepEqual(d.saved().issues[0].turns, ['return', 'later'], 'it is new to the reader'); assert.match(await d.ok(['show']), /not decided, suggested: send-it-smaller, send-it-afterwards/)
  await d.no(/goes with next/, ['choose', 'slow-photo', 'later', '--fix', 'send-it-smaller', '--said', 'x']); await d.no(/no suggested fix "x".*send-it-smaller/, ['choose', 'slow-photo', 'next', '--fix', 'x', '--said', 'x']); await d.ok(['choose', 'slow-photo', 'next', '--fix', 'send-it-smaller', '--said', 'the first'])
  await d.no(/To fix first[\s\S]*Slow photo \(slow-photo\)\n.*accepted this fix.*Send it smaller \(send-it-smaller\)\. A tenth of the time/, ['check']); await d.no(/accepted this/, ['suggest', 'slow-photo', '--withdraw', 'send-it-smaller'])
  // One that was withdrawn keeps its id, and is asked about when it was accepted meanwhile.
  await d.ok(['suggest', 'slow-photo', '--withdraw', 'send-it-afterwards']); assert.match(await d.ok(['suggest', 'slow-photo', 'Send it afterwards', '--text', 'In another way.']), /send-it-afterwards-2/); await give('next', 'send-it-afterwards', '2099-01-01T00:00:00.000Z'); assert.match(await d.ok(['turn', 'More']), /which you withdrew\. Ask them[\s\S]*The rider waits for nothing/)
  await give('next', 'nobody-knows', '2099-01-02T00:00:00.000Z'); await d.no(/not known here: nobody-knows/, ['check']); await give('no', '', '2099-01-03T00:00:00.000Z'); await d.no(/left as it is/, ['suggest', 'slow-photo', 'Y', '--text', 'z'])
  await d.ok(['fixed', 'slow-photo']); await d.no(/is fixed/, ['suggest', 'slow-photo', 'Y', '--text', 'z']); await d.ok(['question', 'Which?', '--text', 'This or that.']); await d.no(/is a question/, ['suggest', 'which', 'Y', '--text', 'z'])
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
  await d.ok(['photograph', 'shots', ...['bill', 'map'].map(n => 'file://' + path.join(deep, n + '.html'))]); assert.deepEqual(fs.readdirSync(path.join(d.cwd, 'shots')).sort(), ['bill.png', 'map.png'])
})
test('the same pages in a folder from before and in one from now get the same names', async t => {
  const d = desk(t), at = (n, ...l) => l.map(f => 'file://' + path.join(d.cwd, n, f)); for (const n of ['before', 'now']) { fs.mkdirSync(path.join(d.cwd, n, 'bikes'), { recursive: true }); for (const f of ['index.html', 'bikes/index.html']) fs.writeFileSync(path.join(d.cwd, n, f), '<title>x</title><h1>' + n) }
  await d.ok(['photograph', 'one', ...at('before', 'index.html', 'bikes/index.html')]); await d.ok(['photograph', 'two', ...at('now', 'index.html', 'bikes/index.html')]); assert.deepEqual(fs.readdirSync(path.join(d.cwd, 'one')).sort(), ['bikes-index.png', 'index.png']); assert.match(await d.ok(['compare', 'one', 'two']), /2 of 2 differ/)
})
test('a pair that goes on from another one says that the other shows an old screen', async t => {
  const d = desk(t); await begin(d); const pic = (n, c) => magick(['-size', '40x80', 'xc:' + c, path.join(d.cwd, n + '.png')]); pic('a', 'red'); pic('b', 'green'); pic('c', 'blue')
  const pair = (id, before, now) => ({ id, kind: 'changed', title: id, attachments: [{ type: 'pair', what: id, page: 'on the bill', before: before + '.png', now: now + '.png' }] })
  assert.doesNotMatch(await d.ok(['add'], pair('first', 'a', 'b')), /old screen/); await d.ok(['turn', 'Later']); assert.match(await d.ok(['add'], pair('second', 'b', 'c')), /first.*old screen/s)
  await d.ok(['remove', 'second']); assert.doesNotMatch(await d.ok(['add'], pair('first', 'a', 'c')), /old screen/)
})
test('the page for the chat is a picture of what is new, and a page can be photographed', async t => {
  const d = desk(t); await begin(d); await d.ok(['add'], { kind: 'new', title: 'A ride ends anywhere', text: 'With a photo.' }); const file = (await d.ok(['picture'])).trim().split('\n').at(-1)
  const size = f => String(magick(['identify', '-format', '%w %h', f])).split(' ').map(Number), [w, h] = size(file); assert.equal(w, 1520); assert.ok(h > 200 && h < 1400, h)
  await d.ok(['turn', 'Photo']); await d.ok(['add'], table({ name: 'Pay', cells: ['yes', 'no'] })); await d.ok(['photograph', 'shots', 'data:text/html,<title>Hi</title><body style="margin:0;height:1200px">Hi', '--width', '400']); const [one] = fs.readdirSync(path.join(d.cwd, 'shots')); assert.deepEqual(size(path.join(d.cwd, 'shots', one)), [800, 2400])
})
test('a picture for the chat is seen without scrolling: the first change whole, a line for each of the others, and how many issues are left', async t => {
  const d = desk(t); await begin(d); const tall = n => ({ kind: 'changed', title: 'Change ' + n, attachments: [{ type: 'table', cols: ['Web'], rows: Array.from({ length: 9 }, (_, i) => ({ name: 'Row ' + i, cells: ['yes'] })) }] })
  const look = async () => { const f = (await d.ok(['picture'])).match(/(\/|[A-Z]:\\)\S+\.png/)[0]; return String(magick(['identify', '-format', '%w %h', f])).split(' ').map(Number) }
  await d.ok(['add'], [1, 2, 3, 4, 5, 6].map(tall)); for (const n of ['One', 'Two', 'Three', 'Four']) await d.ok(['issue', n + ' is slow']); const [w, h] = await look(); assert.equal(w, 1520); assert.ok(h > 1200 && h <= 2000, String(h))
  await d.ok(['add'], Array.from({ length: 30 }, (_, i) => tall(i + 10))); assert.ok((await look())[1] <= 2000)
  const s = d.saved(), b = await openBrowser(); t.after(() => b.close()); const p = await b.newPage(); await p.setViewport({ width: 760, height: 844 }); await p.setContent(page({ summaries: [{ ...s, parts: s.parts.slice(0, 6) }], picture: true })); await p.evaluate(() => document.fonts.ready.then(() => new Promise(r => setTimeout(r, 100))))
  const seen = await p.evaluate(() => { const on = e => e.checkVisibility(); return { whole: [...document.querySelectorAll('.part h2')].filter(on).map(e => e.firstChild.data), lines: [...document.querySelectorAll('.rest li')].filter(on).map(e => e.innerText.replace(/\s+/g, ' ').trim()), buttons: [...document.querySelectorAll('button')].filter(on).filter(e => !e.matches('.shot')).length } })
  assert.equal(seen.whole[0], 'Change 1'); assert.equal(seen.whole.length + seen.lines.length, 7); assert.match(seen.lines[0], /Change \d Changed/); assert.equal(seen.lines.at(-1), '4 issues to decide'); assert.equal(seen.buttons, 0)
})
test('an issue is changed by its id or its title, never doubled, and one written by mistake is taken away in the same turn only', async t => {
  const d = desk(t); await begin(d); await d.ok(['issue', 'Slow photo', '--text', 'Five seconds']); await d.no(/already.*slow-photo.*--change/s, ['issue', 'Slow photo']); assert.equal(d.saved().issues.length, 1)
  await d.ok(['issue', 'Photo takes five seconds', '--change', 'slow-photo', '--text', 'On a slow line']); assert.deepEqual(d.saved().issues.map(i => [i.id, i.title, i.text]), [['slow-photo', 'Photo takes five seconds', 'On a slow line']])
  await d.ok(['issue', 'By mistake']); await d.ok(['remove', 'by-mistake']); assert.equal(d.saved().issues.length, 1); await d.no(/no part or issue "x"/, ['remove', 'x'])
  await d.ok(['choose', 'slow-photo', 'next', '--said', 'fix it']); await d.no(/reader/, ['remove', 'slow-photo']); await d.ok(['choose', 'slow-photo', 'none', '--said', 'wait']); await d.ok(['turn', 'Later']); await d.no(/fixed/, ['remove', 'slow-photo']); assert.equal(d.saved().issues.length, 1)
})
test('the page is served from the data, saves what is chosen, and remembers what was new until something newer comes', async t => {
  const d = desk(t); await begin(d); await d.ok(['add'], { kind: 'new', title: 'A ride ends anywhere' }); await d.ok(['issue', 'Slow photo'])
  const p = start(t, ['serve', '--port', '0'], { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home } })
  let said = ''; const url = await new Promise(r => { let o = ''; p.stdout.on('data', x => { o += x; said = o; const m = o.match(/http:\S+/); if (m) r(m[0]) }) }); assert.match(url, /\/rides-end-anywhere\/$/); assert.match(said, /a tab of its own, or in the tab that has it already.*everything else in other tabs/, 'the agent is told not to put another page over the summary')
  const get = async u => (await fetch(new URL(u, url))).text(), put = (u, b) => fetch(new URL(u, url), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.status), fresh = async () => (await get('')).match(/data-list="new">(.*?)<\/ul>/s)[1].match(/data-turn="[^"]+/g)?.map(x => x.slice(11)) ?? []
  assert.match(await get(''), /A ride ends anywhere/); assert.equal(await put('choices.json', { id: 'rides-end-anywhere.slow-photo', choice: 'later', at: '2026-01-01T10:00:00.000Z' }), 200); assert.match(await get(''), /data-choice="later"/); await d.ok(['check'])
  const see = turn => put('seen.json', { id: 'rides-end-anywhere', turn }); assert.deepEqual(await fresh(), ['return']); assert.equal(await see('return'), 200); assert.deepEqual(await fresh(), ['return'])
  await d.ok(['turn', 'Photo']); assert.deepEqual(await fresh(), ['photo']); await see('photo'); await see('photo'); assert.deepEqual(await fresh(), ['photo']); await d.ok(['turn', 'More']); await d.ok(['turn', 'Even more']); assert.deepEqual(await fresh(), ['even-more', 'more'])
  const b = await openBrowser(); t.after(() => b.close()); const v = await b.newPage(); await v.goto(url); await new Promise(r => setTimeout(r, 5500)); assert.equal(JSON.parse(fs.readFileSync(path.join(d.dir(), 'seen.json'), 'utf8'))['rides-end-anywhere'].turn, 'photo', 'a page that is only opened, as an agent does, is not seen'); await v.mouse.move(200, 300); await v.mouse.move(220, 320); const look = () => JSON.parse(fs.readFileSync(path.join(d.dir(), 'seen.json'), 'utf8'))['rides-end-anywhere'].turn, end = Date.now() + 9000; assert.equal(look(), 'photo'); while (look() !== 'even-more' && Date.now() < end) await new Promise(r => setTimeout(r, 200)); assert.equal(look(), 'even-more'); assert.deepEqual(await fresh(), ['even-more', 'more'])
  assert.equal(await see('nope'), 400); assert.equal((await fetch(new URL('/%2e%2e/%2e%2e/etc/passwd', url))).status, 404); assert.equal((await fetch(new URL('/%', url))).status, 400); assert.match(await get('/'), /Rides end anywhere/); assert.match(await get('/attachments/'), /Which attachment to use when/)
})
test('the server goes on with the new version when the tool is changed, at the same address, and is gone when it is stopped', async t => {
  const d = desk(t); await begin(d); await d.ok(['issue', 'Slow photo']); const own = temp(t, 'ls-tool-'), root = fileURLToPath(new URL('../skills/living-summary', import.meta.url)); fs.cpSync(root, own, { recursive: true })
  let said = ''; const p = start(t, ['serve', '--port', '0'], { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home }, tool: own }); p.stderr.on('data', x => { said += x })
  const url = await new Promise(r => { let o = ''; p.stdout.on('data', x => { o += x; const m = o.match(/http:\S+/); if (m) r(m[0]) }) }), get = () => fetch(url).then(r => r.text(), () => ''), soon = async (re, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (re.test(await get())) return; await new Promise(r => setTimeout(r, 100)) } assert.fail(`no ${re} in time. ${said}`) }
  await soon(/Issues found/); const l = start(t, ['listen', '--port', new URL(url).port], { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home } }), over = new Promise(r => l.once('close', r)); let ended = false; over.then(() => { ended = true })
  const file = path.join(own, 'src/issues.mjs'), was = fs.readFileSync(file, 'utf8'); fs.writeFileSync(file, was.replace('Issues found', 'What is left')); await soon(/What is left/); assert.equal(ended, false, 'who listens goes on listening')
  // Half a change is not served, and the next one is.
  fs.writeFileSync(file, was + '\n}'); await new Promise(r => setTimeout(r, 1500)); fs.writeFileSync(file, was.replace('Issues found', 'Still left')); await soon(/Still left/)
  p.kill(); const end = Date.now() + 8000; while (await get() && Date.now() < end) await new Promise(r => setTimeout(r, 100)); assert.equal(await get(), '')
})
test('a reader who asks for more on an issue gets it first, and then chooses again', async t => {
  const d = desk(t); await begin(d); await d.ok(['issue', 'Slow photo']); await d.ok(['choose', 'slow-photo', 'explain', '--said', 'what is slow?']); assert.match(await d.ok(['show']), /slow-photo.*Explain more/); await d.no(/To explain[\s\S]*slow-photo/, ['check'])
  const out = await d.ok(['turn', 'Photo']); assert.match(out, /explain first[\s\S]*slow-photo/); assert.doesNotMatch(out, /Not decided/)
  // Other words for the title explain nothing.
  await d.ok(['issue', 'The photo is slow', '--change', 'slow-photo']); await d.no(/To explain/, ['check']); await d.ok(['issue', 'The photo is slow', '--change', 'slow-photo', '--text', 'It is sent twice.']); await d.ok(['no-issues'])
  assert.match(await d.ok(['show']), /slow-photo.*not decided/); await d.no(/To decide[\s\S]*slow-photo/, ['check']); assert.deepEqual(d.saved().issues[0].turns, ['return', 'photo'])
  await d.ok(['choose', 'slow-photo', 'explain', '--said', 'still not clear']); await d.no(/To explain/, ['check'])
})
test('a table is not saved until each place that was not tried says why, and one from before still opens', async t => {
  const d = desk(t); await begin(d); const table = cell => ({ id: 'tested', kind: 'tested', title: 'Where it was tried', attachments: [{ type: 'table', cols: ['Web', 'Phone'], rows: [{ name: 'Pay', cells: ['yes', cell] }] }] })
  await d.no(/"Pay, Phone"[\s\S]*why[\s\S]*skipped[\s\S]*blocked[\s\S]*tests[\s\S]*unknown/, ['add'], table('-')); assert.equal(d.saved().parts.length, 0)
  await d.ok(['add'], table({ v: '-', why: 'blocked', text: 'No phone here' })); const s = d.saved(); s.parts[0].attachments[0].rows[0].cells[1] = '-'; fs.writeFileSync(d.file(), JSON.stringify(s)); await d.ok(['add'], { id: 'tested', title: 'Where it was seen to work' })
})
test('a cell that changed in one turn, and is given again as it is in the next, stays as it is', async t => {
  const d = desk(t); await begin(d); const give = v => d.ok(['add'], { id: 'where', kind: 'tested', title: 'Where', attachments: [{ type: 'table', cols: ['Web'], rows: [{ name: 'Pay', cells: [v] }] }] }), cell = () => d.saved().parts[0].attachments[0].rows[0].cells[0]
  await give('yes'); await d.ok(['turn', 'Photo']); await give('no'); assert.deepEqual(cell(), { v: 'no', turns: ['photo'] }); await d.ok(['turn', 'Third']); await give('no'); assert.deepEqual(cell(), { v: 'no', turns: ['photo'] })
})

// ---- Questions to the reader
const ask = ['question', 'Should a ride end without a photo?', '--text', 'Now the rider is stuck when the camera fails. With yes they pay at once, with no they call support.']
test('a question is saved only with what the reader has to know to answer it, and asks for something to look at', async t => {
  const d = desk(t); await begin(d); await d.no(/context[\s\S]*--text/, ask.slice(0, 2)); await d.no(/ends with "\?"/, ['question', 'The photo', '--text', 'x']); assert.equal(d.saved().issues, undefined)
  assert.match(await d.ok(ask), /should-a-ride-end-without-a-photo[\s\S]*Nothing is attached/); const [q] = d.saved().issues; assert.equal(q.asks, true); assert.deepEqual(q.turns, ['return']); await d.no(/already such a question/, ask)
  fs.writeFileSync(path.join(d.cwd, 'way.json'), JSON.stringify({ type: 'table', cols: ['Web'], rows: [{ name: 'Pay', cells: ['yes'] }] })); assert.doesNotMatch(await d.ok(['question', 'Which price?', '--text', 'x', '--attach', 'way.json']), /Nothing is attached/)
  // It is not an issue: that has to be said by itself.
  await d.ok(['no-issues']); assert.match(await d.ok(['show']), /question should-a-ride-end-without-a-photo  \[not answered\]/)
})
test('a pull request waits for a question until it is answered, in the chat too, or skipped', async t => {
  const d = desk(t); await begin(d); await d.ok(['add'], table({ name: 'Pay', cells: ['yes', 'yes'] })); await d.ok(['no-issues']); await d.ok(['check']); await d.ok(ask); const id = 'should-a-ride-end-without-a-photo'
  assert.match((await d.run(['check'])).out, /To answer, by the reader[\s\S]*without a photo/); assert.match(await d.ok(['turn', 'Photo']), /Not answered by the reader[\s\S]*without a photo/); await d.ok(['no-issues'])
  await d.no(/words/, ['answered', id]); await d.no(/answered/, ['fixed', id]); await d.no(/skip, explain/, ['choose', id, 'next', '--said', 'x']); await d.ok(['issue', 'Slow photo']); await d.no(/next, later, no, explain/, ['choose', 'slow-photo', 'skip', '--said', 'x']); await d.ok(['choose', 'slow-photo', 'no', '--said', 'x'])
  await d.ok(['answered', id, '--said', 'Yes, let them go']); const q = d.saved().issues[0]; assert.equal(q.fixed, 'photo'); assert.equal(q.said, 'Yes, let them go'); await d.ok(['check'])
  await d.ok(['question', 'Which price?', '--text', 'x']); assert.equal((await d.run(['check'])).code, 1); await d.ok(['choose', 'which-price', 'skip', '--said', 'Not important']); await d.ok(['check'])
})
test('pictures are made with either version of ImageMagick, and without any the message says what is missing', async t => {
  // Folders with only the commands that are named, as a computer with that version has them.
  const real = Object.fromEntries(['magick', 'convert', 'identify', 'node', 'git', 'readlink', 'dirname', 'sh'].map(n => [n, (process.env.PATH || '').split(path.delimiter).flatMap(p => [path.join(p, n), path.join(p, n + '.exe')]).find(f => fs.existsSync(f))]))
  // Windows takes no links without more rights, so there it is the folders that these are in, and "convert" is another program.
  if (process.platform === 'win32') delete real.convert
  const only = names => { if (process.platform === 'win32') return [...new Set(names.filter(n => real[n] && !['sh', 'readlink', 'dirname'].includes(n)).map(n => path.dirname(real[n])))].join(path.delimiter); const dir = temp(t, 'ls-path-'); for (const n of names) if (real[n]) fs.symlinkSync(real[n], path.join(dir, n)); return dir }
  const needed = ['node', 'git', 'readlink', 'dirname', 'sh'], pair = { kind: 'changed', title: 'Bill', attachments: [{ type: 'pair', what: 'Photo added', page: 'to the bill', before: 'a.png', now: 'b.png' }] }
  const begun = async names => { const d = desk(t, { PATH: only([...needed, ...names]) }); await begin(d); for (const [n, ...more] of [['a'], ['b', '-draw', 'rectangle 20,300 200,340']]) png(path.join(d.cwd, n + '.png'), '-draw', 'rectangle 20,20 200,60', ...more); return d }
  const tried = [['magick'], ['convert', 'identify']].filter(l => l.every(n => real[n])); assert.ok(tried.length)
  for (const names of tried) { const d = await begun(names); await d.ok(['add'], pair); const [a] = d.saved().parts[0].attachments; assert.deepEqual(a.size, [360, 640]); assert.equal(a.circles.now.length, 1) }
  const d = await begun([]); await d.no(/ImageMagick.*"magick" nor "convert"/, ['add'], pair); assert.equal(d.saved().parts.length, 0)
})
test('a browser is found by its name, where the usual places have none', async t => {
  const dir = temp(t, 'ls-path-'); fs.writeFileSync(path.join(dir, 'google-chrome'), ''); const was = [process.env.PATH, process.env.BROWSER, fs.existsSync]
  t.after(() => { process.env.PATH = was[0]; if (was[1] !== undefined) process.env.BROWSER = was[1]; fs.existsSync = was[2] }); delete process.env.BROWSER; process.env.PATH = dir; fs.existsSync = f => f.startsWith(dir) && was[2](f)
  assert.equal(findBrowser(), path.join(dir, 'google-chrome')); process.env.PATH = temp(t, 'ls-none-'); assert.throws(findBrowser, /BROWSER/)
})
