import fs from 'node:fs'
import { esc, shape } from './html.mjs'
// How many things in a part a turn changed: details that name the turn, else what is attached to the part, else the part.
const named = (x, t) => { if (!x || typeof x !== 'object') return 0; const inner = Object.values(x).reduce((n, v) => n + named(v, t), 0); return inner || (Array.isArray(x.turns) && x.turns.includes(t) ? 1 : 0) }
const changes = (s, t) => s.parts.filter(p => p.turns.includes(t)).reduce((n, p) => n + (named(p.attachments, t) || p.attachments?.length || 1), 0)
const counted = n => `${n} ${n === 1 ? 'change' : 'changes'}`
import { attachments, draw, css } from './attachments/index.mjs'
import { issues, sorted, css as issuesCss } from './issues.mjs'
import { kit, talk } from './comments.mjs'
import { asAdded, since } from './turns.mjs'
import { features } from './features.mjs'
import { versions } from './history.mjs'
const file = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
export const kinds = { new: 'New feature', changed: 'Changed', removed: 'Removed', now: 'How it works now', tested: 'Tested' }
// Of the same strength, and none near the green of what is new or the red of what is wrong.
// Away from the green, red and yellow that say what changed.
const colours = [['.16', 295], ['.15', 60],  ['.17', 350], ['.13', 250], ['0', 0]].map(([c, h]) => `light-dark(oklch(.64 ${c} ${h}),oklch(.78 ${c} ${h}))`)

const compare = '<select class="compare" aria-label="How to compare before and now" title="Or hold a key over a picture: Shift looks through it, Alt divides it, Ctrl shows the difference"><option value="side">Side by side</option><option value="diff">Difference</option><option value="peek">Look through</option><option value="slider">Slider</option></select>'

// What is chosen for a whole summary: one feature, the turn after which it is shown, and how before and now are compared. The first two only where there is something to choose from.
const look = s => {
  const all = s ? features(s) : [], turns = s?.turns || [], list = (kind, says, first, under, l) => l.length ? `<select class="${kind}" aria-label="${says}" title="${says}"><option value="">${first}</option><optgroup label="${under}">${l.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</optgroup></select>` : ''
  return `<div class="look">${list('only', 'Which feature to show', 'All features', 'Only', all.map(([n, l]) => [n, `${n} (${l.length})`]))}${list('after', 'The page as it was after a turn', 'As it is now', 'As it was after', turns.slice(0, -1).reverse().map(t => [t.id, t.name]))}${compare}</div>`
}
// What the page has to know to show one feature, or an earlier turn. Turns are their numbers in the order they happened.
const tied = x => x.tags ? ` data-tags="${esc(JSON.stringify(x.tags))}"` : ''
const spans = ({ v, from, until, known }) => ` data-from="${from}"${until === undefined ? '' : ` data-until="${until}"`}${known > from ? ` data-known="${known}"` : ''}${v.old ? ` data-was="${esc(v.id || '')}"` : ''}`
// A part in all its versions: the one that stands now, and those that are only shown when the page is as it was.
const whole = (p, s) => { for (const t of p.turns) if (!s.turns.some(x => x.id === t)) throw new Error(`"${p.title}" in "${s.title}": there is no turn "${t}"`); return s.turns.length < 2 ? (p.gone ? '' : part(p, s)) : versions(s, p).reverse().map(x => part(x.v, s, spans(x))).join('\n') }
function part(p, s, more = '') {
  const say = `"${p.title}" in "${s.title}"`
  if (!kinds[p.kind]) throw new Error(`${say} has the kind "${p.kind}". There are: ${Object.keys(kinds).join(', ')}`)
  return `<section class="part${p.old ? ' off' : ''}"${p.id && !p.old ? ` data-part="${esc(p.id)}"` : ''}${more}${tied(p)} data-t="${esc(p.turns.join(' '))}"><h2>${esc(p.title)}<em class="kind ${p.kind}">${kinds[p.kind]}</em></h2>${p.text ? `<p>${esc(p.text)}</p>` : ''}${more.includes(' data-known=') ? '<p class="unknown">How it was then is not known. This is how it was later.</p>' : ''}${(p.attachments || []).map(draw).join('\n')}</section>`
}
// What changed comes first, and where it was tested after it.
const inOrder = parts => [...parts.filter(p => p.kind !== 'tested'), ...parts.filter(p => p.kind === 'tested')]
function summary(s, choices, comments) {
  const fresh = since(s.turns, s.seen), added = asAdded(s.turns), when = t => t.at ? ` title="${esc(new Date(t.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}"` : ''
  const byFeature = t => JSON.stringify(Object.fromEntries(features(s).map(([n, l]) => [n, changes({ parts: l.filter(x => s.parts.includes(x)) }, t.id) + l.filter(x => !s.parts.includes(x) && (x.turns.includes(t.id) || x.fixed === t.id)).length]).filter(([, n]) => n).map(([k, n]) => [k, counted(n)])))
  const button = (t, i) => `<li><button type="button" data-turn="${esc(t.id)}" data-name="${esc(t.name)}" data-nth="${i}" data-added="${added.indexOf(t)}"${when(t)} aria-pressed="false" style="--c:${colours[i % colours.length]}"><i></i><span>${esc(t.name)}<small data-every="${counted(changes(s, t.id))}" data-by="${esc(byFeature(t))}" data-all="${counted(changes(s, t.id))}">${counted(changes(s, t.id))}</small></span></button></li>`
  const turns = isNew => s.turns.map(button).filter((_, i) => fresh.includes(s.turns[i]) === isNew), group = (id, name, list) => `<button type="button" class="group" data-group="${id}"${list.length ? '' : ' hidden'}>${name}</button><ul data-list="${id}">${list.reverse().join('')}</ul>`
  return `<article class="view" id="${esc(s.id)}" data-seen="${esc(s.seen || '')}"><header class="task"><details><summary><h1>${esc(s.title)}</h1></summary><dl>${Object.entries(s.details || {}).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${[v].flat().map(x => `<p>${esc(x)}</p>`).join('')}</dd>`).join('')}</dl></details>${look(s)}</header>
