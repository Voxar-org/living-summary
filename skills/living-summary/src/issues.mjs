// The issues found and left, the questions to the reader (asks: true), and what the reader chose for each. The page, the server and the check before a pull request use it.
import { choices as file, readJson, saveLatest, timed } from './store.mjs'
import { bubble, esc, by, shape, shapes } from './html.mjs'
import { draw } from './attachments/index.mjs'
// No name says when, since that depends on whether the agent listens. next: the name it is saved under.
export const choices = {
  next: { name: 'Fix', says: 'The agent gets it at once when it listens, else in its next turn' },
  later: { name: 'Fix later', says: 'After the pull request, or in another session. You get a reminder' },
  no: { name: 'Don’t fix', says: 'Leave it as it is' },
  explain: { name: 'Explain more', says: 'You get more detail, context or pictures first, and then choose' },
  skip: { name: 'Skip', says: 'Not important, or you do not want to answer. The agent goes on without it' },
}
// Only a session's own summary holds a pull request. One that a whole project shares does not.
const saysOf = (s, c) => choices[c].says + (c === 'next' && !s.shared ? '. A pull request waits until it is fixed' : '')
// What can be chosen for an issue, or for a question.
export const choicesOf = i => Object.keys(choices).filter(c => i.asks ? c === 'explain' || c === 'skip' : c !== 'skip')
const word = '[a-z0-9]+(?:-[a-z0-9]+)*', id = new RegExp(`^${word}$`)
// What a choice, and a comment, is saved under: the summary's id and its own.
export const key = new RegExp(`^${word}\\.${word}$`)
const keyOf = (s, i) => `${s.id}.${i.id}`
// What the reader chose for an issue, or null. One that they asked about, and that was explained after it, is theirs to choose for again.
export const choiceOf = (s, i, chosen) => { const c = chosen[keyOf(s, i)]; return !c || (c.choice === 'explain' && i.explained > c.at) ? null : c.choice }
// What a choice looks like where it is saved: { choice, at }, and fix when it is to fix it in a way that the agent suggested. No choice is null, so that taking one back also has a time.
export const valid = (k, c) => key.test(k) && (c?.choice === null || (typeof c?.choice === 'string' && Object.hasOwn(choices, c.choice))) && timed(c.at) && (c.fix === undefined || (c.choice === 'next' && typeof c.fix === 'string' && c.fix.length <= 200 && id.test(c.fix)))
// The suggested fix that the reader accepted, or null. One that is not known here has only its id.
export const acceptedOf = (s, i, chosen) => { const { fix } = chosen[keyOf(s, i)] || {}; return fix && choiceOf(s, i, chosen) === 'next' ? (i.suggestions || []).find(f => f.id === fix) || { id: fix } : null }

export const read = dir => readJson(file(dir), {})
// Saves a list of [key, choice]. The latest choice counts. said: the words of a reader who chose in the chat.
export const save = (dir, list) => saveLatest(file(dir), list.map(([k, { choice, at, said, fix }]) => {
  if (!valid(k, { choice, at, fix })) throw new Error(`"${k}" is not a choice for an issue: ${JSON.stringify({ choice, at, fix })}`)
  return [k, { choice, at, ...(fix && { fix }), ...(said && { said }) }]
}))
// What a pull request waits for in one summary (answer: questions, decide, next, explain; accepted: the suggested fix that one in next is to get), what to remind the reader of after it (later), what they want left as it is (no), and the questions that they skipped (skip).
export function sorted(s, chosen) {
  const by = c => (s.issues || []).filter(i => !i.fixed && choiceOf(s, i, chosen) === c)
  return { answer: by(null).filter(i => i.asks), decide: by(null).filter(i => !i.asks), skip: by('skip'), next: by('next').map(i => { const accepted = acceptedOf(s, i, chosen); return accepted ? { ...i, accepted } : i }), explain: by('explain'), later: by('later'), no: by('no') }
}

