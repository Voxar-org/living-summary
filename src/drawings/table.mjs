import { esc, by, turned } from '../html.mjs'
const plain = { yes: 'Yes', no: 'No', '-': 'Not tried' }
const cell = c => { const o = typeof c === 'object' ? c : { v: c }, v = plain[o.v] ? o.v : 'text'; return [v === '-' ? 'nil' : v, o.text || plain[o.v] || o.v, o] }
// A cell is yes, no, - (not tried) or a text; { v, text, was, turns } says more.
export default {
  title: 'What exists, works or was tried where',
  when: ['Support differs between platforms, roles or versions', 'What was tested, and where', 'What is still missing'],
  example: { type: 'table', cols: ['Web', 'iPhone', 'Android'], rows: [
    { name: 'End a ride anywhere', cells: [{ v: 'yes', was: 'No' }, { v: 'yes', was: 'No' }, '-'] }, { name: 'Photo of the bike', cells: [{ v: 'no', text: 'No camera' }, 'yes', '-'] }, { name: 'Lock over Bluetooth', cells: ['no', 'yes', 'yes'] }] },
  html: d => `<div class="draw card"${by(d)}><table class="table" style="--k:${d.cols.length}"><thead><tr><td></td>${d.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r => `<tr><th scope="row"${by(r)}>${esc(r.name)}</th>${r.cells.map(c => { const [k, text, o] = cell(c); return `<td class="${k}"${by(o)}>${o.was ? turned({ was: o.was, now: text }) : esc(text)}</td>` }).join('')}</tr>`).join('')}</tbody></table></div>`,
  css: `
.table{width:100%;border-collapse:collapse;font-size:15px;table-layout:fixed}.table>thead td{width:36%}.table th,.table td{padding:11px 6px;text-align:center}.table tbody tr{border-top:1px solid var(--line)}.table thead th{font-weight:600;font-size:14px;line-height:1.25;vertical-align:bottom}.table tbody th{text-align:left;font-weight:400}.draw:has(>.table){padding:8px 18px}
.table td{border-radius:8px}.table .yes,.table .text{font-weight:600}.table .no{font-weight:600;color:var(--bad)}.table .nil{color:var(--mute)}
@media(max-width:640px){.table,.table tbody,.table thead{display:block}.table tr{display:grid;grid-template-columns:repeat(var(--k),1fr)}.table thead td{display:none}.table tbody th{grid-column:1/-1;padding:10px 0 0}.table td{padding:6px 2px 10px}.draw:has(>.table){padding:8px 14px}}`,
}
