// The list of turns in the margin, step by step, cut to the left part of the page.
import { table, turns } from './tiny.mjs'
const works = (...names) => [table(['Works'], names.map(n => [n, 'yes']))], part = (id, title, turn, ...names) => ({ id, kind: 'new', title, turns: [turn], attachments: works(...names).map(a => ({ ...a, turns: [turn] })) })
export const scheme = 'light', size = [900, 560], seen = 'keys'
export const summary = { id: 'turns', title: 'Pictures and comments', turns: turns(['Slider', 'Comments', 'Keys', 'Answers']), issues: [], parts: [part('ways', 'A slider', 'slider', 'With a mouse', 'With a finger'), part('keys', 'Shift and Alt', 'keys', 'On the page'), part('say', 'Comments', 'comments', 'On a picture', 'On a drawing'), part('back', 'Answers', 'answers', 'Where you wrote', 'In the chat', 'On an issue')] }
const clip = async p => ({ captureBeyondViewport: false, clip: { x: 0, y: await p.evaluate(() => scrollY), width: 400, height: 480 } })
export const step = to => async ({ p, wait }) => {
  await p.addStyleTag({ content: '.tally,.float,.float *{visibility:hidden!important}' }); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; for (const b of document.querySelectorAll('.rail [data-turn][aria-pressed=true]')) b.click(); scrollTo(0, 0) })
  if (to > 0) { const y = await p.$eval('[data-turn=slider]', e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 }); await p.mouse.move(30, y - 5); await p.mouse.move(30, y); if (to > 1) await p.mouse.click(30, y); if (to > 2) { await p.mouse.move(700, 540); await p.evaluate(() => document.querySelector('[data-turn=comments]').click()); await wait(700); await p.evaluate(() => scrollTo(0, 60)) } }
  await wait(900); return clip(p)
}
