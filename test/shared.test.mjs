// One summary that many sessions write to, as the coordinator and the sessions of a project on claude.ai do.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { desk, git, temp } from './desk.mjs'
import { together } from '../skills/living-summary/src/shared.mjs'
import { versions } from '../skills/living-summary/src/history.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), link = 'https://claude.ai/artifact/x', cloud = id => ({ CLAUDE_CODE_REMOTE: 'true', CLAUDE_CODE_PROJECTS_SESSION: '1', CLAUDE_CODE_REMOTE_SESSION_ID: id })
const listed = out => JSON.parse(out.split('\n').find(l => l.startsWith('[{'))), id = (out, re = /Saved: (\S+)/) => out.match(re)[1]
// The artifact: its files, and a version that a publish has to name, as on claude.ai.
function artifact(t) {
  const dir = temp(t, 'ls-live-'); let version = 0; const file = path.join(dir, 'state.json')
  return {
    file, get version() { return 'v' + version }, state: () => json(file), files: () => fs.readdirSync(dir, { recursive: true }).filter(f => /\.jpg$/.test(f)),
    // A copy, as it was when it was downloaded.
    down: () => { const f = path.join(temp(t, 'ls-down-'), 'state.json'); fs.copyFileSync(file, f); return f },
    publish(out) { const over = out.match(/^Only over the version (\w+):/m)?.[1]; if (version && over !== 'v' + version) return false; for (const f of listed(out)) { const to = path.join(dir, f.as); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(f.path, to) } for (const f of JSON.parse(out.match(/^Remove: (.*)$/m)?.[1] || '[]')) fs.rmSync(path.join(dir, f)); version++; return true },
  }
}
const send = async (d, a) => { assert.ok(a.publish(await d.ok(['page', 'out']))); await d.ok(['published', link]) }
const catchUp = (d, a) => d.ok(['catch-up', a.down(), '--live', a.version])
const sync = async (d, a) => { const out = await catchUp(d, a); await send(d, a); return out }
// A coordinator that began it, and two sessions that each have a container of their own.
async function team(t) {
  const a = artifact(t), boss = desk(t, cloud('boss')), one = desk(t, cloud('one')), two = desk(t, cloud('two')); git(one.cwd, 'checkout', '-q', '-b', 'photo'); git(two.cwd, 'checkout', '-q', '-b', 'pay')
  await boss.ok(['start', 'City bikes', '--shared', 'City bikes', '--turn', 'Return']); const bill = id(await boss.ok(['add'], { kind: 'new', title: 'Bill', text: 'First' })); await boss.ok(['no-issues']); await send(boss, a)
  for (const d of [one, two]) await d.ok(['restore', a.down()]); return { a, boss, one, two, bill }
}
const titles = s => s.parts.map(p => p.title).sort()

