// ---- Comments: the reader marks a place and writes what they want there. It stands after client.js and uses its names.
// notes: what was written, as it is saved: "<summary>.<id>" to { text, on, at }. replies: the agent's answers, by the same names.
const notes = new Map(), kit = $('#kit').content, piece = s => $(s, kit).cloneNode(true)
// byHand: nobody listens, but the reader can send what waits, comments and choices (in an artifact). refused: why that did not go.
let replies = {}, agent = { listening: false, byHand: false, refused: '', read: '', sent: '' }, keepNote, sendNotes

// What can be marked. A press marks the first kind of these that it is in, so more kinds can be put before them. Each says:
//   is: which elements a press marks (among: where to look for what a box marked). on(e): what is saved of one, beside its part or issue and which attachment of it. fits(e, on): may it be what was saved? says(e): its words.
//   words: a title, a text or an issue, and nothing in an attachment. frame(e, layer): where it is on the screen. tip(e, on, layer): where its speech bubble points, or null when that is out of sight. box: a place inside it can be marked.
const wordsIn = (e, between = ' ') => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) if (w.currentNode.data.trim() && !w.currentNode.parentElement.closest('.tag,.kind')) out.push(w.currentNode.data.trim().replace(/\s+/g, ' ')); return out.join(between).slice(0, 300) }
const detailOf = e => e.matches('td') ? [$('th', e.parentElement), $$('thead tr>*', e.closest('table'))[e.cellIndex]].map(x => wordsIn(x)).join(', ')
  : e.matches('.graph li') ? `${wordsIn($('h4>span', e.closest('section')))}.${wordsIn($('span', e))}` : e.matches('.graph section') ? wordsIn($('h4>span', e)) : e.matches('.track') ? wordsIn($('span', e)) : e.matches('.cost>div') ? wordsIn($('b', e)) : e.matches('text') ? e.dataset.says : wordsIn(e, ' · ')
// Before or now, in an attachment that shows both beside each other.
const sideOf = e => { const f = e.closest('.two>figure,.cols>.was,.cols>.is'); return !f ? undefined : f.matches('figure') ? wordsIn($('figcaption', f)) : f.matches('.was') ? 'Before' : 'Now' }
const fileOf = s => $('img', s).dataset.file || $('img', s).getAttribute('src').match(/^img\/(.+)$/)?.[1]
const owners = ':is([data-part],[data-about])', drawOf = e => { const d = e.closest(owners + '>.draw'); return d ? $$(':scope>.draw', d.parentElement).indexOf(d) : undefined }
const corner = r => ({ x: r.r - 10, y: r.t + 10 }), wordBox = e => joined([...words(e), ...$$('.kind', e).map(rectOf)]), beside = e => { const r = wordBox(e); return { x: r.r + 8, y: (r.t + r.b) / 2 + 13 } }, partOf = (r, [x, y, w, h]) => { const W = (r.r - r.l) / 100, H = (r.b - r.t) / 100; return { l: r.l + x * W, t: r.t + y * H, r: r.l + (x + w) * W, b: r.t + (y + h) * H } }
const onPicture = { is: owners + ' .shot', box: true, on: s => ({ picture: s.dataset.cap, img: fileOf(s) }), says: s => `Picture: ${s.dataset.cap}`,
    // A picture is known by its file, so a place on it is never shown on the one that replaced it.
    fits: (s, on) => !!on.picture && (on.img ? fileOf(s) === on.img : s.dataset.cap === on.picture), frame: (s, layer) => rectOf(layer === inFull ? img : $('img', s)),
    tip: (s, on, layer) => {
      const r = onPicture.frame(s, layer), p = on.box ? partOf(r, on.box) : null, tip = p ? { x: p.r, y: p.t } : corner(r), v = s.closest('.views')
      // With the slider, each picture shows on one side of it.
      if (layer === onPage && v && root.dataset.compare === 'slider' && (s.dataset.cap === 'Before') !== tip.x <= r.l + (r.r - r.l) * $('input', v).value / 100) return null
      return tip
    } }
const sameAs = (d, detail, side) => $$(onDetail.is, d).filter(o => detailOf(o) === detail && sideOf(o) === side)
const onDetail = { is: owners + '>.draw :is(tbody td,tbody th,thead th:not(:empty),.call,.tree li,.node,.graph li,.graph section,.track:not(.axis),.cost>div,.steps li>p,.howto li,.quote p,.links text)', says: detailOf, frame: e => around(e), tip: e => corner(around(e)),
    on: e => { const d = detailOf(e), side = sideOf(e), n = sameAs(e.closest('.draw'), d, side).indexOf(e); return { detail: d, side, nth: n || undefined } },
    fits: (e, on) => !!on.detail && on.draw !== undefined && !on.picture && !on.live && detailOf(e) === on.detail }
// Several of them in one attachment. covered: those that are there and can be seen.
const covered = (e, on) => on.items.map(x => sameAs(e, x.detail, x.side)[x.nth || 0]).filter(x => x && inSight(x)), aroundAll = l => grown(joined(l.map(around)), 2)
const onSeveral = { is: ':not(*)', among: owners + '>.draw', on: (e, l) => ({ items: l.map(x => onDetail.on(x)) }), fits: (e, on) => !!on.items && on.draw === drawOf(e) && covered(e, on).length > 0, says: () => '', frame: (e, layer, l) => aroundAll(l), tip: (e, on) => corner(aroundAll(covered(e, on))) }
// The app itself, which says what is where (live.js). places: where each thing that was marked is now, by what is saved of the comment, or null when it is not in sight.
const places = new WeakMap(), sideIn = w => w.closest('.live-side'), nameOf = s => s.dataset.side === 'now' ? 'Now' : 'Before', follows = s => !!s.dataset.copy && s.dataset.state === 'live'
const onLive = { is: owners + ' .live-window', box: true, says: w => `${$('.live-is', sideIn(w)).dataset.live}: ${nameOf(sideIn(w))}`, frame: rectOf,
    // Asked before anything is marked or outlined: what is at a place on the screen, whose box is outlined when it has a name.
    ask: async (w, [x, y]) => { const s = sideIn(w), f = s.frame, r = f?.getBoundingClientRect(), k = r && f.offsetWidth / r.width; return w.heard = (f && await liveAt(f, (x - r.left) * k, (y - r.top) * k)) || null },
    on: w => { const s = sideIn(w), h = w.heard; w.heard = null
      // Its picture shows what was marked only when the app was still on the page that it began at, or when that is not known.
      return { live: { side: nameOf(s), ...(h && { route: h.route.slice(0, 300), label: h.label || undefined, from: h.label ? h.from : undefined }) }, img: h && h.route !== s.began ? undefined : fileOf(s) } },
    fits: (w, on) => !!on.live && nameOf(sideIn(w)) === on.live.side,
    // Where the mark is now: along with the thing that it is on. Undefined when that is not in sight.
    now: (w, on) => { const s = sideIn(w); if (!on.box || !on.live.route) return on.box; if (!follows(s)) return undefined; if (!on.live.label) return s.dataset.route === on.live.route ? on.box : undefined; const p = places.get(on); return p ? [on.box[0] + p[0] - on.live.from[0], on.box[1] + p[1] - on.live.from[1], on.box[2], on.box[3]] : undefined },
    tip: (w, on) => { const r = rectOf(w), b = onLive.now(w, on), p = b && partOf(r, b); return p ? { x: p.r, y: p.t } : corner(r) },
    lost: (w, on) => on.box && !onLive.now(w, on) ? `On ${on.live.label ? `“${on.live.label}”, ` : 'something '}at ${on.live.route} in the app` : '' }
