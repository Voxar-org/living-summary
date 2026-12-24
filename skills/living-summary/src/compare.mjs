// Compares two pictures of the same screen: how much changed, where, and a picture with what is new in green, what is gone in red, and what is something else in the same place in its own colours.
// Give it the photographs as they were taken (PNG): rows that only moved are found by being exactly alike.
import { magick } from './magick.mjs'
const round = v => Math.round(v * 10) / 10

function read(file, W) {
  const [, h] = String(magick(['identify', '-format', '%w %h', file])).split(' ').map(Number)
  const px = magick([file, '-background', 'white', '-gravity', 'northwest', '-extent', `${W}x${h}`, '-alpha', 'off', '-colorspace', 'sRGB', '-depth', '8', 'rgb:-']), row = W * 3
  const keys = Array.from({ length: h }, (_, y) => px.toString('latin1', y * row, (y + 1) * row))
  // The colour a whole row has, if it has only one.
  const flat = keys.map((k, y) => k === k.slice(0, 3).repeat(W) ? px.readUIntBE(y * row, 3) : -1)
  return { px, h, keys, flat }
}
// Where the pictures are alike, row by row: the most that both have in the same order. A row like the one above or below it, as in an empty stretch, says little, so it counts for little. The rest are parts [a, a end, b, b end] that differ.
function parts(a, b) {
  const n = a.length, m = b.length, w = m + 1, out = []
  let s = 0; while (s < n && s < m && a[s] === b[s]) s++
  // Very tall pictures would need too much memory, and are compared where they stand.
  if ((n - s + 1) * (m - s + 1) > 6e7) return [[s, n, s, m]]
  const t = new Uint16Array((n + 1 - s) * w), id = new Map(), num = k => id.get(k) ?? id.set(k, id.size).get(k), A = a.map(num), B = b.map(num), worth = A.map((v, i) => v === A[i - 1] || v === A[i + 1] ? 1 : 8)
  for (let i = n - 1; i >= s; i--) for (let j = m - 1; j >= s; j--) { const o = (i - s) * w + j; t[o] = A[i] === B[j] ? t[o + w + 1] + worth[i] : Math.max(t[o + w], t[o + 1]) }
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
// Rows that came or went can often be cut out in several places with the same result, since a list's rows begin alike. The right place is where the picture is emptiest, not in the middle of a word.
function settle(list, a, b) {
  // Two cuts with a few rows between them are one, when those rows may as well lie before or after it.
  for (let i = 1; i < list.length; i++) {
    const p = list[i - 1], q = list[i], old = p[2] === p[3] && q[2] === q[3]; if (!old && (p[0] !== p[1] || q[0] !== q[1])) continue
    const K = old ? a : b, s = old ? 0 : 2, n = q[0] - p[1], [l, m, r, u] = [p[s], p[s + 1], q[s], q[s + 1]], alike = o => { for (let v = 0; v < n; v++) if (K[m + v] !== K[o + v]) return false; return true }
    const move = u - r >= n && alike(u - n) ? 0 : m - l >= n && alike(l) ? n : -1; if (move < 0) continue
    const size = m - l + u - r, start = p.map(v => v); start[0] = p[0] + move; start[2] = p[2] + move; start[1] = start[0] + (old ? size : 0); start[3] = start[2] + (old ? 0 : size); list.splice(--i, 2, start)
  }
  list.forEach((q, i) => {
    const old = q[2] === q[3], K = old ? a : b, s = old ? 0 : 2; if ((!old && q[0] !== q[1]) || q[s + 1] === K.length) return
    const calm = y => { if (K[y] !== K[y - 1]) return 0; let n = 1; while (n < 200 && K[y + n] === K[y] && K[y - 1 - n] === K[y]) n++; return n }
    const [from, to] = [q[s], q[s + 1]], up = Math.min(q[0] - (list[i - 1]?.[1] ?? 0), q[2] - (list[i - 1]?.[3] ?? 0)), down = Math.min((list[i + 1]?.[0] ?? a.length) - q[1], (list[i + 1]?.[2] ?? b.length) - q[3])
    let best = 0, most = calm(from) + calm(to); const look = d => { const c = calm(from + d) + calm(to + d); if (c > most) { most = c; best = d } }
    for (let d = 1; d <= up && K[from - d] === K[to - d]; d++) look(-d)
    for (let d = 1; d <= down && K[from + d - 1] === K[to + d - 1]; d++) look(d)
    list[i] = q.map(v => v + best)
  })
  return list
}
// A word is a few rows taller than the one it replaced, and the empty rows around it make up for that a little further on. Then nothing moved, and it is one change in its place.
function level(list, W) {
  const by = p => p[3] - p[2] - (p[1] - p[0])
  for (let i = 0; i < list.length; i++) for (let j = i, sum = 0; j < list.length; j++) {
    if (Math.abs(by(list[j])) > W * .025 || (j > i && list[j][0] - list[j - 1][1] > W * .1)) break
    if (!(sum += by(list[j]))) { if (j > i) list.splice(i, j - i + 1, [list[i][0], list[j][1], list[i][2], list[j][3]]); break }
  }
  return list
}
// Boxes [x, y, right, bottom] that lie closer than d become one.
function join(boxes, d) {
  const list = boxes.map(b => [...b])
  for (let again = true; again;) { again = false; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const p = list[i], q = list[j]
    if (p[0] - d < q[2] && q[0] - d < p[2] && p[1] - d < q[3] && q[1] - d < p[3]) { list[i] = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3]), p[4] === q[4] ? p[4] : 'changed']; list.splice(j--, 1); again = true } } }
  return list
}

