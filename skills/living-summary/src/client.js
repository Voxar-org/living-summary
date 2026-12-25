const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const NS = 'http://www.w3.org/2000/svg', make = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e }
const shown = e => e.checkVisibility({ visibilityProperty: true })
const still = matchMedia('(prefers-reduced-motion:reduce)')
const wide = matchMedia('(min-width:641px)')
// Whatever has to move, glides: the browser goes from the old page to the new one.
// One that begins before the last is over takes its place, which is no mistake.
const glide = f => { if (still.matches || !document.startViewTransition) return Promise.resolve(f()); const t = document.startViewTransition(f); t.ready.catch(e => { if (e.name !== 'AbortError') console.warn(e) }); return t.finished }
// Between a phone and a page with room beside it, the turn list is a pill of dots.
const slim = matchMedia('(min-width:641px) and (max-width:1239.98px)'), PILL = 42

// ---- What this browser remembers of each summary: how to compare, the turns that the reader picked, where they were, what they were writing, and their last choice for each issue. What is saved is saved elsewhere, for the agent to read.
const plain = !!$('[data-replay]') || root.classList.contains('still'), spot = id => 'living-summary.' + id
const recall = id => { try { const s = !plain && JSON.parse(localStorage.getItem(spot(id))); return s && typeof s === 'object' ? s : {} } catch { return {} /* A page may not be allowed to keep anything. */ } }
const remember = (id, what) => { if (!plain) try { localStorage.setItem(spot(id), JSON.stringify({ ...recall(id), ...what })) } catch { /* As above. */ } }
// One of several of a kind, such as a choice for one issue. Nothing given: it is forgotten.
const rememberOne = (id, kind, name, what) => { const all = recall(id)[kind]; if (what || all?.[name]) remember(id, { [kind]: { ...all, [name]: what } }) }

// ---- Turns: outlines, and lines from the margin to what each changed
let view, on = new Set(), peek = null
// Whether the reader picked. What is picked for them is only outlined, and the rest is as easy to read.
let theirs = false
const has = (e, t) => e.dataset.t?.split(' ').includes(t)
const button = t => $(`[data-turn="${CSS.escape(t)}"]`, view)
// The smallest things a turn changed: a detail before the part it is in, and what is attached to a part before the part.
function targets(t) {
  const all = $$('[data-t]', view).filter(e => has(e, t) && shown(e))
  return all.filter(e => !all.some(o => o !== e && e.contains(o))).flatMap(e => { const s = e.matches('.part') ? $$('.draw', e) : []; return s.length ? s : [e] })
}
// The box is around the whole drawing, once: inside it, the colours of the changes say what is different.
const drawingOf = e => e.closest('.draw') || e
let rings = new Map()
const active = () => [...new Set([...on, ...(peek ? [peek] : [])])].filter(t => button(t) && shown(button(t)))
function mark() {
  for (const e of $$('[data-on]')) { delete e.dataset.on; e.style.boxShadow = '' }
  rings = new Map()
  for (const t of active()) for (const e of new Set(targets(t).map(drawingOf))) rings.set(e, [...(rings.get(e) || []), button(t).style.getPropertyValue('--c')])
  for (const [e, cs] of rings) { e.dataset.on = ''; e.style.boxShadow = (e.matches('.issue') ? cs.map((c, i) => `inset 0 0 0 ${3 + i * 3}px ${c}`) : ['0 0 0 2px var(--bg)', ...cs.map((c, i) => `0 0 0 ${6 + i * 4}px ${c}`)]).join(',') }
  view.classList.toggle('picking', rings.size > 0 && (theirs || !!peek))
  for (const p of $$('.part', view)) p.classList.toggle('hit', p.matches('[data-on]') || !!$('[data-on]', p))
  for (const b of $$('[data-turn]', view)) b.setAttribute('aria-pressed', on.has(b.dataset.turn))
  // One that is picked is taller, so the markers move with it.
  if (!$('.marker.held', view)) drawRange(spanNow())
  lines()
}
function lines() {
  const svg = $('#lines'), top = $('.task', view).getBoundingClientRect().bottom, end = innerHeight - (wide.matches ? 0 : $('.rail', view)?.offsetHeight || 0)
  svg.replaceChildren(); for (const l of $$('.rail li', view)) { const s = $('small', l); s.textContent = s.dataset.all; l.classList.remove('far'); for (const w of $$('[data-way]', l)) w.hidden = true }
  const bar = $('.rail', view)?.getBoundingClientRect()
  for (const [n, t] of active().entries()) {
    const b = button(t), r = b.getBoundingClientRect(), c = b.style.getPropertyValue('--c'), x = slim.matches ? r.left - 1 + PILL : r.right, y = wide.matches ? clamp(r.top + r.height / 2, bar.top + 8, bar.bottom - 8) : r.top + r.height / 2, G = Math.max(x + 4, $('main', view).getBoundingClientRect().left - 14 - n * 6)
    const above = [], below = [], down = Y => `M${x} ${y}H${G - 12}Q${G} ${y} ${G} ${y + 12 * Math.sign(Y - y)}V${Y}`
    // One line to each box, which stops at its border: at the outermost, when several turns have one there.
    for (const e of new Set(targets(t).map(drawingOf))) {
      // It stays level with the turn's own dot for as long as that is beside what was changed. On a phone the dot is under the page, so there what lies across the middle of the screen is in sight.
      const q = e.getBoundingClientRect(), X = q.left - (e.matches('.issue') ? 0 : 2 + 4 * (rings.get(e)?.length || 1)), in_ = Math.min(q.height / 2, 34), Y = clamp(wide.matches ? y : (top + end) / 2, q.top + in_, q.bottom - in_)
      if (Y < top) { above.push(e); continue }
      if (Y > end) { below.push(e); continue }
      if (!wide.matches) continue
      // Down the margin first, so that a line crosses nothing on its way.
      const k = Math.min(12, Math.abs(Y - y) / 2) * Math.sign(Y - y), h = Math.abs(k)
      svg.append(make('path', { d: `M${x} ${y}H${G - h}Q${G} ${y} ${G} ${y + k}V${Y - k}Q${G} ${Y} ${G + h} ${Y}H${X}`, stroke: c }), make('circle', { cx: X, cy: Y, r: 5, fill: c }))
    }
    // On to the edge, where there is more that way.
    if (wide.matches) for (const Y of [above.length && top - 2, below.length && end + 2]) if (Y) svg.append(make('path', { d: down(Y), stroke: c, class: 'on' }))
    // Each of the two is a way to the closest one there.
    const li = b.parentElement, far = [['up', above, 'above'], ['down', below, 'below']].filter(([, l]) => l.length); if (!far.length) continue
    li.classList.add('far'); $('small', b).textContent = far.map(([, l, says]) => `${l.length} ${says}`).join(', ')
    for (const [k, l, says] of far) { const w = $(`[data-way=${k}]`, li); w.hidden = false; w.textContent = `${l.length} ${says}`; w.ariaLabel = `${l.length} ${says}: go to the closest one that “${b.dataset.name}” changed`; w.to = l.reduce((a, e) => { const [p, q] = [a, e].map(x => x.getBoundingClientRect()); return (k === 'up' ? q.bottom > p.bottom : q.top < p.top) ? e : a }) }
  }
}
let due; const soon = () => { due ||= requestAnimationFrame(() => { due = 0; lines() }) }
addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon)
function find(ts) {
  const all = ts.flatMap(targets), top = $('.task', view).offsetHeight
  if (all.length && !all.some(e => { const r = e.getBoundingClientRect(); return r.bottom > top + 40 && r.top < innerHeight - 90 })) goNear(all[0])
}
// Every way to somewhere on the page. to: gives where the page is to be scrolled, asked again on the way, since pictures that load may move it.
// A far one is cut short: the page speeds up over STRETCH of the screen's height, jumps past the middle at full speed, and slows down over as much before the end. What is nearer than DISTANT screens is scrolled all the way.
const DISTANT = 2.5, STRETCH = .7, HALF_MS = 220 // screens, screens, and the milliseconds of each half: chosen by eye, not measured
let way = 0
function travel(to) {
  const me = ++way, max = () => root.scrollHeight - innerHeight, end = () => clamp(to(), 0, max()), from = scrollY, dist = end() - from, set = top => scrollTo({ top, behavior: 'instant' })
  if (still.matches) return set(end())
  if (Math.abs(dist) <= DISTANT * innerHeight) return scrollTo({ top: end(), behavior: 'smooth' })
  const run = STRETCH * innerHeight * Math.sign(dist), began = performance.now()
  ;(function step() {
    if (me !== way) return; const t = (performance.now() - began) / HALF_MS
    if (t >= 2) { way++; return set(end()) }
    set(t < 1 ? from + run * t * t : end() - run * (2 - t) ** 2); requestAnimationFrame(step)
  })()
}
// The reader's own hand stops it.
for (const k of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(k, () => { way++ }, { passive: true, capture: true })
const toTop = e => travel(() => e.getBoundingClientRect().top + scrollY - $('.task', view).offsetHeight)
// To the middle of what is free, or to its top when it is taller than that.
const goNear = e => travel(() => { const top = $('.task', view).offsetHeight, room = innerHeight - top - (wide.matches ? 0 : $('.rail', view)?.offsetHeight || 0), r = e.getBoundingClientRect(); return r.top + scrollY - top - Math.max(16, (room - r.height) / 2) })
// What a turn changed is shown when it is picked, also when the range leaves the turn out. One that came after the range moves its end, since the page is as it was before it.
async function repick(ts) {
  const bar = barOf(), top = last ? bar.indexOf(last) : 0, first = Math.min(...ts.map(t => bar.indexOf(t)))
  pickedNow(); if (first < top) await showOnly({ last: first ? bar[first] : '' }); else if (!plain && turns().some(t => !inRange().has(t))) await glide(() => inPlace(arrange))
  find(ts)
}
for (const b of $$('[data-turn]')) {
  const t = b.dataset.turn
  b.onclick = () => { peek = null; on.delete(t) || on.add(t); repick(on.has(t) ? [t] : []) }
  for (const w of $$('[data-way]', b.parentElement)) w.onclick = () => goNear(w.to)
  b.parentElement.onpointerenter = e => { if (e.pointerType === 'mouse') { peek = t; mark() } }
  b.parentElement.onpointerleave = () => { if (peek) { peek = null; mark() } }
}
for (const g of $$('.group')) g.onclick = () => {
  const ts = $$('[data-turn]', g.nextElementSibling).filter(shown).map(b => b.dataset.turn), off = ts.every(t => on.has(t))
  for (const t of ts) off ? on.delete(t) : on.add(t)
  repick(off ? [] : ts)
}
// The pill unfolds while it is pointed at or has the keyboard's focus. A finger opens it first, then chooses.
for (const r of $$('.rail')) {
  const set = open => r.classList.toggle('open', open)
  r.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') set(true) }); r.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') set(false) })
  r.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) set(true) }); r.addEventListener('focusout', e => { if (!r.contains(e.relatedTarget)) set(false) })
  let finger; r.addEventListener('pointerdown', e => { finger = e.pointerType !== 'mouse' && slim.matches })
  r.addEventListener('click', e => { if (!finger || !e.detail) return; if (!r.matches('.open')) e.stopPropagation(); r.classList.toggle('open'); finger = false }, true)
  addEventListener('pointerdown', e => { if (!r.contains(e.target)) set(false) })
}
for (const p of $$('.part[data-t]')) {
  p.onpointerenter = e => { if (e.pointerType === 'mouse') for (const b of $$('[data-turn]', view)) b.classList.toggle('lit', has(p, b.dataset.turn)) }
  p.onpointerleave = () => $$('.lit').forEach(b => b.classList.remove('lit'))
}