// The apps are told what to look for when the comments change, and when an app has begun.
function watchLives() { for (const s of lives) watch(s, Object.fromEntries(mine().filter(k => { const { on } = notes.get(k); return on.live?.label && spotOf(k).el === $('.live-window', s) }).map(k => [k, notes.get(k).on.live]))) }
for (const s of lives) {
  s.addEventListener('places', () => { for (const [k, p] of Object.entries(s.places)) if (notes.has(k)) places.set(notes.get(k).on, p); if (reading && !writing) say(reading.l, reading.key, reading.stuck); placeNotes() })
  new MutationObserver(() => { watchLives(); placeNotes() }).observe(s, { attributeFilter: ['data-state', 'data-route'] })
}
const boxNow = (s, on) => s.kind?.now ? s.kind.now(s.el, on) : on.box
const noteKinds = [onLive, onPicture, onDetail,
  onSeveral, { is: owners + '>.draw', on: () => ({}), fits: (e, on) => on.draw === drawOf(e) && !on.detail && !on.picture && !on.live && !on.items, says: () => 'The whole attachment', frame: e => grown(rectOf(e), 3), tip: (e, on) => { if (!on.box) return corner(rectOf(e)); const p = partOf(grown(rectOf(e), 3), on.box); return { x: p.r, y: p.t } } },
  // marked: not written in the issue's own box, which has only what is written there.
  { is: '.issue[data-about]', words: true, on: () => ({ marked: true }), fits: (e, on) => on.draw === undefined, says: e => wordsIn($('b', e)), frame: rectOf, tip: e => beside($('b', e)) },
  { is: '[data-part]>:is(h2,p)', words: true, on: e => e.matches('p') ? { detail: wordsIn(e) } : {}, fits: (e, on) => on.draw === undefined && !on.picture && !on.live && (e.matches('p') ? wordsIn(e) === on.detail : !on.detail), says: e => wordsIn(e), frame: e => grown(wordBox(e), 6, 3), tip: beside },
]
// A target: { kind, el }. In the open picture there is only that picture.
const targetAt = (e, layer = onPage) => { if (pointing && !(pointing.row.contains(e) && e.closest('.draw'))) return null; if (layer === inFull) return e === img ? { kind: onPicture, el: set[i] } : null; for (const kind of noteKinds) { const el = e.closest(kind.is); if (el) return { kind, el } } return null }
const onOf = ({ kind, el, items }, box) => JSON.parse(JSON.stringify({ part: el.closest('[data-part]')?.dataset.part, issue: el.closest('[data-about]')?.dataset.about, draw: drawOf(el), ...kind.on(el, items), box }))
// The old picture is only seen through the hole when looking through.
const inSight = e => shown(e) && !(e.dataset.cap === 'Before' && root.dataset.compare === 'peek')
// Where a comment is shown: { kind, el }, what it was made on, else { el, tip, lost }: its attachment, part or issue, or the top of the page, and what it was made on.
const spots = new Map()
function spotOf(key) {
  const was = spots.get(key); if (was?.el.isConnected && inSight(was.el)) return was
  const s = spotFor(notes.get(key).on); s.kind ? spots.set(key, s) : spots.delete(key); return s
}
function spotFor(on) {
  const part = on.part && $(`[data-part="${CSS.escape(on.part)}"]`, view), about = on.issue && $(`[data-about="${CSS.escape(on.issue)}"]`, view), owner = part || about
  // Of several that fit, the one in the same attachment, then one that can be seen, on the same side, and as far down as it was.
  const alike = (a, b) => drawOf(a) === drawOf(b) && sideOf(a) === sideOf(b), order = (el, all) => all.slice(0, all.indexOf(el)).filter(o => alike(o, el)).length
  const fit = owner ? noteKinds.flatMap(kind => [...[owner].filter(e => e.matches(kind.is)), ...$$(kind.among || kind.is, owner)].filter(el => kind.fits(el, on)).map((el, n, all) => ({ kind, el, by: (drawOf(el) === on.draw) * 8 + inSight(el) * 4 + (on.picture ? el.dataset.cap === on.picture : sideOf(el) === on.side) * 2 + (order(el, all) === (on.nth || 0)) }))).sort((a, b) => b.by - a.by)[0] : null
  if (fit && inSight(fit.el)) return on.items ? { ...fit, get items() { return covered(fit.el, on) } } : fit
  const d = fit?.el.closest('.draw'), h = owner && $(part ? 'h2' : 'b', owner), made = on.picture ? `“${on.picture}”` : on.items ? on.items.map(x => `“${x.detail}”`).join(', ') : on.detail ? `“${on.detail}”` : ''
  if (d && shown(d)) return { el: d, tip: () => corner(rectOf(d)), lost: `On ${made}` }
  if (h && shown(h)) return { el: h, tip: () => beside(h), lost: on.picture ? `Made on an earlier picture: ${on.picture}` : made && `Made on ${made}, which is gone` }
  const top = $('main', view); return { el: top, tip: () => { const r = rectOf(top); return { x: r.r - 34, y: r.t + 32 } }, lost: `Made on ${made || 'something'}, which is gone` }
}
const waits = key => { const c = notes.get(key), a = replies[key]; return !a || a.at < c.at }

