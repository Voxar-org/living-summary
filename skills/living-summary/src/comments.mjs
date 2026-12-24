// What the reader marked on the page and wrote, and what the agent answered. The page, the server, the command and the check before a pull request use it.
// comments.json is the reader's: { "<summary>.<id>": { text, on, at } }, and text is null when it was taken back. The answers are the agent's, in summary.json, so the two never write the same file: { "<summary>.<id>": { text, turn, at, short, explained } }, where at is the time of what was answered, short says in one line where the talk about an issue stands, and explained is when it gave the explanation that the reader had asked for.
import fs from 'node:fs'
import path from 'node:path'
import { comments as file, readJson, saveLatest, timed, writeJson } from './store.mjs'
import { bubble, esc } from './html.mjs'
import { choiceOf, choices, key, read as chosen, sorted } from './issues.mjs'
import { magick } from './magick.mjs'
import { sizeOf } from './pictures.mjs'
import { ours } from './shared.mjs'

const word = (v, most = 300) => typeof v === 'string' && v.length > 0 && v.length <= most, count = v => Number.isInteger(v) && v >= 0 && v < 1000
// What was marked. Every key may be left out: part, issue (their ids), draw (which attachment of it), detail (the words of a row, a cell or a box, with side: 'Before' or 'Now', and nth when the same words come more than once), picture (its caption), img (its file), items (several things in one attachment, each { detail, side, nth }), own (written in the issue's box, where it also shows), marked (on the issue as a whole, and not written in its box), live (in the app itself: side, and for a copied app the route and the label of what is there), box ([x, y, width, height] in % of the picture, a spot has no size). Keys that are not known here may be there too.
const thing = o => !!o && typeof o === 'object' && word(o.detail) && (o.side === undefined || word(o.side)) && (o.nth === undefined || count(o.nth))
const known = { items: v => Array.isArray(v) && v.length > 0 && v.length <= 60 && v.every(thing), own: v => v === true, part: word, issue: word, detail: word, side: word, picture: word, draw: count, nth: count, live: v => !!v && typeof v === 'object' && [v.side, v.route, v.label].every(x => x === undefined || word(x)), img: v => word(v) && /^\w[\w.-]*$/.test(v), box: v => Array.isArray(v) && v.length === 4 && v.every(n => typeof n === 'number' && n >= 0 && n <= 100) }
const place = on => !!on && typeof on === 'object' && !Array.isArray(on) && JSON.stringify(on).length <= 12000 && Object.entries(known).every(([k, fits]) => on[k] === undefined || fits(on[k]))
export const valid = (k, c) => key.test(k) && timed(c?.at) && place(c.on) && (c.text === null || (word(c.text, 2000) && !!c.text.trim()))

const sentFile = dir => path.join(dir, 'sent.json'), readFile = dir => path.join(dir, 'read.json')
export const read = dir => readJson(file(dir), {})
export const save = (dir, list) => saveLatest(file(dir), list.map(([k, { text, on, at }]) => { if (!valid(k, { text, on, at })) throw new Error(`"${k}" is not a comment: ${JSON.stringify({ text, on, at })?.slice(0, 200)}`); return [k, { text, on, at }] }))
// An answer counts for what was written when it was given. Written again, a comment is open again.
export const answered = (c, a) => !!a && !(a.at < c.at)
export const open = (s, dir) => Object.entries(read(dir)).filter(([k, c]) => c.text !== null && !answered(c, s.answers?.[k])).map(([k, c]) => ({ key: k, id: k.split('.')[1], ...c }))

