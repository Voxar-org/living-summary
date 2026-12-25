// The project: made from what the sessions have done, in one repository or several, on this computer or gathered from artifacts.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { desk, git, temp } from './desk.mjs'
import { glided, openBrowser } from './open.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
import { page } from '../skills/living-summary/src/page.mjs'
import { serve } from '../skills/living-summary/src/serve.mjs'
let browser; before(async () => { browser = await openBrowser() }); after(() => browser?.close())
const wait = ms => new Promise(r => setTimeout(r, ms)), becomes = async (read, want, ms = 4000) => { const end = Date.now() + ms; let is; do { is = await read(); try { return assert.deepEqual(is, want) } catch { await wait(40) } } while (Date.now() < end); assert.deepEqual(is, want) }
const repo = (t, name, branch = 'main') => { const d = path.join(temp(t, 'ls-in-'), name); fs.mkdirSync(d); git(d, 'init', '-q', '-b', branch); return d }, listed = out => JSON.parse(out.split('\n').find(l => l.startsWith('[{'))), png = (d, c) => { const f = path.join(d.cwd, c + '.png'); magick(['-size', '40x60', 'xc:' + c, f]); return f }
// Two sessions in the app's repository, on a branch each, and one in the library's.
const story = async t => {
  const d = desk(t), app = repo(t, 'bikes'), lib = repo(t, 'maps'), run = at => (args, input) => d.ok(args, input, at), a = run(app), b = run(lib)
  await a(['start', 'Bill with a photo', '--turn', 'Photo', '--at', '2026-01-01']); await a(['add'], [{ id: 'bill', kind: 'new', title: 'Bill shows the photo', tags: ['The bill', '@Phone'], attachments: [{ type: 'picture', what: 'Bill', img: png(d, 'red') }] }, { id: 'map', kind: 'new', title: 'Map shows bikes', tags: ['Map', 'The bill'] }]); await a(['issue', 'Slow photo', '--tag', 'the bill']); git(app, 'checkout', '-q', '-b', 'next')
  await b(['start', 'Faster maps', '--turn', 'Tiles', '--at', '2026-01-02']); await b(['add'], { id: 'tiles', kind: 'changed', title: 'Maps load in half the time', tags: ['Map'] }); return { d, app, lib, a, b }
}
const titles = p => p.$$eval('main .part:not(.issues)', l => l.filter(e => e.checkVisibility()).map(e => e.querySelector('h2').firstChild.textContent)), heads = p => p.$$eval('.feature>h2', l => l.filter(e => e.checkVisibility()).map(e => e.textContent)), left = p => p.$$eval('.left .issue', l => l.filter(e => e.checkVisibility()).map(e => e.querySelector('b').textContent))
const open = async (t, url, width = 1280) => { const c = await browser.createBrowserContext(), p = await c.newPage(); t.after(() => c.close()); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !m.location().url?.endsWith('/favicon.ico')) p.errors.push(m.text()) }); await p.setViewport({ width, height: 800, hasTouch: width < 500, isMobile: width < 500 }); await p.goto(url); await wait(300); return p }
const served = async (t, d) => { const h = serve(d.home); process.env.LIVING_SUMMARY_HOME = d.home; await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { delete process.env.LIVING_SUMMARY_HOME; h.closeAllConnections(); h.close() }); return `http://127.0.0.1:${h.address().port}` }

