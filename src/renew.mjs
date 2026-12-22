// Keeps the local server running, and starts it again when the tool itself has changed. It runs for days, and would otherwise mix its old code with new files.
// The server is a process of its own (this file, started by itself), so that a change that cannot run yet leaves the one that waits for the next.
import fs from 'node:fs'
import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const me = fileURLToPath(import.meta.url), src = fileURLToPath(new URL('.', import.meta.url))
const version = () => fs.readdirSync(src, { recursive: true }).map(f => { const s = fs.statSync(src + f, { throwIfNoEntry: false }); return s && `${f} ${s.mtimeMs} ${s.size}` }).join('\n')
export function keepServing(port) {
  let child, from, seen, stopped = false
  process.once('exit', () => { stopped = true; child?.kill() }); for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(s, () => process.exit())
  return new Promise((ready, no) => {
    let first = true
    const start = () => {
      let served = false; from = version(); child = fork(me, [String(port)])
      child.on('message', m => { if (m.port) { served = true; port = m.port; if (first) { first = false; ready(port) } } else if (first) { stopped = true; no(new Error(m.error)) } else console.error(m.error) })
      // One that never served waits for the next change.
      child.once('exit', () => { child = null; if (stopped) return; if (first) { stopped = true; return no(new Error('The server did not start')) } if (served || version() !== from) setTimeout(() => { if (!stopped && !child) start() }, served && version() === from ? 1000 : 0) })
    }
    start(); const looking = setInterval(() => {
      if (stopped) return clearInterval(looking)
      // Only when nothing has changed since the last look, so that all of a change is there.
      const now = version(), still = now === seen; seen = now; if (now !== from && still) child ? child.kill() : start()
    }, 500)
  })
}
if (process.argv[1] === me && process.send) {
  process.on('disconnect', () => process.exit())
  const port = +process.argv[2], { serve } = await import('./serve.mjs'), { home } = await import('./store.mjs'), server = serve(home())
  server.once('error', e => process.send({ error: e.code === 'EADDRINUSE' ? `Port ${port} is taken. Choose another with --port` : e.message }, () => process.exit(1)))
  server.listen(port, '127.0.0.1', () => process.send({ port: server.address().port }))
}