// ---- What lies on the page and on the open picture: the marks, what one says, the field, and the outline. None of it takes a place on the page.
const layer = box => { const e = document.createElement('div'); e.className = 'notes'; box.append(e); return e }
const onPage = layer(document.body), inFull = layer(full), pinned = new Map([[onPage, new Map()], [inFull, new Map()]])
const saying = piece('.said'), writer = piece('.write'), aim = piece('.aim'), field = $('textarea', writer), told = document.createElement('p')
told.className = 'says'; told.setAttribute('role', 'status'); onPage.append(told, saying, writer, aim); full.append(piece('[data-mark]'))
// Not innerWidth: on a phone that grows with whatever stands out.
const wideAs = () => root.clientWidth
const move = (e, l, x, y) => { e.style.left = x + (l === onPage ? scrollX : 0) + 'px'; e.style.top = y + (l === onPage ? scrollY : 0) + 'px' }
let aimed
// The outline goes along with what it is around, so it is given as a question.
function outline(l, rect, how = '') { aimed = rect && { l, rect }; aim.hidden = !rect; if (!rect) return; if (aim.parentElement !== l) l.append(aim); aim.className = 'aim ' + how; fitAim() }
function fitAim() { if (!aimed) return; const r = aimed.rect(); if (!r) { aim.hidden = true; return } aim.hidden = false; move(aim, aimed.l, r.l, r.t); aim.style.width = r.r - r.l + 'px'; aim.style.height = r.b - r.t + 'px' }
// A spot is a ring around it.
const areaOf = (at, l, box) => () => { const r = at.kind.frame(at.el, l, at.items); if (!box) return r; const p = partOf(r, box); return box[2] || box[3] ? p : grown(p, 13) }
const isSpot = box => box && !box[2] && !box[3] ? 'spot' : ''
// Beside what it belongs to where there is room, else below or above, and always on the screen.
function lay(e, l, r) {
  const w = e.offsetWidth, h = e.offsetHeight, m = 14, gap = 12, T = l === inFull ? 66 : $('.task', view).getBoundingClientRect().bottom + 8, B = (l === inFull ? $('.tools', full) : $('.wait:not([hidden]),.hint:not([hidden]),.talk>[data-mark]', view)).getBoundingClientRect().top - 8, across = v => clamp(v, m, wideAs() - w - m), down = v => clamp(v, T, Math.max(T, Math.max(B, T + h) - h))
  const [x, y] = r.r + gap + w <= wideAs() - m ? [r.r + gap, down(r.t)] : r.b + gap + h <= B ? [across(r.l), r.b + gap] : r.l - gap - w >= m ? [r.l - gap - w, down(r.t)] : r.t - gap - h >= T ? [across(r.l), r.t - gap - h] : [across(r.l), down(B)]
  move(e, l, x, y)
}
function pin(l, key) {
  const all = pinned.get(l); if (all.has(key)) return all.get(key)
  const b = piece('.pin'); let timer; b.dataset.key = key; all.set(key, b); l.append(b)
  b.onpointerenter = e => { if (e.pointerType === 'mouse' && !writing && !(reading?.stuck && reading.key !== key)) { clearTimeout(leaving); if (reading?.key !== key) timer = setTimeout(say, 60, l, key, false) } }
  b.onpointerleave = () => { clearTimeout(timer); leave() }
  b.onclick = () => { clearTimeout(timer); reading?.key === key && reading.stuck ? hush() : say(l, key, true) }
  b.onfocus = () => { if (!quiet && b.matches(':focus-visible')) say(l, key, true) }
  return b
}
// Enter saves. With Cmd or Ctrl the agent gets it at once, with all else that waits. Nobody is there to send it to in an artifact.
const saves = e => e.key === 'Enter' && !e.shiftKey && !e.isComposing, sends = e => e.metaKey || e.ctrlKey
const sendNow = async () => { try { await sendNotes?.() } catch (e) { console.error(e) } }