// The turns of each summary, the first one first: in the order they happened, and in the order they came to the page.
const sortedBy = k => new Map($$('.view').map(v => [v.id, $$('[data-turn]', v).sort((a, b) => a.dataset[k] - b.dataset[k]).map(b => b.dataset.turn)])), order = sortedBy('nth'), added = sortedBy('added')
// Lists the turns that are new to the reader apart from the earlier ones.
function group(v, fresh) {
  for (const t of order.get(v.id)) $(`[data-list="${fresh.includes(t) ? 'new' : 'old'}"]`, v).prepend($(`[data-turn="${t}"]`, v).parentElement)
  for (const g of $$('.group', v)) g.hidden = !$$('li', g.nextElementSibling).some(l => !l.hidden)
}

// What is picked when a summary is opened: what the reader had picked themself, until a turn has come since, else what is new to them. Of a single turn there is nothing to tell apart.
const newest = id => added.get(id).at(-1), pickedNow = () => { theirs = true; mark(); remember(view.id, { turns: [...on], after: newest(view.id) }) }, ownPick = id => { const { turns, after } = recall(id); return Array.isArray(turns) && after === newest(id) ? turns : null }
const pick = v => new Set(plain || order.get(v.id).length < 2 ? [] : (ownPick(v.id) || $$('[data-list=new] [data-turn]', v).map(b => b.dataset.turn)).filter(t => order.get(v.id).includes(t)))
// Where the reader was: the first part or issue that was on the screen, and how far down it was, so that it holds when what is above has another height.
const under = () => $('.task', view).getBoundingClientRect().bottom, stops = () => $$('[data-part],[data-about]', view)
function wasAt() { const e = scrollY > 40 && stops().find(e => e.getBoundingClientRect().bottom > under() + 8); remember(view.id, { at: e ? { part: e.dataset.part, issue: e.dataset.about, y: Math.round(e.getBoundingClientRect().top) } : null, after: newest(view.id), ...(ownPick(view.id) ? {} : { turns: null }) }) }
function goBack() {
  const { at, after } = recall(view.id), e = at && after === newest(view.id) && stops().find(e => at.part ? e.dataset.part === at.part : e.dataset.about === at.issue)
  scrollTo({ top: e ? standIn(e).getBoundingClientRect().top + scrollY - at.y : 0, behavior: 'instant' })
}
if (!plain) { history.scrollRestoration = 'manual'; let timer; addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(wasAt, 150) }, { passive: true }); addEventListener('pagehide', wasAt) }

