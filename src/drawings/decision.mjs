import { esc, by, turned } from '../html.mjs'
export default {
  title: 'A decision with several outcomes',
  when: ['A rule, a permission or an error has new outcomes', 'What happens depends on several things'],
  example: { type: 'decision', question: 'Where was the bike left?', answers: [
    { if: 'At a station', now: 'The ride ends' }, { if: 'Inside the city', was: 'The ride goes on', now: 'A photo, then the ride ends' }, { if: 'Outside the city', was: 'The ride goes on', now: 'A fee, after asking' }] },
  html: d => `<div class="stage"${by(d)}><div class="panel tree"><p class="ask">${esc(d.question)}</p>${d.answers.map(a => `<div class="branch"${by(a)}><span>${esc(a.if)}</span><i class="to"></i>${turned(a)}</div>`).join('')}</div></div>`,
  css: `
.tree{padding:16px;--in:18px}.tree .ask{display:inline-block;background:var(--ink);color:var(--card);font-weight:600;padding:9px 16px;border-radius:12px;margin:0}
.branch{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1.6fr);gap:12px;align-items:center;margin-top:10px;margin-left:44px;padding:10px 12px;border-radius:10px;background:var(--soft)}
.branch::before{content:"";position:absolute;left:-26px;top:-12px;bottom:50%;width:26px;border:solid var(--mute);border-width:0 0 2px 2px;border-bottom-left-radius:10px}.branch+.branch::before{top:-60px}.tree .ask,.branch>*{position:relative;z-index:1}
@media(max-width:640px){.branch{grid-template-columns:1fr;gap:4px;margin-left:26px}.branch>.to{display:none}.branch>span:first-child{font-weight:600}.branch::before{left:-14px;width:14px}.branch+.branch::before{top:-90px}}`,
}
