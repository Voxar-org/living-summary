const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const NS = 'http://www.w3.org/2000/svg', make = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e }
const shown = e => e.checkVisibility()
const wide = matchMedia('(min-width:641px)')

// ---- Turns: outlines, and lines from the margin to what each changed
let view, on = new Set(), peek = null
const has = (e, t) => e.dataset.t?.split(' ').includes(t)
const button = t => $(`[data-turn="${CSS.escape(t)}"]`, view)
// The smallest things a turn changed: a detail before the part it is in, and a part's drawings before the part.
function targets(t) {
  const all = $$('[data-t]', view).filter(e => has(e, t) && shown(e) && !(e.matches('.gone.is') && shown(e.previousElementSibling)))
  return all.filter(e => !all.some(o => o !== e && e.contains(o))).flatMap(e => { const s = e.matches('.part') ? $$('.stage', e) : []; return s.length ? s : [e] })
}
const active = () => [...new Set([...on, ...(peek ? [peek] : [])])].filter(t => button(t) && shown(button(t)))
function mark() {
  for (const e of $$('[data-on]')) { delete e.dataset.on; e.style.boxShadow = '' }
  const rings = new Map()
  for (const t of active()) for (const e of targets(t)) rings.set(e, [...(rings.get(e) || []), button(t).style.getPropertyValue('--c')])
  for (const [e, cs] of rings) { e.dataset.on = ''; e.style.boxShadow = (e.matches('td,th,.call') ? cs.map((c, i) => `inset 0 0 0 ${3 + i * 3}px ${c}`) : ['0 0 0 2px var(--bg)', ...cs.map((c, i) => `0 0 0 ${6 + i * 4}px ${c}`)]).join(',') }
  view.classList.toggle('picking', rings.size > 0)
  for (const p of $$('.part', view)) p.classList.toggle('hit', p.matches('[data-on]') || !!$('[data-on]', p))
  for (const b of $$('[data-turn]', view)) b.setAttribute('aria-pressed', on.has(b.dataset.turn))
  lines()
}
function lines() {
  const svg = $('#lines'), top = $('.task', view).getBoundingClientRect().bottom, end = innerHeight - (wide.matches ? 0 : $('.rail', view)?.offsetHeight || 0)
  svg.replaceChildren(); $$('.rail small', view).forEach(s => s.textContent = '')
  for (const [n, t] of active().entries()) {
    const b = button(t), r = b.getBoundingClientRect(), c = b.style.getPropertyValue('--c'), x = r.right, y = r.top + r.height / 2, G = $('main', view).getBoundingClientRect().left - 14 - n * 6
    let above = 0, below = 0
    for (const e of targets(t)) {
      const q = e.getBoundingClientRect(), X = q.left - (e.matches('td,th,.call') ? 0 : 6), Y = q.top + Math.min(q.height / 2, 34)
      if (Y < top) { above++; continue }
      if (Y > end) { below++; continue }
      if (!wide.matches) continue
      // Down the margin first, so that a line crosses only the row it goes to.
      const k = Math.min(12, Math.abs(Y - y) / 2) * Math.sign(Y - y), h = Math.abs(k)
      svg.append(make('path', { d: `M${x} ${y}H${G - h}Q${G} ${y} ${G} ${y + k}V${Y - k}Q${G} ${Y} ${G + h} ${Y}H${X}`, stroke: c }), make('circle', { cx: X, cy: Y, r: 5, fill: c }))
    }
    $('small', b).textContent = [above && above + ' above', below && below + ' below'].filter(Boolean).join(', ')
  }
}
let due; const soon = () => { due ||= requestAnimationFrame(() => { due = 0; lines() }) }
addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon)
function find(ts) {
  const all = ts.flatMap(targets), top = $('.task', view).offsetHeight
  if (all.length && !all.some(e => { const r = e.getBoundingClientRect(); return r.bottom > top + 40 && r.top < innerHeight - 90 })) all[0].scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })
}
for (const b of $$('[data-turn]')) {
  const t = b.dataset.turn
  b.onclick = () => { peek = null; on.delete(t) || on.add(t); mark(); if (on.has(t)) find([t]) }
  b.onpointerenter = e => { if (e.pointerType === 'mouse') { peek = t; mark() } }
  b.onpointerleave = () => { if (peek) { peek = null; mark() } }
}
for (const g of $$('.group')) g.onclick = () => {
  const ts = $$('[data-turn]', g.nextElementSibling).filter(shown).map(b => b.dataset.turn), off = ts.every(t => on.has(t))
  for (const t of ts) off ? on.delete(t) : on.add(t)
  mark(); if (!off) find(ts)
}
for (const p of $$('.part[data-t]')) {
  p.onpointerenter = e => { if (e.pointerType === 'mouse') for (const b of $$('[data-turn]', view)) b.classList.toggle('lit', has(p, b.dataset.turn)) }
  p.onpointerleave = () => $$('.lit').forEach(b => b.classList.remove('lit'))
}

