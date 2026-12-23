// Makes the demo page: the summary of how this tool was made, told short. It reads as what the agent said to the one who asked for it, and is the manual at the same time: each section is a feature, says what it does, and can be tried where it stands. Later turns go back into earlier sections, since that is what makes it living.
//   node demo/manual.mjs <home>
// Then the website: LIVING_SUMMARY_HOME=<home> living-summary site <new folder> --comments --on <id>
// All in it is true of the tool, and is to be kept so. The turns have the times that they had. What was asked and said is told in short.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { slug } from '../skills/living-summary/src/store.mjs'
import { demo } from './kit.mjs'

const title = 'The agent’s wall of text became one page', id = slug(title, []), here = fileURLToPath(new URL('.', import.meta.url))
// The tool in an earlier version and as it is: see pictures.mjs. side: "then" for the one between them.
const seen = (name, what, page, side = 'now') => ({ type: 'pair', what, page, before: path.join(here, 'pictures/before', name + '.png'), now: path.join(here, 'pictures', side, name + '.png') })
const howto = (...steps) => ({ type: 'howto', steps }), click = { by: 'click', on: 'mouse' }, tap = { by: 'tap', on: 'touch' }, both = (what, then) => [{ ...click, do: what, then }, { ...tap, do: what, then }]
const not = (why, text) => ({ v: '-', why, text }), table = (cols, ...rows) => ({ type: 'table', cols, rows: rows.map(([name, ...cells]) => ({ name, cells })) })

