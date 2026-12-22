import { esc, by, tag, changed } from '../html.mjs'
const arrow = (c, k) => { const a = Math.min(c.from, c.to), w = Math.abs(c.to - c.from); return `<span class="txt" style="left:${a / k * 100}%;width:${(w + 1) / k * 100}%">${esc(c.text)}${tag(c.change)}</span><i class="${c.to < c.from ? 'left' : 'right'}" style="left:${(a + .5) / k * 100}%;width:${w / k * 100}%"></i>` }
export default {
  title: 'Who asks whom, in what order',
  when: ['Calls between app, server, device or services changed', 'The order of work changed', 'An API with no screen'],
  example: { type: 'lanes', who: ['Lock', 'App', 'Server'], calls: [
    { from: 1, to: 2, text: 'End the ride' }, { from: 2, to: 1, text: 'Which station?', change: 'gone' }, { from: 1, to: 0, text: 'Lock' }, { from: 0, to: 1, text: 'Locked' }, { from: 1, to: 2, text: 'Send photo and place', change: 'new' }] },
  html: ({ who, calls, ...d }) => {
    const k = who.length, head = `<div class="who">${who.map(w => `<b class="node">${esc(w)}</b>`).join('')}</div>`
    return `<figure class="draw lanes" style="--k:${k};--end:${calls.length + 3}"${by(d)}><div class="cols"><figcaption class="was"><span>Before</span></figcaption><figcaption class="is"><span>Now</span><span>Difference</span></figcaption><i class="card was"></i><i class="card is"></i><div class="was">${head}</div><div class="is">${head}</div>
${calls.map((c, i) => `<div class="call was ${c.change || ''}" style="grid-row:${i + 3}"${c.change === 'gone' ? changed('gone') + by(c) : ''}>${c.change === 'new' ? '' : arrow(c, k)}</div><div class="call is ${c.change || ''}" style="grid-row:${i + 3}"${changed(c.change)}${by(c)}>${arrow(c, k)}</div>`).join('')}</div></figure>`
  },
  // In one drawing, Before fades and Now glides to the middle. Neither changes size, so nothing else moves.
  css: `
.cols{display:grid;grid-template-columns:1fr 1fr;column-gap:14px}.cols figcaption{grid-row:1;margin-bottom:8px;font-size:14px;font-weight:600;color:var(--mute)}.cols .card{grid-row:2/var(--end)}
.cols figcaption{position:relative}.cols figcaption.is>span{transition:opacity var(--t),visibility var(--t)}.cols figcaption.is>span+span,[data-compare=diff] .cols figcaption.is>span{opacity:0;visibility:hidden}.cols figcaption.is>span+span{position:absolute;left:0}[data-compare=diff] .cols figcaption.is>span+span{opacity:1;visibility:visible}
.cols>.was{grid-column:1;transition:opacity var(--t),visibility var(--t)}.cols>.is{grid-column:2;transition:translate var(--t)}.cols>div{position:relative;padding:0 8px}.cols>div:not(.call){grid-row:2}
.who{display:grid;grid-template-columns:repeat(var(--k),1fr);gap:6px;padding:12px 0 0}.who .node{text-align:center;padding:5px 2px;font-size:14px}
.call{display:grid;align-items:end;min-height:62px;padding-bottom:13px!important;border-radius:10px;background:linear-gradient(90deg,#0000 calc(50% - .75px),var(--line) 0 calc(50% + .75px),#0000 0) content-box 0 0/calc(100%/var(--k)) 100%}.call::before{content:"";position:absolute;inset:auto 8px 0;height:13px;background:linear-gradient(90deg,#0000 calc(50% - .75px),var(--line) 0 calc(50% + .75px),#0000 0) 0 0/calc(100%/var(--k)) 100%}
.call:nth-last-child(-n+2){margin-bottom:12px}
.call .txt{position:relative;text-align:center;font-size:14px;line-height:1.25;padding:6px 2px 7px;isolation:isolate}.call .txt::before{content:"";position:absolute;inset:3px 8%;background:var(--card);z-index:-1}
.call>i{position:absolute;bottom:10px;border-top:2px solid var(--mute);color:var(--mute);margin-inline:8px;box-sizing:content-box}.call>i{margin:0;translate:0}.call>i::after{content:"";position:absolute;top:-6px;border:solid #0000;border-width:5px 0}.call .right::after{right:0;border-left:9px solid}.call .left::after{left:0;border-right:9px solid}
.call:is(.is,.gone):is(.new,.gone,.changed)>i{border-color:var(--is);color:var(--is);border-width:2.5px}.call:is(.is,.gone):is(.new,.gone,.changed) .txt{color:var(--is);font-weight:600}.call.gone>i{border-top-style:dashed}
.call.gone.is>*{transition:opacity var(--t);opacity:0}[data-compare=diff] .call.gone.is>*{opacity:1}
[data-compare=diff] .cols>.was{opacity:0;visibility:hidden}[data-compare=diff] .cols>.is{translate:calc(-50% - 7px)}
@media(max-width:640px){.lanes .was,.lanes figcaption{display:none}.lanes .cols{grid-template-columns:1fr}.lanes .cols>.is{grid-column:1;translate:none!important}.call.gone.is>*{opacity:1}}`,
}
