// ---- Another way to compare for as long as a key is held, over the picture that the mouse is on: Shift looks through it to the other one, Alt divides it there, and Ctrl shows the difference. It lies on the picture, so nothing below it changes.
const lens = document.createElement('div'), rim = document.createElement('i'); lens.className = 'lens'; lens.setAttribute('aria-hidden', 'true'); rim.className = 'rim'
let keyed = null, mouse = null, turning = false, zoomed = false
const keys = { Shift: 'glass', Alt: 'divide', Control: 'diff' }
const capped = (shots, cap) => shots.find(s => s.dataset.cap === cap)
// The pair under the mouse: { host, on: the picture that is pointed at, shots, r: where that is }. In the open picture there is only one at a time.
function pointed() {
  const e = mouse && document.elementFromPoint(...mouse), within = r => mouse[0] >= r.left && mouse[0] <= r.right && mouse[1] >= r.top && mouse[1] <= r.bottom, v = e?.closest('.views')
  // An open picture has no frame, so it gets the one that it has on the page.
  if (e && full.open) { const { left, top, right, width } = img.getBoundingClientRect(), f = set[i].getBoundingClientRect(), height = width * f.height / f.width, r = { left, top, right, width, height, bottom: top + height }; return !closing && pan.contains(e) && set[i].closest('.pair') && within(r) ? { host: pan, on: set[i], shots: set, r } : null }
  if (!v || !within(v.getBoundingClientRect())) return null
  const shots = $$('.shot', v), how = root.dataset.compare, r = capped(shots, 'Now').getBoundingClientRect()
  // In these two ways both lie in the same place.
  const on = how === 'slider' ? within(r) && capped(shots, mouse[0] <= r.left + r.width * $('input', v).value / 100 ? 'Before' : 'Now') : how === 'peek' ? within(r) && capped(shots, 'Now') : shots.find(s => shown(s) && within(s.getBoundingClientRect()))
  return on ? { host: v, on, shots, r: on.getBoundingClientRect() } : null
}
function look() {
  const p = keyed && !(keyed === 'glass' && !full.open && root.dataset.compare === 'peek') ? pointed() : null; if (!p || (keyed === 'diff' && (p.on.dataset.cap === 'Difference' || !capped(p.shots, 'Difference')))) { lens.remove(); return }
  const cap = p.on.dataset.cap, shows = keyed === 'diff' ? ['Difference'] : keyed === 'glass' ? [cap === 'Before' ? 'Now' : 'Before'] : ['Before', cap === 'Before' ? 'Now' : cap], fresh = lens.parentElement !== p.host || lens.dataset.on !== cap || lens.dataset.how !== keyed
  if (fresh) { lens.dataset.on = cap; lens.dataset.how = keyed; lens.replaceChildren(...shows.map(c => { const from = $('img', capped(p.shots, c)), e = new Image(); e.src = from.currentSrc || from.src; e.alt = ''; return e }), rim); p.host.append(lens) }
  const h = p.host.getBoundingClientRect(), x = mouse[0] - p.r.left, y = mouse[1] - p.r.top; Object.assign(lens.style, { left: p.r.left - h.left + 'px', top: p.r.top - h.top + 'px', width: p.r.width + 'px', height: p.r.height + 'px' })
  for (const [k, v] of Object.entries({ '--hx': x, '--hy': y, '--s': fresh ? 0 : clamp(p.r.width * .19, 44, full.open ? 130 : 80) })) lens.style.setProperty(k, v + 'px')
  if (keyed === 'divide') { const [a, b] = lens.children; a.style.clipPath = `inset(0 ${p.r.width - x}px 0 0)`; b.style.clipPath = `inset(0 0 0 ${x}px)` }
}
// For as long as it is held it goes along with what scrolls, glides and is zoomed.
function hold(how) { keyed = how; if (!how) return look(); if (turning) return; turning = true; (function step() { look(); keyed ? requestAnimationFrame(step) : turning = false })() }
const wordy = () => !!document.activeElement?.matches('textarea,input:not([type=range]),[contenteditable]')
const heldBy = e => e.metaKey || wordy() ? null : e.ctrlKey ? (e.shiftKey || e.altKey || zoomed ? null : 'diff') : keyed === 'divide' && e.altKey ? keyed : e.shiftKey ? 'glass' : e.altKey ? 'divide' : null
for (const type of ['keydown', 'keyup']) addEventListener(type, e => {
  if (!Object.hasOwn(keys, e.key)) return; if (e.key === 'Control') zoomed = false
  // On Windows Alt alone would go to the menus.
  if (e.key === 'Alt' && lens.isConnected) e.preventDefault()
  const how = heldBy(e); hold(how && type === 'keydown' ? keys[e.key] : how)
}, true)
// The keys are read here as well, since they may have been pressed in another window or in an app on the page. Not when only the page moved under the mouse.
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || (mouse && mouse[0] === e.clientX && mouse[1] === e.clientY)) return; mouse = [e.clientX, e.clientY]; const how = heldBy(e); if (how !== keyed) hold(how) }, true)
// Ctrl and the wheel is to zoom, until the key is pressed again.
addEventListener('wheel', e => { if (e.ctrlKey && keyed === 'diff') { zoomed = true; hold(null) } }, { capture: true, passive: true })
addEventListener('blur', () => { zoomed = false; hold(null) }); root.addEventListener('pointerleave', () => { mouse = null })
