import { esc, by, src } from '../html.mjs'
import { screen } from '../screen.mjs'
const bill = (last, changed) => screen({ title: 'Your ride', changed, lines: [['Time', '18 min'], ['Price', '24 kr'], last] })
// Circles help only while they point at a part of the picture.
const most = (d, list) => d.mark ? false : d.share > .5 || list.reduce((n, [, , w, h]) => n + w * h, 0) > 6000
// A pair is about a page, also when a single part of it came or went: the page is what changed for whoever uses it.
// So the pictures show the page from its top, and the line above says what happened to it, never only how it is.
// what: what was added, removed, moved or replaced ("Home depot removed"). page: the rest of the sentence, from, to or on which page.
// circles: { before: what is gone, now: what is new }, each [x, y, width, height] in % of the picture, and 'changed' last when the same place holds something else. share: how much changed, 0 to 1. compare.mjs measures both.
// mark: the same as circles, given instead of what was measured, when less than all that differs is what matters.
const shot = (d, img, cap) => { const list = d.circles?.[cap.toLowerCase()] || []; return `<button type="button" class="shot" data-cap="${cap}" aria-label="${cap}: ${esc(d.what)} ${esc(d.page)}. Open the picture"><img src="${src(img)}" alt="" width="${esc(d.size[0])}" height="${esc(d.size[1])}" loading="lazy">${most(d, list) ? '' : list.map(([x, y, w, h, change = cap === 'Now' ? 'new' : 'gone']) => `<i class="circle ${esc(change)}${h * d.size[1] < 11 * d.size[0] ? ' thin' : ''}" style="left:${+x || 0}%;top:${+y || 0}%;width:${+w || 0}%;height:${+h || 0}%"></i>`).join('')}</button>` }
export default {
  title: 'A screen before and now',
  when: ['A page looks different', 'A part came to a page, went from it or moved: show the page, not the part', 'Proving that a screen did not change'],
  example: { type: 'pair', what: 'Station replaced by photo', page: 'on the bill', size: [720, 1280], share: 0.03, circles: { before: [[3, 36.2, 94, 10, 'changed']], now: [[3, 36.2, 94, 10, 'changed']] }, before: bill(['Station', 'Central']), now: bill(['Photo', '1 attached', 1]), diff: bill(['Photo', '1 attached', 1], 1) },
  html: d => { if (!d.page) throw new Error(`pair "${d.what}" does not name its page`)
    for (const m of Object.values(d.mark || {}).flat()) if (!Array.isArray(m) || m.length < 4 || !m.slice(0, 4).every(n => typeof n === 'number' && n >= 0 && n <= 100)) throw new Error(`pair "${d.what}": a mark is [x, y, width, height] in % of the picture, in a list: { "now": [[10, 40, 80, 20]] }`)
    return `<figure class="draw pair${d.diff ? ' differs' : ''}${d.size[1] > d.size[0] * 1.2 ? ' tall' : ''}" style="--long:${d.size[1] / d.size[0]}"${by(d)}><figcaption><b><span>Before</span><span class="how"></span></b><span>${esc(d.what)} <span>${esc(d.page)}</span></span><b>Now</b></figcaption>
<div class="views" style="--r:${+d.size[0] || 0}/${+d.size[1] || 0}">${shot(d, d.before, 'Before')}${d.diff ? shot(d, d.diff, 'Difference') : ''}${shot(d, d.now, 'Now')}<i class="bar"></i><i class="hole"></i><input type="range" min="0" max="100" value="50" aria-label="Slide between before and now" tabindex="-1"></div></figure>` },
  // A picture has one size, however it is compared, so nothing moves. Both have a frame as tall as the taller one, and lie in it from the top. Where they lie on each other, the shorter one is empty below its end, so that the other one is not taken for it. Tall ones leave room for three beside each other; of others, and on a phone, the difference takes the place of the old one.
  css: `
.pair{--g:14px;--w:calc((100cqi - var(--g))/2);--mid:calc(50% - var(--w)/2);container-type:inline-size}.pair.tall{--w:min(240px,(100cqi - 2*var(--g))/3,620px/var(--long))}
.pair figcaption{width:calc(2*var(--w) + var(--g));margin-inline:auto;transition:width var(--t);display:grid;grid-template-columns:1fr auto 1fr;gap:2px 14px;align-items:last baseline;margin-bottom:8px}
.pair figcaption b{font-size:14px;color:var(--mute)}.pair figcaption b:last-child{text-align:right}.pair figcaption>span{text-align:center;max-width:calc(2*var(--w) + var(--g) - 130px);text-wrap:balance;font-weight:600}.pair figcaption>span>span{font-weight:400}
.views{--x:50%;position:relative}.views::before{content:"";display:block;width:var(--w);aspect-ratio:var(--r)}
.views .shot{position:absolute;top:0;height:100%;left:calc(50% - var(--w) - var(--g)/2);width:var(--w);clip-path:inset(0 0 0 0);transition:left var(--t),opacity var(--t),clip-path var(--t),visibility var(--t)}.views [data-cap=Now]{left:calc(50% + var(--g)/2)}
.tall .views [data-cap=Difference]{left:var(--mid)}.views [data-cap=Difference]{opacity:0;visibility:hidden}
.views .bar,.views input{position:absolute;opacity:0;visibility:hidden}.views .bar{top:0;bottom:0;left:calc(var(--mid) + var(--w)*var(--p,.5));width:4px;margin-left:-2px;background:#fff;box-shadow:0 0 0 1px #0006;transition:opacity var(--t),visibility var(--t)}
.views .bar::after{content:"";position:absolute;top:50%;left:50%;width:34px;height:34px;translate:-50% -50%;border-radius:50%;background:#fff;box-shadow:0 1px 6px #0008}
.views input{top:0;left:var(--mid);width:var(--w);height:100%;margin:0;cursor:ew-resize;touch-action:pan-y}
[data-compare=diff] .differs [data-cap=Difference]{opacity:1;visibility:visible}
@media(min-width:640.02px){[data-compare=diff] .differs.tall figcaption{width:calc(3*var(--w) + 2*var(--g))}[data-compare=diff] .differs.tall [data-cap=Before]{left:calc(var(--mid) - var(--w) - var(--g))}[data-compare=diff] .differs.tall [data-cap=Now]{left:calc(var(--mid) + var(--w) + var(--g))}}
[data-compare=diff] .differs:not(.tall) [data-cap=Before]{opacity:0;visibility:hidden}
/* A button has what is in it in its middle. */
.views .shot img{position:absolute;top:0;left:0}
:is([data-compare=slider],[data-compare=peek]) .views .shot{background:var(--card)}
[data-compare=slider] .views .shot{left:var(--mid)}[data-compare=slider] .views [data-cap=Before]{z-index:1;clip-path:inset(0 calc(100% - var(--x)) 0 0)}
[data-compare=slider] .views .bar{z-index:2;opacity:1;visibility:visible}[data-compare=slider] .views input{z-index:3;visibility:visible}[data-compare=slider] .views:has(input:focus-visible) .bar::after{outline:3px solid var(--ink)}
.views.live .shot{transition:none}
.pair figcaption b{position:relative}.pair figcaption b>span{transition:opacity var(--t),visibility var(--t)}.pair figcaption b>span+span,[data-compare=peek] .pair figcaption b>span,[data-compare=diff] .differs:not(.tall) figcaption b>span{opacity:0;visibility:hidden}.pair figcaption b>span+span{position:absolute;left:0;bottom:0;white-space:nowrap}[data-compare=peek] .pair figcaption b>span+span,[data-compare=diff] .differs:not(.tall) figcaption b>span+span{opacity:1;visibility:visible}
.how::before{content:"Point to see before"}@media(hover:none){.how::before{content:"Hold to see before"}}[data-compare=diff] .how::before{content:"Difference"}
/* Looking through: the old picture lies on the new one, cut to a hole (at --hx, --hy, and --s from its middle to its rim) that follows the pointer. */
@property --s{syntax:"<length>";inherits:true;initial-value:0px}
.views{transition:--s .16s}.views .hole{position:absolute;z-index:2;left:calc(var(--mid) + var(--hx,0px));top:var(--hy,0px);width:calc(2*var(--s));height:calc(2*var(--s));translate:-50% -50%;border-radius:50%;box-shadow:0 0 0 3px #fff,0 0 0 4px #0006,0 6px 22px #0007;opacity:0;pointer-events:none}.views.live .hole{opacity:1}
[data-compare=peek] .views .shot{left:var(--mid);touch-action:pan-y;user-select:none;-webkit-touch-callout:none}[data-compare=peek] .views [data-cap=Before]{z-index:1;pointer-events:none;clip-path:inset(calc(var(--hy,0px) - var(--s)) calc(100% - var(--hx,0px) - var(--s)) calc(100% - var(--hy,0px) - var(--s)) calc(var(--hx,0px) - var(--s)) round var(--s))}
[data-compare=peek] .views [data-cap=Before]:focus-visible{clip-path:inset(0)}
/* The same for as long as a key is held (lens.js), laid on the picture that is pointed at. */
.lens{position:absolute;z-index:4;pointer-events:none;transition:--s .16s}.lens img{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:contain;object-position:top;background:var(--card);border-radius:12px}.lens[data-how=diff] .rim{opacity:0}.lens .rim{position:absolute;left:var(--hx);top:var(--hy)}
[data-how=glass] img{clip-path:circle(var(--s) at var(--hx) var(--hy))}[data-how=glass] .rim{width:calc(2*var(--s));height:calc(2*var(--s));translate:-50% -50%;border-radius:50%;box-shadow:0 0 0 3px #fff,0 0 0 4px #0006,0 6px 22px #0007}[data-how=divide] .rim{top:0;bottom:0;width:4px;margin-left:-2px;background:#fff;box-shadow:0 0 0 1px #0006}
/* The line lies outside what it goes around. Around one line of text it is thinner, since the next line is close. */
.shot .circle{box-sizing:content-box;padding:2px;margin:-5px}.shot .thin{padding:1px 3px;margin:-3px -5px;border-width:2px;border-radius:9px;box-shadow:none}
[data-compare=slider] .pair .circle{opacity:0!important}
@media(max-width:640px){.pair figcaption{grid-template-columns:1fr 1fr}.pair figcaption>span{grid-area:1/1/2/3;max-width:none}.pair{--g:8px}.pair.tall{--w:calc((100cqi - var(--g))/2)}.tall .views [data-cap=Difference]{left:calc(50% - var(--w) - var(--g)/2)}[data-compare=diff] .differs [data-cap=Before],[data-compare=diff] .differs figcaption b>span{opacity:0;visibility:hidden}[data-compare=diff] .differs figcaption b>span+span{opacity:1;visibility:visible}}`,
}
