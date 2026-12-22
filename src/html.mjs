// Shared by the page and every drawing.
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// The turns that made a detail: a line can go straight to it.
export const by = d => d?.turns?.length ? ` data-t="${esc(d.turns.join(' '))}"` : ''
// A picture's address: a file in img/, or a whole data: address.
export const src = i => esc(/^(data:|https?:)/.test(i) ? i : 'img/' + i)
const says = { new: 'New', gone: 'Removed' }
export const tag = c => { if (c && !says[c]) throw new Error(`change "${c}" is not new or gone`); return c ? `<em class="tag ${c}">${says[c]}</em>` : '' }
// What something was and is, in one place, so nobody has to look back and forth.
export const turned = ({ was, now }) => `<span class="turned">${was ? `<s>${esc(was)}</s> ` : ''}${now ? `<b>${esc(now)}</b>` : ''}</span>`
// One box, and a branch from it to each outcome. A branch: { name, html, changed, turns }.
export const tree = (top, branches) => `<div class="tree"><p class="node${top.changed ? ' new' : ''}">${top.html}</p><ul>${branches.map(b => `<li class="${b.changed ? 'new' : ''}"${by(b)}><span>${esc(b.name)}</span>${b.html}</li>`).join('')}</ul></div>`
