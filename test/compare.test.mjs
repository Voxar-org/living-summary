import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { compare } from '../src/compare.mjs'
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-')), f = n => path.join(dir, n)
const draw = (name, ...boxes) => { execFileSync('magick', ['-size', '400x800', 'xc:white', '-fill', 'black', ...boxes.flatMap(b => ['-draw', `rectangle ${b}`]), f(name)]); return f(name) }
test.after(() => fs.rmSync(dir, { recursive: true, force: true }))

test('the same picture has no difference', () => {
  const r = compare(draw('a.png', '20,20 100,60'), draw('b.png', '20,20 100,60'), f('d.jpg'))
  assert.equal(r.share, 0); assert.deepEqual(r.circles, [])
})
test('each changed area gets one circle, around it, and close ones share one', () => {
  const r = compare(draw('a.png'), draw('b.png', '40,80 120,100', '130,80 200,100', '40,600 120,640'), f('d.jpg'))
  assert.equal(r.circles.length, 2); assert.deepEqual(r.size, [400, 800])
  const [x, y, w, h] = r.circles[0]; assert.ok(x <= 10 && x + w >= 50 && y <= 10 && y + h >= 12.5 && h < 10)
  assert.ok(fs.existsSync(f('d.jpg')))
})
test('a change over the whole picture is told by its share', () => {
  assert.ok(compare(draw('a.png'), draw('b.png', '0,0 400,700'), f('d.jpg')).share > .5)
})
