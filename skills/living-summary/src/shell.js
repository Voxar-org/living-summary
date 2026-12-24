// On the page: reads the entries, puts them together, draws them with the tool's own code, and starts the rest of the page. log, page and draw come before this in the same script.
const box = document.getElementById('shared'), say = words => { const p = document.createElement('p'); p.className = 'shared-says'; p.setAttribute('role', 'status'); p.textContent = words; box.replaceChildren(p) }
// How many entries one read asks for, and the most that the database gives. 1000 entries of 1.1 MB took 0.8 s this way and 1.7 s by 250 (claude.ai, 24 Dec 2026).
const PAGE = 1000
const spent = globalThis.sharedTimes = {}
// One document there is no entry: it only says that the summary was moved here (FIRST in shared.mjs).
const isEntry = d => !d?.first
async function everything(db) {
  const all = [], entries = db.collection('entries'); let last = ''
  for (;;) { const got = await (last ? entries.where('key', '>', last) : entries).orderBy('key').limit(PAGE).get(); all.push(...got.docs.map(d => d.data()).filter(isEntry)); if (got.docs.length < PAGE) return all; last = got.docs.at(-1).data().key; say(`Reading the summary: ${all.length} changes so far`) }
}
// An attachment that cannot be drawn, whatever is in it, takes nothing else with it.
function drawable(x, s) {
  const attachments = (Array.isArray(x.attachments) ? x.attachments : []).filter(a => { try { draw.draw(a); return true } catch (e) { console.warn(e); return false } }), broken = (x.attachments || []).length - attachments.length
  const turns = x.turns.filter(t => s.turns.some(o => o.id === t)); return { ...x, attachments, turns: turns.length ? turns : [s.turns.at(-1).id], ...(broken && { broken }) }
}
function clean(s) { const f = x => ({ ...drawable(x, s), ...(x.was && { was: x.was.map(v => drawable(v, s)) }) }); return { ...s, parts: s.parts.map(f), issues: s.issues.map(f), ...(s.removed && { removed: s.removed.map(f) }) } }
const shows = { title: 'title', text: 'text', attachments: 'pictures and drawings', kind: 'kind', tags: 'features', gone: '' }
const el = (tag, words, kids = []) => { const e = document.createElement(tag); if (words) e.textContent = words; e.append(...kids); return e }
// What two sessions said at the same time, folded, under what stands.
function note(host, x) {
  if (x.broken) host.append(Object.assign(el('p', `${x.broken === 1 ? 'One attachment' : x.broken + ' attachments'} here cannot be shown.`), { className: 'shared-note' }))
  if (!x.clash) return
  const d = el('details', '', [el('summary', x.clash.length === 1 ? 'Changed by two sessions at once' : `Changed by several sessions at once, in ${x.clash.length} places`)]); d.className = 'shared-note'
  for (const c of x.clash) {
    if (c.field === 'gone') { d.append(el('p', `It was removed in “${c.in}”, while another session changed it. It was kept.`)); continue }
    d.append(el('p', `${c.in ? `In “${c.in}”` : 'In another session'} it had another ${shows[c.field] || c.field}${typeof c.value === 'string' ? ':' : '.'}`)); if (typeof c.value === 'string') d.append(el('blockquote', c.value))
    if (c.field === 'attachments' && Array.isArray(c.value)) { const t = document.createElement('template'); t.innerHTML = c.value.map(a => { try { return draw.draw(a) } catch { return '' } }).join(''); d.append(t.content) }
  }
  host.append(d)
}
// From which turn on it is new to the reader. For somebody who never looked everything is, and then only the last ones are marked as new: an outline around everything says nothing, and takes long to draw.
const NEW = 12
// A picture is an upload, or one of the artifact's own files, from before the summary was in its database.
const whereIs = (state, name) => { const p = Object.hasOwn(state.pictures, name) && state.pictures[name]; return !p ? null : p.asset ? '/_blob/' + p.asset : p.filed ? 'img/' + name : null }
function put(state, was) {
  const s = clean(state.summary), ids = s.turns.map(t => t.id), at = was && ids.includes(was.turn) ? (was.turn === ids.at(-1) ? was.before : was.turn) : null; s.seen = at || (ids.length > 2 * NEW ? ids.at(-1 - NEW) : undefined); const t = document.createElement('template'); t.innerHTML = page.summary(s, state.choices, {})
  for (const x of s.parts) { const e = t.content.querySelector(`[data-part="${CSS.escape(x.id)}"]`); if (e) note(e, x) }
  for (const x of s.issues) { const e = t.content.querySelector(`[data-about="${CSS.escape(x.id)}"]`); if (e) note(e.querySelector('div') || e, x) }
  // The lines of a drawing are drawn later, by code that takes them as they are.
  for (const b of t.content.querySelectorAll('[data-links]')) b.dataset.links = JSON.stringify([JSON.parse(b.dataset.links)].flat().filter(k => k && ['from', 'to'].every(f => typeof k[f] === 'string')).map(({ from, to, text, change }) => ({ from, to, text: typeof text === 'string' ? text : '', ...(['new', 'gone', 'changed'].includes(change) && { change }) })))
  // While it is still in the template nothing is loaded. A picture is one of this artifact's own, or drawn in the data itself.
  for (const i of t.content.querySelectorAll('img')) { const from = i.getAttribute('src') || ''; if (from.startsWith('data:image/')) continue; const name = from.slice(4), at = from.startsWith('img/') && whereIs(state, name); if (at) { i.dataset.file = name; i.setAttribute('src', at) } else { i.removeAttribute('src'); i.alt = 'This picture is not here yet' } }
  for (const i of t.content.querySelectorAll('source')) { const at = whereIs(state, (i.getAttribute('srcset') || '').slice(4)); at ? i.srcset = at : i.remove() }
  box.replaceWith(t.content)
}
// Says that there is more, and lets the reader take it when it suits them: what they are writing is not thrown away.
function watch(db, known) {
  const bar = el('button', ''); bar.type = 'button'; bar.className = 'shared-more'; bar.hidden = true; bar.onclick = () => location.reload(); document.body.append(bar)
  const more = new Set(); db.collection('entries').orderBy('at', 'desc').limit(50).onSnapshot(q => { if (q.metadata.fromCache) return; for (const d of q.docs) if (!known.has(d.id) && isEntry(d.data())) more.add(d.id); bar.style.top = document.querySelector('.task').getBoundingClientRect().bottom + 10 + 'px'; bar.hidden = !more.size; bar.textContent = more.size === 1 ? 'A session added something. Show it' : `Sessions added ${more.size} times. Show it` }, e => console.warn(e))
}
;(async () => {
  say('Reading the summary'); const slow = setTimeout(say, 10000, 'The summary cannot be reached yet. Still trying.')
  try {
    let was; const db = await globalThis.claude?.use?.('db'); if (!db) return say('This page reads its summary from its artifact on claude.ai, and cannot reach it from here.')
    const a = performance.now(), looked = db.collection('seen').get().catch(() => null), list = await everything(db), b = performance.now(), state = log.fold(list), c = performance.now()
    if (!state.summary.turns.length) return say('Nothing has been added to this summary yet.')
    const got = await looked; was = got?.docs.find(d => d.id === state.summary.id)?.data(); put(state, was); const d = performance.now(); globalThis.begin(); Object.assign(spent, { entries: list.length, read: b - a, fold: c - b, draw: d - c, begin: performance.now() - d, bad: state.bad, missing: state.missing })
    watch(db, new Set(list.map(e => e.key)))
  } catch (e) { console.error(e); say(`The summary could not be shown: ${e.message || e.code}`) } finally { clearTimeout(slow) }
})()
