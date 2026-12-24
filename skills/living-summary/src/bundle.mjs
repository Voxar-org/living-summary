// Puts the tool's own drawing code into one script for a browser, so that the page of a shared summary draws itself with the same code as every other page. No packages: each module becomes a function that gives back what it exports.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const src = fileURLToPath(new URL('./', import.meta.url))
// What only runs on a computer. The page draws, and never calls these.
const absent = ['store.mjs', 'magick.mjs', 'pictures.mjs', 'shared.mjs'], none = `new Proxy({}, { get: (_, k) => () => { throw new Error(String(k) + ' is not for a page') } })`
// The few of them that drawing does use.
const kept = { 'store.mjs': `{ ...['choices', 'comments', 'readJson', 'saveLatest', 'writeJson', 'timed'].reduce((o, k) => ({ ...o, [k]: () => { throw new Error(k + ' is not for a page') } }), {}), holders: s => [...s.parts, ...(s.issues || [])] }` }
const names = l => l.split(',').map(x => x.trim()).filter(Boolean).map(x => x.replace(/ as /, ': ')).join(', ')
// entries: names of modules here. Gives { code, names: { <module>: <what it is called in the code> } }.
export async function bundle(...entries) {
  const done = new Map(), order = []
  async function take(file) {
    if (done.has(file)) return; const base = path.relative(src, file).split(path.sep).join('/'); done.set(file, `m${done.size}`)
    if (absent.includes(base)) { order.push(`const ${done.get(file)} = ${kept[base] || none}`); return }
    let code = fs.readFileSync(file, 'utf8')
    // The one that finds its files in a folder: here they are named.
    if (base === 'attachments/index.mjs') { const l = fs.readdirSync(path.dirname(file)).filter(f => f.endsWith('.mjs') && f !== 'index.mjs').sort(); code = l.map(f => `import * as ${f.slice(0, -4)}_ from './${f}'`).join('\n') + '\n' + code.replace(/^const files = .*$/m, '').replace(/^export const attachments = .*$/m, `export const attachments = { ${l.map(f => `${f.slice(0, -4)}: ${f.slice(0, -4)}_.default`).join(', ')} }`) }
    const exported = Object.keys(await import(pathToFileURL(file).href)), needs = []
    code = code.replace(/^import (.+?) from '(.+?)'\s*;?$/gm, (all, what, from) => {
      if (from.startsWith('node:')) return `const ${what.startsWith('{') ? `{ ${names(what.slice(1, -1))} }` : what} = ${none}`
      const f = path.resolve(path.dirname(file), from); needs.push(f); return `const ${what.startsWith('* as ') ? what.slice(5) : `{ ${names(what.slice(1, -1))} }`} = @@${f}@@`
    })
    for (const f of needs) await take(f)
    code = code.replace(/@@(.+?)@@/g, (_, f) => done.get(f)).replace(/^export default /m, 'const default_ = ').replace(/^export \{.*\}$/gm, '').replace(/^export (?=(?:async )?(?:const|let|function))/gm, '').replaceAll('import.meta.url', "'page:'")
    const left = code.match(/^(?:import|export) .*$/m); if (left) throw new Error(`${base}: the bundle does not know this line: ${left[0]}`)
    order.push(`// ${base}\nconst ${done.get(file)} = (() => {\n${code}\nreturn { ${exported.map(n => n === 'default' ? 'default: default_' : n).join(', ')} }\n})()`)
  }
  for (const e of entries) await take(path.join(src, e)); return { code: order.join('\n'), names: Object.fromEntries([...done].map(([f, n]) => [path.relative(src, f).split(path.sep).join('/'), n])) }
}
