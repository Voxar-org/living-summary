// Shared by the page and every attachment.
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// The turns that made a detail: a line can go straight to it.
export const by = d => d?.turns?.length ? ` data-t="${esc(d.turns.join(' '))}"` : ''
// A picture's address: a file in img/, or a whole data: address.
export const src = i => esc(/^(data:|https?:)/.test(i) ? i : 'img/' + i)
// The three ways to change. Each is the name of its colour in page.css, wherever it is marked.
const says = { new: 'New', gone: 'Removed', changed: 'Changed' }
const known = c => { if (c && !says[c]) throw new Error(`change "${c}" is not new, gone or changed`); return c }
export const tag = c => known(c) ? `<em class="tag ${c}">${says[c]}</em>` : ''
// A mark: icon, and what it says to those who cannot see it or who point at it.
export const marks = { yes: 'Yes', no: 'No', partly: 'Partly', nil: 'Not tried', na: 'Does not apply', skipped: 'Skipped', blocked: 'Could not be tried', tests: 'Only automatic tests', unknown: 'No record' }
export const shapes = { yes: '<circle cx="12" cy="12" r="11"/><path d="M7 12.4l3.4 3.4L17 9"/>', no: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>', partly: '<circle cx="12" cy="12" r="9.5"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19z"/>', nil: '<circle cx="12" cy="12" r="9.5"/>', na: '<path d="M7 12h10"/>',
  // Why something was not tried: each stands in the dashed circle of what was not.
  skipped: '<path d="M7.6 8.200l5.400 3.800-5.400 3.800zM16 8.200v7.600"/>', blocked: '<rect x="8" y="11" width="8" height="5.800" rx="1"/><path d="M9.700 11V9.300a2.300 2.300 0 0 1 4.600 0V11"/>', tests: '<path d="M9.700 8.600L6.500 12l3.200 3.400M14.300 8.600l3.200 3.400-3.200 3.400"/>', unknown: '<path d="M9.600 9.900a2.400 2.400 0 1 1 3.700 2c-.9.600-1.300 1-1.300 1.900M12 16.300v.01"/>' }
// The shape alone, for where the words stand beside it.
export const shape = (k, inner = shapes[k]) => `<svg class="mark ${k}" viewBox="0 0 24 24">${inner}</svg>`
// why: the kind of reason that something was not tried.
export const mark = (k, before, why) => { const says = (before ? 'Before: ' : '') + marks[why || k]; return `<svg class="mark ${k}" viewBox="0 0 24 24" role="img" aria-label="${says}"><title>${says}</title>${shapes[k]}${why ? `<g class="why">${shapes[why]}</g>` : ''}</svg>` }
// On what is new, gone or different: it gets a circle when the drawing is pointed at.
export const changed = c => known(c) ? ` data-change="${c}"` : ''
// What something was and is, in one place, so nobody has to look back and forth.
export const turned = ({ was, now }) => `<span class="turned">${was ? `<s>${esc(was)}</s> ` : ''}${now ? `<b>${esc(now)}</b>` : ''}</span>`
// One box, and a branch from it to each outcome. A branch: { name, html, change, turns }.
export const tree = (top, branches) => `<div class="tree"><p class="node ${top.change || ''}"${changed(top.change)}>${top.html}</p><ul>${branches.map(b => `<li class="${b.change || ''}"${changed(b.change)}${by(b)}><span>${esc(b.name)}</span>${b.html}</li>`).join('')}</ul></div>`
// A speech bubble: with lines while it waits, with a tick when it is answered.
export const bubble = '<svg class="bubble" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.6 2.5h12.8a3.1 3.1 0 0 1 3.1 3.1v7.8a3.1 3.1 0 0 1-3.1 3.1H8.8l-6.3 5V5.6a3.1 3.1 0 0 1 3.1-3.1z"/><path class="lines" d="M7.3 7.5h9.4M7.3 11.5h6"/><path class="tick" d="M7.8 9.7l3 3 5.4-6"/></svg>'
