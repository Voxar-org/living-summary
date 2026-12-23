import { esc, by, tag, tree, turned } from '../html.mjs'
// One drawing: each place says what it had and what it has.
export default {
  title: 'Where a rule lives',
  when: ['Code was gathered in one place, or split', 'The same rule is used in several places'],
  example: { type: 'moved', rule: 'What a ride costs', home: 'price.js', change: 'new', places: [
    { name: 'Receipt', was: 'Own sum', now: 'Uses it' }, { name: 'Map', was: 'Own sum, without the fee', now: 'Uses it' }], same: [{ name: 'Yearly report', now: 'Keeps its own sum' }] },
  html: d => `<div class="draw card moved"${by(d)}>${tree({ html: `${esc(d.rule)}${tag(d.change)}<small>${esc(d.home)}</small>`, change: d.change }, [...d.places.map(p => ({ name: p.name, html: turned(p), change: !p.was ? 'new' : !p.now ? 'gone' : 'changed', turns: p.turns })), ...(d.same || []).map(p => ({ name: p.name, html: `<span class="turned">${esc(p.now)}</span>` }))])}</div>`,
  css: `.moved{padding:18px}.moved .tree li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:12px}.moved .node small{display:block;font-weight:400;font-size:14px}@media(max-width:640px){.moved .tree li{grid-template-columns:1fr;gap:0}}`,
}
