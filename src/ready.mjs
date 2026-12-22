// May a pull request be opened? node src/ready.mjs <folder> [summary] [--from <file>]
// Ends with 0 when it may, else with 1, and says what it waits for. --from: choices made in an artifact, one JSON object on each line ({ id, data }), as its database gives them.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { read, save, sorted } from './issues.mjs'
const args = process.argv.slice(2), at = args.indexOf('--from'), from = at < 0 ? null : args.splice(at, 2)[1], [folder, only] = args
try {
  const dir = path.resolve(folder), { default: data } = await import(pathToFileURL(path.join(dir, 'data.mjs')).href), all = data.summaries.filter(s => !only || s.id === only)
  if (!all.length) throw new Error(`There is no summary "${only}"`)
  const chosen = from ? save(dir, fs.readFileSync(from, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)).map(d => [d.id, d.data])) : read(dir)
  const sum = { decide: [], next: [], later: [] }
  for (const s of all) for (const [k, list] of Object.entries(sorted(s, chosen))) sum[k].push(...list.map(i => `- ${i.title}${all.length > 1 ? ` (${s.title})` : ''}`))
  const say = (list, title) => { if (list.length) console.log([title, ...list].join('\n')) }, wait = sum.decide.length + sum.next.length > 0
  console.log(wait ? 'Do not open a pull request yet.' : 'No issue stops a pull request.')
  say(sum.decide, 'To decide, by the reader, on the page:'); say(sum.next, 'To fix first:'); say(sum.later, 'Remind the reader of, after the pull request:')
  process.exitCode = wait ? 1 : 0
} catch (e) { console.error('Do not open a pull request yet.\n' + e.message); process.exitCode = 1 }
