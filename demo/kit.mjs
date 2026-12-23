// What the scripts here share: the tool's own command in a repository of its own, and the bike app in two versions, photographed.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { attachments } from '../src/attachments/index.mjs'
import { serve } from '../src/serve.mjs'
import { photograph } from '../src/browser.mjs'

// Makes the summary with this id in the folder that the script was given, and says where it is. make gets: run (the command, with data for it), at (a path in the workplace), example (an attachment's own example, with more), file (data as a file), shot and live (a page of the bike app, "before" or "now"), pages (photographs web pages, by name).
export async function demo(script, id, make) {
  const stop = m => { console.error(m); process.exit(1) }, home = process.argv[2] ? path.resolve(process.argv[2]) : stop(`Give a folder for the summary: node demo/${script} <home>`); if (fs.existsSync(path.join(home, id))) stop(`${path.join(home, id)} is there already`)
  const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-demo-'))), at = (...p) => path.join(work, ...p), bin = new URL('../bin/living-summary', import.meta.url).pathname
  const git = (...a) => execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', ...a], { cwd: work, stdio: 'pipe' })
  const run = (args, data) => { try { return execFileSync(bin, args, { cwd: work, input: data ? JSON.stringify(data) : '', env: { ...process.env, LIVING_SUMMARY_HOME: home }, encoding: 'utf8', stdio: 'pipe' }) } catch (e) { throw new Error(`living-summary ${args[0]}: ${e.stderr || e.message}`) } }
  const example = (type, more) => ({ ...attachments[type].example, ...more }), file = (name, data) => { fs.writeFileSync(at(name), JSON.stringify(data)); return at(name) }, shot = (d, page) => at('shots', d, page + '.png')
  const live = page => ({ type: 'live', shows: 'app', size: [390, 844], before: { folder: at('build/before'), path: `/?page=${page}` }, now: { folder: at('build/now'), path: `/?page=${page}` } })
  const pages = async (folder, list) => { const server = serve(folder); await new Promise(r => server.listen(0, '127.0.0.1', r)); try { await photograph(list.map(o => ({ ...o, url: `http://127.0.0.1:${server.address().port}/${o.at}` }))) } finally { server.closeAllConnections(); server.close() } }
  try {
    git('init', '-q', '-b', id); git('commit', '-q', '--allow-empty', '-m', 'Bikes')
    // Two builds of the app, as a project has them.
    const app = fs.readFileSync(new URL('bikes/index.html', import.meta.url), 'utf8'); for (const [d, html] of [['before', app.replace('<html lang="en">', '<html lang="en" data-before>')], ['now', app]]) { fs.mkdirSync(at('build', d), { recursive: true }); fs.writeFileSync(at('build', d, 'index.html'), html) }
    await pages(at('build'), ['before', 'now'].flatMap(d => ['ride', 'end', 'bill', 'thanks'].map(page => ({ at: `${d}/?page=${page}`, file: shot(d, page), width: 390 }))))
    await make({ home, run, at, example, file, shot, live, pages }); console.log(path.join(home, id))
  } catch (e) { stop(e.message) } finally { fs.rmSync(work, { recursive: true, force: true }) }
}
