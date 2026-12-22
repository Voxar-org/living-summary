// What the reader marked on the page and wrote, and what the agent answered. The page, the server, the command and the check before a pull request use it.
// comments.json is the reader's: { "<summary>.<id>": { text, on, at } }, and text is null when it was taken back. The answers are the agent's, in summary.json, so the two never write the same file: { "<summary>.<id>": { text, turn, at } }, where at is the time of what was answered.
import fs from 'node:fs'
import path from 'node:path'
import { readJson, saveLatest, timed, writeJson } from './store.mjs'
import { key } from './issues.mjs'
import { magick, sizeOf } from './pictures.mjs'

const word = (v, most = 300) => typeof v === 'string' && v.length > 0 && v.length <= most, count = v => Number.isInteger(v) && v >= 0 && v < 1000
// What was marked. Every key may be left out: part, issue (their ids), draw (which drawing of the part), detail (the words of a row, a cell or a box, with side: 'Before' or 'Now', and nth when the same words come more than once), picture (its caption), img (its file), box ([x, y, width, height] in % of the picture, a spot has no size). Keys that are not known here may be there too.
const known = { part: word, issue: word, detail: word, side: word, picture: word, draw: count, nth: count, img: v => word(v) && /^\w[\w.-]*$/.test(v), box: v => Array.isArray(v) && v.length === 4 && v.every(n => typeof n === 'number' && n >= 0 && n <= 100) }
const place = on => !!on && typeof on === 'object' && !Array.isArray(on) && JSON.stringify(on).length <= 4000 && Object.entries(known).every(([k, fits]) => on[k] === undefined || fits(on[k]))
export const valid = (k, c) => key.test(k) && timed(c?.at) && place(c.on) && (c.text === null || (word(c.text, 2000) && !!c.text.trim()))

const file = dir => path.join(dir, 'comments.json'), sentFile = dir => path.join(dir, 'sent.json'), readFile = dir => path.join(dir, 'read.json')
export const read = dir => readJson(file(dir), {})
export const save = (dir, list) => saveLatest(file(dir), list.map(([k, { text, on, at }]) => { if (!valid(k, { text, on, at })) throw new Error(`"${k}" is not a comment: ${JSON.stringify({ text, on, at })?.slice(0, 200)}`); return [k, { text, on, at }] }))
// An answer counts for what was written when it was given. Written again, a comment is open again.
export const answered = (c, a) => !!a && !(a.at < c.at)
export const open = (s, dir) => Object.entries(read(dir)).filter(([k, c]) => c.text !== null && !answered(c, s.answers?.[k])).map(([k, c]) => ({ key: k, id: k.split('.')[1], ...c }))

// The reader presses "Send to the agent" (sent.json, written by the server), and the agent is given the open ones (read.json, written by the command).
const stamp = f => writeJson(f, { at: new Date().toISOString() }), when = f => readJson(f, {}).at || ''
export const send = dir => stamp(sentFile(dir))
export const unread = dir => when(sentFile(dir)) > when(readFile(dir))
export const state = (s, dir) => ({ comments: read(dir), answers: s?.answers || {}, sent: when(sentFile(dir)), read: when(readFile(dir)) })

// Where it is, in words an agent can go by.
export function where(on, s) {
  const issue = on.issue && s.issues?.find(i => i.id === on.issue), p = s.parts.find(x => x.id === on.part), d = p?.draw?.[on.draw]
  const inside = [on.detail && `“${on.detail}”`, on.side, on.picture, on.picture && d?.type === 'pair' && d.page].filter(Boolean).join(', ')
  return (issue ? `The issue “${issue.title}”` : p ? p.title : on.part || on.issue ? `${on.part || on.issue}, which is gone` : 'The page') + (inside ? `: ${inside}` : '')
}
// The picture with the mark on it, and enough around it to know the place. Its colour is the one the page gives a comment that waits.
const marks = dir => path.join(dir, 'marks')
function picture({ id, on }, dir) {
  const from = path.join(dir, 'img', on.img), to = path.join(marks(dir), id + '.png'); if (!fs.existsSync(from)) return 'Its picture is gone.'
  const [w, h] = sizeOf(from), line = Math.max(3, Math.round(w / 120)), box = on.box?.map((v, i) => v / 100 * (i % 2 ? h : w)); fs.mkdirSync(marks(dir), { recursive: true })
  const drawn = [], shot = []
  if (box) {
    const [x, y, bw, bh] = box, shape = bw || bh ? `roundrectangle ${x},${y} ${x + bw},${y + bh} ${line},${line}` : `circle ${x},${y} ${x + line * 5},${y}`
    for (const [colour, wide] of [['white', line * 2], ['#e07b00', line]]) drawn.push('-stroke', colour, '-strokewidth', String(wide), '-draw', shape)
    // A tall picture keeps its width, since it is a phone's.
    const side = h > w ? w : w * .2, above = Math.min(w, h) * .35, l = Math.max(0, x - side), t = Math.max(0, y - above); shot.push('-crop', `${Math.round(Math.min(w, x + bw + side) - l)}x${Math.round(Math.min(h, y + bh + above) - t)}+${Math.round(l)}+${Math.round(t)}`, '+repage')
  }
  magick(from, '-fill', 'none', ...drawn, ...shot, '-resize', '1000x1000>', to); return to
}
// A few lines for each: what an agent reads costs.
export const line = (c, s, dir) => {
  let look = ''; if (c.on.img) try { look = picture(c, dir) } catch (e) { look = `Its picture could not be made: ${e.message}` }
  return `${c.id}  ${c.text.trim().replace(/\s*\n\s*/g, '\n      ')}\n      ${[where(c.on, s), look].filter(Boolean).join('. ')}`
}
export const waiting = n => `${n} ${n === 1 ? 'comment waits' : 'comments wait'}`
// All the open ones, given to the agent: they are read from now on.
export function give(s, dir) {
  const list = open(s, dir); if (!list.length) return ''
  stamp(readFile(dir)); return [`${waiting(list.length)}. Do what each asks for, then: answer <id> "<what was done, or why not>"`, ...list.map(c => line(c, s, dir))].join('\n')
}
export const forget = (id, dir) => fs.rmSync(path.join(marks(dir), id + '.png'), { force: true })
