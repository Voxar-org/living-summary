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
import { features, isPlace, places, says as label, tagsOf } from './features.mjs'
import { versions } from './history.mjs'
const file = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
export const kinds = { new: 'New feature', changed: 'Changed', removed: 'Removed', now: 'How it works now', tested: 'Tested' }
// Of the same strength, and none near the green of what is new or the red of what is wrong.
// Away from the green, red and yellow that say what changed.
const colours = [['.16', 295], ['.15', 60],  ['.17', 350], ['.13', 250], ['0', 0]].map(([c, h]) => `light-dark(oklch(.64 ${c} ${h}),oklch(.78 ${c} ${h}))`)

const compare = '<select class="compare" aria-label="How to compare before and now" title="Or hold a key over a picture: Shift looks through it, Alt divides it, Ctrl shows the difference"><option value="side">Side by side</option><option value="diff">Difference</option><option value="peek">Look through</option><option value="slider">Slider</option></select>'

// What is chosen for a whole summary: one feature, a range of its turns, and how before and now are compared. The first two only where there is something to choose from.
const look = s => {
  // groups: { <heading>: [[value, words], ...] }
  const turns = s?.turns || [], tags = l => l.map(([n]) => [n, label(n)]), list = (kind, says, first, groups) => { const l = Object.entries(groups).filter(([, l]) => l.length); return l.length ? `<select class="${kind}" aria-label="${says}" title="${says}"><option value="">${first}</option>${l.map(([under, l]) => `<optgroup label="${under}">${l.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select>` : '' }
  return `<div class="look">${s ? list('only', 'Which feature to show', 'All features', { 'Only the feature': tags(features(s)), 'Only in': tags(places(s)) }) : ''}${turns.length > 1 ? `<button type="button" class="history" aria-expanded="false" aria-controls="range-${esc(s.id)}">All ${called(s)}</button>` : ''}${!s?.collected || s.parts.flatMap(p => [p, ...(p.was || [])]).some(p => p.attachments?.some(a => a.type === 'pair')) ? compare : compare.replace('<select', '<select hidden')}</div>`
}
const called = s => s.collected ? 'sessions' : 'turns'
// The range of turns: a line with a place for each, and a handle before the first one and after the last one. client.js does the rest.
const range = s => { const n = s.turns.length; if (n < 2) return ''
  const end = (which, name) => `<div data-end="${which}"><small>${name}</small><b></b><small></small><span><button type="button" data-by="-1" aria-label="${name}: one earlier">‹</button><button type="button" data-by="1" aria-label="${name}: one later">›</button></span></div>`, handle = (which, name, at) => `<input type="range" data-handle="${which}" min="0" max="${n}" value="${at}" aria-label="${name}">`
  return `<div class="range" id="range-${esc(s.id)}" role="group" aria-label="Which ${called(s)} to show" hidden><div class="ready"><button type="button" data-range="new">New since you looked</button><button type="button" data-range="all">All ${called(s)}</button></div><div class="slide">${handle('from', 'First', 0)}${handle('to', 'Last', n)}</div><div class="ends">${end('from', 'From')}${end('to', 'To')}</div><p></p></div>` }
const hops = '<div class="hops" role="group" aria-label="Go down the page">' + [['updated', 'u'], ['new', 'n']].map(([k, key]) => `<button type="button" data-hop="${k}" aria-keyshortcuts="${key}" title="Or press ${key.toUpperCase()}. With Shift, the one before">Next ${k} <b></b></button>`).join('') + '</div>'
// What the page has to know to show one feature, or an earlier turn. Turns are their numbers in the order they happened.
const tied = x => x.tags ? ` data-tags="${esc(JSON.stringify(x.tags))}"` : ''
const spans = ({ v, from, until, known }) => ` data-from="${from}"${until === undefined ? '' : ` data-until="${until}"`}${known > from ? ` data-known="${known}"` : ''}${v.old ? ` data-was="${esc(v.id || '')}"` : ''}`
// A part in all its versions: the one that stands now, and those that are only shown when the page is as it was.
const whole = (p, s) => { for (const t of p.turns) if (!s.turns.some(x => x.id === t)) throw new Error(`"${p.title}" in "${s.title}": there is no turn "${t}"`); return s.turns.length < 2 ? (p.gone ? '' : part(p, s)) : versions(s, p).reverse().map(x => part(x.v, s, spans(x))).join('\n') }
// In a project: where it is, what else it belongs to, and the session that it comes from. That one has the whole story, and is where it can be commented on.
// Only to a website, or to a page of the local server. An address may come from a file that somebody else made.
const goes = to => typeof to === 'string' && /^(https:\/\/|\/(projects\/)?[a-z0-9-]+\/$)/.test(to)
const linkTo = t => { const to = [t.href, t.artifact].find(Boolean); return goes(to) ? `<a href="${esc(to)}">${esc(t.name)}</a>` : esc(t.name) }
const origin = (x, s) => { const where = (x.tags || []).filter(isPlace), also = (x.tags || []).filter(t => !isPlace(t)).slice(1); return `<p class="origin">${where.length ? `<b>${esc(where.map(label).join(', '))}</b>` : ''}${also.length ? `<span>Also ${esc(also.join(', '))}</span>` : ''}<span>From ${linkTo(s.turns.find(t => t.id === x.session))}</span></p>` }
function part(p, s, more = '') {
  const say = `"${p.title}" in "${s.title}"`
  if (!kinds[p.kind]) throw new Error(`${say} has the kind "${p.kind}". There are: ${Object.keys(kinds).join(', ')}`)
  return `<section class="part${p.old ? ' off' : ''}"${p.id && !p.old ? ` data-part="${esc(p.id)}"` : ''}${more}${tied(p)} data-t="${esc(p.turns.join(' '))}"><h2>${esc(p.title)}<em class="kind ${p.kind}">${kinds[p.kind]}</em></h2>${p.text ? `<p>${esc(p.text)}</p>` : ''}${more.includes(' data-known=') ? '<p class="unknown">How it was then is not known. This is how it was later.</p>' : ''}${p.session ? origin(p, s) : ''}${(p.attachments || []).map(draw).join('\n')}</section>`
}
// What changed comes first, and where it was tested after it.
const inOrder = parts => [...parts.filter(p => p.kind !== 'tested'), ...parts.filter(p => p.kind === 'tested')]
// What is in the page of a session.
const story = (s, choices, comments) => `${inOrder([...s.parts, ...(s.removed || [])]).map(p => whole(p, s)).join('\n')}${issues(s, choices)}${talk(s, comments)}`
// A project is by feature, in the order that they came. Each part stands once, under the first feature that it was given.
const homeOf = x => (x.tags || []).find(t => !isPlace(t)) || ''
function collected(s) {
  const homes = [...new Set([...features(s).map(([n]) => n), ''])], nth = t => s.turns.findIndex(x => x.id === t)
  const left = s.left?.length ? `<section class="part issues left" data-t="${esc([...new Set(s.left.map(i => i.session))].join(' '))}"><h2>Left to do</h2><p>What the sessions found and left. It is decided in the summary of the session.</p><ul class="card">${s.left.map(i => `<li class="issue"${tied(i)} data-from="${nth(i.session)}" data-t="${esc(i.session)}"><span class="stand">${shape('nil')}</span><div><b>${esc(i.title)}</b>${i.text ? `<p>${esc(i.text)}</p>` : ''}${origin(i, s)}</div><span class="chosen">${esc(i.choice)}</span></li>`).join('')}</ul></section>` : ''
  return homes.map(h => [h, inOrder(s.parts.filter(p => homeOf(p) === h))]).filter(([, l]) => l.length).map(([h, l]) => `<div class="feature"><h2>${esc(h || (homes.length > 1 ? 'Everything else' : 'What was done'))}</h2>${l.map(p => whole(p, s)).join('\n')}</div>`).join('\n') + left
}
export function summary(s, choices, comments) {
  const fresh = since(s.turns, s.seen), added = asAdded(s.turns), when = t => t.at ? ` title="${esc(new Date(t.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}"` : ''
  const byFeature = t => JSON.stringify(Object.fromEntries(tagsOf(s).map(([n, l]) => [n, changes({ parts: l.filter(x => s.parts.includes(x)) }, t.id), l.some(x => !s.parts.includes(x) && (x.turns.includes(t.id) || x.fixed === t.id))]).filter(([, n, left]) => n || left).map(([k, n]) => [k, counted(n)])))
  const button = (t, i) => `<li><button type="button" data-turn="${esc(t.id)}" data-name="${esc(t.name)}" data-nth="${i}" data-added="${added.indexOf(t)}"${when(t)} aria-pressed="false" style="--c:${colours[i % colours.length]}"><i></i><span>${esc(t.name)}<small data-every="${counted(changes(s, t.id))}" data-by="${esc(byFeature(t))}" data-all="${counted(changes(s, t.id))}">${counted(changes(s, t.id))}</small></span></button></li>`
  const turns = isNew => s.turns.map(button).filter((_, i) => fresh.includes(s.turns[i]) === isNew), group = (id, name, list) => `<button type="button" class="group" data-group="${id}"${list.length ? '' : ' hidden'}>${name}</button><ul data-list="${id}">${list.reverse().join('')}</ul>`
  return `<article class="view" id="${esc(s.id)}"${s.collected ? ' data-project' : ` data-seen="${esc(s.seen || '')}"`}><header class="task"><details><summary><h1>${esc(s.title)}</h1></summary><dl>${Object.entries(s.details || {}).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${[v].flat().map(x => `<p>${esc(x)}</p>`).join('')}</dd>`).join('')}${s.collected ? `<dt>Sessions</dt><dd>${s.turns.map(t => `<p>${linkTo(t)}</p>`).join('')}</dd>` : ''}${s.within?.href ? `<dt>Project</dt><dd><p>${linkTo(s.within)}</p></dd>` : ''}</dl></details>${look(s)}${hops}${range(s)}</header>
<div class="body"><nav class="rail" aria-label="${s.collected ? 'Sessions' : 'Turns'}">${group('new', 'New since you looked', s.collected ? [] : turns(true))}${group('old', s.collected ? 'Sessions' : 'Earlier', s.collected ? s.turns.map(button) : turns(false))}</nav><main>${s.collected ? collected(s) : story(s, choices, comments)}</main></div></article>`
}
const examples = () => `<article class="view" id="attachments"><header class="task"><details><summary><h1>Which attachment to use when</h1></summary><dl><dt>To add one</dt><dd><p>Put a file in src/attachments. It is found by itself, and comes up here.</p></dd></dl></details>${look()}</header>
<div class="body"><main>${Object.values(attachments).map(d => `<section class="part"><h2>${esc(d.title)}</h2><ul class="when">${d.when.map(w => `<li>${esc(w)}</li>`).join('')}</ul>${draw(d.example)}</section>`).join('\n')}</main></div></article>`

// What is new to the reader (fresh: the turns it is about, when not all that are new), for a picture in the chat: no list of turns, and nothing to press. still.js makes it fit.
function still(s, choices) {
  const fresh = s.fresh || since(s.turns, s.seen).map(t => t.id), isNew = p => p.turns.some(t => fresh.includes(t)), { answer, decide } = sorted(s, choices), left = [[answer, 'To answer', 'questions to answer'], [decide, 'To decide', 'issues to decide']].filter(([l]) => l.length), parts = inOrder(s.parts.filter(isNew))
  return `<article class="view" id="${esc(s.id)}"><div class="body"><main><h1>${esc(s.title)}</h1>${parts.map(p => part(p, s)).join('\n')}<div class="rest"${left.length ? '' : ' hidden'}><ul>${parts.map(p => `<li data-part-line hidden>${esc(p.title)}<em class="kind ${p.kind}">${kinds[p.kind]}</em></li>`).join('')}<li class="more" hidden></li>${left.map(([l, one, many]) => `<li>${shape('nil')}${l.length === 1 ? `${one}: ${esc(l[0].title)}` : `${l.length} ${many}`}</li>`).join('')}</ul></div></main></div></article>`
}
// summaries: one for each task. project: instead of them, what all sessions have done (project.mjs). choices: what the reader chose for the issues. comments: what they wrote. gallery: also a page with every kind of attachment. replay: a button that plays the turns, to try the page. site: a copy for a website, with its apps beside it. after: a script for a page that draws its summary itself, from what it reads, and then calls begin() (shell.mjs).
export function page({ project, summaries = [{ ...project, collected: true }], gallery: all = false, replay = false, title = summaries[0]?.title, about = '', choices = {}, comments = {}, picture = false, site = false, after = '' }) {
  const views = [...summaries.map(s => [s.id, s.short || s.title, (picture ? still : summary)(s, choices, comments)]), ...(all ? [['attachments', 'All attachments', examples()]] : [])]
  return `<!DOCTYPE html><html lang="en"${picture ? ' class="still"' : ''}${site ? ' data-site' : ''}><head><meta charset="utf-8"><title>${esc(title)}</title>${about ? `<meta name="claude:search" content="${esc(about)}">` : ''}
<script>/* Before anything is drawn, so that nothing glides as the page opens. A page may not be allowed to keep anything. */try{const s=localStorage,own=${replay ? 'null' : `JSON.parse(s.getItem(${JSON.stringify('living-summary.' + (summaries[0]?.id || '')).replaceAll('<', '\\u003c')}))`};document.documentElement.dataset.compare=own?.compare||s.getItem('compare')||'side'}catch{}</script>
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600&display=swap"><style>${file('page.css')}${css}${issuesCss}${file('comments.css')}</style></head><body>
${views.length > 1 || replay ? `<div class="top">${views.map(([id, name]) => `<button type="button" data-go="${esc(id)}">${esc(name)}</button>`).join('')}${replay ? '<button type="button" data-replay>Replay the turns</button>' : ''}</div>` : ''}
${after ? '<div id="shared"></div>' : views.map(v => v[2]).join('\n')}
<svg id="lines" aria-hidden="true"></svg>
<dialog id="full" aria-label="Picture"><div class="pan"><img alt="" draggable="false"></div><button type="button" data-close>Close</button><div class="tools"><button type="button" data-step="-1" aria-label="Previous">‹</button><b></b><button type="button" data-step="1" aria-label="Next">›</button><div class="seg"></div></div></dialog>
${picture ? '' : kit}
${after}<script>'use strict';/* A name used twice is an error. */${after ? 'globalThis.begin = () => ' : ''}{${file('client.js')}
${file('live.js')}
${picture ? file('still.js') : file('lens.js') + file('comments.js')}}</script></body></html>`
}
