// What a pull request waits for in one summary, and what to remind the reader of after it. The command and the block before a pull request both ask here.
import path from 'node:path'
import { read, sorted } from './issues.mjs'
import { explained, open, toFix } from './comments.mjs'
import { dirOf } from './store.mjs'
import { lost } from './pictures.mjs'
import { hasTold, latest, ours } from './shared.mjs'
// In a shared summary, only for what is this session's: another one's open issues are about another pull request.
export function waits(s) {
  const { answer, decide, next, explain, later } = Object.fromEntries(Object.entries(sorted(s, read(dirOf(s)))).map(([k, l]) => [k, l.filter(i => ours(s, i))])), last = latest(s), line = i => `- ${i.title} (${i.id})`, wait = [], list = (title, l) => { if (l.length) wait.push([title, ...l.map(line)].join('\n')) }
  // A comment is a request, so it comes first.
  const said = open(s, dirOf(s)).filter(c => ours(s, c)); list('Comments to answer first:', said.map(c => ({ title: c.text.trim().split('\n')[0], id: c.id })))
  list('To answer, by the reader, on the page:', answer.filter(i => !said.some(c => c.on.issue === i.id)))
  if (!hasTold(s)) wait.push(`The turn "${last.name}" says nothing about issues. Add what was found and left with "issue", or say that there is none with "no-issues".`)
  wait.push(...explained(explain)); list('To decide, by the reader, on the page:', decide); wait.push(...toFix(next))
  // One that is in the artifact is not lost, only not on this computer.
  const gone = lost(s, dirOf(s)).filter(i => !s.there?.includes(i)); if (gone.length) wait.push(`Missing pictures in ${path.join(dirOf(s), 'img')}: ${gone.join(', ')}`)
  return { wait, later: later.map(line) }
}
