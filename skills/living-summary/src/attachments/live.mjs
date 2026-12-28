import { esc, by, src } from '../html.mjs'
import { screen } from '../screen.mjs'
// What is live, in the order of what a reader would rather have.
const kinds = { app: 'Live app', page: 'Live page', component: 'Live component', design: 'Live design' }
export const sides = d => ['before', 'now'].filter(k => d[k])
// The name of a copied app is that of a folder, and its path is put after an address. Both may come from a file that somebody else made.
export const COPY = /^[0-9a-f]{16}$/, PATH = /^\/(?![/\\])/
export function goodCopy({ copy, path = '/' }) { if (typeof copy !== 'string' || !COPY.test(copy)) throw new Error(`${JSON.stringify(copy)} is not the name of a copied app`); if (typeof path !== 'string' || !PATH.test(path)) throw new Error(`The path ${JSON.stringify(path)} is not one that begins with "/"`) }
// Said before anything is copied, and again when it is drawn.
export function fits(d) {
  if (!d.what) throw new Error('A live view needs "what": what happened, as in a pair')
  if (!kinds[d.shows]) throw new Error(`live "${d.what}": "shows" is not app, page, component or design`)
  if (!d.now) throw new Error(`live "${d.what}" has no "now"`)
  if (!Array.isArray(d.size) || d.size.length !== 2 || !d.size.every(n => Number.isInteger(n) && n >= 100 && n <= 4000)) throw new Error(`live "${d.what}": "size" is the width and the height that the app is made for, such as [390, 844]`)
  if (d.heavy !== undefined && typeof d.heavy !== 'boolean') throw new Error(`live "${d.what}": "heavy" is true or false`)
}
const picture = (s, [w, h]) => `<picture>${s.dark ? `<source srcset="${src(s.dark)}" media="(prefers-color-scheme:dark)">` : ''}<img src="${src(s.img)}" alt="" width="${w}" height="${h}" loading="lazy"></picture>`
// The address is opened by the page and by a link on it, and may come from a file that somebody else made.
const side = (d, k, two) => { const s = d[k], cap = k === 'now' ? 'Now' : 'Before', where = /^https?:\/\//i.test(s.address || '') ? ` data-address="${esc(s.address)}" data-wait="${+s.wait || 0}"` : s.copy ? ` data-copy="${esc(s.copy)}" data-path="${esc(s.path)}"` : ''
  return `<section class="live-side" data-side="${k}" data-state="wait"${d.heavy === true ? ' data-heavy' : ''}${where}${k === 'now' && /^https:\/\//i.test(d.artifact || '') ? ` data-artifact="${esc(d.artifact)}"` : ''} aria-label="${esc(`${two ? cap + ': ' : ''}${d.what} ${d.page || ''}`.trim())}"><p class="live-top">${two ? `<b>${cap}</b>` : ''}<span class="live-is" role="status" data-live="${kinds[d.shows]}">${kinds[d.shows]}</span></p>
<div class="live-window"><button type="button" class="shot" data-cap="${cap}" aria-label="${cap}: ${esc(d.what)}. Open the picture" inert>${picture(s, d.size)}</button><span class="live-tap" aria-hidden="true">Tap to use</span></div>
<p class="live-acts"><button type="button" data-play="${d.heavy === true ? 'Play' : 'Stop'}" data-off></button><button type="button" data-again>Start over</button><a data-tab target="_blank" rel="noopener">Open full size</a></p></section>` }
// One of the two at a time, in the same place, where both have no room beside each other.
const oneAtATime = d => `${d} .live-sides{--share:100cqi;grid-template-columns:auto}${d} .live-side{grid-area:1/1}${d} .live-switch{display:flex}${d} .live-top b{display:none}${d}[data-show=now] [data-side=before],${d}[data-show=before] [data-side=now]{opacity:0;visibility:hidden}`
export default {
  title: 'The app itself, to use on the page',
  when: ['A change touches a screen: beside the pair, never instead of it', 'The reader should try it and not only see it'],
  note: `Show the first of these that can be made, and say which in "shows": the whole app ("app"), a page of it ("page"), a component ("component"), a component from the design system ("design").
Give a "folder" of static files (a web build with made-up data, or a component gallery's build). It is copied, so it works for as long as the summary does. Only when there is none, the "address" of a development server on this computer: { "address": "http://localhost:8081/bill" }. "before" is optional.
"heavy": true when it would slow the reader's computer down: 3D, a game, video, a map, something that always moves, or a large download. It then waits for Play; the others start by themselves.
"size" is the window that the app is made for. "path" is the page to begin at. "artifact" is the link of a claude.ai artifact that is the same app, for when the summary is an artifact.`,
  example: { type: 'live', what: 'Photo row added', page: 'on the bill', shows: 'app', size: [390, 844],
    before: { folder: 'old/dist', path: '/bill', img: screen({ title: 'Your ride', h: 779, lines: [['Time', '18 min'], ['Price', '24 kr']] }) },
    now: { folder: 'dist', path: '/bill', img: screen({ title: 'Your ride', h: 779, lines: [['Time', '18 min'], ['Price', '24 kr'], ['Photo', '1 attached']] }) } },
  html: d => { fits(d); const all = sides(d), two = all.length > 1
    return `<figure class="draw live${two ? ' both' : ''}${d.size[1] > d.size[0] * 1.2 ? ' tall' : ''}" data-show="now" style="--W:${d.size[0]};--H:${d.size[1]}"${by(d)}><figcaption><b>${esc(d.what)}</b>${d.page ? ` ${esc(d.page)}` : ''}</figcaption>${two ? `<div class="live-switch" role="group" aria-label="Which one to show"><button type="button" data-show="before" aria-pressed="false">Before</button><button type="button" data-show="now" aria-pressed="true">Now</button></div>` : ''}
<div class="live-sides">${all.map(k => side(d, k, two)).join('')}</div></figure>` },
  // The window has the shape of the app's own, as large as fits on the screen under what stays there, and never larger than the app's. The app is drawn at its own size and scaled into it.
  css: `
.live{container-type:inline-size;--room:calc(100svh - 196px)}.live figcaption{text-align:center;text-wrap:balance;margin-bottom:8px}.live figcaption b{font-weight:600}
.live-sides{--g:26px;--share:100cqi;--w:min(var(--W)*1px,var(--share),max(300px,var(--room))*var(--W)/var(--H));display:grid;justify-content:center;gap:var(--g)}.both .live-sides{--share:calc((100cqi - var(--g))/2);grid-template-columns:auto auto}
.live-side{width:max(var(--w),min(100cqi,278px));transition:opacity var(--t),visibility var(--t)}.live-top,.live-acts{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:14px;white-space:nowrap}.live-top{height:32px}.live-top b{color:var(--mute)}
.live-window{position:relative;width:var(--w);aspect-ratio:var(--W)/var(--H);margin-inline:auto;border-radius:12px;box-shadow:0 0 0 1px var(--line);transition:box-shadow .15s}.live-window :is(.shot,picture,img){height:100%}.live-window picture{display:block}.live-window img{object-fit:cover;object-position:top}
.live-in{position:absolute;top:0;left:0;width:calc(var(--W)*1px);height:calc(var(--H)*1px);max-width:none;border:0;scale:tan(atan2(var(--w),calc(var(--W)*1px)));transform-origin:0 0;background:Canvas;clip-path:inset(0 round calc(12px*var(--W)*1px/var(--w)));opacity:0;pointer-events:none}
/* A frame that is fixed cannot scroll the page around it, and is drawn also before it is on the screen. */
[data-state=load] .live-in{position:fixed;z-index:-1}[data-state=live] .live-in{opacity:1;transition:opacity .25s}.live-window.in .live-in{pointer-events:auto}.live-window.in{box-shadow:0 0 0 3px var(--ink)}
.live-is{display:flex;align-items:center;gap:7px;font-weight:600}.live-is::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--mute)}[data-state=live] .live-is::before{background:var(--new)}:is([data-state=picture],[data-state=stop]) .live-is{font-weight:400;color:var(--mute)}:is([data-state=picture],[data-state=stop]) .live-is::before{display:none}
@media(prefers-reduced-motion:no-preference){[data-state=load] .live-is::before{animation:live 1s ease-in-out infinite alternate}}@keyframes live{to{opacity:.25}}
.live-acts{margin-top:10px}.live-acts>*{display:flex;align-items:center;justify-content:center;min-height:40px;padding:0 13px;border:1px solid var(--line);border-radius:20px;font-weight:600;color:inherit;text-decoration:none}.live-acts>[data-off]{visibility:hidden}.live-acts>button{min-width:92px;padding:0}
.live-acts>[data-play]{min-width:0;width:40px}[data-play]::before{content:"";width:12px;height:12px;border-radius:2px;background:currentColor}[data-play=Play]::before{width:13px;height:15px;margin-left:3px;border-radius:0;clip-path:polygon(0 0,100% 50%,0 100%)}[data-state=stop] [data-play]{background:var(--ink);color:var(--bg)}
.live-switch{display:none;width:fit-content;margin:0 auto 4px;padding:3px;border:1px solid var(--line);border-radius:24px}.live-switch button{min-width:92px;min-height:40px;border-radius:20px;font-size:15px;font-weight:600}.live-switch [aria-pressed=true]{background:var(--ink);color:var(--bg)}
/* Always in sight while the app is, also when its end is below what stays at the bottom of a phone. */
.live-tap{display:block;position:sticky;z-index:1;bottom:84px;width:fit-content;height:42px;margin:-60px auto 0;padding:9px 18px;border-radius:22px;background:var(--ink);color:var(--bg);font-size:15px;font-weight:600;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .15s}@media(hover:none){[data-state=live] .live-window:not(.in) .live-tap{opacity:1}}
${oneAtATime('.live.both:not(.tall)')}@container(max-width:581.98px){${oneAtATime('.live.both.tall')}}@media(max-width:640px){.live{--room:calc(100svh - 190px)}}
/* At these widths the way to the next section is at the top, 44 high. */
@media(max-width:820px){.live{--room:calc(100svh - 240px)}}
@media(max-width:640px){.live{--room:calc(100svh - 234px)}}
.still .live{--room:620px}.still .live.both .live-switch,.still .live-acts{display:none}.still .live.both:not(.tall) .live-side{grid-area:auto;opacity:1;visibility:visible}.still .live.both .live-top b{display:block}`,
}
