// Compares two pictures of the same screen: how much changed, where, and a picture with the changes in green.
// Needs ImageMagick 7 (magick).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const M = (...a) => String(execFileSync('magick', a, { stdio: ['ignore', 'pipe', 'pipe'] }))
const round = v => Math.round(v * 10) / 10

export function compare(before, now, out) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-')), t = n => path.join(tmp, n + '.png')
  try {
    const size = f => M('identify', '-format', '%w %h', f).split(' ').map(Number), [a, b] = [size(before), size(now)]
    const W = Math.max(a[0], b[0]), H = Math.max(a[1], b[1])
    for (const [f, n] of [[before, 'a'], [now, 'b']]) M(f, '-background', 'white', '-gravity', 'northwest', '-extent', `${W}x${H}`, '-alpha', 'off', t(n))
    // A pixel differs when it lies more than 2% outside the range of the other picture's pixels next to it, either way round.
    // So text that is only smoothed differently does not count, and anything that moved two pixels does.
    const outside = (x, y, m) => {
      M(t(y), '-morphology', 'Erode', 'Square:1', t('lo')); M(t(y), '-morphology', 'Dilate', 'Square:1', t('hi'))
      M('(', t('lo'), t(x), '-compose', 'MinusSrc', '-composite', ')', '(', t(x), t('hi'), '-compose', 'MinusSrc', '-composite', ')', '-compose', 'Lighten', '-composite', '-separate', '-evaluate-sequence', 'Max', '-threshold', '2%', '-alpha', 'off', t(m))
    }
    outside('a', 'b', 'm1'); outside('b', 'a', 'm2')
    M(t('m1'), t('m2'), '-compose', 'Lighten', '-composite', t('mask'))
    const share = +M(t('mask'), '-format', '%[fx:mean]', 'info:')
    // What is the same fades; what changed keeps its colours under a green tint, so it can still be read.
    M('(', t('b'), '-fill', 'white', '-colorize', '60%', ')', '(', t('b'), '-size', `${W}x${H}`, 'xc:#9be8bf', '-compose', 'Multiply', '-composite', ')', '(', t('mask'), '-morphology', 'Dilate', 'Square:3', ')', '-compose', 'Over', '-composite', '-quality', '88', out)
    // Areas closer than about 6% of the width grow together, and become one circle.
    const grow = Math.round(W * .03), list = share ? M(t('mask'), '-morphology', 'Dilate', `Rectangle:${grow * 2 + 1}x${grow * 2 + 1}`, '-define', 'connected-components:verbose=true', '-define', 'connected-components:area-threshold=9', '-connected-components', '8', 'null:') : ''
    const circles = [...list.matchAll(/(\d+)x(\d+)\+(\d+)\+(\d+) \S+ \d+ (\S+)/g)].filter(m => /255|white|gray\(100%\)/.test(m[5])).map(m => m.slice(1, 5).map(Number))
      .map(([w, h, x, y]) => [round(x / W * 100), round(y / H * 100), round(w / W * 100), round(h / H * 100)]).sort((p, q) => p[1] - q[1])
    return { size: [W, H], share: Math.round(share * 1e4) / 1e4, circles }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}