// The open ones are sent to the agent that listens (sent.json, written by the server) and given to it (read.json, written by the command: when, and the time of each that it was given, by its key).
const stamp = f => writeJson(f, { at: new Date().toISOString() }), when = f => readJson(f, {}).at || ''
export const send = dir => stamp(sentFile(dir))
export const unread = dir => when(sentFile(dir)) > when(readFile(dir))
// Issues and questions with what the reader chose for each, and when.
const withChoice = (s, all, l) => l.map(i => { const key = `${s.id}.${i.id}`; return { key, ...i, ...all[key] } })
// What the reader chose that the agent has to know at once: what to explain, what to fix, and the questions that they skipped.
const asks = (s, dir) => { const all = chosen(dir), { explain, next, skip } = sorted(s, all); return withChoice(s, all, [...explain, ...next, ...skip]) }
// The issues that the agent was given to fix or explain, and that the reader wants left after all. One that was explained since is not taken back: they chose anew.
const dropped = (s, dir, given) => { const all = chosen(dir), { decide, later, no } = sorted(s, all); return withChoice(s, all, [...decide, ...later, ...no].filter(i => !i.asks)).filter(i => i.at > given[i.key] && !(i.explained > given[i.key])) }
// What of all this the agent was not given as it is now. at: when the latest was written.
export function news(s, dir) {
  const { given = {} } = readJson(readFile(dir), {}), [said, asked] = [open(s, dir), asks(s, dir)].map(l => l.filter(x => given[x.key] !== x.at)), back = dropped(s, dir, given); return { said, asked, back, at: [...said, ...asked, ...back].map(x => x.at).sort().at(-1) }
}
// The reader said this choice in the chat and the agent saved it, so it is no news to the agent.
export function heard(s, id, dir) { const f = readJson(readFile(dir), {}), key = `${s.id}.${id}`, { [key]: was, ...given } = f.given || {}, is = asks(s, dir).find(x => x.key === key); writeJson(readFile(dir), { ...f, given: { ...given, ...(is && { [key]: is.at }) } }) }
export const state = (s, dir) => ({ comments: read(dir), answers: s ? s.answers || {} : undefined, sent: when(sentFile(dir)), read: when(readFile(dir)) })

