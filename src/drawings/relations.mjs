import { esc, by, tag } from '../html.mjs'
// at: [column, row]. A field with to: is a relation. context: a type that did not change, drawn quieter, for when it helps to see what the change touches.
// types: 'show' when the kinds of data matter here, else they come when a type is pointed at.
export default {
  title: 'What the data looks like, and what it belongs to',
  when: ['An API answer, a database table or a setting changed', 'A type was added, removed or tied to another'],
  example: { type: 'relations', show: 'types', types: [
    { id: 'Ride', at: [1, 1], fields: [{ name: 'id', type: 'ID' }, { name: 'endStation', type: 'Station', to: 'Station', change: 'gone' }, { name: 'endPlace', type: 'Place', to: 'Place', change: 'new' }, { name: 'rider', type: 'User', to: 'User' }] },
    { id: 'Place', at: [2, 1], change: 'new', fields: [{ name: 'latitude', type: 'Float' }, { name: 'longitude', type: 'Float' }, { name: 'photo', type: 'Url' }] },
    { id: 'Station', at: [2, 2], fields: [{ name: 'name', type: 'String' }, { name: 'bikes', type: 'Bike list' }] }, { id: 'User', at: [1, 2], context: true, fields: [{ name: 'name', type: 'String' }, { name: 'email', type: 'String' }] }] },
  html: d => {
    const links = d.types.flatMap(t => t.fields.filter(f => f.to).map(f => ({ from: `${t.id}.${f.name}`, to: f.to, change: f.change })))
    const field = (t, f) => { if (!f.type) throw new Error(`${t.id}.${f.name} has no type`); return `<li class="${f.change || ''}" data-id="${esc(t.id + '.' + f.name)}"${by(f)}><span>${esc(f.name)}</span><code class="type">${f.was ? `<s>${esc(f.was)}</s> ` : ''}${esc(f.type)}</code>${tag(f.change)}</li>` }
    return `<div class="draw relations${d.show === 'types' ? ' types' : ''}"${by(d)}><div class="linked graph" data-links="${esc(JSON.stringify(links))}"><svg class="links" aria-hidden="true"></svg>${d.types.map(t => `<section class="card${t.context ? ' context' : ''} ${t.change || ''}" data-id="${esc(t.id)}" style="grid-area:${t.at[1]}/${t.at[0]}" tabindex="0"${by(t)}><h4>${esc(t.id)}${tag(t.change)}</h4><ul>${t.fields.map(f => field(t, f)).join('')}</ul></section>`).join('')}</div></div>`
  },
  css: `
.graph{position:relative;display:grid;grid-auto-columns:minmax(0,1fr);gap:26px 56px;align-items:start}.graph h4{margin:0;padding:10px 12px 8px;font-size:16px;border-bottom:1px solid var(--line)}.graph ul{list-style:none;margin:0;padding:5px 0 7px}.graph .card{position:relative;z-index:1}
.graph li{display:flex;flex-wrap:wrap;gap:0 8px;align-items:center;padding:4px 12px;font-size:15px}.graph li code{font-family:inherit;color:var(--mute);font-size:14px;margin-left:auto;opacity:0;transition:opacity .15s}.types .graph code,.graph .card:hover code,.graph .card:focus code{opacity:1}@media(hover:none){.graph li code{opacity:1!important}}
.graph .gone>span,.graph .gone>code{text-decoration:line-through;color:var(--mute)}.graph li.new>span{color:var(--new);font-weight:600}.graph .context{color:var(--mute)}.graph .context h4{font-weight:500}
@media(max-width:640px){.graph{gap:12px;grid-template-columns:1fr}.graph .card{grid-area:auto!important}.graph .links{display:none}}`,
}