// ---- Issues: one click chooses, and is saved where the page is: by the local server, or in the artifact's database
const issues = $$('[data-issue]'), many = (n, what) => `${n} ${n === 1 ? 'issue' : 'issues'} ${what}`
// fix: the suggested fix that was accepted, with the choice to fix it.
const said = r => ({ choice: r.dataset.choice || null, at: r.dataset.at, ...(r.dataset.fix && { fix: r.dataset.fix }) })
// chosen: said when a choice is saved, or comes from where they are saved. comments.js listens.
let keep, tell, chosen = () => {}
// A page with no place to save (a file, a plain website, an artifact without a database) is a copy to look at. All of it can be tried there, stays until the page is closed, and this is said when somebody does. Empty where things are saved.
let copy = ''
const lookOnly = () => { copy = 'This is a copy. Nothing is saved here.' }
// The time of a choice or a comment that comes after another one.
const later = was => new Date(Math.max(Date.now(), (Date.parse(was) || 0) + 1)).toISOString()
function put(r, { choice, at, fix }) {
  r.dataset.choice = choice || ''; r.dataset.at = at; if (choice === 'next' && fix) r.dataset.fix = fix; else delete r.dataset.fix
  for (const b of $$('[data-accept]', r)) { const is = b.dataset.accept === r.dataset.fix; b.setAttribute('aria-pressed', is); b.textContent = is ? 'Accepted' : 'Accept' }
  const line = $('.fixes summary small', r), accepted = $('[data-accept][aria-pressed=true]', r); if (line) line.textContent = accepted ? `Accepted: ${accepted.dataset.title}` : ''
  for (const b of $$('[data-choose]', r)) b.setAttribute('aria-pressed', b.dataset.choose === choice)
  tally(r.closest('.view'))
}
// What waits for the reader, or that they gave the agent to do. An answer that is written is out of their hands.
const waitsFor = Object.fromEntries(Object.entries({ answer: '[data-asks][data-choice=""]:not([data-written])', decide: ':not([data-asks])[data-choice=""]', next: '[data-choice=next]', explain: '[data-choice=explain]' }).map(([k, s]) => [k, `[data-issue]${s}:not([hidden])`]))
function tally(v) {
  const t = $('.tally', v); if (!t) return
  const q = $$(waitsFor.answer, v).length, n = c => $$(waitsFor[c], v).length, only = !$('.issue:not([data-asks])', v)
  t.dataset.now = q ? 'answer' : n('decide') ? 'decide' : n('next') ? 'next' : n('explain') ? 'explain' : 'done'
  $('b', t).textContent = q ? `${q} ${q === 1 ? 'question waits' : 'questions wait'}` : n('decide') ? many(n('decide'), 'to decide') : n('next') ? many(n('next'), 'to fix') : n('explain') ? ($(waitsFor.explain + '[data-asks]', v) ? `${n('explain')} to explain` : many(n('explain'), 'to explain')) : only ? 'All answered' : 'All issues handled'
}
// To have it explained was the choice until it was.
const unasked = (r, c) => c?.choice === 'explain' && r.dataset.explained > c.at ? { ...c, choice: null } : c
// A choice from where they are saved. Only a later one than the page has counts.
function hear(id, c) {
  const r = issues.find(r => r.dataset.issue === id); if (r) c = unasked(r, c)
  const b = r && c && (c.choice === null || $$('[data-choose]', r).some(b => b.dataset.choose === c.choice))
  if (b && typeof c.at === 'string' && c.at > r.dataset.at) { r.saved = { choice: c.choice, at: c.at, ...(c.choice === 'next' && typeof c.fix === 'string' && { fix: c.fix }) }; put(r, r.saved); chosen() }
}
const note = (r, text) => { $('[role=status]', r.closest('.issues')).textContent = text }
// One at a time for each issue: the last click is what ends up saved.
async function send(r) {
  if (r.busy) return
  r.busy = true; let away = false
  for (let sent; sent?.at !== r.dataset.at;) {
    sent = said(r)
    try { await keep(r.dataset.issue, sent); r.saved = sent; note(r, copy); chosen() } catch (e) {
      // A server that is away comes back, and gets it then. One that says no, gets it no more.
      if (e.away) { if (!away) console.warn(e); away = true; note(r, 'Not saved yet. Trying again.'); sent = null; await new Promise(f => setTimeout(f, 2000)); continue }
      console.error(e); if (sent.at === r.dataset.at) { put(r, r.saved); chosenLast(r); note(r, 'Not saved. Try again.'); break }
    }
  }
  r.busy = false
}
// The reader's last choice is kept here too, so that it is not lost with the page, or when the file with the choices is gone. A later one from where they are saved counts more.
const chosenLast = r => copy || rememberOne(r.closest('.view').id, 'choices', r.dataset.issue, r.dataset.at ? said(r) : undefined)
const sendRest = () => { for (const r of issues) if (r.dataset.at > r.saved.at) send(r) }
for (const r of issues) {
  // known: the choice that the agent has, first the one it made the page with (made).
  r.made = r.known = r.saved = said(r); const c = unasked(r, recall(r.closest('.view').id).choices?.[r.dataset.issue])
  if (c?.at > r.dataset.at) put(r, c)
  const choose = c => { put(r, { ...c, at: later(r.dataset.at) }); chosenLast(r); send(r) }
  for (const b of $$('[data-choose]', r)) b.onclick = () => choose({ choice: b.dataset.choose === r.dataset.choice ? null : b.dataset.choose })
  // To accept a suggested fix is to choose to have it fixed, in that way.
  for (const b of $$('[data-accept]', r)) b.onclick = () => choose(b.dataset.accept === r.dataset.fix ? { choice: null } : { choice: 'next', fix: b.dataset.accept })
}
for (const d of $$('.fixes')) d.ontoggle = soon
const can = yes => { for (const b of $$('[data-choose],[data-accept]')) b.disabled = !yes; for (const s of $$('.issues [role=status]')) { s.classList.toggle('calm', !!copy); s.textContent = yes ? '' : 'Your choices cannot be saved here.' } }
const good = a => { if (!a.ok) throw new Error(`${a.url}: ${a.status}`); return a }
// Where things are saved: in files by the local server, or in an artifact's database.
const onlyCopy = why => Object.assign(new Error(why), { copy: true })
const reach = (...a) => fetch(...a).catch(e => { throw Object.assign(e, { away: true }) })
const inArtifact = !!window.claude?.use, load = async file => { if (location.protocol === 'file:') throw onlyCopy('Opened as a file'); const a = await fetch(file); if (a.status === 404) throw onlyCopy(`${a.url}: 404`); return good(a).json() }, store = async (file, what) => good(await reach(file, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(what) }))
let opened; const database = () => opened ||= claude.use('db').then(db => { if (!db) throw onlyCopy('This artifact has no database'); return db })
async function local() {
  for (const [id, c] of Object.entries(await load('choices.json'))) hear(id, c)
  keep = (id, c) => store('choices.json', { id, ...c }); tell = (id, turn) => store('seen.json', { id, turn }); can(true); sendRest()
}
async function shared() {
  const db = await database(), all = db.collection('choices'), seen = db.collection('seen'); keep = (id, c) => all.doc(id).set(c)
  all.onSnapshot(s => { for (const d of s.docs) hear(d.id, d.data()); if (!s.metadata.fromCache) { can(true); sendRest() } }, e => { console.error(e); can(false) })
  if ($('[data-replay]')) return
  // The page was made before the reader looked, so what is new to them is known only here.
  for (const v of $$('.view[data-seen]')) {
    const list = added.get(v.id), got = await seen.doc(v.id).get(), was = got.exists ? got.data() : null; if (was && !list.includes(was.turn)) continue
    if (was) glide(() => { const f = () => group(v, list.slice(list.indexOf(was.turn === list.at(-1) ? was.before : was.turn) + 1)); v === view ? inPlace(() => { f(); arrange() }) : f() })
    v.before = was?.turn; if (v === view && !ownPick(v.id)) { on = pick(v); mark() }
  }
  tell = async (id, turn) => { const v = document.getElementById(id); if (v.before !== turn) await seen.doc(id).set({ turn, before: v.before ?? null, at: new Date().toISOString() }) }
}
$$('.view').forEach(tally)
if (issues.length || ($('[data-seen]') && !$('[data-replay]'))) (inArtifact ? shared() : local()).catch(e => { console.warn(e); if (e.copy) { lookOnly(); keep = async () => {} } can(!!e.copy) })
// Seen is what has been on the screen for a few seconds, for someone who moved, scrolled or pressed something: an agent that only looks at the page has not seen it for the reader.
if (!$('[data-replay]')) {
  let someone = false; const looked = new Map(), done = new Set()
  for (const e of ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(e, v => { if (v.isTrusted && (e !== 'pointermove' || v.movementX || v.movementY)) someone = true }, { passive: true })
  const clock = setInterval(() => {
    if (done.size === $$('.view[data-seen]').length) return clearInterval(clock)
    const id = view.id, last = added.get(id).at(-1); if (!someone || !tell || !last || feature || after || overlooks() || done.has(id) || document.visibilityState !== 'visible') return
    looked.set(id, (looked.get(id) || 0) + 1); if (looked.get(id) >= 4) { done.add(id); tell(id, last).catch(e => console.warn(e)) }
  }, 1000)
}
for (const t of $$('.tally')) t.onclick = () => { const v = t.closest('.view'), r = (waitsFor[t.dataset.now] && $(waitsFor[t.dataset.now], v)) || $('.issue', v); if (after || r.closest('.off,.unchanged')) lookAtAll(r); goNear(r) }

// ---- One feature alone, and a range of turns. What is not shown then is .off, and what no turn in the range changed is .unchanged: folded, with a line in its place (.gap) that opens it.
// feature: its name. last and from: the turns at the two markers, by their ids, in the order of the list. Empty is the end of the list. after: the latest turn in the range, when it is an earlier one: the page is then as it was after it. fresh: only the turns that are new to the reader, instead of last and from. The page opens so, until they choose otherwise.
// Whoever opens a copy on a website never looked before.
const opensNew = !plain && !('site' in root.dataset)
let feature = '', after = '', last = '', from = '', fresh = opensNew
// The turns as the list has them: the latest first, and those that are new to the reader before all others.
const barOf = () => $$('.rail [data-turn]', view).map(b => b.dataset.turn)
const listedNew = () => $$('[data-list=new] [data-turn]', view).map(b => b.dataset.turn)
// Whether they can be shown alone: not when they are all of them, or changed no section, since the page would then be empty.
const newAlone = () => { const l = listedNew(); return l.length < turns().length && l.some(t => everyPart().some(p => has(p, t))) }
const onlyNew = () => fresh && newAlone() ? listedNew() : []
// The turns in the range.
function inRange() { const l = onlyNew(), bar = barOf(); return new Set(l.length ? l : bar.slice(last ? bar.indexOf(last) : 0, from ? bar.indexOf(from) + 1 : bar.length)) }
// What the reader picked themself is shown too.
const withPicked = now => theirs ? new Set([...now, ...on]) : now
// Whether the range leaves out something that is new to the reader.
const overlooks = () => { const r = inRange(); return listedNew().some(t => !r.has(t)) }
const key = e => e.dataset.part || e.dataset.was || e.dataset.about, everyPart = () => $$('.part:not(.issues)', view)
function arrange() {
  const now = inRange(), end = last && !onlyNew().length ? turns().findLast(t => now.has(t)) : ''; after = end === turns().at(-1) ? '' : end
  const at = after ? turns().indexOf(after) : Infinity, fits = e => !feature || JSON.parse(e.dataset.tags || '[]').includes(feature), off = (e, is) => e.classList.toggle('off', is)
  for (const p of everyPart()) { const { from = 0, until = Infinity, known = 0 } = p.dataset; off(p, !fits(p) || (after ? at < +from || at >= +until : 'was' in p.dataset)); p.classList.toggle('guess', at < +known) }
  for (const i of $$('.issue', view)) { off(i, !fits(i) || at < +i.dataset.from); i.classList.toggle('was-open', at < +i.dataset.fixed) }
  for (const f of $$('.feature', view)) off(f, $$('.part', f).every(p => p.matches('.off')))
  view.classList.toggle('single', !!feature)
  for (const l of $$('.part.issues', view)) off(l, $$('.issue', l).every(i => i.matches('.off')))
  for (const b of $$('[data-turn]', view)) { const s = $('small', b), by = JSON.parse(s.dataset.by)[feature]; b.parentElement.classList.toggle('none', !!feature && !by); s.dataset.all = feature ? by || 'No change' : s.dataset.every }
  root.classList.toggle('then', !!after); const only = $('.only', view); if (only) { only.value = feature; only.classList.toggle('on', !!feature) }
  fold(withPicked(now), at); sayRange(); mark(); dispatchEvent(new Event('arranged'))
}
// What the reader looks at stays where it is, in the version that is shown then.
function inPlace(change) {
  const all = () => [...everyPart(), ...$$('.issue', view)], e = scrollY > 40 && all().find(e => e.getBoundingClientRect().bottom > under() + 8), y = e && e.getBoundingClientRect().top; change()
  const same = e && all().find(o => key(o) === key(e) && !o.closest('.off')); scrollTo({ top: same ? standIn(same).getBoundingClientRect().top + scrollY - y : 0, behavior: 'instant' })
}
const rememberShown = () => remember(view.id, { feature, shownNew: fresh, shownFrom: from, shownLast: last, shownOf: newest(view.id) })
// What was picked before the range left it out is let go. With only the new ones shown, they are outlined again.
function trim() { const now = inRange(); on = new Set([...on].filter(t => now.has(t))); if (!on.size && fresh) on = new Set(onlyNew()); if (theirs) remember(view.id, { turns: [...on], after: newest(view.id) }) }
const showOnly = what => glide(() => inPlace(() => { ({ feature = feature, last = last, from = from, fresh = fresh } = what); if (!('feature' in what)) trim(); rememberShown(); arrange() }))
// Folds what no turn in the range changed: what follows on each other becomes one line. Of the issues, only those that are fixed or answered.
const stillOpen = (e, at) => e.matches('.issue') && !(at >= +e.dataset.fixed), touched = (e, now) => (e.dataset.t || '').split(' ').some(t => now.has(t))
function fold(now, at) {
  for (const g of $$('.gap', view)) g.remove()
  const all = turns().every((t, i) => i > at || now.has(t)), runs = []; let run
  for (const e of [...everyPart(), ...$$('.issue', view)]) {
    e.classList.toggle('unchanged', !all && !touched(e, now) && !stillOpen(e, at)); if (e.matches('.off')) continue
    if (!e.matches('.unchanged')) { run = null; continue }
    if (run?.[0].parentElement !== e.parentElement) runs.push(run = []); run.push(e)
  }
  for (const r of runs) {
    const row = r[0].matches('.issue'), g = document.createElement(row ? 'li' : 'div'), b = document.createElement('button'), names = document.createElement('small'), n = r.length; g.className = 'gap'; g.folds = r; b.type = 'button'; b.setAttribute('aria-expanded', false)
    names.textContent = r.map(e => $(row ? 'b' : 'h2', e).firstChild.textContent).join(', '); b.append(`${n} unchanged ${row ? 'issue' : 'section'}${n === 1 ? '' : 's'}`, names); g.append(b); r[0].before(g); b.onclick = () => { unfold(g, b.getAttribute('aria-expanded') !== 'true') }
  }
}
function unfold(g, open) { for (const e of g.folds) e.classList.toggle('unchanged', !open); $('button', g).setAttribute('aria-expanded', open); mark(); dispatchEvent(new Event('arranged')) }
const gapOf = e => $$('.gap', view).find(g => g.folds.some(f => f.contains(e))), standIn = e => (e.closest('.unchanged') && gapOf(e)) || e

// ---- The range, on the list of turns: a marker over the last turn that is shown, and one under the first. The list always has all turns, and those outside are dim and low.
const rowsOf = r => $$('li', r), along = () => wide.matches ? ['offsetTop', 'offsetHeight', 'top', 'scrollTop', 'clientHeight'] : ['offsetLeft', 'offsetWidth', 'left', 'scrollLeft', 'clientWidth']
// Between which rows the markers stand: the first and the last one that is in.
function spanNow() { const now = inRange(), l = barOf().map((t, i) => now.has(t) ? i : -1).filter(i => i >= 0); return [l[0], l.at(-1)] }
let lastMoved = ''
function drawRange([a, z], done) {
  const r = $('.rail', view), rows = r ? rowsOf(r) : [], [at, size, side, scroll, room] = along(); if (!r || !$('.marker', r)) return
  rows.forEach((l, i) => { const out = i < a || i > z; l.classList.toggle('out', out); if (done) l.classList.toggle('low', out) })
  for (const [k, i] of [['last', a], ['first', z]]) { const m = $(`[data-marker=${k}]`, r), y = rows[i][at] + (k === 'last' ? 0 : rows[i][size]); m.style.top = m.style.left = ''; m.style[side] = y + 'px'; m.setAttribute('aria-valuenow', rows.length - i); m.setAttribute('aria-valuetext', $('[data-turn]', rows[i]).dataset.name) }
  // The marker that was moved last is in sight, or else the upper one.
  if (done) { const y = lastMoved === 'first' ? rows[z][at] + rows[z][size] : rows[a][at]; if (y < r[scroll] || y > r[scroll] + r[room] - (lastMoved === 'first' ? 12 : 60)) r[scroll] = lastMoved === 'first' ? y - r[room] / 2 : a ? y - 70 : 0 }
}
function sayRange() {
  hopped = null; sayHops(); const r = $('.rail', view); if (!r || !$('.marker', r)) return
  const isNew = onlyNew().length > 0, all = !isNew && !last && !from, was = $('.as-was', view); drawRange(spanNow(), true)
  $('[data-range=new]', r).setAttribute('aria-pressed', isNew); $('[data-range=new]', r).disabled = !newAlone(); $('[data-range=all]', r).setAttribute('aria-pressed', all)
  was.hidden = !after; if (after) $('span', was).textContent = `As it was after “${names()[after].dataset.name}”. Nothing can be written there.`
}
const setSpan = (a, z) => { const bar = barOf(); return showOnly({ fresh: false, last: a ? bar[a] : '', from: z < bar.length - 1 ? bar[z] : '' }) }
// Where the turns are played, they come and go by themselves.
if (plain) for (const e of $$('.marker,.ready')) e.remove()
for (const m of $$('.marker')) {
  const r = m.closest('.rail'), top = m.dataset.marker === 'last'; let span = null, was, pointer, timer
  const closest = () => {
    const [at, size, side, scroll] = along(), rows = rowsOf(r), p = pointer - r.getBoundingClientRect()[side] + r[scroll], far = i => Math.abs(rows[i][at] + (top ? 0 : rows[i][size]) - p); let best = top ? 0 : span[0]
    for (let i = best; i <= (top ? span[1] : rows.length - 1); i++) if (far(i) < far(best)) best = i
    span = top ? [best, span[1]] : [span[0], best]; drawRange(span)
  }
  // Near an edge the list goes on under the pointer.
  const roll = () => { const [, , side, scroll] = along(), b = r.getBoundingClientRect(), from = b[side], to = wide.matches ? b.bottom : b.right, v = pointer < from + 40 ? pointer - from - 40 : pointer > to - 40 ? pointer - to + 40 : 0; if (v) { r[scroll] += clamp(v, -40, 40) / 3; closest() } timer = requestAnimationFrame(roll) }
  const over = keep => { if (!span) return; cancelAnimationFrame(timer); m.classList.remove('held'); const s = span; span = null; lastMoved = m.dataset.marker; if (keep && String(s) !== String(was)) setSpan(...s); else drawRange(was) }
  m.onpointerdown = e => { if (e.button) return; e.preventDefault(); m.setPointerCapture(e.pointerId); was = span = spanNow(); pointer = wide.matches ? e.clientY : e.clientX; m.classList.add('held'); timer = requestAnimationFrame(roll) }
  m.onpointermove = e => { if (span) { pointer = wide.matches ? e.clientY : e.clientX; closest() } }
  m.onpointerup = () => over(true); m.onpointercancel = () => over(false)
  m.onkeydown = e => { if (e.key === 'Escape') return over(false); const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, Home: -1e6, End: 1e6 }[e.key]; if (!by) return; e.preventDefault(); lastMoved = m.dataset.marker; const [a, z] = spanNow(), n = barOf().length; top ? setSpan(clamp(a + by, 0, z), z) : setSpan(a, clamp(z + by, a, n - 1)) }
}
for (const b of $$('[data-range]')) b.onclick = () => { lastMoved = ''; showOnly(b.dataset.range === 'new' ? { fresh: true, last: '', from: '' } : b.dataset.range === 'all' ? { fresh: false, last: '', from: '' } : { last: '' }) }
addEventListener('resize', () => { if (view) drawRange(spanNow(), true) }); document.fonts?.ready.then(() => { if (view) drawRange(spanNow(), true) })

