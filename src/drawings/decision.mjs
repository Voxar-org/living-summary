import { esc, by, tree } from '../html.mjs'
// Before and now are each { steps, loop, note }: a row of steps, where loop leads back to the first,
// or { question, answers: [{ if, then }] }: one question, and where each answer leads. An answer is found again by its if, so what changed is worked out here. One that leads where a lost one led is the same answer, for other cases.
const change = (a, other, only, own) => { const o = other.find(x => x.if === a.if); return !o ? (other.some(x => x.then === a.then && !own.some(y => y.if === x.if)) ? 'changed' : only) : o.then === a.then ? undefined : 'changed' }
const side = (s, other, only) => s.steps
  ? `<div class="steplist${s.loop ? ' loop' : ''}"><div>${s.steps.map(x => `<p class="node">${esc(x)}</p>`).join('<i class="down"></i>')}</div>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}</div>`
  : tree({ html: esc(s.question), change: s.question === other.question ? undefined : other.question ? 'changed' : only }, s.answers.map(a => ({ name: a.if, html: `<b>${esc(a.then)}</b>`, change: change(a, other.answers || [], only, s.answers), turns: a.turns })))
export default {
  title: 'A decision with several outcomes',
  when: ['A rule, a permission or an error has new outcomes', 'What happens depends on several things'],
  example: { type: 'decision', before: { question: 'Where was the bike left?', answers: [{ if: 'At a station', then: 'The ride ends' }, { if: 'Anywhere else', then: 'The ride goes on' }] },
    now: { question: 'Where was the bike left?', answers: [{ if: 'At a station', then: 'The ride ends' }, { if: 'Inside the city', then: 'A photo, then the ride ends' }, { if: 'Outside the city', then: 'A fee, after asking' }] } },
  html: d => `<div class="draw two"${by(d)}>${[['Before', d.before, d.now, 'gone'], ['Now', d.now, d.before, 'new']].map(([cap, s, other, only]) => `<figure><figcaption>${cap}</figcaption><div class="card">${side(s, other, only)}</div></figure>`).join('')}</div>`,
  css: `
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.two>figure{display:grid;grid-template-rows:auto 1fr}.two figcaption{font-size:14px;font-weight:600;color:var(--mute);margin-bottom:8px}.two .card{padding:18px}
.steplist{text-align:center}.steplist>div{position:relative;width:fit-content;margin:0 auto;padding:0 30px}.steplist .node{min-width:150px}.steplist .down{display:block;position:relative;width:0;height:32px;margin:auto;border-left:2px solid var(--mute)}.steplist .down::after{content:"";position:absolute;left:-6px;bottom:0;border:solid #0000;border-width:9px 5px 0;border-top-color:var(--mute)}
.loop>div::before{content:"";position:absolute;right:4px;top:20px;bottom:20px;width:26px;border:2px solid var(--mute);border-left:0;border-radius:0 8px 8px 0}.loop>div::after{content:"";position:absolute;right:21px;top:16px;border:solid #0000;border-width:5px 9px 5px 0;border-right-color:var(--mute)}
.steplist .note{margin:12px auto 0;max-width:34ch;text-wrap:balance}@media(max-width:640px){.two{grid-template-columns:1fr}}`,
}
