// One feature chosen, so that only what has its tag is shown.
import { table, turns } from '../tiny.mjs'
export const was = '67e89c5^', scheme = 'light', size = [900, 760], height = 640
const part = (id, title, tag, attachments, text) => ({ id, kind: 'new', title, turns: ['first'], tags: [tag], attachments, text })
export const summary = { id: 'comments-and-pictures', title: 'Comments and pictures', turns: turns(['First']), issues: [], parts: [
  part('mark', 'A comment stands where you made it', 'Comments', [table(['Mouse', 'Finger'], [['On a drawing', 'yes', 'yes'], ['On a part of a picture', 'yes', 'yes']])]),
  part('ways', 'Pictures can be compared', 'Pictures', [table(['Mouse', 'Finger'], [['Slider', 'yes', 'yes'], ['Hold a key', 'yes', 'no']])]),
  part('back', 'A comment can be taken back', 'Comments', [], 'Until I have answered it.')] }
export default async ({ p, wait }) => { await p.addStyleTag({ content: '.rail,.float,.float *{visibility:hidden!important}' }); await p.evaluate(() => { for (const b of document.querySelectorAll('.rail [data-turn][aria-pressed=true]')) b.click() }); if (await p.$('select.only')) await p.select('select.only', 'Comments'); await wait(900) }
