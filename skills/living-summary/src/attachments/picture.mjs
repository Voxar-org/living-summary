import { esc, by, src } from '../html.mjs'
import { screen } from '../screen.mjs'
// mark: what to look at, [x, y, width, height] in % of the picture, or a list of them. what: what it shows, in a few words. Without it the picture stands alone.
const marksOf = d => !d.mark ? [] : Array.isArray(d.mark[0]) ? d.mark : [d.mark]
export default {
  title: 'One screenshot',
  when: ['An issue is easier to see than to read: mark the place', 'Something has no before to compare with'],
  example: { type: 'picture', what: 'Price is cut off', size: [720, 1280], mark: [58, 28, 37, 7], img: screen({ title: 'Your ride', lines: [['Time', '18 min'], ['Price', '1 024,00 k'], ['Photo', '1 attached']], button: 'Pay' }) },
  html: d => {
    for (const m of marksOf(d)) if (m.length !== 4 || !m.every(n => typeof n === 'number' && n >= 0 && n <= 100) || m[0] + m[2] > 100 || m[1] + m[3] > 100) throw new Error(`picture "${d.what || ''}": the mark ${JSON.stringify(m)} is not [x, y, width, height] in % of the picture`)
    return `<figure class="draw picture${d.size[1] > d.size[0] * 1.2 ? ' tall' : ''}"${by(d)}>${d.what ? `<figcaption>${esc(d.what)}</figcaption>` : ''}<button type="button" class="shot" data-cap="${esc(d.what || 'Picture')}" aria-label="${esc(d.what || 'Picture')}. Open the picture"><img src="${src(d.img)}" alt="" width="${esc(d.size[0])}" height="${esc(d.size[1])}" loading="lazy">${marksOf(d).map(([x, y, w, h]) => `<i class="circle gone" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></i>`).join('')}</button></figure>` },
  // The mark is what the picture is there for, so it always shows.
  css: `
.picture{display:grid;justify-items:center}.picture .shot{max-width:560px}.picture.tall .shot{max-width:240px}.picture figcaption{margin-bottom:8px;font-weight:600;text-align:center;text-wrap:balance}.picture .circle{opacity:1}`,
}
