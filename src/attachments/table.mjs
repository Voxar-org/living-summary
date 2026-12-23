import { esc, by, turned, mark, marks, changed } from '../html.mjs'
const kind = v => v === '-' ? 'nil' : ['yes', 'no', 'partly', 'na'].includes(v) ? v : 'text'
// The kinds of reason that something was not tried. More are added here, with a name and an icon in html.mjs.
const reasons = ['skipped', 'blocked', 'tests', 'unknown']
// An earlier version saved some cells letter by letter: { 0: 'n', 1: 'o' }.
const full = c => typeof c !== 'object' ? { v: c } : '0' in c ? { ...c, v: Object.keys(c).filter(k => /^\d+$/.test(k)).map(k => c[k]).join('') } : c
const cell = c => { const o = full(c), k = kind(o.v), why = k === 'nil' ? o.why : undefined; if (why && !reasons.includes(why)) throw new Error(`"${why}" is not why something was not tried: ${reasons.join(', ')}`)
  const more = o.text || (why && marks[why])
  const was = o.was == null ? '' : kind(o.was) === 'text' ? turned({ was: o.was }) : `<span class="old">${mark(kind(o.was), true)}<i></i></span>`
  return `<td class="${k}"${changed(o.was != null ? 'changed' : o.change)}${by(o)}><div>${was}${k === 'text' ? `<strong>${esc(o.v)}</strong>` : mark(k, false, why)}</div>${k !== 'text' && more ? `<small>${esc(more)}</small>` : ''}</td>` }
// A cell is yes, no, partly, na (does not apply), - (not tried) or a text. { v, why, text, was, change, turns } says more: why is the kind of reason that it was not tried, text is a word or two under the icon, was what it said before, change: 'new' that it had no answer before.
export default {
  title: 'What exists, works or was tried where',
  when: ['Support differs between platforms, roles or versions', 'What was tested, and where', 'What is still missing'],
  example: { type: 'table', cols: ['Web', 'iPhone', 'Android'], rows: [
    { name: 'End a ride anywhere', cells: [{ v: 'yes', was: 'no' }, { v: 'yes', was: 'no' }, { v: '-', why: 'blocked', text: 'No phone here' }] }, { name: 'Photo of the bike', cells: [{ v: 'no', text: 'No camera' }, 'yes', { v: '-', why: 'skipped', text: 'Same code as iPhone' }] }, { name: 'Lock over Bluetooth', cells: ['no', 'yes', { v: 'partly', text: 'Without sound' }] }] },
  // What an agent gives has to say why. What was saved before is drawn as it is.
  given: d => { for (const r of d.rows || []) for (const [i, c] of (r.cells || []).entries()) if (full(c).v === '-' && !full(c).why) throw new Error(`Why was "${r.name}, ${d.cols?.[i]}" not tried? Give it as { "v": "-", "why": "<kind>", "text": "<the reason, in a few words>" }, where the kind is one of: ${reasons.map(w => `${w} (${marks[w].toLowerCase()})`).join(', ')}. What it can never have is "na".`) },
  html: d => { const cells = d.rows.flatMap(r => r.cells.map(cell)), k = d.cols.length
    // An icon is explained when its name stands in no cell.
    const left = d.rows.flatMap(r => r.cells.map(full)).filter(o => o.v === '-'), keys = [...new Set(left.filter(o => !o.why).map(() => 'nil')), ...reasons.filter(w => left.some(o => o.why === w) && left.every(o => o.why !== w || o.text))]
    return `<div class="draw card"${by(d)}><table class="table" style="--k:${k}"><thead><tr><td></td>${d.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.rows.map((r, i) => `<tr><th scope="row"${by(r)}>${esc(r.name)}</th>${cells.slice(i * k, i * k + k).join('')}</tr>`).join('')}</tbody></table>${keys.length ? `<p class="key">${keys.map(w => `<span>${mark('nil', false, w === 'nil' ? undefined : w)}${marks[w]}</span>`).join('')}</p>` : ''}</div>` },
  css: `
.table{width:100%;border-collapse:collapse;font-size:15px;table-layout:fixed}.table>thead td{width:36%}.table th,.table td{padding:11px 6px;text-align:center}.table tbody tr{border-top:1px solid var(--line)}.table thead th{font-weight:600;font-size:14px;line-height:1.25;vertical-align:bottom}.table tbody th{text-align:left;font-weight:400}.draw:has(>.table){padding:8px 18px}
.table td{border-radius:8px}.table td>div{display:flex;align-items:center;justify-content:center;gap:7px}.table td small{display:block;margin-top:3px;font-size:14px;line-height:1.25}.table td>div{position:relative}.table .old{position:absolute;right:calc(50% + 21px);display:flex;align-items:center;gap:5px}.table .old .mark{width:18px;height:18px;opacity:.6}.table .old i{width:7px;height:7px;border:solid var(--mute);border-width:2px 2px 0 0;rotate:45deg}
.key span{display:flex;align-items:center;gap:8px}/* Large enough for the reason inside. */
.table td .mark{width:28px;height:28px}.key{display:flex;flex-wrap:wrap;gap:6px 22px;margin:0;padding:10px 6px;border-top:1px solid var(--line);font-size:14px;color:var(--mute)}.key .mark{width:18px;height:18px}
@media(max-width:640px){.table,.table tbody,.table thead{display:block}.table tr{display:grid;grid-template-columns:repeat(var(--k),1fr)}.table thead td{display:none}.table tbody th{grid-column:1/-1;padding:10px 0 0}.table td{padding:6px 2px 10px}.draw:has(>.table){padding:8px 14px}}`,
}