test('every repository is a project of its own until they are given the same name, and then each is a place in it', async t => {
  const { a, b } = await story(t); assert.match(await a(['project']), /^bikes: 1 session\n/); assert.match(await b(['project']), /^maps: 1 session\n/); assert.doesNotMatch(await a(['project']), /@|Faster/)
  await a(['project', '--name', 'City bikes']); await b(['project', '--name', 'City bikes']); const out = await a(['project']); assert.match(out, /^City bikes: 2 sessions/); assert.equal(out, await b(['project']))
  assert.match(out, /The bill\n  bill-with-a-photo\/bill  Bill shows the photo  \(Phone, bikes\)\n/); assert.match(out, /Map\n  bill-with-a-photo\/map  Map shows bikes  \(The bill, bikes\)\n  faster-maps\/tiles  Maps load in half the time  \(maps\)/); assert.match(out, /Left\n  bill-with-a-photo\/slow-photo  Slow photo  \(Not decided\)/)
  // Also for a session that begins later, on another branch.
  await a(['start', 'Paying', '--turn', 'Pay']); assert.match(await a(['project']), /^City bikes: 3 sessions/)
})
test('a repository can be a place that is also named by hand, and what is replaced keeps its place on the page', async t => {
  const { a, b } = await story(t); await a(['project', '--name', 'City bikes', '--place', 'Phone']); await b(['project', '--name', 'City bikes', '--place', '@Maps']); await b(['add'], { id: 'both', kind: 'changed', title: 'Bill has a map', tags: ['The bill', '@phone'], replaces: ['bill-with-a-photo/bill'] })
  const out = await a(['project']); assert.match(out, /The bill\n  faster-maps\/both  Bill has a map  \(Phone, Maps\)\nMap\n  bill-with-a-photo\/map  Map shows bikes  \(The bill, Phone\)\n  faster-maps\/tiles  Maps load in half the time  \(Maps\)/)
})
test('one part can belong to another project than the rest of its session', async t => {
  const { a, b } = await story(t); await a(['add', '--on', 'bill-with-a-photo'], { id: 'fix', kind: 'changed', title: 'Maps have streets', tags: ['Map'], project: 'maps' }); assert.match(await b(['project']), /2 sessions[\s\S]*bill-with-a-photo\/fix  Maps have streets/); const mine = await a(['project']); assert.doesNotMatch(mine, /streets/); assert.doesNotMatch(await b(['project']), /Bill shows|Slow photo/)
})
test('an agent is told what others said about the same feature, uses their names, and can say what is not so any more', async t => {
  const { d, a, app } = await story(t); await a(['start', 'Paying', '--turn', 'Pay']); const out = await a(['add'], { id: 'tip', kind: 'changed', title: 'Bill has a tip', tags: ['THE BILL'] }); assert.match(out, /said this about the same.*replaces[\s\S]*- bill-with-a-photo\/bill  Bill shows the photo\n- bill-with-a-photo\/map[\s\S]*- bill-with-a-photo\/slow-photo  Slow photo \(open\)/); assert.match(await a(['tag']), /The bill: tip/)
  const bad = await d.run(['add'], { id: 'tip', replaces: ['nope/x'] }, app); assert.match(bad.err, /no "nope\/x"/); await a(['add'], { id: 'tip', replaces: ['bill-with-a-photo/bill', 'bill-with-a-photo/slow-photo'] }); const now = await a(['project']); assert.doesNotMatch(now, /Bill shows the photo|Slow photo/); assert.match(now, /paying\/tip/)
  // Given again, it is still allowed to name what it took the place of.
  await a(['add'], JSON.parse(await a(['show', 'tip'])))
})
test('the page has a heading for each feature, each part once, where it is and where it comes from, and links both ways', async t => {
  const { d, a, b } = await story(t); await a(['project', '--name', 'City bikes']); await b(['project', '--name', 'City bikes']); const at = await served(t, d), p = await open(t, at + '/'); await p.click('a[href="/projects/city-bikes/"]'); await p.waitForSelector('.feature')
  assert.deepEqual(await heads(p), ['The bill', 'Map']); assert.deepEqual(await titles(p), ['Bill shows the photo', 'Map shows bikes', 'Maps load in half the time']); assert.deepEqual(await left(p), ['Slow photo'])
  assert.deepEqual(await p.$$eval('.part .origin', l => l.map(e => [...e.children].map(c => c.textContent).join(' | '))), ['Phone, bikes | From Bill with a photo', 'bikes | Also The bill | From Bill with a photo', 'maps | From Faster maps', 'bikes | From Bill with a photo']); assert.ok(await p.$eval('.shot img', i => i.decode().then(() => i.naturalWidth > 0)))
  // Nothing is written here: that is done where it comes from.
  assert.equal(await p.$('.talk,.own,.choose'), null); assert.deepEqual(p.errors, []); await p.click('.part .origin a'); await p.waitForSelector('.talk'); assert.match(p.url(), /\/bill-with-a-photo\/$/); assert.equal(await p.$eval('.task dd a', e => e.getAttribute('href')), '/projects/city-bikes/')
})
test('one feature, or one place, can be shown alone in a project, and how it was after an earlier session', async t => {
  const { d, a, b } = await story(t); await a(['project', '--name', 'City bikes']); await b(['project', '--name', 'City bikes']); await b(['add'], { id: 'tiles', replaces: ['bill-with-a-photo/map'] }); await a(['page', '--project']); const p = await open(t, pathToFileURL(path.join(d.home, 'projects', 'city-bikes', 'index.html')).href)
  assert.deepEqual(await titles(p), ['Bill shows the photo', 'Maps load in half the time']); await p.$eval('[data-marker=last]', b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))); await becomes(() => titles(p), ['Bill shows the photo', 'Map shows bikes']); await glided(p); await p.$eval('[data-range=all]', b => b.click()); await glided(p)
  await p.select('.only', '@maps'); await becomes(() => titles(p), ['Maps load in half the time']); assert.deepEqual(await p.$$eval('.rail li:not(.none) [data-turn]', l => l.map(e => e.dataset.name)), ['Faster maps']); assert.deepEqual(await left(p), []); assert.deepEqual(await heads(p), []); await p.reload(); await wait(300); assert.deepEqual(await titles(p), ['Maps load in half the time']); assert.equal(await p.$eval('.only', e => e.selectedOptions[0].textContent), 'maps')
  await p.select('.only', 'The bill'); await becomes(() => titles(p), ['Bill shows the photo']); assert.deepEqual(await left(p), ['Slow photo']); assert.deepEqual(p.errors, [])
})
test('sessions on different computers meet in the artifact of the project, and nobody overwrites the other', async t => {
  const one = await story(t), other = desk(t), app = repo(t, 'bikes'), c = (args, input) => other.ok(args, input, app), link = 'https://claude.ai/artifact/p'
  const first = await one.a(['page', '--project']); assert.match(first, /title "Living Summary: bikes":/); assert.doesNotMatch(first, /capabilities/); assert.deepEqual(listed(first).map(f => f.as.replace(/\w{12}/, '*')), ['index.html', 'state.json', 'img/*.jpg']); await one.a(['published', link, '--project']); assert.equal(listed(await one.a(['page', '--project'])).length, 2)
  // The other has a session of its own, takes the project in, and adds to it.
  await one.a(['project', '--name', 'bikes', '--place', 'App']); await c(['start', 'Paying', '--turn', 'Pay']); await c(['add'], { id: 'pay', kind: 'new', title: 'Pay by card', tags: ['paying'] }); const down = listed(await one.a(['page', '--project', '--all'])).map(f => f.path); assert.match(await c(['gather', ...down]), /bikes: 2 sessions, 1 of them new or newer. Pictures: 1$/m)
  const both = await c(['project']); assert.match(both, /Pay by card/); assert.match(both, /Bill shows the photo/); const back = listed(await c(['page', '--project'])).map(f => f.path); await c(['published', link, '--project']); assert.match(await c(['page']), /bikes/); assert.match(fs.readFileSync(path.join(other.home, 'paying', 'index.html'), 'utf8'), /<dt>Project<\/dt><dd><p><a href="https:\/\/claude.ai\/artifact\/p">bikes</)
  // The first one has gone on meanwhile. Its own is newer than what comes back.
  await one.a(['turn', 'Tip', '--on', 'bill-with-a-photo']); await one.a(['add', '--on', 'bill-with-a-photo'], { id: 'bill', title: 'Bill has a tip' }); await one.a(['gather', ...back]); const all = await one.a(['project']); assert.match(all, /Bill has a tip/); assert.doesNotMatch(all, /Bill shows the photo/); assert.match(all, /Pay by card/)
  const text = fs.readFileSync(back.find(f => f.endsWith('state.json')), 'utf8'); for (const x of [app, other.home, one.d.home]) assert.ok(!text.includes(x), x)
})
test('a new computer needs only the state.json of the project, and sends only what is new', async t => {
  const one = await story(t), e = desk(t), at = repo(t, 'bikes'), c = (args, input) => e.ok(args, input, at), link = 'https://claude.ai/artifact/p', state = out => listed(out).map(f => f.path).filter(f => f.endsWith('state.json')), known = f => Object.keys(JSON.parse(fs.readFileSync(f, 'utf8')).pictures)
  // The first version does not know its own address, but it does know its pictures.
  const first = await one.a(['page', '--project']), [red] = listed(first).map(f => f.as).filter(f => /img/.test(f)); assert.match(await c(['gather', ...state(first)]), /1 sessions, 1 of them new or newer\. Pictures: 0\nOnly in the project's artifact: 1\./)
  await c(['start', 'Paying', '--turn', 'Pay']); await c(['add'], { id: 'pay', kind: 'new', title: 'Pay by card', tags: ['The bill'], attachments: [{ type: 'picture', what: 'Card', img: png(e, 'blue') }] })
  const second = await c(['page', '--project']), sent = listed(second).map(f => f.as); assert.match(second, /to the artifact that its state\.json came from/); assert.equal(sent.length, 3); assert.ok(!sent.includes(red)); assert.doesNotMatch(second, /Remove/); assert.equal(known(state(second)[0]).length, 2); assert.ok(Object.values(JSON.parse(fs.readFileSync(state(second)[0], 'utf8')).pictures).every(h => /^\w{64}$/.test(h)))
  await c(['published', link, '--project']); assert.equal(listed(await c(['page', '--project'])).length, 2)
  // The first one was quicker to look than to publish. It gathers what is there now, and makes the page again.
  await one.a(['published', link, '--project']); await one.a(['turn', 'Tip', '--on', 'bill-with-a-photo']); await one.a(['add', '--on', 'bill-with-a-photo'], { id: 'tip', kind: 'new', title: 'Bill has a tip', tags: ['The bill'], attachments: [{ type: 'picture', what: 'Tip', img: png(one.d, 'green') }] })
  assert.doesNotMatch(await one.a(['gather', ...state(second)]), /Neither/); const third = await one.a(['page', '--project']); assert.equal(listed(third).length, 3); assert.doesNotMatch(third, /Remove/); assert.equal(known(state(third)[0]).length, 3)
  // What is taken out is named for removal, also by a computer that never had it.
  await c(['gather', ...state(third)]); assert.match(await c(['remove', 'pay', '--for-good']), /Removed/); const last = await c(['page', '--project']); assert.equal(JSON.parse(last.match(/^Remove: (.*)$/m)[1]).length, 1); assert.equal(known(state(last)[0]).length, 2)
})
test('a picture that is neither here nor in the artifact of the project is asked for, and a strange name is never one', async t => {
  const one = await story(t), e = desk(t), at = repo(t, 'bikes'), file = listed(await one.a(['page', '--on', 'bill-with-a-photo'])).map(f => f.path).find(f => f.endsWith('state.json')); assert.match(await e.ok(['gather', file], null, at), /Neither here nor in the project's artifact: img\/\w{12}\.jpg\./); assert.match((await e.run(['page', '--project'], null, at)).err, /Missing pictures/)
  const whole = JSON.parse(fs.readFileSync(listed(await one.a(['page', '--project'])).map(f => f.path).find(f => f.endsWith('state.json')), 'utf8')), odd = path.join(temp(t, 'ls-odd-'), 'x'); fs.writeFileSync(odd, JSON.stringify({ ...whole, pictures: { ...whole.pictures, '../../index.html': 'x' } })); await e.ok(['gather', odd], null, at); assert.doesNotMatch(await e.ok(['page', '--project'], null, at), /Remove/)
})
test('single sessions can be gathered into a project, and what does not belong is refused', async t => {
  const { a, b, d, app } = await story(t), files = listed(await b(['page'])).map(f => f.path), e = desk(t), at = repo(t, 'bikes'), c = args => e.ok(args, null, at); assert.match(await c(['gather', ...files]), /1 sessions, 1 of them/); assert.match(await c(['project']), /Maps load in half the time/); assert.match(await c(['gather', ...files]), /0 of them new/)
  const whole = listed(await a(['page', '--project'])).map(f => f.path), no = await d.run(['restore', ...whole], null, app); assert.equal(no.code, 1); assert.match(no.err, /gather/); await e.ok(['project', '--name', 'Trains'], null, at); const odd = await e.run(['gather', ...whole], null, at); assert.match(odd.err, /project "bikes", and this repository is in "Trains"/)
  const bad = path.join(temp(t, 'ls-bad-'), 'x'); fs.writeFileSync(bad, JSON.stringify({ state: 1, project: { name: 'Trains' }, sources: [{ summary: { id: '../../x', turns: [], parts: [] } }], pictures: {} })); assert.match((await e.run(['gather', bad], null, at)).err, /not the id/)
})
test('one search finds the artifacts of a project and of its sessions by their labels, and the titles stay short', async t => {
  const { a } = await story(t), one = await a(['page', '--on', 'bill-with-a-photo']), all = await a(['page', '--project']), label = out => out.match(/^With the label.*?: (.*)$/m)[1]; assert.match(one, /title "Living Summary: Bill with a photo"/); assert.equal(label(one), 'Living summary of bikes · main'); assert.match(all, /title "Living Summary: bikes":/); assert.equal(label(all), 'Living summary of bikes · all sessions')
})
test('a project is called as where its repository was cloned from, so it is the same one in every folder and on every computer', async t => {
  const d = desk(t), one = repo(t, 'here'), two = repo(t, 'there'); for (const r of [one, two]) git(r, 'remote', 'add', 'origin', 'https://example.com/city/bikes.git'); await d.ok(['start', 'Bill', '--turn', 'Photo'], null, one); await d.ok(['start', 'Map', '--turn', 'Tiles'], null, two); for (const r of [one, two]) assert.match(await d.ok(['project'], null, r), /^bikes: 2 sessions/)
})
test('a session that was published before there were projects can be gathered, and has no place', async t => {
  const { a, b } = await story(t), file = listed(await b(['page'])).map(f => f.path).find(f => f.endsWith('state.json')), s = JSON.parse(fs.readFileSync(file, 'utf8')); delete s.summary.project; delete s.summary.from; const old = path.join(temp(t, 'ls-old-'), 'x'); fs.writeFileSync(old, JSON.stringify(s))
  const e = desk(t), at = repo(t, 'bikes'), c = args => e.ok(args, null, at); await c(['gather', old]); assert.match(await c(['project']), /^bikes: 1 session\n[\s\S]*faster-maps\/tiles  Maps load in half the time$/m); assert.ok((await c(['page', '--project'])).includes('state.json'))
})
test('what is taken out for good, and a session that is removed, is out of the project too, also when it had been gathered', async t => {
  const { d, a } = await story(t), link = 'https://claude.ai/artifact/p', state = async () => fs.readFileSync(listed(await a(['page', '--project'])).map(f => f.path).find(f => f.endsWith('state.json')), 'utf8') + fs.readFileSync(path.join(d.home, 'projects', 'bikes', 'index.html'), 'utf8'), on = ['--on', 'bill-with-a-photo']
  await a(['add', ...on], { id: 'oops', kind: 'new', title: 'Secretone' }); const first = await a(['page', '--project']), pic = listed(first).map(f => f.as).find(f => /img/.test(f)); await a(['published', link, '--project']); await a(['gather', ...listed(await a(['page', '--project', '--all'])).map(f => f.path)])
  await a(['turn', 'Tip', ...on]); assert.match(await a(['remove', 'oops', ...on]), /for-good/); assert.match(await state(), /Secretone/); assert.match(await a(['remove', 'oops', '--for-good', ...on]), /project's artifact .*still has it too/); await a(['remove', 'bill', '--for-good', ...on]); assert.doesNotMatch(await state(), /Secretone|Bill shows the photo/); assert.ok((await a(['page', '--project'])).includes(`Remove: ["${pic}"]`))
  // A session of its own, that was gathered from what was published, does not come back when it is removed.
  await a(['start', 'Paying', '--turn', 'Pay']); await a(['add'], { id: 'pay', kind: 'new', title: 'Pay by card' }); await a(['gather', ...listed(await a(['page', '--project', '--all'])).map(f => f.path)]); assert.match(await a(['remove', '--summary', 'paying']), /project's artifact/); assert.doesNotMatch(await a(['project']), /Pay by card/)
  // And one that is only gathered.
  const { b } = await story(t), files = listed(await b(['page'])).map(f => f.path); await a(['project', '--name', 'bikes']); await a(['gather', ...files]); assert.match(await a(['project']), /half the time/); assert.match(await a(['remove', '--summary', 'faster-maps']), /Removed "faster-maps"|Removed "Faster maps"/); assert.match(await a(['project']), /^bikes: 1 session\n/)
})
test('what is published of a project holds nothing that is about another one', async t => {
  const { d, a, b } = await story(t), on = ['--on', 'bill-with-a-photo']; await a(['describe', ...on], { details: { Asked: ['Secretask'] } }); await a(['add', ...on], { id: 'gone', kind: 'new', title: 'Secretgone' }); await a(['turn', 'Secretturn', ...on]); await a(['remove', 'gone', ...on]); await a(['choose', 'slow-photo', 'later', '--said', 'Secretlater', ...on])
  await a(['turn', 'Streets', ...on]); await a(['add', ...on], { id: 'fix', kind: 'changed', title: 'Maps have streets', tags: ['Map'], project: 'maps' }); await a(['turn', 'Names', ...on]); await a(['add', ...on], { id: 'fix', title: 'Maps have street names' })
  const out = listed(await b(['page', '--project'])).map(f => f.path), read = f => fs.readFileSync(out.find(x => x.endsWith(f)), 'utf8'), text = read('state.json') + read('index.html'); for (const x of ['Secret', 'Bill shows', 'Map shows', 'low photo', 'slow-photo']) assert.ok(!text.includes(x), x); assert.ok(!out.some(f => /img/.test(f)))
  // It is a whole project all the same, with how the part was, when it is taken in elsewhere.
  const e = desk(t), at = repo(t, 'maps'); await e.ok(['gather', ...out], null, at); assert.match(await e.ok(['project'], null, at), /^maps: 2 sessions[\s\S]*bill-with-a-photo\/fix  Maps have street names/); assert.match(text, /Maps have streets/)
  // And the session's own project does not have the part that it gave away.
  await a(['page', '--project']); assert.doesNotMatch(fs.readFileSync(path.join(d.home, 'projects', 'bikes', 'state.json'), 'utf8'), /street/)
})
test('an address that is not one of a website is not taken in, and is never a link', async t => {
  const { a, b } = await story(t), e = desk(t), at = repo(t, 'maps'), one = JSON.parse(fs.readFileSync(listed(await b(['page'])).map(f => f.path).find(f => f.endsWith('state.json')), 'utf8')), all = JSON.parse(fs.readFileSync(listed(await b(['page', '--project'])).map(f => f.path).find(f => f.endsWith('state.json')), 'utf8')), dir = temp(t, 'ls-bad-')
  for (const bad of ['javascript:alert(1)', ' javascript:alert(1)', 'data:text/html,x', '//example.com', ['https://x'], null]) for (const [cmd, o] of [['gather', { ...one, summary: { ...one.summary, artifact: bad } }], ['restore', { ...one, summary: { ...one.summary, artifact: bad } }], ['gather', { ...all, project: { ...all.project, artifact: bad } }], ['gather', { ...all, sources: all.sources.map(x => ({ ...x, summary: { ...x.summary, artifact: bad } })) }]]) {
    const f = path.join(dir, 'x'); fs.writeFileSync(f, JSON.stringify(o)); const r = await e.run([cmd, f], null, at); assert.equal(r.code, 1, cmd + bad); assert.match(r.err, /not the address of an artifact/)
  }
  for (const [to, is] of [['javascript:alert(1)', false], ['http://localhost:8081/bill', true]]) assert.equal(page({ summaries: [{ id: 's', title: 'S', turns: [{ id: 'a', name: 'A' }], parts: [{ id: 'a', kind: 'new', title: 'A', turns: ['a'], attachments: [{ type: 'live', what: 'Bill', shows: 'app', size: [390, 780], now: { address: to, img: 'a.jpg' } }] }] }] }).includes(`data-address="${to}"`), is, to)
  const turn = { id: 's', name: 'Bill', at: undefined }, part = { id: 's.a', session: 's', kind: 'new', title: 'A', turns: ['s'], tags: [] }, hrefs = html => [...html.matchAll(/<a href="([^"]*)"/g)].map(m => m[1])
  for (const [to, is] of [['javascript:alert(1)', false], ['JAVASCRIPT:alert(1)', false], ['//example.com/', false], ['https://claude.ai/artifact/x', true], ['/bill/', true]]) { assert.equal(hrefs(page({ project: { id: 'project.x', title: 'X', turns: [{ ...turn, artifact: to }], parts: [part], left: [] } })).includes(to), is, to); assert.equal(hrefs(page({ summaries: [{ id: 's', title: 'S', turns: [{ id: 'a', name: 'A' }], parts: [], within: { name: 'X', href: to } }] })).includes(to), is, to) }
})
for (const width of [1280, 765, 390]) test('a project fits the page at ' + width, async t => { const { d, a } = await story(t); await a(['page', '--project']); const p = await open(t, pathToFileURL(path.join(d.home, 'projects', 'bikes', 'index.html')).href, width); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width); assert.deepEqual(p.errors, []) })
