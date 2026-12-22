import { esc, by, turned } from '../html.mjs'
const plain = { yes: 'Yes', no: 'No', '-': 'Not tried' }
const cell = c => { const o = typeof c === 'object' ? c : { v: c }, v = plain[o.v] ? o.v : 'text'; return [v === '-' ? 'nil' : v, o.text || plain[o.v] || o.v, o] }
// A cell is yes, no, - (not tried) or a text; { v, text, was, turns } says more.
export default {
  title: 'What exists, works or was tried where',
  when: ['Support differs between platforms, roles or versions', 'What was tested, and where', 'What is still missing'],
  example: { type: 'table', cols: ['Web', 'iPhone', 'Android'], rows: [
    { name: 'End a ride anywhere', cells: [{ v: 'yes', was: 'No' }, { v: 'yes', was: 'No' }, '-'] }, { name: 'Photo of the bike', cells: [{ v: 'no', text: 'No camera' }, 'yes', '-'] }, { name: 'Lock over Bluetooth', cells: ['no', 'yes', 'yes'] }] },
  html: d => `<div class="stage"${by(d)}><table class="panel table" style="--k:${d.cols.length}"><thead><tr><td></td>${d.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r => `<tr><th scope="row"${by(r)}>${esc(r.name)}</th>${r.cells.map(c => { const [k, text, o] = cell(c); return `<td class="${k}"${by(o)}>${o.was ? turned({ was: o.was, now: text }) : esc(text)}</td>` }).join('')}</tr>`).join('')}</tbody></table></div>`,
  css: `
.table{width:100%;border-spacing:5px;font-size:15px;table-layout:fixed}.table>thead td{width:34%}.table th{font-weight:600;padding:6px 4px}.table tbody th{text-align:left;font-weight:500;padding-left:6px}
.table td{padding:9px 5px;text-align:center;border-radius:8px;font-weight:600}.table td.yes{background:var(--addbg);color:var(--add)}.table td.no{background:var(--delbg);color:var(--del)}.table td.nil{border:1.5px dashed var(--line);color:var(--mute);font-weight:400}.table td.text{background:var(--soft)}
.table .turned{justify-content:center}
@media(max-width:640px){.table{padding:4px 8px 10px}.table,.table tbody{display:block}.table tr{display:grid;grid-template-columns:repeat(var(--k),1fr);gap:4px}.table thead{display:block;position:static}.table thead td{display:none}.table tbody tr{margin-top:8px}.table tbody th{grid-column:1/-1;padding:4px 2px 0}.table thead th{font-size:14px}}`,
}