// ---- The box that each issue has. It has the comment that was written in it and waits, so that one has no mark: { e, field, row, of, thread, open, key, text, saved, place }: what is saved, and what the box has now. thread: what was said about the issue before. open: the reader unfolded it. place: the part of an attachment of the issue that was pointed at.
// pointing: the box that the next mark on the page belongs to.
let pointing = null
const boxes = $$('.own').map(e => ({ e, field: $('textarea', e), row: e.closest('.issue'), of: e.closest('.view').id, point: $('[data-point]', e), thread: $('.thread', e.closest('.issue')), open: false, key: undefined, text: '', saved: undefined, place: undefined })), samePlace = (a, b) => JSON.stringify(a) === JSON.stringify(b), changed = b => b.field.value.trim() !== b.text || !samePlace(b.place, b.saved)
const inBox = key => boxes.find(b => b.key === key)
function sayBox(b) {
  // What is written and not saved is there again when the page is.
  const kept = changed(b); if (kept || b.kept) rememberOne(b.of, 'boxes', b.row.dataset.about, kept ? { text: b.field.value, place: b.place } : undefined); b.kept = kept
  b.e.classList.toggle('waits', !!b.key); b.e.classList.toggle('dirty', changed(b)); if (!changed(b)) b.failed = false; b.e.classList.toggle('failed', !!b.failed); $('button', b.e).textContent = b.failed ? 'Not saved. Try again' : 'Save'; $('small', b.e).textContent = b.key && !copy ? 'Saved' : ''; if (b.key && copy) note(b.row, copy)
  if (b.point) { const says = b.place ? `Marked: ${b.place.items?.map(x => x.detail).join(', ') || b.place.detail || b.place.picture || b.place.live?.label || 'a place'}. Press to remove the mark` : 'Mark what you mean in what is attached here'; b.point.disabled = !keepNote; b.point.setAttribute('aria-pressed', !!b.place); b.point.title = says; b.point.setAttribute('aria-label', says) }
  // What is marked on a question answers it as well.
  const asks = 'asks' in b.row.dataset, written = !!b.key || [...notes].some(([k, c]) => c.text !== null && k.startsWith(b.of + '.') && waits(k) && c.on.marked && c.on.issue === b.row.dataset.about); if (asks && 'written' in b.row.dataset !== written) { b.row.toggleAttribute('data-written', written); tally(b.row.closest('.view')) }
  b.field.disabled = !keepNote; b.field.placeholder = !keepNote ? 'Comments cannot be saved here' : b.row.dataset.choice === 'explain' ? 'What do you need to know? May be left empty'  : asks ? 'Your answer' : !b.thread.hidden ? 'Reply' : `Comment on this ${'answered' in b.row.dataset ? 'question' : 'issue'}`
}
function fillBoxes() {
  for (const b of boxes) {
    const [key, c] = [...notes].filter(([k, c]) => c.text !== null && k.startsWith(b.of + '.') && waits(k) && c.on.issue === b.row.dataset.about && (c.on.own || Object.keys(c.on).length === 1)).sort((x, y) => x[1].at < y[1].at ? -1 : 1).at(-1) || [], text = c?.text || '', { issue, own, ...on } = c?.on || {}, place = own && on
    // What is being written stays, also a space at its end.
    if (!changed(b) || (b.field.value.trim() === text && samePlace(b.place, place))) { if (b.field.value.trim() !== text) b.field.value = text; b.place = place; b.text = text; b.saved = place } b.key = key; sayThread(b); sayBox(b)
  }
}
// What was said about an issue and answered stands over its box, so the reader can go on with it. Nothing more is saved for this: it is every answered comment on the issue, the first one first.
const talkOn = b => [...notes].filter(([k, c]) => c.text !== null && k.startsWith(b.of + '.') && c.on.issue === b.row.dataset.about && !waits(k)).sort((x, y) => x[1].at < y[1].at ? -1 : 1)
// One that was made on nothing but the issue needs no mark of its own then.
const inThread = key => { const { on } = notes.get(key); return !waits(key) && !!on.issue && Object.keys(on).length === 1 && boxes.some(b => b.of === view.id && b.row.dataset.about === on.issue) }
// While the reader decides, the last question and its answer show, and how much there is before them. When they have chosen it is one line: what, and why. A press opens all of it.
const settled = r => !('issue' in r.dataset) || !['', 'explain'].includes(r.dataset.choice)
function sayThread(b) {
  const l = talkOn(b), done = settled(b.row), fold = $('.fold', b.thread), list = $('ol', b.thread), last = l.length && replies[l.at(-1)[0]], is = JSON.stringify([l.map(([k, c]) => [k, c.text, replies[k]]), b.row.dataset.choice, b.open]); if (is === b.told) return
  b.told = is; b.thread.hidden = !l.length; b.row.classList.toggle('folded', !!l.length && done && !b.open); if (!l.length) return
  const line = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e }, item = (who, ...inside) => { const e = document.createElement('li'); e.className = who; e.append(...inside.filter(Boolean)); return e }
  list.replaceChildren(...(b.open ? l : done ? [] : l.slice(-1)).flatMap(([k, { text, on }]) => { const a = replies[k], what = on.items?.map(x => x.detail).join(', ') || on.detail || on.picture || on.live?.label, items = [item('you', line('small', what ? `You, on “${what}”` : 'You'), line('p', text)), item('agent', line('small', 'The agent'), a.short && line('b', a.short), line('p', a.text))]; items[0].dataset.said = k; return items }))
  fold.hidden = !done && l.length < 2; fold.setAttribute('aria-expanded', b.open); $('b', fold).textContent = done ? ($('.choose [aria-pressed=true]', b.row) || $('.fixed', b.row)).textContent : b.open ? 'All that was said' : `${counts((l.length - 1) * 2, 'earlier message')}`; $('span', fold).textContent = done ? last.short || last.text : ''
}
for (const b of boxes) {
  $('.fold', b.thread).onclick = () => { b.open = !b.open; sayThread(b); trail() }
  // Another choice folds it, or opens it again.
  new MutationObserver(() => { b.open = false; sayThread(b); sayBox(b); trail() }).observe(b.row, { attributeFilter: ['data-choice'] })
}
// send: the agent gets it at once. Pressed while something is being saved, it waits for that, and for what was written since.
async function saveBox(b, send) {
  if (!keepNote) return; if (send) b.send = b.again = true; if (b.busy) return; b.busy = true; let kept = true
  try { // A mark without words says nothing yet.
    while (changed(b) && (b.field.value.trim() || b.key)) { b.again = false; const text = b.field.value.trim(), key = b.key || newKey(), place = text ? b.place : undefined; await saveNote(key, text || null, { issue: b.row.dataset.about, ...(place && { ...place, own: true }) }); b.text = text; b.saved = place; if (document.activeElement === b.field && !b.again) break } } catch { kept = false; b.failed = true /* saveNote has printed it. */ }
  b.busy = false; sayBox(b); send = b.send; b.send = b.again = false; // Sent: the reader is done here, and the keys are the page's again.
  if (send && kept) { if (b.text) b.field.blur(); await sendNow() }
}
for (const b of boxes) {
  const was = recall(b.of).boxes?.[b.row.dataset.about], { text = '', place } = typeof was === 'object' ? was : { text: was }; b.field.value = text; if (b.point) b.place = place; b.kept = changed(b)
  b.field.oninput = () => sayBox(b); b.field.onblur = () => { if (!marking()) outline(); saveBox(b) }; $('button', b.e).onclick = () => { b.field.value.trim() || b.key ? saveBox(b) : b.field.focus() }
  // What it is about is outlined while it is written.
  b.field.onfocus = () => showPlace(b)
  if (b.point) {
    // The field keeps the keyboard, so nothing is saved or lost meanwhile.
    b.point.onmousedown = e => e.preventDefault()
    b.point.onclick = () => { if (pointing === b) return setMarking(false); if (b.place) { b.place = undefined; sayBox(b); outline(); if (b.field.value.trim()) saveBox(b); return } setMarking(true, b) }
  }
  b.field.onkeydown = e => { if (saves(e)) { e.preventDefault(); /* Also while something is being saved: then this is saved after it. */ b.again = true; saveBox(b, sends(e)) } else if (e.key === 'Escape') { b.field.value = b.text; b.place = b.saved; sayBox(b); b.field.blur() } }
  // Who asks for more can say of what. On touch the keyboard would come up over the page.
  for (const c of $$('[data-choose]', b.row)) c.addEventListener('click', () => { sayBox(b); if (b.row.dataset.choice === 'explain' && matchMedia('(hover:hover)').matches) b.field.focus({ preventScroll: true }) })
}
const showPlace = b => { const on = b.place && { issue: b.row.dataset.about, ...b.place }, s = on && !marking() && spotFor(on); if (s?.kind) outline(onPage, areaOf(s, onPage, boxNow(s, on)), isSpot(boxNow(s, on))) }
const mine = () => [...notes].filter(([k, c]) => c.text !== null && k.startsWith(view.id + '.')).map(([k]) => k)
const placeIn = on => on.part || on.issue ? $(on.part ? `[data-part="${CSS.escape(on.part)}"]` : `[data-about="${CSS.escape(on.issue)}"]`, view) : null, away = on => root.classList.contains('then') || !!placeIn(on)?.closest('.off,.unchanged')
function placeNotes(l = onPage) {
  const all = pinned.get(l), used = []
  for (const [key, b] of all) {
    // What is not shown has no mark, and the page as it was has none.
    if (away(notes.get(key).on)) { b.hidden = true; b.on = null; continue }
    const s = spotOf(key), here = l === onPage ? shown(s.el) : s.kind === onPicture && s.el === set[i], tip = here ? s.lost !== undefined ? s.tip() : s.kind.tip(s.el, notes.get(key).on, l) : null
    // A way through the screens may scroll sideways, and what is scrolled away has no mark.
    const row = tip && l === onPage && s.el.closest('.steps'), q = row && row.getBoundingClientRect(); b.hidden = !tip || (row && row.scrollWidth > row.clientWidth && (tip.x < q.left || tip.x > q.right)); if (b.hidden) { b.on = null; continue }
    // None lies on another one, or beyond the edge of the page.
    const free = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map(n => (l === onPage ? clamp(tip.x, 10, wideAs() - 36) : tip.x) + n * 27).find(x => (l === inFull || (x >= 10 && x <= wideAs() - 36)) && !used.some(([X, Y]) => Math.abs(X - x) < 26 && Math.abs(Y - tip.y) < 26)) ?? tip.x
    const from = b.on && b.on !== s.el && rectOf(b); used.push([free, tip.y]); move(b, l, free - 3, tip.y - 27); b.on = s.el
    // It goes over to another thing when what it was on came or went.
    if (from && !still.matches) b.animate([{ translate: `${from.l - free + 3}px ${from.t - tip.y + 27}px` }, { translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.3,.7,.2,1)' })
  }
  fitAim()
}
function drawNotes() {
  fillBoxes(); const every = mine().filter(k => inBox(k) ? notes.get(k).on.own : !inThread(k)); spots.clear()
  for (const [l, all] of pinned) {
    const keys = l === inFull && !full.open ? [] : every
    for (const [key, b] of all) if (!keys.includes(key)) { b.remove(); all.delete(key) }
    for (const key of keys) { const b = pin(l, key), done = !waits(key); b.classList.toggle('done', done); b.setAttribute('aria-label', `Comment: ${notes.get(key).text}${done ? ` Answer: ${replies[key].text}` : ''}`) }
  }
  if (reading) every.includes(reading.key) ? say(reading.l, reading.key, reading.stuck) : hush()
  watchLives(); placeNotes(); if (full.open) placeNotes(inFull); tellNotes()
}
// They follow what glides: the pictures when they are compared another way, and whatever a press opens.
let until = 0; function trail() { const going = until > performance.now(); until = performance.now() + 550; if (!going) (function step() { placeNotes(); if (until > performance.now()) requestAnimationFrame(step) })() }
let placing; const placeSoon = () => { placing ||= requestAnimationFrame(() => { placing = 0; placeNotes() }) }
const shape = new ResizeObserver(placeSoon); for (const e of [document.body, ...$$('.draw')]) shape.observe(e)
addEventListener('transitionrun', e => { if (e.target.closest?.('main')) trail() }); addEventListener('click', () => { if (view.id !== drawnFor) { drawnFor = view.id; drawNotes() } trail() }); addEventListener('scroll', e => { if (e.target !== document) placeSoon() }, { capture: true, passive: true }); addEventListener('input', e => { if (e.target.closest?.('.views')) placeSoon() }); document.fonts?.ready.then(placeSoon)
let drawnFor = view.id
addEventListener('arranged', () => { if (writing && !dirty()) stopWriting(); if (root.classList.contains('then') && marking()) setMarking(false); hush(); spots.clear(); placeNotes() })
new MutationObserver(() => { drawNotes(); if (full.open) (function step() { if (!full.open) return; placeNotes(inFull); requestAnimationFrame(step) })() }).observe(full, { attributeFilter: ['open'] })

// ---- What a mark says
let reading = null, leaving, quiet = false
const leave = () => { clearTimeout(leaving); leaving = setTimeout(() => { if (reading && !reading.stuck) hush() }, 220) }
function say(l, key, stuck) {
  clearTimeout(leaving); const c = notes.get(key), s = spotOf(key), a = waits(key) ? null : replies[key], b = pin(l, key), same = reading?.key === key && reading.l === l; reading = { l, key, stuck }
  $('.text', saying).textContent = c.text; const lost = s.lost || s.kind?.lost?.(s.el, c.on) || '', box = boxNow(s, c.on); $('.lost', saying).textContent = lost; $('.lost', saying).hidden = !lost; $('[role=alert]', saying).textContent = ''
  $('.reply', saying).hidden = !a; if (a) { const turn = $(`[data-turn="${CSS.escape(a.turn)}"]`, view)?.dataset.name; $('.reply span', saying).textContent = turn ? `Answered in “${turn}”` : 'Answered'; $('.reply>p', saying).textContent = a.text }
  $('.do', saying).hidden = !!a || !keepNote; saying.classList.toggle('done', !!a)
  if (!same) b.after(saying); saying.hidden = false; b.setAttribute('aria-expanded', true)
  // Beside the mark and what it is on. Beside a thing as large as the screen there is no room.
  const area = s.kind && areaOf(s, l, box), r = area?.(); lay(saying, l, r && r.b - r.t < innerHeight * .4 ? joined([r, rectOf(b)]) : rectOf(b)); if (!writing && !drawing) area ? outline(l, area, isSpot(box) + (a ? ' done' : '')) : outline()
}
function hush() { if (!reading) return; const b = pinned.get(reading.l).get(reading.key), had = saying.contains(document.activeElement); reading = null; saying.hidden = true; b?.removeAttribute('aria-expanded'); if (!writing) outline(); if (had && b) { quiet = true; b.focus(); quiet = false } }
saying.onpointerenter = () => clearTimeout(leaving); saying.onpointerleave = e => { if (e.pointerType === 'mouse') leave() }
addEventListener('focusin', e => { if (reading?.stuck && !saying.contains(e.target) && !e.target.matches('.pin,.count')) hush() })
$('[data-change]', saying).onclick = () => { const own = inBox(reading.key); if (own) { hush(); own.field.focus(); own.row.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); return } const { l, key } = reading, c = notes.get(key), s = spotOf(key), box = boxNow(s, c.on), area = s.kind ? areaOf(s, l, box) : () => rectOf(pin(l, key)); hush(); writeAt(l, area, { key, on: c.on, text: c.text }, isSpot(box)) }
$('[data-undo]', saying).onclick = () => { const { key } = reading; saveNote(key, null, notes.get(key).on).then(hush, () => { if (reading) $('[role=alert]', saying).textContent = 'Not saved. Try again.' }) }

// ---- The field to write in
let writing = null
const dirty = () => field.value.trim() !== (writing?.text || '')
function writeAt(l, area, note, how, take = true) {
  hush(); writing = note; if (writer.parentElement !== l) l.append(writer); field.value = note.text || ''; $('[role=alert]', writer).textContent = ''; writer.hidden = false; outline(l, area, how); lay(writer, l, area()); if (take) field.focus({ preventScroll: true }); field.setSelectionRange(field.value.length, field.value.length)
}
// What was begun is there again when the page is, on the page also when it was in the open picture.
field.oninput = () => remember(view.id, { writing: writing && dirty() ? { key: writing.key, on: writing.on, text: field.value } : null })
function writeOn() {
  const w = recall(view.id).writing, c = w && notes.get(w.key); if (!w || writing || typeof w.text !== 'string' || !w.on) return; if (c?.text === w.text.trim()) return remember(view.id, { writing: null })
  const s = spotFor(w.on), box = s.kind && boxNow(s, w.on), area = s.kind ? areaOf(s, onPage, box) : () => { const { x, y } = s.tip(); return { l: x, t: y, r: x, b: y } }; writeAt(onPage, area, { key: w.key, on: w.on, text: c?.text || undefined }, isSpot(box), false); field.value = w.text
}
function stopWriting() { if (writing) remember(view.id, { writing: null }); writing = null; writer.hidden = true; field.readOnly = false; outline() }
async function saveNote(key, text, on) { const c = { text, on, at: later(notes.get(key)?.at) }; try { await keepNote(key, c) } catch (e) { console.error(e); throw e } hearNote(key, c) && drawNotes() }
async function saveWriting(send) {
  const note = writing, text = field.value.trim(); if (!note) return; if (!text) return field.focus(); if (send) note.send = true; if (field.readOnly) return
  if (text !== note.text) { field.readOnly = true; try { await saveNote(note.key, text, note.on) } catch { note.send = field.readOnly = false; $('[role=alert]', writer).textContent = 'Not saved. Try again.'; field.focus(); return } }
  if (writing === note) stopWriting(); if (note.send) await sendNow()
}
writer.onsubmit = e => { e.preventDefault(); saveWriting() }
field.onkeydown = e => { if (saves(e)) { e.preventDefault(); saveWriting(sends(e)) } }
$('[data-cancel]', writer).onclick = stopWriting
// A press beside it closes what was only looked at, and never loses what was written.
addEventListener('pointerdown', e => { if (e.target.closest?.('.notes')) return; if (!e.target.closest?.('.count')) hush(); if (writing && !dirty()) stopWriting() }, true)

// ---- Marking: every press on the page, or on the open picture, marks what it is on
let press = null, drawing = false, picked = null
const letters = 'abcdefghjkmnpqrstuvwxyz23456789', newKey = () => { let k; do k = `${view.id}.${[...crypto.getRandomValues(new Uint8Array(4))].map(n => letters[n % letters.length]).join('')}`; while (notes.has(k)); return k }
function begin(l, target, box) {
  if (pointing) { const b = pointing, { issue, ...place } = onOf(target, box); b.place = place; setMarking(false); sayBox(b); b.field.focus({ preventScroll: true }); showPlace(b); return }
  picked = target; writeAt(l, areaOf(target, l, box), { key: newKey(), on: onOf(target, box) }, isSpot(box)) }
// The app is asked what is there first. A click marks all that the outline shows: the thing in the app when it has a name, else the whole picture or app. A part of it is drawn.
async function askFirst(l, target, box, at) {
  if (target.kind.ask && at) { const h = await target.kind.ask(target.el, at); if (!marking() || writing) return; if (h?.label && !box) box = h.box }
  begin(l, target, box)
}
// What the pointer is on in the app is outlined. One question at a time, and then the last place.
let asking = false, wants = null
async function askAbout(l, t, at) {
  wants = at; if (asking) return; asking = true
  while (wants) { const p = wants; wants = null; const h = await t.kind.ask(t.el, p); if (marking() && !press && !writing && picked?.el === t.el) outline(l, areaOf(t, l, h?.label ? h.box : undefined)) }
  asking = false
}
function setMarking(on, box = null) {
  pointing = on ? box : null; root.classList.toggle('pointing', !!pointing); for (const b of boxes) b.e.classList.toggle('points', b === pointing)
  root.classList.toggle('marking', on); for (const s of lives) use(s, false); press = picked = null; drawing = false; told.textContent = ''; if (!writing) outline(); hush(); tellNotes()
}
for (const b of $$('[data-mark]')) b.onclick = () => setMarking(!marking())
// The box between two places on a picture, in % of it. What is beyond its edge is cut off.
const boxOf = (r, a, b = a) => { const X = v => clamp((v - r.l) / (r.r - r.l) * 100, 0, 100), Y = v => clamp((v - r.t) / (r.b - r.t) * 100, 0, 100), x = [X(a[0]), X(b[0])].sort((p, q) => p - q), y = [Y(a[1]), Y(b[1])].sort((p, q) => p - q); return [x[0], y[0], x[1] - x[0], y[1] - y[0]].map(n => Math.round(n * 100) / 100) }
// What a box on the screen is around, in the attachment that it began in: { target, box }. A picture that it is on, else the things in it, else the thing that it is in, else that place.
const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))
function inBoxOf(d, a, b) {
  const R = { l: Math.min(a[0], b[0]), t: Math.min(a[1], b[1]), r: Math.max(a[0], b[0]), b: Math.max(a[1], b[1]) }, has = (o, r) => { const x = (r.l + r.r) / 2, y = (r.t + r.b) / 2; return x >= o.l && x <= o.r && y >= o.t && y <= o.b }
  const seen = [onLive, onPicture].flatMap(kind => $$(kind.is, d).filter(inSight).map(el => ({ kind, el, by: overlap(R, kind.frame(el, onPage)) }))).filter(x => x.by > 0).sort((x, y) => y.by - x.by)
  const all = $$(onDetail.is, d).filter(inSight), whole = all.filter(e => has(R, around(e))), items = whole.filter(e => !whole.some(o => o !== e && o.contains(e)))
  // Around the steps of a way through the screens it is the steps, not the largest picture.
  if (seen[0] && !(items.length > 1 && seen.filter(s => has(R, s.kind.frame(s.el, onPage))).length > 1)) return { target: seen[0], box: boxOf(seen[0].kind.frame(seen[0].el, onPage), a, b) }
  if (items.length > 1) return { target: { kind: onSeveral, el: d, items } }
  const el = items[0] || all.filter(e => has(around(e), R)).at(-1); if (el) return { target: { kind: onDetail, el } }
  const kind = noteKinds.find(k => k.is === owners + '>.draw'); return { target: { kind, el: d }, box: boxOf(kind.frame(d), a, b) }
}
// The same for a box that began beside every attachment. An attachment that most of it is on, else the title, text or issue that it is on most, else an attachment that it reaches.
function onPageBox(main, a, b) {
  const R = { l: Math.min(a[0], b[0]), t: Math.min(a[1], b[1]), r: Math.max(a[0], b[0]), b: Math.max(a[1], b[1]) }, most = l => l.filter(x => x.by > 0).sort((x, y) => y.by - x.by)[0]
  const d = most($$(owners + '>.draw', main).filter(inSight).map(el => ({ el, by: overlap(R, rectOf(el)) }))), words = most(noteKinds.filter(k => k.words).flatMap(kind => $$(kind.is, main).filter(inSight).map(el => ({ kind, el, by: overlap(R, kind.frame(el, onPage)) }))))
  return d && (!words || d.by >= (R.r - R.l) * (R.b - R.t) / 2) ? inBoxOf(d.el, a, b) : words && { target: { kind: words.kind, el: words.el } }
}
function markOn(surface, l) {
  // Where a box is drawn that is not on one picture: the attachment that it began in, else the page. A finger scrolls there.
  const plane = p => l === onPage && !p.target?.kind.box && (p.target?.el.closest('.draw') || (!pointing && surface))
  // What floats over the page keeps working.
  const on = (type, f) => surface.addEventListener(type, e => { if (marking() && !e.target.closest('.talk,.tally,.own')) f(e) }, true), quietly = e => { if (l === onPage) e.stopPropagation() }, box = e => boxOf(onPicture.frame(press.target.el, l), press.from, [e.clientX, e.clientY])
  on('pointerdown', e => {
    quietly(e); drawing = false; if (!e.isPrimary) { press = null; if (!writing) outline(); return }
    press = e.button || (writing && dirty()) ? null : { id: e.pointerId, from: [e.clientX, e.clientY], target: targetAt(e.target, l) }
  })
  on('pointermove', e => {
    quietly(e)
    // A finger draws on pictures only, and scrolls everywhere else.
    const d = press?.id === e.pointerId && e.pointerType !== 'touch' && plane(press)
    if (d) {
      if (!drawing && Math.hypot(e.clientX - press.from[0], e.clientY - press.from[1]) > 5) { drawing = true; surface.setPointerCapture(e.pointerId) }
      if (drawing) { const box = boxOf(rectOf(d), press.from, [e.clientX, e.clientY]); outline(l, () => partOf(rectOf(d), box), 'drawn') }
    } else if (press?.id === e.pointerId && press.target?.kind.box) {
      if (!drawing && Math.hypot(e.clientX - press.from[0], e.clientY - press.from[1]) > 5) { drawing = true; surface.setPointerCapture(e.pointerId) }
      if (drawing) { const b = box(e), { target } = press; outline(l, areaOf(target, l, b), 'drawn') }
    } else if (!press && !writing && e.pointerType === 'mouse') { const t = targetAt(e.target, l); if (t?.el !== picked?.el || aim.hidden) { picked = t; t ? outline(l, areaOf(t, l)) : outline() } if (t?.kind.ask) askAbout(l, t, [e.clientX, e.clientY]) }
  })
  on('pointerup', e => { quietly(e); const p = press; if (p?.id !== e.pointerId) return; const d = drawing && plane(p); if (d) { press = null; const to = [e.clientX, e.clientY], is = d === surface ? onPageBox(d, p.from, to) : inBoxOf(d, p.from, to); return is ? begin(l, is.target, is.box) : outline() } const b = drawing && box(e); press = null; if (drawing) askFirst(l, p.target, b, [(p.from[0] + e.clientX) / 2, (p.from[1] + e.clientY) / 2]) })
  on('pointercancel', () => { press = null; if (drawing) { drawing = false; outline() } })
  on('click', e => {
    e.preventDefault(); e.stopImmediatePropagation(); if (drawing && e.detail) { drawing = false; return }
    if (writing) return field.focus()
    const t = targetAt(e.target, l), at = e.detail ? [e.clientX, e.clientY] : null; if (t) askFirst(l, t, undefined, at)
  })
  // No text is selected, no picture is dragged away, and the field keeps the keyboard.
  for (const type of ['mousedown', 'dragstart']) on(type, e => e.preventDefault())
  surface.addEventListener('pointerleave', () => { if (marking() && !press && !writing && !reading) { picked = null; outline() } })
}
for (const m of $$('main')) markOn(m, onPage)
markOn(pan, inFull)
full.addEventListener('close', () => { if (writing) stopWriting(); setMarking(false) })
addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    // One thing at a time: the field, what a mark says, then the marking.
    if (writing) stopWriting(); else if (reading && (reading.stuck || !marking())) hush(); else if (marking()) setMarking(false); else return
    e.preventDefault(); e.stopPropagation(); return
  }
  // C is the button. Not where somebody writes or chooses with the keyboard.
  if (e.key === 'c' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !writing && !e.target.closest?.('input:not([type=range]),textarea,select,[contenteditable]')) { const b = $('[data-mark]', full.open ? full : view); if (b && !b.disabled && !root.classList.contains('then')) { e.preventDefault(); b.click() } return }
  if (!marking() || writing || full.open || e.metaKey || e.ctrlKey || e.altKey || !(pointing || document.activeElement.matches('body,[data-mark],main :not(.own *)'))) return
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
  if (step) {
    e.preventDefault(); const all = [...new Set($$(noteKinds.map(k => k.is).join(), $('main', view)).filter(inSight).map(e => targetAt(e)?.el).filter(Boolean))], n = all.indexOf(picked?.el), el = all[n < 0 ? (step > 0 ? 0 : all.length - 1) : clamp(n + step, 0, all.length - 1)]; if (!el) return
    picked = { ...targetAt(el), keys: true }; outline(onPage, areaOf(picked, onPage)); told.textContent = picked.kind.says(el); el.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); trail()
  } else if (e.key === 'Enter' && picked?.keys) { e.preventDefault(); e.stopPropagation(); begin(onPage, picked) }
}, true)

