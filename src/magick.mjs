// Runs ImageMagick. Version 7 has one command, magick. Version 6, which many Linux computers have, has one for each thing it does, and takes the same words.
import { execFileSync } from 'node:child_process'
const six = args => args[0] === 'identify' ? ['identify', args.slice(1)] : ['convert', args]
// On Windows "convert" is another program, which changes a disk's file system, so version 6 is not looked for there.
let old = false
// args: what stands after "magick". input: what it reads, if anything.
export function magick(args, input) {
  const run = (name, words) => execFileSync(name, words, { input, maxBuffer: 2 ** 30, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] })
  try {
    if (!old) try { return run('magick', args) } catch (e) { if (e.code !== 'ENOENT' || process.platform === 'win32') throw e; old = true }
    return run(...six(args))
  } catch (e) { throw new Error(e.code === 'ENOENT' ? 'Pictures need ImageMagick, and neither its command "magick" nor "convert" is found' : String(e.stderr || e.message).trim().split('\n')[0]) }
}
