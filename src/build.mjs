// Makes the page: node src/build.mjs <folder>. The folder has data.mjs (its default export goes to page()) and may have img/.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { page } from './page.mjs'
const dir = path.resolve(process.argv[2]), file = path.join(dir, 'index.html')
const { default: data } = await import(pathToFileURL(path.join(dir, 'data.mjs')).href)
const html = page(data)
const lost = [...new Set([...html.matchAll(/src="(img\/[^"]+)"/g)].map(m => m[1]))].filter(f => !fs.existsSync(path.join(dir, f)))
if (lost.length) throw new Error('Missing pictures: ' + lost.join(', '))
fs.writeFileSync(file, html); console.log(file, html.length)