// Where it is, in words an agent can go by.
export function where(on, s) {
  const issue = on.issue && s.issues?.find(i => i.id === on.issue), p = s.parts.find(x => x.id === on.part), d = (issue || p)?.attachments?.[on.draw]
  const live = on.live && [on.live.label && `“${on.live.label}”`, `${on.live.route ? `at ${on.live.route} ` : ''}in the live app`, on.live.side, d?.page, !on.img && on.box && `${Math.round(on.box[0] + on.box[2] / 2)}% from the left and ${Math.round(on.box[1] + on.box[3] / 2)}% from the top`]
  const inside = (live || [on.items?.map(x => `“${x.detail}”${x.side ? `, ${x.side}` : ''}`).join(', '), on.detail && `“${on.detail}”`, !on.img && !on.items && !on.detail && on.box && `${Math.round(on.box[0] + on.box[2] / 2)}% from the left and ${Math.round(on.box[1] + on.box[3] / 2)}% from the top of what is attached`, on.side, on.picture, on.picture && d?.type === 'pair' && d.page]).filter(Boolean).join(', ')
  return (issue ? `The ${issue.asks ? 'question' : 'issue'} “${issue.title}”` : p ? p.title : on.part || on.issue ? `${on.part || on.issue}, which is gone` : 'The page') + (inside ? `: ${inside}` : '')
}
// The picture with the mark on it, and enough around it to know the place. Its colour is the one the page gives a comment that waits.
const marks = dir => path.join(dir, 'marks')
function picture({ id, on }, dir) {
  const from = path.join(dir, 'img', on.img), to = path.join(marks(dir), id + '.png'); if (!fs.existsSync(from)) return 'Its picture is gone.'
  const [w, h] = sizeOf(from), line = Math.max(3, Math.round(w / 120)), box = on.box?.map((v, i) => v / 100 * (i % 2 ? h : w)); fs.mkdirSync(marks(dir), { recursive: true })
  const drawn = [], shot = []
  if (box) {
    const [x, y, bw, bh] = box, shape = bw || bh ? `roundrectangle ${x},${y} ${x + bw},${y + bh} ${line},${line}` : `circle ${x},${y} ${x + line * 5},${y}`
    for (const [colour, wide] of [['white', line * 2], ['#d06f00', line]]) drawn.push('-stroke', colour, '-strokewidth', String(wide), '-draw', shape)
    // A tall picture keeps its width, since it is a phone's.
    const side = h > w ? w : w * .2, above = Math.min(w, h) * .35, l = Math.max(0, x - side), t = Math.max(0, y - above); shot.push('-crop', `${Math.round(Math.min(w, x + bw + side) - l)}x${Math.round(Math.min(h, y + bh + above) - t)}+${Math.round(l)}+${Math.round(t)}`, '+repage')
  }
  magick([from, '-fill', 'none', ...drawn, ...shot, '-resize', '1000x1000>', to]); return on.live ? `On its picture, as the app began: ${to}` : to
}
// A few lines for each: what an agent reads costs.
export const line = (c, s, dir) => {
  let look = ''; if (c.on.img) try { look = picture(c, dir) } catch (e) { look = `Its picture could not be made: ${e.message}` }
  return `${c.id}  ${c.text.trim().replace(/\s*\n\s*/g, '\n      ')}\n      ${[where(c.on, s), look].filter(Boolean).join('. ')}`
}
export const waiting = n => `${n} ${n === 1 ? 'comment waits' : 'comments wait'}`
// What was said about an issue before, all of it, since an agent in another chat knows nothing of it.
const talkOn = (s, dir, issue) => Object.entries(read(dir)).filter(([k, c]) => c.text !== null && c.on.issue === issue && answered(c, s.answers?.[k])).sort(([, a], [, b]) => a.at < b.at ? -1 : 1).map(([k, c]) => [c.text, s.answers[k]])
export const before = (s, dir, issue, pad = '      ') => { const l = issue ? talkOn(s, dir, issue) : [], flat = t => t.trim().replace(/\s*\n\s*/g, `\n${pad}  `); return l.length ? `\n${pad}Said about it before:${l.map(([text, a]) => `\n${pad}Reader: ${flat(text)}\n${pad}You: ${flat([a.short, a.text].filter(Boolean).join(' '))}`).join('')}` : '' }
// Whether the reader's wish to have an issue explained was given to the agent. One that it does not know of, it has not answered.
export const askedFor = (s, i, dir) => { const key = `${s.id}.${i.id}`, c = chosen(dir)[key]; return choiceOf(s, i, chosen(dir)) === 'explain' && readJson(readFile(dir), {}).given?.[key] === c.at }
const bullets = l => l.map(i => `- ${i.title} (${i.id})`)
// talk: what was said about one, by its id.
export const explained = (l, talk = () => '') => [[l.filter(i => !i.asks), 'issue'], [l.filter(i => i.asks), 'question']].filter(([l]) => l.length).map(([l, what]) => [`To explain first, as the reader asked. Give more with: ${what} "<title>" --change <${what}> --text "<more>" --attach <file>`, ...l.map(i => bullets([i])[0] + talk(i.id))].join('\n'))
// A suggested fix that was accepted is given in full, since it is what the reader agreed to.
const way = ({ accepted: f }) => !f ? '' : `\n  ${f.title ? `The reader accepted this fix${f.withdrawn ? ', which you withdrew. Ask them before you do it' : ', so do it in this way'}: ${f.title} (${f.id}). ${f.text}` : `The reader accepted a suggested fix that is not known here: ${f.id}. Ask them which they meant`}`
export const toFix = (l, talk = () => '') => l.length ? [['To fix first, as the reader chose. When one is fixed: fixed <issue>', ...l.map(i => bullets([i])[0] + way(i) + talk(i.id))].join('\n')] : []
// All the open ones, given to the agent with what to explain and to fix: they are read from now on. So is what was skipped or taken back since it read last. fresh: only what is new to it, and the rest of the comments by name. whole: in a shared summary, also what is for other sessions.
export function give(s, dir, fresh, whole) {
  // Before they are read, so that one that is saved meanwhile is never taken for read.
  const at = new Date().toISOString(), is = x => whole || ours(s, x), others = [...open(s, dir), ...asks(s, dir)].filter(x => !is(x)), every = open(s, dir).filter(is), fresher = news(s, dir), [said, asked, back] = [fresher.said, fresher.asked, fresher.back].map(l => l.filter(is)), some = fresh && said.length + asked.length + back.length > 0, list = some ? said : every, all = asks(s, dir).filter(is), of = (c, l = some ? asked : all) => l.filter(i => i.choice === c), skipped = of('skip', asked), rest = every.filter(c => !list.some(x => x.key === c.key)).map(c => c.id)
  // Once for each issue, however much there is on it, and what was answered before the reader wrote it anew.
  const told = new Set(), talk = pad => id => { if (!id || told.has(id)) return ''; told.add(id); return before(s, dir, id, pad) }, stale = c => { const a = s.answers?.[c.key]; return a ? `\n      You answered this before the reader changed it: ${a.text}` : '' }
  const was = readJson(readFile(dir), {}).given || {}, kept = others.filter(x => was[x.key]).map(x => [x.key, was[x.key]])
  writeJson(readFile(dir), { at, given: Object.fromEntries([...kept, ...[...every, ...all].map(x => [x.key, x.at])]) })
  return [list.length && `${waiting(list.length)}. Do what each asks for, then: answer <id> "<what was done, or why not>"`, ...list.map(c => line(c, s, dir) + stale(c) + talk('      ')(c.on.issue)), some && rest.length && `Not answered yet: ${rest.join(', ')}`, ...explained(of('explain'), talk('  ')), ...toFix(of('next'), talk('  ')), back.length && ['The reader took these back. Do not go on with them, and say what you had done already:', ...back.map(i => `- ${i.title} (${i.id}): ${choices[i.choice]?.name || 'not decided'}`)].join('\n'), skipped.length && ['The reader skipped these questions. Do not ask them again. Go on as you find best, and say what you did:', ...bullets(skipped)].join('\n'), others.length && `The reader also wrote or chose ${others.length} ${others.length === 1 ? 'thing' : 'things'} on what other sessions did. That is for whoever the reader talks to, such as the coordinator. See: comments --all`].filter(Boolean).join('\n')
}
export const forget = (id, dir) => fs.rmSync(path.join(marks(dir), id + '.png'), { force: true })

