// Whether somebody looked at the steps again (checked) is not what they say, so it is no change to them. This file runs in a browser too.
// Steps as text, to compare two. Field by field, since a database gives them back in another order.
export const steps = d => JSON.stringify([d.what || '', (d.steps || []).map(s => [s.by, s.keys, s.run, s.do, s.then, s.on])])
// What is attached, without that.
export const unchecked = l => Array.isArray(l) ? l.map(d => { if (d?.type !== 'howto' || d.checked === undefined) return d; const { checked, ...rest } = d; return rest }) : l
