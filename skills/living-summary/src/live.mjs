// Live views: takes the app in, from a folder of static files or from an address on this computer, photographs it, and serves each copied folder.
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { everything } from './history.mjs'
import { holders, home, replace, slashed } from './store.mjs'
import { keepPicture, oneColour, sizeOf } from './pictures.mjs'
import { photograph } from './browser.mjs'
import { COPY, PATH, fits, goodCopy, sides } from './attachments/live.mjs'
import { typeOf } from './types.mjs'
const LIMIT = 100e6, MANY = 10000, PHONE = [390, 844], stop = m => { throw new Error(m) }, mb = n => Math.round(n / 1e6) + ' MB'
const foldersIn = dir => path.join(dir, 'live')

// ---- A folder, copied as it is and named after what is in it
// A project that nothing has to build is its own web page. Then its files are those that git has or would take, without the hidden ones.
const unbuilt = real => { if (!fs.existsSync(path.join(real, '.git')) || !fs.existsSync(path.join(real, 'index.html'))) return false; const p = path.join(real, 'package.json'); return !fs.existsSync(p) || !JSON.parse(fs.readFileSync(p, 'utf8')).scripts?.build }
const known = real => String(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: real, maxBuffer: 2 ** 28 })).split('\0').filter(f => f && !/(^|\/)\./.test(f) && fs.existsSync(path.join(real, f))).sort()
function filesOf(root) {
  const real = fs.realpathSync(root), out = []; let bytes = 0
  const walk = (dir, names = fs.readdirSync(dir).sort()) => { for (const n of names) {
    const f = path.join(dir, n), at = slashed(path.relative(real, f))
    if (/^\.(git|env.*)$/.test(n)) stop(`${root} has "${at}", so it is a project and not only its web build. Give the folder that the build makes`)
    const to = fs.realpathSync(f); if (to !== f && !to.startsWith(real + path.sep)) stop(`${root}: "${at}" is a link to something outside the folder`)
    const s = fs.statSync(f); if (s.isDirectory()) { walk(f); continue } if (!s.isFile()) continue
    out.push(at); bytes += s.size; if (out.length > MANY) stop(`${root} has more than ${MANY} files. Give only the web build`)
  } }
  walk(real, unbuilt(real) ? known(real) : undefined); if (bytes > LIMIT) stop(`${root} is ${mb(bytes)}, and a live view may be at most ${mb(LIMIT)}. Build it as for release, or leave out what the app does not need to start`)
  return { real, files: out }
}
function copy(folder, dir, cwd) {
  const root = path.resolve(cwd, folder); if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) stop(`There is no folder ${root}`)
  const { real, files } = filesOf(root), hash = createHash('sha256'); if (!files.includes('index.html')) stop(`${root} has no index.html. Give the folder of a web build`)
  for (const f of files) hash.update(f + '\0').update(createHash('sha256').update(fs.readFileSync(path.join(real, f))).digest())
  const id = hash.digest('hex').slice(0, 16), to = path.join(foldersIn(dir), id); if (fs.existsSync(to)) return id
  // Copied beside and moved, so that half a copy is never served.
  const part = `${to}.${process.pid}`; try { for (const f of files) { fs.mkdirSync(path.dirname(path.join(part, f)), { recursive: true }); fs.copyFileSync(path.join(real, f), path.join(part, f)) } replace(part, to) } finally { fs.rmSync(part, { recursive: true, force: true }) }
  return id
}
// Every side of every live view that is attached to some parts and issues.
const livesOf = all => all.flatMap(p => p.attachments || []).filter(d => d.type === 'live').flatMap(d => sides(d).map(k => d[k]))
// An app can be many MB, so what no part shows any longer is taken away.
export function tidy(s, dir) {
  const all = foldersIn(dir), used = new Set(livesOf(everything(s)).map(x => x.copy))
  for (const n of fs.existsSync(all) ? fs.readdirSync(all) : []) if (!used.has(n)) fs.rmSync(path.join(all, n), { recursive: true, force: true })
}