// ---- To the next section that is new, or that was updated. New is what came in the range. With all turns shown, updated is what changed after it came.
let hopped = null
function hopsOf(kind) {
  const now = inRange(), all = turns(), at = after ? all.indexOf(after) : Infinity, whole = all.every((t, i) => i > at || now.has(t))
  return everyPart().filter(p => { if (p.closest('.off,.unchanged') || p.hidden || !touched(p, now)) return false; const ts = p.dataset.t.split(' ').map(t => all.indexOf(t)).filter(i => i <= at), came = whole ? ts.length < 2 : now.has(all[Math.min(...ts)]); return (kind === 'new') === came })
}
function sayHops() { for (const b of $$('[data-hop]', view)) { const l = hopsOf(b.dataset.hop), i = hopped ? l.indexOf(hopped) : -1; b.disabled = !l.length; $('b', b).textContent = i < 0 ? l.length : `${i + 1} of ${l.length}` } }
function hop(kind, back) {
  const l = hopsOf(kind); if (!l.length) return
  // From the one that was gone to last, also when the end of the page keeps it from the top. Else from where the reader is.
  const top = $('.task', view).offsetHeight, y = e => e.getBoundingClientRect().top, is = e => hopped ? hopped === e ? 0 : hopped.compareDocumentPosition(e) & 4 ? 1 : -1 : Math.sign(Math.round((y(e) - top) / 12))
  const e = back ? l.findLast(e => is(e) < 0) || l.at(-1) : l.find(e => is(e) > 0) || l[0]
  hopped = e; sayHops(); toTop(e); e.classList.remove('landed'); void e.offsetWidth; e.classList.add('landed')
}
for (const b of $$('[data-hop]')) b.onclick = e => hop(b.dataset.hop, e.shiftKey)
// Whoever moves by themself goes on from where they are.
for (const k of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(k, e => { if (hopped && !e.target.closest?.('.hops') && !(k === 'keydown' && ['n', 'u', 'Shift'].includes(e.key.length > 1 ? e.key : e.key.toLowerCase()))) { hopped = null; sayHops() } }, { passive: true })
addEventListener('keydown', e => { const k = { n: 'new', u: 'updated' }[e.key.toLowerCase()]; if (k && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('dialog[open]') && !root.classList.contains('marking') && !e.target.closest?.('input:not([type=range]),textarea,select,[contenteditable]')) { e.preventDefault(); hop(k, e.shiftKey) } })

for (const s of $$('.only')) s.onchange = () => showOnly({ feature: s.value })
// The page as it is now, and with this unfolded: for what somebody has to be taken to.
const lookAtAll = e => { if (feature || after) { feature = after = last = ''; rememberShown(); arrange() } const g = e?.closest('.unchanged') && gapOf(e); if (g) unfold(g, true) }
// What was chosen before. A turn that has come since is not hidden by an earlier one.
function lookAgain() {
  const was = recall(view.id), has = (c, v) => v && $$(`.${c} option`, view).some(o => o.value === v) ? v : ''; feature = has('only', was.feature)
  const bar = barOf(), own = t => was.shownOf === newest(view.id) && bar.includes(t) ? t : ''; last = own(was.shownLast); from = own(was.shownFrom); if (last && from && bar.indexOf(from) < bar.indexOf(last)) from = ''
  fresh = !last && !from && ((was.shownNew ?? opensNew) || !!(was.shownFrom || was.shownLast)); if (!theirs) { const now = inRange(); on = new Set([...on].filter(t => now.has(t))) } arrange()
}

// ---- Several summaries on one page, and playing the turns
function go(id) {
  $$('.view').forEach(v => v.hidden = v.id !== id); $$('[data-go]').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === id))
  view = document.getElementById(id); on = pick(view); theirs = plain || !!ownPick(id); peek = null; upto = turns().length; label(); plain ? arrange() : lookAgain(); goBack()
}
const names = () => Object.fromEntries($$('[data-turn]', view).map(b => [b.dataset.turn, b]))
const turns = () => order.get(view.id)
let upto
const replay = $('[data-replay]')
function label() { if (replay) { replay.hidden = !turns().length; replay.textContent = upto < turns().length ? `Next turn: ${names()[turns()[upto]].dataset.name}` : 'Replay the turns' } }
if (replay) replay.onclick = () => {
  upto = upto < turns().length ? upto + 1 : 1
  const list = turns(), by = names(), now = list.slice(0, upto), last = list[upto - 1]
  $$('.part,.rail li', view).forEach((e, n) => { e.style.viewTransitionName = 'part-' + n })
  on = new Set(); peek = null; mark()
  glide(() => {
    for (const t of list) by[t].parentElement.hidden = !now.includes(t)
    group(view, [last])
    for (const p of $$('.part,.issue', view)) p.hidden = !now.some(t => has(p, t))
    const left = $('.tally', view); if (left) { left.hidden = $$('.issues', view).every(e => e.hidden); tally(view) }
    label(); sayHops()
  }).then(() => { on = new Set([last]); mark(); find([last]) })
}
for (const b of $$('[data-go]')) b.onclick = () => go(b.dataset.go)

