// The manual: how each feature is used now, made of the steps ("howto") in one summary. Nothing of how it came to be is in it: no history, no issues, and no tests.
// When steps were last known to be right: the turn they were written in, or one in which somebody looked at them again (checked, on the howto: a turn). A feature that changed in a later turn makes them doubtful. Within one turn nobody can know which came first, so that says nothing.
import fs from 'node:fs'
import { esc } from './html.mjs'
import { attachments, draw } from './attachments/index.mjs'
import { features, isPlace } from './features.mjs'
import { madeOf } from './history.mjs'
import { steps as same } from './steps.mjs'
const nth = (s, t) => s.turns.findIndex(x => x.id === t), named = p => (p.tags || []).filter(t => !isPlace(t)), howtos = p => (p.attachments || []).filter(d => d.type === 'howto')
// Agents write this first in the text of what may still be dropped (shared.md). A manual tells only what is there.
const landed = p => !/^\s*not in the project yet\b/i.test(p.text || '')
const taught = s => s.parts.filter(has)
// The first turn from which on the part had these steps, through all versions of it since. here: for what the part itself says, where the turn that it came into the project in is no change to it.
function written(s, p, d, here) { let from = nth(s, madeOf(s, p)); for (const v of [...(p.was || [])].reverse()) { if ((here && !landed(v)) || !howtos(v).some(o => same(o) === same(d))) break; from = nth(s, v.made) } return Math.max(from, nth(s, d.checked)) }
// The turn that changed the feature last, by what this part says of it, or -1. Where it was tested is no change to it, and nor is a first word on how it works.
const changedIn = (s, p) => !landed(p) || p.kind === 'tested' ? -1 : p.gone ? nth(s, p.gone) : p.kind === 'now' && !p.was?.length ? -1 : nth(s, madeOf(s, p))
// The parts whose steps may be out of date, each with what changed since: [{ part, since: [part] }]. In a summary without features, all of it is one.
export function doubtful(s) {
  const one = !features(s).length, all = [...s.parts, ...(s.removed || [])]
  return taught(s).map(part => { const known = here => Math.min(...howtos(part).map(d => written(s, part, d, here))); return { part, since: all.filter(q => (q === part || one || named(q).some(t => named(part).includes(t))) && changedIn(s, q) > known(q === part)) } }).filter(x => x.since.length)
}
// The features that something was done on, and that no steps are about.
export const untaught = s => features(s).filter(([, l]) => l.some(x => s.parts.includes(x) && landed(x) && x.kind !== 'tested') && !l.some(x => taught(s).includes(x))).map(([n]) => n)
// Says of a part that its steps still hold in this turn.
export function confirm(p, turn) { const l = howtos(p); for (const d of l) d.checked = turn; return l.length > 0 }
// Steps that are given again as they were, such as together with a new picture, were not looked at by that.
export const carry = (was, list) => list.map(d => { if (d.type !== 'howto') return d; const { checked, ...own } = d, o = (was || []).find(o => o.type === 'howto' && o.checked && same(o) === same(d)); return o ? { ...own, checked: o.checked } : own })
export const has = p => landed(p) && howtos(p).length > 0
export const waiting = s => s.parts.filter(p => !landed(p) && howtos(p).length)

const css = `main>nav{padding:18px 0 22px;border-bottom:1px solid var(--line)}main>nav ul{display:flex;flex-wrap:wrap;gap:0 22px;list-style:none;margin:0;padding:0}main>nav a{display:inline-flex;align-items:center;min-height:40px;color:inherit;text-underline-offset:3px}.task h1{padding:18px 20px}.feature{scroll-margin-top:70px}.feature h3{margin:0;font:600 18px/1.35 "Space Grotesk",Inter,sans-serif}.howto{margin-top:10px}.doubt{margin-top:4px;padding-left:12px;border-left:3px solid #c98a00}.as-of{color:var(--mute);font-size:15px;padding:20px 0 0;border-top:1px solid var(--line)}@media(max-width:640px){.task h1{padding:14px}}@media print{.task{position:static}.feature section{break-inside:avoid}}`
const file = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
export const nameOf = s => s.shared || s.title
export function manual(s) {
  const l = taught(s), doubts = new Map(doubtful(s).map(x => [x.part, x.since])), home = p => named(p)[0] || '', homes = [...new Set([...features(s).map(([n]) => n), ''])].map(h => [h, l.filter(p => home(p) === h)]).filter(([, l]) => l.length)
  // Which turn wrote a step says nothing here. The manual may be read on a phone and be about a computer, so all steps are there, and one that is the same with a finger is told once.
  const twin = (x, l) => x.on === 'touch' && l.some(o => o.on === 'mouse' && o.do === x.do && o.then === x.then), plain = d => ({ type: d.type, steps: d.steps.filter((x, i, l) => !twin(x, l)).map(({ turns, on, ...x }) => x) })
  const section = p => howtos(p).map((d, i) => `<section class="part"><h3>${esc(d.what || p.title)}</h3>${!i && doubts.has(p) ? `<p class="doubt">This may be out of date. Changed since it was written: ${esc(doubts.get(p).map(q => q.gone ? `“${q.title}” was removed` : `“${q.title}”`).join(', '))}</p>` : ''}${draw(plain(d))}</section>`).join('\n')
  const says = h => h || (homes.length > 1 ? 'Everything else' : 'How to use it'), many = homes.length > 1
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Manual: ${esc(nameOf(s))}</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600&display=swap"><style>${file('page.css')}${attachments.howto.css}${css}</style></head><body>
<article class="view"><header class="task"><h1>${esc(nameOf(s))}: how to use it</h1></header><div class="body"><main>${many ? `<nav aria-label="Features"><ul>${homes.map(([h], i) => `<li><a href="#f${i + 1}">${esc(says(h))}</a></li>`).join('')}</ul></nav>` : ''}
${homes.map(([h, l], i) => `<div class="feature" id="f${i + 1}"><h2>${esc(says(h))}</h2>${l.map(section).join('\n')}</div>`).join('\n')}
<p class="as-of">As it was on ${esc(new Date(s.at).toLocaleDateString('en-GB', { dateStyle: 'long' }))}.</p></main></div></article></body></html>`
}
