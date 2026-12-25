// The page as it was after its first turn. Before, only how it is now could be seen.
import { table, turns } from '../tiny.mjs'
export const was = '67e89c5^', scheme = 'light', size = [900, 760], height = 480
const works = (...rows) => [table(['Mouse', 'Finger'], rows)], slider = ['Slider', 'yes', 'yes']
export const summary = { id: 'comparing-pictures', title: 'Comparing pictures', turns: turns(['Slider', 'Shift']), issues: [], parts: [
  { id: 'ways', kind: 'new', title: 'Pictures can be compared in two ways', turns: ['slider', 'shift'], made: 'shift', attachments: works(slider, ['Hold Shift', 'yes', 'no']), was: [{ made: 'slider', turns: ['slider'], kind: 'new', title: 'Pictures can be compared', attachments: works(slider) }] },
  { id: 'back', kind: 'new', title: 'Let go of Shift, and all is as it was', turns: ['shift'], made: 'shift', text: 'Nothing on the page has moved.' }] }
export default async ({ p, wait }) => { await p.addStyleTag({ content: '.rail,.float,.float *{visibility:hidden!important}' }); await p.evaluate(() => { for (const b of document.querySelectorAll('.rail [data-turn][aria-pressed=true]')) b.click() }); if (await p.$('select.after')) await p.select('select.after', 'slider'); else if (await p.$('[data-marker=last]')) await p.$eval('[data-marker=last]', b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))); await wait(900); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0) }); await wait(400) }
