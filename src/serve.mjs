// Shows a folder to this computer only: node src/serve.mjs <folder> [port]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const root = path.resolve(process.argv[2] || 'out'), port = +(process.argv[3] || 8197)
const types = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' }
http.createServer((q, r) => {
  const f = path.join(root, path.normalize('/' + decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')))
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? 'Not found' : d) })
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))