await demo('manual.mjs', id, async ({ home, run, at, file, pages }) => {
  const put = (to, summary, f, data) => fs.writeFileSync(path.join(to, summary, f), JSON.stringify(data)), attach = (name, ...l) => ['--attach', file(name + '.json', l)]

  // ---- A tiny summary, to use in the page. The chat gets its picture.
  const small = at('small'), inside = 'what-was-not-tried-says-why', tiny = (...a) => run(a[0], a[1], small)
  tiny(['start', 'What was not tried says why', '--turn', 'Reasons', '--at', '2026-12-23T00:30:00Z'])
  tiny(['add'], [{ id: 'reasons', kind: 'changed', title: 'An icon says why something was not tried', text: 'It was an empty circle before. Now you see if I skipped it, or could not try it.', attachments: [seen('reasons', 'Reasons added', 'to the table of tests')] }])
  tiny(['issue', 'A long reason takes three lines on a phone', '--text', 'It can be read, but the row gets tall.'])
  tiny(['suggest', 'a-long-reason-takes-three-lines-on-a', 'Refuse a reason of more than four words', '--text', 'Every row stays low. I have to find shorter words, and some reasons say less.'])
  tiny(['turn', 'Tests', '--at', '2026-12-23T00:45:00Z']); tiny(['add'], [{ id: 'tested', kind: 'tested', title: 'Where the icons were seen', attachments: [table(['Computer', 'Phone size', 'Real phone'], ['The four icons', 'yes', 'yes', not('skipped', 'No phone was used')])] }]); tiny(['no-issues'])
  tiny(['site', at('page'), '--on', inside]); put(small, inside, 'seen.json', {}); tiny(['picture', '--on', inside])
  fs.mkdirSync(at('chat')); fs.copyFileSync(path.join(small, inside, 'new.png'), at('chat', 'new.png')); fs.copyFileSync(path.join(here, 'chat.html'), at('chat', 'index.html')); await pages(at('chat'), [{ at: '', file: at('long.png'), width: 760 }, { at: '?now', file: at('short.png'), width: 760 }])

  // ---- What the sections have. A turn gives a section as it is from then on.
  const turn = (name, time) => run(['turn', name, '--at', time]), add = (...parts) => run(['add'], parts), none = () => run(['no-issues'])
  const point = [{ by: 'point', on: 'mouse', do: 'Either picture', then: 'I circle what changed, so you do not have to compare them yourself' }, ...both('Either picture', 'It opens at its own size, for what is too small to read here')]
  const ways = both('“Side by side”, at the top', 'Puts them on top of each other: the difference, a hole or a slider')
  const keys = [['Shift', 'The other one shows through where you point. Let go, and all is as it was'], ['Alt', 'One on each side of where you point'], ['Ctrl', 'Only the difference is left']].map(([k, then]) => ({ keys: [k], on: 'mouse', do: 'Hold it over a picture', then }))
  const use = both('The small page below', 'I put the real thing in the page, so you can use it before you say yes')
  const reasons = seen('reasons', 'Reason added to what was not tried', 'in the table of tests')
  const live = { type: 'live', what: 'A picture of the page became the page', page: 'to use where it stands', shows: 'app', size: [390, 844], now: { folder: at('page'), path: '/index.html' } }

  // What a summary is made of. has: which of the later things there are.
  const data = (...has) => {
    const f = (name, type, more) => ({ name, type, ...more }), when = (k, ...l) => has.includes(k) ? l : [], fresh = { change: 'new' }
    return { type: 'relations', show: 'types', types: [
      { id: 'Summary', at: [1, 1], fields: [f('title', 'Text'), f('turns', 'Turn list', { to: 'Turn' }), f('parts', 'Part list', { to: 'Part' }), ...when('issues', f('issues', 'Issue list', { to: 'Issue', ...fresh })), ...when('comments', f('comments', 'Comment list', { to: 'Comment', ...fresh }))] },
      { id: 'Turn', at: [2, 1], fields: [f('name', 'Text'), f('at', 'Time')] },
      { id: 'Part', at: [2, 2], fields: [f('title', 'Text'), f('turns', 'Turn list', { to: 'Turn' }), has.includes('live') ? f('attachments', 'Attachment list', { was: 'Drawing list' }) : f('attachments', 'Drawing list')] },
      ...when('issues', { id: 'Issue', at: [2, 3], ...fresh, fields: [f('title', 'Text'), f('choice', 'Yours, or none'), ...when('fixes', f('suggestions', 'Fix list'))] }),
      ...when('comments', { id: 'Comment', at: [2, 4], ...fresh, fields: [f('text', 'Text'), f('on', 'What you marked'), f('answer', 'Text')] })] }
  }
  const cost = { type: 'cost', items: [{ what: 'Height of the picture in the chat', unit: 'px', before: 3846, now: 935, how: 'measured', from: 'the same summary, with eight sections' }] }

  const look = both('A turn in the list', 'I box all that it changed, also far up on the page'), again = both('The same turn again', 'The boxes go away, and you read it as one text'), asked = both('The title of the page', 'It opens to what you asked for, in case you have forgotten')
  const past = [...both('“As it is now”, at the top', 'You choose a turn, and see the page as it was after it'), ...both('“All features”, at the top', 'You choose one, and only what I did on it is left')]
  const outlined = seen('outlined', 'What is new outlined', 'when the page opens')

  const pr = { type: 'decision', before: { question: 'May I open a pull request?', answers: [{ if: 'Always', then: 'I open it' }] }, now: { question: 'May I open a pull request?', answers: [{ if: 'Something waits for you', then: 'It is stopped, and I say what waits' }, { if: 'You have decided', then: 'I open it' }] } }
  const fix = both('Fix, on an issue', 'I do it before anything else, and nothing more than that'), explain = both('Explain more', 'I add more words or pictures, and then you choose again'), accept = both('“2 suggested fixes”', 'Each says what it does and costs. Accept one, and I do it in that way'), reply = { by: 'write', do: 'In the box under an issue', then: 'You can ask me back until you choose. Then it folds to one line that says why' }
  const issues = side => seen('issues', side === 'then' ? 'Suggested fixes added' : 'Suggested fixes and answers added', 'to the list of issues', side)

  const mark = [{ keys: ['C'], on: 'mouse', do: 'Press it, or click Comment', then: 'What you point at gets an outline, so you see what I will get' }, { ...tap, do: 'Comment, at the bottom', then: 'The next thing you tap is what you comment on' }, ...both('What you mean', 'Write what you want there, in a few words'), { by: 'draw', do: 'Around a part of a picture', then: 'I get only that part, as a picture' }, { by: 'point', on: 'mouse', do: 'The speech bubble in the drawing below', then: 'You see what was written, and what I did about it' }, { ...tap, do: 'The speech bubble in the drawing below', then: 'You see what was written, and what I did about it' }]
  const sent = { keys: ['Ctrl', 'Enter'], on: 'mouse', do: 'While you write', then: 'I get it at once, instead of after ten seconds' }
  const bubble = seen('bubble', 'Comment and its answer added', 'to a drawing')
  const talk = { type: 'lanes', who: ['You', 'Page', 'Agent'], calls: [{ from: 0, to: 1, text: 'Write on the page' }, { from: 0, to: 2, text: 'Tell it in the chat', change: 'gone' }, { from: 1, to: 2, text: 'Ten seconds after your last word', change: 'new' }, { from: 2, to: 1, text: 'Answer where you wrote' }] }

  const terminal = [{ run: 'claude plugin marketplace add Voxar-org/living-summary', do: 'In a terminal: say where it is' }, { run: 'claude plugin install living-summary@living-summary', do: 'Install it', then: 'It needs Node 22 and ImageMagick' }], begin = { by: 'write', do: 'Ask for a change in your project, as you always do', then: 'I make the page, and keep it as I work' }
  const web = [...both('In claude.ai: Customize, Plugins, Add, Add marketplace', 'It takes a paid plan'), { by: 'write', do: 'Voxar-org/living-summary', then: 'Add the plugin that comes up. Claude Code on the same account gets it too' }]
  const where = table(['Your computer', 'claude.ai'], ['The page is beside the chat', 'yes', { v: 'yes', text: 'As an artifact' }], ['What you write reaches me by itself', { v: 'yes', text: 'After ten seconds' }, { v: 'no', text: 'Press Send now' }], ['Your app can be used in the page', 'yes', { v: 'partly', text: 'If it is an artifact too' }])

  const safari = not('skipped', 'Chromium only'), phone = not('skipped', 'Not used'), untried = not('skipped', 'Not tried there')
  const rows = { comments: ['Comments', 'yes', 'yes', 'yes', safari, phone], choices: ['Choices on issues', 'yes', 'yes', 'yes', safari, phone], keys: ['Shift, Alt and Ctrl', 'yes', 'na', untried, safari, 'na'], live: ['The page inside the page', 'yes', 'yes', untried, safari, phone], fixes: ['Suggested fixes', 'yes', 'yes', untried, safari, phone], replies: ['Answers on an issue', 'yes', 'yes', untried, safari, phone] }
  // web: also in claude.ai, which came later.
  const tested = (web, ...names) => ({ id: 'tested', kind: 'tested', title: 'I say where it was tried, and where it was not', text: 'What I did not try is never left out, and the icon says why.', attachments: [table(...[['Computer', 'Phone size', 'claude.ai', 'Safari', 'Real phone'], ...names.map(n => rows[n])].map((r, i) => web ? r : r.filter((_, k) => k !== (i ? 3 : 2))))] })

  // ---- The turns.
  run(['start', title, '--turn', 'The first page', '--at', '2026-12-22T15:53:00Z'])
  run(['describe'], { details: { Asked: ['One page that is understood at a glance, instead of a long answer in the chat.'], 'About this page': ['This is how the tool itself was made, in two days and told short. The page is made with the tool, so all that it tells about can be tried in it.'], 'Not tried': ['Safari, and a real phone.'] } })
  add({ id: 'why', kind: 'new', title: 'This prompt started it', text: 'You now get one picture in the chat, with what matters most first. All of it is on this page. I only write the data and the tool draws it, so it looks the same each time and you know where to look.', tags: ['The page'], attachments: [
    { type: 'quote', who: 'What you asked for, in short', text: 'After a long session you give me a wall of text. I can’t see what changed, what you tested, or what you left for me.\n\nMake one page that I understand at a glance: how it was, how it is now, and what I have to decide. My memory is always full, so never make me look for anything.' },
    { type: 'pair', what: 'Wall of text replaced by a picture', page: 'in the chat', before: at('long.png'), now: at('short.png') }] },
  { id: 'screens', kind: 'new', title: 'A changed screen stands beside how it was', text: 'I photograph a screen before I change it, and again after. The tool finds what differs, so that you never have to.', tags: ['Comparing'], attachments: [howto(...point), reasons] },
  { id: 'drawings', kind: 'new', title: 'What has no screen is drawn', text: 'Data, calls, rules and costs get a drawing instead of a paragraph. Green is new, red is gone and yellow is changed, everywhere on the page. This is what a summary is made of.', tags: ['The page'], attachments: [data()] })
  none()

  turn('Ways to compare', '2026-12-22T17:51:00Z')
  add({ id: 'screens', attachments: [howto(...point, ...ways), reasons] }); none()

  turn('Your decisions', '2026-12-22T18:54:00Z')
  add({ id: 'turns', kind: 'new', title: 'Each turn lights up what it changed', text: 'When you ask for more, I change the section that it is about instead of adding one at the end. So the page stays one story, and what you have not seen is boxed when you open it.', tags: ['Turns'], attachments: [howto(...look, ...again, ...asked), outlined] },
    { id: 'decide', kind: 'new', title: 'Issues wait for your choice', text: 'What I find and do not fix stands at the end of the page, so that it is not lost in the chat. I never choose for you, and I open no pull request while something waits.', tags: ['Issues'], attachments: [howto(...fix), pr] }, { id: 'drawings', attachments: [data('issues')] })
  run(['issue', 'The page cannot be seen as it was after an earlier turn', '--tag', 'Turns', '--text', 'What a turn changed is boxed, but not how it looked before the later ones.'])

  turn('Installation', '2026-12-22T20:07:00Z')
  // Its section is added with the next turn, so that it stands after the ones about using the page.
  none()

  turn('Comments', '2026-12-22T22:16:00Z')
  add({ id: 'comments', kind: 'new', title: 'Anything on the page can be commented on', text: 'Point at what you mean instead of describing it to me. I get your words with the place that they are about.', tags: ['Comments'], attachments: [howto(...mark), bubble] },
    { id: 'drawings', attachments: [data('issues', 'comments'), cost] }, tested(false, 'comments', 'choices'))
  run(['add', '--turn', 'installation'], [{ id: 'install', kind: 'new', title: 'Two commands install it', text: 'It is a plugin for Claude Code. It tells me when to keep the page and how, so you do not have to ask for it.', tags: ['Installation'], attachments: [howto(...terminal, begin)] }])
  none()

  turn('Shift, Alt and the app', '2026-12-22T23:20:00Z')
  add({ id: 'screens', title: 'A changed screen stands beside how it was, and can be used', text: 'I photograph a screen before I change it, and again after. The tool finds what differs, so that you never have to. Where your app can run in a browser, you can also use it here, before you say yes to it.', attachments: [howto(...point, ...ways, ...keys, ...use), reasons, live] },
    { id: 'drawings', attachments: [data('issues', 'comments', 'live'), cost] }, tested(false, 'comments', 'choices', 'keys', 'live')); none()

  turn('Comments come by themselves', '2026-12-23T00:35:00Z')
  add({ id: 'comments', text: 'Point at what you mean instead of describing it to me. I get your words with the place that they are about, and without a word in the chat. My answer stands where you wrote.', attachments: [howto(...mark, sent), bubble, talk] },
    { id: 'decide', attachments: [howto(...fix, ...explain), pr] }); none()

  turn('claude.ai', '2026-12-23T11:01:00Z')
  add({ id: 'install', title: 'It works in claude.ai and in Claude Code', text: 'It is one plugin for both. In a chat on claude.ai the page is an artifact, private until you share it.', attachments: [howto(...web, ...terminal, begin), where] }, tested(true, 'comments', 'choices', 'keys', 'live')); none()

  turn('Looking back', '2026-12-23T13:21:00Z')
  add({ id: 'turns', title: 'Each turn lights up what it changed, and you can go back to it', attachments: [howto(...look, ...again, ...past, ...asked), outlined] }); run(['fixed', 'the-page-cannot-be-seen-as-it-was'])

  turn('Suggested fixes', '2026-12-23T17:04:00Z')
  add({ id: 'decide', title: 'Issues wait for your choice, with fixes to choose from', text: 'What I find and do not fix stands at the end of the page, so that it is not lost in the chat. Where I know a way to fix it, I say what it does and what it costs. I never choose for you, and I open no pull request while something waits.', attachments: [howto(...fix, ...explain, ...accept), issues('then'), pr] },
    { id: 'drawings', attachments: [data('issues', 'comments', 'live', 'fixes'), cost] }, tested(true, 'comments', 'choices', 'keys', 'live', 'fixes'))
  run(['issue', 'A summary cannot replace an older copy of itself', '--tag', 'Installation', '--text', 'If you work on one task both in claude.ai and on your own computer, the computer has an older copy when you come back to it. It cannot take the newer one yet.', ...attach('copies', { type: 'states', states: [{ id: 'none', name: 'No copy here', at: [1, 2] }, { id: 'newest', name: 'Newest copy', at: [1, 1] }, { id: 'older', name: 'Older copy', at: [3, 1] }], moves: [{ from: 'none', to: 'newest', text: 'Restore' }, { from: 'newest', to: 'older', text: 'Work goes on elsewhere' }, { from: 'older', to: 'newest', text: 'Not possible yet' }] })])
  const older = 'a-summary-cannot-replace-an-older-copy-of'
  run(['suggest', older, 'Use the copy that has all the turns of the other', '--text', 'The copy with fewer turns is put aside, not deleted. If both have turns of their own, I change nothing and tell you. A small change, with tests.'])
  run(['suggest', older, 'Also put two copies together', '--text', 'If both have turns of their own, all of them are kept. A larger change, for something that only happens when you work on one task in two places at once.'])

  turn('Answers on issues', '2026-12-23T18:40:00Z')
  add({ id: 'decide', title: 'Issues wait for your choice, and you can ask before you make it', text: 'What I find and do not fix stands at the end of the page, so that it is not lost in the chat. Where I know a way to fix it, I say what it does and what it costs. I never choose for you, and I open no pull request while something waits.', attachments: [howto(...fix, ...explain, ...accept, reply), issues(), pr] },
    { id: 'comments', attachments: [howto(...mark, sent, { by: 'write', do: 'In the box under a question', then: 'That is your answer, and I go on from there' }), bubble, talk] }, tested(true, 'comments', 'choices', 'keys', 'live', 'fixes', 'replies'))
  run(['question', 'Should I keep one browser running?', '--tag', 'The page', '--text', 'I start a browser each time I take pictures, and on a Mac its icon jumps in the Dock. If one is kept running, the icon should come only once, but the browser uses memory all the time. I have tried neither of the other two. I would leave it as it is until it bothers you.',
    ...attach('browser', table(['As it is', 'One that stays', 'One made without windows'], ['The icon jumps', 'Each time', 'Once', 'Never'], ['Runs when it is not used', 'No', 'Yes', 'No'], ['Has to be downloaded', 'No', 'No', 'Yes']))])

  // ---- What the reader wrote and has seen: they come back after the last two turns.
  const at2 = '2026-12-23T18:50:00.000Z'; put(home, id, 'comments.json', { [`${id}.wait`]: { text: 'What if I am still writing?', at: '2026-12-23T00:50:00.000Z', on: { part: 'comments', draw: 2, detail: 'Ten seconds after your last word', side: 'Now' } }, [`${id}.cloud`]: { text: 'Does it matter if I only work in claude.ai?', at: at2, on: { issue: older } } })
  run(['answer', 'wait', 'Then I wait until you are done, for two minutes at most.']); run(['answer', 'cloud', 'No. There is only one copy then, in the artifact, so nothing gets old. If you never move a task between the two, choose “Don’t fix”.', '--short', 'It matters only if a task is moved between claude.ai and a computer'])
  put(home, id, 'seen.json', { [id]: { turn: 'looking-back', before: null } })
})