// ---- How to compare before and now: one setting for the whole page, remembered for each summary
// For a summary that has none of its own, it is the one that was chosen last. The page's head reads it.
function compare(how) {
  if (![...$('.compare').options].some(o => o.value === how)) how = 'side'
  root.dataset.compare = how; $$('.compare').forEach(c => { c.value = how }); $$('.views input').forEach(r => { r.tabIndex = how === 'slider' ? 0 : -1 })
  mark(); follow(); setTimeout(() => drawn.forEach(circle), 450)
}
// The margin's lines follow while the pictures glide.
function follow() { const end = performance.now() + 450; (function step() { performance.now() < end ? (lines(), requestAnimationFrame(step)) : mark() })() }
for (const c of $$('.compare')) c.onchange = () => { remember(view.id, { compare: c.value }); try { localStorage.setItem('compare', c.value) } catch { /* A page may not be allowed to keep anything. */ } compare(c.value) }
for (const r of $$('.views input')) {
  const v = r.parentElement, set = () => { v.style.setProperty('--x', r.value + '%'); v.style.setProperty('--p', r.value / 100) }
  let from
  r.oninput = () => { v.classList.add('live'); set() }; r.onchange = () => v.classList.remove('live')
  // A press that does not drag opens the picture, as on every other picture, and leaves the slider where it was.
  r.onpointerdown = e => { from = [e.clientX, e.clientY, r.value] }
  r.onclick = e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 5) { r.value = from[2]; set(); v.classList.remove('live'); open($('[data-cap="Now"]', v)) } from = null }
}

