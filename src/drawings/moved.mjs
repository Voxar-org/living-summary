import { esc, by, tag, turned } from '../html.mjs'
export default {
  title: 'Where a rule lives',
  when: ['Code was gathered in one place, or split', 'The same rule is used in several places'],
  example: { type: 'moved', rule: 'What a ride costs', home: 'price.js', change: 'new', places: [
    { name: 'Receipt', was: 'Own sum', now: 'Uses it' }, { name: 'Map', was: 'Own sum, without the fee', now: 'Uses it' }], same: ['Yearly report'] },
  html: d => `<div class="stage"${by(d)}><div class="panel moved"><p class="home"><b>${esc(d.rule)}</b><span>${esc(d.home)}</span>${tag(d.change)}</p>${d.places.map(p => `<div${by(p)}><span>${esc(p.name)}</span>${turned(p)}</div>`).join('')}${d.same?.length ? `<p class="same">Not changed: ${d.same.map(esc).join(', ')}</p>` : ''}</div></div>`,
  css: `
.moved{padding:14px}.moved .home{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;margin:0 0 6px;padding:11px 14px;border-radius:10px;background:var(--addbg)}
.moved>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:12px;padding:10px 14px;border-bottom:1px solid var(--line)}.moved .same{margin:10px 14px 2px;color:var(--mute);font-size:15px}
@media(max-width:640px){.moved>div{grid-template-columns:1fr;gap:3px}.moved>div>span:first-child{font-weight:600}}`,
}