// ---- How many wait, and whether an agent listens. What waits is a comment, by its key, or the row of an issue with a choice.
// Where nobody listens, the reader's choices are sent as the comments are: those that an agent has to know at once, by the rule of news() in comments.mjs. Only what is saved, since that is where the agent looks.
const acts = c => ['next', 'explain', 'skip'].includes(c), differs = ({ saved, dataset }, was) => saved.at > was.at && (saved.choice !== was.choice || saved.fix !== was.fix) && (acts(saved.choice) || (!('asks' in dataset) && acts(was.choice)))
const unsent = r => differs(r, r.known), ownRows = () => issues.filter(r => r.closest('.view') === view), choicesNow = () => agent.byHand ? ownRows().filter(r => !r.hidden && (differs(r, r.made) || unsent(r))) : []
const isRow = x => x instanceof Element, counts = (n, one) => `${n} ${n === 1 ? one : one + 's'}`
// With both there is no room for more words on a narrow phone.
const howMany = (list, open = true) => { const r = list.filter(isRow).length, c = list.length - r; return c && r ? `${counts(c, 'comment')}, ${counts(r, 'choice')}` : `${counts(list.length, r ? 'choice' : 'comment')} ${!open ? 'answered' : list.length === 1 ? 'waits' : 'wait'}` }
const inOrder = list => list.map(x => [x, rectOf(isRow(x) ? x : spotOf(x).el).t]).sort((a, b) => a[1] - b[1]).map(([x]) => x)
const listed = () => { const open = [...mine().filter(waits), ...choicesNow()]; return open.length ? open : mine().filter(k => $(`[data-list=new] [data-turn="${CSS.escape(replies[k].turn)}"]`, view)) }
function tellNotes() {
  const t = $('.talk', view); if (!t) return
  const list = listed(), open = list.some(x => isRow(x) || waits(x)), before = time => time > '' && list.every(x => isRow(x) ? !unsent(x) : notes.get(x).at <= time), w = $('.wait', t), hint = $('.hint', t)
  t.classList.toggle('done', !open); w.hidden = !list.length; $('b', w).textContent = howMany(list, open)
  $('small', w).textContent = !open ? 'See the answers' : copy || agent.refused || (before(agent.read) ? `The agent has read ${list.length === 1 ? 'it' : 'them'}` : agent.listening ? `The agent gets ${list.length === 1 ? 'it' : 'them'} soon` : before(agent.sent) ? 'Sent to the agent' : 'Saved. Read in the next turn.')
  $('[data-send]', w).hidden = !open || !(agent.listening || (agent.byHand && !before(agent.sent))) || before(agent.read); hint.hidden = !marking() || list.length > 0; hint.textContent = `${matchMedia('(hover:none)').matches ? 'Tap' : 'Click'} what you mean, or draw a box${matchMedia('(hover:none)').matches ? ' on a picture' : ' around it'}`
}
let going = 0
async function goTo(key) {
  const on = isRow(key) ? { issue: key.dataset.about } : notes.get(key).on; if (away(on)) { lookAtAll(placeIn(on)); spots.clear(); placeNotes() }
  const me = ++going; hush(); if (isRow(key)) return key.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' })
  const s = spotOf(key), b = inBox(key); if (b) { b.field.focus({ preventScroll: true }); b.row.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); return }
  if (inThread(key)) { const t = boxes.find(b => b.of === view.id && b.row.dataset.about === notes.get(key).on.issue), at = () => $(`[data-said="${CSS.escape(key)}"]`, t.thread); if (!at()) { t.open = true; sayThread(t); trail() } return at().scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }) }
  s.el.matches('main') ? scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }) : s.el.scrollIntoView({ block: 'center', inline: 'center', behavior: still.matches ? 'auto' : 'smooth' })
  // It says what it says when the page stands still, so that it has a place on the screen.
  for (let last, same = 0, end = performance.now() + 1500; same < 4 && performance.now() < end;) { await new Promise(requestAnimationFrame); const y = rectOf(s.el).t + rectOf(s.el).l; same = y === last ? same + 1 : 0; last = y }
  if (me === going && notes.get(key)?.text) { placeNotes(); say(onPage, key, true) }
}
let gone
for (const b of $$('.talk .count')) b.onclick = () => { const l = inOrder(listed()); if (l.length) goTo(gone = l[(l.indexOf(gone) + 1) % l.length]) }
for (const b of $$('[data-send]')) b.onclick = async () => { b.disabled = true; await sendNow(); b.disabled = false }

