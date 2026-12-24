// ---- Live views: the app itself, in a frame where its picture was. It comes when it is near, or when Play is pressed if it is heavy, and lies on the picture once it has drawn, so nothing moves.
const lives = $$('.live-side'), copied = root.hasAttribute('data-site'), hosted = !!window.claude?.use && !copied, served = location.protocol === 'http:' && /^(127\.0\.0\.1|localhost)$/.test(location.hostname)
// In a copy for a website the app lies beside the page, at the same origin. So it does when that copy is published as an artifact.
const originOf = s => s.dataset.copy && copied ? location.origin : s.dataset.copy ? `http://${s.dataset.copy}.localhost${location.port && ':' + location.port}` : s.dataset.address && new URL(s.dataset.address).origin
const addressOf = s => copied ? s.dataset.copy && new URL('live/' + s.dataset.copy + s.dataset.path, document.baseURI).href : s.dataset.copy ? originOf(s) + s.dataset.path : s.dataset.address
const FAR = 600, LONG = 20000 // How near the screen it starts, in px, and how long an app may take to load, and then to draw, in ms. One that comes later is shown all the same.
function is(s, state, text) {
  s.dataset.state = state; const again = $('[data-again]', s), tab = $('[data-tab]', s), play = $('[data-play]', s), runs = state === 'load' || state === 'live', stopped = state === 'stop'
  $('.live-is', s).textContent = text || (state === 'load' ? 'Loading' : state === 'live' ? $('.live-is', s).dataset.live : 'Picture'); $('.shot', s).inert = runs
  again.textContent = runs || stopped ? 'Start over' : 'Try again'; again.toggleAttribute('data-off', !s.url || stopped); tab.toggleAttribute('data-off', !tab.href || (state === 'picture' && !hosted))
  // One that is late is a picture meanwhile, and still loads: it has a frame, and can be stopped.
  const does = runs || s.frame ? 'Stop' : 'Play'; play.dataset.play = does; play.title = does; play.setAttribute('aria-label', `${does}: ${s.getAttribute('aria-label')}`); play.toggleAttribute('data-off', !runs && !stopped && !s.frame)
  if (state !== 'live') use(s, false); if (s.frame) s.frame.tabIndex = state === 'live' ? 0 : -1
}
const drop = s => { clearTimeout(s.late); s.frame?.remove(); s.frame = null }
// Its frame is taken away, so that nothing of it runs any longer. What a copied app has kept in the browser stays, for when it is played again.
function stopLive(s, text = 'Stopped') { s.run = null; drop(s); is(s, 'stop', text) }
// The first time: a light one starts by itself, and a heavy one waits for Play. One that cannot run here is a picture, heavy or not.
function firstLive(s) {
  const link = hosted ? s.dataset.artifact : (served || copied) && addressOf(s); if (!s.hasAttribute('data-heavy') || !link) return startLive(s)
  s.begun = true; $('[data-tab]', s).href = link; stopLive(s, 'Heavy: press Play')
}
function frame(s, tag) { const f = document.createElement(tag); f.className = 'live-in'; $('.live-window', s).append(f); return s.frame = f }
// Where there is nothing to run: a page that is only a file, an artifact, or the picture for the chat.
async function startLive(s, over) {
  drop(s); s.begun = true; if (hosted) return embed(s)
  if (!(served || copied) || !addressOf(s)) return is(s, 'picture', root.classList.contains('still') ? 'Can be used on the page' : '')
  s.url = addressOf(s); $('[data-tab]', s).href = s.url; is(s, 'load'); const run = s.run = {}, img = $('img', s)
  // The picture first, so that its place is never empty.
  img.loading = 'eager'; await img.decode().catch(e => console.warn(e)); if (s.run !== run) return
  if (s.dataset.address) { try { await fetch(s.url, { mode: 'no-cors' }) } catch (e) { console.warn(e); if (s.run === run) is(s, 'picture', 'Picture: the app is not running'); return } if (s.run !== run) return }
  const f = frame(s, 'iframe'); f.title = s.getAttribute('aria-label'); f.tabIndex = -1; f.sandbox = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads'
  // A copied app says itself when it has drawn. Of another, only how long it took when it was photographed is known.
  const tooLong = () => { clearTimeout(s.late); s.late = setTimeout(() => is(s, 'picture', 'Picture: the app did not start'), LONG) }; tooLong()
  f.onload = () => { if (s.dataset.state === 'live') return; if (s.dataset.copy) return tooLong(); clearTimeout(s.late); s.late = setTimeout(() => is(s, 'live'), 250 + +s.dataset.wait) }
  f.src = over && s.dataset.copy && !copied ? `${originOf(s)}/living-summary/start-over?to=${encodeURIComponent(s.dataset.path)}` : s.url
}
// In an artifact the app is another artifact. Whatever goes wrong, the picture stays.
async function embed(s) {
  const link = s.dataset.artifact; if (!link) return is(s, 'picture')
  $('[data-tab]', s).href = link; is(s, 'load'); const box = frame(s, 'div'), a = document.createElement('a'); Object.assign(a, { href: link, target: '_blank', rel: 'noopener' }); a.append($('img', s).cloneNode()); box.append(a)
  const not = why => { if (s.frame !== box) return; console.warn('The app does not run in this artifact:', why); drop(s); is(s, 'picture') }
  try {
    const e = await claude.use('embed'); if (s.frame !== box) return; if (!e?.render) return not('it cannot show another one')
    const shows = await e.render(box, { server: 'Artifacts', tool: 'render_artifact', input: { slug: link } }), heard = ({ status, reason } = {}) => { if (s.frame !== box) return; if (status === 'live') is(s, 'live'); else if (status !== 'loading') not(reason || status) }
    heard(shows); shows?.onStatus?.(heard)
  } catch (e) { not(e) }
}
// Only what is near and seen: of two in the same place, the one that is shown.
const wake = s => { if (s.near && !s.begun && shown(s)) firstLive(s) }
const nears = new IntersectionObserver(es => { for (const e of es) { const s = e.target; s.near = e.isIntersecting; s.near ? wake(s) : use(s, false) } }, { rootMargin: FAR + 'px 0px' })

