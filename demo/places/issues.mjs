// An issue: with three buttons at first, then with suggested fixes, and now with what was said about it.
import { turns } from '../tiny.mjs'
export const was = '854003c', then = 'bf53fff', scheme = 'light', size = [760, 1100], height = 692
const at = '2026-12-23T18:00:00.000Z', id = 'the-slider-on-a-phone'
export const summary = { id, title: 'The slider on a phone', turns: turns(['Slider']), parts: [],
  issues: [{ id: 'small', title: 'The slider’s handle is small for a finger', text: 'It is 24 px wide, and easy to miss on a phone.', turns: ['slider'], suggestions: [{ id: 'larger', title: 'Make the handle 44 px wide', text: 'It hides a little more of the picture.' }, { id: 'anywhere', title: 'Let the whole picture be dragged', text: 'Then a picture cannot be used to scroll the page.' }] }],
  answers: { [`${id}.ask`]: { text: 'No, only on touch. With a mouse it stays as it is.', turn: 'slider', at } } }
export const comments = { [`${id}.ask`]: { text: 'Would it be larger on a computer too?', on: { issue: 'small' }, at } }
export default async ({ p, show, wait }) => { await show('Issues found', { among: 'h2' }); if (await p.$('.fixes summary')) { await p.click('.fixes summary'); await wait(500) } }
