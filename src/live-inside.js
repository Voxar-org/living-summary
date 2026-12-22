// In every page of a copied app, before anything of its own. It talks only with the page that shows the app, and says nothing in a tab of its own.
// In:  { livingSummary: 'at', id, x, y }, a place in CSS px of the frame.
// Out: { livingSummary: 'here', id, route, label, box: [x, y, width, height] in % of the frame }, what is there. { livingSummary: 'route', route }, when the address changes. { livingSummary: 'drawn' }, once there is something to see.
// What was typed is never sent: no field's value, and nothing after the ? of an address, where a search often ends up.
(() => {
  document.currentScript.remove()
  if (parent === window) return
  // The server lets only a page on this computer show the app, so nobody else hears this.
  const tell = m => parent.postMessage(m, '*'), route = () => location.pathname + (/^#!?\//.test(location.hash) ? location.hash.split('?')[0] : '')
  let told; const moved = () => { if (route() !== told) tell({ livingSummary: 'route', route: told = route() }) }
  for (const k of ['pushState', 'replaceState']) { const own = history[k]; history[k] = function (...a) { own.apply(this, a); moved() } }
  addEventListener('popstate', moved); addEventListener('hashchange', moved); moved()

  // An app that asks for the focus as it starts would take it from the page around it, and one that scrolls to something would scroll that page as well.
  const focus = HTMLElement.prototype.focus, into = Element.prototype.scrollIntoView
  HTMLElement.prototype.focus = function (...a) { if (navigator.userActivation?.hasBeenActive ?? true) focus.apply(this, a) }
  const scroller = e => { while ((e = e.parentElement) && e !== document.body && !(e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))); return e === document.body ? null : e }
  Element.prototype.scrollIntoView = function (how) {
    const o = how && typeof how === 'object' ? how : { block: how === false ? 'end' : 'start', inline: 'nearest' }
    for (let e = this; e; e = scroller(e)) into.call(e, e === this ? { ...o, container: 'nearest' } : { behavior: o.behavior, block: 'nearest', inline: 'nearest', container: 'nearest' })
  }

  const seen = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && (/^(img|svg|canvas|video|input|button)$/.test(e.localName) || [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) && e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false }
  const since = Date.now(), look = () => (document.body && [...document.body.querySelectorAll('*')].some(seen)) || Date.now() - since > 15000 ? requestAnimationFrame(() => requestAnimationFrame(() => tell({ livingSummary: 'drawn' }))) : setTimeout(look, 50)
  look()

  const clean = s => { const t = (s || '').replace(/\p{Co}/gu, '').replace(/\s+/g, ' ').trim(); return t.length > 60 ? t.slice(0, 59).trimEnd() + '…' : t }
  const typed = 'input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=searchbox],[role=combobox]'
  const text = e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, n => n.nodeType === 1 && n.matches(typed + ',script,style,noscript') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT); let s = ''; while (w.nextNode() && s.length < 200) if (w.currentNode.nodeType === 3) s += ' ' + w.currentNode.data; return s }
  const by = e => (e.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => e.getRootNode().getElementById?.(id)).filter(Boolean).map(text).join(' ')
  // A button made of an input is named by its value, which nobody typed.
  const name = e => clean(by(e)) || clean(e.getAttribute('aria-label')) || clean([...(e.labels || [])].map(text).join(' ')) || clean(e.getAttribute('alt')) || clean(e.getAttribute('placeholder')) || (e.matches('input:is([type=submit],[type=button],[type=reset])') ? clean(e.value) : e.matches(typed) ? '' : clean(text(e))) || clean(e.getAttribute('title')) || clean(e.dataset.testid)
  // What only holds other things is not named by all of their text.
  const named = e => name(e) && (e.hasAttribute('aria-label') || [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) || text(e).trim().length <= 60)
  const pressed = 'a,button,summary,label,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=radio],[role=switch],[role=option],' + typed
  const up = e => e.parentElement || e.getRootNode().host || null
  function nearest(x, y) {
    let e = document.elementFromPoint(x, y); while (e?.shadowRoot?.elementFromPoint(x, y) && e.shadowRoot.elementFromPoint(x, y) !== e) e = e.shadowRoot.elementFromPoint(x, y)
    if (!e) return null
    for (let p = e; p; p = up(p)) if (p.matches(pressed) && name(p)) return p
    for (let p = e; p && p !== document.body && p !== document.documentElement; p = up(p)) if (named(p)) return p
    return e
  }
  const share = (n, of) => Math.round(Math.min(Math.max(n / of, 0), 1) * 1000) / 10
  addEventListener('message', e => {
    if (e.source !== parent || e.data?.livingSummary !== 'at') return
    const { id, x, y } = e.data, at = Number.isFinite(x) && Number.isFinite(y) ? nearest(x, y) : null, r = at?.getBoundingClientRect()
    tell({ livingSummary: 'here', id, route: route(), label: at && (at.matches(pressed) || named(at)) ? name(at) : '', box: r ? [share(r.left, innerWidth), share(r.top, innerHeight), share(Math.min(r.right, innerWidth) - Math.max(r.left, 0), innerWidth), share(Math.min(r.bottom, innerHeight) - Math.max(r.top, 0), innerHeight)] : null })
  })
})()
