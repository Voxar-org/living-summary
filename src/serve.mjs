// Shows summaries to this computer only, each at /<id>/, drawn from its data each time it is asked for, and saves what the reader chose and has seen beside it.
// A folder that has an index.html and no summary.json is shown as it is.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { read, save, valid } from './issues.mjs'
import { home, readJson, see, seenTo } from './store.mjs'
import { page } from './page.mjs'
import { esc } from './html.mjs'
import { answer } from './live.mjs'
import { typeOf } from './types.mjs'
const html = typeOf('x.html'), json = typeOf('x.json')
// Another website that is open in the same browser reaches this address too. It cannot give our name as both the host and the origin.
const ours = q => /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(q.headers.host || '') && (!q.headers.origin || q.headers.origin === 'http://' + q.headers.host) && q.headers['content-type'] === 'application/json'
export function serve(folder) {
  const root = path.resolve(folder), end = (r, code, type, body) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); r.end(body) }, no = (r, code, why) => end(r, code, 'text/plain', why)
  const summary = dir => readJson(path.join(dir, 'summary.json')), put = (q, r, dir, name) => {
    let body = ''
    q.setEncoding('utf8'); q.on('data', d => { if (body.length <= 1000) body += d }); q.on('end', () => {
      if (!ours(q)) return no(r, 403, 'Not from this page')
      let c; try { c = body.length <= 1000 && JSON.parse(body) } catch { /* Not JSON: not a choice, as below. */ }
      try {
        if (name === 'seen.json') { const s = summary(dir); if (!s || c?.id !== s.id || !s.turns.some(t => t.id === c.turn)) return no(r, 400, 'Not a turn'); see(s, c.turn) } else { if (!c || !valid(c.id, c)) return no(r, 400, 'Not a choice'); save(dir, [[c.id, c]]) }
        end(r, 200, json, '{}')
      } catch (e) { console.error(e); no(r, 500, 'Not saved') }
    })
  }
  const front = () => { const l = fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'summary.json'))).map(d => summary(path.join(root, d))).sort((a, b) => a.at < b.at ? 1 : -1); return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Summaries</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{color-scheme:light dark}body{font:18px/1.5 system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 20px}a{display:block;padding:12px 0;color:inherit}</style><h1>Summaries</h1>${l.map(s => `<a href="/${esc(s.id)}/">${esc(s.title)}</a>`).join('') || '<p>None yet.</p>'}</html>` }
  return http.createServer((q, r) => {
    if (answer(q, r, root)) return
    let at; try { at = path.posix.normalize('/' + decodeURIComponent(q.url.split('?')[0])) } catch { return no(r, 400, 'Not an address') }
    const f = path.join(root, at), dir = path.dirname(f), name = path.basename(f)
    // A copied app is only at its own origin, never at this one, where it could choose for the reader.
    if (!f.startsWith(root) || /^\/[^/]+\/live(\/|$)/i.test(at)) return no(r, 404, 'Not found')
    try {
      if (at === '/living-summary') return no(r, 200, root)
      if (at === '/drawings/') return end(r, 200, html, page({ summaries: [], drawings: true, title: 'Which drawing to use when' }))
      if (['choices.json', 'seen.json'].includes(name) && fs.existsSync(dir) && ['summary.json', 'index.html'].some(x => fs.existsSync(path.join(dir, x)))) return q.method === 'PUT' ? put(q, r, dir, name) : end(r, 200, json, JSON.stringify(name === 'seen.json' ? {} : read(dir)))
      if (at.endsWith('/')) { const s = summary(f); if (s) return end(r, 200, html, page({ summaries: [{ ...s, seen: seenTo(s) }], choices: read(f), about: '' })); if (at === '/' && !fs.existsSync(path.join(f, 'index.html'))) return root === path.resolve(home()) ? end(r, 200, html, front()) : no(r, 404, 'Not found') }
    } catch (e) { console.error(e); return no(r, 500, e.message) }
    const file = at.endsWith('/') ? path.join(f, 'index.html') : f; fs.readFile(file, (e, d) => e ? no(r, 404, 'Not found') : end(r, 200, typeOf(file), d))
  })
}
