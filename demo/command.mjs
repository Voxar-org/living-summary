// How the demo and the tests start the command: as an agent does, by its script. Windows starts no file by the first line in it, so there Node gets what the script would give it.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
export const root = fileURLToPath(new URL('..', import.meta.url))
// Where the tool is in a copy of this repository. It was at the top until claude.ai was found to install no plugin with a folder `bin` there.
export const toolIn = copy => { const d = path.join(copy, 'skills/living-summary'); return fs.existsSync(path.join(d, 'src')) ? d : copy }
const script = tool => ['scripts', 'bin'].map(d => path.join(tool, d, 'living-summary')).find(f => fs.existsSync(f))
// tool: the folder of the tool. cwd: where it is run. The answer is what spawn and execFile take.
export function command(args, { cwd = process.cwd(), env = {}, tool = toolIn(root) } = {}) {
  // Neither a demo nor a test asks the network for a newer version.
  const all = { LIVING_SUMMARY_NEWEST: 'off', ...process.env, ...env }
  if (process.platform !== 'win32') return [script(tool), args, { cwd, env: all }]
  // As the script does, from the tool's folder: a folder that a program runs in cannot be removed there.
  return [process.execPath, ['src/cli.mjs', ...args], { cwd: tool, env: { ...all, LIVING_SUMMARY_CWD: cwd } }]
}