<div class="body"><nav class="rail" aria-label="Turns">${group('new', 'New since you looked', turns(true))}${group('old', 'Earlier', turns(false))}</nav><main>${inOrder([...s.parts, ...(s.removed || [])]).map(p => whole(p, s)).join('\n')}${issues(s, choices)}${talk(s, comments)}</main></div></article>`
}
const examples = () => `<article class="view" id="attachments"><header class="task"><details><summary><h1>Which attachment to use when</h1></summary><dl><dt>To add one</dt><dd><p>Put a file in src/attachments. It is found by itself, and comes up here.</p></dd></dl></details>${look()}</header>
<div class="body"><main>${Object.values(attachments).map(d => `<section class="part"><h2>${esc(d.title)}</h2><ul class="when">${d.when.map(w => `<li>${esc(w)}</li>`).join('')}</ul>${draw(d.example)}</section>`).join('\n')}</main></div></article>`

// What is new to the reader, for a picture in the chat: no list of turns, and nothing to press. still.js makes it fit.
function still(s, choices) {
  const fresh = since(s.turns, s.seen).map(t => t.id), isNew = p => p.turns.some(t => fresh.includes(t)), { answer, decide } = sorted(s, choices), left = [[answer, 'To answer', 'questions to answer'], [decide, 'To decide', 'issues to decide']].filter(([l]) => l.length), parts = inOrder(s.parts.filter(isNew))
  return `<article class="view" id="${esc(s.id)}"><div class="body"><main><h1>${esc(s.title)}</h1>${parts.map(p => part(p, s)).join('\n')}<div class="rest"${left.length ? '' : ' hidden'}><ul>${parts.map(p => `<li data-part-line hidden>${esc(p.title)}<em class="kind ${p.kind}">${kinds[p.kind]}</em></li>`).join('')}<li class="more" hidden></li>${left.map(([l, one, many]) => `<li>${shape('nil')}${l.length === 1 ? `${one}: ${esc(l[0].title)}` : `${l.length} ${many}`}</li>`).join('')}</ul></div></main></div></article>`
}
// summaries: one for each task. choices: what the reader chose for the issues. comments: what they wrote. gallery: also a page with every kind of attachment. replay: a button that plays the turns, to try the page.
export function page({ summaries, gallery: all = false, replay = false, title = summaries[0]?.title, about = '', choices = {}, comments = {}, picture = false }) {
  const views = [...summaries.map(s => [s.id, s.short || s.title, (picture ? still : summary)(s, choices, comments)]), ...(all ? [['attachments', 'All attachments', examples()]] : [])]
  return `<!DOCTYPE html><html lang="en"${picture ? ' class="still"' : ''}><head><meta charset="utf-8"><title>${esc(title)}</title>${about ? `<meta name="claude:search" content="${esc(about)}">` : ''}
<script>/* Before anything is drawn, so that nothing glides as the page opens. A page may not be allowed to keep anything. */try{const s=localStorage,own=${replay ? 'null' : `JSON.parse(s.getItem(${JSON.stringify('living-summary.' + (summaries[0]?.id || '')).replaceAll('<', '\\u003c')}))`};document.documentElement.dataset.compare=own?.compare||s.getItem('compare')||'side'}catch{}</script>
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600&display=swap"><style>${file('page.css')}${css}${issuesCss}${file('comments.css')}</style></head><body>
${views.length > 1 || replay ? `<div class="top">${views.map(([id, name]) => `<button type="button" data-go="${esc(id)}">${esc(name)}</button>`).join('')}${replay ? '<button type="button" data-replay>Replay the turns</button>' : ''}</div>` : ''}
${views.map(v => v[2]).join('\n')}
<svg id="lines" aria-hidden="true"></svg>
<dialog id="full" aria-label="Picture"><div class="pan"><img alt="" draggable="false"></div><button type="button" data-close>Close</button><div class="tools"><button type="button" data-step="-1" aria-label="Previous">‹</button><b></b><button type="button" data-step="1" aria-label="Next">›</button><div class="seg"></div></div></dialog>
${picture ? '' : kit}
<script>'use strict';/* A name used twice is an error. */{${file('client.js')}
${file('live.js')}
${picture ? file('still.js') : file('lens.js') + file('comments.js')}}</script></body></html>`
}
