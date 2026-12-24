// The table of what was tried, before it said why something was not.
import { not, table, turns } from '../tiny.mjs'
export const was = '3719a8b', scheme = 'light', size = [760, 700], height = 462
export const summary = { id: 'shift', title: 'Shift looks through a picture', turns: turns(['Shift']), issues: [], parts: [{ id: 'tried', kind: 'tested', title: 'Where Shift was tried', turns: ['shift'], attachments: [table(['Mac', 'Windows'], [
  ['Hold it over a picture', 'yes', not('blocked', 'No Windows here')], ['Let it go outside the page', 'yes', not('tests', 'Not looked at')], ['Hold it over an open picture', 'yes', not('skipped', 'Same as the first')]])] }] }
export default async ({ show }) => { await show('Where Shift was tried') }
