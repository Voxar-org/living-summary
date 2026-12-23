// Making a summary after the fact: what the command reads from a session's transcript. Every transcript here is made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { desk, git, start, temp } from './desk.mjs'
import { folderOf, image, session } from './session.mjs'
import { magick } from '../skills/living-summary/src/magick.mjs'
import { slashed } from '../skills/living-summary/src/store.mjs'

const A = 'aaaaaaaa-1111-4111-8111-111111111111', B = 'bbbbbbbb-2222-4222-8222-222222222222'
// A repository, a home, and a place for transcripts of its own.
const room = (t, more = {}) => { const config = temp(t, 'ls-config-'), env = { CLAUDE_CONFIG_DIR: config, TZ: 'UTC', ...more }, d = desk(t, env); return { ...d, config, env, in: f => path.join(d.cwd, f), talk: (id = A, o) => session(config, d.cwd, id, o) } }
const lineOf = (out, re) => out.split('\n').find(l => re.test(l)) || assert.fail(`no line ${re} in:\n${out}`)
const commit = (d, file, text, message, at, cwd = d.cwd) => { fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true }); fs.writeFileSync(path.join(cwd, file), text); git(cwd, 'add', '-A'); process.env.GIT_COMMITTER_DATE = at; try { git(cwd, 'commit', '-q', '-m', message) } finally { delete process.env.GIT_COMMITTER_DATE } return String(execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd })).trim() }

