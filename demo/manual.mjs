// Makes the manual: a made-up summary of how this tool was made, where each section is a feature, says how to use it, and can be tried. Later turns go back into earlier sections, since that is what makes it living.
//   node demo/manual.mjs <home>
// Then the website: LIVING_SUMMARY_HOME=<home> living-summary site <new folder> --comments
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { demo } from './kit.mjs'

const id = 'living-summary-learn-it-by-using-it'
await demo('manual.mjs', id, async ({ home, run, at, example, file, shot, live, pages }) => {
  // What the chat had, and has. The picture in it is the one that the tool made of the summary about the bikes.
  const bikes = at('bikes'), node = (...a) => execFileSync(process.execPath, a, { stdio: 'pipe' }); node(new URL('make.mjs', import.meta.url).pathname, bikes); fs.mkdirSync(at('chat'))
  fs.writeFileSync(at('bikes', 'bikes-without-a-station', 'seen.json'), JSON.stringify({ 'bikes-without-a-station': { turn: null } })); execFileSync(new URL('../bin/living-summary', import.meta.url).pathname, ['picture', '--on', 'bikes-without-a-station'], { env: { ...process.env, LIVING_SUMMARY_HOME: bikes }, stdio: 'pipe' })
  fs.copyFileSync(path.join(bikes, 'bikes-without-a-station', 'new.png'), at('chat', 'new.png')); fs.copyFileSync(new URL('chat.html', import.meta.url), at('chat', 'index.html')); await pages(at('chat'), [{ at: '', file: at('long.png'), width: 760 }, { at: '?now', file: at('short.png'), width: 760 }])

  const day = n => ['--at', `2026-02-0${n}T09:00:00Z`], turn = (name, n) => run(['turn', name, ...day(n)]), howto = (...steps) => ({ type: 'howto', steps }), click = { by: 'click', on: 'mouse' }, tap = { by: 'tap', on: 'touch' }
  const both = (what, then) => [{ ...click, do: what, then }, { ...tap, do: what, then }]
  // What a section has in the end. A turn gives the section as it was then.
  const pair = { type: 'pair', what: 'Station replaced by the photo', page: 'on the bill', before: shot('before', 'bill'), now: shot('now', 'bill') }
  const point = [{ by: 'point', on: 'mouse', do: 'Either picture', then: 'What changed gets a circle' }, ...both('Either picture', 'It opens at its own size'), ...both('Side by side, at the top', 'Choose another way to compare')]
  const keys = [['Shift', 'Hold it over a picture', 'A hole shows the other one'], ['Alt', 'Hold it over a picture', 'It is divided where you point'], ['Ctrl', 'Hold it over a picture', 'Only the difference is left']].map(([k, what, then]) => ({ keys: [k], on: 'mouse', do: what, then })).concat({ ...tap, do: 'The open picture', then: 'It grows where you tap, and goes back' })
  const flow = { type: 'flow', steps: [{ cap: 'End the ride', img: shot('now', 'ride'), tap: [50, 93] }, { cap: 'Take a photo', img: shot('now', 'end'), tap: [50, 93], change: 'new' }, { cap: 'See the bill', img: shot('now', 'bill'), tap: [50, 93] }, { cap: 'Done', img: shot('now', 'thanks') }] }
  const mark = [{ keys: ['C'], on: 'mouse', do: 'Press it, or click Comment', then: 'What you point at is outlined' }, { ...tap, do: 'Comment, at the bottom', then: 'You can mark things on the page' }, ...both('What you mean', 'It is marked, and you write'), { by: 'draw', do: 'Around a part of a picture', then: 'Only that part is marked' }, { by: 'point', on: 'mouse', do: 'The speech bubble on the picture', then: 'What was written, and the answer' }]
  const talk = { type: 'lanes', who: ['You', 'Page', 'Agent'], calls: [{ from: 0, to: 1, text: 'Write a comment', change: 'new' }, { from: 1, to: 2, text: 'Wakes the agent', change: 'new' }, { from: 2, to: 1, text: 'What was done about it', change: 'new' }] }

  run(['start', 'Living summary: learn it by using it', '--turn', 'The prompt', '--asked', 'One page that shows at a glance what the agent did.', ...day(1)])
  run(['describe'], { details: { 'What this is': ['A manual, written as a summary of how the tool itself was made. The story and the bike app in it are made up. The page is real, so everything can be tried.'], Asked: ['One page that shows at a glance what the agent did.'] } })
  run(['add'], [
    { id: 'why', kind: 'new', title: 'The long answer became a page you see at a glance', text: 'This prompt started it. Each section below is a feature that came after it, and how to use it.', attachments: [
      { type: 'quote', who: 'The prompt', text: 'After a long session you give me a wall of text. I can’t see what changed, what you tested, or what you left for me.\n\nMake one page that I understand at a glance: how it was, how it is now, and what I have to decide. My memory is always full, so never make me look for anything.' },
      { type: 'pair', what: 'Wall of text replaced by a picture', page: 'at the end of a session', before: at('long.png'), now: at('short.png') }] },
    { id: 'screens', kind: 'new', title: 'Every changed screen stands beside how it was', text: 'The agent photographs it before and after. What differs is found for you.', attachments: [howto(...point), pair] },
    { id: 'drawings', kind: 'new', title: 'What has no screen gets a drawing', text: 'Everywhere, green is new, red is gone and yellow is changed.', attachments: [flow, example('decision')] }])
  run(['no-issues'])

  turn('Turns', 2)
  run(['add'], [{ id: 'turns', kind: 'new', title: 'Each turn lights up what it changed, wherever that is', text: 'A later turn changes the section it is about, instead of adding one at the end. So the page stays one whole story.', attachments: [howto(...both('Shortcuts, in the list of turns', 'Its changes get a box, here and further up'), ...both('The same turn again', 'The boxes go away'), ...both('The title of the page', 'What was asked for, and more'))] }]); run(['no-issues'])

  turn('Your decisions', 3)
  const decide = [...both('Fix next turn, on an issue', 'The agent does it first in its next turn'), ...both('Explain more', 'It is explained, and you choose again')], blocks = { type: 'decision', before: { question: 'May a pull request be opened?', answers: [{ if: 'Always', then: 'It is opened' }] }, now: { question: 'May a pull request be opened?', answers: [{ if: 'Something waits for you', then: 'It is stopped, and you are told why' }, { if: 'All is decided', then: 'It is opened' }] } }
  run(['add'], [{ id: 'decide', kind: 'new', title: 'What is left undone waits for you, not in the chat', text: 'Try it on the issues at the end of the page.', attachments: [howto(...decide), blocks] }])
  run(['issue', 'The price is cut off when it is long', '--text', 'An example of an issue: something the agent found and did not fix. Choose what happens to it.', '--attach', file('price.json', example('picture'))])
  run(['issue', 'Two old locks never answered', '--text', 'An example of one that was chosen, and then fixed.'])

  turn('Comments', 4)
  run(['add'], [{ id: 'comments', kind: 'new', title: 'Anything on the page can be commented on', text: 'The agent hears it at once, and its answer stands where you wrote.', attachments: [howto(...mark), { type: 'picture', what: 'Try it on this one', img: shot('now', 'bill') }, talk] },
    { id: 'decide', attachments: [howto(...decide, { by: 'write', do: 'In the box of an issue', then: 'The agent gets it with the issue' }), blocks] }])
  run(['question', 'How long do we keep the photos?', '--text', 'An example of a question. It has all you need to answer it: they show where a bike was left, and after a month few ask. I would remove them after 90 days.', '--attach', file('storage.json', { type: 'cost', items: [{ what: 'Photos kept after a year', unit: 'GB', before: 216, now: 54, how: 'estimated', from: '18 GB each month' }] })])

  turn('Installation', 5)
  run(['add'], [{ id: 'install', kind: 'new', title: 'Two commands install it', text: 'It is a plugin for Claude Code. It needs Node 22, ImageMagick 7 and a browser made from Chromium.', attachments: [howto({ run: 'claude plugin marketplace add Voxar-org/living-summary', do: 'Say where it is' }, { run: 'claude plugin install living-summary@living-summary', do: 'Install it' }, { by: 'write', do: 'Ask for a change in your project', then: 'The agent keeps the page as it works' })] }]); run(['no-issues'])

  turn('Cost and tests', 6)
  run(['add'], [{ id: 'drawings', text: 'Everywhere, green is new, red is gone and yellow is changed. A mark in a circle says why something was not tried.', attachments: [flow, example('decision'), example('cost'), example('table')] }]); run(['fixed', 'two-old-locks-never-answered']); run(['no-issues'])

  turn('The app itself', 7)
  run(['add'], [{ id: 'screens', attachments: [howto(...point, ...both('The app below', 'Use it: end the ride in both')), pair, { ...live('ride'), what: 'Station replaced by a photo', page: 'in the whole app' }] }]); run(['no-issues'])

  turn('Shortcuts', 8)
  run(['add'], [{ id: 'screens', attachments: [howto(...point.slice(0, 3), ...keys, ...point.slice(3), ...both('The app below', 'Use it: end the ride in both')), pair, { ...live('ride'), what: 'Station replaced by a photo', page: 'in the whole app' }] },
    { id: 'comments', attachments: [howto(...mark, { keys: ['Ctrl', 'Enter'], on: 'mouse', do: 'While you write', then: 'It is sent at once' }, { ...tap, do: 'The speech bubble on the picture', then: 'What was written, and the answer' }), { type: 'picture', what: 'Try it on this one', img: shot('now', 'bill') }, talk] }]); run(['no-issues'])

  // A comment that has its answer, and what a reader has seen who comes back after the last two turns.
  const s = path.join(home, id), when = '2026-02-08T10:00:00Z', key = `${id}.photo`, { img } = JSON.parse(run(['show', 'comments'])).attachments[1]
  fs.writeFileSync(path.join(s, 'comments.json'), JSON.stringify({ [key]: { text: 'Can the photo be larger?', at: when, on: { part: 'comments', draw: 1, picture: 'Try it on this one', img, box: [70, 34, 22, 9] } } })); run(['answer', 'photo', 'Yes: press it, and it opens in full.'])
  fs.writeFileSync(path.join(s, 'seen.json'), JSON.stringify({ [id]: { turn: 'cost-and-tests', before: null } }))
})