// ---- Several summaries on one page, and playing the turns
function go(id) {
  $$('.view').forEach(v => v.hidden = v.id !== id); $$('[data-go]').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === id))
  view = document.getElementById(id); on = new Set(); peek = null; upto = turns().length; label(); mark(); scrollTo(0, 0)
}
const names = () => Object.fromEntries($$('[data-turn]', view).map(b => [b.dataset.turn, b]))
const order = new Map($$('.view').map(v => [v.id, $$('[data-turn]', v).map(b => b.dataset.turn).reverse()]))
const turns = () => order.get(view.id)
let upto
const replay = $('[data-replay]')
function label() { if (replay) { replay.hidden = !turns().length; replay.textContent = upto < turns().length ? `Next turn: ${names()[turns()[upto]].dataset.name}` : 'Replay the turns' } }
if (replay) replay.onclick = () => {
  upto = upto < turns().length ? upto + 1 : 1
  const list = turns(), by = names(), now = list.slice(0, upto), last = list[upto - 1]
  for (const t of list) { const li = by[t].parentElement; li.hidden = !now.includes(t); $(`[data-list="${t === last ? 'new' : 'old'}"]`, view).prepend(li) }
  $('[data-group="new"]', view).hidden = false; $('[data-group="old"]', view).hidden = upto < 2
  for (const p of $$('.part', view)) p.hidden = !now.some(t => has(p, t))
  on = new Set([last]); peek = null; label(); mark(); find([last])
}
for (const b of $$('[data-go]')) b.onclick = () => go(b.dataset.go)

// ---- Views of a drawing, and the slider
for (const b of $$('[data-mode]')) b.onclick = () => {
  b.closest('.stage').dataset.view = b.dataset.mode
  for (const o of b.parentElement.children) o.setAttribute('aria-pressed', o === b)
  mark()
}
for (const r of $$('.slide input')) r.oninput = () => r.parentElement.style.setProperty('--x', r.value + '%')