const own = { next: '<circle cx="12" cy="12" r="9.5"/><path d="M7.5 12h9M13 8.5l3.5 3.5-3.5 3.5"/>', skip: `<circle cx="12" cy="12" r="9.5"/>${shapes.skipped}`, written: '<path d="M4 5h16v11.500H11L6.500 20.500V16.500H4zM8 9h8M8 12.500h5"/>', later: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.8V12l3.4 2.4"/>', no: '<circle cx="12" cy="12" r="9.5"/><path d="M5.4 18.6L18.6 5.4"/>', explain: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.6a2.8 2.8 0 1 1 4.3 2.3c-1 .7-1.6 1.200-1.6 2.300M12 17.300v.01"/>' }
const icon = (c, svg) => `<i data-is="${c}" aria-hidden="true">${svg}</i>`
const icons = icon('', shape('nil')) + Object.entries(own).map(([c, s]) => icon(c, shape('ours', s))).join('')
// Where the reader writes about it. comments.js does the rest.
const box = i => `<div class="own">${bubble}<textarea rows="1" maxlength="2000" enterkeyhint="send" aria-label="${i.asks ? 'Your answer to' : 'Comment on'}: ${esc(i.title)}" placeholder="Comments cannot be saved here" disabled></textarea><small></small><button type="button" tabindex="-1">Save</button>${i.attachments?.length ? `<button type="button" data-point aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V4h4M16 4h4v4M4 16v4h4M12.500 12.500l7.500 2.800-3.400 1.300-1.300 3.400z"/></svg></button>` : ''}</div>`
// What was said about it before, by the reader and the agent. comments.js fills it, and folds it to one line when the reader has chosen.
const thread = `<div class="thread" hidden><button type="button" class="fold" aria-expanded="false">${bubble}<b></b><span></span></button><ol></ol></div>`
// The fixes that the agent suggests, folded so that the list stays short. One that was withdrawn is shown only when the reader had accepted it.
const bulb = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.500h6M10 21h4M8.700 14.500a6.500 6.500 0 1 1 6.600 0c-.5.300-.8.800-.8 1.400v1.600h-5v-1.600c0-.6-.3-1.100-.8-1.400z"/></svg>'
function suggested(i, accepted) {
  const l = (i.suggestions || []).filter(f => !f.withdrawn || f.id === accepted?.id); if (!l.length) return ''
  return `<details class="fixes"><summary>${bulb}<b>${l.length} suggested ${l.length === 1 ? 'fix' : 'fixes'}</b><small>${accepted?.title ? `Accepted: ${esc(accepted.title)}` : ''}</small></summary><ul>${l.map(f => { const on = f.id === accepted?.id; return `<li><div><b>${esc(f.title)}</b><p>${esc(f.text)}</p></div><button type="button" data-accept="${f.id}" data-title="${esc(f.title)}" aria-label="Accept: ${esc(f.title)}" title="The agent fixes it in this way" disabled aria-pressed="${on}">${on ? 'Accepted' : 'Accept'}</button></li>` }).join('')}</ul></details>`
}
// The turns that found it, and the one that fixed it, or in which it was answered. said: the reader's answer.
const turnsOf = i => [...new Set([...i.turns, ...(i.fixed ? [i.fixed] : [])])]
function row(i, s, chosen) {
  const choice = choiceOf(s, i, chosen), accepted = acceptedOf(s, i, chosen), at = chosen[keyOf(s, i)]?.at || ''
  // For the page as it was: the number of the turn that found it, and of the one that fixed it.
  const nth = t => s.turns.findIndex(x => x.id === t), spans = `${i.tags ? ` data-tags="${esc(JSON.stringify(i.tags))}"` : ''} data-from="${nth(i.turns[0])}"${i.fixed ? ` data-fixed="${nth(i.fixed)}"` : ''}`
  const what = `<div><b>${esc(i.title)}</b>${i.text ? `<p>${esc(i.text)}</p>` : ''}${i.said ? `<p class="reader">${esc(i.said)}</p>` : ''}</div>`, t = by({ turns: turnsOf(i) }), drawings = (i.attachments || []).map(draw).join('')
  if (i.fixed) return `<li class="issue" data-about="${i.id}"${spans}${t}${i.asks ? ' data-answered' : ''}><span class="stand" aria-hidden="true">${shape('yes')}</span>${what}<span class="fixed">${i.asks ? 'Answered' : 'Fixed'}</span>${drawings}${thread}${box(i)}</li>`
  return `<li class="issue" data-about="${i.id}"${spans}${t}${i.asks ? ' data-asks' : ''} data-issue="${keyOf(s, i)}" data-choice="${choice || ''}" data-at="${esc(at)}"${accepted ? ` data-fix="${esc(accepted.id)}"` : ''}${i.explained ? ` data-explained="${esc(i.explained)}"` : ''}><span class="stand">${icons}</span>${what}<div class="choose" role="group" aria-label="${esc(i.title)}">${choicesOf(i).map(c => `<button type="button" data-choose="${c}" title="${saysOf(s, c)}" disabled aria-pressed="${c === choice}">${choices[c].name}</button>`).join('')}</div>${drawings}${suggested(i, accepted)}${thread}${box(i)}</li>`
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
    const fixes = i.suggestions || []; for (const f of fixes) { if (!id.test(f.id) || !f.title || !f.text) throw new Error(`${say}: a suggested fix needs an id, a title and a text`); if (fixes.filter(x => x.id === f.id).length > 1) throw new Error(`${say} has two suggested fixes "${f.id}"`) }
    for (const t of turnsOf(i)) if (!s.turns.some(x => x.id === t)) throw new Error(`${say}: there is no turn "${t}"`)
  }
  const list = (name, says, l) => l.length ? `<section class="part issues" data-t="${esc([...new Set(l.flatMap(turnsOf))].join(' '))}"><h2>${name}</h2><p>${says}</p><ul class="card">${l.map(i => row(i, s, chosen)).join('')}</ul><p role="status"></p></section>` : ''
  return `${list('Questions for you', `Answer in the box, or skip what does not matter.${s.shared ? '' : ' A pull request waits until then.'}`, s.issues.filter(i => i.asks))}${list('Issues found', s.shared ? 'Choose for each when it suits you. No pull request waits for it.' : 'A pull request waits until you have chosen for each, and the ones to fix are fixed.', s.issues.filter(i => !i.asks))}
<button type="button" class="tally"><span class="stand">${icon('', shape('nil'))}${icon('next', shape('ours', own.next))}${icon('explain', shape('ours', own.explain))}${icon('done', shape('yes'))}</span><b></b></button>`
}
export const css = `.issues ul{list-style:none;margin:16px 0 0;padding:4px 0}.issue{display:grid;grid-template-columns:24px 1fr auto;align-items:center;gap:4px 14px;min-height:68px;padding:12px 14px 12px 18px;transition:box-shadow .15s}.issue+.issue{border-top:1px solid var(--line)}.issue b{font-weight:600}.issue p{color:var(--mute);font-size:15px}
/* What is attached lies under the issue, on the same card. */
.issue>.draw{grid-column:2/-1;min-width:0;margin:14px 0 10px;justify-self:stretch}.issue>.draw.card{background:none;padding-inline:0}.issue .draw .card{background:var(--bg)}.issue .shot{box-shadow:0 0 0 1px var(--line)}
.stand{display:grid}.stand>*{grid-area:1/1}.stand i{opacity:0;transition:opacity .15s}.mark.ours{stroke:currentColor;stroke-width:2.2}.issue[data-choice=""]:not([data-asks][data-written]) [data-is=""],.issue[data-choice=next] [data-is=next],.issue[data-choice=later] [data-is=later],.issue[data-choice=no] [data-is=no],.issue[data-choice=explain] [data-is=explain],.issue[data-choice=skip] [data-is=skip],.issue[data-choice=""][data-asks][data-written] [data-is=written],.tally[data-now=answer] [data-is=""],.tally[data-now=explain] [data-is=explain],.tally[data-now=decide] [data-is=""],.tally[data-now=next] [data-is=next],.tally[data-now=done] [data-is=done]{opacity:1}
.choose{display:grid;grid-template-columns:repeat(4,106px);justify-self:end;border:1px solid var(--line);border-radius:22px;overflow:hidden;background:var(--bg)}.choose button{min-height:42px;font-size:14px;font-weight:600;transition:background .15s,color .15s,opacity .15s}.choose button+button{border-left:1px solid var(--line)}.choose button:focus-visible{outline-offset:-4px;border-radius:22px}.choose button:disabled{cursor:default;opacity:.55}.choose [aria-pressed=true]{background:var(--ink);color:var(--bg)}@media(hover:hover){.choose button:not(:disabled,[aria-pressed=true]):hover{background:var(--line)}}
.issue[data-asks] .choose{grid-template-columns:repeat(2,106px)}.issue p.reader{margin-top:6px;padding-left:12px;border-left:3px solid var(--line);color:inherit;font-size:16px}
.fixed{color:var(--new);font-size:14px;font-weight:600;padding-right:10px}.issues [role=status]{min-height:24px;margin-top:8px;color:var(--gone);font-weight:600;font-size:15px}.issues .calm{color:var(--mute);font-weight:400}
.tally{position:sticky;bottom:20px;z-index:22;display:flex;align-items:center;gap:10px;width:200px;height:48px;margin:0 0 0 auto;padding:0 16px;border-radius:24px;background:var(--card);border:1px solid var(--line);box-shadow:0 10px 30px #0006;font-size:15px;text-align:left;white-space:nowrap}.tally b{font-weight:600}
/* The box has the height of one line, and what is longer lies over what is below it. */
.own{grid-column:2/-1;position:relative;height:44px;margin:8px 0 2px}.own textarea{position:absolute;inset:0 0 auto;width:100%;height:44px;padding:0 76px 0 46px;border:1px solid var(--line);border-radius:22px;background:var(--bg);color:inherit;font:16px/42px Inter,system-ui,sans-serif;resize:none;overflow:hidden;transition:box-shadow .15s}.own textarea::placeholder{color:var(--mute)}
.own textarea:is(:focus,:hover:not(:placeholder-shown)){field-sizing:content;height:auto;padding-block:9px;line-height:24px;min-height:44px;max-height:50vh;overflow:auto;z-index:5;box-shadow:0 10px 30px #0005}.own .bubble,.own small,.own button{position:absolute;z-index:6}.own .bubble{left:13px;top:10px;color:var(--mute);pointer-events:none}.own .bubble .tick{opacity:0}.own.waits .bubble{fill:var(--wait);stroke:none}.own.waits .lines{stroke:#fff}
.own small{right:18px;top:11px;color:var(--mute);font-size:14px;line-height:22px;pointer-events:none}.own button{right:4px;top:4px;height:36px;padding:0 14px;border-radius:18px;background:var(--ink);color:var(--bg);font-size:14px;font-weight:600;opacity:0;visibility:hidden;transition:opacity .15s,visibility .15s}.own.dirty button{opacity:1;visibility:visible}.own.dirty small{opacity:0}.own.failed button{background:var(--gone)}.own.failed textarea{padding-right:176px}
/* What was said before stands over the box. Folded it is one line, and the box is away while nothing is in it. */
.thread{grid-column:2/-1;margin-top:8px}.fold{display:flex;align-items:center;gap:9px;width:100%;min-height:42px;padding:0 16px 0 12px;border:1px solid var(--line);border-radius:22px;background:var(--bg);font-size:14px;text-align:left;white-space:nowrap}.fold .bubble{width:22px;height:22px;color:var(--mute)}.fold .tick{opacity:0}.fold b{flex:none}.fold span{flex:1;overflow:hidden;text-overflow:ellipsis;color:var(--mute)}.fold::after{content:"";flex:none;width:8px;height:8px;margin:-4px 3px 0 auto;border:solid var(--mute);border-width:0 2px 2px 0;rotate:45deg;transition:rotate .15s}.fold[aria-expanded=true]::after{rotate:-135deg;margin-top:4px}@media(hover:hover){.fold:hover::after{border-color:var(--ink)}}
.thread ol{list-style:none;margin:0;padding:0 4px}.thread li{max-width:72ch;margin:12px 0}.thread li.you{padding-left:12px;border-left:3px solid var(--line)}.thread small{display:block;color:var(--mute);font-size:13px;line-height:1.4}.issue .thread p{color:inherit;font-size:16px;white-space:pre-wrap;overflow-wrap:anywhere}.thread li b{overflow-wrap:anywhere}.folded>.own:not(.waits,.dirty,.points,:focus-within){display:none}
/* To mark a part of what is attached to the issue. */
.own [data-point]{width:36px;padding:0;background:none;color:var(--mute);opacity:1;visibility:visible}.own [data-point] svg{display:block;width:22px;height:22px;margin:auto;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.own [data-point]:disabled{opacity:.5}.own.points [data-point]{background:var(--ink);color:var(--bg)}.own [data-point][aria-pressed=true]{color:var(--wait)}@media(hover:hover){.own:not(.points) [data-point]:not(:disabled):hover{background:var(--line)}}.own:has([data-point]) textarea{padding-right:118px}.own.failed:has([data-point]) textarea{padding-right:216px}.own:has([data-point]) small{right:50px}.own:has([data-point]) button:not([data-point]){right:44px}
/* The suggested fixes: one line, which opens in its place. */
.fixes{grid-column:2/-1;margin-top:8px;border:1px solid var(--line);border-radius:22px;background:var(--bg)}.fixes summary{display:flex;align-items:center;gap:9px;min-height:42px;padding:0 16px 0 12px;border-radius:22px;font-size:15px;cursor:pointer;list-style:none;white-space:nowrap;touch-action:manipulation}.fixes summary::-webkit-details-marker{display:none}.fixes summary svg{flex:none;width:22px;height:22px;fill:none;stroke:var(--mute);stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.fixes summary b{flex:none}.fixes summary small{flex:1;overflow:hidden;text-overflow:ellipsis;color:var(--mute);font-size:14px}
.fixes summary::after{content:"";flex:none;width:8px;height:8px;margin:-4px 3px 0 auto;border:solid var(--mute);border-width:0 2px 2px 0;rotate:45deg;transition:rotate .15s}.fixes[open] summary::after{rotate:-135deg;margin-top:4px}@media(hover:hover){.fixes summary:hover::after{border-color:var(--ink)}}
.fixes ul{list-style:none;margin:0;padding:0 16px}.fixes li{display:grid;grid-template-columns:1fr 106px;align-items:center;gap:8px 18px;padding:14px 0;border-top:1px solid var(--line)}.fixes li button{min-height:42px;border:1px solid var(--line);border-radius:21px;font-size:14px;font-weight:600;transition:background .15s,color .15s,opacity .15s}.fixes li button:disabled{cursor:default;opacity:.55}.fixes li [aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--bg)}@media(hover:hover){.fixes li button:not(:disabled,[aria-pressed=true]):hover{background:var(--line)}}
@media(max-width:1000px){.issue>.fixes{order:1}}@media(max-width:640px){.issue>.fixes{grid-column:1/-1}.fixes summary b:has(+small:not(:empty)){display:none}.fixes li{grid-template-columns:1fr}.fixes li button{min-height:46px}}
@media(min-width:640.02px) and (max-width:1000px){.issue>.choose{grid-column:2/-1;order:1;margin-top:8px}.issue>:is(.thread,.own){order:2}.issue[data-asks]>.choose{justify-self:start}}
/* With something said, the buttons stand right over it, so that they are in sight while the reader reads and writes. */
@media(min-width:1000.02px){.issue:has(>.thread:not([hidden]))>:is(.choose,.fixes){order:1;grid-column:2/-1}.issue:has(>.thread:not([hidden]))>.choose{margin-top:8px}.issue:has(>.thread:not([hidden]))>:is(.thread,.own){order:2}}
@media(max-width:640px){.issue{grid-template-columns:24px 1fr;padding-right:18px}.choose,.issue[data-asks] .choose{grid-template-columns:1fr 1fr;grid-column:1/-1;justify-self:stretch;margin-top:8px}.choose button:nth-child(odd){border-left:0}.choose button:nth-child(n+3){border-top:1px solid var(--line)}.choose button{min-height:46px}.fixed{grid-column:2}.issue>.draw{grid-column:1/-1}.issue>.choose{order:1}.issue>:is(.thread,.own){order:2;grid-column:1/-1}.tally{bottom:calc(84px + env(safe-area-inset-bottom))}}`
