// Photographs the places in demo/places as they were in the version just before a change, and as they are: node demo/pictures.mjs <new folder>. The manual shows the ones in demo/pictures. The page is cut above the buttons that float over it.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { bikes } from './kit.mjs'

const here = new URL('.', import.meta.url).pathname, run = promisify(execFile), out = process.argv[2] && path.resolve(process.argv[2]), home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-pictures-')))
try {
  if (!out || fs.existsSync(out)) throw new Error('Give a new folder: node demo/pictures.mjs <new folder>')
  // The issue without its picture, which would fill the place.
  const f = path.join(home, bikes(home), 'summary.json'), s = JSON.parse(fs.readFileSync(f, 'utf8')); for (const i of s.issues) if (!i.asks) delete i.attachments; fs.writeFileSync(f, JSON.stringify(s))
  await Promise.all(fs.readdirSync(here + 'places').map(async f => { const { was } = await import('./places/' + f); console.log((await run(process.execPath, [here + 'shoot.mjs', here + 'places/' + f, out, '--home', home, '--before', was])).stdout.trim()) }))
} catch (e) { console.error(e.stderr ? String(e.stderr) : e.message); process.exitCode = 1 } finally { fs.rmSync(home, { recursive: true, force: true }) }
