// A page that fills its own artifact's database with made-up entries and measures reading them, for a private test artifact and nothing else: node seed.mjs <file> <n>
import fs from 'node:fs'
const [file, n] = process.argv.slice(2), made = fs.readFileSync(new URL('made.mjs', import.meta.url), 'utf8').replace(/^export /gm, '')
fs.writeFileSync(file, `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Database measurement (test)</title><meta name="viewport" content="width=device-width"><style>body{font:16px/1.6 monospace;padding:20px;color-scheme:light dark}</style></head><body><pre id="o"></pre><script type="module">
${made}
const say = t => { document.getElementById('o').textContent += t + '\\n' }, db = await claude.use('db'), all = db.collection('entries')
const pages = async size => { const l = []; let last = '', calls = 0; for (;;) { const g = await (last ? all.where('key', '>', last) : all).orderBy('key').limit(size).get(); calls++; l.push(...g.docs.map(d => d.data())); if (g.docs.length < size) return { l, calls }; last = g.docs.at(-1).data().key } }
try {
  const have = new Set((await pages(250)).l.map(e => e.key)), todo = made(${+n}).filter(e => !have.has(e.key)); say(have.size + ' there, ' + todo.length + ' to write'); let t = performance.now(), wrote = 0, slow = 0
  const worker = async () => { for (let e; e = todo.shift();) for (let wait = 1000; ; wait *= 2) try { await all.doc(e.key).set(e); wrote++; break } catch (x) { if (x.code !== 'resource_exhausted' && x.code !== 'unavailable') throw x; slow++; await new Promise(r => setTimeout(r, wait)) } }
  const tick = setInterval(() => { document.title = wrote + ' written' ; if (wrote % 50 < 5) say(wrote + ' written, slowed down ' + slow + ' times, ' + Math.round((performance.now() - t) / 1000) + ' s') }, 5000)
  await Promise.all([worker(), worker(), worker()]); clearInterval(tick); say('Wrote ' + wrote + ' in ' + Math.round((performance.now() - t) / 1000) + ' s, slowed down ' + slow + ' times')
  for (const size of [250, 500, 1000, 250]) { t = performance.now(); try { const { l, calls } = await pages(size); say('Read ' + l.length + ' (' + (JSON.stringify(l).length / 1e6).toFixed(2) + ' MB) by ' + size + ': ' + Math.round(performance.now() - t) + ' ms, ' + calls + ' calls') } catch (e) { say('Read by ' + size + ': ' + e.code + ' ' + e.message) } }
  say('Done')
} catch (e) { say('Stopped: ' + (e.code || '') + ' ' + e.message) }
</script></body></html>`)
