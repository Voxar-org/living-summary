// The local server answers only this computer's own names, and no other page may show it in a frame.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { serve } from '../skills/living-summary/src/serve.mjs'
import { temp } from './desk.mjs'
import { task } from './fixture.mjs'

const begin = async t => {
  const home = temp(t, 'ls-local-'); for (const d of ['bikes', 'removed/old', 'removed/old/live/0123456789abcdef', 'data', 'projects/bikes/sources']) fs.mkdirSync(path.join(home, d), { recursive: true })
  for (const d of ['bikes', 'removed/old']) fs.writeFileSync(path.join(home, d, 'summary.json'), JSON.stringify(task))
  fs.writeFileSync(path.join(home, 'removed/old/live/0123456789abcdef/index.html'), 'An app'); for (const f of ['data/a.json', 'projects/names.json', 'projects/bikes/sources/a.json']) fs.writeFileSync(path.join(home, f), '{}')
  const h = serve(home); await new Promise(r => h.listen(0, '127.0.0.1', r)); t.after(() => { h.closeAllConnections(); h.close() }); const { port } = h.address()
  return { port, get: (at, host = `127.0.0.1:${port}`) => new Promise((r, no) => http.get({ host: '127.0.0.1', port, path: at, headers: { host } }, a => { let body = ''; a.setEncoding('utf8'); a.on('data', d => { body += d }); a.on('end', () => r({ code: a.statusCode, body, headers: a.headers })) }).on('error', no)) }
}
test('a name of a website that leads to this computer gets nothing', async t => {
  const { port, get } = await begin(t); for (const at of ['/bikes/', '/bikes/summary.json', '/bikes/comments.json', '/living-summary']) for (const host of ['example.com', `example.com:${port}`, `localhost.example.com:${port}`]) { const a = await get(at, host); assert.equal(a.code, 403, host + at); assert.doesNotMatch(a.body, /bikes/i) }
  for (const host of [`127.0.0.1:${port}`, `localhost:${port}`]) assert.equal((await get('/bikes/', host)).code, 200, host)
})
test('no other page can show a summary in a frame', async t => { const { get } = await begin(t); assert.match((await get('/bikes/')).headers['content-security-policy'], /frame-ancestors 'none'/) })
test('what was taken away, and what is known of the data, is not served', async t => {
  const { get } = await begin(t); for (const at of ['/removed/old/', '/removed/old/summary.json', '/removed/old/live/0123456789abcdef/index.html', '/data/a.json', '/x/../data/a.json', '/Removed/old/', '/projects/names.json', '/projects/bikes/sources/a.json']) assert.equal((await get(at)).code, 404, at)
})