// ---- An address, on this computer only
const local = u => /^https?:$/.test(u.protocol) && /^(localhost|127\.0\.0\.1|[a-z0-9.-]+\.localhost)$/.test(u.hostname)
// Not every system knows the names that end in .localhost, so this computer is asked, by that name.
const get = u => new Promise((r, no) => { const q = (u.protocol === 'https:' ? https : http).get({ host: u.hostname.endsWith('localhost') ? 'localhost' : u.hostname, port: u.port, path: u.pathname + u.search, headers: { host: u.host, accept: 'text/html' }, rejectUnauthorized: false, timeout: 5000 }, a => { a.destroy(); r(a) }); q.on('timeout', () => q.destroy(new Error('no answer in 5 seconds'))); q.on('error', no) })
const framed = h => {
  const lists = [h['content-security-policy']].flat().join(',').split(',').map(p => p.split(';').map(x => x.trim()).find(x => /^frame-ancestors(\s|$)/i.test(x))).filter(Boolean)
  const shut = lists.find(l => !l.split(/\s+/).slice(1).some(s => s === '*' || s === 'http:' || /^(http:\/\/)?(\*|127\.0\.0\.1):\*$/.test(s)))
  return shut || (!lists.length && h['x-frame-options'] ? 'X-Frame-Options: ' + h['x-frame-options'] : null)
}
async function answers(address) {
  let u; try { u = new URL(address) } catch { return stop(`"${address}" is not an address, such as http://localhost:8081/bill`) }
  for (let n = 0; ; n++) {
    if (!local(u)) stop(`${address === u.href || n === 0 ? address : `${address} leads to ${u.href}, which`} is not on this computer. A live view takes only an address on this computer (localhost). For another, give the "folder" of its build`)
    const a = await get(u).catch(e => stop(`${u.href} does not answer (${e.code || e.message}). Start the app, or better, give the "folder" of its build`))
    if (a.statusCode >= 300 && a.statusCode < 400 && a.headers.location && n < 5) { u = new URL(a.headers.location, u); continue }
    if (a.statusCode >= 400) stop(`${u.href} answers ${a.statusCode}`)
    const shut = framed(a.headers); if (shut) stop(`${u.href} may not be shown in a frame (${shut}). Let the development server leave that out, or give the "folder" of its build`)
    return
  }
}
// The addresses in a summary that nothing answers at. Their live views show only the picture.
export const silent = async s => { const all = [...new Set(livesOf(holders(s)).map(x => x.address).filter(Boolean))]; return (await Promise.all(all.map(a => get(new URL(a)).then(() => null, () => a)))).filter(Boolean) }

// ---- Taking them in
const originOf = (id, port) => `http://${id}.localhost:${port}`
// parts: as an agent gives them. was: the parts that are kept. A side that is one of those stays as it is; the others are copied or asked, and photographed in light and dark.
export async function takeLive(parts, was, dir, cwd) {
  const img = path.join(dir, 'img'), shots = [], server = http.createServer((q, r) => { if (!answer(q, r, home())) r.end() }), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-live-'))
  const known = new Set(livesOf(was).map(s => JSON.stringify(s))), copied = s => fs.existsSync(path.join(foldersIn(dir), s.copy))
  const kept = (s, size) => known.has(JSON.stringify(s)) && fs.existsSync(path.join(img, s.img)) && (s.address || copied(s)) && sizeOf(path.join(img, s.img)).join() === size.map(n => n * 2).join()
  try {
    await new Promise((r, no) => { server.once('error', no); server.listen(0, '127.0.0.1', r) })
    const side = async (d, k) => {
      const s = d[k]; if (kept(s, d.size)) return s
      if (!s.folder && !s.address && !s.copy) stop(`live "${d.what}": "${k}" needs a "folder" or an "address"`)
      if (s.copy && !copied(s)) stop(`live "${d.what}": the copy ${s.copy} is not kept any longer. Give the "folder" again`)
      const out = s.address ? { address: s.address } : { copy: s.folder ? copy(s.folder, dir, cwd) : s.copy, path: s.path || '/' }
      if (out.path && !PATH.test(out.path)) stop(`live "${d.what}": the path "${out.path}" is not one that begins with "/"`)
      if (s.address) await answers(s.address)
      for (const scheme of ['light', 'dark']) shots.push({ url: s.address || originOf(out.copy, server.address().port) + out.path, file: path.join(tmp, `${shots.length}.png`), width: d.size[0], height: d.size[1], scheme, drawn: f => !oneColour(f), of: out, from: s })
      return out
    }
    const list = []
    for (const p of parts) { if (!p.attachments) { list.push(p); continue } const attachments = []; for (const d of p.attachments) { if (d.type !== 'live') { attachments.push(d); continue } const o = { ...d, size: d.size || PHONE }; fits(o); for (const k of sides(o)) o[k] = await side(o, k); attachments.push(o) } list.push({ ...p, attachments }) }
    const seen = shots.length ? await photograph(shots) : []
    for (const [i, s] of shots.entries()) {
      const { drawn, ms, error } = seen[i]; if (!drawn) stop(`${s.from.address || `${s.from.folder || 'The copy'} at ${s.of.path}`} draws nothing: one colour after ${Math.round(ms / 1000)} seconds. ${error ? 'The page says: ' + error : 'Try it in a browser'}`)
      const name = keepPicture(s.file, img); if (s.scheme === 'light') { s.of.img = name; if (s.of.address) s.of.wait = Math.min(ms, 5000) } else if (name !== s.of.img) s.of.dark = name
    }
    return list
  } finally { server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }) }
}

