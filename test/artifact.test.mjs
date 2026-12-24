// A summary as an artifact: what is published, and the way back on another computer.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { desk, git, start, temp } from './desk.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
import { slashed } from '../skills/living-summary/src/store.mjs'
const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), link = 'https://claude.ai/artifact/x'
const png = (file, colour) => magick(['-size', '60x90', 'xc:' + colour, file])
const picture = (title, img, more) => ({ kind: 'changed', title, attachments: [{ type: 'picture', what: title, img, ...more }] })
const begin = async (t, env) => { const d = desk(t, env); await d.ok(['start', 'Rides end anywhere', '--turn', 'Return']); for (const c of ['red', 'green', 'blue']) png(path.join(d.cwd, c + '.png'), c); await d.ok(['add'], picture('Bill', 'red.png')); return d }
const listed = out => JSON.parse(out.split('\n').find(l => l.startsWith('[{')))
// The files as they come down from an artifact, under names that somebody else gave them.
const download = (t, files) => { const dir = temp(t, 'ls-down-'); files.forEach((f, i) => fs.copyFileSync(f.path, path.join(dir, `blob-${i}`))); return dir }

test('the first time all is published, then only what is new, and what is not used any more is removed', async t => {
  const d = await begin(t); await d.no(/First: page/, ['published', link]); const first = await d.ok(['page']), files = listed(first)
  assert.deepEqual(files.map(f => f.as.replace(/\w{12}/, '*')), ['index.html', 'state.json', 'img/*.jpg']); assert.ok(files.every(f => fs.existsSync(f.path))); assert.match(first, /new artifact with the title "Living Summary: Rides end anywhere", or "Living Summary: <session name>" if you know/); assert.match(first, /"rules":\[\{"path":"choices","read":"view","write":"admin"\}/)
  // Not there until that is said.
  assert.equal(listed(await d.ok(['page'])).length, 3); await d.no(/address/, ['published', 'x']); await d.ok(['published', link]); assert.equal(d.saved().artifact, link); assert.equal(listed(await d.ok(['page'])).length, 2)
  await d.ok(['add'], { id: 'bill', ...picture('Bill', 'green.png') }); const next = await d.ok(['page']); assert.match(next, new RegExp(`to ${link}`)); assert.doesNotMatch(next, /rules/); assert.equal(listed(next).length, 3); assert.equal(next.match(/^Remove: (.*)$/m)[1], JSON.stringify([files[2].as]))
  await d.ok(['published', link]); assert.doesNotMatch(await d.ok(['page']), /Remove/); assert.equal(listed(await d.ok(['page', '--all'])).length, 3)
})
test('the files are copied to a folder that is named, and in a container on claude.ai beside the repository', async t => {
  const d = await begin(t), files = listed(await d.ok(['page', 'out'])); assert.ok(files.every(f => f.path === path.join(d.cwd, 'out', f.as) && fs.existsSync(f.path)))
  const outer = temp(t, 'ls-outer-'), repo = path.join(outer, 'ride'); fs.mkdirSync(repo); git(repo, 'init', '-q', '-b', 'ride'); const e = desk(t, { CLAUDE_CODE_REMOTE: 'true', CLAUDE_CODE_REMOTE_SESSION_ID: 'chat-1' }); await e.ok(['start', 'Rides', '--turn', 'Return'], null, repo)
  for (const at of [repo, outer]) { const l = listed(await e.ok(['page'], null, at)); assert.deepEqual(l.map(f => f.path), ['index.html', 'state.json'].map(f => path.join(outer, '.living-summary', 'rides', f))); assert.ok(l.every(f => fs.existsSync(f.path))) }
})
test('each time it is published with a label that a search finds the project by, and a new container is told the same words', async t => {
  const outer = temp(t, 'ls-outer-'), clone = (name, url) => { const r = path.join(outer, name); fs.mkdirSync(r); git(r, 'init', '-q', '-b', 'ride'); if (url) git(r, 'remote', 'add', 'origin', url); return r }, label = out => out.match(/^With the label.*?: (.*)$/m)[1], cloud = { CLAUDE_CODE_REMOTE: 'true' }
  const d = desk(t, cloud), bikes = clone('one', 'https://user:secret@example.com/city/bikes.git'); await d.ok(['start', 'Rides end anywhere', '--turn', 'Return'], null, bikes); assert.equal(label(await d.ok(['page'], null, bikes)), 'Living summary of bikes · ride')
  await d.ok(['published', link], null, bikes); assert.equal(label(await d.ok(['page'], null, bikes)), 'Living summary of bikes · ride')
  // Another folder name, on another computer.
  const e = desk(t, cloud), other = clone('two', 'git@example.com:bikes.git/'), { code, err } = await e.run(['turn', 'Photo'], null, other); assert.equal(code, 1); assert.match(err, /artifacts for "Living summary of bikes · ride", then "Living summary of bikes", and restore/)
  assert.doesNotMatch((await desk(t).run(['turn', 'Photo'], null, other)).err, /artifact/)
  // Without an address it is the folder, and what is too long for a label is cut where a search still finds it.
  const long = clone('bikes-local'); git(long, 'checkout', '-q', '-b', 'a-branch-with-a-name-that-is-longer-than-a-label'); await d.ok(['start', 'Long', '--turn', 'Return'], null, long); const l = label(await d.ok(['page'], null, long)); assert.match(l, /^Living summary of bikes-local · a-branch-/); assert.equal(l.length, 59)
})
test('what is published names no place on this computer', async t => {
  const d = await begin(t, { CLAUDE_CODE_SESSION_ID: 'chat-1' }); await d.ok(['page']); const s = fs.readFileSync(path.join(d.dir(), 'state.json'), 'utf8'); for (const x of [d.cwd, d.home, 'chat-1']) assert.ok(!s.includes(x), x)
})
test('a summary comes back from its artifact on another computer, with what the reader chose and wrote', async t => {
  const d = await begin(t); await d.ok(['issue', 'Slow photo']); await d.ok(['choose', 'slow-photo', 'later', '--said', 'later']); fs.writeFileSync(path.join(d.dir(), 'comments.json'), JSON.stringify({ 'rides-end-anywhere.k3f9': { text: 'Larger', on: { part: 'bill' }, at: '2026-01-01T10:00:00.000Z' } }))
  await d.ok(['add'], { kind: 'now', title: 'Data', attachments: [{ type: 'relations', types: [{ id: 'Ride', fields: [{ name: 'photo', type: 'Url' }] }] }] })
  await d.ok(['page']); await d.ok(['published', link]); const files = listed(await d.ok(['page', '--all'])), was = d.saved(), e = desk(t); git(e.cwd, 'checkout', '-q', '-b', 'later')
  const out = await e.ok(['restore', download(t, files)]); assert.match(out, /Restored rides-end-anywhere/); assert.doesNotMatch(out, /Not on this computer/); const now = e.saved()
  for (const k of ['id', 'title', 'turns', 'parts', 'issues', 'artifact', 'told']) assert.deepEqual(now[k], was[k], k); assert.equal(now.repo, slashed(path.join(e.cwd, '.git'))); assert.deepEqual(now.branches, ['ride', 'later'])
  assert.match(await e.ok(['comments']), /Larger/); assert.match(await e.ok(['show']), /Fix later/); assert.match(await e.ok(['data']), /Ride: photo/); await e.ok(['turn', 'Photo']); assert.equal(listed(await e.ok(['page'])).length, 2)
  await e.no(/no state\.json/, ['restore', temp(t, 'ls-none-')]); await e.no(/no file or folder/, ['restore', 'nope']); await e.no(/needs the files/, ['restore'])
})
test('without its pictures it is restored all the same, says which are missing, and takes them later', async t => {
  const d = await begin(t); await d.ok(['no-issues']); const files = listed(await d.ok(['page'])); await d.ok(['published', link]); const e = desk(t), img = files[2].as
  assert.match(await e.ok(['restore', download(t, [files[1]])]), new RegExp(`Not on this computer: ${img}`)); assert.equal(listed(await e.ok(['page'])).length, 2); await e.ok(['check'])
  await e.no(/Missing pictures/, ['page', '--all']); assert.equal(json(path.join(e.dir(), 'state.json')).pictures[path.basename(img)].length, 64)
  await e.ok(['turn', 'Photo']); const again = await e.ok(['restore', download(t, files)]); assert.match(again, /already[\s\S]*Pictures added: 1/); assert.doesNotMatch(again, /Not on this/); assert.equal(e.saved().turns.length, 2); assert.equal(listed(await e.ok(['page', '--all'])).length, 3)
})
test('a file from elsewhere can put nothing outside the summaries', async t => {
  const d = desk(t), put = (summary, more) => { const dir = temp(t, 'ls-bad-'); fs.writeFileSync(path.join(dir, 'x'), JSON.stringify({ state: 1, summary: { title: 'X', turns: [{ id: 'a', name: 'A' }], parts: [], ...summary }, choices: {}, comments: {}, pictures: {}, ...more })); return dir }
  await d.no(/not the id/, ['restore', put({ id: '../../x' })]); await d.no(/cannot be named "data"/, ['restore', put({ id: 'data' })]); await d.no(/another version/, ['restore', put({ id: 'x' }, { state: 3 })]); await d.no(/not the name of a project/, ['restore', put({ id: 'x', shared: 'a\nb' }, { state: 2 })]); await d.no(/not a choice/, ['restore', put({ id: 'x' }, { choices: { 'x.y': { choice: 'odd', at: 'z' } } })])
  // A copied app is a folder, so its name is only ever one that the tool gives. Its path is put after an address.
  const live = now => ({ type: 'live', what: 'A', shows: 'app', size: [390, 844], now: { img: 'a.jpg', path: '/', ...now } }), part = (now, more) => ({ id: 'p', kind: 'new', title: 'P', turns: ['a'], made: 'a', attachments: [live(now)], ...more }), clean = { id: 'p', kind: 'new', title: 'P', turns: ['a'], made: 'a' }
  for (const copy of ['../../../secret', '..', '', 5, null, '0123456789ABCDEF', '0123456789abcdef/..']) await d.no(/not the name of a copied app/, ['restore', put({ id: 'x', parts: [part({ copy })] })])
  const bad = { copy: '../../../secret' }; for (const s of [{ issues: [part(bad)] }, { removed: [part(bad)] }, { parts: [{ ...clean, was: [part(bad)] }] }, { parts: [{ ...clean, attachments: [{ ...live({}), before: { img: 'a.jpg', ...bad } }] }] }]) for (const cmd of ['restore', 'gather']) await d.no(/not the name of a copied app/, [cmd, put({ id: 'x', ...s })])
  await d.no(/not the name of a copied app/, ['gather', put({}, { summary: undefined, project: { name: 'x' }, sources: [{ summary: { id: 'x', turns: [], parts: [part(bad)] } }] })])
  for (const p of ['@example.com/', '//example.com', 5]) await d.no(/is not one that begins with/, ['restore', put({ id: 'x', parts: [part({ copy: '0123456789abcdef', path: p })] })])
  await d.no(/There is no summary/, ['show'])
})
test('a branch that has a summary keeps it, unless another is asked for', async t => {
  const d = await begin(t), files = listed(await d.ok(['page'])), e = desk(t); await e.ok(['start', 'Paying', '--turn', 'Pay']); const from = download(t, files); await e.no(/already has "Paying"/, ['restore', from]); await e.ok(['restore', ...fs.readdirSync(from).map(f => path.join(from, f)), '--another']); assert.match(await e.ok(['show']), /Rides end anywhere/)
})
test('outside every repository a summary follows the chat, and in one it does not', async t => {
  const d = desk(t, { CLAUDE_CODE_REMOTE_SESSION_ID: 'chat-1' }), [a, b] = [temp(t, 'ls-a-'), temp(t, 'ls-b-')]; await d.ok(['start', 'Rides', '--turn', 'Return'], null, a); assert.match(await d.ok(['show'], null, b), /Rides/); assert.equal((await d.run(['show'])).code, 1)
  await d.ok(['start', 'Paying', '--turn', 'Pay'], null, b); assert.match(await d.ok(['show'], null, b), /Paying/); assert.match(await d.ok(['show'], null, a), /Rides/)
  const e = desk(t); await e.ok(['start', 'Rides', '--turn', 'Return'], null, a); assert.equal((await e.run(['show'], null, b)).code, 1)
})
test('in a container that the reader does not reach, the server says to show the artifact, and nobody is told to listen', async t => {
  const d = desk(t, { CLAUDE_CODE_REMOTE: 'true' }); await d.ok(['start', 'Rides', '--turn', 'Return']); assert.doesNotMatch(await d.ok(['no-issues']), /listen/); await d.no(/claude\.ai keeps no transcript/, ['past', 'this'])
  const p = start(t, ['serve', '--port', '0'], { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home, CLAUDE_CODE_REMOTE: 'true' } }); let out = ''; for await (const x of p.stdout) { out += x; if (/\n.*\n/.test(out)) break } assert.match(out, /another computer.*artifact: page/); assert.doesNotMatch(out, /browser pane/)
})
test('what the reader has seen in the artifact is taken in too', async t => {
  const d = await begin(t); await d.ok(['turn', 'Photo']); const f = path.join(d.cwd, 'got.txt'); fs.writeFileSync(f, JSON.stringify({ id: 'rides-end-anywhere', data: { turn: 'photo', before: null, at: '2026-01-01T10:00:00.000Z' } })); const more = path.join(d.cwd, 'more.txt'); fs.writeFileSync(more, ''); assert.match(await d.ok(['take', 'more.txt', 'got.txt']), /has seen/); await d.ok(['turn', 'Phone']); assert.match(await d.ok(['show']), /New to the reader: Phone/)
})