// ---- Lines inside a drawing: states, and data that belongs together
// Looking through: a hole at the pointer shows the old picture. A finger holds or drags, and the hole is above it.
for (const v of $$('.views')) {
  const now = $('[data-cap="Now"]', v); let timer, start
  const hole = (e, up = 0) => {
    const r = now.getBoundingClientRect(), s = Math.max(44, Math.min(80, r.width * .19))
    v.style.setProperty('--hx', e.clientX - r.left + 'px'); v.style.setProperty('--hy', e.clientY - r.top - (up && s + up) + 'px'); v.style.setProperty('--s', s + 'px'); v.classList.add('live')
  }
  const away = () => { clearTimeout(timer); start = null; if (v.style.getPropertyValue('--s') === '0px' || !v.style.getPropertyValue('--s')) return; v.style.setProperty('--s', '0px'); setTimeout(() => { if (v.style.getPropertyValue('--s') === '0px') v.classList.remove('live') }, 200) }
  now.addEventListener('pointermove', e => { if (root.dataset.compare !== 'peek') return; if (e.pointerType !== 'touch') hole(e); else if (v.matches('.held')) hole(e, 14); else start = e })
  now.addEventListener('pointerdown', e => { v.classList.remove('held'); if (root.dataset.compare !== 'peek' || e.pointerType !== 'touch') return; start = e; timer = setTimeout(() => { v.classList.add('held'); hole(start, 14) }, 220) })
  for (const end of ['pointerleave', 'pointercancel']) now.addEventListener(end, away)
  // The press that ends a hold comes after the finger has left, so the hold is forgotten a little later.
  now.addEventListener('pointerup', e => { if (e.pointerType === 'touch') { away(); setTimeout(() => v.classList.remove('held'), 60) } })
  now.addEventListener('touchmove', e => { if (v.matches('.held')) e.preventDefault() }, { passive: false }); now.addEventListener('contextmenu', e => { if (v.matches('.held')) e.preventDefault() })
}

