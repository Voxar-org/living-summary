// Shows summaries to this computer only, each at /<id>/, drawn from its data each time it is asked for, and saves what the reader chose and has seen beside it.
// A folder that has an index.html and no summary.json is shown as it is.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { read, save, valid } from './issues.mjs'
import * as comments from './comments.mjs'
import { home, load, see, seenTo } from './store.mjs'
import { page } from './page.mjs'
import * as project from './project.mjs'
import { esc } from './html.mjs'
import { answer } from './live.mjs'
import { typeOf } from './types.mjs'
const html = typeOf('x.html'), json = typeOf('x.json')
// Another website that is open in the same browser reaches this address too. It cannot give our name as both the host and the origin.
const here = q => /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(q.headers.host || '')
const ours = q => here(q) && (!q.headers.origin || q.headers.origin === 'http://' + q.headers.host) && q.headers['content-type'] === 'application/json'
// The most a request may hold, by the file it is for.
const most = { 'choices.json': 1000, 'comments.json': 16000, 'seen.json': 1000, 'sent.json': 1000 }
// How long the reader has to be still before the agent gets what they wrote, and how long something half written may hold what is saved, in ms.
const still = +(process.env.LIVING_SUMMARY_QUIET || 10000), longest = 120000
const projectAt = name => `/projects/${path.basename(project.folderOf(name))}/`
// What is not served here. A copied app is only at its own origin, never at this one, where it could choose for the reader. The pictures from sessions are for the agent alone, and so are the summaries that were taken away and those that a project gathered.
// Windows knows a file by more names than one: with \, with a dot or a space at the end, and with : and more after it. No address of ours has those.
export const hidden = at => /^\/([^/]+\/live|past|data|removed|projects\/(names\.json|[^/]+\/sources))(\/|$)/i.test(at) || /[\\:]|[. ](\/|$)/.test(at)
export function serve(folder) {
  const root = path.resolve(folder), end = (r, code, type, body) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "frame-ancestors 'none'" }); r.end(body) }, no = (r, code, why) => end(r, code, 'text/plain', why)
  // The agents that wait for comments, by folder. Each holds its connection open, so one that was stopped in any way is gone from here at once.
  const listeners = new Map(), listen = (q, r, dir) => {
    const l = listeners.get(dir) || new Set(); listeners.set(dir, l); l.add(r); r.on('close', () => l.delete(r)); r.writeHead(200, { 'cache-control': 'no-store' }); r.flushHeaders(); comments.unread(dir) ? r.end('sent') : soon(dir)
  }
  // What the reader wrote goes to whoever listens when they have been still for a while. busy: when they were last seen writing something more.
  const busy = new Map(), timers = new Map()
  // How long until then, or nothing when there is nothing new or nobody to give it to.
  const left = dir => { const s = listeners.get(dir)?.size && summary(dir), last = s && comments.news(s, dir).at, now = Date.now(); if (!last) return; const at = Math.min(now, Date.parse(last)); return Math.max(at + still, Math.min((busy.get(dir) || 0) + still, at + longest)) - now }
  const soon = dir => { clearTimeout(timers.get(dir)); const ms = left(dir); if (ms !== undefined) timers.set(dir, setTimeout(() => { try { left(dir) > 0 ? soon(dir) : send(dir) } catch (e) { console.error(e) } }, Math.max(0, ms))) }
  const send = dir => { comments.send(dir); for (const r of listeners.get(dir) || []) r.end('sent') }
  const summary = dir => load(path.join(dir, 'summary.json')), put = (q, r, dir, name) => {
    let body = ''
    q.setEncoding('utf8'); q.on('data', d => { if (body.length <= most[name]) body += d }); q.on('end', () => {
      if (!ours(q)) return no(r, 403, 'Not from this page')
      let c; try { c = body.length <= most[name] && JSON.parse(body) } catch { /* Not JSON: not a choice, as below. */ }
      try {
        if (name === 'sent.json') { const s = summary(dir); if (!s || comments.news(s, dir).at) send(dir) }
        else if (name === 'comments.json') { if (!c || !comments.valid(c.id, c)) return no(r, 400, 'Not a comment'); comments.save(dir, [[c.id, c]]) }
        else if (name === 'seen.json') { const s = summary(dir); if (!s || c?.id !== s.id || !s.turns.some(t => t.id === c.turn)) return no(r, 400, 'Not a turn'); see(s, c.turn, dir) }
        else { if (!c || !valid(c.id, c)) return no(r, 400, 'Not a choice'); save(dir, [[c.id, c]]) }
        if (name === 'comments.json' || name === 'choices.json') soon(dir)
        end(r, 200, json, '{}')
      } catch (e) { console.error(e); no(r, 500, 'Not saved') }
    })
  }
  const front = () => { const l = fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'summary.json'))).map(d => summary(path.join(root, d))).sort((a, b) => a.at < b.at ? 1 : -1); return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Summaries</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{color-scheme:light dark}body{font:18px/1.5 system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 20px}a{display:block;padding:12px 0;color:inherit}</style><h1>Summaries</h1>${[...new Set(l.map(project.projectOf))].map(n => [n, project.sessions(n).length]).filter(([, n]) => n > 1).map(([n, k]) => `<a href="${projectAt(n)}"><b>${esc(n)}</b>, ${k} sessions</a>`).join('')}${l.map(s => `<a href="/${esc(s.id)}/">${esc(s.title)}</a>`).join('') || '<p>None yet.</p>'}</html>` }
  return http.createServer((q, r) => {
    if (answer(q, r, root)) return
    // A website can point a name of its own at this computer and then read what is answered. It cannot make the browser ask for ours.
    if (!here(q)) return no(r, 403, 'Not an address of this computer')
    let at; try { at = path.posix.normalize('/' + decodeURIComponent(q.url.split('?')[0])) } catch { return no(r, 400, 'Not an address') }
    const f = path.join(root, at), dir = path.dirname(f), name = path.basename(f)
    if (!f.startsWith(root.endsWith(path.sep) ? root : root + path.sep) || hidden(at)) return no(r, 404, 'Not found')
    try {
      if (at === '/living-summary') return no(r, 200, root)
      const p = root === path.resolve(home()) && at.match(/^\/projects\/([a-z0-9-]+)\/$/)?.[1], called = p && fs.readdirSync(root).map(d => summary(path.join(root, d))).filter(Boolean).map(project.projectOf).find(n => projectAt(n) === at)
      if (p) { if (!called) return no(r, 404, 'Not found'); const all = project.collect(called); project.gatherPictures(all, called); return end(r, 200, html, page({ project: { ...all, turns: all.turns.map(t => ({ ...t, href: fs.existsSync(path.join(root, t.id, 'summary.json')) ? `/${t.id}/` : t.artifact })) } })) }
      if (at === '/attachments/') return end(r, 200, html, page({ summaries: [], gallery: true, title: 'Which attachment to use when' }))
      if ((Object.hasOwn(most, name) || name === 'listen') && fs.existsSync(dir) && ['summary.json', 'index.html'].some(x => fs.existsSync(path.join(dir, x)))) {
        if (name === 'listen') return ours(q) ? listen(q, r, dir) : no(r, 403, 'Not from the command')
        if (q.method === 'PUT') return put(q, r, dir, name)
        if (name === 'comments.json' && q.url.endsWith('?writing')) busy.set(dir, Date.now())
        return end(r, 200, json, JSON.stringify(name === 'choices.json' ? read(dir) : name === 'comments.json' ? { ...comments.state(summary(dir), dir), listening: !!listeners.get(dir)?.size } : {}))
      }
      if (at.endsWith('/')) { const s = summary(f); if (s) return end(r, 200, html, page({ summaries: [{ ...s, seen: seenTo(s, f), ...(s.repo && { within: { name: project.projectOf(s), href: projectAt(project.projectOf(s)) } }) }], choices: read(f), comments: comments.read(f), about: '' })); if (at === '/' && !fs.existsSync(path.join(f, 'index.html'))) return root === path.resolve(home()) ? end(r, 200, html, front()) : no(r, 404, 'Not found') }
    } catch (e) { console.error(e); return no(r, 500, e.message) }
    const file = at.endsWith('/') ? path.join(f, 'index.html') : f; fs.readFile(file, (e, d) => e ? no(r, 404, 'Not found') : end(r, 200, typeOf(file), d))
  })
}
