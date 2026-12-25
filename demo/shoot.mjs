// Photographs a place on the page of a summary, in this version of the tool and in an earlier one:
//   node demo/shoot.mjs <place.mjs> <folder> [--before <commit>] [--now <commit>] [--home <home>] [--summary <id>]
// place.mjs: export const size = [1200, 800], scheme = 'dark', height = 400 (the picture ends there, above the buttons that float over the page); export default async ({ p, show, url, tool, home, wait }) => { … }: what to do on the page (p, a Puppeteer page) until it shows the place. show(words, { among, top, marks }) scrolls to the first section with the words, top points down, and lets go of the turns unless marks. What it returns goes to p.screenshot, such as { fullPage: true }.
// The pictures are <folder>/before/<place>.png and <folder>/now/<place>.png, as a pair takes them. Without --home the summary is the made-up one of the bike app.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { openBrowser } from '../test/open.mjs'
import { command, root, toolIn } from './command.mjs'

const wait = ms => new Promise(r => setTimeout(r, ms)), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-shoot-'))), word = { type: 'string' }
// The tool as it was in a commit, or as it stands here.
function toolOf(commit) {
  if (!commit) return toolIn(root)
  const to = path.join(tmp, 'tool-' + commit.replace(/\W/g, '-')); fs.mkdirSync(to); let tar; try { tar = execFileSync('git', ['-C', root, 'archive', commit], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }) } catch { throw new Error(`There is no commit "${commit}"`) }
  execFileSync('tar', ['-xf', '-'], { cwd: to, input: tar }); return toolIn(to)
}
// The summary for that version: without what it did not know yet, and with the names it had.
function homeFor(tool, from, to) {
  fs.cpSync(from, to, { recursive: true }); const drawings = fs.existsSync(path.join(tool, 'src/attachments')) ? null : path.join(tool, 'src/drawings'), kinds = fs.readdirSync(drawings || path.join(tool, 'src/attachments')).map(f => f.replace('.mjs', '')), asks = /asks/.test(fs.readFileSync(path.join(tool, 'src/issues.mjs'), 'utf8'))
  for (const d of fs.readdirSync(to)) {
    const f = path.join(to, d, 'summary.json'); if (!fs.existsSync(f)) continue; const s = JSON.parse(fs.readFileSync(f, 'utf8'))
    const fit = x => { const { attachments: a, ...rest } = x; if (!a) return x; const l = a.filter(d => kinds.includes(d.type)); return { ...rest, ...(l.length && { [drawings ? 'draw' : 'attachments']: l }) } }
    s.parts = s.parts.map(fit); if (s.issues) s.issues = s.issues.filter(i => asks || !i.asks).map(fit); fs.writeFileSync(f, JSON.stringify(s))
  }
  return to
}
async function shoot(side, commit, { place, name, out, from, id, browser }) {
  const tool = toolOf(commit), home = homeFor(tool, from, path.join(tmp, 'home-' + side)), [run, words, how] = command(['serve', '--port', '0'], { env: { LIVING_SUMMARY_HOME: home }, tool }), server = spawn(run, words, { ...how, stdio: ['ignore', 'pipe', 'pipe'] }), over = new Promise(r => server.once('close', r))
  try {
    const address = await new Promise((r, no) => { let said = ''; server.once('exit', () => no(new Error(`The server of ${commit || 'this version'} did not start: ${said.trim().split('\n')[0]}`))); for (const s of [server.stdout, server.stderr]) s.on('data', x => { said += x; const m = said.match(/http:\/\/[^/\s]+/); if (m) r(m[0]) }) })
    const p = await (await browser.createBrowserContext()).newPage(), [width, height] = place.size || [1200, 800], url = `${address}/${id}/`; p.on('pageerror', e => console.error(`${side}: ${e.message}`))
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: place.scheme || 'dark' }]); await p.setViewport({ width, height, deviceScaleFactor: 2, ...(width < 500 && { isMobile: true, hasTouch: true }) }); await p.goto(url, { waitUntil: 'load' }); await wait(800)
    const show = async (words, { among = '.part', top = 72, marks } = {}) => { await p.evaluate((words, among, top, marks) => { document.documentElement.style.scrollBehavior = 'auto'; if (!marks) for (const b of document.querySelectorAll('.rail [data-turn][aria-pressed=true]')) b.click(); const e = [...document.querySelectorAll(among)].find(e => e.textContent.includes(words)); scrollTo(0, e.getBoundingClientRect().top + scrollY - top) }, words, among, top, marks); await wait(700) }
    const more = await place.default({ p, show, url, tool, home, id, wait }), file = path.join(out, side, name + '.png'); fs.mkdirSync(path.dirname(file), { recursive: true }); await p.screenshot({ path: file, ...(place.height && { captureBeyondViewport: false, clip: { x: 0, y: await p.evaluate(() => scrollY), width, height: place.height } }), ...more }); return file
  } finally { server.kill(); await over }
}

let browser
try {
  const { values: o, positionals: [file, out] } = parseArgs({ allowPositionals: true, options: { before: word, now: word, home: word, summary: word } }); if (!file || !out) throw new Error('Give a place and a folder: node demo/shoot.mjs <place.mjs> <folder> [--before <commit>]')
  const place = await import(pathToFileURL(path.resolve(file)).href), from = o.home ? path.resolve(o.home) : path.join(tmp, 'demo'); if (!o.home) execFileSync(process.execPath, [fileURLToPath(new URL('make.mjs', import.meta.url)), from], { stdio: ['ignore', 'ignore', 'inherit'] })
  const what = { place, name: path.basename(file).replace(/\.\w+$/, ''), out: path.resolve(out), from, id: o.summary || fs.readdirSync(from).find(d => fs.existsSync(path.join(from, d, 'summary.json'))) }; browser = await openBrowser()
  for (const [side, commit] of [...(o.before ? [['before', o.before]] : []), ['now', o.now]]) console.log(await shoot(side, commit, { ...what, browser }))
} catch (e) { console.error(e.message); process.exitCode = 1 } finally { await browser?.close(); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }) }
