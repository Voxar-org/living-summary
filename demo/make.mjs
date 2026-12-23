// Makes a summary about the made-up bike app, with the command as an agent does, to show the tool with and to try it on: node demo/make.mjs <home>
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { attachments } from '../skills/living-summary/src/attachments/index.mjs'
import { serve } from '../skills/living-summary/src/serve.mjs'
import { photograph } from '../skills/living-summary/src/browser.mjs'
import { command } from './command.mjs'

const id = 'bikes-without-a-station', stop = m => { console.error(m); process.exit(1) }
const home = process.argv[2] ? path.resolve(process.argv[2]) : stop('Give a folder for the summary: node demo/make.mjs <home>'); if (fs.existsSync(path.join(home, id))) stop(`${path.join(home, id)} is there already`)
const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-demo-'))), at = (...p) => path.join(work, ...p)
// The command, in a repository of its own.
const git = (...a) => execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', ...a], { cwd: work, stdio: 'pipe' })
const run = (args, data) => { try { const [file, words, how] = command(args, { cwd: work, env: { LIVING_SUMMARY_HOME: home } }); return execFileSync(file, words, { ...how, input: data ? JSON.stringify(data) : '', encoding: 'utf8', stdio: 'pipe' }) } catch (e) { throw new Error(`living-summary ${args[0]}: ${e.stderr || e.message}`) } }
const example = (type, more) => ({ ...attachments[type].example, ...more }), file = (name, data) => { fs.writeFileSync(at(name), JSON.stringify(data)); return at(name) }

try {
  git('init', '-q', '-b', 'photo-instead-of-station'); git('commit', '-q', '--allow-empty', '-m', 'Bikes')
  // Two builds of the app, as a project has them.
  const app = fs.readFileSync(new URL('bikes/index.html', import.meta.url), 'utf8'); for (const [d, html] of [['before', app.replace('<html lang="en">', '<html lang="en" data-before>')], ['now', app]]) { fs.mkdirSync(at('build', d), { recursive: true }); fs.writeFileSync(at('build', d, 'index.html'), html) }
  const server = serve(at('build')); await new Promise(r => server.listen(0, '127.0.0.1', r)); const shot = (d, page, more) => at('shots', d, page + '.png')
  try { await photograph(['before', 'now'].flatMap(d => ['ride', 'end', 'bill', 'thanks'].map(page => ({ url: `http://127.0.0.1:${server.address().port}/${d}/?page=${page}`, file: shot(d, page), width: 390 })))) } finally { server.closeAllConnections(); server.close() }
  const live = page => ({ type: 'live', shows: 'app', size: [390, 844], before: { folder: at('build/before'), path: `/?page=${page}` }, now: { folder: at('build/now'), path: `/?page=${page}` } })

  run(['start', 'Bikes without a station', '--turn', 'End anywhere', '--asked', 'Let riders end a ride anywhere in the city.', '--at', '2026-01-12T09:00:00Z'])
  run(['add'], [
    { id: 'end', kind: 'new', title: 'A ride ends anywhere in the city', text: 'The rider takes a photo of the bike instead of finding a station.', attachments: [{ type: 'flow', steps: [{ cap: 'End the ride', img: shot('now', 'ride'), tap: [50, 93] }, { cap: 'Take a photo', img: shot('now', 'end'), tap: [50, 93], change: 'new' }, { cap: 'See the bill', img: shot('now', 'bill'), tap: [50, 93] }, { cap: 'Done', img: shot('now', 'thanks') }] }, { ...live('ride'), what: 'Station replaced by a photo', page: 'in the whole app' }] },
    { id: 'bill', kind: 'changed', title: 'The bill shows the photo, not a station', attachments: [{ type: 'pair', what: 'Station replaced by the photo', page: 'on the bill', before: shot('before', 'bill'), now: shot('now', 'bill') }] },
    { id: 'rule', kind: 'changed', title: 'Outside the city a ride ends for a fee', attachments: [example('decision')] },
    { id: 'tested', kind: 'tested', title: 'Where it was tried', attachments: [example('table')] }])
  run(['no-issues'])
  run(['turn', 'Photo is sent', '--at', '2026-01-12T11:30:00Z'])
  run(['add'], [
    { id: 'calls', kind: 'changed', title: 'The server gets the photo and the place', attachments: [example('lanes')] },
    { id: 'data', kind: 'changed', title: 'A ride has a place instead of a station', attachments: [example('relations')] },
    { id: 'cost', kind: 'changed', title: 'One call less, and photos to keep', attachments: [example('cost')] }])
  run(['issue', 'The price is cut off when it is long', '--text', 'Rides over 1,000 kr. The last letter is outside the row.', '--attach', file('price.json', example('picture'))])
  run(['turn', 'Slow network', '--at', '2026-01-13T08:15:00Z'])
  run(['add'], [{ id: 'wait', kind: 'now', title: 'The lock closes before the photo is sent', attachments: [example('timeline')] }])
  run(['question', 'How long do we keep the photos?', '--text', 'They show where a bike was left, if somebody complains. After a month few do. I would remove them after 90 days: that is 54 GB at most, and it grows for ever if they stay.', '--attach', file('storage.json', { type: 'cost', items: [{ what: 'Photos kept after a year', unit: 'GB', before: 216, now: 54, how: 'estimated', from: '18 GB each month' }] })])
  run(['no-issues']); console.log(path.join(home, id))
} catch (e) { stop(e.message) } finally { fs.rmSync(work, { recursive: true, force: true }) }