// ---- On the page. comments.js does the rest.
const button = `<button type="button" class="float" data-mark disabled title="Comments cannot be saved here"><span>${bubble}Comment</span><span>Done</span></button>`
// What floats beside the issues that are left: the button, and above it how many comments wait.
export function talk(s, comments = {}) {
  const mine = Object.fromEntries(Object.entries(comments).filter(([k]) => k.startsWith(s.id + '.')))
  return `<div class="talk"><p class="float hint" hidden></p><div class="float wait" hidden><button type="button" class="count">${bubble}<span><b></b><small></small></span></button><button type="button" data-send hidden>Send now</button></div>${button}<script type="application/json">${JSON.stringify({ comments: mine, answers: s.answers || {} }).replace(/</g, '\\u003c')}</script></div>`
}
// What comments.js puts on the page and in the open picture, once each: a mark, what it says, the field to write in, and the outline.
export const kit = `<template id="kit"><button type="button" class="pin">${bubble}</button><div class="said" role="group" aria-label="Comment" hidden><p class="text"></p><p class="lost" hidden></p><div class="reply" hidden><small>${bubble}<span></span></small><p></p></div><p role="alert"></p><div class="do"><button type="button" data-change>Change</button><button type="button" data-undo>Take back</button></div></div><form class="write" hidden><textarea rows="2" maxlength="2000" aria-label="Comment" placeholder="What do you want here?"></textarea><p role="alert"></p><div class="do"><button type="button" data-cancel>Cancel</button><button type="submit">Save</button></div></form><i class="aim" hidden></i>${button}</template>`
