// Takes pictures into a summary by their path: a pair is compared, and every picture is measured and kept as a JPEG named after what is in it.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { compare } from './compare.mjs'
import { magick } from './magick.mjs'
import { everything } from './history.mjs'
export const sizeOf = f => String(magick(['identify', '-format', '%w %h ', f])).trim().split(' ').slice(0, 2).map(Number)
// Whether a picture has nothing on it.
export const oneColour = f => +magick([f, '-format', '%k', 'info:']) === 1
export function keepPicture(f, img) { fs.mkdirSync(img, { recursive: true }); const name = createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12) + '.jpg'; if (!fs.existsSync(path.join(img, name))) magick([f, '-background', 'white', '-flatten', '-quality', '86', path.join(img, name)]); return name }

export function takeIn(draw, dir, cwd) {
  const img = path.join(dir, 'img'), kept = i => /^(data:|https?:)/.test(i) || fs.existsSync(path.join(img, i))
  const from = i => { const f = path.resolve(cwd, i); if (!fs.existsSync(f)) throw new Error(`There is no picture ${f}`); return f }
  const store = f => keepPicture(f, img)
  if (draw.type === 'pair') {
    for (const k of ['before', 'now']) if (!draw[k]) throw new Error(`pair "${draw.what}" has no picture "${k}"`)
    if (kept(draw.before) && kept(draw.now)) return draw
    const [before, now] = [draw.before, draw.now].map(i => kept(i) ? path.join(img, i) : from(i)), { skip, ...rest } = draw
    fs.mkdirSync(img, { recursive: true }); const tmp = path.join(img, `difference-${process.pid}.png`)
    try { const m = compare(before, now, tmp, { skip }); if (rest.mark) m.circles = { before: rest.mark.before || [], now: rest.mark.now || [] }; return { ...rest, ...m, before: store(before), now: store(now), diff: store(tmp) } } finally { fs.rmSync(tmp, { force: true }) }
  }
  if (draw.type === 'picture') { if (!draw.img) throw new Error(`picture "${draw.what || ''}" has no picture "img"`); if (kept(draw.img) && draw.size) return draw; const img2 = kept(draw.img) ? draw.img : store(from(draw.img)); return { ...draw, img: img2, size: sizeOf(path.join(img, img2)) } }
  if (draw.type === 'flow') {
    const steps = (draw.steps || []).map(s => { if (!s.img) throw new Error(`The step "${s.cap}" has no picture "img"`); return kept(s.img) ? s : { ...s, img: store(from(s.img)) } })
    return { ...draw, steps, size: draw.size || sizeOf(path.join(img, steps[0].img)) }
  }
  return draw
}
// The pictures a summary names, and those of them that are not there. A name with a folder in it is none: it may come from a file that somebody else made, and would reach outside img/.
export const pictures = s => [...new Set([...JSON.stringify(everything(s)).matchAll(/"(?:img|dark|before|now|diff)":"([\w.-]+\.jpg)"/g)].map(m => m[1]))]
export const lost = (s, dir) => pictures(s).filter(i => !fs.existsSync(path.join(dir, 'img', i)))
export function folders(a, b, cwd, skip) {
  const names = d => { const p = path.resolve(cwd, d); if (!fs.existsSync(p)) throw new Error(`There is no folder ${p}`); return fs.readdirSync(p).filter(f => /\.png$/i.test(f)).sort() }, A = names(a), B = names(b), both = A.filter(f => B.includes(f))
  const out = path.join(path.resolve(cwd, b), `.difference-${process.pid}.png`)
  try { return { both, list: both.map(f => ({ name: f.replace(/\.png$/i, ''), share: compare(path.resolve(cwd, a, f), path.resolve(cwd, b, f), out, { skip }).share })).filter(f => f.share > 0).sort((p, q) => q.share - p.share), only: [[a, A.filter(f => !B.includes(f))], [b, B.filter(f => !A.includes(f))]].map(([d, l]) => [d, l.map(f => f.replace(/\.png$/i, ''))]).filter(([, l]) => l.length) } } finally { fs.rmSync(out, { force: true }) }
}