test('in a project a session does not begin a summary of its own by itself', async t => {
  const d = desk(t, cloud('one')); await d.no(/one summary[\s\S]*--shared/, ['start', 'Rides', '--turn', 'Return']); await d.no(/one summary[\s\S]*shared\.md/, ['turn', 'Return']); await d.no(/at most 60/, ['start', 'Rides', '--turn', 'Return', '--shared', 'x'.repeat(61)])
  await d.ok(['start', 'Rides', '--turn', 'Return', '--another']); assert.equal(d.saved().shared, undefined)
  const e = desk(t); await e.ok(['start', 'Rides', '--turn', 'Return']); await e.no(/Only this session/, ['catch-up', 'x', '--live', 'v1'])
})
test('two sessions that work at the same time both have all of it on the page, and no other id is the same', async t => {
  const { a, one, two } = await team(t); for (const [d, c] of [[one, 'red'], [two, 'blue']]) { magick(['-size', '60x90', 'xc:' + c, path.join(d.cwd, 'x.png')]); await d.ok(['turn', 'Photo of ' + c]); await d.ok(['add'], { kind: 'new', title: 'Lock', text: c, attachments: [{ type: 'picture', what: 'Lock', img: 'x.png' }] }); await d.ok(['issue', 'Slow photo']) }
  await sync(one, a); assert.match(await sync(two, a), /New from other sessions: Photo of red/)
  const { summary: s, pictures } = a.state(); assert.deepEqual(s.turns.map(x => x.name), ['Return', 'Photo of red', 'Photo of blue']); assert.deepEqual(s.turns.map(x => x.added), [0, 1, 2]); assert.deepEqual(titles(s), ['Bill', 'Lock', 'Lock']); assert.equal(s.issues.length, 2)
  for (const l of [s.turns, s.parts, s.issues]) assert.equal(new Set(l.map(x => x.id)).size, l.length); assert.equal(Object.keys(pictures).length, 2); assert.equal(a.files().length, 2)
  // The one that was first takes in the other's.
  await catchUp(one, a); assert.deepEqual(titles(one.saved()), titles(s))
})
test('a publish that another session was before is refused, and nothing is lost when it is done again', async t => {
  const { a, one, two } = await team(t); for (const d of [one, two]) { await d.ok(['turn', 'Photo']); await d.no(/Other sessions may have published/, ['page']); await catchUp(d, a) }
  await one.ok(['add'], { kind: 'new', title: 'One' }); await two.ok(['add'], { kind: 'new', title: 'Two' }); await send(one, a)
  assert.equal(a.publish(await two.ok(['page', 'out'])), false); await sync(two, a); assert.deepEqual(titles(a.state().summary), ['Bill', 'One', 'Two'])
})
test('an older copy is not taken in, and neither is another summary', async t => {
  const { a, one, two } = await team(t), old = a.down(); await one.ok(['turn', 'Photo']); await one.ok(['add'], { kind: 'new', title: 'One' }); await sync(one, a); await one.no(/older copy/, ['catch-up', old, '--live', 'v9']); assert.deepEqual(titles(one.saved()), ['Bill', 'One'])
  await two.no(/needs state\.json/, ['catch-up', old]); const e = desk(t); await e.ok(['start', 'Paying', '--turn', 'Pay', '--shared', 'Paying']); await e.no(/not published|and not paying/, ['catch-up', old, '--live', 'v1'])
})
test('when it was published and nobody said so, what others did after it still counts', async t => {
  const { a, one, two, bill } = await team(t); await one.ok(['turn', 'Photo']); const lock = id(await one.ok(['add'], { kind: 'new', title: 'Lock' })); await catchUp(one, a); assert.ok(a.publish(await one.ok(['page', 'out'])))
  await two.ok(['turn', 'Pay']); await catchUp(two, a); await two.ok(['add'], { id: lock, title: 'Lock, newer' }); await two.ok(['remove', bill]); await send(two, a)
  const out = await catchUp(one, a); assert.doesNotMatch(out, /also changed/); assert.deepEqual(titles(one.saved()), ['Lock, newer'])
})
test('when both change the same part, theirs is the one before, and the agent is told', async t => {
  const { a, one, two, bill } = await team(t); for (const [d, n] of [[one, 'One'], [two, 'Two']]) { await d.ok(['turn', n]); await d.ok(['add'], { id: bill, title: 'Bill of ' + n }) }
  await one.ok(['add'], { id: bill, text: 'Second' }); await sync(one, a); const out = await sync(two, a), p = a.state().summary.parts[0]
  assert.match(out, new RegExp(`also changed ${bill} \\(title\\)`)); assert.equal(json(out.match(/theirs: (.*)$/m)[1]).title, 'Bill of One'); assert.equal(p.title, 'Bill of Two'); assert.equal(p.text, 'Second'); assert.deepEqual(p.was.map(w => w.title), ['Bill', 'Bill of One']); assert.equal(p.turns.length, 3)
  await two.ok(['turn', 'Three']); await two.no(/There is no part "new-one" here/, ['add'], { id: 'new-one', title: 'X', kind: 'new' })
})
test('what one session removed for good does not come back from another', async t => {
  const { a, one, two, bill } = await team(t); await two.ok(['turn', 'Two']); await two.ok(['add'], { id: bill, text: 'Secret and more' }); await one.ok(['turn', 'One']); await one.ok(['remove', bill, '--for-good']); await sync(one, a)
  assert.match(await sync(two, a), /for good/); assert.doesNotMatch(fs.readFileSync(a.file, 'utf8'), /Secret|"Bill"/)
})
test('each session has its own turn, issues and comments, and only they stop its pull request', async t => {
  const { a, boss, one, two } = await team(t); await two.no(/no turn in the shared summary yet/, ['issue', 'Early']); await one.ok(['check'])
  await one.ok(['turn', 'Photo']); assert.match((await one.run(['check'])).out, /"Photo" says nothing/); const lock = id(await one.ok(['add'], { kind: 'new', title: 'Lock' })), slow = id(await one.ok(['issue', 'Slow photo'])); await sync(one, a)
  await two.ok(['turn', 'Pay']); await two.ok(['no-issues']); await sync(two, a); await two.ok(['check']); assert.match((await one.run(['check'])).out, /Slow photo/)
  // The latest turn on the page is another session's, and what is added still goes to its own.
  await catchUp(one, a); const more = id(await one.ok(['issue', 'More'])), s = one.saved(); await one.ok(['remove', more]); assert.deepEqual(s.issues.find(i => i.id === more).turns, [s.turns.find(x => x.name === 'Photo').id])
  const said = { id: `city-bikes.k3f9`, data: { text: 'Larger', on: { part: lock }, at: '2026-01-01T10:00:00.000Z' } }; for (const d of [boss, one, two]) { await d.run(['catch-up', a.down(), '--live', a.version]); fs.writeFileSync(path.join(d.cwd, 'got'), JSON.stringify(said)); await d.ok(['take', 'got']) }
  assert.match(await one.ok(['comments']), /Larger/); const other = await two.ok(['comments']); assert.doesNotMatch(other, /Larger/); assert.match(other, /1 thing on what other sessions did[\s\S]*--all/); assert.match(await boss.ok(['comments', '--all']), /Larger/); await two.ok(['check'])
  // The coordinator may choose for the reader, in their words, and answer.
  await boss.ok(['turn', 'Answers']); await boss.ok(['choose', slow, 'later', '--said', 'later']); await boss.ok(['answer', 'k3f9', 'Made larger']); await sync(boss, a); await sync(one, a); await one.ok(['check'])
})
test('the picture for the chat is about the turns that it is given', () => {
  const p = (id, turn) => ({ id, kind: 'new', title: id, turns: [turn] }), s = { id: 's', title: 'S', details: {}, turns: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], parts: [p('Lock', 'a'), p('Card', 'b')] }
  const all = page({ summaries: [s], picture: true }), some = page({ summaries: [{ ...s, fresh: ['b'] }], picture: true }); assert.match(all, /<h2[^>]*>Lock/); assert.match(some, /<h2[^>]*>Card/); assert.doesNotMatch(some, /<h2[^>]*>Lock/)
})
test('it is found by the name of the project, and names no session', async t => {
  const { a, one } = await team(t); await one.ok(['turn', 'Photo']); await catchUp(one, a); const out = await one.ok(['page', 'out']); assert.match(out, /: Living summary of City bikes · shared$/m); assert.match(out, /Only over the version v1/)
  const text = fs.readFileSync(path.join(one.dir(), 'state.json'), 'utf8'); assert.equal(JSON.parse(text).state, 2); for (const x of ['"one"', '"boss"', one.cwd, '"live"']) assert.ok(!text.includes(x), x)
})
test('a summary that is there already becomes the shared one', async t => {
  const a = artifact(t), d = desk(t), e = desk(t, cloud('one')); await d.ok(['start', 'Rides', '--turn', 'Return']); await d.ok(['issue', 'Slow']); await send(d, a); await e.ok(['restore', a.down()]); await e.no(/at most 60/, ['describe'], { shared: ' ' }); await e.ok(['describe'], { shared: 'City bikes' })
  await e.ok(['turn', 'Photo']); await e.ok(['add'], { kind: 'new', title: 'Lock' }); await sync(e, a); assert.equal(a.state().summary.shared, 'City bikes'); assert.deepEqual(a.state().summary.turns.map(x => x.name), ['Return', 'Photo'])
})
test('a session that works in a second repository, or on another branch, still has it', async t => {
  const { one } = await team(t), other = temp(t, 'ls-second-'); git(other, 'init', '-q', '-b', 'x'); await one.ok(['turn', 'Photo'], null, other); git(one.cwd, 'checkout', '-q', '-b', 'later'); assert.match(await one.ok(['show']), /Photo/)
})
test('field by field, and for what is taken away', () => {
  const p = (id, more) => ({ id, kind: 'new', title: id, turns: ['a'], made: 'a', ...more }), s = (parts, more) => ({ id: 's', title: 'S', turns: [{ id: 'a', name: 'A', at: '2026-01-01T10:00:00.000Z' }], parts, details: {}, branches: [], ...more })
  const base = s([p('x'), p('y'), p('z')], { issues: [{ id: 'i', title: 'I', turns: ['a'] }] }), run = (m, t) => together(base, { ...base, ...m }, { ...base, ...t })
  // One removes what the other did not touch.
  assert.deepEqual(run({ parts: [p('x'), p('y')], removed: [{ ...p('z'), gone: 'a' }] }, { parts: [p('x', { text: 'T' }), p('y'), p('z')] }).s.parts, [p('x', { text: 'T' }), p('y')])
  // One removes what the other changed: theirs is back, and mine is gone, with a word on it.
  const theirs = run({ parts: [p('x'), p('y')], removed: [{ ...p('z'), gone: 'a' }] }, { parts: [p('x'), p('y'), p('z', { text: 'T' })] }); assert.equal(theirs.s.parts.length, 3); assert.equal(theirs.s.removed, undefined); assert.match(theirs.notes[0].text, /It is back/)
  const mine = run({ parts: [p('x'), p('y'), p('z', { text: 'T' })] }, { parts: [p('x'), p('y')], removed: [{ ...p('z'), gone: 'a' }] }); assert.equal(mine.s.parts.length, 2); assert.equal(mine.s.removed.length, 1); assert.match(mine.notes[0].text, /It is gone/)
  // A fix by one and a suggestion by the other.
  const i = run({ issues: [{ id: 'i', title: 'I', turns: ['a'], suggestions: [{ id: 'f', title: 'F' }] }] }, { issues: [{ id: 'i', title: 'I', turns: ['a'], fixed: 'a' }] }); assert.equal(i.s.issues[0].fixed, 'a'); assert.equal(i.s.issues[0].suggestions.length, 1); assert.equal(i.notes.length, 0)
  const d = run({ details: { Done: ['m'] }, title: 'M', answers: { 's.k': { text: 'm' } } }, { details: { Asked: 't' }, title: 'T', answers: { 's.l': { text: 't' } } }); assert.deepEqual(d.s.details, { Asked: 't', Done: ['m'] }); assert.equal(d.s.title, 'M'); assert.equal(Object.keys(d.s.answers).length, 2); assert.equal(d.notes.length, 1)
  // The same twice changes nothing.
  const again = together(base, together(base, base, base).s, base); assert.deepEqual(again.s, together(base, base, base).s)
})
const changed = async (d, bill, title) => d.ok(['add'], { id: bill, title })
test('the version of another session stays in the history, whichever turn began first and whichever was published first', async t => {
  for (const first of ['one', 'two']) {
    const { a, one, two, bill } = await team(t), by = { one, two }, last = first === 'one' ? 'two' : 'one'; for (const n of ['one', 'two']) { await by[n].ok(['turn', 'Turn ' + n]); await changed(by[n], bill, 'Bill of ' + n) }
    await sync(by[first], a); await sync(by[last], a); const s = a.state().summary, p = s.parts[0]; assert.deepEqual([...p.was, p].map(x => x.title), ['Bill', 'Bill of ' + first, 'Bill of ' + last])
    // Each is what the page shows as it was after that turn.
    assert.deepEqual(versions(s, p).map(x => [x.v.title, x.from, x.until]), [['Bill', 0, 1], ['Bill of ' + first, 1, 2], ['Bill of ' + last, 2, undefined]]); assert.deepEqual(s.turns.map(x => x.at), s.turns.map(x => x.at).sort())
  }
})
test('a turn that was begun before another session published goes on after it, also in what is changed later', async t => {
  const { a, one, two, bill } = await team(t); await one.ok(['turn', 'One']); await two.ok(['turn', 'Two']); await changed(two, bill, 'Bill of two'); await sync(two, a); await catchUp(one, a); await changed(one, bill, 'Bill of one'); await sync(one, a)
  const s = a.state().summary; assert.deepEqual(versions(s, s.parts[0]).map(x => x.v.title), ['Bill', 'Bill of two', 'Bill of one'])
})
test('nothing is changed in a turn that is published, so that another session\'s version is never replaced in one before it', async t => {
  const { a, one, two, bill } = await team(t); await one.ok(['turn', 'One']); await changed(one, bill, 'Bill of one'); await sync(one, a); await one.no(/is published[\s\S]*turn "<name>"/, ['add'], { id: bill, title: 'Again' }); await one.no(/is published/, ['remove', bill]); await one.ok(['no-issues'])
  await catchUp(two, a); await two.ok(['turn', 'Two']); await changed(two, bill, 'Bill of two'); await sync(two, a); await catchUp(one, a); await one.no(/is published/, ['add'], { id: bill, title: 'Again' }); await one.ok(['turn', 'One more']); await changed(one, bill, 'Again'); await sync(one, a)
  const s = a.state().summary; assert.deepEqual(versions(s, s.parts[0]).map(x => x.v.title), ['Bill', 'Bill of one', 'Bill of two', 'Again'])
  // One that is put in for an earlier time does not replace it either.
  await two.ok(['turn', 'Long ago', '--at', '2026-01-01 10:00']); await catchUp(two, a); assert.equal(two.saved().turns[0].name, 'Long ago'); await two.no(/Another session changed/, ['add', '--turn', 'Long ago'], { id: bill, title: 'Old' })
})
test('also when it was published and nobody said so, the other version is kept, and the agent is told', async t => {
  const { a, one, two, bill } = await team(t); await one.ok(['turn', 'One']); await changed(one, bill, 'Bill of one'); await catchUp(one, a); assert.ok(a.publish(await one.ok(['page', 'out']))); await two.ok(['turn', 'Two']); await catchUp(two, a); await changed(two, bill, 'Bill of two'); await send(two, a)
  await changed(one, bill, 'Again'); assert.match(await sync(one, a), /also changed/); const s = a.state().summary, p = s.parts[0]; assert.deepEqual([...p.was, p].map(x => x.title), ['Bill', 'Bill of one', 'Bill of two', 'Again']); assert.equal(versions(s, p).at(-1).v.title, 'Again')
})
test('what is removed for good does not come back when the page that had it was published and nobody said so', async t => {
  const { a, one } = await team(t); await one.ok(['turn', 'One']); const secret = id(await one.ok(['add'], { kind: 'new', title: 'Secret' })); await catchUp(one, a); assert.ok(a.publish(await one.ok(['page', 'out'])))
  await one.ok(['remove', secret, '--for-good']); for (let n = 0; n < 2; n++) assert.equal(a.publish(await one.ok(['page', 'out'])), false); await sync(one, a); assert.doesNotMatch(fs.readFileSync(a.file, 'utf8'), /Secret/); assert.deepEqual(titles(one.saved()), ['Bill'])
  // The same when it was said of the wrong page.
  await one.ok(['turn', 'More']); const other = id(await one.ok(['add'], { kind: 'new', title: 'Private' })); await catchUp(one, a); assert.ok(a.publish(await one.ok(['page', 'out']))); await one.ok(['remove', other, '--for-good']); await one.ok(['page', 'out']); await one.ok(['published', link]); await sync(one, a); assert.doesNotMatch(fs.readFileSync(a.file, 'utf8'), /Private/)
})
