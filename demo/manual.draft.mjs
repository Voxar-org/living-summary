// A DRAFT, never run: the second version of manual.mjs. See PLAN.md for where it differs from the plan.
// Makes the summary of how this tool was made, short and retold: it reads as any project's summary, and is the manual at the same time. Each section is a feature, has the steps to use it, and can be tried. Later turns go back into earlier sections, since that is what makes it living.
//   node demo/manual.mjs <home>
// Then the website: LIVING_SUMMARY_HOME=<home> living-summary site <new folder> --comments --on <id>
import fs from 'node:fs'
import path from 'node:path'
import { slug } from '../src/store.mjs'
import { bikes, demo } from './kit.mjs'

const title = 'One page shows what the agent changed', id = slug(title, [])
// The tool as it was and as it is: see pictures.mjs.
const seen = (name, what, page) => ({ type: 'pair', what, page, before: new URL(`pictures/before/${name}.png`, import.meta.url).pathname, now: new URL(`pictures/now/${name}.png`, import.meta.url).pathname })
await demo('manual.mjs', id, async ({ home, run, tool, at, file, pages }) => {
  // The page itself, to use in the page, and the picture that the chat gets of it.
  const inside = await bikes(at('bikes')); tool(at('bikes'), ['site', at('page'), '--comments', '--on', inside]); fs.writeFileSync(at('bikes', inside, 'seen.json'), '{}'); tool(at('bikes'), ['picture', '--on', inside])
  fs.mkdirSync(at('chat')); fs.copyFileSync(at('bikes', inside, 'new.png'), at('chat', 'new.png')); fs.copyFileSync(new URL('chat.html', import.meta.url), at('chat', 'index.html')); await pages(at('chat'), [{ at: '', file: at('long.png'), width: 760 }, { at: '?now', file: at('short.png'), width: 760 }])

  const day = n => ['--at', `2026-02-0${n}T09:00:00Z`], turn = (name, n) => run(['turn', name, ...day(n)]), howto = (...steps) => ({ type: 'howto', steps }), click = { by: 'click', on: 'mouse' }, tap = { by: 'tap', on: 'touch' }
  const both = (what, then) => [{ ...click, do: what, then }, { ...tap, do: what, then }]
  // What a section has. A turn gives the section as it is from then on.
  const reasons = seen('reasons', 'Reason added to what was not tried', 'in the table of tests')
  const point = [{ by: 'point', on: 'mouse', do: 'Either picture', then: 'What changed gets a circle' }, ...both('Either picture', 'It opens at its own size'), ...both('Side by side, at the top', 'Choose another way to compare')]
  const keys = [['Shift', 'A hole shows the other one'], ['Alt', 'It is divided where you point'], ['Ctrl', 'Only the difference is left']].map(([k, then]) => ({ keys: [k], on: 'mouse', do: 'Hold it over a picture', then })).concat({ ...tap, do: 'The open picture', then: 'It grows where you tap, and goes back' })
  const live = { type: 'live', what: 'Picture of the page replaced by the page', page: 'to use where it stands', shows: 'app', size: [390, 844], now: { folder: at('page'), path: '/' } }, use = both('The page below', 'Use it: it is a whole summary of its own')
  const text = 'String', field = (name, type, more) => ({ name, type, ...more }), data = comments => ({ type: 'relations', show: 'types', types: [
    { id: 'Summary', at: [1, 1], change: 'new', fields: [field('title', text), field('turns', 'Turn list', { to: 'Turn' }), field('parts', 'Part list', { to: 'Part' }), ...(comments ? [field('comments', 'Comment list', { to: 'Comment', change: 'new' })] : [])] },
    { id: 'Turn', at: [2, 1], change: 'new', fields: [field('name', text), field('at', 'Time')] }, { id: 'Part', at: [2, 2], change: 'new', fields: [field('title', text), field('turns', 'Turn list', { to: 'Turn' }), field('attachments', 'Picture, drawing or app')] },
    ...(comments ? [{ id: 'Comment', at: [2, 3], change: 'new', fields: [field('text', text), field('place', 'What was marked'), field('answer', text)] }] : [])] })
  const decide = [...both('Fix next turn, on an issue', 'The agent does it first in its next turn'), ...both('Explain more', 'It is explained, and you choose again')], issues = seen('issues', 'Explain more and a comment box added', 'to the list of issues')
  const pr = { type: 'decision', before: { question: 'May a pull request be opened?', answers: [{ if: 'Always', then: 'It is opened' }] }, now: { question: 'May a pull request be opened?', answers: [{ if: 'Something waits for you', then: 'It is stopped, and the agent says why' }, { if: 'All is decided', then: 'It is opened' }] } }
  const mark = [{ keys: ['C'], on: 'mouse', do: 'Press it, or click Comment', then: 'What you point at is outlined' }, { ...tap, do: 'Comment, at the bottom', then: 'You can mark things on the page' }, ...both('What you mean', 'It is marked, and you write'), { by: 'draw', do: 'Around a part of a picture', then: 'Only that part is marked' }, { by: 'point', on: 'mouse', do: 'The speech bubble in the drawing', then: 'What was written, and the answer' }]
  const bubble = seen('bubble', 'Comment and its answer added', 'to a picture'), talk = { type: 'lanes', who: ['You', 'Page', 'Agent'], calls: [{ from: 0, to: 1, text: 'Write comments' }, { from: 0, to: 2, text: 'Tell it in the chat', change: 'gone' }, { from: 1, to: 2, text: 'All of them, when you stop', change: 'new' }, { from: 2, to: 1, text: 'Its answers' }] }

  run(['start', title, '--turn', 'The prompt', ...day(1)])
  run(['describe'], { details: { Asked: ['One page that is understood at a glance, instead of a long answer in the chat.'], 'About this page': ['It retells in short how this tool was made. Each part has the steps to use it, and can be tried where it stands.'], 'Not checked': ['Safari, and a real phone.'] } })
  run(['add'], [
    { id: 'why', kind: 'changed', title: 'The wall of text became one page', text: 'This prompt started it.', attachments: [
      { type: 'quote', who: 'The prompt', text: 'After a long session you give me a wall of text. I can’t see what changed, what you tested, or what you left for me.\n\nMake one page that I understand at a glance: how it was, how it is now, and what I have to decide. My memory is always full, so never make me look for anything.' },
      { type: 'pair', what: 'Wall of text replaced by a picture', page: 'in the chat', before: at('long.png'), now: at('short.png') }] },
    { id: 'screens', kind: 'new', title: 'A changed screen stands beside how it was', text: 'The agent takes the pictures. What differs in them is found by itself.', attachments: [howto(...point), reasons] },
    { id: 'drawings', kind: 'new', title: 'What has no screen is drawn', text: 'Everywhere, green is new, red is gone and yellow is changed.', attachments: [data(false)] }])
  run(['no-issues'])

  turn('Turns', 2)
  run(['add'], [{ id: 'turns', kind: 'new', title: 'Each turn lights up what it changed', text: 'A later turn changes the part it is about, instead of adding one at the end. So the page stays one whole story.', attachments: [howto(...both('Shortcuts, in the list of turns', 'What it changed gets a box, also further up'), ...both('The same turn again', 'The boxes go away'), ...both('The title of the page', 'What was asked for, and more')), seen('outlined', 'What is new outlined', 'when the page opens')] }]); run(['no-issues'])

  turn('Your decisions', 3)
  run(['add'], [{ id: 'decide', kind: 'new', title: 'Issues wait for your choice, and so does a pull request', text: 'What the agent found and did not fix is listed at the end of the page, not lost in the chat.', attachments: [howto(...decide), issues, pr] }])
  run(['issue', 'A browser icon jumps in the Dock', '--text', 'On a Mac, for a moment each time the tool takes a picture. The browser says that it is a normal app, and hides right after.'])
  run(['issue', 'The page cannot be seen as it was at an earlier turn', '--text', 'What each turn changed is marked, but not how it looked before the later ones.'])
  run(['issue', 'Visitors were told in red that nothing is saved', '--text', 'A copy on a website can be tried, so it was no error.'])

  turn('Comments', 4)
  run(['add'], [{ id: 'comments', kind: 'new', title: 'Anything on the page can be commented on', text: 'The agent gets it without a word in the chat, and its answer stands where you wrote.', attachments: [howto(...mark), bubble, talk] },
    { id: 'decide', attachments: [howto(...decide, { by: 'write', do: 'In the box of an issue', then: 'The agent gets it with the issue' }), issues, pr] }, { id: 'drawings', attachments: [data(true)] }])
  run(['question', 'May others use the tool?', '--text', 'The code is public, but has no license, so others may read it and not use it. With MIT anyone may use it, also in something closed. With AGPL they have to share their changes. I would take MIT.', '--attach', file('license.json', { type: 'table', cols: ['No license, as now', 'MIT', 'AGPL'], rows: [{ name: 'Read the code', cells: ['yes', 'yes', 'yes'] }, { name: 'Use and change it', cells: ['no', 'yes', 'yes'] }, { name: 'Keep their changes to themselves when they pass it on', cells: ['na', 'yes', 'no'] }] })])

  turn('Installation', 5)
  run(['add'], [{ id: 'install', kind: 'new', title: 'Two commands install it', text: 'It is a plugin for Claude Code. It needs Node 22, ImageMagick 7 and a browser made from Chromium.', attachments: [howto({ run: 'claude plugin marketplace add Voxar-org/living-summary', do: 'Say where it is' }, { run: 'claude plugin install living-summary@living-summary', do: 'Install it' }, { by: 'write', do: 'Ask for a change in your project', then: 'The agent keeps the page as it works' })] }]); run(['no-issues'])

  turn('Cost and tests', 6)
  const no = t => ({ v: '-', why: 'skipped', text: t }), row = name => ({ name, cells: ['yes', 'yes', no('Only Brave was used'), no('No phone was used')] })
  run(['add'], [{ id: 'drawings', attachments: [data(true), { type: 'cost', items: [{ what: 'Height of the picture in the chat', unit: 'px', before: 9112, now: 1998, how: 'measured' }] }] },
    { id: 'tested', kind: 'tested', title: 'Where it was tried', text: 'What was not tried is never left out, and says why.', attachments: [{ type: 'table', cols: ['Computer', 'Phone size', 'Safari', 'Real phone'], rows: ['Compare pictures', 'Choose and comment', 'Use the page inside the page'].map(row) }] }]); run(['fixed', JSON.parse(fs.readFileSync(path.join(home, id, 'summary.json'), 'utf8')).issues.find(i => /Visitors/.test(i.title)).id]); run(['no-issues'])

  turn('Live views', 7)
  run(['add'], [{ id: 'screens', attachments: [howto(...point, ...use), reasons, live] }]); run(['no-issues'])

  turn('Shortcuts', 8)
  run(['add'], [{ id: 'screens', attachments: [howto(...point.slice(0, 3), ...keys, ...point.slice(3), ...use), reasons, live] },
    { id: 'comments', attachments: [howto(...mark, { keys: ['Ctrl', 'Enter'], on: 'mouse', do: 'While you write', then: 'It is sent at once' }, { ...tap, do: 'The speech bubble in the drawing', then: 'What was written, and the answer' }), bubble, talk] }]); run(['no-issues'])

  // A comment that has its answer, and what a reader has seen who comes back after the last two turns.
  const put = (f, d) => fs.writeFileSync(path.join(home, id, f), JSON.stringify(d)); put('comments.json', { [`${id}.wait`]: { text: 'When is that?', at: '2026-02-08T10:00:00Z', on: { part: 'comments', draw: 2, detail: 'All of them, when you stop', side: 'Now' } } }); run(['answer', 'wait', 'Ten seconds after you wrote the last one.'])
  put('seen.json', { [id]: { turn: 'cost-and-tests', before: null } })
})
