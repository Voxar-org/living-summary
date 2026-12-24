// A pair of pictures with a key held over it, for the places that show what each key does. The version before the key does nothing with it.
import { turns } from './tiny.mjs'
const screen = (dark, rows) => `<!DOCTYPE html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;height:380px;padding:26px 30px;font:600 27px/1 system-ui,sans-serif;background:${dark ? '#15181d;color:#f2f3f5' : '#e6eaf0;color:#16181c'}}h1{font-size:40px;margin:0 0 20px}p{display:flex;justify-content:space-between;margin:0 0 10px;padding:17px 20px;border-radius:12px;background:${dark ? '#2a2f38' : '#fff'}}</style><h1>Settings</h1>${rows.map(([a, b]) => `<p><span>${a}</span><span>${b}</span></p>`).join('')}`
const rows = [['Language', 'English'], ['Sound', 'On'], ['Text size', 'Large']]
const kinds = {
  theme: { title: 'The settings page is dark', what: 'Light theme replaced by a dark one', screens: { before: screen(false, rows), now: screen(true, rows) } },
  row: { title: 'Sound can be turned off', what: 'Sound added', screens: { before: screen(false, rows.filter(([n]) => n !== 'Sound')), now: screen(false, rows) } },
}
export const size = [760, 700], height = 404, scheme = 'light'
// screens: web pages of 520 by 380, photographed as pictures of the summary, by their names.
// at: how far to the right in the picture the mouse is.
export const held = (key, kind, at) => { const { title, what, screens } = kinds[kind]
  return { screens, summary: { id: 'settings', title: 'The settings page', turns: turns(['Settings']), issues: [], parts: [{ id: 'settings', kind: 'now', title, turns: ['settings'], attachments: [{ type: 'pair', what, page: 'on the settings page', before: 'before.png', now: 'now.png' }] }] },
    hold: async ({ p, show, wait }) => {
      // The list of turns looked otherwise then, and is not what this is about.
      await p.addStyleTag({ content: '.rail{visibility:hidden}' }); await show(title); const { x, y } = await p.$eval('.views [data-cap=Now]', (e, at) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width * at, y: r.top + r.height * .52 } }, at)
      await p.mouse.move(x - 9, y - 9); await p.keyboard.down(key); await p.mouse.move(x, y); await wait(700)
      // A photograph has no mouse pointer in it, so it is drawn where the mouse is.
      await p.evaluate((x, y) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;z-index:99;left:${x}px;top:${y}px;width:26px;pointer-events:none`; e.innerHTML = '<svg viewBox="0 0 24 24" style="display:block"><path d="M1 1l0 18 5-4.500 3 7 3.500-1.500-3-7 6.500-.500z" fill="#111" stroke="#fff" stroke-width="1.800" stroke-linejoin="round"/></svg>'; document.body.append(e) }, x, y)
    } } }
