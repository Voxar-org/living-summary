// The page of a shared summary. It has no summary in it, so it is published once, and again only when the tool itself changes.
import fs from 'node:fs'
import { page } from '../skills/living-summary/src/page.mjs'
import { bundle } from './bundle.mjs'
const here = f => new URL(f, import.meta.url), css = `<style>.shared-says{margin:20vh auto;text-align:center;padding:0 20px}.shared-note{margin-top:14px;font-size:15px;color:var(--mute);grid-column:2/-1}.shared-note summary{cursor:pointer;min-height:40px;align-content:center;font-weight:600}.shared-note blockquote{margin:6px 0 12px;padding:10px 14px;border-radius:10px;background:var(--card);color:var(--ink)}.shared-more{position:fixed;z-index:9;left:50%;translate:-50%;top:76px;white-space:nowrap;min-height:44px;padding:0 20px;border-radius:22px;background:var(--ink);color:var(--bg);font-weight:600}.shared-more[hidden]{display:none}</style>`
export async function sharedPage(title) {
  const { code, name } = await bundle(new URL('../skills/living-summary/src/page.mjs', import.meta.url).pathname), log = fs.readFileSync(here('log.mjs'), 'utf8').replace(/^export (?=const|function)/gm, '')
  const about = 'A living summary that several sessions of one project write to: what changed, before and after, and the questions and issues left for the reader.'
  const script = `'use strict';addEventListener('DOMContentLoaded', () => {\nconst log = (() => {\n${log}\nreturn { fold }\n})()\n${code}\nconst page = ${name}, draw = m_draw\n${fs.readFileSync(here('boot.js'), 'utf8')}})`
  // The name that the bundle gave the attachments.
  const drawer = code.match(/^\/\/ attachments\/index\.mjs\nconst (m\d+) /m)[1]
  const html = page({ summaries: [{ id: 'shared', title, details: {}, turns: [], parts: [], issues: [] }], title, about, after: `${css}<script>${script.replace('m_draw', drawer).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')}</script>` })
  // What an entry holds is written as text. If that ever fails somewhere, nothing in an attribute runs.
  return html.replace('<meta charset="utf-8">', `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="script-src-attr 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">`)
}
