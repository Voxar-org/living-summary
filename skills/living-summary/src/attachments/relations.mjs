import { esc, by, tag, changed } from '../html.mjs'
// at: [column, place in the column]. A field with to: is a relation: its line says the type, and the words only what the line cannot ("list"). was: the type it had, on a row above. context: a type that did not change, drawn quieter, for when it helps to see what the change touches.
// types: 'show' when the kinds of data matter here, else they come when a type is pointed at.
export default {
  title: 'What the data looks like, and what it belongs to',
  when: ['An API answer, a database table or a setting changed', 'A type was added, removed or tied to another'],
  example: { type: 'relations', show: 'types', types: [
    { id: 'Ride', at: [1, 1], fields: [{ name: 'id', type: 'ID' }, { name: 'endPlace', type: 'Place', to: 'Place', change: 'new' }, { name: 'endStation', type: 'Station', to: 'Station', change: 'gone' }, { name: 'riders', type: 'User list', to: 'User' }, { name: 'price', was: 'Int', type: 'Float' }] },
    { id: 'Place', at: [2, 1], change: 'new', fields: [{ name: 'latitude', type: 'Float' }, { name: 'longitude', type: 'Float' }, { name: 'photo', type: 'Url' }] },
    { id: 'Station', at: [2, 2], fields: [{ name: 'name', type: 'String' }, { name: 'bikes', type: 'Bike list' }] }, { id: 'User', at: [2, 3], context: true, fields: [{ name: 'name', type: 'String' }, { name: 'email', type: 'String' }] }] },
  html: d => {
    const links = d.types.flatMap(t => t.fields.filter(f => f.to).map(f => ({ from: `${t.id}.${f.name}`, to: f.to, change: f.change || (f.was ? 'changed' : undefined) })))
    const sign = { gone: '<i role="img" aria-label="Removed">−</i>', new: '<i role="img" aria-label="New">+</i>', changed: '<i role="img" aria-label="Changed">›</i>' }
    const row = (t, f, type, change, id) => `<li class="${change || ''}"${changed(change === 'was' ? 'changed' : change)}${id ? ` data-id="${esc(t.id + '.' + f.name)}"${by(f)}` : ''}>${sign[change] || ''}<span>${esc(f.name)}</span><code class="type">${f.to && type.startsWith(f.to) ? `<span class="to">${esc(f.to)}</span>${esc(type.slice(f.to.length))}` : esc(type)}</code></li>`
    const field = (t, f) => { if (!f.type) throw new Error(`${t.id}.${f.name} has no type`); return f.was ? row(t, f, f.was, 'was') + row(t, f, f.type, 'changed', true) : row(t, f, f.type, f.change, true) }
    const type = t => `<section class="card${t.context ? ' context' : ''} ${t.change || ''}" data-id="${esc(t.id)}" tabindex="0"${changed(t.change)}${by(t)}><h4><span>${esc(t.id)}</span>${tag(t.change)}</h4><ul>${t.fields.map(f => field(t, f)).join('')}</ul></section>`
    const cols = [...new Set(d.types.map(t => t.at[0]))].sort((a, b) => a - b)
    return `<div class="draw relations${d.show === 'types' ? ' types' : ''}"${by(d)}><div class="linked graph" data-links="${esc(JSON.stringify(links))}"><svg class="links" aria-hidden="true"></svg>${cols.map(c => `<div class="col">${d.types.filter(t => t.at[0] === c).sort((a, b) => a.at[1] - b.at[1]).map(type).join('')}</div>`).join('')}</div></div>`
  },
  // Every field is one line: a sign, its name, its type.
  css: `
.graph{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:44px;align-items:start}.col{display:grid;gap:14px}.graph .card{position:relative;z-index:1}
.graph h4{display:flex;align-items:center;justify-content:space-between;gap:6px;height:40px;margin:0;padding:0 12px 0 22px;font-size:16px;border-bottom:1px solid var(--line)}.graph h4 .tag{margin:0}.graph ul{list-style:none;margin:0;padding:6px 0}
.graph li{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;height:29px;padding:0 12px 0 22px;font-size:15px;white-space:nowrap}.graph li>span{overflow:hidden;text-overflow:ellipsis}.graph li>i{position:absolute;left:8px;font-style:normal;font-weight:700}
.graph li code{font-family:inherit;color:var(--mute);font-size:14px;opacity:0;transition:opacity .15s}.types .graph code,.graph .card:hover code,.graph .card:focus code{opacity:1}@media(hover:none){.graph li code{opacity:1!important}}.graph .to{display:none}
.graph li.was{color:var(--mute)}.graph li:is(.gone,.was)>span,.graph li:is(.gone,.was)>code,.graph .card.gone h4>span,.graph .card.gone li>span{text-decoration:line-through}.graph li:is(.new,.gone,.changed),.graph li:is(.new,.gone,.changed) code,.graph .card.gone h4>span{color:var(--is)}.graph .card.gone li{color:var(--mute)}.graph li:is(.new,.changed)>span{font-weight:600}.graph .context{color:var(--mute)}.graph .context h4{font-weight:500}
@media(max-width:640px){.graph{gap:12px;grid-auto-flow:row;grid-template-columns:1fr}.col{gap:12px}.graph .links{display:none}.graph .to{display:inline}}`,
}
