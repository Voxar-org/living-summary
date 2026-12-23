// Every other file in this folder is a kind of attachment. A new file is found by itself.
import fs from 'node:fs'
const files = fs.readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.mjs') && f !== 'index.mjs').sort()
export const attachments = Object.fromEntries(await Promise.all(files.map(async f => [f.slice(0, -4), (await import('./' + f)).default])))
export const draw = d => {
  const kind = attachments[d.type]
  if (!kind) throw new Error(`No attachment "${d.type}". There are: ${Object.keys(attachments).join(', ')}`)
  try { return kind.html(d) } catch (e) {
    if (!(e instanceof TypeError)) throw e
    const lacks = Object.keys(kind.example).filter(k => d[k] === undefined && !['diff', 'share', 'circles'].includes(k))
    throw new Error(`The data does not fit the attachment "${d.type}"${lacks.length ? `, which also has: ${lacks.join(', ')}` : ` (${e.message})`}`)
  }
}
export const css = Object.values(attachments).map(d => d.css || '').join('\n')
