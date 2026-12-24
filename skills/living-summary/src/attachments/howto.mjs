import { esc, by } from '../html.mjs'
// steps: [{ by | keys | run, do, then, on }]. by: with what it is done. keys: the keys to press together. run: a command. do: what to do. then: what happens. on: "mouse" or "touch", for a step that is only done with one of them.
const ways = {
  point: ['Point', '<path d="M6.500 4.500l12.500 6-5.400 1.800-2.100 5.300z"/>'],
  click: ['Click', '<path d="M9 8.500l11 5.200-4.800 1.600-1.900 4.700z"/><path d="M8 2v2.500M2 8h2.500M3.800 3.800l1.700 1.700M12.200 3.800l-1.400 1.400"/>'],
  draw: ['Draw a box', '<path d="M4 4h16v16H4z" stroke-dasharray="3.200 2.130"/>'], scroll: ['Scroll', '<rect x="7" y="2.500" width="10" height="19" rx="5"/><path d="M12 6.500v4"/>'],
  tap: ['Tap', '<circle cx="12" cy="12" r="3.200" fill="currentColor"/><circle cx="12" cy="12" r="9"/>'], write: ['Write', '<path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 0l.5.500a2.100 2.100 0 0 1 0 3L8.500 19z"/>'],
}
const how = s => {
  if (s.keys) return s.keys.map(k => `<kbd>${esc(k)}</kbd>`).join('')
  if (s.run) return '<svg viewBox="0 0 24 24" role="img" aria-label="Run"><path d="M5 7l5 5-5 5M12.500 17.500H19"/></svg>'
  const w = Object.hasOwn(ways, s.by) && ways[s.by]; if (!w) throw new Error(s.by ? `howto: "${s.by}" is not one of ${Object.keys(ways).join(', ')}` : `The step "${s.do}" says with what: "by", "keys" or "run"`)
  return `<svg viewBox="0 0 24 24" role="img" aria-label="${w[0]}">${w[1]}</svg>`
}
export default {
  title: 'How to use it',
  when: ['Always, for what somebody can do with a feature: the manual is made of these, so one that has none is not in it', 'Above all for a gesture, a shortcut or a command, which cannot be seen on the screen'],
  note: 'Give "what" too: what one gets done with these steps, as the manual calls it, such as "End a ride". The steps say how it is now, all of them, and nothing of how it was.',
  example: { type: 'howto', steps: [{ keys: ['Shift'], do: 'Hold it over the picture', then: 'The other one shows through' }, { by: 'click', do: 'The picture', then: 'It opens at its own size' }, { run: 'bikes unlock 4417', do: 'Unlock a bike', then: 'It says when the lock is open' }] },
  html: d => `<ol class="draw card howto"${by(d)}>${d.steps.map(s => { if (!s.do) throw new Error('A step in a howto needs "do": what to do'); if (s.on && !['mouse', 'touch'].includes(s.on)) throw new Error(`The step "${s.do}": "on" is "mouse" or "touch"`)
    return `<li${s.on ? ` class="${s.on}"` : ''}${by(s)}><span class="with">${how(s)}</span><b>${esc(s.do)}</b>${s.then ? `<span>${esc(s.then)}</span>` : ''}${s.run ? `<code>${esc(s.run)}</code>` : ''}</li>` }).join('')}</ol>`,
  css: `
.howto{list-style:none;margin-bottom:0;padding:8px 20px}.howto li{display:grid;grid-template-columns:104px minmax(0,1fr) minmax(0,1.3fr);gap:2px 16px;align-items:center;min-height:52px;padding:8px 0}.howto b{font-weight:600}
.howto .with{display:flex;gap:5px;color:var(--ink)}.howto svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.900;stroke-linecap:round;stroke-linejoin:round}.howto kbd{font:600 14px/1 Inter,system-ui,sans-serif;padding:7px 9px 8px;border:1px solid var(--line);border-bottom-width:3px;border-radius:7px;background:var(--bg);white-space:nowrap}
.howto code{grid-column:2/-1;width:fit-content;max-width:100%;margin-top:4px;padding:8px 12px;border-radius:8px;background:var(--bg);font:14px/1.5 ui-monospace,Menlo,monospace;overflow-wrap:anywhere;user-select:all}
/* A line between those that show. */
@media(hover:none){.howto .mouse{display:none}.howto li:not(.mouse)~li{border-top:1px solid var(--line)}}@media(hover:hover){.howto .touch{display:none}.howto li:not(.touch)~li{border-top:1px solid var(--line)}}@media(max-width:640px){.howto{padding:6px 16px}.howto li{grid-template-columns:44px minmax(0,1fr)}.howto li:has(kbd+kbd){grid-template-columns:104px minmax(0,1fr)}.howto li>span:not(.with),.howto code{grid-column:2}.howto .with{grid-row:1/span 3;align-self:start;padding-top:2px}}`,
}
