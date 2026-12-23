// A throwaway repository and a home of its own, with the command run in it as an agent does.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile, execFileSync } from 'node:child_process'
export const bin = new URL('../bin/living-summary', import.meta.url).pathname
export const temp = (t, name) => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), name))); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d }
export const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...a], { cwd, stdio: 'pipe' })
// The tests are the same when they are run in a chat on claude.ai: nothing here is told of it.
for (const k of ['CLAUDE_CODE_REMOTE', 'CLAUDE_CODE_REMOTE_SESSION_ID', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_SESSION_ID']) delete process.env[k]
// env: what the command finds in its environment, besides the home.
export const desk = (t, env = {}) => {
  const home = temp(t, 'ls-home-'), cwd = temp(t, 'ls-repo-'); git(cwd, 'init', '-q', '-b', 'ride'); git(cwd, 'commit', '-q', '--allow-empty', '-m', 'x')
  const run = (args, input, at = cwd) => new Promise(r => { const p = execFile(bin, args, { cwd: at, env: { ...process.env, LIVING_SUMMARY_HOME: home, ...env } }, (e, out, err) => r({ code: e?.code ?? 0, out, err })); p.stdin.end(input == null ? '' : typeof input === 'string' ? input : JSON.stringify(input)) })
  const ok = async (args, input, at) => { const r = await run(args, input, at); assert.equal(r.code, 0, args.join(' ') + ': ' + r.err + r.out); return r.out }
  const no = async (re, args, input) => { const r = await run(args, input); assert.equal(r.code, 1, r.out); assert.match(r.err + r.out, re); assert.doesNotMatch(r.err, /\n\s+at /) }
  const file = () => path.join(home, fs.readdirSync(home).find(d => fs.existsSync(path.join(home, d, 'summary.json'))), 'summary.json')
  return { home, cwd, run, ok, no, file, saved: () => JSON.parse(fs.readFileSync(file(), 'utf8')), dir: () => path.dirname(file()) }
}
