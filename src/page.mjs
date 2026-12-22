import fs from 'node:fs'
import { esc } from './html.mjs'
import { drawings, draw, css } from './drawings/index.mjs'
const file = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
export const kinds = { new: 'New feature', changed: 'Changed', removed: 'Removed', now: 'How it works now', tested: 'Tested', left: 'Not done' }
const colours = ['#7a3cff', '#d96b00', '#0089b8', '#c2179a', '#5d7a00', '#b0443c']

function part(p, s) {
  const say = `"${p.title}" in "${s.title}"`
  if (!kinds[p.kind]) throw new Error(`${say} has the kind "${p.kind}". There are: ${Object.keys(kinds).join(', ')}`)
  for (const t of p.turns) if (!s.turns.some(x => x.id === t)) throw new Error(`${say}: there is no turn "${t}"`)
  return `<section class="part" data-t="${esc(p.turns.join(' '))}"><h2>${esc(p.title)}<em class="kind ${p.kind}">${kinds[p.kind]}</em></h2>${p.text ? `<p>${esc(p.text)}</p>` : ''}${(p.draw || []).map(draw).join('\n')}</section>`
}
function summary(s) {
  const seen = s.turns.findIndex(t => t.id === s.seen) + 1
  const button = (t, i) => `<li><button type="button" data-turn="${esc(t.id)}" data-name="${esc(t.name)}" aria-pressed="false" style="--c:${colours[i % colours.length]}"><i></i><span>${esc(t.name)}<small></small></span></button></li>`
  const turns = s.turns.map(button), group = (id, name, list) => `<button type="button" class="group" data-group="${id}"${list.length ? '' : ' hidden'}>${name}</button><ul data-list="${id}">${list.reverse().join('')}</ul>`
  return `<article class="view" id="${esc(s.id)}"><header class="task"><details><summary><h1>${esc(s.title)}</h1></summary><dl>${Object.entries(s.details || {}).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${[v].flat().map(x => `<p>${esc(x)}</p>`).join('')}</dd>`).join('')}</dl></details></header>
<div class="body"><nav class="rail" aria-label="Turns">${group('new', 'New since you looked', turns.slice(seen))}${group('old', 'Earlier', turns.slice(0, seen))}</nav><main>${s.parts.map(p => part(p, s)).join('\n')}</main></div></article>`
}
const gallery = () => `<article class="view" id="drawings"><header class="task"><details><summary><h1>Which drawing to use when</h1></summary><dl><dt>To add one</dt><dd><p>Put a file in src/drawings. It is found by itself, and comes up here.</p></dd></dl></details></header>
<div class="body"><main>${Object.values(drawings).map(d => `<section class="part"><h2>${esc(d.title)}</h2><ul class="when">${d.when.map(w => `<li>${esc(w)}</li>`).join('')}</ul>${draw(d.example)}</section>`).join('\n')}</main></div></article>`

// summaries: one for each task. drawings: also a page with every drawing. replay: a button that plays the turns, to try the page.
export function page({ summaries, drawings: all = false, replay = false, title = summaries[0].title, about = '' }) {
  const views = [...summaries.map(s => [s.id, s.short || s.title, summary(s)]), ...(all ? [['drawings', 'All drawings', gallery()]] : [])]
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>${about ? `<meta name="claude:search" content="${esc(about)}">` : ''}
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${file('page.css')}${css}</style></head><body>
${views.length > 1 || replay ? `<div class="top">${views.map(([id, name]) => `<button type="button" data-go="${esc(id)}">${esc(name)}</button>`).join('')}${replay ? '<button type="button" data-replay>Replay the turns</button>' : ''}</div>` : ''}
${views.map(v => v[2]).join('\n')}
<svg id="lines" aria-hidden="true"></svg>
<dialog id="full" aria-label="Picture at full size"><div class="tools"><button type="button" data-step="-1" aria-label="Previous">‹</button><div class="seg"></div><b></b><button type="button" data-step="1" aria-label="Next">›</button><span></span><button type="button" data-zoom="0.67" aria-label="Zoom out">−</button><button type="button" data-zoom="1.5" aria-label="Zoom in">+</button><button type="button" data-close>Close</button></div><div class="pan"><img alt="" draggable="false"></div></dialog>
<script>{${file('client.js')}}</script></body></html>`
}
