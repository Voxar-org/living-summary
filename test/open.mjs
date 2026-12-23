import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
// Starts the browser the tests use: the one named in BROWSER, or the first of these that is installed.
import { findBrowser } from '../skills/living-summary/src/browser.mjs'
import puppeteer from 'puppeteer-core'
// A computer without a mouse, such as a container, says that it is touched. The tests are of a page with a mouse, except where they ask for touch.
const mouse = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'
// And one that is set to show no animations, such as a Windows server, would show none here, where many tests are of how things move.
const moves = '--force-prefers-no-reduced-motion'
export const openBrowser = () => {
  return puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ['--no-first-run', mouse, moves] })
}
// A glide is over: until then the browser's own picture of the page lies over it, and takes every press.
export const glided = async p => { await new Promise(r => setTimeout(r, 200)); await p.waitForFunction(() => !document.getAnimations().some(a => a.effect?.pseudoElement?.startsWith('::view-transition'))); await new Promise(r => setTimeout(r, 50)) }

// The page in a folder as another website has it: its files, and an answer of this kind to all else.
export async function website(t, dir, code) {
  const s = http.createServer((q, r) => { const f = path.join(dir, q.url === '/' ? 'index.html' : path.normalize(new URL(q.url, 'http://x').pathname)), is = /\.(html|jpg)$/.test(f) && fs.existsSync(f); r.writeHead(is ? 200 : code, { 'content-type': f.endsWith('.jpg') ? 'image/jpeg' : 'text/html' }); r.end(is ? fs.readFileSync(f) : '') })
  await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections() }); return `http://127.0.0.1:${s.address().port}/`
}