test('the outline has each turn with its words, its files with their lines, and what changed nothing on one line', async t => {
  const d = room(t), s = d.talk(); s.says('Let a ride end anywhere, please'); s.edits(d.in('src/ride.js'), 'a', 'b\nc'); s.edits(d.in('src/ride.js'), 'd', 'e'); s.writes(d.in('src/photo.js'), 'one\ntwo\nthree\n'); s.writes(d.in('test/ride.test.js'), '1\n2\n3\n4\n5\n6\n7\n'); s.agent('Done.')
  s.says('Why is it slow?'); s.agent('Because.'); s.says('And why the photo?'); s.agent('Because.'); s.says('Make the bill shorter'); s.uses('Edit', { file_path: d.in('src/bill.js'), old_string: 'x', new_string: 'y' }, 'String to replace not found', { error: true, result: 'Error: String to replace not found' }); s.edits(d.in('src/bill.js'), 'x\ny', 'z'); s.save()
  const out = await d.ok(['past', A]); assert.match(out, /4 turns, 2 changed something/)
  assert.match(out, /^1 {2}2026-01-05 10:00 {2}"Let a ride end anywhere, please"\n +src\/ride\.js \+3 −2, src\/photo\.js \+3 \(new\), test\/ride\.test\.js \+7 \(new\)$/m)
  assert.match(out, /^2, 3 {2}nothing changed: "Why is it slow\?", "And why the photo\?"$/m); assert.match(out, /^4 {2}2026-01-05 10:\d\d {2}"Make the bill shorter"\n +src\/bill\.js \+1 −2$/m)
  assert.equal(await d.ok(['past', 'aaaaaaaa']), out, 'the first signs of an id are enough'); assert.equal(await d.ok(['past', s.file]), out)
})
test('only what a person wrote begins a turn', async t => {
  const d = room(t), s = d.talk(), not = (text, more) => s.says(text, { origin: undefined, promptSource: undefined, ...more })
  not('<local-command-caveat>Caveat: x</local-command-caveat>', { isMeta: true }); not('<command-name>/model</command-name><command-args>big</command-args>'); not('<local-command-stdout>Set</local-command-stdout>'); not('<command-name>/clear</command-name>')
  s.says([{ type: 'text', text: '<system-reminder>\nRules\n</system-reminder>' }, { type: 'text', text: 'First thing' }]); s.edits(d.in('a.js'), 'a', 'b')
  not('This session is being continued from a previous conversation.', { isCompactSummary: true, isVisibleInTranscriptOnly: true }); not('[Request interrupted by user]'); not('<system-reminder>only this</system-reminder>', { promptSource: 'sdk' }); not('Background (host)', { promptSource: 'sdk' }); not('<task-notification>x</task-notification>', { origin: { kind: 'task-notification' } }); s.says('From another agent', { origin: { kind: 'peer' } })
  not('[Image: source: /x.png]', { isMeta: true }); s.says('To a subagent', { isSidechain: true }); s.says('<bash-input>ls</bash-input>'); s.queued('A task ended', 'task-notification')
  not('Second thing, from before origins were kept'); s.edits(d.in('b.js'), 'a', 'b'); not('<command-name>/tidy</command-name>\n<command-args>the bill</command-args>'); s.edits(d.in('c.js'), 'a', 'b'); s.queued('<picked-element path="a > b">\nBill\\nTotal\n</picked-element>\nAlso this, <b>meanwhile</b>'); s.edits(d.in('d.js'), 'a', 'b'); s.save()
  const out = await d.ok(['past', A]); assert.deepEqual([...out.matchAll(/^\d+ {2}\S+ \S+ {2}(.*)$/gm)].map(m => m[1]), ['"First thing"', '"Second thing, from before origins were kept"', '"/tidy the bill"', '"Also this, meanwhile" (while it worked on 3)'])
})
test('a session that another agent began says so, with what it was told', async t => {
  const d = room(t), s = d.talk(); s.says('<system-reminder>x</system-reminder>Make the bill\nshorter', { origin: { kind: 'peer' }, isMeta: true }); s.edits(d.in('a.js'), 'a', 'b'); s.says('And the map'); s.save(); assert.match(await d.ok(['past', A]), /^1 {2}2026-01-05 10:0\d {2}begun without a person: "Make the bill shorter"\n +a\.js/m); assert.match(await d.ok(['past', A, '1']), /No person asked for this\. It was told: Make the bill\nshorter/); assert.match(await d.ok(['past', A]), /2 turns/)
})
test('a word to go on belongs to the turn it goes on with, and any other short one does not', async t => {
  const d = room(t), s = d.talk(); s.says('Show me a plan for the bill'); s.agent('Shall I?'); s.says('Yes, go on!'); s.edits(d.in('a.js'), 'a', 'b'); s.says('ok'); s.says('undo that'); s.edits(d.in('a.js'), 'b', 'a'); s.says('yes', { message: { role: 'user', content: [{ type: 'text', text: 'yes' }, image('red')] } }); s.save()
  const out = await d.ok(['past', A]); assert.match(out, /3 turns, 2 changed/); assert.match(out, /^1 {2}.*"Show me a plan for the bill"\n +a\.js/m); assert.match(out, /^2 {2}.*"undo that"/m); assert.match(await d.ok(['past', A, '1']), /Then, \d\d:\d\d: Yes, go on!\nThen, \d\d:\d\d: ok/)
})
test('a message that was copied is counted once: after a compaction, in several folders, and in a fork', async t => {
  const d = room(t), s = d.talk(); s.says('First thing'); s.edits(d.in('a.js'), 'a', 'b'); const n = s.rows.length; for (const r of s.rows.slice(0, n)) s.rows.push(r); s.says('Second thing'); s.edits(d.in('b.js'), 'a', 'b'); s.save()
  const out = await d.ok(['past', A]); assert.match(out, /2 turns, 2 changed/); assert.match(out, /a\.js \+1 −1$/m)
  // The same session went on in another folder, with a copy of what was before.
  const moved = session(d.config, d.cwd, A, { folder: folderOf(d.config, d.cwd) + '-web', start: '2026-01-05T12:00:00.000Z' }); moved.rows.push(...s.rows); moved.says('Third thing'); moved.edits(d.in('c.js'), 'a', 'b'); moved.save()
  assert.match(await d.ok(['past', A]), /3 turns, 3 changed/)
  const fork = d.talk(B, { start: '2026-01-06T10:00:00.000Z' }); fork.rows.push(...s.rows.map(r => ({ ...r, sessionId: B }))); fork.says('Only in the fork'); fork.edits(d.in('d.js'), 'a', 'b'); fork.save()
  const copy = d.talk('cccccccc-3', { start: '2026-01-07T10:00:00.000Z' }); copy.rows.push(...s.rows); copy.save()
  const list = await d.ok(['sessions']); assert.doesNotMatch(list, /cccccccc/, 'one that is only a copy'); assert.match(lineOf(list, /^bbbbbbbb/), /1 of 1 .*"Only in the fork".*goes on from aaaaaaaa/); assert.match(lineOf(list, /^aaaaaaaa/), /3 of 3 .*"First thing"/); assert.match(await d.ok(['past', B]), /Turns 1 and 2 are copied from aaaaaaaa/)
})
test('what a shell command changed is counted, by what was seen or else by the commit, and what git only moved is not', async t => {
  const d = room(t), s = d.talk(), diff = (file, more) => ({ stdout: '', stderr: '', bashEditDiff: { files: [{ filePath: d.in(file), hunks: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 2, lines: ['-a', '+b', '+c'] }], ...more }], moreFiles: 0, changedFiles: [d.in(file)] } })
  s.says('Rename all'); s.uses('Bash', { command: "sed -i '' s/a/b/ src/ride.js" }, '', { result: diff('src/ride.js') }); s.uses('Bash', { command: 'git checkout other && ls' }, '', { result: diff('src/moved.js') }); s.uses('Bash', { command: 'node make.mjs' }, 'Exit code 1', { error: true, result: 'Error', bashEditDiff: diff('src/made.js', { created: true }).bashEditDiff })
  s.says('Commit it, quietly'); const at = s.now(), sha = commit(d, 'src/seen-by-git.js', '1\n2\n', 'Write the bill anew', at); s.uses('Bash', { command: `cd ${slashed(d.cwd)} && git add -A && git commit -q -m "x"` }, '')
  s.says('One more'); const two = commit(d, 'src/other.js', '1\n', 'Other thing', s.now()); fs.writeFileSync(d.in('src/seen-by-git.js'), '1\n'); s.edits(d.in('src/other.js'), 'a', '1'); s.uses('Bash', { command: 'git commit -m x' }, `[ride ${two}] Other thing\n 1 file changed`)
  s.says('And this'); s.uses('Bash', { command: 'git commit -m y' }, '[ride 0badbad] Gone since\n 1 file changed'); s.uses('Bash', { command: 'echo "git commit -m z"; git status' }, 'nothing'); s.save()
  const out = await d.ok(['past', A]); assert.match(out, /"Rename all"\n +src\/ride\.js \+2 −1, src\/made\.js \+2 −1 \(new\)$/m); assert.doesNotMatch(out, /moved\.js/)
  assert.match(out, new RegExp(`"Commit it, quietly"\\n +src/seen-by-git\\.js \\+2\\. Commits: ${sha} Write the bill anew$`, 'm')); assert.match(out, new RegExp(`"One more"\\n +src/other\\.js \\+1\\. Commits: ${two} Other thing$`, 'm'))
  assert.match(out, /"And this"\n +Commits: 0badbad Gone since$/m); assert.match(out, /Missing:[\s\S]*not in git any more: 0badbad \(turn 4\)/)
})
test('a file that was committed in pieces, or again, is counted once', async t => {
  const d = room(t), s = d.talk(), save = (text, amend) => { const sha = commit(d, 'a.js', text, 'Bill', s.now()); s.uses('Bash', { command: `git commit -qm x${amend || ''}` }, ''); return sha }; s.says('In pieces'); s.edits(d.in('a.js'), 'a', 'b\nc'); save('b\n'); save('b\nc\n'); s.says('By a script'); save('b\nc\nd\n'); s.save()
  const out = await d.ok(['past', A]); assert.match(out, /"In pieces"\n +a\.js \+2\. Commits: \w+ Bill, \w+ Bill$/m); assert.match(out, /"By a script"\n +a\.js \+1\. Commits/); assert.match(await d.ok(['past', A, '2']), /a\.js \+1, by a command, seen in the commit$/m)
})
test('of a file that was committed in the turn that changed it, the commit tells the lines, also of an edit that was not seen', async t => {
  const d = room(t), s = d.talk(), save = (file, text) => { const sha = commit(d, file, text, 'Bill', s.now()); s.uses('Bash', { command: 'git commit -qm x' }, ''); return sha }; commit(d, 'räkning.js', 'a\n', 'Before', '2026-01-04T10:00:00Z')
  s.says('Twice'); s.edits(d.in('räkning.js'), 'a', 'b'); s.edits(d.in('räkning.js'), 'b', 'c'); save('räkning.js', 'c\nunseen\n'); s.edits(d.in('räkning.js'), 'c', 'd'); s.says('Left open'); s.edits(d.in('räkning.js'), 'd', 'e'); s.says('Now commit it all'); save('räkning.js', 'e\nunseen\n'); s.says('A trial'); s.writes(d.in('try.js'), '1\n2'); s.uses('Bash', { command: 'rm try.js' }, '', { result: { bashEditDiff: { files: [], changedFiles: [d.in('try.js')], changedLines: [{ added: 0, removed: 2 }], deletedFiles: [d.in('try.js')] } } }); s.save()
  const out = await d.ok(['past', A]); assert.match(out, /"Twice"\n +räkning\.js \+3 −2\. Commits/); assert.match(out, /"Left open"\n +räkning\.js \+1 −1$/m); assert.match(out, /"Now commit it all"\n +Commits: \w+ Bill$/m); assert.match(out, /nothing changed: "A trial"$/m)
  const diff = await d.ok(['past', A, '1', 'räkning.js']); assert.match(diff, /^@@\n-a\n\+c\n\+unseen\n@@\n-c\n\+d$/m); assert.match(await d.ok(['past', A, '1']), /^ {2}räkning\.js \+3 −2$/m)
})
test('a commit that is made anew counts only what is new in it', async t => {
  const d = room(t), s = d.talk(), amend = () => { git(d.cwd, 'add', '-A'); process.env.GIT_COMMITTER_DATE = s.now(); git(d.cwd, 'commit', '-q', '--amend', '--no-edit'); delete process.env.GIT_COMMITTER_DATE; s.uses('Bash', { command: 'git commit -q --amend --no-edit' }, '') }
  s.says('The bill'); s.edits(d.in('a.js'), '0', '1\n2\n3'); commit(d, 'a.js', '1\n2\n3\n', 'Bill', s.now()); s.uses('Bash', { command: 'git commit -qm x' }, ''); s.says('And the map'); fs.writeFileSync(d.in('b.js'), 'x\n'); amend(); fs.writeFileSync(d.in('b.js'), 'x\ny\n'); amend(); s.save()
  const out = await d.ok(['past', A]); assert.match(out, /"The bill"\n +a\.js \+3\. Commits/); assert.match(out, /"And the map"\n +b\.js \+2\. Commits: \w+ Bill$/m); assert.match(await d.ok(['past', A, '2', 'b.js']), /^b\.js: \+2\n@@\n\+x\n@@\n x\n\+y$/m)
})
test('a commit is found in another repository and from a script, and changes there carry its name', async t => {
  const d = room(t), other = path.join(temp(t, 'ls-other-'), 'web'); fs.mkdirSync(other); git(other, 'init', '-q', '-b', 'main'); git(other, 'commit', '-q', '--allow-empty', '-m', 'x')
  const s = d.talk(); s.says('Both'); s.edits(path.join(other, 'page.js'), 'a', 'b'); const sha = commit(d, 'page.js', 'b\n', 'The page', s.now(), other); s.uses('Bash', { command: `W=${slashed(other)}\nbash -c "git -C $W commit -qam x"` }, ''); s.writes('/private/tmp/scratch/notes.txt', 'x'); s.writes(path.join(d.config, 'memory.md'), 'x'); s.save()
  assert.match(await d.ok(['past', A]), new RegExp(`\\n +web/page\\.js \\+1\\. Commits: ${sha} The page$`, 'm'))
  const only = d.talk(B); only.says('Try something'); only.writes('/private/tmp/scratch/try.mjs', 'x'); only.save(); assert.match(await d.ok(['past', B]), /1 {2}nothing changed: "Try something"/)
})
test('one command that commits in two repositories, or fails after it did, tells only of what is there', async t => {
  const d = room(t), other = path.join(temp(t, 'ls-other-'), 'web'), s = d.talk(); fs.mkdirSync(other); git(other, 'init', '-q', '-b', 'main'); s.says('Both'); const at = s.now(), a = commit(d, 'a.js', '1\n', 'In the app', at), b = commit(d, 'b.js', '1\n', 'In the web', at, other)
  s.uses('Bash', { command: `git commit -m x; cd ${slashed(other)} && git commit -m y` }, `[ride ${a}] In the app\n 1 file changed\n[main ${b}] In the web\n[main 0badbad] Gone`); s.says('Then test'); const c = commit(d, 'c.js', '1\n', 'Quietly', s.now()); s.uses('Bash', { command: 'git commit -qm x && npm test' }, 'Exit code 1', { error: true }); s.uses('Bash', { command: 'git commit -m x' }, 'Exit code 1\nhook failed', { error: true }); s.save()
  const out = await d.ok(['past', A]); assert.match(out, new RegExp(`Commits: ${a} In the app, ${b} In the web, 0badbad Gone$|Commits: ${a} In the app, 0badbad Gone, ${b} In the web$`, 'm')); assert.match(out, /not in git any more: 0badbad \(turn 1\)$/m); assert.match(out, new RegExp(`c\\.js \\+1\\. Commits: ${c} Quietly\\. Tests`)); assert.doesNotMatch(out, /not found/)
})
test('a commit is found when its worktree is gone, and a file that git ignores is no change of the project', async t => {
  const d = room(t), tree = path.join(temp(t, 'ls-gone-'), 'w'), s = d.talk(); git(d.cwd, 'worktree', 'add', '-q', '-b', 'pay', tree); s.says('Pay by card'); const sha = commit(d, 'pay.js', '1\n', 'Pay by card', s.now(), tree); s.uses('Bash', { command: `cd ${slashed(tree)} && git commit -qm x` }, ''); git(d.cwd, 'worktree', 'remove', '--force', tree)
  fs.writeFileSync(d.in('.gitignore'), 'out/\n'); s.says('Try it'); s.writes(d.in('out/try.js'), 'x'); s.edits(d.in('.claude/worktrees/gone/out/x.js'), 'a', 'b'); s.says('And this'); s.edits(d.in('.claude/worktrees/gone/src/a.js'), 'a', 'b'); s.save()
  const out = await d.ok(['past', A]); assert.match(out, new RegExp(`"Pay by card"\\n +pay\\.js \\+1\\. Commits: ${sha} Pay by card \\?$`, 'm')); assert.match(out, /^- Commits with \?.*time alone.*folder.*gone \(turn 1\)$/m); assert.match(out, /^2 {2}nothing changed: "Try it"$/m); assert.match(out, /"And this"\n +src\/a\.js \+1 −1$/m); assert.doesNotMatch(out, /not found/)
})
test('what subagents changed belongs to the turn that sent them, and what they were told is no turn', async t => {
  const d = room(t), s = d.talk(); s.says('Do it in parts'); const tool = s.uses('Agent', { prompt: 'x' }, 'Started', { result: { isAsync: true, agentId: 'k1' } }), lone = s.uses('Agent', { prompt: 'y' }, 'Started', { result: { isAsync: true, agentId: 'k9' } }); s.says('Something else meanwhile'); s.edits(d.in('b.js'), 'a', 'b'); s.row('assistant', { isSidechain: true, message: { role: 'assistant', content: [{ type: 'text', text: 'From inside' }] } }); s.save()
  const dir = path.join(s.folder, A, 'subagents'), sub = session(d.config, d.cwd, 'agent-k1', { folder: dir, side: true, start: '2026-01-05T11:00:00.000Z' }); sub.says('Change a'); sub.edits(d.in('a.js'), 'a', 'b\nc'); sub.uses('mcp__browser__take_screenshot', { url: 'http://localhost:3000/a' }, [image('blue')]); sub.save(); fs.writeFileSync(path.join(dir, 'agent-k1.meta.json'), JSON.stringify({ toolUseId: tool }))
  const out = await d.ok(['past', A]); assert.match(out, /2 turns, 2 changed/); assert.match(out, /"Do it in parts"\n +a\.js \+2 −1\. Pictures: 1$/m); assert.match(out, /1 subagent.*no transcript.*\(turn 1\)/); assert.ok(lone); assert.match(await d.ok(['past', A, '1']), /a\.js \+2 −1.*by a subagent/); assert.doesNotMatch(await d.ok(['past', A, '2']), /From inside/)
})
test('one turn: all that was asked, its files, commits, tests, pull requests and last words', async t => {
  const d = room(t), s = d.talk(); s.says('Shorter bill.\nAnd a photo.'); s.uses('Bash', { command: 'npm test 2>&1 | tail -5' }, 'ℹ tests 3\nℹ pass 2\nℹ fail 1'); s.edits(d.in('src/bill.js'), 'a', 'b'); s.agent('Working on it'); s.uses('Bash', { command: 'cd web && CI=1 npx jest bill' }, 'Tests: 41 passed, 41 total'); s.uses('Bash', { command: 'pytest -q' }, 'Exit code 2', { error: true }); s.uses('Bash', { command: 'git push && gh pr create --fill' }, 'https://github.com/a/b/pull/7\n'); s.agent('The bill is shorter.\nIt has a photo.'); s.save()
  const out = await d.ok(['past', A, '1']); for (const w of [/--at "2026-01-05 10:00"/, /Shorter bill\.\nAnd a photo\./, /src\/bill\.js \+1 −1/, /npm test: 2 pass, 1 fail/, /npx jest bill: 41 passed/, /pytest -q: ended with an error/, /https:\/\/github\.com\/a\/b\/pull\/7/, /not proof[\s\S]*The bill is shorter\.\nIt has a photo\./]) assert.match(out, w); assert.doesNotMatch(out, /Working on it/)
  assert.match(await d.ok(['past', A]), /Tests: 3 runs, the last: ended with an error\. Pull request: https:\/\/github\.com\/a\/b\/pull\/7$/m)
  const diff = await d.ok(['past', A, '1', 'bill.js']); assert.match(diff, /^src\/bill\.js/); assert.match(diff, /^-a$/m); assert.match(diff, /^\+b$/m); await d.no(/"nope\.js".*src\/bill\.js/, ['past', A, '1', 'nope.js']); await d.no(/no turn 9.*1 turn/i, ['past', A, '9'])
})
test('what a run of tests for a native app came to is read as it was, also when only the newer kind failed', async t => {
  const old = 'Executed 1 test, with 0 failures (0 unexpected) in 0.000 (0.004) seconds\n', runs = [
    ['swift test', old + '✔ Test run with 2 tests in 0 suites passed after 0.001 seconds.', /swift test: 1 passed, 2 passed/], ['swift test --parallel', old + '✘ Test long() failed after 0.001 seconds with 1 issue.\n✘ Test run with 2 tests in 0 suites failed after 0.001 seconds with 1 issue.', /--parallel: 1 passed, failed in a run of 2/],
    ['swift test --filter Old', 'Executed 0 tests, with 0 failures (0 unexpected) in 0.000 (0.000) seconds\n✔ Test run with 1 test in 1 suite passed after 0.001 seconds.', /--filter Old: 1 passed/], ['xcodebuild test-without-building -scheme A', 'Executed 12 tests, with 2 failures (0 unexpected) in 3.1 (3.2) seconds\n** TEST FAILED **', /test-without-building -scheme A: 2 failures of 12/],
    ['xcodebuild -scheme B test', '** TEST SUCCEEDED **', /-scheme B test: passed/], ['./gradlew testDebugUnitTest', 'BUILD SUCCESSFUL in 3s\n24 actionable tasks: 1 executed', /testDebugUnitTest: passed/], ['./gradlew connectedCheck', '12 tests completed, 1 failed\nBUILD FAILED in 9s', /connectedCheck: 1 failed/], ['./gradlew connectedAndroidTest', 'BUILD FAILED in 9s', /connectedAndroidTest: failed/]]
  const d = room(t), s = d.talk(); s.says('Try it'); s.edits(d.in('a.swift'), 'a', 'b'); for (const [command, out] of runs) s.uses('Bash', { command }, out); s.save(); const got = await d.ok(['past', A, '1']); for (const [, , want] of runs) assert.match(got, want)
})
test('the diff of a file is all its edits in the turn, or what the commit has of it', async t => {
  const d = room(t), s = d.talk(); s.says('Both ways'); s.edits(d.in('a.js'), 'one', 'two'); s.edits(d.in('a.js'), 'three', 'four'); s.writes(d.in('new.js'), 'x\ny\n'); commit(d, 'by-git.js', 'from git\n++ counts\n', 'By git', s.now()); s.uses('Bash', { command: 'git commit -qm x' }, ''); s.edits(d.in('long.js'), 'a', Array.from({ length: 900 }, (_, i) => 'line ' + i).join('\n')); s.save()
  const a = await d.ok(['past', A, '1', 'a.js']); assert.ok(a.indexOf('+two') < a.indexOf('-three')); assert.match(await d.ok(['past', A, '1', 'new.js']), /^\+x\n\+y$/m); assert.match(await d.ok(['past', A, '1', 'by-git.js']), /^@@\n\+from git\n\+\+\+ counts$/m)
  const long = await d.ok(['past', A, '1', 'long.js']); assert.ok(long.length < 9000, String(long.length)); assert.match(long, /\d+ more lines/)
})
test('the pictures of a turn are written once each as PNG, with their time and what they came from', async t => {
  const d = room(t), s = d.talk(), size = f => String(magick(['identify', '-format', '%m %w %h', f])); s.says([{ type: 'text', text: 'Like this' }, image('white')]); s.uses('mcp__Sim__control', { action: 'screenshot', device: 'Phone 17' }, [image('red')]); s.uses('mcp__B__navigate', { url: 'http://localhost:3000/bill' }, 'ok')
  s.uses('mcp__B__computer', { action: 'screenshot' }, [image('green', 'jpg')]); s.edits(d.in('a.js'), 'a', 'b'); s.uses('Read', { file_path: '/tmp/shots/bill.png' }, [{ type: 'text', text: 'x' }, image('blue')]); s.uses('mcp__B__computer', { action: 'screenshot' }, [image('green', 'jpg')])
  s.uses('mcp__B__batch', { actions: [{ name: 'navigate', input: { url: 'http://localhost:3000/map' } }] }, [image('black'), { type: 'text', text: 'Executed on tabId: t1\n  • tabId t0: "X" ("http://x.test/")\n  • tabId t1: "Map" ("http://localhost:3000/map?z=2")' }]); s.says('Next'); s.save()
  assert.match(await d.ok(['past', A]), /Pictures: 5, 3 before the change$/m); const out = await d.ok(['past', A, '1']), dir = out.match(/Pictures, in (\S+):/)[1]; assert.equal(dir, path.join(d.home, 'past', A)); const lines = out.split('\n').filter(l => /\.png/.test(l)), files = lines.map(l => l.match(/\S+\.png/)[0]); assert.equal(files.length, 5)
  assert.deepEqual(fs.readdirSync(dir).sort(), [...files].sort()); for (const f of files) assert.equal(size(path.join(dir, f)), 'PNG 30 40'); assert.ok(files.every(f => f.startsWith('1-')))
  for (const [i, w] of [[0, /10:00.*before the change.*from the person/], [1, /10:02.*before the change.*Sim control, Phone 17/], [2, /B computer, http:\/\/localhost:3000\/bill.*again 10:\d\d/], [3, /after.*Read \/tmp\/shots\/bill\.png/], [4, /B batch, http:\/\/localhost:3000\/map\?z=2/]]) assert.match(lines[i], w)
  await d.ok(['past', A, '1']); assert.equal(fs.readdirSync(dir).length, 5); assert.ok(!git(d.cwd, 'status', '--porcelain').length)
})
test('a transcript that is being written, and one with a line that cannot be read, still give their turns', async t => {
  const d = room(t), s = d.talk(); s.says('First thing'); s.edits(d.in('a.js'), 'a', 'b'); s.raw('{"type":"user","message":{"ro').raw('not json'); s.says('Åäö – second'); s.edits(d.in('b.js'), 'a', 'b'); s.raw('{"parentUuid":null,"type":"assistant","message":{"cont'); s.save('')
  const out = await d.ok(['past', A]); assert.match(out, /2 turns/); assert.match(out, /Åäö – second/); assert.match(out, /2 lines could not be read/); assert.doesNotMatch(out, /3 lines/)
})
test('what is missing is said, by turn', async t => {
  const d = room(t), s = d.talk(), shot = c => s.uses('mcp__Sim__control', { action: 'screenshot' }, [image(c)]); s.says('One'); s.edits(d.in('a.js'), 'a', 'b'); shot('red'); s.says('Two'); s.edits(d.in('a.js'), 'b', 'c'); shot('blue'); s.says('Three'); s.edits(d.in('a.js'), 'c', 'd'); s.says('Four'); s.edits(d.in('a.js'), 'd', 'e'); s.save()
  const out = await d.ok(['past', A]), missing = out.slice(out.indexOf('Missing:')); assert.match(missing, /No picture before the change: turns 1, 4$/m); assert.match(missing, /No picture after the change: turns 3, 4$/m); assert.match(await d.ok(['past', A, '3']), /Missing: no picture after the change/)
})
test('answers are short, also for a long session with long messages', async t => {
  const d = room(t), s = d.talk(); for (let i = 1; i <= 130; i++) { s.says(`Thing ${i}: ${'very long words '.repeat(400)}`); for (let k = 0; k < 12; k++) s.edits(d.in(`src/a/long/way/down/file-${i}-${k}.js`), 'a', 'b') } s.agent('word '.repeat(4000)); s.save()
  const out = await d.ok(['past', A]); assert.ok(out.length < 14000, String(out.length)); assert.match(out, /past aaaaaaaa --from 41/); assert.match(out, /\+\d+ more files/); assert.match(await d.ok(['past', A, '--from', '121']), /^130 {2}/m)
  const one = await d.ok(['past', A, '130']); assert.ok(one.length < 7000, String(one.length)); assert.match(one, /cut/); await d.no(/--from/, ['past', A, '--from', 'x'])
})
test('"this" is the session that runs the command, else the latest one of this folder, and it says which', async t => {
  const d = room(t), a = d.talk(A), b = d.talk(B); a.says('In a'); a.save(); b.says('In b'); b.save(); fs.utimesSync(a.file, new Date(), new Date(Date.now() - 1e6)); const out = await d.ok(['past', 'this']); assert.match(out, /^bbbbbbbb.*latest.*this folder/); assert.match(out, /In b/)
  d.env.CLAUDE_CODE_SESSION_ID = A; const own = await d.ok(['past', 'this']); assert.match(own, /^aaaaaaaa.*this session/); assert.match(own, /In a/)
})
test('the sessions of a project are those of all its folders, the latest first, by words, with what a summary has of them', async t => {
  const d = room(t), tree = path.join(d.cwd, '.claude', 'worktrees', 'w'), out = path.join(temp(t, 'ls-tree-'), 'pay'); git(d.cwd, 'worktree', 'add', '-q', '-b', 'pay', out)
  const a = d.talk(A); a.says('Let a ride end anywhere'); a.edits(d.in('a.js'), 'a', 'b'); a.says('Why?'); a.says('A photo too'); a.edits(d.in('b.js'), 'a', 'b'); a.save(); fs.utimesSync(a.file, new Date(), new Date(a.now()))
  const make = (id, cwd, day, words) => { const s = session(d.config, cwd, id, { start: `2026-01-${day}T10:00:00.000Z`, branch: 'x' }); s.says(words); s.save(); fs.utimesSync(s.file, new Date(), new Date(s.now())) }; make(B, tree, '08', 'In a worktree that is gone'); make('cccccccc-3', out, '09', 'Pay by card'); make('dddddddd-4', d.cwd + '-other', '10', 'Another project'); make('eeeeeeee-5', d.in('web'), '07', 'In a folder of it')
  const list = await d.ok(['sessions']); assert.deepEqual(list.trim().split('\n').map(l => l.slice(0, 8)), ['cccccccc', 'bbbbbbbb', 'eeeeeeee', 'aaaaaaaa']); assert.match(lineOf(list, /^aaaaaaaa/), /2026-01-05 {2}2 of 3 turns.*"Let a ride end anywhere".*no summary/); assert.match(await d.ok(['sessions', 'photo']), /^aaaaaaaa.*\n$/); assert.match(await d.ok(['sessions', 'zebra']), /No session/)
  await d.ok(['start', 'Rides', '--turn', 'Return', '--at', '2026-01-05 10:00']); assert.match(lineOf(await d.ok(['sessions']), /^aaaaaaaa/), /summary rides: 1 of 2/); assert.match(await d.ok(['past', A]), /^1 .*"Let a ride end anywhere" = "Return" in rides$/m)
  await d.ok(['turn', 'Photo', '--at', lineOf(await d.ok(['past', A]), /A photo too/).match(/\S+ \d\d:\d\d/)[0]]); assert.match(lineOf(await d.ok(['sessions']), /^aaaaaaaa/), /summary rides: 2 of 2/); assert.match(lineOf(await d.ok(['sessions']), /^cccccccc/), /no summary/)
  // Made again on another branch, after the work was merged: only a turn that has the very time is the same.
  git(d.cwd, 'checkout', '-q', '-b', 'main'); await d.ok(['start', 'Again', '--turn', 'Return', '--at', '2026-01-05 10:00']); await d.ok(['turn', 'Odd', '--at', '2026-01-05 10:05']); assert.match(await d.ok(['past', A]), /^1 .* = "Return" in again/m); assert.doesNotMatch(await d.ok(['past', A]), /"Odd"/)
})
test('a mistake is one line', async t => {
  const d = room(t); assert.match(await d.ok(['sessions']), /^No session of this project/); await d.no(/no transcript of "nope"/, ['past', 'nope']); await d.no(/past needs a session/, ['past']); await d.no(/no transcript/, ['past', 'this']); d.talk('aaaaaaaa-1').says('x'); const s = d.talk('aaaaaaaa-1'), u = d.talk('aaaaaaaa-2'); s.says('x'); s.save(); u.says('y'); u.save(); await d.no(/more than one.*aaaaaaaa-\d, aaaaaaaa-\d/, ['past', 'aaaaaaaa']); await d.no(/no turn "x"/i, ['past', 'aaaaaaaa-1', 'x'])
  const empty = d.talk(B); empty.row('system', {}); empty.save(); assert.match(await d.ok(['past', B]), /0 turns/)
})
test('the pictures of a session are not served', async t => {
  const d = room(t), dir = path.join(d.home, 'past', A); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, '1-1.png'), 'x'); const p = start(t, ['serve', '--port', '0'], { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home } })
  const url = await new Promise(r => { let o = ''; p.stdout.on('data', x => { o += x; const m = o.match(/http:\S+/); if (m) r(m[0]) }) }); for (const u of [`past/${A}/1-1.png`, `x/../past/${A}/1-1.png`, `%70ast/${A}/1-1.png`, `Past/${A}/1-1.png`]) assert.equal((await fetch(new URL('/' + u, url))).status, 404, u)
})
