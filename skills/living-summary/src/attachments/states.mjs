import { esc, by } from '../html.mjs'
// at: [column, row] of each state. The page's script draws the lines between them.
export default {
  title: 'Which states something can be in',
  when: ['A connection, a job or an order moves between states', 'A way out was added, or a dead end removed'],
  example: { type: 'states', states: [{ id: 'ride', name: 'Riding', at: [1, 1] }, { id: 'pause', name: 'Paused', at: [3, 1] }, { id: 'end', name: 'Ended', at: [2, 2] }], moves: [
    { from: 'ride', to: 'pause', text: 'Lock' }, { from: 'pause', to: 'ride', text: 'Unlock' }, { from: 'ride', to: 'end', text: 'At a station', change: 'gone' }, { from: 'pause', to: 'end', text: 'Photo sent', change: 'new' }] },
  html: d => { for (const m of d.moves) for (const s of [m.from, m.to]) if (!d.states.some(x => x.id === s)) throw new Error(`states: no state "${s}"`)
    return `<div class="draw card"${by(d)}><div class="states linked" data-links="${esc(JSON.stringify(d.moves))}"><svg class="links" aria-hidden="true"></svg>${d.states.map(s => `<b class="node" data-id="${esc(s.id)}" style="grid-area:${+s.at[1] || 'auto'}/${+s.at[0] || 'auto'}">${esc(s.name)}</b>`).join('')}<ul class="says">${d.moves.map(m => `<li>${esc(`${m.from} to ${m.to}: ${m.text}`)}</li>`).join('')}</ul></div></div>` },
  css: `.states{display:grid;grid-template-columns:repeat(3,1fr);row-gap:96px;padding:40px 18px 26px;justify-items:center;max-width:600px;margin-inline:auto}.states>b{position:relative;z-index:1;padding:9px 18px;border-radius:22px;background:var(--card);text-align:center}
/* The words on the lines need the room between the boxes. */
@media(max-width:640px){.states>b{width:min-content;overflow-wrap:break-word;min-width:64px;padding-inline:9px}}`,
}