// ---- Lines inside a drawing: states, and data that belongs together
function link(box) {
  const svg = $('.links', box), o = box.getBoundingClientRect(), all = JSON.parse(box.dataset.links), graph = box.matches('.graph')
  svg.replaceChildren(); if (!o.width) return
  const defs = make('defs', {}), head = make('marker', { id: 'head', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' })
  head.append(make('path', { d: 'M0 0L10 5L0 10z', fill: 'context-stroke', stroke: 'none' })); defs.append(head); svg.append(defs)
  const rect = id => { const e = $(`[data-id="${CSS.escape(id)}"]`, box); if (!e || !shown(e)) return; const r = e.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, x: (r.left + r.right) / 2 - o.left, y: (r.top + r.bottom) / 2 - o.top } }
  for (const k of all) {
    const a = rect(k.from), b = rect(k.to); if (!a || !b) continue
    const line = d => svg.insertBefore(make('path', { d, class: k.change || '', 'marker-end': 'url(#head)' }), svg.querySelector('text'))
    if (graph) {
      const Y = b.t + 20
      if (Math.abs(a.x - b.x) < 20) line(`M${a.r} ${a.y}C${a.r + 44} ${a.y} ${b.r + 44} ${Y} ${b.r + 2} ${Y}`)
      else { const s = b.x > a.x ? 1 : -1, x = s > 0 ? a.r : a.l, X = s > 0 ? b.l - 2 : b.r + 2; line(`M${x} ${a.y}C${x + 34 * s} ${a.y} ${X - 34 * s} ${Y} ${X} ${Y}`) }
      continue
    }
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, side = all.some(m => m.from === k.to && m.to === k.from) ? 11 : 0
    const edge = q => Math.min(ux ? (q.r - q.l) / 2 / Math.abs(ux) : 1e9, uy ? (q.b - q.t) / 2 / Math.abs(uy) : 1e9) + 3
    const ox = -uy * side, oy = ux * side, x1 = a.x + ux * edge(a) + ox, y1 = a.y + uy * edge(a) + oy, x2 = b.x - ux * edge(b) + ox, y2 = b.y - uy * edge(b) + oy
    line(`M${x1} ${y1}L${x2} ${y2}`)
    const t = make('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 + (Math.abs(uy) < .3 ? (ux > 0 ? 20 : -10) : 5), 'text-anchor': 'middle', class: k.change || '' })
    t.textContent = (k.change === 'new' ? 'New: ' : k.change === 'gone' ? 'Removed: ' : '') + k.text; svg.append(t)
  }
}
const sized = new ResizeObserver(es => es.forEach(e => link(e.target))); $$('.linked').forEach(b => sized.observe(b))
for (const b of $$('[data-flag]')) b.onclick = () => { const s = b.closest('.stage'); b.setAttribute('aria-pressed', s.classList.toggle(b.dataset.flag)); link($('.linked', s)); mark() }

// ---- A picture at full size. Works with a trackpad, a mouse with a wheel, a Magic Mouse and touch.
const full = $('#full'), pan = $('.pan', full), img = $('img', full), seg = $('.seg', full)
let set = [], i = 0, z = 1, x = 0, y = 0
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
function place() {
  const mx = Math.max(0, (img.offsetWidth * z - pan.clientWidth) / 2), my = Math.max(0, (img.offsetHeight * z - pan.clientHeight) / 2)
  x = clamp(x, -mx, mx); y = clamp(y, -my, my); img.style.transform = `translate(${x}px,${y}px) scale(${z})`; pan.classList.toggle('in', z > 1)
}
function zoom(by, cx, cy) {
  const r = pan.getBoundingClientRect(), px = (cx ?? r.left + r.width / 2) - r.left - r.width / 2, py = (cy ?? r.top + r.height / 2) - r.top - r.height / 2, to = clamp(z * by, 1, 8)
  x = px - (px - x) * to / z; y = py - (py - y) * to / z; z = to; place()
}
function show(n) {
  const from = $('img', set[i]), s = set[i = (n + set.length) % set.length], p = $('img', s)
  if (from.width / from.height !== p.width / p.height && from.getAttribute('height') !== p.getAttribute('height')) { z = 1; x = y = 0 }
  img.src = p.src; img.alt = s.dataset.cap; const w = +p.getAttribute('width'), h = +p.getAttribute('height'), k = Math.min(pan.clientWidth / w, pan.clientHeight / h)
  img.style.width = w * k + 'px'; img.style.height = h * k + 'px'
  $('.tools b', full).textContent = set.length > 3 ? s.dataset.cap : ''; $$('button', seg).forEach((b, m) => b.setAttribute('aria-pressed', m === i)); place()
}
for (const s of $$('.shot')) s.onclick = () => {
  set = $$('.shot', s.closest('.stage')); i = set.indexOf(s); z = 1; x = y = 0
  const few = set.length <= 3
  seg.replaceChildren(...(few ? set.map((e, m) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.to = m; b.textContent = e.dataset.cap; b.onclick = () => show(m); return b }) : [])); seg.hidden = !few
  $$('[data-step]', full).forEach(b => b.hidden = few); full.showModal(); show(i)
}
$$('[data-step]', full).forEach(b => b.onclick = () => show(i + +b.dataset.step)); $$('[data-zoom]', full).forEach(b => b.onclick = () => zoom(+b.dataset.zoom)); $('[data-close]', full).onclick = () => full.close()
full.onkeydown = e => { const k = { ArrowLeft: () => show(i - 1), ArrowRight: () => show(i + 1), '+': () => zoom(1.5), '-': () => zoom(.67) }[e.key]; if (k) { e.preventDefault(); k() } }
addEventListener('resize', () => { if (full.open) show(i) })
// A wheel that turns in notches zooms. A surface that scrolls smoothly (trackpad, Magic Mouse) moves; its pinch comes with ctrlKey.
const notch = e => e.deltaMode > 0 || (!e.deltaX && !!e.wheelDeltaY && e.wheelDeltaY % 120 === 0 && Math.abs(e.wheelDeltaY + 3 * e.deltaY) > 1)
pan.addEventListener('wheel', e => {
  e.preventDefault()
  if (e.ctrlKey || e.metaKey) zoom(Math.exp(-clamp(e.deltaY, -40, 40) * .01), e.clientX, e.clientY)
  else if (notch(e)) zoom(e.deltaY < 0 ? 1.25 : .8, e.clientX, e.clientY)
  else { x -= e.deltaX; y -= e.deltaY; place() }
}, { passive: false })
let pinch = 1 // Safari tells of a trackpad's pinch with events of its own.
pan.addEventListener('gesturestart', e => { e.preventDefault(); pinch = 1 }); pan.addEventListener('gesturechange', e => { e.preventDefault(); if (!at.size) { zoom(e.scale / pinch, e.clientX, e.clientY); pinch = e.scale } })
const at = new Map(); let moved = 0, start
pan.onpointerdown = e => { if (e.button) return; if (!at.size) { moved = 0; start = [e.clientX, e.clientY] } at.set(e.pointerId, [e.clientX, e.clientY]) }
pan.onpointermove = e => {
  const was = at.get(e.pointerId); if (!was) return
  const other = [...at].find(([id]) => id !== e.pointerId)?.[1], now = [e.clientX, e.clientY]
  moved = Math.max(moved, Math.hypot(now[0] - start[0], now[1] - start[1]), other ? 99 : 0)
  if (moved > 5 && !pan.hasPointerCapture(e.pointerId)) pan.setPointerCapture(e.pointerId)
  if (other) { const d = p => Math.hypot(p[0] - other[0], p[1] - other[1]); zoom(d(now) / (d(was) || 1), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2); x += (now[0] - was[0]) / 2; y += (now[1] - was[1]) / 2 } else { x += now[0] - was[0]; y += now[1] - was[1] }
  at.set(e.pointerId, now); place()
}
pan.onpointerup = pan.onpointercancel = e => {
  if (!at.delete(e.pointerId) || at.size) return
  const dx = e.clientX - start[0]; if (e.type === 'pointerup' && e.pointerType === 'touch' && z === 1 && moved < 99 * 5 && Math.abs(dx) > 60 && moved !== 99) show(i + (dx < 0 ? 1 : -1))
}
pan.onclick = e => { if (moved > 5 || e.detail > 1) return; if (e.target === pan) full.close(); else z > 1 ? zoom(1 / z) : zoom(2.5, e.clientX, e.clientY) }

go($('.view').id)
