// seen: as for a reader who saw all but the last three. Without it, as for one who opens it for the first time, for whom every turn is new and outlined.
// How long the page takes with n entries, in an emulated phone (390 wide, a processor 4 times slower) and on this computer. The database is a stand-in, so reading over the network is not in it.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { openBrowser } from './open.mjs'
import { made } from './made.mjs'
import { sharedPage } from '../skills/living-summary/src/shell.mjs'
const html = await sharedPage('Made-up work'), stub = fs.readFileSync(new URL('database.js', import.meta.url), 'utf8'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-measure-')), browser = await openBrowser()
const [sizes, slows = '1,4', who = 'seen'] = process.argv.slice(2)
for (const n of sizes.split(',').map(Number)) for (const slow of slows.split(',').map(Number)) {
  const list = made(n), json = JSON.stringify(list), f = path.join(dir, 'index.html'), p = await browser.newPage(); fs.writeFileSync(f, html.replace('<head>', `<head><script>window.testEntries=${json.replaceAll('<', '\\u003c')}</script><script>${stub}</script>${who === 'seen' ? `<script>window.testStore.seen = new Map([['shared', { turn: 't-${n - 4}', before: null }]])</script>` : ''}`))
  await p.setViewport({ width: slow > 1 ? 390 : 1200, height: 844 }); await p.emulateCPUThrottling(slow); await p.goto('file://' + f, { timeout: 180000 }); await p.waitForFunction(() => window.sharedTimes.begin, { timeout: 180000 })
  const s = await p.evaluate(async () => { const t = performance.now(); scrollBy(0, 800); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return { ...window.sharedTimes, scroll: performance.now() - t } })
  console.log(`${n} entries, ${(json.length / 1e6).toFixed(1)} MB, ${slow > 1 ? 'phone   ' : 'computer'}, ${who}: put together ${Math.round(s.fold)} ms, draw ${Math.round(s.draw)} ms, start ${Math.round(s.begin)} ms, one scroll step ${Math.round(s.scroll)} ms`); await p.close()
}
await browser.close(); fs.rmSync(dir, { recursive: true })
