// What the tiny summaries in these pictures share. Each is about one change to the tool itself, and has only what its picture is about.
export const turns = names => names.map((name, i) => ({ id: name.toLowerCase().replace(/\W+/g, '-'), name, at: `2026-12-22T1${i}:00:00.000Z`, added: i }))
export const table = (cols, rows) => ({ type: 'table', cols, rows: rows.map(([name, ...cells]) => ({ name, cells })) })
export const not = (why, text) => ({ v: '-', why, text })
