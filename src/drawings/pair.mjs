import { esc, by, src } from '../html.mjs'
import { screen } from '../screen.mjs'
const bill = (last, changed) => screen({ title: 'Your ride', h: 320, changed, lines: [['Time', '18 min'], ['Price', '24 kr'], last] })
// Circles help only while they point at a part of the picture.
const most = d => d.share > .5 || (d.circles || []).reduce((n, [, , w, h]) => n + w * h, 0) > 6000
// circles: [x, y, width, height] of each changed area, in % of the picture. share: how much of it changed, 0 to 1.
const shot = (d, img, cap) => `<button type="button" class="shot" data-cap="${cap}" aria-label="${cap}: ${esc(d.what)}. Open the picture"><img src="${src(img)}" alt="" width="${d.size[0]}" height="${d.size[1]}" loading="lazy">${cap !== 'Difference' && !most(d) ? (d.circles || []).map(([x, y, w, h]) => `<i class="circle" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></i>`).join('') : ''}</button>`
export default {
  title: 'A screen before and now',
  when: ['A screen or component looks different', 'Proving that a screen did not change'],
  example: { type: 'pair', what: 'The photo has its own row', size: [720, 640], share: 0.03, circles: [[3, 72.5, 94, 20]], before: bill(['Station', 'Central']), now: bill(['Photo', '1 attached', 1]), diff: bill(['Photo', '1 attached', 1], 1) },
  html: d => `<figure class="draw pair${d.diff ? ' differs' : ''}${d.size[1] > d.size[0] * 1.5 ? ' tall' : ''}"${by(d)}><figcaption><b><span>Before</span><span class="how"></span></b><span>${esc(d.what)}</span><b>Now</b></figcaption>
<div class="views" style="--r:${d.size[0]}/${d.size[1]}">${shot(d, d.before, 'Before')}${d.diff ? shot(d, d.diff, 'Difference') : ''}${shot(d, d.now, 'Now')}<i class="bar"></i><i class="hole"></i><input type="range" min="0" max="100" value="50" aria-label="Slide between before and now" tabindex="-1"></div></figure>`,
  // The pictures share one box, as high as two side by side, so the way to compare never moves the page.
  css: `
.pair figcaption{display:grid;grid-template-columns:1fr auto 1fr;gap:2px 14px;align-items:last baseline;margin-bottom:8px}
.pair figcaption b{font-size:14px;color:var(--mute)}.pair figcaption b:last-child{text-align:right}.pair figcaption>span{text-align:center;max-width:36ch;text-wrap:balance;font-weight:600}
.views{--g:14px;--w:calc((100% - var(--g))/2);--x:50%;position:relative}.pair.tall .views{max-width:480px;margin-inline:auto}.views::before{content:"";display:block;width:var(--w);aspect-ratio:var(--r)}
.views .shot{position:absolute;top:0;left:0;width:var(--w);clip-path:inset(0 0 0 0);transition:left var(--t),width var(--t),opacity var(--t),clip-path var(--t),visibility var(--t)}.views [data-cap=Now]{left:calc(100% - var(--w))}
.views [data-cap=Difference]{left:calc((100% - var(--w))/2);opacity:0;visibility:hidden}
.views .bar,.views input{position:absolute;opacity:0;visibility:hidden}.views .bar{top:0;bottom:0;left:calc((100% - var(--w))/2 + var(--w)*var(--p,.5));width:4px;margin-left:-2px;background:#fff;box-shadow:0 0 0 1px #0006;transition:opacity var(--t),visibility var(--t)}
.views .bar::after{content:"";position:absolute;top:50%;left:50%;width:34px;height:34px;translate:-50% -50%;border-radius:50%;background:#fff;box-shadow:0 1px 6px #0008}
.views input{top:0;left:calc((100% - var(--w))/2);width:var(--w);height:100%;margin:0;cursor:ew-resize;touch-action:pan-y}
[data-compare=diff] .differs .shot{width:calc((100% - 2*var(--g))/3)}[data-compare=diff] .differs [data-cap=Now]{left:calc((100% - 2*var(--g))/3*2 + 2*var(--g))}[data-compare=diff] .differs [data-cap=Difference]{left:calc((100% - 2*var(--g))/3 + var(--g));opacity:1;visibility:visible}
[data-compare=slider] .views .shot{left:calc((100% - var(--w))/2)}[data-compare=slider] .views [data-cap=Before]{z-index:1;clip-path:inset(0 calc(100% - var(--x)) 0 0)}
[data-compare=slider] .views .bar{z-index:2;opacity:1;visibility:visible}[data-compare=slider] .views input{z-index:3;visibility:visible}[data-compare=slider] .views:has(input:focus-visible) .bar::after{outline:3px solid var(--new)}
.views.live .shot{transition:none}
.pair figcaption b{position:relative}.pair figcaption b>span{transition:opacity var(--t),visibility var(--t)}.pair figcaption b>span+span,[data-compare=peek] .pair figcaption b>span{opacity:0;visibility:hidden}.pair figcaption b>span+span{position:absolute;left:0;bottom:0;white-space:nowrap}[data-compare=peek] .pair figcaption b>span+span{opacity:1;visibility:visible}
.how::before{content:"Point to see before"}@media(hover:none){.how::before{content:"Hold to see before"}}
/* Looking through: the old picture lies on the new one, cut to a hole (at --hx, --hy, and --s from its middle to its rim) that follows the pointer. */
@property --s{syntax:"<length>";inherits:true;initial-value:0px}
.views{transition:--s .16s}.views .hole{position:absolute;z-index:2;left:calc((100% - var(--w))/2 + var(--hx,0px));top:var(--hy,0px);width:calc(2*var(--s));height:calc(2*var(--s));translate:-50% -50%;border-radius:50%;box-shadow:0 0 0 3px #fff,0 0 0 4px #0006,0 6px 22px #0007;opacity:0;pointer-events:none}.views.live .hole{opacity:1}
[data-compare=peek] .views .shot{left:calc((100% - var(--w))/2);touch-action:pan-y;user-select:none;-webkit-touch-callout:none}[data-compare=peek] .views [data-cap=Before]{z-index:1;pointer-events:none;clip-path:inset(calc(var(--hy,0px) - var(--s)) calc(100% - var(--hx,0px) - var(--s)) calc(100% - var(--hy,0px) - var(--s)) calc(var(--hx,0px) - var(--s)) round var(--s))}
[data-compare=peek] .views [data-cap=Before]:focus-visible{clip-path:inset(0)}
.circle{position:absolute;border:3px solid var(--mark);border-radius:16px;box-shadow:0 0 0 2px #fff,inset 0 0 0 2px #fff;opacity:0;transition:opacity .2s;pointer-events:none}
.pair:hover .circle{opacity:1}@media(hover:none){.circle{opacity:1}}[data-compare=slider] .circle{opacity:0!important}
@media(max-width:640px){.pair figcaption{grid-template-columns:1fr 1fr}.pair figcaption>span{grid-area:1/1/2/3;max-width:none}.views{--g:8px}}`,
}
