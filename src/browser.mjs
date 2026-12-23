// Photographs a page with an installed browser, with nothing to install: Node's own WebSocket talks to it.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
<<<<<<< HEAD
const known = ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/chromium', '/usr/bin/brave-browser',
  ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].map(k => process.env[k]).filter(Boolean).flatMap(d => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe', 'BraveSoftware/Brave-Browser/Application/brave.exe'].map(f => path.join(d, f)))]
=======
const known = ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/chromium', '/usr/bin/brave-browser']
>>>>>>> origin/claude/project-thread-t9wq1c
// The same by name, for where they are found by it: Linux, and the containers of claude.ai.
const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'brave-browser', 'microsoft-edge']
const called = () => { const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean); for (const n of names) for (const d of dirs) { const f = path.join(d, n); if (fs.existsSync(f)) return f } }
export const findBrowser = () => { const f = process.env.BROWSER || known.find(f => fs.existsSync(f)) || called(); if (!f) throw new Error('No browser found. Set BROWSER to the path of one made from Chromium.'); return f }
// shots: [{ url, file, width, scale, scheme }]. Each is the whole page, from its top to its end.
// With a height it is an app in a window of that size, which goes on drawing after it has loaded: photographed again until it has stood still for a while and drawn(file) says that there is something on it. The answer says for each if there was (drawn), how long after loading (ms), and else what went wrong first (error).
const LATE = 15000, STILL = 700, pause = ms => new Promise(r => setTimeout(r, ms))
export async function photograph(shots) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-browser-')), p = spawn(findBrowser(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }), over = new Promise(r => p.once('exit', r))
  let ws
  try {
    const address = await new Promise((r, no) => { let o = ''; const late = setTimeout(() => no(new Error('The browser did not start')), 60000); p.once('error', no); p.once('exit', () => no(new Error('The browser did not start: ' + o.trim().split('\n').at(-1)))); p.stderr.on('data', d => { o += d; const m = o.match(/listening on (ws:\S+)/); if (m) { clearTimeout(late); r(m[1]) } }) })
    ws = new WebSocket(address); await new Promise((r, no) => { ws.onopen = r; ws.onerror = () => no(new Error('The browser does not answer')) })
    let n = 0; const wait = new Map(), hear = new Set()
    ws.onmessage = e => { const m = JSON.parse(e.data), w = wait.get(m.id); if (w) { wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result) } else for (const f of hear) f(m) }
    const send = (method, params = {}, sessionId) => new Promise((r, no) => { wait.set(++n, [r, no]); ws.send(JSON.stringify({ id: n, method, params, sessionId })) })
    const one = async ({ url, file, width = 390, height: window, scale = 2, scheme = 'light', drawn }) => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true }), size = height => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }, s)
      let error; const wrong = m => { if (m.sessionId !== s || error) return; if (m.method === 'Runtime.exceptionThrown') error = m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text; if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') error = `${m.params.entry.text} ${m.params.entry.url || ''}`.trim() }
      if (window) { hear.add(wrong); await send('Runtime.enable', {}, s); await send('Log.enable', {}, s) }
      await size(window || 844); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] }, s); await send('Page.enable', {}, s)
      const loaded = new Promise(r => { const f = m => { if (m.sessionId === s && m.method === 'Page.loadEventFired') { hear.delete(f); r() } }; hear.add(f) })
      const { errorText } = await send('Page.navigate', { url }, s); if (errorText) throw new Error(`${url}: ${errorText}`)
      await Promise.race([loaded, new Promise((_, no) => setTimeout(no, 30000, new Error(`${url} did not finish loading`)).unref())])
      const run = expression => send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s).then(r => r.result.value)
      const take = async () => { const { data } = await send('Page.captureScreenshot', { format: 'png' }, s); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(data, 'base64')); return data }
      if (window) {
        // A caret that blinks never stands still.
        await run(`{ const c = new CSSStyleSheet(); c.replaceSync('*{caret-color:transparent!important}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, c] }`)
        const start = performance.now(); let was, since, seen, ms = null
        for (;;) { const now = performance.now(), data = await take(); if (data !== was) { was = data; since = now; if (ms === null && drawn(file)) { ms = Math.round(now - start); seen = data } } if ((ms !== null && now - since > STILL) || now - start > LATE) break; await pause(100) }
        hear.delete(wrong); await send('Target.closeTarget', { targetId }); return { drawn: ms !== null && (was === seen || drawn(file)), ms: ms ?? Math.round(performance.now() - start), error }
      }
      const height = await run(`(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode().catch(() => {}))]); return Math.ceil(document.documentElement.getBoundingClientRect().height) })()`)
      await size(Math.max(1, Math.min(height, 8000))); await run('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120))))')
      await take(); await send('Target.closeTarget', { targetId })
    }
    // An app is waited for, so a few at a time.
    const seen = [], left = [...shots.entries()]; await Promise.all(Array.from({ length: shots.every(s => s.height) ? 4 : 1 }, async () => { for (let next; (next = left.shift());) seen[next[0]] = await one(next[1]) })); return seen
  } finally {
    // Asked to end by itself, it takes its helpers along. One that is only killed leaves them, and they go on writing in the folder that is removed here.
    const ended = ms => Promise.race([over, new Promise(r => setTimeout(r, ms).unref())])
    if (ws?.readyState === WebSocket.OPEN) { ws.send(JSON.stringify({ id: 0, method: 'Browser.close' })); await ended(3000) }
    ws?.close(); p.kill(); await ended(3000)
    // The pictures are taken by now, so a folder that cannot be removed is no reason to fail.
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }) } catch (e) { console.error(`${dir} could not be removed: ${e.message}`) }
  }
}
