// What stops a pull request before it is opened, given what Claude Code gives a hook.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile, execFileSync } from 'node:child_process'
import { desk, git, temp } from './desk.mjs'
import { command } from '../demo/command.mjs'
import { goTo, opens } from '../skills/living-summary/src/pr.mjs'
const hook = fileURLToPath(new URL('../hooks/pull-request.sh', import.meta.url))
const ask = (d, command, { event = 'PreToolUse', tool = 'Bash', input = { command }, cwd = d.cwd, env } = {}) => new Promise(r => { const p = execFile('sh', [hook], { cwd: '/', env: { ...process.env, LIVING_SUMMARY_HOME: d.home, ...env } }, (e, out, err) => r({ code: e?.code ?? 0, out: out ? JSON.parse(out).hookSpecificOutput : null, err })); p.stdin.end(JSON.stringify({ hook_event_name: event, tool_name: tool, tool_input: input, cwd })) })
const denied = async (d, ...a) => { const r = await ask(d, ...a); return r.out?.permissionDecision === 'deny' ? r.out.permissionDecisionReason : r.code === 2 ? r.err : null }

test('a command that opens a pull request is known, wherever it stands in the line', () => {
  for (const c of ['gh pr create', 'gh pr create --title "a; b" --body x', 'git push -u origin ride && gh pr create --fill', 'cd web; GH_TOKEN=x gh pr new', 'url="$(gh pr create --fill)"', "bash -c 'gh pr create'", '/opt/homebrew/bin/gh -R a/b pr create', 'gh api repos/a/b/pulls -f title=x -f head=ride', 'gh api -X POST /repos/a/b/pulls --input -', 'glab mr create', "gh api graphql -f query='mutation { createPullRequest(input: {}) { clientMutationId } }'", 'gh pr create --body "$(cat <<\'EOF\'\nIt\'s done\nEOF\n)"', 'if true; then gh pr create; fi']) assert.ok(opens(c), c)
  for (const c of ['gh pr view 3', 'gh pr list && echo "gh pr create"', "git commit -m 'gh pr create is stopped'", 'gh api repos/a/b/pulls', 'gh api repos/a/b/pulls/3/comments -f body=x', 'cat > a.md <<EOF\ngh pr create\nEOF', 'grep -rn "gh pr create" .', 'gh pr create --help', 'echo gh pr create', 'gh issue create']) assert.ok(!opens(c), c)
  assert.deepEqual(opens('cd ../b && gh pr create --head me:ride'), { cd: ['../b'], head: 'ride' })
})
test('a folder is found as the shell means it, on Windows too, and without HOME', () => {
  assert.equal(goTo('/a/b', ['../c', 'd'], path.posix), '/a/c/d'); assert.equal(goTo('C:\\a', ['/d/web', '../x'], path.win32), 'd:\\x'); assert.equal(goTo('/a', ['~/x']), path.resolve(os.homedir(), 'x'))
})
test('a pull request is stopped until the summary of its branch is handled, and says what it waits for', async t => {
  const d = desk(t); assert.equal(await denied(d, 'gh pr create'), null)
  await d.ok(['start', 'Rides end anywhere', '--turn', 'Return']); assert.match(await denied(d, 'gh pr create'), /says nothing about issues/)
  await d.ok(['issue', 'Slow photo']); assert.match(await denied(d, 'git push && gh pr create --fill'), /Slow photo/); assert.equal(await denied(d, 'gh pr view'), null); assert.equal(await denied(d, 'gh pr create --head other'), null); assert.match(await denied(d, 'gh pr create -H ride', { cwd: d.cwd }), /Slow photo/)
  assert.match(await denied(d, null, { tool: 'mcp__github__create_pull_request', input: { title: 'x', head: 'ride' } }), /Slow photo/)
  await d.ok(['choose', 'slow-photo', 'later', '--said', 'later']); assert.equal(await denied(d, 'gh pr create'), null)
  const said = path.join(d.home, 'rides-end-anywhere', 'comments.json'); fs.writeFileSync(said, JSON.stringify({ 'rides-end-anywhere.k3f9': { text: 'Larger, please', on: {}, at: '2026-01-01T10:00:00.000Z' } })); assert.match(await denied(d, 'gh pr create'), /Larger, please/); fs.rmSync(said)
  const after = await ask(d, 'gh pr create', { event: 'PostToolUse' }); assert.match(after.out.additionalContext, /Remind[\s\S]*Slow photo/); assert.equal((await ask(d, 'ls', { event: 'PostToolUse' })).out, null)
})
test('in a summary that a project shares, a pull request waits only until the session says what it left, and what is open is brought up after it', async t => {
  const d = desk(t); await d.ok(['start', 'City bikes', '--shared', 'City bikes', '--turn', 'Return'], null, d.cwd); assert.match(await denied(d, 'gh pr create'), /says nothing about issues/)
  await d.ok(['issue', 'Slow photo']); assert.equal(await denied(d, 'gh pr create'), null); assert.match((await ask(d, 'gh pr create', { event: 'PostToolUse' })).out.additionalContext, /Still open[\s\S]*does not hold[\s\S]*Slow photo/)
})
test('a pull request is stopped when the summary cannot be read', async t => {
  const d = desk(t); await d.ok(['start', 'Rides', '--turn', 'Return']); await d.ok(['no-issues']); assert.equal(await denied(d, 'gh pr create'), null)
  fs.writeFileSync(d.file(), '{"id'); assert.match(await denied(d, 'gh pr create'), /cannot be read/); assert.equal(await denied(d, 'ls'), null)
})
test('the skill names every command, and no other', () => {
  const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), skill = read('skills/living-summary/SKILL.md'), cli = [...read('skills/living-summary/src/cli.mjs').matchAll(/^  ['"]?([a-z-]+)['"]?: \{ use: /gm)].map(m => m[1])
  assert.ok(cli.length > 12); const said = new Set([...skill.matchAll(/`living-summary ([a-z-]+)/g)].map(m => m[1])); assert.deepEqual([...said].sort(), cli.sort())
  const [, name] = skill.match(/^name: (.+)$/m), [, about] = skill.match(/^description: (.+)$/m); assert.equal(name, 'living-summary'); assert.ok(about.length < 1024); assert.ok(skill.split('\n').length < 200)
  assert.doesNotMatch(read('README.md') + skill, /\/Users\/|\/home\//); JSON.parse(read('.claude-plugin/plugin.json')); assert.equal(JSON.parse(read('.claude-plugin/marketplace.json')).plugins[0].source, './'); assert.ok(path.isAbsolute(hook))
})
test('claude.ai can install the plugin: nothing in a folder `bin` at the top, and the skill needs nothing outside its own folder', async t => {
  const root = fileURLToPath(new URL('..', import.meta.url)); assert.equal(fs.existsSync(path.join(root, 'bin')), false)
  // A chat there gets the skill's folder alone.
  const own = path.join(temp(t, 'ls-skill-'), 'living-summary'), d = desk(t); fs.cpSync(path.join(root, 'skills/living-summary'), own, { recursive: true })
  const run = args => { const [file, words, how] = command(args, { cwd: d.cwd, env: { LIVING_SUMMARY_HOME: d.home }, tool: own }); return execFileSync(file, words, { ...how, encoding: 'utf8', stdio: 'pipe' }) }
  run(['start', 'Rides', '--turn', 'Return']); run(['no-issues']); run(['page', path.join(d.cwd, 'out')]); assert.match(run(['show']), /Rides/); assert.ok(fs.existsSync(path.join(d.cwd, 'out/index.html')))
})
test('outside every repository, a pull request is stopped by the summary that this chat worked on', async t => {
  const env = { CLAUDE_CODE_REMOTE_SESSION_ID: 'chat-1' }, d = desk(t, env), cwd = temp(t, 'ls-out-'), open = 'gh api repos/a/b/pulls -f head=ride -f title=x'; await d.ok(['start', 'Rides', '--turn', 'Return'])
  assert.match(await denied(d, open, { cwd, env }), /says nothing about issues/); assert.equal(await denied(d, open, { cwd }), null); assert.equal(await denied(d, open, { cwd, env: { CLAUDE_CODE_REMOTE_SESSION_ID: 'chat-2' } }), null)
  assert.equal(await denied(d, open.replace('ride', 'pay'), { cwd, env }), null, 'another branch')
  // In another repository it is not about this one.
  git(cwd, 'init', '-q', '-b', 'ride'); assert.equal(await denied(d, open, { cwd, env }), null)
})
