import { esc, by, tag, modes } from '../html.mjs'
const N = '<span class="none"></span>'
const arrow = (c, k) => { const a = Math.min(c.from, c.to), w = Math.abs(c.to - c.from); return `<span class="txt" style="left:${a / k * 100}%;width:${(w + 1) / k * 100}%">${esc(c.text)}${tag(c.change)}</span><i class="${c.to < c.from ? 'left' : 'right'}" style="left:${(a + .5) / k * 100}%;width:${w / k * 100}%"></i>` }
export default {
  title: 'Who asks whom, in what order',
  when: ['Calls between app, server, device or services changed', 'The order of work changed', 'An API with no screen'],
  example: { type: 'lanes', who: ['Lock', 'App', 'Server'], calls: [
    { from: 1, to: 2, text: 'End the ride' }, { from: 2, to: 1, text: 'Which station?', change: 'gone' }, { from: 1, to: 0, text: 'Lock' }, { from: 0, to: 1, text: 'Locked' }, { from: 1, to: 2, text: 'Send photo and place', change: 'new' }] },
  html: ({ who, calls, ...d }) => {
    const k = who.length, head = `<div class="who">${who.map(w => `<b>${esc(w)}</b>`).join('')}</div>`
    return `<figure class="stage lanes" style="--k:${k};--end:${calls.length + 3}" data-view="side"${by(d)}><div class="cols"><figcaption class="was">Before</figcaption><figcaption class="is">Now</figcaption><i class="panel was"></i><i class="panel is"></i><div class="was">${head}</div><div class="is">${head}</div>
${calls.map((c, i) => `<div class="call was ${c.change || ''}" style="grid-row:${i + 3}"${c.change === 'gone' ? by(c) : ''}>${c.change === 'new' ? N : arrow({ ...c, change: c.change === 'gone' ? 'gone' : '' }, k)}</div><div class="call is ${c.change || ''}" style="grid-row:${i + 3}"${by(c)}>${arrow(c, k)}</div>`).join('')}</div>${modes([['side', 'Side by side'], ['one', 'In one']], 'side')}</figure>`
  },
  css: `
.cols{display:grid;grid-template-columns:1fr 1fr;column-gap:14px}.cols figcaption{grid-row:1;margin-bottom:8px;font-weight:700}.cols .panel{grid-row:2/var(--end);background:var(--card);border-radius:14px}.cols .panel.was{grid-column:1}.cols .panel.is{grid-column:2}
.cols>div{position:relative;color:var(--ink);margin:0 8px}.cols>div.was{grid-column:1}.cols>div.is{grid-column:2}.cols>div:not(.call){grid-row:2}
.who{display:grid;grid-template-columns:repeat(var(--k),1fr);gap:6px;padding:10px 0}.who b{text-align:center;padding:5px 2px;border-radius:8px;background:var(--soft);font-size:14px}
.call{display:grid;align-items:end;min-height:58px;padding-bottom:13px;border-radius:10px;background:linear-gradient(90deg,#0000 calc(50% - 1px),var(--line) 0 calc(50% + 1px),#0000 0) 0 0/calc(100%/var(--k)) 100%}
.call:nth-last-child(-n+2){margin-bottom:12px}
.call .txt{position:relative;text-align:center;font-size:14px;line-height:1.25;padding:6px 2px 7px}.call .txt::before{content:"";position:absolute;inset:3px 8%;background:var(--card);opacity:.9;z-index:0;border-radius:6px}.call .txt{isolation:isolate}.call .txt::before{z-index:-1}
.call>i{position:absolute;bottom:10px;border-top:2.5px solid var(--mute);color:var(--mute)}.call>i::after{content:"";position:absolute;top:-6.5px;border:solid #0000;border-width:5.5px 0}.call .right::after{right:0;border-left:9px solid}.call .left::after{left:0;border-right:9px solid}
.call.new.is>i{border-color:var(--add);color:var(--add)}.call.gone>i{border-top-style:dashed;border-color:var(--del);color:var(--del)}.call.new.is .txt{color:var(--add);font-weight:600}.call.gone .txt{color:var(--del)}
.lanes[data-view=side] .call.gone.is>i{display:none}.lanes[data-view=side] .call.gone.is .txt{visibility:hidden}
.lanes[data-view=side] .call.gone.is::after{content:"Gone"}
.lanes[data-view=side] .call.new.was::after{content:"Not there"}
.lanes[data-view=side] .call.gone.is::after,.lanes[data-view=side] .call.new.was::after{position:absolute;bottom:14px;left:50%;translate:-50%;padding:2px 10px;background:var(--card);font-size:14px;color:var(--mute)}
.lanes[data-view=one] .was,.lanes[data-view=one] figcaption{display:none}.lanes[data-view=one] .cols{grid-template-columns:minmax(0,560px);justify-content:center}.lanes[data-view=one] .cols>.is{grid-column:1}
@media(max-width:640px){.lanes .was,.lanes figcaption,.lanes .seg{display:none}.lanes .cols{grid-template-columns:1fr}.lanes .cols>.is{grid-column:1}
.lanes[data-view=side] .call.gone.is>i{display:block}.lanes[data-view=side] .call.gone.is .txt{visibility:visible}.lanes[data-view=side] .call.gone.is::after{content:none}}`,
}
