import { esc, by, src, modes } from '../html.mjs'
import { screen } from '../screen.mjs'
const bill = (last, red) => screen({ title: 'Your ride', h: 320, red, lines: [['Time', '18 min'], ['Price', '24 kr'], last] })
// circles: [x, y, width, height] of each changed area, in % of the picture. share: how much of it changed, 0 to 1.
// Circles help only while they point at a part of the picture.
const most = d => d.share > .5 || (d.circles || []).reduce((n, [, , w, h]) => n + w * h, 0) > 6000
const shot = (d, img, cap) => `<button type="button" class="shot" data-cap="${cap}" aria-label="${cap}: ${esc(d.what)}. Open at full size"><img src="${src(img)}" alt="" width="${d.size[0]}" height="${d.size[1]}" loading="lazy">${cap !== 'Difference' && !most(d) ? (d.circles || []).map(([x, y, w, h]) => `<i class="circle" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></i>`).join('') : ''}</button>`
export default {
  title: 'A screen before and now',
  when: ['A screen or component looks different', 'Proving that a screen did not change'],
  example: { type: 'pair', what: 'The photo has its own row', size: [720, 640], share: 0.03, circles: [[3, 72.5, 94, 20]], before: bill(['Station', 'Central']), now: bill(['Photo', '1 attached', 1]), diff: bill(['Photo', '1 attached', 1], 1) },
  html: d => `<figure class="stage pair${d.size[1] > d.size[0] * 1.5 ? ' tall' : ''}" data-view="side"${by(d)}><figcaption><b>Before</b><span>${esc(d.what)}</span><b>Now</b></figcaption>
<div class="views">${shot(d, d.before, 'Before')}${d.diff ? shot(d, d.diff, 'Difference') : ''}${shot(d, d.now, 'Now')}
<div class="slide"><img src="${src(d.now)}" alt="Now" width="${d.size[0]}" height="${d.size[1]}"><img class="over" src="${src(d.before)}" alt="Before" width="${d.size[0]}" height="${d.size[1]}"><i class="bar"></i><input type="range" min="0" max="100" value="50" aria-label="Slide between before and now"></div></div>
${modes([['side', 'Side by side'], ...(d.diff ? [['diff', 'Difference']] : []), ['slider', 'Slider']], 'side')}</figure>`,
  css: `
.pair figcaption{display:grid;grid-template-columns:1fr auto 1fr;gap:4px 14px;align-items:end;margin-bottom:10px}
.pair figcaption b:last-child{text-align:right}.pair figcaption span{text-align:center;max-width:34ch;text-wrap:balance}
.views{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}.pair.tall .views{max-width:520px;margin-inline:auto}
.pair [data-cap=Difference],.slide{display:none}
.pair[data-view=diff] .views{grid-template-columns:1fr 1fr 1fr;max-width:none}.pair[data-view=diff] [data-cap=Difference]{display:block}
.pair[data-view=slider] .views{grid-template-columns:minmax(0,460px);justify-content:center}.pair[data-view=slider] .shot{display:none}.pair[data-view=slider] .slide{display:block}
.slide{--x:50%;position:relative;border-radius:12px;overflow:hidden;touch-action:pan-y}.slide .over{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--x)) 0 0)}
.slide .bar{position:absolute;inset:0 auto 0 var(--x);width:4px;margin-left:-2px;background:#fff;box-shadow:0 0 0 1px #0005}
.slide .bar::after{content:"";position:absolute;top:50%;left:50%;width:38px;height:38px;translate:-50% -50%;border-radius:50%;background:#fff;box-shadow:0 1px 6px #0007}
.slide input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}.slide:has(input:focus-visible){outline:3px solid #fff}
.circle{position:absolute;border:3px solid #ff1f6b;border-radius:16px;box-shadow:0 0 0 2px #fff,inset 0 0 0 2px #fff;opacity:0;transition:opacity .2s;pointer-events:none}
.pair:hover .circle,.pair:focus-within .circle{opacity:1}@media(hover:none){.circle{opacity:1}}
@media(max-width:640px){.pair figcaption{grid-template-columns:1fr 1fr}.pair figcaption span{grid-area:1/1/2/3;max-width:none}.views{gap:8px}}`,
}
