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
const seen = (name, what, page, side = 'now', mark) => ({ type: 'pair', what, page, ...(mark && { mark: { now: [mark] } }), before: path.join(here, 'pictures/before', name + '.png'), now: path.join(here, 'pictures', side, name + '.png') })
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
  const held = (name, key, what, mark) => seen(name, what, `while you hold ${key}`, 'now', mark), lenses = [held('alt', 'Alt', 'Line between before and now added'), held('shift', 'Shift', 'Hole to the old picture added', [56, 56, 17.5, 33]), held('ctrl', 'Ctrl', 'Everything but the change faded')]
  const use = [...both('The small page below', 'It is the real thing, not a picture. Press what you like, nothing outside it changes'), { by: 'scroll', on: 'mouse', do: 'Past the app', then: 'The page scrolls on. The wheel is the app’s only when you have moved the mouse in it' }, ...both('Start over, under the app', 'It is as when you opened it'), ...both('Comment, and then something in the app', 'I get its name and the page it was on')]
  const runs = (...more) => table(['In the page'], ['A web app, or one page of it', { v: 'yes', text: 'I copy its build, so it always works' }], ['One component, or your design system', { v: 'yes', text: 'From its gallery' }], ['An app on a local server', { v: 'yes', text: 'While the server runs' }], ...more, ['An app with no web version', { v: 'no', text: 'Only pictures of it' }])
  const photos = { ...table(['How I photograph it'], ['Website', 'In a browser that you do not see'], ['iPhone', 'In the simulator'], ['Android', 'On the device or emulator that is connected'], ['Mac app', 'It draws its window without showing it']), what: 'Pictures from every kind of app' }
  const reasons = seen('reasons', 'Reason added to what was not tried', 'in the table of tests')
  const stop = both('The square under the app', 'It stops, and uses nothing on your computer. The same button then starts it again'), heavy = ['A heavy one, such as 3D or a game', { v: 'yes', text: 'When you press Play' }]
  const live = { type: 'live', what: 'Picture replaced by the thing itself', page: 'in this section', shows: 'app', size: [390, 844], now: { folder: at('page'), path: '/index.html' } }

  // What a summary is made of. has: which of the later things there are.
  const data = (...has) => {
    const f = (name, type, more) => ({ name, type, ...more }), when = (k, ...l) => has.includes(k) ? l : [], fresh = { change: 'new' }
    return { type: 'relations', what: 'What a summary is made of', show: 'types', types: [
      { id: 'Summary', at: [1, 1], fields: [f('title', 'Text'), f('turns', 'Turn list', { to: 'Turn' }), f('parts', 'Part list', { to: 'Part' }), ...when('issues', f('issues', 'Issue list', { to: 'Issue', ...fresh })), ...when('comments', f('comments', 'Comment list', { to: 'Comment', ...fresh }))] },
      { id: 'Turn', at: [2, 1], fields: [f('name', 'Text'), f('at', 'Time')] },
      { id: 'Part', at: [2, 2], fields: [f('title', 'Text'), f('turns', 'Turn list', { to: 'Turn' }), has.includes('live') ? f('attachments', 'Attachment list', { was: 'Drawing list' }) : f('attachments', 'Drawing list')] },
      ...when('issues', { id: 'Issue', at: [2, 3], ...fresh, fields: [f('title', 'Text'), f('choice', 'Yours, or none'), ...when('fixes', f('suggestions', 'Fix list'))] }),
      ...when('comments', { id: 'Comment', at: [2, 4], ...fresh, fields: [f('text', 'Text'), f('on', 'What you marked'), f('answer', 'Text')] })] }
  }
  const kinds = { ...table(['What I draw'], ['A screen looks different', 'Before and now'], ['The way through the app', 'The screens in a row'], ['Data', 'Types, and what belongs to what'], ['Calls between app and server', 'Who asks whom, in order'], ['A rule or a permission', 'Each answer, and where it leads'], ['Something that can be paused, sent or closed', 'Its states'], ['Timing, retries, waiting', 'A time line'], ['A rule that moved in the code', 'The places that use it'], ['Time, money, size', 'Bars for before and now'], ['Support and tests', 'A table with icons'], ['Something that none of these fits', 'A new kind, which I make']), what: 'Which drawing you get for what' }
  const cost = { type: 'cost', what: 'What the picture in the chat costs in height', items: [{ what: 'Height of the picture in the chat', unit: 'px', before: 3846, now: 935, how: 'measured', from: 'the same summary, with eight sections' }] }

  const look = both('A turn in the list', 'I box all that it changed, also far up on the page'), again = both('The same turn again', 'The boxes go away, and you read it as one text'), asked = both('The title of the page', 'It opens to what you asked for, in case you have forgotten')
  const margin = [{ by: 'point', on: 'mouse', do: 'The dots in the left margin', then: 'The list unfolds: the name of each turn, the last one first, and how much it changed' }, { by: 'point', on: 'mouse', do: 'One turn in it', then: 'What it changed lights up for as long as you point' }, { ...click, do: 'The turn', then: 'It stays lit, and a line goes from it to each thing. You are taken there if it is out of sight' }, { ...tap, do: 'A turn in the list at the bottom of the screen', then: 'What it changed lights up, and you are taken there' }, ...both('“New since you looked”', 'All that is new at once. The same again, and none of it'), { by: 'scroll', do: 'Down the page', then: 'The list stays with you, and says how much is above and below: “2 above, 1 below”' }, { by: 'point', on: 'mouse', do: 'A section', then: 'The turns that made it are marked in the list' }]
  const listed = { type: 'flow', what: 'From a dot to what it changed', size: [800, 960], steps: ['A dot for each turn', 'Point: their names', 'Click: what it changed', 'Go on: the lines stay with you'].map((cap, i) => ({ cap, img: path.join(here, `pictures/now/margin-${i + 1}.png`) })) }
  const stays = { ...table(['After a reload'], ['Where you were on the page', 'yes'], ['The turns and the feature you picked', 'yes'], ['How you compare pictures', 'yes'], ['A comment you had begun to write', 'yes']), what: 'What is still there' }
  const chosen = [...both('“All features”, at the top', 'You choose a tag, and only what I did on that feature is left, with its issues and questions'), ...both('The same again, and “All features”', 'All of it is back, and you are at the same place'), { by: 'write', do: '“Tag this as Payments”', then: 'I tag what I write by myself. This is for when you call it something else' }]
  const earlier = [...both('The two markers on the list of turns, and drag them', 'Only what the turns between them changed is shown, as it was after the last one. The rest is one line, which opens'), ...both('“2 above” or “1 below” on a turn', 'You are taken to the closest thing it changed there'), ...both('“Next updated” or “Next new”', 'You are taken to the next section that changed, or that came'), ...both('“All”, over the list', 'All of it is shown, as it is now. Nothing is lost by looking')]
  const kept = { ...table(['In an earlier turn'], ['What a section said then', 'yes'], ['What I have removed since', 'yes'], ['Issues that were open then', 'yes'], ['Writing or choosing there', { v: 'no', text: 'Not possible there' }]), what: 'What you see when you go back' }
  const outlined = seen('outlined', 'What is new outlined', 'when the page opens')

  const pr = { type: 'decision', what: 'Pull requests wait for what you have not decided', before: { question: 'May I open a pull request?', answers: [{ if: 'Always', then: 'I open it' }] }, now: { question: 'May I open a pull request?', answers: [{ if: 'Something waits for you', then: 'It is stopped, and I say what waits' }, { if: 'You have decided', then: 'I open it' }] } }
  const fix = both('Fix, on an issue', 'I do it before anything else, and nothing more than that'), later = both('Fix later', 'I remind you after the pull request, and when the next task starts'), leave = both('Don’t fix', 'I leave it, and do not bring it up again'), explain = both('Explain more', 'I add more words or pictures, and then you choose again'), accept = both('“2 suggested fixes”', 'Each says what it does and costs. Accept one, and I do it in that way'), reply = { by: 'write', do: 'In the box under an issue', then: 'You can ask me back until you choose. Then it folds to one line that says why' }
  const issues = side => seen('issues', side === 'then' ? 'Suggested fixes added' : 'Suggested fixes and answers added', 'to the list of issues', side, [17, 35, 79, side === 'then' ? 33 : 64])

  const mark = [{ keys: ['C'], on: 'mouse', do: 'Press it, or click Comment', then: 'What you point at gets an outline, so you see what I will get' }, { ...tap, do: 'Comment, at the bottom', then: 'The next thing you tap is what you comment on' }, ...both('What you mean', 'Write what you want there, in a few words'), { by: 'draw', do: 'Around a part of a picture', then: 'I get only that part, as a picture' }, { keys: ['↑', '↓', 'Enter'], on: 'mouse', do: 'Instead of the mouse', then: 'They go from one thing to the next, and mark it' }, ...both('Your own speech bubble', 'You can change it or take it back until I have answered'), { by: 'point', on: 'mouse', do: 'The speech bubble in the drawing below', then: 'You see what was written, and what I did about it' }, { ...tap, do: 'The speech bubble in the drawing below', then: 'You see what was written, and what I did about it' }]
  const sent = { keys: ['Ctrl', 'Enter'], on: 'mouse', do: 'While you write', then: 'I get it at once, instead of after ten seconds' }
  const bubble = seen('bubble', 'Comment and its answer added', 'to a drawing')
  const talk = { type: 'lanes', what: 'You no longer have to tell me in the chat that you wrote something', who: ['You', 'Page', 'Agent'], calls: [{ from: 0, to: 1, text: 'Write on the page' }, { from: 0, to: 2, text: 'Tell it in the chat', change: 'gone' }, { from: 1, to: 2, text: 'Ten seconds after your last word', change: 'new' }, { from: 2, to: 1, text: 'Answer where you wrote' }] }

  const wait = { type: 'timeline', what: 'I wait until you have written all of it', unit: 's', max: 40, tracks: [{ name: 'You', marks: [{ at: 0, to: 6, text: 'First comment' }, { at: 12, to: 20, text: 'Second' }] }, { name: 'Agent', marks: [{ at: 30, text: 'Gets both, ten seconds later' }] }] }
  const phoned = { type: 'flow', what: 'A comment on a phone', size: [780, 1440], steps: [['Tap Comment', [80, 78.6]], ['Tap what you mean', [22, 47.3]], ['Write, and save', [67, 37.6]], ['It waits for me there']].map(([cap, tap], i) => ({ cap, tap, img: path.join(here, `pictures/now/phone-${i + 1}.png`) })) }

  const ask = [{ by: 'write', do: 'In the box under the question', then: 'That is your answer. I go on with it at once' }, ...both('Skip', 'It does not matter to you. I do what I find best, and never ask it again'), ...both('Explain more', 'I add what is missing, and then it is yours again'), ...both('“1 question waits”, at the bottom', 'It goes to what waits for you, wherever you are on the page')]
  const asks = { type: 'decision', what: 'A question is no longer lost in the chat', before: { question: 'I need to know something', answers: [{ if: 'Always', then: 'I ask in the chat, and more is written after it' }] }, now: { question: 'I need to know something', answers: [{ if: 'I can find it out', then: 'I do, and do not ask' }, { if: 'Only you can say', then: 'It stands on the page until you answer or skip it' }] } }

  const say = (what, then) => ({ by: 'write', do: `“${what}”`, then }), back = [say('Make a summary of what we did yesterday', 'I read what was said and done in that session, check it against the code, and make its turns'), say('When did we change the price?', 'I search the summaries of all your tasks, not only this one'), say('What does an order look like in the database?', 'I remember the data that I have drawn in your project, and draw it again'), say('Go on with yesterday’s summary', 'I find it, also from a new chat, and add a turn to it')]
  const known = { ...table(['From before I kept a page'], ['What you asked, and when', 'yes'], ['What I changed in the code', 'yes'], ['Pictures that were taken', 'yes'], ['How a screen looked', { v: 'partly', text: 'Partly: if the old version still starts' }], ['What was not written down', { v: 'no', text: 'Cannot be found out' }]), what: 'What I can still find out' }

  const share = [say('Put it on our website', 'I make a copy with your app in it. Nothing in it can be saved, and your comments stay out unless you want them in'), say('Take that picture away for good', 'It goes out of the earlier turns too, so nobody can look back to it'), ...both('Share, in claude.ai', 'Only you see the artifact until you do this')]
  const places = { ...table(['Kept where', 'Who sees it'], ['On your computer', 'In a folder of its own, never in your project', 'You'], ['As an artifact', 'In your claude.ai account', 'You, until you share it'], ['As a copy on a website', 'Where you put it', 'Whoever finds it']), what: 'Where a summary is, and who can read it' }

  const link = { by: 'write', do: '“Use github.com/Voxar-org/living-summary for this”', then: 'Without installing: I fetch it and use it for this task. In the next session you say it again' }
  const terminal = [{ run: 'claude plugin marketplace add Voxar-org/living-summary', do: 'In a terminal: say where it is' }, { run: 'claude plugin install living-summary@living-summary', do: 'Install it', then: 'It needs Node 22 and ImageMagick' }], begin = { by: 'write', do: 'Ask for a change in your project, as you always do', then: 'I make the page, and keep it as I work' }
  const web = [...both('In claude.ai: Customize, Plugins, Add, Add marketplace', 'It takes a paid plan'), { by: 'write', do: 'Voxar-org/living-summary', then: 'Add the plugin that comes up. Claude Code on the same account gets it too' }]
  const where = { ...table(['On your computer', 'As an artifact'], ['From Claude Code', 'yes', 'yes'], ['From a chat on claude.ai', { v: 'no', text: 'The chat does not reach it' }, 'yes'], ['With an agent that is not Claude', { v: '-', why: 'skipped', text: 'Not tried' }, 'no'], ['Opens on your phone too', 'no', 'yes'], ['The data stays with you', 'yes', { v: 'no', text: 'It is on claude.ai' }], ['What you write reaches me', { v: 'yes', text: 'By itself, after ten seconds' }, { v: 'yes', text: 'When you press Send now' }], ['Your app can be used in the page', 'yes', { v: 'partly', text: 'Partly: only an app that is an artifact too' }]), what: 'Two places for the page. You choose' }
  const systems = { ...table(['Mac', 'Windows', 'Linux'], ['The tool', 'yes', { v: '-', why: 'tests', text: 'Only automatic tests' }, 'yes']), what: 'Computers it was used on' }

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
  { id: 'screens', kind: 'new', title: 'A changed screen stands beside how it was', text: 'I photograph a screen before I change it, and again after. The tool finds what differs, so that you never have to. If a change can reach many screens, I compare them all and show those that differ.', tags: ['Comparing'], attachments: [howto(...point), reasons, photos] },
  { id: 'drawings', kind: 'new', title: 'What has no screen is drawn', text: 'Data, calls, rules and costs get a drawing instead of a paragraph. Green is new, red is gone and yellow is changed, in every drawing. This is what a summary is made of.', tags: ['The page'], attachments: [kinds, data()] })
  none()

  turn('Ways to compare', '2026-12-22T17:51:00Z')
  add({ id: 'screens', attachments: [howto(...point, ...ways), reasons, photos] }); none()

  turn('Your decisions', '2026-12-22T18:54:00Z')
  add({ id: 'turns', kind: 'new', title: 'Each turn lights up what it changed', text: 'When you ask for more, I change the section that it is about instead of adding one at the end. So the page stays one story, and what you have not seen is boxed when you open it.', tags: ['Turns'], attachments: [howto(...look, ...again, ...asked), outlined] },
    { id: 'margin', kind: 'new', title: 'The list in the margin leads you to every change', text: 'Each turn has a name and a colour of its own. In a wide window the names always show. In a narrower one they are dots, so that the page keeps its width.', tags: ['Turns'], attachments: [howto(...margin), listed] },
    { id: 'decide', kind: 'new', title: 'Issues wait for your choice', text: 'What I find and do not fix stands at the end of the page, so that it is not lost in the chat. I never choose for you, and I open no pull request while something waits.', tags: ['Issues'], attachments: [howto(...fix, ...later, ...leave), pr] }, { id: 'drawings', attachments: [kinds, data('issues')] })
  run(['issue', 'The page cannot be seen as it was after an earlier turn', '--tag', 'Turns', '--text', 'What a turn changed is boxed, but not how it looked before the later ones.'])

  turn('Installation', '2026-12-22T20:07:00Z')
  none()

  turn('Comments', '2026-12-22T22:16:00Z')
  add({ id: 'comments', kind: 'new', title: 'Anything on the page can be commented on', text: 'Point at what you mean instead of describing it to me. I get your words with the place that they are about.', tags: ['Comments'], attachments: [howto(...mark), bubble, phoned] },
    { id: 'drawings', attachments: [kinds, data('issues', 'comments'), cost] }, tested(false, 'comments', 'choices'))
  none()

  turn('Shift, Alt and the app', '2026-12-22T23:20:00Z')
  add({ id: 'keys', kind: 'new', title: 'Hold a key to compare one picture in another way', text: 'Before, you had to change how all pictures are compared to look closer at one. Try the keys on the pictures here.', tags: ['Comparing'], attachments: [howto(...keys, { ...tap, do: '“Side by side”, at the top', then: 'The same three ways without a keyboard, for all pictures at once' }), ...lenses] },
    { id: 'live', kind: 'new', title: 'Your app can be used in the page', text: 'Where your app can run in a browser, I put it here, so that you try the change before you say yes to it. If I can build the old one too, both are beside each other.', tags: ['Your app'], attachments: [howto(...use), live, runs()] },
    { id: 'drawings', attachments: [kinds, data('issues', 'comments', 'live'), cost] }, tested(false, 'comments', 'choices', 'keys', 'live')); none()

  turn('Comments come by themselves', '2026-12-23T00:35:00Z')
  add({ id: 'comments', text: 'Point at what you mean instead of describing it to me. I get your words with the place that they are about, and without a word in the chat. My answer stands where you wrote.', attachments: [howto(...mark, sent), bubble, talk, wait, phoned] },
    { id: 'decide', attachments: [howto(...fix, ...later, ...leave, ...explain), pr] }); none()

  turn('Earlier work', '2026-12-23T00:48:00Z')
  add({ id: 'earlier', kind: 'new', title: 'Work from before can be put in, and found again', text: 'You do not have to have used this from the start. Claude Code keeps what was said in each session on your computer, and I make the page from it. This only works there: a chat on claude.ai keeps nothing that I can read. What I cannot find out, I say, and do not guess.', tags: ['Earlier work'], attachments: [howto(...back), known] },
    { id: 'stays', kind: 'new', title: 'The page remembers where you were', text: 'Close it in the middle of something and come back later. When I have added a turn, it opens at the top instead, with what is new marked.', tags: ['The page'], attachments: [stays] }); none()

  turn('Questions', '2026-12-23T01:37:00Z')
  add({ id: 'questions', kind: 'new', title: 'I ask you here, and remember what you have not answered', text: 'Each question says what it is about, what each answer changes and what I would do, so you can answer without reading anything else. There is one at the end of this page. If one is left when I want to open a pull request, I remind you first.', tags: ['Questions'], attachments: [howto(...ask), asks] }); none()

  // It stands after the sections about using the page, so it is put in here.
  run(['add', '--turn', 'installation'], [{ id: 'install', kind: 'new', title: 'Two commands install it', text: 'It is a plugin for Claude Code. It tells me when to keep the page and how, so you do not have to ask for it.', tags: ['Installation'], attachments: [howto(...terminal, link, begin)] }])

  turn('claude.ai', '2026-12-23T11:01:00Z')
  add({ id: 'install', title: 'It works in claude.ai and in Claude Code', text: 'It is one plugin for both. The page can be an artifact from either of them. On your own computer it can also be shown by a small server there: choose that to keep the data with you.', attachments: [howto(...web, ...terminal, link, begin), where, systems] }, tested(true, 'comments', 'choices', 'keys', 'live')); none()

  turn('Looking back', '2026-12-23T13:21:00Z')
  add({ id: 'turns', title: 'Each turn lights up what it changed', attachments: [howto(...look, ...again, ...asked), outlined] },
    { id: 'features', kind: 'new', title: '“All features” shows one feature alone, by its tag', text: 'I tag each section, issue and question with the features that it is about. When a page gets long, choose the one you care about.', tags: ['Tags'], attachments: [howto(...chosen), seen('feature', 'All but one feature hidden', 'from the list at the top', 'now', [2.2, 9, 17.6, 6.4])] },
    { id: 'history', kind: 'new', title: 'The list of turns takes you back in the page’s history', text: 'I change a section when the work changes, so the page always says how it is now. How it was after each turn is kept, and you can go back to it.', tags: ['History'], attachments: [howto(...earlier), seen('history', 'Earlier turn shown', 'from the list at the top', 'now', [2.2, 12, 17.6, 8.5]), kept] }); run(['fixed', 'the-page-cannot-be-seen-as-it-was'])
  add({ id: 'share', kind: 'new', title: 'You decide who sees it', text: 'A summary can have your code’s names and pictures of your app in it, so nothing is shared by itself.', tags: ['Sharing'], attachments: [howto(...share), places] })

  turn('Suggested fixes', '2026-12-23T17:04:00Z')
  add({ id: 'decide', title: 'Issues wait for your choice, with fixes to choose from', text: 'What I find and do not fix stands at the end of the page, so that it is not lost in the chat. Where I know a way to fix it, I say what it does and what it costs. I never choose for you, and I open no pull request while something waits.', attachments: [howto(...fix, ...later, ...leave, ...explain, ...accept), issues('then'), pr] },
    { id: 'drawings', attachments: [kinds, data('issues', 'comments', 'live', 'fixes'), cost] }, tested(true, 'comments', 'choices', 'keys', 'live', 'fixes'))
  const finger = 'one-picture-cannot-be-compared-by-itself-on'
  run(['issue', 'One picture cannot be compared by itself on a phone', '--tag', 'Comparing', '--text', 'Shift, Alt and Ctrl need a keyboard. With a finger you can only change how all pictures are compared, at the top of the page.', ...attach('finger', { ...table(['Mouse and keyboard', 'Finger'], ['All pictures at once', 'yes', 'yes'], ['One picture, for a moment', 'yes', 'no']), what: 'What can be compared in another way' })])
  run(['suggest', finger, 'Hold a finger on a picture to see the other one', '--text', 'The same as Shift with a mouse. A small change. The phone’s own menu, where you save a picture, then no longer comes when you hold.'])
  run(['suggest', finger, 'Put a button under each picture', '--text', 'Easier to find, and nothing else changes. But each pair of pictures gets taller, so there is more to scroll past.'])

  turn('Answers on issues', '2026-12-23T18:40:00Z')
  add({ id: 'decide', title: 'Issues wait for your choice, and you can ask before you make it', text: 'What I find and do not fix stands at the end of the page, so that it is not lost in the chat. Where I know a way to fix it, I say what it does and what it costs. I never choose for you, and I open no pull request while something waits.', attachments: [howto(...fix, ...later, ...leave, ...explain, ...accept, reply), issues(), pr] },
    { id: 'comments', attachments: [howto(...mark, sent, { by: 'write', do: 'In the box under an issue', then: 'It is about that issue, and the answer comes there' }), bubble, talk, wait, phoned] }, tested(true, 'comments', 'choices', 'keys', 'live', 'fixes', 'replies'))
  run(['question', 'Should an unanswered question stop a pull request?', '--tag', 'Questions', '--text', 'I keep track of what I have asked you. If something is unanswered when I want to open a pull request, I stop, tell you what it is, and wait until you answer or press Skip. I could instead remind you and open it anyway. Then nothing waits for you, but your answer may come after the code is merged. I would keep it as it is.',
    ...attach('stop', { ...table(['It stops, as now', 'I only remind you'], ['I tell you which questions you have not answered', 'yes', 'yes'], ['The pull request waits for your answers', 'yes', 'no'], ['Your answers get into the pull request', 'yes', { v: 'partly', text: 'Partly: only if you answer in time' }]), what: 'What you would get' })])

  turn('Play and Stop', '2026-12-23T23:45:00Z')
  add({ id: 'live', title: 'Your app can be used in the page, and stopped', text: 'Where your app can run in a browser, I put it here, so that you try the change before you say yes to it. If I can build the old one too, both are beside each other. One that would slow your computer down waits until you press Play.', attachments: [howto(...use, ...stop), live, runs(heavy)] }); none()

  // The tool puts a new section last. Here the two lists at the top of the page are told about beside the list in the margin.
  const whole = path.join(home, id, 'summary.json'), s = JSON.parse(fs.readFileSync(whole, 'utf8')), up = s.parts.filter(p => ['features', 'history'].includes(p.id)); s.parts = s.parts.filter(p => !up.includes(p)); s.parts.splice(s.parts.findIndex(p => p.id === 'margin') + 1, 0, ...up); fs.writeFileSync(whole, JSON.stringify(s))

  // ---- What the reader wrote and has seen: they come back after the last two turns.
  const at2 = '2026-12-23T18:50:00.000Z'; put(home, id, 'comments.json', { [`${id}.wait`]: { text: 'What if I am still writing?', at: '2026-12-23T00:50:00.000Z', on: { part: 'comments', draw: 2, detail: 'Ten seconds after your last word', side: 'Now' } }, [`${id}.until`]: { text: 'Is there a way to do it until then?', at: at2, on: { issue: finger } } })
  run(['answer', 'wait', 'Then I wait until you are done, for two minutes at most.']); run(['answer', 'until', 'Yes. Press “Side by side” at the top of the page and choose another way. It changes all the pictures, and you can change it back.', '--short', 'Until then, all pictures can be changed at the top'])
  put(home, id, 'seen.json', { [id]: { turn: 'suggested-fixes', before: null } })
})
