// Shows a folder to this computer only, and saves the choices made on its page in choices.json: node src/serve.mjs <folder> [port]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { read, save, valid } from './issues.mjs'
const types = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' }
// Another website that is open in the same browser reaches this address too. It cannot give our name as both the host and the origin.
const ours = q => /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(q.headers.host || '') && (!q.headers.origin || q.headers.origin === 'http://' + q.headers.host) && q.headers['content-type'] === 'application/json'
export function serve(folder) {
  const root = path.resolve(folder), end = (r, code, type, body) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); r.end(body) }
  const choose = (q, r) => {
    let body = ''
    q.setEncoding('utf8'); q.on('data', d => { if (body.length <= 1000) body += d }); q.on('end', () => {
      if (!ours(q)) return end(r, 403, 'text/plain', 'Not from this page')
      let c; try { c = body.length <= 1000 && JSON.parse(body) } catch { /* Not JSON: not a choice, as below. */ }
      if (!c || !valid(c.id, c)) return end(r, 400, 'text/plain', 'Not a choice')
      try { save(root, [[c.id, c]]); end(r, 200, types['.json'], '{}') } catch (e) { console.error(e); end(r, 500, 'text/plain', 'Not saved') }
    })
  }
  return http.createServer((q, r) => {
    const at = path.normalize('/' + decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')), f = path.join(root, at)
    if (at === '/choices.json') {
      if (q.method === 'PUT') return choose(q, r)
      try { return end(r, 200, types['.json'], JSON.stringify(read(root))) } catch (e) { console.error(e); return end(r, 500, 'text/plain', 'choices.json cannot be read') }
    }
    fs.readFile(f, (e, d) => end(r, e ? 404 : 200, types[path.extname(f)] || 'application/octet-stream', e ? 'Not found' : d))
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const port = +(process.argv[3] || 8197)
  serve(process.argv[2] || 'out').listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))
}
