// Stands in for the artifact's database where the page is tried without claude.ai. entries: window.testEntries. delay: ms for each read.
{
  const store = { entries: new Map((window.testEntries || []).map(e => [e.key || String(Math.random()), e])) }, heard = []
  const of = c => store[c] ||= new Map(), snap = (id, d) => ({ id, exists: d !== undefined, data: () => d, metadata: { fromCache: false } })
  const query = (c, f = {}) => ({
    where: (k, op, v) => query(c, { ...f, where: [...(f.where || []), [k, op, v]] }), orderBy: (k, dir) => query(c, { ...f, by: [k, dir] }), limit: n => query(c, { ...f, most: n }),
    now() { let l = [...of(c)].filter(([, d]) => (f.where || []).every(([k, , v]) => d?.[k] > v)); if (f.by) { const [k, dir] = f.by; l.sort(([, a], [, b]) => (a?.[k] > b?.[k] ? 1 : a?.[k] < b?.[k] ? -1 : 0) * (dir === 'desc' ? -1 : 1)) } l = l.slice(0, f.most || 1e9).map(([id, d]) => snap(id, d)); return { docs: l, size: l.length, empty: !l.length, metadata: { fromCache: false }, docChanges: () => [] } },
    async get() { await new Promise(r => setTimeout(r, window.testDelay || 0)); return this.now() },
    onSnapshot(g) { heard.push([c, () => g(this.now())]); setTimeout(() => g(this.now()), 20); return () => {} },
  })
  const doc = (c, id) => ({ get: async () => snap(id, of(c).get(id)), set: async d => { of(c).set(id, d); for (const [k, g] of heard) if (k === c) g() } })
  const db = { collection: c => ({ ...query(c), doc: id => doc(c, id) }), doc: p => doc(...p.split('/')) }
  window.testStore = store; window.testAdd = e => db.collection('entries').doc(e.key).set(e); window.claude = { use: async n => n === 'db' ? db : null }
}
