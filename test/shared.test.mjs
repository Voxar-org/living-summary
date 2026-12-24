// One summary that many sessions write to, as the coordinator and the sessions of a project on claude.ai do.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { desk, git, temp } from './desk.mjs'
import { createHash } from 'node:crypto'
import { fold } from '../skills/living-summary/src/entries.mjs'
import { versions } from '../skills/living-summary/src/history.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), link = 'https://claude.ai/artifact/x', cloud = id => ({ CLAUDE_CODE_REMOTE: 'true', CLAUDE_CODE_PROJECTS_SESSION: '1', CLAUDE_CODE_REMOTE_SESSION_ID: id })
const id = (out, re = /Saved: (\S+)/) => out.match(re)[1], lists = out => out.split('\n').filter(l => l.startsWith('[{')).map(l => JSON.parse(l))
// The artifact on claude.ai: its database, which takes no document that is there already without its version, and its uploads.
function artifact(t) {
  const docs = new Map(), uploads = new Map(), a = {
    docs, uploads, entries: () => [...docs.values()].map(d => d.data).filter(e => e.changes), state: () => fold(a.entries()), text: () => JSON.stringify([...docs.values()]),
    down: () => { const f = path.join(temp(t, 'ls-down-'), 'got'); fs.writeFileSync(f, ['<untrusted-document-x>', ...[...docs].map(([id, d]) => JSON.stringify({ id, ...d })), '</untrusted-document-x>'].join('\n')); return f },
    write(ops) { if (!ops.every(o => (docs.get(o.path.split('/')[1])?.version) === o.ifVersion)) return false; for (const o of ops) docs.set(o.path.split('/')[1], { data: json(o.file_path), version: (o.ifVersion || 0) + 1 }); return true },
    upload: files => files.map(({ name, path: f }) => { const asset = 'upload-' + uploads.size; uploads.set(asset, fs.readFileSync(f)); return `${name}=${asset}` }),
  }; return a
}
const send = async (d, a, ...more) => { let out = await d.ok(['send', ...more]); if (out.includes('upload_asset')) { await d.ok(['uploaded', ...lists(out).flatMap(l => a.upload(l))]); out = await d.ok(['send', ...more]) } for (const l of lists(out)) assert.ok(a.write(l), 'refused'); if (lists(out).length) await d.ok(['sent']); return out }
const take = (d, a) => d.ok(['take', a.down()])
// A coordinator that began it, and two sessions that each have a container of their own.
async function team(t) {
  const a = artifact(t), boss = desk(t, cloud('boss')), one = desk(t, cloud('one')), two = desk(t, cloud('two')); git(one.cwd, 'checkout', '-q', '-b', 'photo'); git(two.cwd, 'checkout', '-q', '-b', 'pay')
  await boss.ok(['start', 'City bikes', '--shared', 'City bikes', '--turn', 'Return']); const bill = id(await boss.ok(['add'], { kind: 'new', title: 'Bill', text: 'First' })); await boss.ok(['no-issues']); await boss.ok(['published', link]); await send(boss, a)
  for (const d of [one, two]) await d.ok(['restore', a.down()]); return { a, boss, one, two, bill }
}
const titles = s => s.parts.map(p => p.title).sort(), changed = (d, bill, title) => d.ok(['add'], { id: bill, title })

