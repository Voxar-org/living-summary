// Commenting on a phone, step by step. to: how far to go before the photograph.
import { table, turns } from './tiny.mjs'
export const scheme = 'light', size = [390, 720]
export const summary = { id: 'the-page-on-a-phone', title: 'The page on a phone', turns: turns(['Phone']), issues: [], parts: [{ id: 'ways', kind: 'new', title: 'Before and now can be compared', turns: ['phone'], attachments: [table(['Mouse', 'Finger'], [['Side by side', 'yes', 'yes'], ['Slider', 'yes', 'yes'], ['Look through', 'yes', 'yes']])] }] }
export const step = to => async ({ p, show, wait }) => {
  await show('Before and now can'); if (to < 1) return
  await p.tap('button[data-mark]'); await wait(700); if (to < 2) return
  const row = await p.evaluateHandle(() => [...document.querySelectorAll('tbody th')].find(e => e.textContent === 'Slider')); await row.tap(); await wait(700); await p.type('.write textarea', 'Make it easier to hold'); await wait(300); if (to < 3) return
  await p.keyboard.press('Enter'); await wait(1200)
}
