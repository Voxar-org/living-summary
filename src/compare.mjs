// Compares two pictures of the same screen: how much changed, where, and a picture with what is new in green and what is gone in red.
// Needs ImageMagick 7 (magick). Give it the photographs as they were taken (PNG): rows that only moved are found by being exactly alike.
import { execFileSync } from 'node:child_process'
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 2 ** 30, stdio: ['pipe', 'pipe', 'pipe'] })
const round = v => Math.round(v * 10) / 10

function read(file, W) {
  const [, h] = String(magick(['identify', '-format', '%w %h', file])).split(' ').map(Number)
  const px = magick([file, '-background', 'white', '-gravity', 'northwest', '-extent', `${W}x${h}`, '-alpha', 'off', '-colorspace', 'sRGB', '-depth', '8', 'rgb:-']), row = W * 3
  const keys = Array.from({ length: h }, (_, y) => px.toString('latin1', y * row, (y + 1) * row))
  // The colour a whole row has, if it has only one.
  const flat = keys.map((k, y) => k === k.slice(0, 3).repeat(W) ? px.readUIntBE(y * row, 3) : -1)
  return { px, h, keys, flat }
}
// Where the pictures are alike, row by row: the longest run of rows that both have in the same order. The rest are parts [a, a end, b, b end] that differ.
function parts(a, b) {
  const n = a.length, m = b.length, w = m + 1, out = []
  let s = 0; while (s < n && s < m && a[s] === b[s]) s++
  // Very tall pictures would need too much memory, and are compared where they stand.
  if ((n - s + 1) * (m - s + 1) > 6e7) return [[s, n, s, m]]
  const t = new Uint16Array((n + 1 - s) * w), id = new Map(), num = k => id.get(k) ?? id.set(k, id.size).get(k), A = a.map(num), B = b.map(num)
  for (let i = n - 1; i >= s; i--) for (let j = m - 1; j >= s; j--) { const o = (i - s) * w + j; t[o] = A[i] === B[j] ? t[o + w + 1] + 1 : Math.max(t[o + w], t[o + 1]) }
  let i = s, j = s
  while (i < n || j < m) {
    const from = [i, j]; while (i < n && j < m && A[i] === B[j]) { i++; j++ }
    if (i > from[0]) { out.push({ same: i - from[0] }); continue }
    while ((i < n || j < m) && !(i < n && j < m && A[i] === B[j])) if (j >= m || (i < n && t[(i - s + 1) * w + j] >= t[(i - s) * w + j + 1])) i++; else j++
    out.push([from[0], i, from[1], j])
  }
  // A few rows that happen to be alike, between two parts that differ, belong to them.
  const list = []; let gap = Infinity
  for (const p of out) { if (p.same) { gap = p.same; continue } const l = list.at(-1); if (l && gap < 6) { l[1] = p[1]; l[3] = p[3] } else list.push(p) }
  return list
}
// Boxes [x, y, right, bottom] that lie closer than d become one.
function join(boxes, d) {
  const list = boxes.map(b => [...b])
  for (let again = true; again;) { again = false; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const p = list[i], q = list[j]
    if (p[0] - d < q[2] && q[0] - d < p[2] && p[1] - d < q[3] && q[1] - d < p[3]) { list[i] = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]; list.splice(j--, 1); again = true } } }
  return list
}

