// The issues found and left, and what the reader chose for each. The page, the server and the check before a pull request use it.
import fs from 'node:fs'
import path from 'node:path'
import { esc, by, mark, shape } from './html.mjs'
export const choices = {
  next: { name: 'Fix next turn', says: 'A pull request waits until it is fixed' },
  later: { name: 'Fix later', says: 'After the pull request, or in another session. You get a reminder' },
  no: { name: 'Don’t fix', says: 'Leave it as it is' },
}
const word = '[a-z0-9]+(?:-[a-z0-9]+)*', id = new RegExp(`^${word}$`), key = new RegExp(`^${word}\\.${word}$`)
const keyOf = (s, i) => `${s.id}.${i.id}`
// What a choice looks like where it is saved: { choice, at }. No choice is null, so that taking one back also has a time.
export const valid = (k, c) => key.test(k) && (c?.choice === null || (typeof c?.choice === 'string' && Object.hasOwn(choices, c.choice))) && typeof c.at === 'string' && !isNaN(Date.parse(c.at)) && new Date(c.at).toISOString() === c.at

const file = dir => path.join(dir, 'choices.json')
export const read = dir => fs.existsSync(file(dir)) ? JSON.parse(fs.readFileSync(file(dir), 'utf8')) : {}
// Saves a list of [key, choice]. The latest choice counts. Written beside and moved, so that a reader never gets half a file.
export function save(dir, list) {
  const all = read(dir)
  for (const [k, { choice, at }] of list) {
    if (!valid(k, { choice, at })) throw new Error(`"${k}" is not a choice for an issue: ${JSON.stringify({ choice, at })}`)
    if (!all[k] || all[k].at < at) all[k] = { choice, at }
  }
  fs.writeFileSync(file(dir) + '.new', JSON.stringify(all, null, 2) + '\n'); fs.renameSync(file(dir) + '.new', file(dir)); return all
}
// What a pull request waits for in one summary (decide, next), and what to remind the reader of after it (later).
export function sorted(s, chosen) {
  if (!Array.isArray(s.issues)) throw new Error(`"${s.title}" says nothing about issues. Write issues: [] when there are none.`)
  const by = c => s.issues.filter(i => !i.fixed && (chosen[keyOf(s, i)]?.choice ?? null) === c)
  return { decide: by(null), next: by('next'), later: by('later') }
}

const own = { next: '<circle cx="12" cy="12" r="9.5"/><path d="M7.5 12h9M13 8.5l3.5 3.5-3.5 3.5"/>', later: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.8V12l3.4 2.4"/>', no: '<circle cx="12" cy="12" r="9.5"/><path d="M5.4 18.6L18.6 5.4"/>' }
const icon = (c, svg) => `<i data-is="${c}" aria-hidden="true">${svg}</i>`
const icons = icon('', shape('nil')) + Object.entries(own).map(([c, s]) => icon(c, shape('ours', s))).join('')
// The turns that found it, and the one that fixed it.
const turnsOf = i => [...new Set([...i.turns, ...(i.fixed ? [i.fixed] : [])])]
function row(i, s, chosen) {
  const { choice, at = '' } = chosen[keyOf(s, i)] || {}
  const what = `<div><b>${esc(i.title)}</b>${i.text ? `<p>${esc(i.text)}</p>` : ''}</div>`, t = by({ turns: turnsOf(i) })
  if (i.fixed) return `<li class="issue"${t}><span class="is" aria-hidden="true">${shape('yes')}</span>${what}<span class="fixed">Fixed</span></li>`
  return `<li class="issue"${t} data-issue="${keyOf(s, i)}" data-choice="${choice || ''}" data-at="${esc(at)}"><span class="is">${icons}</span>${what}<div class="choose" role="group" aria-label="${esc(i.title)}">${Object.entries(choices).map(([c, { name, says }]) => `<button type="button" data-choose="${c}" title="${says}" disabled aria-pressed="${c === choice}">${name}</button>`).join('')}</div></li>`
}
// The list of one summary, and what always says how much of it is left.
export function issues(s, chosen = {}) {
  if (!s.issues?.length) return ''
  const seen = new Set()
  for (const i of s.issues) {
    const say = `the issue "${i.title}" in "${s.title}"`
    if (!id.test(i.id) || !id.test(s.id)) throw new Error(`${say}: its id and the summary's id may have small letters, digits and - only`)
    if (seen.has(i.id)) throw new Error(`"${s.title}" has two issues "${i.id}"`)
    seen.add(i.id)
    for (const t of turnsOf(i)) if (!s.turns.some(x => x.id === t)) throw new Error(`${say}: there is no turn "${t}"`)
  }
  return `<section class="part issues" data-t="${esc([...new Set(s.issues.flatMap(turnsOf))].join(' '))}"><h2>Issues found</h2><p>A pull request waits until you have chosen for each, and the ones for the next turn are fixed.</p><ul class="card">${s.issues.map(i => row(i, s, chosen)).join('')}</ul><p role="status"></p></section>
<button type="button" class="tally"><span class="is">${icon('', shape('nil'))}${icon('next', shape('ours', own.next))}${icon('done', shape('yes'))}</span><b></b></button>`
}
export const css = `.issues ul{list-style:none;margin:16px 0 0;padding:4px 0}.issue{display:grid;grid-template-columns:24px 1fr auto;align-items:center;gap:4px 14px;min-height:68px;padding:12px 14px 12px 18px;transition:box-shadow .15s}.issue+.issue{border-top:1px solid var(--line)}.issue b{font-weight:600}.issue p{color:var(--mute);font-size:15px}
.is{display:grid}.is>*{grid-area:1/1}.is i{opacity:0;transition:opacity .15s}.mark.ours{stroke:currentColor;stroke-width:2.2}.issue[data-choice=""] [data-is=""],.issue[data-choice=next] [data-is=next],.issue[data-choice=later] [data-is=later],.issue[data-choice=no] [data-is=no],.tally[data-now=decide] [data-is=""],.tally[data-now=next] [data-is=next],.tally[data-now=done] [data-is=done]{opacity:1}
.choose{display:grid;grid-template-columns:repeat(3,108px);border:1px solid var(--line);border-radius:22px;overflow:hidden;background:var(--bg)}.choose button{min-height:42px;font-size:14px;font-weight:600;transition:background .15s,color .15s,opacity .15s}.choose button+button{border-left:1px solid var(--line)}.choose button:focus-visible{outline-offset:-4px;border-radius:22px}.choose button:disabled{cursor:default;opacity:.55}.choose [aria-pressed=true]{background:var(--ink);color:var(--bg)}@media(hover:hover){.choose button:not(:disabled,[aria-pressed=true]):hover{background:var(--line)}}
.fixed{color:var(--new);font-size:14px;font-weight:600;padding-right:10px}.issues [role=status]{min-height:24px;margin-top:8px;color:var(--gone);font-weight:600;font-size:15px}
.tally{position:sticky;bottom:20px;z-index:22;display:flex;align-items:center;gap:10px;width:200px;height:48px;margin:0 0 0 auto;padding:0 16px;border-radius:24px;background:var(--card);border:1px solid var(--line);box-shadow:0 10px 30px #0006;font-size:15px;text-align:left;white-space:nowrap}.tally b{font-weight:600}
@media(max-width:640px){.issue{grid-template-columns:24px 1fr;padding-right:18px}.choose{grid-template-columns:repeat(3,1fr);grid-column:1/-1;margin-top:8px}.choose button{min-height:46px}.fixed{grid-column:2}.tally{bottom:calc(84px + env(safe-area-inset-bottom))}}`