// ---- Serving them, each at an origin of its own: http://<copy>.localhost:<port>/. So the app cannot reach the summary, and addresses that begin with "/" are its own.
const inside = `<script>${fs.readFileSync(new URL('live-inside.js', import.meta.url), 'utf8')}</script>`
// A page without a document around it is made for a host that writes one.
const page = html => {
  const top = [/<head(\s[^>]*)?>/i, /<html(\s[^>]*)?>/i, /<!doctype[^>]*>/i].map(re => re.exec(html)).find(Boolean)
  if (top) { const end = top.index + top[0].length; return html.slice(0, end) + inside + html.slice(end) }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${inside}</head><body>${html}</body></html>`
}
const isFile = f => { try { return fs.statSync(f).isFile() } catch { return false /* Not there, or no name for a file: there is nothing to serve. */ } }
// A copied app as files for a website: what is served, written down.
export function publish(id, dir, to) {
  goodCopy({ copy: id })
  fs.cpSync(path.join(foldersIn(dir), id), to, { recursive: true }); for (const f of fs.readdirSync(to, { recursive: true }).map(f => path.join(to, f))) if (isFile(f) && typeOf(f).startsWith('text/html')) fs.writeFileSync(f, page(fs.readFileSync(f, 'utf8')))
}
export const copiesIn = s => [...new Set(livesOf(holders(s)).map(x => x.copy).filter(Boolean))]
// The summary with only the apps that are on this computer, since a restored one has none. Of the others the picture is left.
export function withApps(s, dir) {
  const gone = copiesIn(s).filter(id => { goodCopy({ copy: id }); return !fs.existsSync(path.join(foldersIn(dir), id)) }), own = structuredClone(s); for (const x of livesOf(holders(own))) if (gone.includes(x.copy)) delete x.copy
  return { own, gone }
}
function fileAt(dir, at) {
  const inDir = f => f.startsWith(dir + path.sep) && isFile(f) ? f : null, f = path.join(dir, at), found = inDir(at.endsWith('/') ? path.join(f, 'index.html') : f) || inDir(f.replace(/[\\/]+$/, '') + '.html') || inDir(path.join(f, 'index.html')); if (found) return found
  if (!path.extname(at)) return path.join(dir, 'index.html')
  // A build with relative addresses asks for its files beside the page it is on, so they are looked for nearer the top.
  for (let rest = at.split('/').slice(2); rest.length; rest = rest.slice(1)) { const g = inDir(path.join(dir, ...rest)); if (g) return g }
  return null
}
// Answers when the host is that of a copied folder in one of the summaries in root, and else says false.
export function answer(q, r, root) {
  const name = /^([^.]+)\.localhost(:\d+)?$/i.exec(q.headers.host || '')?.[1]; if (!name) return false
  const end = (code, head, body) => { r.writeHead(code, { 'x-content-type-options': 'nosniff', ...head }); r.end(body) }, no = (code, why) => end(code, { 'content-type': 'text/plain', 'cache-control': 'no-store' }, why)
  const dir = COPY.test(name) && fs.existsSync(root) && fs.readdirSync(root).map(d => path.join(foldersIn(path.join(root, d)), name)).find(d => fs.existsSync(d)); if (!dir) { no(404, 'This app is not kept any longer'); return true }
  if (!['GET', 'HEAD'].includes(q.method)) { no(405, 'Only files are here'); return true }
  let u, at; try { u = new URL(q.url, 'http://x'); at = path.posix.normalize(decodeURIComponent(u.pathname)) } catch { no(400, 'Not an address'); return true }
  // From the very beginning: what the app has kept in the browser goes too.
  if (at === '/living-summary/start-over') { const to = new URL(u.searchParams.get('to') || '/', 'http://x'); end(302, { location: to.pathname.replace(/^\/+/, '/') + to.search + to.hash, 'clear-site-data': '"storage", "cookies"', 'cache-control': 'no-store' }); return true }
  const f = fileAt(dir, at); if (!f) { no(404, 'Not found'); return true }
  const type = typeOf(f), html = type.startsWith('text/html')
  fs.readFile(f, (e, d) => e ? no(404, 'Not found') : end(200, { 'content-type': type, ...(html ? { 'cache-control': 'no-store', 'content-security-policy': 'frame-ancestors http://127.0.0.1:* http://localhost:*' } : { 'cache-control': 'max-age=31536000, immutable' }) }, html ? page(d.toString('utf8')) : d))
  return true
}
