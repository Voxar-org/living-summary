// A comment and its answer in a drawing, before the page took comments.
import { table, turns } from '../tiny.mjs'
export const was = 'cfd6479^', scheme = 'light', size = [760, 800], height = 398
const at = '2026-12-23T00:10:00.000Z', id = 'ways-to-compare'
export const summary = { id, title: 'Ways to compare', turns: turns(['Slider']), issues: [], parts: [{ id: 'ways', kind: 'new', title: 'Before and now can be compared', turns: ['slider'], attachments: [table(['Mouse', 'Touch'], [['Side by side', 'yes', 'yes'], ['Slider', 'yes', 'yes'], ['Look through', 'yes', 'yes'], ['Difference', 'yes', 'yes']])] }],
  answers: { [`${id}.key`]: { text: 'Yes. Hold Shift over a picture, and let go to get back.', turn: 'slider', at } } }
export const comments = { [`${id}.key`]: { text: 'Can I do this for a moment, with a key?', on: { part: 'ways', draw: 0, detail: 'Look through' }, at } }
export default async ({ p, show, wait }) => { await show('Before and now can'); const pin = await p.$('.pin'); if (pin) { await pin.hover(); await wait(1000) } }
