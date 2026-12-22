import { esc, by, turned, mark, marks, changed } from '../html.mjs'
const kind = v => v === '-' ? 'nil' : marks[v] ? v : 'text'
const cell = c => { const o = typeof c === 'object' ? c : { v: c }, k = kind(o.v)
  const was = o.was == null ? '' : kind(o.was) === 'text' ? turned({ was: o.was }) : `<span class="old">${mark(kind(o.was), true)}<i></i></span>`
  return `<td class="${k}"${changed(o.was != null ? 'changed' : o.change)}${by(o)}><div>${was}${k === 'text' ? `<strong>${esc(o.v)}</strong>` : mark(k)}</div>${k !== 'text' && o.text ? `<small>${esc(o.text)}</small>` : ''}</td>` }
// A cell is yes, no, partly, - (not tried) or a text. { v, text, was, change, turns } says more: text is a word or two under the icon, was what it said before, change: 'new' that it had no answer before.
export default {
  title: 'What exists, works or was tried where',
  when: ['Support differs between platforms, roles or versions', 'What was tested, and where', 'What is still missing'],
  example: { type: 'table', cols: ['Web', 'iPhone', 'Android'], rows: [
    { name: 'End a ride anywhere', cells: [{ v: 'yes', was: 'no' }, { v: 'yes', was: 'no' }, '-'] }, { name: 'Photo of the bike', cells: [{ v: 'no', text: 'No camera' }, 'yes', '-'] }, { name: 'Lock over Bluetooth', cells: ['no', 'yes', { v: 'partly', text: 'Without sound' }] }] },
  html: d => { const cells = d.rows.flatMap(r => r.cells.map(cell)), k = d.cols.length
    return `<div class="draw card"${by(d)}><table class="table" style="--k:${k}"><thead><tr><td></td>${d.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.rows.map((r, i) => `<tr><th scope="row"${by(r)}>${esc(r.name)}</th>${cells.slice(i * k, i * k + k).join('')}</tr>`).join('')}</tbody></table>${cells.some(c => c.startsWith('<td class="nil"')) ? `<p class="key">${mark('nil')}${marks.nil}</p>` : ''}</div>` },
  css: `
.table{width:100%;border-collapse:collapse;font-size:15px;table-layout:fixed}.table>thead td{width:36%}.table th,.table td{padding:11px 6px;text-align:center}.table tbody tr{border-top:1px solid var(--line)}.table thead th{font-weight:600;font-size:14px;line-height:1.25;vertical-align:bottom}.table tbody th{text-align:left;font-weight:400}.draw:has(>.table){padding:8px 18px}
.table td{border-radius:8px}.table td>div{display:flex;align-items:center;justify-content:center;gap:7px}.table td small{display:block;margin-top:3px;font-size:14px;line-height:1.25}.table td>div{position:relative}.table .old{position:absolute;right:calc(50% + 21px);display:flex;align-items:center;gap:5px}.table .old .mark{width:18px;height:18px;opacity:.6}.table .old i{width:7px;height:7px;border:solid var(--mute);border-width:2px 2px 0 0;rotate:45deg}
.key{display:flex;align-items:center;gap:8px;margin:0;padding:10px 6px;border-top:1px solid var(--line);font-size:14px;color:var(--mute)}.key .mark{width:18px;height:18px}
@media(max-width:640px){.table,.table tbody,.table thead{display:block}.table tr{display:grid;grid-template-columns:repeat(var(--k),1fr)}.table thead td{display:none}.table tbody th{grid-column:1/-1;padding:10px 0 0}.table td{padding:6px 2px 10px}.draw:has(>.table){padding:8px 14px}}`,
}