test('in a project a session does not begin a summary of its own by itself', async t => {
  const d = desk(t, cloud('one')); await d.no(/one summary[\s\S]*--shared/, ['start', 'Rides', '--turn', 'Return']); await d.no(/one summary[\s\S]*shared\.md/, ['turn', 'Return']); await d.no(/at most 60/, ['start', 'Rides', '--turn', 'Return', '--shared', 'x'.repeat(61)])
  await d.ok(['start', 'Rides', '--turn', 'Return', '--another']); assert.equal(d.saved().shared, undefined)
  const e = desk(t); await e.ok(['start', 'Rides', '--turn', 'Return']); await e.no(/Only this session/, ['send'])
})
test('two sessions that work at the same time both have all of it, without waiting for each other', async t => {
  const { a, one, two } = await team(t); for (const [d, c] of [[one, 'red'], [two, 'blue']]) { magick(['-size', '60x90', 'xc:' + c, path.join(d.cwd, 'x.png')]); await d.ok(['turn', 'Photo of ' + c]); await d.ok(['add'], { kind: 'new', title: 'Lock', text: c, attachments: [{ type: 'picture', what: 'Lock', img: 'x.png' }] }); await d.ok(['issue', 'Slow photo']) }
  await send(one, a); await send(two, a); const { summary: s, pictures } = a.state(); assert.deepEqual(s.turns.map(x => x.name), ['Return', 'Photo of red', 'Photo of blue']); assert.deepEqual(titles(s), ['Bill', 'Lock', 'Lock']); assert.equal(s.issues.length, 2)
  for (const l of [s.turns, s.parts, s.issues]) assert.equal(new Set(l.map(x => x.id)).size, l.length); assert.deepEqual(Object.values(pictures).map(p => p.asset), ['upload-0', 'upload-1'])
  assert.match(await take(two, a), /New from other sessions: Photo of red/); assert.match(await take(one, a), /Photo of blue/); assert.deepEqual(titles(one.saved()), titles(s)); assert.deepEqual(one.saved().turns, two.saved().turns); assert.match(await one.ok(['send']), /Nothing is new/)
  // The pictures of the others are not here, and that stops nothing. One that is fetched gets its name from what is in it.
  await one.ok(['turn', 'More']); await one.ok(['no-issues']); const name = Object.keys(pictures)[1], f = path.join(temp(t, 'ls-pic-'), 'got.jpg'); fs.writeFileSync(f, a.uploads.get('upload-1')); assert.match(await one.ok(['restore', f]), /Pictures added: 1/); assert.ok(fs.existsSync(path.join(one.dir(), 'img', name)))
})
test('an update is small, however large the summary is', async t => {
  const { a, one, bill } = await team(t); await one.ok(['turn', 'Many']); await one.ok(['add'], Array.from({ length: 150 }, (_, i) => ({ kind: 'new', title: 'Part ' + i, text: 'word '.repeat(60) }))); await send(one, a); await one.ok(['turn', 'Small']); await changed(one, bill, 'Bill again'); await send(one, a)
  assert.ok(JSON.stringify(a.entries().at(-1)).length < 700)
})
test('work that was not sent stays when others\' is taken in, and the agent is told where both changed the same', async t => {
  const { a, one, two, bill } = await team(t); for (const [d, n] of [[one, 'One'], [two, 'Two']]) { await d.ok(['turn', n]); await changed(d, bill, 'Bill of ' + n) }
  await one.ok(['add'], { id: bill, text: 'Second' }); await send(one, a); const out = await take(two, a); assert.match(out, new RegExp(`changed ${bill} at once[\\s\\S]*title is now "Bill of Two"[\\s\\S]*In "One" it was "Bill of One"`))
  await send(two, a); const p = a.state().summary.parts[0]; assert.equal(p.title, 'Bill of Two'); assert.equal(p.text, 'Second'); assert.deepEqual(p.was.map(w => w.title), ['Bill', 'Bill of One']); assert.equal(p.turns.length, 3); assert.equal(p.clash, undefined)
  await two.ok(['turn', 'Three']); await two.no(/There is no part "new-one" here/, ['add'], { id: 'new-one', title: 'X', kind: 'new' })
})
test('when nobody took the other\'s in, the page has both until somebody says which stands', async t => {
  const { a, boss, one, two, bill } = await team(t); for (const [d, n] of [[one, 'One'], [two, 'Two']]) { await d.ok(['turn', n]); await changed(d, bill, 'Bill of ' + n) } await send(one, a); await send(two, a); assert.equal(a.state().summary.parts[0].clash.length, 1)
  assert.match(await take(boss, a), /at once/); await boss.ok(['turn', 'Settled']); await changed(boss, bill, 'Bill of Two'); await send(boss, a); assert.equal(a.state().summary.parts[0].clash, undefined); assert.equal(a.state().summary.parts[0].title, 'Bill of Two')
})
test('the version of another session stays in the history, whichever turn began first and whichever was sent first', async t => {
  for (const first of ['one', 'two']) {
    const { a, one, two, bill } = await team(t), by = { one, two }, last = first === 'one' ? 'two' : 'one'; for (const n of ['one', 'two']) { await by[n].ok(['turn', 'Turn ' + n]); await changed(by[n], bill, 'Bill of ' + n) }
    await send(by[first], a); await take(by[last], a); await send(by[last], a); const { summary: s } = a.state(), p = s.parts[0]; assert.deepEqual([...p.was, p].map(x => x.title), ['Bill', 'Bill of ' + first, 'Bill of ' + last])
    assert.deepEqual(versions(s, p).map(x => [x.v.title, x.from, x.until]), [['Bill', 0, 1], ['Bill of ' + first, 1, 2], ['Bill of ' + last, 2, undefined]])
  }
})
test('a turn goes on after it was sent, until another session has changed the same part later', async t => {
  const { a, one, two, bill } = await team(t); await one.ok(['turn', 'One']); await changed(one, bill, 'Bill of one'); await send(one, a); await changed(one, bill, 'Bill, better'); await send(one, a); await take(two, a); await two.ok(['turn', 'Two']); await changed(two, bill, 'Bill of two'); await send(two, a)
  await take(one, a); await one.no(/Another session changed[\s\S]*turn "<name>"/, ['add'], { id: bill, title: 'Again' }); await one.no(/Another session changed/, ['remove', bill]); await one.ok(['turn', 'One more']); await changed(one, bill, 'Again'); await send(one, a)
  const { summary: s } = a.state(); assert.deepEqual(versions(s, s.parts[0]).map(x => x.v.title), ['Bill', 'Bill, better', 'Bill of two', 'Again'])
  await two.ok(['turn', 'Long ago', '--at', '2026-01-01 10:00']); await send(two, a); await take(one, a); assert.equal(one.saved().turns[0].name, 'Long ago')
})
test('when it was written and nobody said so, it is not made twice', async t => {
  const { a, one } = await team(t); await one.ok(['turn', 'One']); await one.ok(['add'], { kind: 'new', title: 'Lock' }); const [ops] = lists(await one.ok(['send'])); assert.ok(a.write(ops)); await one.ok(['add'], { kind: 'new', title: 'Card' })
  const again = await one.ok(['send']); assert.match(again, /nobody said/); assert.deepEqual(lists(again)[0].map(o => o.path), ops.map(o => o.path)); assert.equal(a.write(lists(again)[0]), false); assert.match(again, /refused, do not say sent/); assert.match(await take(one, a), /New from other sessions: nothing/); await send(one, a); assert.equal(a.entries().length, 3); await one.no(/Nothing was being sent/, ['sent']); assert.deepEqual(titles(a.state().summary), ['Bill', 'Card', 'Lock'])
})
test('what is removed for good leaves the database too, and does not come back from another session', async t => {
  const { a, one, two, bill } = await team(t); await two.ok(['turn', 'Two']); await two.ok(['add'], { id: bill, text: 'Secret and more' }); await one.ok(['turn', 'One']); await one.ok(['remove', bill, '--for-good']); await take(one, a); await send(one, a); await send(two, a)
  assert.deepEqual(a.state().summary.parts, []); await take(one, a); assert.deepEqual(one.saved().parts, []); await take(two, a); assert.deepEqual(two.saved().parts, []); assert.doesNotMatch(a.text(), /"Bill"|"First"/)
  // Two had not seen that it was removed, and wrote more of it. Whoever takes that in is told, and takes it out.
  assert.match(a.text(), /Secret/); assert.match(await take(one, a), /removed for good/); await send(one, a); assert.doesNotMatch(a.text(), /Secret/); assert.doesNotMatch(await take(two, a), /removed for good/); assert.match(await two.ok(['send']), /Nothing is new/)
  // Only what it was before.
  const card = id(await one.ok(['add'], { kind: 'new', title: 'Private card' })); await send(one, a); await one.ok(['turn', 'More']); await changed(one, card, 'Card'); await send(one, a); await one.ok(['remove', card, '--earlier']); await take(one, a); await send(one, a); assert.doesNotMatch(a.text(), /Private/); assert.deepEqual(titles(a.state().summary), ['Card'])
})
test('two that remove for good at once from the same entry both get it done, and lose nothing', async t => {
  const { a, boss, one, two, bill } = await team(t); await boss.ok(['turn', 'More']); const card = id(await boss.ok(['add'], { kind: 'new', title: 'Private card' })), keep = id(await boss.ok(['add'], { kind: 'new', title: 'Map' })); await send(boss, a); for (const d of [one, two]) await take(d, a)
  await one.ok(['turn', 'One']); await one.ok(['remove', card, '--for-good']); await two.ok(['turn', 'Two']); await two.ok(['remove', keep, '--for-good']); await two.ok(['add'], { kind: 'new', title: 'Lock' })
  const late = lists(await two.ok(['send'])); await send(one, a); assert.equal(a.write(late[0]), false); assert.equal(a.write(lists(await two.ok(['send']))[0]), false)
  assert.match(await take(two, a), /One/); await send(two, a); assert.doesNotMatch(a.text(), /Private|"Map"/); assert.deepEqual(titles(a.state().summary), ['Bill', 'Lock']); assert.deepEqual(titles(two.saved()), ['Bill', 'Lock']); assert.match(await two.ok(['send']), /Nothing is new/)
  // One has read only the new entries, so it does not know that two wrote over an old one, and has to read all.
  const f = path.join(temp(t, 'ls-new-'), 'got'), last = a.entries().at(-1); fs.writeFileSync(f, JSON.stringify({ id: last.key, data: last, version: 1 })); assert.match(await one.ok(['take', f]), /removed for good/); await changed(one, bill, 'Bill 2'); await one.no(/Read all of the collection entries/, ['send']); await take(one, a); await send(one, a); assert.equal(a.state().summary.parts.find(p => p.id === bill).title, 'Bill 2')
})
test('an issue that was written by mistake leaves the database too', async t => {
  const { a, one } = await team(t); await one.ok(['turn', 'One']); const slow = id(await one.ok(['issue', 'Slow and private'])); await send(one, a); await one.ok(['remove', slow]); await send(one, a); assert.doesNotMatch(a.text(), /Slow and private/); assert.deepEqual(a.state().summary.issues, [])
})
test('each session has its own turn, issues and comments, and is told of those that are open, which stop no pull request', async t => {
  const { a, boss, one, two } = await team(t); await two.no(/no turn in the shared summary yet/, ['issue', 'Early']); await one.ok(['check'])
  await one.ok(['turn', 'Photo']); assert.match((await one.run(['check'])).out, /"Photo" says nothing/); const lock = id(await one.ok(['add'], { kind: 'new', title: 'Lock' })), slow = id(await one.ok(['issue', 'Slow photo'])); await send(one, a)
  await take(two, a); await two.ok(['turn', 'Pay']); await two.ok(['no-issues']); await send(two, a); assert.doesNotMatch(await two.ok(['check']), /Slow photo/); assert.match(await one.ok(['check']), /Still open[\s\S]*To decide[\s\S]*Slow photo/)
  // The latest turn on the page is another session's, and what is added still goes to its own.
  await take(one, a); const more = id(await one.ok(['issue', 'More'])), s = one.saved(); await one.ok(['remove', more]); assert.deepEqual(s.issues.find(i => i.id === more).turns, [s.turns.find(x => x.name === 'Photo').id])
  const said = { id: 'city-bikes.k3f9', data: { text: 'Larger', on: { part: lock }, at: '2026-01-01T10:00:00.000Z' } }; for (const d of [boss, one, two]) { await take(d, a); fs.writeFileSync(path.join(d.cwd, 'got'), JSON.stringify(said)); await d.ok(['take', 'got']) }
  assert.match(await one.ok(['comments']), /Larger/); const other = await two.ok(['comments']); assert.doesNotMatch(other, /Larger/); assert.match(other, /1 thing on what other sessions did[\s\S]*--all/); assert.match(await boss.ok(['comments', '--all']), /Larger/); assert.doesNotMatch(await two.ok(['check']), /Larger/); assert.match(await one.ok(['check']), /Comments to answer[\s\S]*Larger/)
  // The coordinator may choose for the reader, in their words, and answer. The others get both.
  await boss.ok(['turn', 'Answers']); await boss.ok(['choose', slow, 'later', '--said', 'later']); await boss.ok(['answer', 'k3f9', 'Made larger']); await send(boss, a); assert.equal(Object.values(a.state().choices)[0].choice, 'later'); await take(one, a); assert.doesNotMatch(await one.ok(['check']), /Still open/)
  // Fix, explain and an open question hold nothing either.
  for (const c of ['next', 'explain']) { await boss.ok(['choose', slow, c, '--said', c]); await send(boss, a); await take(one, a); assert.match(await one.ok(['check']), /Still open[\s\S]*Slow photo/) }
  await one.ok(['question', 'Which lock?', '--text', 'There are two.']); assert.match(await one.ok(['check']), /To answer[\s\S]*Which lock/)
})
test('the page of a shared summary does not say that a pull request waits', () => {
  const s = { id: 's', title: 'S', details: {}, turns: [{ id: 'a', name: 'A' }], parts: [], issues: [{ id: 'slow', title: 'Slow', turns: ['a'] }, { id: 'which', title: 'Which?', asks: true, text: 'x', turns: ['a'] }] }
  assert.match(page({ summaries: [s] }), /A pull request waits until/); const shared = page({ summaries: [{ ...s, shared: 'City bikes' }] }); assert.doesNotMatch(shared, /A pull request waits/); assert.match(shared, /No pull request waits for it/)
})
test('a summary from version 0.6.0 moves to the database with all its history, and only one session moves it', async t => {
  const from = temp(t, 'ls-old-'), by = n => createHash('sha256').update(n).digest('hex').slice(0, 12), at = d => `2026-01-0${d}T10:00:00.000Z`, q = text => [{ type: 'quote', who: 'x', text }], sum = 'a'.repeat(64)
  const summary = { id: 'rides', title: 'Rides', shared: 'City bikes', artifact: link, details: { Asked: 'x', Done: ['a', 'b'] }, branches: ['x'], project: 'p', from: 'p', turns: [{ id: 'early', name: 'Early', at: at(1), added: 2, past: true, by: by('one') }, { id: 'a', name: 'A', at: at(2), added: 0 }, { id: 'b', name: 'B', at: at(3), added: 1, by: by('one'), told: true }],
    parts: [{ id: 'bill', kind: 'changed', title: 'Bill 2', text: 'new', turns: ['a', 'b'], made: 'b', tags: ['Bill'], was: [{ made: 'a', turns: ['a'], kind: 'new', title: 'Bill 1', attachments: q('one') }] }, { id: 'map', kind: 'new', title: 'Map', turns: ['early'], made: 'early', attachments: [{ type: 'picture', what: 'Map', img: 'abc.jpg', size: [6, 9] }] }], removed: [{ id: 'old', kind: 'new', title: 'Old', turns: ['a'], made: 'a', gone: 'b' }],
    issues: [{ id: 'q', title: 'Which?', asks: true, text: 'x', turns: ['a'], fixed: 'b', said: 'That' }, { id: 'slow', title: 'Slow', turns: ['b'], suggestions: [{ id: 'f', title: 'F', text: 'x' }] }], answers: { 'rides.k1': { text: 'Done', turn: 'b', at: at(2), short: 'S' } } }
  fs.writeFileSync(path.join(from, 'state.json'), JSON.stringify({ state: 2, log: ['x'], summary, choices: { 'rides.slow': { choice: 'later', at: at(3), said: 'later' } }, comments: {}, pictures: { 'abc.jpg': sum } }))
  const a = artifact(t), one = desk(t, cloud('one')), two = desk(t, cloud('two')); for (const d of [one, two]) assert.match(await d.ok(['restore', from]), /before version 0\.7\.0/)
  assert.match(await one.ok(['page']), /Remove: \["state\.json"\]/); await one.no(/send --first/, ['send'])
  await two.ok(['turn', 'Two']); await changed(two, 'bill', 'Bill 3'); const late = lists(await two.ok(['send', '--first'])); await send(one, a, '--first'); assert.equal(a.write(late[0]), false)
  const { summary: s, choices, pictures } = a.state(), { branches, project, from: _, ...want } = summary; assert.deepEqual(s, want); assert.deepEqual(pictures, { 'abc.jpg': { filed: true } }); assert.equal(choices['rides.slow'].said, 'later')
  // The one that came second takes that in, and what it had done since is still there to be sent.
  await take(two, a); await send(two, a); const p = a.state().summary.parts.find(p => p.id === 'bill'); assert.deepEqual([...p.was, p].map(x => x.title), ['Bill 1', 'Bill 2', 'Bill 3']); assert.equal(a.state().summary.parts.length, 2); assert.equal(p.clash, undefined)
})
test('a summary of a session\'s own becomes the shared one', async t => {
  const a = artifact(t), d = desk(t), e = desk(t, cloud('one')); await d.ok(['start', 'Rides', '--turn', 'Return']); await d.ok(['issue', 'Slow']); const files = lists(await d.ok(['page', 'out']))[0], dir = temp(t, 'ls-own-'); for (const f of files) fs.copyFileSync(f.path, path.join(dir, f.as)); await d.ok(['published', link])
  await e.ok(['restore', dir]); await e.no(/at most 60/, ['describe'], { shared: ' ' }); assert.match(await e.ok(['describe'], { shared: 'City bikes' }), /move/); await e.ok(['turn', 'Photo']); await e.ok(['add'], { kind: 'new', title: 'Lock' }); await send(e, a, '--first')
  assert.equal(a.state().summary.shared, 'City bikes'); assert.deepEqual(a.state().summary.turns.map(x => x.name), ['Return', 'Photo'])
})
test('the picture for the chat is about the turns that it is given', () => {
  const p = (id, turn) => ({ id, kind: 'new', title: id, turns: [turn] }), s = { id: 's', title: 'S', details: {}, turns: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], parts: [p('Lock', 'a'), p('Card', 'b')] }
  const all = page({ summaries: [s], picture: true }), some = page({ summaries: [{ ...s, fresh: ['b'] }], picture: true }); assert.match(all, /<h2[^>]*>Lock/); assert.match(some, /<h2[^>]*>Card/); assert.doesNotMatch(some, /<h2[^>]*>Lock/)
})
test('it is found by the name of the project, and names no session', async t => {
  const { a, one } = await team(t); await one.ok(['turn', 'Photo']); await send(one, a); const out = await one.ok(['page']); assert.match(out, /: Living summary of City bikes · shared$/m); assert.match(out, /"path":"entries"/); assert.doesNotMatch(out, /Remove/)
  const html = fs.readFileSync(lists(out)[0][0].path, 'utf8'); for (const x of ['"one"', '"boss"', one.cwd]) for (const text of [a.text(), html]) assert.ok(!text.includes(x), x); assert.doesNotMatch(html, />Bill</)
})
test('a session that works in a second repository, or on another branch, still has it', async t => {
  const { one } = await team(t), other = temp(t, 'ls-second-'); git(other, 'init', '-q', '-b', 'x'); await one.ok(['turn', 'Photo'], null, other); git(one.cwd, 'checkout', '-q', '-b', 'later'); assert.match(await one.ok(['show']), /Photo/)
})
