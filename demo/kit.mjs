// What the scripts here share: the tool's own command, in a repository of its own that is gone afterwards.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { attachments } from '../skills/living-summary/src/attachments/index.mjs'
import { serve } from '../skills/living-summary/src/serve.mjs'
import { photograph } from '../skills/living-summary/src/browser.mjs'
import { command } from './command.mjs'

// Makes the summary with this id in the folder that the script was given, and says where it is. make gets: home, run (the command, with data for it, in this home or in another one), at (a path in the workplace), example (an attachment's own example, with more), file (data as a file), pages (photographs the web pages in a folder).
export async function demo(script, id, make) {
  const stop = m => { console.error(m); process.exit(1) }, home = process.argv[2] ? path.resolve(process.argv[2]) : stop(`Give a folder for the summary: node demo/${script} <home>`); if (fs.existsSync(path.join(home, id))) stop(`${path.join(home, id)} is there already`)
  const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'living-summary-demo-'))), at = (...p) => path.join(work, ...p)
  const git = (...a) => execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', ...a], { cwd: work, stdio: 'pipe' })
  const run = (args, data, to = home) => { try { const [file, words, how] = command(args, { cwd: work, env: { LIVING_SUMMARY_HOME: to } }); return execFileSync(file, words, { ...how, input: data ? JSON.stringify(data) : '', encoding: 'utf8', stdio: 'pipe' }) } catch (e) { throw new Error(`living-summary ${args[0]}: ${e.stderr || e.message}`) } }
  const example = (type, more) => ({ ...attachments[type].example, ...more }), file = (name, data) => { fs.writeFileSync(at(name), JSON.stringify(data)); return at(name) }
  const pages = async (folder, list) => { const server = serve(folder); await new Promise(r => server.listen(0, '127.0.0.1', r)); try { await photograph(list.map(o => ({ ...o, url: `http://127.0.0.1:${server.address().port}/${o.at}` }))) } finally { server.closeAllConnections(); server.close() } }
  try {
    git('init', '-q', '-b', id); git('commit', '-q', '--allow-empty', '-m', 'Begin')
    await make({ home, run, at, example, file, pages }); console.log(path.join(home, id))
  } catch (e) { stop(e.message) } finally { fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }) }
}
