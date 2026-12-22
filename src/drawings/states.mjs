import { esc, by } from '../html.mjs'
// at: [column, row] of each state. The page's script draws the lines between them.
export default {
  title: 'Which states something can be in',
  when: ['A connection, a job or an order moves between states', 'A way out was added, or a dead end removed'],
  example: { type: 'states', states: [{ id: 'ride', name: 'Riding', at: [1, 1] }, { id: 'pause', name: 'Paused', at: [3, 1] }, { id: 'end', name: 'Ended', at: [2, 2] }], moves: [
    { from: 'ride', to: 'pause', text: 'Lock' }, { from: 'pause', to: 'ride', text: 'Unlock' }, { from: 'ride', to: 'end', text: 'At a station', change: 'gone' }, { from: 'pause', to: 'end', text: 'Photo sent', change: 'new' }] },
  html: d => { for (const m of d.moves) for (const s of [m.from, m.to]) if (!d.states.some(x => x.id === s)) throw new Error(`states: no state "${s}"`)
    return `<div class="stage"${by(d)}><div class="panel states linked" data-links="${esc(JSON.stringify(d.moves))}"><svg class="links" aria-hidden="true"></svg>${d.states.map(s => `<b data-id="${esc(s.id)}" style="grid-area:${s.at[1]}/${s.at[0]}">${esc(s.name)}</b>`).join('')}<ul class="says">${d.moves.map(m => `<li>${esc(`${m.from} to ${m.to}: ${m.text}`)}</li>`).join('')}</ul></div></div>` },
  css: `.states{display:grid;grid-template-columns:repeat(3,1fr);row-gap:96px;padding:34px 18px;justify-items:center;max-width:600px;margin-inline:auto}.states>b{position:relative;z-index:1;padding:10px 16px;border-radius:24px;background:var(--ink);color:var(--card);text-align:center}`,
}
