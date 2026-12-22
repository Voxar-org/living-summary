// Shared by the page and every drawing.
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
export const marks = { yes: 'Yes', no: 'No', partly: 'Partly', nil: 'Not tried' }
const shapes = { yes: '<circle cx="12" cy="12" r="11"/><path d="M7 12.4l3.4 3.4L17 9"/>', no: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>', partly: '<circle cx="12" cy="12" r="9.5"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19z"/>', nil: '<circle cx="12" cy="12" r="9.5"/>' }
// The shape alone, for where the words stand beside it.
export const shape = (k, inner = shapes[k]) => `<svg class="mark ${k}" viewBox="0 0 24 24">${inner}</svg>`
export const mark = (k, before) => { const says = (before ? 'Before: ' : '') + marks[k]; return `<svg class="mark ${k}" viewBox="0 0 24 24" role="img" aria-label="${says}"><title>${says}</title>${shapes[k]}</svg>` }
// On what is new, gone or different: it gets a circle when the drawing is pointed at.
export const changed = c => known(c) ? ` data-change="${c}"` : ''
// What something was and is, in one place, so nobody has to look back and forth.
export const turned = ({ was, now }) => `<span class="turned">${was ? `<s>${esc(was)}</s> ` : ''}${now ? `<b>${esc(now)}</b>` : ''}</span>`
// One box, and a branch from it to each outcome. A branch: { name, html, change, turns }.
export const tree = (top, branches) => `<div class="tree"><p class="node ${top.change || ''}"${changed(top.change)}>${top.html}</p><ul>${branches.map(b => `<li class="${b.change || ''}"${changed(b.change)}${by(b)}><span>${esc(b.name)}</span>${b.html}</li>`).join('')}</ul></div>`
