// An issue: with three buttons at first, then with suggested fixes, and now with what was said about it. Its words fit on one line in all three, so that what was added under them is all that differs.
import { turns } from '../tiny.mjs'
export const was = '854003c', then = 'bf53fff', scheme = 'light', size = [760, 1100], height = 600
const at = '2026-12-23T18:00:00.000Z', id = 'the-slider-on-a-phone'
export const summary = { id, title: 'The slider on a phone', turns: turns(['Slider']), parts: [],
  issues: [{ id: 'small', title: 'The slider is hard to hold', text: 'Its handle is 24 px wide.', turns: ['slider'], suggestions: [{ id: 'larger', title: 'Make the handle 44 px wide', text: 'It hides a little more of the picture.' }, { id: 'anywhere', title: 'Let the whole picture be dragged', text: 'Then a picture cannot be used to scroll the page.' }] }],
  answers: { [`${id}.ask`]: { text: 'No, only on touch. With a mouse it stays as it is.', turn: 'slider', at } } }
export const comments = { [`${id}.ask`]: { text: 'Would it be larger on a computer too?', on: { issue: 'small' }, at } }
export default async ({ p, show, wait }) => { await p.addStyleTag({ content: 'main{padding-bottom:1500px!important}.rail,.tally,.float,.float *{visibility:hidden!important}' }); await show('The slider is hard', { among: '.issue', top: 84 }); if (await p.$('.fixes summary')) { await p.click('.fixes summary'); await wait(500) } }
