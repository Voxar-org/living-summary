// Writes a made-up transcript as Claude Code does: one JSON object a line, each a minute after the one before.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
export const folderOf = (config, cwd) => path.join(config, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'))
let ids = 0
export function session(config, cwd, id, { start = '2026-01-05T10:00:00.000Z', branch = 'ride', folder = folderOf(config, cwd), side = false } = {}) {
  const rows = []; let clock = Date.parse(start), tool = 0
  const s = {
    id, rows, folder, file: path.join(folder, id + '.jsonl'),
    // The time the next line gets.
    at: t => { clock = Date.parse(t); return s }, now: () => new Date(clock).toISOString(),
    row: (type, more) => { const r = { parentUuid: null, isSidechain: side, ...(type === 'user' && { promptId: 'p' }), type, uuid: `u-${++ids}`, timestamp: s.now(), userType: 'external', cwd, sessionId: id, version: '2.1.0', gitBranch: branch, ...more }; if (r.attachment) { delete r.type; r.type = type } rows.push(r); clock += 60000; return r },
    says: (content, more) => s.row('user', { message: { role: 'user', content }, origin: { kind: 'human' }, promptSource: 'sdk', ...more }),
    // What the person writes while the agent works.
    queued: (prompt, kind = 'human') => s.row('attachment', { attachment: { type: 'queued_command', prompt, commandMode: 'prompt', origin: { kind } } }),
    agent: text => s.row('assistant', { message: { role: 'assistant', content: [{ type: 'text', text }] } }),
    uses: (name, input, content = 'ok', { error = false, result, ...more } = {}) => {
      const t = `${id}-tool-${++tool}`; s.row('assistant', { message: { role: 'assistant', content: [{ type: 'tool_use', id: t, name, input }] } })
      s.row('user', { message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: t, is_error: error, content }] }, ...(result !== undefined && { toolUseResult: result }), ...more }); return t
    },
    edits: (file, was, now) => s.uses('Edit', { file_path: file, old_string: was, new_string: now }, 'ok', { result: { filePath: file, oldString: was, newString: now, originalFile: null, structuredPatch: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: [...was.split('\n').map(l => '-' + l), ...now.split('\n').map(l => '+' + l)] }] } }),
    writes: (file, content) => s.uses('Write', { file_path: file, content }, 'ok', { result: { type: 'create', filePath: file, content, structuredPatch: [], originalFile: null } }),
    raw: text => { rows.push(text); return s },
    save: (end = '\n') => { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(s.file, rows.map(r => typeof r === 'string' ? r : JSON.stringify(r)).join('\n') + end); return s },
  }
  return s
}
const made = new Map()
export const image = (colour, type = 'png') => { const k = colour + type; if (!made.has(k)) made.set(k, execFileSync('magick', ['-size', '30x40', 'xc:' + colour, type + ':-']).toString('base64')); return { type: 'image', source: { type: 'base64', media_type: 'image/' + (type === 'jpg' ? 'jpeg' : type), data: made.get(k) } } }