// skip: rows at the top to leave out, such as a phone's clock.
export function compare(before, now, out, { skip = 0 } = {}) {
  const W = Math.max(...[before, now].map(f => +String(magick(['identify', '-format', '%w', f])))), a = read(before, W), b = read(now, W), H = Math.max(a.h, b.h), row = W * 3
  // The ground: the colour most whole rows have. An empty stretch of it that came or went is not a change.
  const often = new Map(); for (const c of [...a.flat, ...b.flat]) if (c >= 0) often.set(c, (often.get(c) || 0) + 1)
  const ground = [...often].sort((p, q) => q[1] - p[1])[0]?.[0], empty = (p, y) => p.flat[y] === ground
  const gone = [], fresh = [], rows = []; let changed = 0
  const add = (p, y, tint) => rows.push({ p, y, tint })
  // A pixel differs when it lies more than 2% outside the range of the other picture's pixels next to it, so text that is only smoothed differently does not count.
  const outside = (p, y, q, z, x) => { for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (let v = Math.max(0, z - 1); v <= Math.min(q.h - 1, z + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + 1); u++) { const k = q.px[v * row + u * 3 + c]; if (k < lo) lo = k; if (k > hi) hi = k }
    const k = p.px[y * row + x * 3 + c]; if (k < lo - 5 || k > hi + 5) return true } return false }
  const within = (p, y0, y1) => { let box; for (let y = y0; y < y1; y++) { if (empty(p, y)) continue; let l = 0, r = W - 1; const is = (x, o) => p.px[y * row + x * 3] === p.px[y * row + o * 3] && p.px[y * row + x * 3 + 1] === p.px[y * row + o * 3 + 1] && p.px[y * row + x * 3 + 2] === p.px[y * row + o * 3 + 2]
    if (p.flat[y] < 0) { while (l < r && is(l, 0)) l++; while (r > l && is(r, W - 1)) r-- } box = box ? [Math.min(box[0], l), box[1], Math.max(box[2], r + 1), y + 1] : [l, y, r + 1, y + 1] } return box }
  // A line between rows that came or went is not worth a circle.
  const hair = b => b[2] - b[0] > 3 && b[3] - b[1] > 3
  // Rows that stand in the same place: marked only where they differ, and gone where nothing is left.
  const inPlace = (y0, z0, n) => {
    const spots = []
    for (let i = Math.max(0, skip - z0); i < n; i++) for (let x = 0; x < W; x++) if (outside(a, y0 + i, b, z0 + i, x) || outside(b, z0 + i, a, y0 + i, x)) { changed++; const s = spots.at(-1); if (s && s[3] === i + 1 && x - s[2] < 24) s[2] = x + 1; else spots.push([x, i, x + 1, i + 1]) }
    const areas = join(join(spots, W * .008), W * .02).filter(hair)
    const plain = (p, y, [l, t, r, u]) => { const f = o => p.px.readUIntBE(o, 3), c = f((y + t) * row + l * 3); for (let v = t; v < u; v++) for (let x = l; x < r; x++) if (f((y + v) * row + x * 3) !== c) return false; return true }
    const left = areas.map(q => { const g = plain(b, z0, q), w = !g && plain(a, y0, q), at = y => [q[0], q[1] + y, q[2], q[3] + y]; if (!w) gone.push(at(y0)); if (!g) fresh.push(at(z0)); return [...q, g] })
    for (let i = 0; i < n; i++) { const here = left.filter(q => i >= q[1] - 3 && i < q[3] + 3); add(b, z0 + i, here.map(q => ({ l: q[0] - 3, r: q[2] + 3, from: q[4] ? y0 + i : null }))) }
  }
  let y = 0
  for (const [a0, a1, b0, b1] of [...parts(a.keys, b.keys), [a.h, a.h, b.h, b.h]]) {
    for (; y < b0; y++) add(b, y)
    if (a1 - a0 === b1 - b0) inPlace(a0, b0, a1 - a0)
    else for (const [p, from, to, list, tint] of [[a, a0, a1, gone, 'gone'], [b, b0, b1, fresh, 'new']]) {
      const box = within(p, from, to)
      // What was below the edge of the screen, and only came into view because something above it went, is not new. Nor is what was pushed out gone.
      const seen = p === a ? b1 === b.h && fresh.length : a1 === a.h && gone.length
      if (seen && to === p.h && a.h === b.h) { for (let v = from; v < to; v++) if (p === b) add(p, v); continue }
      if (box && hair(box)) { list.push(box); changed += (box[2] - box[0]) * (box[3] - box[1]) }
      for (let v = from; v < to; v++) if (!empty(p, v)) add(p, v, box && hair(box) ? tint : undefined)
    }
    y = b1
  }
  // What is the same fades; the rest keeps its colours under a tint, so it can still be read. What is gone is drawn where it was.
  const pic = Buffer.alloc(row * H, 255), tints = { new: [155, 232, 191], gone: [255, 190, 182] }
  rows.slice(0, H).forEach(({ p, y, tint }, i) => { for (let x = 0; x < W; x++) {
    const spot = Array.isArray(tint) && tint.find(s => x >= s.l && x < s.r), t = typeof tint === 'string' ? tint : spot ? spot.from != null ? 'gone' : 'new' : null, q = spot?.from != null ? a : p, v = spot?.from ?? y
    for (let c = 0; c < 3; c++) { const k = q.px[v * row + x * 3 + c]; pic[i * row + x * 3 + c] = t ? k * tints[t][c] / 255 : 153 + k * .4 }
  } })
  if (rows.length < H && ground != null) for (let i = rows.length; i < H; i++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) pic[i * row + x * 3 + c] = 153 + (ground >> (16 - 8 * c) & 255) * .4
  magick(['-size', `${W}x${H}`, '-depth', '8', 'rgb:-', '-quality', '88', out], pic)
  // Areas closer than about 6% of the width become one circle.
  const circles = list => join(list, W * .06).map(([l, t, r, u]) => { const m = W * .015, x = Math.max(0, l - m), v = Math.max(0, t - m); return [x / W, v / H, (Math.min(W, r + m) - x) / W, (Math.min(H, u + m) - v) / H].map(n => round(n * 100)) }).sort((p, q) => p[1] - q[1])
  return { size: [W, H], share: Math.min(1, Math.round(changed / (W * H) * 1e4) / 1e4), circles: { before: circles(gone), now: circles(fresh) } }
}