const linked = $$('.linked')
function link(box) {
  const svg = $('.links', box), o = box.getBoundingClientRect(), all = JSON.parse(box.dataset.links), graph = box.matches('.graph')
  svg.replaceChildren(); if (!o.width) return
  const tip = 'tip' + linked.indexOf(box), defs = make('defs', {}), head = make('marker', { id: tip, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' })
  head.append(make('path', { d: 'M0 0L10 5L0 10z', fill: 'context-stroke', stroke: 'none' })); defs.append(head); svg.append(defs)
  const rect = id => { const e = $(`[data-id="${CSS.escape(id)}"]`, box); if (!e || !shown(e)) return; const r = e.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, x: (r.left + r.right) / 2 - o.left, y: (r.top + r.bottom) / 2 - o.top } }
  for (const k of all) {
    const a = rect(k.from), b = rect(k.to); if (!a || !b) continue
    const line = d => svg.insertBefore(make('path', { d, class: k.change || '', 'marker-end': `url(#${tip})` }), svg.querySelector('text'))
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
    // Words go above or below a level line, and on the outer side of any other, so that no line crosses them. Those that have no room between the boxes, or beside them, go on more lines.
    const level = Math.abs(uy) < .3, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, outer = mx < o.width / 2 - 1 ? -1 : 1
    const says = [{ new: 'New', gone: 'Removed', changed: 'Changed' }[k.change], k.text].filter(Boolean)
    const t = make('text', { class: k.change || '', 'data-says': says.at(-1) || '', ...(k.change && { 'data-change': k.change }) }); svg.append(t)
    const wide = words => { t.textContent = words; return t.getComputedTextLength() }
    const fill = room => (level ? [says.join(': ')] : says).flatMap(words => words.split(' ').reduce((l, w) => { const more = l.length ? `${l.at(-1)} ${w}` : w; return !l.length || wide(more) > room ? [...l, w] : [...l.slice(0, -1), more] }, []))
    // near: how close to the line the words may come, which its slope says. edge: how far it is from there to the edge of the card.
    const card = box.closest('.card').getBoundingClientRect(), middle = Math.abs(mx - o.width / 2), near = Math.min(28, 10 + 14 * Math.abs(ux / uy)), edgeOn = side => (side < 0 ? mx - card.left + o.left : card.right - o.left - mx) - 6
    // A single word can be too long for the outer side, and then all go on the inner one, as far as the middle.
    let out = outer, rows = fill(level ? Math.abs(x2 - x1) : edgeOn(out) - near), most = Math.max(...rows.map(wide))
    if (!level && most > edgeOn(out) - near) { out = -out; rows = fill(middle - near); most = Math.max(...rows.map(wide)) }
    const x = level ? mx : mx + Math.max(near, Math.min(28, edgeOn(out) - most)) * out
    t.setAttribute('text-anchor', level ? 'middle' : out < 0 ? 'end' : 'start'); t.setAttribute('y', my + (level ? (ux > 0 ? 20 : -10 - (rows.length - 1) * 18) : 5 - (rows.length - 1) * 9)); t.textContent = ''
    rows.forEach((words, n) => { const r = make('tspan', { x, dy: n && 18 }); r.textContent = words; t.append(r) })
  }
}
const sized = new ResizeObserver(es => es.forEach(e => link(e.target))); linked.forEach(b => sized.observe(b))

// ---- Circles around what changed in a drawing, as on the pictures
const joined = rs => ({ l: Math.min(...rs.map(r => r.l)), t: Math.min(...rs.map(r => r.t)), r: Math.max(...rs.map(r => r.r)), b: Math.max(...rs.map(r => r.b)) })
const rectOf = e => { const { left: l, top: t, right: r, bottom: b } = e.getBoundingClientRect(); return { l, t, r, b } }
// A call and a branch are as wide as their drawing, so the circle goes around their words and labels, and a call's arrow.
const words = e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), out = [], r = document.createRange(); while (w.nextNode()) if (w.currentNode.data.trim()) { r.selectNodeContents(w.currentNode); out.push(rectOf(r)) } return [...out, ...$$('.tag', e).map(rectOf)] }
const grown = (r, x, y = x) => ({ l: r.l - x, t: r.t - y, r: r.r + x, b: r.b + y })
// Cells and rows keep theirs inside, so two that meet do not cross.
const around = e => e.matches('.call') ? grown(joined([...words(e), ...$$('i', e).map(i => grown(rectOf(i), 0, 4))]), 9, 6) : e.matches('.tree li') ? grown(joined(words(e)), 9, 6) : e.matches('text') ? grown(rectOf(e), 9, 5) : e.matches('.track') ? grown(rectOf(e), 10, -1) : e.matches('.graph li') ? grown(rectOf(e), 3, -1) : e.matches('td') ? grown(rectOf(e), -2) : grown(rectOf(e), 3)
const seen = e => shown(e) && (!e.children.length || [...e.children].some(c => c.checkVisibility({ opacityProperty: true })))
function circle(d) {
  $$(':scope>.circle', d).forEach(c => c.remove())
  const all = $$('[data-change]', d).filter(e => seen(e) && !e.parentElement.closest('[data-change]') && (e.textContent.trim() || $('svg', e)))
  const boxes = all.map(e => ({ ...around(e), in: e.closest('.two .card') || d, how: e.dataset.change })), near = (a, b) => Math.abs(a - b) < 3, beside = 5
  // Cells and rows that lie side by side share a circle, when they changed in the same way.
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]
    if (a.how === b.how && ((near(a.l, b.l) && near(a.r, b.r) && Math.max(a.t, b.t) - Math.min(a.b, b.b) < beside) || (near(a.t, b.t) && near(a.b, b.b) && Math.max(a.l, b.l) - Math.min(a.r, b.r) < beside))) { boxes[i] = { ...a, ...joined([a, b]) }; boxes.splice(j, 1); i = -1; break } }
  const o = rectOf(d)
  for (const b of boxes) {
    // As on the pictures: around nearly everything, a circle points at nothing.
    const h = rectOf(b.in); if ((b.r - b.l) * (b.b - b.t) > .75 * (h.r - h.l) * (h.b - h.t)) continue
    const c = document.createElement('i'); c.className = 'circle ' + b.how; c.style.cssText = `left:${b.l - o.l}px;top:${b.t - o.t}px;width:${b.r - b.l}px;height:${b.b - b.t}px`; d.append(c)
  }
}
const drawn = $$('.draw:not(.pair)'), resized = new ResizeObserver(es => es.forEach(e => circle(e.target)))
for (const d of drawn) { resized.observe(d); d.addEventListener('pointerenter', () => circle(d)) }