// In an artifact nobody listens. The platform can bring the agent back to the chat, but only when the reader presses something, and only for those who may edit. What it is told is where to look, since the comments and the choices themselves are in the database. sent has when that was, and the choices that went (told), by the issue's own id.
async function byHand() {
  const sent = (await database()).collection('sent'); sent.onSnapshot(s => { const d = s.docs.find(d => d.id === view.id)?.data(); if (typeof d?.at === 'string' && d.at > agent.sent) { agent.sent = d.at; for (const r of ownRows()) { const c = d.told?.[r.dataset.about]; if (c?.at > r.known.at) r.known = { choice: c.choice, at: c.at, ...(c.fix && { fix: c.fix }) } } tellNotes() } }, e => console.error(e))
  const talk = await claude.use('comments'); if (!talk?.sendToClaude) return
  const look = async () => { const can = await talk.canSendToClaude().catch(e => { console.warn(e); return 'off' }) === 'available'; if (can === agent.byHand) return; agent.byHand = can; tellNotes(); if (keepNote) mayNote(true) }; chosen = tellNotes
  let thread = null
  sendNotes = async () => {
    const open = mine().filter(waits), rows = choicesNow().filter(unsent).map(r => [r, r.saved]), at = new Date().toISOString(); if (!agent.byHand || !(open.length + rows.length)) return
    const names = c => rows.filter(([, s]) => c ? s.choice === c : !acts(s.choice)).map(([r, s]) => r.dataset.about + (s.fix ? ` (as suggested: ${s.fix})` : '')), parts = [['Comments', open.map(k => k.split('.')[1])], ['To fix', names('next')], ['To explain', names('explain')], ['Skipped', names('skip')], ['Taken back', names()]].filter(([, l]) => l.length)
    // The names come last, since a long text is cut.
    const text = `${howMany([...open, ...rows.map(([r]) => r)])} in the living summary “${view.id}”. All of it is in this page's database, in the collections comments and choices. ${parts.map(([what, l]) => `${what}: ${l.join(', ')}.`).join(' ')}`.slice(0, 1000)
    // One thread for each visit, so that they do not pile up.
    try { thread = (await talk.sendToClaude({ text, ...(thread ? { threadId: thread } : { anchor: await talk.anchorFor($('.talk', view)) }) })).threadId; agent.refused = ''; agent.sent = at; for (const [r, s] of rows) r.known = s } catch (e) { thread = null; agent.refused = `${e?.code === 'consent_required' ? 'Not allowed' : 'Not sent'}. Read in the next turn.`; throw e } finally { tellNotes() }
    await sent.doc(view.id).set({ at, told: Object.fromEntries(ownRows().filter(r => r.known !== r.made).map(r => [r.dataset.about, r.known])) })
  }
  await look(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') look() })
}

// ---- Where they are saved. Only a later one than the page has counts.
function hearNote(key, c) {
  if (typeof key !== 'string' || !c || !(c.text === null || typeof c.text === 'string') || typeof c.at !== 'string' || !c.on || typeof c.on !== 'object' || (c.on.box !== undefined && !(Array.isArray(c.on.box) && c.on.box.length === 4 && c.on.box.every(Number.isFinite))) || !(c.at > (notes.get(key)?.at || ''))) return false
  notes.set(key, { text: c.text, on: c.on, at: c.at }); return true
}
const mayNote = yes => { for (const b of $$('[data-mark]')) { b.disabled = !yes; b.title = yes ? 'Or press C' : 'Comments cannot be saved here'; b.setAttribute('aria-keyshortcuts', 'c') } boxes.forEach(sayBox); if (yes && sendNotes) for (const b of [$('[type=submit]', writer), ...boxes.map(b => $('button', b.e))]) b.title = `Enter saves. ${/Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl'}+Enter also sends it to the agent at once`; if (yes) writeOn() }
// An answer can be the explanation that the reader asked for. Then the choice is theirs again, as when the page is made anew.
function hearExplained() {
  for (const [k, a] of Object.entries(replies)) { const c = notes.get(k), r = a.explained && c && issues.find(r => r.dataset.issue === `${k.split('.')[0]}.${c.on.issue}`); if (!r || r.dataset.explained >= a.explained) continue
    r.dataset.explained = a.explained; if (r.dataset.choice === 'explain' && a.explained > r.dataset.at) { put(r, { choice: null, at: r.dataset.at }); r.saved = r.known = said(r) } }
}
function hearAll({ comments, answers = replies, ...rest }) {
  const news = Object.entries(comments).map(([k, c]) => hearNote(k, c)).some(Boolean), other = JSON.stringify(answers) !== JSON.stringify(replies); replies = answers; agent = { ...agent, ...rest }; if (other) hearExplained(); news || other ? drawNotes() : tellNotes()
}
for (const s of $$('.talk script')) { const { comments, answers } = JSON.parse(s.textContent); hearAll({ comments, answers: { ...replies, ...answers } }) }
// What was said came to the page just now, over where the reader was.
if (boxes.some(b => !b.thread.hidden) && !plain) goBack()
if ($('.talk')) (async () => {
  if (inArtifact) {
    const all = (await database()).collection('comments')
    all.onSnapshot(s => { if (s.docs.map(d => hearNote(d.id, d.data())).some(Boolean)) drawNotes(); if (!s.metadata.fromCache && !keepNote) { keepNote = (key, c) => all.doc(key).set(c); mayNote(true) } }, e => { console.error(e); mayNote(false) }); byHand().catch(e => console.warn(e)); return
  }
  // While something is being written, the agent does not get the rest yet.
  const ask = async () => hearAll(await load(`comments.json${(writing && dirty()) || boxes.some(b => b === pointing || (b.field === document.activeElement && changed(b))) ? '?writing' : ''}`)); await ask()
  keepNote = (key, c) => store('comments.json', { id: key, ...c }); sendNotes = async () => { await store('sent.json', {}); await ask() }; mayNote(true)
  // Asked while the page is looked at: an agent may begin or stop listening, and answer.
  let lost = false; setInterval(() => { if (document.visibilityState === 'visible') ask().then(() => { lost = false }, e => { if (!lost) console.warn(e); lost = true; agent.listening = false; tellNotes() }) }, 2000)
})().catch(e => { console.warn(e); if (e.copy) { lookOnly(); keepNote = async () => {}; drawNotes() } mayNote(!!e.copy) })
