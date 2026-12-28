// Whether a newer version of the tool is out. It only says so: whether to update is the reader's to decide, and nothing here changes what is installed.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { home, readJson, slashed, writeJson } from './store.mjs'
// The same as in .claude-plugin/plugin.json, which a chat that gets only the skill's folder does not have. A test compares them.
export const version = '0.11.1'
// The file that `claude plugin update` compares with too. LIVING_SUMMARY_NEWEST names another one, or `off`.
const NEWEST = 'https://raw.githubusercontent.com/Voxar-org/living-summary/main/.claude-plugin/plugin.json'
// Milliseconds. Our choice: an answer took about 350 here, and no turn should wait long for this.
const WAIT = 2000
const numbers = v => typeof v === 'string' && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v) ? v.split('.').map(Number) : null
export const newer = (a, b) => { const x = numbers(a), y = numbers(b); if (!x || !y) return false; const i = x.findIndex((n, i) => n !== y[i]); return i >= 0 && x[i] > y[i] }
// What is out there, or null when that cannot be known: no network, an odd answer, or not wanted.
export async function newest() {
  const from = process.env.LIVING_SUMMARY_NEWEST || NEWEST; if (from === 'off' || process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC) return null
  try { const r = await fetch(from, { signal: AbortSignal.timeout(WAIT) }), v = r.ok && (await r.json())?.version; return numbers(v) ? v : null } catch { return null /* It is asked again in the next turn. */ }
}
// What the reader did not want is kept for this computer. The version after that is told again.
const file = () => path.join(home(), 'version.json')
export const skip = v => writeJson(file(), { skip: v })
const skipped = () => { try { return readJson(file(), {})?.skip } catch { return null } }
const ASK = 'Ask the reader in the chat if they want to update, and do not update without their yes.'
// How this copy is updated, by where it is. Seen with Claude Code 2.1.358: `plugin update` alone finds nothing new until the marketplace is updated.
export function how(v, tool = fileURLToPath(new URL('..', import.meta.url))) {
  const at = slashed(tool).replace(/\/$/, ''), [, root, market, plugin] = at.match(/^(.*\/cache\/([\w.-]+)\/([\w.-]+))\/[^/]+\/skills\/living-summary$/) || []
  if (root) {
    const there = `${root}/${v}/skills/living-summary`, after = `the reader types /reload-plugins, or begins a new session. Until then, use it from ${there}. If serve runs, stop it and start it again from there`
    return fs.existsSync(there) ? `It is installed already, and this session still has the old one. Tell the reader: ${after}.` : `${ASK} If they say yes: claude plugin marketplace update ${market} && claude plugin update ${plugin}@${market}. Then ${after}.`
  }
  if (at.includes('/plugins/synced/')) return 'Tell the reader, and never update without their yes. This copy came with the reader\'s claude.ai account, and you cannot update it from here. A new session gets the new one when the account has it: claude.ai > Customize > Plugins, "Check for updates" on the marketplace. Ask if they want to go on here with the old one or in a new session.'
  return `${ASK} If they say yes, update ${at} in the way it was put there.`
}
export const news = v => `Living summary ${v} is out, and this is ${version}. ${how(v)} If they do not want it: living-summary version --no`
// For the beginning of a turn: nothing, unless there is something to ask.
export async function told() { const v = await newest(); return v && newer(v, version) && v !== skipped() && news(v) }
