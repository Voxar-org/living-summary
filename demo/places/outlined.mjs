// The page as it opens, before what is new was outlined at once.
import { table, turns } from '../tiny.mjs'
export const was = '854003c', scheme = 'light', size = [1180, 700], height = 560, seen = 'the-page'
export const summary = { id: 'compared', title: 'Pictures that can be compared', turns: turns(['The page', 'Slider']), issues: [], parts: [
  { id: 'ways', kind: 'new', title: 'Before and now can be compared', turns: ['the-page', 'slider'], attachments: [{ ...table(['Wide window', 'Phone'], [['Side by side', 'yes', 'no'], ['Slider', 'yes', 'yes']]), turns: ['slider'] }] },
  { id: 'open', kind: 'new', title: 'A picture opens at its own size', turns: ['the-page'], text: 'Click it, and click beside it to close it.' }] }
export default async ({ show }) => { await show('Before and now can', { top: 200, marks: true }) }