// skip: rows at the top to leave out, such as a phone's clock.
export function compare(before, now, out, { skip = 0 } = {}) {
  const W = Math.max(...[before, now].map(f => +String(magick(['identify', '-format', '%w', f])))), a = read(before, W), b = read(now, W), H = Math.max(a.h, b.h), row = W * 3
  // Left out: these rows are the same in both, whatever is in them.
  for (let y = 0; y < Math.min(skip, a.h, b.h); y++) a.keys[y] = b.keys[y] = 'left out ' + y
  // The ground: the colour most whole rows have. An empty stretch of it that came or went is not a change.
  const often = new Map(); for (const c of [...a.flat, ...b.flat]) if (c >= 0) often.set(c, (often.get(c) || 0) + 1)
  const ground = [...often].sort((p, q) => q[1] - p[1])[0]?.[0], empty = (p, y) => p.flat[y] === ground
  const gone = [], fresh = [], rows = []; let changed = 0
  const add = (p, y, tint) => rows.push({ p, y, tint })
  // A pixel differs when it lies more than 2% outside the range of the other picture's pixels next to it, so text that is only smoothed differently does not count.
  const outside = (p, y, q, z, x) => { for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (let v = Math.max(0, z - 1); v <= Math.min(q.h - 1, z + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + 1); u++) { const k = q.px[v * row + u * 3 + c]; if (k < lo) lo = k; if (k > hi) hi = k }
    const k = p.px[y * row + x * 3 + c]; if (k < lo - 5 || k > hi + 5) return true } return false }
  const within = (p, y0, y1) => { let box
    // Empty rows that go on outside the cut are not part of what came or went.
    const k = p.keys, first = y0, last = y1 - 1; if (k[first - 1] === k[first]) while (y0 < y1 && k[y0] === k[first]) y0++; if (k[last + 1] === k[last]) while (y1 > y0 && k[y1 - 1] === k[last]) y1--
    for (let y = y0; y < y1; y++) { if (empty(p, y)) continue; let l = 0, r = W - 1; const is = (x, o) => p.px[y * row + x * 3] === p.px[y * row + o * 3] && p.px[y * row + x * 3 + 1] === p.px[y * row + o * 3 + 1] && p.px[y * row + x * 3 + 2] === p.px[y * row + o * 3 + 2]
    if (p.flat[y] < 0) { while (l < r && is(l, 0)) l++; while (r > l && is(r, W - 1)) r-- } box = box ? [Math.min(box[0], l), box[1], Math.max(box[2], r + 1), y + 1] : [l, y, r + 1, y + 1] } return box }
  // A line between rows that came or went is not worth a circle.
  const hair = b => b[2] - b[0] > 3 && b[3] - b[1] > 3
  // Rows that stand in the same place: marked only where they differ, and gone where nothing is left.
  const inPlace = (y0, z0, n) => {
    const spots = []
    for (let i = 0; i < n; i++) for (let x = 0; x < W; x++) if (outside(a, y0 + i, b, z0 + i, x) || outside(b, z0 + i, a, y0 + i, x)) { changed++; const s = spots.at(-1); if (s && s[3] === i + 1 && x - s[2] < 24) s[2] = x + 1; else spots.push([x, i, x + 1, i + 1]) }
    const areas = join(join(spots, W * .008), W * .02).filter(hair)
    // Nothing there: one colour, the same as beside it. A button of one colour is something.
    const plain = (p, y, [l, t, r, u]) => { const f = o => p.px.readUIntBE(o, 3), c = f((y + t) * row + (l > 3 ? l - 4 : Math.min(W - 1, r + 3)) * 3); for (let v = t; v < u; v++) for (let x = l; x < r; x++) if (f((y + v) * row + x * 3) !== c) return false; return true }
    const left = areas.map(q => { const g = plain(b, z0, q), w = !g && plain(a, y0, q), how = g || w ? undefined : 'changed', at = y => [q[0], q[1] + y, q[2], q[3] + y, how]; if (!w) gone.push(at(y0)); if (!g) fresh.push(at(z0)); return [...q.slice(0, 4), g ? 'gone' : how || 'new'] })
    for (let i = 0; i < n; i++) { const here = left.filter(q => i >= q[1] - 3 && i < q[3] + 3); add(b, z0 + i, here.map(q => ({ l: q[0] - 3, r: q[2] + 3, how: q[4], from: q[4] === 'gone' ? y0 + i : null }))) }
  }
  let y = 0
  for (const [a0, a1, b0, b1] of [...level(settle(parts(a.keys, b.keys), a.keys, b.keys), W), [a.h, a.h, b.h, b.h]]) {
    for (; y < b0; y++) add(b, y)
    if (a1 - a0 === b1 - b0) inPlace(a0, b0, a1 - a0)
    else for (const [p, from, to, list, tint] of [[a, a0, a1, gone, 'gone'], [b, b0, b1, fresh, 'new']]) {
      // What was below the edge of the screen, and only came into view because something above it went, is not new. Nor is what was pushed out gone. That is only as many rows as the rest moved: where more than that is different at the end, it is something else.
      const moved = p === a ? b0 - a0 : a0 - b0, seen = to === p.h && a.h === b.h && (p === a ? b1 === b.h && fresh.length : a1 === a.h && gone.length) && to - from <= moved * 2
      if (seen) { for (let v = from; v < to; v++) if (p === b) add(p, v); continue }
      const box = within(p, from, to)
      if (box && hair(box)) { list.push(box); changed += (box[2] - box[0]) * (box[3] - box[1]) }
      for (let v = from; v < to; v++) if (!empty(p, v)) add(p, v, box && hair(box) ? tint : undefined)
    }
    y = b1
  }
  // What is the same fades; what is something else in the same place keeps its own colours, since they may be what changed. What came or went gets a tint, and can still be read. What is gone is drawn where it was.
  const pic = Buffer.alloc(row * H, 255), tints = { new: [155, 232, 191], gone: [255, 190, 182] }
  rows.slice(0, H).forEach(({ p, y, tint }, i) => { for (let x = 0; x < W; x++) {
    const spot = Array.isArray(tint) && tint.find(s => x >= s.l && x < s.r), t = typeof tint === 'string' ? tint : spot?.how, q = spot?.from != null ? a : p, v = spot?.from ?? y
    for (let c = 0; c < 3; c++) { const k = q.px[v * row + x * 3 + c]; pic[i * row + x * 3 + c] = !t ? 153 + k * .4 : t === 'changed' ? k : k * tints[t][c] / 255 }
  } })
  if (rows.length < H && ground != null) for (let i = rows.length; i < H; i++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) pic[i * row + x * 3 + c] = 153 + (ground >> (16 - 8 * c) & 255) * .4
  magick(['-size', `${W}x${H}`, '-depth', '8', 'rgb:-', '-quality', '88', out], pic)
  // Areas closer than about 6% of the width become one circle.
  const circles = list => join(list, W * .06).map(([l, t, r, u, how]) => { const m = W * .004, x = Math.max(0, l - m), v = Math.max(0, t - m); return [x / W, v / H, (Math.min(W, r + m) - x) / W, (Math.min(H, u + m) - v) / H].map(n => round(n * 100)).concat(how || []) }).sort((p, q) => p[1] - q[1])
  return { size: [W, H], share: Math.min(1, Math.round(changed / (W * H) * 1e4) / 1e4), circles: { before: circles(gone), now: circles(fresh) } }
}