// Whoever scrolls down the page goes past the app: it gets the wheel only when the pointer has moved in it, and a finger only after a tap. Outside it, both are the page's again.
let scrolled = 0, tabbed = -1e9, stood = 0
for (const e of ['scroll', 'wheel']) addEventListener(e, () => { scrolled = performance.now(); stood = scrollY }, { passive: true })
function use(s, yes) { $('.live-window', s).classList.toggle('in', yes && !marking() && s.dataset.state === 'live') }
for (const s of lives) {
  const w = $('.live-window', s); let from
  w.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const at = [e.screenX, e.screenY]; if (!from || performance.now() - scrolled < 200) from = at; else if (Math.hypot(at[0] - from[0], at[1] - from[1]) >= 4) use(s, true) })
  w.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') { from = null; use(s, false) } }); w.addEventListener('click', () => use(s, true))
  $('[data-again]', s).onclick = () => startLive(s, true); $('[data-play]', s).onclick = () => { if (s.dataset.state === 'stop') startLive(s); else stopLive(s) }; root.classList.contains('still') ? firstLive(s) : nears.observe(s)
}
addEventListener('pointerdown', e => { for (const s of lives) if (!$('.live-window', s).contains(e.target)) use(s, false) })
// The focus goes into the app only by hand. An app that takes it by itself gives it back.
let held; addEventListener('focusin', e => { if (!lives.some(s => s.frame === e.target)) held = e.target }); addEventListener('keydown', e => { if (e.key === 'Tab') tabbed = performance.now() })
addEventListener('blur', () => {
  const s = lives.find(s => s.frame && s.frame === document.activeElement); if (!s || $('.live-window', s).matches('.in') || performance.now() - tabbed < 500) return
  // The browser scrolls to what has the focus, a little before or after.
  const y = stood, back = () => { if (scrollY !== y) scrollTo({ top: y, behavior: 'instant' }) }; addEventListener('scroll', back); setTimeout(() => removeEventListener('scroll', back), 200)
  // Not while the browser is still handing it over: then it stays with the app.
  setTimeout(() => { if (document.activeElement !== s.frame) return; s.frame.blur(); if (held?.isConnected) held.focus({ preventScroll: true }); back() })
})
for (const b of $$('.live-switch button')) b.onclick = () => { const d = b.closest('.live'); d.dataset.show = b.dataset.show; for (const o of $$('.live-switch button', d)) o.setAttribute('aria-pressed', o === b); for (const s of $$('.live-side', d)) { use(s, false); if (s.dataset.side === d.dataset.show && !s.begun) firstLive(s) } }

// ---- What a copied app says of itself: that it has drawn, where it is (data-route), and what is at a place. live-inside.js answers.
const asked = new Map(); let asks = 0
addEventListener('message', e => {
  const m = e.data, s = typeof m?.livingSummary === 'string' && lives.find(s => s.dataset.copy && s.frame && s.frame.contentWindow === e.source); if (!s) return
  if (m.livingSummary === 'drawn') { clearTimeout(s.late); s.began = s.dataset.route; is(s, 'live') }
  if (m.livingSummary === 'route') s.dataset.route = String(m.route)
  if (m.livingSummary === 'places') { s.places = m.places; s.dispatchEvent(new Event('places')) }
  if (m.livingSummary === 'here') { asked.get(m.id)?.(m); asked.delete(m.id) }
})
// What is at a place in an app: { route, label, box: [x, y, width, height] in % of the frame, from: its corner, also when that is outside }. frame: the iframe. x, y: CSS px of the app's own window, which the page shows smaller. null when nobody answers, as for an app at an address.
function liveAt(frame, x, y) {
  const s = lives.find(s => s.frame && s.frame === frame); if (!s?.dataset.copy || s.dataset.state !== 'live') return Promise.resolve(null)
  return new Promise(r => { const id = ++asks, late = setTimeout(() => { asked.delete(id); r(null) }, 800); asked.set(id, ({ route, label, box, from }) => { clearTimeout(late); r({ route, label, box, from }) }); frame.contentWindow.postMessage({ livingSummary: 'at', id, x, y }, originOf(s)) })
}
// Keeps an eye on what was marked in it: { key: { route, label, from } }. Where each is comes in s.places, with the event "places".
function watch(s, things) { if (s.dataset.copy && s.dataset.state === 'live') s.frame.contentWindow.postMessage({ livingSummary: 'follow', things }, originOf(s)) }
window.livingSummary = { liveAt }
