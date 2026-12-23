import { esc, by } from '../html.mjs'
const hows = { counted: 'Counted', measured: 'Measured', estimated: 'Estimated' }
// unit: a word, or [one, many].
const unit = (u, v) => Array.isArray(u) ? u[v === 1 ? 0 : 1] : u
const n = v => esc(v.toLocaleString('en'))
export default {
  title: 'What it costs',
  when: ['Always, when a change alters: calls to a server, rows or queries for each request, paid use such as AI tokens, how long someone waits, download size, or build minutes', 'Leave it out when none of these changed'],
  example: { type: 'cost', items: [{ what: 'Calls to end a ride', unit: ['call', 'calls'], before: 4, now: 3, how: 'counted' }, { what: 'Storage for photos in a month', unit: 'GB', before: 0, now: 18, how: 'estimated', from: '60,000 rides, 0.3 MB each' }] },
  html: d => `<div class="draw card cost"${by(d)}>${d.items.map(i => { if (!hows[i.how]) throw new Error(`cost "${i.what}" must say how: counted, measured or estimated`)
    const m = Math.max(i.before, i.now) || 1, diff = i.now - i.before, c = diff > 0 ? 'more' : diff < 0 ? 'less' : ''
    return `<div class="${c}"${by(i)}><p><b>${esc(i.what)}</b><span>${hows[i.how]}${i.from ? `: ${esc(i.from)}` : ''}</span></p><strong>${diff ? `${n(Math.abs(diff))} ${esc(unit(i.unit, Math.abs(diff)))} ${diff > 0 ? 'more' : 'fewer'}` : 'The same'}</strong><p class="bars"><span>Before</span><i><u style="width:${i.before / m * 100}%"></u></i><span>${n(i.before)}</span><span>Now</span><i><u class="n" style="width:${i.now / m * 100}%"></u></i><span>${n(i.now)}</span></p></div>` }).join('')}</div>`,
  css: `
.cost{padding:4px 6px}.cost>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 16px;padding:14px 12px}.cost>div+div{border-top:1px solid var(--line)}.cost p{margin:0}.cost p>span{display:block;color:var(--mute);font-size:14px}.cost strong{font-size:19px;color:var(--mute)}.cost .less strong{color:var(--new)}.cost .more strong{color:var(--gone)}
.cost .bars{grid-column:1/-1;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:5px 10px;align-items:center}.cost .bars>span{color:var(--ink)}.cost .bars i{height:14px;border-radius:7px;background:var(--line);overflow:hidden}.cost u{display:block;height:100%;background:var(--mute)}.cost u.n{background:var(--new)}.cost .more u.n{background:var(--gone)}`,
}
