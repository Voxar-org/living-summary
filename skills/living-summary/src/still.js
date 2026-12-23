// The picture for the chat is looked at there, without scrolling: at most this tall. What changed first is shown whole, and the rest is a line each, since all of it is on the page.
const tallest = 1000
document.fonts.ready.then(() => {
  const parts = $$('main>.part'), lines = $$('.rest [data-part-line]'), more = $('.rest .more'), rest = $('.rest'), high = () => document.documentElement.getBoundingClientRect().height, over = () => high() > tallest
  // From the end: a part becomes its line. The first one stays, with its first attachment at least.
  for (let n = parts.length - 1; n > 0 && over(); n--) { parts[n].hidden = true; lines[n].hidden = rest.hidden = false }
  if (over()) for (const d of $$(':scope>.draw', parts[0]).slice(1).reverse()) if (over()) d.remove()
  // Then lines from the end become a number.
  const told = lines.filter(l => !l.hidden); let left = 0
  while (over() && told.length) { told.pop().hidden = true; more.hidden = false; more.textContent = `and ${++left} more` }
})
