import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { compare } from '../skills/living-summary/src/compare.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-')), f = n => path.join(dir, n)
const draw = (name, ...boxes) => { magick(['-size', '400x800', 'xc:white', '-fill', 'black', ...boxes.flatMap(b => ['-fill', b === section ? '#dddddd' : 'black', '-draw', `rectangle ${b}`]), f(name)]); return f(name) }
test.after(() => fs.rmSync(dir, { recursive: true, force: true }))

test('the same picture has no difference', () => {
  const r = compare(draw('a.png', '20,20 100,60'), draw('b.png', '20,20 100,60'), f('d.jpg'))
  assert.equal(r.share, 0); assert.deepEqual(r.circles, { before: [], now: [] })
})
test('each changed area gets one circle, around it, and close ones share one', () => {
  const r = compare(draw('a.png'), draw('b.png', '40,80 120,100', '130,80 200,100', '40,600 120,640'), f('d.jpg'))
  assert.equal(r.circles.now.length, 2); assert.equal(r.circles.before.length, 0); assert.deepEqual(r.size, [400, 800])
  const [x, y, w, h] = r.circles.now[0]; assert.ok(x <= 10 && x + w >= 50 && y <= 10 && y + h >= 12.5 && h < 10)
  assert.ok(fs.existsSync(f('d.jpg')))
})
const colour = (file, x, y) => String(magick([file, '-format', `%[fx:int(255*p{${x},${y}}.r)] %[fx:int(255*p{${x},${y}}.g)]`, 'info:'])).split(' ').map(Number)
const red = ([r, g]) => r > g + 20, green = ([r, g]) => g > r + 20
// A heading, a section, and two rows below it that differ from each other.
const top = '20,20 300,60', section = '40,100 360,180', rows = y => [`40,${y} 200,${y + 30}`, `40,${y + 60} 320,${y + 80}`]
test('a section that is gone is all that is marked, although everything below it moved up', () => {
  const r = compare(draw('a.png', top, section, ...rows(220)), draw('b.png', top, ...rows(100)), f('d.png'))
  assert.deepEqual(r.circles.now, []); assert.equal(r.circles.before.length, 1)
  const [x, y, w, h] = r.circles.before[0]; assert.ok(x <= 10 && x + w >= 90 && y <= 12.5 && y + h >= 22.5 && h < 14, r.circles.before[0].join())
  assert.ok(red(colour(f('d.png'), 45, 140))); const still = colour(f('d.png'), 45, 235); assert.ok(!red(still) && !green(still), still.join())
})
test('a section that is new is all that is marked, although everything below it moved down', () => {
  const r = compare(draw('a.png', top, ...rows(100)), draw('b.png', top, section, ...rows(220)), f('d.png'))
  assert.deepEqual(r.circles.before, []); assert.equal(r.circles.now.length, 1); assert.ok(green(colour(f('d.png'), 45, 140)))
})
test('a word that became another on a button is one mark around the word, in its own colours in the difference, also when it is a little taller', () => {
  // The first word has a letter that stands higher, and one that hangs lower.
  const button = (name, ...word) => { magick(['-size', '400x800', 'xc:white', '-fill', '#113355', '-draw', 'rectangle 20,300 380,360', '-fill', 'white', ...word.flatMap(b => ['-draw', `rectangle ${b}`]), f(name)]); return f(name) }
  const r = compare(button('a.png', '170,320 176,340', '180,325 200,340', '205,325 225,343'), button('b.png', '172,322 190,340', '195,326 228,340'), f('d.png'))
  for (const list of [r.circles.before, r.circles.now]) { assert.equal(list.length, 1, JSON.stringify(r.circles)); assert.equal(list[0][4], 'changed'); assert.ok(list[0][2] < 25, list[0].join()) }
  const at = (x, y) => String(magick([f('d.png'), '-format', ['r', 'g', 'b'].map(c => `%[fx:round(255*p{${x},${y}}.${c})]`).join(' '), 'info:'])).split(' ').map(Number)
  // The word, the button right beside it, and the button further away, which is the same and fades.
  assert.deepEqual([at(200, 330), at(192, 330), at(40, 330)], [[255, 255, 255], [17, 51, 85], [159, 173, 187]])
})
test('what comes into view because something above it went is not new', () => {
  const r = compare(draw('a.png', top, section, '40,240 200,700', '40,760 360,799'), draw('b.png', top, '40,120 200,580', '40,640 360,690', '40,720 200,790'), f('d.png'))
  assert.deepEqual(r.circles.now, []); assert.equal(r.circles.before.length, 1)
})
test('what is new down to the edge is marked, also when what stood above it became lower', () => {
  const line = y => `20,${y} 380,${y + 8}`, r = compare(draw('a.png', top, '40,100 360,188', line(200)), draw('b.png', top, line(112), ...Array.from({ length: 679 }, (_, i) => `40,${121 + i} ${200 + i * 37 % 151},${121 + i}`)), f('d.png'))
  assert.ok(r.circles.now.some(([, y, , h]) => y <= 16 && y + h >= 95), JSON.stringify(r.circles))
})
test('a line between rows is not circled, and nor is a clock that is left out', () => {
  assert.deepEqual(compare(draw('a.png', top, '40,100 360,101'), draw('b.png', top), f('d.png')).circles, { before: [], now: [] })
  assert.deepEqual(compare(draw('a.png', '20,20 60,40', section), draw('b.png', '30,20 70,40', section), f('d.png'), { skip: 50 }).circles, { before: [], now: [] })
})
test('a clock that is left out stays out when what is below it moved', () => {
  const old = draw('a.png', '20,12 60,40', '300,8 360,30', top.replace('20,20', '20,70').replace(',60', ',110'), '40,200 360,230', '40,300 200,330'), now = draw('b.png', '30,20 90,34', top.replace('20,20', '20,70').replace(',60', ',110'), '40,200 300,290', '40,360 200,390')
  assert.ok(compare(old, now, f('d.png')).circles.now.some(c => c[1] < 6)); const r = compare(old, now, f('d.png'), { skip: 50 })
  for (const l of [r.circles.before, r.circles.now]) assert.ok(l.every(c => c[1] > 6), JSON.stringify(r.circles)); assert.ok(r.circles.now.length)
})
test('something gone above a button that stays at the bottom is marked where it was', () => {
  const foot = '40,740 360,780', r = compare(draw('a.png', top, section, foot), draw('b.png', top, foot), f('d.png'))
  assert.deepEqual(r.circles.now, []); assert.equal(r.circles.before.length, 1); assert.ok(red(colour(f('d.png'), 45, 140))); assert.ok(!red(colour(f('d.png'), 45, 760)))
})
test('a row that is gone from a list is marked from its own top to its own end, not from the middle of its words', () => {
  // Rows of 60 that differ in their words only, which all start with the same few lines of pixels. A line of words has no two rows of pixels alike.
  const list = widths => widths.flatMap((w, i) => { const y = 100 + i * 60; return [`40,${y + 20} 60,${y + 26}`, ...Array.from({ length: 14 }, (_, k) => `40,${y + 27 + k} ${w + k * 37 % 41},${y + 27 + k}`), `20,${y + 58} 380,${y + 59}`] })
  const r = compare(draw('a.png', top, ...list([100, 160, 220, 280])), draw('b.png', top, ...list([100, 220, 280])), f('d.png'))
  assert.deepEqual(r.circles.now, []); assert.equal(r.circles.before.length, 1)
  const [, y, , h] = r.circles.before[0].map(v => v * 8); assert.ok(y > 160 && y <= 180 && y + h >= 200 && y + h < 240, [y, y + h].join())
})
test('a word that changed in its place is circled on both', () => {
  const r = compare(draw('a.png', top, '40,100 80,130'), draw('b.png', top, '90,100 140,130'), f('d.png'))
  assert.equal(r.circles.before.length, 1); assert.equal(r.circles.now.length, 1); assert.deepEqual([r.circles.before[0][4], r.circles.now[0][4]], ['changed', 'changed'])
})
test('what stands where nothing was is new, and what left nothing behind is gone, also without moving anything', () => {
  const r = compare(draw('a.png', top, '40,300 90,330'), draw('b.png', top, '260,300 330,330'), f('d.png'))
  assert.deepEqual([r.circles.before.map(c => c[4]), r.circles.now.map(c => c[4])], [[undefined], [undefined]])
  assert.ok(red(colour(f('d.png'), 92, 315)) && green(colour(f('d.png'), 332, 315)))
})
test('a change over the whole picture is told by its share', () => {
  assert.ok(compare(draw('a.png'), draw('b.png', '0,0 400,700'), f('d.jpg')).share > .5)
})
