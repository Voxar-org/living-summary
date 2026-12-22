// Photographs a page with an installed browser, with nothing to install: Node's own WebSocket talks to it.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
const known = ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/chromium', '/usr/bin/brave-browser']
export const findBrowser = () => { const f = process.env.BROWSER || known.find(f => fs.existsSync(f)); if (!f) throw new Error('No browser found. Set BROWSER to the path of one made from Chromium.'); return f }
// shots: [{ url, file, width, scale, scheme }]. Each is the whole page, from its top to its end.
export async function photograph(shots) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-browser-')), p = spawn(findBrowser(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }), over = new Promise(r => p.once('exit', r))
  let ws
  try {
    const address = await new Promise((r, no) => { let o = ''; const late = setTimeout(() => no(new Error('The browser did not start')), 15000); p.once('error', no); p.once('exit', () => no(new Error('The browser did not start: ' + o.trim().split('\n').at(-1)))); p.stderr.on('data', d => { o += d; const m = o.match(/listening on (ws:\S+)/); if (m) { clearTimeout(late); r(m[1]) } }) })
    ws = new WebSocket(address); await new Promise((r, no) => { ws.onopen = r; ws.onerror = () => no(new Error('The browser does not answer')) })
    let n = 0; const wait = new Map(), hear = new Set()
    ws.onmessage = e => { const m = JSON.parse(e.data), w = wait.get(m.id); if (w) { wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result) } else for (const f of hear) f(m) }
    const send = (method, params = {}, sessionId) => new Promise((r, no) => { wait.set(++n, [r, no]); ws.send(JSON.stringify({ id: n, method, params, sessionId })) })
    for (const { url, file, width = 390, scale = 2, scheme = 'light' } of shots) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true }), size = height => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }, s)
      await size(844); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] }, s); await send('Page.enable', {}, s)
      const loaded = new Promise(r => { const f = m => { if (m.sessionId === s && m.method === 'Page.loadEventFired') { hear.delete(f); r() } }; hear.add(f) })
      const { errorText } = await send('Page.navigate', { url }, s); if (errorText) throw new Error(`${url}: ${errorText}`)
      await Promise.race([loaded, new Promise((_, no) => setTimeout(no, 30000, new Error(`${url} did not finish loading`)).unref())])
      const run = expression => send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s).then(r => r.result.value)
      const height = await run(`(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode().catch(() => {}))]); return Math.ceil(document.documentElement.getBoundingClientRect().height) })()`)
      await size(Math.max(1, Math.min(height, 8000))); await run('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120))))')
      const { data } = await send('Page.captureScreenshot', { format: 'png' }, s); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(data, 'base64')); await send('Target.closeTarget', { targetId })
    }
  } finally { ws?.close(); p.kill(); await Promise.race([over, new Promise(r => setTimeout(r, 3000).unref())]); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }) }
}
