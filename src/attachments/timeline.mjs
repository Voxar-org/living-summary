import { esc, by, tag, changed } from '../html.mjs'
// when: 'before' or 'now' is a track that is there to be compared with another: the first is gone, the second new.
// Several things on the same time line. A mark is a point (at), or lasts (at, to).
export default {
  title: 'What happens when',
  when: ['Several things happen at once, or wait for each other', 'Retries and time limits', 'One thing alone only when its timing needs attention: otherwise write it'],
  example: { type: 'timeline', unit: 's', max: 12, tracks: [
    { name: 'Rider', marks: [{ at: 0, text: 'Presses End ride' }] }, { name: 'Lock', marks: [{ at: 1, to: 4, text: 'Closes' }] }, { name: 'Photo', change: 'new', marks: [{ at: 4, to: 9, text: 'Is taken and sent' }] }, { name: 'Server', marks: [{ at: 9, to: 11, text: 'Ends the ride' }] }] },
  html: d => { const x = v => v / d.max * 100, how = t => t.change || { before: 'gone', now: 'new' }[t.when] || ''
    return `<div class="draw card time"${by(d)}>${d.tracks.map(t => `<div class="track ${how(t)}"${changed(how(t))}${by(t)}><span>${esc(t.name)}${tag(t.change)}</span><div>${t.marks.map(m => `<i class="${m.to == null ? 'dot' : 'span'}" style="left:${x(m.at)}%;${m.to == null ? '' : `width:${x(m.to - m.at)}%`}"></i>${m.text ? `<small style="${x(m.at) > 55 ? `right:${100 - x(m.to ?? m.at)}%;text-align:right` : `left:${x(m.at)}%`}">${esc(m.text)}</small>` : ''}`).join('')}</div></div>`).join('')}<div class="track axis"><span></span><div>${[0, .25, .5, .75, 1].map(p => `<small style="left:${p * 100}%">${+(d.max * p).toFixed(1)} ${esc(d.unit)}</small>`).join('')}</div></div></div>` },
  css: `
.time{padding:16px 34px 12px 16px;--c:var(--mute)}.track{display:grid;grid-template-columns:120px 1fr;gap:16px;align-items:center;padding:4px 0}.track:is(.new,.gone,.changed){--c:var(--is)}.track>span{font-weight:600;font-size:15px}
.track>div{position:relative;height:54px;background:linear-gradient(90deg,var(--line) 1px,#0000 0) 0 0/25% 100%;border-right:1px solid var(--line)}.track>div>i{position:absolute;bottom:8px;height:16px;background:var(--c);border-radius:8px}.track.changed>div>i{background:var(--yellow);box-shadow:inset 0 0 0 1.5px var(--is)}.track .dot{width:16px;margin-left:-8px}
.track small{position:absolute;top:4px;font-size:14px;line-height:1.3;white-space:nowrap;padding:0 3px;color:var(--ink)}.axis>div{height:26px;background:none;border:0}.axis small{color:var(--mute);translate:-50%}
@media(max-width:640px){.track{grid-template-columns:1fr;gap:2px}.time{padding-inline:22px}}`,
}
