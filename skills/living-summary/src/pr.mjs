// Claude Code runs this before and after a command (hooks/hooks.json). Before: a pull request is stopped while its summary waits for something. After: what was left for later is brought up.
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { near, place } from './store.mjs'
import { waits } from './check.mjs'

// The commands in a line, each as its words. Knows quotes, $( ), and texts given with <<, so that a mention of a command is not one.
export function commands(line) {
  const text = line.replace(/<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)??[ \t]*\2(?=\n|\)|$)/g, '$3'), out = [[]], outer = []; let word = null, quote = ''
  const end = () => { if (word !== null) out.at(-1).push(word); word = null }, next = () => { end(); if (out.at(-1).length) out.push([]) }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quote === "'") { if (c === "'") quote = ''; else word += c; continue }
    if (c === '\\') { word = (word ?? '') + (text[++i] === '\n' ? '' : text[i] ?? ''); continue }
    // Inside $( ) a command of its own stands. What was before it goes on after it.
    if (c === '$' && text[i + 1] === '(') { outer.push([out.pop(), word, quote]); out.push([]); word = null; quote = ''; i++; continue }
    if (c === '"') { quote = quote ? '' : '"'; word ??= ''; continue }
    if (quote) { word += c; continue }
    if (c === "'") { quote = c; word ??= ''; continue }
    if (c === ')' && outer.length) { end(); const [words, w, q] = outer.pop(); out.push(words); word = (w ?? ''); quote = q; continue }
    if (/[;&|\n()`]/.test(c)) next(); else if (/\s/.test(c)) end(); else word = (word ?? '') + c
  }
  end(); return out.filter(w => w.length)
}
const skip = /^(\w+=.*|then|do|else|if|while|until|!|\{|time|command|exec|nohup|env|sudo)$/s
// The same as { name, args, cd: the folders it goes to first }, without what stands before a command, and with those in bash -c among them.
export function steps(line, cd = [], values = {}) {
  const out = [], fill = w => w.replace(/\$\{?(\w+)\}?/g, (m, v) => values[v] ?? m)
  for (let w of commands(line)) {
    while (w.length && skip.test(w[0])) { const [, k, v] = w[0].match(/^(\w+)=(.*)$/s) || []; if (k) values[k] = fill(v); w = w.slice(1) }
    if (!w.length) continue
    const name = path.basename(w[0]), args = w.slice(1).map(fill), inner = /^(ba|z|da)?sh$/.test(name) ? args.findIndex(a => /^-\w*c$/.test(a)) : -1
    if (inner >= 0) { out.push(...steps(args[inner + 1] || '', cd, values)); continue }
    if (name === 'cd' && args[0]) cd = [...cd, args[0]]
    out.push({ name, args, cd })
  }
  return out
}
// On Windows the shell is Git's, which writes C:/ as /c/.
export const goTo = (cwd, cd, p = path) => cd.reduce((d, c) => p.resolve(d, (p.sep === '\\' ? c.replace(/^\/([a-z])(?=\/|$)/i, '$1:/') : c).replace(/^~(?=\/|$)/, () => os.homedir())), cwd)
// Does the line open a pull request? Then { head: the branch it names, cd: the folders it goes to first }.
export function opens(line) {
  for (const { name, args, cd } of steps(line)) {
    const has = (...l) => args.some((a, i) => l[0] === a && l[1] === args[i + 1]), value = (...names) => { const i = args.findIndex(a => names.includes(a)); return i >= 0 ? args[i + 1] : args.find(a => names.some(n => n.startsWith('--') && a.startsWith(n + '=')))?.split('=').slice(1).join('=') }
    if (args.includes('--help')) continue
    const api = name === 'gh' && args.includes('api') && (args.some(a => a.includes('createPullRequest')) || (args.some(a => /^\/?repos\/[^/]+\/[^/]+\/pulls$/.test(a)) && (/^post$/i.test(value('-X', '--method') || '') || (!value('-X', '--method') && args.some(a => /^(-f|-F|--field|--raw-field|--input)(=|$)/.test(a))))))
    if (api || (name === 'gh' && (has('pr', 'create') || has('pr', 'new'))) || (name === 'glab' && (has('mr', 'create') || has('mr', 'new')))) {
      const field = args.find(a => /^head=/.test(a))?.slice(5), head = (value('--head', '-H', '--source-branch', '-s') || field)?.split(':').at(-1); return { cd, ...(head && !api ? { head } : field ? { head: field.split(':').at(-1) } : {}) }
    }
  }
  return null
}
// The same of any tool.
export const opening = (tool, input) => tool === 'Bash' ? opens(input.command || '') : /create_(pull|merge)_request/.test(tool) ? { cd: [], head: (input.head || input.source_branch)?.split(':').at(-1) } : null
export function answer({ hook_event_name: event, tool_name: tool, tool_input: input = {}, cwd }) {
  const pr = opening(tool, input)
  if (!pr) return null
  const at = place(goTo(cwd, pr.cd)), before = event === 'PreToolUse', list = near({ ...at, branch: pr.head || at.branch }).filter(s => !pr.head || s.shared || s.branches.includes(pr.head)).map(s => [s, waits(s)])
  if (before) { const wait = list.filter(([, w]) => w.wait.length); if (wait.length) return { hookEventName: event, permissionDecision: 'deny', permissionDecisionReason: ['This pull request waits. Do not open it another way.', ...wait.map(([s, w]) => `In the summary "${s.title}":\n${w.wait.join('\n')}`), 'The reader chooses on the page, or in the chat. Never choose for them.'].join('\n\n') } }
  if (before) return null
  const later = list.flatMap(([, w]) => w.later), open = list.flatMap(([, w]) => w.open), text = [later.length && `Remind the reader now of what they left for later:\n${later.join('\n')}`, open.length && `Still open in the shared summary, from this session. It does not hold the pull request:\n${open.join('\n')}`].filter(Boolean).join('\n\n')
  return text ? { hookEventName: event, additionalContext: text } : null
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let o = ''; for await (const d of process.stdin) o += d
  try { const a = answer(JSON.parse(o)); if (a) console.log(JSON.stringify({ hookSpecificOutput: a })) } catch (e) { console.error(`Whether this pull request may be opened could not be checked: ${e.message}`); process.exitCode = 2 }
}
