// Every other file in this folder is a drawing. A new file is found by itself.
import fs from 'node:fs'
const files = fs.readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.mjs') && f !== 'index.mjs').sort()
export const drawings = Object.fromEntries(await Promise.all(files.map(async f => [f.slice(0, -4), (await import('./' + f)).default])))
export const draw = d => {
  const kind = drawings[d.type]
  if (!kind) throw new Error(`No drawing "${d.type}". There are: ${Object.keys(drawings).join(', ')}`)
  return kind.html(d)
}
export const css = Object.values(drawings).map(d => d.css || '').join('\n')
