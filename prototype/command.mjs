// What a session runs to write to a shared summary. The rest of the work is done with the tool's own command, on the session's own copy.
//   page <file> "<title>"             writes the page to publish, once
//   take <summary> <file>...          takes in entries: what db_query gave with as_file, or JSON. The first time it makes the copy
//   send <summary> [--name "<name>"]  writes what changed since then as files for db_write_files, and says which pictures to upload first
//   sent <summary>                    once they are written: they count as taken in
//   pictures <summary> <file>         { "<name>.jpg": "<the asset's id>" } of those that were uploaded
//   scrub <summary> part|issue <id>   writes the entries that hold it again, without it, for what must not be seen at all
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { home, place, readJson, session, writeJson } from '../skills/living-summary/src/store.mjs'
import { pictures } from '../skills/living-summary/src/pictures.mjs'
import { changesOf, entriesOf, fold, goodEntry, scrub } from './log.mjs'
import { sharedPage } from './page.mjs'
const [what, id, ...rest] = process.argv.slice(2), stop = m => { console.error(m); process.exit(1) }
if (what === 'page') { fs.mkdirSync(path.dirname(path.resolve(id)), { recursive: true }); fs.writeFileSync(id, await sharedPage(rest[0] || 'Living summary')); console.log(`Wrote ${id}`); process.exit() }
if (!/^[a-z0-9-]+$/.test(id || '')) stop('Name the summary')
const dir = path.join(home(), id), file = n => path.join(dir, n), box = file('to-send'), me = createHash('sha256').update(session() || stop('This chat has no id: CLAUDE_CODE_SESSION_ID is empty')).digest('hex').slice(0, 10)
const had = () => readJson(file('entries.json'), []), waiting = () => fs.existsSync(box) ? fs.readdirSync(box).sort().map(f => readJson(path.join(box, f))) : []
// The copy that the session works on, as the tool keeps it.
const local = ({ summary }) => { const { repo, branch } = place(process.cwd()); return { ...summary, id, repo, branches: [branch].filter(Boolean), session: session(), at: new Date().toISOString() } }
const mine = () => changesOf(fold(had()).summary, readJson(file('summary.json')) || stop(`There is no summary "${id}" here. First: take`))
// Every entry in a file: a line of JSON for each, or a list, each as { id, data } or as itself.
const inFile = f => { const t = fs.readFileSync(f, 'utf8'); let l; try { l = JSON.parse(t); l = Array.isArray(l) ? l : l.documents || l.docs || [l] } catch { l = t.split('\n').flatMap(x => { try { return [JSON.parse(x)] } catch { return [] } }) } return l.map(x => x?.data ?? x).filter(goodEntry) }
const keep = l => { const all = [...new Map([...had(), ...l].map(e => [e.key, e])).values()], f = fold(all); writeJson(file('entries.json'), all); writeJson(file('summary.json'), local(f)); return f }
const words = { take() {
  if (waiting().length) stop('Something is waiting to be sent. Write it, then: sent')
  if (fs.existsSync(file('summary.json')) && mine().length) stop('This copy has changes that were not sent. First: send')
  const before = had().length, l = rest.flatMap(inFile), f = keep(l), clashes = [...f.summary.parts, ...f.summary.issues].filter(x => x.clash)
  console.log(`${had().length - before} new, ${had().length} in all${f.missing.length ? `. Missing: ${f.missing.join(', ')}` : ''}\nTo get only what is new next time: at > ${JSON.stringify(new Date(Math.max(...had().map(e => Date.parse(e.at)), 0) - 3600000).toISOString())}`)
  for (const x of clashes) console.log(`- ${x.title} (${x.id}): changed by two at once: ${x.clash.map(c => `${c.field}, and ${c.by} had ${JSON.stringify(c.value ?? '')?.slice(0, 200)}`).join('; ')}`)
}, send() {
  if (waiting().length) stop('Something is waiting to be sent already')
  const f = fold(had()), changes = mine(), given = readJson(file('assets.json'), {}), named = pictures(readJson(file('summary.json'))), lack = named.filter(n => !f.pictures[n] && !given[n])
  if (lack.length) { console.log(`Upload these first with upload_asset, then: pictures ${id} <file>\n${lack.map(n => path.join(dir, 'img', n)).join('\n')}`); process.exit(2) }
  const fresh = named.filter(n => !f.pictures[n]).map(n => ({ on: 'picture', id: n, set: { asset: given[n] } })), l = entriesOf({ session: me, name: rest[rest.indexOf('--name') + 1] && rest.includes('--name') ? rest[rest.indexOf('--name') + 1] : undefined, clock: f.clock, heads: f.heads, changes: [...fresh, ...changes] })
  if (!l.length) return console.log('Nothing changed'); fs.mkdirSync(box, { recursive: true }); for (const e of l) fs.writeFileSync(path.join(box, e.key + '.json'), JSON.stringify(e))
  console.log(`${changes.length} changes, ${l.reduce((n, e) => n + Buffer.byteLength(JSON.stringify(e)), 0)} bytes. Write with db_write_files, then: sent ${id}\n` + JSON.stringify(l.map(e => ({ op: 'set', path: `entries/${e.key}`, file_path: path.join(box, e.key + '.json') }))))
}, sent() { const l = waiting(); if (!l.length) stop('Nothing was waiting'); keep(l); fs.rmSync(box, { recursive: true }); console.log(`${l.length} sent`) },
pictures() { writeJson(file('assets.json'), { ...readJson(file('assets.json'), {}), ...readJson(rest[0]) }) },
scrub() { const l = scrub(had(), rest[0], rest[1]), to = file('scrubbed'); fs.mkdirSync(to, { recursive: true }); for (const e of l) fs.writeFileSync(path.join(to, e.key + '.json'), JSON.stringify(e)); console.log(JSON.stringify(l.map(e => ({ op: 'set', path: `entries/${e.key}`, file_path: path.join(to, e.key + '.json') })))) } }
Object.hasOwn(words, what) ? words[what]() : stop(`There is no "${what}". There are: page, ${Object.keys(words).join(', ')}`)
