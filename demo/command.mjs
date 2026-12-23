// How the demo and the tests start the command: as an agent does, by its script. Windows starts no file by the first line in it, so there Node gets what the script would give it.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
export const root = fileURLToPath(new URL('..', import.meta.url))
// tool: the folder of the tool. cwd: where it is run. The answer is what spawn and execFile take.
export function command(args, { cwd = process.cwd(), env = {}, tool = root } = {}) {
  const all = { ...process.env, ...env }
  if (process.platform !== 'win32') return [path.join(tool, 'bin/living-summary'), args, { cwd, env: all }]
  // As the script does, from the tool's folder: a folder that a program runs in cannot be removed there.
  return [process.execPath, ['src/cli.mjs', ...args], { cwd: tool, env: { ...all, LIVING_SUMMARY_CWD: cwd } }]
}
