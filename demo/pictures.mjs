// Photographs the tool for the demo page: each place in demo/places as it was in the version just before a change (was), as it is, and in one version between them where a turn needs it (then). node demo/pictures.mjs <new folder>, which gets before/, now/ and then/. The demo page shows the ones in demo/pictures, so that it can be made without the old versions.
// A place has a tiny summary of its own, and what the reader wrote and has seen in it.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const here = fileURLToPath(new URL('.', import.meta.url)), run = promisify(execFile), out = process.argv[2] && path.resolve(process.argv[2]), work = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-pictures-')))
const put = (dir, f, data) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, f), JSON.stringify(data)) }
try {
  if (!out || fs.existsSync(out)) throw new Error('Give a new folder: node demo/pictures.mjs <new folder>')
  await Promise.all(fs.readdirSync(path.join(here, 'places')).map(async f => {
    const file = path.join(here, 'places', f), name = f.replace('.mjs', ''), { was, then, summary: s, comments = {}, seen } = await import(pathToFileURL(file).href), home = path.join(work, name), dir = path.join(home, s.id), at = s.turns.at(-1).at
    put(dir, 'summary.json', { repo: '/tiny', branches: ['main'], details: {}, at, ...s }); put(dir, 'choices.json', {}); if (seen) put(dir, 'seen.json', { [s.id]: { turn: seen, before: null } })
    // What was written on it is only in the newest: the page took no comments there before, or had them elsewhere.
    for (const [side, version] of [['before', was], ...(then ? [['then', then]] : []), ['now']]) {
      put(dir, 'comments.json', version ? {} : comments); const to = path.join(work, 'shot', name, side); await run(process.execPath, [path.join(here, 'shoot.mjs'), file, to, '--home', home, '--summary', s.id, ...(version ? ['--now', version] : [])])
      fs.mkdirSync(path.join(out, side), { recursive: true }); fs.copyFileSync(path.join(to, 'now', name + '.png'), path.join(out, side, name + '.png'))
    }
    console.log(name)
  }))
} catch (e) { console.error(e.stderr ? String(e.stderr) : e.message); process.exitCode = 1 } finally { fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }) }
