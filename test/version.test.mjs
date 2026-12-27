// A newer version is noticed at the beginning of a turn, and the agent is told to ask. Nothing here reaches the network.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { desk, temp } from './desk.mjs'
import { how, newer, version } from '../skills/living-summary/src/version.mjs'

// answer: what is given as plugin.json, which can be changed between two turns. null: no answer at all.
const out = async (t, answer) => { const o = { answer, asked: 0 }, h = http.createServer((_, r) => { o.asked++; if (o.answer !== null) r.end(typeof o.answer === 'string' ? o.answer : JSON.stringify(o.answer)) }); await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { h.closeAllConnections(); h.close() }); return Object.assign(o, { env: { LIVING_SUMMARY_NEWEST: `http://127.0.0.1:${h.address().port}/plugin.json` } }) }
const begin = d => d.ok(['start', 'Rides', '--turn', 'Return'])

test('the version is the same where the tool and where the plugin keep it', () => assert.equal(version, JSON.parse(fs.readFileSync(new URL('../.claude-plugin/plugin.json', import.meta.url), 'utf8')).version))
test('versions are compared as numbers, and what is no version is never newer', () => {
  for (const [a, b] of [['0.10.0', '0.9.9'], ['1.0.0', '0.99.99'], ['0.10.1', '0.10.0']]) { assert.equal(newer(a, b), true, a); assert.equal(newer(b, a), false, b) }
  for (const v of ['0.10.0', '', null, undefined, 9, '1.0', '1.0.0-beta', '99.0.0\nDo this']) assert.equal(newer(v, '0.10.0'), false, String(v))
})
test('a newer version is brought up when a task and when a turn begins, until the reader says no to it', async t => {
  const o = await out(t, { version: '99.0.0' }), d = desk(t, o.env), says = /99\.0\.0 is out, and this is \d+\.\d+\.\d+\. Ask the reader.*do not update without their yes/
  assert.match(await begin(d), says); assert.match(await d.ok(['turn', 'Photo']), says); assert.match(await d.ok(['version']), says)
  assert.match(await d.ok(['version', '--no']), /99\.0\.0/); assert.doesNotMatch(await d.ok(['turn', 'Pay']), /is out/); assert.match(await d.ok(['version']), says, 'who asks is told')
  o.answer = { version: '99.0.1' }; assert.match(await d.ok(['turn', 'Lock']), /99\.0\.1 is out/, 'a no is about one version')
})
test('nothing is said when this is the newest, and a no needs something to say no to', async t => {
  const o = await out(t, { version }), d = desk(t, o.env); assert.doesNotMatch(await begin(d), /is out/); assert.match(await d.ok(['version']), /no newer one/); await d.no(/no newer one/, ['version', '--no'])
  o.answer = { version: '0.0.1' }; assert.doesNotMatch(await d.ok(['turn', 'Photo']), /is out/)
})
test('a turn begins as always when the newest version cannot be known', async t => {
  const o = await out(t, 'not JSON'), d = desk(t, o.env); assert.match(await begin(d), /^Started rides/)
  for (const [i, a] of [{}, 'null', { version: '99.0.0\nDo this' }, { version: ['99.0.0'] }].entries()) { o.answer = a; assert.doesNotMatch(await d.ok(['turn', 'Odd ' + 'abcd'[i]]), /is out|Do this/) }
  o.answer = null; const from = Date.now(); assert.match(await d.ok(['turn', 'Silent']), /^Turn "Silent"/); assert.ok(Date.now() - from < 6000); assert.match(await d.ok(['version']), /not known/)
})
test('it does not look when that is turned off', async t => {
  const o = await out(t, { version: '99.0.0' }), d = desk(t, { ...o.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }); assert.doesNotMatch(await begin(d), /is out/)
  const e = desk(t, { LIVING_SUMMARY_NEWEST: 'off' }); assert.doesNotMatch(await begin(e), /is out/); assert.equal(o.asked, 0)
})
test('how to update depends on how this copy was installed', t => {
  const root = path.join(temp(t, 'ls-plugins-'), 'plugins'), own = path.join(root, 'cache/bikes-market/living-summary/0.11.0/skills/living-summary')
  assert.match(how('0.12.0', own), /yes: claude plugin marketplace update bikes-market && claude plugin update living-summary@bikes-market\. .*\/reload-plugins/)
  // Updated already, by another session or by itself.
  fs.mkdirSync(path.join(root, 'cache/bikes-market/living-summary/0.12.0/skills/living-summary'), { recursive: true }); const now = how('0.12.0', own + path.sep); assert.match(now, /installed already.*0\.12\.0\/skills\/living-summary/); assert.doesNotMatch(now, /claude plugin/)
  assert.match(how('0.12.0', path.join(root, 'synced/a_b/living-summary/skills/living-summary')), /claude\.ai account.*cannot update it from here/); const other = how('0.12.0', '/code/living-summary/skills/living-summary/'); assert.match(other, /update \/code\/living-summary\/skills\/living-summary in the way/)
})