// ---- What the task is about opens when its title is pointed at. A finger and the keyboard press it.
for (const d of $$('.task details')) {
  let timer, how
  const open = v => { clearTimeout(timer); d.open = v }
  d.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); timer = setTimeout(open, 120, true) })
  d.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); timer = setTimeout(open, 250, false) })
  d.addEventListener('pointerdown', e => { how = e.pointerType })
  $('summary', d).addEventListener('click', e => { if (e.detail && how === 'mouse') { e.preventDefault(); open(true) } })
}

// ---- A picture, at its own size. Works with a trackpad, a mouse with a wheel, a Magic Mouse and touch.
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
// Its own size, or smaller when that leaves no room around it to press.
function fit(p) {
  const w = +p.getAttribute('width'), h = +p.getAttribute('height'), k = Math.min(1, Math.min(innerWidth * .92, innerWidth - 32) / w, Math.min(innerHeight * .8, innerHeight - 150) / h)
  img.style.width = w * k + 'px'; img.style.height = h * k + 'px'
}
function show(n) {
  const s = set[i = (n + set.length) % set.length], p = $('img', s), before = img.style.width + img.style.height
  img.src = p.currentSrc || p.src; img.alt = s.dataset.cap; fit(p); if (before !== img.style.width + img.style.height) { z = 1; x = y = 0 }
  $('.tools b', full).textContent = set.length > 3 ? s.dataset.cap : ''; $$('button', seg).forEach((b, m) => b.setAttribute('aria-pressed', m === i)); place()
}
// Grows out of the picture that was pressed, and goes back into it.
function fly(way) {
  const t = $('img', set[i]).getBoundingClientRect(), r = pan.getBoundingClientRect(), dark = ['rgb(0 0 0 / 0)', 'rgb(0 0 0 / .76)']
  const small = shown(set[i]) && t.width ? { transform: `translate(${t.left + t.width / 2 - r.left - r.width / 2}px,${t.top + t.height / 2 - r.top - r.height / 2}px) scale(${t.width / img.offsetWidth})` } : { opacity: 0 }
  const o = { duration: still.matches ? 0 : 240, easing: 'cubic-bezier(.2,.7,.2,1)', direction: way, fill: 'both' }
  full.animate({ backgroundColor: dark }, { ...o, fill: 'none' }); const a = img.animate([small, { transform: img.style.transform, opacity: 1 }], o)
  return a.finished.then(() => a.cancel())
}
let closing
function shut() { if (closing || !full.open) return; closing = true; full.classList.add('closing'); fly('reverse').then(() => { full.close(); full.classList.remove('closing'); closing = false }) }
function open(s) {
  set = $$('.shot', s.closest('.draw')); i = set.indexOf(s); z = 1; x = y = 0
  const few = set.length <= 3
  seg.replaceChildren(...(few ? set.map((e, m) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.to = m; b.textContent = e.dataset.cap; b.onclick = () => show(m); return b }) : [])); seg.hidden = !few
  $$('[data-step],.tools b', full).forEach(b => { b.hidden = few }); full.showModal(); show(i); fly('normal')
}
for (const s of $$('.shot')) s.onclick = () => { if (!s.closest('.held')) open(s) }
$$('[data-step]', full).forEach(b => { b.onclick = () => show(i + +b.dataset.step) }); $('[data-close]', full).onclick = shut
full.oncancel = e => { e.preventDefault(); shut() }
full.onkeydown = e => { const k = { ArrowLeft: () => show(i - 1), ArrowRight: () => show(i + 1), '+': () => smooth(1.5), '-': () => smooth(.67) }[e.key]; if (k) { e.preventDefault(); k() } }
addEventListener('resize', () => { if (full.open) show(i) })
// A press glides to the new size; a wheel, a pinch and a drag follow the hand at once.
const smooth = (...a) => { if (!still.matches) { img.style.transition = 'transform .25s'; setTimeout(() => { img.style.transition = '' }, 260) } zoom(...a) }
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
// While the reader marks a place for a comment, one finger or the mouse draws a box and does not move the picture.
const marking = () => root.classList.contains('marking')
const at = new Map(); let moved = 0, start
pan.onpointerdown = e => { if (e.button) return; if (!at.size) { moved = 0; start = [e.clientX, e.clientY] } at.set(e.pointerId, [e.clientX, e.clientY]) }
pan.onpointermove = e => {
  const was = at.get(e.pointerId); if (!was) return
  const other = [...at].find(([id]) => id !== e.pointerId)?.[1], now = [e.clientX, e.clientY]
  moved = Math.max(moved, Math.hypot(now[0] - start[0], now[1] - start[1]), other ? 99 : 0)
  if (moved > 5 && !pan.hasPointerCapture(e.pointerId)) pan.setPointerCapture(e.pointerId)
  if (other) { const d = p => Math.hypot(p[0] - other[0], p[1] - other[1]); zoom(d(now) / (d(was) || 1), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2); x += (now[0] - was[0]) / 2; y += (now[1] - was[1]) / 2 } else if (!marking()) { x += now[0] - was[0]; y += now[1] - was[1] }
  at.set(e.pointerId, now); place()
}
pan.onpointerup = pan.onpointercancel = e => {
  if (!at.delete(e.pointerId) || at.size) return
  const dx = e.clientX - start[0]; if (e.type === 'pointerup' && e.pointerType === 'touch' && !marking() && z === 1 && moved < 99 * 5 && Math.abs(dx) > 60 && moved !== 99) show(i + (dx < 0 ? 1 : -1))
}
pan.onclick = e => { if (moved > 5 || e.detail > 1) return; if (e.target === pan) shut(); else z > 1 ? smooth(1 / z) : smooth(2.5, e.clientX, e.clientY) }

// The picture for the chat has nothing to go to or to choose.
if (!root.classList.contains('still')) { go($('.view').id); compare(root.dataset.compare) }
